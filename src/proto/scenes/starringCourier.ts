// The courier of the Star Ring: indigo suit with cyan piping and a gold star badge, clear bubble helmet, jet pack,
// the brown satchel, and a horseshoe-magnet gauntlet on the far wing. He floats with his legs tucked; a thin tether
// curls away to the left edge. Painted from rectangles to match refs/locked/courier_starring_poses.png.
// Feet at (0, 0), facing right.
import { R } from '../art/base';
import type { Ctx } from '../art/base';
import type { Pose } from './types';
import { H, bake, disc, lean, pixels, poly, put, seg } from './starringKit';
import type { Pt, Sprite } from './starringKit';

const SU = '#3d3c7c';
const SU_L = '#5552a0';
const SU_D = '#2b2a5a';
const SU_K = '#15143a';
const CY = '#48e4ea';
const CY_L = '#c4fbfb';
const CY_D = '#1f95a6';
const GOLD = '#f7c948';
const GREY = '#6a6f7c';
const GREY_L = '#8d93a1';
const GREY_D = '#4c505b';
const GREY_K = '#2e3139';
const BEAK = '#f0903a';
const BEAK_D = '#c05a22';
const PACK = '#56618f';
const PACK_L = '#8792c0';
const PACK_D = '#343c66';
const BAG = '#7a4a2a';
const BAG_L = '#9a6540';
const BAG_D = '#4a2c18';
const INK = '#15121c';
const MAG_RED = '#e8483a';

type Look = 'keen' | 'glad' | 'sad';
type Hand = 'limp' | 'letter' | 'point' | 'fan' | 'magnet' | 'droop' | 'dangle';
type Rig = {
  bx: number;
  by: number;
  hx: number;
  hy: number;
  near: readonly Pt[];
  nearHand: Hand;
  nearDir: Pt;
  far: readonly Pt[];
  farHand: Hand;
  farDir: Pt;
  legs: readonly [Pt, Pt, Pt, Pt, Pt, Pt]; // far hip, knee, foot; near hip, knee, foot
  tilt: number; // how far the whole body leans toward the wheel, as a shear
  slack: boolean;
  look: Look;
  beakOpen: boolean;
};

const RIGS: Record<Pose, Rig> = {
  idle: {
    bx: 0, by: 0, hx: 0, hy: 0,
    near: [[3, -13.5], [5.5, -10], [5, -7]], nearHand: 'limp', nearDir: [0.2, 1],
    far: [[-1, -13], [5.5, -11.5], [9.5, -12.5]], farHand: 'magnet', farDir: [1, -0.15],
    legs: [[-2.5, -5.5], [-0.5, -3], [-4, 0], [1.5, -5.5], [4, -3], [1, 0.5]],
    tilt: 0.22, slack: false, look: 'keen', beakOpen: false,
  },
  windup: {
    bx: 1, by: 0, hx: -0.5, hy: 0,
    near: [[2, -14.5], [-4, -18.5], [-8, -25]], nearHand: 'letter', nearDir: [-0.35, -1],
    far: [[0, -12.5], [5, -9], [8.5, -5.5]], farHand: 'magnet', farDir: [0.8, 0.6],
    legs: [[-2.5, -5.5], [0.5, -3.5], [-3, -1], [1.5, -5.5], [5, -4], [2.5, -0.5]],
    tilt: -0.17, slack: false, look: 'keen', beakOpen: false,
  },
  release: {
    bx: 0, by: 0, hx: 0.5, hy: 0,
    near: [[3.5, -14], [8, -16], [12, -17.5]], nearHand: 'point', nearDir: [1, -0.3],
    far: [[0, -12.5], [6.5, -10], [11, -9.5]], farHand: 'magnet', farDir: [1, 0],
    legs: [[-2.5, -5.5], [-4.5, -3.5], [-9, -2.5], [1.5, -5.5], [0, -2.5], [-4.5, -0.5]],
    tilt: 0.3, slack: false, look: 'keen', beakOpen: false,
  },
  cheer: {
    bx: 0, by: -1, hx: 0, hy: -0.5,
    near: [[4, -14], [10, -16.5]], nearHand: 'fan', nearDir: [0.64, -0.77],
    far: [[-4, -14], [-9.5, -17]], farHand: 'fan', farDir: [-0.64, -0.77],
    legs: [[-2.5, -5.5], [-4.5, -3.5], [-7, -0.5], [1.5, -5.5], [4.5, -3.5], [4, 0.5]],
    tilt: 0.08, slack: false, look: 'glad', beakOpen: true,
  },
  dismay: {
    bx: 0, by: 1, hx: 2.5, hy: 4,
    near: [[2.5, -12], [2, -7.5], [0.5, -3.5]], nearHand: 'droop', nearDir: [-0.1, 1],
    far: [[0, -12], [6.5, -9], [8.5, -5.5]], farHand: 'dangle', farDir: [0.1, 1],
    legs: [[-2.5, -5.5], [-2.5, -2.5], [-3, 1], [1.5, -5.5], [1.5, -2.5], [1, 1.5]],
    tilt: 0.12, slack: true, look: 'sad', beakOpen: false,
  },
};

