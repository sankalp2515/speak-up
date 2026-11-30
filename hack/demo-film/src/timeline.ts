// The film's timeline. Every scene, voice line, sound effect and caption is placed from here.
import cap from './captions.json';
import { s } from './theme';

export type LineId = keyof typeof cap.lines;
export const dur = (id: LineId) => s((cap.durations as Record<string, number>)[id]!);
export const phrases = (id: LineId) => (cap.lines as unknown as Record<string, { text: string; from: number; to: number }[]>)[id]!;

export type SceneId = 'cold' | 'fixed' | 'title' | 'listen' | 'choose' | 'speak' | 'prepare' | 'help' | 'private' | 'proof' | 'close';
export const SCENES: Array<{ id: SceneId; len: number; tone: 'paper' | 'night' }> = [
  { id: 'cold', len: s(15.5), tone: 'night' },
  { id: 'fixed', len: s(15), tone: 'paper' },
  { id: 'title', len: s(5.5), tone: 'paper' },
  { id: 'listen', len: s(7.5), tone: 'paper' },
  { id: 'choose', len: s(13.5), tone: 'paper' },
  { id: 'speak', len: s(9.5), tone: 'paper' },
  { id: 'prepare', len: s(15.5), tone: 'paper' },
  { id: 'help', len: s(7.5), tone: 'paper' },
  { id: 'private', len: s(20), tone: 'night' },
  { id: 'proof', len: s(11), tone: 'paper' },
  { id: 'close', len: s(16), tone: 'paper' },
];
export const START: Record<SceneId, number> = {} as Record<SceneId, number>;
{ let t = 0; for (const sc of SCENES) { START[sc.id] = t; t += sc.len; } }
export const TOTAL = SCENES.reduce((a, x) => a + x.len, 0);
export const toneAt = (f: number) => { let t = 0; for (const sc of SCENES) { if (f < t + sc.len) return sc.tone; t += sc.len; } return 'paper' as const; };

// Voice cues: [line, scene, seconds into the scene]
export const VO: Array<{ id: LineId; who: 'narrator' | 'priya' | 'sam'; at: number }> = [
  { id: 'p_clinic', who: 'priya', at: START.cold + s(0.7) },
  { id: 'n_open', who: 'narrator', at: START.cold + s(3.0) },
  { id: 'n_fixed', who: 'narrator', at: START.fixed + s(1.0) },
  { id: 's_tired', who: 'sam', at: START.fixed + s(13.4) },
  { id: 'n_title', who: 'narrator', at: START.title + s(1.6) },
  { id: 'n_listen', who: 'narrator', at: START.listen + s(1.0) },
  { id: 'n_choose', who: 'narrator', at: START.choose + s(0.6) },
  { id: 'n_speak', who: 'narrator', at: START.speak + s(0.5) },
  { id: 's_notnow', who: 'sam', at: START.speak + s(4.9) },
  { id: 'n_prepare', who: 'narrator', at: START.prepare + s(0.8) },
  { id: 'n_help', who: 'narrator', at: START.help + s(0.6) },
  { id: 'n_private', who: 'narrator', at: START.private + s(1.2) },
  { id: 'n_proof', who: 'narrator', at: START.proof + s(1.0) },
  { id: 'p_tea', who: 'priya', at: START.close + s(1.0) },
  { id: 's_black', who: 'sam', at: START.close + s(4.0) },
  { id: 'n_close', who: 'narrator', at: START.close + s(7.0) },
];

// Sound effects: [file, absolute frame, volume]
export const SFX: Array<{ file: string; at: number; vol: number }> = [
  { file: 'room', at: START.cold, vol: 0.5 },
  { file: 'drone', at: START.cold, vol: 0.55 },
  { file: 'pop', at: START.cold + s(0.6), vol: 0.5 },
  { file: 'thud', at: START.cold + s(13.4), vol: 0.6 },
  { file: 'reverse', at: START.fixed - s(0.7), vol: 0.7 },
  { file: 'hit', at: START.fixed, vol: 0.7 },
  { file: 'shimmer', at: START.title + s(0.2), vol: 0.5 },
  { file: 'whoosh', at: START.listen - s(0.1), vol: 0.45 },
  { file: 'whoosh', at: START.prepare - s(0.1), vol: 0.45 },
  { file: 'whoosh', at: START.prepare + s(8.9), vol: 0.5 },
  { file: 'chime', at: START.help + s(3.6), vol: 0.7 },
  { file: 'riser', at: START.private - s(1.5), vol: 0.45 },
  { file: 'hit', at: START.private, vol: 0.55 },
  { file: 'click', at: START.private + s(7.4), vol: 0.6 },
  { file: 'thud', at: START.private + s(15.8), vol: 0.75 },
  { file: 'whoosh', at: START.proof - s(0.1), vol: 0.45 },
  { file: 'hit', at: START.proof + s(2.6), vol: 0.45 },
  { file: 'pop', at: START.proof + s(5.0), vol: 0.45 },
  { file: 'pop', at: START.proof + s(5.5), vol: 0.45 },
  { file: 'pop', at: START.proof + s(6.0), vol: 0.45 },
  { file: 'pop', at: START.close + s(0.9), vol: 0.45 },
  { file: 'click', at: START.close + s(3.7), vol: 0.5 },
  { file: 'shimmer', at: START.close + s(11.2), vol: 0.5 },
];
export const MUSIC_FROM = START.title;
