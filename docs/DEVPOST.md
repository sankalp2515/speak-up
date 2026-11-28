# Devpost submission: Speak Up

Copy each block into the matching Devpost field. Links: live https://speakup-als.web.app · app https://speakup-als.web.app/app/ · code https://github.com/sankalp2515/speak-up · video: _add the YouTube link_.

## Project name
Speak Up

## Elevator pitch (200 characters)
People with ALS type under 10 words a minute; conversation moves at 150. Speak Up drafts replies in their own words in about 2 seconds, on their own laptop, and never speaks without their tap.

## Built with
Firebase AI Logic (hybrid inference: Gemini Nano on device, Gemini on Vertex AI in the cloud), Firebase App Check (reCAPTCHA Enterprise), Cloud Firestore, Firebase Authentication, Remote Config, Firebase Hosting, Chrome Prompt API, Web Speech API, React, TypeScript, Vite, Vitest, GitHub Actions.

## Inspiration
Most people with ALS lose the ability to speak, but not the ability to think or choose. They type with one finger, a switch or their eyes, at under 10 words a minute. A five-word answer takes about 30 seconds, and by then the conversation has moved on. Google's SpeakFaster research showed that using what the other person just said cuts key presses by more than half, but nobody can download it. Dedicated speech devices cost $6,000 to $9,000 and still start from the alphabet. We wanted the person with ALS back inside the conversation, at the speed of the conversation.

## What it does
- **Talk:** Speak Up listens to the partner (or you type what was said). About two seconds later, four replies appear in the speaker's own style. They tap one, edit it, or type a few initials ("t b g" becomes "Tired, but good.") to steer, then press Speak. Nothing is ever said without their tap.
- **Every reply shows where it came from:** On-device (Gemini Nano), Cloud (Gemini, only if the speaker allows it) or Phrase bank. If AI is unavailable, the speaker's own phrases still answer, and the keyboard is always there.
- **Caregivers** join with a one-time code, write a few lines about the speaker, and cloud Gemini turns them into a short style profile that the laptop then uses offline. They can prepare phrase packs before an appointment.
- **Private by design:** conversations never leave the device. A local log marks every line as chosen, edited, typed or phrase. Speakers can export or erase everything.
- **Accessible:** large targets, keyboard shortcuts, and a one-switch scanning mode for people who control a computer with a single button.
- **Speed trial:** five everyday questions, timed against typing the same words at ALS typing speed.

## How we built it
Hybrid inference is the product, not a feature. We route each task by how often it happens and how private it is:

| Task | How often | Where | AI Logic mode |
|---|---|---|---|
| Reply drafts, initials | Hundreds a day | On device, Gemini Nano | `ONLY_ON_DEVICE` |
| Fallback when the device can't | Occasional | Cloud Gemini (Vertex AI), only if allowed | `ONLY_IN_CLOUD` |
| Style profile, phrase packs | A few a month | Cloud Gemini, written by a caregiver | `ONLY_IN_CLOUD` |
| Storing what was said | Never | Nowhere | — |

- A zero-dependency TypeScript core owns the engine: a fallback ladder (device → cloud → phrase bank), latest-wins scheduling so the model only works on the newest turn, drafting that starts when the partner pauses, a persisted cache, circuit breakers, a client cloud budget, schema-validated output and content-free telemetry. 80 unit tests, 90% coverage, architecture tests that fail the build if conversation content could reach a server.
- Firestore security rules are our API: deny by default, role-based caregiver access, single-use invites done with an atomic batch (no server), increment-only counters with no text. 19 rules tests run on the emulator in CI.
- App Check (reCAPTCHA Enterprise) is enforced on AI Logic and registered for Firestore (enforcement follows launch traffic); Remote Config holds kill switches for the cloud and for suggestions.
- The web app is React on that core, with a hash router, an offline service worker, and an axe audit with 0 serious issues.

## Challenges we ran into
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
Testing with ALS families and speech therapists; Android and iOS clients sharing the same Firestore; eye-gaze input; learned voices; a clinic dashboard for speech therapists. The same loop helps anyone who can still read and choose but has lost their voice: motor neurone disease, laryngectomy, stroke.

## Screenshots to upload (in this order)
1. Landing hero with the playable card (`apps/web/public/share.jpg`)
2. Talk with four replies and the **On-device** badge (take on your Chrome with Gemini Nano)
3. The race section: 34 s typing vs 3.4 s choosing
4. Caregiver console: profile drafted from notes
5. Speed trial result card
