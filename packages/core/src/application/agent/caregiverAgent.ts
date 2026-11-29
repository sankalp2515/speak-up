/**
 * Caregiver agent (docs/PRODUCT-DEPTH.md #7): appointment prep and weekly insight for a caregiver or speech
 * therapist, by a cloud model that can only act through these tools.
 *
 * Privacy by construction: the tools expose the style profile, the saved phrases and CONTENT-FREE daily counters.
 * No tool can read what the speaker said (that never leaves the device), and the only write is a staged phrase
 * pack the caregiver must review and save themselves. Every tool call is recorded in the trace and shown in the UI.
 */
import { METRICS_KEYS } from '../../domain/types.js';
import { SpeakUpError } from '../../domain/errors.js';
import type { MetricsDelta, Phrase, StyleProfile } from '../../domain/types.js';
import type { JsonSchema } from '../../ports/index.js';

export interface AgentCall { name: string; args: Record<string, unknown> }
export type AgentMessage =
  | { role: 'user'; text: string }
  | { role: 'model'; text?: string; calls?: AgentCall[]; raw?: unknown }
  | { role: 'tool'; results: Array<{ name: string; response: Record<string, unknown> }> };

export interface AgentToolSpec { name: string; description: string; parameters?: JsonSchema }

/** One model step: either final text, or tool calls to run. Implemented over Firebase AI Logic (cloud). */
export interface AgentModelPort {
  step(req: { system: string; messages: readonly AgentMessage[]; tools: readonly AgentToolSpec[]; signal?: AbortSignal }): Promise<{ text?: string; calls?: AgentCall[]; raw?: unknown }>;
}

export interface AgentTool extends AgentToolSpec {
  run(args: Record<string, unknown>): Promise<Record<string, unknown>>;
}

export interface AgentTraceEntry { tool: string; args: Record<string, unknown>; summary: string }

export interface AgentResult {
  text: string;
  trace: AgentTraceEntry[];
  /** A phrase pack the agent proposed; saved only if the caregiver chooses to. */
  stagedPack: { title: string; phrases: string[] } | null;
}

export interface CaregiverAgentData {
  speakerName: string;
  profile: () => Promise<StyleProfile | null>;
  phrases: () => Promise<Phrase[]>;
  metrics: (days: number) => Promise<Array<{ day: string } & MetricsDelta>>;
}

const clampInt = (v: unknown, lo: number, hi: number, dflt: number) => {
  const n = typeof v === 'number' ? Math.round(v) : Number.parseInt(String(v ?? ''), 10);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : dflt;
};

/** Content-free summary of daily counters: what an SLP needs (pace, effort, autonomy), never words. */
export function summarizeUsage(rows: Array<{ day: string } & MetricsDelta>) {
  const total: Record<string, number> = {};
  for (const r of rows) for (const k of METRICS_KEYS) total[k] = (total[k] ?? 0) + (r[k] ?? 0);
  const answered = (total.accepted ?? 0) + (total.edited ?? 0) + (total.typed ?? 0);
  const served = (total.deviceCount ?? 0) + (total.cloudCount ?? 0) + (total.phrasebankCount ?? 0) + (total.cacheCount ?? 0);
  const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : null);
  return {
    daysWithUse: rows.filter((r) => (r.turns ?? 0) > 0 || (r.selections ?? 0) > 0).length,
    daysInRange: rows.length,
    conversationTurns: total.turns ?? 0,
    repliesSpoken: answered,
    acceptedAsSuggestedPct: pct(total.accepted ?? 0, answered),
    editedPct: pct(total.edited ?? 0, answered),
    typedFromScratchPct: pct(total.typed ?? 0, answered),
    selectionsPerReply: answered ? Math.round(((total.selections ?? 0) / answered) * 10) / 10 : null,
    onDeviceOrCachedPct: pct((total.deviceCount ?? 0) + (total.cacheCount ?? 0), served),
    avgOnDeviceSeconds: total.deviceCount ? Math.round((total.deviceLatencyMsSum ?? 0) / total.deviceCount / 100) / 10 : null,
    fallbacks: total.fallbackCount ?? 0,
    preparedAnswers: total.prepAnswers ?? 0,
    practiceRecalls: total.prepRecalls ?? 0,
    perDay: rows.map((r) => ({ day: r.day, turns: r.turns ?? 0, selections: r.selections ?? 0 })),
  };
}

