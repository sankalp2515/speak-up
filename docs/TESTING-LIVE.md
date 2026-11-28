# Live checks that need your machine (JR-03, JR-06, JR-07)

These need things only you have: Gemini Nano on your Chrome, a microphone, and your Google account. Each takes about two minutes. Tell Claude what you see and any error text.

## JR-03 · On-device Gemini Nano
1. Use desktop Chrome (the profile where Gemini Nano downloaded earlier: `chrome.exe --user-data-dir="D:\ChromeNano"`). Confirm `chrome://flags/#gemma4-for-built-in-ai` is **Enabled**.
2. Open https://speakup-als.web.app/app/ → if you see **Prepare on-device AI**, press it and wait.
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
