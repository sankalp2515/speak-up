# Speak Up Prep: practice in your own words

> **Status (2026-11-30): shipped as "Prepare"**, one nav item next to Talk. Framed as the same promise, not a second product: *Talk helps in the moment, Prepare helps before it, and what you prepare comes back in Talk.* The first scenarios are the speaker's own (clinic visit, family visit); interview and meeting scenarios serve anyone. Code: `packages/core/src/application/prep/`, `apps/web/src/app/features/prepare/`.

Proposal, 2026-11-30. Question asked: many people struggle to communicate (interviews, social situations, team meetings), and AI tutors already exist. Is there something different Speak Up could do with its system design, and how would it fit the product?

**Short answer:** yes. One product in the market rehearses your delivery; another feeds you answers live. Neither builds *your own* answers, keeps them private, or works for people whose speech doesn't fit a "fluency" score. Speak Up's engine already does the hard parts (on-device drafting, "your words" memory, one-tap refine, a coach console, content-free metrics). Prep reuses them for a second audience, with one rule turned around: **in Prep the AI never writes your answer first.**

**Recommendation for the hackathon:** keep the submission about ALS. Put Prep in "What's next" as the platform vision (text below), and build the MVP after submission.

---

## 1. What the market looks like (Nov 2026)

| Finding | Source |
|---|---|
| Delivery scoring (pace, filler words, monotone, reading slides) is **free** in Microsoft Speaker Coach (PowerPoint, Teams) | Microsoft support docs |
| Paid rehearsal tools (Yoodli, Orai, Speeko, Wellspoken, VirtualSpeech) compete on the same scorecard plus AI roleplay; Yoodli has moved to enterprise sales enablement | aitoolsbakery.com comparison, 16 Oct 2026; vendor pricing pages |
| **Poised**, the best-known live in-meeting coach, shut down on 8 Oct 2026 | Poised homepage banner, via aitoolsbakery.com and echopitch.io |
| Several coaches upload recordings and may train on them (Orai for non-enterprise users, Yoodli Starter/Pro, Vocal Image) | vendor privacy policies, via aitoolsbakery.com |
| Live "interview copilots" (Cluely "cheat on everything", Final Round AI, Verve) read answers to candidates in real time | TechCrunch; herohunt.ai 2026 guide |
| Recruiters saw live AI use in 35% of interviews; 91% suspected some deception; Google, Amazon, Cisco, McKinsey are moving final rounds back in person | Greenhouse 2026 AI in Hiring report; Business Insider; WSJ, via builtin.com |
| AI-cheating detectors misclassified non-native English writing as AI 61% of the time | Stanford HAI, via thehirehub.ai |

**Reading:** scorecards are a commodity, live nudging didn't survive as a business, and answer-feeding is a trust problem that hurts honest candidates (especially non-native speakers). The open space is *getting better at saying what you actually think*, privately.

## 2. What the evidence says about getting better

| Finding | Source |
|---|---|
| People who wrote with an LLM showed weaker neural engagement over four months; **78% could not quote a passage from their own essay** | Kosmyna et al., "Your Brain on ChatGPT", MIT Media Lab 2025 (arXiv 2506.08872) |
| Heavier AI reliance correlates with more cognitive offloading and lower critical thinking (666 UK adults) | Gerlich 2025 |
| Mock interviews with feedback (behavioral skills training) improve interview performance; video modeling lowered interview anxiety and improved real performance for autistic job seekers | BST studies (college students); Hayes et al. 2015; Smith et al. |
| Interviewers rate **authenticity cues**, and they relate to interview and job performance | Springer, J. Business and Psychology 2024 (181 mock interviews) |
| Generating an answer yourself beats reading one (generation effect, retrieval practice, desirable difficulties) | Bjork; Roediger and Karpicke (classic learning science) |

**Reading:** a coach that hands you a polished answer makes the next real moment harder, not easier. The help that works makes you produce the answer, then improves *yours*, and fades over time.

## 3. Who is left out by today's tools

| Group | Size and need | Source |
|---|---|---|
| Adults who stutter | ~1% of adults; 22–60% meet criteria for social anxiety disorder; 67.6% of 410 workers felt supervisors misjudged their abilities | Iverach et al. 2009; Blumgart 2010; esmed.org review; WeStutter |
| Aphasia, autism, social anxiety, non-native speakers | Need practice without being scored against "fluency"; autistic job seekers benefit from rehearsal and modeling | literature above |
| People who use AAC (our ALS users) | Need *live* help as an accommodation, not just rehearsal | Speak Up research (docs/PRODUCT-DEPTH.md) |

A filler-word counter is harmful for someone who stutters: counting disfluencies trains avoidance, which stuttering therapy works to undo. Today's coaches are built for already-fluent professionals.

## 4. What Speak Up Prep would be

### The core loop: you answer first, the AI improves *your* answer
1. **Set the scene:** interview, standup update, difficult conversation with a manager, first chat at a party. Optionally the **one message I want to land** (the Prep version of our intent chips).
2. **The partner asks.** An on-device roleplay partner (Gemini Nano, the same engine that drafts replies in Talk, turned around) asks, follows up and pushes back. It runs on the laptop, so a rehearsal of your salary talk never leaves it.
3. **You answer, out loud or typed.** No suggestion appears first.
4. **Tighten, don't replace.** Your transcript comes back with one-tap edits, the same mechanism as Talk's refine: *Shorter · Clearer · Add an example · Lead with the point (STAR)*. Every edit must keep your words: the `isOwnWords` check we already ship rejects rewrites that drift from what you said.
5. **Save it to your story bank** (on device): your best answers, in your words.

