# Speak Up: System Design & Architecture

Status: v1.0 (MVP). Audience: engineers and hackathon judges.
Related: [PRD](PRD.md) · [Backlog](BACKLOG.md) · [Speed test](../hack/SPEED-TEST.md)

---

## 0. Architecture decisions summary (the debate, settled)

The brief asked for an architecture that holds up for "millions of users". We took that seriously, and it led us to remove servers from the hot path rather than add them.

| # | Decision | Alternatives considered | Why we chose it |
|---|---|---|---|
| ADR-1 | **Client-heavy, serverless architecture on Firebase.** No custom backend server in the conversation loop. | Node/Go API on Cloud Run or Kubernetes | The hot path (listen → suggest → speak) runs on the user's device, so there is nothing to scale server-side. A server adds latency, cost, an attack surface and a privacy liability, and buys nothing. Firebase (Firestore, Auth, Hosting, Remote Config, App Check, AI Logic) scales to millions of users with zero ops. **Kubernetes and Docker are deliberately not used** (YAGNI, Twelve-Factor via managed services). |
| ADR-2 | **Conversation content never leaves the device.** Only consented profile data syncs. | Sync transcripts for "learning" | This is the product's moat and its HIPAA-ready posture. Enforced in 3 layers: the domain model has no remote repository for utterances, Firestore rules reject unknown fields, and tests assert both. |
| ADR-3 | **A Hybrid Inference Orchestrator** in the domain layer owns routing, scheduling, caching, validation and fallback. | Call `generateContent` directly from UI components | Hybrid inference is the core competency. Isolating it gives testability (pure TS, fake ports), observability (one place to measure) and portability (the same engine for Android/iOS later via the same contracts). |
| ADR-4 | **Firestore security rules are the API's authorization layer.** Document schemas are the API contract. | REST/GraphQL backend | The Spark plan (no billing) has no Cloud Functions. Rules give per-document, server-enforced authorization with schema validation at zero latency cost. Cloud Functions are the planned v2 seam (§12) when on Blaze. |
| ADR-5 | **Clean architecture monorepo:** `@speakup/core` (domain + application, zero dependencies), `@speakup/platform-web` (infrastructure adapters), `apps/web` (presentation). | A single app folder | Ports and adapters keep the engine framework-free and unit-testable, and let the frontend team work in parallel against stable interfaces. |
| ADR-6 | **Fallback ladder instead of a single fallback:** device → cloud → phrase bank → keyboard. | `PREFER_ON_DEVICE` only | The SDK's built-in fallback covers device→cloud only. We add policy (strict-local), budgets, a circuit breaker and a deterministic last resort, so the user is never left with nothing. |
| ADR-7 | **Speculative, cancellable, latest-wins inference.** | Run after the final transcript only | We measured ~2.0 s of fixed session overhead (SPEED-TEST.md). Starting on a speech pause hides most of it, and cancelling keeps the GPU on the newest turn. |

---

## 1. High-level architecture

