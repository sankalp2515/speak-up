/** Tiny hash router: static hosting with no rewrites, deep links work offline. */
import { useEffect, useSyncExternalStore, type AnchorHTMLAttributes } from 'react';

export type RoutePath = '/' | '/welcome' | '/prepare' | '/phrases' | '/log' | '/settings' | '/caregiver' | '/data' | '/trial' | '/partner';
const KNOWN: RoutePath[] = ['/', '/welcome', '/prepare', '/phrases', '/log', '/settings', '/caregiver', '/data', '/trial', '/partner'];

const read = (): RoutePath => {
  const p = (location.hash.replace(/^#/, '') || '/') as RoutePath;
  return KNOWN.includes(p) ? p : '/';
};
const subscribe = (cb: () => void) => { window.addEventListener('hashchange', cb); return () => window.removeEventListener('hashchange', cb); };

export function useRoute(): RoutePath { return useSyncExternalStore(subscribe, read, read); }
export function navigate(to: RoutePath) { if (read() !== to || !location.hash) location.hash = to; }

export function Link({ to, ...rest }: { to: RoutePath } & AnchorHTMLAttributes<HTMLAnchorElement>) {
  const current = useRoute();
  return <a href={`#${to}`} aria-current={current === to ? 'page' : undefined} {...rest} />;
}

/** Moves focus to the page heading after navigation (screen readers announce the new page). */
export function useFocusOnRoute(ref: React.RefObject<HTMLElement | null>) {
  const route = useRoute();
  useEffect(() => { ref.current?.focus({ preventScroll: false }); }, [route, ref]);
}
