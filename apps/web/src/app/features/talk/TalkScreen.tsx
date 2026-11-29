/**
 * Talk: the product's core loop (FE-02..05). Listen or type what was said → replies stream in →
 * choose, steer with initials or edit → Speak. Nothing is ever spoken without the Speak action.
 * Keyboard: 1–6 choose a reply, Ctrl+Enter speaks. Switch mode: one key moves a highlight, Enter acts.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_PHRASES, rankPhrases, type Intent, type Person, type Phrase, type RefineMode } from '@speakup/core';
import { SAMPLE_PHRASES, SAMPLE_PROFILE, SAMPLE_QUESTIONS } from './sample';
import { useConversation, useServices } from '../../services';
import { Icon, SourceBadge, errorText, useToast } from '../../ui/ui';
import { usePresence } from './usePresence';
import { ShowToThem, openPartnerWindow } from '../partner/PartnerScreen';
import { useScanning } from './useScanning';
import './talk.css';
import '../prepare/prepare.css';

/** The speaker picks the meaning; the model only finds the words (agency, docs/PRODUCT-DEPTH.md #1). */
const INTENTS: Array<[Intent, string]> = [['yes', 'Yes'], ['no', 'No'], ['later', 'Not now'], ['askBack', 'Ask back'], ['joke', 'Joke'], ['feeling', 'Feeling']];
/** One selection instead of editing (edit cost, #2). */
const REFINES: Array<[RefineMode, string]> = [['shorter', 'Shorter'], ['warmer', 'Warmer'], ['funnier', 'Funnier'], ['detail', 'More detail']];
const DOCTOR: Person = { name: 'Doctor', relation: 'doctor' };

