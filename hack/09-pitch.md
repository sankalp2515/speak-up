# Stage 9: Demo and pitch (Speak Up)

Written 2026-11-30 at feature freeze. Rubric (from `00-brief.md`): Tech 25 · Design 25 · Impact 25 · Idea 25, ties broken Tech → Design → Impact → Idea. Video ≤ 3:00, English, public on YouTube.

**The one line people must remember:** *"Sam has two seconds before the conversation moves on. Speak Up gives him his own words in two seconds, on his own laptop."*

---

## 1. What makes this demo outstanding (the three choices)

1. **Open on the human cost, as a race, not a slide.** Show the same question twice: typing (a timer climbs to 30 s and Priya has already turned away) and Speak Up (four replies in 2.4 s). The judge feels the problem before hearing a feature. This is the wow moment, and it lands at 0:20, not 2:00.
2. **Prove hybrid on camera with one physical action: Wi-Fi off.** The single most persuasive shot for this hackathon is turning Wi-Fi off and getting the next replies still marked **On-device**. It answers "is hybrid load-bearing?" in three seconds, without a diagram.
3. **End on a loop that closes:** what Sam prepared last night comes up first at the clinic, marked **prepared**, in zero seconds, then the Help button reaches Priya's phone. The judge leaves with a complete life, not a feature list.

Everything else (switch scanning, head pointer, care assistant, partner screen) appears for ≤ 3 seconds or only in the deck. Depth is proven by what we leave out.

## 2. The 3-minute video: start, main workflow, end

| Time | Beat | What the viewer sees | Exact words (voice-over) | Rubric |
|---|---|---|---|---|
| 0:00–0:08 | **Hook** | Black card, white text: "Sam has ALS. He types 10 words a minute. Conversation moves at 150." | (no voice, 2 beats of silence) | Impact |
| 0:08–0:22 | **The cost** | Kitchen. Priya: "How was the clinic?" Sam starts typing letter by letter; on-screen timer 0 → 30 s; Priya picks up her phone, walks off. | "By the time Sam's five-word answer is ready, about thirty seconds later, the moment is gone. It happens dozens of times a day." | Impact |
| 0:22–0:30 | **Why it's unsolved** | Three quick cards: speech device $6–9k, starts from letters · text-to-speech app, every word typed · chatbot, not his words, not private. | "Devices cost six to nine thousand dollars and still start from letters. Chatbots answer, but in someone else's words, on someone else's server." | Idea |
| 0:30–1:05 | **Main workflow: Talk** | Same kitchen. Priya speaks; transcript appears; **four replies in 2.4 s, badge "On-device · 2.4 s"**. Sam taps **Not now**: all four re-draft. One tile is tagged **your words**. Tap → **Speak**. Priya smiles. | "Now Speak Up listens. Gemini Nano drafts four replies in Sam's own voice, on his laptop, in about two seconds. Sam decides the meaning, here *not now*, and the model only finds the words. This one is a line he has said before. Nothing is spoken until he taps." | Design, Idea |
| 1:05–1:20 | **Hybrid proof** | Wi-Fi icon turned off on camera. Next question; replies still **On-device**. Then a 3-s cut to an iPhone showing the same app with a **Cloud** badge. | "Wi-Fi off. Still on-device: his conversations never leave this laptop. On a phone without a local model, Firebase AI Logic falls back to Gemini in the cloud, only if he allows it, and the badge always says which." | **Tech** |
| 1:20–1:50 | **Prepare → Talk** | Evening: Prepare → Clinic appointment → "How is your breathing at night?" Sam types; taps **Clearer**; the rewrite keeps his words; **Save**. Cut to clinic: doctor asks; first tile **prepared**, instantly. | "The night before, Sam prepares at his own pace. The AI never writes first; it only tightens *his* answer. At the clinic, his prepared answer is already there, in zero seconds." | Idea, Impact |
| 1:50–2:05 | **Safety** | Sam presses **Help**. Priya's phone in the next room lights up: "Sam asked for help." | "And when it matters most, one press says it out loud and reaches Priya's phone, even with the app closed." | Impact, Tech |
| 2:05–2:30 | **How it works** | One diagram (deck slide 5): device column (drafts, refine, prepare), cloud column (profile from caregiver notes, care assistant), nowhere column ("what Sam said"). Small logos: Firebase AI Logic, Gemini Nano, Vertex AI, Firestore, App Check, FCM. | "Every task is routed by how often it happens and how private it is. Hundreds of drafts a day run on-device. Rare, long tasks, like turning a caregiver's notes into a style profile, run in the cloud. What Sam says is stored nowhere: the security rules reject it." | **Tech** |
| 2:30–2:48 | **Proof of impact** | Speed-trial result card: "Speak Up vs typing: x% faster", recorded on camera that day. | "In our speed trial, five everyday questions took seconds instead of minutes." (read the real number from the card) | Impact |
| 2:48–3:00 | **Close** | Sam and Priya laughing at the table. Final card: "Speak Up · free for speakers · speakup-als.web.app". | "Speak Up. Sam is back in the conversation, in his own words." | all |

