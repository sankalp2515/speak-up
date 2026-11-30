import React from 'react';
import { AbsoluteFill, Img, OffthreadVideo, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { theme } from './theme';

const C = theme.colors;
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

// ---------- Layer stack ----------
export const BgMesh: React.FC<{ tone: 'paper' | 'night' }> = ({ tone }) => {
  const f = useCurrentFrame();
  const d1 = Math.sin(f / 60) * 60, d2 = Math.cos(f / 75) * 50;
  const base = tone === 'paper' ? C.paper : C.night;
  const a = tone === 'paper' ? 'rgba(255,91,46,0.13)' : 'rgba(255,91,46,0.16)';
  const b = tone === 'paper' ? 'rgba(255,255,255,0.75)' : 'rgba(47,163,107,0.10)';
  return (
    <AbsoluteFill style={{ background: base }}>
      <div style={{ position: 'absolute', width: 1300, height: 1300, borderRadius: '50%', right: -360 + d1, top: -420, filter: 'blur(60px)', background: `radial-gradient(circle, ${a}, transparent 62%)` }} />
      <div style={{ position: 'absolute', width: 1000, height: 1000, borderRadius: '50%', left: -300 - d2, bottom: -480, filter: 'blur(70px)', background: `radial-gradient(circle, ${b}, transparent 65%)` }} />
    </AbsoluteFill>
  );
};

export const Grade: React.FC<{ tone: 'paper' | 'night' }> = ({ tone }) => (
  <AbsoluteFill style={{ pointerEvents: 'none' }}>
    <AbsoluteFill style={{ backgroundColor: C.voice, mixBlendMode: 'soft-light', opacity: tone === 'paper' ? 0.06 : 0.12 }} />
    <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(0,0,0,0.06), transparent 30%, transparent 70%, rgba(0,0,0,0.14))' }} />
  </AbsoluteFill>
);

export const Grain: React.FC<{ tone: 'paper' | 'night' }> = ({ tone }) => {
  const f = useCurrentFrame();
  const noise = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='220'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2'/%3E%3C/filter%3E%3Crect width='220' height='220' filter='url(%23n)' opacity='0.5'/%3E%3C/svg%3E\")";
  return <AbsoluteFill style={{ pointerEvents: 'none', backgroundImage: noise, backgroundSize: '220px', backgroundPosition: `${(f * 7) % 220}px ${(f * 13) % 220}px`, opacity: tone === 'paper' ? 0.05 : 0.07, mixBlendMode: tone === 'paper' ? 'multiply' : 'overlay' }} />;
};

export const Vignette: React.FC = () => (
  <AbsoluteFill style={{ pointerEvents: 'none', background: 'radial-gradient(ellipse at center, transparent 58%, rgba(0,0,0,0.20) 100%)' }} />
);

export const Stage: React.FC<{ tone: 'paper' | 'night'; children: React.ReactNode }> = ({ tone, children }) => (
  <AbsoluteFill>
    <BgMesh tone={tone} />
    <AbsoluteFill>{children}</AbsoluteFill>
    <Grade tone={tone} />
    <Grain tone={tone} />
    <Vignette />
  </AbsoluteFill>
);

// ---------- Motion primitives ----------
export const useSpring = (delay = 0, config: { damping: number; stiffness: number; mass: number } = theme.spring.smooth) => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig();
  return spring({ frame: f - delay, fps, config });
};

export const Enter: React.FC<{ delay?: number; children: React.ReactNode; y?: number; style?: React.CSSProperties; exitAt?: number }> = ({ delay = 0, children, y = 34, style, exitAt }) => {
  const f = useCurrentFrame();
  const p = useSpring(delay);
  const out = exitAt === undefined ? 1 : interpolate(f, [exitAt, exitAt + 9], [1, 0], { ...clamp, easing: theme.ease.in });
  return (
    <div style={{ opacity: p * out, transform: `translateY(${interpolate(p, [0, 1], [y, 0]) + (1 - out) * -24}px) scale(${interpolate(p, [0, 1], [0.95, 1])})`, ...style }}>{children}</div>
  );
};

