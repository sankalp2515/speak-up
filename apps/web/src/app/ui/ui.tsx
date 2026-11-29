/** Reusable UI system (docs/FRONTEND.md §4): one look per primitive, accessible by default. */
import { createContext, useCallback, useContext, useId, useState, type ReactNode } from 'react';
import type { InferenceSource } from '@speakup/core';

/* ---------- Icons (inline, currentColor) ---------- */
const paths: Record<string, ReactNode> = {
  talk: <><path d="M4 5h16v10H9l-5 4z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" /></>,
  phrases: <><path d="M5 6h14M5 12h14M5 18h9" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></>,
  log: <><path d="M7 4h10v16H7z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" /><path d="M10 9h4M10 13h4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></>,
  care: <><circle cx="9" cy="8" r="3" fill="none" stroke="currentColor" strokeWidth="1.7" /><path d="M3.5 19a5.5 5.5 0 0 1 11 0M16 5.5a3 3 0 0 1 0 5.5M18 14a5 5 0 0 1 3 5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></>,
  settings: <><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" strokeWidth="1.7" /><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></>,
  data: <><path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" /></>,
  mic: <><rect x="9" y="3" width="6" height="11" rx="3" fill="none" stroke="currentColor" strokeWidth="1.7" /><path d="M6 11a6 6 0 0 0 12 0M12 17v4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></>,
  stop: <><rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor" /></>,
  speak: <><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" /><path d="M16.5 8.5a5 5 0 0 1 0 7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></>,
  plus: <><path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></>,
  pin: <><path d="M9 4h6l-1 5 3 3H7l3-3zM12 12v8" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round" /></>,
  trash: <><path d="M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round" /></>,
  download: <><path d="M12 4v11M7 10l5 5 5-5M5 20h14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></>,
  info: <><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.7" /><path d="M12 11v6M12 7.5v.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" /></>,
  spark: <><path d="M12 3l2.2 5.6L20 11l-5.8 2.4L12 19l-2.2-5.6L4 11l5.8-2.4z" fill="currentColor" /></>,
  check: <><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></>,
  copy: <><rect x="8" y="8" width="11" height="11" rx="2" fill="none" stroke="currentColor" strokeWidth="1.7" /><path d="M5 15V5h10" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></>,
  prepare: <><path d="M6 4h9l3 3v13H6z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" /><path d="M9 11h6M9 15h4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></>,
  help: <><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.9" /><path d="M12 7v6M12 16.5v.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></>,
  bell: <><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20a2 2 0 0 0 4 0" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" /></>,
  arrow: <><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></>,
};
export function Icon({ name, size }: { name: keyof typeof paths | string; size?: number }) {
  return <svg viewBox="0 0 24 24" width={size ?? 20} height={size ?? 20} aria-hidden="true">{paths[name]}</svg>;
}

/* ---------- Source badge: the source of a reply is never hidden ---------- */
const SOURCE_TEXT: Record<InferenceSource, string> = { device: 'On-device', cloud: 'Cloud', phrasebank: 'Phrase bank', cache: 'Cached' };
export function SourceBadge({ source, latencyMs, demo }: { source: InferenceSource | null; latencyMs?: number | null; demo?: boolean }) {
  if (!source) return null;
  const label = demo && source === 'device' ? 'Recorded on-device' : SOURCE_TEXT[source];
  const t = latencyMs != null ? ` · ${latencyMs >= 1000 ? `${(latencyMs / 1000).toFixed(1)} s` : `${Math.round(latencyMs)} ms`}` : '';
  return <span className={`badge badge--${source}`} title={demo && source === 'device' ? 'Demo mode: a real Gemini Nano run recorded on our test laptop, replayed at its measured speed' : undefined}>{label}{t}</span>;
}

/* ---------- Human copy for every SpeakUpError code ---------- */
export const ERROR_COPY: Record<string, string> = {
  DEVICE_UNAVAILABLE: 'On-device AI isn’t available on this computer, so replies come from your phrases.',
  DEVICE_TIMEOUT: 'The on-device model took too long. Your phrases are shown instead.',
  CLOUD_DISABLED: 'Cloud help is off. Turn it on in Settings, or keep going with your phrases.',
  CLOUD_BUDGET_EXCEEDED: 'Cloud help has reached today’s limit. On-device and your phrases still work.',
  CLOUD_TIMEOUT: 'The cloud took too long. Your phrases are shown instead.',
  OFFLINE: 'You’re offline. Speak Up keeps working on this device and syncs later.',
  INVALID_OUTPUT: 'The model returned something unusable. Try again or pick a phrase.',
  BREAKER_OPEN: 'AI replies are paused for a minute after repeated errors. Your phrases still work.',
  ABORTED: 'Stopped.',
  PERMISSION_DENIED: 'You don’t have access to that. Sign in again or ask the speaker for a new invite.',
  INVITE_INVALID: 'That code is invalid, expired or already used. Ask for a new one.',
  INVITE_EXPIRED: 'That code has expired. Ask for a new one.',
  VERSION_CONFLICT: 'Someone else saved the profile first. Review their version, then save again.',
  VALIDATION_FAILED: 'Something in the form needs fixing.',
  SPEECH_UNAVAILABLE: 'The microphone isn’t available. Allow it in the browser, or type what was said.',
  UNKNOWN: 'Something went wrong. Try again.',
};
export const errorText = (e: unknown): string => {
  const code = (e as { code?: string })?.code;
  const msg = (e as { message?: string })?.message;
  return (code && ERROR_COPY[code]) || msg || ERROR_COPY.UNKNOWN!;
};

/* ---------- States ---------- */
export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return <div className="empty"><h3>{title}</h3>{children && <p className="muted">{children}</p>}{action}</div>;
}
export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div className="error" role="alert">
      <h3>That didn’t work</h3>
      <p>{errorText(error)}</p>
      {onRetry && <button className="btn btn--secondary" onClick={onRetry}>Try again</button>}
    </div>
  );
}

/* ---------- Form primitives ---------- */
export function Toggle({ label, hint, checked, onChange, disabled }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  const id = useId();
  return (
    <div className="switch-row">
      <div className="switch-row__text"><span id={id} style={{ fontWeight: 500 }}>{label}</span>{hint && <span className="field__hint">{hint}</span>}</div>
      <button type="button" className="switch" role="switch" aria-checked={checked} aria-labelledby={id} disabled={disabled} onClick={() => onChange(!checked)} />
    </div>
  );
}

/* ---------- Toasts ---------- */
const ToastCtx = createContext<(msg: string) => void>(() => undefined);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Array<{ id: number; msg: string; leaving?: boolean }>>([]);
  const push = useCallback((msg: string) => {
    const id = Date.now() + Math.random();
    setItems((xs) => [...xs, { id, msg }]);
    setTimeout(() => setItems((xs) => xs.map((x) => (x.id === id ? { ...x, leaving: true } : x))), 3000);
    setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== id)), 3200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" role="status" aria-live="polite">{items.map((t) => <div key={t.id} className="toast" data-leaving={t.leaving ? '' : undefined}>{t.msg}</div>)}</div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

/** Download text as a file (export features). */
export function downloadText(filename: string, text: string, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