Spare: 0 s. Rehearse to 2:45 and cut words until it fits with 15 s spare (cut the iPhone shot first, then the diagram voice-over to two sentences).

**Shot-list notes**
- Film the Talk segment on your D:\ChromeNano Chrome so the badge really says **On-device**. Never claim On-device over a Cloud badge.
- If the camera can't show Wi-Fi turning off, show the Windows quick-settings panel toggling it, then the badge.
- Use real people if possible (a friend as Priya). Sam's sample profile is fictional; say "Sam" is a composite persona in the description, not a patient.
- Captions on. Zoom the browser to 125% so badges are readable on a phone.
- **Wi-Fi-off shot:** Gemini Nano must already show "Gemini Nano ready" before you switch Wi-Fi off. Browser speech recognition may need the network, so **type** Priya's question in that shot (or check that the "They said" card shows "Speech recognition on this device" first).
- **Help on Priya's phone:** web push works on Android Chrome and desktop browsers. On an iPhone it only works after adding the site to the Home Screen. Easiest: use an Android phone or a second laptop with "Alert this device" turned on, signed in as a caregiver in Sam's circle.

## 3. Numbers ledger (every number said or shown)

| Number | Source | Label |
|---|---|---|
| ~35,000 Americans have ALS; ~5,000 diagnosed a year | CDC National ALS Registry, cdc.gov/als | public evidence |
| 80–95% lose functional speech | PMC3096454 (`SPEAKUP-VALIDATION.md`) | public evidence |
| Under 10 words a minute with AAC; speech 150+ | Trnka et al., ACL 2007 | public evidence |
| 30 s for a five-word reply | `python -c`: 5 words ÷ 10 wpm × 60 | computed |
| 2.3–2.5 s on-device for four replies | `hack/SPEED-TEST.md` (Chrome 158, GTX 1660 Ti) | **measured** |
| 12.5× faster, 28 s saved per reply | `python -c`: 30 ÷ 2.4; 30 − 2.4 | computed from measured |
| ~1.6 s cloud replies | `docs/TEST-REPORT.md` | measured |
| $6,000–9,000 speech devices | CMS SGD compliance page (`SPEAKUP-VALIDATION.md`) | public evidence |
| Speed-trial % | read off the card recorded in the video | measured on camera |
| 23 min a day saved | `python -c`: 50 replies × 28 s ÷ 60 | **assumption: 50 replies/day**; deck only, label it |

Not to say: "30–50% abandon AAC" (unverified), "clinically proven", any user count.

## 4. Deck (7 slides, for the Devpost gallery and live Q&A)
1. **Speak Up** — "Your own words, at the speed of conversation." Hero screenshot with the On-device badge.
2. **The problem** — Sam, 10 vs 150 words a minute, 30 s vs the moment. CDC 35,000; 80–95% lose speech.
3. **Today's options fail** — 3 columns: device ($6–9k, letters), TTS app (typed), chatbot (not his words, cloud).
4. **The product** — Talk · Prepare · Circle (Help, caregiver). Three screenshots, one line each.
5. **How hybrid works** — the routing table: on-device / cloud / nowhere, with why (frequency, privacy). Firebase AI Logic, App Check, Firestore rules, FCM.
6. **Proof** — measured 2.4 s on-device, 12.5× faster; speed-trial card; 119 + 22 tests; 0 accessibility violations.
7. **What's next** — pilots with ALS clinics and speech therapists; MND, stroke, laryngectomy; Prepare for people who stutter; Android with Nano. Ask: introductions to ALS clinics.

## 5. Four pitches (Senior PM voice)

### A. Judges (30 seconds, rubric words)
"Speak Up is a hybrid AI app for people with ALS, who type under ten words a minute while conversation runs at a hundred and fifty. Gemini Nano drafts replies in the speaker's own words in about two seconds, on-device, because conversation is too frequent for the cloud and too private to leave the laptop. The cloud does the rare, heavy work: turning a caregiver's notes into a style profile. The speaker decides the meaning, the model finds the words, and nothing is spoken without a tap. It is a complete product: onboarding, offline, accessibility, a caregiver circle with push alerts, and Prepare, which puts tonight's answers into tomorrow's conversation."

### B. Target users: people with ALS and their families (plain, warm, no jargon)
"You still know exactly what you want to say. Speak Up gets you there before the moment passes. When someone talks to you, it suggests four replies that sound like you, using things you've said before, and you choose one, change it, or type your own. Nothing is ever said without your tap. Before a doctor's visit, you can write your answers calmly the night before, and they'll be ready when the doctor asks. If you need help, one button says so out loud and reaches your family's phones. It runs on your own laptop; what you say stays there. It's free for you, always."

*Caregiver add-on:* "Write a page about him once; Speak Up learns how he talks. You'll see when he's answering, so you don't talk over him, and you'll be alerted the moment he presses Help. You never see his conversations; that is the point."

