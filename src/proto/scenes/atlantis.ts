// Map 02, Atlantis: the rescue screen at the bottom of the sea, drawn in code to match refs/locked/scene_atlantis.png.
// Everything that does not move is baked once into offscreen canvases; each frame then paints one picture and a
// little life on top: light shafts, the glowing bell, weed, bubbles, fish, motes, the lantern, a jellyfish, the city's lights.
import { canvasOf, hash } from '../art/base';
import type { Ctx } from '../art/base';
import {
  LANTERN, LIGHTS, SHAFTS, SURFACE, paintBed, paintBedThings, paintCity, paintDrifts, paintGalley, paintLantern, paintPerch,
  paintShells, paintTrident, paintWater,
} from './atlantisBack';
import { paintCourier } from './atlantisCourier';
import { paintHead } from './atlantisHead';
import { B, arch, coral, disc, outlined, poly, ring, stroke } from './atlantisKit';
import { BELL, FOOT, OPEN, paintBellAt, paintTower, paintTowerBase, paintTowerGrowth } from './atlantisTower';
import { VH, VW, holeTop } from './types';
import type { Scene } from './types';

const half = (v: number) => Math.round(v * 2) / 2;
const INK = '#16303e';

/* ---------- baked layers ---------- */

let backCv: HTMLCanvasElement | undefined;
const backLayer = (): HTMLCanvasElement => {
  if (backCv) return backCv;
  const [cv, c] = canvasOf(VW, VH);
  paintWater(c);
  paintCity(c);
  paintBed(c);
  c.drawImage(outlined(VW, VH, INK, paintGalley), 0, 0);
  c.drawImage(outlined(VW, VH, INK, paintTrident), 0, 0);
  paintTowerBase(c);
  paintTower(c);
  c.drawImage(outlined(VW, VH, '#1d3f4a', paintTowerGrowth), 0, 0);
  c.drawImage(outlined(VW, VH, INK, paintBedThings), 0, 0);
  c.drawImage(outlined(VW, VH, INK, paintHead), 0, 0);
  c.drawImage(outlined(VW, VH, INK, paintShells), 0, 0);
  paintDrifts(c);
  c.drawImage(outlined(VW, VH, INK, paintPerch), 0, 0);
  c.drawImage(outlined(VW, VH, '#2a1c14', paintLantern), 0, 0);
  backCv = cv;
  return cv;
};

/** Cuts a sprite down to the arched shape of an opening. */
const maskToArch = (c: Ctx) => {
  const [mask, m] = canvasOf(OPEN.w, OPEN.h);
  arch(m, 0, 0, OPEN.w, OPEN.h, OPEN.rise, '#000000', 0.5);
  c.globalCompositeOperation = 'destination-in';
  c.drawImage(mask, 0, 0);
  c.globalCompositeOperation = 'source-over';
};

const glowCv: (HTMLCanvasElement | undefined)[] = [];
const DEEP = ['#122c3c', '#133244', '#14394b', '#164152', '#184a59', '#1b5461', '#1e5f69', '#226a70', '#267677', '#2b827e'];
/** The inside of open pigeonhole i: nothing but deep water-dark, going sea-green toward the sill, as the reference shows it. */
const glowLayer = (i: number): HTMLCanvasElement => {
  const hit = glowCv[i];
  if (hit) return hit;
  const { w, h } = OPEN;
  const [cv, c] = canvasOf(w, h);
  // the top half stays near black; the fade to teal happens in the lower half, in dithered steps
  const yOf = (n: number) => (n === 0 ? 0 : h * (0.42 + (0.58 * (n - 1)) / (DEEP.length - 1)));
  DEEP.forEach((col, n) => {
    const y0 = Math.round(yOf(n));
    B(c, 0, y0, w, h - y0, col);
    if (n > 0) {
      c.fillStyle = col;
      for (let x = (n + i) % 2; x < w; x += 2) c.fillRect(x, y0 - 1, 1, 1);
    }
  });
  // the sill inside, one lighter line
  B(c, 0, h - 1, w, 1, '#2f8a88');
  B(c, 0, h - 1, w, 0.5, '#49aaa0');
  maskToArch(c);
  glowCv[i] = cv;
  return cv;
};

