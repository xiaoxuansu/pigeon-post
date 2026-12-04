// Map 04, the Star Ring, drawn in code to match refs/locked/scene_starring.png. (Stub: to be painted.)
import { PAL, R } from '../art/base';
import { RING, VH, VW } from './types';
import type { RingScene } from './types';

export const scene: RingScene = {
  id: 'starring',
  back: (c) => R(c, 0, 0, VW, VH, '#0c0b1e'),
  ring: (c, angle) => {
    c.strokeStyle = '#b9b2d6';
    c.lineWidth = 14;
    c.beginPath();
    c.arc(RING.x, RING.y, RING.r, 0, Math.PI * 2);
    c.stroke();
    c.lineWidth = 3;
    for (let k = 0; k < 4; k++) {
      c.beginPath();
      c.moveTo(RING.x, RING.y);
      c.lineTo(RING.x + Math.cos(angle + (k * Math.PI) / 2) * RING.r, RING.y + Math.sin(angle + (k * Math.PI) / 2) * RING.r);
      c.stroke();
    }
  },
  hatch: (c, _i, x, y, _f, open) => R(c, x - 7, y - 7, 14, 14, open ? '#15121a' : PAL.paper),
  front: () => {},
  courier: (c, x, y) => R(c, x - 6, y - 28, 12, 28, '#3b3f8f'),
};
