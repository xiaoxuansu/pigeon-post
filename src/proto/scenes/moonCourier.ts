// The courier on the Moon: white pressure suit with orange trim, clear bubble helmet, life-support pack,
// the brown satchel on its strap; the grey pigeon head and orange beak show through the glass.
// Painted here from rectangles to match refs/locked/courier_moon_poses.png. Feet at (0, 0), facing right.
import { R } from '../art/base';
import type { Ctx } from '../art/base';
import type { Pose } from './types';
import { H, bake, blob, disc, poly, put, seg } from './moonKit';
import type { Sprite } from './moonKit';

const SUIT = '#f4f5ef';
const SUIT_2 = '#d3d8de';
const SUIT_3 = '#a4abb7';
const SUIT_4 = '#6f7684';
const TRIM = '#e8682a';
const TRIM_L = '#f8a45c';
const TRIM_D = '#a8401f';
const GREY = '#666b77';
const GREY_L = '#878d9a';
const GREY_D = '#4b4f5a';
const GREY_K = '#30333b';
const BEAK = '#f0903a';
const BEAK_D = '#c05a22';
const BAG = '#7a4a2a';
const BAG_L = '#96603a';
const BAG_D = '#4f2e18';
const INK = '#17131a';

type Look = 'keen' | 'blink' | 'glad' | 'sad';
type Rig = {
  bx: number; // torso shift
  by: number;
  hx: number; // head shift on top of the torso's
  hy: number;
  legs: readonly (readonly [number, number, number, number])[]; // hip x, hip y, foot x, foot y (far leg first)
  bare: boolean; // bird legs dangling (in the air)
  look: Look;
  beakOpen: boolean;
};

const leg = (c: Ctx, hx: number, hy: number, fx: number, fy: number, far: boolean, bare: boolean) => {
  if (bare) {
    // a short trouser, then the bare orange leg and spread toes
    seg(c, hx, hy, hx, hy + 1.5, 4, far ? SUIT_2 : SUIT);
    R(c, hx - 2, hy + 3, 4, 1, TRIM);
    R(c, hx - 0.5, hy + 4, 1, 3.5, BEAK);
    R(c, hx - 0.5, hy + 4, H, 3.5, BEAK_D);
    R(c, hx - 2, hy + 7.5, 4, H, BEAK);
    R(c, hx - 2, hy + 8, H, 1, BEAK);
    R(c, hx - 0.5, hy + 8, H, 1.5, BEAK);
    R(c, hx + 1.5, hy + 8, H, 1, BEAK);
    return;
  }
  const ay = fy - 3; // ankle
  seg(c, hx, hy, fx, ay, 4.5, SUIT_3);
  seg(c, hx, hy, fx, ay, 3.5, far ? SUIT_2 : SUIT);
  if (!far) seg(c, hx - 1, hy, fx - 1, ay, 1, SUIT_2);
  // knee crease, orange cuff, boot-less orange foot with toes
  R(c, (hx + fx) / 2 - 1.5, (hy + ay) / 2, 3, H, SUIT_3);
  R(c, fx - 2, ay + 0.5, 4, 1, TRIM);
  R(c, fx - 2, ay + 0.5, 1.5, 1, TRIM_D);
  R(c, fx - 1.5, fy - 1.5, 4, 1.5, BEAK);
  R(c, fx + 2, fy - 1, 1.5, 1, BEAK);
  R(c, fx - 1.5, fy - H, 5, H, BEAK_D);
  R(c, fx - 2, fy - 1, 1, 1, BEAK_D);
};