let shutCv: HTMLCanvasElement | undefined;
/** The pair of bronze doors, gone green, closed: framed panels, a trident on each leaf, studs, ring pulls. */
const shutLayer = (): HTMLCanvasElement => {
  if (shutCv) return shutCv;
  const [cv, c] = canvasOf(OPEN.w, OPEN.h);
  const { w, h } = OPEN;
  const V = { base: '#3f9486', lite: '#74c4ad', pale: '#a6e2cc', dark: '#2a7068', deep: '#184a4c', bronze: '#8c7240', gold: '#d8b05a' };
  B(c, 0, 0, w, h, V.base);
  for (const side of [0, 1]) {
    const x0 = side ? w / 2 + 0.5 : 0;
    const lw = w / 2 - 0.5;
    // the leaf's raised frame and its sunk panel
    B(c, x0, 0, lw, h, V.base);
    B(c, x0, 0, 1, h, V.lite);
    B(c, x0 + lw - 1, 0, 1, h, V.dark);
    B(c, x0 + 3, 6, lw - 6, h - 10, V.deep);
    B(c, x0 + 3.5, 6.5, lw - 7, h - 11, V.dark);
    B(c, x0 + 3.5, h - 5, lw - 7, 0.5, V.lite);
    B(c, x0 + lw - 4, 6.5, 0.5, h - 11, V.lite);
    // a trident in relief on the panel
    const tx = x0 + lw / 2;
    B(c, tx - 0.5, 14, 1, 20, V.pale);
    B(c, tx - 4, 17, 8, 1, V.lite);
    B(c, tx - 4, 11.5, 1, 5.5, V.lite);
    B(c, tx + 3, 11.5, 1, 5.5, V.lite);
    B(c, tx - 0.5, 9, 1, 5, V.pale);
    B(c, tx - 4.5, 10.5, 2, 1, V.pale);
    B(c, tx + 2.5, 10.5, 2, 1, V.lite);
    B(c, tx - 1, 8.5, 2, 1, V.pale);
    B(c, tx - 1.5, 33, 3, 1, V.lite);
    // studs at the corners of the frame
    const studs: readonly (readonly [number, number])[] = [[1.5, 2.5], [lw - 3, 2.5], [1.5, h - 3.5], [lw - 3, h - 3.5], [1.5, h / 2], [lw - 3, h / 2]];
    for (const [sx, sy] of studs) {
      B(c, x0 + sx, sy, 1.5, 1.5, V.bronze);
      B(c, x0 + sx, sy, 1, 0.5, V.gold);
    }
  }
  // where the leaves meet
  B(c, w / 2 - 0.5, 0, 1, h, V.deep);
  // bare bronze showing through, streaks of pale verdigris running down
  for (let i = 0; i < 12; i++) B(c, hash(i, 401) * (w - 4), 3 + hash(i, 403) * (h - 8), 2 + hash(i, 405) * 3, 0.5, i % 3 ? V.bronze : V.pale);
  for (let i = 0; i < 9; i++) B(c, hash(i, 407) * (w - 2), 2 + hash(i, 409) * (h - 12), 0.5, 2 + hash(i, 411) * 5, i % 2 ? V.pale : V.dark);
  ring(c, w / 2 - 4, 24, 1.5, 0.5, V.gold, 0.5);
  ring(c, w / 2 + 4, 24, 1.5, 0.5, V.gold, 0.5);
  // the foot rail, a little weed on it
  B(c, 0, h - 2, w, 2, V.dark);
  B(c, 0, h - 2, w, 0.5, V.deep);
  B(c, 4, h - 3.5, 5, 1.5, '#6f8a3c');
  B(c, w - 12, h - 3, 4, 1, '#6f8a3c');
  // the shadow of the arch on the doors
  c.globalAlpha = 0.28;
  B(c, 0, 0, w, 3.5, '#0c2630');
  c.globalAlpha = 1;
  maskToArch(c);
  shutCv = cv;
  return cv;
};

