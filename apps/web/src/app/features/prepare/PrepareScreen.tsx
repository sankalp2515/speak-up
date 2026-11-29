/**
 * Prepare: get ready for a conversation that matters, in your own words (docs/PREP-PROPOSAL.md).
 * Talk helps in the moment; Prepare helps before it, and what you prepare comes back in Talk.
 * The AI never writes the answer first: the partner asks, you answer, edits improve YOUR answer.
 */
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { PrepState, RefineMode, StoryLine } from '@speakup/core';
import { useConversation, useServices } from '../../services';
import { Icon, SourceBadge, errorText, useToast } from '../../ui/ui';
import { useDictation } from './useDictation';
import './prepare.css';

const TIGHTEN: Array<[RefineMode, string]> = [['shorter', 'Shorter'], ['clearer', 'Clearer'], ['example', 'Add an example'], ['lead', 'Lead with the point']];

function usePrep(): PrepState {
  const { prep } = useServices();
  return useSyncExternalStore(prep.store.subscribe, prep.store.getSnapshot, prep.store.getSnapshot);
}

function CueDots({ cue }: { cue: StoryLine['cue'] }) {
  const label = ['Learned: no help needed', 'Needs the point only', 'Needs the first words', 'New: full answer shown'][cue];
  return <span className="cue" title={label} aria-label={label}>{[0, 1, 2].map((i) => <i key={i} className={i < 3 - cue ? 'is-on' : ''} />)}</span>;
}