/** An arm: sleeve to the wrist, orange cuff, the grey wing-hand. */
const arm = (c: Ctx, pts: readonly (readonly [number, number])[], far: boolean, hand: 'fist' | 'point' | 'limp' | 'fan', dir: readonly [number, number]) => {
  const col = far ? SUIT_2 : SUIT;
  const last = pts[pts.length - 1] ?? [0, 0];
  const each = (f: (a: readonly [number, number], b: readonly [number, number]) => void) =>
    pts.forEach((a, k) => {
      const b = pts[k + 1];
      if (b) f(a, b);
    });
  const [dx, dy] = dir;
  const hx = last[0] + dx * 2;
  const hy = last[1] + dy * 2;
  if (hand === 'fan') {
    // the wing thrown open: five broad flight feathers, stepped, in two greys, the longest in the middle
    for (const [a, len, n] of [[-0.8, 7.5, 0], [0.8, 7.5, 1], [-0.4, 10.5, 1], [0.4, 10.5, 0], [0, 12.5, 2]] satisfies [number, number, number][]) {
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const ex = dx * ca - dy * sa;
      const ey = dx * sa + dy * ca;
      const x0 = last[0] + ex * 1.5;
      const y0 = last[1] + ey * 1.5;
      seg(c, x0, y0, last[0] + ex * len, last[1] + ey * len, 4, GREY_K);
      seg(c, x0, y0, last[0] + ex * (len - 0.5), last[1] + ey * (len - 0.5), 3, n === 0 ? GREY_D : GREY);
      seg(c, x0 - ey * 0.75, y0 - Math.abs(ex) * 0.75, last[0] + ex * (len - 2.5) - ey * 0.75, last[1] + ey * (len - 2.5) - Math.abs(ex) * 0.75, 1, n === 2 ? '#a3a9b5' : GREY_L);
      // the pale bar every pigeon carries across its flights
      R(c, last[0] + ex * len * 0.6 - 1.5, last[1] + ey * len * 0.6 - 0.5, 3, 1, n === 2 ? GREY_K : GREY_D);
    }
  }
  each((a, b) => seg(c, a[0], a[1], b[0], b[1], 4, SUIT_3));
  each((a, b) => seg(c, a[0], a[1], b[0], b[1], 3, col));
  if (!far) each((a, b) => seg(c, a[0] + H, a[1] + 1, b[0] + H, b[1] + 1, 1, SUIT_2));
  // cuff
  R(c, last[0] - 2, last[1] - 2, 4, 4, TRIM_D);
  R(c, last[0] - 1.5, last[1] - 1.5, 3, 3, TRIM);
  R(c, last[0] - 1.5, last[1] - 1.5, 1.5, 1, TRIM_L);
  if (hand === 'fist') {
    R(c, hx - 2, hy - 2, 4, 4, GREY_K);
    R(c, hx - 1.5, hy - 1.5, 3, 3, GREY);
    R(c, hx - 1.5, hy - 1.5, 2, 1, GREY_L);
    R(c, hx, hy, 1.5, H, GREY_D);
  } else if (hand === 'limp') {
    R(c, hx - 1.5, hy - 1.5, 3, 3.5, GREY);
    R(c, hx - 1.5, hy - 1.5, 1, 3.5, GREY_L);
    R(c, hx - 0.5, hy + 2, 2, 1, GREY_D);
    R(c, hx + 0.5, hy + 0.5, H, 2, GREY_D);
  } else if (hand === 'point') {
    poly(c, [[hx - 2, hy - 2], [hx + 6.5, hy - 1], [hx + 1, hy + 2.5], [hx - 2, hy + 2]], GREY);
    poly(c, [[hx - 1, hy + 0.5], [hx + 4.5, hy], [hx, hy + 2.5]], GREY_D);
    R(c, hx - 1.5, hy - 1.5, 5, H, GREY_L);
  }
};

