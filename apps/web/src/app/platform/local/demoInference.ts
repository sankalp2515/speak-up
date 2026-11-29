/**
 * Demo-mode inference (no Firebase project configured). Honest by construction:
 *  - device route: replays real Gemini Nano output recorded through Firebase AI Logic on our test laptop
 *    (hack/SPEED-TEST.md) for the recorded questions, streamed at the measured pace; anything else throws,
 *    so the orchestrator falls back to the phrase bank exactly as it would on a device without a model;
 *  - cloud route: only the caregiver profile task, answered by a deterministic local extractor
 *    (the UI says "drafted locally" in demo mode); conversation tasks never get a fake cloud answer.
 * With a Firebase config the real AiLogicInference replaces this file entirely.
 */
import { SpeakUpError, normalize, type DeviceAvailability, type GenerateRequest, type GenerateResponse, type InferencePort } from '@speakup/core';
import { RECORDED } from '../../../landing/demoEngine';

const wait = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal.aborted) return reject(new SpeakUpError('ABORTED', 'aborted'));
    const t = setTimeout(resolve, ms);
    signal.addEventListener('abort', () => { clearTimeout(t); reject(new SpeakUpError('ABORTED', 'aborted')); }, { once: true });
  });

/** The turn being answered is the last quoted partner line (conversation history lines are unquoted). */
function partnerTurnOf(prompt: string): string | null {
  const all = [...prompt.matchAll(/Partner(?: said)?: "([^"]*)"/g)];
  return all.length ? all[all.length - 1]![1]! : null;
}

/** Prompts the recordings cannot honestly answer: initials, a chosen intent or partner, a refine. */
const NOT_RECORDED = /Initials:|The speaker means|Every reply must|Talking with:|Line: "|Keep each reply under/;

export class DemoInference implements InferencePort {
  private ready = false;

  isWarm(): boolean {
    return this.ready;
  }

  async deviceAvailability(): Promise<DeviceAvailability> {
    return this.ready ? 'available' : 'downloadable';
  }

  async warmUp(onProgress?: (fraction: number) => void): Promise<void> {
    if (this.ready) return;
    for (const p of [0.15, 0.4, 0.7, 1]) {
      await new Promise((r) => setTimeout(r, 180));
      onProgress?.(p);
    }
    this.ready = true;
  }

  async generate(req: GenerateRequest): Promise<GenerateResponse> {
    if (req.route === 'cloud') return this.cloud(req);
    const turn = partnerTurnOf(req.prompt);
    const hit = turn && !NOT_RECORDED.test(req.prompt) ? RECORDED.find((r) => normalize(r.turn) === normalize(turn)) : undefined;
    if (!hit) throw new SpeakUpError('DEVICE_UNAVAILABLE', 'Demo mode: no recorded on-device run for this turn', { route: 'device' });
    const json = JSON.stringify(hit.replies);
    await wait(1800, req.signal); // measured time to first token through the SDK
    const parts = json.match(/.{1,12}/g) ?? [json];
    for (const part of parts) {
      req.onToken?.(part);
      await wait(Math.round(500 / parts.length), req.signal);
    }
    return { text: json, source: 'device' };
  }

  private async cloud(req: GenerateRequest): Promise<GenerateResponse> {
    const notes = req.prompt.match(/Caregiver notes:\n"""\n([\s\S]*?)\n"""/)?.[1];
    if (!notes) throw new SpeakUpError('CLOUD_DISABLED', 'Demo mode has no cloud model; connect Firebase for cloud Gemini', { route: 'cloud' });
    await wait(900, req.signal);
    return { text: JSON.stringify(extractProfile(notes)), source: 'cloud' };
  }
}

/** Deterministic, local stand-in for the cloud profile task (demo mode only). */
export function extractProfile(notes: string) {
  const text = notes.replace(/\s+/g, ' ').trim();
  const sentences = text.split(/(?<=[.!?])\s+/).filter(Boolean);
  const summary = sentences.slice(0, 3).join(' ').slice(0, 600);
  const people: Array<{ name: string; relation: string }> = [];
  const rel = /\b(wife|husband|partner|daughter|son|sister|brother|mother|father|friend|grandson|granddaughter|carer|caregiver|nurse)\b,?\s+(?:is\s+|called\s+|named\s+)?([A-Z][a-z]+)/g;
  const rel2 = /\b([A-Z][a-z]+),?\s+(?:his|her|their|my)\s+(wife|husband|partner|daughter|son|sister|brother|mother|father|friend|carer|nurse)\b/g;
  for (const m of text.matchAll(rel)) people.push({ name: m[2]!, relation: m[1]! });
  for (const m of text.matchAll(rel2)) people.push({ name: m[1]!, relation: m[2]! });
  const interests = [...text.matchAll(/\b(?:loves|likes|enjoys|into|follows|plays|watches)\s+([a-z][a-z\s-]{2,30}?)(?=[,.;]| and |$)/gi)].map((m) => m[1]!.trim()).slice(0, 8);
  const signaturePhrases = [...text.matchAll(/[“"]([^”"]{2,80})[”"]/g)].map((m) => m[1]!.trim()).slice(0, 8);
  const tone = /\b(dry|sarcastic|witty|funny|humou?r)\b/i.test(text) ? 'dry humour, short and warm'
    : /\b(formal|polite)\b/i.test(text) ? 'polite and formal' : 'warm and brief';
  const seen = new Set<string>();
  return { summary, people: people.filter((p) => !seen.has(p.name) && seen.add(p.name)).slice(0, 10), interests, signaturePhrases, tone };
}
