# Judge panel red team: Speak Up, Paste Guard, CareCircle

Date: 2026-11-26. Mode: red-team.
Panel:
- **T**: technical judge (Firebase / Chrome built-in AI engineer).
- **P**: product and business judge.
- **D**: domain judge (AAC, assistive tech and accessibility).

Inputs: 00-brief.md, 04-ideas.md, research/aac-validation.md, research/speakup-tech.md, research/competitor-analyst.md, research/pain-market.md.

Scoring basis: what one person can realistically show in about 3.5 days on Web/Chrome, on a Windows laptop with a GTX 1660 Ti and an iPhone, judged from the description and a 3-minute video. These are not scores for the full vision. The four criteria have equal weight. The total is the mean of the four criterion averages. Tie-break order is Tech, then Design, then Impact, then Idea.

---

## Scoreboard

| Concept | Tech | Design | Impact | Idea | **Total /5** | Rank |
|---|---|---|---|---|---|---|
| Speak Up | 3.67 | 3.33 | 4.00 | 3.67 | **3.67** | 1 |
| CareCircle | 3.00 | 3.33 | 3.33 | 2.67 | **3.08** | 2 |
| Paste Guard | 3.67 | 3.33 | 3.00 | 2.00 | **3.00** | 3 |

Paste Guard and CareCircle are within noise of each other. Paste Guard has the higher Tech score but the lower total. Neither is close to Speak Up.

---

## Concept 1: Speak Up (conversation-speed AAC for adults with ALS/MND)

### 1. Scores

| Criterion | T | P | D | Avg |
|---|---|---|---|---|
| Tech | 4. On-device STT (`processLocally`), Nano streaming JSON and local TTS give a real loop with Wi-Fi off, and the cloud profile build is a genuine "prepare online, serve offline" split. Two things pull it down: total latency on a 1660 Ti is estimated at 1.5 to 2.3 s and has not been measured, and it is unknown whether the Firebase wrapper reuses a warm session. | 4. The split is easy to explain in one sentence and visibly load-bearing. | 3. Nothing shows the suggestions are good. There is no measurement, no noisy-room ASR test, and no eye-gaze or switch hardware, so "works for ALS" is asserted, not shown. | **3.67** |
| Design | 4, but only if the app has model-download, speech-pack and offline states. Most solo builds skip them. | 3. The likely result is a chip grid on a laptop operated by an able-bodied builder with a mouse, which reads as a demo. | 3. AAC design means access methods: dwell, switch scanning, large targets, fatigue. Without one on screen, the design ignores the actual user. | **3.33** |
| Impact | 4. The rate gap is well sourced: 8 to 10 wpm against 150 to 200 wpm (Trnka 2007; SpeakFaster). | 4. The pain is severe, but the US ALS market is about 26k people and roughly $150k to $300k a year at realistic penetration. Judges will reward the pain anyway. | 4. Severe, frequent pain, and 80 to 95% of people with ALS lose functional speech. | **4.00** |
| Idea | 4. Using the partner's turn as on-device context is non-obvious for this hackathon, and almost no 2026 entries do communication access. | 4. Clear and specific, and not a summarizer. | 3. The idea exists in research (SpeakFaster, Valencia et al. CHI 2023, KWickChat). AAC Board AI won "Most helpful" in 2025. Free-form reply chips are not the mechanism SpeakFaster validated; it validated abbreviation expansion. | **3.67** |

**Weighted total: 3.67 / 5**

### 2. Toughest question per judge
- **T:** "Turn Wi-Fi off and show me `inferenceSource: ON_DEVICE` with the measured milliseconds. Is that call going through Firebase AI Logic, or did you drop to raw `LanguageModel` for speed?" Bypassing Firebase breaks the rule that all AI must go through Firebase AI Logic. speakup-tech.md §2, tip 8, suggests exactly that fallback. Do not take it.
- **P:** "Cognixion, a funded company, just retired its LLM AAC app, and Medicare pays for dedicated devices. Who pays you, and why would you survive where they didn't?"
- **D:** "Has one AAC user or SLP used this? CHI 2023 users said they fear sounding robotic and everyone sounding alike. When I tap a chip, whose words are those?"

### 3. Most likely reason it loses
The video shows the builder clicking AI reply chips on a laptop with a 2-second wait. There is no access method, no metric and no real user. Judges file it as "AAC Board AI plus reply suggestions", and the cloud half (the caregiver console) looks bolted on. Impact holds up, but Design and Idea slide to 3, which puts it in the pack.

