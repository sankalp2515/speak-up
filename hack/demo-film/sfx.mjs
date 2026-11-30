// Synthesizes the film's sound: an SFX kit and a warm piano + pad music bed, as 16-bit WAVs.
// Deterministic, no downloads, no licensing. Usage: node hack/demo-film/sfx.mjs
/* global console, Buffer */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SR = 44100;
const OUT = resolve(dirname(fileURLToPath(import.meta.url)), 'public/sfx');
mkdirSync(OUT, { recursive: true });

// Seeded noise so every render is identical.
let seed = 7;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;

function wav(name, L, R = L) {
  const n = L.length; const buf = Buffer.alloc(44 + n * 4);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 4, 4); buf.write('WAVE', 8); buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 4, 40);
  let peak = 0; for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  const g = peak > 0.98 ? 0.98 / peak : 1;
  for (let i = 0; i < n; i++) { buf.writeInt16LE(Math.round(L[i] * g * 32767), 44 + i * 4); buf.writeInt16LE(Math.round(R[i] * g * 32767), 46 + i * 4); }
  writeFileSync(resolve(OUT, `${name}.wav`), buf); console.log('wrote', name, (n / SR).toFixed(2), 's');
}
const len = (s) => Math.round(s * SR);
const lowpass = (x, cutoff) => { const a = 1 - Math.exp((-2 * Math.PI * cutoff) / SR); let y = 0; return x.map((v) => (y += a * (v - y))); };
const highpass = (x, cutoff) => { const lp = lowpass(x, cutoff); return x.map((v, i) => v - lp[i]); };
function reverb(x, mix = 0.25, decay = 0.6) {
  const delays = [1557, 1617, 1491, 1422, 1277, 1356].map((d) => d * 1.4 | 0);
  const out = new Float32Array(x.length);
  for (const d of delays) { const buf = new Float32Array(d); let p = 0; for (let i = 0; i < x.length; i++) { const y = buf[p]; buf[p] = x[i] + y * decay; out[i] += y / delays.length; p = (p + 1) % d; } }
  return x.map((v, i) => v * (1 - mix) + out[i] * mix * 2.2);
}

// ---------- SFX ----------
{ // key tick: short filtered click
  const x = new Float32Array(len(0.05)); for (let i = 0; i < x.length; i++) x[i] = rnd() * Math.exp(-i / (SR * 0.004));
  wav('tick', highpass(x, 2500).map((v) => v * 0.5));
}
{ // ui click: two-layer, a body and a snap
  const x = new Float32Array(len(0.09)); for (let i = 0; i < x.length; i++) { const t = i / SR; x[i] = Math.sin(2 * Math.PI * 1800 * t) * Math.exp(-t / 0.012) * 0.6 + rnd() * Math.exp(-t / 0.003) * 0.5; }
  wav('click', x.map((v) => v * 0.7));
}
function whoosh(dur, rise) {
  const x = new Float32Array(len(dur)); let lp = 0;
  for (let i = 0; i < x.length; i++) { const k = i / x.length; const env = rise ? Math.pow(k, 2.2) * (1 - Math.pow(k, 12)) : Math.sin(Math.PI * Math.pow(k, 0.6)); const c = 0.02 + 0.25 * (rise ? k : Math.sin(Math.PI * k)); lp += c * (rnd() - lp); x[i] = lp * env * 2.2; }
  return x;
}
wav('whoosh', whoosh(0.55, false));
{ const w = whoosh(0.7, true); wav('reverse', w); }
{ // bass hit: sine pitch drop with a little click
  const x = new Float32Array(len(1.2)); let ph = 0;
  for (let i = 0; i < x.length; i++) { const t = i / SR; const f = 42 + 90 * Math.exp(-t / 0.05); ph += (2 * Math.PI * f) / SR; x[i] = Math.sin(ph) * Math.exp(-t / 0.45) + rnd() * Math.exp(-t / 0.004) * 0.25; }
  wav('hit', x);
}
{ // shimmer: high bell partials with reverb
  const x = new Float32Array(len(2.2));
  [1568, 2093, 2637, 3136].forEach((f, j) => { for (let i = 0; i < x.length; i++) { const t = i / SR - j * 0.06; if (t < 0) continue; x[i] += Math.sin(2 * Math.PI * f * t) * Math.exp(-t / 0.5) * 0.18; } });
  wav('shimmer', reverb(x, 0.45, 0.7));
}
{ // pop: pitch-up blip
  const x = new Float32Array(len(0.14)); let ph = 0;
  for (let i = 0; i < x.length; i++) { const t = i / SR; ph += (2 * Math.PI * (500 + 900 * (t / 0.14))) / SR; x[i] = Math.sin(ph) * Math.exp(-t / 0.04) * 0.7; }
  wav('pop', x);
}
{ // notification chime: two soft bell notes
  const x = new Float32Array(len(1.6));
  [[0, 1318.5], [0.14, 1760]].forEach(([at, f]) => { for (let i = 0; i < x.length; i++) { const t = i / SR - at; if (t < 0) continue; x[i] += (Math.sin(2 * Math.PI * f * t) + 0.3 * Math.sin(2 * Math.PI * f * 2.01 * t)) * Math.exp(-t / 0.35) * 0.35; } });
  wav('chime', reverb(x, 0.3, 0.6));
}
{ // stamp thud: low body + paper noise
  const x = new Float32Array(len(0.6)); let ph = 0;
  for (let i = 0; i < x.length; i++) { const t = i / SR; ph += (2 * Math.PI * (70 + 60 * Math.exp(-t / 0.03))) / SR; x[i] = Math.sin(ph) * Math.exp(-t / 0.12) * 0.9 + rnd() * Math.exp(-t / 0.02) * 0.35; }
  wav('thud', x);
}
{ // riser: noise sweep + rising tone, 1.6 s
  const x = whoosh(1.6, true); let ph = 0;
  for (let i = 0; i < x.length; i++) { const k = i / x.length; ph += (2 * Math.PI * (180 + 700 * k * k)) / SR; x[i] = x[i] * 0.7 + Math.sin(ph) * 0.12 * k * k; }
  wav('riser', x);
}
{ // low drone for the cold open, 15 s, slowly beating
  const x = new Float32Array(len(15));
  for (let i = 0; i < x.length; i++) { const t = i / SR; const env = Math.min(1, t / 3) * Math.min(1, (15 - t) / 1.5); x[i] = (Math.sin(2 * Math.PI * 55 * t) + 0.6 * Math.sin(2 * Math.PI * 55.4 * t) + 0.25 * Math.sin(2 * Math.PI * 110.3 * t)) * 0.22 * env; }
  wav('drone', lowpass(x, 400));
}
{ // room tone: very quiet brown noise
  const x = new Float32Array(len(15)); let b = 0; for (let i = 0; i < x.length; i++) { b = (b + rnd() * 0.02) * 0.995; x[i] = b * 0.6; }
  wav('room', lowpass(x, 900));
}