const head = (c: Ctx, cx: number, cy: number, look: Look, beakOpen: boolean) => {
  // the bubble: teal rim, then clear dark air all round the head
  disc(c, cx, cy, 8.5, 8.5, '#2c545d');
  blob(c, cx, cy, 8.5, 8.5, (nx, ny) => (Math.hypot(nx, ny) > 0.87 ? (ny < -0.2 ? '#a9e4ea' : ny < 0.5 ? '#6fb9c4' : '#3d6f7a') : null));
  disc(c, cx, cy, 7.5, 7.5, '#0c161b');
  blob(c, cx, cy, 7.5, 7.5, (nx, ny) => (nx < -0.45 && ny > -0.55 && Math.hypot(nx, ny) > 0.7 ? '#1b3038' : null));
  // pigeon head: round crown, the neck widening down into the collar
  const x = cx - 0.5;
  R(c, x - 1, cy - 5.5, 3, H, GREY);
  R(c, x - 2, cy - 5, 5, H, GREY);
  R(c, x - 3, cy - 4.5, 6.5, 1, GREY);
  R(c, x - 3.5, cy - 3.5, 7.5, 7, GREY);
  R(c, x - 4, cy + 2.5, 8.5, 5, GREY);
  R(c, x - 0.5, cy - 5.5, 2.5, H, GREY_L);
  R(c, x, cy - 5, 3, H, GREY_L);
  R(c, x + 1.5, cy - 4.5, 2, 1, GREY_L);
  R(c, x - 3.5, cy - 3.5, 1.5, 6, GREY_D);
  R(c, x - 3, cy - 4.5, 1, 1, GREY_D);
  R(c, x - 4, cy + 2.5, 1.5, 5, GREY_D);
  R(c, x + 3.5, cy + 2.5, 1, 5, GREY_D);
  // neck sheen, the pigeon's own
  R(c, x - 1.5, cy + 3.5, 4.5, H, '#5f8f86');
  R(c, x - 0.5, cy + 4.5, 4, H, '#7a6a9a');
  R(c, x - 2, cy + 5.5, 4, H, '#5f8f86');
  // beak with the pale cere on top
  if (beakOpen) {
    R(c, x + 4, cy - 1.5, 3, 1, BEAK);
    R(c, x + 6.5, cy - 1, 1, H, BEAK);
    R(c, x + 4, cy - 0.5, 2, 1.5, '#7a2418');
    R(c, x + 4, cy + 1, 2.5, 1, BEAK_D);
  } else {
    R(c, x + 4, cy - 1, 3, 1, BEAK);
    R(c, x + 7, cy - 0.5, H, H, BEAK);
    R(c, x + 4, cy, 2.5, 1, BEAK_D);
  }
  R(c, x + 3, cy - 2, 2, 1, '#e4e7ea');
  // the eye: black, with a white fleck, under a dark brow
  const ex = x + 0.5;
  const ey = cy - 3;
  if (look === 'keen') {
    R(c, ex - H, ey - H, 3, 3, GREY_K);
    R(c, ex, ey, 2, 2, '#07060a');
    R(c, ex + 1, ey, 1, 1, '#ffffff');
    R(c, ex - 1.5, ey - 1.5, 2, H, '#07060a'); // a set brow, slanting down to the beak
    R(c, ex, ey - 1, 3, H, '#07060a');
  } else if (look === 'blink') {
    R(c, ex - 0.5, ey + 1, 3, 1, '#07060a');
    R(c, ex - 1.5, ey - 1.5, 2, H, '#07060a');
    R(c, ex, ey - 1, 3, H, '#07060a');
  } else if (look === 'glad') {
    R(c, ex - 0.5, ey + 0.5, 1, 1.5, '#07060a');
    R(c, ex, ey, 2, 1, '#07060a');
    R(c, ex + 1.5, ey + 0.5, 1, 1.5, '#07060a');
    R(c, ex + 0.5, ey, 1, H, '#ffffff');
    R(c, ex + 1, cy + 0.5, 2, 1, '#c8707a'); // a flushed cheek
  } else {
    R(c, ex - H, ey, 3, 3, GREY_K);
    R(c, ex, ey + 0.5, 2, 2, '#07060a');
    R(c, ex, ey + 0.5, 1, 1, '#ffffff');
    R(c, ex - 1, ey - 0.5, 1.5, H, '#07060a'); // brow fallen the other way
    R(c, ex + 0.5, ey - 1, 2, H, '#07060a');
    R(c, ex - 1, ey + 3, 1, 2, '#8fd0e6'); // a tear
    R(c, ex - 1, ey + 3, H, 1, '#e4f6fb');
  }
  // light on the glass: a white arc at the upper right, a faint one low on the left
  blob(c, cx, cy, 7.5, 7.5, (nx, ny) => {
    const r = Math.hypot(nx, ny);
    const a = Math.atan2(ny, nx);
    if (r > 0.8 && r < 0.93 && a > -1.25 && a < -0.35 && !(a > -0.72 && a < -0.6)) return '#eefafc';
    if (r > 0.82 && r < 0.92 && a > 2.2 && a < 2.75) return '#4f8791';
    return null;
  });
};