```
┌──────────────────────────── Speaker's browser (Chrome, PWA) ─────────────────────────────┐
│                                                                                          │
│  Presentation (apps/web)            Application / Domain (@speakup/core)                 │
│  ┌──────────────────────┐   uses   ┌───────────────────────────────────────────────┐     │
│  │ Conversation screen  │────────▶│ ConversationController (use-case facade)        │     │
│  │ Tiles · Keyboard     │◀────────│  ├─ SuggestionEngine (HybridInferenceOrchestrator)│   │
│  │ Switch scanning      │  events  │  │   ├─ PolicyEngine   (task → route ladder)   │     │
│  │ Settings · Log       │          │  │   ├─ Scheduler      (latest-wins, single-flight)│  │
│  └──────────────────────┘          │  │   ├─ SuggestionCache (LRU+TTL, keyed)        │     │
│                                    │  │   ├─ CircuitBreaker (per route)              │     │
│  ┌──────────────────────┐          │  │   ├─ CloudBudget    (token bucket)           │     │
│  │ Caregiver console    │          │  │   ├─ OutputValidator (schema + safety)       │     │
│  │ Intake · Profile     │          │  │   └─ PhraseRanker   (deterministic fallback) │     │
│  │ Phrases · Metrics    │          │  ├─ PromptLibrary (versioned templates)         │     │
│  └──────────────────────┘          │  ├─ ProfileService · PhraseService · InviteService│   │
│                                    │  ├─ UtteranceLog (authorship) · MetricsAggregator│   │
│                                    │  └─ Ports (interfaces) ─────────────────────────┘     │
│                                    └──────────────┬────────────────────────────────┘     │
│  Infrastructure (@speakup/platform-web)           │ implements ports                     │
│  ┌──────────────┐ ┌───────────────┐ ┌─────────────┴──┐ ┌──────────────┐ ┌──────────────┐ │
│  │ AI Logic     │ │ Web Speech    │ │ Firestore repos│ │ IndexedDB    │ │ Remote Config│ │
│  │ adapter      │ │ STT (local) + │ │ (offline cache)│ │ (log, cache, │ │ + App Check  │ │
│  │ (hybrid)     │ │ TTS (local)   │ │ + Auth         │ │  outbox)     │ │ + telemetry  │ │
│  └──────┬───────┘ └───────────────┘ └───────┬────────┘ └──────────────┘ └──────┬───────┘ │
│         │ on-device: Chrome Prompt API → Gemini Nano 4 (GPU) — never leaves device       │
└─────────┼───────────────────────────────────┼─────────────────────────────────┼─────────┘
          │ cloud (rare, consented)            │ profile/phrases/metrics only    │
          ▼                                    ▼                                 ▼
   Firebase AI Logic ──▶ Gemini (cloud)   Cloud Firestore (rules = authz)   Remote Config
   (App Check + per-user rate limit)      Firebase Auth · Hosting (CDN)      App Check
```

**Trust boundary:** everything above the bottom line is the user's device. Only the three arrows cross it, and only with consented, non-conversational data, apart from the cloud fallback, which is opt-in per speaker (`allowCloud`) and disabled in strict-local mode.

---

## 2. Component responsibilities (service boundaries)

| Module | Layer | Responsibility | Depends on |
|---|---|---|---|
| `domain/*` | Domain | Entities and value objects (`StyleProfile`, `Phrase`, `Suggestion`, `Utterance`, `InferenceRoute`, `Settings`), invariants, pure functions | nothing |
| `application/inference/*` | Application | `HybridInferenceOrchestrator`: route ladder, scheduling, cache, breaker, budget, validation, telemetry events | ports |
| `application/prompts/*` | Application | Versioned prompt templates, token-budgeted context building | domain |
| `application/conversation/*` | Application | `ConversationController`: turns, speculative trigger (pause detection), selection → speak → log → metrics | orchestrator, ports |
| `application/profile/*`, `phrases/*`, `invites/*`, `metrics/*` | Application | Use cases for caregiver features and metrics; `learnedPhrases` derives frequent lines from the local log (BE-21) | ports |
| `application/account/*` | Application | `AccountService`: export everything as JSON and erase remote-first, then local (BE-22, GDPR/DPDP) | `AccountDataRepository`, `LocalStore` |
| `ports/*` | Application | Interfaces: `InferencePort`, `SpeechInputPort`, `SpeechOutputPort`, `ProfileRepository`, `PhraseRepository`, `MembershipRepository`, `MetricsRepository`, `LocalStore`, `ConfigPort`, `TelemetryPort`, `Clock`, `NetworkStatusPort` | domain |
| `platform-web/firebase/*` | Infrastructure | Firebase app init, App Check, Auth, Firestore repos, AI Logic adapter, Remote Config | firebase SDK |
| `platform-web/speech/*` | Infrastructure | Web Speech API STT (`processLocally` when available) and `speechSynthesis` TTS | browser |
| `platform-web/storage/*` | Infrastructure | IndexedDB stores (utterance log, suggestion cache persistence, outbox) | browser |
| `apps/web` | Presentation | UI (React + Vite; built per separate frontend direction) | core, platform-web |
| `firebase/` | Infra-as-code | `firestore.rules`, indexes, Remote Config template, hosting config | — |

