// The courier in Steam City, about 1850: the pigeon as an engine driver. A soft flat cap with brass goggles on its
// band, a red neckerchief, a dark waistcoat with brass buttons, the mail satchel on its strap. His own moves: he
// snaps the goggles down over his eyes to throw, flings his cap in the air when a letter goes in, and pulls it down
// over his eyes when one is lost. Painted from rectangles on the half-unit grid. Feet at (0, 0), facing right.
import { HD, R } from '../art/base';
import type { Ctx } from '../art/base';
import type { Pose } from './types';
import { H, bake, disc, poly, put, seg } from './moonKit';
import type { Sprite } from './moonKit';
import { BRASS, INK, RED, RED_D, RED_L } from './steamKit';

const GREY = '#7d8494';
const GREY_L = '#a3aab8';
const GREY_D = '#5a6070';
const GREY_K = '#3c404c';
const BEAK = '#f0903a';
const BEAK_D = '#c05a22';
const CAP = '#2f3a4e';
const CAP_L = '#4a5a74';
const CAP_D = '#1c2332';
const VEST = '#2c4458';
const VEST_L = '#42627c';
const VEST_D = '#1c2c3a';
const BAG = '#7a4a2a';
const BAG_L = '#9a6238';
const BAG_D = '#4f2e18';
const LENS = '#8fd6e6';

type Look = 'keen' | 'blink' | 'glad' | 'hid';
type Goggles = 'up' | 'down' | 'none';
type Rig = {
  bx: number;
  by: number;
  hx: number;
  hy: number;
  legs: readonly (readonly [number, number, number, number])[];
  look: Look;
  beakOpen: boolean;
  goggles: Goggles;
  /** the cap: on his head, pulled down over his eyes, or off (in the air: it is painted apart) */
  cap: 'on' | 'low' | 'off';
};

const leg = (c: Ctx, hx: number, hy: number, fx: number, fy: number) => {
  seg(c, hx, hy, fx, fy - 1.5, 1.5, BEAK_D);
  seg(c, hx, hy, fx, fy - 1.5, 1, BEAK);
  R(c, fx - 1.5, fy - 1.5, 5, 1.5, BEAK);
  R(c, fx - 1.5, fy - H, 5.5, H, BEAK_D);
  R(c, fx - 2.5, fy - 1, 1.5, 1, BEAK_D);
};

/** A wing as an arm: the upper wing to the wrist, then the hand of flight feathers. */
const wing = (c: Ctx, pts: readonly (readonly [number, number])[], far: boolean, hand: 'fold' | 'fist' | 'point' | 'fan', dir: readonly [number, number]) => {
  const col = far ? GREY_D : GREY;
  pts.forEach((a, k) => {
    const b = pts[k + 1];
    if (!b) return;
    seg(c, a[0], a[1], b[0], b[1], 4.5, GREY_K);
    seg(c, a[0], a[1], b[0], b[1], 3.5, col);
    if (!far) seg(c, a[0] - H, a[1] - H, b[0] - H, b[1] - H, 1, GREY_L);
  });
  const last = pts[pts.length - 1] ?? [0, 0];
  const [dx, dy] = dir;
  const x = last[0];
  const y = last[1];
  if (hand === 'fan') {
    // the wing thrown open: five flight feathers, the middle one longest
    for (let k = -2; k <= 2; k++) {
      const a = Math.atan2(dy, dx) + k * 0.3;
      const len = 7 - Math.abs(k) * 1.2;
      seg(c, x, y, x + Math.cos(a) * len, y + Math.sin(a) * len, 2, k % 2 ? GREY_D : GREY_K);
      seg(c, x, y, x + Math.cos(a) * (len - 1), y + Math.sin(a) * (len - 1), 1, k % 2 ? GREY_L : GREY);
    }
    return;
  }
  if (hand === 'point') {
    seg(c, x, y, x + dx * 5, y + dy * 5, 2.5, GREY_K);
    seg(c, x, y, x + dx * 4.5, y + dy * 4.5, 1.5, GREY_L);
    seg(c, x, y + 1.5, x + dx * 3, y + dy * 3 + 1.5, 1.5, GREY_D);
    return;
  }
  if (hand === 'fist') {
    R(c, x + dx * 2 - 2.5, y + dy * 2 - 2.5, 5, 5, GREY_K);
    R(c, x + dx * 2 - 2, y + dy * 2 - 2, 4, 4, far ? GREY_D : GREY);
    R(c, x + dx * 2 - 2, y + dy * 2 - 2, 4, 1, GREY_L);
    return;
  }
  // folded: three feather tips hanging
  R(c, x - 2, y, 4.5, 3.5, GREY_K);
  R(c, x - 1.5, y, 1, 3, col);
  R(c, x, y, 1, 3.5, GREY_L);
  R(c, x + 1.5, y, 1, 2.5, col);
};

