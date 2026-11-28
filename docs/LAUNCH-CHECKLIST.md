# Pre-launch checklist (frontend)

Ordered so nothing blocks what comes after it. Each item: how to verify, the tool, the failure it prevents.

| # | Item | Verify it's done | Tool | Prevents |
|---|---|---|---|---|
| 1 | Firebase project + web config in `apps/web/.env.local` | App top bar shows no "Demo" badge; `createServices` logs mode `firebase` | Firebase console, browser devtools | Shipping a demo that never touches the real backend |
| 2 | App Check enforced, debug token registered for judges | AI Logic and Firestore calls succeed in the app and fail with `PERMISSION_DENIED` from a curl without a token | Firebase console → App Check metrics | Quota theft and cost abuse |
| 3 | Security rules deployed and tested | `npm run test:rules` 19/19 green, then `npm run deploy:rules` | Firestore emulator, Firebase CLI | Data leaks between families |
| 4 | Typecheck, lint, unit tests, build | `npm run check && npm run build -w @speakup/web` exit 0 | CI (GitHub Actions) | Broken deploys |
| 5 | Gemini Nano path works end to end | On Chrome with `#gemma4-for-built-in-ai`: Talk → replies badge "On-device", latency ≤ 3 s | Chrome, `chrome://on-device-internals` | Judges never seeing the hybrid feature |
| 6 | Fallback ladder works | Disable the flag: replies come from Cloud (if allowed) or Phrase bank with the right badge; strict-local never shows Cloud | Chrome profile without the flag; iPhone Safari | Dead ends on unsupported devices |
| 7 | Accessibility AA | axe: 0 serious/critical; keyboard-only and switch-mode walkthrough of the Talk flow; screen reader announces replies | axe DevTools, NVDA/VoiceOver | Excluding the very users the product is for |
| 8 | Cross-browser | Chrome (Win/macOS), Edge, Safari macOS/iOS, Firefox: landing renders, app opens, Talk works via typing; demo badge correct | BrowserStack or local devices | Broken first impressions on judges' machines |
| 9 | Responsive | 320, 390, 768, 1024, 1440: no sideways scroll, tiles ≥ 48 px, Speak reachable | Chrome device toolbar, design-kit `check.mjs` | Unusable phone layouts |
| 10 | Load-speed targets | Landing LCP ≤ 2.0 s, CLS ≤ 0.05, INP ≤ 200 ms; app initial JS ≤ 120 KB gz | Lighthouse (mobile), `vite build` report | Visitors leaving before the demo loads |
| 11 | SEO basics | Title, description, OG image, canonical, `robots.txt`, app `noindex`; share preview renders | Lighthouse SEO, opengraph.xyz | Bad link previews on Devpost and social |
| 12 | Analytics (content-free) | Metrics counters increment in `users/{uid}/metrics/{day}` after a session; no text anywhere | Firestore console | Claiming impact without evidence; leaking content |
| 13 | Security headers | `curl -I` shows CSP, HSTS, X-Frame-Options DENY, Permissions-Policy mic=(self) | curl, securityheaders.com | Clickjacking, XSS |
| 14 | Preview deploy | PR preview URL works on a phone and a laptop | Firebase Hosting preview channel | Surprises in production |
| 15 | Production deploy + smoke test | Landing demo answers; app Talk → Speak works; caregiver invite round-trip | Firebase Hosting, two browsers | A broken launch day |
| 16 | Rollback plan rehearsed | `firebase hosting:clone <site>:<previous> <site>:live` or `firebase hosting:rollback`; rules: redeploy previous git tag; Remote Config: restore previous version | Firebase CLI/console | Long outages after a bad release |
| 17 | Kill switches ready | Flip `cloud_fallback_enabled=false` and `suggestions_enabled=false` in Remote Config; app reacts without redeploy | Remote Config console | Runaway cost or a bad model release |
