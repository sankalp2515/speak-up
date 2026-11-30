import React from 'react';
import { AbsoluteFill, Audio, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { CLIPS } from './clips';
import { Counter, Enter, KenBurns, Label, Mark, Pill, Screen, Stage, Words, useSpring } from './lib';
import { s, theme } from './theme';

const C = theme.colors;
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const serif: React.CSSProperties = { fontFamily: theme.fonts.serif, fontWeight: 400, letterSpacing: '-0.02em', lineHeight: 1.0 };
const sans: React.CSSProperties = { fontFamily: theme.fonts.sans };

/** Scene exit: everything lifts and fades in the last 10 frames. */
const Exit: React.FC<{ len: number; children: React.ReactNode }> = ({ len, children }) => {
  const f = useCurrentFrame();
  const k = interpolate(f, [len - 10, len], [0, 1], { ...clamp, easing: theme.ease.in });
  return <AbsoluteFill style={{ opacity: 1 - k, transform: `translateY(${-30 * k}px) scale(${1 + 0.02 * k})` }}>{children}</AbsoluteFill>;
};

const Bubble: React.FC<{ who: 'priya' | 'sam' | 'sys'; children: React.ReactNode; delay: number; stale?: number; dark?: boolean }> = ({ who, children, delay, stale, dark = true }) => {
  const f = useCurrentFrame();
  const p = useSpring(delay, theme.spring.snappy);
  const dim = stale !== undefined ? interpolate(f, [stale, stale + 12], [1, 0.38], clamp) : 1;
  const bg = who === 'sam' ? C.voice : who === 'sys' ? 'transparent' : dark ? '#2A2724' : C.card;
  return (
    <div style={{ alignSelf: who === 'sam' ? 'flex-end' : 'flex-start', opacity: p * dim, transform: `translateY(${(1 - p) * 20}px) scale(${0.92 + 0.08 * p})`, transformOrigin: who === 'sam' ? 'right' : 'left',
      background: bg, color: who === 'sam' ? C.ink : who === 'sys' ? C.nightInk2 : dark ? C.nightInk : C.ink, ...sans, fontSize: 40, fontWeight: who === 'sam' ? 600 : 400, fontStyle: who === 'sys' ? 'italic' : undefined,
      padding: who === 'sys' ? '6px 4px' : '20px 28px', borderRadius: who === 'sam' ? '26px 26px 8px 26px' : '26px 26px 26px 8px', maxWidth: 760, boxShadow: who === 'sys' ? undefined : '0 20px 40px -20px rgba(0,0,0,.5)' }}>
      {children}
    </div>
  );
};

// ---------------------------------------------------------------- 1. Cold open: 34 seconds
export const ColdOpen: React.FC<{ len: number }> = ({ len }) => {
  const f = useCurrentFrame();
  const REPLY = 'Tired, but the doctor was pleased.';
  const t0 = s(1.6), t1 = s(13.2);
  const timer = interpolate(f, [t0, t1], [0, 34], clamp);
  // Irregular, slowing keystrokes: a cubic ease on characters, with jitter.
  const k = interpolate(f, [t0 + 4, t1], [0, 1], clamp);
  const chars = Math.floor(REPLY.length * Math.pow(k, 1.15));
  const atTimer = (v: number) => Math.round(t0 + ((t1 - t0) * v) / 34);
  const done = f >= t1;
  const pulse = done ? spring({ frame: f - t1, fps: 30, config: theme.spring.bouncy }) : 0;
  return (
    <Stage tone="night">
      <Exit len={len}>
        <div style={{ position: 'absolute', left: 220, top: 170, width: 820, display: 'flex', flexDirection: 'column', gap: 22 }}>
          <Label dark style={{ marginBottom: 6 }}>Kitchen · 6:42 pm</Label>
          <Bubble who="priya" delay={s(0.6)} stale={atTimer(11)}>How was the clinic?</Bubble>
          {f >= atTimer(11) && <Bubble who="priya" delay={atTimer(11)} stale={atTimer(20)}>Sam?</Bubble>}
          {f >= atTimer(20) && <Bubble who="priya" delay={atTimer(20)} stale={atTimer(28)}>I’ll put the kettle on.</Bubble>}
          {f >= atTimer(28) && <Bubble who="sys" delay={atTimer(28)}>Priya left the room.</Bubble>}
          <div style={{ marginTop: 18, alignSelf: 'flex-end' }}><Label dark>Sam, typing with his eyes</Label></div>
          <div style={{ marginTop: -8, alignSelf: 'flex-end', display: 'flex', alignItems: 'center', gap: 2, ...sans, fontSize: 40, color: done ? C.nightInk2 : C.nightInk, border: `1.5px dashed ${C.nightLine}`, borderRadius: 22, padding: '18px 24px', minWidth: 160, minHeight: 82 }}>
            <span>{REPLY.slice(0, chars)}</span>
            <span style={{ width: 3, height: 42, background: C.voice, opacity: Math.floor(f / 15) % 2 ? 1 : 0.15 }} />
          </div>
        </div>
        <div style={{ position: 'absolute', right: 200, top: 300, textAlign: 'right' }}>
          <Label dark>Time to type a five-word reply</Label>
          <div style={{ fontFamily: theme.fonts.mono, fontSize: 230, lineHeight: 1, marginTop: 18, letterSpacing: '-0.04em', color: done ? C.voice : C.nightInk, transform: `scale(${1 + 0.06 * pulse * (1 - Math.min(1, (f - t1) / 30))})`, textShadow: done ? `0 0 60px ${C.voice}66` : undefined }}>
            {timer.toFixed(1)}<span style={{ fontSize: 110, color: C.nightInk2 }}> s</span>
          </div>
          <div style={{ marginTop: 22, ...sans, fontSize: 28, color: C.nightInk2 }}>at under 10 words a minute</div>
        </div>
      </Exit>
      {/* Letter ticks: one per new character */}
      {Array.from({ length: REPLY.length }).map((_, i) => {
        const at = t0 + 4 + Math.round((t1 - t0 - 4) * Math.pow((i + 1) / REPLY.length, 1 / 1.15));
        return <Sequence key={i} from={at} durationInFrames={6}><Audio src={staticFile('sfx/tick.wav')} volume={0.35} /></Sequence>;
      })}
    </Stage>
  );
};

// ---------------------------------------------------------------- 2. The same moment, fixed
export const Fixed: React.FC<{ len: number }> = ({ len }) => {
  const f = useCurrentFrame();
  const rewind = interpolate(f, [0, 18], [34, 0], { ...clamp, easing: theme.ease.out });
  const flash = interpolate(f, [0, 4, 16], [0, 0.85, 0], clamp);
  const c = CLIPS.fixed;
  return (
    <Stage tone="paper">
      <Exit len={len}>
        <div style={{ position: 'absolute', left: 120, top: 70 }}>
          <Label>Same question · with Speak Up</Label>
        </div>
        <div style={{ position: 'absolute', right: 120, top: 52, fontFamily: theme.fonts.mono, fontSize: 64, color: f < 20 ? C.voice : C.ink3, opacity: interpolate(f, [0, 30, 40], [1, 1, 0], clamp) }}>{rewind.toFixed(1)} s</div>
        <Screen clip={c.file} startFrom={c.start} rate={c.rate} cams={c.cams} width={1560} delay={6} style={{ top: '53%' }} />
        <Pill delay={s(7.4)} tone="device" exitAt={s(11.2)} style={{ right: 150, top: 160 }}>● Gemini Nano · on this laptop</Pill>
        <Pill delay={s(11.6)} exitAt={len - 14} style={{ left: 170, bottom: 170 }}>His own words, one tap</Pill>
      </Exit>
      <AbsoluteFill style={{ background: '#fff', opacity: flash, pointerEvents: 'none' }} />
    </Stage>
  );
};

// ---------------------------------------------------------------- 3. Title
export const Title: React.FC<{ len: number }> = ({ len }) => {
  const f = useCurrentFrame();
  const m = useSpring(0, theme.spring.bouncy);
  return (
    <Stage tone="paper">
      <Exit len={len}>
        <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 34 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 34, transform: `scale(${0.7 + 0.3 * m})`, opacity: m }}>
            <div style={{ transform: `rotate(${(1 - m) * -40}deg)`, filter: `drop-shadow(0 0 40px ${C.voice}66)` }}><Mark size={150} live /></div>
            <Words text="Speak Up" delay={6} per={4} style={{ ...serif, fontSize: 210, color: C.ink }} />
          </div>
          <Words text="Two seconds to answer." em="Two seconds" delay={20} per={3} style={{ ...serif, fontSize: 84, color: C.ink2, justifyContent: 'center' }} />
          <Enter delay={34}><div style={{ ...sans, fontSize: 30, color: C.ink3, marginTop: 10 }}>For people with ALS, and the people they talk with</div></Enter>
        </AbsoluteFill>
        <div style={{ position: 'absolute', inset: 0, opacity: interpolate(f, [0, 20], [0.6, 0], clamp), background: `radial-gradient(circle at 50% 45%, ${C.voice}40, transparent 60%)` }} />
      </Exit>
    </Stage>
  );
};

