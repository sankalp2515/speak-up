import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { ServicesProvider } from './services';
import { createServices, type AppServices } from './platform/createServices';
import { ToastProvider, errorText } from './ui/ui';
import './styles/app.css';
import './styles/screens.css';

function Boot() {
  const [svc, setSvc] = useState<AppServices | null>(null);
  const [error, setError] = useState<unknown>(null);
  const start = () => { setError(null); createServices().then(setSvc, setError); };
  useEffect(start, []);

  if (error) {
    return (
      <div className="boot" role="alert">
        <span className="brand__mark" aria-hidden="true">S</span>
        <h1>Speak Up couldn’t start</h1>
        <p className="muted">{errorText(error)}</p>
        <button className="btn btn--primary" onClick={start}>Try again</button>
      </div>
    );
  }
  if (!svc) {
    return <div className="boot" aria-busy="true"><span className="brand__mark" aria-hidden="true">S</span><p className="muted">Getting ready…</p></div>;
  }
  return <ServicesProvider services={svc}><ToastProvider><App /></ToastProvider></ServicesProvider>;
}

createRoot(document.getElementById('root')!).render(<StrictMode><Boot /></StrictMode>);

// Offline app shell (JR-04): production only, so development never serves stale files.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => { void navigator.serviceWorker.register('/app/sw.js', { scope: '/app/' }).catch(() => undefined); });
}
