/**
 * Speed trial (FE-11, JR-08): five real turns through the real engine. Each reply is timed from the moment the
 * question appears to the Speak tap, then compared with typing the same words at ALS typing speed
 * (under 10 words a minute, Trnka et al. 2007). Nothing here is simulated except that baseline.
 */
import { useEffect, useRef, useState } from 'react';
import { useConversation, useServices } from '../../services';
import { Icon, SourceBadge } from '../../ui/ui';
import { SAMPLE_QUESTIONS } from '../talk/sample';
import './trial.css';

const QUESTIONS = [...SAMPLE_QUESTIONS, 'How are you feeling today?'];
const BASELINE_WPM = 10;
interface Turn { question: string; reply: string; seconds: number; origin: string; words: number }

const words = (t: string) => t.trim().split(/\s+/).filter(Boolean).length;
const fmt = (s: number) => (s >= 60 ? `${Math.floor(s / 60)} min ${Math.round(s % 60)} s` : `${s.toFixed(1)} s`);

export function TrialScreen() {
  const svc = useServices();
  const c = svc.conversation;
  const st = useConversation();
  const [step, setStep] = useState(-1); // -1 intro, 0..4 turns, 5 result
  const [turns, setTurns] = useState<Turn[]>([]);
  const [typed, setTyped] = useState('');
  const t0 = useRef(0);

  useEffect(() => {
    if (step >= 0 && step < QUESTIONS.length) {
      c.editDraft('');
      setTyped('');
      c.setPartnerTurn(QUESTIONS[step]!);
      t0.current = performance.now();
    }
  }, [step, c]);

  const answer = (text: string, origin: string) => {
    const seconds = (performance.now() - t0.current) / 1000;
    void c.speakPhrase(text); // speaks and logs; the timing stops at the tap, not at the end of speech
    setTurns((ts) => [...ts, { question: QUESTIONS[step]!, reply: text, seconds, origin, words: words(text) }]);
    setStep((n) => n + 1);
  };

  if (step === -1) {
    return (
      <section className="card trial-intro" aria-labelledby="trial-h">
        <h2 id="trial-h">How fast can you answer?</h2>
        <p className="lead">Five questions, the kind a family asks every day. Answer each one with Speak Up: choose a reply, or type your own. We time you from question to Speak and compare it with typing the same words at ALS typing speed.</p>
        <ul className="promise">
          <li><Icon name="check" /><span>Uses the real reply engine on this device ({svc.mode === 'demo' ? 'demo mode' : 'live'}).</span></li>
          <li><Icon name="check" /><span>Baseline: {BASELINE_WPM} words a minute, a typical rate with a speech device.</span></li>
        </ul>
        <div><button className="btn btn--primary btn--lg" onClick={() => { setTurns([]); setStep(0); }}><Icon name="arrow" />Start the trial</button></div>
      </section>
    );
  }

  if (step >= QUESTIONS.length) {
    const total = turns.reduce((a, t) => a + t.seconds, 0);
    const baseline = turns.reduce((a, t) => a + (t.words / BASELINE_WPM) * 60, 0);
    const faster = baseline > 0 ? Math.max(0, Math.round((1 - total / baseline) * 100)) : 0;
    const chosen = turns.filter((t) => t.origin === 'suggested').length;
    return (
      <div className="page-stack">
        <section className="trial-result" aria-labelledby="res-h">
          <p className="mono trial-result__kicker">Speed trial result</p>
          <h2 id="res-h" className="trial-result__h"><span>{fmt(total)}</span> with Speak Up</h2>
          <p className="trial-result__vs">Typing the same {turns.reduce((a, t) => a + t.words, 0)} words at {BASELINE_WPM} words a minute: <strong>{fmt(baseline)}</strong></p>
          <div className="trial-bars" aria-hidden="true">
            <div><span>Speak Up</span><i style={{ '--w': Math.max(0.02, total / Math.max(baseline, total)) } as React.CSSProperties} className="is-su" /></div>
            <div><span>Typing</span><i style={{ '--w': baseline / Math.max(baseline, total) } as React.CSSProperties} /></div>
          </div>
          <p className="trial-result__big">{faster}% faster · {chosen} of {turns.length} replies chosen, not typed</p>
        </section>
        <section className="card" aria-labelledby="turns-h">
          <h2 id="turns-h">Your answers</h2>
          <ul className="list">{turns.map((t) => (
            <li key={t.question}><span className="trial-q">{t.question}<br /><strong>{t.reply}</strong></span><span className={`tag tag--${t.origin}`}>{t.origin === 'suggested' ? 'chosen' : t.origin}</span><span className="mono">{t.seconds.toFixed(1)} s</span></li>
          ))}</ul>
          <div><button className="btn btn--secondary" onClick={() => { setTurns([]); setStep(0); }}>Run it again</button></div>
        </section>
      </div>
    );
  }

  const thinking = st.status === 'thinking';
  return (
    <section className="card trial-turn" aria-labelledby="q-h">
      <div className="card__head">
        <p className="mono muted">Question {step + 1} of {QUESTIONS.length}</p>
        {!thinking && <SourceBadge source={st.suggestionSource} latencyMs={st.suggestionLatencyMs} demo={svc.mode === 'demo'} />}
      </div>
      <h2 id="q-h" className="trial-q-big">“{QUESTIONS[step]}”</h2>
      <ol className="tiles" aria-live="polite" aria-busy={thinking}>
        {thinking && st.suggestions.length === 0 && Array.from({ length: 4 }, (_, i) => <li key={`s${i}`} className="tile skeleton" aria-hidden="true" />)}
        {st.suggestions.map((s, i) => (
          <li key={`${step}-${i}`} style={{ '--i': i } as React.CSSProperties}>
            <button type="button" className="tile" onClick={() => { c.countSelection(); answer(s.text, 'suggested'); }}>
              <span className="tile__n" aria-hidden="true">{i + 1}</span><span className="tile__text">{s.text}</span>
            </button>
          </li>
        ))}
      </ol>
      <form className="talk__type" onSubmit={(e) => { e.preventDefault(); if (typed.trim()) answer(typed.trim(), 'typed'); }}>
        <label className="sr-only" htmlFor="trial-type">Or type your own reply</label>
        <input id="trial-type" className="input" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Or type your own reply" autoComplete="off" />
        <button className="btn btn--secondary" type="submit">Speak it</button>
      </form>
    </section>
  );
}
