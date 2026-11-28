/** The private authorship log (BE-13, FE-08): what was said and how (chosen, edited, typed, phrase). Local only. */
import { useEffect, useState } from 'react';
import type { Utterance } from '@speakup/core';
import { useConversation, useServices } from '../../services';
import { EmptyState, ErrorState, Icon, downloadText, useToast } from '../../ui/ui';

const ORIGIN: Record<Utterance['origin'], string> = { suggested: 'chosen', edited: 'edited', typed: 'typed', phrase: 'phrase' };

export function LogScreen() {
  const svc = useServices();
  const st = useConversation();
  const toast = useToast();
  const [items, setItems] = useState<Utterance[] | null>(null);
  const [error, setError] = useState<unknown>(null);

  const load = () => { setError(null); svc.log.recent(500).then(setItems, setError); };
  useEffect(load, [svc, st.status]);

  const counts = (items ?? []).reduce<Record<string, number>>((m, u) => ((m[u.origin] = (m[u.origin] ?? 0) + 1), m), {});
  const total = items?.length ?? 0;
  const aided = (counts.suggested ?? 0) + (counts.edited ?? 0);

  return (
    <div className="page-stack">
      <div className="stats">
        <div className="stat"><span className="stat__n">{total}</span><span className="muted">lines spoken</span></div>
        <div className="stat"><span className="stat__n">{total ? Math.round((aided / total) * 100) : 0}%</span><span className="muted">from a drafted reply</span></div>
        <div className="stat"><span className="stat__n">{counts.edited ?? 0}</span><span className="muted">edited before speaking</span></div>
        <div className="stat"><span className="stat__n">{counts.typed ?? 0}</span><span className="muted">typed</span></div>
      </div>
      <section className="card" aria-labelledby="log-h">
        <div className="card__head">
          <div><h2 id="log-h">What you said</h2><p className="muted">Kept on this device only. Each line shows how it was made.</p></div>
          <div className="row">
            <button className="btn btn--secondary" disabled={!total} onClick={() => void svc.log.exportJson().then((t) => downloadText(`speakup-log-${new Date().toISOString().slice(0, 10)}.json`, t))}><Icon name="download" />Export</button>
          </div>
        </div>
        {error ? <ErrorState error={error} onRetry={load} />
          : items === null ? <div className="skeleton" style={{ height: 180 }} />
          : items.length === 0 ? <EmptyState title="Nothing said yet">Lines you speak in Talk appear here, marked chosen, edited, typed or phrase.</EmptyState>
          : <ul className="list">
            {items.map((u) => (
              <li key={u.id} className="log-row">
                <span className={`tag tag--${u.origin}`}>{ORIGIN[u.origin]}</span>
                <span className="log-text"><span>{u.text}</span>{u.partnerTurn && <span className="muted log-q">Reply to “{u.partnerTurn}”</span>}</span>
                <span className="mono muted log-meta">{u.source ? `${u.source}${u.suggestionLatencyMs ? ` · ${(u.suggestionLatencyMs / 1000).toFixed(1)} s` : ''} · ` : ''}{new Date(u.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
              </li>
            ))}
          </ul>}
        {!!total && <button className="btn btn--ghost" onClick={() => { if (confirm('Clear the whole log on this device? This cannot be undone.')) void svc.log.clear().then(() => { load(); toast('Log cleared'); }); }}><Icon name="trash" />Clear the log</button>}
      </section>
    </div>
  );
}
