# Tech Scout: Firebase AI Logic hybrid inference (state as of 2026-11-26)

Scope: research only. All facts come from the pages listed under Sources, scraped 2026-11-26. Items marked [INFERENCE] are my reasoning, not stated in docs. Items marked [STALE] are in older docs and contradict newer ones.

Most doc pages say "Last updated 2026-11-18 UTC". The hybrid feature is explicitly "experimental / public preview" on Android and iOS, so expect API churn.

---

## 1. What hybrid inference is

Firebase AI Logic client SDK routes one request either to an on-device model or to a cloud Gemini model, with automatic fallback.

| Platform | On-device model | SDK entry point | Min SDK |
|---|---|---|---|
| Web | Gemini Nano via Chrome Prompt API | `getGenerativeModel(ai, { mode })` from `firebase/ai` | JS SDK v12.5.0+ (default fallback model needs v13.0.0+) |
| Android | Gemini Nano via ML Kit Prompt API / AICore | `generativeModel(modelName, onDeviceConfig = OnDeviceConfig(mode=...))` | firebase-ai 17.10.0+ (BoM 34.10.0+). Doc sample: `firebase-ai:18.2.0` + `firebase-ai-ondevice:16.0.0-beta08` (on-device SDK NOT in BoM) |
| iOS/macOS | Apple Foundation Models (NOT Gemini Nano) | `HybridModel(primary:, secondary:)` + `GenerativeModelSession` | Firebase iOS SDK v12.13.0+, Swift Package Manager only |

Cloud side: Gemini Developer API (default, no-cost start) or Agent Platform Gemini API (formerly Vertex AI, needs Blaze).

---

## 2. Inference modes

Web (`InferenceMode`) and Android (`InferenceMode` inside `OnDeviceConfig`):

- `PREFER_ON_DEVICE`: use on-device if available (and, on Android, if it supports the request type); else fall back to cloud. Android logs an error on device, then falls back.
- `ONLY_ON_DEVICE`: on-device or throw an exception.
- `PREFER_IN_CLOUD`: cloud first. Web: falls back to on-device if cloud unavailable. Android: falls back to on-device ONLY if the device is offline; any other failure throws.
- `ONLY_IN_CLOUD`: cloud or throw.

iOS has no enum. You build `HybridModel(primary: systemModel, secondary: cloudModel)`. System model primary = prefer on-device; cloud primary = prefer cloud. Single `model` (no HybridModel) = only that source.

Web default cloud model: `gemini-3.5-flash-lite` (JS SDK v13.0.0+). Override with `inCloudParams: { model: "..." }`. Android: you MUST name a cloud model explicitly; no SDK default. iOS: you pass `ai.geminiModel(name:)`.

## 3. Detecting which source answered

