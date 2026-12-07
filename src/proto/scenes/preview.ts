// Specimen page for the scenes: one place, frozen at a chosen moment, for screenshots against the locked references.
//   ?place=changan|lagoon|moon|atlantis|starring|steam|beat (starring also takes &angle=radians)  &doors=11010 (1 = open)  &pose=idle|windup|release|cheer|dismay  &t=seconds  &live=1
//   THE LIVING POSTCARD: &level=0..5  &lights=0..10  &still=1 (as in play)  &corridor=1 (the letter's corridor in red)  &zones=1 (what the levels add, outlined)
//   &bare=1 paints the back alone (no courier, no letter, no doors): what the levels are compared on.
// window.__scene.paint(level, lights, still, t) repaints it; window.__scene.zones / .corridor are that place's lists.
import { unitContext } from '../art/base';
import { paintLetter } from '../art/cast';
import { scene as changan } from './changan';
import { scene as lagoon } from './lagoon';
import { scene as moon } from './moon';
import { scene as atlantis } from './atlantis';
import { scene as starring } from './starring';
import { scene as steam } from './steam';
import { scene as beat } from './beat';
import { CORRIDOR, CORRIDOR_CELL } from './corridor';
import { WAKES } from './wakes';
import { RACK, RING, START, VH, VW } from './types';
import type { Community, Pose, Scene } from './types';

const q = new URLSearchParams(location.search);
const scenes: Record<string, Scene> = { changan, lagoon, moon, atlantis, steam, beat };
const WORLD: Record<string, string> = { changan: 'earth', lagoon: 'sea', moon: 'moon', starring: 'orbit', steam: 'steam', atlantis: 'atlantis', beat: 'beat' };
const place = q.get('place') ?? 'changan';
const world = WORLD[place] ?? 'earth';
const s = scenes[place] ?? changan;
const doors = (q.get('doors') ?? '11111').padEnd(RACK.holes, '1');
const poses: Pose[] = ['idle', 'windup', 'release', 'cheer', 'dismay'];
const pose = poses.find((p) => p === q.get('pose')) ?? 'idle';
const canvas = document.getElementById('scene');
if (!(canvas instanceof HTMLCanvasElement)) throw new Error('no canvas');
const c = unitContext(canvas, VW, VH);
let t0 = Number(q.get('t') ?? '1.5');
const ringMode = place === 'starring';
const angle0 = Number(q.get('angle') ?? '0.4');
const bare = q.get('bare') === '1';
let town: Community = { level: Number(q.get('level') ?? '0'), lights: Number(q.get('lights') ?? '0'), still: q.get('still') === '1' };
const marks = () => {
  if (q.get('corridor') === '1') {
    c.fillStyle = 'rgba(255,40,60,0.38)';
    (CORRIDOR[world] ?? []).forEach((row, y) => {
      for (const span of row.split(',')) {
        if (!span) continue;
        const [a = 0, b = 0] = span.split('-').map(Number);
        c.fillRect(a * CORRIDOR_CELL, y * CORRIDOR_CELL, (b - a + 1) * CORRIDOR_CELL, CORRIDOR_CELL);
      }
    });
  }
  if (q.get('zones') === '1') {
    for (const z of WAKES[world]?.zones ?? []) {
      if (z.from > town.level) continue;
      c.strokeStyle = z.far ? '#40e0ff' : z.moves ? '#ff60ff' : '#60ff60';
      c.lineWidth = 0.5;
      c.strokeRect(z.x, z.y, z.w, z.h);
    }
  }
};
const paintRing = (t: number) => {
  const angle = q.get('live') ? angle0 + t * 0.4 : angle0;
  starring.back(c, t, town);
  if (bare) return;
  starring.ring(c, angle, t);
  for (let i = 0; i < RACK.holes; i++) {
    const f = angle + (i * Math.PI * 2) / RACK.holes;
    starring.hatch(c, i, RING.x + Math.cos(f) * RING.r, RING.y + Math.sin(f) * RING.r, f, doors[i] === '1', 9, t);
  }
  starring.courier(c, 46, 310, pose, t);
  paintLetter(c, 130, 270, 0.4);
  starring.front(c, t);
};
const paint = (t: number) => {
  if (ringMode) {
    paintRing(t);
    marks();
    return;
  }
  s.back(c, t, town);
  if (!bare) {
    for (let i = 0; i < RACK.holes; i++) s.hole(c, i, doors[i] === '1', 9, t);
    s.courier(c, START.x - 8, START.y + 18, pose, t);
    paintLetter(c, 180, 250, 0.4); // a letter in mid-air: it must read against the middle of the picture
    s.front(c, t);
  }
  marks();
};
let frames = 0;
let spent = 0;
const loop = (now: number) => {
  const a = performance.now();
  paint(q.get('live') ? now / 1000 : t0);
  spent += performance.now() - a;
  frames++;
  Object.assign(window, {
    __scene: {
      frames, msPerFrame: spent / frames, zones: WAKES[world]?.zones ?? [], corridor: CORRIDOR[world] ?? [], cell: CORRIDOR_CELL,
      /** repaint at once as the day has made it, at time t */
      paint: (level: number, lights: number, still: boolean, t: number) => {
        town = { level, lights, still };
        t0 = t;
        paint(t);
      },
      /** the mean cost of n paints, in ms (the drawing calls themselves) */
      cost: (n: number) => {
        const from = performance.now();
        for (let i = 0; i < n; i++) paint(t0 + i / 60);
        return (performance.now() - from) / n;
      },
    },
  });
  requestAnimationFrame(loop);
};
requestAnimationFrame(loop);