// ---------------------------------------------------------------- 4. Walkthrough chapters (Listen, Choose, Speak)
const Chapters: React.FC<{ active: 0 | 1 | 2 }> = ({ active }) => {
  const items = ['Listen', 'Choose', 'Speak'];
  return (
    <div style={{ position: 'absolute', left: 90, top: 64, display: 'flex', gap: 14 }}>
      {items.map((t, i) => {
        const on = i === active;
        return (
          <Enter key={t} delay={i * 3} y={14}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 22px 12px 14px', borderRadius: 999, background: on ? C.ink : 'rgba(255,255,255,.6)', color: on ? C.paper : C.ink3, border: `1.5px solid ${on ? C.ink : C.line}`, ...sans, fontSize: 26, fontWeight: 600 }}>
              <span style={{ width: 34, height: 34, borderRadius: 17, display: 'grid', placeItems: 'center', background: on ? C.voice : C.paper2, color: C.ink, fontFamily: theme.fonts.mono, fontSize: 18 }}>{i + 1}</span>{t}
            </div>
          </Enter>
        );
      })}
    </div>
  );
};

const AppScene: React.FC<{ len: number; clip: keyof typeof CLIPS; chapter?: 0 | 1 | 2; children?: React.ReactNode; heading?: React.ReactNode }> = ({ len, clip, chapter, children, heading }) => {
  const c = CLIPS[clip];
  return (
    <Stage tone="paper">
      <Exit len={len}>
        {chapter !== undefined && <Chapters active={chapter} />}
        {heading}
        <Screen clip={c.file} startFrom={c.start} rate={c.rate} cams={c.cams} width={1500} delay={2} style={{ top: '55%' }} />
        {children}
      </Exit>
    </Stage>
  );
};

