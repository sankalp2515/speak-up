/**
 * Dwell selection (docs/PRODUCT-DEPTH.md #9): rest the pointer on any control for the dwell time and it is chosen.
 * Eye trackers (Tobii, Windows Eye Control) and head mice move the system pointer, so this makes every screen
 * usable without a click. A ring fills on the control while dwelling; moving away cancels; after a selection the
 * pointer must leave the control before it can fire again (no repeat-fire while the eyes rest).
 */
import { useEffect } from 'react';

const TARGET = 'button:not(:disabled), a[href], [role="button"], summary, select, input[type="checkbox"], input[type="radio"]';

export function useDwell(enabled: boolean, dwellMs: number): void {
  useEffect(() => {
    if (!enabled) return;
    document.documentElement.dataset.dwell = '';
    document.documentElement.style.setProperty('--dwell-ms', `${dwellMs}ms`);
    let el: HTMLElement | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let fired: HTMLElement | null = null;

    const cancel = () => {
      if (timer) clearTimeout(timer);
      timer = undefined;
      el?.removeAttribute('data-dwelling');
      el = null;
    };
    const onOver = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const t = (e.target as Element | null)?.closest<HTMLElement>(TARGET) ?? null;
      if (t === el) return;
      cancel();
      if (!t || t === fired) return;
      fired = null;
      el = t;
      el.setAttribute('data-dwelling', '');
      timer = setTimeout(() => {
        const target = el;
        cancel();
        if (!target) return;
        fired = target;
        if (target.matches('input, select, textarea')) target.focus();
        else target.click();
      }, dwellMs);
    };
    const onOut = (e: PointerEvent) => {
      const to = (e.relatedTarget as Element | null)?.closest<HTMLElement>(TARGET) ?? null;
      if (to !== el) cancel();
      if (fired && to !== fired) fired = null;
    };
    document.addEventListener('pointerover', onOver);
    document.addEventListener('pointerout', onOut);
    return () => {
      cancel();
      document.removeEventListener('pointerover', onOver);
      document.removeEventListener('pointerout', onOut);
      delete document.documentElement.dataset.dwell;
    };
  }, [enabled, dwellMs]);
}
