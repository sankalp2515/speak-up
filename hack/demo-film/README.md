# Speak Up demo film

A 2:16 film built in Remotion from **real, on-device recordings of the live app** plus motion-graphic scenes. Story, script and sound plan: [PLAN.md](PLAN.md).

## Rebuild it

```bash
# 1. Voice (ElevenLabs; ELEVENLABS_API_KEY in the repo's .env). Skips lines that already exist.
node hack/demo-film/voice.mjs
node hack/demo-film/captions.mjs          # phrase timings from the measured silences

# 2. Sound: synthesized SFX kit + music bed (no downloads, no licences)
node hack/demo-film/sfx.mjs

# 3. App clips: real Chrome with Gemini Nano, full screen, 60 fps desktop capture
#    (close any Chrome using that profile first)
node scripts/record-demo.mjs hack/demo-film/storyboard.mjs --out hack/demo-film/public/clips --profile "D:/ChromeNano" --screen

# 4. Edit and render
cd hack/demo-film && npm install
npx remotion studio src/index.ts           # preview
npx remotion render src/index.ts SpeakUpFilm out/speak-up-demo.mp4 --codec h264 --crf 16
```

## Where things live

| Path | What |
|---|---|
| `src/timeline.ts` | Scene order and lengths, voice cues, sound-effect cues, music start |
| `src/clips.ts` | Where each scene cuts into the app recordings, and the camera moves |
| `src/scenes.tsx` | The 11 scenes |
| `src/lib.tsx` | Layer stack (mesh, grade, grain, vignette), springs, word reveals, pills, the floating app frame, captions |
| `storyboard.mjs` | What the recorder does in the app for each clip |
| `../../scripts/record-demo.mjs` | The human-paced recorder (`.claude/skills/human-demo`) |

## Gemini Nano on this machine
Chrome only downloads Nano when the drive that holds the **browser profile** has 20 GB free. C: has less, so recording uses the `D:\ChromeNano` profile, where the model is installed and reports `available`. Launch it with `--user-data-dir=D:\ChromeNano`; automation tools that pass their own temporary profile, or disable Chrome's component updater, will not see the model.