export const Listen: React.FC<{ len: number }> = ({ len }) => (
  <AppScene len={len} clip="listen" chapter={0}>
    <Pill delay={s(2.4)} tone="device" style={{ right: 140, top: 60 }}>● Speech recognition on the device</Pill>
  </AppScene>
);

export const Choose: React.FC<{ len: number }> = ({ len }) => (
  <AppScene len={len} clip="choose" chapter={1}>
    <Pill delay={s(0.8)} exitAt={s(5.6)} style={{ right: 140, top: 60 }}>He chooses the meaning</Pill>
    <Pill delay={s(6.4)} tone="device" style={{ right: 140, top: 60 }}>● Gemini Nano finds the words</Pill>
  </AppScene>
);

export const Speak: React.FC<{ len: number }> = ({ len }) => (
  <AppScene len={len} clip="speak" chapter={2}>
    <Pill delay={s(2.3)} tone="ink" style={{ right: 140, top: 60 }}>Nothing is said without his tap</Pill>
  </AppScene>
);

// ---------------------------------------------------------------- 5. Prepare → prepared
export const Prepare: React.FC<{ len: number }> = ({ len }) => {
  const f = useCurrentFrame();
  const cut = s(9.0);
  const night = interpolate(f, [0, 10, cut - 6, cut], [0, 1, 1, 0], clamp);
  const a = CLIPS.prepare, b = CLIPS.prepared;
  const whip = interpolate(f, [cut - 5, cut + 5], [0, 1], clamp);
  return (
    <Stage tone="paper">
      <Exit len={len}>
        <AbsoluteFill style={{ background: 'linear-gradient(160deg, rgba(20,28,60,.30), rgba(20,28,60,.08))', opacity: night }} />
        {f < cut ? (
          <>
            <div style={{ position: 'absolute', left: 100, top: 64 }}><Enter><Label style={{ fontSize: 24, color: C.ink2 }}>Wednesday · 9 pm · the night before</Label></Enter></div>
            <div style={{ transform: `translateX(${-whip * 300}px)`, filter: `blur(${whip * 10}px)`, position: 'absolute', inset: 0 }}>
              <Screen clip={a.file} startFrom={a.start} rate={a.rate} cams={a.cams} width={1500} style={{ top: '55%' }} />
            </div>
            <Pill delay={s(4.6)} style={{ right: 130, top: 56 }}>The AI never writes first</Pill>
          </>
        ) : (
          <Sequence from={cut} layout="none">
            <div style={{ position: 'absolute', left: 100, top: 64 }}><Enter><Label style={{ fontSize: 24, color: C.ink2 }}>Thursday · 10 am · at the clinic</Label></Enter></div>
            <Screen clip={b.file} startFrom={b.start} rate={b.rate} cams={b.cams} width={1500} style={{ top: '55%' }} />
            <Pill delay={s(1.6)} style={{ right: 130, top: 56 }}>His answer, already waiting · prepared</Pill>
          </Sequence>
        )}
      </Exit>
    </Stage>
  );
};

