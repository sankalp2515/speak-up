# Speak Up design system

Locked 2026-11-28 after four Stitch directions (see `apps/web/design/`). Direction 4, warm-grey variant: a warm grey page, one dark stage, real people, one coral accent. Paper (#F6F2EA) is kept as the backup.

## Principles
1. **The product is the hero.** The visitor can try it within 5 seconds: say something to Sam, watch the replies arrive, hear one spoken.
2. **People before features.** Photography of real moments at a table, warm-graded; the interface stays 90 to 95% neutral.
3. **One loud colour.** Coral marks only the live state, the chosen reply and the Speak action (60/30/10).
4. **Readable by tired eyes.** Body text 16px or more at 7:1 contrast, controls 44px or more, nothing under 13px.
5. **Motion explains, never decorates.** Every animation shows how the product behaves (replies streaming, the race); everything rests under reduced motion.

## Colour
| Token | Hex | Use |
|---|---|---|
| `--p-bg` | `#E6E4E0` | Page ground (warm grey, no cream) |
| `--p-surface` | `#F3F2EF` | Cards, the demo card, panels |
| `--p-ink` | `#151515` | Text, hairlines (12 to 15%), icons |
| `--p-muted` | `#57534E` | Labels, meta, a heading's grey half |
| `--p-accent` | `#FF5B2E` | Signal coral: live dot, chosen reply fill, numbers on the dark stage |
| `--p-action` | `#E04A1F` | Buttons, links and focus ring on the light ground (3.2:1 on `--p-bg`; label `#111` 4.6:1) |
| `--p-inv-bg` | `#151515` | The dark stage (the race) and the footer |
| `--p-inv-ink` | `#E6E4E0` | Text on the dark stage |

Never violet or lavender. Photographs keep a warm grade so the grey never reads cold.

## Type
- **Onest** for headings and body (display 400, tracking -3.5%, -4% at hero size).
- **Instrument Serif italic** for one emphasised phrase on the page only: "two seconds" in the hero, in `--p-accent`.
- **JetBrains Mono** for timings and source labels (`on-device · 2.1 s`), 13px, sentence case.
- Scale comes from the kit (`--t-h1`, `--t-h2`, `--t-lead`, `--t-body` 16, `--t-label` 13).

## Space, radius, elevation
- Spacing 4, 8, 12, 16, 24, 32, 48, 64, 96, 128. Heading to content 48px (32 on a phone).
- Radius `soft`: 8 controls, 12 panels, 20 cards and the demo window.
- Elevation by ground contrast, not shadow: surface `#F3F2EF` on ground `#E6E4E0`, 1px hairline at 12% ink. The floating demo card alone gets one soft shadow so it reads above the photograph.

## Components
- **Buttons:** the kit's `arrow` look; one filled primary (`Try the live demo`) repeated in nav, hero and close only; secondary outlined.
- **Reply chip:** 48px min height, 16px text, 12px radius; states: arriving (fades up 160 ms), idle, chosen (coral fill, `#111` text), spoken (check mark).
- **Source badge:** mono 13px, `on-device · 2.1 s` / `phrase bank · 0.1 s` / `cloud · 1.4 s`, always visible: the source is never hidden.
- **Speak button:** the only coral filled control inside the product; 48px; disabled look never used (it explains instead).

## Motion
- Durations: 120 ms press, 160 ms chip arrival, 240 ms panel, 700 ms hero entrance (kit `data-enter`). Ease-out `cubic-bezier(.2,.7,.2,1)`.
- Replies stream one by one as the model produces them (real streaming on device, 180 ms stagger in the phrase-bank path).
- The race plays only when the visitor presses Play; its finished state is the default and the reduced-motion state.
- The kit moment `line-carries-colour` carries the page from grey into the dark race stage.
- Never: scroll-jacking, parallax on text, fade-in on every section, tilt, carousels.

## Accessibility
WCAG 2.2 AA: visible focus ring (2px `--p-action`), `aria-live="polite"` on the reply list, every control named, a keyboard path through the demo (type, Enter, arrow keys across chips, Enter to speak), reduced motion honoured.
