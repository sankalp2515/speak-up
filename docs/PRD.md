# Speak Up: Product Requirements Document

| | |
|---|---|
| **Product** | Speak Up: conversation-speed communication for people who can't speak |
| **Owner** | Product (solo founder) |
| **Status** | v1.0 approved for MVP build, 2026-11-27 |
| **Target** | #BuildHybridAI 2026 (Web/Chrome track; deadline 2026-11-30 14:00 PT), then a clinic pilot |
| **Evidence base** | `hack/research/*.md`, `hack/SPEED-TEST.md`, `hack/SPEAKUP-VALIDATION.md` |

---

## 1. Problem

### 1.1 The person
**Sam, 58, retired teacher, diagnosed with ALS 14 months ago.** He can still type slowly with one hand and an adapted keyboard. His speech is mostly gone. His wife Priya is his main conversation partner and caregiver. A speech-language pathologist (SLP) sees him monthly at the ALS clinic. His insurance-funded speech device is months away, so today he types into a free text-to-speech app on his laptop.

### 1.2 The pain (sourced)
| Pain | Evidence |
|---|---|
| **Conversations move faster than he can type.** AAC users communicate at under 10 words per minute; speech runs at 150–200. A 5-word reply takes Sam 30 seconds or more, and by then the topic has moved on. | Trnka et al., ACL 2007; Valencia et al., CHI 2023 (3–20 vs 100–140 wpm) |
| **It's common and permanent.** 80–95% of people with ALS lose functional speech. There are 2M+ AAC users in the US. | PMC3096454; ASHA |
| **Dedicated devices are expensive and slow to arrive.** They cost $6,000–9,000, Medicare requires an SLP evaluation, and general tablets aren't covered. | CMS SGD compliance guidance |
| **Users won't send intimate conversations to the cloud.** Privacy fears push toward on-device processing. | CHI 2023 AAC study (aac-validation.md) |
| **The best-known fix exists only in research.** Using the partner's last turn as context saved 57% of motor actions in simulation (Google SpeakFaster). No shipping product does it. | PMC11530652 |

### 1.3 Problem statement
> **Adults with ALS who can no longer speak** struggle to **take part in live conversation** because **typing a reply takes 30+ seconds while the conversation moves on**, which leaves them **excluded from decisions about their own care and life**. Today they **type into generic text-to-speech apps or wait months for a $6–9k device**. That fails because **nothing uses what the other person just said to predict a reply, and the AI tools that could send private conversations to the cloud**.

### 1.4 Why now
- Gemini Nano 4 runs **in the browser** on ordinary Windows laptops through Chrome built-in AI. Firebase AI Logic gives one SDK for on-device and cloud. Our speed test measured on-device suggestions in **about 2.3 s on a 2019 GTX 1660 Ti laptop**, with zero inference cost.
- Chrome ships on-device speech recognition (`processLocally`), so the whole conversation loop can stay on the device.
- AI gross margins (40–70%) punish cloud-per-keystroke designs. Running on-device makes the per-reply cost zero.

---

## 2. Solution

**Speak Up listens to the conversation partner and offers 3–4 replies in the user's own voice in about 2 seconds, privately and offline. The user picks, edits or types, and Speak Up speaks it.** A caregiver or SLP uses the cloud side to teach Speak Up who the user is (family names, interests, humour, how they talk) and to prepare topic packs before appointments.

### 2.1 Product principles
1. **The user steers, the model drafts.** Nothing is spoken without the user's choice. Every suggestion is editable. A local log records whether each line was typed, edited or suggested. Suggestions can be switched off.
2. **Conversations never leave the device.** Partner speech, suggestions and the spoken log stay in the browser. Only consented profile data (written by a caregiver or SLP) syncs to the cloud.
3. **Never a dead end.** The fallback order is on-device AI, then cloud AI (if allowed and online), then a ranked personal phrase bank, then the keyboard. The user always has something to say.
4. **Hybrid by design, not by decoration.** Each task runs where it belongs (see §6).

### 2.2 Why the hybrid split is essential (Quality of the Idea)
| Task | Frequency | Data sensitivity | Latency need | Where it runs |
|---|---|---|---|---|
| Reply suggestions from the partner's turn | Hundreds per day | Intimate conversation | Conversational (~2 s) | **On-device** (cloud fallback only if the user allows it) |
| Initials → sentence expansion | Hundreds per day | Intimate | Conversational | **On-device** |
| Building the style profile from a long intake | A few times per month | Consented, caregiver-entered | Minutes are fine | **Cloud** (long context, higher quality) |
| Topic pack before an appointment | Weekly | Consented | Minutes are fine | **Cloud**, prepared online and used offline |
| Device without Nano (iPhone, older laptop) | n/a | n/a | n/a | **Cloud fallback**, made visible |

---

## 3. Users and personas
| Persona | Role | Primary jobs |
|---|---|---|
| **Speaker** (Sam): primary | Person with ALS; text-literate, cognitively intact; keyboard, switch or eye-gaze access | Reply quickly in his own words; stay private; work offline |
| **Partner** (Priya) | Talks with Sam; no account needed | Be understood without waiting; see that Sam chose the words |
| **Caregiver / SLP**: secondary user | Sets up and tunes Speak Up | Teach the profile; prepare topic packs; see adoption metrics (never content) |

