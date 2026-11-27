// Throwaway spike: measures Gemini Nano latency through Firebase AI Logic (ONLY_ON_DEVICE).
// Dummy Firebase config: on-device calls never reach Firebase servers.
import { initializeApp } from 'firebase/app';
import { getAI, getGenerativeModel, GoogleAIBackend, InferenceMode } from 'firebase/ai';

const app = initializeApp({ apiKey: 'dummy', projectId: 'dummy-spike', appId: '1:1:web:1' });
const ai = getAI(app, { backend: new GoogleAIBackend() });

const logEl = document.getElementById('log');
const log = (...a) => { const s = a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' '); logEl.textContent += s + '\n'; console.log(s); };
window.__results = { status: 'idle', runs: [], errors: [] };

const PROFILE = 'User: Sam, 58, retired teacher with ALS. Wife Priya, daughter Maya. Loves cricket, black coffee, dry humour. Short, warm replies.';
const repliesSchema = { type: 'array', items: { type: 'string' }, minItems: 4, maxItems: 4 };
const replies3Schema = { type: 'array', items: { type: 'string' }, minItems: 3, maxItems: 3 };

function makeModel(schema, systemText) {
  return getGenerativeModel(ai, {
    mode: InferenceMode.ONLY_ON_DEVICE,
    onDeviceParams: {
      createOptions: {
        expectedInputs: [{ type: 'text', languages: ['en'] }],
        expectedOutputs: [{ type: 'text', languages: ['en'] }],
        initialPrompts: [{ role: 'system', content: systemText }],
      },
      promptOptions: schema ? { responseConstraint: schema, omitResponseConstraintInput: true } : undefined,
    },
  });
}

const sys4 = `${PROFILE}\nYou suggest replies for Sam to say. Return a JSON array of exactly 4 different short replies (max 6 words each) in Sam's voice.`;
const sys3 = `${PROFILE}\nYou suggest replies for Sam to say. Return a JSON array of exactly 3 different short replies (max 5 words each) in Sam's voice.`;
const sysInit = `${PROFILE}\nSam types the first letters of each word he wants. Expand them into ONE short natural sentence he would say in reply. Output only the sentence.`;

const turns = [
  'Do you want tea or coffee?',
  'How are you feeling today?',
  'Should we watch the cricket tonight?',
  'Maya called, she wants to visit Sunday.',
  'Are you in any pain right now?',
  'What would you like for dinner?',
];
const initials = [['Do you want tea or coffee?', 'b c p'], ['How are you feeling today?', 't b n g'], ['What would you like for dinner?', 's d p'], ['Are you in any pain right now?', 'n j t']];

let m4, m3, mInit;
document.getElementById('check').onclick = async () => {
  try {
    const a = await LanguageModel.availability({ expectedInputs: [{ type: 'text', languages: ['en'] }], expectedOutputs: [{ type: 'text', languages: ['en'] }] });
    window.__results.availability = a; log('LanguageModel.availability =', a);
    if (LanguageModel.params) { const p = await LanguageModel.params(); log('params', p); }
  } catch (e) { window.__results.availability = 'ERROR ' + e.message; log('availability error', e.message); }
};

document.getElementById('init').onclick = async () => {
  window.__results.status = 'initializing';
  try {
    m4 = makeModel(repliesSchema, sys4); m3 = makeModel(replies3Schema, sys3); mInit = makeModel(null, sysInit);
    const t0 = performance.now();
    await m4.initializeDeviceModel(p => { window.__results.progress = p; });
    window.__results.initMs = Math.round(performance.now() - t0);
    window.__results.status = 'ready'; log('device model ready in', window.__results.initMs, 'ms');
  } catch (e) { window.__results.status = 'init-error'; window.__results.errors.push('init: ' + e.message); log('init error', e.message); }
};

async function timeCall(label, model, prompt) {
  const t0 = performance.now(); let ttft = null; let text = '';
  const res = await model.generateContentStream(prompt);
  for await (const chunk of res.stream) { if (ttft === null) ttft = performance.now() - t0; text += chunk.text(); }
  const total = performance.now() - t0;
  const src = (await res.response).inferenceSource;
  const r = { label, prompt, ttft: Math.round(ttft), total: Math.round(total), chars: text.length, src, text: text.trim() };
  window.__results.runs.push(r); log(`${label} | ttft ${r.ttft}ms | total ${r.total}ms | ${src} | ${r.text}`);
  return r;
}

// Diagnostic: is the delay session creation (SDK makes a new session per call) or the model?
async function rawTime(label, getSession, prompt, opts) {
  const t0 = performance.now(); let ttft = null; let text = '';
  const s = await getSession(); const tSess = performance.now() - t0;
  for await (const c of s.promptStreaming(prompt, opts)) { if (ttft === null) ttft = performance.now() - t0; text += c; }
  s.destroy();
  const r = { label, sessionMs: Math.round(tSess), ttft: Math.round(ttft), total: Math.round(performance.now() - t0), text: text.trim() };
  window.__results.runs.push(r); log(`${label} | session ${r.sessionMs}ms | ttft ${r.ttft}ms | total ${r.total}ms | ${r.text}`);
}
document.getElementById('diag').onclick = async () => {
  window.__results.status = 'running'; window.__results.runs = [];
  try {
    const io = { expectedInputs: [{ type: 'text', languages: ['en'] }], expectedOutputs: [{ type: 'text', languages: ['en'] }] };
    const opts = { responseConstraint: repliesSchema, omitResponseConstraintInput: true };
    const fresh = () => LanguageModel.create({ ...io, initialPrompts: [{ role: 'system', content: sys4 }] });
    const base = await fresh(); await base.prompt('Partner said: "Hi"', opts); // warm
    for (const t of turns) await rawTime('raw-warm-clone', () => base.clone(), `Partner said: "${t}"`, opts);
    // Through Firebase AI Logic with the SDK's documented provider (window.LanguageModel) wrapped so
    // create() returns a clone of a warm session: still the Firebase AI Logic call path.
    const realLM = window.LanguageModel;
    window.LanguageModel = { availability: o => realLM.availability(o), params: () => realLM.params?.(), create: async () => base.clone() };
    const mWarm = getGenerativeModel(ai, { mode: InferenceMode.ONLY_ON_DEVICE, onDeviceParams: { createOptions: io, promptOptions: opts } });
    window.LanguageModel = realLM;
    for (const t of turns) await timeCall('fb-warm-clone', mWarm, `Partner said: "${t}"`);
    window.__results.status = 'done'; log('DIAG DONE');
  } catch (e) { window.__results.status = 'run-error'; window.__results.errors.push('diag: ' + e.message); log('diag error', e.message); }
};

document.getElementById('run').onclick = async () => {
  window.__results.status = 'running';
  try {
    if (!m4) { m4 = makeModel(repliesSchema, sys4); m3 = makeModel(replies3Schema, sys3); mInit = makeModel(null, sysInit); }
    await timeCall('warmup', m4, 'Partner said: "Good morning!"');
    for (const t of turns) await timeCall('4-replies', m4, `Partner said: "${t}"`);
    for (const t of turns) await timeCall('3-replies', m3, `Partner said: "${t}"`);
    for (const [t, i] of initials) await timeCall('initials', mInit, `Partner said: "${t}"\nSam typed initials: ${i}`);
    window.__results.status = 'done'; log('DONE');
  } catch (e) { window.__results.status = 'run-error'; window.__results.errors.push('run: ' + e.message); log('run error', e.message, e.stack); }
};
