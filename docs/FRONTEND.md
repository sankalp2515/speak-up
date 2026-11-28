# Frontend architecture

Two surfaces, one design system (DESIGN.md), one core:

| Surface | Path | Job | Built with |
|---|---|---|---|
| Landing page | `/` (`apps/web/index.html`) | Explain, prove and let a visitor try it in 5 seconds | Static HTML on the design kit + one 4 KB module (demo, race) |
| Speak Up app | `/app/` (`apps/web/app/index.html`) | The product: talk, phrases, log, settings, caregiver console, data rights | React 19 + TypeScript on `@speakup/core` |

## 1. Stack and why

| Concern | Choice | Why (and what we rejected) |
|---|---|---|
| Build | Vite 6, multi-page | Instant dev server, static output for Firebase Hosting CDN, per-page code splitting. Next.js rejected: no server rendering need (the app is private and offline-first; the landing is static HTML). |
| UI | React 19 | `useSyncExternalStore` binds directly to the core `Store` (no glue), mature a11y patterns. The landing page stays framework-free for speed. |
| Language | TypeScript strict | Same contracts as core and adapters (one `SpeakUpError` code list, one `ConversationState`). |
| State | Core `Store` + `useSyncExternalStore`; React state only for view-local UI | All product state already lives in `ConversationController` and services. Redux/Zustand would duplicate it. |
| Routing | 30-line hash router (`app/router.tsx`) | Static hosting with no rewrites needed, deep links work offline from the PWA cache, zero dependencies. |
| Data | Services from the composition root through React context | Realtime Firestore subscriptions already return unsubscribe functions; a fetch cache (React Query) would fight them. |
| Styling | CSS custom properties (tokens from DESIGN.md) + one CSS file per feature | No runtime CSS-in-JS cost; tokens shared with the landing page. |
| Motion | CSS transitions/keyframes + Web Animations API | Every motion is small and functional (chips arriving, press, status); a 40 KB animation library would buy nothing. Everything rests under `prefers-reduced-motion`. |
| Icons | Inline SVG components + real brand icons from the kit | No icon font download, crisp at any size. |

## 2. Folder structure

```
apps/web/
  index.html                 landing (static, design kit)
  app/index.html             the app's HTML entry (mounts src/app/main.tsx)
  src/
    landing/                 landing modules (demo engine, race, page CSS)
    app/
      main.tsx               bootstrap: create services, render <App/>
      App.tsx                providers + shell + routes
      router.tsx             hash router (useRoute, <Link>, navigate)
      services.tsx           ServicesContext, useServices(), useConversation()
      platform/
        createServices.ts    picks the backend: Firebase (env present) or local demo
        local/               demo adapters (IndexedDB repositories, local auth, demo inference)
      ui/                    reusable system: Button, Field, Card, Badge, Sheet, Toast, EmptyState, ErrorState, Spinner, Icon
      features/
        onboarding/          welcome, device check, model download, mic, privacy promise
        talk/                conversation screen (listen, transcript, tiles, initials, draft, speak, scanning)
        phrases/             quick phrases + learned phrases
        log/                 authorship log + export
        settings/            suggestions, privacy, voice, access method
        caregiver/           invite, intake → profile draft → review → save, members
        data/                export everything, erase everything
      styles/app.css         tokens + base + utilities
```

## 3. Component hierarchy

```
<App>
  <ServicesProvider services>            createServices() result (one instance)
    <ToastProvider>
      <Shell>                             top bar (mode badge, device status), bottom/side nav
        <Route "/">            → <TalkScreen>
             <PartnerPanel/>   listen button, live transcript, mic state
             <ReplyGrid/>      streaming tiles, source badge, scanning focus
             <Composer/>       initials, draft editor, Speak
             <PhraseRail/>     top phrases for this turn
        <Route "/welcome">     → <Onboarding> (steps)
        <Route "/phrases">     → <PhrasesScreen>
        <Route "/log">         → <LogScreen>
        <Route "/settings">    → <SettingsScreen>
        <Route "/caregiver">   → <CaregiverScreen> (lazy-loaded)
        <Route "/data">        → <DataScreen>
```

