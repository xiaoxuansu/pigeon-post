// The courier under the lagoon: the grey carrier pigeon in a red slashed doublet and breeches, a leather
// diving hood with two round glass eye-windows, and a copper breathing tube. Five poses, each baked once
// (two frames of breathing) with a dark outline so he reads against the pale palaces.
// Reference: refs/locked/courier_lagoon_poses.png.
import { canvasOf } from '../art/base';
import type { Ctx } from '../art/base';
import { disc, poly, ring, stroke } from './lagoonKit';
import type { P } from './lagoonKit';
import type { Pose } from './types';

const K = {
  grey: '#7d8696',
  greyLite: '#a3acb8',
  greyDark: '#566072',
  red: '#a93129',
  redLite: '#cf4d37',
  redDark: '#771d20',
  gold: '#eba23c',
  leather: '#99592f',
  leatherLite: '#c07e45',
  leatherDark: '#693a20',
  hood: '#7c4226',
  hoodLite: '#a2633a',
  hoodDark: '#4f271b',
  rim: '#5e4120',
  copper: '#b5682c',
  copperLite: '#e09a52',
  brass: '#d2a044',
  glass: '#a9d3ea',
  glassLite: '#eefbfa',
  beak: '#f4923f',
  beakDark: '#c8642a',
  leg: '#f08a3c',
  legDark: '#c0622a',
  satchel: '#8b5b35',
  ink: '#22161c',
  paper: '#f6ecd4',
  seal: '#c8371b',
};

const OX = 30;
const OY = 50;
const SW = 62;
const SH = 54;

type Brush = {
  b: (x: number, y: number, w: number, h: number, col: string) => void;
  d: (cx: number, cy: number, rx: number, ry: number, col: string) => void;
  g: (pts: readonly P[], col: string) => void;
  s: (x0: number, y0: number, x1: number, y1: number, w: number, col: string) => void;
  r: (cx: number, cy: number, r: number, th: number, col: string) => void;
};

/** A brush working from the feet (0, 0), y up being negative; `mono` paints every mark in one colour, for the outline. */
const brush = (c: Ctx, ox: number, oy: number, mono?: string): Brush => ({
  b: (x, y, w, h, col) => {
    c.fillStyle = mono ?? col;
    c.fillRect(Math.round((ox + x) * 2) / 2, Math.round((oy + y) * 2) / 2, Math.round(w * 2) / 2, Math.round(h * 2) / 2);
  },
  d: (cx, cy, rx, ry, col) => disc(c, ox + cx, oy + cy, rx, ry, mono ?? col, 0.5),
  g: (pts, col) => poly(c, pts.map(([x, y]): P => [ox + x, oy + y]), mono ?? col, 0.5),
  s: (x0, y0, x1, y1, w, col) => stroke(c, ox + x0, oy + y0, ox + x1, oy + y1, w, mono ?? col, 0.5),
  r: (cx, cy, r, th, col) => ring(c, ox + cx, oy + cy, r, th, mono ?? col, 0.5),
});

type Rig = { lean: number; hx: number; hy: number; hop: number };
const RIG: Record<Pose, Rig> = {
  idle: { lean: 0, hx: 0, hy: 0, hop: 0 },
  windup: { lean: -1.5, hx: -1.5, hy: 0.5, hop: 0 },
  release: { lean: 2.5, hx: 2, hy: 1, hop: 0 },
  cheer: { lean: 0, hx: 0, hy: -1, hop: 2 },
  dismay: { lean: 1.5, hx: 2.5, hy: 4.5, hop: 0 },
};

