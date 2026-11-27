# Speak Up: tech scout (as of 2026-11-26)

Scope: research only. Pages scraped 2026-11-26. Tags: [DOC] stated by an official doc; [3P] third-party source; [INFERENCE] my reasoning; [GAP] could not verify, test on day 1.
Builds on `tech-scout.md` (same folder). Not repeated here: hybrid modes, App Check debug-token steps, Remote Config model switching.

## Verdict table

| # | Item | Verdict |
|---|---|---|
| 1 | Speech-to-text | GO with caveats. Web Speech API `processLocally` on the laptop (Chrome 139+), online fallback elsewhere. Do NOT route audio through Firebase hybrid. |
| 2 | Latency <1.5s | RISK (borderline). First token fast when warm; total for ~50 tokens is 1.0 to 2.0s on a 1660 Ti [INFERENCE]. Measure on day 1. |
| 3 | Speech output | GO on Windows (pick `localService` voices). RISK-minor on iPhone (gesture rule, voice list quirks). |
| 4 | iPhone cloud fallback | GO for inference fallback [DOC]. RISK for App Check reCAPTCHA on iOS [GAP]. |
| 5 | Nano disk / GPU | GO. 22 GB free on the profile volume [DOC]; put the profile on D: via `--user-data-dir`. 1660 Ti 6 GB passes (>4 GB VRAM). |
| 6 | PWA offline | GO for the on-device loop. RISK: App Check / Auth init must not block offline start [INFERENCE]. |
| 7 | Free-tier quotas | RISK. Per-model free numbers are not published in docs; read them from AI Studio. Quota is per project. |

---

## 1. Speech-to-text

### What is confirmed
- Chrome 139 added on-device recognition to the Web Speech API: `recognition.processLocally = true`, plus static `SpeechRecognition.available({langs, processLocally})` and `SpeechRecognition.install({langs, processLocally})`. [DOC]
  - https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API/Using_the_Web_Speech_API
  - https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition/install_static
  - Explainer: https://github.com/WebAudio/web-speech-api/blob/main/explainers/on-device-speech-recognition.md
- `available()` returns `available | downloadable | downloading | unavailable`. `install()` downloads the language pack; it needs transient user activation (a click) or it throws `NotAllowedError`. [DOC]
- If `processLocally = true` and the pack is not installed, `start()` fails with an `error` event, code `service-not-allowed`. [DOC]
- With a pack installed, recognition works offline, and neither audio nor transcript goes to a third party. With `processLocally = false` (default) Chrome may use a server service, which fails offline. [DOC, MDN]
- Browser table (MDN compat data): `processLocally` = Chrome 139, Edge 139, Opera 123, Firefox 160. NOT supported: Safari, Safari on iOS, Chrome Android. [DOC]
- Optional `quality` option (e.g. `dictation`) on `available()`/`install()`. [DOC, MDN snippet]
- `install()` and `available()` are gated by the `on-device-speech-recognition` Permissions-Policy (default allowlist `self`). Fine for a top-level page. [DOC]
- Windows desktop: MDN lists Chrome desktop generally, with no per-OS carve-out. I found no doc that names Windows explicitly, and no doc that excludes it. [GAP: confirm by running `await SpeechRecognition.available({langs:['en-US'], processLocally:true})` on the laptop.]

### Firebase hybrid audio
- Firebase hybrid on web: audio, video and PDF input are NOT supported on-device. In `PREFER_ON_DEVICE` they fall back to cloud; `ONLY_ON_DEVICE` throws. [DOC] https://firebase.google.com/docs/ai-logic/hybrid/web/get-started (updated 2026-11-18)
- So audio via Firebase hybrid is always cloud. It would break the "on-device" privacy claim and add a cloud round trip before the suggestion step.
- Chrome's Prompt API itself accepts audio input (Blob, AudioBuffer, ArrayBuffer), and `expectedInputs: [{type:'audio'}]`. It requires a GPU. [DOC] https://developer.chrome.com/docs/ai/prompt-api
  - You can call `LanguageModel.create()` directly and bypass Firebase for audio. Gemini Nano is a general model, not an ASR model, so word-error rate on short AAC-partner phrases is unproven. [INFERENCE] Treat as a stretch experiment only. Chrome's own docs example is "transcribe audio messages", but no accuracy numbers are given.
