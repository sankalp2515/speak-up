/**
 * Single-switch scanning (FE-05): a visible highlight moves through every [data-scan] control at the
 * speaker's interval; Enter or Space activates it. Pauses while the pointer or a text field is in use.
 */
import { useEffect, useRef, useState, type RefObject } from 'react';

export function useScanning(enabled: boolean, intervalMs: number, root: RefObject<HTMLElement | null>): number {
  const [index, setIndex] = useState(0);
  const indexRef = useRef(0);

  useEffect(() => {
    if (!enabled) return;
    const items = () => [...(root.current?.querySelectorAll<HTMLElement>('[data-scan]') ?? [])].filter((el) => el.offsetParent !== null);
    let paused = false;
    const highlight = (i: number) => {
      const list = items();
      if (!list.length) return;
      const n = ((i % list.length) + list.length) % list.length;
      list.forEach((el) => el.classList.remove('is-scan'));
      list[n]!.classList.add('is-scan');
      list[n]!.focus({ preventScroll: false });
      indexRef.current = n;
      setIndex(n);
    };
    highlight(indexRef.current);
    const timer = window.setInterval(() => { if (!paused) highlight(indexRef.current + 1); }, Math.max(500, intervalMs));
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).matches('input, textarea')) return;
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        items()[indexRef.current]?.click();
        paused = true; // give the speaker time to see the result before scanning resumes
        window.setTimeout(() => { paused = false; }, Math.max(1200, intervalMs * 1.5));
      }
    };
    const pause = () => { paused = true; };
    const resume = () => { paused = false; };
    window.addEventListener('keydown', onKey);
    root.current?.addEventListener('pointerenter', pause);
    root.current?.addEventListener('pointerleave', resume);
    const node = root.current;
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('keydown', onKey);
      node?.removeEventListener('pointerenter', pause);
      node?.removeEventListener('pointerleave', resume);
      items().forEach((el) => el.classList.remove('is-scan'));
    };
  }, [enabled, intervalMs, root]);

  return index;
}