/** A wing as a fan of feathers from the shoulder (x, y) toward the tip. */
const wing = (p: Brush, x: number, y: number, tx: number, ty: number, w: number) => {
  const dx = tx - x;
  const dy = ty - y;
  const len = Math.hypot(dx, dy);
  const nx = -dy / len;
  const ny = dx / len;
  p.g([[x + nx * w * 0.5, y + ny * w * 0.5], [x + dx * 0.7 + nx * w * 0.62, y + dy * 0.7 + ny * w * 0.62], [tx, ty], [x + dx * 0.75 - nx * w * 0.5, y + dy * 0.75 - ny * w * 0.5], [x - nx * w * 0.5, y - ny * w * 0.5]], K.grey);
  p.s(x + dx * 0.15 + nx * w * 0.3, y + dy * 0.15 + ny * w * 0.3, x + dx * 0.7 + nx * w * 0.4, y + dy * 0.7 + ny * w * 0.4, 1, K.greyLite);
  // flight feathers at the tip
  for (let i = 0; i < 3; i++) {
    const k = 0.55 + i * 0.15;
    const o = (i - 1) * w * 0.3;
    p.s(x + dx * k + nx * o, y + dy * k + ny * o, x + dx * (k + 0.3) + nx * o * 0.6, y + dy * (k + 0.3) + ny * o * 0.6, 1.5, i === 1 ? K.grey : K.greyDark);
  }
  p.s(x + dx * 0.5 - nx * w * 0.2, y + dy * 0.5 - ny * w * 0.2, x + dx * 0.8 - nx * w * 0.2, y + dy * 0.8 - ny * w * 0.2, 0.5, K.greyDark);
};

/** The puffed, slashed sleeve at a shoulder. */
const sleeve = (p: Brush, x: number, y: number) => {
  p.d(x, y, 3.5, 3.5, K.red);
  p.d(x - 0.5, y - 0.5, 2.5, 2.5, K.redLite);
  p.b(x - 1.5, y - 2, 1, 4, K.gold);
  p.b(x + 1, y - 1.5, 1, 3.5, K.gold);
  p.b(x - 3, y + 2.5, 6, 1, K.redDark);
};