**Out of scope for v1:** children and symbol-based (pictogram) AAC, aphasia (language impairment), ICU/institutional deployments, eye-tracking hardware integration beyond what the OS provides.

---

## 4. Goals, metrics and guardrails

### 4.1 Hackathon goals (by 2026-11-30)
- Score 4+ on all four criteria: Tech, Design, Impact, Idea.
- Prove on camera: (1) on-device reply in about 2 s with the source shown; (2) works with Wi-Fi off; (3) the same app on iPhone falls back to cloud; (4) a measured speed-up compared with letter-by-letter typing.

### 4.2 Product metrics
| Type | Metric | Target (pilot) |
|---|---|---|
| **North star** | **Conversational turns per day spoken via Speak Up** | +50% vs the baseline typing app |
| Speed | Median seconds from partner turn end to the speaker's reply spoken | ≤ 8 s (baseline ≥ 30 s) |
| Effort | Selections (taps or switch actions) per reply | −50% vs letter-by-letter |
| Quality | Suggestion acceptance rate (accepted or edited / shown) | ≥ 40% |
| Performance | p50 / p95 on-device suggestion latency | ≤ 2.5 s / ≤ 4 s |
| Hybrid health | Share of suggestions served on-device on capable hardware | ≥ 95% |
| **Guardrail** | Utterances spoken without explicit user selection | **0, always** |
| **Guardrail** | Conversation content written to any server | **0 bytes** (verified by Firestore rules and tests) |
| Guardrail | Cloud inference cost per active user per month | < $0.05 |

---

## 5. Scope

### 5.1 MVP (hackathon, P0: must ship)
| ID | Requirement |
|---|---|
| F1 | **Listen:** a push-to-listen mic button. On-device speech recognition when available, cloud browser recognition otherwise. Live transcript of the partner's turn. A visible mic state whenever listening. |
| F2 | **Suggest:** 3–4 replies (configurable) generated on-device from the partner's turn plus the compact style profile, streamed into tiles. Speculative start after a ~600 ms pause in partner speech. Stale requests cancelled. |
| F3 | **Steer with initials:** typing first letters (e.g. "t b n g") turns suggestions into expansions of those letters. |
| F4 | **Choose, edit, speak:** select a tile, optionally edit, then speak via local text-to-speech. Typed free text is always available. Never auto-speak. |
| F5 | **Authorship log:** a local-only log of spoken lines tagged `typed` / `edited` / `suggested`, with time and inference source. |
| F6 | **Fallback ladder:** on-device → cloud (only if `allowCloud`, online and permitted) → ranked phrase bank → keyboard, with a visible source badge. |
| F7 | **Profile:** a caregiver enters an intake. The cloud model distils it into a compact style profile (≤ 600 chars plus people, interests and phrases), which syncs to the speaker's device and is cached offline. |
| F8 | **Phrase bank:** personal quick phrases (pinned, by category), ranked locally, synced. |
| F9 | **Caregiver linking:** the speaker creates a one-time invite code. The caregiver signs in with Google and redeems it. Role-based access is enforced by security rules. |
| F10 | **Offline:** an installable PWA. The core loop (listen → suggest → speak) works with no network on capable hardware. |
| F11 | **Settings:** suggestions on/off, strict-local mode (never use cloud for conversation), reply count, voice and rate, access method (pointer or single-switch scanning on Space/Enter). |
| F12 | **Metrics:** content-free daily counters (turns, shown, accepted, edited, typed, latency by source, selections), visible to the speaker and linked caregivers. |
| F13 | **Remote Config kill switches:** suggestions, cloud fallback, prompt version, reply count, timeouts, cloud model name. |
| F14 | **Security:** App Check enforced; Auth (anonymous speaker, upgradable to Google; Google for caregivers); least-privilege Firestore rules with schema validation. |

### 5.2 P1 (stretch for the hackathon, else next)
Topic packs (F15), a speed-trial mode that measures the scripted conversation against a letter-by-letter baseline (F16, which strongly supports the demo), anonymous-to-Google account upgrade (F17), learned phrases from frequently spoken lines, kept local (F18).

### 5.3 Won't (v1)
Voice cloning or cloud TTS; webcam eye tracking; Android or iOS native apps; syncing transcripts to the cloud; medical claims; children's mode; multi-language beyond English (the architecture is ready for it).

### 5.4 Roadmap (post-hackathon)
| Phase | Timeframe | Scope |
|---|---|---|
| Pilot | Q1 2027 | 5–10 ALS caregivers and 3–5 SLPs; interview → measure north star; find out why Cognixion retired Speakprose |
| Platform | Q2 2027 | Android native (Gemini Nano 4, same Firebase backend), iOS (Apple Foundation Models), Grid 3 / TD Snap integration SDK |
| Business | Q2–Q3 2027 | Clinic licence (SLP dashboard), Medicare E2511 software-code research, a Chromebook kiosk SKU |

---

