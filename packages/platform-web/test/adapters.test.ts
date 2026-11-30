import 'fake-indexeddb/auto';
import { describe, expect, it, vi } from 'vitest';
import { INVITE_ALPHABET, LOCAL_STORES, UtteranceLog, isValidInviteCode } from '@speakup/core';
import { CryptoIds, IndexedDbStore, RingTelemetry, createLocalStore } from '../src/index.js';
import { STORES } from '../src/storage/indexedDbStore.js';

describe('local store schema', () => {
  it('core erase (BE-22) clears exactly the stores IndexedDB creates', () => {
    expect([...LOCAL_STORES].sort()).toEqual([...STORES].sort());
  });
});

describe('IndexedDbStore', () => {
  it('round-trips values and returns all() in key order', async () => {
    const s = new IndexedDbStore();
    await s.set('kv', 'b', { v: 2 });
    await s.set('kv', 'a', { v: 1 });
    expect(await s.get('kv', 'a')).toEqual({ v: 1 });
    expect(await s.all('kv')).toEqual([{ v: 1 }, { v: 2 }]);
    await s.delete('kv', 'a');
    expect(await s.get('kv', 'a')).toBeUndefined();
    await s.clear('kv');
    expect(await s.all('kv')).toEqual([]);
  });

  it('backs the authorship log end-to-end (chronological, persistent)', async () => {
    const store = await createLocalStore();
    const log = new UtteranceLog(store, new CryptoIds());
    await log.append({ at: 2000, text: 'Second', origin: 'typed' });
    await log.append({ at: 1000, text: 'First', origin: 'suggested', source: 'device' });
    const reloaded = await new UtteranceLog(store, new CryptoIds()).list();
    expect(reloaded.map((u) => u.text)).toEqual(['First', 'Second']);
  });
});

describe('CryptoIds', () => {
  it('generates valid invite codes uniformly from the alphabet', () => {
    const ids = new CryptoIds();
    const counts = new Map<string, number>();
    for (let i = 0; i < 2000; i++) {
      const code = ids.random(10, INVITE_ALPHABET);
      expect(isValidInviteCode(code)).toBe(true);
      for (const c of code) counts.set(c, (counts.get(c) ?? 0) + 1);
    }
    expect(counts.size).toBe(INVITE_ALPHABET.length);
    const values = [...counts.values()];
    // 20,000 chars / 32 symbols ≈ 625 each; a biased generator would skew far beyond ±25 %.
    expect(Math.min(...values)).toBeGreaterThan(470);
    expect(Math.max(...values)).toBeLessThan(780);
  });
  it('ids are unique UUIDs', () => {
    const ids = new CryptoIds();
    expect(new Set(Array.from({ length: 1000 }, () => ids.id())).size).toBe(1000);
  });
});

describe('RingTelemetry', () => {
  it('bounds memory and computes p50/p95 per route', () => {
    const t = new RingTelemetry(50);
    for (let i = 1; i <= 100; i++) t.inference({ task: 'suggestReplies', route: 'device', outcome: 'ok', latencyMs: i * 10, at: i });
    expect(t.events).toHaveLength(50);
    const s = t.latencyStats().device!;
    expect(s.n).toBe(50);
    expect(s.p50).toBe(760);
    expect(s.p95).toBe(980);
  });
});

describe('WebSpeechOutput watchdog', () => {
  it('never leaves the speaker stuck when the browser drops the end event', async () => {
    const { WebSpeechOutput } = await import('../src/speech/webSpeech.js');
    vi.useFakeTimers();
    const g = globalThis as Record<string, unknown>;
    const prev = { synth: g.speechSynthesis, utt: g.SpeechSynthesisUtterance };
    g.SpeechSynthesisUtterance = class { voice = null; rate = 1; onend: (() => void) | null = null; onerror = null; constructor(public text: string) {} };
    g.speechSynthesis = { cancel: () => undefined, getVoices: () => [], speak: () => undefined }; // never fires onend
    try {
      let done = false;
      const p = new WebSpeechOutput().speak('Only if they have hot coffee.', {}).then(() => { done = true; });
      await vi.advanceTimersByTimeAsync(3000);
      expect(done).toBe(false); // still within the expected speaking time
      await vi.advanceTimersByTimeAsync(5000);
      await p;
      expect(done).toBe(true);
    } finally {
      g.speechSynthesis = prev.synth;
      g.SpeechSynthesisUtterance = prev.utt;
      vi.useRealTimers();
    }
  });
});
