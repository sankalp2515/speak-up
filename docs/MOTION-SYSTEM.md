# Speak Up landing page: motion system

Motion here has one job: make **time** visible. The product promise is "two seconds", so the page moves like a conversation. It answers quickly, settles calmly and never makes anyone wait for it. Implementation: [`apps/web/src/landing/motion.ts`](../apps/web/src/landing/motion.ts) and the motion section of [`landing.css`](../apps/web/src/landing/landing.css).

## 1. Principles
1. **Every animation explains something.** The hero shows a question arriving and replies answering. The race shows 34 s against 3.4 s. Numbers count up because they were measured. Nothing moves just to move.
2. **Fast in, calm out.** Entrances use a strong ease-out (an expo-like curve) so content is readable within about 300 ms, even though the tail runs to 900 ms.
3. **The visitor stays in control.** No scroll-jacking and no blocking intro. Content is visible at first paint, and motion only adds to it.
4. **Accessibility first.** Under `prefers-reduced-motion` every sequence jumps to its finished state. On touch devices the pointer effects are off. Nothing important exists only in motion.
5. **Compositor only.** Only `transform`, `opacity`, `clip-path` and `filter` animate. One `requestAnimationFrame` loop drives all pointer and scroll work, sleeps when idle, and stops when the tab is hidden.

## 2. Tokens

| Token | Value | Use |
|---|---|---|
| `--dur-1` | 120 ms | press, toggle |
| `--dur-2` | 200 ms | hover, colour |
| `--dur-3` | 360 ms | chips, small reveals |
| `--dur-4` | 700 ms | section reveals |
| `--dur-5` | 1100 ms | headline mask, hero scene |
| `--ease-out` | `cubic-bezier(.16, 1, .3, 1)` | entrances (expo-out) |
| `--ease-soft` | `cubic-bezier(.25, 1, .5, 1)` | hover, lifts (quart-out) |
| `--ease-inout` | `cubic-bezier(.65, 0, .35, 1)` | page transition, loops |
| `--ease-spring` | `linear(...)`, a 10-point spring | press release, magnetic snap-back |
| stagger | 70 ms per item, maximum 6 items | words, cards, chips |
| pointer smoothing | lerp 0.12 per frame | tilt, magnetic, cursor ring |

## 3. The pieces

| Moment | What happens | Timing |
|---|---|---|
| **Loading sequence** | Paper ground. The eyebrow timer counts `0.0 → 2.0 s`, the headline rises word by word out of a mask, and the 3D scene settles from a tilt into place. The demo then answers on its own at about 1.4 s. | words 70 ms apart, 1100 ms `--ease-out`. Scene 1400 ms. Total under 2 s, and never blocks reading. |
| **3D hero** | A perspective stage. The photograph sits at the back (`translateZ(-60px)`), the demo card in the middle, and three floating pieces in front: the partner's question, a "your words" line, and the on-device badge. Pointer movement tilts the stage up to 6°. Each layer moves by its own depth, so the scene has real parallax. Floats bob on 6–9 s loops with offset phases. | tilt lerp 0.12. Bob uses `--ease-inout`. |
| **Scroll story** | Headings rise from a mask, and cards and steps reveal with a 70 ms stagger. The product screenshot unfolds from `rotateX(14deg)` to flat as it enters, tied to scroll position. Proof numbers count up. The race plays once by itself when it is half on screen. | reveal 700 ms. Count 1200 ms. Screenshot follows scroll, not a timer. |
| **Parallax** | Photographs drift slower than the page (up to 6% of their height inside their frame), and the hero glow drifts slower still. | scroll-linked, compositor only |
| **Page transition** | "Try Speak Up free" grows a coral circle from the click point to fill the screen, then the app opens. The app loads on paper, so the hand-off is seamless. | 520 ms `--ease-inout`. Ctrl/Cmd/middle-click open a new tab as usual. |
| **Hover** | Buttons are magnetic (up to 6 px towards the pointer) and spring back when it leaves. Cards lift 3 px and a soft light follows the pointer. Arrows nudge. Chips scale to 1.04. | 200 ms `--ease-soft`. Spring on release. |
| **Cursor** | On fine pointers only, a soft ring follows the native cursor (which is never hidden). It grows over anything clickable and says **Speak** over a demo reply. | lerp 0.18 |
| **Micro-interactions** | Press scales to 0.97. The FAQ opens to its height smoothly. A coral scroll-progress line sits under the nav, and the nav underline follows the current section. | 120–360 ms |

## 4. Performance budget
- **No library.** About 6 KB of TypeScript, no GSAP or Three.js. The 3D is CSS `perspective` and `preserve-3d`, which runs on the GPU.
- One rAF loop. It runs only while the pointer moves, the page scrolls, or a lerp has not settled, and pauses on `visibilitychange`.
- Element positions are read in batches on scroll and resize, never inside the animation write phase.
- IntersectionObserver gates every per-section effect, so nothing off screen runs.
- `will-change` is set only while an element is animating.
- Targets: Lighthouse performance ≥ 95 on desktop, CLS 0, INP < 100 ms. Reduced motion does zero animation work.
