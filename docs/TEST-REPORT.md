# Full product test: 2026-11-30

Live site https://speakup-als.web.app (deployed commit `267a8da`, CI green). Tested as a brand-new user, the way a judge arrives.

## Automated
| Suite | Result |
|---|---|
| Unit tests (core, platform-web, functions) | **119 passed**, coverage gate met |
| Firestore security rules (emulator) | **22 passed** |
| Typecheck + lint | clean |
| Accessibility (axe, WCAG 2.1 A/AA) on landing + 10 app screens | **0 violations** (2 fixed during this test) |
| GitHub Actions | green |

## Live, end to end
| Area | What was checked | Result |
|---|---|---|
| Landing | 10 sections, playable hero card, no broken images, no console errors, no sideways scroll at 1440 and 390 px | Pass |
| Startup | Warm load to a usable Talk screen | **1.7 s** |
| Try it as Sam | New user loads Sam's profile; people chips appear (Priya, Maya, Doctor) | Pass |
| Replies | "Shall we go to the park?" → 4 replies in Sam's voice | Pass: cloud 3.3 s first call, ~1.6 s after (this test browser has no Gemini Nano) |
| Intent | "Not now" → every reply defers ("Rain check on that.") | Pass |
| Who's here | Maya + Not now → "Not right now, pet." | Pass |
| Refine | Funnier → 2 alternatives | Pass |
| Speak / Show to them / memory | Line shown large; overlay closes; conversation memory shows | Pass (speech watchdog fixed, see below) |
| Low energy | 3 short replies | Pass |
| Prepare | Interview: answer, "Lead with the point" kept his words, save, "1 ready" | Pass |
| Partner follow-up | "How did you manage to keep everyone calm during that stressful time?" | Pass |
| Practice | Full hint → recalled → help drops to first words | Pass |
| Prepare → Talk | Prepared answer appears first, tagged "prepared" (checked earlier today) | Pass |
| Caregivers | Invite code created; live status card; care assistant (3 tool calls, staged pack); Help alert live and as push | Pass |
| Speed trial | 5 questions, result card | Pass after fix |
| Phrases, Log, Settings, Your data, Partner screen, Welcome | Render, no errors | Pass |

## Found and fixed during this test
1. **Stale replies (important):** after a new question, the previous question's replies stayed tappable until the new ones arrived. In the Speed trial, four answers were the same line. Now cleared the moment a different question arrives (Talk and trial); steering the same question keeps them. Unit-tested.
2. **Stuck in "speaking":** when the browser drops the speech "end" event, the draft never cleared and nothing was logged. Added a watchdog based on the expected speaking time. Unit-tested.
3. **"Your point is in it" too literal:** "calmly" did not match "calm". Now matches word forms; same for practice recall.
4. **Contrast:** Help button 4.06:1 → 5.9:1; the "Prepare your answers" link in Talk's empty state.

## Not verifiable from here (needs your machine)
- **On-device Gemini Nano badge** in the deployed app (your Chrome with the model downloaded).
- **Microphone:** Listen in Talk, "Say it" in Prepare.
- **Webcam head pointer.**
- **Speaker audio** (voices on your laptop).

## Evaluation against the judging criteria
| Criterion | Assessment |
|---|---|
| Idea / problem | Clear, human, evidence-based: ALS speakers lose the conversation at under 10 wpm. Prepare extends the same promise without a second product. Strong. |
| Technical execution | Real hybrid routing (device → cloud → phrase bank) with privacy invariants, on-device memory, function-calling agent, Cloud Function + FCM push, rules as the API, 119 + 22 tests. Strong; the one gap judges may probe is seeing **On-device** live, so show it in the video. |
| Design / UX | Calm, consistent, accessible (0 axe violations), switch scanning, dwell, head pointer, partner view. Strong. |
| Impact | Speed trial shows ~88–95% faster than typing; scale beyond ALS stated. A real user quote would still help. |

**Verdict: ready for the demo video**, provided the video shows the On-device badge on your Chrome.

## Demo-day setup (so the recording is clean)
1. Use **your Chrome with Gemini Nano** (`--user-data-dir="D:\ChromeNano"`), not the test browser I used (its local log has my test lines).
2. Open `/app/`, press **Prepare on-device AI** if shown, wait for **Gemini Nano ready**.
3. Press **Try it as Sam** once, before recording.
4. In **Prepare → Clinic appointment**, save one answer (e.g. breathing) before recording, so "prepared" appears in Talk on cue.
5. Open the **Caregivers** page in a second window (or on your phone, signed in) for the Help moment.
6. Turn the laptop volume up; pick a natural voice in Settings → Voice.
7. Suggested 3-minute arc: problem (15 s) → Talk with On-device badge + intent + your words (60 s) → Prepare → "prepared" in Talk (40 s) → Help reaches the caregiver (20 s) → privacy + hybrid table (25 s) → speed-trial result (20 s).
