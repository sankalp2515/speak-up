// Where each scene cuts into the recorded app clips (seconds inside the clip) and the camera moves.
// Measured from the recordings (see hack/demo-film/README.md). x,y are 0..1 of the app screen; z is zoom.
import type { Cam } from './lib';
import { s } from './theme';

export const CLIPS = {
  fixed: { file: 'clips/talk-fixed.mp4', start: 3.5, rate: 1.2, cams: [
    { at: 0, x: 0.5, y: 0.5, z: 1 }, { at: s(1.0), x: 0.27, y: 0.33, z: 1.55 }, { at: s(6.3), x: 0.27, y: 0.33, z: 1.55 },
    { at: s(7.3), x: 0.74, y: 0.3, z: 1.5 }, { at: s(11.0), x: 0.74, y: 0.3, z: 1.5 }, { at: s(12.0), x: 0.3, y: 0.62, z: 1.4 },
  ] as Cam[] },
  listen: { file: 'clips/talk-choose.mp4', start: 1.6, rate: 1.0, cams: [{ at: 0, x: 0.3, y: 0.3, z: 1.2 }, { at: s(1.2), x: 0.26, y: 0.33, z: 1.6 }, { at: s(6.4), x: 0.45, y: 0.3, z: 1.25 }] as Cam[] },
  choose: { file: 'clips/talk-choose.mp4', start: 11.6, rate: 1.0, cams: [
    { at: 0, x: 0.72, y: 0.3, z: 1.45 }, { at: s(4.6), x: 0.72, y: 0.3, z: 1.45 }, { at: s(5.4), x: 0.7, y: 0.17, z: 1.7 },
    { at: s(8.2), x: 0.7, y: 0.17, z: 1.7 }, { at: s(9.4), x: 0.72, y: 0.3, z: 1.6 },
  ] as Cam[] },
  speak: { file: 'clips/talk-choose.mp4', start: 24.4, rate: 1.15, cams: [{ at: 0, x: 0.72, y: 0.3, z: 1.45 }, { at: s(1.4), x: 0.32, y: 0.7, z: 1.4 }, { at: s(6.6), x: 0.32, y: 0.7, z: 1.4 }, { at: s(7.3), x: 0.5, y: 0.5, z: 1.0 }] as Cam[] },
  prepare: { file: 'clips/prepare.mp4', start: 8.0, rate: 2.0, cams: [{ at: 0, x: 0.5, y: 0.4, z: 1.15 }, { at: s(0.8), x: 0.62, y: 0.42, z: 1.5 }, { at: s(6.6), x: 0.62, y: 0.42, z: 1.5 }, { at: s(7.4), x: 0.62, y: 0.74, z: 1.45 }] as Cam[] },
  prepared: { file: 'clips/prepared.mp4', start: 6.5, rate: 1.6, cams: [{ at: 0, x: 0.3, y: 0.3, z: 1.4 }, { at: s(1.6), x: 0.74, y: 0.3, z: 1.6 }] as Cam[] },
  help: { file: 'clips/help.mp4', start: 3.0, rate: 1.0, cams: [{ at: 0, x: 0.9, y: 0.06, z: 2.2 }, { at: s(2.4), x: 0.9, y: 0.06, z: 2.2 }, { at: s(3.4), x: 0.5, y: 0.5, z: 1.0 }] as Cam[] },
};