- The old Chrome page about Firebase hybrid mentions audio prompts. It predates the newer Firebase page. Trust the Firebase page. [STALE]

### Recommended path (honest)
1. Laptop Chrome: Web Speech API, `processLocally = true`, language `en-US`. On first run, show a "Download offline speech" button that calls `SpeechRecognition.install(...)` from a click handler. Also show progress via polling `available()`.
2. Fallback if `available()` is `unavailable` or install fails: `processLocally = false` (Chrome uses Google's service; needs internet). Label it in the UI as "online recognition".
3. iPhone Safari: `SpeechRecognition` on-device is not offered. Safari has the prefixed `webkitSpeechRecognition` (Apple's service) [GAP: I did not scrape iOS support; from memory it exists since iOS 14.5 and needs Siri/dictation enabled and is flaky in PWAs]. Safest for the demo is: typed/quick-phrase input on iPhone, plus optional cloud transcription via `MediaRecorder` then Firebase AI Logic cloud audio (`ONLY_IN_CLOUD`, model `gemini-3.5-flash-lite`). Test that Safari's recorded `audio/mp4` is accepted by Gemini; if not, convert to WAV in the browser.
4. Always keep a type-the-partner's-words box. It is also a real AAC feature and the demo's safety net.
5. Honest claim for judges: "speech recognition and suggestion generation both run on-device on supported Chrome desktop; iPhone uses cloud fallback". Do not claim on-device on iPhone.

---

## 2. Latency of Gemini Nano on desktop Chrome

### Numbers I could find
- [3P] A public test repo reports ~50 tokens/s generation (47 to 51 tok/s on 500-token essays, 56+ tok/s on short answers), time to first token ~80 to 90 ms once warm, and ~1000 tokens/s prefill (a ~3000-token prompt took ~2.9 s to first token). The hardware row is partly cut off in the excerpt ("GPU 20 cores"), which looks like an Apple-silicon machine. https://github.com/Ar9av/gemini-nano-chrome
- [3P] An older research note says "sub-one-second on modern hardware", first init slower. No source quality. Do not quote.
- Chrome docs give no latency figures. [DOC]
- I found no measured numbers for a GTX 1660 Ti. [GAP]

### Estimate for Speak Up [INFERENCE]
- Output: 4 replies x ~5 words as JSON ~ 40 to 60 tokens including keys/punctuation. Use a compact schema: a bare array of 4 strings, no keys, `omitResponseConstraintInput`.
- Prompt: short system prompt (~150 to 300 tokens) + the partner utterance (~20 to 60 tokens). Prefill ~0.1 to 0.3 s if the system prompt is not cached.
- At ~50 tok/s: 40 tokens ~ 0.8 s, 60 tokens ~ 1.2 s, plus 0.1 to 0.3 s prefill = ~1.0 to 1.5 s. A 1660 Ti is slower than the M-series class of that measurement, so assume 25 to 40 tok/s: ~1.5 to 2.3 s total.
- So <1.5 s TOTAL is achievable only if the output is ~30 to 40 tokens or the GPU is faster than I assume. <1.5 s to the FIRST visible suggestion is very achievable if you stream and render each reply as it completes. Frame it in the UI and in the pitch as "first reply in under half a second".

### Tips (from Chrome docs unless marked)
1. Create the session early, after a user gesture, and put instructions in `initialPrompts` (system role), not in each `prompt()`. Chrome's do/don't page says exactly this: "Create the session as early as possible (tip on warming up the model early)". https://developer.chrome.com/docs/ai/built-in-ai-dos-donts
2. Clone a warm main session per request with `session.clone()`; clones inherit the system prompt, so you pay prefill once. https://developer.chrome.com/docs/ai/session-management Destroy clones after use. Each turn must be independent anyway (single-turn is what you want).
3. Stream with `promptStreaming()` (Firebase: `generateContentStream`). Parse partial JSON as it arrives so suggestion chips appear one by one. Use `AbortController` to cancel when the partner keeps talking. [DOC]
4. `responseConstraint` (JSON schema) guarantees valid JSON, but the schema itself consumes context unless you pass `omitResponseConstraintInput: true`; then describe the output shape in the prompt. [DOC] https://developer.chrome.com/docs/ai/prompt-api
5. Keep prompts short. Keep the profile context (caregiver-built facts about the user) to ~200 tokens. Prefill is ~1000 tokens/s [3P], so every 1000 tokens of prompt is ~1 s.
6. `initializeDeviceModel()` (Firebase) needs a user gesture; call it from the first button tap (e.g. "Start listening"). [DOC]
7. Debounce: only fire inference when speech recognition emits a final result (or after ~700 ms silence), never on every interim result. Mirrors the Android video advice. [DOC via tech-scout.md]
8. Firebase wrapper: `onDeviceParams.createOptions` accepts `expectedInputs`, `expectedOutputs`, `initialPrompts` in the shape `{role:'system', content:[{type:'text', value:'...'}]}`. [DOC] https://firebase.google.com/docs/ai-logic/hybrid/web/configuration-options [GAP: unknown whether the wrapper reuses one session across calls. If latency is bad, test the raw `LanguageModel` path and keep Firebase only as the cloud fallback.]
9. Language: Prompt API accepts en, ja, es, de, fr. Set `expectedInputs/expectedOutputs` languages to `['en']`, else you may see `NotSupportedError`. [DOC]
10. Context window: Chrome exposes `session.contextWindow/contextUsage`; overflow drops oldest pairs. A 3P repo measured ~9216 tokens window; another says ~6K. Irrelevant at your sizes. [3P]
11. Warm-up trick: send a one-token dummy prompt right after `create()` so shader compile and weights load happen before the first real request. [INFERENCE]
12. Measure, do not guess: wrap each call in `performance.now()` and log `{ttft, total, outputTokens, inferenceSource}` to a debug overlay. Put real numbers on the pitch slide.

---

## 3. Speech output (speechSynthesis)

### Windows Chrome
- `speechSynthesis.getVoices()` is async in Chrome. Wait for `voiceschanged`. Each voice has `localService` (true = offline OS voice, false = network voice). [DOC: MDN getVoices; example code in testmuai guide]
  - https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis/getVoices
- On Windows, Chrome exposes the installed SAPI/OneCore voices (local) plus Google network voices (`localService:false`, need internet). [KNOWN, not scraped this session; verify with `speechSynthesis.getVoices().map(v=>[v.name,v.lang,v.localService])`.]
- Recommendation: filter to `lang` starting `en` and `localService === true`, store the chosen voice name in Firestore profile / localStorage, and fall back to default. This guarantees Wi-Fi-off speech.
- Keep utterances short, split on sentences. Chrome historically cuts off very long utterances (~15 s) [KNOWN, unverified this session].
- If voice quality matters for the demo, add a cloud TTS fallback: `gemini-3.8-flash-tts` / `gemini-3.8-flash-lite-tts` are free tier through Firebase AI Logic [DOC, tech-scout.md section 7]. Only as optional "nicer voice" when online.

### iPhone Safari (and Chrome/other browsers on iOS, which all use WebKit)
- `speechSynthesis` exists (Safari on iOS 7+). [DOC: MDN compat]
- iOS/iPadOS ship the same preloaded voice set as macOS (about 45 languages). The highest-quality Siri voices are NOT exposed to the Web Speech API. Downloaded voices do not appear in `getVoices()`. Installing a higher-quality variant of a preloaded voice can make it disappear from Safari's list. All voices report `default: true`, so you cannot detect the default. [3P] https://readium.org/speech/docs/WebSpeech.html
- Known problems [3P]: speech stops when Safari is backgrounded or the phone locks (needs a page refresh); `getVoices()` was empty in some Safari versions; changing voice sometimes has no effect. https://weboutloud.io/bulletin/speech_synthesis_in_safari/ (these notes are for Safari 15.x, may be fixed)
- A recent Reddit thread reports silent `speechSynthesis` on iPhone only (works on desktop/iPad), no console errors. Treat as a live risk and test on the actual iPhone. https://www.reddit.com/r/learnjavascript/comments/1smimrx/help_mobile_safari_web_speech_api_silent_failure/
- Practical rules [INFERENCE from the above and usual WebKit behavior]: first `speak()` must be inside a tap handler; `cancel()` before every `speak()`; do not call `getVoices()` once and cache an empty list; check the physical silent switch/volume while testing.
- Fallback if iPhone TTS is silent: play audio from cloud `gemini-3.8-flash-tts` returned as PCM/WAV via Web Audio on a user tap.

---

## 4. Same app on iPhone: cloud fallback

- Documented: when the browser or OS has no built-in AI, the hybrid SDK sends an extra request to `https://firebasevertexai.googleapis.com` and uses the cloud model. [DOC] https://developer.chrome.com/docs/ai/firebase-ai-logic (page is dated 2025, but the Firebase page of 2026-11-18 confirms: on-device is Chrome desktop 139+ only; `PREFER_ON_DEVICE` falls back to cloud when on-device is unavailable.)
- Chrome on iOS uses WebKit, not Blink, so it behaves like Safari: no Prompt API, so always `inferenceSource === 'IN_CLOUD'`. [INFERENCE from Chrome's hardware list: "Chrome for Android, iOS ... not yet supported"] https://developer.chrome.com/docs/ai/get-started
- Demo story that works: laptop badge "ON_DEVICE" (airplane mode still works), iPhone badge "IN_CLOUD". Show `result.response.inferenceSource` on screen. [DOC, JS SDK v12.5.0+]
- Use JS SDK v13+ so the default fallback model is `gemini-3.5-flash-lite`; set `inCloudParams.model` explicitly anyway (value from Remote Config). [DOC]
- Failure to watch: `PREFER_ON_DEVICE` on iPhone is fine. `ONLY_ON_DEVICE` would throw. Never use ONLY_ON_DEVICE in the shipped app.
- App Check on iOS Safari [GAP]: I did not find a doc or issue specific to Safari. Web App Check uses reCAPTCHA Enterprise (score-based, invisible). Known theoretical risks: Safari ITP / content blockers blocking `google.com/recaptcha` script; low score on a fresh device; token fetch failing in a standalone PWA. Mitigation [INFERENCE]: (a) set up the reCAPTCHA Enterprise key early (day 1), include the Hosting domain in the key's allowed domains; (b) add the iPhone's debug token (works on any origin by setting `self.FIREBASE_APPCHECK_DEBUG_TOKEN = '<registered token>'` on that device only) as a demo-day fallback; (c) catch App Check failures and show a plain "cloud unavailable" message, not a blank screen; (d) test on the real iPhone on day 2, not day 4. Enforcement was auto-enabled Nov 2, 2026 for AI Logic. [DOC, tech-scout.md section 9]
- iPhone is also where you can show caregiver profile building (cloud Gemini) and the Firestore sync.

---

## 5. Gemini Nano disk, GPU, verification

### Requirements [DOC] https://developer.chrome.com/docs/ai/prompt-api and https://developer.chrome.com/docs/ai/get-started
- OS: Windows 10/11, macOS 13+, Linux, ChromeOS on Chromebook Plus. Not Android/iOS.
- Storage: "At least 22 GB of free space on the volume that contains your Chrome profile." So yes, measured on the profile volume, not the install volume.
- GPU: "Strictly more than 4 GB of VRAM". CPU alternative: 16 GB RAM and 4+ cores. Audio input to the Prompt API requires a GPU.
- Network: unlimited / unmetered connection for the download.
- The model itself is much smaller than 22 GB. A 3P article reports a `weights.bin` of ~4 GB; Chrome docs say "exact size may vary, see chrome://on-device-internals". The 22 GB is a headroom gate. [3P] https://www.thatprivacyguy.com/blog/chrome-silent-nano-install/
- Chrome deletes the model if free disk space falls below an unnamed threshold, even mid-session; it is not auto re-downloaded; it is also purged after 30 days of unmet eligibility. [DOC] https://developer.chrome.com/docs/ai/understand-built-in-model-management A 3P note says <10 GB free triggers removal [3P, unverified]. So keep >22 GB free on that volume right through demo day.
- Download trigger: first `LanguageModel.create()` (needs user activation when `availability()` is `downloadable`/`downloading`). Download resumes after interruption; browser must reopen within 30 days to resume. [DOC]
- Chrome first runs a shader test to pick a ~4B vs ~2B variant, or CPU if the GPU test fails and the CPU rule is met. [DOC]
- Firebase doc setup still tells you to enable `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input` and restart. Prompt API shipped on web in Chrome 148, so the flag may be unnecessary on Chrome 158; test with and without. [DOC + INFERENCE]
- 3P notes mention `chrome://flags/#optimization-guide-on-device-model` set to "Enabled BypassPerfRequirement" to skip the GPU perf check, and that the profile must be a normal signed-in profile (no Incognito/Guest). Treat as troubleshooting steps only. [3P] https://github.com/tmc/misc/blob/bbbb7f1bdbdab33fc79a2357d7510bfd0cef87e0/chrome-to-har/CHROME_API_RESEARCH_FINDINGS.md

### GTX 1660 Ti
- 6 GB VRAM > 4 GB, so it passes the stated GPU rule. [DOC + spec]
- Turing GPU, supports D3D12; Chrome picks GPU or CPU after its shader benchmark. 32 GB RAM also satisfies the CPU fallback, so you qualify either way, but audio input needs the GPU path. [INFERENCE]
- Speed: it is an older mid-range card, so expect slower decoding than the Apple-silicon figures in section 2. [INFERENCE]

### Put the profile on D:
Create a dedicated test profile whose whole user-data directory is on a drive with space:
```
"C:\Program Files\Google\Chrome\Application\chrome.exe" --user-data-dir="D:\ChromeNano" --profile-directory="Default"
```
- Make a desktop shortcut with that target. Run Chrome once; it creates `D:\ChromeNano`. The model lands under that directory (component folder `OptGuideOnDeviceModel`, per the 3P forensic post on other OSes). [3P/GAP for the exact Windows path; check by searching `D:\ChromeNano` for `weights.bin`.]
- Close every other Chrome window first (an already-running Chrome ignores the flag and reuses its profile).
- A fresh profile resets flags: re-enable the multimodal Prompt API flag if needed, sign in if the model does not appear.
- Installing the PWA from this profile keeps the app shell in this profile too.
- Free space check: PowerShell `Get-PSDrive D | Select Free` (must be >22 GB, in bytes). The doc says the volume of the Chrome profile, so D: is what counts. [DOC]
- Alternative: free 22+ GB on C:. Do that only if D: is slow external media; the model loads from disk on session create.

### Verify the download
1. `chrome://on-device-internals`: shows model status, size and version; "Broker State" tab should have no errors. [DOC: troubleshoot section of get-started]
2. DevTools console: `await LanguageModel.availability()` returns `available` (also pass the same `expectedInputs/Outputs` your app uses). [DOC]
3. `chrome://components` -> "Optimization Guide On Device Model" version should be non-zero. [3P]
4. In the app, log `inferenceSource` on every response; expect `ON_DEVICE`. [DOC]
5. Test offline: DevTools Network "Offline", or Windows Wi-Fi off, then generate.

---

## 6. PWA offline

Goal: core loop works with Wi-Fi off = listen (local STT) -> Nano suggestions -> tap -> local TTS.

### What works offline
- On-device Gemini Nano via the Firebase wrapper never contacts Firebase or App Check; it is pure Prompt API. [DOC: "Inference at no-cost, offline functionality"; tech-scout.md section 9]
- `processLocally` speech recognition with an installed pack: offline. [DOC]
- Local-service TTS voices: offline.

### Service worker
- Precache the app shell and all JS/CSS/icons so it loads at all offline. Simplest with Vite: `vite-plugin-pwa` (Workbox `generateSW`, `registerType: 'autoUpdate'`, `navigateFallback: '/index.html'`). The Firebase JS SDK is bundled into your JS, so precaching your bundle caches the SDK; nothing is fetched from a CDN at runtime. [INFERENCE: standard]
- Do not use runtime caching for `firestore.googleapis.com` or `firebasevertexai.googleapis.com` (streaming/POST). Let them fail naturally and handle in app code.
- Web manifest with `display: standalone`, icons 192/512 and a maskable one, so it is installable in Chrome (laptop) and Add to Home Screen on iPhone.
- Test: DevTools > Application > Service Workers > Offline, then hard reload. Then really switch Wi-Fi off and reopen the installed PWA.

### Firebase pieces
- Firestore web persistence (current API; `enablePersistence` is the deprecated form):
  ```js
  import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from "firebase/firestore";
  const db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
  });
  ```
  [DOC] https://firebase.google.com/docs/firestore/manage-data/enable-offline - Web persistence is OFF by default (memory cache). Writes made offline are queued and synced later. The cache is not cleared between sessions, so ask if the device is trusted before enabling it (the profile holds personal data about an AAC user). [DOC]
  - Call `initializeFirestore` once, before any `getFirestore`. Persistence fails with `failed-precondition` if another tab holds it and you did not choose multi-tab; `unimplemented` on unsupported browsers. [DOC]
- Cache the caregiver profile in Firestore (persistent) AND mirror the minimal prompt context into localStorage/IndexedDB, so the prompt builds even if Firestore init is slow offline. [INFERENCE]
- Auth: Firebase Auth persists the signed-in user in IndexedDB (default `browserLocalPersistence`); the user stays signed in offline. [KNOWN, not scraped]
- Remote Config: provide in-app defaults so `getValue` works without a fetch; wrap `fetchAndActivate()` in try/catch. [INFERENCE]
- App Check: initialize it lazily and only when online, in a try/catch, so a failing reCAPTCHA script load does not break startup. App Check only matters for cloud calls. [INFERENCE]
- The cloud profile-building feature (long intake text) is online-only by design; show a clear offline state for it.

### iPhone caveat
- Safari may evict site data for sites not used for a while; a Home Screen PWA is treated better, but I did not verify the current policy. [GAP] Do not rely on iPhone offline for the demo; the iPhone story is the cloud fallback.

---

## 7. Free-tier quotas: gemini-3.5-flash-lite and gemini-3.8-flash

- Both models are listed as usable WITHOUT billing on Firebase AI Logic with the Gemini Developer API (Spark plan). [DOC, tech-scout.md section 7] https://firebase.google.com/docs/ai-logic/models
- The Gemini API rate-limits page does NOT print per-model free-tier RPM/TPM/RPD any more; it says to view "your active rate limits in AI Studio" at https://aistudio.google.com/rate-limit . It only prints example tables for newer products and batch token limits; it lists "Gemini 3.5 Flash-Lite: 10,000,000 batch enqueued tokens" and "Gemini 3.8 Flash: 3,000,000" (those are Batch API figures, not free-tier request limits). [DOC] https://aistudio.google.com/docs/rate-limits (scraped 2026-11-26)
- General rules [DOC]: limits are per project (not per API key); RPD resets at midnight Pacific; exceeding any of RPM/TPM/RPD gives `429 RESOURCE_EXHAUSTED`; preview models are more restricted; spend-based limit is "N/A" on the Free tier.
- Firebase layer [DOC, tech-scout.md section 8]: default 100 RPM per user per region for AI Logic requests; provider quota wins.
- Rumors, unverified: a Reddit post claims about 1500 requests/day free for a Gemini 3.5 Flash model [3P, unreliable]; a Dec 2025 forum thread shows Google cut a Flash free tier from 250 to 20 RPD with little notice [3P]. Free-tier numbers have moved before. [GAP: read the real numbers in AI Studio for the exact project that Firebase created, on day 1, and write them here.]
- Design consequences for Speak Up:
  - The core loop is on-device (zero quota). Cloud use is: iPhone/unsupported-browser fallback, caregiver profile building, optional scene photo on non-Chrome, optional TTS.
  - One shared project quota across all judges on demo day: cache profile builds, debounce, and show a friendly "busy" message on 429 with automatic fallback to retry later, or to on-device when the device supports it (the `PREFER_IN_CLOUD` mode falls back to on-device on web).
  - Gemini 3+ models default to HIGH thinking; for the profile builder and fallback suggestions set a low thinking level / small `maxOutputTokens` to keep latency and tokens down. [DOC, tech-scout.md section 7]
  - Do not use Gemini 2.5 model names (auto-rerouted from Dec 1, 2026). [DOC]
  - Profile intake text is long (not suited to Nano's small context); that is why it belongs on the cloud path. Pass `ONLY_IN_CLOUD` for it explicitly.

---

## Day-1 test script (copy into the console on the laptop, from a user click)

```js
// 1) On-device STT
await SpeechRecognition.available({ langs: ['en-US'], processLocally: true });
// if 'downloadable': await SpeechRecognition.install({ langs: ['en-US'], processLocally: true });

// 2) Nano
await LanguageModel.availability({ expectedInputs:[{type:'text',languages:['en']}], expectedOutputs:[{type:'text',languages:['en']}] });
const s = await LanguageModel.create({
  expectedInputs:[{type:'text',languages:['en']}], expectedOutputs:[{type:'text',languages:['en']}],
  initialPrompts:[{role:'system', content:'You write 4 short replies (max 6 words) a person could say next. Output JSON array of 4 strings.'}]
});
const t0 = performance.now(); let first;
const schema = { type:'array', items:{type:'string'}, minItems:4, maxItems:4 };
for await (const chunk of s.promptStreaming('Partner said: Do you want tea or coffee?', {responseConstraint: schema, omitResponseConstraintInput:true})) { first ??= performance.now()-t0; }
console.log({ ttft: first, total: performance.now()-t0 });

// 3) Voices
speechSynthesis.getVoices().filter(v=>v.lang.startsWith('en')).map(v=>[v.name, v.localService]);
```
Record TTFT/total here once measured: TTFT = ____ ms, total = ____ ms, tokens/s = ____.

---

## Open gaps (close on day 1 to 2)

1. Real latency on the 1660 Ti (section 2).
2. `SpeechRecognition.available(processLocally)` on this Windows machine; language pack size and recognition quality for short phrases; whether `install()` needs the page to be https/localhost.
3. Exact Windows path of the model under `--user-data-dir`.
4. Whether Chrome 158 still needs the multimodal flag.
5. Free-tier RPM/RPD for `gemini-3.5-flash-lite` and `gemini-3.8-flash` (AI Studio).
6. iPhone: speechSynthesis audible? `webkitSpeechRecognition` usable? App Check reCAPTCHA token obtained? Gemini accepts Safari `audio/mp4`?
7. Whether the Firebase wrapper reuses one warm session between calls.

## Sources
- https://developer.chrome.com/docs/ai/prompt-api (Chrome 148 web; hardware; audio needs GPU; clone/stream/responseConstraint)
- https://developer.chrome.com/docs/ai/get-started (availability states, user activation, on-device-internals troubleshooting)
- https://developer.chrome.com/docs/ai/understand-built-in-model-management (download/delete rules)
- https://developer.chrome.com/docs/ai/session-management
- https://developer.chrome.com/docs/ai/built-in-ai-dos-donts
- https://developer.chrome.com/docs/ai/firebase-ai-logic (cloud fallback request to firebasevertexai.googleapis.com)
- https://firebase.google.com/docs/ai-logic/hybrid/web/get-started (audio/video/PDF not on-device; Chrome desktop 139+ only)
- https://firebase.google.com/docs/ai-logic/hybrid/web/configuration-options (inCloudParams, onDeviceParams, inferenceSource)
- https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API/Using_the_Web_Speech_API
- https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition/install_static , .../available_static , .../processLocally
- https://github.com/WebAudio/web-speech-api/blob/main/explainers/on-device-speech-recognition.md
- https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis/getVoices
- https://readium.org/speech/docs/WebSpeech.html ; https://weboutloud.io/bulletin/speech_synthesis_in_safari/ ; https://www.reddit.com/r/learnjavascript/comments/1smimrx/help_mobile_safari_web_speech_api_silent_failure/
- https://github.com/Ar9av/gemini-nano-chrome (3P latency measurements)
- https://www.thatprivacyguy.com/blog/chrome-silent-nano-install/ (3P model size)
- https://aistudio.google.com/docs/rate-limits ; https://aistudio.google.com/rate-limit (per-model limits live here)
- https://firebase.google.com/docs/firestore/manage-data/enable-offline