### 4. The one change that raises the score most
**Show a measured, on-camera speed-up using a real access method.** Run single-switch scanning (spacebar as the switch) or dwell-click over the chips and keyboard. Run the same scripted 5-turn conversation twice, once spelled letter by letter and once with Speak Up. The app counts selections and seconds per turn and shows the result: "X selections becomes Y, measured, offline." This lifts Tech (evidence), Design (real AAC input), Impact (a number that echoes SpeakFaster's 57% motor-action saving) and Idea (it reads as domain understanding, not a chip demo) all at once. Expected gain is +0.3 to +0.5.

### 5. Speak Up deep dive

#### (a) The three premises and whether the evidence holds

| # | Premise | Evidence | Holds? |
|---|---|---|---|
| P1 | AAC users will accept and benefit from AI-suggested whole replies. | Valencia et al. CHI 2023 (n=12): users want suggestions in their own style, with edit and delete. SpeakFaster: 61% faster in the scripted phase for **one** ALS eye-gaze user, and the unscripted result was not significant (p=0.43). The 57% motor saving was an **offline simulation** of **abbreviation expansion**, not reply chips. SLP concerns about facilitated-communication drift come from a sample of 3 SLPs plus 1 interview. | **Partial.** Suggestions with edit control are wanted. Free-form reply chips specifically are not validated. Fix: let the user type 1 to 3 initials or a first word and condition the replies on it. That is SpeakFaster's validated mechanism, costs one prompt field, and also defuses the authorship problem. |
| P2 | On-device inference is fast enough and runs on the hardware users actually have. | Latency is an estimate only (1.5 to 2.3 s total, first chip within about 0.5 s if streamed), never measured on a 1660 Ti. Nano is desktop-only: no phones and no most-tablets. Whether Tobii I-Series or Windows eye-gaze devices meet the GPU rule is **unverified**. Windows 11 Eye Control exists, but the claim is unverified in the files. | **Weak and conditional.** It holds for the demo laptop. It is unproven for the real install base. Say so on stage: "on-device where the hardware allows, cloud fallback everywhere else." |
| P3 | The hybrid split is necessary, not decoration (privacy and offline on-device, heavy preparation in cloud). | CHI users asked explicitly for local processing and the ability to stop the system listening. Intimate conversations make a strong privacy reason. A long intake does not fit Nano's context, so cloud profile building is justified. Trail won Best Hybrid 2025 on the same pattern. | **Holds for judges**, provided the cloud half does visible work (long intake in, about 200-token profile and topic pack out) and transcripts never leave the device. |

The unlisted premise that matters for the real market: someone pays. **Does not hold** today. Speakprose has been retired, funding runs through devices, and web billing under E2511 is unverified. This matters for (e), not for winning the hackathon.

#### (b) Minimum demo path that earns 4+ on every criterion
1. **Readiness onboarding (Design):** one screen that checks Nano availability, the offline speech pack (with an "install" button that calls `SpeechRecognition.install` on click), and a local voice (`localService === true`). Each has a real state: ready, downloading or unavailable, and unavailable leads to cloud mode.
2. **Caregiver prepares on the iPhone (Tech, cloud):** paste a long "about me" (family names, humour, topics). Gemini cloud (`ONLY_IN_CLOUD`, low thinking) returns a compact style profile plus one topic pack ("clinic visit"). The badge reads IN_CLOUD. Firestore syncs it and the laptop shows it arrive.
3. **Wi-Fi off on camera, laptop (Tech, Impact):** the partner says "Do you want tea or coffee?" The local transcript appears. Four replies stream in with the ON_DEVICE badge and the measured milliseconds. The user optionally types an initial to steer, selects by switch scan or dwell, the reply is spoken by the local voice, and the log marks it as suggested, edited or typed.
4. **The metric (Impact, Idea):** the 5-turn scripted comparison from §4, with app-counted selections and seconds.
5. **Fallback shot (Tech):** the same app on the iPhone produces replies IN_CLOUD (one 5-second clip).
6. **Plumbing that is actually used (Tech):** Auth with separate user and caregiver roles. Remote Config for prompt version, reply count and model name, with in-app defaults for offline. App Check initialised lazily, only for cloud calls. Firestore offline persistence for the profile.
7. **Video spine:** 0 to 20 s, the person and the 8-vs-150 wpm gap. 20 to 40 s, the one-line hybrid policy. Then steps 3, 4, 2 and 5. Close on the measured number. Include a routing table in the README.

Day-1 kill gate: run the day-1 script in speakup-tech.md. If the Firebase hybrid path gives more than about 3 s total and cannot stream, cut the reply count to 3 and the output to 4 words or fewer before considering anything else. Never bypass Firebase.

#### (c) Explicitly do NOT build
- The scene photo / menu feature. It is a second idea and costs a day.
- Webcam eye tracking. Nutshell did head tracking and it is a project of its own. Switch scanning and dwell are enough.
- Cloud TTS, voice banking or voice cloning.
- Audio through Firebase or the raw Prompt API audio path.
- A Chrome extension second surface, an Android build, multilingual support.
- An SLP dashboard beyond the profile builder. No billing, no analytics.
- Cloud sync of conversation transcripts, which contradicts the privacy story.
- Auto-speak in any form, a symbol board, or a children's mode (free-tier under-18 terms risk).
- A four-modes "router lab" screen. It is table stakes and wastes screen time.

#### (d) Handling authorship and ethics on stage
- Say it before the judges ask, in one line: "The user steers, the model drafts. Nothing is spoken until the user chooses it, and they can edit every word."
- Show it, don't argue it: never auto-speak; initials steer the drafts; edit before speaking; a provenance log of typed, edited and suggested messages that belongs to the user; and a suggestions on/off switch the user or SLP controls (SLPs say AI should not be on by default).
- Ground it: "CHI 2023 AAC users asked for suggestions in their own style with edit control, and for local processing. That is the spec we built to."
- Partner consent: listening runs only while a button is held or toggled, with a visible mic indicator. Transcripts are never stored or synced.
- Do not claim "speaks for you", "restores voice" or any medical benefit. Position it as a communication-rate tool, not a medical device. FDA and E2511 status are unverified.
- Do not claim validation with people with ALS. If there is no user contact by Sunday, say "built from published AAC user research; next step: clinic pilot."

#### (e) Beachhead: should it be repositioned?

| Option | For judges | Real market | Verdict |
|---|---|---|---|
| ALS/MND, early to mid stage | Strongest story and the best-sourced gap. SpeakFaster gives credibility. | Tiny (about 26k US). Late stage moves to dedicated eye-gaze devices that may not run Nano. Funding goes to devices. | **Keep as the named story user.** |
| Laryngectomy | Weaker: people with intact hands type at normal speed, so the gap is small (assumption in aac-validation.md). They are mobile, and phones have no Nano. | About 12k laryngeal cancer cases a year. The laryngectomy share is unverified. | Do not lead with it. |
| ICU / post-op voice rest | Vivid, but patients are often sedated and use bedside tablets with no Nano. It needs nurse workflow. | Institutional sale and slow. Strong need (53.9% of ventilated patients could communicate). | Mention as future only. |
| "Anyone who can't speak but can read" | Vague. Judges punish it (Impact rubric: "Everyone who..." scores 2). | Larger but undefined. | No. |

**Recommendation:** keep ALS/MND as the story, sharpened to **"early-stage ALS on the laptop they already own, during the months before a funded device arrives."** That timing is an assumption: the files contain only one anecdote of a funding letter unanswered for two years. Verify it or soften it. It explains why a free web app on a laptop makes sense. For real-market viability, say plainly that the durable route is the **engine licensed into Windows AAC software** (Grid 3 and TD Snap both run on Windows, and the incumbents avoid generative AI), not a consumer subscription. Tell judges the market is a niche wedge, then "same engine for any literate AAC user."

---

## Concept 2: Paste Guard (local PII redaction before AI chat)

### 1. Scores

| Criterion | T | P | D | Avg |
|---|---|---|---|---|
| Tech | 4. Clean split: `ONLY_ON_DEVICE` redaction, then a sanitized cloud call, then local re-hydration. Very feasible in 3.5 days. | 4. Solid and easy to demo. | 3. Nano as a PII detector has no recall number. A 2 to 4B model missing one IBAN defeats the whole premise. Regex plus Nano is needed, and then the model's share of the work shrinks. | **3.67** |
| Design | 4. The extension UX (highlight spans, approve, send) can be tidy. | 3. Looks like NanoVault and every DLP popup. | 3. No accessibility consideration, and generic. | **3.33** |
| Impact | 3. Real, but the hackathon demo shows no named person. | 4. The best-sourced market: LayerX 77%, 22% of pastes contain PII. | 2. The buyer is the security team, not the user. Low personal stakes. | **3.00** |
| Idea | 2. 9+ redactor entries are visible already (NanoVault, PrivacyLens, WeKnow, UTL Shield, Zenith, Clawback, Plainly, Held Choice, Lumen). | 2. "Privacy as the reason for on-device" is now the default framing. | 2. Seen it. | **2.00** |

**Weighted total: 3.00 / 5**

### 2. Toughest questions
- **T:** "What is Nano's recall on a labelled set of 100 pastes, and why should I trust it over regex plus a NER model?"
- **P:** "Nightfall, Harmonic and Purview sell to the CISO. The employee who pastes has every reason not to install a speed bump. Who installs this?"
- **D:** "How is this different from NanoVault Hybrid and the eight other redactors I've scored this week?"

### 3. Most likely reason it loses
Crowding. Idea scores 2 from every judge, and no amount of polish lifts it out of a category judges will have seen a dozen times.

### 4. Top change
Go vertical with a regulatory hook and evidence: for example a solo lawyer under ABA Formal Opinion 512, with matter-level reversible tokens, an audit log, and a published recall/precision table on a labelled test set. That moves Idea to about 3 and Impact to about 3.5. It is still unlikely to beat Speak Up.

---

## Concept 3: CareCircle (family caregiver log plus doctor-visit brief)

### 1. Scores

| Criterion | T | P | D | Avg |
|---|---|---|---|---|
| Tech | 3. Pill-bottle photo to JSON uses on-device image input, which is allowed. The split (private log on-device, weekly summary in cloud) is the same pattern as Held Choice and Plainly. | 3. Competent, not distinctive. | 3. OCR of curved, glossy labels with a small model is unmeasured. | **3.00** |
| Design | 4. A family app can look finished. | 3. A log plus a brief is a familiar form. | 3. No accessibility for older users is planned. | **3.33** |
| Impact | 4. 63M US caregivers (AARP 2025), with daily pain. | 3. Willingness to pay is weak (pain-market.md scores M=2). Medisafe and spreadsheets are free. | 3. Medication extraction errors are a patient-safety risk. A misread 0.5 mg as 5 mg harms people, and the demo cannot show it is safe. | **3.33** |
| Idea | 3. Moderately original. | 2. Health-document explainers are semi-crowded. | 3. Real need, generic execution. | **2.67** |

**Weighted total: 3.08 / 5**

### 2. Toughest questions
- **T:** "What is your accuracy on 20 real pill-bottle photos, and what happens when it misreads the dose?"
- **P:** "Medisafe is free and a spreadsheet works. Why switch, and who pays?"
- **D:** "Are you making a medication claim? Who verifies what the model extracted before a sibling acts on it?"

### 3. Most likely reason it loses
It reads as a generic care tracker with a routine privacy split. Nothing in it is non-obvious, and it carries a safety risk the demo cannot retire.

### 4. Top change
Narrow it to one costly moment: the 15-minute dementia appointment. Offline in-room capture of "who said what", plus a cloud pre-visit brief built from the week's log. Measure it as "questions answered in the visit." Drop medication extraction, or make it human-confirmed only.

---

## Ranking and backing

1. **Speak Up 3.67**, 2. CareCircle 3.08, 3. Paste Guard 3.00.

Back **Speak Up**: it is the only concept where the on-device/cloud split is the product (private, offline, real-time conversation on-device; heavy profile preparation in cloud), and it sits in the category that won "Most helpful" in both Chrome challenges. Its weaknesses (no metric, no access method, authorship) can be fixed inside 3.5 days. Paste Guard's weakness, crowding, cannot.

## Verdict for Speak Up: **GO (conditional)**
Conditions:
1. Day-1 latency gate passes through Firebase AI Logic, not raw `LanguageModel`.
2. The switch-scan or dwell metric comparison is in the video.
3. Replies are conditioned on typed initials.
4. The scene photo and every item in the do-not-build list are cut.

If condition 1 fails after cutting to 3 short replies, PIVOT the core loop to abbreviation expansion only (initials to sentence), which is the same stack and the better-validated mechanism. Do not switch concepts.