export function caregiverTools(data: CaregiverAgentData, stage: (pack: { title: string; phrases: string[] }) => void): AgentTool[] {
  return [
    {
      name: 'getUsageSummary',
      description: 'Content-free usage counters for the last N days (turns, replies spoken, how often suggestions were accepted, edited or typed, selections per reply, on-device share, latency, answers prepared and practised in Prepare). Never contains any words that were said or prepared.',
      parameters: { type: 'object', properties: { days: { type: 'integer', description: 'Days to look back, 1 to 30' } }, required: ['days'] },
      run: async (args) => summarizeUsage(await data.metrics(clampInt(args.days, 1, 30, 7))),
    },
    {
      name: 'getStyleProfile',
      description: "The speaker's style profile written by their caregivers: summary, people, interests, tone and phrases they often say.",
      run: async () => {
        const p = await data.profile();
        return p?.version ? { summary: p.summary, people: p.people, interests: p.interests, tone: p.tone, signaturePhrases: p.signaturePhrases } : { empty: true };
      },
    },
    {
      name: 'listPhrases',
      description: "The speaker's saved quick phrases (text and category), to avoid duplicating them.",
      run: async () => ({ phrases: (await data.phrases()).slice(0, 60).map((p) => ({ text: p.text, category: p.category })) }),
    },
    {
      name: 'proposePhrasePack',
      description: 'Stage a pack of short first-person phrases for an upcoming situation. The caregiver reviews and saves it; nothing is saved by this call.',
      parameters: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Short title, e.g. "Neurology clinic"' },
          phrases: { type: 'array', items: { type: 'string' }, description: '6 to 12 phrases, first person, max 10 words each' },
        },
        required: ['title', 'phrases'],
      },
      run: async (args) => {
        const title = String(args.title ?? 'Phrase pack').slice(0, 60);
        const phrases = (Array.isArray(args.phrases) ? args.phrases : [])
          .map((x) => String(x).trim()).filter((x) => x && x.length <= 120).slice(0, 12);
        stage({ title, phrases });
        return { staged: phrases.length, title };
      },
    },
  ];
}

export const AGENT_SYSTEM = (speakerName: string) =>
  `You are a careful assistant for the caregivers and speech therapist of ${speakerName}, who has ALS and talks with a communication aid.\n` +
  `Use the tools to ground every statement. You can never see what ${speakerName} said, only content-free counts; do not guess at content.\n` +
  `When asked to prepare for an appointment or situation: call getStyleProfile and listPhrases, then proposePhrasePack with phrases in ${speakerName}'s voice, ` +
  `and finish with 3 to 5 questions worth asking and one practical tip. When asked for a weekly insight: call getUsageSummary and explain the trend in plain words ` +
  `(effort = selections per reply; autonomy = accepted vs typed). Never give medical advice. Answer in under 180 words, plain text with short lines.`;

function describe(name: string, res: Record<string, unknown>): string {
  if (name === 'getUsageSummary') return `${res.conversationTurns ?? 0} turns over ${res.daysInRange ?? 0} days`;
  if (name === 'getStyleProfile') return res.empty ? 'no profile yet' : 'profile read';
  if (name === 'listPhrases') return `${(res.phrases as unknown[] | undefined)?.length ?? 0} phrases read`;
  if (name === 'proposePhrasePack') return `${res.staged ?? 0} phrases staged for review`;
  return 'done';
}

/** Runs the tool loop: model → tool calls (executed here, on the client) → model, up to maxSteps. */
export async function runCaregiverAgent(
  model: AgentModelPort,
  data: CaregiverAgentData,
  request: string,
  opts: { maxSteps?: number; signal?: AbortSignal; onTrace?: (t: AgentTraceEntry[]) => void } = {},
): Promise<AgentResult> {
  let stagedPack: AgentResult['stagedPack'] = null;
  const tools = caregiverTools(data, (p) => { stagedPack = p; });
  const specs: AgentToolSpec[] = tools.map(({ name, description, parameters }) => (parameters ? { name, description, parameters } : { name, description }));
  const messages: AgentMessage[] = [{ role: 'user', text: request.slice(0, 1000) }];
  const trace: AgentTraceEntry[] = [];
  const maxSteps = opts.maxSteps ?? 5;

  for (let step = 0; step < maxSteps; step++) {
    const out = await model.step({ system: AGENT_SYSTEM(data.speakerName), messages, tools: specs, signal: opts.signal });
    if (!out.calls?.length) {
      const text = (out.text ?? '').trim();
      if (!text) throw new SpeakUpError('UNKNOWN', 'The agent returned no answer');
      return { text, trace, stagedPack };
    }
    messages.push({ role: 'model', text: out.text, calls: out.calls, raw: out.raw });
    const results: Array<{ name: string; response: Record<string, unknown> }> = [];
    for (const call of out.calls.slice(0, 4)) {
      const tool = tools.find((t) => t.name === call.name);
      const response = tool ? await tool.run(call.args ?? {}).catch((e: unknown) => ({ error: String((e as Error)?.message ?? e) })) : { error: `Unknown tool ${call.name}` };
      results.push({ name: call.name, response });
      trace.push({ tool: call.name, args: call.args ?? {}, summary: 'error' in response ? `failed: ${String(response.error)}` : describe(call.name, response) });
      opts.onTrace?.([...trace]);
    }
    messages.push({ role: 'tool', results });
  }
  throw new SpeakUpError('UNKNOWN', 'The agent did not finish in time; try a narrower request');
}
