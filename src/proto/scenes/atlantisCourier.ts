// The courier in Atlantis: the grey carrier pigeon in a round bronze-brass diving helmet with a porthole (his face and
// orange beak show through it), a brass collar, a seaweed-green tunic with a wave hem and a shell clasp, a satchel.
// He is stocky and about 54 units tall, as large against the perch as the locked scene shows him, wings folded at rest (they open only to throw and to cheer).
// Five poses, each baked once (two or three frames) with a dark outline. Reference: refs/locked/courier_atlantis_poses.png.
import { canvasOf } from '../art/base';
import type { Ctx } from '../art/base';
import { disc, poly, ring, stroke } from './atlantisKit';
import type { P } from './atlantisKit';
import type { Pose } from './types';

const K = {
  grey: '#7a8494',
  greyLite: '#a2acb9',
  greyPale: '#c3cbd4',
  greyDark: '#566072',
  greyDeep: '#3d4658',
  green: '#3d8756',
  greenLite: '#5fae70',
  greenDark: '#2a6446',
  greenDeep: '#1d4a38',
  hem: '#2b8a82',
  foam: '#a6ecd4',
  brass: '#b47c2e',
  brassLite: '#dfa94c',
  brassPale: '#f8e08e',
  brassDark: '#83531e',
  brassDeep: '#52310f',
  glass: '#9fd6e2',
  glassLite: '#effcfa',
  beak: '#f4923f',
  beakDark: '#c8642a',
  leg: '#f08a3c',
  legDark: '#b9592a',
  leather: '#7d4f30',
  leatherLite: '#a8744a',
  leatherDark: '#573220',
  sack: '#b89a6a',
  sackLite: '#d6bd8c',
  sackDark: '#86693f',
  shell: '#f8d6b6',
  shellDark: '#d0907a',
  ink: '#18182a',
  paper: '#f6ecd4',
  seal: '#c8371b',
};

/** The figure is laid out on a 47-unit model and painted at this scale, so that he stands as tall as the couriers of the other places (about 34 units; the page then draws every courier half as large again). */
const S = 0.72;
const OX = 50;
const OY = 80;
const SW = 106;
const SH = 90;

type Brush = {
  b: (x: number, y: number, w: number, h: number, col: string) => void;
  d: (cx: number, cy: number, rx: number, ry: number, col: string) => void;
  g: (pts: readonly P[], col: string) => void;
  s: (x0: number, y0: number, x1: number, y1: number, w: number, col: string) => void;
  r: (cx: number, cy: number, r: number, th: number, col: string) => void;
};

/** A brush working from the feet (0, 0), up being negative; `mono` paints every mark in one colour, for the outline. */
const brush = (c: Ctx, ox: number, oy: number, mono?: string): Brush => ({
  b: (x, y, w, h, col) => {
    c.fillStyle = mono ?? col;
    c.fillRect(Math.round((ox + x * S) * 2) / 2, Math.round((oy + y * S) * 2) / 2, Math.max(1, Math.round(w * S * 2) / 2), Math.max(1, Math.round(h * S * 2) / 2));
  },
  d: (cx, cy, rx, ry, col) => disc(c, ox + cx * S, oy + cy * S, rx * S, ry * S, mono ?? col, 0.5),
  g: (pts, col) => poly(c, pts.map(([x, y]): P => [ox + x * S, oy + y * S]), mono ?? col, 0.5),
  s: (x0, y0, x1, y1, w, col) => stroke(c, ox + x0 * S, oy + y0 * S, ox + x1 * S, oy + y1 * S, Math.max(1, Math.round(w * S * 2) / 2), mono ?? col, 0.5),
  r: (cx, cy, r, th, col) => ring(c, ox + cx * S, oy + cy * S, r * S, Math.max(1, th * S), mono ?? col, 0.5),
});

