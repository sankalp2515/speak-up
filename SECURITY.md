# Security Policy & Audit: Speak Up

## Reporting a vulnerability
Please don't open a public issue. Use GitHub's private **Report a vulnerability** (Security tab). We aim to acknowledge within 72 h.

## Security model in one paragraph
There is no custom server. The user's browser talks to Firebase services protected by **App Check** (attests that requests come from our app), **Auth** (identity), and **Firestore security rules** (authorization plus schema validation, deny by default). **Conversation content never leaves the device.** No collection can store it, and rules plus architecture tests enforce that. Cloud AI is used only for rare, consented caregiver tasks, and for conversation fallback only when the speaker allows it.

## Audit (2026-11-27, MVP)

| # | Area | Severity | Attack scenario | Control / fix (implemented) |
|---|---|---|---|---|
| 1 | Sensitive data exposure | **Critical** (if wrong) | Transcripts synced to the cloud then leaked or subpoenaed | Utterances are **local only** (IndexedDB). No remote port exists for them (architecture test). Rules default-deny unknown collections and reject unknown fields (`keys().hasOnly`). Telemetry is content-free by construction. |
| 2 | Authorization: privilege escalation | High | A stranger writes `users/{victim}/members/{self}` to gain caregiver access | Membership is created only in an atomic batch that **consumes a valid, unexpired invite for that speaker**, and the role is copied from the invite (`existsAfter` == false proves single use). Tested in `firestore.rules.test.ts`. |
| 3 | Invite brute force | Medium | Guessing invite codes | 10 chars of Crockford base32 (~50 bits), 24 h TTL, `list` denied (no enumeration), App Check required, single use. Expected guesses are about 5×10¹⁴, which is infeasible. |
| 4 | Cost abuse / DoS on cloud AI | High | A script calls Gemini through our project, draining the free quota | App Check is enforced on AI Logic; **limited-use App Check tokens** (replay protection); AI Logic per-user rate limit; client `CloudBudget` (10/min, 200/day); Remote Config kill switch `cloud_fallback_enabled`; the core loop runs on-device anyway. |
| 5 | Tampering / lost updates | Medium | Two caregivers overwrite each other's profile edits | Optimistic concurrency: a transaction plus a rule `version == prev + 1`; `updatedBy == auth.uid` and server `updatedAt` are required (non-repudiation). |
| 6 | Data integrity of metrics | Low | Inflating or deleting metrics, or smuggling text into counters | Rules: integers only, increment-only (`n[k] >= o[k]`), whitelisted keys, date-format doc IDs, owner-only writes. Only the owner may delete (right to erasure); members and strangers can't. |
| 7 | Prompt injection | Medium | Malicious intake text tries to steer the model | Model output is **data, never instructions or code**: schema-validated, length-capped, rendered as text, and **never auto-spoken** (Principle 1). The caregiver reviews the profile draft before saving. |
| 8 | XSS | Medium | Model output containing `<script>` rendered as HTML | UI contract: render as text only (no `innerHTML` / `dangerouslySetInnerHTML`). A strict CSP (`script-src 'self'` plus the reCAPTCHA/Google auth origins, `object-src 'none'`, `frame-ancestors` via `X-Frame-Options: DENY`). |
| 9 | Clickjacking / sniffing | Low | Framing the app to trick switch users | `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, HSTS preload, a strict Referrer-Policy. |
| 10 | Microphone abuse | Medium | Background listening without consent | Push-to-listen with a visible mic state; `Permissions-Policy: microphone=(self)`; recognition runs on-device (`processLocally`) when available. |
| 11 | Secrets management | High | Committed debug tokens or service accounts | `.gitignore` covers `.env*` and `.firebaserc`; the App Check debug token comes only from env; CI deploys with a GitHub secret service account; the Firebase web config is public by design. |
| 12 | CSRF / SSRF / SQLi / RCE | N/A | — | No custom server, no SQL, no server-side fetch of user URLs, no user-controlled code execution. The Firebase SDKs use bearer tokens (not cookies), so CSRF doesn't apply. |
| 13 | File upload | N/A (MVP) | — | No uploads in the MVP. If added: Storage rules with size and MIME limits per user path. |
| 14 | Session handling | Low | A stolen anonymous session on a shared device | Firebase Auth token refresh plus revocation; speakers can upgrade to Google; sign-out clears the session. A local log export/clear control is provided. |
| 15 | Dependency vulnerabilities | Medium | A compromised transitive dependency | `@speakup/core` has **zero runtime dependencies**; the platform depends only on the `firebase` SDK; CI runs `npm audit --omit=dev --audit-level=high`; lockfile committed. |
| 16 | Availability / abuse of Firestore | Low | Write floods to one doc | Metrics are batched (30 s) and per-user partitioned; rules cap sizes; App Check. |
| 17 | Data-subject rights | Medium | A user can't get their data out, or deletion leaves orphaned links | `AccountService` exports everything as JSON and erases remote-first (local data survives a failed erase, so it's retry-safe), including caregiver mirror docs; typed confirmation required. Unredeemed invites can't be listed by design; they expire in ≤ 24 h and hold only a display name. Covered by rules tests ("account erasure") and unit tests. |

### Residual risks and next steps
- Rules tests run on the emulator (JDK 21): 19/19 pass locally (2026-11-28), and a deliberately broken rule fails the suite. CI runs them on every PR.
- Rules spot-check only the first elements of string lists (the rules language has no loops). Clients validate every element, and document size bounds the rest. Moving to callable Cloud Functions on Blaze would allow full server validation.
- Add Firestore App Check enforcement in the console (manual step; see docs/OPERATIONS.md).
- Not a medical device. Don't make clinical claims without regulatory review.