**Dependency rule:** arrows point inward only. `core` imports nothing from `platform-web` or Firebase, and lint plus TypeScript project references enforce it.

---

## 3. The Hybrid Inference Orchestrator (the heart of the system)

### 3.1 Request lifecycle
```
SuggestRequest{task, partnerTurn, initials?, profile, settings, reason: 'speculative'|'final'}
  │
  ├─▶ 1. Normalize + key  ──  key = hash(task, normalize(partnerTurn), initials, profile.version, promptVersion, replyCount)
  ├─▶ 2. Cache lookup     ──  hit → return immediately (source: 'cache'), ~0 ms
  ├─▶ 3. Scheduler        ──  latest-wins: abort any in-flight request of same channel;
  │                            single-flight: identical key in flight → share the promise
  ├─▶ 4. Policy → ladder  ──  e.g. [device, cloud, phrasebank] or [device, phrasebank] (strict-local)
  ├─▶ 5. For each route:
  │       breaker.open?  → skip (reason: 'breaker_open')
  │       route=cloud && (!online || !allowCloud || !budget.take()) → skip (reason)
  │       run with timeout (device 4.5 s, cloud 6 s; Remote Config) + AbortSignal
  │       validate output (JSON array, n items, length caps, de-dup, non-empty, safety filter)
  │       ok → breaker.success(); cache.put(); emit telemetry; return
  │       fail → breaker.failure(); record reason; next route
  └─▶ 6. Phrase bank (deterministic, never fails) → always returns ≥1 suggestion
```

### 3.2 Policies (task × settings → ladder)
| Task | Default ladder | Strict-local ladder | Firebase `InferenceMode` used per route |
|---|---|---|---|
| `suggestReplies` | device → cloud → phrasebank | device → phrasebank | device: `ONLY_ON_DEVICE`; cloud: `ONLY_IN_CLOUD` |
| `expandInitials` | device → cloud → phrasebank | device → phrasebank | same |
| `buildProfile` (caregiver) | cloud | cloud (caregiver consent screen) | `ONLY_IN_CLOUD` |
| `buildTopicPack` (caregiver) | cloud | cloud | `ONLY_IN_CLOUD` |

*Why not just `PREFER_ON_DEVICE`?* The orchestrator needs to **know and control** each hop, for the strict-local privacy guarantee, budgets, the breaker, per-route timeouts and telemetry. Using explicit `ONLY_*` modes per route makes every hop observable and policy-driven. `PREFER_ON_DEVICE` would hide the decision inside the SDK.

### 3.3 Scheduling and speculation
- **Channels:** `conversation` (suggestions) and `caregiver` (profile builds) never block each other.
- **Latest-wins:** a new partner turn aborts the previous in-flight device request. The GPU is a single, contended resource, so stale work is pure waste.
- **Speculative start:** `PauseDetector` watches interim STT results. After 600 ms with no new words (Remote Config `speculative_pause_ms`), it fires a `speculative` request. When the final transcript arrives: same normalized text → reuse the in-flight or cached result; different → abort and restart.
- **Warm-up:** on app start (after a user gesture), `initializeDeviceModel()` and one tiny prompt load the model weights into GPU memory. The speed test showed the first call took 23 s cold and 2 s warm.

### 3.4 Resilience primitives
| Primitive | Config | Behaviour |
|---|---|---|
| Timeout | device 4500 ms, cloud 6000 ms | An `AbortController` per attempt; the timeout counts as a failure for the breaker |
| Circuit breaker | 3 consecutive failures → open 60 s → half-open probe | Stops hammering a broken route (e.g. a GPU crash, or Chrome unloading the model) |
| Cloud budget | Token bucket: 10 requests/min, 200/day per device | Protects the free-tier quota and costs; on top of AI Logic's server-side per-user limit |
| Cache | LRU 200 entries, TTL 30 min, persisted to IndexedDB | Repeated questions ("How are you?") are answered instantly, even offline |
| Validation | JSON parse, `2..6` items, 1–80 chars each, de-dup, strip quotes and markdown | Small models drift; invalid output is a route failure, not a crash |
| Safety | Never auto-speak; profanity/self-harm flag terms are shown, not auto-ranked first; max length | Principle 1 |

