# Operations: setup, deployment, DevOps, reliability

## Cloud Functions (Help push)
- `functions/` (Node 22, 2nd gen): `onHelpAlert` on `users/{uid}/alerts/{alertId}` create → FCM multicast to `caregivers/{member}/devices/*`. Deploy: `npx firebase deploy --only functions --project speakup-als`. Logs: `npx firebase functions:log --only onHelpAlert`.
- First deploy needed IAM bindings for the Pub/Sub and compute service agents (tokenCreator, run.invoker, eventarc.eventReceiver) and a few minutes for the Eventarc agent to propagate.
- Help alerts carry `expireAt`; a Firestore TTL policy on collection group `alerts` deletes them after ~30 days.
- Head pointer: `apps/web/scripts/copy-mediapipe.mjs` copies the MediaPipe WASM runtime into `public/app/mediapipe/` on every build; the face model loads from storage.googleapis.com only when Head mode is on (CSP: `'wasm-unsafe-eval'`, Permissions-Policy `camera=(self)`).
- Web push uses the Firebase SDK's default VAPID key; set `VITE_FCM_VAPID_KEY` to use the project's own key pair (Console → Project settings → Cloud Messaging).

## 1. Prerequisites
| Tool | Version | Why |
|---|---|---|
| Node.js | ≥ 20 (22 recommended) | Build and tests |
| Java (JDK) | **21** | Firestore emulator (rules tests). Java 8 is too old. No install needed: unzip Temurin 21 (e.g. `D:\Tools\jdk-21`) and set `JAVA_HOME` plus `PATH` for the shell that runs `npm run test:rules`. |
| Chrome | ≥ 139 desktop (tested on 158) | Gemini Nano 4 via the Prompt API |
| Firebase project | Spark (free) plan works | AI Logic (Gemini Developer API), Firestore, Auth, Hosting, Remote Config, App Check |

## 2. One-time Firebase setup (console)
1. Create a project, then add a **Web app** and copy its config into `apps/web/.env.local` (see `.env.example`).
2. **AI Logic:** Build → AI Logic → Get started → **Gemini Developer API** (no billing needed).
3. **Firestore:** create the database in production mode (rules come from this repo).
4. **Authentication:** enable **Anonymous** and **Google** providers; add your Hosting domain to authorized domains.
5. **App Check:** register the web app with **reCAPTCHA v3**, put the site key in `VITE_RECAPTCHA_SITE_KEY`, then **enforce** for AI Logic and Firestore. For local dev and judges, set `VITE_APPCHECK_DEBUG_TOKEN=true`, copy the token printed in the browser console, and add it under App Check → Manage debug tokens.
6. `cp .firebaserc.example .firebaserc` and set your project ID.

## 2a. The live project (set up 2026-11-28)
| Item | Value |
|---|---|
| Project | `speakup-als` (Spark → Blaze, billing account "My Billing Account", budget ₹2,000 with alerts at 50/90/100%) |
| Hosting | https://speakup-als.web.app (landing) · https://speakup-als.web.app/app/ (app) |
| Firestore | `(default)`, `nam5`, rules + indexes from this repo |
| Auth | Anonymous (speakers) and Google (caregivers) enabled |
| App Check | reCAPTCHA Enterprise site key (domains: localhost, speakup-als.web.app, speakup-als.firebaseapp.com); a debug token lives only in `apps/web/.env.development.local` so it never ships in a production build. Enforce after verifying traffic in App Check metrics. |
| AI Logic | Set up in the console; the app uses the **Vertex AI (Agent Platform) Gemini API**, location `global` (`VITE_AI_BACKEND=vertex`), so usage bills to Cloud Billing and the Google Cloud credits. The Gemini Developer API on a billed project needs AI Studio prepayment instead (it answered 429 "prepayment credits are depleted"). App Check is enforced on AI Logic. Verified live 2026-11-28: cloud replies in 2.2 s. |
| Config | `apps/web/.env.local` (git-ignored) holds the web config; `.firebaserc` selects `speakup-als` |

**CSP note:** the landing page's two inline scripts are allowed by SHA-256 hash in `firebase.json`. If you change them, recompute the hashes (see the commit that added them) or the page loses its entrance animation guard.