- Web: `result.response.inferenceSource` returns `"ON_DEVICE"` or `"IN_CLOUD"` (JS SDK v12.5.0+).
- Android: `result.response.inferenceSource` (Kotlin) / `getInferenceSource()` (Java), same two values.
- iOS: docs link a "Determine which model was used for inference" section on the iOS configuration-options page, but I did not scrape its exact property name. [GAP: scrape https://firebase.google.com/docs/ai-logic/hybrid/ios/configuration-options]
- Only meaningful for PREFER_* modes.
- Friendly Meals talk: "tells you on every response whether the answer came from the phone or the cloud". They wrap calls in Firebase Performance traces to log latency and fallback rate.
- Caveat: Firebase AI Monitoring in the console shows NO data for on-device inference (cloud only). Log it yourself (Analytics event, Firestore field, Performance trace).

---

## 4. What on-device CAN do

| Capability | Web (Chrome) | Android (Gemini Nano) | iOS (Apple FM) |
|---|---|---|---|
| Single-turn text in, text out | Yes | Yes | Yes |
| Streaming | Yes (`generateContentStream`) | Yes (`generateContentStream`) | Yes (`streamResponse(to:)`) |
| Image + text input | Yes. JPEG and PNG only, inline data (no URLs) | Yes, but exactly ONE image, as a Bitmap, must be paired with text (no image-only) | NO (listed as unsupported) |
| Structured output (JSON schema / enum) | Yes | Yes | Yes (docs "coming soon") |
| Audio / video / PDF input | NO via Firebase (falls back to cloud; ONLY_ON_DEVICE throws) | NO (same) | NO |
| Image / media generation | NO | NO | NO |
| Multi-turn chat | NO (falls back to cloud in PREFER_ON_DEVICE; ONLY_ON_DEVICE throws) | NO and does NOT auto-fall back. SDK concatenates history into one prompt. Docs recommend `ONLY_IN_CLOUD` for chat | Not listed as unsupported on iOS; sessions are the iOS abstraction [INFERENCE: chat likely works there, test it] |
| Function calling / tools | NO | NO, and no auto fallback. Use `ONLY_IN_CLOUD` | Your own function calling IS supported; built-in tools (code exec, URL context, Search/Maps grounding) are not |
| Live API (bidirectional) | NO in hybrid (neither path) | NO | NO |
| Server prompt templates | NO in hybrid | NO | NO |
| `countTokens` | Do not rely on it (counts differ) | same | same |

Note the Chrome Prompt API itself supports audio input (needs a GPU) and multimodal sessions. The Firebase wrapper docs list audio as NOT supported on-device. The 2025 Chrome page ("Hybrid AI prompting with Firebase AI Logic") mentions image or audio prompts and `'prefer_on_device'` string modes. Treat that page as [STALE]. Trust the Firebase get-started page.

## 5. Context window and output limits

- Android (Firebase + ML Kit): whole request capped at ~4000 tokens (~3000 English words). Over limit: falls back to cloud; ONLY_ON_DEVICE throws. Avoid outputs over 256 tokens (Firebase) / 4K (ML Kit). Only English and Korean validated.
- iOS: 4096 tokens (~3000 English words) per request.
- Web: Firebase docs give no number. Chrome exposes `session.contextWindow` / `contextUsage`, a `contextoverflow` event, and `QuotaExceededError` (`requested`, `contextWindow`). Overflow silently drops oldest prompt/response pairs (system prompt kept). A JSON schema `responseConstraint` consumes context; `omitResponseConstraintInput` avoids that.
- Prompt API accepted languages (Chrome): en, ja, es, de, fr.

## 6. Hardware / browser / device requirements

### Web (Chrome desktop)
- Chrome desktop v139+ for Firebase hybrid. Chrome's Prompt API doc now lists web availability as Chrome 148 (extensions: 138). Sampling params (`samplingMode`) are an origin trial.
- Firebase doc setup step: enable `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input`, restart Chrome. (Chrome 148 may make the flag unnecessary; docs not updated. [INFERENCE]).
- Chrome hardware: Windows 10/11, macOS 13+, Linux, or ChromeOS on Chromebook Plus. NOT Chrome Android, iOS, or non-Plus ChromeOS.
- Storage: at least 22 GB free on the Chrome profile volume.
- GPU: strictly more than 4 GB VRAM, OR CPU: 16 GB RAM and 4+ cores. Audio input requires GPU.
- Unmetered network for the model download.
- Model not bundled: first use triggers background download. Check `await LanguageModel.availability()` (`available | downloading | downloadable | unavailable`). Check size at `chrome://on-device-internals`.
- You MUST call `model.initializeDeviceModel(cb)` after a user gesture (click) and before the first request. Await it for ONLY_ON_DEVICE.
- Prompt API is not available in Web Workers; top-level windows and same-origin iframes only (cross-origin iframe needs `allow="language-model"`).
- Local dev on localhost works.

### Android
- Physical supported device only (docs list "specific devices"). Emulator support is not mentioned. [INFERENCE: assume you need a real device.]
- Device list (ML Kit "Custom generation and agent device support", updated 2026-11-10):
  - Gemini Nano 4: Pixel 10/11 series (incl. Pro, XL, Fold), Galaxy S25 / S25+ / S25 Edge / S25 Ultra, S26 series, Z Flip7/8, Z Fold7/8, Tab S12, OnePlus 13/13s/15/15R, Honor Magic 7/8, vivo X200/X300, Oppo Find X8/X9, Xiaomi 15T Pro, Motorola Razr 60 Ultra / Edge 70 Pro, iQOO 13/15, etc.
  - Gemini Nano 3: Pixel 9 / 9 Pro / 9 Pro XL / 9 Pro Fold, Oppo Reno 14/15/16 Pro, realme GT 7T, Googlebook laptops.
  - Gemini Nano 2: Xiaomi 15/15T/15 Ultra/17, POCO F7 Ultra/F8/X7 Pro, realme GT 7, Redmi Turbo 5, vivo T4 Ultra / X200 FE.
  - Pixel 8 and older are NOT in the list.
- Bootloader must be locked (unlocked bootloader unsupported; error 606-FEATURE_NOT_FOUND).
- AICore must have downloaded config (minutes to hours after fresh setup/reset). Fresh-device errors: 601-BINDING_FAILURE (update AICore, reinstall app), 606 (restart, wait), 0-UNKNOWN download error (keep network).
- Model categories via `OnDeviceModelOption`: `STABLE` (default; e.g. nano-v3/v2), `PREVIEW` (`nano-v4-full`, Gemma 4 E4B based, e.g. Pixel 9 would pick it), `PREVIEW_FAST` (`nano-v4-fast`, Gemma 4 E2B based).
- Check availability with `FirebaseAIOnDevice.checkStatus()` (`UNAVAILABLE | DOWNLOADABLE | DOWNLOADING | AVAILABLE`); the SDK does NOT auto-trigger the download. Call `FirebaseAIOnDevice.download()` early in app life. Download/warm-up helpers are Kotlin-only (not Java). `onDeviceExtension?.warmUp()` reduces first-call latency. The model is shared across apps via AICore.
- App must be in the foreground (`BACKGROUND_USE_BLOCKED` otherwise). Per-app quota: `ErrorCode.BUSY` (use exponential backoff), `PER_APP_BATTERY_USE_QUOTA_EXCEEDED` (daily).
- Must `@OptIn(PublicPreviewAPI::class)`. Governed by ML Kit + GenAI terms.

### iOS
- Device must have Apple Intelligence enabled (Apple's list). Model auto-downloads with Apple Intelligence. Foreground only. Governed by Apple's Foundation Models acceptable-use rules.
- Gemini Nano does NOT run on iPhone (Friendly Meals FAQ).
- Needs Xcode, so a Mac.

---

## 7. Cloud models and free tier (Firebase AI Logic models page)

Billing NOT required (works on Spark / no-cost):
- `gemini-4-hydrogen` (flagship efficiency; the doc's Remote Config default)
- `gemini-3.8-flash`
- `gemini-3.5-flash-lite`
- `gemini-3.8-flash-tts`, `gemini-3.8-flash-lite-tts`
- Live API: `gemini-3.1-flash-live-preview` (Developer API only), `gemini-2.5-flash-native-audio-preview-12-2025`

Billing REQUIRED: `gemini-4-neon`, `gemini-4-carbon`, all Nano Banana image models (`gemini-nano-banana-2.1`, `gemini-3.1-flash-image`, `gemini-3.1-flash-lite-image`, `gemini-3-pro-image`).

Key points:
- Gemini Developer API works on Spark (no billing account) and Blaze. Agent Platform Gemini API (Vertex) needs Blaze. The $300 trial credit cannot be used for the Gemini Developer API.
- Gemini 2.5 models: shut down on Agent Platform. On Developer API, from Dec 1, 2026, 2.5 Flash/Pro are auto-routed to newer models (possible breaking changes). Do NOT use 2.5 names. The Oct 2025 blog sample uses `gemini-2.5-flash` [STALE].
- Gemini 3+ defaults to HIGH thinking level: lower it if latency/tokens matter.
- Exact free-tier RPM/RPD numbers are per-model and only visible in AI Studio (https://aistudio.google.com/rate-limit). The scraped rate-limit doc does not list per-model free numbers. Spend-based limits: Free tier N/A; Tier 1 $10 per 10 minutes. [GAP: record the real numbers from the console on day 1.]

## 8. Rate limits and quotas

- Gemini Developer API: limits are per PROJECT (not per key), measured in RPM / TPM / RPD (+ TPD on some). RPD resets at midnight Pacific. Preview/experimental models are more restricted. Exceeding returns 429.
- Firebase AI Logic API "per user" quota: default 100 RPM per user per region, applies to generateContent requests from any Firebase AI Logic SDK, adjustable in Google Cloud console (needs `serviceusage.quotas.update`). Cannot set per-specific-user limits.
- The provider's quota takes precedence. Important for demo day: one shared project quota means free-tier 429s are possible with many judges testing at once. This is exactly where the on-device path (zero quota) helps.
- Grounding with Google Search on Gemini 3+: default 1,500 RPD per project on the Developer API.
- Hybrid insight from docs: a stated benefit of hybrid is availability despite "quota limitations".

## 9. App Check (important change)

- On November 2, 2026, Firebase auto-enforced App Check for Firebase AI Logic in ALL projects.
- Released app versions without App Check are blocked; you can temporarily unenforce until January 21, 2027, after which it is auto re-enforced and cannot be unenforced.
- Production providers: Web = reCAPTCHA Enterprise; Android = Play Integrity (or reCAPTCHA Enterprise); Apple = DeviceCheck / App Attest / reCAPTCHA Enterprise.
- Local dev needs the debug provider:
  - Web: `self.FIREBASE_APPCHECK_DEBUG_TOKEN = true;` BEFORE `initializeAppCheck(app, {...})`. Copy the logged token, register it in Console > Security > App Check > Apps > Manage debug tokens.
  - Android: `DebugAppCheckProviderFactory`, token appears in logcat (dep `firebase-appcheck-debug`).
  - iOS: `AppCheckDebugProviderFactory` set before `FirebaseApp.configure()`.
- Optional hardening: replay protection with limited-use tokens (`useLimitedUseAppCheckTokens: true`); authenticated-users mode (requests without Firebase Auth return 401).
- Never put a Gemini API key in the app.
- For a hackathon demo on a deployed Hosting URL: you need a reCAPTCHA Enterprise key registered with App Check (extra setup time), or register a debug token on the demo machine. Budget time for this. [INFERENCE on the demo tactic.]
- App Check applies to cloud calls only. Pure on-device inference never touches it.

## 10. Remote Config for model and prompt switching

- Doc "Remotely change the model name": create a client Remote Config parameter `model_name` (default `gemini-4-hydrogen`), set an in-app default, `fetchAndActivate()`, optional real-time listener (`onConfigUpdate` on Web), then `getGenerativeModel(ai, { model: modelName })`.
- Web hybrid equivalent: pass the Remote Config value into `inCloudParams.model`. (The doc example is the non-hybrid form; hybrid mapping is my reading of the config docs.)
- Remote Config can also control generation config, safety settings, system instructions, prompt data. `minimum_version` parameter for force-upgrade. A/B Testing, rollouts and personalization exist for mobile only (rollouts iOS+/Android).
- Friendly Meals did exactly this: the Android hybrid model's cloud model name comes from Remote Config, and a voice-persona string comes from Remote Config.
- GOTCHA: server prompt templates are the alternative for prompt/model control, but they are NOT supported in hybrid. Use Remote Config for hybrid features; templates only for cloud-only features.
- Production checklist: use stable model versions (not preview/`-latest`). Remote Config is "strongly recommended" for model name changes because models get shut down.

## 11. Firestore / Auth integration patterns

No hybrid-specific Firestore/Auth doc exists. What the sources do give:
- Auth: "authenticated-users mode" enforces Firebase Auth credentials on AI Logic requests (401 if unauthenticated). Production checklist item.
- Friendly Meals (Android/iOS/web open source): a Live API tool call updates the app's grocery list in-app; the data model sits in the app. Repo found: https://github.com/FirebaseExtended/FriendlyMeals-Android (iOS and web repos exist per the video, URLs not in description).
- Suggested pattern for the team [INFERENCE]: Auth (anonymous or Google) for identity; Firestore `users/{uid}/items` for shared state; run the AI call client-side with hybrid mode; write the structured JSON result plus an `inferenceSource` field to Firestore so Web and Android show the same data and you can prove on/off-device routing in the demo. Use Firestore Security Rules (skills: `firestore-rules-creation`, `firestore-security-rules-auditor`).
- Caution: Prompts sent on-device never reach Firebase. Sensitive text can stay local; only the result you choose to write goes to Firestore. Chrome doc stresses telling users where their data is processed.

---

## 12. Known gotchas (consolidated)

1. On-device = single-turn text (+1 image). No chat, no tools, no audio/video/PDF, no image gen. Plan UX so the on-device step is a stateless "classify / extract / summarize / caption" call.
2. `ONLY_ON_DEVICE` throws on anything unsupported; PREFER_ON_DEVICE falls back silently for unsupported input types (images on non-JPEG/PNG, audio, oversize) on web. Android chat and tools do NOT fall back.
3. Android `PREFER_IN_CLOUD` only falls back when offline.
4. 4000-4096 token cap on mobile. Long docs go to cloud.
5. Web needs a user gesture before `initializeDeviceModel()`, plus a 22 GB free disk, GPU (>4 GB VRAM) or 16 GB RAM, and a possible Chrome flag. Judges' laptops may fail all of this: ALWAYS demo with a cloud fallback and show `inferenceSource`.
6. First on-device call can be slow (model download, load). Warm up early.
7. No console monitoring for on-device calls.
8. Hybrid and Live API / server prompt templates are mutually exclusive in one feature.
9. App Check is now mandatory: debug-token setup is the #1 day-1 blocker.
10. Android on-device SDK is beta (`16.0.0-beta08`), not in BoM, needs `@OptIn(PublicPreviewAPI::class)`. Android Java lacks download/warm-up helpers.
11. Android: foreground-only, per-app AICore quota (BUSY), English/Korean validated only. Use debounce on live-typing features (Android video does this).
12. iOS hybrid: SPM only, foreground only, no image input on-device, Apple Intelligence required.
13. Doc drift: blog (Oct 2025) says "web only" and uses `gemini-2.5-flash`; Chrome page (May 2025) mentions audio and string modes. Newer Firebase docs supersede both.
14. Gemini Nano (Android/Chrome) may differ in capability: JSON adherence from a 2B-4B local model is constrained-decoding based (schema is enforced), but content quality is lower than cloud. Test your prompts on both paths.
15. Debounce / cache. On Gemini Dev API free tier, rate limits are shared across the whole project.

---

## 13. Build session video (https://youtu.be/lEsZMYkftiU)

"How to Build Hybrid On-Device + Cloud AI Apps with Firebase AI Logic", Devpost build session, recorded Nov 12 2026, 29:13. Speaker: Cynthia Jiang (Firebase eng); host Darlyze Calixte (Devpost). Transcript was retrieved (auto-captions, some errors). Hackathon: #BuildHybridAI on Devpost (https://bit.ly/firebasehybridai26yt).

Chapters: 0:00 intro; 1:36 what AI Logic is; 3:06 hybrid routing; 3:59 live demo (Friendly Meals); 9:07 how hybrid works; 11:13 Android code; 12:56 iOS and web code; 14:31 App Check; 15:55 multimodal output and TTS; 17:35 server prompt templates; 19:25 Live API and Maps grounding; 23:56 Q&A.

Takeaways:
- Friendly Meals: fridge photo to ingredients is HYBRID (Android: prefer cloud, on-device offline safety net). Recipes, dish image, wine pairing with TTS (custom voice persona from Remote Config), Live API cooking assistant with a "grocery list" tool, Maps grounding for nearby stores are CLOUD-ONLY using server prompt templates.
- Android pattern: cloud model name from Remote Config; `PREFER_IN_CLOUD` on-device config; wrap calls in Firebase Performance traces to measure latency/fallback; on ViewModel startup check on-device status and download quietly in background.
- iOS: Apple Foundation Models session adapter; same session code either way.
- Security: App Check with Play Integrity / App Attest / reCAPTCHA Enterprise; debug provider for emulator/dev.
- Server prompt templates: private prompts, update prompts/schemas/models from console without app update, observable in AI monitoring.
- Q&A guidance: keep sensitive data on-device, send only comfortable data to cloud; "any runnable thing is already an achievement"; first 30 seconds of demo should show customer/use case; Gemini Nano on Android + Chrome, Apple Foundation on iOS; cloud = whatever Gemini models Firebase supports.
- FAQ in description: on-device model sizing depends on AICore device matrix (mentions Gemma 4 sizes).

## 14. Android video (https://www.youtube.com/watch?v=UHYXjmWW0PQ)

"Implement hybrid inference in Android using Firebase AI Logic", Firebase channel, 2026-04-16, 3:52, by Alexander Nohe. Transcript retrieved. Note: dated April 2026, so model names (Gemini 3.1 flash-lite) and the Vertex backend are older than current docs.

- Use case: auto star-rating of a review via small structured request. On-device = reliable, offline, cheaper (avoids Gemini API usage).
- Steps: add extra experimental hybrid SDK library; check model status and download; `@OptIn` public preview; define JSON schema (star rating plus justification); cloud model + `OnDeviceConfig` prefer on-device; debounce real-time inference so a cloud fallback does not spam the backend.
- AICore manages shared model downloads; if unavailable the SDK falls back to cloud or throws if "only on device".

---

## 15. Firebase Agent Skills for Claude Code (exact commands)

Source: https://firebase.google.com/docs/ai-assistance/agent-skills (GitHub: https://github.com/firebase/agent-skills)

Claude Code install (from the doc, run in a terminal):

```
claude plugin marketplace add firebase/agent-skills
claude plugin install firebase@firebase
```

Update:

```
claude plugin marketplace update firebase
```

Alternatives (any agent, project-level): `npx skills add firebase/agent-skills` ; update with `npx skills update --all`. Cursor: `npx skills add firebase/agent-skills --agent=cursor`. Codex: `codex plugin marketplace add firebase/agent-skills` then `codex plugin add firebase@firebase`.

Usage: skills auto-trigger from their descriptions; or invoke manually by typing `/` and searching the skill name. They complement the Firebase MCP server (`https://firebase.google.com/docs/ai-assistance/mcp-server`).

Documented skills: `firebase-ai-logic-basics` (note: doc says "web applications"; the plugin listing in this session describes Android/iOS/Web/Flutter incl. hybrid), `firebase-analytics`, `firebase-app-hosting-basics`, `firebase-auth-basics`, `firebase-basics`, `firebase-crashlytics`, `firebase-local-env-setup`, `firebase-data-connect-basics`, `firebase-firestore-standard`, `firebase-firestore-enterprise-native-mode`, `firebase-hosting-basics`, `firestore-security-rules-auditor`, `firebase-remote-config-basics`.

Observation: this Claude Code session already lists `firebase:*` skills (e.g. `firebase:firebase-ai-logic-basics`, `firebase:firebase-remote-config-basics`, `firebase:firebase-hosting-basics`, `firebase:firestore-rules-creation`) and a `plugin:firebase:firebase` MCP server connecting. The plugin appears already installed on this machine. Verify with `claude plugin list`.

---

## 16. Feasibility for a Windows team with about 4 days

| Option | Windows ok? | Hybrid demo risk | Verdict |
|---|---|---|---|
| Web + Chrome desktop | Yes. Chrome on Windows 10/11 is a supported Prompt API platform. No Android Studio/Xcode. Hosting deploy in minutes | Medium: needs flag, 22 GB disk, GPU >4 GB VRAM or 16 GB RAM, model download (minutes), user gesture. Mitigated by cloud fallback | MOST FEASIBLE. Start here |
| Android | Yes (Android Studio on Windows) | High: needs a real device from the list (Pixel 9/10/11, Galaxy S25/S26...), AICore download, beta SDK, locked bootloader, foreground only. Kotlin only for the nicest helpers | Feasible only if a teammate owns a listed phone. Add as stretch |
| iOS | NO. Needs Xcode on macOS and an Apple-Intelligence device | n/a | Skip |

Recommendation:
- Day 1: Firebase project, AI Logic enabled (Gemini Developer API), App Check debug token, Hosting, Auth, Firestore, web scaffold, `PREFER_ON_DEVICE` hello-world showing `inferenceSource`.
- Day 2-3: product feature, structured JSON on both paths, Remote Config for model name, Firestore persistence.
- Day 4: polish, demo script, Android client (only if a supported phone is available), fallback video recording.

## 17. Cross-platform options

- Web + Android sharing one Firebase project: same Auth (UID), same Firestore collections (JSON shaped by one shared schema), same Remote Config parameters, same cloud models, same App Check project. The JSON schema can be shared as a plain JSON schema on web (`responseConstraint`) and `Schema`/JsonSchema on Android. The doc recommends plain JSON schema "if you share schemas across platforms or backend services."
- Hybrid-specific parity: Web accepts JPEG/PNG inline; Android takes a single Bitmap. Both are single-turn text-only plus one image, so a shared feature set is easy: "classify / extract / caption / summarize".
- Flutter and Unity support Firebase AI Logic cloud features, but the hybrid docs cover only iOS+, Android, Web. Do not plan hybrid on Flutter. [INFERENCE from the hybrid doc index.]
- Differences to design around: Android hybrid cloud model is required in code; web has a default; iOS uses a different API (HybridModel). Android PREFER_IN_CLOUD only falls back offline; web falls back on any cloud unavailability.
- A cloud-only feature (chat, tools, Live API, TTS, Maps grounding, server prompt templates) pairs well with a hybrid feature (fast, private extraction). This is the exact Friendly Meals architecture and probably the shape judges expect.

---

## Sources (all fetched 2026-11-26)

1. https://firebase.google.com/docs/ai-logic/hybrid (overview, updated 2026-11-18)
2. https://firebase.google.com/docs/ai-logic/hybrid/web/get-started
3. https://firebase.google.com/docs/ai-logic/hybrid/web/configuration-options
4. https://firebase.google.com/docs/ai-logic/hybrid/web/generate-structured-output
5. https://firebase.google.com/docs/ai-logic/hybrid/ios/get-started
6. https://firebase.google.com/docs/ai-logic/hybrid/android/get-started
7. https://firebase.google.com/docs/ai-logic/hybrid/android/configuration-options
8. https://firebase.blog/posts/2025/10/understand-ai-logic-hybrid-inference/ (Oct 2025, partly stale)
9. https://developer.chrome.com/docs/ai/firebase-ai-logic (May 2025, partly stale)
10. https://developer.chrome.com/docs/ai/prompt-api (updated 2026-10-21; hardware requirements, context window)
11. https://developers.google.com/ml-kit/genai/prompt/android/get-started (updated 2026-10-27)
12. https://developers.google.com/ml-kit/genai (device list, updated 2026-11-10)
13. https://firebase.google.com/docs/ai-logic/production-checklist
14. https://firebase.google.com/docs/ai-logic/models
15. https://firebase.google.com/docs/ai-logic/quotas
16. https://firebase.google.com/docs/ai-logic/app-check and https://firebase.google.com/docs/ai-logic/faq-and-troubleshooting#security-app-check
17. https://firebase.google.com/docs/ai-logic/change-model-name-remotely
18. https://firebase.google.com/docs/ai-logic/pricing
19. https://ai.google.dev/gemini-api/docs/rate-limits
20. https://firebase.google.com/docs/ai-assistance/agent-skills
21. https://youtu.be/lEsZMYkftiU (transcript and description; Devpost build session)
22. https://www.youtube.com/watch?v=UHYXjmWW0PQ (transcript and description; Firebase channel)

## Open gaps to close on day 1

- iOS `inferenceSource` exact property name (skip if not doing iOS).
- Real free-tier RPM/RPD per model (read from AI Studio / console).
- Whether Chrome 148+ stable still needs the multimodal flag for the Firebase hybrid path (test on the team's Chrome).
- Whether Android Studio emulators can serve Gemini Nano (docs silent; plan on a physical device).
- Hybrid + Remote Config exact code for `inCloudParams.model` (derive from config-options page; test).
