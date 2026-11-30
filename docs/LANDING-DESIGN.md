# Speak Up landing page: design system and page strategy

Written as the creative director and conversion lead. Every decision has a reason, and every reason traces back to two readers:

1. **A family member** (usually the partner or an adult child) searching late at night after a diagnosis. They are tired and frightened, and they don't trust tech. They need to feel "this is for us", then "this is safe", then "this is easy to try".
2. **A judge or clinician** who gives the page 30 seconds. They need to see a working product, a real technical idea (hybrid on-device AI) and honest proof.

The page has to earn one action from both: **open the app and ask Sam a question**. Everything else supports that action or answers the doubt that stops it.

## What was wrong with the old page

| Problem | Effect |
|---|---|
| Every section was forced to exactly one screen tall (`--h: 1`). Long sections overflowed into the next one. | "How Speak Up answers for Sam" was drawn on top of the hybrid table. A broken layout reads as a broken product. |
| The FAQ ran down the left half with an empty right half. | It looked unfinished. |
| Eleven sections, all with the same weight (heading, grey paragraph, card grid). | Nothing stood out. Visitors skim when every section looks the same. |
| Mockups were drawn in HTML chips, not the real product. | Judges can't tell whether the product exists. |
| No pass at objections, and no proof section a family could use. | The "is it safe, does it work, what does it cost" doubts went unanswered until the very end. |

## 1. The idea the design serves

**Time is the enemy. Coral is Sam's voice.**

The whole page is built on one tension: a conversation waits about two seconds for an answer, and typing takes thirty. The design makes that tension visible (the race, the timings in mono), then resolves it (the coral reply, spoken).

## 2. Design system

### Colour: one voice colour, everything else quiet
| Token | Value | Use | Why |
|---|---|---|---|
| `--paper` | `#F3F0EA` | page ground | Warm paper, not white. The product lives at a kitchen table, not a hospital. Warmer and lighter than the old greige, so it feels calmer and more premium. |
| `--paper-2` | `#EAE6DE` | alternate sections, wells | Separates sections without lines. |
| `--card` | `#FCFBF8` | raised surfaces | |
| `--ink` | `#151412` | text | Near-black with warmth. 17:1 on paper. |
| `--ink-2` | `#4A453F` | secondary text | 8.6:1. Secondary text stays readable for older eyes. |
| `--ink-3` | `#625B52` | captions, labels | 5.6:1, AA on both paper tones. |
| `--voice` | `#FF5B2E` | **only** Sam's voice and the main action | A rule, not a palette. Anything coral is something Sam says or the button that lets him say it. The eye learns this in the hero and follows it down the page. |
| `--voice-ink` | `#151412` on coral | button text | Dark text on coral is 6.4:1. White on coral fails AA. |
| `--night` | `#121110` | the race, the closing call | Two dark moments: the problem and the decision. |
| `--device` | `#1E7A4C` | "on-device" state | Green means private. It is used only in status badges, so it carries meaning. |
| `--cloud` | `#2F5BD3` | "cloud" state | Blue means it left the device. It is always visible when it happens. |

### Typography: three voices
| Role | Face | Why |
|---|---|---|
| Display | **Instrument Serif** (regular and italic), set large and tight | Editorial and human. It reads like a magazine story about a person, not a SaaS dashboard. The italic is used for the human phrase in a headline ("two seconds", "his words"). |
| Text and UI | **Onest** 400–600 | The same face as the app, so moving from the page into the app is seamless. Open shapes and high legibility at 18px. |
| Evidence | **JetBrains Mono** 400–500, small | Every measured number (2.4 s, ONLY_ON_DEVICE, 0 words stored) is set in mono. Mono signals "measured, not marketing" and builds trust without adding words. |

Scale (fluid, `clamp`): display 56→120px, h2 40→76px, h3 22px, lead 20→22px, body 18px/1.6, small 15px, label 12.5px mono uppercase with +0.06em tracking. Body text never drops below 16px, because the audience skews older.

### Space and grid
- 4px base. Steps: 4, 8, 12, 16, 24, 32, 48, 64, 96, 128, 176.
- Sections pad `clamp(96px, 12vw, 176px)` top and bottom. **Height comes from the content, never from the viewport.** This is the root fix for the overlap bug.
- 12-column grid, 1240px max content, 24px gutter (32px on desktop), side margin `clamp(20px, 5vw, 64px)`, so the left and right edges always match.
- Reading width is capped at 62 characters.

### Shape and depth
Radius 12 for controls, 20 for cards, 28 for media and product frames, pills for chips. There is one shadow, a soft long elevation, used only for things that float (the demo card, product frames, the phone). Flat everywhere else, so elevation means "this is the product".