### C. Stakeholders: speech therapists, ALS clinics, charities, partners (outcomes + safety)
"Your patients lose the conversation, not the ability to think. Speak Up is a free communication layer that sits on hardware they already own, complements their speech device, and doesn't replace you. Three things matter to you: **authorship** (the patient chooses intent, every line is tagged chosen, edited, typed or prepared), **privacy** (no conversation content ever reaches a server; the security rules reject it), and **evidence** (content-free counts of pace, effort and autonomy that you can review without reading a word). We want two pilot clinics to measure time-to-reply and participation over eight weeks. We ask for introductions and clinical guidance, not money."

### D. CEO and senior management (the business case, honest)
"**The ask:** fund a 6-month pilot programme with two ALS clinics, then expand to adjacent conditions.
**Why us:** we built an on-device *personal language engine*: it drafts in a person's own words from their private history, routes by privacy and frequency, and costs nearly nothing per conversation because inference runs on the user's device. Competitors in AAC ship prediction, not generation; AI coaches upload your voice to their cloud.
**The market, without spin:** ALS alone is a mission, not a market: about 35,000 Americans, 80–95% of whom lose speech, gives a base case of ~5,600 families and ~$0.7M a year at $10/month. We say that openly. The business is the platform: the same engine serves motor neurone disease, stroke and laryngectomy, and Prepare serves the ~1% of adults who stutter and anyone preparing for a hard conversation, where people already pay $8–20 a month for coaching that is less private.
**Economics:** speakers are free forever; families pay $10/month; clinics pay per caregiver seat. Marginal cost per conversation is near zero (on-device); assumed cost to serve $0.50/month gives a 95% contribution margin and LTV/CAC ≈ 8 at a $30 CAC (assumptions to validate in the pilot).
**Risk and how we manage it:** device support for Gemini Nano (cloud fallback with consent), clinical claims (we make none; communication tool, not treatment), trust (data minimisation enforced in code and rules).
**Decision needed today:** approve the pilot and one partnership lead."

*Pitch to Google/Firebase leadership specifically (if asked):* "Speak Up is the reference app for why hybrid exists: privacy and frequency decide the route, and the user always sees which route answered."

## 6. Judge Q&A sheet (red team, 20-second answers)

**Most dangerous three**
1. *"Did the on-device path really run, or is it all cloud?"* — "It runs: the badge reads the SDK's inferenceSource, the privacy check rejects a device request served by the cloud, and the video shows Wi-Fi off. We measured 2.3–2.5 s on a GTX 1660 Ti; method in SPEED-TEST.md."
2. *"Isn't this AI putting words in a disabled person's mouth?"* — "That's the design problem we solved first. Sam picks the meaning before the model writes; replies are grounded in his own past lines and tagged; nothing is spoken without his tap; Prepare never writes first. This answers the published concern in AI-AAC research (Speak Ease 2025; CHI 2026)."
3. *"Have real ALS users tried it?"* — "Not yet, and we won't claim they have. The evidence is public research plus our measured latency. The first step after judging is a pilot with speech therapists; the content-free counters are built to measure it."

**Likely others**
4. *Different from TD Snap / Tobii?* — "They're excellent devices with prediction from letters; we generate whole replies from what the partner just said, in the user's style, on a laptop they already own. Complement, not replacement."
5. *Different from ChatGPT?* — "Not his words, not private, not built for one-tap access. We're on-device, grounded in his history, and switch- and eye-gaze-accessible."
6. *What's faked?* — "Sam is a fictional persona with a sample profile. Demo mode replays recorded Nano runs when no Firebase project is configured, and it says so on screen. The live site uses real models."
7. *What happens to data?* — "Conversations stay in IndexedDB on the device; Firestore holds settings, the profile caregivers write, and counts. Rules reject text in counters, alerts and presence; export and erase are built in."
8. *Who pays?* — "Families $10/month for the caregiver console, clinics per seat; speakers never pay."
9. *Why hybrid, not just cloud?* — "Hundreds of drafts a day: on-device is instant, free and private. Cloud is for rare, long-context jobs and for devices without a model, only with consent."
10. *Another month?* — "Clinic pilot, Android with Nano, a voice clone with offline fallback, and longer-term memory controls the speaker edits."

## 7. Submission checklist
- [ ] Video ≤ 3:00, public on YouTube, captions on, shows **On-device** on Chrome
- [ ] Devpost text from `docs/DEVPOST.md`; platform = Web/Chrome
- [ ] Repo public, Apache-2.0 in About, README "Judge it in 60 seconds"
- [ ] Live link https://speakup-als.web.app works in a private window on mobile data
- [ ] Firebase AI Logic named explicitly (hybrid, App Check, Remote Config, Firestore, FCM)
- [ ] Note in the description: Sam is a fictional persona; no patient data
- [ ] Submit at least 30 minutes before the deadline

## Gate 9
Pending the user's rehearsal: GO when the video runs ≤ 2:45 on the second take with the On-device badge visible.
