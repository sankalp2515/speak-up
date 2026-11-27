# #BuildHybridAI 2026: Product Discovery Report
Prepared 2026-11-26. Raw research with sources: `hack/research/` (tech-scout.md, competitor-analyst.md, pain-market.md, scores.json). Brief: `hack/00-brief.md`.

---

## 1. The situation in five lines
- **Deadline: Mon Nov 30, 2:00 PM PT (fixed). About 4 days left, including Thanksgiving.** Quota accounts are closed, so plan on the free tier only.
- Four criteria, **equal weight, 1–5 each**: Technological Implementation, Design, Potential Impact, Quality of the Idea. **Tech breaks ties.**
- Judges "may judge on description, images and video alone". **The 3-minute video and the write-up are the product as far as judging goes.** Cynthia Jiang (Firebase) said the first 30 seconds should name the user, the problem, and how AI Logic makes it work.
- Ankita Saxena (Firebase PM) is the only judge named publicly. The audience is the Firebase product/DevRel team. They care about the SDK being used *well*, about shipping real products, and about business metrics (Karrot: 2.4× more chats started; redBus: 57% longer reviews).
- 5,449 registrants. About 90% of the visible entries are Web/Chrome. **Native Android and iOS entries are nearly absent**, so those $3k prizes are under-contested.

## 2. What the judges are really scoring (decoded)
| Criterion | What a 5 looks like | What a 2 looks like |
|---|---|---|
| Tech | The hybrid split is the reason the product works. There's a clear, per-feature routing policy (what runs on-device, what goes to cloud, why). Graceful offline. App Check on. Remote Config / Firestore / Auth used for real reasons. | One summarize call with PREFER_ON_DEVICE and a badge. |
| Design | Onboarding, model-download state, offline state, error states, a real end-to-end job done. | A debug console with a "mode" dropdown. |
| Impact | A named person, how often it hurts, what it costs. The demo shows that person's job getting done. | "Everyone who reads documents." |
| Idea | Non-obvious. On-device is used for something other than "privacy" or "summarize". The team shows domain knowledge. | Notes summarizer, PII redactor, flashcards, chat-with-page. |

**Table stakes now (in dozens of entries, so no longer differentiators):** an on-device/cloud badge from `inferenceSource`, a "simulate offline" toggle, a table of the four modes, "privacy" as the only reason for on-device.

## 3. Competition: what's crowded and what's open
**Crowded (avoid as the headline idea):**
1. Summarizers / notes / briefs (HybridNote, RingkasanKu, AI Research Desk…)
2. **Privacy PII redactors / "sensitive document" analyzers: 9+ entries** (NanoVault, PrivacyLens, WeKnow, UTL Shield, Clawback, Plainly, Lumen…)
3. Study / quiz / flashcards (GroundEd, Margin)
4. Chat-with-page, writing-helper extensions
5. Generic finance / e-commerce copilots (StockPulse, Bimoda)

**What has won Google's comparable challenges before** (Chrome Built-in AI 2024/25, Gemini Live Agent):
- A **named, constrained audience**: motor disability (Nutshell), AAC users (AAC Board AI), dyslexia (Mochi), hikers with no signal (Trail), surgeons (ORION). **Accessibility won "most helpful" both Chrome years.**
- A **visible reason for hybrid**, usually "**prepare online, serve offline**" (Trail).
- Deployed and polished beats ambitious and broken.

**White space:** native Android/iOS; hands-busy or voice-first use; prepare-online/serve-offline for intermittent-connectivity workers; communication access beyond "reading mode"; multi-platform with policy in Remote Config.

