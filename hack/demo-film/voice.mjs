// Generates every voice line with ElevenLabs (one request per line) into public/vo/, then writes
// public/vo/lines.json with measured durations. Skips lines that already exist (saves credits).
// Usage: node hack/demo-film/voice.mjs [--only id1,id2] [--force]
/* global process, console, fetch, Buffer */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(here, 'public/vo');
mkdirSync(OUT, { recursive: true });
const env = readFileSync(resolve(here, '../../.env'), 'utf8');
const KEY = env.match(/^ELEVENLABS_API_KEY=(.*)$/m)?.[1]?.trim().replace(/^['"]|['"]$/g, '');
if (!KEY) throw new Error('ELEVENLABS_API_KEY missing from .env');

const VOICES = { narrator: 'JBFqnCBsd6RMkjVDRZzb', priya: 'EXAVITQu4vr4xnSDxMaL', sam: 'pqHfZKP75CvOlQylNhV4' };
const SETTINGS = {
  narrator: { stability: 0.55, similarity_boost: 0.8, style: 0.25, use_speaker_boost: true },
  priya: { stability: 0.5, similarity_boost: 0.8, style: 0.3, use_speaker_boost: true },
  sam: { stability: 0.7, similarity_boost: 0.75, style: 0.1, use_speaker_boost: true },
};
const b = (s) => `<break time="${s}s"/>`;

export const LINES = [
  { id: 'p_clinic', who: 'priya', text: 'How was the clinic?' },
  { id: 'n_open', who: 'narrator', text: `Sam has A.L.S. ${b(0.4)} He knows exactly what he wants to say. ${b(0.7)} But a five-word answer takes him thirty-four seconds. ${b(0.9)} By then, ${b(0.4)} the moment's gone.` },
  { id: 'n_fixed', who: 'narrator', text: `Same question. ${b(0.5)} With Speak Up, ${b(0.4)} four replies, ${b(0.3)} in his own words, ${b(0.3)} in seconds.` },
  { id: 's_tired', who: 'sam', text: 'Not bad, honestly. Cracking.' },
  { id: 'n_title', who: 'narrator', text: 'This is Speak Up.' },
  { id: 'n_listen', who: 'narrator', text: `It listens to the person Sam is talking with, ${b(0.3)} right on his laptop.` },
  { id: 'n_choose', who: 'narrator', text: `Sam decides what he means. ${b(0.4)} Yes, ${b(0.2)} no, ${b(0.2)} not now, ${b(0.2)} a joke. ${b(0.6)} Gemini Nano only finds the words, ${b(0.3)} starting from lines he's really said.` },
  { id: 'n_speak', who: 'narrator', text: `One tap, ${b(0.3)} and it's said. ${b(0.5)} Nothing is ever spoken without him.` },
  { id: 's_notnow', who: 'sam', text: "Later, love. Cricket's calling." },
  { id: 'n_prepare', who: 'narrator', text: `For the moments that matter, ${b(0.3)} he prepares the night before. ${b(0.5)} The AI never writes first. ${b(0.6)} At the clinic, ${b(0.3)} his answer is already waiting.` },
  { id: 'n_help', who: 'narrator', text: `And if he needs help, ${b(0.3)} one press reaches Priya's phone.` },
  { id: 'n_private', who: 'narrator', text: `All of this runs on Sam's own laptop, ${b(0.3)} with Gemini Nano, through Firebase A.I. Logic. ${b(0.6)} Wi-Fi off? ${b(0.4)} It still works. ${b(0.6)} On an older phone, it can use Gemini in the cloud, ${b(0.3)} only if he allows it. ${b(0.6)} And what Sam says is stored nowhere.` },
  { id: 'n_proof', who: 'narrator', text: `Thirty-four seconds ${b(0.3)} becomes three. ${b(0.6)} Free for the person who can't speak, ${b(0.3)} on a laptop the family already owns.` },
  { id: 'p_tea', who: 'priya', text: 'Do you want tea or coffee?' },
  { id: 's_black', who: 'sam', text: 'Black, please. Always.' },
  { id: 'n_close', who: 'narrator', text: `Sam is back in the conversation. ${b(0.8)} In his own words.` },
];

const args = process.argv.slice(2);
const only = args.includes('--only') ? args[args.indexOf('--only') + 1].split(',') : null;
const force = args.includes('--force');

const durationOf = (f) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString().trim());

for (const line of LINES) {
  const file = resolve(OUT, `${line.id}.mp3`);
  if (only && !only.includes(line.id)) continue;
  if (existsSync(file) && !force) continue;
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICES[line.who]}?output_format=mp3_44100_128`, {
    method: 'POST',
    headers: { 'xi-api-key': KEY, 'content-type': 'application/json', accept: 'audio/mpeg' },
    body: JSON.stringify({ text: line.text, model_id: 'eleven_multilingual_v2', voice_settings: SETTINGS[line.who] }),
  });
  if (!res.ok) { console.error(line.id, res.status, (await res.text()).slice(0, 300)); process.exit(1); }
  writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  console.log('wrote', line.id);
}
const meta = LINES.map((l) => ({ id: l.id, who: l.who, file: `vo/${l.id}.mp3`, seconds: existsSync(resolve(OUT, `${l.id}.mp3`)) ? durationOf(resolve(OUT, `${l.id}.mp3`)) : null }));
writeFileSync(resolve(OUT, 'lines.json'), JSON.stringify(meta, null, 2));
console.log(meta.map((m) => `${m.id.padEnd(10)} ${m.seconds?.toFixed(2)} s`).join('\n'));
console.log('total', meta.reduce((a, m) => a + (m.seconds ?? 0), 0).toFixed(1), 's; chars', LINES.reduce((a, l) => a + l.text.length, 0));