// ---------- Music bed: felt piano + warm pad, 84 BPM ----------
{
  const BPM = 84; const beat = 60 / BPM; const bars = 50; const dur = bars * 4 * beat + 6;
  const L = new Float32Array(len(dur)); const R = new Float32Array(len(dur));
  const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);
  // Dmaj9 – Bm7 – Gmaj7 – A(add9) in D: warm, hopeful, unresolved until the last bar.
  const chords = [[50, 57, 61, 64, 66], [47, 54, 57, 61, 62], [43, 50, 54, 57, 62], [45, 52, 57, 59, 64]];
  const piano = (start, m, vel, pan) => {
    const f = midi(m); const n0 = len(start); const n = len(4.5);
    for (let i = 0; i < n && n0 + i < L.length; i++) {
      const t = i / SR; const env = (1 - Math.exp(-t / 0.004)) * Math.exp(-t / (1.1 + 300 / f));
      const s = (Math.sin(2 * Math.PI * f * t) + 0.35 * Math.sin(2 * Math.PI * 2 * f * t) * Math.exp(-t / 0.6) + 0.12 * Math.sin(2 * Math.PI * 3.01 * f * t) * Math.exp(-t / 0.3)) * env * vel;
      L[n0 + i] += s * (1 - pan); R[n0 + i] += s * (1 + pan);
    }
  };
  for (let bar = 0; bar < bars; bar++) {
    const c = chords[bar % 4]; const t0 = bar * 4 * beat;
    // Pad: detuned sines on the chord, slow swell
    for (const m of c.slice(0, 4)) {
      const f = midi(m + 12); const n0 = len(t0); const n = len(4 * beat + 1.5);
      for (let i = 0; i < n && n0 + i < L.length; i++) {
        const t = i / SR; const env = Math.min(1, t / 1.2) * Math.min(1, (4 * beat + 1.5 - t) / 1.5);
        const s = (Math.sin(2 * Math.PI * f * t) + Math.sin(2 * Math.PI * f * 1.004 * t)) * 0.018 * env;
        L[n0 + i] += s; R[n0 + i] += s * 0.9;
      }
    }
    // Bass on beat 1, piano arpeggio on the off-beats (sparser in the first 4 bars)
    piano(t0, c[0] - 12, 0.32, 0);
    const pattern = bar < 4 ? [0, 2] : [0, 1, 1.5, 2, 3, 3.5];
    pattern.forEach((p, j) => piano(t0 + p * beat, c[1 + (j % 4)] + 12, 0.16 + (j === 0 ? 0.04 : 0), j % 2 ? 0.3 : -0.3));
  }
  // Final resolve: D major chord, long.
  const tEnd = bars * 4 * beat; [50, 57, 62, 66, 69].forEach((m, j) => piano(tEnd + j * 0.05, m + 12, 0.22, (j - 2) * 0.15));
  const l = reverb(lowpass(L, 5200), 0.32, 0.72); const r = reverb(lowpass(R, 5200), 0.32, 0.74);
  wav('music', l, r);
}