/**
 * A wing lifted to the head, for the pose of dismay: each length of it tapers from a to b (half-widths w0 to w1), a
 * line of light along its top and the edges of its covert feathers along its underside.
 */
const plume = (c: Ctx, a: readonly [number, number], b: readonly [number, number], w0: number, w1: number, far: boolean) => {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const ux = (b[0] - a[0]) / len;
  const uy = (b[1] - a[1]) / len;
  // the normal that points up the picture
  const s = ux > 0 ? 1 : -1;
  const nx = uy * s;
  const ny = -ux * s;
  const quad = (g0: number, g1: number): [number, number][] => [[a[0] + nx * g0, a[1] + ny * g0], [b[0] + nx * g1, b[1] + ny * g1], [b[0] - nx * g1, b[1] - ny * g1], [a[0] - nx * g0, a[1] - ny * g0]];
  poly(c, quad(w0 + H, w1 + H), GREY_K);
  disc(c, a[0], a[1], w0 + H, w0 + H, GREY_K);
  poly(c, quad(w0, w1), far ? GREY_D : GREY);
  disc(c, a[0], a[1], w0, w0, far ? GREY_D : GREY);
  if (!far) seg(c, a[0] + nx * (w0 - 1), a[1] + ny * (w0 - 1), b[0] + nx * (w1 - 1), b[1] + ny * (w1 - 1), 1, GREY_L);
  for (const k of [0.3, 0.62]) {
    const w = w0 + (w1 - w0) * k;
    const px = a[0] + (b[0] - a[0]) * k - nx * w;
    const py = a[1] + (b[1] - a[1]) * k - ny * w;
    seg(c, px, py, px + nx * w * 0.9 - ux * 1.5, py + ny * w * 0.9 - uy * 1.5, 1, far ? GREY_K : GREY_D);
  }
};
/** the flight feathers at the end of such a wing, curled over the cap: three of them, about the angle `turn` */
const clasp = (c: Ctx, x: number, y: number, turn: number, far: boolean) => {
  for (let k = -1; k <= 1; k++) {
    const a = turn + k * 0.5;
    const len = 5.5 - Math.abs(k);
    seg(c, x, y, x + Math.cos(a) * len, y + Math.sin(a) * len, 2.5, GREY_K);
    seg(c, x, y, x + Math.cos(a) * (len - 0.5), y + Math.sin(a) * (len - 0.5), 1.5, far ? GREY_D : k ? GREY : GREY_L);
  }
};

/** The flat cap, its crown's middle at x, y: a soft full crown, a band, a short peak out over the beak. */
export const paintCap = (c: Ctx, x: number, y: number, goggles: boolean) => {
  R(c, x - 6, y - 3, 12.5, 5, INK);
  R(c, x - 5, y - 4, 10.5, 1.5, INK);
  R(c, x - 5.5, y - 2.5, 11.5, 4, CAP);
  R(c, x - 4.5, y - 3.5, 9.5, 1.5, CAP);
  R(c, x - 3.5, y - 3.5, 6, 1, CAP_L);
  R(c, x - 5.5, y - 2, 2, 3, CAP_D);
  R(c, x - 0.5, y - 4.5, 1.5, 1, CAP_L); // the button on top
  // the band and the peak
  R(c, x - 5.5, y + 0.5, 11.5, 1.5, CAP_D);
  R(c, x + 3, y + 1, 7.5, 2.5, INK);
  R(c, x + 3.5, y + 1.5, 6.5, 1.5, CAP_D);
  R(c, x + 4, y + 1.5, 5, H, CAP_L);
  if (!goggles) return;
  // the goggles pushed up on the band: two brass rings, pale glass
  for (const gx of [x - 3.5, x + 1]) {
    R(c, gx - H, y - 2, 4.5, 4, INK);
    R(c, gx, y - 1.5, 3.5, 3, BRASS.l);
    R(c, gx + 0.5, y - 1, 2.5, 2, LENS);
    R(c, gx + 0.5, y - 1, 1, 1, '#eaffff');
  }
  R(c, x - 0.5, y - 0.5, 2, 1, BRASS.d);
};

