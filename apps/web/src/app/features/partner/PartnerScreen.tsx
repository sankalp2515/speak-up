/**
 * Partner view (docs/PRODUCT-DEPTH.md #5): the line the speaker just said, in very large type, for noisy rooms and
 * listeners with hearing loss. Same device only, so conversation content still never leaves the laptop:
 *  - "Show to them" overlay on the speaker's own screen (Flip turns it to face someone across the table);
 *  - a second window (#/partner) for an external monitor or TV, synced over BroadcastChannel (no network).
 */
import { useEffect, useRef, useState } from 'react';
import { Icon } from '../../ui/ui';
import './partner.css';

type Msg = { t: 'spoken'; text: string; at: number } | { t: 'composing'; v: boolean } | { t: 'hello' };
const CHANNEL = 'speakup-partner';

/** Speaker side: publishes spoken lines and "answering" to partner windows on this device. */
export function usePartnerBridge(lastSpoken: { text: string; at: number } | null, composing: boolean, _name: string, enabled: boolean): void {
  const ch = useRef<BroadcastChannel | null>(null);
  const latest = useRef({ lastSpoken, composing });
  latest.current = { lastSpoken, composing };
  useEffect(() => {
    if (!enabled || typeof BroadcastChannel !== 'function') return;
    const c = new BroadcastChannel(CHANNEL);
    ch.current = c;
    c.onmessage = (e: MessageEvent<Msg>) => {
      if (e.data.t !== 'hello') return; // a partner window opened: send it the current state
      if (latest.current.lastSpoken) c.postMessage({ t: 'spoken', ...latest.current.lastSpoken } satisfies Msg);
      c.postMessage({ t: 'composing', v: latest.current.composing } satisfies Msg);
    };
    return () => { c.close(); ch.current = null; };
  }, [enabled]);
  useEffect(() => { if (lastSpoken) ch.current?.postMessage({ t: 'spoken', ...lastSpoken } satisfies Msg); }, [lastSpoken]);
  useEffect(() => { ch.current?.postMessage({ t: 'composing', v: composing } satisfies Msg); }, [composing]);
}

export function openPartnerWindow(): void {
  window.open(`${location.pathname}#/partner`, 'speakup-partner', 'popup,width=1000,height=640');
}

function BigLine({ text, composing, name, flipped }: { text: string | null; composing: boolean; name: string; flipped: boolean }) {
  return (
    <div className={`partner__stage${flipped ? ' is-flipped' : ''}`}>
      <p className="partner__status mono" aria-live="polite">{composing ? `${name} is answering…` : text ? `${name} said` : `Waiting for ${name}`}</p>
      <p key={text ?? ''} className="partner__line" aria-live="assertive">{text ?? ' '}</p>
    </div>
  );
}

/** Second-window partner screen (#/partner). */
export function PartnerScreen({ name }: { name: string }) {
  const [line, setLine] = useState<string | null>(null);
  const [composing, setComposing] = useState(false);
  const [flipped, setFlipped] = useState(false);
  useEffect(() => {
    document.title = `${name} · Partner screen`;
    if (typeof BroadcastChannel !== 'function') return;
    const c = new BroadcastChannel(CHANNEL);
    c.onmessage = (e: MessageEvent<Msg>) => {
      if (e.data.t === 'spoken') { setLine(e.data.text); setComposing(false); }
      if (e.data.t === 'composing') setComposing(e.data.v);
    };
    c.postMessage({ t: 'hello' } satisfies Msg);
    return () => c.close();
  }, [name]);
  return (
    <main className="partner">
      <BigLine text={line} composing={composing} name={name} flipped={flipped} />
      <div className="partner__bar">
        <button type="button" className="chip-btn" onClick={() => setFlipped((f) => !f)} aria-pressed={flipped}>Flip</button>
        <span className="muted mono">Same device only · nothing is sent over the network</span>
      </div>
    </main>
  );
}

/** Full-screen overlay on the speaker's screen: tap anywhere to close. */
export function ShowToThem({ text, name, onClose }: { text: string; name: string; onClose: () => void }) {
  const [flipped, setFlipped] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="partner partner--overlay" role="dialog" aria-modal="true" aria-label={`${name} said`} tabIndex={-1} ref={ref} onClick={onClose}>
      <BigLine text={text} composing={false} name={name} flipped={flipped} />
      <div className="partner__bar" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="chip-btn" onClick={() => setFlipped((f) => !f)} aria-pressed={flipped}>Flip to face them</button>
        <button type="button" className="chip-btn" onClick={onClose}><Icon name="check" size={16} />Done</button>
      </div>
    </div>
  );
}