### 3.5 Prompt design (token budget)
- **System prompt** (per session): the role plus the **compact style profile, at most 600 characters** (distilled in the cloud from a long intake). Short prompts mean less prefill, which means lower latency on-device.
- **User prompt:** the partner's turn (truncated to 300 chars) plus optional initials plus an explicit output contract.
- **Structured output:** a JSON Schema (`responseConstraint` on-device, `responseSchema` in the cloud) with `omitResponseConstraintInput` so the schema doesn't eat context.
- **Versioned:** `PromptLibrary` holds `v1`, `v2`…, and Remote Config `prompt_version` selects one. This allows A/B tests and instant rollback without a deploy.

---

## 4. Data flow

### 4.1 Core loop (sequence)
```
Partner speaks ─▶ SpeechInputPort (local STT) ─interim─▶ PauseDetector ─600ms─▶ Controller
Controller ─▶ Orchestrator.suggest(speculative) ─▶ [cache?] ─▶ InferencePort(device) ─stream─▶ tiles
Partner finishes ─final─▶ Controller: same text? reuse : abort+restart
Speaker selects tile ─▶ (optional edit) ─▶ SpeechOutputPort.speak (local TTS)
                    ─▶ UtteranceLog.append({text, origin:'suggested'|'edited'|'typed', source, latency}) [IndexedDB only]
                    ─▶ MetricsAggregator.record(...) ─batched 30s─▶ Firestore metrics/{day} (counters only)
```

### 4.2 Caregiver profile build
```
Caregiver console ─intake text─▶ ProfileService.buildDraft ─▶ Orchestrator(buildProfile, cloud) ─▶ Gemini
  ─▶ validate (summary ≤600 chars, people[], interests[], phrases[]) ─▶ caregiver reviews/edits
  ─▶ ProfileRepository.save(version+1, optimistic concurrency) ─▶ Firestore ─realtime─▶ speaker device cache
```

---

## 5. Authentication & authorization

### 5.1 Authentication
| Actor | Method | Notes |
|---|---|---|
| Speaker | **Anonymous auth** on first launch (zero friction), upgradable to Google via `linkWithPopup` | A disabled user shouldn't face a sign-in wall. Upgrading protects against data loss when switching devices. |
| Caregiver / SLP | **Google sign-in** | Accountable identity for people who edit someone else's profile |
| All requests | **App Check** (reCAPTCHA v3 provider on web; debug tokens for local and judges) | Required by AI Logic; enforced on Firestore |

### 5.2 Authorization model (RBAC enforced in Firestore rules)
| Resource | Speaker (owner) | Caregiver | SLP | Anyone else |
|---|---|---|---|---|
| `users/{uid}` settings | read/write | read | read | — |
| `profile/current` | read/write | read/write (version+1) | read/write | — |
| `intakes/*` | read/write | read/write | read/write | — |
| `phrases/*` | read/write | read/write | read/write | — |
| `topicPacks/*` | read/delete | read/write | read/write | — |
| `members/*` | read, delete (revoke) | read own entry | read own entry | create own entry **only with a valid, unexpired invite consumed in the same batch** |
| `metrics/*` | read/write (increment-only), delete (erasure) | read | read | — |
| `invites/{code}` | create/delete own | get (by code) + delete when redeeming | same | — |
| Conversation content | **not stored remotely, by design** | — | — | — |

