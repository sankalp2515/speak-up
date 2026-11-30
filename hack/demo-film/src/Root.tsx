import React from 'react';
import { Composition } from 'remotion';
import { Film } from './Film';
import { FPS } from './theme';
import { TOTAL } from './timeline';

export const Root: React.FC = () => (
  <Composition id="SpeakUpFilm" component={Film} durationInFrames={TOTAL} fps={FPS} width={1920} height={1080} />
);
