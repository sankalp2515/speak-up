import { mountDemo } from './demo';
import { OfflineDemoEngine } from './demoEngine';
import { mountMotion } from './motion';
import { mountRace } from './race';

const demo = document.getElementById('demo');
if (demo) mountDemo(demo, new OfflineDemoEngine());

const race = document.getElementById('race');
if (race) mountRace(race);

// Nav: a border once scrolled; a sheet on small screens that closes on link tap or Escape.
const nav = document.querySelector<HTMLElement>('[data-nav]');
const toggle = document.querySelector<HTMLButtonElement>('[data-nav-toggle]');
const setOpen = (open: boolean) => {
  if (!nav || !toggle) return;
  nav.toggleAttribute('data-open', open);
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
};
toggle?.addEventListener('click', () => setOpen(!nav?.hasAttribute('data-open')));
nav?.querySelectorAll('.nav__links a').forEach((a) => a.addEventListener('click', () => setOpen(false)));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setOpen(false); });

// Mobile action bar appears once the hero's own button has scrolled away.
const bar = document.querySelector<HTMLElement>('.actionbar');
const heroCta = document.querySelector('.hero .cta-row');
const onScroll = () => nav?.toggleAttribute('data-scrolled', window.scrollY > 8);
window.addEventListener('scroll', onScroll, { passive: true });
onScroll();
if (bar && heroCta) {
  const closing = document.querySelector('.closing');
  let heroGone = false; let closingIn = false;
  const sync = () => bar.toggleAttribute('data-show', heroGone && !closingIn);
  new IntersectionObserver(([e]) => { heroGone = !e!.isIntersecting && e!.boundingClientRect.top < 0; sync(); }).observe(heroCta);
  if (closing) new IntersectionObserver(([e]) => { closingIn = e!.isIntersecting; sync(); }).observe(closing);
}

mountMotion();