## 4. Technical reality (what limits the idea)
- On-device inputs: **text + one image** (JPEG/PNG on web). **No audio, video or PDF on-device.** iOS on-device is text-only.
- On-device is **single-turn and stateless**. Chat and function calling are cloud-only (Android does *not* auto-fall back for chat; use ONLY_IN_CLOUD).
- Context: about 4k tokens on Android/iOS; keep Android output under 256 tokens. **Design on-device tasks as short, frequent, structured micro-tasks** (classify, extract, suggest 4 options, rewrite one line). The cloud gets long, rare, heavy tasks.
- Structured output works on both sides (one JSON schema).
- Web needs desktop Chrome 139+, a flag, about 22 GB free disk, and a GPU >4 GB VRAM or 16 GB RAM. **Mobile Chrome has no Nano**, so a "web app on a phone" can't run offline AI.
- Android needs a **physical Pixel 9/10/11 or Galaxy S25/S26-class phone**, and the SDK is beta.
- iOS needs a Mac. **Skip it.**
- Free cloud models: `gemini-3.8-flash`, `gemini-3.5-flash-lite`, `gemini-4-hydrogen`. No image generation on the free tier.
- **Judges may not have Nano hardware**, so cloud fallback must make the app fully usable, and the video must show the on-device path on camera.

## 5. Real pains we found (ranked by the pain hunter)
| # | Who | Pain | Evidence (see pain-market.md) | Hybrid fit |
|---|---|---|---|---|
| 1 | Knowledge workers / SMBs pasting into ChatGPT | Data leaks; policy bans | LayerX: 77% paste data into AI; Anagram: 58% admit pasting sensitive data | Strong market, but **crowded hackathon category** |
| 2 | Home / field inspectors | 3+ h report writing; no signal in basements | Inspector forum quotes; Spectora $109/mo, ScribeWare $99/mo | Offline capture on phone, cloud compile |
| 3 | Therapists | Notes are the #1 burnout driver; clients refuse recording | Tebra survey; Reddit threads; tools $15–39/mo | Privacy strong, market crowded |
| 4 | Parents of teens | AI-chat safety | Pew: 64% of teens use chatbots | Platform limits; under-18 terms risk |
| 5 | Lawyers / HR | Client confidentiality | ABA Formal Opinion 512 | Same engine as #1 |

Why now: Prompt API stable in Chrome; Nano 4 on flagship Android; India DPDP Rules 2025; EU AI Act Art. 50 from Aug 2026; AI gross margins of 40–70% push work onto free on-device compute.

## 6. Ideas scored against the rubric
Weights: the 4 judged criteria at 20 each (80%), plus Feasibility 8, Demo-ability 4, Market potential 8. Scored by `score.py`.

| Rank | Concept | Score /100 |
|---|---|---|
| 1 | **D. "Speak Up": voice-access AAC with instant on-device replies + caregiver cloud** | **82.4** |
| 2 | **A. "FieldNote": offline Android inspection capture + web report builder** | **81.6** |
| 3 | B. Paste Guard (PII-safe AI paste extension) | 75.2 |
| 4 | G. CareCircle (family caregiver log + doctor-visit brief) | 74.4 |
| 5 | C. Therapist no-recording note scribe | 73.6 |
| 6 | E. ASHA health-worker visit assistant (Android) | 72.8 |
| 7 | F. Hybrid tabletop game master | 68.0 |

D and A are a statistical tie. **The decisive factor is hardware: does anyone on the team own a Nano-capable Android phone?**

### Finalist D: "Speak Up" (working name): conversation-speed AAC
- **User:** non-speaking or speech-impaired adults (ALS/MND, post-stroke aphasia, cerebral palsy, autism), and the speech-language pathologists (SLPs) and family who set up their devices.
- **Pain:** AAC users typically communicate at roughly 10–15 words per minute, against about 150 for speech *(commonly cited figure; verify a primary source before it goes on a slide)*. By the time a reply is typed, the conversation has moved on. Existing AAC apps are grid-and-symbol based and cost hundreds of dollars (Proloquo2Go is about $250).
- **The hybrid split carries the whole product:**
  - *On-device (every interaction, latency-critical, intimate):* the partner's question is transcribed, and Nano instantly proposes 4 reply tiles in the user's voice and style. A tap speaks it via the browser's speech synthesis. A **photo of the scene** (menu, pharmacy counter, doctor's chart) produces context phrases on-device. This works offline in a hospital basement or on a bus, and it's free per keystroke, which matters at hundreds of inferences a day.
  - *Cloud (rare, heavy):* an SLP/caregiver web console builds a personal vocabulary and "about me" profile from a long intake, prepares topic packs before an appointment ("prepare online, serve offline"), and handles translation. Firestore syncs the phrase bank across the user's tablet/laptop and the caregiver's phone. Remote Config tunes prompts per user.