let frontCv: HTMLCanvasElement | undefined;
/** The near silhouettes at the bottom corners: rock and branching coral, the ribs of a wreck. */
const frontLayer = (): HTMLCanvasElement => {
  if (frontCv) return frontCv;
  const [cv, c] = canvasOf(VW, VH);
  const ink = '#08131b';
  const face = '#0d1c27';
  const edge = face;
  const deepc = ink;
  /** A lump of rock: a dark boulder with a lighter facet on its lit side and a darker one beneath. */
  const lump = (x: number, y: number, rx: number, ry: number) => {
    disc(c, x, y, rx, ry, ink, 0.5);
    poly(c, [[x - rx * 0.6, y - ry * 0.2], [x - rx * 0.1, y - ry * 0.75], [x + rx * 0.45, y - ry * 0.35], [x + rx * 0.1, y + ry * 0.2]], face, 0.5);
    poly(c, [[x - rx * 0.1, y - ry * 0.75], [x + rx * 0.45, y - ry * 0.35], [x + rx * 0.3, y - ry * 0.65]], edge, 0.5);
    poly(c, [[x + rx * 0.1, y + ry * 0.2], [x + rx * 0.45, y - ry * 0.35], [x + rx * 0.75, y + ry * 0.3], [x + rx * 0.3, y + ry * 0.6]], deepc, 0.5);
  };
  // left corner: lumpy faceted rock, thick with coral
  coral(c, 10, 592, 62, ink, ink, 31, 0.55, 5, 3);
  coral(c, 40, 606, 40, ink, ink, 32, 0.6, 4.5, 2.5);
  coral(c, 84, 620, 36, ink, ink, 33, 0.7, 4.5, 2.5);
  coral(c, 24, 598, 30, ink, ink, 36, 0.8, 3.5, 2);
  coral(c, 60, 612, 26, ink, ink, 37, 0.75, 3.5, 2);
  coral(c, 104, 630, 22, ink, ink, 38, 0.7, 3, 2);
  poly(c, [[0, 572], [10, 578], [22, 592], [38, 598], [56, 606], [72, 612], [94, 620], [114, 631], [126, 640], [0, 640]], ink);
  lump(8, 580, 11, 8);
  lump(30, 597, 11, 7);
  lump(52, 607, 9, 6);
  lump(76, 616, 10, 6);
  lump(102, 628, 10, 6);
  poly(c, [[0, 596], [18, 602], [34, 612], [20, 622], [0, 616]], face);
  poly(c, [[18, 602], [34, 612], [30, 606]], edge);
  poly(c, [[44, 614], [66, 618], [84, 630], [62, 636], [48, 628]], face);
  poly(c, [[66, 618], [84, 630], [78, 621]], edge);
  poly(c, [[0, 616], [20, 622], [34, 612], [44, 628], [24, 634], [0, 630]], deepc);
  poly(c, [[0, 628], [22, 626], [40, 636], [30, 640], [0, 640]], edge);
  poly(c, [[62, 636], [84, 630], [100, 636], [96, 640], [66, 640]], deepc);
  stroke(c, 22, 592.5, 38, 598.5, 1, edge, 0.5);
  stroke(c, 56, 606.5, 72, 612.5, 1, edge, 0.5);
  // right corner: wreck timbers crossing, lumpy rock, tall coral; it sits low, clear of the garden at the tower's foot
  c.translate(0, 14);
  stroke(c, 240, 638, 300, 610, 4, ink, 0.5);
  stroke(c, 262, 640, 271, 612, 3, ink, 0.5);
  stroke(c, 284, 640, 295, 604, 3, ink, 0.5);
  stroke(c, 250, 624, 310, 630, 3, ink, 0.5);
  stroke(c, 306, 640, 300, 600, 2.5, ink, 0.5);
  B(c, 269, 608, 5, 3, ink);
  B(c, 292, 600, 5, 3, ink);
  B(c, 298, 597, 4, 3, ink);
  coral(c, 336, 584, 70, ink, ink, 34, 0.5, 5, 3);
  coral(c, 356, 570, 44, ink, ink, 35, 0.6, 4.5, 2.5);
  coral(c, 318, 600, 34, ink, ink, 39, 0.8, 3.5, 2);
  coral(c, 348, 578, 30, ink, ink, 40, 0.85, 3.5, 2);
  poly(c, [[224, 640], [240, 630], [262, 624], [288, 616], [310, 606], [328, 594], [344, 578], [360, 566], [360, 640]], ink);
  lump(352, 574, 11, 8);
  lump(330, 595, 10, 7);
  lump(306, 610, 9, 6);
  lump(278, 621, 10, 5.5);
  lump(250, 630, 9, 5);
  poly(c, [[300, 624], [326, 606], [344, 612], [336, 630], [308, 636]], face);
  poly(c, [[326, 606], [344, 612], [338, 604]], edge);
  poly(c, [[340, 592], [360, 582], [360, 606], [348, 606]], face);
  poly(c, [[336, 630], [344, 612], [360, 618], [360, 640], [340, 640]], deepc);
  poly(c, [[250, 640], [270, 630], [296, 634], [300, 640]], edge);
  poly(c, [[270, 630], [300, 624], [308, 636], [296, 634]], deepc);
  stroke(c, 310, 606.5, 328, 594.5, 1, edge, 0.5);
  stroke(c, 242, 636.5, 298, 610.5, 0.5, edge, 0.5);
  stroke(c, 252, 623, 308, 628.5, 0.5, edge, 0.5);
  c.translate(0, -14);
  frontCv = cv;
  return cv;
};

