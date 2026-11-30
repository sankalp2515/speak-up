/**
 * Story bank (Prepare): answers the speaker prepared in their own words, kept on this device only (LocalStore 'kv',
 * covered by export and erase). Each line carries a cue level for practice, borrowed from the cueing hierarchy
 * speech therapists use: 3 = full answer shown, 2 = first words, 1 = the point only, 0 = no help. A successful
 * recall lowers the level and spaces the next review; a miss raises it again. Help fades as the skill grows.
 */
import { keyStems, keywords, normalize } from '../../domain/text.js';
import type { StoryLine } from '../../domain/types.js';
import type { LocalStore } from '../../ports/index.js';

const STORE = 'kv';
const KEY = 'storyBank';
const MAX_LINES = 500;
/** Next review after a successful recall, by the new cue level (ms). */
const SPACING: Record<StoryLine['cue'], number> = { 0: 7 * 86_400_000, 1: 2 * 86_400_000, 2: 86_400_000, 3: 10 * 60_000 };
const RETRY_MS = 5 * 60_000;

export type CueLevel = StoryLine['cue'];

/** The hint shown before the speaker answers, for the line's current level. */
export function cueFor(line: Pick<StoryLine, 'answer' | 'message' | 'cue'>): string | null {
  if (line.cue === 3) return line.answer;
  if (line.cue === 2) {
    const words = line.answer.trim().split(/\s+/);
    return words.length <= 4 ? line.answer : words.slice(0, 4).join(' ') + '…';
  }
  if (line.cue === 1) {
    if (line.message?.trim()) return line.message.trim();
    const k = keywords(line.answer).slice(0, 2);
    return k.length ? `About: ${k.join(', ')}` : null;
  }
  return null;
}

/** A recall counts when most of the original answer's key words come back (wording may differ). */
export function recalled(original: string, attempt: string): boolean {
  const want = [...new Set(keyStems(original))];
  if (!want.length) return normalize(attempt).length > 0;
  const got = new Set(keyStems(attempt));
  const hit = want.filter((w) => got.has(w)).length;
  return hit / want.length >= 0.5;
}

export class StoryBank {
  private cache: StoryLine[] | null = null;
  constructor(private readonly store: LocalStore) {}

  async list(): Promise<StoryLine[]> {
    if (!this.cache) this.cache = ((await this.store.get<StoryLine[]>(STORE, KEY).catch(() => undefined)) ?? []).filter((l) => l && l.answer);
    return [...this.cache];
  }

  private async write(lines: StoryLine[]): Promise<void> {
    this.cache = lines.slice(-MAX_LINES);
    await this.store.set(STORE, KEY, this.cache);
  }

  /** Saves (or replaces by id) a prepared answer. New lines start at cue 3, due now. */
  async save(line: StoryLine): Promise<StoryLine[]> {
    const lines = (await this.list()).filter((l) => l.id !== line.id);
    lines.push(line);
    await this.write(lines);
    return this.list();
  }

  async remove(id: string): Promise<StoryLine[]> {
    await this.write((await this.list()).filter((l) => l.id !== id));
    return this.list();
  }

  /** Lines whose review is due, oldest first. */
  async due(now: number, scenarioId?: string): Promise<StoryLine[]> {
    return (await this.list())
      .filter((l) => l.due <= now && (!scenarioId || l.scenarioId === scenarioId))
      .sort((a, b) => a.due - b.due);
  }

  /** Applies a practice result to the cue ladder. */
  async recordRecall(id: string, success: boolean, now: number): Promise<StoryLine | null> {
    const lines = await this.list();
    const line = lines.find((l) => l.id === id);
    if (!line) return null;
    const cue = (success ? Math.max(0, line.cue - 1) : Math.min(3, line.cue + 1)) as CueLevel;
    const next: StoryLine = { ...line, cue, due: now + (success ? SPACING[cue] : RETRY_MS), recalls: line.recalls + (success ? 1 : 0), updatedAt: now };
    await this.write(lines.map((l) => (l.id === id ? next : l)));
    return next;
  }

  async clear(): Promise<void> { await this.write([]); }
}

/**
 * Talk bridge: the prepared answer for the question being asked now, if one clearly matches (key-word overlap with
 * the prepared question). Shown instantly as the first reply; nothing leaves the device.
 */
export function matchPrepared(lines: readonly StoryLine[], partnerTurn: string): StoryLine | null {
  const asked = new Set(keywords(partnerTurn));
  if (!asked.size) return null;
  let best: { line: StoryLine; score: number } | null = null;
  for (const line of lines) {
    const q = [...new Set(keywords(line.question))];
    if (!q.length) continue;
    const hit = q.filter((w) => asked.has(w)).length;
    const score = hit / q.length;
    if ((hit >= 2 || (hit === 1 && q.length === 1)) && score >= 0.5 && (!best || score > best.score || (score === best.score && line.updatedAt > best.line.updatedAt))) {
      best = { line, score };
    }
  }
  return best?.line ?? null;
}