export function PrepareScreen() {
  const svc = useServices();
  const p = svc.prep;
  const st = usePrep();
  const conv = useConversation();
  const toast = useToast();
  const [customTitle, setCustomTitle] = useState('');
  const [customContext, setCustomContext] = useState('');
  const answerRef = useRef<HTMLTextAreaElement>(null);
  const scenarios = p.allScenarios();
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    st.bank.forEach((l) => m.set(l.scenarioId, (m.get(l.scenarioId) ?? 0) + 1));
    return m;
  }, [st.bank]);
  const dictate = useDictation((text) => (st.practice ? p.setAttempt(text) : p.setAnswer(text)));

  useEffect(() => { if (!st.scenario && !st.practice) p.choose(scenarios[0]!.id); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async () => {
    const l = await p.save();
    if (l) toast('Saved to your words. Talk will offer it when this comes up.');
  };
  const hear = (text: string) => void svc.speechOut.speak(text, { voiceURI: conv.settings.voiceURI || undefined, rate: conv.settings.rate });
  const lines = st.bank.filter((l) => l.scenarioId === st.scenario?.id);
  const fb = st.feedback;

  return (
    <div className="prep">
      <aside className="prep__side" aria-label="Situations">
        <h2 className="sr-only">Situations</h2>
        <ul className="prep__list">
          {scenarios.map((s) => (
            <li key={s.id}>
              <button type="button" className="prep__sit" data-scan aria-pressed={st.scenario?.id === s.id && !st.practice} onClick={() => p.choose(s.id)}>
                <span className="prep__sit-title">{s.title}</span>
                <span className="muted mono">{s.who}{counts.get(s.id) ? ` · ${counts.get(s.id)} ready` : ''}</span>
              </button>
            </li>
          ))}
        </ul>
        <form className="prep__custom" onSubmit={(e) => { e.preventDefault(); if (customTitle.trim()) { p.addCustom(customTitle, customContext); setCustomTitle(''); setCustomContext(''); } }}>
          <label htmlFor="sit-title" style={{ fontWeight: 500 }}>Your own situation</label>
          <input id="sit-title" className="input" value={customTitle} onChange={(e) => setCustomTitle(e.target.value)} placeholder="Asking the landlord for a ramp" maxLength={60} />
          <input className="input" aria-label="What will happen" value={customContext} onChange={(e) => setCustomContext(e.target.value)} placeholder="What will happen (optional)" maxLength={300} />
          <button className="btn btn--secondary" type="submit"><Icon name="plus" />Add</button>
        </form>
        <button type="button" className="btn btn--primary prep__practise" data-scan disabled={!st.dueCount} onClick={() => void p.startPractice()}>
          <Icon name="spark" />Practise {st.dueCount ? `(${st.dueCount} ready)` : ''}
        </button>
      </aside>

      {st.practice ? (
        <section className="card prep__main" aria-labelledby="pr-h">
          <div className="card__head"><h2 id="pr-h">Practise</h2><CueDots cue={st.practice.line.cue} /></div>
          <p className="prep__asks mono muted">{scenarios.find((s) => s.id === st.practice!.line.scenarioId)?.who ?? 'They'} ask</p>
          <p className="prep__q">{st.practice.line.question}</p>
          <div className="prep__cue" aria-live="polite">
            {st.practice.result === 'again' ? <><span className="muted">Your answer:</span> {st.practice.line.answer}</>
              : st.practice.cue ? <><span className="muted">Hint:</span> {st.practice.cue}</> : <span className="muted">No hint this time. You have got this.</span>}
          </div>
          {st.practice.result === null ? (
            <>
              <label className="sr-only" htmlFor="attempt">Your answer</label>
              <textarea id="attempt" className="textarea" rows={4} value={st.practice.attempt} onChange={(e) => p.setAttempt(e.target.value)} placeholder="Say it or type it, in your own words." />
              <div className="row prep__actions">
                <button className="btn btn--primary" data-scan onClick={() => void p.submitAttempt()} disabled={!st.practice.attempt.trim()}>Check</button>
                {dictate.supported && <button className="btn btn--secondary" data-scan aria-pressed={dictate.on} onClick={dictate.toggle}><Icon name={dictate.on ? 'stop' : 'mic'} />{dictate.on ? 'Stop' : 'Say it'}</button>}
                <button className="linkish" onClick={() => p.endPractice()}>Done</button>
              </div>
            </>
          ) : (
            <div className="row prep__actions">
              <span className={`badge ${st.practice.result === 'recalled' ? 'badge--device' : 'badge--warn'}`}>{st.practice.result === 'recalled' ? 'You remembered it. Less help next time.' : 'Not yet. It will come back sooner.'}</span>
              <button className="btn btn--primary" data-scan onClick={() => void p.nextPractice().then((more) => { if (!more) toast('All practised for now.'); })}>Next</button>
              <button className="linkish" onClick={() => p.endPractice()}>Done</button>
            </div>
          )}
        </section>
      ) : st.scenario && (
        <section className="card prep__main" aria-labelledby="q-h">
          <div className="card__head">
            <div>
              <p className="prep__asks mono muted">{st.isFollowUp ? `${st.scenario.who} follows up` : `${st.scenario.who} asks · ${st.index + 1} of ${st.scenario.questions.length}`}</p>
              <h2 id="q-h" className="prep__q">{st.question}</h2>
            </div>
            <button className="icon-btn" data-scan onClick={() => hear(st.question)} aria-label="Hear the question"><Icon name="speak" /></button>
          </div>

          <div className="field">
            <label htmlFor="point">The one thing I want them to know <span className="muted">(optional)</span></label>
            <input id="point" className="input" value={st.message} onChange={(e) => p.setMessage(e.target.value)} placeholder="My breathing is worse at night" maxLength={160} />
          </div>

          <div className="field">
            <label htmlFor="answer">Your answer, in your own words</label>
            <textarea id="answer" ref={answerRef} className="textarea prep__answer" rows={5} value={st.answer} onChange={(e) => p.setAnswer(e.target.value)} placeholder="Take your time. Nothing is suggested until you have written it." />
            <div className="row prep__meta">
              {dictate.supported && <button type="button" className="chip-btn" data-scan aria-pressed={dictate.on} onClick={dictate.toggle}><Icon name={dictate.on ? 'stop' : 'mic'} size={16} />{dictate.on ? 'Stop' : 'Say it'}</button>}
              {fb && (
                <span className="muted prep__fb" aria-live="polite">
                  {fb.words} words · {fb.length === 'good' ? 'a comfortable length' : fb.length === 'short' ? 'short: add a detail if you like' : 'long: try Shorter'}
                  {fb.landed !== null && <> · {fb.landed ? 'your point is in it' : 'your point is not in it yet'}</>}
                </span>
              )}
            </div>
          </div>

          {st.answer.trim() && (
            <div className="refine" role="group" aria-label="Improve your answer in one tap">
              {TIGHTEN.map(([id, label]) => (
                <button key={id} type="button" className="chip-btn" data-scan aria-busy={st.tightening === id} disabled={st.tightening != null} onClick={() => void p.tighten(id)}>{st.tightening === id ? 'Working…' : label}</button>
              ))}
            </div>
          )}
          {st.alternatives.length > 0 && (
            <div className="alts" aria-live="polite">
              <div className="row alts__head"><span className="muted">Still your words. Pick one, or keep yours.</span><SourceBadge source={st.alternativesSource} demo={svc.mode === 'demo'} /></div>
              {st.alternatives.map((a, i) => <button key={a} type="button" className="alt" data-scan style={{ '--i': i } as React.CSSProperties} onClick={() => p.useAlternative(i)}>{a}</button>)}
            </div>
          )}
          {st.error && <p className="banner" role="status"><Icon name="info" />{st.error.code === 'NO_ALTERNATIVE' || st.error.code === 'NO_FOLLOW_UP' ? st.error.message : errorText(st.error)}</p>}

          <div className="row prep__actions">
            <button className="btn btn--primary" data-scan onClick={() => void save()} disabled={!st.answer.trim()}><Icon name="check" />{st.editingId ? 'Update my answer' : 'Save to my words'}</button>
            <button className="btn btn--secondary" data-scan onClick={() => void p.askFollowUp()} disabled={!st.answer.trim() || st.asking} aria-busy={st.asking}>{st.asking ? 'Thinking…' : 'Ask me a follow-up'}</button>
            <button className="linkish" data-scan onClick={() => p.next()}>Next question</button>
          </div>
          <p className="muted prep__note"><Icon name="data" size={16} />Your answers stay on this laptop. In Talk, when someone asks something like this, your answer comes up first, marked “prepared”.</p>

          {lines.length > 0 && (
            <div className="prep__bank">
              <h3>Ready for {st.scenario.title.toLowerCase()}</h3>
              <ul>
                {lines.map((l) => (
                  <li key={l.id}>
                    <div><p className="prep__bank-q">{l.question}</p><p className="muted">{l.answer.length > 140 ? `${l.answer.slice(0, 140)}…` : l.answer}</p></div>
                    <CueDots cue={l.cue} />
                    <button className="icon-btn" onClick={() => void p.remove(l.id)} aria-label={`Delete the answer to: ${l.question}`}><Icon name="trash" /></button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
