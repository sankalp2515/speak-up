/**
 * Live circle-of-care status (docs/PRODUCT-DEPTH.md #5, #6): a Help alert the moment the speaker presses Help,
 * and "is answering…" while they compose. Content-free on the wire: a kind, a boolean and a time.
 * Browser notifications are opt-in (the caregiver grants them here) and work while this tab is open.
 */
import { useEffect, useRef, useState } from 'react';
import type { CareAlert, Presence } from '@speakup/core';
import { useServices } from '../../services';
import { Icon, useToast } from '../../ui/ui';
import './caregiver.css';

const RECENT_MS = 15 * 60_000;
const PUSH_KEY = 'speakup.pushEnabled';
const pushStored = () => { try { return localStorage.getItem(PUSH_KEY) === '1'; } catch { return false; } };
const fmtTime = (t: number) => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

function chime() {
  try {
    const ctx = new AudioContext();
    [0, 0.22].forEach((offset) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + offset);
      g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + offset + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + offset + 0.18);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + offset);
      o.stop(ctx.currentTime + offset + 0.2);
    });
  } catch { /* audio blocked until a gesture: the banner still shows */ }
}

export function CareStatus({ speakerUid, name }: { speakerUid: string; name: string }) {
  const svc = useServices();
  const toast = useToast();
  const [pushOn, setPushOn] = useState(pushStored());
  const [pushBusy, setPushBusy] = useState(false);
  const [alerts, setAlerts] = useState<CareAlert[]>([]);
  const [presence, setPresence] = useState<Presence | null>(null);
  const [ack, setAck] = useState<string | null>(null);
  const [perm, setPerm] = useState<NotificationPermission | 'unsupported'>(typeof Notification === 'function' ? Notification.permission : 'unsupported');
  const seen = useRef<string | null>(null);
  const [, tick] = useState(0);

  useEffect(() => {
    seen.current = null;
    const a = svc.care.subscribeAlerts(speakerUid, setAlerts);
    const p = svc.care.subscribePresence(speakerUid, setPresence);
    const t = setInterval(() => tick((n) => n + 1), 15_000); // ages out "answering" and old alerts
    return () => { a(); p(); clearInterval(t); };
  }, [svc, speakerUid]);

  const latest = alerts[0];
  const active = latest && Date.now() - latest.at < RECENT_MS && ack !== latest.id ? latest : null;

  useEffect(() => {
    if (!latest) return;
    if (seen.current === null) { seen.current = latest.id; return; } // existing alerts on open: show, don't ring
    if (seen.current === latest.id) return;
    seen.current = latest.id;
    chime();
    if (perm === 'granted' && !pushOn) { // with push on, the service worker shows it (same tag)
      try { new Notification(`${name} asked for help`, { body: `Pressed Help at ${fmtTime(latest.at)}.`, tag: `help-${speakerUid}`, requireInteraction: true }); } catch { /* ignore */ }
    }
  }, [latest, perm, name, speakerUid, pushOn]);

  const enableAlerts = async () => {
    setPushBusy(true);
    try {
      if (await svc.push.supported()) {
        const r = await svc.push.enable(await svc.caregiverUid());
        if (r === 'enabled') {
          setPushOn(true);
          try { localStorage.setItem(PUSH_KEY, '1'); } catch { /* private mode */ }
          toast('Help alerts will reach this device, even when Speak Up is closed.');
        } else if (r === 'denied') toast('Notifications are blocked for this site. Allow them in the browser’s site settings.');
        else toast('Could not turn on push here. Alerts still show while this page is open.');
      } else if (typeof Notification === 'function') {
        await Notification.requestPermission();
        toast(svc.mode === 'demo' ? 'Demo mode: alerts show while this page is open. Connect Firebase for push.' : 'This browser has no push; alerts show while this page is open.');
      }
    } finally {
      setPerm(typeof Notification === 'function' ? Notification.permission : 'unsupported');
      setPushBusy(false);
    }
  };

  const answering = presence?.composing && Date.now() - presence.at < 60_000;

  return (
    <section className={`care-status card${active ? ' care-status--alert' : ''}`} aria-labelledby="care-h" aria-live="assertive">
      <div className="care-status__main">
        <span className={`care-dot${active ? ' is-alert' : answering ? ' is-live' : ''}`} aria-hidden="true" />
        <div>
          <h2 id="care-h">{active ? `${name} asked for help` : answering ? `${name} is answering…` : `${name} is quiet`}</h2>
          <p className="muted">
            {active ? `Help pressed at ${fmtTime(active.at)}. Go to them, or call if you are away.`
              : answering ? 'Give them a moment to finish before you speak.'
              : latest ? `Last help request ${fmtTime(latest.at)}.` : 'You will see Help requests here the moment they are pressed.'}
          </p>
        </div>
      </div>
      <div className="row">
        {active && <button className="btn btn--primary" onClick={() => setAck(active.id)}><Icon name="check" />I’m on it</button>}
        {pushOn && perm === 'granted'
          ? <span className="badge badge--device" title="Help alerts reach this device even when Speak Up is closed">Push alerts on</span>
          : perm !== 'denied' && perm !== 'unsupported' && <button className="btn btn--secondary" aria-busy={pushBusy} onClick={() => void enableAlerts()}><Icon name="bell" />Alert this device</button>}
        {perm === 'denied' && <span className="badge badge--warn">Notifications blocked</span>}
      </div>
    </section>
  );
}