let haloCv: HTMLCanvasElement | undefined;
/** A soft bloom, baked in white-hot to coloured steps: gold for the lantern. */
const haloLayer = (): HTMLCanvasElement => {
  if (haloCv) return haloCv;
  const [cv, c] = canvasOf(64, 64);
  for (let r = 31; r >= 4; r -= 1.5) {
    c.globalAlpha = 0.02;
    disc(c, 32, 32, r, r, r > 20 ? '#bfe89a' : r > 12 ? '#e6e08a' : '#ffd27a', 0.5);
  }
  haloCv = cv;
  return cv;
};

let seaGlowCv: HTMLCanvasElement | undefined;
/** The same bloom in sea-green, for the bell and the jellyfish. */
const seaGlowLayer = (): HTMLCanvasElement => {
  if (seaGlowCv) return seaGlowCv;
  const [cv, c] = canvasOf(64, 64);
  for (let r = 31; r >= 4; r -= 1.5) {
    c.globalAlpha = 0.03;
    disc(c, 32, 32, r, r, r > 16 ? '#3fd2bf' : '#9ff8e4', 0.5);
  }
  seaGlowCv = cv;
  return cv;
};

let bellCv: HTMLCanvasElement | undefined;
const bellLayer = (): HTMLCanvasElement => {
  if (bellCv) return bellCv;
  bellCv = outlined(30, 30, '#0f5560', (c) => paintBellAt(c, 15, 3));
  return bellCv;
};

/* ---------- life ---------- */

type Kelp = { x: number; y: number; h: number; w: number; lean: number; col: string; lite: string };
const TEAL = { col: '#2b6f62', lite: '#4d9c82' };
const OLIVE = { col: '#4f6f34', lite: '#86a652' };
const DARK = { col: '#2f5a3c', lite: '#5a8a52' };
const KELP: readonly Kelp[] = [
  { x: 298, y: 78, h: 24, w: 3.5, lean: -0.08, ...DARK },
  { x: 302, y: 78, h: 18, w: 3, lean: 0.12, ...DARK },
  { x: 306, y: 78, h: 12, w: 2.5, lean: 0.2, ...TEAL },
  { x: 291, y: 145, h: 30, w: 4, lean: -0.04, ...TEAL },
  { x: 295, y: 145, h: 22, w: 3.5, lean: 0.1, ...DARK },
  { x: 298, y: 145, h: 14, w: 3, lean: 0.16, ...TEAL },
  { x: 355, y: 144, h: 38, w: 4, lean: -0.08, ...OLIVE },
  { x: 359, y: 144, h: 28, w: 3.5, lean: 0, ...OLIVE },
  // the garden at the tower's foot: tall fronds either side of the blind niche
  { x: 275, y: FOOT, h: 84, w: 5, lean: 0.04, ...OLIVE },
  { x: 281, y: FOOT, h: 60, w: 4.5, lean: 0.1, ...DARK },
  { x: 288, y: FOOT, h: 42, w: 4, lean: 0.02, ...TEAL },
  { x: 343, y: FOOT, h: 50, w: 4.5, lean: -0.05, ...DARK },
  { x: 351, y: FOOT, h: 76, w: 5, lean: -0.03, ...DARK },
  { x: 357, y: FOOT, h: 58, w: 4.5, lean: 0.02, ...OLIVE },
  { x: 176, y: 560, h: 16, w: 3, lean: 0.05, ...TEAL },
  { x: 180, y: 560, h: 11, w: 2.5, lean: -0.1, ...TEAL },
];
const FRONT_KELP: readonly Kelp[] = [
  { x: 28, y: 602, h: 40, w: 5, lean: 0.06, col: '#08131b', lite: '#08131b' },
  { x: 66, y: 614, h: 34, w: 4.5, lean: -0.05, col: '#08131b', lite: '#08131b' },
  { x: 318, y: 622, h: 46, w: 5, lean: -0.08, col: '#08131b', lite: '#08131b' },
  { x: 350, y: 596, h: 44, w: 4.5, lean: -0.1, col: '#08131b', lite: '#08131b' },
];

