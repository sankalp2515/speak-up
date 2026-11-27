# Day-1 speed test: Gemini Nano 4 via Firebase AI Logic
Run 2026-11-27 on the builder's laptop: Windows 11, Chrome 158, GTX 1660 Ti (5,966 MiB VRAM), separate Chrome profile on D:.
Code: `hack/spike-latency/` (throwaway). Raw output: `hack/spike-latency/diag.out`.

## Setup findings (needed for the real build and the README)
- **The hackathon model is Gemma 4 ("Gemini Nano 4").** In Chrome 158 the legacy `nano_v3` component never downloads. Enable `chrome://flags/#gemma4-for-built-in-ai`, restart Chrome, then `initializeDeviceModel()` from a click. It's a 2.3 GB download (about 9 minutes here).
- Chrome's criteria all passed: VRAM 5,966 MiB (3,000 required); disk 591 GB free on D: (20 GB required).
- The model lives in the Chrome profile, so a profile on D: avoids the full C: drive.
- `inferenceSource` came back `on_device` on every call.

## Results: the real path (Firebase AI Logic SDK 13.4.0, ONLY_ON_DEVICE, JSON schema, streaming)
| Task | Calls | Time to first token | Total | Notes |
|---|---|---|---|---|
| 4 reply suggestions | 6 | 1.9–2.1 s | **2.3–2.5 s** | e.g. "What would you like for dinner?" → "Just something simple." / "Pizza sounds alright." / "Nothing much tonight." / "Whatever you fancy." |
| 3 reply suggestions | 6 | 1.9–2.2 s | **2.2–2.5 s** | barely faster |
| Initials → sentence | 4 | 1.9–2.2 s | **2.0–2.3 s** | "t b n g" → "Tired, but good." |
| Profile in prompt, no system prompt | 3 | 1.9–2.1 s | 2.4–2.7 s | no gain |

Quality: replies were short, natural and on-profile (they used the wife's name, coffee and the cricket from the profile). All JSON was valid.

## Where the time goes
- **Generation is fast: about 0.4–0.5 s.** About 1.8 s is overhead *before* the first token.
- The SDK opens a **new on-device session on every call** (by design, in `ChromeAdapterImpl.createSession`). A raw pre-warmed session returned its first token in **78 ms (0.6 s total)**, but later clones in the same test slowed to 2–6 s, so it's not reliable yet.
- Caveat: the test window was hidden behind other apps the whole time, so Chrome may have throttled it. Rerun once with the window visible: open the D: Chrome window and click "3. Run benchmark".

## Verdict: GO, at about 2.3 s, with two UX fixes
The 1.5 s target was missed by about 0.8 s. Switching to initials doesn't help, because the delay is fixed setup cost, not output length. A 2.3 s reply is still a large win for the user. Typing a 5-word reply at under 10 wpm (Trnka 2007) takes about 30 s or more. The honest headline is **"a reply in about 2 seconds instead of about 30"**.

Fixes for the build, all staying inside Firebase AI Logic:
1. **Start generating on the partner's pause, not after the final transcript.** Fire on an interim speech result after about 600 ms of silence, so most of the 2 s overlaps the end of the partner's sentence.
2. **Stream and reveal tiles one by one** with a skeleton shimmer. The first tile is visible at about 2 s.
3. Stretch goal: open an issue or test a session-reuse option in the SDK. Don't bypass Firebase AI Logic (rule risk).
