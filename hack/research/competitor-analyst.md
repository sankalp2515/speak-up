# Competitor analysis: #BuildHybridAI 2026

Researched 2026-11-26 (4 days before the 2026-11-30 2:00 PM PT deadline). All claims below come from the cited URLs. Where something could not be verified, it says so.

## 0. Hackathon facts that shape strategy

Source: https://firebasehybridaihackathon.devpost.com/ , /details/faqs , /updates

- 5,449 registered participants. Project gallery is NOT yet published (https://firebasehybridaihackathon.devpost.com/project-gallery says "hasn't published this gallery yet"). Submissions are only visible via Devpost software pages that people made public.
- Judging Dec 10-16, winners announced Dec 21. Stage 1 is a pass/fail requirement check. Stage 2 scores 1-5 on four equal criteria. "Judging may use expert panels and AI-assisted analysis." "Judges aren't required to test and may judge on your description, images and video alone." So the 3-minute video and the written description carry most of the weight.
- Prizes: Grand $10k, 1st runner-up $7k, 2nd runner-up $4k, plus Best iOS, Best Android, Best Web/Chrome at $3k each. One project can win one grand prize AND one "Best of" platform prize. A strong single-platform app can still win; multi-platform gets "strong consideration" for the Grand Prize.
- What Firebase says it wants (FAQ): "Practical apps that use AI for everyday tasks, where the AI architecture isn't the bottleneck... aim for a creative, non-obvious use of hybrid inference that solves a real problem for a specific audience."
- FAQ on routing: "You choose per feature: for example, keep sensitive data on-device only and use hybrid or cloud for other features." Firebase itself is hinting that per-feature routing by data sensitivity is a good pattern. (Note: it is now the dominant pattern among entries, see section 3.)
- Required: App Check, public repo with license, Firebase AI Logic actually called at runtime, demo video of 3 minutes or less on YouTube. Advice from Cynthia Jiang: the first 30 seconds of the video should show who it is for, the problem, and how Firebase AI Logic makes it work.
- Organizer-suggested free-tier ideas (update 47660): voice and camera coach with Gemini Live API; PDF reader with read-aloud (flash + TTS); multiplayer AI tabletop game master (flash-lite + TTS). Expect these to be crowded too.
- Platform notes from FAQ: Nano 4 on Android (Pixel 10/11, Galaxy S26+, Z Fold8/Flip8), Chrome via flag "Gemma 4 for Built-in AI", iOS uses Apple Foundation Models. No Windows/macOS-native targets. Gemini can be called in cloud alongside Apple's on-device model on iOS (update 47953).

## 1. Past related Google hackathon winners

### 1a. Google Chrome Built-in AI Challenge 2024-25 (first edition)
Source: https://developer.chrome.com/blog/ai-challenge-winners (published 2025-01-13). 8,600+ participants, 650+ submissions. Judged on functionality, purpose, content, user experience, technical execution.

| Winner | Category | What it does | Target user | Why it likely won |
|---|---|---|---|---|
| WP on-device AI assistant | Best real-world app, web | WordPress plugin: on-device AI assistant block, paragraph rewriter, title generator | WordPress site owners/writers | Plugs into an existing huge ecosystem; concrete everyday task. (Still a "writing helper", a category that is now saturated.) |
| Mochi | Best real-world app, extension | Adapts web content for dyslexia/ADHD/reading disabilities | Neurodivergent readers | Specific underserved audience, clear accessibility value |
| The Crooked Tankard | Most innovative, web | Text adventure where the AI simulates outcomes and narrates, with fixed game logic | Gamers | Novel use; AI constrained inside deterministic rules |
| Opale | Most innovative, extension | Create reusable custom AI prompts/templates across any task | Knowledge workers | Workflow tool with reusability angle |
| Orma | Best hybrid, extension | Browser memory layer: capture, understand, chat with browsing history | Learners/researchers | Clear reason for hybrid (private local memory, cloud for heavy lifting) |
| BrowseGraph | Best hybrid, extension | "First in-browser GraphRAG" over everything you browse | Researchers | Technically novel (GraphRAG in browser) |
| Honorable mentions | | BenzGPT (natural-language car control), YouTube Study Kit, Insightify (review analysis for international businesses, low server cost), Canvas Student Insights, Docagram (diagram from web content) | | |

### 1b. Google Chrome Built-in AI Challenge 2025 (second edition, includes Firebase AI Logic hybrid track)
Source: https://developer.chrome.com/blog/ai-challenge-winners-2025 (published 2025-12-05). 14,000+ registered, 1,300+ submissions. Same five criteria.

The "best hybrid" criterion text matters: "There is a clear reason why the submission benefits from a hybrid AI approach, and they help address a significant need or problem."

| Winner | Category | What it does | Target user | Why it likely won |
|---|---|---|---|---|
| Nutshell: Hands-Free Web Access | Most helpful, extension | Head-tracking + mouth-click browsing with on-device summaries of any hovered link | People with motor disabilities | Strongest "significant real-world need" story, real engineering depth (computer vision, One-Euro filter, calibration), 67 likes, 100% on-device privacy argument for a camera feed. https://devpost.com/software/nutshell-auftp2 |
| AAC Board AI | Most helpful, web | Proofread/rephrase/translate messages for people who use augmentative communication, private and offline | AAC users | Accessibility plus offline plus privacy is the whole value |
| Phonaify | Best multimodal, extension | Detects English pronunciation errors from audio, gives phonetic feedback while reading | Language learners | Uses audio multimodality for a specific learning task |
| Pet Shelter App | Best multimodal, web | Helps under-resourced shelters get pets adopted | Animal shelters (non-profit) | Underserved real audience, image input |
| Mentelo | Best hybrid, extension | Floating menu + side panel: summarize, translate, grammar, chat with page, voice assistant "Mindy", OCR, TTS (15 features) | English-as-second-language everyday web users | Explicit per-feature routing table (10 features built-in + cloud, 5 cloud-only: OCR, PDF, native-audio voice, TTS). Built in a week with AI tools by a first-time extension author. Judges rewarded breadth plus a visible, honest hybrid table. https://devpost.com/software/mentelo-interactive-chrome-extension-you-can-talk-to |
| Trail | Best hybrid, web (PWA) | Offline trail companion: plan route online (Maps + Gemini cloud builds a knowledge base), then offline chat with Nano using that knowledge base plus GPS and photo ID of plants | Hikers/runners | Textbook "cloud prepares, device serves offline" pattern, deployed live PWA, relatable scenario (no signal on trail). https://devpost.com/software/trail-2ia5xw |
| Honorable mentions | | BrowseBack (browser photographic memory), EduAdapt (ADHD/dyslexia reading mode), Helix AI (sidebar chatbot), Marionette (on-device browser agent), The Turing Werewolf (solo social deduction game where AI players deceive you) | | |

### 1c. Gemini Live Agent Challenge (Google Cloud, results 2026-05-15)
Source: https://cloud.google.com/blog/topics/developers-practitioners/winners-and-highlights-of-the-gemini-live-agent-challenge . 11,878 participants, 1,536 projects.

- Grand Prize: ORION, voice-directed surgical co-pilot (hands-free in a sterile field, real stakes, specific professional audience).
- Category winners: drone-copilot (talk to a drone), Sankofa (family-history storyteller with voice, imagery, soundscape), Moonwalk (hands-free desktop assistant), Wand (voice plus pointing), JohnKeats.AI (empathetic voice companion), Rayan Memory (3D memory palace from ambient audio).
- Honorable mentions: NagarDrishti (voice pothole reporting while driving, plus city dashboard), Ekaette (phone+WhatsApp customer service), VibeCat, Call My Parts (calls vendors for used car parts), Relay (webcam electronics lab tutor).
- Pattern: hands-busy or eyes-busy context (surgeon, driver, drone, builder), regional or civic specificity, and a vivid demo moment.

### 1d. Gemini API Developer Competition (2024)
Only partially verified. LinkedIn snippet (https://www.linkedin.com/posts/samuel-raj_introducing-our-gemini-api-developer-competition-activity-7265619408062943232-tVuh) says the winner was Jonathan Ouyang with "Jayu". I could not retrieve the winners page, so I am not citing further winners. Treat this section as unverified.

### 1e. Patterns Google judges reward (synthesis)

1. A named, underserved audience with a physical or situational constraint: motor disability, dyslexia/ADHD, AAC users, ESL speakers, hikers with no signal, under-resourced shelters, surgeons, drivers. Accessibility took "most helpful" in both Chrome years (Mochi 2024; Nutshell and AAC Board AI 2025).
2. A visible, defensible reason for hybrid. The 2025 hybrid category text literally requires "a clear reason." Winners showed a table or flow of which feature runs where and why (Mentelo table; Trail online-prepare then offline-serve).
3. Production feel over proof of concept: Trail was a live deployed PWA with docs. Nutshell had calibration flows and tuned filters.
4. Technical depth that is hard to fake: computer vision pipeline (Nutshell), in-browser GraphRAG (BrowseGraph), deterministic game rules wrapped around the model (Crooked Tankard).
5. Everyday task framing. Firebase's own FAQ and the "everyday tasks" quote match: win on specificity of the user, not novelty of the model call.
6. Non-obvious twist on an obvious category. The Turing Werewolf, Crooked Tankard and Sankofa show that games and creative uses do get rewarded when AI is the mechanic, not a chat box.

### 1f. Overused categories (avoid or radically differentiate)

- Generic summarizer, "notes app that summarizes on device, long docs to cloud" (this is the example in the prompt; HybridNote AI, RingkasanKu Hybrid, AI Research Desk, CMC Hybrid Briefs already exist).
- Chat-with-page sidebar (Helix AI, Mentelo, Marionette-style).
- Writing/rewrite helpers and grammar tools (WP assistant, Opale, Mentelo).
- Tab/history memory managers (Orma, BrowseGraph, BrowseBack).
- Generic reading-mode for ADHD/dyslexia (Mochi, EduAdapt).
- Study tools: flashcards, quizzes (StudySpark, GroundEd, Margin).
- A "hybrid router dashboard" that just shows the on-device/cloud badge as the whole product (HybridNote AI, StockPulse Hybrid, Hybrid Thermo Router, Bimoda's Hybrid AI Lab).

## 2. Firebase showcase stories (what the Firebase team values)

### 2a. "5 ways to use Gemini text-to-speech (TTS) in your apps with Firebase AI Logic"
URL: https://firebase.blog/posts/2026/09/ai-logic-text-to-speech/ (Sep 9, 2026, author Ankita Saxena, Product Manager; she is also the only judge listed on the hackathon page).

- Five use cases: language learning/conversation practice, hands-free context-aware reading (cooking, activity), real-time accessibility and summarization audio, interactive storytelling, multi-speaker podcasts/dialogue.
- Real-world examples: Finnish it (Flutter app helping adult immigrants in Finland prep for the YKI language certificate; generates exercises and partner dialogue with TTS from the client) and Meal Planner & Grocery List by Jojo Apps (reads recipe steps aloud, handles Belgian-Dutch measurement abbreviations).
- Metrics/claims they brag about: client-side generation "drops server costs for this feature to zero," "drastically cutting latency," "eliminates the middleman," warmer and less robotic than system TTS, pacing better. No numeric lift, the values are cost, latency, and no backend.
- Hybrid pattern: NONE in this post. It is pure cloud via the client SDK. The relevance is what category of app they showcase: small indie apps with a specific niche audience (immigrants, home cooks), voice as a feature, no-backend simplicity.
- Signal: they like a specific human audience, hands-busy contexts, voice output, and "removes backend/cost".

### 2b. Karrot translation (Android Developers Blog)
URL: https://developer.android.com/blog/posts/gemini-and-firebase-ai-logic-enabled-karrot-to-increase-sales-with-a-translation-feature

- Problem: 30% of Karrot's North American users use a non-English device language (e.g. Spanish); marketplace listings and chats in English hurt trust and conversion. Karrot has 43M+ registered users.
- Pattern: cloud Gemini Flash Lite via Firebase AI Logic. They explicitly tested on-device options first and rejected them: ML Kit Translation "didn't meet quality expectations", and Gemini Nano "if it isn't already on the device, required the user to download the model data." This is the clearest public Firebase-team-endorsed statement of WHY hybrid is needed: on-device is great when present but is not on every device, and the first-use download is a UX cost.
- Metrics they brag about: 1 in 3 non-English users shown the translation banner used the feature; buyers offered translation were 2.4x more likely to start a chat with a seller; proof of concept in under 3 hours; prototype to production in 2 weeks; no dedicated backend. Next steps they name: Server Prompt Templates and Remote Config to tune prompts without shipping a new app version.
- Related sibling (same blog, https://developer.android.com/blog/posts/red-bus-uses-gemini-flash-via-firebase-ai-logic-to-boost-the-length-of-customer-reviews-by-57): redBus voice reviews, 57% longer reviews, 30 days concept to launch, frontend team shipped without backend help, user keeps full control to edit AI output.
- Signal: Firebase values (1) business or user-behavior metrics (conversion, engagement, review length), not model benchmarks; (2) speed to ship with no backend; (3) UX policy design around AI (opt-in banner, human can edit); (4) real multilingual/global audiences; (5) Remote Config and Server Prompt Templates as production hygiene.

### 2c. Takeaway for our pitch
Show a measured or measurable outcome (even a before/after demo timing or a cost estimate per user per month), show cloud cost avoided by the on-device path, and show the exact moment where on-device is NOT enough and cloud is required. The Karrot story is also a reminder that "download on first use" and "device not supported" are real product problems, so a design that handles model readiness gracefully (download state, fallback, offline) reads as production-minded. Remote Config and Server Prompt Templates are both named as things the team wants to see used.

## 3. Visible #BuildHybridAI 2026 submissions (crowding map)

Public gallery not yet released. These were found through Devpost software pages, GitHub and YouTube. This is a sample, not a census; with 5,449 registrants and the deadline 4 days away, expect hundreds more.

### Devpost entries found
| Project | URL | What it is | Platform | Hybrid pattern |
|---|---|---|---|---|
| HybridNote AI | https://devpost.com/software/hybridnote-ai | Document analysis, fast summary on-device, deep JSON analysis in cloud | Web | PREFER_ON_DEVICE for summary, cloud for deep |
| StudySpark | https://devpost.com/software/studyspark-t1x4ge | Flashcards, quiz, summary from pasted text | Web | PREFER_ON_DEVICE |
| Lumen | https://devpost.com/software/lumen-v2d5y9 | On-device accessibility help for any website, voice and alt text | Chrome | PREFER_ON_DEVICE / ONLY_ON_DEVICE strict privacy mode, on-device/cloud badge |
| NanoVault Hybrid | https://devpost.com/software/nanovault-hybrid-privacy-first-hybrid-ai-pii-redactor | Local PII redactor then sanitized cloud call | Chrome | all four modes, cloud egress shown in bytes |
| Formwhisper | https://devpost.com/software/formwhisper-n4vy02 | Form-filling assistant extension | Chrome | PREFER_ON_DEVICE only when Nano reports available |
| StockPulse Hybrid | https://devpost.com/software/stockpulse-hybrid | Offline warehouse/retail copilot, receipt/shelf scanner, margin analysis in cloud | Web (claims Web/Android/iOS) | on-device extraction, cloud escalation, Simulate Offline toggle |
| Zenith Ledger | https://devpost.com/software/zenith-ledger | Private bookkeeping audit | Web | deliberately avoids PREFER_ON_DEVICE for raw data |
| PrivacyLens | https://devpost.com/software/privacylens-private-ai-that-stays-on-your-device | Analyze sensitive documents locally | Chrome | PREFER_ON_DEVICE |
| Held Choice | https://devpost.com/software/held-choice | Private reflection on-device, longer summary to cloud only on request | Web | routes by how private the input is |
| Future Selves | https://devpost.com/software/future-selves | Personal daily "transmissions" from future selves, TTS, portraits | Web (planning Android/iOS) | free tier on-device, paid tier cloud + TTS + Nano Banana |
| Chicky Drip | https://devpost.com/software/chicky-drip-catering-by-on-device-ai-with-cloud-fallback | Plans a catering order from a description | Web | on-device with cloud fallback |
| RingkasanKu Hybrid | https://devpost.com/software/ringkasanku-hybrid | Meeting and field notes summarizer, Indonesian audience | Web | ladder: rules, on-device, cloud for long text |
| Hybrid Thermo Router | https://devpost.com/software/hybrid-thermo-router | Routes by request size and device thermal state | Web | PREFER_ON_DEVICE for short |
| CMC Hybrid Briefs | https://devpost.com/software/cmc-hybrid-briefs | Crypto briefs from CoinMarketCap data | Web | quick verdict on-device |
| TIMEOE Rug Check | https://devpost.com/software/timeoe-rug-check | Crypto rug-pull check | Web | PREFER_ON_DEVICE |
| AI Research Desk | https://devpost.com/software/ai-research-desk-notes-in-briefs-out-on-device-first | Notes in, briefs out | Web | all four modes |
| PocketOps AI | https://devpost.com/software/pocketops-ai | Offline-first troubleshooting assistant | Web | PREFER_ON_DEVICE, structured JSON |
| Margin | https://devpost.com/software/margin-a-socratic-maths-notebook-with-hybrid-ai | Socratic maths tutor notebook, on-device tutor, cloud for guide | Web (Android next) | PREFER_ON_DEVICE, JSON schema both sides, inferenceSource logged |
| GroundEd | https://devpost.com/software/grounded-wsn2oy | Offline-first quiz studio for low-connectivity classrooms | Web | PREFER/ONLY on device, answer-key re-verification pass |
| Rounds | https://devpost.com/software/rounds-32g5b4 | Offline inspection rounds: cloud compiles equipment manual into procedure pack, Nano helps technician in the field, rules decide safety | Web (iOS planned) | ONLY_IN_CLOUD to compile, PREFER_ON_DEVICE in field, Remote Config kill switch |
| Bimoda | https://devpost.com/software/bimoda | Hybrid AI ops copilot for e-commerce, order-risk detection | Web + native Android | four modes, shared policy engine, "Hybrid AI Lab" comparison |
| CommunityFitness ATLAS | https://devpost.com/software/communityfitness-atlas-hybrid-ai | Gym/fitness for the "basement gym problem" | Unknown | on-device NPU + cloud |
| WeKnow | https://devpost.com/software/weknow | Form/document reader with PII redaction: Nano on web, Apple Foundation Models on iPhone, cloud only for covered questions via search grounding | Web + iOS | "hybrid by data"; model only reads, plain code decides; App Check on both |
| UTL Hybrid AI Shield | https://devpost.com/software/utl-hybrid-ai-shield | Multilingual form translator and PII guard | Web, extension, iOS, Flutter | prefer_on_device, 4 clients |
| SmartFlow AI | https://devpost.com/software/smartflow-ai-l7djm4 | Generic "smart web app" | Web | thin |

### GitHub and YouTube entries
- Talkthrough (voice-to-guide with screenshots): https://github.com/Aditya-galaxy/talkthrough
- Plainly (lab report in plain words, read on-device, de-identified cloud fallback): https://github.com/Aditya-galaxy/plainly
- Clawback (finds leaking money in bank statements, "inference mode is the privacy switch"): https://github.com/Khozhijon/clawback
- Job Copilot (Chrome extension for job applications, two deliberately separate paths): https://github.com/YzSolutions/job-copilot
- Hybrid client wrapper / edge-cloud engine: https://github.com/mhee572422/hybrid-ai-wrapper
- AI Research Desk repo: https://github.com/taufik52/ai-research-desk
- Onboarding X-Ray (Chrome extension plus demo store): https://www.youtube.com/watch?v=C1NejQJ_ggk
- LinkedIn/X posts exist under #buildhybridai (https://www.linkedin.com/posts/prasannaram-r-9a810a212_buildhybridai-firebase-gemininano-activity-7529921946382282752-TYCm, "privacyfirst") but content was not retrievable.

### Crowding analysis (from this sample of about 30)
- Platform: roughly 90% are Web/Chrome. Android-native is nearly empty (Bimoda is the only native Android client seen). iOS with Apple Foundation Models is nearly empty (WeKnow, UTL Hybrid AI Shield, planned for Future Selves/Rounds/Margin). Several note they were blocked by Xcode versions or devices, which suggests a real barrier. A working multi-platform entry is rare, and the Best Android and Best iOS $3k prizes look under-contested.
- Idea clusters, ordered by crowding:
  1. Privacy-routing of sensitive text (PII redaction, finance, health, reflection): Zenith Ledger, NanoVault, PrivacyLens, Held Choice, Clawback, Plainly, WeKnow, UTL Shield, Lumen. Very crowded. "Privacy as the reason for on-device" is now the default framing.
  2. Summarize/brief/notes/research desk: HybridNote, RingkasanKu, AI Research Desk, CMC Briefs, Rug Check. Crowded.
  3. Study/quiz/tutor: StudySpark, GroundEd, Margin. Moderately crowded.
  4. Offline-first operations tools: StockPulse, Rounds, PocketOps, GroundEd, Bimoda. Moderately crowded, but each is small.
  5. "Router/mode toggle dashboard as the product": Hybrid Thermo Router, Bimoda lab, StockPulse badges. Crowded and weak on Quality of Idea.
- Common visible tells of entries: "On device / Cloud" badge using response.inferenceSource, a Simulate Offline toggle, a table of all four modes. Judges will see these in dozens of videos, so they stop being differentiators and become table stakes.
- Interesting honest-limits signals from entries (useful for our risk planning): Lumen notes Firebase's on-device path accepts images but not audio yet; CMC Hybrid Briefs says Nano path not verified end to end in desktop Chrome; several entries note Nano is not available on many laptops. Make sure our demo shows the on-device path actually firing on the platform we claim.

## 4. Judges and what they publicly discuss

- Listed on the hackathon page: only Ankita Saxena (https://firebasehybridaihackathon.devpost.com/ , Judges section; no avatar, no bio). She is a Product Manager on the Firebase team and authored the TTS post (https://firebase.blog/posts/2026/09/ai-logic-text-to-speech/). Her public writing emphasizes: concrete use cases with real apps and real quotes, voice as a first-class modality (TTS, Live API), cost and latency of calling Gemini directly from the client, removal of backend work, accessibility ("expand your user base by giving visually impaired users or multi-taskers access"). Note the Devpost list may be incomplete; Devpost says judging may use "expert panels and AI-assisted analysis."
- Cynthia Jiang, Software Engineer on Firebase (San Mateo; https://www.linkedin.com/in/cynthiajiang), ran the Build Session (https://www.youtube.com/watch?v=lEsZMYkftiU, hosted by Darlyze Calixte of Devpost). She is NOT confirmed as a judge; she is the main public technical voice. Topics in that session: what Firebase AI Logic is, on-device plus cloud hybrid routing, App Check to prevent quota abuse, server prompt templates, TTS, Gemini Live API, Google Maps grounding, per-feature inference modes (sensitive features on-device only), and the Friendly Meals open-source recipe app on Android/iOS/web (https://github.com/FirebaseExtended/FriendlyMeals-Android). She is also listed as a speaker on "hybrid local/cloud inference with Android" at Google I/O Connect China 2026 (https://ioconnectchina.googlecnapps.cn/intl/en_cn/workshops/). Her advice: first 30 seconds of the video should state the user, the problem and how Firebase AI Logic makes it work.
- Other Firebase voices connected to hybrid: Siddharth Gupta and Erik Eldridge (authors of the June 2025 hybrid inference launch post, https://firebase.blog/posts/2025/06/hybrid-inference-firebase-ai-logic) and Thomas Ezan (Senior DevRel Engineer, author of Android case studies). Listed as authors, not as judges.
- Devpost manager contact: Keshya (mailto from page). Not a judge.
- Judge-relevant inference: the judging panel will likely include Firebase PM and engineering staff who think in terms of (a) product value and developer ergonomics, (b) correct use of newer platform features (Server Prompt Templates, Remote Config, App Check, TTS, Live API, Maps grounding), (c) metrics and shipping speed. The Chrome Built-in AI judges (Bradford Lee, Francois Beaufort, Alexandra Klepper authored the winners posts) are the closest historical analog, and their criteria were functionality, purpose, content, UX, technical execution.

## 5. Open questions and gaps

- Gemini API Developer Competition winners could not be retrieved; only "Jayu" (winner) is mentioned in a LinkedIn snippet.
- The #BuildHybridAI gallery is unpublished, so the list in section 3 is a convenience sample; counts are not reliable.
- Judge list may be incomplete on the Devpost page.
- I did not find any entry using Remote Config feature gating for model rollouts beyond Rounds and WeKnow, or any entry using Server Prompt Templates beyond WeKnow's eval harness, which suggests those are lightly used.

## 6. Overused categories to avoid (short)

1. Summarizer/notes/briefs. 2. Privacy-flavored text redactor or "sensitive document analyzer." 3. Study/flashcards/quiz. 4. Chat-with-page or writing helper extension. 5. Hybrid router dashboard where the routing UI is the product. 6. Generic finance/crypto/e-commerce "copilot" with a badge.

## 7. Winning patterns to copy

1. Name a specific person in a specific constrained context (hands busy, eyes busy, no signal, shared device, language barrier) in the first sentence of the pitch and demo.
2. Make the hybrid split non-trivial: on-device handles the always-present, instant, free, private part; cloud handles what Nano cannot do (long context, multimodal reasoning, grounding, TTS, image generation) or prepares assets ahead of time (Trail pattern, Rounds pattern).
3. Show the on-device path firing on a real device on camera, with the fallback visibly kicking in, and include a metric (latency, cost per user, data that never left the device).
4. Multi-platform where cheaply possible: the same product on Web plus one native platform. Android and iOS native are the least contested lanes and have their own $3k prizes.
5. Production polish: onboarding, model download state, error states, App Check, Remote Config, license and README. Firebase staff reward "complete coherent product."
6. Tell a Karrot-style story: a pre-existing, quantifiable pain (percent of users affected, drop-off), and a measurable expected outcome.

## 8. Five white-space openings

1. Android-native or iOS-native "hands-busy" utility using on-device for instant response and cloud for deferred heavy lifting (for example a cook, mechanic, caregiver or field worker). Native entries are almost absent, and the Firebase TTS post pushes hands-free voice, so there is a gap between voice-first and hybrid.
2. Same product on Web + Android + iOS built around shared "policy as config" via Remote Config (routing thresholds, kill switch, prompt versions via Server Prompt Templates), shown as an operations story. Almost nobody is shipping three platforms; WeKnow and UTL are the only ones touching iOS.
3. Prepare-online, serve-offline pattern for a specific community with intermittent connectivity (clinic outreach workers, farmers, ferry or bus commuters, school field trips, disaster response volunteers). Trail won on this logic; Rounds and GroundEd are close but narrow. A civic or humanitarian angle fits the Potential Impact criterion.
4. Communication access tools beyond reading mode: AAC phrase generation with caregiver cloud assist, live caption plus simplification for deaf/HoH users, or aphasia support, where on-device latency and privacy are essential and cloud is used only for personalization or rare vocabulary. Accessibility won both Chrome years, but 2026 entries mostly handle the "dyslexia reader" slice.
5. Games or creative apps where the AI is a mechanic and the model tier matters: Nano as a fast NPC/reaction layer, cloud Gemini plus TTS for set-piece narration, on a phone, played offline between bursts. Crooked Tankard and Turing Werewolf were rewarded; the organizers suggested a multiplayer tabletop game master, but nobody visible has built it in the native-mobile lane with a real offline mode.

Additional candidates if the above are rejected: shared-device/family apps where each member's private data stays local but household summaries go to cloud with consent; on-device pre-screening that decides whether a request needs cloud at all (cost-saving "escalation") shown with real token-cost math; Server-Prompt-Template-driven live tuning during the demo.
