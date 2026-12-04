// The courier in Atlantis: the grey carrier pigeon in a round brass diving helmet with a porthole (his face and
// orange beak show through it), a brass collar, a seaweed-green tunic with a wave hem and a shell clasp, a satchel.
// Five poses, each baked once (two frames) with a dark outline. Reference: refs/locked/courier_atlantis_poses.png.
import { canvasOf } from '../art/base';
import type { Ctx } from '../art/base';
import { disc, poly, ring, stroke } from './atlantisKit';
import type { P } from './atlantisKit';
import type { Pose } from './types';

const K = {
  grey: '#7d8696',
  greyLite: '#a3acb8',
  greyDark: '#566072',
  green: '#3f8a5a',
  greenLite: '#62b074',
  greenDark: '#2a6446',
  hem: '#2c8f84',
  foam: '#9fe8cf',
  brass: '#cf8f2e',
  brassLite: '#f4c45c',
  brassPale: '#ffe9a0',
  brassDark: '#935a1c',
  brassDeep: '#63380f',
  glass: '#9fd6e2',
  glassLite: '#effcfa',
  beak: '#f4923f',
  beakDark: '#c8642a',
  leg: '#f08a3c',
  legDark: '#c0622a',
  leather: '#7d4f30',
  leatherLite: '#a8744a',
  leatherDark: '#573220',
  shell: '#f6cfae',
  shellDark: '#d89a7c',
  ink: '#1c1a26',
  paper: '#f6ecd4',
  seal: '#c8371b',
};

const OX = 30;
const OY = 52;
const SW = 62;
const SH = 56;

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
  windup: { lean: -1.5, hx: -1, hy: 0.5, hop: 0 },
  release: { lean: 2.5, hx: 2, hy: 1, hop: 0 },
  cheer: { lean: 0, hx: 0, hy: -1, hop: 2 },
  dismay: { lean: 1, hx: 2, hy: 3.5, hop: 0 },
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
  for (let i = 0; i < 3; i++) {
    const k = 0.55 + i * 0.15;
    const o = (i - 1) * w * 0.3;
    p.s(x + dx * k + nx * o, y + dy * k + ny * o, x + dx * (k + 0.3) + nx * o * 0.6, y + dy * (k + 0.3) + ny * o * 0.6, 1.5, i === 1 ? K.grey : K.greyDark);
  }
  p.s(x + dx * 0.5 - nx * w * 0.2, y + dy * 0.5 - ny * w * 0.2, x + dx * 0.8 - nx * w * 0.2, y + dy * 0.8 - ny * w * 0.2, 0.5, K.greyDark);
};

/** The short green sleeve at a shoulder. */
const sleeve = (p: Brush, x: number, y: number) => {
  p.d(x, y, 2.5, 2.5, K.greenDark);
  p.d(x - 0.5, y - 0.5, 2, 2, K.green);
  p.b(x - 1.5, y - 1.5, 1.5, 1, K.greenLite);
  p.b(x - 2, y + 1.5, 4, 1, K.foam);
};

