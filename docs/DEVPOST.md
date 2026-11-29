# Devpost submission: Speak Up

Copy each block into the matching Devpost field. Links: live https://speakup-als.web.app · app https://speakup-als.web.app/app/ · code https://github.com/sankalp2515/speak-up · video: _add the YouTube link_.

## Project name
Speak Up

## Elevator pitch (200 characters)
People with ALS type under 10 words a minute; conversation moves at 150. Speak Up drafts replies in their own words in about 2 seconds, on their own laptop, and never speaks without their tap.

## Built with
Firebase AI Logic (hybrid inference: Gemini Nano on device, Gemini on Vertex AI in the cloud), Firebase App Check (reCAPTCHA Enterprise), Cloud Firestore, Cloud Functions (2nd gen), Firebase Cloud Messaging, Firebase Authentication, Remote Config, Firebase Hosting, Chrome Prompt API, Web Speech API, React, TypeScript, Vite, Vitest, GitHub Actions.

## Inspiration
Most people with ALS lose the ability to speak, but not the ability to think or choose. They type with one finger, a switch or their eyes, at under 10 words a minute. A five-word answer takes about 30 seconds, and by then the conversation has moved on. Google's SpeakFaster research showed that using what the other person just said cuts key presses by more than half, but nobody can download it. Dedicated speech devices cost $6,000 to $9,000 and still start from the alphabet. We wanted the person with ALS back inside the conversation, at the speed of the conversation.

