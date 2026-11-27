import { normalize } from '../../domain/text.js';
import type { Utterance } from '../../domain/types.js';
import type { IdGenerator, LocalStore } from '../../ports/index.js';

const STORE = 'utterances';
export const MAX_UTTERANCES = 5000;

/**
 * Authorship log: what the speaker said and *how* (typed / edited / suggested / phrase).
 * LOCAL ONLY by design (ADR-2): it depends on LocalStore and there is no remote port for it.
 * Keys are zero-padded timestamps + id so IndexedDB key order = chronological order.
 */
export class UtteranceLog {
  private cache: Utterance[] | null = null;

  constructor(private readonly store: LocalStore, private readonly ids: IdGenerator) {}

  async append(u: Omit<Utterance, 'id'>): Promise<Utterance> {
    const entry: Utterance = { ...u, id: this.ids.id() };
    const all = await this.list(); // load (and cache) BEFORE writing, so the new entry isn't read back twice
    await this.store.set(STORE, keyOf(entry), entry);
    all.push(entry);
    if (all.length > MAX_UTTERANCES) {
      const excess = all.splice(0, all.length - MAX_UTTERANCES);
      await Promise.all(excess.map((e) => this.store.delete(STORE, keyOf(e))));
    }
    return entry;
  }

  async list(): Promise<Utterance[]> {
    if (!this.cache) {
      const rows = await this.store.all<Utterance>(STORE);
      this.cache = rows.sort((a, b) => a.at - b.at);
    }
    return this.cache;
  }

  async recent(n: number): Promise<Utterance[]> {
    const all = await this.list();
    return all.slice(-n).reverse();
  }

  /** Local usage frequency (normalized text → count) feeding the phrase ranker. Never synced. */
  async usage(): Promise<Map<string, number>> {
    const m = new Map<string, number>();
    for (const u of await this.list()) {
      const k = normalize(u.text);
      m.set(k, (m.get(k) ?? 0) + 1);
    }
    return m;
  }

  async exportJson(): Promise<string> {
    return JSON.stringify({ exportedAt: new Date().toISOString(), utterances: await this.list() }, null, 2);
  }

  async clear(): Promise<void> {
    await this.store.clear(STORE);
    this.cache = [];
  }
}

function keyOf(u: Pick<Utterance, 'at' | 'id'>): string {
  return `${String(u.at).padStart(15, '0')}-${u.id}`;
}