export const Words: React.FC<{ text: string; delay?: number; per?: number; style?: React.CSSProperties; em?: string }> = ({ text, delay = 0, per = 3, style, em }) => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig();
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', columnGap: '0.24em', ...style }}>
      {text.split(' ').map((w, i) => {
        const p = spring({ frame: f - delay - i * per, fps, config: theme.spring.snappy });
        const isEm = em && em.split(' ').includes(w.replace(/[.,?]/g, ''));
        return (
          <span key={i} style={{ display: 'inline-block', overflow: 'hidden', paddingBottom: '0.08em' }}>
            <span style={{ display: 'inline-block', transform: `translateY(${interpolate(p, [0, 1], [105, 0])}%)`, fontStyle: isEm ? 'italic' : undefined, color: isEm ? C.voice : undefined }}>{w}</span>
          </span>
        );
      })}
    </div>
  );
};

/** A highlight pill that scales in behind a short phrase. */
export const Pill: React.FC<{ delay?: number; children: React.ReactNode; tone?: 'voice' | 'device' | 'cloud' | 'ink'; style?: React.CSSProperties; exitAt?: number }> = ({ delay = 0, children, tone = 'voice', style, exitAt }) => {
  const f = useCurrentFrame();
  const p = useSpring(delay, theme.spring.bouncy);
  const out = exitAt === undefined ? 1 : interpolate(f, [exitAt, exitAt + 8], [1, 0], { ...clamp, easing: theme.ease.in });
  const bg = { voice: C.voice, device: C.device, cloud: C.cloud, ink: C.ink }[tone];
  const fg = tone === 'voice' ? C.ink : '#fff';
  return (
    <div style={{ position: 'absolute', display: 'inline-flex', alignItems: 'center', gap: 12, padding: '14px 24px', borderRadius: 999, background: bg, color: fg, fontFamily: theme.fonts.sans, fontWeight: 600, fontSize: 30, boxShadow: `0 18px 40px -14px ${bg}AA`, transform: `scale(${interpolate(p, [0, 1], [0.6, 1]) * (0.85 + 0.15 * out)})`, opacity: Math.min(p, 1) * out, whiteSpace: 'nowrap', ...style }}>{children}</div>
  );
};