/** A tucked leg: the short trouser to the knee, a cyan cuff, then the bare orange shank folded back and the toes trailing. */
const leg = (c: Ctx, hip: Pt, knee: Pt, foot: Pt, far: boolean) => {
  seg(c, hip[0], hip[1], knee[0], knee[1], 4.5, SU_K);
  seg(c, hip[0], hip[1], knee[0], knee[1], 3.5, far ? SU_D : SU);
  if (!far) {
    seg(c, hip[0] + 0.5, hip[1] - 1, knee[0] + 0.5, knee[1] - 1, 1, SU_L);
    seg(c, hip[0] - 1, hip[1], knee[0] - 1, knee[1], H, CY); // the stripe down the trouser
  }
  const kx = knee[0];
  const ky = knee[1];
  R(c, kx - 2, ky + 1, 4, 1, CY_D);
  R(c, kx - 1.5, ky + 1, 3, H, far ? CY_D : CY);
  const col = far ? BEAK_D : BEAK;
  const fx = foot[0];
  const fy = foot[1];
  seg(c, kx, ky + 2, fx, fy, 1, col);
  // three toes hanging loose, pointing back and down: nothing to stand on out here
  seg(c, fx, fy, fx - 2.5, fy + 1.5, 1, col);
  seg(c, fx, fy, fx - 0.5, fy + 2.5, 1, col);
  seg(c, fx, fy, fx + 1.5, fy + 1.5, H, col);
  R(c, fx - 2.5, fy + 2, H, H, BEAK_D);
  R(c, fx - 0.5, fy + 3, H, H, BEAK_D);
};

/** The horseshoe magnet on its gauntlet, opening along (dx, dy): teal iron, red poles. */
const magnet = (c: Ctx, hx: number, hy: number, dx: number, dy: number) => {
  const n = Math.hypot(dx, dy) || 1;
  const ux = dx / n;
  const uy = dy / n;
  const px = -uy;
  const py = ux;
  const bx = hx + ux * 1;
  const by = hy + uy * 1;
  const U = (w: number, col: string, from: number, to: number) => {
    for (const s of [-1, 1]) seg(c, bx + px * 2.5 * s + ux * from, by + py * 2.5 * s + uy * from, bx + px * 2.5 * s + ux * to, by + py * 2.5 * s + uy * to, w, col);
  };
  seg(c, bx - px * 2.5, by - py * 2.5, bx + px * 2.5, by + py * 2.5, 2.5, SU_K);
  U(2.5, SU_K, 0, 5);
  seg(c, bx - px * 2.5, by - py * 2.5, bx + px * 2.5, by + py * 2.5, 1.5, CY_D);
  U(1.5, CY, 0, 3);
  U(1.5, MAG_RED, 3.5, 5);
  seg(c, bx - px * 2.5 - ux * 0.5, by - py * 2.5 - uy * 0.5, bx - px * 1 - ux * 0.5, by - py * 1 - uy * 0.5, H, CY_L);
  // the gauntlet cuff the magnet is bolted to
  R(c, hx - 2, hy - 2, 4, 4, SU_K);
  R(c, hx - 1.5, hy - 1.5, 3, 3, PACK);
  R(c, hx - 1.5, hy - 1.5, 3, 1, PACK_L);
  R(c, hx - 0.5, hy, 1, 1, CY);
};