## 4. Reusable UI system
`ui/` exports small, accessible primitives with one look each: `Button` (primary · secondary · ghost · danger; 48 px; press scale 0.97), `IconButton` (44 px, required `label`), `Field` (visible label, hint, error under the field, `aria-describedby`), `Toggle` (`role="switch"`), `Card`, `Badge` (source badges: on-device · cloud · phrase bank · cache · demo), `EmptyState`, `ErrorState` (maps every `SpeakUpError` code to human copy), `Spinner`/`Skeleton`, `Toast` (`aria-live="polite"`), `Sheet` (focus trap, Escape closes).

## 5. Loading, error and empty states
| Where | Loading | Error | Empty |
|---|---|---|---|
| Boot | full-screen wordmark + "Getting ready" | ErrorState with Retry; app still opens in local mode | n/a |
| Model | progress bar from `modelDownloadProgress` | "On-device AI isn't available here" + what will be used instead | n/a |
| Replies | skeleton tiles while `status === 'thinking'` | inline banner per code (`DEVICE_TIMEOUT`, `CLOUD_BUDGET_EXCEEDED`…); phrase bank still answers | "Listen or type what was said" |
| Phrases / log | skeleton rows | inline retry | invitation with one action |
| Caregiver | button spinner while Gemini drafts | `VERSION_CONFLICT`: "Someone else saved first. Review their version." | "Invite a caregiver" |

Never a dead end: every error state names what happens next and offers one action.

## 6. Accessibility (WCAG 2.2 AA)
- Every action reachable by keyboard and by **one switch**: in switch mode Space moves a visible highlight through the regions and tiles at the chosen interval, Enter selects (FE-05).
- Targets 48 px (44 minimum), text 16 px+, 7:1 body contrast, visible 2 px focus ring, `aria-live` for transcript and replies, `role="switch"` toggles, labelled fields, headings in order, skip link, reduced motion respected.
- Nothing is ever spoken without an explicit Speak action (Principle 1).

## 7. Responsive behaviour
Mobile-first. Under 720 px: one column, bottom tab bar, Speak docked above it. 720–1099 px: two columns (partner + replies). 1100 px+: side navigation, three regions. Tiles keep 48 px+ at every width.

## 8. Performance
Budgets: landing JS ≤ 10 KB gz, app initial JS ≤ 120 KB gz, LCP ≤ 2.0 s on 4G, CLS ≤ 0.05, INP ≤ 200 ms. Caregiver console and Firebase SDK load lazily (dynamic import); local demo mode never downloads Firebase. Images are WebP with `srcset`, lazy below the fold; fonts preconnect + `display=swap`; the hero image has `fetchpriority="high"`.

## 9. SEO and sharing
Landing only (the app is `noindex`): title and description, Open Graph + Twitter card, semantic headings, `lang`, canonical once the domain exists, `robots.txt`, fast LCP.

## 10. Deployment
`npm run build -w @speakup/web` → `apps/web/dist` → Firebase Hosting (CDN, security headers in `firebase.json`). PR previews via the GitHub Actions `deploy-preview` job. Rollback: `firebase hosting:rollback` (see docs/LAUNCH-CHECKLIST.md).

## 11. Backends
`createServices()` reads `VITE_FIREBASE_*`. With a config it calls `createSpeakUp()` (Firebase AI Logic hybrid inference, Firestore, Auth, App Check, Remote Config). Without one it builds the same core services on local adapters and shows a **Demo** badge: settings, profile, phrases, invites and metrics live in IndexedDB, recorded on-device replies and the phrase bank answer, speech uses the browser. Same screens, same flows, honest labels.