### The differentiator: a cueing ladder that fades
Speech therapists use a **cueing hierarchy** in aphasia therapy: give the least help that works, then less next time. Prep applies it to your own story bank, using the `retrieveOwnLines` retrieval we already have:
- Level 3: your saved answer in full (first practice)
- Level 2: its first few words
- Level 1: just the theme ("the migration story")
- Level 0: nothing. You've got it.

Every successful recall drops a level, so the help fades as the skill grows. It is the opposite of a copilot, which makes you more dependent each time.

### Inclusive by default
- **You choose what's measured.** "Disfluency-neutral" mode measures what matters (did you make your point, answer length, key points covered) and never counts "um" or repetitions. Pace and fillers are opt-in.
- **Text and speech are equal.** Typing an answer is a first-class way to practise (social anxiety, aphasia, AAC).

### Before and after the moment, not hidden inside it
- **Before:** a **prep pack** for Thursday's interview or standup, the same pipeline as caregiver phrase packs, built from your story bank.
- **After:** a two-minute private reflection ("what landed, what to practise"). Nothing is recorded during the meeting.
- **Live help only as an accommodation.** For people with speech disabilities, Talk *is* live help, and the partner view (big type) already makes it visible to the room. For fluent users, Prep offers no secret live answer feed. This is a deliberate trust position, not a missing feature.

### A coach console, reusing the caregiver console
A speech therapist, career coach or manager can assign scenarios and see **content-free progress** only (sessions, cue level reached, answers saved), never transcripts. The care-assistant agent becomes a **coach agent** with the same tool pattern (`getProgress`, `assignScenario`, `stagePrepPack`).

## 5. How it fits the system we have

| Existing piece | In Talk today | In Prep |
|---|---|---|
| `SpeechInputPort` (on-device recognition) | hears the partner | transcribes your answer |
| `HybridInferenceOrchestrator` (device → cloud → fallback) | drafts replies | roleplay turns and tightening on device; scenario generation in the cloud on request (like topic packs) |
| Prompt library (versioned) | `suggest`, `expand`, `refine` | new tasks: `roleplayTurn`, `tightenAnswer`, `reflect`, `buildScenario` |
| `retrieveOwnLines` / `isOwnWords` | "your words" grounding and tag | story-bank retrieval, cue levels, voice-preservation check on every edit |
| One-tap refine | Shorter, Warmer, Funnier, More detail | Shorter, Clearer, Add an example, Lead with the point |
| Intent chips | Yes, No, Not now… | "the one message I want to land" |
| Phrase / topic packs | appointment phrases | prep packs from your stories |
| Caregiver console + agent (function calling) | profile, packs, Help alerts | coach console, assigned scenarios, coach agent |
| Content-free metrics (increment-only rules) | turns, selections, device share | sessions, cue level, answers saved; never text |
| Firestore rules: no collection accepts conversation content | — | unchanged: transcripts and story bank stay in IndexedDB |

**New code is small and isolated:** a `PrepController` beside `ConversationController` (same store pattern), four prompt templates, a cue-level scheduler (spaced repetition over the story bank), a Prep screen, and two rules blocks (`scenarios`, counter keys). No new infrastructure.

**Privacy story, unchanged and stronger:** competitors upload rehearsal audio and some train on it. Prep's rehearsal, transcripts and story bank never leave the device. The cloud only sees a scenario description you ask it to expand.

## 6. Business fit
- **Speakers never pay** stays true: Prep is free for anyone with a communication disability, the same as Talk.
- Professionals and teams pay for Prep (individual plan; team plan with the coach console). It funds Talk, the same cross-subsidy the pricing section already describes.
- **Distribution:** speech therapists (stuttering, aphasia) are a credible first channel: one SLP brings a caseload, and they already use the coach console pattern.

## 7. Risks and honest limits
- **Focus:** two audiences can blur the story. Mitigation: one brand, two clearly named modes (Talk for "I can't speak at conversation speed", Prep for "I want to say it better"), sharing one engine.
- **Gemini Nano quality for roleplay:** a small model may produce weak follow-ups. Mitigation: short, structured turns, a curated question bank per scenario, and cloud roleplay with explicit consent.
- **Evidence gap:** the cueing ladder is borrowed from aphasia therapy and spaced-repetition research. It still needs its own user test (target: recall without cues by session 4).
- **Not a therapy product:** for stuttering and aphasia, Prep is practice, not treatment. Say so, and invite SLPs in rather than replacing them.

## 8. MVP scope (after submission, about 2–3 days)
1. Prep screen: pick one of 3 scenarios (behavioural interview, standup update, small talk), answer by voice or typing.
2. `roleplayTurn` + `tightenAnswer` on device, with the `isOwnWords` check.
3. Story bank in IndexedDB, with cue levels 3→0 and next-review dates.
4. Disfluency-neutral feedback by default.
5. Content-free progress counters and one coach-console card.

## 9. Ready-to-paste "What's next" line for Devpost
> The same engine has a second audience. **Speak Up Prep** turns the drafting model around: an on-device partner asks interview or meeting questions, you answer in your own words, and one-tap edits tighten *your* answer instead of replacing it. Your best answers become a private story bank with cues that fade as you learn them, the cueing method speech therapists use in aphasia therapy. No secret live answer feed, nothing uploaded, nothing scored against "fluency", and free for anyone with a speech disability.