const figure = (p: Brush, pose: Pose, frame: number) => {
  const { lean, hx, hy, hop } = RIG[pose];
  const T = pose === 'cheer' ? -hop * frame : pose === 'dismay' ? 1 : 0; // offset of everything above the legs
  const breathe = pose === 'idle' ? (frame === 1 ? 1 : 0) : pose === 'dismay' ? frame * 0.5 : 0;
  const blink = pose === 'idle' && frame === 2;
  const L = lean;
  const HX = L + hx + 0.5;
  const HY = -26.5 + hy + T + breathe;

  /* tail */
  if (pose === 'release') p.g([[L - 5, -11 + T], [L - 14, -12 + T], [L - 14.5, -9.5 + T], [L - 5, -7 + T]], K.greyDark);
  else if (pose === 'dismay') p.g([[L - 5, -8], [L - 8.5, -1], [L - 6.5, -0.5], [L - 3, -5]], K.greyDark);
  else p.g([[L - 5, -10 + T], [L - 12.5, -5 + T], [L - 11.5, -3 + T], [L - 5, -6 + T]], K.greyDark);
  if (pose !== 'dismay') p.s(L - 6, -8.5 + T, L - 11, -5 + T, 0.5, K.grey);

  /* the sack of letters on his back */
  if (pose !== 'cheer') {
    const sx = L - 7.5 + (pose === 'release' ? 1 : 0);
    const sy = -19.5 + T + breathe;
    p.d(sx, sy, 4, 4.5, '#8a7048');
    p.d(sx - 0.5, sy - 0.5, 3.5, 4, '#b89a6a');
    p.d(sx - 1.5, sy - 1.5, 1.5, 2, '#d2b888');
    p.b(sx - 1.5, sy - 6, 3, 2, '#b89a6a');
    p.b(sx - 2, sy - 4.5, 4, 1, '#6a5234');
    p.b(sx + 0.5, sy + 1, 0.5, 2, '#8a7048');
  }

  /* the far wing, behind the body */
  if (pose === 'cheer') wing(p, L + 5, -19 + T, L + 13, -35 + T, 6);
  if (pose === 'windup') wing(p, L + 4, -17, L + 13, -14, 5);
  if (pose === 'release') wing(p, L - 5, -17, L - 15, -14, 5);
  if (pose === 'dismay') wing(p, L + 6, -16, L + 8.5, -1, 5);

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

  /* the tunic: a rounded body, flaring a little to the hem */
  const B0 = breathe;
  p.d(L, -15 + T + B0, 7.5, 6.5, K.green);
  p.g([[L - 7, -16 + T], [L + 7, -16 + T], [L + 8.5, -4 + T], [L - 8.5, -4 + T]], K.green);
  p.d(L + 2.5, -15.5 + T, 4, 5, K.greenLite);
  p.g([[L + 5, -17 + T], [L + 7, -16 + T], [L + 8.5, -4 + T], [L + 6, -4 + T]], K.greenDark);
  p.b(L - 4.5, -18 + T, 1, 8, K.greenDark);
  p.b(L - 1, -12 + T, 0.5, 3.5, K.greenDark);
  p.b(L + 2.5, -11.5 + T, 0.5, 3, K.green);
  // the hem: a band of sea-green with a running wave of foam
  p.b(L - 8.5, -7.5 + T, 17, 3.5, K.hem);
  p.b(L - 8.5, -8 + T, 17, 0.5, K.greenDark);
  for (let i = 0; i < 4; i++) {
    const x = L - 8 + i * 4.2;
    p.b(x, -5.5 + T, 4, 1, K.foam);
    p.b(x + 1.5, -6.5 + T, 2, 1, K.foam);
    p.b(x + 1, -7 + T, 1.5, 0.5, K.foam);
  }
  p.b(L - 8.5, -4.5 + T, 17, 0.5, K.foam);
  // belt
  p.b(L - 7.5, -12.5 + T, 15, 1.5, K.leatherDark);
  p.b(L + 1, -13 + T, 2, 2.5, K.brassLite);

  /* the strap and the satchel on his hip */
  p.s(L + 5, -20.5 + T, L - 4.5, -12 + T, 1.5, K.leatherDark);
  p.s(L + 4.5, -20.5 + T, L - 5, -12 + T, 0.5, K.leatherLite);
  p.b(L - 10, -11 + T, 6.5, 5.5, K.leather);
  p.b(L - 10, -11 + T, 6.5, 2.5, K.leatherLite);
  p.b(L - 10, -9 + T, 6.5, 0.5, K.leatherDark);
  p.b(L - 7.5, -9 + T, 1.5, 1.5, K.brassLite);
  p.b(L - 10, -6 + T, 6.5, 0.5, K.leatherDark);

  /* the brass collar the helmet bolts to, and the shell clasp */
  const CXo = L + hx * 0.5;
  p.d(CXo, -20 + T + B0, 8.5, 3.5, K.brassDark);
  p.d(CXo - 0.5, -20.5 + T + B0, 7.5, 2.5, K.brass);
  p.b(CXo - 6, -22 + T + B0, 8, 0.5, K.brassLite);
  for (let i = 0; i < 4; i++) p.b(CXo - 6 + i * 4, -19.5 + T + B0, 1, 1, K.brassPale);
  p.d(CXo + 3.5, -17 + T + B0, 2, 2, K.shellDark);
  p.d(CXo + 3.5, -17.5 + T + B0, 1.5, 1.5, K.shell);
  p.b(CXo + 3.25, -18.5 + T + B0, 0.5, 2, K.shellDark);

  /* the helmet: a brass globe, lit from the upper left */
  const tilt = pose === 'dismay' ? 1 : 0;
  p.d(HX, HY, 8, 8, K.brassDark);
  p.d(HX - 0.5, HY - 0.5, 7.5, 7.5, K.brass);
  p.d(HX - 2, HY - 3, 4.5, 3.5, K.brassLite);
  p.d(HX - 1, HY - 2, 5, 3.5, K.brass);
  p.b(HX - 4.5, HY - 5.5, 2.5, 1, K.brassPale);
  p.b(HX - 5.5, HY - 4.5, 1, 1.5, K.brassPale);
  p.d(HX + 2, HY + 5, 5, 2.5, K.brassDark);
  // the knob on top and the seam over the crown
  p.b(HX - 2, HY - 9, 4, 1.5, K.brassDark);
  p.b(HX - 1.5, HY - 9.5, 3, 1, K.brassLite);
  // the side port on the back of the globe, grilled
  p.d(HX - 5.5, HY + 0.5, 2.5, 3, K.brassDeep);
  p.d(HX - 5.5, HY + 0.5, 1.5, 2, K.brassDark);
  p.b(HX - 5.75, HY - 1.5, 0.5, 4, K.brassLite);
  p.b(HX - 7, HY + 0.25, 3, 0.5, K.brassLite);
  // the porthole: a thick rim, glass, the grey face inside
  const px = HX + 2.5;
  const py = HY + 0.5 + tilt;
  p.d(px, py, 6, 6, K.brassDeep);
  p.d(px, py, 5.5, 5.5, K.brassLite);
  p.d(px, py, 4.5, 4.5, K.brassDeep);
  p.d(px, py, 4, 4, K.greyDark);
  p.d(px + 0.5, py + 0.5, 3.5, 3.5, K.grey);
  p.d(px, py + 2, 2, 1.5, K.greyLite);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 6.283 + 0.5;
    p.b(px + Math.cos(a) * 5 - 0.5, py + Math.sin(a) * 5 - 0.5, 1, 1, K.brassDeep);
  }
  // glass: a pale glint across the upper left
  p.b(px - 3, py - 2.5, 1.5, 0.5, K.glassLite);
  p.b(px - 3.5, py - 2, 0.5, 1.5, K.glassLite);
  p.b(px - 2, py - 3.5, 2, 0.5, K.glass);
  // the eye
  if (pose === 'dismay' || blink) {
    p.b(px - 0.5, py - 1, 3, 1, K.greyDark);
    p.b(px - 0.5, py, 3, 0.5, K.ink);
  } else {
    p.d(px + 1, py - 0.5, 1.5, 1.5, K.glassLite);
    p.b(px + 1, py - 1, 1, 1.5, K.ink);
    if (pose === 'cheer') p.b(px, py + 1, 2.5, 0.5, K.glassLite);
  }
  // the beak pokes out through the porthole: out to the right at rest, hanging when he is downcast
  if (pose === 'dismay') {
    p.g([[px + 2, py + 1], [px + 6, py + 2], [px + 5.5, py + 6], [px + 2.5, py + 3.5]], K.beak);
    p.g([[px + 2, py + 2.5], [px + 4, py + 3], [px + 5.5, py + 6], [px + 2.5, py + 3.5]], K.beakDark);
  } else {
    p.g([[px + 2.5, py], [px + 8, py + 2], [px + 2.5, py + 3.5]], K.beak);
    p.g([[px + 2.5, py + 2], [px + 8, py + 2], [px + 2.5, py + 3.5]], K.beakDark);
    p.b(px + 2, py, 1.5, 1, '#f8dcc0');
    if (pose === 'cheer' || pose === 'release') p.b(px + 3, py + 3.5, 2.5, 1, K.ink);
  }

  /* the near wing, in front, with its sleeve */
  if (pose === 'idle') {
    wing(p, L - 5.5, -18 + T + B0, L - 8, -6.5 + T, 5);
    sleeve(p, L - 5, -17.5 + T + B0);
  } else if (pose === 'windup') {
    wing(p, L - 4.5, -18.5, L - 14, -28, 5.5);
    sleeve(p, L - 4.5, -18);
    // the letter held high behind him
    p.b(L - 19.5, -34.5, 8, 6, K.ink);
    p.b(L - 19, -34, 7, 5, K.paper);
    p.s(L - 19, -34, L - 15.5, -31.5, 0.5, '#cdbd96');
    p.s(L - 12, -34, L - 15.5, -31.5, 0.5, '#cdbd96');
    p.b(L - 16.5, -32, 2, 2, K.seal);
  } else if (pose === 'release') {
    wing(p, L + 3.5, -18, L + 17, -21.5, 6);
    sleeve(p, L + 2.5, -17.5);
  } else if (pose === 'cheer') {
    wing(p, L - 5, -19 + T, L - 13, -35 + T, 6);
    sleeve(p, L - 5, -18.5 + T);
    sleeve(p, L + 5.5, -18.5 + T);
  } else {
    wing(p, L - 5.5, -16 + B0, L - 6.5, -0.5, 5.5);
    sleeve(p, L - 5, -15.5 + B0);
  }
};

const cache = new Map<string, HTMLCanvasElement>();
const OUTLINE: readonly P[] = [[-0.5, 0], [0.5, 0], [0, -0.5], [0, 0.5]];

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
  const bx = x + lean + hx - 1;
  const by = y - 37 + hy;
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
