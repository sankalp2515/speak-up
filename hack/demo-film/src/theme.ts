// Single source of truth for the film (matches the landing page and the app).
import { Easing } from 'remotion';
import { loadFont as loadSerif } from '@remotion/google-fonts/InstrumentSerif';
import { loadFont as loadSans } from '@remotion/google-fonts/Onest';
import { loadFont as loadMono } from '@remotion/google-fonts/JetBrainsMono';

const serif = loadSerif('normal', { weights: ['400'], subsets: ['latin'] });
loadSerif('italic', { weights: ['400'], subsets: ['latin'] });
const sans = loadSans('normal', { weights: ['400', '500', '600'], subsets: ['latin'] });
const mono = loadMono('normal', { weights: ['400', '500'], subsets: ['latin'] });

export const theme = {
  colors: {
    paper: '#F3F0EA', paper2: '#EAE6DE', card: '#FCFBF8', line: '#DDD7CC',
    ink: '#151412', ink2: '#4A453F', ink3: '#625B52',
    night: '#121110', night2: '#1C1A18', nightLine: '#2E2B27', nightInk: '#EFEBE4', nightInk2: '#B5AFA6',
    voice: '#FF5B2E', voiceText: '#C2410C', device: '#2FA36B', deviceBg: '#DDF0E5', cloud: '#4C78F0', cloudBg: '#E2E9FB',
  },
  fonts: { serif: serif.fontFamily, sans: sans.fontFamily, mono: mono.fontFamily },
  ease: {
    out: Easing.bezier(0.16, 1, 0.3, 1),
    inOut: Easing.bezier(0.65, 0, 0.35, 1),
    in: Easing.bezier(0.7, 0, 0.84, 0),
    soft: Easing.bezier(0.25, 1, 0.5, 1),
  },
  spring: {
    snappy: { damping: 14, stiffness: 160, mass: 0.6 },
    smooth: { damping: 20, stiffness: 90, mass: 1 },
    bouncy: { damping: 11, stiffness: 170, mass: 0.7 },
  },
} as const;

export const FPS = 30;
export const s = (seconds: number) => Math.round(seconds * FPS);