// ---------------------------------------------------------------- 6. Help → Priya's phone
export const Help: React.FC<{ len: number }> = ({ len }) => {
  const f = useCurrentFrame();
  const phone = useSpring(s(2.6), theme.spring.smooth);
  const note = useSpring(s(3.6), theme.spring.bouncy);
  const c = CLIPS.help;
  return (
    <Stage tone="paper">
      <Exit len={len}>
        <div style={{ position: 'absolute', inset: 0, transform: `translateX(${-260 * phone}px) scale(${1 - 0.12 * phone})` }}>
          <Screen clip={c.file} startFrom={c.start} rate={c.rate} cams={c.cams} width={1400} style={{ top: '52%' }} />
        </div>
        <div style={{ position: 'absolute', right: 170, top: '50%', width: 420, height: 840, marginTop: -420, borderRadius: 64, background: '#0E0D0C', border: '2px solid #2A2724', padding: 18, transform: `translateY(${(1 - phone) * 900}px) rotate(${(1 - phone) * 8 - 3 + Math.sin(f / 30) * 0.6}deg)`, boxShadow: '0 60px 120px -30px rgba(0,0,0,.6)' }}>
          <div style={{ width: 130, height: 32, borderRadius: 16, background: '#000', margin: '6px auto 40px' }} />
          <div style={{ textAlign: 'center', fontFamily: theme.fonts.mono, fontSize: 76, color: '#F1ECE4', letterSpacing: '-0.04em' }}>6:47</div>
          <div style={{ textAlign: 'center', ...sans, fontSize: 22, color: '#9C968D', marginBottom: 44 }}>Thursday, Priya’s phone</div>
          <div style={{ margin: '0 4px', borderRadius: 28, background: 'rgba(242,238,232,.96)', padding: '20px 22px', opacity: note, transform: `translateY(${(1 - note) * -30}px) scale(${0.9 + 0.1 * note})` }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, ...sans, fontSize: 19, color: C.ink3 }}><Mark size={28} />Speak Up<span style={{ marginLeft: 'auto' }}>now</span></div>
            <div style={{ ...sans, fontWeight: 600, fontSize: 27, marginTop: 10, color: C.ink }}>Sam asked for help</div>
            <div style={{ ...sans, fontSize: 21, marginTop: 4, color: C.ink2, lineHeight: 1.35 }}>Help was pressed just now. Go to them, or call if you are away.</div>
          </div>
        </div>
        <div style={{ position: 'absolute', left: 120, top: 70 }}><Enter><Label>One press · Help reaches every caregiver</Label></Enter></div>
      </Exit>
    </Stage>
  );
};

