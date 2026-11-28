/**
 * The playable hero card: ask Sam something, watch four replies arrive, pick one, hear it spoken.
 * Markup lives in index.html (#demo); this file only wires behaviour. Works by keyboard:
 * type + Enter to ask, Tab/arrow keys across replies, Enter or Space to choose, then Speak.
 */
import type { DemoEngine, DemoResult } from './demoEngine';

const SOURCE_LABEL: Record<DemoResult['source'], string> = {
  recorded: 'recorded on-device',
  phrasebank: 'phrase bank',
  device: 'on-device',
};

function fmt(ms: number): string {
  return ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${ms} ms`;
}

export function mountDemo(root: HTMLElement, engine: DemoEngine): void {
  const form = root.querySelector<HTMLFormElement>('[data-demo-form]')!;
  const input = root.querySelector<HTMLInputElement>('[data-demo-input]')!;
  const heard = root.querySelector<HTMLElement>('[data-demo-heard]')!;
  const list = root.querySelector<HTMLOListElement>('[data-demo-replies]')!;
  const status = root.querySelector<HTMLElement>('[data-demo-status]')!;
  const speak = root.querySelector<HTMLButtonElement>('[data-demo-speak]')!;
  const presets = root.querySelectorAll<HTMLButtonElement>('[data-demo-preset]');

  let controller: AbortController | null = null;
  let chosen: string | null = null;

  const setChosen = (btn: HTMLButtonElement | null) => {
    list.querySelectorAll<HTMLButtonElement>('button').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    chosen = btn?.dataset.text ?? null;
    speak.dataset.ready = chosen ? 'true' : 'false';
    speak.querySelector('[data-speak-label]')!.textContent = chosen ? `Speak “${chosen}”` : 'Choose a reply to speak';
  };

  const addReply = (text: string, index: number) => {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'demo__reply';
    btn.dataset.text = text;
    btn.setAttribute('aria-pressed', 'false');
    btn.textContent = text;
    btn.style.setProperty('--i', String(index));
    li.append(btn);
    list.append(li);
    if (index === 0) setChosen(btn); // the first reply is pre-selected, never spoken until Speak
  };

  async function ask(turn: string, opts: { instant?: boolean } = {}) {
    const text = turn.trim().slice(0, 140);
    if (!text) { input.focus(); return; }
    controller?.abort();
    controller = new AbortController();
    window.speechSynthesis?.cancel();
    heard.textContent = `“${text}”`;
    list.replaceChildren();
    setChosen(null);
    root.dataset.state = 'thinking';
    status.textContent = 'Drafting replies…';
    try {
      const res = opts.instant ? await instant(text) : await engine.suggest(text, addReply, controller.signal);
      root.dataset.state = 'ready';
      status.textContent = `${res.replies.length} replies · ${SOURCE_LABEL[res.source]} · ${fmt(res.latencyMs)}`;
      root.dataset.source = res.source;
    } catch (e) {
      if ((e as Error)?.name === 'AbortError' || controller.signal.aborted) return;
      root.dataset.state = 'ready';
      status.textContent = 'Could not draft replies. Type your own below.';
    }
  }

  // Reduced motion and first paint: show a finished set at once (never an empty card).
  async function instant(text: string): Promise<DemoResult> {
    const out = engine.instant(text);
    out.replies.forEach((t, i) => addReply(t, i));
    return out;
  }

  form.addEventListener('submit', (e) => { e.preventDefault(); void ask(input.value); });
  presets.forEach((b) => b.addEventListener('click', () => { input.value = b.dataset.demoPreset ?? b.textContent ?? ''; void ask(input.value); }));

  list.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button.demo__reply');
    if (btn) setChosen(btn);
  });
  list.addEventListener('keydown', (e) => {
    const btns = [...list.querySelectorAll<HTMLButtonElement>('button.demo__reply')];
    const i = btns.indexOf(document.activeElement as HTMLButtonElement);
    if (i < 0) return;
    const next = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? i - 1 : null;
    if (next === null) return;
    e.preventDefault();
    btns[(next + btns.length) % btns.length]?.focus();
  });

  speak.addEventListener('click', () => {
    if (!chosen) { list.querySelector<HTMLButtonElement>('button')?.focus(); return; }
    const synth = window.speechSynthesis;
    if (!synth) { status.textContent = 'This browser cannot speak aloud.'; return; }
    synth.cancel();
    const u = new SpeechSynthesisUtterance(chosen);
    u.rate = 1;
    u.onstart = () => { root.dataset.speaking = 'true'; };
    u.onend = u.onerror = () => { delete root.dataset.speaking; };
    synth.speak(u);
  });

  // First state: the tea-or-coffee set, played once after the hero's entrance (finished at once under reduced motion).
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const first = input.value || 'Do you want tea or coffee?';
  if (reduced) void ask(first, { instant: true });
  else {
    void ask(first, { instant: true }).then(() => {
      setTimeout(() => { if (!root.matches(':focus-within')) void ask(first); }, 1400);
    });
  }
}
