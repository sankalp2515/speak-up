/** App shell: navigation, status, routes. Caregiver console is code-split (loaded on first visit). */
import { Suspense, lazy, useEffect, useRef } from 'react';
import { Link, navigate, useRoute, type RoutePath } from './router';
import { useConversation, useServices } from './services';
import { Icon } from './ui/ui';
import { TalkScreen } from './features/talk/TalkScreen';
import { Onboarding, ONBOARDED_KEY } from './features/onboarding/Onboarding';
import { PhrasesScreen } from './features/phrases/PhrasesScreen';
import { LogScreen } from './features/log/LogScreen';
import { SettingsScreen } from './features/settings/SettingsScreen';
import { DataScreen } from './features/data/DataScreen';
import { TrialScreen } from './features/trial/TrialScreen';
import { PrepareScreen } from './features/prepare/PrepareScreen';
import { HelpButton } from './features/help/HelpButton';
import { useDwell } from './features/access/useDwell';
import { useHeadPointer } from './features/access/useHeadPointer';
import { PartnerScreen, usePartnerBridge } from './features/partner/PartnerScreen';

const CaregiverScreen = lazy(() => import('./features/caregiver/CaregiverScreen').then((m) => ({ default: m.CaregiverScreen })));

const NAV: Array<{ to: RoutePath; label: string; icon: string; title: string; lead?: string }> = [
  { to: '/', label: 'Talk', icon: 'talk', title: 'Talk' },
  { to: '/prepare', label: 'Prepare', icon: 'prepare', title: 'Prepare', lead: 'Get ready for a conversation that matters. Write your answers calmly now, in your own words; Talk brings them up when the question comes.' },
  { to: '/phrases', label: 'Phrases', icon: 'phrases', title: 'Phrases', lead: 'One tap to say the things you say every day.' },
  { to: '/caregiver', label: 'Caregivers', icon: 'care', title: 'Caregivers', lead: 'Invite family and therapists, and teach Speak Up how you talk.' },
  { to: '/log', label: 'Log', icon: 'log', title: 'Your log', lead: 'A private record of what you said and how.' },
  { to: '/settings', label: 'Settings', icon: 'settings', title: 'Settings', lead: 'Replies, privacy, voice and how you control Speak Up.' },
  { to: '/trial', label: 'Speed trial', icon: 'spark', title: 'Speed trial', lead: 'Five everyday questions, timed: Speak Up against typing at ALS speed.' },
  { to: '/data', label: 'Your data', icon: 'data', title: 'Your data', lead: 'Take everything with you, or erase it.' },
];

function onboarded(): boolean { try { return localStorage.getItem(ONBOARDED_KEY) === '1'; } catch { return true; } }

export function App() {
  const route = useRoute();
  const svc = useServices();
  const st = useConversation();
  const headRef = useRef<HTMLHeadingElement>(null);
  const current = NAV.find((n) => n.to === route) ?? NAV[0]!;
  const head = useHeadPointer(st.settings.accessMethod === 'head' && route !== '/partner');
  useDwell(st.settings.accessMethod === 'dwell' || st.settings.accessMethod === 'head', st.settings.scanIntervalMs);
  usePartnerBridge(st.lastSpoken, st.status === 'thinking' || st.draft.trim().length > 0, svc.displayName, route !== '/partner');

  useEffect(() => { if (!onboarded() && route !== '/welcome' && route !== '/partner') navigate('/welcome'); }, [route]);
  useEffect(() => { headRef.current?.focus({ preventScroll: true }); document.title = `${current.title} · Speak Up`; }, [route]); // eslint-disable-line react-hooks/exhaustive-deps

  if (route === '/welcome') return <Onboarding />;
  if (route === '/partner') return <PartnerScreen name={svc.displayName} />;

  const device = st.modelDownloadProgress != null ? { cls: 'badge', text: `Preparing AI ${Math.round(st.modelDownloadProgress * 100)}%` }
    : st.deviceAvailability === 'available' && !st.deviceReady ? { cls: 'badge', text: 'Loading Gemini Nano…' }
    : st.deviceAvailability === 'available' ? { cls: 'badge badge--device', text: svc.mode === 'demo' ? 'Recorded AI ready' : 'Gemini Nano ready' }
    : st.deviceAvailability === 'unavailable' ? { cls: 'badge badge--warn', text: 'No on-device AI' }
    : st.deviceAvailability === 'downloadable' || st.deviceAvailability === 'downloading' ? { cls: 'badge badge--warn', text: 'AI needs setup' }
    : { cls: 'badge', text: 'Checking device' };

  return (
    <div className="shell">
      <a className="skip" href="#main-content">Skip to content</a>
      <aside className="side" aria-label="Speak Up">
        <a className="brand" href="../"><span className="brand__mark" aria-hidden="true">S</span><span>Speak Up</span></a>
        <nav className="nav" aria-label="Main">
          {NAV.map((n) => <Link key={n.to} to={n.to}><Icon name={n.icon} /><span>{n.label}</span></Link>)}
        </nav>
        <div className="side__foot">
          <p className="mono muted">{svc.displayName}</p>
          <p className="mono muted">{st.settings.strictLocal ? 'Strict local' : st.settings.allowCloud ? 'Cloud help on' : 'Cloud help off'}</p>
        </div>
      </aside>
      <div className="main">
        <header className="topbar">
          <span className="topbar__title">{current.title}</span>
          <div className="topbar__status" aria-live="polite">
            {svc.mode === 'demo' && <span className="badge badge--demo" title="No Firebase project connected: data stays in this browser; replies are recorded on-device runs or your phrases">Demo</span>}
            <span className={device.cls}>{device.text}</span>
            {!navigator.onLine && <span className="badge">Offline</span>}
            {head.status !== 'off' && (
              <span className={`badge${head.status === 'on' ? ' badge--device' : head.status === 'starting' ? '' : ' badge--warn'}`} title="Head pointer: camera processed on this device only, never sent or stored">
                {head.status === 'on' ? 'Head pointer on' : head.status === 'starting' ? 'Starting camera…' : head.status === 'no-camera' ? 'No camera access' : 'Head pointer failed'}
              </span>
            )}
            {head.status === 'on' && <button type="button" className="chip-btn" onClick={head.recenter} title="Look at the middle of the screen, then press">Recenter</button>}
            <HelpButton />
          </div>
        </header>
        <main id="main-content" className="page">
          {current.lead ? (
            <div className="page__head"><h1 ref={headRef} tabIndex={-1}>{current.title}</h1><p className="muted lead">{current.lead}</p></div>
          ) : <h1 ref={headRef} tabIndex={-1} className="sr-only">Talk</h1>}
          {route === '/' && <TalkScreen />}
          {route === '/prepare' && <PrepareScreen />}
          {route === '/phrases' && <PhrasesScreen />}
          {route === '/log' && <LogScreen />}
          {route === '/settings' && <SettingsScreen />}
          {route === '/data' && <DataScreen />}
          {route === '/trial' && <TrialScreen />}
          {route === '/caregiver' && <Suspense fallback={<div className="skeleton" style={{ height: 320 }} />}><CaregiverScreen /></Suspense>}
        </main>
      </div>
      <nav className="tabbar" aria-label="Main">
        {NAV.filter((n) => ['/', '/prepare', '/phrases', '/caregiver', '/settings'].includes(n.to)).map((n) => <Link key={n.to} to={n.to}><Icon name={n.icon} /><span>{n.label}</span></Link>)}
      </nav>
    </div>
  );
}
