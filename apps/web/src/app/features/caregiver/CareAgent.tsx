/**
 * Care assistant (docs/PRODUCT-DEPTH.md #7): an agent for caregivers and speech therapists. Gemini (cloud, App Check)
 * plans; the tools run here, in the browser, against the profile, the phrases and content-free counters only.
 * Every tool call is shown, and a proposed phrase pack is saved only when the caregiver presses Save.
 */
import { useRef, useState } from 'react';
import { runCaregiverAgent, type AgentResult, type AgentTraceEntry, type Phrase } from '@speakup/core';
import { useServices } from '../../services';
import { Icon, errorText, useToast } from '../../ui/ui';

const ASKS = [
  'Prepare for Thursday’s neurology appointment',
  'How was this week?',
  'Get ready for a family dinner on Sunday',
];
const TOOL_LABEL: Record<string, string> = {
  getUsageSummary: 'Read usage counters', getStyleProfile: 'Read style profile', listPhrases: 'Read saved phrases', proposePhrasePack: 'Staged a phrase pack',
};

export function CareAgent({ speakerUid, name }: { speakerUid: string; name: string }) {
  const svc = useServices();
  const toast = useToast();
  const [ask, setAsk] = useState(ASKS[0]!);
  const [busy, setBusy] = useState(false);
  const [trace, setTrace] = useState<AgentTraceEntry[]>([]);
  const [result, setResult] = useState<AgentResult | null>(null);
  const [saved, setSaved] = useState(false);
  const abort = useRef<AbortController | null>(null);

  const runAgent = async (request: string) => {
    abort.current?.abort();
    const ac = new AbortController();
    abort.current = ac;
    setBusy(true); setTrace([]); setResult(null); setSaved(false);
    try {
      const day = (d: Date) => d.toISOString().slice(0, 10);
      const r = await runCaregiverAgent(svc.agentModel, {
        speakerName: name,
        profile: () => svc.profiles.current(speakerUid),
        phrases: () => new Promise<Phrase[]>((resolve) => { const off = svc.phrases.subscribe(speakerUid, (p) => { resolve(p); queueMicrotask(off); }); }),
        metrics: (days) => svc.metricsRepo.range(speakerUid, day(new Date(Date.now() - (days - 1) * 86_400_000)), day(new Date())),
      }, request, { signal: ac.signal, onTrace: setTrace });
      setResult(r);
    } catch (e) {
      if (!ac.signal.aborted) toast(errorText(e));
    } finally { if (abort.current === ac) setBusy(false); }
  };

  const savePack = async () => {
    if (!result?.stagedPack) return;
    await Promise.all(result.stagedPack.phrases.map((p) => svc.phrases.add(speakerUid, p, result.stagedPack!.title).catch(() => undefined)));
    setSaved(true);
    toast(`${result.stagedPack.phrases.length} phrases added to ${name}’s phrases`);
  };

  return (
    <section className="card agent" aria-labelledby="agent-h">
      <div className="card__head">
        <div>
          <h2 id="agent-h">Care assistant</h2>
          <p className="muted">Prepares appointments and explains the week. It can read the profile, the phrases and content-free counts, never what {name} said. {svc.mode === 'demo' ? 'Demo agent (no model): a fixed plan over the same tools.' : 'Gemini plans; the tools run in your browser.'}</p>
        </div>
      </div>
      <div className="talk__samples">
        {ASKS.map((a) => <button key={a} type="button" className="chip-btn" aria-pressed={ask === a} onClick={() => setAsk(a)}>{a}</button>)}
      </div>
      <form className="talk__type" onSubmit={(e) => { e.preventDefault(); void runAgent(ask); }}>
        <label className="sr-only" htmlFor="agent-ask">Ask the care assistant</label>
        <input id="agent-ask" className="input" value={ask} onChange={(e) => setAsk(e.target.value)} maxLength={300} />
        <button className="btn btn--primary" type="submit" aria-busy={busy}><Icon name="spark" />{busy ? 'Working…' : 'Ask'}</button>
      </form>
      {trace.length > 0 && (
        <ol className="agent__trace" aria-label="What the assistant did">
          {trace.map((t, i) => (
            <li key={i} style={{ '--i': i } as React.CSSProperties}><span className="mono">{t.tool}</span><span>{TOOL_LABEL[t.tool] ?? t.tool}: {t.summary}</span></li>
          ))}
        </ol>
      )}
      {result && <div className="agent__answer">{result.text.split('\n').map((l, i) => <p key={i}>{l}</p>)}</div>}
      {result?.stagedPack && result.stagedPack.phrases.length > 0 && (
        <div className="agent__pack">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <strong>{result.stagedPack.title}</strong>
            <button className="btn btn--secondary" onClick={() => void savePack()} disabled={saved}><Icon name={saved ? 'check' : 'plus'} />{saved ? 'Saved' : `Save ${result.stagedPack.phrases.length} phrases`}</button>
          </div>
          <ul>{result.stagedPack.phrases.map((p) => <li key={p}>{p}</li>)}</ul>
        </div>
      )}
    </section>
  );
}
