# Speak Up: Product Backlog

Priority: **P0** = MVP / must ship by Mon 2026-11-30 14:00 PT · **P1** = stretch · **P2** = post-hackathon.
Size: S ≤ 2 h · M ≤ 4 h · L ≤ 1 day. Status: ☐ todo · ◐ in progress · ☑ done.
Each item traces to PRD requirements (F#) and has acceptance criteria (AC).

## Epics
| Epic | Goal | PRD |
|---|---|---|
| E1 Hybrid Inference Engine | Fast, private, never-empty suggestions | F2, F3, F6, F13 |
| E2 Conversation Loop | Listen → suggest → choose → speak → log | F1, F4, F5 |
| E3 Profile & Caregiver | Teach the engine who the user is | F7, F8, F9 |
| E4 Platform & Security | Auth, App Check, rules, Remote Config | F13, F14 |
| E5 Offline & Performance | PWA, caches, warm-up, latency | F10 |
| E6 Metrics & Observability | Content-free proof of impact | F12, F16 |
| E7 Frontend Experience | Accessible, switch-operable UI | all (per separate UI direction) |
| E8 Delivery | CI/CD, hosting, docs, demo | §10 launch |

---

## Backend (domain, application, Firebase data layer)

| ID | Story | Pri | Size | AC | Status |
|---|---|---|---|---|---|
| BE-01 | As an engineer, I want domain entities and runtime validators (`StyleProfile`, `Phrase`, `Settings`, `Suggestion`, `Utterance`, `Invite`, `MetricsDelta`) so contracts are shared by the UI, adapters and rules tests | P0 | M | Validators reject out-of-range values; 100% unit-tested; zero runtime dependencies | ☑ |
| BE-02 | As a speaker, I want replies drafted from what my partner just said, so I can answer in seconds | P0 | L | `HybridInferenceOrchestrator.suggest()` returns 2–6 validated suggestions; fallback ladder device → cloud → phrase bank; never returns empty | ☑ |
| BE-03 | As a speaker, I want strict-local mode so my conversations never go to the cloud | P0 | S | With `strictLocal` the cloud route is never invoked (unit test asserts zero cloud calls) | ☑ |
| BE-04 | As an engineer, I want latest-wins scheduling and single-flight dedupe so the GPU only works on the newest turn | P0 | M | A new request aborts the previous one on the same channel; identical concurrent keys share one promise (tests) | ☑ |
| BE-05 | As a speaker, I want instant answers to repeated questions | P0 | S | LRU+TTL cache keyed by normalized turn, initials, profile version, prompt version and reply count; hit returns `source:'cache'` | ☑ |
| BE-06 | As an operator, I want a circuit breaker per route so a crashing GPU or quota error doesn't add latency to every turn | P0 | S | 3 consecutive failures → open 60 s → half-open probe (fake-clock tests) | ☑ |
| BE-07 | As an operator, I want a client cloud budget so the free tier can't be drained | P0 | S | Token bucket of 10/min and 200/day; exhausted → skip cloud with reason `CLOUD_BUDGET_EXCEEDED` | ☑ |
| BE-08 | As an engineer, I want robust output validation, because small models drift | P0 | S | Parses JSON or bullet lists, strips markdown and quotes, de-dups, enforces counts and lengths; invalid output → route failure | ☑ |
| BE-09 | As a speaker, I want my initials ("t b n g") to steer suggestions | P0 | S | The `expandInitials` prompt is used when initials are present; the ranker checks first-letter match and re-orders | ☑ |
| BE-10 | As an engineer, I want versioned prompts with token budgets | P0 | S | `PromptLibrary.get(task, version)`; profile ≤ 600 chars; partner turn ≤ 300 chars; tests snapshot the prompts | ☑ |
| BE-11 | As a speaker, I want a deterministic phrase-bank fallback so I'm never stuck | P0 | S | Ranks phrases by keyword overlap, category intents (yes/no, feelings, needs), pinned and recency; works with zero data via built-in defaults | ☑ |
| BE-12 | As a speaker, I want suggestions to start while my partner is still finishing | P0 | M | `PauseDetector` fires after `speculative_pause_ms`; the final transcript reuses the result if unchanged, otherwise restarts | ☑ |
| BE-13 | As a speaker, I want a private authorship log of what I said and how | P0 | S | `UtteranceLog` (local `LocalStore` port) records origin, source and latency; capped at 5,000; export JSON; no remote repository exists | ☑ |
| BE-14 | As a speaker or caregiver, I want content-free usage metrics | P0 | M | `MetricsAggregator` batches deltas and flushes every 30 s via `MetricsRepository.increment`; no strings except the date key | ☑ |
| BE-15 | As a caregiver, I want to turn a long intake into a compact style profile | P0 | M | `ProfileService.buildDraft(intake)` runs a cloud-only task; validated (summary ≤ 600, lists capped); `save()` uses version+1 and maps conflicts to `VERSION_CONFLICT` | ☑ |
| BE-16 | As a speaker, I want to invite a caregiver with a one-time code | P0 | M | `InviteService.create()`: 10-char Crockford code, 24 h expiry; `redeem(code)` is an atomic batch (member + mirror + invite delete); typed errors for invalid/expired | ☑ |
| BE-17 | As a speaker or caregiver, I want to manage quick phrases | P0 | S | CRUD with client-generated IDs; ordered pinned-first; capped at 300 | ☑ |
| BE-18 | Firestore repositories with offline persistence (profile, phrases, intakes, members, metrics, invites, settings) | P0 | M | Implement the ports; persistent multi-tab cache; realtime subscriptions return unsubscribe functions | ☑ |
| BE-19 | AI Logic inference adapter (device = `ONLY_ON_DEVICE`, cloud = `ONLY_IN_CLOUD`, streaming, schema, abort, `inferenceSource` verification) | P0 | M | Returns tokens via `onToken`; maps SDK errors to `SpeakUpError`; `warmUp()` calls `initializeDeviceModel` plus a tiny prompt | ☑ |
| BE-20 | Topic packs: caregiver prepares phrases for an upcoming context ("cardiology appointment") | P1 | M | Cloud task → validated list → saved; available offline in the phrase bank | ◐ service + tests done; UI with the frontend |
| BE-21 | Learned phrases: frequently spoken lines are suggested locally | P1 | S | A local frequency map from the utterance log feeds the phrase ranker; never synced | ☑ |
| BE-22 | Data export and delete (GDPR/DPDP readiness) | P2 | M | Export JSON of all remote plus local data; delete removes all `users/{uid}` subtrees | ☑ (UI with the frontend) |

## Infrastructure / platform / DevOps

| ID | Story | Pri | Size | AC | Status |
|---|---|---|---|---|---|
| IN-01 | Monorepo: npm workspaces, TypeScript project references, strict mode, ESLint boundary rules (core can't import Firebase) | P0 | S | `npm run typecheck` and `npm test` pass from the root | ☑ |
| IN-02 | Firebase project config as code: `firebase.json`, `.firebaserc.example`, emulators config | P0 | S | `firebase emulators:start` runs Auth and Firestore locally | ☑ |
| IN-03 | Firestore security rules (deny by default, RBAC, schema validation, invite batch, increment-only metrics) | P0 | M | Rules unit tests cover allow and deny for every role and path | ☑ 19/19 on the emulator; a planted rule bug is caught |
| IN-04 | Firestore indexes (`phrases` composite) | P0 | S | Deployed via `firestore.indexes.json` | ☑ |
| IN-05 | Remote Config template with defaults mirrored in code | P0 | S | `remoteconfig.template.json` matches the `DEFAULT_CONFIG` constants (test) | ☑ |
| IN-06 | App Check: reCAPTCHA v3 provider, debug-token flow for local and judges, enforcement on AI Logic and Firestore | P0 | S | No requests succeed without a valid token in production; README documents the debug token | ◐ |
| IN-07 | Hosting: SPA rewrites, security headers (CSP, HSTS, X-Content-Type-Options, Referrer-Policy, Permissions-Policy for mic), immutable asset caching | P0 | S | Headers verified with `curl -I`; Lighthouse PWA installable | ◐ |
| IN-08 | Environment management: `.env.example`, typed config loader, no secrets committed, `.gitignore` | P0 | S | Build fails fast on missing required env | ☑ |
| IN-09 | CI (GitHub Actions): install, typecheck, lint, unit tests, rules tests on the emulator (JDK 21), build | P0 | M | Green on PR; required checks (typecheck, lint, coverage thresholds, bench, audit, rules) | ◐ needs first push |
| IN-10 | CD: deploy Hosting preview channel per PR; production on main via a `FIREBASE_TOKEN`/service-account secret | P1 | S | Preview URL comment on PR; rollback via `firebase hosting:rollback` documented | ☐ |
| IN-11 | Open-source hygiene: Apache-2.0 LICENSE, CONTRIBUTING, SECURITY.md, CODEOWNERS | P0 | S | Licence detected by GitHub (About panel); CODEOWNERS replace `@OWNER` with your handle | ☑ |
| IN-12 | Budget alerts and quota monitoring (Blaze, post-hackathon) | P2 | S | Alert at 50/90/100% of monthly budget | ☐ |
| IN-13 | Backups / disaster recovery: PITR plus scheduled exports (Blaze) | P2 | S | Restore drill documented | ☐ |

## Frontend (built per the separate UI direction; listed here for completeness and traceability)

| ID | Story | Pri | Size | AC | Status |
|---|---|---|---|---|---|
| FE-01 | App shell, routing, PWA manifest and service worker | P0 | M | Installable; launches offline | ◐ manifest, no service worker yet |
| FE-02 | Conversation screen: listen button, live transcript, streaming suggestion tiles, source badge plus latency | P0 | L | First tile ≤ 2.5 s on capable hardware; `aria-live` announcements | ☑ |
| FE-03 | Initials input and free-text keyboard with speak button | P0 | M | Typing letters re-steers suggestions; Enter speaks | ☑ |
| FE-04 | Edit-before-speak and the authorship tag | P0 | S | Edited lines logged as `edited` | ☑ |
| FE-05 | Single-switch scanning mode (Space/Enter) and pointer mode | P0 | M | Every action reachable by one switch; configurable interval | ☑ |
| FE-06 | Settings: suggestions on/off, strict-local, allow cloud, reply count, voice, rate, access method | P0 | M | Persisted to Firestore; works offline | ☑ |
| FE-07 | Onboarding: device capability check, model download progress (Gemma 4 flag guidance), mic permission, privacy promise | P0 | M | Clear states: available / downloading / unavailable → cloud or phrase bank | ☑ |
| FE-08 | Utterance log view with export | P0 | S | Shows origin tags and sources; export JSON | ☑ |
| FE-09 | Caregiver console: sign in, redeem invite, intake → build profile → review → save, phrases CRUD, metrics | P0 | L | Code-split; role-gated | ☑ |
| FE-10 | Offline, error and empty states for every screen | P0 | M | No dead ends; human copy for every `SpeakUpError` code | ☑ |
| FE-11 | Speed-trial mode: a scripted 5-turn conversation, letter-by-letter vs Speak Up, counting selections and seconds | P1 | M | Produces the comparison shown in the demo video | ◐ the race on the landing page |
| FE-12 | Debug overlay (`?debug=1`): availability, breaker states, cache hit rate, last inference events | P1 | S | Used in the video to show `inferenceSource` | ☐ |
| FE-13 | Accessibility audit (WCAG 2.2 AA), reduced motion, 64 px targets, focus order | P0 | S | axe: 0 serious issues | ◐ built to AA; axe audit not run |

## Delivery (hackathon)
| ID | Item | Pri | Due |
|---|---|---|---|
| DL-01 | README with the hybrid table, setup, Gemma 4 flag, App Check debug token, architecture diagram | P0 | Sun |
| DL-02 | Demo script and 3-minute video (on-device, offline, iPhone cloud fallback, speed trial) | P0 | Sat |
| DL-03 | Devpost submission text and screenshots | P0 | Sun |
| DL-04 | Hosted production URL | P0 | Sun |

## Build order (critical path)
IN-01 → BE-01 → BE-10/08/11 → BE-02..07 → BE-19 → BE-12/13/14 → IN-02/03/05 → BE-15..18 → IN-06/07/09 → FE-* (UI direction) → DL-*.