**Invite redemption without a server.** The caregiver's client writes one atomic batch:
`create members/{caregiverUid}`, `create caregivers/{caregiverUid}/speakers/{speakerUid}`, `delete invites/{code}`.
The rules check that the invite exists, isn't expired, names this speaker, and is deleted in the same batch (`existsAfter == false`). That gives single use with no TOCTOU race, because Firestore batches are atomic. Codes are 10 characters of a Crockford base32 alphabet (about 50 bits), expire in 24 h, sit behind App Check, and `list` is denied, so brute force is impractical.

---

## 6. Database design (Cloud Firestore)

### 6.1 Why Firestore
Offline persistence, realtime sync, server-enforced rules, automatic scaling and a free tier. The data is per-user and document-shaped, with no cross-user joins, so a relational database would add operations work for no benefit.

### 6.2 Entity–relationship (text)
```
User(speaker) 1 ──── 1 Profile(current)
     │ 1 ──── * Intake
     │ 1 ──── * Phrase
     │ 1 ──── * TopicPack
     │ 1 ──── * Member(caregiver|slp) * ──── 1 User(caregiver)   [mirror: caregivers/{uid}/speakers/{speakerUid}]
     │ 1 ──── * MetricsDay
     │ 1 ──── * Invite (transient, ≤24h)
Utterance / Suggestion / Transcript  → LOCAL ONLY (IndexedDB), never in Firestore
```

### 6.3 Collections and documents
| Path | Fields (type, constraint) | Written by |
|---|---|---|
| `users/{uid}` | `schemaVersion:int=1`, `displayName:string≤60`, `createdAt:timestamp`, `settings:{suggestionsEnabled:bool, allowCloud:bool, strictLocal:bool, replyCount:int 2..6, voiceURI:string≤200, rate:number 0.5..2, accessMethod:'pointer'|'switch', scanIntervalMs:int 500..5000}` | speaker |
| `users/{uid}/profile/current` | `version:int≥1 (must be prev+1)`, `summary:string≤600`, `people:[{name≤40, relation≤40}]≤20`, `interests:[string≤40]≤20`, `signaturePhrases:[string≤80]≤20`, `tone:string≤80`, `updatedAt:timestamp(server)`, `updatedBy:uid` | speaker, member |
| `users/{uid}/intakes/{id}` | `text:string≤8000`, `createdAt`, `createdBy` | speaker, member |
| `users/{uid}/phrases/{id}` | `text:string 1..120`, `category:string≤30`, `pinned:bool`, `source:'manual'|'topicPack'|'learned'`, `createdAt`, `updatedAt` | speaker, member |
| `users/{uid}/topicPacks/{id}` | `title≤60`, `context≤500`, `phrases:[string≤120]≤30`, `createdAt`, `createdBy` | member (speaker may delete) |
| `users/{uid}/members/{memberUid}` | `role:'caregiver'|'slp'`, `displayName≤60`, `addedAt`, `inviteCode` | redeeming member (batch), speaker deletes |
| `caregivers/{cgUid}/speakers/{speakerUid}` | `speakerDisplayName≤60`, `role`, `addedAt` | redeeming member (batch); speaker or member may delete |
| `users/{uid}/metrics/{yyyy-mm-dd}` | counters: `turns, shown, accepted, edited, typed, selections, deviceCount, cloudCount, phrasebankCount, cacheCount, deviceLatencyMsSum, cloudLatencyMsSum, fallbackCount` (ints ≥0, increment-only) | speaker |
| `invites/{code}` | `speakerUid`, `speakerDisplayName≤60`, `role`, `createdAt`, `expiresAt (≤ now+24h)` | speaker |

### 6.4 Keys, indexes and query patterns
| Query | Index |
|---|---|
| Speaker's phrases ordered by `pinned desc, updatedAt desc` | composite `phrases(pinned DESC, updatedAt DESC)` |
| Topic packs by `createdAt desc` | single-field (automatic) |
| Metrics for the last 30 days: `metrics where __name__ >= 'yyyy-mm-dd'` | automatic (document ID range) |
| Caregiver's speakers: `caregivers/{me}/speakers` | automatic |

