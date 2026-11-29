# Product depth: from "AI suggests replies" to "my words, at my speed"

Written 2026-11-29 after a fresh judge review and a research pass. The current product proves the speed (2 s instead of 30). What it does not yet prove is the thing users and researchers say matters most.

## What the research says (2024–2026)
| Finding | Source |
|---|---|
| Choosing a generated phrase can make AAC users feel the system made the choice for them; authentic communication must originate from the user, especially in serious moments | "Speak Ease", arXiv 2503.17479 (2025) |
| Users fear being seen as lazy or inauthentic; humour, slang and timing are how they keep their identity; ultra-personalisation raises agency, identity and privacy tensions | "I, Robot? Ultra-Personalized AI-Powered AAC", CHI 2026; Valencia et al. |
| For people with limited input, **rejecting or editing a suggestion costs far more than accepting it** | Valencia et al., cited in CHI 2026 |
| Using conversation context builds common ground between the AAC user and the partner | COMPA, CHI 2024 |
| Partner context cuts key presses ~57% (simulation) | SpeakFaster, Nature Communications 2024 |
| Incumbents compete on voice cloning (ElevenLabs, Acapela in TD Snap); their prediction is neural but not generative, and cloud voices need the internet | Tobii Dynavox release notes 1.39–1.40 |

**The gap nobody fills:** fast replies that are provably the user's own, steered by the user's intent, refined in one tap, with zero conversation data leaving the device.

## Status (2026-11-29)
| # | Feature | Status |
|---|---|---|
| 1 | Intent first | **Shipped**: intent chips; intent in prompt + cache key; intent-aware phrase bank offline |
| 2 | One-tap refine | **Shipped**: device first, cloud only if allowed, deterministic "Shorter" offline |
| 3 | Your words memory | **Shipped**: `retrieveOwnLines` on device, 3 lines in the prompt, "your words" tag |
| 4 | Who's here + conversation memory | **Shipped**: people chips + Doctor, register rule, last 8 lines in memory (forgotten after 10 min) |
| 5 | Companion / presence | **Shipped**: "Sam is answering…" in the caregiver console (boolean only, opt-out); **partner view**: last line in very large type, Flip to face someone across the table, or a second window for a TV/monitor, synced on the same device only |
| 6 | Help alert | **Shipped**: top-bar Help, spoken aloud + realtime alert in open consoles + FCM push to caregiver devices when closed (Cloud Function `onHelpAlert`, 30 s burst cooldown, dead tokens pruned) |
| 7 | Caregiver agent | **Shipped**: Gemini function calling, 4 client-side tools, visible trace, staged pack |
| 8 | Personal voice | Installed neural voices (Settings); clone = roadmap |
| 9 | Dwell selection + head pointer | **Shipped**: dwell for eye trackers/head mice; **webcam head pointer** (MediaPipe Face Landmarker, self-hosted WASM, camera never leaves the device) with dwell and Recenter |
| 11 | Prepare → Talk | **Shipped**: scenarios (clinic, family, new person, team meeting, interview, hard conversation, your own); you answer first; voice-preserving edits; partner follow-ups; on-device story bank with a fading cue ladder; prepared answers appear first in Talk. See docs/PREP-PROPOSAL.md |
| 10 | Fatigue-aware pacing | **Shipped**: Low energy (max 3 replies, under 5 words) + automatic suggestion when replies take ≥1.6× the speaker's own usual time (never switched on silently; Not now = 30 min quiet) |

Also fixed: on-device replies falling back to the cloud on a cold model (auto warm-up + `DEVICE_WARMING` skip that never trips the breaker), and streamed replies are kept when only the stream's close is late.

## What we add (ranked by judge impact ÷ build time)

### 1. Intent first, words second (agency) — BUILD NOW
The speaker picks the meaning, the model only finds the words. A row of intent chips above the replies: **Yes · No · Not now · Ask back · Joke · Feeling**. Tapping one re-drafts all four replies with that intent. Answers the #1 research concern directly ("the system chose for me") and costs one selection.
*System:* new prompt slot `intent`, part of the cache key; on-device first.

### 2. One-tap refine (edit cost)
Under the chosen reply: **Shorter · Warmer · Funnier · More detail**. One tap rewrites only that line, on device. Replaces the most expensive action for switch and eye-gaze users (editing) with the cheapest (one selection).
*System:* `refineReply` task in the prompt library; device route only (never cloud: it is conversation content).

### 3. Your words memory (authenticity) — BUILD NOW
Drafts are grounded in **lines the speaker has actually said before**, retrieved on the device from the private log (keyword retrieval over past replies to similar questions), plus learned phrases. A reply that reuses the speaker's own line is marked **"your words"**. The model is told to keep their humour and slang, never to sanitise.
*System:* pure-function retriever in core (`retrieveOwnLines`), 3 examples injected into the on-device prompt; no data leaves the device; exposed in the privacy story ("personalised by your own history, kept on your laptop").

### 4. Who's here (register) and conversation memory — BUILD NOW
Chips from the profile's people (**Priya · Maya · Doctor · Someone new**). Replies to a doctor are clear and factual; to Priya, warm and teasing. The last few turns of the conversation are kept in memory on the device, so replies stay coherent ("Yes, after the match").
*System:* `partner` and `history` slots in the prompt; history stays in memory, never stored.

### 5. Companion screen for the partner (common ground, multi-device)
The partner opens a short link on their phone and sees **"Sam is answering…"** while he composes and **the line he spoke**, large, after he speaks (for noisy rooms and hearing loss). Status only travels while composing; the spoken line is sent peer-to-peer or not at all (default: status only).
*System:* Firestore realtime doc with a typing flag and timestamp, no text by default; second surface strengthens the multi-platform story.

### 6. Help button with caregiver alert (safety)
A large, always-visible **Help** control. One press speaks "I need help" aloud and alerts every caregiver in the circle (Firebase Cloud Messaging push; content-free: "Sam asked for help, 14:02").
*System:* Cloud Function on Blaze (billing is on), FCM tokens per caregiver device, rules-guarded.

### 7. Caregiver agent: appointment prep and weekly insight (cloud, consented, content-free)
An agent for the caregiver or speech therapist: given an upcoming appointment, it prepares a phrase pack, a list of questions to ask, and a one-page summary built **only from content-free counters** (how many replies, how fast, how often on device). Gemini on Vertex AI with structured tool calls (`getUsageCounters`, `savePhrasePack`, `getProfile`).
*System:* Firebase AI Logic function calling, cloud route, caregiver-initiated only.

### 8. Personal voice
Use voices installed on the device (Microsoft neural voices, macOS Personal Voice where the browser exposes it) and, opt-in, an ElevenLabs Impact Program voice clone with an offline fallback voice, mirroring what Tobii Dynavox ships.

### 9. Head pointer and dwell selection (late-stage ALS)
Webcam head tracking on device (MediaPipe Face Landmarker, WASM), dwell-to-select on every control, for people who can no longer use their hands. No video ever leaves the device.

### 10. Fatigue-aware pacing
Fewer, shorter replies and slower scanning late in the day or when selections slow down; all on device.

## Recommendation for the deadline (Mon 14:00 PT)
Build **1, 3 and 4 today** (one coherent story: *intent → your own words → right register*), then **2** if time allows. They change the demo from "AI suggests replies" to "it answers the way I would, and I decide what I mean", answer the published research head-on, stay 100% on-device, and need no new infrastructure. Items 5–10 go on the roadmap slide and in "What's next" on Devpost.