/** lean: the body's shift; hx, hy: the head's shift on top of it; hop: how high he jumps on the second frame. */
type Rig = { lean: number; hx: number; hy: number; hop: number };
const RIG: Record<Pose, Rig> = {
  idle: { lean: 0, hx: 0, hy: 0, hop: 0 },
  windup: { lean: -2, hx: -1, hy: 0.5, hop: 0 },
  release: { lean: 3, hx: 2.5, hy: 1.5, hop: 0 },
  cheer: { lean: 0, hx: 0, hy: -1, hop: 3 },
  dismay: { lean: 1, hx: 3, hy: 2.5, hop: 0 },
};

/** An open wing: a fan of n long overlapping feathers from the shoulder (x, y), the middle one pointing at (tx, ty). */
const fan = (p: Brush, x: number, y: number, tx: number, ty: number, n: number, spread: number) => {
  const len = Math.hypot(tx - x, ty - y);
  const a0 = Math.atan2(ty - y, tx - x);
  for (let i = 0; i < n; i++) {
    const off = i - (n - 1) / 2;
    const a = a0 + off * spread;
    const l = len * (1 - 0.035 * off * off);
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const hw = l * spread * 0.62;
    const at = (k: number, o: number): P => [x + ca * l * k - sa * o, y + sa * l * k + ca * o];
    p.g([at(0.1, -hw * 0.4), at(0.8, -hw), at(0.95, -hw * 0.7), at(1, 0), at(0.95, hw * 0.7), at(0.8, hw), at(0.1, hw * 0.4)], i % 2 ? K.grey : K.greyDark);
    const [qx, qy] = at(0.3, 0);
    const [rx, ry] = at(0.92, 0);
    p.s(qx, qy, rx, ry, 0.5, i % 2 ? K.greyLite : K.grey);
    const [ex, ey] = at(0.86, -hw * 0.9);
    const [fx, fy] = at(0.3, -hw * 0.5);
    p.s(fx, fy, ex, ey, 0.5, K.greyDeep);
  }
  // the arm of the wing: pale covert feathers close to the shoulder
  const mx = x + Math.cos(a0) * len * 0.28;
  const my = y + Math.sin(a0) * len * 0.28;
  p.d(mx, my, len * 0.3, len * 0.22, K.grey);
  p.d(mx - 0.5, my - 0.5, len * 0.22, len * 0.14, K.greyLite);
  p.d(mx - 1, my - 1, len * 0.1, len * 0.07, K.greyPale);
};

/** A folded wing lying down the side of the body: shoulder at (x, y), tip at (tx, ty). */
const folded = (p: Brush, x: number, y: number, tx: number, ty: number, w: number) => {
  const dx = tx - x;
  const dy = ty - y;
  const len = Math.hypot(dx, dy);
  const nx = -dy / len;
  const ny = dx / len;
  const at = (k: number, o: number): P => [x + dx * k + nx * o, y + dy * k + ny * o];
  p.g([at(-0.04, w * 0.45), at(0.35, w * 0.62), at(0.72, w * 0.45), at(1, 0), at(0.8, -w * 0.32), at(0.4, -w * 0.5), at(0, -w * 0.42)], K.grey);
  // pale coverts at the shoulder, darker flight feathers to the tip
  p.g([at(0, w * 0.4), at(0.3, w * 0.55), at(0.42, w * 0.1), at(0.3, -w * 0.4), at(0, -w * 0.36)], K.greyLite);
  p.g([at(0.02, w * 0.3), at(0.2, w * 0.42), at(0.24, 0), at(0.04, -w * 0.2)], K.greyPale);
  p.g([at(0.55, w * 0.5), at(0.72, w * 0.45), at(1, 0), at(0.8, -w * 0.32), at(0.62, -w * 0.3)], K.greyDark);
  for (const o of [-0.22, 0.02, 0.26]) {
    const [ax, ay] = at(0.42, w * o);
    const [bx, by] = at(0.9, w * o * 0.35);
    p.s(ax, ay, bx, by, 0.5, K.greyDeep);
  }
  const [cx, cy] = at(0.34, w * 0.5);
  const [ex, ey] = at(0.4, -w * 0.42);
  p.s(cx, cy, ex, ey, 0.5, K.greyDark);
};

