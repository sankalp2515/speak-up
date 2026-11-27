# Speak Up: Validation verdict (Gate 4)
2026-11-26. Sources: research/aac-validation.md, research/speakup-tech.md, research/judge-panel.md.

## Verdict: GO, with 3 conditions
The judge panel scored three concepts out of 5:
- Speak Up 3.67 (Tech 3.67, Design 3.33, Impact 4.00, Idea 3.67)
- CareCircle 3.08
- Paste Guard 3.00, sunk by 9+ similar entries

**Conditions:**
1. **Day-1 kill test.** Nano through Firebase AI Logic must return replies in about 1.5 s or less on this laptop (GTX 1660 Ti). If it can't, keep the concept and switch the core loop to *initials → sentence expansion*: shorter output, same stack. Never bypass Firebase AI Logic (that breaks the rules).
2. **Proof on camera.** Run the same scripted 5-turn conversation twice with a real access method (single-switch scanning on Space, or dwell-click). First spell it letter by letter, then use Speak Up. The app counts selections and seconds per turn. That number is the Impact story.
3. **The user steers, the model drafts.** Replies are conditioned on a few typed initials. Nothing is spoken without a choice, every reply is editable, a log tags each line as typed, edited or suggested, and suggestions can be switched off.

## Who it's for
- **Beachhead:** adults with early- to mid-stage ALS who can still use a keyboard, switch or eye gaze. They use the Windows laptop they already own while waiting for a funded device. (That timing rests on an anecdote: verify it or soften it.)
- **Second user:** the caregiver or speech-language pathologist (SLP), who builds the profile in the cloud console.
- **Out of scope:** children, symbol-based users, aphasia, ICU.

## Evidence
| Claim | Source |
|---|---|
| AAC under 10 wpm vs 150–200 wpm for speech | Trnka et al., ACL 2007 |
| 80–95% of people with ALS lose functional speech | PMC3096454 |
| Dedicated speech devices cost about $6–9k; Medicare needs an SLP evaluation and doesn't cover tablets | CMS SGD compliance page |
| Partner-turn context saved 57% of motor actions (simulation only) | Google SpeakFaster, PMC11530652 |
| No shipping product does live partner context + on-device style replies + offline + caregiver console | aac-validation.md table |
| Do NOT quote "30–50% abandon AAC" (unverified) | Phillips & Zhao 1993 says 29.3% across all assistive tech |

## Hybrid split (the Tech story)
| Feature | Where | Why |
|---|---|---|
| Partner speech → text | Chrome Web Speech with processLocally (not AI Logic) | Private, offline. Say this honestly. |
| Initials + partner turn → 3–4 replies | **On-device** Nano, PREFER_ON_DEVICE, JSON schema | Hundreds of calls a day: needs to be instant, free, private, and work offline |
| Long intake → style profile and topic packs | **Cloud** Gemini (ONLY_IN_CLOUD) | Rare, long context, done in advance ("prepare online, serve offline") |
| Same app on iPhone | Cloud fallback | No Nano on iOS. The source indicator shows it. |
| Profile, phrase bank, prompt versions | Firestore + Auth + Remote Config; App Check on | Real reasons, not decoration |

## What NOT to build
Scene photo, webcam eye tracking, cloud TTS or voice cloning, audio through Firebase, Chrome extension, Android, syncing transcripts to the cloud, auto-speak, a "4 modes" router screen.

## Real-product view (beyond the hackathon)
- About 3/5 as a business today. The niche is about 26k US ALS users, and Medicare pays for dedicated devices.
- The most durable route is **licensing the engine into Windows AAC software** (Grid 3, TD Snap) or selling through ALS clinics and SLPs, not a consumer subscription.
- Before investing past the hackathon: interview 5–10 ALS caregivers and 3–5 SLPs, and find out why Cognixion retired Speakprose.

## Laptop setup note
C: has 6.6 GB free. Nano needs 22 GB or more free on the drive holding the Chrome profile. Run Chrome with `--user-data-dir="D:\ChromeNano"`, or free space on C:.