const torso = (c: Ctx, bx: number, by: number) => {
  // life-support pack on the back
  R(c, bx - 9.5, by - 16, 4.5, 10.5, SUIT_4);
  R(c, bx - 9, by - 15.5, 4, 9.5, SUIT_2);
  R(c, bx - 9, by - 15.5, 4, 1, SUIT);
  R(c, bx - 9, by - 15.5, 1, 9.5, SUIT_3);
  R(c, bx - 8, by - 12.5, 1.5, 1, TRIM);
  R(c, bx - 8, by - 10.5, 1.5, H, '#4f7fb3');
  R(c, bx - 8.5, by - 7.5, 3, 1, SUIT_3);
  // tail feathers out behind
  poly(c, [[bx - 4, by - 7.5], [bx - 11.5, by - 4], [bx - 10.5, by - 3], [bx - 4, by - 4.5]], GREY_D);
  poly(c, [[bx - 4, by - 7], [bx - 9.5, by - 4.5], [bx - 4, by - 5.5]], GREY);
  // the suit
  R(c, bx - 5, by - 15.5, 10.5, 1, SUIT);
  R(c, bx - 5.5, by - 14.5, 11.5, 9.5, SUIT);
  R(c, bx - 5, by - 5, 10.5, 1, SUIT_2);
  R(c, bx - 5.5, by - 14.5, 1.5, 9.5, SUIT_2);
  R(c, bx - 5.5, by - 14.5, H, 9.5, SUIT_3);
  R(c, bx + 5, by - 13, 1, 8, SUIT_2);
  R(c, bx - 0.5, by - 5, 1, 1.5, SUIT_4);
  // mission patch and name tape
  R(c, bx + 1, by - 13, 3, 3, '#2f5f9a');
  R(c, bx + 1.5, by - 13.5, 2, 4, '#2f5f9a');
  R(c, bx + 1.5, by - 12.5, 2, 1, '#8fc0e6');
  R(c, bx + 1.5, by - 11, 2, 1, TRIM);
  // belt and buckle
  R(c, bx - 5.5, by - 8, 11.5, 1.5, BAG_D);
  R(c, bx - 5.5, by - 8, 11.5, 1, BAG);
  R(c, bx + 1, by - 8.5, 2.5, 2, SUIT_4);
  R(c, bx + 1.5, by - 8, 1.5, 1, '#d0d4da');
  // strap from the right shoulder to the satchel at the left hip
  seg(c, bx + 4, by - 14.5, bx - 4, by - 7.5, 1.5, BAG_D);
  seg(c, bx + 4, by - 15, bx - 4, by - 8, 1, BAG_L);
  // satchel
  R(c, bx - 8.5, by - 8, 6.5, 6, BAG_D);
  R(c, bx - 8, by - 7.5, 5.5, 5, BAG);
  R(c, bx - 8, by - 7.5, 5.5, 2, BAG_L);
  R(c, bx - 8, by - 5.5, 5.5, H, BAG_D);
  R(c, bx - 6, by - 5.5, 1.5, 1.5, '#e6c06a');
  R(c, bx - 4.5, by - 9, 1, 1.5, BAG_D);
  // collar ring
  R(c, bx - 5.5, by - 17, 11.5, 2.5, TRIM_D);
  R(c, bx - 5, by - 17, 10.5, 2, TRIM);
  R(c, bx - 2, by - 17, 6, H, TRIM_L);
  R(c, bx - 5, by - 15.5, 10.5, H, '#7a2c14');
};

const RIGS: Record<string, Rig> = {
  idle: { bx: 0, by: 0, hx: 0, hy: 0, legs: [[2.5, -6, 2.5, 0], [-2.5, -6, -2.5, 0]], bare: false, look: 'keen', beakOpen: false },
  windup: { bx: -1.5, by: 0.5, hx: -0.5, hy: 0, legs: [[2, -6, 5.5, 0], [-3, -6, -5.5, 0]], bare: false, look: 'keen', beakOpen: false },
  release: { bx: 3, by: 0.5, hx: 1, hy: 0.5, legs: [[-1, -6, -6.5, -1.5], [4, -6, 8, 0]], bare: false, look: 'keen', beakOpen: true },
  cheer: { bx: 0, by: -3, hx: 0, hy: -0.5, legs: [[2.5, -9, 2.5, 0], [-2.5, -9, -2.5, 0]], bare: true, look: 'glad', beakOpen: true },
  dismay: { bx: 0, by: 1, hx: 1.5, hy: 2, legs: [[2.5, -5.5, 2.5, 0], [-2.5, -5.5, -2.5, 0]], bare: false, look: 'sad', beakOpen: false },
};