const paintKelp = (c: Ctx, list: readonly Kelp[], t: number, highlight: boolean) => {
  list.forEach((k, n) => {
    const at = (s: number) => {
      const u = s / k.h;
      return half(k.x + k.lean * s + Math.sin(t * 1.1 + n * 1.7 + s * 0.08) * u * 3.2 + Math.sin(s * 0.22 + n) * u * 1.4);
    };
    const wide = (s: number) => Math.max(1, half(k.w * 1.5 * (1 - (s / k.h) * 0.6) * (0.55 + 0.45 * Math.abs(Math.sin(s * 0.3 + n)))));
    c.fillStyle = k.col;
    for (let s = 0; s < k.h; s++) c.fillRect(at(s) - wide(s) / 2, k.y - s - 1, wide(s), 1);
    if (!highlight) return;
    c.fillStyle = k.lite;
    for (let s = 2; s < k.h - 2; s++) if (s % 6 < 4) c.fillRect(at(s) - wide(s) / 2, k.y - s - 1, 0.5, 1);
  });
};

/** The bell glows and breathes; it swings a hair, as if a current still rang it. */
const paintBell = (c: Ctx, t: number) => {
  // the glow swells each time the bell reaches the end of its swing
  const pulse = 0.6 + 0.4 * Math.abs(Math.sin(t * 0.9));
  c.globalAlpha = pulse;
  c.drawImage(seaGlowLayer(), BELL.x - 32, BELL.y - 20);
  c.globalAlpha = (pulse - 0.6) * 0.3;
  c.fillStyle = '#9ff8e4';
  c.fillRect(BELL.x - 13, BELL.y - 1, 26, 40);
  c.globalAlpha = 1;
  const sway = half(Math.sin(t * 0.9) * 1);
  c.drawImage(bellLayer(), BELL.x - 15 + sway, BELL.y - 3);
  // a wink of light on the bell's shoulder
  if (pulse > 0.85) {
    c.fillStyle = '#f2fffb';
    c.fillRect(BELL.x - 4.5 + sway, BELL.y + 6, 1, 2);
    c.fillRect(BELL.x - 5 + sway, BELL.y + 6.5, 2, 1);
  }
};

const shaftCv: (HTMLCanvasElement | undefined)[] = [];
/** One light shaft, baked: a bright core inside a fainter, wider band, thinning smoothly to nothing at its foot. */
const shaftLayer = (i: number, w: number, len: number): HTMLCanvasElement => {
  const hit = shaftCv[i];
  if (hit) return hit;
  const W = Math.ceil(w + len * SLOPE + 22);
  const [cv, c] = canvasOf(W, len);
  c.fillStyle = '#9fe6df';
  for (let y = 0; y < len; y++) {
    const k = y / len;
    const fade = Math.pow(1 - k, 1.3);
    const x0 = half(W - w - 8 - y * SLOPE - k * 3);
    const ww = Math.round(w + k * 6);
    c.globalAlpha = fade * 0.4;
    c.fillRect(x0 - 4 - half(k * 3), y, ww + 8 + half(k * 3) * 2, 1);
    c.globalAlpha = fade * 0.6;
    c.fillRect(x0, y, ww, 1);
  }
  shaftCv[i] = cv;
  return cv;
};
const SLOPE = 0.32;

const paintShafts = (c: Ctx, t: number) => {
  // each shaft brightens and fades on its own slow beat (6 to 9 seconds), never quite going out
  SHAFTS.forEach(([x, w, len, a0], i) => {
    c.globalAlpha = a0 * (1.1 + 0.5 * Math.sin((t * 6.283) / (6 + (i % 4)) + i * 1.7));
    const cv = shaftLayer(i, w, len);
    c.drawImage(cv, x - (cv.width - w - 8), SURFACE);
  });
  // glints running along the surface line
  c.globalAlpha = 0.7;
  c.fillStyle = '#c4f0e8';
  for (let i = 0; i < 9; i++) {
    const x = (hash(i, 501) * VW + t * (6 + i)) % VW;
    c.fillRect(half(x), SURFACE - 3, 5 + (i % 3) * 3, 1);
  }
  c.globalAlpha = 1;
};

const bubble = (c: Ctx, x: number, y: number, r: number) => {
  const px = half(x);
  const py = half(y);
  c.fillRect(px - r + 0.5, py - r, r * 2 - 1, 0.5);
  c.fillRect(px - r + 0.5, py + r - 0.5, r * 2 - 1, 0.5);
  c.fillRect(px - r, py - r + 0.5, 0.5, r * 2 - 1);
  c.fillRect(px + r - 0.5, py - r + 0.5, 0.5, r * 2 - 1);
  c.fillRect(px - r + 1, py - r + 1, 0.5, 0.5);
};