/** The short green sleeve at a shoulder. */
const sleeve = (p: Brush, x: number, y: number) => {
  p.d(x, y, 3.5, 3.5, K.greenDark);
  p.d(x - 0.5, y - 0.5, 3, 3, K.green);
  p.b(x - 2, y - 2.5, 2.5, 1, K.greenLite);
  p.b(x - 3, y + 2, 6, 1, K.foam);
  p.b(x - 3, y + 3, 6, 0.5, K.greenDeep);
};

/** The mail of this place: a small glass bottle, corked, the rolled letter and its red seal inside (as on the locked pose sheet). (x, y) is its middle. */
const bottle = (p: Brush, x: number, y: number) => {
  p.b(x - 2, y - 9, 4, 4, K.ink);
  p.b(x - 4, y - 5.5, 8, 12, K.ink);
  p.b(x - 1.5, y - 8.5, 3, 2, '#a9713f');
  p.b(x - 1.5, y - 6.5, 3, 1.5, '#c9f2ee');
  p.b(x - 3.5, y - 5, 7, 11, '#bfeee6');
  p.b(x - 3.5, y - 5, 1.5, 11, '#effffb');
  p.b(x + 2, y - 5, 1.5, 11, '#8fd0cc');
  p.b(x - 1, y - 3.5, 3, 8, K.paper);
  p.b(x - 1, y - 0.5, 3, 2, K.seal);
};

