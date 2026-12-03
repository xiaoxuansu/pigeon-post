// Specimen page for the scenes: one place, frozen at a chosen moment, for screenshots against the locked references.
//   ?place=changan|lagoon|moon  &doors=11010 (1 = open)  &pose=idle|windup|release|cheer|dismay  &t=seconds  &live=1
import { unitContext } from '../art/base';
import { paintLetter } from '../art/cast';
import { scene as changan } from './changan';
import { scene as lagoon } from './lagoon';
import { scene as moon } from './moon';
import { RACK, START, VH, VW } from './types';
import type { Pose, Scene } from './types';

const q = new URLSearchParams(location.search);
const scenes: Record<string, Scene> = { changan, lagoon, moon };
const s = scenes[q.get('place') ?? 'changan'] ?? changan;
const doors = (q.get('doors') ?? '11111').padEnd(RACK.holes, '1');
const poses: Pose[] = ['idle', 'windup', 'release', 'cheer', 'dismay'];
const pose = poses.find((p) => p === q.get('pose')) ?? 'idle';
const canvas = document.getElementById('scene');
if (!(canvas instanceof HTMLCanvasElement)) throw new Error('no canvas');
const c = unitContext(canvas, VW, VH);
const t0 = Number(q.get('t') ?? '1.5');
const paint = (t: number) => {
  s.back(c, t);
  for (let i = 0; i < RACK.holes; i++) s.hole(c, i, doors[i] === '1', 9, t);
  s.courier(c, START.x - 8, START.y + 18, pose, t);
  paintLetter(c, 180, 250, 0.4); // a letter in mid-air: it must read against the middle of the picture
  s.front(c, t);
};
let frames = 0;
let spent = 0;
const loop = (now: number) => {
  const a = performance.now();
  paint(q.get('live') ? now / 1000 : t0);
  spent += performance.now() - a;
  frames++;
  Object.assign(window, { __scene: { frames, msPerFrame: spent / frames } });
  requestAnimationFrame(loop);
};
requestAnimationFrame(loop);