const VENTS: readonly (readonly [number, number, number])[] = [[150, 548, 150], [262, 508, 120], [10, 536, 170], [228, 520, 200]];
const FAR_SCHOOLS: readonly (readonly [number, number, number, number])[] = [[0, 262, 4.2, 1], [1, 352, 3.4, -1]];
const SCHOOL: readonly (readonly [number, number])[] = [[0, 0], [11, -4], [13, 4], [24, -1], [33, 5]];

const fish = (c: Ctx, x: number, y: number, dir: number, s: number, body: string, belly: string) => {
  const fx = half(x);
  const fy = half(y);
  c.fillStyle = body;
  c.fillRect(fx - 3 * s, fy - s, 6 * s, 2 * s);
  c.fillRect(fx - 2 * s, fy - 1.5 * s, 4 * s, 3 * s);
  c.fillRect(fx - dir * 5 * s - (dir > 0 ? 0 : -s) - s, fy - 1.5 * s, 2 * s, 3 * s);
  c.fillStyle = belly;
  c.fillRect(fx - 2 * s, fy + 0.5 * s, 4 * s, s);
  c.fillStyle = '#0f3f4c';
  c.fillRect(fx + dir * 2 * s - 0.25, fy - s * 0.5, 0.5, 0.5);
};

const paintDrift = (c: Ctx, t: number) => {
  // bubbles climbing from the sand
  c.fillStyle = '#b4ece6';
  VENTS.forEach(([vx, vy, rise], v) => {
    for (let i = 0; i < 4; i++) {
      const life = (t * (0.11 + v * 0.013) + i / 4 + v * 0.37) % 1;
      c.globalAlpha = 0.55 * Math.min(1, (1 - life) * 3) * Math.min(1, life * 8);
      bubble(c, vx + Math.sin(t * 1.4 + i * 2.3 + v) * (2 + life * 5) + i * 3, vy - life * rise, i % 2 ? 1.5 : 1);
    }
  });
  // motes of living light, glowing and going out
  for (let i = 0; i < 20; i++) {
    const a = Math.max(0, Math.sin(t * (0.5 + hash(i, 601) * 0.9) + i * 1.9));
    if (a < 0.05) continue;
    const x = half((hash(i, 603) * VW + Math.sin(t * 0.3 + i) * 6 + t * 1.5) % VW);
    const y = half(70 + ((hash(i, 605) * 520 - t * (1 + hash(i, 607) * 2)) % 520 + 520) % 520);
    c.fillStyle = '#8ff6e0';
    c.globalAlpha = a * 0.16;
    c.fillRect(x - 1, y - 0.5, 2.5, 1.5);
    c.fillRect(x - 0.5, y - 1, 1.5, 2.5);
    c.globalAlpha = a * 0.6;
    c.fillRect(x, y, 0.5, 0.5);
  }
  // the city's lights breathe, each on its own beat
  c.fillStyle = '#6eebe1';
  LIGHTS.forEach(([x, y], i) => {
    const a = 0.5 + 0.5 * Math.sin(t * (1.1 + (i % 5) * 0.23) + i * 2.3);
    // a soft round dot: a faint wide halo, a cross, a bright heart
    c.globalAlpha = a * 0.1;
    c.fillRect(x - 3.5, y - 1.5, 7, 3);
    c.fillRect(x - 1.5, y - 3.5, 3, 7);
    c.fillRect(x - 2.5, y - 2.5, 5, 5);
    c.globalAlpha = a * 0.3;
    c.fillRect(x - 1.5, y - 0.5, 3, 1);
    c.fillRect(x - 0.5, y - 1.5, 1, 3);
    c.globalAlpha = 0.45 + a * 0.55;
    c.fillRect(x - 0.5, y - 0.5, 1, 1);
  });
  c.globalAlpha = 1;
  // fish: small, the colour of the water, low between the ruins and far off in the dark
  const lane = (i: number, y: number, speed: number, dir: number, s: number, body: string, belly: string) => {
    const span = VW + 60;
    const p = ((hash(i, 701) * span + t * speed) % span + span) % span;
    fish(c, dir > 0 ? p - 30 : VW + 30 - p, y + Math.sin(t * 0.8 + i) * 2, dir, s, body, belly);
  };
  lane(0, 496, 6, -1, 1.5, '#7f9a94', '#b9cdb8');
  const span = VW + 90;
  const lead = ((t * 9) % span) - 45;
  SCHOOL.forEach(([dx, dy], n) => fish(c, lead - dx + Math.sin(t * 1.3 + n) * 1.5, 506 + dy + Math.sin(t * 1.1 + n * 1.9) * 1.5, 1, 1, '#4f9aa2', '#a3d8cc'));
  lane(1, 474, 5, -1, 0.5, '#3f8f9a', '#5aa6ae');
  lane(2, 477, 5, -1, 0.5, '#3f8f9a', '#5aa6ae');
  lane(3, 470, 5.2, -1, 0.5, '#3f8f9a', '#5aa6ae');
  lane(4, 196, 3, 1, 0.5, '#175868', '#175868');
  lane(5, 201, 3.1, 1, 0.5, '#175868', '#175868');
  lane(6, 128, 2.6, -1, 0.5, '#185a6a', '#185a6a');
  // two far schools crossing behind the flight, barely darker than the water
  for (const [n, y, speed, dir] of FAR_SCHOOLS) {
    const w = VW + 80;
    const p = ((hash(n, 711) * w + t * speed) % w + w) % w;
    const lx = dir > 0 ? p - 40 : VW + 40 - p;
    SCHOOL.slice(0, 4).forEach(([dx, dy], q) => fish(c, lx - dir * dx * 0.7, y + dy * 0.8 + Math.sin(t * 0.9 + q * 1.7 + n), dir, 0.5, '#16505f', '#16505f'));
  }
};