## What it does
- **Talk:** Speak Up listens to the partner (or you type what was said). About two seconds later, four replies appear in the speaker's own style. They tap one, edit it, or type a few initials ("t b g" becomes "Tired, but good.") to steer, then press Speak. Nothing is ever said without their tap.
- **Sam decides the meaning, Speak Up finds his words:** one tap on **Yes · No · Not now · Ask back · Joke · Feeling** and every draft carries that answer. Research on AI-driven AAC (Speak Ease 2025, CHI 2026) found users feel the system "chose for them"; intent-first puts the choice back with the speaker.
- **His own words:** drafts are grounded in lines he has actually said before, retrieved on the laptop from his private log; a reply that reuses one is marked **your words**. Nothing leaves the device.
- **Who's here and what was just said:** pick Priya, Maya or Doctor and the register changes (teasing vs clear and factual); the last few lines stay in memory so replies follow the thread. **Low energy** gives fewer, shorter replies.
- **One-tap refine:** Shorter · Warmer · Funnier · More detail rewrite the chosen line, replacing the most expensive action for switch and eye-gaze users (editing) with one selection.
- **Prepare, then Talk:** before a clinic visit, a family visit or an interview, Speak Up asks the likely questions and Sam writes his answers at his own pace. The AI never writes first; one-tap edits (Shorter, Clearer, Add an example, Lead with the point) improve *his* answer and drop any rewrite that leaves his words. Practice fades the help (full answer, first words, the point, nothing), the cueing method speech therapists use. In the conversation, Talk offers his prepared answer first, instantly, marked **prepared**. Everything stays on the laptop; caregivers see only counts.
- **Help:** always in the top bar. One press says "I need help, please come" aloud and alerts every caregiver: live in an open console, and as a **push notification on their phone or laptop even when Speak Up is closed** (a Cloud Function fans the alert out through Firebase Cloud Messaging). Content-free: who and when.
- **Every reply shows where it came from:** On-device (Gemini Nano), Cloud (Gemini, only if the speaker allows it) or Phrase bank. If AI is unavailable, the speaker's own phrases still answer, and the keyboard is always there.
- **Caregivers** join with a one-time code, write a few lines about the speaker, and cloud Gemini turns them into a short style profile that the laptop then uses offline. Their console shows **"Sam is answering…"** so nobody talks over him, and Help alerts with sound and a notification.
- **Care assistant (agent):** Gemini with function calling prepares a clinic visit (a phrase pack in Sam's voice, questions worth asking) or explains the week. Its tools read only the profile, the phrases and content-free counters, run in the browser, and every call is shown; the pack is saved only when the caregiver presses Save.
- **Private by design:** conversations never leave the device. A local log marks every line as chosen, edited, typed or phrase. Speakers can export or erase everything.
- **Accessible:** large targets, keyboard shortcuts, a one-switch scanning mode, **dwell selection** (works with eye trackers and head mice) and a **webcam head pointer** for people with no hand movement and no eye tracker (MediaPipe on device; the camera image never leaves the laptop).
- **Partner view:** the line Sam just said in very large type, flipped to face someone across the table or on a second screen, for noisy rooms and hearing loss. Same device only.
- **Fatigue-aware:** when choosing replies takes much longer than Sam's usual pace, Speak Up offers Low energy; it never switches on its own.
- **Speed trial:** five everyday questions, timed against typing the same words at ALS typing speed.

## How we built it
Hybrid inference is the product, not a feature. We route each task by how often it happens and how private it is:

| Task | How often | Where | AI Logic mode |
|---|---|---|---|
| Reply drafts, initials | Hundreds a day | On device, Gemini Nano | `ONLY_ON_DEVICE` |
| One-tap refine | Several a conversation | On device first; cloud only if allowed | `ONLY_ON_DEVICE` → `ONLY_IN_CLOUD` |
| Fallback when the device can't | Occasional | Cloud Gemini (Vertex AI), only if allowed | `ONLY_IN_CLOUD` |
| Style profile, phrase packs | A few a month | Cloud Gemini, written by a caregiver | `ONLY_IN_CLOUD` |
| Care assistant (function calling) | A few a week | Cloud Gemini plans, tools run in the browser | `ONLY_IN_CLOUD` + tools |
| Prepare: tighten an answer, partner follow-up | When preparing | On device first; cloud only if allowed | `ONLY_ON_DEVICE` → `ONLY_IN_CLOUD` |
| Prepare: story bank, practice, matching in Talk | Every question | On device, no model (key-word retrieval and a cue ladder) | none |
| Storing what was said | Never | Nowhere | — |

- A zero-dependency TypeScript core owns the engine: a fallback ladder (device → cloud → phrase bank), latest-wins scheduling so the model only works on the newest turn, drafting that starts when the partner pauses, a persisted cache, circuit breakers, a client cloud budget, schema-validated output and content-free telemetry. 80 unit tests, 90% coverage, architecture tests that fail the build if conversation content could reach a server.
- Firestore security rules are our API: deny by default, role-based caregiver access, single-use invites done with an atomic batch (no server), increment-only counters with no text. 19 rules tests run on the emulator in CI.
- App Check (reCAPTCHA Enterprise) is enforced on AI Logic and registered for Firestore (enforcement follows launch traffic); Remote Config holds kill switches for the cloud and for suggestions.
- The web app is React on that core, with a hash router, an offline service worker, and an axe audit with 0 serious issues.

## Challenges we ran into
- Our first live test answered from the cloud even on a laptop with Gemini Nano: a cold model takes about 20 s to load, so the first on-device calls hit the 4.5 s timeout and tripped the circuit breaker. Now the model loads at startup when it is already downloaded, the router skips the device (without counting a failure) until it is warm, and the UI says "Loading Gemini Nano…" meanwhile.
- Gemini Nano on Chrome needed the Gemma 4 flag; without it the model download stayed at 0%. We measured 2.2 to 2.5 s per set of four replies through the Firebase SDK, so we start drafting when the partner pauses and stream replies in as they complete.
- On a billed project the Gemini Developer API wanted separate prepaid credits, so we moved cloud inference to the Vertex AI backend of Firebase AI Logic, which bills to Google Cloud.
- Small models drift, so every output is schema-constrained, parsed defensively and length-capped, and a bad answer simply drops to the next rung of the ladder.

## Accomplishments that we're proud of
- A speaker can hold a real conversation with replies in about two seconds that never touch a server.
- Never a dead end: with no model and no network, the phrase bank still answers.
- Caregiver invites, versioned profiles and role-based access with no backend server at all.

## What we learned
Hybrid is a product decision before it is a technical one: privacy and cost decide the route, and the user should always see which route answered.

## What's next for Speak Up
Testing with ALS families and speech therapists; Android and iOS clients sharing the same Firestore; personal voice (installed neural voices today, a voice clone with an offline fallback next); a clinic dashboard for speech therapists. The same loop helps anyone who can still read and choose but has lost their voice: motor neurone disease, laryngectomy, stroke.

## Screenshots to upload (in this order)
1. Landing hero with the playable card (`apps/web/public/share.jpg`)
2. Talk with four replies and the **On-device** badge (take on your Chrome with Gemini Nano)
3. The race section: 34 s typing vs 3.4 s choosing
4. Caregiver console: profile drafted from notes
5. Speed trial result card
