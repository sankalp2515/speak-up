/**
 * Landing-page motion system (docs/MOTION-SYSTEM.md).
 * One rAF loop drives pointer and scroll effects; it sleeps when nothing changes and when the tab is hidden.
 * Reads (rects, scroll) happen before writes (CSS custom properties); only transform/opacity are animated.
 * Reduced motion: every sequence shows its finished state and the loop never starts.
 */
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function mountMotion(): void {
  const root = document.documentElement;
  const hero = document.querySelector<HTMLElement>('.hero');

  // ---- Loading sequence: word stagger, clock line, scene settles (CSS does the rest) ----
  document.querySelectorAll<HTMLElement>('.hero__title .w > span').forEach((s, i) => s.style.setProperty('--i', String(i)));
  if (hero) {
    setTimeout(() => hero.classList.add('is-on'), 30); // a timer, not rAF: still fires in throttled background tabs
    setTimeout(() => hero.classList.add('is-settled'), 1800);
  }

  // ---- Reveal once, staggered between siblings ----
  const revealTargets = document.querySelectorAll<HTMLElement>('.reveal, .speeds, .families__visual');
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      const el = e.target as HTMLElement;
      const sibs = el.parentElement ? [...el.parentElement.children].filter((c) => c.classList.contains('reveal')) : [];
      el.style.setProperty('--d', String(Math.max(0, Math.min(5, sibs.indexOf(el)))));
      el.classList.add('is-in');
      io.unobserve(el);
    }
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  revealTargets.forEach((el) => io.observe(el));

  // ---- Count-up for measured numbers ----
  const counters = document.querySelectorAll<HTMLElement>('[data-count]');
  const countIO = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      const el = e.target as HTMLElement;
      countIO.unobserve(el);
      if (reduced) continue;
      const to = Number(el.dataset.count); const dec = Number(el.dataset.dec ?? 0);
      const t0 = performance.now(); const dur = 1200;
      const step = (now: number) => {
        const k = clamp((now - t0) / dur, 0, 1); const eased = 1 - Math.pow(1 - k, 4);
        el.textContent = (to * eased).toFixed(dec);
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }
  }, { threshold: 0.6 });
  counters.forEach((c) => countIO.observe(c));

  // ---- The race plays itself once when half on screen ----
  const race = document.getElementById('race');
  const play = race?.querySelector<HTMLButtonElement>('[data-race-play]');
  if (race && play && !reduced) {
    const raceIO = new IntersectionObserver(([e]) => {
      if (e?.isIntersecting) { raceIO.disconnect(); if (race.dataset.playing !== 'true') play.click(); }
    }, { threshold: 0.5 });
    raceIO.observe(race);
  }

  // ---- Scroll spy: nav underline + How-it-works active step ----
  const links = [...document.querySelectorAll<HTMLAnchorElement>('.nav__links a[href^="#"]')];
  const spyIO = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      const id = (e.target as HTMLElement).id;
      links.forEach((a) => a.toggleAttribute('aria-current', a.getAttribute('href') === `#${id}`));
      links.forEach((a) => { if (a.hasAttribute('aria-current')) a.setAttribute('aria-current', 'true'); });
    }
  }, { rootMargin: '-45% 0px -50% 0px' });
  links.forEach((a) => { const s = document.querySelector(a.getAttribute('href')!); if (s) spyIO.observe(s); });
  const steps = document.querySelector<HTMLElement>('.how__steps');
  if (steps) {
    const stepIO = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        steps.setAttribute('data-active', '');
        steps.querySelectorAll('li').forEach((li) => li.classList.toggle('is-active', li === e.target));
      }
    }, { rootMargin: '-40% 0px -45% 0px' });
    steps.querySelectorAll('li').forEach((li) => stepIO.observe(li));
  }

  // ---- Page transition into the app ----
  const wipe = document.querySelector<HTMLElement>('[data-wipe]');
  document.querySelectorAll<HTMLAnchorElement>('a[href="/app/"]').forEach((a) => {
    a.addEventListener('click', (ev) => {
      if (reduced || !wipe || ev.defaultPrevented || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
      ev.preventDefault();
      const r = a.getBoundingClientRect();
      const x = ev.clientX || r.left + r.width / 2; const y = ev.clientY || r.top + r.height / 2;
      const reach = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      wipe.style.setProperty('--wx', `${x}px`); wipe.style.setProperty('--wy', `${y}px`);
      wipe.style.setProperty('--ws', String(Math.ceil((reach * 2) / 40) + 1));
      requestAnimationFrame(() => wipe.setAttribute('data-go', ''));
      setTimeout(() => { window.location.href = a.href; }, 520);
    });
  });
  // Back/forward cache: never return to a covered page.
  window.addEventListener('pageshow', () => wipe?.removeAttribute('data-go'));

  // ---- Card spotlight (cheap: only on hover, writes two custom properties) ----
  document.querySelectorAll<HTMLElement>('.tile, .fact, .plan, .prep__card').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      card.style.setProperty('--lx', `${e.clientX - r.left}px`);
      card.style.setProperty('--ly', `${e.clientY - r.top}px`);
    });
  });

  if (reduced) return;

  // ---- One loop for tilt, parallax, cursor, magnetic, progress ----
  const stage = document.querySelector<HTMLElement>('[data-tilt]');
  const scene = stage?.querySelector<HTMLElement>('.scene');
  const glow = stage?.querySelector<HTMLElement>('.hero__glow');
  const cursor = finePointer ? document.querySelector<HTMLElement>('[data-cursor]') : null;
  const cursorLabel = cursor?.querySelector<HTMLElement>('[data-cursor-label]');
  const bar = document.querySelector<HTMLElement>('[data-progress]');
  const parallax = [...document.querySelectorAll<HTMLElement>('[data-parallax]')];
  const unfold = document.querySelector<HTMLElement>('[data-unfold]');
  const magnets = finePointer ? [...document.querySelectorAll<HTMLElement>('.btn--voice, .btn--lg, .demo__send')] : [];
  magnets.forEach((m) => m.setAttribute('data-magnetic', ''));

  const pointer = { x: innerWidth / 2, y: innerHeight / 2, active: false };
  const tilt = { x: 0, y: 0, tx: 0, ty: 0 };
  const ring = { x: pointer.x, y: pointer.y };
  let scrollDirty = true; let raf = 0; let lastMove = 0;

  const kick = () => { if (!raf && !document.hidden) raf = requestAnimationFrame(frame); };
  window.addEventListener('scroll', () => { scrollDirty = true; kick(); }, { passive: true });
  window.addEventListener('resize', () => { scrollDirty = true; kick(); }, { passive: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });
  if (finePointer) {
    window.addEventListener('pointermove', (e) => {
      pointer.x = e.clientX; pointer.y = e.clientY; pointer.active = true; lastMove = performance.now();
      if (cursor) {
        cursor.setAttribute('data-on', '');
        const t = e.target as Element | null;
        const reply = t?.closest('.demo__reply');
        const interactive = t?.closest('a, button, input, summary, [role="button"]');
        cursor.toggleAttribute('data-label', !!reply);
        if (cursorLabel) cursorLabel.textContent = reply ? 'Speak' : '';
        cursor.toggleAttribute('data-hover', !!interactive && !reply);
        cursor.toggleAttribute('data-dark', !!t?.closest('.night'));
      }
      kick();
    }, { passive: true });
    document.addEventListener('pointerleave', () => { pointer.active = false; cursor?.removeAttribute('data-on'); kick(); });
  }

  function frame(now: number) {
    raf = 0;
    let moving = false;

    // Hero tilt: pointer position relative to the stage, max 6 degrees, lerped.
    if (stage && scene && finePointer && innerWidth > 900) {
      const r = stage.getBoundingClientRect();
      const inView = r.bottom > 0 && r.top < innerHeight;
      if (inView && pointer.active) {
        const nx = clamp((pointer.x - (r.left + r.width / 2)) / (r.width / 2), -1.4, 1.4);
        const ny = clamp((pointer.y - (r.top + r.height / 2)) / (r.height / 2), -1.4, 1.4);
        tilt.tx = nx * 6; tilt.ty = -ny * 5;
      } else { tilt.tx = 0; tilt.ty = 0; }
      // Scroll tilts the stage back as the hero leaves.
      const leave = clamp(-r.top / r.height, 0, 1);
      tilt.x = lerp(tilt.x, tilt.tx, 0.12); tilt.y = lerp(tilt.y, tilt.ty, 0.12);
      scene.style.setProperty('--ry', `${tilt.x.toFixed(3)}deg`);
      scene.style.setProperty('--rx', `${(tilt.y + leave * 10).toFixed(3)}deg`);
      glow?.style.setProperty('--gx', `${(tilt.x * -4).toFixed(1)}px`);
      glow?.style.setProperty('--gy', `${(tilt.y * 4 + leave * 60).toFixed(1)}px`);
      if (Math.abs(tilt.x - tilt.tx) > 0.01 || Math.abs(tilt.y - tilt.ty) > 0.01) moving = true;
    }

    // Cursor ring follows the native cursor.
    if (cursor && pointer.active) {
      ring.x = lerp(ring.x, pointer.x, 0.2); ring.y = lerp(ring.y, pointer.y, 0.2);
      cursor.style.setProperty('--cx', `${ring.x.toFixed(1)}px`);
      cursor.style.setProperty('--cy', `${ring.y.toFixed(1)}px`);
      if (Math.abs(ring.x - pointer.x) > 0.3 || Math.abs(ring.y - pointer.y) > 0.3) moving = true;
    }

    // Magnetic buttons: pull up to 6 px when the pointer is within 80 px.
    for (const m of magnets) {
      const r = m.getBoundingClientRect();
      const cx = r.left + r.width / 2; const cy = r.top + r.height / 2;
      const dx = pointer.x - cx; const dy = pointer.y - cy; const d = Math.hypot(dx, dy);
      const near = pointer.active && d < Math.max(r.width, r.height) / 2 + 80;
      m.classList.toggle('is-near', near);
      m.style.setProperty('--mx', near ? `${(dx / d || 0) * Math.min(6, d / 8)}px` : '0px');
      m.style.setProperty('--my', near ? `${(dy / d || 0) * Math.min(6, d / 8)}px` : '0px');
    }

    // Scroll-linked: progress, photo parallax, screenshot unfold.
    if (scrollDirty) {
      scrollDirty = false;
      const max = root.scrollHeight - innerHeight;
      bar?.style.setProperty('--p', String(max > 0 ? (window.scrollY / max).toFixed(4) : 0));
      for (const p of parallax) {
        const r = p.getBoundingClientRect();
        if (r.bottom < 0 || r.top > innerHeight) continue;
        const k = (r.top + r.height / 2 - innerHeight / 2) / innerHeight; // -1..1 across the viewport
        p.style.setProperty('--py', `${(k * r.height * 0.06).toFixed(1)}px`);
      }
      if (unfold) {
        const r = unfold.getBoundingClientRect();
        const u = clamp((r.top - innerHeight * 0.25) / (innerHeight * 0.65), 0, 1);
        unfold.style.setProperty('--u', u.toFixed(3));
      }
    }

    if (moving || now - lastMove < 120) kick();
  }
  kick();
}