const figure = (p: Brush, pose: Pose, frame: number) => {
  const { lean, hx, hy, hop } = RIG[pose];
  const up = pose === 'cheer' ? -hop * frame : pose === 'dismay' ? 1.5 : 0;
  const breathe = pose === 'idle' || pose === 'dismay' ? frame : 0;
  const L = lean;
  const T = up; // offset of everything above the legs
  const HX = L + hx + 0.5;
  const HY = -28 + hy + T + breathe;

  /* the breathing tube, behind the hood: up from the ear-piece and hooked over at the top; it droops forward with a bowed head */
  const bend = pose === 'dismay' ? 5 : pose === 'release' ? 1.5 : pose === 'windup' ? -1 : 0;
  const tx = HX - 7.5 + bend;
  p.s(HX - 7, HY + 1, tx, HY - 14, 1.5, K.copper);
  p.s(HX - 7.5, HY + 1, tx - 0.5, HY - 14, 0.5, K.copperLite);
  p.b(tx - 1, HY - 15.5, 4.5, 1.5, K.copper);
  p.b(tx - 1, HY - 15.5, 4.5, 0.5, K.copperLite);
  p.b(tx + 2.5, HY - 15.5, 1.5, 3.5, K.copper);
  p.b(HX - 8.5 + bend * 0.5, HY - 7, 3, 1, K.hoodDark);

  /* tail */
  if (pose === 'release') p.g([[L - 5, -11 + T], [L - 14, -12 + T], [L - 14.5, -9.5 + T], [L - 5, -7 + T]], K.greyDark);
  else if (pose === 'dismay') p.g([[L - 5, -8], [L - 8.5, -1], [L - 6.5, -0.5], [L - 3, -5]], K.greyDark);
  else p.g([[L - 5, -10 + T], [L - 12.5, -5 + T], [L - 11.5, -3 + T], [L - 5, -6 + T]], K.greyDark);
  if (pose !== 'dismay') p.s(L - 6, -8.5 + T, L - 11, -5 + T, 0.5, K.grey);

  /* the far wing, behind the body */
  if (pose === 'cheer') wing(p, L + 5, -20 + T, L + 12, -36 + T, 6);
  if (pose === 'windup') wing(p, L + 4, -18, L + 13, -15, 5);
  if (pose === 'release') wing(p, L - 5, -18, L - 15, -15, 5);
  if (pose === 'dismay') wing(p, L + 6, -17, L + 8.5, -1, 5);

  /* legs and feet */
  const leg = (x: number, footX: number, y0: number) => {
    p.s(x, y0, footX, -2, 1.5, K.leg);
    p.b(footX - 2, -1.5, 5.5, 1.5, K.leg);
    p.b(footX - 2, -0.5, 5.5, 0.5, K.legDark);
    p.b(footX + 3, -2, 1, 1, K.leg);
    p.b(footX - 3, -1, 1, 1, K.legDark);
  };
  if (pose === 'release') {
    leg(L - 3.5, -8, -6);
    leg(L + 2.5, 6, -6);
  } else if (pose === 'windup') {
    leg(L - 3, -5.5, -6);
    leg(L + 2.5, 5, -6);
  } else if (pose === 'cheer' && frame === 1) {
    p.s(-3, -6 + T, -3.5, -2.5 + T, 1.5, K.leg);
    p.b(-5.5, -2.5 + T, 5, 1.5, K.leg);
    p.s(3, -6 + T, 3.5, -2.5 + T, 1.5, K.leg);
    p.b(1.5, -2.5 + T, 5, 1.5, K.leg);
  } else {
    leg(L - 3, -3, -6);
    leg(L + 2.5, 2.5, -6);
  }

  /* breeches: two puffed, paned legs */
  for (const bx of [L * 0.6 - 3.5, L * 0.6 + 2.5]) {
    p.d(bx, -9 + T, 4.5, 4.5, K.redDark);
    p.d(bx - 0.5, -9.5 + T, 3.5, 3.5, K.red);
    p.b(bx - 2.5, -12 + T, 1, 5.5, K.gold);
    p.b(bx, -12.5 + T, 1, 6, K.gold);
    p.b(bx + 2, -11.5 + T, 0.5, 4.5, K.gold);
    p.b(bx - 3, -5.5 + T, 6, 1, K.redDark);
  }

  /* doublet */
  p.d(L, -17 + T + breathe * 0.5, 7, 6.5, K.red);
  p.b(L - 7, -17 + T, 14, 5, K.red);
  p.d(L + 2.5, -17.5 + T, 4, 5, K.redLite);
  p.b(L + 5, -19 + T, 2, 7, K.redDark);
  p.b(L - 0.5, -21 + T, 1, 8, K.gold);
  p.b(L + 2.5, -20.5 + T, 1, 7.5, K.gold);
  p.b(L - 4, -20 + T, 1, 6, K.redDark);
  p.b(L - 7, -13 + T, 14, 1.5, K.leatherDark);
  p.b(L + 0.5, -13.5 + T, 2, 2.5, K.brass);
  p.b(L - 6.5, -11.5 + T, 13, 1, K.redDark);

  /* the strap and the satchel on his hip, with the little flask */
  p.s(L + 4.5, -22.5 + T, L - 4.5, -12.5 + T, 1.5, K.leatherDark);
  p.s(L + 4, -22.5 + T, L - 5, -12.5 + T, 0.5, K.leatherLite);
  p.b(L - 9, -13 + T, 7.5, 6.5, K.satchel);
  p.b(L - 9, -13 + T, 7.5, 3, K.leatherLite);
  p.b(L - 9, -10.5 + T, 7.5, 0.5, K.leatherDark);
  p.b(L - 6, -10.5 + T, 1.5, 2, K.brass);
  p.b(L - 9, -7 + T, 7.5, 0.5, K.leatherDark);
  p.b(L - 1, -11.5 + T, 2, 3.5, '#aeb8c2');
  p.b(L - 0.5, -12.5 + T, 1, 1, '#6b7680');
  p.b(L - 1, -11.5 + T, 0.5, 3.5, '#dfe6ea');

  /* the hood's cape over the shoulders */
  p.d(L + hx * 0.5, -22 + T + breathe * 0.5, 8.5, 3.5, K.leather);
  p.b(L + hx * 0.5 - 7, -24 + T, 13, 1, K.leatherLite);
  for (let i = 0; i < 5; i++) p.b(L + hx * 0.5 - 7.5 + i * 3.2, -20 + T, 2.2, 1.5, i % 2 ? K.leather : K.leatherDark);
  p.b(L + hx * 0.5 - 7, -20.5 + T, 14, 0.5, K.leatherDark);

  /* the hood: dark red-brown leather, a stitched seam over the crown, a rolled edge round the face */
  p.d(HX, HY, 7.5, 7.5, K.hood);
  p.d(HX - 1.5, HY - 3.5, 5, 3.5, K.hoodLite);
  p.d(HX - 0.5, HY - 2, 5.5, 3.5, K.hood);
  p.d(HX - 4.5, HY + 3, 3, 4, K.hoodDark);
  p.b(HX - 0.5, HY - 7.5, 0.5, 4, K.hoodDark);
  for (let i = 0; i < 3; i++) p.b(HX, HY - 7 + i * 1.5, 0.5, 0.5, K.leatherLite);
  for (let i = 0; i < 4; i++) p.b(HX - 6 + i * 0.5, HY + 4 + i, 0.5, 0.5, K.hoodLite);
  // the ear-piece the tube screws into
  p.d(HX - 5.5, HY + 0.5, 2, 2, K.copper);
  p.d(HX - 5.5, HY + 0.5, 1, 1, K.copperLite);
  p.b(HX - 6, HY, 1, 1, K.hoodDark);
  // the grey face in the hood's opening: brow, cheek and throat all show
  p.d(HX + 2.5, HY + 1.5, 5.5, 6, K.hoodLite);
  p.d(HX + 3, HY + 1.5, 5, 5.5, K.greyDark);
  p.d(HX + 3.5, HY + 1.5, 4.5, 5, K.grey);
  p.d(HX + 2.5, HY + 4, 2.5, 1.5, K.greyLite);
  p.b(HX + 1, HY + 6, 4, 0.5, K.greyDark);
  // two small round windows of pale glass in thin dark-brass rims
  const eye = (ex: number, ey: number, r: number) => {
    p.d(ex, ey, r + 0.75, r + 0.75, K.rim);
    p.d(ex, ey, r, r, K.glass);
    if (pose === 'dismay') {
      p.b(ex - r, ey - r, r * 2, r, K.greyDark);
      p.b(ex - r, ey, r * 2, 0.5, K.ink);
    } else {
      p.b(ex, ey - 0.5, 1, 1, K.ink);
      p.b(ex - r + 0.5, ey - r + 0.5, 0.5, 0.5, K.glassLite);
      if (pose === 'cheer') p.b(ex - 0.5, ey + 0.5, 2, 0.5, K.glassLite);
    }
  };
  p.b(HX + 3, HY - 1, 2, 0.5, K.rim);
  eye(HX + 6, HY - 0.5, 1);
  eye(HX + 1.5, HY - 0.5, 1.5);
  // the beak: out to the right at rest, hanging when he is downcast
  if (pose === 'dismay') {
    p.g([[HX + 4.5, HY + 2], [HX + 8, HY + 2.5], [HX + 8, HY + 7], [HX + 5, HY + 4.5]], K.beak);
    p.g([[HX + 4.5, HY + 3.5], [HX + 6.5, HY + 4], [HX + 8, HY + 7], [HX + 5, HY + 4.5]], K.beakDark);
    p.b(HX + 4.5, HY + 1.5, 2, 1, '#f8dcc0');
  } else {
    p.g([[HX + 5.5, HY + 1.5], [HX + 10.5, HY + 3.5], [HX + 5.5, HY + 4.5]], K.beak);
    p.g([[HX + 5.5, HY + 3.5], [HX + 10.5, HY + 3.5], [HX + 5.5, HY + 4.5]], K.beakDark);
    p.b(HX + 5, HY + 1.5, 2, 1, '#f8dcc0');
    if (pose === 'cheer' || pose === 'release') p.b(HX + 6, HY + 4.5, 2.5, 1, K.ink);
  }

  /* the near wing, in front, with its sleeve */
  if (pose === 'idle') {
    wing(p, L - 5.5, -19.5 + T + breathe * 0.5, L - 8, -7.5 + T, 5);
    sleeve(p, L - 5, -19 + T + breathe * 0.5);
  } else if (pose === 'windup') {
    wing(p, L - 4.5, -20, L - 14, -29, 5.5);
    sleeve(p, L - 4.5, -19.5);
    // the letter held high behind him
    p.b(L - 19.5, -35.5, 8, 6, K.ink);
    p.b(L - 19, -35, 7, 5, K.paper);
    p.s(L - 19, -35, L - 15.5, -32.5, 0.5, '#cdbd96');
    p.s(L - 12, -35, L - 15.5, -32.5, 0.5, '#cdbd96');
    p.b(L - 16.5, -33, 2, 2, K.seal);
  } else if (pose === 'release') {
    wing(p, L + 3.5, -19.5, L + 17, -23, 6);
    sleeve(p, L + 2.5, -19);
  } else if (pose === 'cheer') {
    wing(p, L - 5, -20 + T, L - 12, -36 + T, 6);
    sleeve(p, L - 5, -19.5 + T);
    sleeve(p, L + 5, -19.5 + T);
  } else {
    wing(p, L - 5.5, -17 + breathe * 0.5, L - 6.5, -0.5, 5.5);
    sleeve(p, L - 5, -16.5 + breathe * 0.5);
  }
};

