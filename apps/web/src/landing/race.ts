/**
 * The race: the same reply, typed letter by letter at ALS typing speed (under 10 words a minute,
 * Trnka et al. 2007: ~50 characters a minute) versus chosen from Speak Up's drafts (2.4 s measured).
 * Plays only when the visitor presses Play (at 4x, said on screen); the finished state is the default
 * and what reduced motion shows. Markup: index.html #race.
 */
const REPLY = 'Black coffee for me, please.';
const CPS = 50 / 60; // characters per second at 10 wpm
const TYPE_END = REPLY.length / CPS; // ≈ 33.6 s
const SPEAKUP_READY = 2.4; // replies on screen
const SPEAKUP_SPOKEN = 3.4; // one tap later, spoken
const PARTNER: ReadonlyArray<{ at: number; text: string }> = [
  { at: 0, text: 'Do you want tea or coffee?' },
  { at: 11, text: 'Sam?' },
  { at: 19, text: 'I’ll make you a tea.' },
  { at: 28, text: 'Here’s your tea, love.' },
];
const SPEED = 4;

export function mountRace(root: HTMLElement): void {
  const typed = root.querySelector<HTMLElement>('[data-race-typed]')!;
  const typeClock = root.querySelector<HTMLElement>('[data-race-clock="type"]')!;
  const suClock = root.querySelector<HTMLElement>('[data-race-clock="speakup"]')!;
  const bubbles = [...root.querySelectorAll<HTMLElement>('[data-race-bubble]')];
  const replies = root.querySelector<HTMLElement>('[data-race-replies]')!;
  const spoken = root.querySelector<HTMLElement>('[data-race-spoken]')!;
  const play = root.querySelector<HTMLButtonElement>('[data-race-play]')!;
  const playLabel = play.querySelector<HTMLElement>('[data-label]')!;

  let raf = 0;

  function render(t: number) {
    const chars = Math.min(REPLY.length, Math.floor(t * CPS));
    typed.textContent = REPLY.slice(0, chars);
    root.dataset.typing = chars < REPLY.length ? 'true' : 'false';
    typeClock.textContent = `${Math.min(t, TYPE_END).toFixed(t < 10 ? 1 : 0)} s`;
    PARTNER.forEach((p, i) => bubbles[i]?.toggleAttribute('hidden', t < p.at));
    bubbles.forEach((b, i) => b.classList.toggle('is-stale', i > 0 && t >= (PARTNER[i]?.at ?? 0)));
    const suT = Math.min(t, SPEAKUP_SPOKEN);
    suClock.textContent = `${suT.toFixed(1)} s`;
    replies.dataset.shown = String(t >= SPEAKUP_READY);
    spoken.toggleAttribute('hidden', t < SPEAKUP_SPOKEN);
  }

  function finish() {
    cancelAnimationFrame(raf);
    render(TYPE_END);
    root.dataset.playing = 'false';
    playLabel.textContent = 'Replay the race at 4× speed';
  }

  play.addEventListener('click', () => {
    if (root.dataset.playing === 'true') { finish(); return; }
    root.dataset.playing = 'true';
    playLabel.textContent = 'Skip to the end';
    const start = performance.now();
    const tick = (now: number) => {
      const t = ((now - start) / 1000) * SPEED;
      if (t >= TYPE_END) { finish(); return; }
      render(t);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  });

  finish(); // the default and reduced-motion state is the finished race
}

export const RACE = { REPLY, TYPE_END, SPEAKUP_READY, SPEAKUP_SPOKEN, PARTNER, SPEED };
