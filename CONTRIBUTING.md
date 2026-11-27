# Contributing

## Workflow
1. Branch from `main`: `feat/<topic>`, `fix/<topic>`.
2. `npm run check` (typecheck, lint, tests with coverage thresholds) must pass; touch rules → `npm run test:rules`; touch a hot path → `npm run bench`.
3. Open a PR; CI runs typecheck, unit tests, rules tests on the emulator, `npm audit`, and a Hosting preview.
4. Conventional commits (`feat:`, `fix:`, `docs:`, `test:`, `refactor:`, `chore:`).

## Architecture rules (enforced by ESLint in `eslint.config.js` and `packages/core/test/architecture.test.ts`)
- `@speakup/core` has **zero runtime dependencies** and must not import Firebase, platform code or browser globals.
- New external capabilities = a **port** in `core/src/ports` + an **adapter** in `platform-web`.
- **Conversation content never leaves the device.** No repository port may accept utterances/transcripts.
- Firestore document shapes are the API contract: change `repositories.ts`, `firestore.rules`, the rules tests and `docs/ARCHITECTURE.md §6` together.
- Remote Config keys: update `remoteconfig.template.json` **and** `DEFAULT_CONFIG` (a test checks they match).

## Code style
TypeScript strict, `noUncheckedIndexedAccess`. Typed errors (`SpeakUpError`) at boundaries; never surface raw errors to users. Prefer pure functions and small classes with injected ports (testable with fakes).