const head = (c: Ctx, x: number, y: number, g: Rig, look: Look) => {
  disc(c, x, y, 6, 6, INK);
  disc(c, x, y, 5.5, 5.5, GREY);
  disc(c, x + 1, y - 1, 3.5, 3.5, GREY_L);
  R(c, x - 5, y - 2, 1.5, 5, GREY_D);
  // the beak, with the pale cere over it
  if (g.beakOpen) {
    R(c, x + 4.5, y - 1, 4, 1.5, BEAK);
    R(c, x + 4.5, y + 0.5, 2.5, 1.5, '#7a2418');
    R(c, x + 4.5, y + 2, 3, 1, BEAK_D);
  } else {
    R(c, x + 4.5, y - 0.5, 4, 1.5, BEAK);
    R(c, x + 8, y, 1, H, BEAK);
    R(c, x + 4.5, y + 1, 3, 1, BEAK_D);
  }
  R(c, x + 3.5, y - 1.5, 2, 1, '#eef0f2');
  const ex = x + 0.5;
  const ey = y - 2.5;
  if (g.goggles === 'down') {
    // goggles over the eyes: the strap round the head, one brass ring, bright glass
    R(c, x - 5.5, ey + 0.5, 6, 1.5, BAG_D);
    R(c, ex - 1.5, ey - 1.5, 6, 6, INK);
    R(c, ex - 1, ey - 1, 5, 5, BRASS.l);
    R(c, ex - 1, ey - 1, 5, 1, BRASS.h);
    R(c, ex, ey, 3, 3, LENS);
    R(c, ex, ey, 1.5, 1.5, '#eaffff');
    R(c, ex + 1.5, ey + 1.5, 1, 1, INK);
  } else if (look === 'keen') {
    R(c, ex - H, ey - H, 3, 3, GREY_K);
    R(c, ex, ey, 2, 2, '#07060a');
    R(c, ex + 1, ey, 1, 1, '#ffffff');
  } else if (look === 'blink') {
    R(c, ex - 0.5, ey + 1, 3, 1, '#07060a');
  } else if (look === 'glad') {
    R(c, ex - 0.5, ey + 0.5, 1, 1.5, '#07060a');
    R(c, ex, ey, 2, 1, '#07060a');
    R(c, ex + 1.5, ey + 0.5, 1, 1.5, '#07060a');
    R(c, ex + 1.5, y + 1, 2, 1, '#d07a84');
  }
  if (g.cap === 'on') paintCap(c, x - 0.5, y - 5.5, g.goggles === 'up');
  else if (g.cap === 'low') paintCap(c, x + 0.5, y - 2.5, false);
  else {
    // bare-headed: a tuft of feathers the cap had flattened
    R(c, x - 2, y - 7, 1.5, 2, GREY_K);
    R(c, x, y - 8, 1.5, 3, GREY_D);
    R(c, x + 2, y - 7, 1.5, 2, GREY_K);
  }
};