### Components
Nav (sticky, blurs on scroll, collapses to a sheet on phones), buttons (primary coral, secondary outline, text link with arrow), chips, status badge (device, cloud, prepared), live demo card, browser frame with a real screenshot, phone frame, step, bento tile, ladder diagram, stat, plan card, accordion FAQ, closing call, footer, and a mobile action bar.

### Imagery and iconography
- **Real product screenshots, not drawings.** Judges and families both ask "does it exist?", and a real screen answers that in a glance. The crops show only real output.
- **Photographs only where they carry feeling** (the hero and the family section). They are documentary in tone, of older couples at home, never stock-smiling. They are stand-ins and credited.
- **No illustrations.** For a serious illness, cartoons feel like they make light of it.
- Icons are 1.5px stroke line icons at 20–24px, plus real brand marks (Gemini, Chrome, Firebase), because "built on Google's stack" is proof.

### Motion principles
1. **Motion explains time.** The only choreographed motion is the reply arriving (hero demo) and the race. Both show the product's single claim.
2. **Reveal, don't perform.** Sections fade up 16px over 700ms with `cubic-bezier(.22,1,.36,1)`, and play once. No parallax or scroll-jacking. Assistive-tech users and tired readers must never fight the page.
3. **UI feedback is fast.** Hover and press take 160–200ms. Buttons press to 0.98.
4. **Reduced motion gets the finished state** instantly (the demo shows replies, the race shows the result).

## 3. Page structure and why each section exists

The order follows the visitor's questions in the order they arise: *What is it? → Do I have this problem? → How does it work? → Is it really his voice? → Is it private? → What about us, the family? → Does it work? → What does it cost? → But what if…? → OK.*

| # | Section | The visitor's question | What it does for the decision |
|---|---|---|---|
| 1 | **Hero**: "Sam has two seconds to answer." Live demo card on a photograph. CTA *Try it free*, a link *See how it works*, and a trust line (free for speakers · no account · works offline). | What is it? Is it for us? | The promise in one line, plus a working product you can use without leaving the page. Interaction is the strongest form of proof. |
| 2 | **Proof strip**: four measured numbers in mono (2.4 s, 10× faster, 0 words stored, $0). | Is this real? | Facts before features. It turns "nice idea" into "measured". |
| 3 | **The race** (dark): typing 34 s vs choosing 3.4 s, playable. | Do I have this problem? | Families have lived the 30-second silence. Seeing it named makes them feel understood, and that is where trust starts. |
| 4 | **How it works**: Listen → Choose → Speak, beside a real Talk screen. | How does it work? | Three steps prove it's simple. The real screen proves it exists. |
| 5 | **His meaning, his words** (bento): Intent, Your words, Who's here, Refine. | Will it put words in his mouth? | This is the biggest emotional objection, answered with mechanisms, not promises. Sam picks the meaning; the model only finds words. |
| 6 | **Prepare**: the night before → in the room. | What about the conversations that matter most? | It extends daily value (clinic visits, family, interviews) and shows depth without a second product. |
| 7 | **Privacy and hybrid AI**: the routing ladder and "what Sam says is stored nowhere". | Where do our conversations go? | It removes the privacy objection, and it is the technical heart for judges. Firebase AI Logic modes are shown in mono. |
| 8 | **For families**: the Help alert reaching a phone, the style profile, counts-only insight. | What do we do? Will I know if he needs me? | The buyer is often the family. It shows them their role and their peace of mind. |
| 9 | **Evidence**: research numbers with sources, what we have measured, and an honest "not yet tested with people with ALS — pilot with us". | Why should I believe you? | There are no fake testimonials. Honest proof plus an invitation converts clinicians, and judges reward candour. |
| 10 | **Pricing**: Speaker $0 forever, Family $10/month from 2027, Clinics on request. | What does it cost? | "Free for the person who can't speak" removes the last barrier. The anchor is the $6–9k device. |
| 11 | **Questions** (two columns: a heading and contact on the left, an accordion on the right). | But what if…? | Six objections answered in one line each, then the CTA again. |
| 12 | **Closing call** (dark): "Be part of the conversation again." | OK, what now? | One button, with no decoy links next to it. |
| 13 | **Footer**: links, credits, open source. | Who's behind it? | Legitimacy and the code. |

### Calls to action
- **Primary, everywhere: "Try Speak Up free"**, opening /app/. It appears in the nav, the hero, after pricing, in the closing call, and in the mobile action bar.
- **Secondary: "See how it works"** in the hero, for visitors not ready to commit.
- **Clinics: "Join the pilot"** (email), in evidence and pricing.
- One primary action per screen.

### Social proof: the honest version
We have no users yet, so we show no testimonials and no logos of customers we don't have. Proof comes from four places:
1. the working demo;
2. measured numbers, each labelled with how it was measured;
3. peer-reviewed sources (Trnka 2007, PMC3096454, SpeakFaster 2024);
4. the open-source code and the Google stack.

The first real quote from a pilot replaces section 9's top slot.