- **Wow moment:** partner asks "What would you like for dinner?", 4 personalised replies appear in under a second, the user taps and it speaks. Then Wi-Fi goes off and it still works.
- **Why it beats 2025's AAC Board AI:** that was proofread/rephrase. This is *reply prediction from live context* (partner speech + scene image) plus a caregiver loop. It's a different job.
- **Risks:** speech-to-text isn't an AI Logic on-device input, so use Chrome's Web Speech API with local processing where available, and say so honestly. Accessibility claims need care and a real user quote. The market is meaningful but niche; go to market through SLPs and clinics.
- **Platform:** desktop Chrome web app works for the build. A Chrome-on-laptop AAC story is weaker than tablet, so pitch "web first, Android next".

### Finalist A: "FieldNote": inspection reports that write themselves
- **User:** home inspectors (about 25k in the US, secondary source), later insurance adjusters, property managers, facility technicians.
- **Pain:** 3+ hours of report writing per inspection, done at night. No signal in crawlspaces and basements. Current tools are $50–109/mo form-fillers.
- **Hybrid split:**
  - *On-device (Android, offline, per photo):* snap a defect, and Nano turns photo + 3 typed words into a structured finding (system, location, severity, standard narrative line) right there in the basement.
  - *Cloud (web office, once per job):* Gemini compiles all findings into a client-ready report with an executive summary and repair priorities. Firestore syncs phone to web. Auth handles the inspector account. Remote Config holds the narrative library and severity rules per state.
- **Wow:** airplane mode on, 6 photos become 6 professional findings, then the phone reconnects and the full report appears on the web dashboard.
- **Why it wins on paper:** a genuine **multi-platform** story (field = Android, office = web) that isn't contrived, for the **under-contested Android prize**, plus the Grand Prize "multi-platform" boost and clear SaaS pricing anchors.
- **Risks:** needs a supported Android phone, and two clients in 4 days is tight. Rounds (equipment inspection) is a similar entry, so we'd differentiate on the residential report and the client deliverable.

### Why not Paste Guard (the strongest *market*)?
It is the best business on the list, but it's the most crowded hackathon category (9+ near-identical entries), so Quality of the Idea scores about 2/5. **Verdict: don't enter with it.** Keep it as a post-hackathon product option. The same local-redaction engine could become a second product line.

## 7. Recommendation
- **If someone has a Pixel 9+ / Galaxy S25+ and an Android developer → build A (FieldNote)**, Android capture + web dashboard. Best shot at the Grand Prize + Best Android, and the clearest SaaS.
- **Otherwise → build D (Speak Up)** on Chrome web. Strongest Impact + Idea story, feasible on Windows in 4 days, and it targets Best Web/Chrome.

Either way: on-device for short, frequent, latency- or offline-critical micro-tasks; cloud for long, rare, heavy tasks; Firestore + Auth + Remote Config + App Check used for real reasons. Show the reason for each split on screen.

## 8. Gate 4 (idea choice): pending your decision
- **Evidence:** the rubric decode, the crowding map (competitor-analyst.md), the sourced pains (pain-market.md), and the weighted scores.
- **Weakest point:** D's market is niche and needs a credible accessibility voice. A's feasibility depends on owning the hardware.
- **Needed from you:** team size and skills, the devices you own (especially a Nano-capable Android phone), and which finalist you want. Then we lock the MVP scope (Stage 6) and the demo script.