## 3. Local development
```bash
npm install
npm run check            # typecheck + unit tests
npm run emulators        # Auth + Firestore emulators (needs JDK 21), UI at :4000
npm run test:rules       # security rules suite on the emulator
```
**Gemini Nano 4 on your machine** (verified 2026-11-27, Chrome 158):
1. `chrome://flags/#gemma4-for-built-in-ai` → **Enabled** → relaunch. (Without it, the legacy `nano_v3` component stays stuck at 0%.)
2. Requirements Chrome checks: GPU with more than 4 GB VRAM (or 16 GB RAM with 4 cores), and **at least 20 GB free on the drive holding the Chrome profile**. If C: is full: `chrome.exe --user-data-dir="D:\ChromeNano"`.
3. Status page: `chrome://on-device-internals` (enable via `chrome://chrome-urls` → "Enable internal debugging pages"). The model is about 2.3 GB; the first download took about 9 minutes.

## 4. Deployment
| What | Command | Notes |
|---|---|---|
| Rules + indexes | `npm run deploy:rules` | Run the rules tests first |
| Remote Config | `npm run deploy:remoteconfig` | Defaults mirror `DEFAULT_CONFIG` (a test enforces this) |
| Hosting | `npm run deploy:hosting` | Serves `apps/web/dist` with security headers |
| PR previews | GitHub Actions `deploy-preview` | Needs the `FIREBASE_SERVICE_ACCOUNT` secret and the `FIREBASE_PROJECT_ID` variable |

**Environments:** `demo-speakup` (emulators, CI) · `speakup-dev` · `speakup-prod`, each with its own Firebase project (Twelve-Factor config via env, no code changes).

## 5. Why no Docker or Kubernetes
There's no server process to containerize. The app is static assets on Firebase Hosting (a global CDN) plus managed Firebase services. Containers would add an attack surface and operations work for zero benefit (YAGNI). If a backend is ever needed (Cloud Functions or Cloud Run), it gets a Dockerfile and IaC then.

## 6. Monitoring, logging, alerting
| Signal | Where | Alert |
|---|---|---|
| AI Logic requests, errors, tokens | Firebase console → AI Logic → AI monitoring (cloud calls only; on-device calls are invisible there, so we log `inferenceSource` ourselves) | Error rate > 5% over 15 min |
| On-device health | Content-free `metrics/{day}` counters (deviceCount, fallbackCount, latency sums) plus the `?debug=1` overlay | Fallback rate > 20% (product dashboard) |
| Firestore usage and denials | Firebase console → Firestore usage; rules monitor | Spike in denied requests (possible abuse) |
| App Check | Console → App Check metrics | Rise in unverified requests |
| Budget (Blaze) | GCP budget alerts at 50/90/100% | Email and Slack |

## 7. Health checks
- **Client self-test:** `deviceAvailability()`, speech mode, breaker states, cache hit rate and Remote Config values are shown in the debug overlay (`diagnostics()`).
- **Synthetic check (post-launch):** a scheduled job loads the hosted app and asserts that the phrase-bank path answers (needs no AI), proving hosting, auth and Firestore are up.

## 8. Incident playbook (kill switches, no deploy)
| Symptom | Action |
|---|---|
| Cloud quota exhausted or cost spike | Remote Config `cloud_fallback_enabled=false` (conversation stays on-device and phrase bank) |
| Bad prompt release | `prompt_version` back to `v1` |
| On-device timeouts on a Chrome release | Raise `device_timeout_ms`, or set `suggestions_enabled=false` while investigating (phrase bank still works) |
| Abuse traffic | Check App Check enforcement; lower the AI Logic per-user limit |

## 9. Backups, disaster recovery, rollback
- **Hosting rollback:** `firebase hosting:rollback`, or redeploy the previous release from the console (instant).
- **Rules rollback:** redeploy the previous git tag (`git checkout vX && npm run deploy:rules`).
- **Remote Config:** version history in the console (instant rollback).
- **Data:** speaker data is small and per-user. On Blaze: enable Firestore **PITR** (7-day) plus scheduled `gcloud firestore export` to a GCS bucket with lifecycle rules. RPO ≤ 24 h, RTO ≤ 1 h. Drill quarterly.
- **Local data:** the authorship log is local by design; users can export JSON from the log screen.

## 10. Troubleshooting
| Problem | Cause / fix |
|---|---|
| `availability = 'downloadable'` forever, component at 0% | Enable `#gemma4-for-built-in-ai` and relaunch; check free disk (20 GB) on the profile drive |
| First suggestion takes ~20 s | Cold model load; `warmUp()` from the first tap pre-loads it (later calls ~2 s) |
| `PERMISSION_DENIED` on AI calls | App Check token missing; register the debug token or check the reCAPTCHA key |
| Speech recognition "remote" not "local" | The local language pack isn't installed: call `installLocal()` from a user gesture |
| Rules tests fail to start | JDK < 21; install Temurin 21 |
| Suggestions always from the phrase bank | Check the debug overlay: breaker open? `suggestions_enabled=false`? strict-local plus device unavailable? |