const paintLanternLight = (c: Ctx, t: number) => {
  const f = 0.85 + 0.1 * Math.sin(t * 9) + 0.05 * Math.sin(t * 23 + 1);
  const { x, y } = LANTERN;
  c.globalAlpha = f;
  c.drawImage(haloLayer(), x - 32, y - 40);
  c.globalAlpha = 1;
  const tall = half(3.5 + f * 2.5);
  B(c, x - 1.5, y - 3.5 - tall, 3, tall, '#ff9a3c');
  B(c, x - 1, y - 4.5 - tall, 2, 1.5, '#ff9a3c');
  B(c, x - 1, y - 3 - tall + 1, 2, tall - 1.5, '#ffe08a');
  B(c, x - 0.5, y - 5, 1, 1.5, '#fffbe6');
  B(c, x - 0.5, y - 5.5 - tall, 1, 1.5, '#ffc45a');
};

let jellyGlowCv: HTMLCanvasElement | undefined;
/** The jellyfish's light: three flat rounded steps. */
const jellyGlow = (): HTMLCanvasElement => {
  if (jellyGlowCv) return jellyGlowCv;
  const [cv, c] = canvasOf(44, 44);
  c.globalAlpha = 0.1;
  disc(c, 22, 22, 21, 21, '#5fe6d2', 1);
  disc(c, 22, 22, 15, 15, '#5fe6d2', 1);
  c.globalAlpha = 0.14;
  disc(c, 22, 22, 10, 10, '#9ff8e4', 1);
  jellyGlowCv = cv;
  return cv;
};

/** A lantern jellyfish keeps the courier company, pulsing beside the perch. */
const paintJelly = (c: Ctx, t: number) => {
  const beat = Math.sin(t * 2.2);
  const x = Math.round(96 + Math.sin(t * 0.5) * 3);
  const y = Math.round(428 + Math.sin(t * 0.8) * 3 - Math.max(0, beat));
  c.globalAlpha = 0.75 + 0.25 * beat;
  c.drawImage(jellyGlow(), x - 22, y - 24);
  c.globalAlpha = 1;
  const rx = beat > 0 ? 7 : 8;
  const ry = beat > 0 ? 8 : 7;
  // the bell of the jellyfish: a bright dome, darker at its rim
  for (let yy = -ry; yy < 0; yy++) {
    const d = (Math.abs(yy) - 0.5) / ry;
    const hw = Math.round(rx * Math.sqrt(1 - d * d));
    c.fillStyle = '#1f8f94';
    c.fillRect(x - hw - 1, y + yy - 1, hw * 2 + 2, 2);
  }
  for (let yy = -ry; yy < 0; yy++) {
    const d = (Math.abs(yy) - 0.5) / ry;
    const hw = Math.round(rx * Math.sqrt(1 - d * d));
    c.fillStyle = '#5fe6d2';
    c.fillRect(x - hw, y + yy, hw * 2, 1);
    c.fillStyle = '#b8fff0';
    if (hw > 3) c.fillRect(x - hw + 2, y + yy, Math.round(hw * 0.7), 1);
  }
  c.fillStyle = '#effffb';
  c.fillRect(x - 4, y - ry + 2, 3, 2);
  c.fillStyle = '#2fb3aa';
  c.fillRect(x - rx, y - 1, rx * 2, 1);
  c.fillRect(x - rx - 1, y, rx * 2 + 2, 1);
  // trailing arms
  for (let k = 0; k < 4; k++) {
    const bx = x - rx + 2 + k * ((rx * 2 - 5) / 3);
    const n = 12 - (k % 2) * 4;
    for (let s = 0; s < n; s += 2) {
      c.fillStyle = s < 6 ? '#5fe6d2' : '#2fb3aa';
      c.globalAlpha = 1 - s / 16;
      c.fillRect(Math.round(bx + Math.sin(t * 3 + k * 1.4 + s * 0.5) * (0.4 + s * 0.12)), y + 1 + s, 1, 2);
    }
  }
  c.globalAlpha = 1;
};

