/**
 * InferencePort over Firebase AI Logic hybrid inference.
 *
 * Every call goes through the Firebase AI Logic SDK (hackathon rule + App Check + per-user limits).
 * The orchestrator picks the route; this adapter maps it to an explicit InferenceMode so each hop is
 * observable: device → ONLY_ON_DEVICE (Gemini Nano 4 via Chrome Prompt API), cloud → ONLY_IN_CLOUD.
 */
import {
  getGenerativeModel, InferenceMode, InferenceSource, type AI, type GenerativeModel, type HybridParams,
  type LanguageModelPromptOptions,
} from 'firebase/ai';
import { hashKey, SpeakUpError, type DeviceAvailability, type GenerateRequest, type GenerateResponse, type InferencePort } from '@speakup/core';

const TEXT_IO = {
  expectedInputs: [{ type: 'text' as const, languages: ['en'] }],
  expectedOutputs: [{ type: 'text' as const, languages: ['en'] }],
};
const MAX_MODELS = 16;

interface LanguageModelGlobal {
  availability(opts?: unknown): Promise<string>;
}

export class AiLogicInference implements InferencePort {
  /** GenerativeModel instances keyed by (route, model, system, schema); bounded LRU. */
  private readonly models = new Map<string, GenerativeModel>();
  /** Gemini Nano is loaded in this page (after warmUp or any successful on-device reply). */
  private warm = false;
  private warming: Promise<void> | null = null;

  constructor(private readonly ai: AI, private readonly defaultCloudModel: () => string) {}

  async generate(req: GenerateRequest): Promise<GenerateResponse> {
    const model = this.modelFor(req);
    try {
      if (req.onToken) {
        const result = await model.generateContentStream(req.prompt, { signal: req.signal });
        let text = '';
        for await (const chunk of result.stream) {
          const t = chunk.text();
          if (t) {
            text += t;
            req.onToken(t);
          }
        }
        const response = await result.response;
        return this.served({ text: text || response.text(), source: toSource(response.inferenceSource, req.route) });
      }
      const result = await model.generateContent(req.prompt, { signal: req.signal });
      return this.served({ text: result.response.text(), source: toSource(result.response.inferenceSource, req.route) });
    } catch (e) {
      throw mapError(e, req.route);
    }
  }

  isWarm(): boolean {
    return this.warm;
  }

  private served(res: GenerateResponse): GenerateResponse {
    if (res.source === 'device') this.warm = true;
    return res;
  }

  async deviceAvailability(): Promise<DeviceAvailability> {
    const lm = (globalThis as unknown as { LanguageModel?: LanguageModelGlobal }).LanguageModel;
    if (!lm) return 'unavailable';
    try {
      const a = await lm.availability(TEXT_IO);
      return a === 'available' || a === 'downloadable' || a === 'downloading' ? a : 'unavailable';
    } catch {
      return 'unavailable';
    }
  }

  /**
   * Downloads (first run, needs a user gesture) and loads Gemini Nano into GPU memory.
   * The speed test measured 23 s for a cold first call vs ~2 s warm, so we pay it up-front.
   */
  async warmUp(onProgress?: (fraction: number) => void): Promise<void> {
    if (this.warm) return;
    // Single-flight: the automatic warm-up at startup and a click on "Use on-device AI" share one load.
    this.warming ??= (async () => {
      if ((await this.deviceAvailability()) === 'unavailable') return;
      const model = this.modelFor({ route: 'device', system: 'Reply with one word.', prompt: '', signal: new AbortController().signal });
      try {
        await model.initializeDeviceModel(onProgress);
        await model.generateContent('Hi');
        this.warm = true;
      } catch (e) {
        throw mapError(e, 'device');
      }
    })().finally(() => { this.warming = null; });
    return this.warming;
  }

  private modelFor(req: Pick<GenerateRequest, 'route' | 'model' | 'system' | 'schema' | 'prompt' | 'signal'>): GenerativeModel {
    const cloudModel = req.model ?? this.defaultCloudModel();
    const key = hashKey([req.route, req.route === 'cloud' ? cloudModel : '', req.system, req.schema ? JSON.stringify(req.schema) : '']);
    const hit = this.models.get(key);
    if (hit) {
      this.models.delete(key);
      this.models.set(key, hit);
      return hit;
    }
    const params: HybridParams =
      req.route === 'device'
        ? {
            mode: InferenceMode.ONLY_ON_DEVICE,
            onDeviceParams: {
              createOptions: { ...TEXT_IO, initialPrompts: [{ role: 'system', content: [{ type: 'text', value: req.system }] }] },
              // `omitResponseConstraintInput` is a Chrome Prompt API option not yet in the SDK's types; the SDK
              // forwards promptOptions verbatim to session.prompt(), so the schema doesn't consume context.
              ...(req.schema
                ? { promptOptions: { responseConstraint: req.schema, omitResponseConstraintInput: true } as LanguageModelPromptOptions }
                : {}),
            },
          }
        : {
            mode: InferenceMode.ONLY_IN_CLOUD,
            inCloudParams: {
              model: cloudModel,
              systemInstruction: req.system,
              generationConfig: {
                temperature: 0.7,
                maxOutputTokens: 1024,
                ...(req.schema ? { responseMimeType: 'application/json', responseJsonSchema: req.schema } : {}),
              },
            },
          };
    const model = getGenerativeModel(this.ai, params);
    this.models.set(key, model);
    while (this.models.size > MAX_MODELS) this.models.delete(this.models.keys().next().value as string);
    return model;
  }
}

function toSource(s: string | undefined, requested: 'device' | 'cloud'): 'device' | 'cloud' {
  if (s === InferenceSource.ON_DEVICE) return 'device';
  if (s === InferenceSource.IN_CLOUD) return 'cloud';
  return requested;
}

function mapError(e: unknown, route: 'device' | 'cloud'): SpeakUpError {
  if (e instanceof SpeakUpError) return e;
  const name = (e as { name?: string })?.name;
  const code = (e as { code?: string })?.code ?? '';
  const msg = e instanceof Error ? e.message : String(e);
  if (name === 'AbortError' || /abort/i.test(msg)) return new SpeakUpError('ABORTED', 'Aborted', { route, cause: e });
  if (/api-not-enabled|not available in this environment|unsupported/i.test(`${code} ${msg}`)) {
    return new SpeakUpError('DEVICE_UNAVAILABLE', 'On-device model unavailable', { route, cause: e });
  }
  if (/fetch|network|offline|Failed to fetch/i.test(msg)) return new SpeakUpError('OFFLINE', 'Network unavailable', { route, retryable: true, cause: e });
  if (/429|quota|resource.exhausted/i.test(msg)) return new SpeakUpError('CLOUD_BUDGET_EXCEEDED', 'Cloud quota exceeded', { route, retryable: true, cause: e });
  if (/permission|app.?check|403/i.test(msg)) return new SpeakUpError('PERMISSION_DENIED', 'Request not authorized (App Check/Auth)', { route, cause: e });
  return new SpeakUpError('UNKNOWN', msg, { route, retryable: true, cause: e });
}
