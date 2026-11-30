import React from 'react';
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { Captions } from './lib';
import { ColdOpen, Fixed, Title, Listen, Choose, Speak, Prepare, Help, Private, Proof, Close } from './scenes';
import { MUSIC_FROM, SCENES, SFX, START, TOTAL, VO, dur, phrases, toneAt } from './timeline';

const SCENE_COMPONENT = { cold: ColdOpen, fixed: Fixed, title: Title, listen: Listen, choose: Choose, speak: Speak, prepare: Prepare, help: Help, private: Private, proof: Proof, close: Close } as const;

// Music volume: a bed that ducks under any voice and fades in and out.
const speaking = (f: number) => VO.some((v) => f >= v.at - 6 && f < v.at + dur(v.id) + 4);
export const Film: React.FC = () => {
  const f = useCurrentFrame();
  void f;
  const musicVol = (mf: number) => {
    const abs = mf + MUSIC_FROM;
    const fade = interpolate(abs, [MUSIC_FROM, MUSIC_FROM + 45, TOTAL - 60, TOTAL], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
    const lift = abs >= START.proof && abs < START.close ? 1.25 : 1;
    return (speaking(abs) ? 0.10 : 0.22) * fade * lift;
  };
  return (
    <AbsoluteFill style={{ background: '#121110' }}>
      {SCENES.map((sc) => {
        const Comp = SCENE_COMPONENT[sc.id];
        return <Sequence key={sc.id} from={START[sc.id]} durationInFrames={sc.len} name={sc.id}><Comp len={sc.len} /></Sequence>;
      })}
      <Captions cues={VO.map((v) => ({ start: v.at, phrases: phrases(v.id), who: v.who }))} tone={toneAt} />
      {VO.map((v) => <Sequence key={v.id} from={v.at} durationInFrames={dur(v.id) + 10} name={`vo ${v.id}`}><Audio src={staticFile(`vo/${v.id}.mp3`)} volume={v.who === 'narrator' ? 1 : 0.95} /></Sequence>)}
      {SFX.map((x, i) => <Sequence key={`${x.file}${i}`} from={Math.max(0, x.at)} name={`sfx ${x.file}`}><Audio src={staticFile(`sfx/${x.file}.wav`)} volume={x.vol} /></Sequence>)}
      <Sequence from={MUSIC_FROM} name="music"><Audio src={staticFile('sfx/music.wav')} volume={musicVol} /></Sequence>
    </AbsoluteFill>
  );
};
