# Stage 4: Concepts for red team

Team: solo builder. Windows laptop (Chrome 158, 32 GB RAM, GTX 1660 Ti 6 GB), iPhone, no Mac, no Android. About 3.5 days to the deadline. Track: Web/Chrome.
Evidence: research/aac-validation.md, research/speakup-tech.md, research/competitor-analyst.md, research/pain-market.md, research/tech-scout.md.

## Concept 1: Speak Up (lead candidate)
Conversation-speed AAC for adults with ALS/MND (text-literate, cognitively intact, using eye gaze, a switch or a keyboard). Secondary users: laryngectomy, then post-op/ICU voice rest. Out of scope: children, symbol users, aphasia.
- Core loop (on-device, offline):
  1. The partner speaks. Chrome Web Speech API with processLocally transcribes it.
  2. Gemini Nano (Firebase AI Logic, PREFER_ON_DEVICE, JSON schema) returns 4 short replies in the user's own style, drawn from a local profile.
  3. The user dwell-clicks or taps one, can edit it, and speechSynthesis speaks it with a local voice. Replies are never auto-spoken.
- Scene photo: on-device image + prompt gives context phrases (menu, pharmacy).
- Cloud (Gemini free tier, rare and heavy): an SLP/caregiver console turns a long intake ("about me", family names, favourite topics, humour) into a compact style profile and pre-builds topic packs before appointments. This is "prepare online, serve offline". Firestore syncs the profile and phrase bank. Auth covers user + caregiver. Remote Config holds prompt versions and the reply count. App Check is on.
- The same web app on an iPhone (no Nano) falls back to cloud. A visible source indicator shows which path answered.
- Why Windows desktop is not a weakness (claim, verify): many eye-gaze AAC devices (e.g. Tobii Dynavox I-Series) run Windows, and Windows 11 has built-in Eye Control.
- Pain evidence: AAC runs at under 10 wpm against 150–200 wpm for speech (Trnka, ACL 2007). 80–95% of people with ALS lose functional speech. Dedicated devices cost $6–9k. Google's SpeakFaster research, which uses the partner's turn as context, saved 57% of motor actions, but it is not a product.
- Gap: no shipping product combines live partner context, on-device LLM replies in the user's style, offline use, a caregiver cloud console, and no special hardware.
- Risks:
  - Authorship ethics (AI putting words in mouths).
  - Nano latency of about 1–2.3 s on a 1660 Ti.
  - Niche market (about 26k US ALS users).
  - Medicare funding is for dedicated devices.
  - Speakprose (Cognixion's AI AAC app) is being retired.

## Concept 2: Paste Guard
A Chrome extension that detects and redacts PII and secrets locally (ONLY_ON_DEVICE) when the user pastes into an AI chatbot, and sends only sanitised text to cloud Gemini for the task. Strongest market (LayerX: 77% of AI users paste data). The hackathon category is crowded: 9+ similar redactor entries.

## Concept 3: CareCircle
A family caregiver of an elderly parent. On-device: pill-bottle photo → structured medication entry, plus a private daily log. Cloud: a weekly doctor-visit brief and sibling sharing via Firestore. Moderately original. Health-document explainers are semi-crowded.
