# Stitch prompts: three directions, one page structure

Shared structure (conversion order) is identical in all three; only the visual system changes.

## Shared page brief
Landing page for "Speak Up", a free web app that helps adults who lost their speech to ALS reply in real conversations. It listens to the other person, drafts 3-4 replies in the user's own words on their own device in about 2 seconds, the user picks or edits one, and it speaks it aloud. Nothing is spoken without the user's choice; conversations never leave the device.

Sections in order:
1. Nav: wordmark "Speak Up", links How it works, Privacy, Caregivers, Pricing, FAQ; button "Try Speak Up".
2. Hero (one screen): headline (direction-specific), subline "People with ALS type under 10 words a minute. Conversation moves at 150. Speak Up drafts your reply while the moment is still there." Buttons "Try Speak Up free" and "Watch the 2-minute demo". Below: the real product window: partner bubble "Priya: Tea or coffee?", four reply tiles ("Coffee, please." selected, "Tea today, with honey.", "Neither, thanks.", "Surprise me."), an initials field "t b g", a large "Speak" button, a small badge "On-device · 2.1 s".
3. The problem: a side-by-side race: "Typing it: 34 seconds" with a slow letter-by-letter bar vs "Speak Up: 2 seconds" with tiles. One line: "By the time a five-word reply is typed, the conversation has moved on."
4. How it works: four steps with small UI fragments: Listen (live transcript), Suggest (tiles stream in), Choose or edit, Speak (voice waveform).
5. Private by design: diagram of a laptop where everything happens on-device; a fallback ladder "On-device -> Cloud (only if you allow) -> Your phrases -> Keyboard". Line: "Your conversations never leave your device."
6. Built for real hands: feature grid: initials steer replies, edit before speaking, works offline, one-switch scanning, your own phrases, authorship log (typed / edited / suggested).
7. For caregivers and speech therapists: caregiver console card showing a style profile built from an intake ("Sam, retired teacher, dry humour, says 'Righto'"), invite code, phrase packs for appointments.
8. Evidence: two research stat cards: "57% fewer keystrokes when replies use the partner's words (Google SpeakFaster research)" and "80-95% of people with ALS lose functional speech". No fake testimonials.
9. Pricing: Free for speakers (everything on-device), Family Pro $10/month (coming 2027: caregiver console, topic packs), Clinics (contact). Note "Dedicated speech devices cost $6,000-9,000."
10. FAQ: Does it ever speak for me? (Never without your tap) / Where do my conversations go? (Nowhere, on-device) / What do I need? (Chrome on a laptop; iPhone uses cloud if you allow) / Does it work offline? / Is it a medical device? (No).
11. Closing call to action band: headline "Be part of the conversation again." Button "Try Speak Up free".
12. Footer: columns Product, Privacy, Open source (Apache-2.0, GitHub), Built for #BuildHybridAI with Firebase AI Logic.

## Direction 1 · Late conversation
Visual system: dark, warm, cinematic. Background #0d060b, surfaces #1b0e17, text #ffffff, muted #b9a9b3, single accent #ff488b (used only for the selected tile, the Speak button and the on-device badge: 60/30/10). Font Geist for everything, Geist Mono for labels, badges and timings; headline weight 500, tight tracking. Hero headline: "Answer while the moment is still there." Centered headline over the product window rising out of a softly lit frame with fine grain. Rounded 16px cards, hairline borders, generous spacing.

## Direction 2 · Clear air
Visual system: light, calm, clinical-grade trust without being cold. Background #ffffff, surfaces #f3f3f3, text #232323, muted #6b6b6b, single accent mint #a1ffcb with dark green text #0b3d22 (selected tile, live states, badges: 60/30/10); primary buttons solid #232323. Font Instrument Sans for everything, DM Mono for labels and timings. Hero headline: "Answer while the moment is still there." Swiss grid, lots of white space, left-aligned headings, product window on a pale top glow, small pulsing line diagrams.

## Direction 3 · Spoken word
Visual system: high contrast, editorial, type-led. Background #000000, surfaces #0d0d0d, text #ffffff, muted #9a9a9a, single accent cyan #93f1f7 (selected tile, Speak button, badges: 60/30/10). Font Onest for headings and body, JetBrains Mono for labels and timings, and Instrument Serif italic for ONE emphasised word per headline in the accent colour. Hero headline: "Reply at the speed of *conversation*." (italic serif on "conversation"). Very large type, centered hero over the product window, the problem section as a huge typographic race "34 s vs 2 s".