const OX = 26;
const OY = 46;
const paint = (c: Ctx, pose: Pose, frame: number) => {
  const g = RIGS[pose] ?? RIGS.idle;
  if (!g) return;
  const bx = g.bx;
  const by = g.by + (pose === 'idle' && frame === 1 ? H : 0);
  const look: Look = frame === 2 && g.look === 'keen' ? 'blink' : g.look;
  g.legs.forEach((l, k) => leg(c, l[0], l[1], l[2], l[3], k === 0, g.bare));
  // far arm, behind the body
  if (pose === 'idle') arm(c, [[bx + 4.5, by - 12.5], [bx + 5.5, by - 8.5]], true, 'limp', [0.1, 1]);
  if (pose === 'windup') arm(c, [[bx + 4.5, by - 12.5], [bx + 8.5, by - 11]], true, 'fist', [1, 0]);
  if (pose === 'release') arm(c, [[bx - 4, by - 12.5], [bx - 9, by - 9.5]], true, 'fist', [-0.8, 0.5]);
  if (pose === 'cheer') arm(c, [[bx + 4, by - 13], [bx + 8.5, by - 17 - frame]], true, 'fan', [0.5, -0.87]);
  if (pose === 'dismay') arm(c, [[bx + 4.5, by - 12.5], [bx + 6, by - 6.5]], true, 'limp', [0, 1]);
  torso(c, bx, by);
  head(c, bx + g.hx + 0.5, by + g.hy - 23.5, look, g.beakOpen);
  // near arm, over the body
  if (pose === 'idle') arm(c, [[bx - 3, by - 12.5], [bx - 3.5, by - 8]], false, 'limp', [0, 1]);
  if (pose === 'windup') arm(c, [[bx - 3, by - 12.5], [bx - 8.5, by - 14], [bx - 9, by - 19.5]], false, 'fist', [0, -1]);
  if (pose === 'release') arm(c, [[bx - 1, by - 12.5], [bx + 8.5, by - 13]], false, 'point', [1, 0]);
  if (pose === 'cheer') arm(c, [[bx - 3.5, by - 13], [bx - 8.5, by - 17 - frame]], false, 'fan', [-0.5, -0.87]);
  if (pose === 'dismay') arm(c, [[bx - 3, by - 12], [bx - 3, by - 6]], false, 'limp', [0, 1]);
  // shoulder flag on the near sleeve
  if (pose !== 'cheer') {
    const sx = pose === 'release' ? bx + 2 : bx - 4.5;
    const sy = pose === 'release' ? by - 14 : by - 13;
    R(c, sx, sy, 2.5, 1, '#2f5f9a');
    R(c, sx, sy + 1, 2.5, 1, '#d9452a');
  }
};

const cache = new Map<string, Sprite>();
const sprite = (pose: Pose, frame: number): Sprite => {
  const key = `${pose}:${frame}`;
  let s = cache.get(key);
  if (!s) {
    s = bake(60, 52, (c) => {
      c.translate(OX, OY);
      paint(c, pose, frame);
    });
    cache.set(key, s);
  }
  return s;
};

/** The courier with his feet at x, y. One-sixth gravity: the cheer is a slow, high hop. */
export const paintMoonCourier = (c: Ctx, x: number, y: number, pose: Pose, t: number) => {
  let frame = 0;
  let dx = 0;
  let dy = 0;
  if (pose === 'idle') frame = t % 3.7 < 0.12 ? 2 : Math.sin(t * 2.2) > 0 ? 1 : 0;
  else if (pose === 'windup') dx = Math.floor(t * 14) % 2 ? H : 0;
  else if (pose === 'cheer') {
    const hop = Math.abs(Math.sin(t * 2.6));
    dy = -Math.round(hop * 10) / 2;
    frame = hop > 0.5 ? 1 : 0;
  } else if (pose === 'dismay') frame = 0;
  put(c, sprite(pose, frame), x - OX + dx, y - OY + dy);
};
