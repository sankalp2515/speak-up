# Speak Up 🗣️

**Conversation-speed communication for people who can't speak. It's private, works offline, and the user stays in control.**

Speak Up listens to the conversation partner and offers 3–4 replies in the user's own voice in about 2 seconds. The replies are generated **on-device by Gemini Nano 4** through **Firebase AI Logic hybrid inference**. The user picks, edits or types a reply, and Speak Up speaks it. A caregiver or speech therapist uses **cloud Gemini** to teach Speak Up who the user is. That profile is "prepared online and used offline".

> Built for **#BuildHybridAI 2026** (Web/Chrome track). License: Apache-2.0. Repository: https://github.com/sankalp2515/speak-up

## The problem
People with ALS lose functional speech (80–95%) and fall back on typing at **under 10 words per minute**, while conversation runs at 150–200 (Trnka et al., ACL 2007). By the time a 5-word reply is typed (30+ seconds), the conversation has moved on. Dedicated speech devices cost $6–9k and take months to arrive. Using the partner's last sentence as context cut user effort by 57% in Google's SpeakFaster research, but no shipping product does it, and cloud AI tools would send intimate conversations to a server. [Full PRD →](docs/PRD.md)

## Why hybrid is the product, not a feature
| Task | Frequency | Data | Runs | Firebase AI Logic mode |
|---|---|---|---|---|
| Reply suggestions from the partner's turn | Hundreds per day | Intimate | **On-device** (Gemini Nano 4) | `ONLY_ON_DEVICE` |
| Initials → sentence (`t b n g` → "Tired, but good.") | Hundreds per day | Intimate | **On-device** | `ONLY_ON_DEVICE` |
| Fallback when the device can't (iPhone, older laptop) | Occasional | Speaker opted in | **Cloud** (visible badge) | `ONLY_IN_CLOUD` |
| Build style profile from a long caregiver intake | A few per month | Consented | **Cloud** (long context, quality) | `ONLY_IN_CLOUD` |
| Topic pack before an appointment | Weekly | Consented | **Cloud**, then cached offline | `ONLY_IN_CLOUD` |
| Strict-local mode | — | — | **Never cloud**: device, then phrase bank, then keyboard | enforced in policy code + tests |

Measured on a 2019 GTX 1660 Ti laptop through the Firebase SDK: **2.2–2.5 s per suggestion set, 100% on-device, $0 per conversation** ([speed test](hack/SPEED-TEST.md)).

## Architecture (highlights)
```
apps/web (UI) ──▶ @speakup/core (zero dependencies)                    ──▶ @speakup/platform-web (adapters)
                  ConversationController                                  AI Logic (hybrid) · Web Speech (local STT/TTS)
                  HybridInferenceOrchestrator:                            Firestore (offline cache) · Auth · App Check
                    policy ladder device → cloud → phrase bank            Remote Config · IndexedDB
                    latest-wins scheduler + single-flight
                    speculative start on speech pause
                    LRU+TTL cache (persisted) · circuit breakers
                    cloud budget · output validation · telemetry
```
- **No server in the hot path.** Inference runs on the user's GPU, so there is nothing to scale and nothing to leak. Firebase handles sync, auth and config.
- **Conversation content never leaves the device.** This is enforced in three layers: there is no remote port for utterances (an architecture test checks this), Firestore rules deny unknown collections and fields, and telemetry is content-free.
- **Never a dead end.** If AI fails, times out or is disabled, the deterministic phrase bank still answers.
- **Firestore security rules are the API.** They provide role-based access (speaker / caregiver / SLP), schema validation, optimistic concurrency, increment-only metrics, and **serverless single-use invites** via atomic batches.

Read more: [System design](docs/ARCHITECTURE.md) · [Backlog](docs/BACKLOG.md) · [Security audit](SECURITY.md) · [Operations](docs/OPERATIONS.md)

## Repository layout
```
packages/core/            domain + application (orchestrator, prompts, ranking, controller), 0 deps
  src/domain/             types, errors, validation (shared contracts), defaults, text utils
  src/application/        inference/, prompts/, conversation/, phrases/, profile/, invites/, log/, metrics/
  src/ports/              interfaces implemented by adapters
  test/                   unit + architecture fitness tests (fakes, no network)
packages/platform-web/    Firebase + browser adapters, composition root (createSpeakUp)
apps/web/                 frontend (React + Vite PWA; separate UI direction)
firebase/                 firestore.rules, indexes, Remote Config template, rules tests
docs/                     PRD, architecture, backlog, operations
hack/                     hackathon research, validation, speed test (evidence base)
```

## Quick start
```bash
npm install
npm run dev            # landing page at http://localhost:5173, the app at http://localhost:5173/app/
npm run check          # typecheck + lint (architecture rules) + 80 tests with coverage thresholds
npm run bench          # hot-path micro-benchmarks
npm run test:rules     # security rules on the Firestore emulator (needs JDK 21)
```
Then follow [docs/OPERATIONS.md](docs/OPERATIONS.md) for the Firebase project, App Check debug token and **enabling Gemini Nano 4** (`chrome://flags/#gemma4-for-built-in-ai`).