const figure = (p: Brush, pose: Pose, frame: number) => {
  const { lean, hx, hy, hop } = RIG[pose];
  const T = pose === 'cheer' ? -hop * frame : pose === 'dismay' ? 0.5 : 0; // offset of everything above the legs
  const breathe = pose === 'idle' ? (frame === 1 ? 0.5 : 0) : pose === 'dismay' ? frame * 0.5 : 0;
  const blink = pose === 'idle' && frame === 2;
  const L = lean;
  const HX = L + hx + 1;
  const HY = -35.5 + hy + T + breathe;

  /* tail */
  if (pose === 'release') p.g([[L - 7, -15 + T], [L - 20, -17 + T], [L - 21, -13 + T], [L - 7, -9 + T]], K.greyDark);
  else if (pose === 'dismay') p.g([[L - 7, -11], [L - 12, -1.5], [L - 9, -0.5], [L - 4, -7]], K.greyDark);
  else p.g([[L - 7, -13 + T], [L - 18.5, -6 + T], [L - 16.5, -3 + T], [L - 6, -7.5 + T]], K.greyDark);
  if (pose !== 'dismay' && pose !== 'release') {
    p.s(L - 9, -10.5 + T, L - 16, -5.5 + T, 0.5, K.grey);
    p.s(L - 8, -8.5 + T, L - 14.5, -4 + T, 0.5, K.greyDeep);
  }

  /* the sack of letters on his back */
  if (pose !== 'cheer') {
    const sx = L - 11 + (pose === 'release' ? 1.5 : 0);
    const sy = -24.5 + T + breathe + (pose === 'dismay' ? 2 : 0);
    p.d(sx, sy, 5, 5.5, K.sackDark);
    p.d(sx - 0.5, sy - 0.5, 4.5, 5, K.sack);
    p.d(sx - 1.5, sy - 2, 2, 2.5, K.sackLite);
    p.b(sx - 2, sy - 7.5, 4, 2.5, K.sack);
    p.b(sx - 2.5, sy - 5.5, 5, 1, K.sackDark);
    p.b(sx + 1, sy + 1, 0.5, 2.5, K.sackDark);
    p.b(sx - 2, sy + 2, 0.5, 1.5, K.sackDark);
  }

  /* the far wing, behind the body */
  if (pose === 'cheer') fan(p, L + 9, -24 + T, L + 25, -45 + T, 6, 0.2);
  if (pose === 'release') folded(p, L - 7, -22, L - 21, -19, 8);
  if (pose === 'dismay') folded(p, L + 8.5, -20, L + 11, -1.5, 7);

  /* legs and feet */
  const leg = (x: number, footX: number, y0: number, lift = 0) => {
    p.s(x, y0, footX, -3 + lift, 2, K.leg);
    p.s(x + 1, y0, footX + 1, -3 + lift, 0.5, K.legDark);
    p.b(footX - 2.5, -2 + lift, 7.5, 2, K.leg);
    p.b(footX - 2.5, -0.5 + lift, 7.5, 0.5, K.legDark);
    p.b(footX + 4.5, -2.5 + lift, 1.5, 1.5, K.leg);
    p.b(footX - 4, -1.5 + lift, 1.5, 1.5, K.legDark);
    p.b(footX + 1.5, -1 + lift, 0.5, 1, K.legDark);
  };
  if (pose === 'release') {
    leg(L - 5, -10, -8);
    leg(L + 4, 9, -8);
  } else if (pose === 'windup') {
    leg(L - 4, -7.5, -8);
    leg(L + 4, 7, -8);
  } else if (pose === 'cheer' && frame === 1) {
    leg(-4, -5, -8 + T, T + 1);
    leg(4, 4.5, -8 + T, T + 1);
  } else {
    leg(L - 4, -4, -8);
    leg(L + 4, 4, -8);
  }

  /* the grey belly and thighs showing under the short tunic */
  const B0 = breathe;
  p.d(L, -8.5 + T, 9.5, 5, K.greyDark);
  p.d(L - 0.5, -9 + T, 8.5, 4.5, K.grey);
  p.d(L + 2, -8 + T, 5, 3, K.greyLite);
  p.b(L - 0.5, -6 + T, 1, 2, K.greyDark);

  /* the tunic: a stocky rounded body, flaring a little to the hem, cut short above the thighs */
  p.d(L, -19.5 + T + B0, 10.5, 8, K.green);
  p.g([[L - 10, -21 + T], [L + 10, -21 + T], [L + 11.5, -8.5 + T], [L - 11.5, -8.5 + T]], K.green);
  p.d(L + 3, -19.5 + T, 5.5, 6, K.greenLite);
  p.d(L + 2, -18.5 + T, 5, 5.5, K.green);
  p.g([[L + 7, -23 + T], [L + 10, -21 + T], [L + 11.5, -8.5 + T], [L + 8, -8.5 + T]], K.greenDark);
  // folds falling from the belt
  p.b(L - 6, -15 + T, 1, 3, K.greenDark);
  p.b(L - 1.5, -15 + T, 1, 3, K.greenDark);
  p.b(L + 3.5, -15 + T, 1, 2.5, K.greenLite);
  // the hem: a band of sea-green with a running wave of foam
  p.b(L - 11.5, -12.5 + T, 23, 4.5, K.hem);
  p.b(L - 11.5, -13 + T, 23, 0.5, K.greenDeep);
  for (let i = 0; i < 5; i++) {
    const x = L - 11 + i * 4.6;
    p.b(x, -9.5 + T, 4.5, 1, K.foam);
    p.b(x + 1.5, -10.5 + T, 2.5, 1, K.foam);
    p.b(x + 1, -11.5 + T, 2, 1, K.foam);
  }
  p.b(L + 8.5, -12.5 + T, 3, 3.5, '#1f6f6c');
  // belt
  p.b(L - 10.5, -16.5 + T, 21, 2, K.leatherDark);
  p.b(L - 10.5, -16.5 + T, 21, 0.5, K.leather);
  p.b(L + 1, -17 + T, 3, 3, K.brassLite);
  p.b(L + 2, -16 + T, 1, 1, K.brassDeep);

  /* the strap and the satchel on his hip */
  p.s(L + 7, -25.5 + T, L - 6.5, -15.5 + T, 2, K.leatherDark);
  p.s(L + 6.5, -25.5 + T, L - 7, -15.5 + T, 0.5, K.leatherLite);

  /* the wing folded at his side at rest (behind the satchel) */
  if (pose === 'idle') folded(p, L - 9, -22.5 + T + B0, L - 14.5, -3 + T, 10);
  if (pose === 'windup') folded(p, L + 7.5, -21, L - 6, -17.5, 7); // the off wing held across his chest

  p.b(L - 10.5, -15 + T, 8.5, 7.5, K.leatherDark);
  p.b(L - 10, -14.5 + T, 7.5, 6.5, K.leather);
  p.b(L - 10, -14.5 + T, 7.5, 3, K.leatherLite);
  p.b(L - 10, -12 + T, 7.5, 0.5, K.leatherDark);
  p.b(L - 7, -12 + T, 2, 2, K.brassLite);
  p.b(L - 10, -14.5 + T, 7.5, 0.5, '#c79266');

  /* the brass collar the helmet bolts to, and the shell clasp */
  const CXo = L + hx * 0.5 + 0.5;
  const CY = -25 + T + B0 + hy * 0.3;
  p.d(CXo, CY + 0.5, 11, 4, K.brassDeep);
  p.d(CXo, CY, 10.5, 3.5, K.brassDark);
  p.d(CXo - 0.5, CY - 0.5, 9.5, 2.5, K.brass);
  p.b(CXo - 8, CY - 2.5, 10, 1, K.brassLite);
  for (let i = 0; i < 5; i++) p.b(CXo - 8.5 + i * 4, CY + 0.5, 1.5, 1.5, K.brassPale);
  p.d(CXo + 4.5, CY + 4.5, 3, 3, K.shellDark);
  p.d(CXo + 4.5, CY + 4, 2.5, 2.5, K.shell);
  p.b(CXo + 4.25, CY + 2.5, 0.5, 3, K.shellDark);
  p.b(CXo + 3, CY + 3, 0.5, 2.5, K.shellDark);
  p.b(CXo + 5.5, CY + 3, 0.5, 2.5, K.shellDark);

  /* the helmet: a bronze globe, lit from the upper left */
  const tilt = pose === 'dismay' ? 1.5 : 0;
  p.d(HX, HY, 10, 10, K.brassDeep);
  p.d(HX, HY, 9.5, 9.5, K.brassDark);
  p.d(HX - 1, HY - 1, 8.5, 8.5, K.brass);
  p.d(HX - 3, HY - 4, 5, 4, K.brassLite);
  p.d(HX - 1.5, HY - 2.5, 5.5, 4, K.brass);
  p.b(HX - 5.5, HY - 7, 3, 1, K.brassPale);
  p.b(HX - 7, HY - 5.5, 1.5, 2, K.brassPale);
  p.d(HX + 3, HY + 6.5, 6, 2.5, K.brassDark);
  // the seam over the crown, riveted, and the valve knob on top
  for (let i = 0; i < 4; i++) p.b(HX - 5 + i * 3, HY - 8.5 + Math.abs(i - 1.5) * 1, 1, 1, K.brassDeep);
  p.b(HX - 2.5, HY - 11, 5, 2, K.brassDeep);
  p.b(HX - 2, HY - 11.5, 4, 2, K.brass);
  p.b(HX - 2, HY - 11.5, 2.5, 0.5, K.brassPale);
  // the side port on the back of the globe, grilled
  p.d(HX - 7, HY + 0.5, 3, 4, K.brassDeep);
  p.d(HX - 7, HY + 0.5, 2, 3, K.brassDark);
  p.b(HX - 7.25, HY - 2, 0.5, 5, K.brassLite);
  p.b(HX - 8.5, HY - 0.75, 3, 0.5, K.brassLite);
  p.b(HX - 8.5, HY + 1.25, 3, 0.5, K.brassLite);
  // the porthole: a thick bolted rim, glass, the grey face inside
  const px = HX + 3;
  const py = HY + 0.5 + tilt;
  p.d(px, py, 7.5, 7.5, K.brassDeep);
  p.d(px, py, 7, 7, K.brassLite);
  p.d(px + 0.5, py + 0.5, 6.5, 6.5, K.brass);
  p.d(px - 0.5, py - 0.5, 6, 6, K.brassLite);
  p.d(px, py, 5.5, 5.5, K.brassDeep);
  p.d(px, py, 5, 5, K.greyDark);
  p.d(px + 0.5, py + 0.5, 4.5, 4.5, K.grey);
  p.d(px, py + 2.5, 2.5, 1.5, K.greyLite);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 6.283 + 0.4;
    p.b(px + Math.cos(a) * 6.25 - 0.5, py + Math.sin(a) * 6.25 - 0.5, 1, 1, K.brassDeep);
  }
  // glass: a pale glint across the upper left
  p.b(px - 4, py - 3.5, 2, 0.5, K.glassLite);
  p.b(px - 4.5, py - 3, 0.5, 2, K.glassLite);
  p.b(px - 2.5, py - 4.5, 2.5, 0.5, K.glass);
  // the eye
  if (pose === 'dismay' || blink) {
    p.b(px - 1, py - 1.5, 4, 1, K.greyDark);
    p.b(px - 1, py - 0.5, 4, 0.5, K.ink);
  } else {
    p.d(px + 1, py - 1, 2, 2, '#f2a04a');
    p.d(px + 1, py - 1, 1.3, 1.3, K.ink);
    p.b(px + 0.5, py - 1.5, 0.5, 0.5, K.glassLite);
    if (pose === 'cheer') p.b(px - 1, py + 1.5, 3, 0.5, K.greyLite);
  }
  // the beak pokes out through the porthole: out to the right at rest, hanging when he is downcast
  if (pose === 'dismay') {
    p.g([[px + 3, py + 0.5], [px + 11.5, py + 5.5], [px + 9.5, py + 9.5], [px + 3, py + 5]], K.beak);
    p.g([[px + 3, py + 3], [px + 8, py + 6.5], [px + 9.5, py + 9.5], [px + 3, py + 5]], K.beakDark);
  } else {
    p.g([[px + 3, py - 0.5], [px + 10, py + 2], [px + 3, py + 4.5]], K.beak);
    p.g([[px + 3, py + 2], [px + 10, py + 2], [px + 3, py + 4.5]], K.beakDark);
    p.b(px + 2.5, py - 0.5, 2, 1.5, '#f8dcc0');
    if (pose === 'cheer' || pose === 'release') {
      p.g([[px + 3, py + 3.5], [px + 8, py + 5], [px + 3, py + 6]], K.ink);
      p.b(px + 3, py + 6, 3.5, 1, K.beakDark);
    }
  }

  /* the near wing, in front, with its sleeve */
  if (pose === 'idle') {
    sleeve(p, L - 8, -22 + T + B0);
  } else if (pose === 'windup') {
    fan(p, L - 8, -23, L - 21, -40, 5, 0.2);
    sleeve(p, L - 7, -22.5);
    // the bottle held high behind him (well inside the stage: he stands close to its left edge)
    bottle(p, L - 20, -46);
  } else if (pose === 'release') {
    fan(p, L + 6, -19.5, L + 28, -21, 5, 0.17);
    sleeve(p, L + 5.5, -20.5);
  } else if (pose === 'cheer') {
    fan(p, L - 9, -24 + T, L - 25, -45 + T, 6, 0.2);
    sleeve(p, L - 8, -23 + T);
    sleeve(p, L + 8.5, -23 + T);
  } else {
    folded(p, L - 8.5, -20 + B0, L - 10, -1, 8);
    sleeve(p, L - 8, -19.5 + B0);
  }
};

const cache = new Map<string, HTMLCanvasElement>();
const OUTLINE: readonly P[] = [[-1, 0], [1, 0], [0, -1], [0, 1], [-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]];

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

export const paintCourier = (c: Ctx, x: number, y: number, pose: Pose, t: number) => {
  const rate = pose === 'cheer' ? 5 : pose === 'dismay' ? 0.35 : 0.5;
  const beat = Math.floor(t * rate * 2) % 2;
  // at rest he breathes, and blinks now and then
  const frame = pose === 'idle' && beat === 0 && t % 3.7 < 0.16 ? 2 : beat;
  c.drawImage(sprite(pose, frame), Math.round((x - OX) * 2) / 2, Math.round((y - OY) * 2) / 2);
  // his breath leaves the helmet's valve as a string of bubbles
  const { lean, hx, hy } = RIG[pose];
  const bx = x + (lean + hx + 1) * S;
  const by = y - (47 - hy) * S;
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