/** The red postmark struck on a shut pigeonhole: a double ring, a little pigeon, three wavy cancelling lines. */
const postmark = (c: Ctx, cx: number, cy: number, s: number) => {
  const red = '#e2452a';
  const dark = '#8f2414';
  ring(c, cx + 0.5, cy + 0.5, 10 * s, 1.5, '#0c2630', 0.5);
  ring(c, cx, cy, 10 * s, 1.5, red, 0.5);
  ring(c, cx, cy, 7 * s, 0.5, red, 0.5);
  if (s > 1.15) return;
  B(c, cx - 3, cy - 1, 6, 3, red);
  B(c, cx + 1, cy - 3, 3, 3, red);
  B(c, cx + 4, cy - 2, 1.5, 1, red);
  B(c, cx - 5, cy - 2, 3, 1.5, red);
  B(c, cx - 1, cy + 2, 0.5, 2, red);
  B(c, cx + 1, cy + 2, 0.5, 2, red);
  B(c, cx + 2.5, cy - 2.5, 0.5, 0.5, '#f6ecd4');
  B(c, cx - 2, cy, 3, 0.5, dark);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * 6.283 + 0.3;
    B(c, cx + Math.cos(a) * 8.5 - 0.5, cy + Math.sin(a) * 8.5 - 0.5, 1, 1, red);
  }
  for (let j = 0; j < 3; j++) {
    for (let i = 0; i < 9; i++) B(c, cx + 11.5 + i, cy - 4 + j * 4 + (Math.floor(i / 2) % 2 ? 0.5 : -0.5), 1, 1, red);
  }
};

export const scene: Scene = {
  id: 'atlantis',
  back: (c, t) => {
    c.drawImage(backLayer(), 0, 0);
    paintShafts(c, t);
    paintBell(c, t);
    paintKelp(c, KELP, t, true);
    paintDrift(c, t);
    paintLanternLight(c, t);
    paintJelly(c, t);
  },
  hole: (c, i, open, since, t) => {
    const x = OPEN.x;
    const y = holeTop(i);
    const k = Math.min(1, Math.max(0, since / 0.2));
    const shut = open ? 1 - k : k;
    if (shut < 1) {
      c.drawImage(glowLayer(i), x, y);
    }
    if (shut > 0) {
      // the two bronze leaves swing in from the jambs (seen flat: each leaf widens toward the middle)
      const e = 1 - (1 - shut) * (1 - shut);
      const lw = half((OPEN.w / 2) * e);
      const sh = shutLayer();
      if (lw > 0) {
        c.drawImage(sh, 0, 0, OPEN.w / 2, OPEN.h, x, y, lw, OPEN.h);
        c.drawImage(sh, OPEN.w / 2, 0, OPEN.w / 2, OPEN.h, x + OPEN.w - lw, y, lw, OPEN.h);
      }
    }
    if (!open && since > 0.14) {
      // the postmark comes down hard and settles
      const p = Math.min(1, (since - 0.14) / 0.12);
      postmark(c, x + 19, y + 23, 1 + (1 - p) * 0.5);
    }
  },
  front: (c, t) => {
    paintKelp(c, FRONT_KELP, t * 0.8 + 3, false);
    c.drawImage(frontLayer(), 0, 0);
  },
  courier: (c, x, y, pose, t) => paintCourier(c, x, y, pose, t),
};