/** A wing thrown open: five flight feathers, stepped, the longest in the middle. */
const fan = (c: Ctx, x: number, y: number, dx: number, dy: number) => {
  const rows: readonly [number, number, number][] = [[-0.85, 7, 0], [0.85, 7, 1], [-0.42, 10, 1], [0.42, 10, 0], [0, 12, 2]];
  for (const [a, len, n] of rows) {
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const ex = dx * ca - dy * sa;
    const ey = dx * sa + dy * ca;
    const x0 = x + ex * 1.5;
    const y0 = y + ey * 1.5;
    seg(c, x0, y0, x + ex * len, y + ey * len, 4, GREY_K);
    seg(c, x0, y0, x + ex * (len - 0.5), y + ey * (len - 0.5), 3, n === 0 ? GREY_D : GREY);
    seg(c, x0 - ey * 0.75, y0 - Math.abs(ex) * 0.75, x + ex * (len - 2.5) - ey * 0.75, y + ey * (len - 2.5) - Math.abs(ex) * 0.75, 1, n === 2 ? '#aab0bd' : GREY_L);
    R(c, x + ex * len * 0.6 - 1.5, y + ey * len * 0.6 - 0.5, 3, 1, n === 2 ? GREY_K : GREY_D);
  }
};

const arm = (c: Ctx, pts: readonly Pt[], far: boolean, hand: Hand, dir: Pt) => {
  const last = pts[pts.length - 1] ?? [0, 0];
  const each = (f: (a: Pt, b: Pt) => void) =>
    pts.forEach((a, k) => {
      const b = pts[k + 1];
      if (b) f(a, b);
    });
  const [dx, dy] = dir;
  if (hand === 'fan') fan(c, last[0], last[1], dx, dy);
  each((a, b) => seg(c, a[0], a[1], b[0], b[1], 4.5, SU_K));
  each((a, b) => seg(c, a[0], a[1], b[0], b[1], 3.5, far ? SU_D : SU));
  if (!far) each((a, b) => seg(c, a[0] + H, a[1] - 1, b[0] + H, b[1] - 1, 1, SU_L));
  // the cyan piping runs down the sleeve
  each((a, b) => seg(c, a[0], a[1] + 1, b[0], b[1] + 1, H, far ? CY_D : CY));
  const hx = last[0] + dx * 2;
  const hy = last[1] + dy * 2;
  if (hand === 'magnet') {
    magnet(c, hx, hy, dx, dy);
    return;
  }
  if (hand === 'dangle') {
    // the magnet let go, adrift on its cord
    const mx = last[0] + 6;
    const my = last[1] - 4;
    for (let k = 0; k <= 12; k++) {
      const u = k / 12;
      R(c, last[0] + (mx - last[0]) * u, last[1] + (my - last[1]) * u + Math.sin(u * Math.PI) * 2.5, H, H, '#98a2d2');
    }
    magnet(c, mx, my, 0.8, -0.6);
  }
  R(c, last[0] - 2, last[1] - 2, 4, 4, SU_K);
  R(c, last[0] - 1.5, last[1] - 1.5, 3, 3, CY_D);
  R(c, last[0] - 1.5, last[1] - 1.5, 3, 1, CY);
  if (hand === 'letter') {
    // the letter held high behind the helmet, cream with its red seal
    const lx = hx + dx * 3.5;
    const ly = hy + dy * 3.5;
    poly(c, [[lx - 4.5, ly - 1.5], [lx + 2.5, ly - 4], [lx + 4.5, ly + 1], [lx - 2.5, ly + 3.5]], INK);
    poly(c, [[lx - 4, ly - 1.5], [lx + 2.5, ly - 3.5], [lx + 4, ly + 0.5], [lx - 2.5, ly + 3]], '#f6ecd2');
    poly(c, [[lx - 2.5, ly + 1.5], [lx + 3.5, ly - 0.5], [lx + 4, ly + 0.5], [lx - 2.5, ly + 3]], '#d8c9a4');
    R(c, lx - 0.5, ly - 1, 1.5, 1.5, MAG_RED);
    R(c, hx - 2, hy - 2, 4, 4, GREY_K);
    R(c, hx - 1.5, hy - 1.5, 3, 3, GREY);
    R(c, hx - 1.5, hy - 1.5, 2, 1, GREY_L);
    R(c, hx, hy, 1.5, H, GREY_D);
  } else if (hand === 'droop' || hand === 'dangle') {
    // the wing gone limp: three long flight feathers hanging straight down
    for (const [o, len, col] of [[-1, 4, GREY_D], [1, 5, GREY], [0, 6.5, GREY_L]] satisfies [number, number, string][]) {
      R(c, hx + o - 1.5, hy - 2, 3, len + 0.5, GREY_K);
      R(c, hx + o - 1, hy - 2 + len, 2, 1.5, GREY_K);
      R(c, hx + o - 1, hy - 1.5, 2, len, col);
      R(c, hx + o - 0.5, hy - 1.5 + len, 1, 1, col);
      R(c, hx + o + 0.5, hy, H, len - 1.5, GREY_K);
    }
    R(c, hx - 2, hy + 1, 4, H, GREY_D);
  } else if (hand === 'limp') {
    R(c, hx - 2, hy - 2, 4, 4.5, GREY_K);
    R(c, hx - 1.5, hy - 1.5, 3, 3.5, GREY);
    R(c, hx - 1.5, hy - 1.5, 1, 3.5, GREY_L);
    R(c, hx + 0.5, hy + 0.5, H, 1.5, GREY_D);
  } else if (hand === 'point') {
    poly(c, [[hx - 2.5, hy - 2.5], [hx + 7, hy - 1.5], [hx + 1, hy + 3], [hx - 2.5, hy + 2.5]], GREY_K);
    poly(c, [[hx - 2, hy - 2], [hx + 6, hy - 1], [hx + 1, hy + 2.5], [hx - 2, hy + 2]], GREY);
    poly(c, [[hx - 1, hy + 0.5], [hx + 4.5, hy], [hx, hy + 2.5]], GREY_D);
    R(c, hx - 1.5, hy - 1.5, 5, H, GREY_L);
  }
};