const torso = (c: Ctx, bx: number, by: number, flutter: number, droop: boolean) => {
  // tail feathers out behind
  poly(c, [[bx - 4, by - 10], [bx - 12.5, by - 5.5], [bx - 11.5, by - 4], [bx - 4, by - 6]], GREY_K);
  poly(c, [[bx - 4, by - 9.5], [bx - 10.5, by - 6], [bx - 4, by - 7.5]], GREY_D);
  // the round body, pale underneath
  disc(c, bx, by - 11, 7.5, 6.5, INK);
  disc(c, bx, by - 11, 7, 6, GREY);
  disc(c, bx + 1, by - 8.5, 4.5, 3, GREY_L);
  // the waistcoat, open over the breast, two brass buttons
  R(c, bx - 6, by - 15.5, 9, 8.5, VEST_D);
  R(c, bx - 5.5, by - 15.5, 8, 8, VEST);
  R(c, bx - 5.5, by - 15.5, 1.5, 8, VEST_L);
  R(c, bx + 2.5, by - 15.5, 1, 8, VEST_D);
  R(c, bx + 0.5, by - 13, 1.5, 1.5, BRASS.l);
  R(c, bx + 0.5, by - 10, 1.5, 1.5, BRASS.l);
  // the strap from the far shoulder to the satchel at the hip, and the satchel with a letter in it
  seg(c, bx + 3.5, by - 15.5, bx - 5, by - 8, 1.5, BAG_D);
  seg(c, bx + 3.5, by - 16, bx - 5, by - 8.5, 1, BAG_L);
  R(c, bx - 10, by - 9, 7.5, 7, INK);
  R(c, bx - 9.5, by - 8.5, 6.5, 6, BAG);
  R(c, bx - 9.5, by - 8.5, 6.5, 2.5, BAG_L);
  R(c, bx - 9.5, by - 6, 6.5, H, BAG_D);
  R(c, bx - 7, by - 6, 1.5, 1.5, BRASS.l);
  R(c, bx - 8.5, by - 10.5, 4, 2, '#fff6e0');
  R(c, bx - 8.5, by - 10.5, 4, H, '#ffffff');
  // the neckerchief: a red band, its knot at the breast and two tails
  R(c, bx - 4.5, by - 18, 10, 3, RED_D);
  R(c, bx - 4, by - 18, 9, 2.5, RED);
  R(c, bx - 2, by - 18, 5, 1, RED_L);
  R(c, bx + 3, by - 16.5, 3, 3, RED_D);
  R(c, bx + 3.5, by - 16, 2, 2, RED_L);
  if (droop) {
    R(c, bx + 3.5, by - 14, 1.5, 5, RED);
    R(c, bx + 5, by - 14, 1.5, 4, RED_D);
  } else {
    poly(c, [[bx + 4, by - 15], [bx + 9.5, by - 13 + flutter], [bx + 8.5, by - 11.5 + flutter], [bx + 4, by - 13]], RED);
    poly(c, [[bx + 4, by - 14], [bx + 8, by - 10 - flutter], [bx + 6.5, by - 9.5 - flutter], [bx + 3.5, by - 12.5]], RED_D);
  }
};

const RIGS: Record<Pose, Rig> = {
  idle: { bx: 0, by: 0, hx: 0, hy: 0, legs: [[2.5, -5, 2.5, 0], [-2.5, -5, -2.5, 0]], look: 'keen', beakOpen: false, goggles: 'up', cap: 'on' },
  windup: { bx: -2, by: 0.5, hx: -1, hy: 0.5, legs: [[2, -5, 5.5, 0], [-3, -5, -5.5, 0]], look: 'keen', beakOpen: false, goggles: 'down', cap: 'on' },
  release: { bx: 3, by: 1, hx: 1.5, hy: 0.5, legs: [[-1, -5, -6.5, -1], [4, -5, 8, 0]], look: 'keen', beakOpen: true, goggles: 'down', cap: 'on' },
  cheer: { bx: 0, by: -1, hx: 0, hy: -1, legs: [[2.5, -6, 4, 0], [-2.5, -6, -4, 0]], look: 'glad', beakOpen: true, goggles: 'none', cap: 'off' },
  dismay: { bx: 0, by: 1.5, hx: 1, hy: 2.5, legs: [[2.5, -4.5, 2.5, 0], [-2.5, -4.5, -2.5, 0]], look: 'hid', beakOpen: false, goggles: 'none', cap: 'low' },
};

