// Map 02, Atlantis, drawn in code to match refs/locked/scene_atlantis.png. (Stub: to be painted.)
import { PAL, R } from '../art/base';
import { GROUND, RACK, VH, VW, holeTop } from './types';
import type { Scene } from './types';

export const scene: Scene = {
  id: 'atlantis',
  back: (c) => {
    R(c, 0, 0, VW, VH, '#1f5a6e');
    R(c, 0, GROUND, VW, VH - GROUND, '#cfd8d2');
    R(c, RACK.x, RACK.top, RACK.w, RACK.holes * RACK.pitch, '#cfe3e6');
    for (let i = 0; i < RACK.holes; i++) R(c, RACK.x, holeTop(i), RACK.w - 5, RACK.pitch - RACK.gap, '#0f2a36');
  },
  hole: (c, i, open) => {
    if (!open) R(c, RACK.x, holeTop(i), RACK.w - 5, RACK.pitch - RACK.gap, PAL.paper);
  },
  front: () => {},
  courier: (c, x, y) => R(c, x - 6, y - 28, 12, 28, '#c98a2b'),
};
