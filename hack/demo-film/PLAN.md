# Speak Up demo film: story, narration, sound and motion plan

Target: **2:50**, 1920×1080, 30 fps (60 fps for app captures). Built in Remotion from real app recordings plus motion-graphic scenes. Narration by ElevenLabs.

## 1. What the research says, and what we take from it

**The Gemini playbook PDF** (Cohan's *Great Demo!*, Wistia, ngram, Moonb):
- Open on the pain in plain words within 0–10 s, and show the finished result by 10–30 s ("show the meal before chopping the onions").
- Then two or three decisive moves, then one proof and **one** call to action.
- A visual change every 5–7 s and a narrative reset every 30–60 s. No dead air.
- Narrate outcomes, not clicks. No jargon. Real names and data. Captions on. Readable on a phone.

**What the PDF does not cover,** and this plan adds:
- the voice itself (pace, pauses, emphasis, emotion);
- an emotional arc with a character;
- the music and sound design;
- how to make one product idea feel inevitable rather than listed.

**The six reference videos:**

| Video | What it does well | What we take |
|---|---|---|
| Fostr AI explainer | Opens on a **real person, frustrated**, then abstract motion: "AI is everywhere, but too often it's scattered." Short sentences, one keyword in a highlight pill ("Not *someone* else's"), product UI floated on a soft gradient. | A human opens the film. One highlighted word per line. UI shown as a floating, tilted card. |
| SKUVE (Zelios) | **Kinetic type**: "Shoppers don't want to browse a store." typed live with a caret. Every line under 7 words. A typed search box becomes the demo. | Our hook is literally a **typing caret** (the pain is typing). Lines of 3–7 words. |
| Snowfire launch | Mostly music. "All *separate*" on black, then a burst of colour. Rhythm-cut to the beat. | One stark black beat for the problem, then a colour burst for the product. Cuts on the music. |
| Clino promo | "Meet X" structure. Every feature is one screen, one zoom, one phrase. Phone notification mock-up. | The Help alert as an animated phone notification. One feature = one zoom = one sentence. |
| Claude Obsidian 2.0 (creator) | Bold first-second claim, then "the real problem", then a promise of what you'll see. | The first spoken line names the stakes, not the product. |
| Viral talking-head edit | Captions word by word, zoom punch-ins on key words, B-roll cutaways, constant small motion. | Word-synced captions, a punch-in zoom on the key phrase in each scene. |

## 2. The story in one line
> *Sam knows exactly what he wants to say. The conversation won't wait 34 seconds. Speak Up gives him his words in two.*

Arc: **pain (34 s of silence) → the same moment, fixed → how (Listen, Choose, Speak) → the moments that matter (Prepare, Help) → why it's trustworthy (on-device, private) → proof → the same kitchen, now laughing.** The film starts and ends on the same question, so the change is felt, not explained.

## 3. Voices (ElevenLabs, `eleven_multilingual_v2`)

| Role | Voice | Why |
|---|---|---|
| **Narrator** | George: warm, captivating storyteller (British, middle-aged) | Calm authority without hype. Reads as documentary, not advert. Families trust it; judges hear seriousness. |
| **Priya** (Sam's wife) | Sarah: mature, reassuring | Warm and natural, the partner's side of the conversation |
| **Sam's spoken line** | Bill: wise, mature, crisp | An older man's voice for the lines Speak Up says for him. (In the app this is the laptop's text-to-speech. The video credits say the voices are dramatised.) |

**Delivery rules for the narrator:**
- 135–145 words a minute, slower than ads. Stability 0.55, style 0.25, speaker boost on.
- Short sentences. A **pause is a beat**: `<break time="0.6s"/>` before the key phrase of each scene, 1.0 s after a punchline. Lines are generated separately so Remotion controls every gap.
- **The emphasis word** in each line is the one on screen in the highlight pill (for example "two seconds", "his own words", "stored nowhere").
- Lower and quieter in the cold open. Lifted, with a smile, from the title. Soft and slower at the close.

## 4. Script with timings

> **N** = narrator · **P** = Priya · **S** = Sam's spoken line · `[0.6]` = pause in seconds · ***bold italic*** = the word that also appears on screen

| Time | Scene | Visual | Audio |
|---|---|---|---|
| 0:00–0:15 | **1. Cold open: 34 seconds** | Near-black. A speech bubble types in: "How was the clinic?" A caret blinks, then letters appear painfully slowly. A huge mono timer climbs 0.0 → 34.0. Priya's bubbles stack up and grey out ("Sam?", "I'll put the kettle on."). The reply finishes alone. | Room tone. **P**: "How was the clinic?" Key-click ticks per letter, slowing. **N** (low): "Sam has ALS. [0.4] He knows exactly what he wants to say. [0.7] But a five-word answer takes him ***thirty-four seconds***. [0.9] By then, [0.4] the moment's gone." Low drone swell. |
| 0:15–0:29 | **2. The same moment, fixed** | Reverse-whoosh: the timer spins back to 0.0 and the screen floods to warm paper. **Real app recording**: the question appears, four replies land in 2.4 s (the counter stops on 2.4), the cursor taps one, Speak. | Reverse swoosh, then a bass hit on the colour flip. **N**: "Same question. [0.5] With Speak Up, [0.4] four replies, [0.3] in ***his own words***, [0.3] in two seconds." Click. **S**: "Tired, but the doctor was pleased." |
| 0:29–0:36 | **3. Title** | The logo's three bars pulse like a voice, and the wordmark "Speak Up" assembles. Tagline: *Two seconds to answer.* | Music enters (warm piano and pad). **N**: "This is Speak Up." Shimmer. |
| 0:36–0:48 | **4a. Listen** | Chapter chips: **1 Listen** · 2 Choose · 3 Speak. The app's "They said" card fills as Priya speaks, with a punch-in zoom. | **N**: "It listens to the person Sam is talking with, [0.3] right on his laptop." |
| 0:48–1:07 | **4b. Choose** | Chip **2 Choose**. Zoom to "I mean". The cursor arcs to **Not now**, and the replies re-draft. A highlight pill reads *He chooses the meaning.* Zoom to the **your words** tag. | **N**: "Sam decides what he means. [0.4] Yes, [0.2] no, [0.2] not now, [0.2] a joke. [0.6] Gemini Nano only finds the words, [0.3] starting from ***lines he's really said***." Soft clicks on each tap. |
| 1:07–1:17 | **4c. Speak** | Chip **3 Speak**. Tap, then the "Show to them" large-type card. | **N**: "One tap, [0.3] and it's said. [0.5] Nothing is ever spoken ***without him***." **S**: "Not right now, love. After the cricket." |
| 1:17–1:36 | **5. Prepare** | A night-blue tint, "Wednesday, 9 pm". The Prepare screen: his answer types in with a human rhythm, **Clearer** is tapped, Save. A whip-pan to "Thursday, clinic": the first tile is tagged **prepared**. | **N**: "For the moments that matter, [0.3] he prepares the night before. [0.5] The AI never writes first. [0.6] At the clinic, [0.3] ***his answer is already waiting***." |
| 1:36–1:46 | **6. Help** | The Help button is pressed. An animated phone in Priya's hand lights up: "Sam asked for help." | Pop. **N**: "And if he needs help, [0.3] one press reaches Priya's phone." Notification chime. |
| 1:46–2:12 | **7. Private by design** | Night scene. An isometric laptop, a glowing **Gemini Nano** chip and the words flowing inside. A Wi-Fi icon switches **off**, and drafting continues. A dashed lane to a cloud, labelled *only if he allows*. A "Stored nowhere" stamp. Small logos: Gemini Nano, Firebase AI Logic. | Riser into the scene. **N**: "All of this runs on Sam's own laptop, [0.3] with Gemini Nano through Firebase AI Logic. [0.6] Wi-Fi off? [0.4] It still works. [0.6] On an older phone, it can use Gemini in the cloud, [0.3] only if he allows it. [0.6] And what Sam says is ***stored nowhere***." Stamp thud. |
| 2:12–2:32 | **8. Proof** | Split screen. Typing 34.0 s vs Speak Up 3.4 s, with the bars racing. Three counters land in sequence: **10× faster**, **$0** (vs $6–9k devices), **0 words** sent to a server. | Ticks while the counters run, then a hit on each. **N**: "Thirty-four seconds [0.3] becomes three. [0.6] Free for the person who can't speak, [0.3] on a laptop the family ***already owns***." |
| 2:32–2:50 | **9. Close** | The warm photo of the couple (Ken Burns), with a Priya bubble: "Do you want tea or coffee?" A reply tile is chosen. Then a slow fade to the end card: the logo, "Speak Up · free for speakers", **speakup-als.web.app**, "Built with Gemini Nano + Firebase AI Logic". | **P**: "Do you want tea or coffee?" **S**: "Black, please. Always." [1.0] **N** (soft, slower): "Sam is back in the conversation. [0.8] ***In his own words.***" The music resolves on the end card. |

About 330 narrator words. Total ElevenLabs use is about 2,000 characters, within the free plan's remaining 5,600.

## 5. Sound design
- **Music:** a warm, sparse felt-piano and pad bed at about 84 BPM, built from synthesized tones (no licensing). It is silent in the cold open (only room tone and a low drone), enters on the title, lifts at Proof and resolves on the end card. It sits at -20 dB under the voice, ducked a further 6 dB while anyone speaks.
- **SFX kit** (synthesized WAVs): key tick, soft UI click, whoosh, reverse whoosh, bass hit, shimmer, pop, notification chime, stamp thud, riser. SFX start 2–3 frames **before** the visual lands.
- **Silence as a tool:** 0.5 s of near-silence before "the moment's gone" and before the final line.

## 6. Motion language (matches the landing page)
- Palette: paper #F3F0EA, ink #151412, **coral #FF5B2E as the only hero colour** (Sam's voice), on-device green #2FA36B, cloud blue #4C78F0, night #121110. Fonts: Instrument Serif (display), Onest (UI), JetBrains Mono (numbers).
- Every scene uses five layers: a drifting mesh background, assets (app captures as tilted, floating browser cards), type and graphics, a soft grade, and grain plus vignette.
- Entrances use springs (opacity + rise + scale), staggered 3–5 frames. Exits are about twice as fast.
- **App walkthrough:** human cursor (Bézier arcs, a 200 ms hover before each click, a coral ripple on click). Typing at 45–90 ms per key. Smooth eased scrolling. Punch-in zooms (1.0 → 1.6) on the active control, with a soft spotlight dimming the rest.
- One highlight pill per scene behind the spoken key phrase. Word-synced captions at the bottom.
- A visual change at least every 5 s. A hold of 15–20 still frames after each big hit.

## 7. Honesty rules for this film
- Every "on-device" claim is shown over a capture whose badge says **On-device**. The Talk captures are therefore re-recorded in Chrome once Gemini Nano is ready. Until then, the draft uses the current captures, and the claims over them are marked for the swap.
- The phone notification is a clearly stylised animation, not a fake screen recording.
- Sam is a composite persona. The end card or description says "dramatised voices; Sam is a composite persona".

## 8. Build pipeline
1. `scripts/record-demo.mjs` (the human-demo skill): human cursor, typing, eased scroll, CDP screencast, 1440×900 at 2×, encoded to 60 fps MP4.
2. `hack/demo-film/voice.mjs`: one ElevenLabs request per line, saved to `public/vo/*.mp3` with measured durations.
3. `hack/demo-film/sfx.mjs`: synthesizes the SFX kit and music bed.
4. A Remotion project in `hack/demo-film/`: scenes per the table, timings driven by the measured voice-over lengths.
5. Render, extract frames, inspect, fix, re-render (the skill's verification loop).
