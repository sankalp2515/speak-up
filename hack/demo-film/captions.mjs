// Builds src/captions.json: each voice line split into phrases at its <break> pauses, timed from the measured
// silences in the audio (ffmpeg silencedetect). Usage: node hack/demo-film/captions.mjs
/* global console */
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LINES } from './voice.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const meta = JSON.parse(readFileSync(resolve(here, 'public/vo/lines.json'), 'utf8'));
const out = {};
for (const line of LINES) {
  const m = meta.find((x) => x.id === line.id);
  const file = resolve(here, 'public', m.file);
  const phrases = line.text.split(/<break time="[\d.]+s"\/>/).map((p) => p.trim()).filter(Boolean);
  const src = spawnSync('ffmpeg', ['-hide_banner', '-i', file, '-af', 'silencedetect=n=-38dB:d=0.16', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
  // Speech islands = gaps between silences.
  const starts = [...src.matchAll(/silence_start: ([\d.]+)/g)].map((x) => Number(x[1]));
  const ends = [...src.matchAll(/silence_end: ([\d.]+)/g)].map((x) => Number(x[1]));
  const islands = []; let cur = 0;
  for (let i = 0; i < starts.length; i++) { if (starts[i] - cur > 0.12) islands.push([cur, starts[i]]); cur = ends[i] ?? m.seconds; }
  if (m.seconds - cur > 0.12) islands.push([cur, m.seconds]);
  // Merge islands down (or split evenly) to match the phrase count.
  while (islands.length > phrases.length) { let bi = 0, bg = Infinity; for (let i = 0; i < islands.length - 1; i++) { const g = islands[i + 1][0] - islands[i][1]; if (g < bg) { bg = g; bi = i; } } islands.splice(bi, 2, [islands[bi][0], islands[bi + 1][1]]); }
  while (islands.length < phrases.length) { let bi = 0, bl = 0; islands.forEach((s, i) => { if (s[1] - s[0] > bl) { bl = s[1] - s[0]; bi = i; } }); const [a, b] = islands[bi]; islands.splice(bi, 1, [a, (a + b) / 2], [(a + b) / 2, b]); }
  out[line.id] = phrases.map((p, i) => ({ text: p.replace(/A\.L\.S\./g, 'ALS').replace(/A\.I\./g, 'AI'), from: Number(islands[i][0].toFixed(2)), to: Number(islands[i][1].toFixed(2)) }));
  out[line.id].seconds = m.seconds;
}
writeFileSync(resolve(here, 'src/captions.json'), JSON.stringify({ lines: out, durations: Object.fromEntries(meta.map((x) => [x.id, x.seconds])) }, null, 1));
console.log(Object.entries(out).map(([k, v]) => `${k}: ${v.map((p) => `[${p.from}-${p.to}] ${p.text}`).join(' / ')}`).join('\n'));