const head = (c: Ctx, cx: number, cy: number, look: Look, beakOpen: boolean) => {
  // the bubble: a teal rim, lighter where the wheel's light takes it, and dark clear air inside
  c.save();
  c.translate(cx - 10, cy - 10);
  pixels(c, 20, 20, 10, 10, (x, y) => {
    const d = Math.hypot(x, y);
    if (d > 9.5) return null;
    const k = (x + y) / (d || 1);
    if (d > 9) return SU_K;
    if (d > 8) return k < -0.75 ? CY_L : k > 0.9 ? CY_D : '#62cdd4';
    if (d > 7 && k < -1.1) return '#35507a';
    return '#172143';
  });
  c.restore();
  // the pigeon: grey head, darker crown and nape, a paler cheek
  const hx = cx - 1;
  const hy = cy + 1.5;
  disc(c, hx, hy, 5.5, 6.5, GREY_K);
  disc(c, hx, hy, 5, 6, GREY);
  disc(c, hx - 1.5, hy - 1, 3.5, 4.5, GREY_D);
  disc(c, hx + 0.5, hy, 4, 5, GREY);
  disc(c, hx + 1.5, hy + 1.5, 2.5, 2.5, GREY_L);
  // the neck's sheen, green over violet
  R(c, hx - 3, hy + 4, 5, 1, '#5f8f88');
  R(c, hx - 2, hy + 5, 5, 1, '#7c63a6');
  R(c, hx - 3.5, hy + 4.5, 1, H, '#7fb3a6');
  // beak with its pale cere
  const bx = hx + 4;
  const by = hy - 0.5;
  R(c, bx, by - 0.5, 1.5, 1.5, '#e9e5ef');
  if (beakOpen) {
    R(c, bx + 1, by - 0.5, 3.5, 1, BEAK);
    R(c, bx + 1, by + 0.5, 2, 1, INK);
    R(c, bx + 0.5, by + 1.5, 2.5, 1, BEAK_D);
  } else {
    R(c, bx + 1, by, 3.5, 1, BEAK);
    R(c, bx + 4, by + 0.5, H, H, BEAK_D);
    R(c, bx + 1, by + 1, 2.5, H, BEAK_D);
  }
  // the eye: an orange ring round a dark pupil
  const ex = hx + 1.5;
  const ey = hy - 2.5;
  if (look === 'glad') {
    R(c, ex - 0.5, ey + 0.5, 1, 1.5, INK);
    R(c, ex, ey - 0.5, 2, 1, INK);
    R(c, ex + 1.5, ey + 0.5, 1, 1.5, INK);
    R(c, ex + 0.5, ey + 2.5, 2, H, '#c98a9a'); // a flush of joy
  } else {
    R(c, ex - 0.5, ey - 0.5, 2.5, 2.5, '#e8782a');
    R(c, ex, ey, 1.5, 1.5, INK);
    R(c, ex + 1, ey, H, H, '#ffffff');
    if (look === 'keen') {
      R(c, ex - 1, ey - 1.5, 2, H, GREY_K);
      R(c, ex + 1, ey - 1, 1.5, H, GREY_K);
    } else {
      R(c, ex - 0.5, ey - 0.5, 2.5, 1, GREY_D);
      R(c, ex - 1, ey - 1, 1.5, H, GREY_K);
      R(c, ex + 0.5, ey - 1.5, 2, H, GREY_K);
      R(c, ex + 1.5, ey + 2.5, H, 1, '#8fe6f0'); // a tear
    }
  }
  // glints on the glass
  R(c, cx - 6, cy - 3.5, H, 3, CY_L);
  R(c, cx - 5.5, cy - 5, H, 1.5, CY_L);
  R(c, cx - 4.5, cy - 6, 1.5, H, CY_L);
  R(c, cx - 5, cy - 2.5, H, 1, '#7fe0e4');
  R(c, cx + 5, cy + 4.5, 1, H, '#3f9aa8');
  R(c, cx + 4.5, cy + 5.5, 1, H, '#3f9aa8');
};

