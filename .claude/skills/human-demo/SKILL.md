---
name: human-demo
description: Record smooth, human-paced product walkthrough clips of a web app (no teleporting cursor, machine-speed typing or jumpy scrolls) with Playwright, a CDP screencast and FFmpeg. Use when asked to record a demo, walkthrough, screen capture or B-roll of the app for a video.
---

# Human-paced demo recording

`scripts/record-demo.mjs` drives the real app in Chrome and records it so it looks like a calm person using it.

| Requirement | How it's met |
|---|---|
| Cursor overlay with click ripples | An init script injects an SVG arrow cursor and a coral ripple on every press, into every page. |
| Natural mouse paths | `moveTo` follows an eased cubic Bézier arc with a random bend. Duration grows with distance, and every click has a 200 ms hover first. |
| Human typing | `type` uses 45–90 ms per key, with longer gaps after spaces and punctuation. |
| No scroll glitches | `reveal` and `scrollTo` use an injected `requestAnimationFrame` ease-in-out helper. Native `scrollIntoView` is never used, and smooth scrolling is forced off so the two never fight. |
| 1440×900 at 2×, 60 fps MP4 | A CDP screencast captures 2880×1800 frames with Chrome's own timestamps. FFmpeg's concat demuxer re-times them to a constant 60 fps H.264 (CRF 16). A 1 px rAF ticker keeps frames flowing during still holds. |

## Write a storyboard

```js
// hack/demo-film/storyboard.mjs
export default async function (demo) {
  await demo.page.goto('https://speakup-als.web.app/app/');
  await demo.ready();
  await demo.clip('talk', async (d) => {
    await d.click('.who button:has-text("Priya")');
    await d.type('#said', 'How was the clinic?');
    await d.page.keyboard.press('Enter');
    await d.page.locator('.tiles .tile:not(.skeleton)').nth(3).waitFor();
    await d.beat(1200);                       // a reading beat after every result
    await d.click('.intents button:has-text("Not now")');
  });
}
```

Run it:
```bash
node scripts/record-demo.mjs hack/demo-film/storyboard.mjs --out hack/demo-film/public/clips
node scripts/record-demo.mjs <story> --profile "<Chrome user-data-dir>" --headful   # e.g. a profile with Gemini Nano
```

## Pacing rules
- **Reading beats:** wait 400–800 ms after a page change and 1000–1500 ms after any result the viewer must read, using `d.beat(ms)`.
- **One idea per clip.** Record short clips (8–25 s) and assemble them in the editor (Remotion), never one long take.
- **Real, recognisable data.** Use the sample person's names and real questions, never "Test user".
- **Honest state.** Never crop out a status badge to hide what really happened. If a claim needs a state (for example on-device), record in a browser that is really in that state.
- Close the real Chrome before using `--profile` on its user-data-dir. Chrome locks a profile while it is open.