export function TalkScreen() {
  const svc = useServices();
  const c = svc.conversation;
  const st = useConversation();
  const [typed, setTyped] = useState('');
  const [flash, setFlash] = useState(0);
  const [spoken, setSpoken] = useState(false);
  const [loadingSample, setLoadingSample] = useState(false);
  const [showing, setShowing] = useState(false);
  const toast = useToast();
  const hasProfile = (st.profile.version ?? 0) > 0;

  const trySam = async () => {
    setLoadingSample(true);
    try {
      // Apply locally first so the very next question already uses Sam's voice; persist in parallel.
      c.setProfile({ ...SAMPLE_PROFILE, version: (st.profile.version ?? 0) + 1 });
      await Promise.all([
        svc.profiles.save(svc.speakerUid, SAMPLE_PROFILE, st.profile.version ?? 0, svc.speakerUid),
        ...SAMPLE_PHRASES.map((p) => svc.phrases.add(svc.speakerUid, p.text, p.category, p.text === 'Righto.').catch(() => undefined)),
      ]);
      toast('Sam’s profile is loaded. Ask him something.');
    } catch (e) { toast(errorText(e)); } finally { setLoadingSample(false); }
  };
  const rootRef = useRef<HTMLDivElement>(null);
  const draftRef = useRef<HTMLTextAreaElement>(null);
  const switchMode = st.settings.accessMethod === 'switch';

  // Restart the draft highlight on every choice without remounting (keeps focus in the draft).
  useEffect(() => {
    const el = draftRef.current;
    if (!el || !flash) return;
    el.removeAttribute('data-flash');
    void el.offsetWidth;
    el.setAttribute('data-flash', '');
  }, [flash]);
  const scanIndex = useScanning(switchMode, st.settings.scanIntervalMs, rootRef);
  usePresence(svc, st.status === 'thinking' || st.draft.trim().length > 0);

  // Who's here (register, #4): the profile's people, plus a clinician.
  const people = useMemo<Person[]>(() => {
    const list = st.profile.people.slice(0, 4);
    return list.some((p) => /doctor|nurse|therap/i.test(p.relation)) ? list : [...list, DOCTOR];
  }, [st.profile.people]);
  const warming = st.deviceAvailability === 'available' && !st.deviceReady;

  const thinking = st.status === 'thinking';
  const speaking = st.status === 'speaking';
  const replyCount = st.settings.replyCount;

  // Quick phrases for this turn: the speaker's own (pinned and learned first), then the defaults.
  const quick = useMemo<Phrase[]>(() => {
    const pool = [...st.phrases, ...c.learnedPhrases(), ...DEFAULT_PHRASES];
    return rankPhrases({ partnerTurn: st.partnerTurn, phrases: pool, limit: 6 });
  }, [st.phrases, st.partnerTurn, c]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      const typing = t.matches('input, textarea, select, [contenteditable]');
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); void c.speak(); return; }
      if (!typing && !switchMode && /^[1-6]$/.test(e.key)) {
        const i = Number(e.key) - 1;
        if (c.store.getSnapshot().suggestions[i]) { e.preventDefault(); c.selectSuggestion(i); }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [c, switchMode]);

  const submitTyped = (text: string) => {
    const t = text.trim();
    if (!t) return;
    c.setPartnerTurn(t);
    setTyped('');
  };

  const deviceLine = (() => {
    if (st.modelDownloadProgress != null) return `Preparing on-device AI… ${Math.round(st.modelDownloadProgress * 100)}%`;
    switch (st.deviceAvailability) {
      case 'available': return svc.mode === 'demo' ? 'Demo AI is ready: recorded Gemini Nano runs and your phrases.' : 'Gemini Nano is ready on this device.';
      case 'downloadable': return 'On-device AI needs a one-time setup on this computer.';
      case 'downloading': return 'Gemini Nano is downloading.';
      case 'unavailable': return st.settings.allowCloud && !st.settings.strictLocal ? 'No on-device model here; cloud help is on.' : 'No on-device model here; your phrases will answer.';
      default: return 'Checking this device…';
    }
  })();

  return (
    <div className={`talk${switchMode ? ' talk--switch' : ''}`} ref={rootRef} data-scan-index={scanIndex}>
      {showing && st.lastSpoken && <ShowToThem text={st.lastSpoken.text} name={svc.displayName} onClose={() => setShowing(false)} />}
      {(st.deviceAvailability === 'downloadable' || st.modelDownloadProgress != null) && (
        <div className="banner talk__setup" role="status">
          <Icon name="spark" />
          <div className="talk__setup-text">
            <strong>{deviceLine}</strong>
            {st.modelDownloadProgress != null
              ? <div className="progress" style={{ '--p': st.modelDownloadProgress } as React.CSSProperties}><i /></div>
              : <span className="muted">{svc.mode === 'demo' ? 'Demo mode replays real on-device runs; connect Firebase for live Gemini Nano.' : 'It runs privately on this laptop. Takes a moment the first time.'}</span>}
          </div>
          {st.modelDownloadProgress == null && <button className="btn btn--primary" data-scan onClick={() => void c.warmUp()}>Prepare on-device AI</button>}
        </div>
      )}

      {!hasProfile && (
        <div className="banner talk__sample" role="region" aria-label="Try Speak Up as Sam">
          <Icon name="care" />
          <div className="talk__setup-text">
            <strong>New here? Try it as Sam.</strong>
            <span className="muted">Load a sample profile (a retired teacher with ALS, his wife Priya, cricket, dry humour) to hear replies in his voice. You can replace it in Caregivers.</span>
          </div>
          <button className="btn btn--primary" data-scan onClick={() => void trySam()} aria-busy={loadingSample}>Try it as Sam</button>
        </div>
      )}

      <section className="talk__partner card card--surface" aria-labelledby="partner-h">
        <div className="card__head">
          <div><h2 id="partner-h">They said</h2><p className="muted mono">{st.listening ? 'Listening' : st.speechMode === 'local' ? 'Speech recognition on this device' : st.speechMode === 'remote' ? 'Browser speech recognition' : 'Type what was said'}</p></div>
          <button
            className={`listen${st.listening ? ' is-on' : ''}`} data-scan type="button" aria-pressed={st.listening}
            onClick={() => (st.listening ? c.stopListening() : c.startListening())}
          >
            <Icon name={st.listening ? 'stop' : 'mic'} size={26} /><span>{st.listening ? 'Stop' : 'Listen'}</span>
          </button>
        </div>
        <div className="who" role="group" aria-label="Who are you talking with?">
          <span className="intents__label muted">Talking with</span>
          {people.map((p) => (
            <button key={p.name} type="button" className="chip-btn" data-scan aria-pressed={st.partner?.name === p.name} onClick={() => c.setConversationPartner(p)}>{p.name}</button>
          ))}
        </div>
        <p className={`talk__heard${st.partnerTurn ? '' : ' is-empty'}`} aria-live="polite">
          {st.partnerTurn || 'Press Listen, or type what was said below.'}
        </p>
        <form className="talk__type" onSubmit={(e) => { e.preventDefault(); submitTyped(typed); }}>
          <label className="sr-only" htmlFor="said">What they said</label>
          <input id="said" className="input" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Do you want tea or coffee?" maxLength={300} autoComplete="off" />
          <button className="btn btn--secondary" data-scan type="submit">Get replies</button>
        </form>
        {st.history.length > 0 && (
          <p className="talk__memory mono muted">
            <Icon name="data" size={16} /><span>Remembering {st.history.length} {st.history.length === 1 ? 'line' : 'lines'} of this conversation, on this device only.</span>
            <button type="button" className="linkish" onClick={() => c.newConversation()}>New conversation</button>
          </p>
        )}
        <div className="talk__samples" aria-label="Questions to try">
          {SAMPLE_QUESTIONS.map((q) => <button key={q} type="button" className="chip-btn" data-scan onClick={() => submitTyped(q)}>{q}</button>)}
        </div>
      </section>

      <section className="talk__replies" aria-labelledby="replies-h">
        <div className="talk__replies-head">
          <h2 id="replies-h">Your replies</h2>
          <div className="row">
            <button type="button" className="chip-btn intent intent--energy" data-scan aria-pressed={st.brief} onClick={() => c.setBrief(!st.brief)} title="Fewer, shorter replies when you are tired">Low energy</button>
            {warming && <span className="badge" title="Gemini Nano is loading on this device; until it is ready, replies come from the cloud if you allow it, otherwise from your phrases">Loading Gemini Nano…</span>}
            {thinking && <span className="badge">Drafting…</span>}
            {!thinking && <SourceBadge source={st.suggestionSource} latencyMs={st.suggestionLatencyMs} demo={svc.mode === 'demo'} />}
          </div>
        </div>
        {st.fatigueHint && !st.brief && (
          <div className="banner talk__fatigue" role="status">
            <span>Replies are taking longer than usual. Fewer, shorter ones?</span>
            <div className="row">
              <button type="button" className="btn btn--primary" data-scan onClick={() => c.setBrief(true)}>Low energy</button>
              <button type="button" className="btn btn--secondary" data-scan onClick={() => c.dismissFatigueHint()}>Not now</button>
            </div>
          </div>
        )}
        <div className="intents" role="group" aria-label="What do you mean? The replies follow">
          <span className="intents__label muted">I mean</span>
          {INTENTS.map(([id, label]) => (
            <button key={id} type="button" className="chip-btn intent" data-scan aria-pressed={st.intent === id} onClick={() => c.setIntent(id)}>{label}</button>
          ))}
        </div>
        {!st.settings.suggestionsEnabled ? (
          <p className="banner">Suggestions are off. Type below or use your phrases. You can turn them on in Settings.</p>
        ) : (
          <ol className="tiles" aria-live="polite" aria-busy={thinking}>
            {st.suggestions.length === 0 && !thinking && <li className="tiles__empty muted">Replies appear here about two seconds after they speak.{c.preparedCount() ? ` ${c.preparedCount()} prepared answers are ready.` : <> Seeing a doctor or family soon? <a href="#/prepare">Prepare your answers</a>.</>}</li>}
            {thinking && st.suggestions.length === 0 && Array.from({ length: replyCount }, (_, i) => <li key={`s${i}`} className="tile skeleton" aria-hidden="true" />)}
            {st.suggestions.map((s, i) => (
              <li key={`${st.partnerTurn}-${st.initials}-${i}`} style={{ '--i': i } as React.CSSProperties}>
                <button
                  type="button" className="tile" data-scan aria-pressed={st.draft === s.text && st.draftOrigin !== 'typed'}
                  onClick={() => { c.selectSuggestion(i); setFlash((n) => n + 1); draftRef.current?.focus({ preventScroll: true }); }}
                >
                  <span className="tile__n" aria-hidden="true">{i + 1}</span>
                  <span className="tile__text">{s.text}</span>
                  {s.prepared ? <span className="tile__prep" title="You prepared this answer in Prepare">prepared</span>
                    : s.ownWords && <span className="tile__own" title="You have said this before: drafted from your own words, kept on this device">your words</span>}
                </button>
              </li>
            ))}
          </ol>
        )}
        <div className="field talk__initials">
          <label htmlFor="initials">Steer with initials</label>
          <input id="initials" className="input mono-input" value={st.initials} onChange={(e) => c.setInitials(e.target.value)} placeholder="t b g → “Tired, but good.”" autoComplete="off" />
        </div>
      </section>

      <section className="talk__compose card" aria-labelledby="compose-h">
        <div className="card__head">
          <h2 id="compose-h">You’ll say</h2>
          {st.draft && <span className={`tag tag--${st.draftOrigin}`}>{st.draftOrigin}</span>}
        </div>
        <label className="sr-only" htmlFor="draft">Text to speak</label>
        <textarea
          id="draft" ref={draftRef} className="textarea talk__draft" value={st.draft} placeholder="Choose a reply, or type your own."
          onChange={(e) => c.editDraft(e.target.value)} rows={2} maxLength={500}
        />
        {st.draft.trim() && (
          <div className="refine" role="group" aria-label="Change this line in one tap">
            {REFINES.map(([id, label]) => (
              <button key={id} type="button" className="chip-btn" data-scan aria-busy={st.refining === id} disabled={st.refining != null} onClick={() => void c.refineDraft(id)}>
                {st.refining === id ? 'Rewriting…' : label}
              </button>
            ))}
          </div>
        )}
        {st.alternatives.length > 0 && (
          <div className="alts" aria-live="polite">
            <div className="row alts__head"><span className="muted">Pick one</span><SourceBadge source={st.alternativesSource} demo={svc.mode === 'demo'} /></div>
            {st.alternatives.map((a, i) => (
              <button key={a} type="button" className="alt" data-scan style={{ '--i': i } as React.CSSProperties} onClick={() => { c.useAlternative(i); setFlash((n) => n + 1); }}>{a}</button>
            ))}
          </div>
        )}
        {st.error && <p className="banner banner--warn" role="alert"><Icon name="info" />{errorText(st.error)}</p>}
        <div className="row talk__actions">
          {speaking
            ? <button className="btn btn--secondary btn--lg" data-scan onClick={() => c.stopSpeaking()}><Icon name="stop" />Stop speaking</button>
            : <button className="btn btn--primary btn--lg talk__speak" data-scan data-spoken={spoken ? '' : undefined} onClick={() => { if (!st.draft.trim()) { draftRef.current?.focus(); return; } void c.speak().then(() => { setSpoken(true); setTimeout(() => setSpoken(false), 1200); }); }}><Icon name={spoken ? 'check' : 'speak'} />{spoken ? 'Spoken' : 'Speak'}</button>}
          {st.lastSpoken && <button type="button" className="btn btn--secondary" data-scan onClick={() => setShowing(true)} title="Show the last line in large type, for noisy rooms or hearing loss">Show to them</button>}
          <button type="button" className="linkish talk__partner-link" onClick={openPartnerWindow} title="A second window for an external screen or TV; same device only">Partner screen</button>
          <span className="muted mono talk__hint">Ctrl + Enter</span>
        </div>
      </section>

      <section className="talk__phrases" aria-labelledby="quick-h">
        <h2 id="quick-h" className="sr-only">Quick phrases</h2>
        <div className="phrase-rail">
          {quick.map((p) => <button key={p.id} type="button" className="chip-btn chip-btn--lg" data-scan onClick={() => void c.speakPhrase(p.text)}>{p.text}</button>)}
        </div>
      </section>
    </div>
  );
}
