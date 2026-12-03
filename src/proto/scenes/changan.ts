// The rescue screen in this place, drawn in code to match refs/locked/scene_changan.png. (Stub: to be painted.)
import { PAL, R } from '../art/base';
import { GROUND, RACK, VH, VW, holeTop } from './types';
import type { Scene } from './types';

export const scene: Scene = {
  id: 'changan',
  back: (c) => {
    R(c, 0, 0, VW, VH, '#444a55');
    R(c, 0, GROUND, VW, VH - GROUND, '#2c3038');
    R(c, RACK.x, RACK.top, RACK.w, RACK.holes * RACK.pitch, '#70757f');
    for (let i = 0; i < RACK.holes; i++) R(c, RACK.x, holeTop(i), RACK.w - 5, RACK.pitch - RACK.gap, '#15121a');
  },
  hole: (c, i, open) => {
    if (!open) R(c, RACK.x, holeTop(i), RACK.w - 5, RACK.pitch - RACK.gap, PAL.paper);
  },
  front: () => {},
  courier: (c, x, y) => R(c, x - 6, y - 28, 12, 28, '#8a909a'),
};
