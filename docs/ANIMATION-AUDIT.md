# Animation audit (2026-11-28)

Method: `improve-animations` (Emil Kowalski's rules, `AUDIT.md`), then a strict `review-animations` pass. Scope: the app (`apps/web/src/app`) and the landing page (`apps/web/src/landing`). Personality: calm, crisp, assistive. Users are often tired and may be on touch screens or one switch, so motion must explain, never decorate, and never delay the moment they are watching.

Frequency map: reply tiles, Speak, chips and buttons are hit hundreds of times a day; toasts and switches tens; onboarding, model progress and the landing page rarely.

| # | Severity | Category | Location | Finding | Fix |
|---|---|---|---|---|---|
| 1 | HIGH | Interruptibility | `features/talk/TalkScreen.tsx:121`, `talk.css:27` | Tiles are keyed by `text-index`; when the final, re-ordered result replaces the streamed partial set, every tile remounts and replays its keyframe entrance, so the replies visibly flash twice on the most frequent action in the product | Key tiles by turn + index; entrance plays once per turn |
| 2 | HIGH | Easing | `styles/app.css:11`, `landing.css` | One weak curve `cubic-bezier(.2,.7,.2,1)` for everything (entrances and hover colour alike); landing entrances use the built-in `ease-out` | Tokens: `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)` for entrances and press, `ease` for colour/hover, `--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1)` for on-screen movement |
| 3 | HIGH | Accessibility | `styles/app.css:144` | Reduced motion sets every transition to 1 ms, which also kills colour and press feedback (state changes become invisible) | Under reduced motion drop movement (transform, translate) only; keep opacity and colour transitions |
| 4 | HIGH | Accessibility | `landing.css` (pulse, wave, wire, caret, speak-beat, shimmer) | Six infinite animations with no reduced-motion handling on the landing page | Stop the loops and movement under `prefers-reduced-motion: reduce` |
| 5 | MEDIUM | Accessibility | all `:hover` rules (app + landing) | Hover effects are not gated; on touch screens a tap leaves a false hover state on tiles and chips | Wrap hover rules in `@media (hover: hover) and (pointer: fine)` |
| 6 | MEDIUM | Purpose / physicality | `talk.css:27-28` | Tile entrance 220 ms with `scale(0.98)` and 40 ms stagger: slightly long for a high-frequency surface | 160 ms, opacity + `translateY(4px)`, 30 ms stagger, strong ease-out |
| 7 | MEDIUM | Performance | `talk.css:11`, `landing.css:24,127,144` | Infinite `box-shadow` pulses (paint every frame), `.ui-wave` animates `height` (layout), the wire animates `background-position` | Pulse with a pseudo-element on `transform: scale` + `opacity`; wave on `transform: scaleY` |
| 8 | MEDIUM | Performance | `styles/app.css:124` | Progress bar animates `width` (layout) | `transform: scaleX(var(--p))` with `transform-origin: left` |
| 9 | LOW | Interruptibility | `styles/app.css:126-127` | Toasts enter with a keyframe and vanish with no exit | Enter 400 ms `ease` (Sonner-style); fade out over 200 ms before removal |

Missed opportunities:
1. Choosing a tile teleports its text into the draft box with no cue of where it went: a 300 ms background highlight on the draft makes the connection.
2. Speaking a line gives no confirmation: a brief "Spoken" check state on the Speak button.

## Applied (2026-11-28)
All 9 findings and both missed opportunities are implemented and deployed. Verified live on https://speakup-als.web.app/app/: tiles enter once per turn at 160 ms `cubic-bezier(0.23, 1, 0.32, 1)` with a 30 ms stagger; choosing a reply highlights the draft (420 ms) without losing focus; Speak confirms with a 1.2 s "Spoken" state; hover effects only on fine pointers; under reduced motion nothing moves, scales or loops while colour and opacity still change.

Strict Emil-rules review (`/review-animations`): run by the user (the skill is user-invoked only).
