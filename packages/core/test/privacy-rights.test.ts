import { describe, expect, it } from 'vitest';
import {
  AccountService, DEFAULT_LEARN_OPTIONS, EXPORT_SCHEMA, LOCAL_STORES, SpeakUpError, UtteranceLog, deriveLearnedPhrases,
  rankPhrases, type AccountDataRepository,
} from '../src/index.js';
import { FakeClock, MemoryStore, SeqIds } from './fakes.js';

const said = (text: string, at: number) => ({ text, at });

describe('BE-21 learned phrases (local, never synced)', () => {
  it('learns lines spoken ≥ minCount times, most frequent first, latest spelling wins', () => {
    const log = [
      said('Open the window', 1), said('open the window.', 2), said('Open the window!', 3),
      said('Call Priya', 4), said('call priya', 5), said('Call Priya', 6), said('Call Priya', 7),
      said('Just once', 8), said('x'.repeat(200), 9), said('x'.repeat(200), 10), said('x'.repeat(200), 11),
    ];
    const learned = deriveLearnedPhrases(log);
    expect(learned.map((p) => p.text)).toEqual(['Call Priya', 'Open the window!']);
    expect(learned.every((p) => p.source === 'learned' && p.id.startsWith('learned-'))).toBe(true);
    expect(deriveLearnedPhrases(log)[0]!.id).toBe(learned[0]!.id); // stable ids
  });

  it('respects the limit and feeds the deterministic ranker', () => {
    const log = Array.from({ length: 60 }, (_, i) => Array.from({ length: 3 }, (_, j) => said(`phrase ${i}`, i * 10 + j))).flat();
    const learned = deriveLearnedPhrases(log);
    expect(learned).toHaveLength(DEFAULT_LEARN_OPTIONS.limit);
    expect(learned[0]!.text).toBe('phrase 59'); // ties broken by recency
    const pool = [...deriveLearnedPhrases([said('Call Priya', 1), said('Call Priya', 2), said('Call Priya', 3),
      said('Turn on the cricket', 4), said('Turn on the cricket', 5), said('Turn on the cricket', 6)])];
    const ranked = rankPhrases({ partnerTurn: 'Shall we watch the cricket?', phrases: pool, limit: 1 });
    expect(ranked[0]!.text).toBe('Turn on the cricket');
  });
});

class FakeAccountRepo implements AccountDataRepository {
  deletedFor: string[] = [];
  fail = false;
  async exportAll(uid: string) { return { user: { displayName: 'Sam' }, phrases: [{ id: 'p1', text: 'Yes' }], uid }; }
  async deleteAll(uid: string) {
    if (this.fail) throw new SpeakUpError('OFFLINE', 'offline', { retryable: true });
    this.deletedFor.push(uid);
    return { deleted: 7 };
  }
}

async function setup() {
  const store = new MemoryStore();
  const log = new UtteranceLog(store, new SeqIds());
  await log.append({ at: 1, text: 'I love you', origin: 'typed' });
  await store.set('suggestionCache', 'entries', [['k', { texts: ['x'] }, 1]]);
  const repo = new FakeAccountRepo();
  const clock = new FakeClock();
  clock.t = Date.UTC(2026, 10, 28);
  const svc = new AccountService(repo, log, store, clock);
  return { store, log, repo, svc };
}

describe('BE-22 export and erase (GDPR / DPDP)', () => {
  it('exports remote + local data as one portable JSON document', async () => {
    const { svc } = await setup();
    const out = JSON.parse(await svc.exportAll('u1'));
    expect(out.schema).toBe(EXPORT_SCHEMA);
    expect(out.exportedAt).toBe('2026-11-28T00:00:00.000Z');
    expect(out.remote.phrases).toHaveLength(1);
    expect(out.local.utterances.map((u: { text: string }) => u.text)).toEqual(['I love you']);
  });

  it('requires typed confirmation before erasing anything', async () => {
    const { svc, repo, log } = await setup();
    await expect(svc.eraseEverything('u1', 'yes')).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
    expect(repo.deletedFor).toEqual([]);
    expect(await log.list()).toHaveLength(1);
  });

  it('erases remote first, then every local store', async () => {
    const { svc, repo, log, store } = await setup();
    expect(await svc.eraseEverything('u1', 'delete')).toEqual({ remoteDeleted: 7 });
    expect(repo.deletedFor).toEqual(['u1']);
    expect(await log.list()).toEqual([]);
    for (const s of LOCAL_STORES) expect(await store.all(s)).toEqual([]);
  });

  it('keeps local data if the server erase fails (retry-safe)', async () => {
    const { svc, repo, log } = await setup();
    repo.fail = true;
    await expect(svc.eraseEverything('u1', 'DELETE')).rejects.toMatchObject({ code: 'OFFLINE' });
    expect(await log.list()).toHaveLength(1);
  });
});