// ---------------------------------------------------------------- 7. Private by design (hybrid)
const Wifi: React.FC<{ off: number }> = ({ off }) => (
  <svg width="120" height="100" viewBox="0 0 24 20" style={{ overflow: 'visible' }}>
    <g fill="none" stroke={off > 0.5 ? C.nightInk2 : C.device} strokeWidth="1.8" strokeLinecap="round">
      <path d="M2 7.5a14 14 0 0 1 20 0" opacity={1 - off * 0.6} /><path d="M5.5 11a9 9 0 0 1 13 0" opacity={1 - off * 0.6} /><path d="M9 14.5a4 4 0 0 1 6 0" opacity={1 - off * 0.6} /><circle cx="12" cy="18" r="1" fill={off > 0.5 ? C.nightInk2 : C.device} />
    </g>
    <path d="M3 1 L21 19" stroke={C.voice} strokeWidth="2.2" strokeLinecap="round" strokeDasharray="26" strokeDashoffset={26 * (1 - off)} />
  </svg>
);

export const Private: React.FC<{ len: number }> = ({ len }) => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig();
  const lap = useSpring(4, theme.spring.smooth);
  const wifiOff = interpolate(f, [s(7.6), s(8.4)], [0, 1], clamp);
  const cloudIn = useSpring(s(10.6));
  const stamp = spring({ frame: f - s(15.6), fps, config: theme.spring.bouncy });
  const replies = ['Tired, but good.', 'Later, love.', 'Cracking.', 'After the cricket.'];
  return (
    <Stage tone="night">
      <Exit len={len}>
        <div style={{ position: 'absolute', left: 110, top: 70 }}><Enter><Label dark>Private by design</Label></Enter></div>
        {/* Laptop */}
        <div style={{ position: 'absolute', left: 170, top: 210, width: 900, opacity: lap, transform: `translateY(${(1 - lap) * 60}px) perspective(1800px) rotateX(${8 + (1 - lap) * 10}deg)` }}>
          <div style={{ height: 520, borderRadius: '26px 26px 8px 8px', background: C.night2, border: `2px solid ${C.nightLine}`, padding: 34, position: 'relative', overflow: 'hidden' }}>
            <Label dark style={{ fontSize: 18 }}>Sam’s laptop</Label>
            <div style={{ position: 'absolute', left: '50%', top: '52%', transform: 'translate(-50%,-50%)', width: 300, height: 150, borderRadius: 24, background: 'linear-gradient(135deg, #1E3A2C, #14271D)', border: `2px solid ${C.device}`, boxShadow: `0 0 ${60 + Math.sin(f / 8) * 14}px ${C.device}55`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
              <Img src={staticFile('img/gemini.svg')} style={{ width: 54, height: 54 }} />
              <div style={{ ...sans, fontSize: 32, fontWeight: 600, color: C.nightInk }}>Gemini Nano</div>
            </div>
            {replies.map((r, i) => {
              const cyc = ((f + i * 22) % 88) / 88;
              const x = [140, 610, 120, 600][i]!, y = [130, 120, 380, 370][i]!;
              return <div key={r} style={{ position: 'absolute', left: x, top: y, opacity: interpolate(cyc, [0, 0.2, 0.8, 1], [0, 1, 1, 0]), transform: `translateY(${(0.5 - cyc) * 20}px)`, ...sans, fontSize: 22, color: C.ink, background: i === 0 ? C.voice : C.nightInk, padding: '8px 14px', borderRadius: 10 }}>{r}</div>;
            })}
          </div>
          <div style={{ height: 26, margin: '0 -50px', borderRadius: '0 0 26px 26px', background: '#26231F' }} />
          <div style={{ position: 'absolute', right: -30, top: -60, display: 'flex', alignItems: 'center', gap: 16 }}>
            <Wifi off={wifiOff} />
            <div style={{ opacity: wifiOff, ...sans, fontSize: 30, fontWeight: 600, color: C.device }}>Still drafting</div>
          </div>
        </div>
        {/* Cloud lane */}
        <div style={{ position: 'absolute', right: 140, top: 300, width: 520, opacity: cloudIn, transform: `translateX(${(1 - cloudIn) * 80}px)` }}>
          <div style={{ borderRadius: 26, border: `2px solid ${C.cloud}`, background: 'rgba(76,120,240,.10)', padding: 30 }}>
            <Label dark style={{ color: '#9DB4FF' }}>Only if he allows it</Label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginTop: 16 }}><Img src={staticFile('img/firebase.svg')} style={{ width: 46, height: 46 }} /><div style={{ ...sans, fontSize: 34, fontWeight: 600, color: C.nightInk }}>Cloud Gemini</div></div>
            <div style={{ ...sans, fontSize: 24, color: C.nightInk2, marginTop: 10 }}>via Firebase AI Logic, for older phones · always badged</div>
          </div>
        </div>
        <svg width="1920" height="1080" style={{ position: 'absolute', inset: 0, opacity: cloudIn }}><path d="M1072 470 C 1150 470, 1170 410, 1258 410" stroke={C.cloud} strokeWidth="3" strokeDasharray="10 10" strokeDashoffset={-f * 1.5} fill="none" /><circle cx="1072" cy="470" r="6" fill={C.cloud} /></svg>
        {/* Stamp */}
        <div style={{ position: 'absolute', right: 190, top: 640, transform: `rotate(${-8 + (1 - stamp) * -20}deg) scale(${2.2 - 1.2 * stamp})`, opacity: Math.min(1, stamp * 1.4), border: `5px solid ${C.voice}`, color: C.voice, borderRadius: 18, padding: '14px 30px', ...serif, fontStyle: 'italic', fontSize: 72 }}>Stored nowhere</div>
      </Exit>
    </Stage>
  );
};