export const KenBurns: React.FC<{ src: string; from?: number; to?: number; pan?: number; style?: React.CSSProperties }> = ({ src, from = 1, to = 1.1, pan = -30, style }) => {
  const f = useCurrentFrame(); const { durationInFrames } = useVideoConfig();
  const k = interpolate(f, [0, durationInFrames], [0, 1], { ...clamp, easing: theme.ease.inOut });
  return <Img src={staticFile(src)} style={{ width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${from + (to - from) * k}) translateX(${pan * k}px)`, ...style }} />;
};

export const Counter: React.FC<{ to: number; from?: number; delay?: number; dur?: number; dec?: number; suffix?: string; style?: React.CSSProperties }> = ({ to, from = 0, delay = 0, dur = 40, dec = 1, suffix = '', style }) => {
  const f = useCurrentFrame();
  const v = interpolate(f, [delay, delay + dur], [from, to], { ...clamp, easing: theme.ease.out });
  return <span style={{ fontVariantNumeric: 'tabular-nums', ...style }}>{v.toFixed(dec)}{suffix}</span>;
};

// ---------- The app, in a floating browser frame with a camera ----------
export type Cam = { at: number; x: number; y: number; z: number }; // at: frame; x,y: focus (0..1 of the screen); z: zoom
export const camAt = (cams: Cam[], f: number) => {
  if (f <= cams[0]!.at) return cams[0]!;
  for (let i = 0; i < cams.length - 1; i++) {
    const a = cams[i]!, b = cams[i + 1]!;
    if (f <= b.at) {
      const k = interpolate(f, [a.at, b.at], [0, 1], { ...clamp, easing: theme.ease.inOut });
      return { at: f, x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k };
    }
  }
  return cams[cams.length - 1]!;
};

export const Screen: React.FC<{
  clip: string; startFrom: number; rate?: number; cams?: Cam[]; width?: number; tilt?: number; delay?: number; url?: string; style?: React.CSSProperties; volume?: number;
}> = ({ clip, startFrom, rate = 1, cams = [{ at: 0, x: 0.5, y: 0.5, z: 1 }], width = 1500, tilt = 8, delay = 0, url = 'speakup-als.web.app/app', style }) => {
  const f = useCurrentFrame();
  const p = useSpring(delay, theme.spring.smooth);
  const h = width * (1080 / 1920); // screen-mode clips are the full 1920x1080 display
  const c = camAt(cams, f);
  const breathe = Math.sin(f / 40) * 0.6;
  return (
    <div style={{ position: 'absolute', left: '50%', top: '50%', width, transform: `translate(-50%, -50%) perspective(2400px) rotateY(${(1 - p) * -tilt * 2 + breathe - tilt * 0.25}deg) rotateX(${(1 - p) * 10 + 2}deg) translateY(${(1 - p) * 80}px) scale(${0.9 + 0.1 * p})`, opacity: p, ...style }}>
      <div style={{ borderRadius: 22, overflow: 'hidden', background: C.card, boxShadow: '0 2px 4px rgba(21,20,18,.08), 0 60px 120px -40px rgba(21,20,18,.55)', border: `1px solid ${C.line}` }}>
        <div style={{ height: 40, display: 'flex', alignItems: 'center', gap: 8, padding: '0 18px', background: C.paper, borderBottom: `1px solid ${C.line}` }}>
          {[0, 1, 2].map((i) => <i key={i} style={{ width: 11, height: 11, borderRadius: 6, background: C.line, display: 'block' }} />)}
          <span style={{ marginLeft: 16, fontFamily: theme.fonts.mono, fontSize: 14, color: C.ink3, background: C.card, padding: '4px 14px', borderRadius: 7 }}>{url}</span>
        </div>
        <div style={{ width, height: h, overflow: 'hidden', position: 'relative' }}>
          <div style={{ width, height: h, transform: `scale(${c.z})`, transformOrigin: `${c.x * 100}% ${c.y * 100}%` }}>
            <OffthreadVideo src={staticFile(clip)} startFrom={Math.round(startFrom * 30)} playbackRate={rate} muted style={{ width, height: h }} />
          </div>
        </div>
      </div>
    </div>
  );
};

// ---------- Captions ----------
export type Phrase = { text: string; from: number; to: number };
export const Captions: React.FC<{ cues: { start: number; phrases: Phrase[]; who: string }[]; tone?: (f: number) => 'paper' | 'night' }> = ({ cues, tone }) => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig();
  let cur: { text: string; start: number; who: string } | null = null;
  for (const c of cues) for (const p of c.phrases) {
    const a = c.start + p.from * fps, b = c.start + Math.max(p.to * fps, p.from * fps + 18) + 6;
    if (f >= a && f < b) cur = { text: p.text, start: a, who: c.who };
  }
  if (!cur) return null;
  const k = spring({ frame: f - cur.start, fps, config: theme.spring.snappy });
  const dark = (tone?.(f) ?? 'paper') === 'night';
  const label = cur.who === 'priya' ? 'Priya' : cur.who === 'sam' ? 'Speak Up, for Sam' : null;
  return (
    <AbsoluteFill style={{ justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 54, pointerEvents: 'none' }}>
      <div style={{ opacity: k, transform: `translateY(${(1 - k) * 14}px)`, display: 'flex', alignItems: 'center', gap: 14, maxWidth: 1400, padding: '12px 26px', borderRadius: 16, background: dark ? 'rgba(239,235,228,0.10)' : 'rgba(21,20,18,0.78)', backdropFilter: 'blur(8px)', color: dark ? C.nightInk : '#F7F4EE', fontFamily: theme.fonts.sans, fontSize: 34, fontWeight: 500, lineHeight: 1.3, textAlign: 'center' }}>
        {label && <span style={{ fontFamily: theme.fonts.mono, fontSize: 18, letterSpacing: '0.06em', textTransform: 'uppercase', color: cur.who === 'sam' ? C.voice : C.nightInk2 }}>{label}</span>}
        <span>{cur.text}</span>
      </div>
    </AbsoluteFill>
  );
};

export const Label: React.FC<{ children: React.ReactNode; dark?: boolean; style?: React.CSSProperties }> = ({ children, dark, style }) => (
  <div style={{ fontFamily: theme.fonts.mono, fontSize: 20, letterSpacing: '0.08em', textTransform: 'uppercase', color: dark ? C.nightInk2 : C.ink3, ...style }}>{children}</div>
);

export const Mark: React.FC<{ size?: number; live?: boolean }> = ({ size = 64, live }) => {
  const f = useCurrentFrame();
  const bars = [0.5, 0.9, 0.62];
  return (
    <div style={{ width: size, height: size, borderRadius: size * 0.28, background: C.voice, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: size * 0.07, flex: 'none' }}>
      {bars.map((h, i) => <i key={i} style={{ display: 'block', width: size * 0.09, borderRadius: size, background: C.ink, height: size * h * (live ? 0.65 + 0.35 * Math.abs(Math.sin(f / 5 + i * 1.3)) : 0.72) }} />)}
    </div>
  );
};