const OX = 26;
const OY = 50;
const paint = (c: Ctx, pose: Pose, frame: number) => {
  const g = RIGS[pose];
  const bx = g.bx;
  const by = g.by + (pose === 'idle' && frame === 1 ? H : 0);
  const look: Look = frame === 2 && g.look === 'keen' ? 'blink' : g.look;
  g.legs.forEach((l) => leg(c, l[0], l[1], l[2], l[3]));
  // the far wing, behind the body
  if (pose === 'windup') wing(c, [[bx + 4, by - 13], [bx + 8.5, by - 12]], true, 'fist', [1, 0]);
  if (pose === 'release') wing(c, [[bx - 4, by - 13], [bx - 9, by - 10]], true, 'fold', [-0.8, 0.5]);
  if (pose === 'cheer') wing(c, [[bx + 4, by - 14], [bx + 8, by - 19 - frame]], true, 'fan', [0.45, -0.9]);
  // (dismay: the far wing comes up behind his head to the back of the cap)
  if (pose === 'dismay') {
    plume(c, [bx - 3.5, by - 14], [bx - 6, by - 22.5], 2.5, 1.5, true);
    clasp(c, bx - 6, by - 22.5, -1.0, true);
  }
  torso(c, bx, by, frame === 1 ? 1 : 0, pose === 'dismay');
  head(c, bx + g.hx + 0.5, by + g.hy - 22.5, g, look);
  // the near wing, over the body
  if (pose === 'idle') wing(c, [[bx - 2.5, by - 13.5], [bx - 3.5, by - 8.5]], false, 'fold', [0, 1]);
  if (pose === 'windup') wing(c, [[bx - 3, by - 13.5], [bx - 9, by - 15], [bx - 10, by - 21]], false, 'fist', [0, -1]);
  if (pose === 'release') wing(c, [[bx - 1, by - 13.5], [bx + 9, by - 14.5]], false, 'point', [1, -0.1]);
  if (pose === 'cheer') wing(c, [[bx - 3.5, by - 14], [bx - 8, by - 19 - frame]], false, 'fan', [-0.45, -0.9]);
  // (dismay: the near wing is up at the peak of the cap, pulling it down, its feathers curled over the peak)
  if (pose === 'dismay') {
    plume(c, [bx - 2, by - 13], [bx + 5, by - 15.5], 3, 2.5, false);
    plume(c, [bx + 5, by - 15.5], [bx + 9, by - 21], 2.5, 1.5, false);
    clasp(c, bx + 9, by - 21, -1.9, false);
  }
};

const cache = new Map<string, Sprite>();
const sprite = (pose: Pose, frame: number): Sprite => {
  const key = `${pose}:${frame}`;
  let s = cache.get(key);
  if (!s) {
    s = bake(60, 56, (c) => {
      c.translate(OX, OY);
      paint(c, pose, frame);
    });
    cache.set(key, s);
  }
  return s;
};
let capTile: Sprite | null = null;

/** The engine driver with his feet at x, y. */
export const paintSteamCourier = (c: Ctx, x: number, y: number, pose: Pose, t: number) => {
  let frame = 0;
  let dx = 0;
  if (pose === 'idle') frame = t % 4.1 < 0.12 ? 2 : Math.sin(t * 2.6) > 0 ? 1 : 0;
  else if (pose === 'windup') dx = Math.floor(t * 14) % 2 ? H : 0;
  else if (pose === 'cheer') frame = Math.sin(t * 9) > 0 ? 1 : 0;
  put(c, sprite(pose, frame), x - OX + dx, y - OY);
  if (pose === 'cheer') {
    // the cap, flung up: it tips back as it rises, turns level at the top and tips forward as it comes down on the
    // same beat (the tilt is a shear of whole columns, so every pixel stays hard), with two streaks of air behind it
    const u = (t * 1.9) % 1;
    const up = Math.sin(u * Math.PI);
    const tile = (capTile ??= bake(CAP_W, 10, (g) => paintCap(g, 7, 5.5, true)));
    const cx = Math.round((x - 7 + Math.sin(u * Math.PI * 2) * 2) * 2) / 2;
    const cy = Math.round((y - 34 - up * 15) * 2) / 2;
    const slope = Math.cos(u * Math.PI) * 0.25;
    for (let k = 0; k < CAP_W; k++) c.drawImage(tile.cv, k * HD, 0, HD, tile.cv.height, cx + k, cy + Math.round((k - 7) * slope * 2) / 2, 1, tile.h);
    if (u > 0.08 && u < 0.4) {
      R(c, cx + 3, cy + 13, 1, 3.5, '#ffffff');
      R(c, cx + 10, cy + 14, 1, 2.5, '#f3e2c0');
    } else if (u > 0.6 && u < 0.92) {
      R(c, cx + 3, cy - 5.5, 1, 3.5, '#ffffff');
      R(c, cx + 10, cy - 5, 1, 2.5, '#f3e2c0');
    }
  }
};
const CAP_W = 22;