const OX = 32;
const OY = 48;
const CW = 64;
const CH = 60;
/** Everything behind the helmet: pack, tail, far limbs, torso. */
const paintBody = (c: Ctx, pose: Pose) => {
  const g = RIGS[pose];
  const { bx, by } = g;
  // jet pack on his back: slate casing, a pale cap, vents, a cyan lamp, the nozzle
  R(c, bx - 12.5, by - 19.5, 7.5, 14, SU_K);
  R(c, bx - 12, by - 19, 6.5, 13, PACK);
  R(c, bx - 12, by - 19, 6.5, 1.5, PACK_L);
  R(c, bx - 12, by - 19, 1, 13, PACK_L);
  R(c, bx - 12, by - 9, 6.5, 3, PACK_D);
  R(c, bx - 10.5, by - 16, 2, 2, CY_D);
  R(c, bx - 10.5, by - 16, 1.5, 1.5, CY);
  R(c, bx - 10.5, by - 13, 3.5, H, PACK_D);
  R(c, bx - 10.5, by - 12, 3.5, H, PACK_D);
  R(c, bx - 10.5, by - 11, 3.5, H, PACK_D);
  R(c, bx - 11.5, by - 6, 5, 2, SU_K);
  R(c, bx - 11, by - 6, 4, 1.5, '#8a93b8');
  R(c, bx - 11, by - 5, 4, H, PACK_D);
  R(c, bx - 10, by - 22.5, H, 3.5, '#8a93b8');
  R(c, bx - 10.5, by - 23.5, 1.5, 1.5, CY);
  // tail feathers
  poly(c, [[bx - 5, by - 8], [bx - 13, by - 4.5], [bx - 13.5, by - 2.5], [bx - 11, by - 0.5], [bx - 4, by - 3]], GREY_K);
  poly(c, [[bx - 5, by - 7], [bx - 12.5, by - 4], [bx - 12.5, by - 3], [bx - 5, by - 5]], GREY_L);
  poly(c, [[bx - 5, by - 5], [bx - 12.5, by - 3], [bx - 10.5, by - 1.5], [bx - 5, by - 3.5]], GREY);
  R(c, bx - 12.5, by - 4, 1.5, 1, GREY_D);
  R(c, bx - 11, by - 2, 1.5, 1, GREY_D);
  // far leg, far arm
  const at = (p: Pt): Pt => [bx + p[0], by + p[1]];
  leg(c, at(g.legs[0]), at(g.legs[1]), at(g.legs[2]), true);
  arm(c, g.far.map((p): Pt => [bx + p[0], by + p[1]]), true, g.farHand, g.farDir);
  // torso: indigo, darker to the back, a pale flank toward the wheel
  disc(c, bx, by - 10.5, 7, 7, SU_K);
  disc(c, bx, by - 10.5, 6.5, 6.5, SU_D);
  disc(c, bx + 1, by - 10.5, 5.5, 6, SU);
  disc(c, bx + 3, by - 12, 2, 3, SU_L);
  // piping: the front seam, a yoke across the chest, a line round the flank
  R(c, bx + 1.5, by - 15.5, 1, 9, CY);
  R(c, bx + 1.5, by - 15.5, H, 9, CY_L);
  R(c, bx - 4.5, by - 14.5, 5.5, H, CY_D);
  R(c, bx + 3, by - 14.5, 2.5, H, CY_D);
  R(c, bx - 5.5, by - 13, H, 5, CY_D);
  // belt and buckle
  R(c, bx - 6, by - 6.5, 12.5, 2, SU_K);
  R(c, bx - 5.5, by - 6, 11.5, 1, '#23245c');
  R(c, bx + 1, by - 6.5, 2.5, 2, '#b4bad0');
  R(c, bx + 1.5, by - 6, 1.5, 1, CY);
  R(c, bx - 3.5, by - 6, 1, 1, CY_D);
  R(c, bx + 4.5, by - 6, 1, 1, CY_D);
  // satchel strap across the chest, the satchel riding behind the hip
  seg(c, bx + 4.5, by - 15.5, bx - 5, by - 8, 1, BAG_D);
  seg(c, bx + 4.5, by - 16, bx - 5, by - 8.5, H, BAG_L);
  R(c, bx - 10, by - 8.5, 5.5, 5.5, BAG_D);
  R(c, bx - 9.5, by - 8, 4.5, 4.5, BAG);
  R(c, bx - 9.5, by - 8, 4.5, 1.5, BAG_L);
  R(c, bx - 9.5, by - 6.5, 4.5, H, BAG_D);
  R(c, bx - 8, by - 6.5, 1.5, 1.5, GOLD);
  // the gold star badge
  R(c, bx - 3, by - 14, 1, 1.5, GOLD);
  R(c, bx - 5, by - 12.5, 5, 1, GOLD);
  R(c, bx - 4, by - 11.5, 3, 1, GOLD);
  R(c, bx - 4.5, by - 10.5, 1.5, 1, GOLD);
  R(c, bx - 2, by - 10.5, 1.5, 1, GOLD);
  R(c, bx - 3, by - 12.5, 1, 1.5, '#fff3b0');
  // the collar ring the bubble locks into
  R(c, bx - 5, by - 18, 11, 2.5, SU_K);
  R(c, bx - 4.5, by - 17.5, 10, 1.5, CY_D);
  R(c, bx - 4.5, by - 17.5, 10, H, CY);
  R(c, bx - 3, by - 17.5, 2, H, CY_L);
};
/** The near leg and wing, in front of the glass. */
const paintNear = (c: Ctx, pose: Pose) => {
  const g = RIGS[pose];
  const at = (p: Pt): Pt => [g.bx + p[0], g.by + p[1]];
  leg(c, at(g.legs[3]), at(g.legs[4]), at(g.legs[5]), false);
  arm(c, g.near.map(at), false, g.nearHand, g.nearDir);
};