**No N+1.** The caregiver dashboard reads `caregivers/{me}/speakers` (one query) and then each speaker's `profile/current` in parallel. Lists are bounded and capped.
**Hot-spot avoidance.** Metrics are batched client-side and flushed every 30 s or on `visibilitychange`, so each daily doc gets well under the 1 write/s sustained limit. All IDs are random or date-based per user, so there are no monotonic hot keys.

### 6.5 Migration strategy
Each top-level user doc carries `schemaVersion`. Readers are **tolerant** (unknown fields ignored, defaults applied in domain mappers). Writers emit the current version. Breaking changes ship as `vN+1` mappers plus lazy migration on the next write. A future Cloud Function backfill is optional. Rules accept the current version or one version back during a migration window.

---

## 7. API design

### 7.1 Style: document API + SDK, not REST/GraphQL (and why)
There's no custom server, so the "API" is (a) **Firestore document contracts** validated by rules (§6.3), (b) **Firebase AI Logic** for inference, and (c) **typed internal ports** in `@speakup/core`. This is API-first in the sense that matters: contracts live in `core/src/domain` (`types.ts` plus runtime validators in `validation.ts`), shared by the frontend and by rules tests.

### 7.2 Internal port contracts (abridged)
```ts
interface InferencePort {
  generate(req: { route: 'device'|'cloud'; system: string; prompt: string; schema?: JsonSchema;
                  signal: AbortSignal; onToken?: (t: string) => void }): Promise<{ text: string; source: 'device'|'cloud' }>;
  deviceAvailability(): Promise<'available'|'downloadable'|'downloading'|'unavailable'>;
  warmUp(onProgress?: (p: number) => void): Promise<void>;
}
interface SpeechInputPort { start(opts): AsyncIterable<{ text: string; isFinal: boolean }>; stop(): void; mode(): 'local'|'remote'|'none' }
interface SpeechOutputPort { speak(text: string, voice?: VoicePrefs): Promise<void>; cancel(): void; voices(): Voice[] }
```

### 7.3 Error model
Every failure is a typed `SpeakUpError{code, route?, retryable, cause}`, with codes such as `DEVICE_UNAVAILABLE`, `DEVICE_TIMEOUT`, `CLOUD_DISABLED`, `CLOUD_BUDGET_EXCEEDED`, `OFFLINE`, `INVALID_OUTPUT`, `ABORTED`, `PERMISSION_DENIED`, `INVITE_INVALID`, `INVITE_EXPIRED`, `VERSION_CONFLICT`. The UI maps codes to human copy, and no raw errors reach users.

### 7.4 Cross-cutting
| Concern | Implementation |
|---|---|
| Validation | Client: runtime validators in `core/contracts`. Server: Firestore rules (types, sizes, enums, `keys().hasOnly`). |
| Rate limiting | AI Logic per-user limit (server); `CloudBudget` token bucket (client); Firestore metrics batched |
| Idempotency | Invite redemption is an atomic batch with a delete precondition; metrics use `increment` (commutative); profile writes use `version == prev+1` (optimistic concurrency, returning `VERSION_CONFLICT`); phrases use client-generated IDs (retry-safe) |
| Pagination | Phrases and topic packs use `limit` + `startAfter` cursors; hard caps in rules |
| Versioning | `schemaVersion` on docs; `promptVersion` in Remote Config; package semver |
| Security | App Check, Auth, rules deny by default, no secrets in the client (the Firebase config is public by design) |

---

## 8. Frontend architecture (contract for the frontend team; UI direction to follow separately)
- React 19 + Vite + TypeScript, PWA (`vite-plugin-pwa`, app-shell precache).
- **State:** domain state lives in `ConversationController` (an observable store in core). React subscribes via `useSyncExternalStore`, so there's no Redux. Server state comes from Firestore listeners wrapped in hooks.
- Routes: `/` conversation · `/settings` · `/log` · `/care` (caregiver console) · `/care/:speakerUid/*`.
- Accessibility: a switch-scanning engine (FE-05, built with the frontend), 64 px targets, `aria-live` for the transcript and suggestions, reduced-motion, focus management.
- Performance: the caregiver console is code-split (the speaker never downloads it); Firebase modules are imported modularly; a first-tile skeleton appears in under 100 ms.