const cache = new Map<string, HTMLCanvasElement>();

const sprite = (pose: Pose, frame: number): HTMLCanvasElement => {
  const key = `${pose}${frame}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const [cv, c] = canvasOf(SW, SH);
  for (const [dx, dy] of OUTLINE) figure(brush(c, OX + dx, OY + dy, K.ink), pose, frame);
  figure(brush(c, OX, OY), pose, frame);
  cache.set(key, cv);
  return cv;
};
const OUTLINE: readonly P[] = [[-0.5, 0], [0.5, 0], [0, -0.5], [0, 0.5]];

export const paintCourier = (c: Ctx, x: number, y: number, pose: Pose, t: number) => {
  const rate = pose === 'cheer' ? 5 : pose === 'dismay' ? 0.35 : 0.5;
  const frame = Math.floor(t * rate * 2) % 2;
  c.drawImage(sprite(pose, frame), Math.round((x - OX) * 2) / 2, Math.round((y - OY) * 2) / 2);
  // his breath leaves the tube as a string of bubbles
  const { lean, hx, hy } = RIG[pose];
  const bx = x + lean + hx - 4 + (pose === 'dismay' ? 5 : 0);
  const by = y - 44 + hy + (pose === 'dismay' ? 1.5 : 0);
  for (let i = 0; i < 3; i++) {
    const life = (t * 0.45 + i / 3) % 1;
    const r = 0.5 + life * 1.5;
    const px = Math.round((bx + Math.sin(t * 2 + i * 2.1) * (1 + life * 3)) * 2) / 2;
    const py = Math.round((by - life * 34) * 2) / 2;
    c.globalAlpha = 0.75 * (1 - life);
    c.fillStyle = '#c8f2ee';
    c.fillRect(px - r, py - r, r * 2, 0.5);
    c.fillRect(px - r, py + r - 0.5, r * 2, 0.5);
    c.fillRect(px - r, py - r, 0.5, r * 2);
    c.fillRect(px + r - 0.5, py - r, 0.5, r * 2);
  }
  c.globalAlpha = 1;
};