/** How far the lean carries a point `y` above the feet toward the wheel. */
const carry = (pose: Pose, y: number) => Math.round(-y * RIGS[pose].tilt * 2) / 2;

const sprites = new Map<Pose, Sprite>();
const spriteOf = (pose: Pose): Sprite => {
  const got = sprites.get(pose);
  if (got) return got;
  const g = RIGS[pose];
  const layer = (draw: (c: Ctx, pose: Pose) => void) =>
    lean(
      bake(CW, CH, (c) => {
        c.translate(OX, OY);
        draw(c, pose);
      }),
      g.tilt,
    );
  // the body leans as one flat shear, row by row; the round helmet is set on it unsheared so it stays a circle
  const body = layer(paintBody);
  const near = layer(paintNear);
  const s = bake(body.w, CH, (c) => {
    put(c, body, 0, 0);
    const hy = g.by + g.hy - 25;
    head(c, OX + footShift(pose) + g.bx + g.hx + 1 + carry(pose, hy + 7), OY + hy, g.look, g.beakOpen);
    put(c, near, 0, 0);
  });
  sprites.set(pose, s);
  return s;
};
/** Where the shear leaves the feet inside the baked picture. */
const footShift = (pose: Pose) => {
  const k = RIGS[pose].tilt;
  return Math.round((k > 0 ? (CH - OY) * k : OY * -k) * 2) / 2;
};