---

## 9. Caching & storage strategy
| Data | Where | Why |
|---|---|---|
| App shell | Service worker precache | Offline launch |
| Profile, phrases, settings | Firestore persistent cache (IndexedDB, multi-tab) | Offline reads, realtime sync |
| Suggestion cache | Memory LRU, persisted to IndexedDB | Instant repeats, offline |
| Utterance (authorship) log | IndexedDB only; capped at 5,000 entries, FIFO; exportable as JSON | Privacy (ADR-2) |
| Metrics buffer | Memory, flushed every 30 s; outbox in IndexedDB when offline | Write efficiency |
| Remote Config | SDK cache (min fetch interval 1 h prod / 0 dev) with in-code defaults | Works offline from the first run |

---

## 10. Scalability strategy
- **Compute scales with users' own hardware.** On-device inference means 1M users need no inference servers, and the cloud is only hit for rare caregiver tasks.
- **Data is partitioned per user** (`users/{uid}/…`), so Firestore scales horizontally with no cross-tenant queries.
- **Static hosting on a CDN** (Firebase Hosting); immutable hashed assets with long cache lifetimes.
- **Cost curve:** about 5 cloud calls per user per month, so 1M users ≈ 5M calls per month. That's predictable, and at scale it moves to the Blaze plan with budget alerts.
- **Load-tested assumptions:** the bottleneck is the device GPU (one request at a time, which the scheduler enforces), not the backend.

---

## 11. Observability
| Signal | Source | Use |
|---|---|---|
| Inference events `{task, route, source, latencyMs, outcome, fallbackReason, promptVersion}` (no content) | Orchestrator → `TelemetryPort` → metrics docs (+ optional GA4) | p50/p95 per route, fallback rate, breaker trips |
| Errors | `SpeakUpError` codes → telemetry | Alerting via dashboards |
| Kill switches | Remote Config: `suggestions_enabled`, `cloud_fallback_enabled`, `prompt_version`, `reply_count`, `device_timeout_ms`, `cloud_timeout_ms`, `speculative_pause_ms`, `cloud_model` | Incident mitigation without a deploy |
| Health | Debug overlay (`?debug=1`): device availability, breaker states, cache hit rate, last 20 inference events | Demos, triage |

---

## 12. Evolution seams (v2, when on the Blaze plan)
- **Cloud Functions:** invite redemption as a callable (instead of the rules batch), scheduled metrics roll-ups, and a server-side erase job (today erasure runs client-side under owner-only rules).
- **Server prompt templates** for cloud tasks (not compatible with hybrid, so only for cloud-only tasks).
- **Android (Gemini Nano 4) and iOS (Foundation Models)** clients reuse the Firestore contracts, rules, Remote Config and prompt versions, and port the orchestrator logic (Kotlin/Swift) against the same tests.
- **Firestore PITR plus scheduled backups** (Blaze) for disaster recovery.

---

## 13. Threat model (STRIDE summary; full audit in SECURITY.md)
| Threat | Vector | Control |
|---|---|---|
| Spoofing | Calling Firebase from scripts | App Check (enforced), Auth |
| Tampering | Writing someone else's profile | Rules: owner or member; schema validation; version+1 |
| Repudiation | "Who changed the profile?" | `updatedBy` and server `updatedAt` required by rules |
| Information disclosure | Conversation leakage | Content never leaves the device; rules reject unknown fields |
| DoS / cost abuse | Flooding cloud Gemini | App Check + AI Logic per-user limit + client budget + Remote Config kill switch |
| Elevation | Self-granting caregiver role | Membership only via a valid invite consumed atomically; role taken from the invite |
| Prompt injection | Malicious intake text | Output schema validation; outputs are drafts only (never auto-spoken, never executed) |
| XSS | Rendering model output | Rendered as text only (no `innerHTML`); CSP header on Hosting |
