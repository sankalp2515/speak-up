# Live checks that need your machine (JR-03, JR-06, JR-07)

These need things only you have: Gemini Nano on your Chrome, a microphone, and your Google account. Each takes about two minutes. Tell Claude what you see and any error text.

## JR-03 · On-device Gemini Nano
1. Use desktop Chrome (the profile where Gemini Nano downloaded earlier: `chrome.exe --user-data-dir="D:\ChromeNano"`). Confirm `chrome://flags/#gemma4-for-built-in-ai` is **Enabled**.
2. Open https://speakup-als.web.app/app/ → if you see **Prepare on-device AI**, press it and wait. If Gemini Nano is already downloaded it now loads by itself: the top bar shows **Loading Gemini Nano…** (cloud answers meanwhile, if allowed) and then **Gemini Nano ready**. Ask questions after that.
3. The top bar should say **Gemini Nano ready**. Press **Try it as Sam**, then tap *Should we watch the cricket tonight?*
4. **Pass:** the replies badge says **On-device · ~2–3 s**. Take a screenshot for Devpost.
5. **If it says Cloud:** open DevTools → Console and copy any red lines.

## JR-06 · Listening and drafting on the pause
1. On Talk, press **Listen** and allow the microphone.
2. Say clearly: "Do you want to watch a film tonight?" and stop talking.
3. **Pass:** your words appear under **They said**, and replies start about a second after you pause (before you press anything).
4. Press **Stop**. Choose a reply → it fills **You’ll say** with a short highlight → **Speak** → the button shows **Spoken**.

## JR-07 · Caregiver flow
1. **Caregivers** → **Create an invite code**.
2. In **Join as a caregiver**, type your name and the code → **Join the circle** → sign in with Google (`sankalpwanjari1625@gmail.com`).
3. Edit the notes if you like → **Draft the profile** → review → **Save profile** (badge shows Version 2 if you loaded Sam earlier).
4. Back on **Talk**, ask a question: replies should use the profile (names, cricket, "Righto").
5. Optional: **Build the phrase pack** for "Neurology appointment" → the new phrases appear in **Phrases**.

## Offline (JR-04)
1. Open the app once online, then visit Talk and Phrases.
2. DevTools → Network → **Offline** (or airplane mode) → reload `/app/`.
3. **Pass:** the app opens; with Gemini Nano ready, replies still come **On-device**; phrases still speak.


## New features (2026-11-29)
1. **Intent:** ask a question, tap **No** → all replies decline. Tap **Priya** first → warm/teasing; tap **Doctor** → clear and factual.
2. **Refine:** choose a reply, tap **Funnier** or **Shorter** → pick an alternative.
3. **Your words:** speak a few typed replies, ask a similar question later → a tile may show **your words**.
4. **Help:** open the Caregivers page in a second window (or on the caregiver's phone, signed in), press **Help** in the top bar → "I need help, please come" is spoken and the console shows **Sam asked for help** with a chime (press **Alert this device** once on the caregiver's device and allow notifications).
   **Push with the console closed:** the caregiver signs in with Google, joins the circle, presses **Alert this device**, then closes the tab. Press Help on the speaker's laptop: a notification "Sam asked for help" appears within a few seconds; clicking it opens the console. Presses within 30 s send one push.
5. **Care assistant:** Caregivers → Care assistant → **Ask** → tool calls appear, then a staged phrase pack with **Save**.
6. **Dwell:** Settings → How you control it → **Dwell** → rest the mouse on any button for the dwell time.
7. **Head pointer:** Settings → **Head (webcam)** → allow the camera → move your head; rest on a button to choose it; **Recenter** in the top bar.
9. **Prepare → Talk:** Prepare → Clinic appointment → Next question ("How is your breathing…") → type an answer → **Save to my words**. Go to Talk and type "How's your breathing at night?" → your answer is the first reply, marked **prepared**. Back in Prepare, **Practise** shows the question with a fading hint.
8. **Partner view:** speak a line → **Show to them** (Flip turns it around), or **Partner screen** opens a second window that updates as you speak.