## 6. Non-functional requirements
| Area | Requirement |
|---|---|
| Latency | On-device suggestion p50 ≤ 2.5 s, p95 ≤ 4 s; first tile visible ≤ 2.5 s; UI input → visual response < 100 ms |
| Availability | The core loop needs no network. Cloud features degrade gracefully. The hosting SLA is inherited from Firebase. |
| Privacy | Conversation content stays local (IndexedDB). Profile data is encrypted at rest (Google-managed). No analytics on content. Data export and delete on request. |
| Security | App Check on all Firebase calls; Firestore rules deny by default; per-user AI Logic rate limits; no secrets in the client bundle beyond public Firebase config. |
| Accessibility | WCAG 2.2 AA; full keyboard and single-switch operation; touch targets ≥ 64 px for motor-impaired users; respects reduced-motion; screen-reader labels. |
| Scalability | Serverless (Firebase). Per-user data partitioning. No server compute in the hot path. Cloud AI only for rare tasks, so cost grows with caregivers, not with conversations. |
| Cost | Free-tier compatible (Spark plan). The marginal cost of a conversation is $0. |
| Observability | Content-free telemetry of inference source, latency, fallback reasons and errors; Remote Config for live tuning. |
| Compliance posture | Not a medical device claim (communication aid). HIPAA-ready architecture: content never leaves the device. Not marketed to under-18s (Gemini terms). |

---

## 7. Key user flows

**Flow A: conversational reply (core loop)**
1. Priya asks: "Do you want tea or coffee?"
2. Sam taps **Listen**, or listening is already on. The transcript streams in.
3. Priya pauses for ~600 ms. Speak Up starts generating on-device.
4. Tiles fill in: "Coffee, always." / "Strong black coffee." / "Just the usual." The badge reads **On-device · 2.1 s**.
5. Sam presses tile 1, or switch-scans to it. It's spoken aloud and logged as `suggested`.
6. Alternative paths: Sam types "b c p" and the tiles become expansions. Sam edits a tile and it's logged as `edited`. Sam types freely and it's logged as `typed`.

**Flow B: offline**
Wi-Fi is off. The same flow works on-device, and the badge still reads On-device. The cloud is unavailable, so profile edits queue locally and sync later.

**Flow C: iPhone / no-Nano device**
The same URL opens. The badge reads **Cloud** (only if Sam allowed cloud). Strict-local mode switches to the phrase bank and keyboard instead.

**Flow D: caregiver setup**
1. Sam taps **Invite caregiver** and gets a 6-character code (valid 24 h, single use).
2. Priya opens the console, signs in with Google and enters the code. She's now linked as a caregiver.
3. Priya writes an intake: family, interests, humour, phrases Sam uses.
4. **Build profile** sends it to cloud Gemini and returns a compact profile. Priya reviews and saves it, and it syncs to Sam's device.

---

## 8. Risks and mitigations
| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| On-device latency over 2.5 s | Medium | High | Speculative start on pause, streaming tiles, warm-up on load, prompt compaction, LRU cache; measured in the speed test |
| Authorship / ethics ("AI puts words in mouths") | High (judges will ask) | High | Principle 1, authorship log, initials steering, suggestions-off switch |
| Judges' hardware has no Nano | High | Medium | Cloud fallback, phrase bank, and a video that shows the on-device path explicitly |
| Free-tier quota exhaustion during judging | Medium | Medium | Core loop is on-device; cloud only for rare tasks; per-user rate limits; Remote Config kill switch |
| Speech recognition not local on some OS | Medium | Low | Detect with `available()`; online recognition fallback; typed input always present |
| Regulatory (FDA Class II speech-generating devices) | Low for v1 | High later | Position as a communication aid; get counsel before clinical claims |
| Niche market (about 26k US ALS users) | — | Business | Expansion path: laryngectomy, MND globally, OEM licensing to AAC vendors (Dynavox Group SEK 2.5B revenue) |

---

## 9. Business case (summary)
- **Who pays:** families first (freemium; Pro at about $10/mo, set against $250 for Proloquo2Go), then clinic licences for SLP dashboards, then OEM licences of the suggestion engine to Windows AAC vendors.
- **Unit economics:** inference is on-device, so a conversation costs $0. Cloud is used only for profile builds (about 5 calls per user per month, which fits the free tier). Gross margin is above 90% at scale.
- **Market:** beachhead about 26k US people with ALS who lose speech (about $3M ARR at 100% penetration at $120/yr). The 2M+ US AAC users and the OEM channel are the real expansion. The incumbent Dynavox Group reported SEK 2,467M in 2025 net sales.
- **Moat:** a privacy-first architecture (content never leaves the device) and an engine that uses partner context. Incumbents' grid UIs and cloud-based AI tools can't easily copy that.

## 10. Launch checklist (hackathon)
Hosted URL · public GitHub repo with an Apache-2.0 licence · README (setup, architecture, hybrid table, Gemma 4 flag instructions) · 3-minute YouTube video showing on-device, offline and the iPhone fallback · Devpost text (how AI Logic is used, features, value proposition) · App Check debug-token instructions for judges · no secrets committed.
