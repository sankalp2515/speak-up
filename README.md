<div align="center">

<img src="docs/assets/readme/banner.png" alt="Speak Up: two seconds to answer. Replies at conversation speed for people with ALS, drafted by Gemini Nano on their own laptop." width="100%">

<br>

**Speak Up hears what is said to someone who has lost their voice and drafts four replies in their own words in about two seconds, privately, on their own laptop.**<br>
Gemini Nano on the device, cloud Gemini only when allowed, both through **Firebase AI Logic** hybrid inference.

[![CI](https://github.com/sankalp2515/speak-up/actions/workflows/ci.yml/badge.svg)](https://github.com/sankalp2515/speak-up/actions/workflows/ci.yml)
[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-1E7A4C)](LICENSE)
[![Live demo](https://img.shields.io/badge/live-speakup--als.web.app-FF5B2E)](https://speakup-als.web.app)
[![Firebase AI Logic](https://img.shields.io/badge/Firebase_AI_Logic-hybrid-2F5BD3?logo=firebase&logoColor=white)](packages/platform-web/src/firebase/aiLogicInference.ts)
[![Tests](https://img.shields.io/badge/tests-119_unit_%2B_22_rules-151412)](#engineering-quality)
[![WCAG 2.1 AA](https://img.shields.io/badge/axe-0_violations-151412)](docs/TEST-REPORT.md)

[**Try it live**](https://speakup-als.web.app) · [Open the app](https://speakup-als.web.app/app/) · [How it works](#how-it-works) · [System design](#system-design) · [Run it locally](#run-it-locally) · [Judge it in 60 s](#judge-it-in-60-seconds)

</div>

---

## The problem

Most people with ALS lose their speech<sup>[2](#sources)</sup>. Typing with eyes, a switch or a weak hand runs at **under 10 words a minute**<sup>[1](#sources)</sup>; conversation runs at 150. A five-word reply takes about **30 seconds**, and by then the moment is gone. Families stop asking, and the person stops being asked.

| What exists | Why it fails in a conversation |
|---|---|
| Speech devices | **$6,000–9,000** and months of paperwork; every reply still starts from letters |
| Text-to-speech apps | Free, but every word is typed |
| Chatbots | Answer in someone else’s words, on someone else’s server |
| Research (Google SpeakFaster) | Proved partner context cuts key presses by 57%<sup>[3](#sources)</sup>, but nobody can download it |

## The product

<img src="docs/assets/readme/story.png" alt="A day with Speak Up: Wednesday night Sam prepares his clinic answers; Thursday at the clinic his prepared answer comes up first; at home Gemini Nano drafts four replies in two seconds; any time, one press of Help reaches Priya's phone." width="100%">

<table>
<tr>
<td width="50%" valign="top">

**Talk** · the daily loop<br>
The partner speaks; four replies arrive in about two seconds, in Sam’s style and from lines he has said before. He taps the **meaning** first (Yes, No, Not now, Joke…), so the model never chooses for him. Nothing is spoken until he taps.

</td>
<td width="50%" valign="top">

**Prepare** · the moments that matter<br>
The night before a clinic visit or interview, Sam writes his answers at his own pace. The AI never writes first; one tap makes his answer clearer and keeps his words. In the room, Talk offers it first, marked *prepared*.

</td>
</tr>
<tr>
<td><img src="docs/assets/readme/app-talk.webp" alt="Talk screen running on-device: Should we watch the cricket tonight, Not now selected, four replies drafted by Gemini Nano in 4.5 seconds"></td>
<td><img src="docs/assets/readme/app-prepare.webp" alt="Prepare screen: Clinic appointment, the doctor's question about breathing at night, Sam's answer, and one-tap edits"></td>
</tr>
</table>

<details>
<summary><b>Everything else in the product</b></summary>

<br>

| Area | What it does |
|---|---|
| **Who’s here** | Warm with Priya, clear with the doctor; the register follows the person, and the last lines stay in memory |
| **Refine** | Shorter, Warmer, Funnier, More detail: one tap instead of minutes of editing |
| **Your words** | Lines he has said are retrieved on the device and offered first, tagged “your words” |
| **Low energy** | Notices slower choosing and offers three short replies |
| **Help** | Speaks “I need help, please come” and pushes an alert to every caregiver, even with the app closed |
| **Caregiver console** | Write a page about him → cloud Gemini drafts a style profile → review → the laptop uses it offline. Phrase packs, a care assistant with function calling, counts never words |
| **Access** | Touch, one or two switches (scanning), dwell, and a head pointer through the webcam (MediaPipe, self-hosted) |
| **Partner screen** | The last line in large type on a second window or TV |
| **Speed trial** | Five everyday questions timed against typing the same words |
| **Your data** | Export everything as one file, or erase everything |

</details>

<p align="center"><img src="docs/assets/readme/demo.gif" alt="Recording: the doctor asks about breathing at night and Sam's prepared answer appears first, tagged prepared, then is spoken" width="820"><br><sub>Real recording of the live app: the prepared answer comes up first at the clinic.</sub></p>

## How it works

<img src="docs/assets/readme/route.png" alt="Hybrid inference: the partner's turn goes to the orchestrator, which picks the first lane that is allowed, ready and healthy: Gemini Nano on the laptop (2.4 s), cloud Gemini via Firebase AI Logic only if allowed (1.6 s), the phrase bank (0.3 ms), or the keyboard. Four replies come back tagged with their source." width="100%">

Hybrid is the product, not a feature. Each task runs where its **frequency** and **privacy** say it should:

| Task | How often | Runs on | Firebase AI Logic |
|---|---|---|---|
| Draft four replies, rewrite a line, tighten a Prepare answer | Hundreds a day | **Gemini Nano on the laptop** | `InferenceMode.ONLY_ON_DEVICE` |
| Fallback on a phone or older laptop | Occasionally | Cloud Gemini, **only if Sam allows**, always badged | `InferenceMode.ONLY_IN_CLOUD` |
| Style profile from a caregiver’s notes, phrase packs, care assistant | A few a month | Cloud Gemini (long context, function calling) | `InferenceMode.ONLY_IN_CLOUD` |
| Strict-local mode | Any time | Never the cloud: device → phrase bank → keyboard | enforced in policy code and tests |

**Measured** through the Firebase SDK on a 2019 GTX 1660 Ti laptop: **2.2–2.5 s** to four on-device replies, **$0** per conversation ([speed test](hack/SPEED-TEST.md)). Cloud fallback: ~1.6 s.

### Firebase AI Logic at runtime

Not just named here: imported, configured and called on every reply.

| What | Where |
|---|---|
| `getAI(app, { backend: new AgentPlatformBackend(...), useLimitedUseAppCheckTokens: true })` | [`packages/platform-web/src/firebase/app.ts`](packages/platform-web/src/firebase/app.ts#L74-L76) |
| `getGenerativeModel(ai, { mode: InferenceMode.ONLY_ON_DEVICE, onDeviceParams })` and `ONLY_IN_CLOUD` with JSON-schema output | [`packages/platform-web/src/firebase/aiLogicInference.ts`](packages/platform-web/src/firebase/aiLogicInference.ts#L105-L131) |
| `model.generateContentStream(...)` (streamed replies) · `generateContent(...)` · on-device warm-up | [`aiLogicInference.ts`](packages/platform-web/src/firebase/aiLogicInference.ts#L30-L90) |
| Caregiver agent: Gemini function calling over four tools (`ONLY_IN_CLOUD`) | [`packages/platform-web/src/firebase/agentModel.ts`](packages/platform-web/src/firebase/agentModel.ts) · [`core/.../caregiverAgent.ts`](packages/core/src/application/agent/caregiverAgent.ts) |
| Routing policy, breakers, budget, cache, validation | [`packages/core/src/application/inference/orchestrator.ts`](packages/core/src/application/inference/orchestrator.ts) |

## System design

<img src="docs/assets/readme/arch.png" alt="System design: on Sam's laptop, the React PWA sits on @speakup/core (zero dependencies: HybridInferenceOrchestrator, ConversationController, prompt library, own-words memory, Prepare and StoryBank, caregiver agent) and @speakup/platform-web adapters, which call Gemini Nano, Web Speech and IndexedDB on the device. Only when allowed, AiLogicInference calls Firebase AI Logic and Gemini on Vertex AI. Firestore holds profile, phrases, counts and alerts, never words. A Cloud Function sends Help alerts through Cloud Messaging to the caregiver console." width="100%">

**Design decisions**

- **No server in the hot path.** Drafting runs on the speaker’s GPU: nothing to scale, nothing to leak, nothing to pay per conversation.
- **Clean architecture.** `@speakup/core` has zero runtime dependencies and talks to the world through ports; an architecture test fails the build if it imports Firebase, browser globals or adapters.
- **Never a dead end.** Timeouts keep streamed partials, a circuit breaker guards each lane, a cold model is skipped (not failed), and the deterministic phrase bank always answers.
- **Security rules are the API.** Roles (speaker, caregiver), schema validation, increment-only counters and single-use invites through atomic batches, all in [`firestore.rules`](firebase/firestore.rules) with 22 emulator tests.
- **Remote Config as the control plane.** Kill switches, prompt versions, timeouts and cloud budgets change without a release.

<img src="docs/assets/readme/privacy.png" alt="Privacy model: stays on the laptop (what was said, drafts, authorship log, prepared answers, conversation memory); synced through Firebase (style profile, phrases, settings, counts, Help alert kind and time with 30-day TTL, presence); stored nowhere (what Sam said, what was said to him, unknown fields)." width="100%">

More: [Architecture](docs/ARCHITECTURE.md) · [Frontend](docs/FRONTEND.md) · [Product depth](docs/PRODUCT-DEPTH.md) · [Security](SECURITY.md) · [Operations](docs/OPERATIONS.md) · [Test report](docs/TEST-REPORT.md)

## Judge it in 60 seconds

1. Open **[speakup-als.web.app](https://speakup-als.web.app)** and type anything into **Ask Sam something**. The presets replay real Gemini Nano output recorded on our test laptop; anything else runs the real phrase-bank ranker.
2. **Try Speak Up free** → **Try it as Sam** (a sample profile) → tap *Should we watch the cricket tonight?* Four replies arrive with a badge saying where they came from: **On-device**, **Cloud** or **Phrase bank**. Tap **Not now** and watch them re-draft. Tap one, then **Speak**.
3. **Prepare** → *Clinic appointment* → answer a question → **Clearer** → **Save to my words**. Back in **Talk**, ask *How is your breathing at night?*: the first reply is tagged **prepared**.
4. **Speed trial**: five questions, timed against typing at ALS speed.
5. **On-device**: desktop Chrome with Gemini Nano available (see [`chrome://on-device-internals`](docs/OPERATIONS.md); the model needs about 20 GB free disk to install), then press **Prepare on-device AI** once. The badge turns **On-device**.

No account is needed for speakers (anonymous Firebase Auth). Conversations are never stored on a server.

## Run it locally

```bash
git clone https://github.com/sankalp2515/speak-up.git && cd speak-up
npm install
npm run dev          # landing at http://localhost:5173, the app at /app/
```

That runs in **Demo mode**: data stays in the browser, replies replay recorded Gemini Nano runs or come from the phrase bank. For live Gemini Nano, cloud Gemini, Firestore sync, caregiver sign-in and push:

1. Create a Firebase project (Blaze for Vertex AI), enable **AI Logic**, **Auth** (Anonymous + Google), **Firestore**, **App Check** (reCAPTCHA Enterprise), **Remote Config** and **Cloud Messaging**.
2. Copy [`apps/web/.env.example`](apps/web/.env.example) to `apps/web/.env.local` and fill it in.
3. Deploy rules, config and functions: `npm run deploy:rules && npm run deploy:remoteconfig && firebase deploy --only functions`.

Full walkthrough, App Check debug tokens and Gemini Nano setup: **[docs/OPERATIONS.md](docs/OPERATIONS.md)**.

<details>
<summary><b>All scripts</b></summary>

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server (landing + app) |
| `npm run build` | Production build of landing and app |
| `npm run check` | Typecheck, lint (architecture rules) and tests with coverage thresholds |
| `npm test` | Unit and integration tests (Vitest) |
| `npm run bench` | Hot-path micro-benchmarks |
| `npm run test:rules` | Firestore rules on the emulator (needs JDK 21) |
| `npm run deploy:hosting` | Build and deploy to Firebase Hosting |

</details>

## Repository map

```
apps/web/                  React 19 PWA (the app at /app/) and the landing page
packages/core/             zero-dependency domain + application layer: orchestrator, prompts, controller,
                           prepare + story bank, own-words memory, caregiver agent, ports
packages/platform-web/     Firebase and browser adapters: AI Logic, Firestore, Auth, App Check, Web Speech, push
functions/                 Cloud Function onHelpAlert (Firestore trigger → FCM multicast)
firebase/                  firestore.rules, indexes, Remote Config template, rules tests
docs/                      architecture, design, operations, test report
hack/                      hackathon evidence: research, validation, speed test, pitch
```

## Engineering quality

| Gate | Bar | Status |
|---|---|---|
| Types | TypeScript strict + `noUncheckedIndexedAccess` | 0 errors |
| Architecture | ESLint import rules + `architecture.test.ts`: core can’t import Firebase or browser globals | enforced in CI |
| Tests | Vitest unit + integration, Firestore rules on the emulator | **119 + 22 passing** |
| Coverage | `@speakup/core` ≥ 85% lines, ≥ 80% branches | enforced in CI |
| Performance | `perf-budget.test.ts`: phrase ranking < 2 ms, parsing < 0.2 ms, cache hit < 0.05 ms | enforced in CI |
| Accessibility | axe-core WCAG 2.1 A/AA on the landing page and 10 app screens | **0 violations** |
| Supply chain | `npm audit --omit=dev`; core has 0 runtime dependencies | no high/critical |

## Responsible AI

Sam sets the meaning; the model only finds words. Nothing is spoken without his tap, every line is editable, and a private log marks each line as chosen, edited or typed. Prepare never writes first. Cloud use is opt-in and always visible. Speak Up is a communication tool, not a medical device. **Sam is a composite persona**, and Speak Up has not yet been tested with people living with ALS: we are looking for clinics to pilot it with speech therapists.

## Sources

1. Trnka et al., NAACL-HLT 2007: [word prediction and communication rate in AAC](https://aclanthology.org/N07-2044.pdf).
2. U.S. National Library of Medicine: [speech loss in ALS (PMC3096454)](https://pmc.ncbi.nlm.nih.gov/articles/PMC3096454/).
3. Cai et al., Nature Communications 2024: [SpeakFaster (PMC11530652)](https://pmc.ncbi.nlm.nih.gov/articles/PMC11530652/).

## License

[Apache License 2.0](LICENSE). Built for **#BuildHybridAI 2026** (Web / Chrome track). Photographs via Wikimedia Commons ([credits](apps/web/credits.html)).
