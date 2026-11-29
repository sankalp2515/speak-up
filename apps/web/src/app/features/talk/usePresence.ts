/**
 * "Sam is answering..." for the circle of care (docs/PRODUCT-DEPTH.md #5). Shares one boolean, never text, and
 * only on change (at most every 3 s), so a partner or caregiver knows to wait instead of talking over the speaker.
 * Opt-out lives in Settings (stored on this device).
 */
import { useEffect, useRef } from 'react';
import type { AppServices } from '../../platform/createServices';

export const PRESENCE_KEY = 'speakup.sharePresence';
export function presenceEnabled(): boolean {
  try { return localStorage.getItem(PRESENCE_KEY) !== '0'; } catch { return true; }
}

export function usePresence(svc: AppServices, composing: boolean): void {
  const last = useRef<{ v: boolean; at: number } | null>(null);
  useEffect(() => {
    if (!presenceEnabled()) return;
    const now = Date.now();
    const prev = last.current;
    if (prev && prev.v === composing) return;
    const send = () => { last.current = { v: composing, at: Date.now() }; void svc.care.setPresence(svc.speakerUid, composing).catch(() => undefined); };
    if (!prev || now - prev.at > 3000 || !composing) { send(); return; }
    const t = setTimeout(send, 3000 - (now - prev.at));
    return () => clearTimeout(t);
  }, [composing, svc]);
  // Leaving Talk: no longer answering.
  useEffect(() => () => { if (last.current?.v) void svc.care.setPresence(svc.speakerUid, false).catch(() => undefined); }, [svc]);
}