const TETHER = '#6d77ad';
const TETHER_L = '#98a2d2';
/** The tether: from the pack, one lazy loop, then away off the left edge. It sways a little with time; it sags when his heart does. */
const tether = (c: Ctx, sx: number, sy: number, t: number, slack: boolean) => {
  const ex = -3;
  const ey = sy + (slack ? 4 : -16) + Math.sin(t * 0.5) * 3;
  const rad = Math.min(8, Math.max(3, sx * 0.2)) + Math.sin(t * 0.4) * 0.8;
  const n = Math.ceil(80 + Math.hypot(ex - sx, ey - sy) * 2.2);
  for (let i = 0; i <= n; i++) {
    const s = i / n;
    const a = Math.max(0, Math.min(1, (s - 0.22) / 0.56)) * Math.PI * 2;
    // out from the pack and up, once round the loop, then away to the edge
    const px = sx + (ex - sx) * s - rad * Math.sin(a) * 1.15;
    const py = sy + (ey - sy) * s - Math.sin(s * Math.PI) * (slack ? -8 : 9) + rad * (1 - Math.cos(a));
    R(c, px, py, 1, 1, i % 9 < 2 ? TETHER_L : TETHER);
  }
  R(c, sx - 0.5, sy - 0.5, 2, 2, '#b4bad0');
};

export const paintCourier = (c: Ctx, x: number, y: number, pose: Pose, t: number) => {
  const bob = Math.sin(t * 1.3) * 1.2;
  const fy = Math.round((y + bob) * 2) / 2;
  const g = RIGS[pose];
  tether(c, x + g.bx - 11 + carry(pose, -14), fy + g.by - 14, t, g.slack);
  // the jet: a cold cyan puff under the pack, never the same two frames running
  const f = Math.floor(t * 12);
  const jx = x + g.bx - 9 + carry(pose, -4);
  const jy = fy + g.by - 4;
  const busy = pose === 'windup' || pose === 'release';
  if (!g.slack) {
    R(c, jx - 1.5, jy, 3, f % 2 ? 1.5 : 2.5, CY);
    R(c, jx - 0.5, jy, 1, f % 2 ? 2.5 : 1.5, CY_L);
    R(c, jx - (f % 3) + 0.5, jy + 3 + (f % 2), 1, 1, CY_D);
    if (busy || f % 4 === 0) R(c, jx + (f % 2) - 1, jy + 5 + (f % 3), H, 1, CY);
    if (busy) R(c, jx - 1, jy + 2.5, 2, 2, CY);
  } else if (f % 6 === 0) R(c, jx, jy + 1, 1, H, CY_D); // the jet sputters
  put(c, spriteOf(pose), x - OX - footShift(pose), fy - OY);
  if (pose === 'release') {
    // the magnet bites: cyan sparks between the poles and out ahead
    const mx = x + g.bx + 19 + carry(pose, -9.5);
    const my = fy + g.by - 9.5;
    const k = f % 3;
    R(c, mx, my - 3.5 + k, 2, H, CY);
    R(c, mx + 1.5, my - 3 + k, H, 1.5, CY);
    R(c, mx + 1.5, my + 1 - k * 0.5, 2, H, CY_L);
    R(c, mx + 3.5 + k, my - 1, 1.5, H, CY);
    R(c, mx + 4 + k, my + 2.5, 1, H, CY_D);
    R(c, mx + 3 + k, my - 4, 1, H, CY_D);
  } else if (pose === 'cheer') {
    const k = f % 4;
    R(c, x - 14 - k, fy - 40 + k, 1, 1, GOLD);
    R(c, x + 15 + k, fy - 41 + k * 0.5, 1, 1, CY);
    R(c, x + 1, fy - 45 - k, H, 1.5, CY_L);
  }
};
