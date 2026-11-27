# Brief: #BuildHybridAI 2026 (Google / Firebase, run by Devpost)

Source: firebasehybridaihackathon.devpost.com (overview, /rules, /resources, /details/faqs, /updates, /forum_topics), read 2026-11-26.

## Theme
Build a **Gen AI app with the Firebase AI Logic Hybrid Inference SDK**: prompts run **on-device** when a local model exists and **fall back to the cloud** when it doesn't.
Platforms (pick at least one): **Web/Chrome** (web app or Chrome extension, Gemini Nano 4), **Android** (Gemini Nano 4), **iOS** (Apple Foundation Models). All AI must go through Firebase AI Logic. Don't call other model APIs directly.
Key words judges listen for: *hybrid*, *on-device*, *fallback*, *real problem for a real audience*, *non-obvious*, *complete product experience*, *multi-platform*.
Firebase team's stated wish (FAQ): "Practical apps that use AI for everyday tasks"; "creative, non-obvious use of hybrid inference that solves a real problem for a specific audience". They also want **both** on-device and cloud used, chosen per feature (e.g. sensitive data on-device only).

## Clock
Submissions: Nov 11, 1:30 PM PT → **Mon Nov 30, 2:00 PM PT (fixed, repo commits after that are ignored)**
Judging: Dec 10–16. Winners: ~Dec 21.
Today: Thu Nov 26 (US Thanksgiving). **About 4 days left.** → Mode: **Standard, compressed** (planning budget ≤ ~8h; lock idea today, scope tomorrow morning).
Organisers' own schedule: Fri 11/27 record video, Sat–Sun polish + README + submit. Upload the YouTube video early (processing takes hours).
Quota accounts: Sprint 3 request window closed Wed Nov 25 10 AM PT → **assume free tier only** (text inference free; no image generation / TTS unless already approved).

## Judging rubric (published, equal weights)
Stage 1: pass/fail viability (all requirements met, addresses the challenge).
Stage 2: four criteria, each scored 1–5, averaged. **Ties broken in this order: Tech → Design → Impact → Idea.**

| Criterion | Weight | What a 5/5 looks like here |
|---|---|---|
| Technological Implementation | 25 | Hybrid is load-bearing: a visible, deliberate routing policy (what runs on-device, what goes to cloud, why), graceful offline behaviour, inferenceSource shown, App Check on, Remote Config/Firestore/Auth used for real reasons. Clean repo, AI Logic actually called. |
| Design | 25 | Feels like a shippable product: onboarding, empty states, model-download state, offline state, error states. Not a demo console. |
| Potential Impact | 25 | Judge can name who suffers today, how often, and what it costs them; demo shows that person's job getting done. |
| Quality of the Idea | 25 | Not a summarizer/chatbot/writing helper. The on-device/cloud split itself *is* the insight (privacy, offline, cost, latency). Team shows domain understanding. |
Source of weights: published ("equally weighted criteria").

## Prizes
| Prize | Amount | Note |
|---|---|---|
| Grand | $10,000 + interview + blog | Highest overall across categories. Multi-platform gets "strong consideration". |
| 1st runner up | $7,000 + blog | |
| 2nd runner up | $4,000 | |
| Best iOS / Android / Web | $3,000 each | One submission can win Grand + one "Best of". |
5,449 registered participants. Gallery not yet published.

## Deliverables (all required unless marked)
- Platform selected on the form.
- Text description: how Firebase AI Logic is used, features, value proposition.
- **Public GitHub/GitLab repo**, open-source license visible in About (Apache preferred), full source + run instructions, AI Logic imported and called at runtime.
- **Demo video ≤ 3 min on YouTube, public, English** (or English subtitles), showing it running on the platform.
- Existing app → summary of what was built during the period.
- Strongly encouraged: hosted URL / installable build for judges; Google IDEs (Antigravity, Android Studio); Firebase Agent Skills.
- Never commit App Check debug tokens, service-account keys or .env.
- App must be free to use. English only.

## Open risks found in the forum
- Web track: Chrome may report the on-device model as "v3Nano"; Firebase says that's fine if accessed via AI Logic; may need chrome://flags "Gemma 4 on built-in AI".
- Judges may not have Nano-capable hardware → the cloud fallback must make the app fully demoable anyway, and the video must show the on-device path.
- Free-tier Gemini terms exclude EEA/UK/CH end users and under-18 apps (unanswered thread). Avoid a kids-focused product.

## Team
Unknown: ask the user (people, skills, hours, devices: Android phone with Nano? Mac for iOS?). The user works on Windows → iOS is unlikely.

## Win conditions
1. The hybrid split must be the reason the product works (privacy/offline/cost), shown on screen with a live "on-device ↔ cloud" indicator and an airplane-mode moment in the video.
2. A specific person with a costly, frequent problem, told as a story in the first 20 seconds of the video.
3. Polished, complete flow on one platform, plus a second surface (e.g. Chrome extension + web, or Android + web) sharing Firestore for the Grand Prize "multi-platform" boost.
