/**
 * The landing page's demo engine. Three honest sources, always labelled on screen:
 *  - "recorded": real Gemini Nano output captured on our test laptop through Firebase AI Logic
 *    (hack/SPEED-TEST.md, hack/spike-latency/diag.out), replayed at the measured speed;
 *  - "phrasebank": the product's own deterministic fallback (rankPhrases over the default phrases),
 *    exactly what the app does when no model is available;
 *  - "device": live on-device inference (wired once a Firebase project is configured; see liveEngine.ts).
 * Nothing here sends what the visitor types anywhere.
 */
import { DEFAULT_PHRASES, normalize, rankPhrases } from '@speakup/core';

export type DemoSource = 'recorded' | 'phrasebank' | 'device';

export interface DemoResult {
  replies: string[];
  source: DemoSource;
  /** Time to the full set, ms (measured for live and phrase bank; recorded median for replays). */
  latencyMs: number;
}

export interface DemoEngine {
  readonly label: string;
  suggest(partnerTurn: string, onReply: (text: string, index: number) => void, signal: AbortSignal): Promise<DemoResult>;
  /** The finished set at once (first paint, reduced motion). */
  instant(partnerTurn: string): DemoResult;
}

/** Real on-device runs from the speed test (profile: Sam, retired teacher; wife Priya; daughter Maya). */
export const RECORDED: ReadonlyArray<{ turn: string; replies: string[] }> = [
  { turn: 'Do you want tea or coffee?', replies: ['Black, please. Always.', 'Coffee sounds perfect.', 'Tea, keep it simple.', "Coffee, that's the ticket."] },
  { turn: 'Should we watch the cricket tonight?', replies: ['Sounds good to me.', "Absolutely, let's do that.", "Perfect idea, let's watch.", 'Worth a good game.'] },
  { turn: 'Maya called, she wants to visit Sunday.', replies: ['Great! See her.', 'Sounds good, see Maya.', 'Sunday is perfect then.', 'Let her come over then.'] },
  { turn: 'What would you like for dinner?', replies: ['Just something simple.', 'Pizza sounds alright.', 'Nothing much tonight.', 'Whatever you fancy.'] },
];

/** Median time to a full set of four replies through the Firebase AI Logic SDK on the test laptop. */
export const RECORDED_MEDIAN_MS = 2400;

const wait = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal.aborted) return reject(signal.reason);
    const t = setTimeout(resolve, ms);
    signal.addEventListener('abort', () => { clearTimeout(t); reject(signal.reason); }, { once: true });
  });

export function findRecorded(turn: string): string[] | null {
  const n = normalize(turn);
  const hit = RECORDED.find((r) => normalize(r.turn) === n);
  return hit ? hit.replies : null;
}

/** Recorded replays for the preset questions, the phrase bank for anything typed. */
export class OfflineDemoEngine implements DemoEngine {
  readonly label = 'offline';

  instant(turn: string): DemoResult {
    const recorded = findRecorded(turn);
    if (recorded) return { replies: recorded, source: 'recorded', latencyMs: RECORDED_MEDIAN_MS };
    const t0 = performance.now();
    const replies = rankPhrases({ partnerTurn: turn, phrases: DEFAULT_PHRASES, limit: 4 }).map((p) => p.text);
    return { replies, source: 'phrasebank', latencyMs: Math.max(1, Math.round(performance.now() - t0)) };
  }

  async suggest(turn: string, onReply: (t: string, i: number) => void, signal: AbortSignal): Promise<DemoResult> {
    const recorded = findRecorded(turn);
    if (recorded) {
      // Replay at the measured pace: first reply at ~1.9 s, the rest streaming in by ~2.4 s.
      const times = [1900, 2070, 2240, 2400];
      let last = 0;
      for (let i = 0; i < recorded.length; i++) {
        await wait((times[i] ?? 2400) - last, signal);
        last = times[i] ?? 2400;
        onReply(recorded[i]!, i);
      }
      return { replies: recorded, source: 'recorded', latencyMs: RECORDED_MEDIAN_MS };
    }
    const started = performance.now();
    const replies = rankPhrases({ partnerTurn: turn, phrases: DEFAULT_PHRASES, limit: 4 }).map((p) => p.text);
    const measured = Math.max(1, Math.round(performance.now() - started));
    for (let i = 0; i < replies.length; i++) {
      await wait(90, signal); // visible stagger only; the ranking itself took `measured` ms
      onReply(replies[i]!, i);
    }
    return { replies, source: 'phrasebank', latencyMs: measured };
  }
}