// ---------------------------------------------------------------- 8. Proof
export const Proof: React.FC<{ len: number }> = ({ len }) => {
  const f = useCurrentFrame();
  const race = interpolate(f, [s(0.6), s(2.6)], [0, 1], { ...clamp, easing: theme.ease.out });
  const Stat: React.FC<{ big: React.ReactNode; small: string; delay: number }> = ({ big, small, delay }) => (
    <Enter delay={delay}><div style={{ width: 470, borderRadius: 28, background: C.card, border: `1.5px solid ${C.line}`, padding: '30px 34px', boxShadow: '0 30px 60px -30px rgba(21,20,18,.3)' }}>
      <div style={{ ...serif, fontSize: 108 }}>{big}</div>
      <div style={{ ...sans, fontSize: 26, color: C.ink2, marginTop: 10 }}>{small}</div>
    </div></Enter>
  );
  return (
    <Stage tone="paper">
      <Exit len={len}>
        <div style={{ position: 'absolute', left: 140, top: 90 }}><Enter><Label>Measured</Label></Enter></div>
        <div style={{ position: 'absolute', left: 140, right: 140, top: 160, display: 'flex', flexDirection: 'column', gap: 26 }}>
          {[{ k: 'Typing it', v: 34, w: 1, col: C.ink3 }, { k: 'Choosing it with Speak Up', v: 3.4, w: 0.1, col: C.voice }].map((r) => (
            <div key={r.k} style={{ display: 'grid', gridTemplateColumns: '420px 1fr 200px', alignItems: 'center', gap: 24 }}>
              <div style={{ ...sans, fontSize: 32, fontWeight: 500 }}>{r.k}</div>
              <div style={{ height: 30, borderRadius: 15, background: C.paper2 }}><div style={{ height: '100%', width: `${r.w * 100 * race}%`, minWidth: 24, borderRadius: 15, background: r.col }} /></div>
              <div style={{ fontFamily: theme.fonts.mono, fontSize: 46, textAlign: 'right', color: r.col }}><Counter to={r.v} delay={s(0.6)} dur={s(2)} dec={1} suffix=" s" /></div>
            </div>
          ))}
        </div>
        <div style={{ position: 'absolute', left: 140, top: 400 }}><Enter delay={s(2.6)}><div style={{ ...sans, fontSize: 24, color: C.ink3 }}>Same five words. Typing at under 10 words a minute vs. choosing a Gemini Nano draft (2.4 s median) and one tap.</div></Enter></div>
        <div style={{ position: 'absolute', left: 140, right: 140, top: 520, display: 'flex', justifyContent: 'space-between' }}>
          <Stat delay={s(4.9)} big={<><Counter to={10} delay={s(4.9)} dur={s(1)} dec={0} /><span style={{ fontSize: 64, color: C.ink3 }}>×</span></>} small="faster than typing the reply" />
          <Stat delay={s(5.4)} big="$0" small="for the speaker · a speech device costs $6–9k" />
          <Stat delay={s(5.9)} big="0" small="words of conversation sent to a server" />
        </div>
      </Exit>
    </Stage>
  );
};