### For judges
- The app works on any browser. Without Gemini Nano it falls back to cloud (if allowed) or the phrase bank, and a badge always shows the **source** (`On-device · 2.1 s` / `Cloud` / `Phrases`).
- To see on-device inference: desktop Chrome 139+, enable the flag above, relaunch, then tap **Start** once to download the model (~2.3 GB).
- Add `?debug=1` for live diagnostics: breaker states, cache hit rate, per-route p50/p95.

## Frontend integration (API for the UI)
```ts
import { createSpeakUp } from '@speakup/platform-web';

const app = await createSpeakUp({
  firebase: { apiKey, authDomain, projectId, appId },
  recaptchaSiteKey, appCheckDebugToken, debug: location.search.includes('debug'),
});
const { uid } = await app.startSpeakerSession('Sam');       // anonymous auth + live settings/profile/phrases

// React: const state = useSyncExternalStore(app.conversation.store.subscribe, app.conversation.store.getSnapshot)
await app.conversation.warmUp();      // from the first user tap (downloads/loads Gemini Nano)
app.conversation.startListening();    // partner speech → speculative suggestions on pause
app.conversation.setInitials('t b g'); // steer with initials
app.conversation.selectSuggestion(0); // → draft (never auto-spoken)
app.conversation.editDraft('…');      // tracked as "edited"
await app.conversation.speak();       // speaks + local authorship log + content-free metrics

// Caregiver console
const invite = await app.invites.create(uid, 'Sam');                // speaker side
await app.invites.redeem(code, caregiverUid, 'Priya');               // caregiver side
const draft = await app.profiles.buildDraft(speakerUid, intake, caregiverUid); // cloud Gemini
await app.profiles.save(speakerUid, draft, currentVersion, caregiverUid);
```
`ConversationState` exposes `status`, `partnerTurn`, `suggestions[]`, `suggestionSource`, `suggestionLatencyMs`, `draft`, `draftOrigin`, `deviceAvailability`, `modelDownloadProgress`, `speechMode` and `error{code,message}`. Map `error.code` (`SpeakUpError` codes) to human copy.

## The product
| Screen | What you can do |
|---|---|
| **Talk** | Listen (or type what was said), watch replies stream in with their source badge, steer with initials, edit, Speak. Keys 1–6 choose, Ctrl+Enter speaks; one-switch scanning for switch users. |
| **Phrases** | One-tap phrases, pinned first; lines you say often are learned on the device. |
| **Caregivers** | One-time invite codes, join a circle, notes → style profile draft → review → save (versioned), phrase packs for appointments, content-free usage. |
| **Log** | A private record of every line, marked chosen, edited, typed or phrase; export. |
| **Settings** | Suggestions, strict local, cloud help, reply count, voice and speed, pointer or one switch. |
| **Your data** | Export everything as one file; erase everything. |

Without Firebase config the app runs in **Demo mode** (a badge says so): data stays in this browser, replies replay real recorded Gemini Nano runs or come from the phrase bank. Add `VITE_FIREBASE_*` to `apps/web/.env.local` for live on-device Gemini Nano, Firestore sync, Google sign-in for caregivers and cloud Gemini. Architecture: [docs/FRONTEND.md](docs/FRONTEND.md) · launch: [docs/LAUNCH-CHECKLIST.md](docs/LAUNCH-CHECKLIST.md) · design: [docs/DESIGN.md](docs/DESIGN.md).

## Engineering quality (what CI enforces)
| Gate | Tool | Bar |
|---|---|---|
| Types | TypeScript strict + `noUncheckedIndexedAccess` | 0 errors |
| Architecture | ESLint `no-restricted-imports`/`globals` + `architecture.test.ts` | core can't import Firebase, browser globals or adapters |
| Tests | Vitest (80 unit/integration) + rules suite on the emulator | all green |
| Coverage | v8 on `@speakup/core` | ≥ 85% lines, ≥ 80% branches (currently ~90% / 84%) |
| Performance | `perf-budget.test.ts` + `npm run bench` | phrase ranking < 2 ms (measured ~0.3 ms), output parsing < 0.2 ms, cache hit < 0.05 ms |
| Supply chain | `npm audit --omit=dev`; core has 0 runtime deps | no high/critical |

## Data rights (GDPR / DPDP)
`app.account.exportAll(uid)` returns one JSON document with everything the server holds plus the local authorship log. `app.account.eraseEverything(uid, 'DELETE')` deletes every remote document (including caregiver links) and then all on-device data; `app.auth.deleteAccount()` removes the identity. The server never held conversation content to begin with.

## How we use Firebase
**AI Logic** (hybrid: on-device Gemini Nano 4 plus cloud Gemini, JSON-schema structured output, streaming, limited-use App Check tokens) · **App Check** (reCAPTCHA v3, enforced) · **Auth** (anonymous speaker, Google caregiver, account linking) · **Firestore** (offline persistence, realtime sync, rules as authorization) · **Remote Config** (kill switches, prompt versions, timeouts, budgets, realtime updates) · **Hosting** (CDN, CSP and security headers).

## Responsible AI
The user steers and the model drafts. Nothing is spoken without the user's choice. Every suggestion is editable. A local log marks each line as typed, edited or suggested. Suggestions can be turned off. No medical claims. Not for children (Gemini terms).