// ---------------------------------------------------------------- 9. Close + end card
export const Close: React.FC<{ len: number }> = ({ len }) => {
  const f = useCurrentFrame();
  const card = s(10.4);
  const toCard = interpolate(f, [card, card + 18], [0, 1], { ...clamp, easing: theme.ease.inOut });
  return (
    <Stage tone="paper">
      <AbsoluteFill style={{ opacity: 1 - toCard }}>
        <div style={{ position: 'absolute', inset: 0 }}><KenBurns src="img/photo-f186148983.webp" from={1.04} to={1.14} pan={-40} style={{ filter: 'saturate(.9)' }} /></div>
        <AbsoluteFill style={{ background: 'linear-gradient(90deg, rgba(18,17,16,.75), rgba(18,17,16,.15) 60%)' }} />
        <div style={{ position: 'absolute', left: 140, top: 520, width: 700, display: 'flex', flexDirection: 'column', gap: 24 }}>
          <Bubble who="priya" delay={s(0.9)} dark>Do you want tea or coffee?</Bubble>
          <Bubble who="sam" delay={s(3.7)}>Black, please. Always.</Bubble>
        </div>
        <div style={{ position: 'absolute', left: 140, top: 150, width: 1000 }}>
          <Words text="Sam is back in the conversation." delay={s(7.0)} per={3} style={{ ...serif, fontSize: 92, color: '#F7F4EE' }} />
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{ opacity: toCard, alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 30 }}>
        <Sequence from={card} layout="none">
          <div style={{ display: 'flex', alignItems: 'center', gap: 28 }}><Mark size={110} /><div style={{ ...serif, fontSize: 150 }}>Speak Up</div></div>
          <Words text="In his own words." em="own words" delay={8} per={4} style={{ ...serif, fontSize: 78, color: C.ink2, justifyContent: 'center', marginTop: 20 }} />
          <Enter delay={22}><div style={{ marginTop: 30, display: 'flex', gap: 18, alignItems: 'center', justifyContent: 'center' }}>
            <div style={{ background: C.voice, borderRadius: 999, padding: '18px 34px', ...sans, fontSize: 34, fontWeight: 600, boxShadow: `0 0 60px ${C.voice}55` }}>speakup-als.web.app</div>
            <div style={{ ...sans, fontSize: 28, color: C.ink3 }}>Free for speakers</div>
          </div></Enter>
          <Enter delay={30}><div style={{ marginTop: 26, display: 'flex', gap: 26, alignItems: 'center', ...sans, fontSize: 24, color: C.ink3 }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}><Img src={staticFile('img/gemini.svg')} style={{ width: 30 }} />Gemini Nano</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}><Img src={staticFile('img/firebase.svg')} style={{ width: 30 }} />Firebase AI Logic</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}><Img src={staticFile('img/chrome.svg')} style={{ width: 30 }} />Chrome</span>
          </div></Enter>
          <Enter delay={40}><div style={{ marginTop: 24, ...sans, fontSize: 20, color: C.ink3 }}>Sam is a composite persona · dramatised voices · real app, recorded on-device</div></Enter>
        </Sequence>
      </AbsoluteFill>
    </Stage>
  );
};
