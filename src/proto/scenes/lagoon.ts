// The rescue screen under the Venetian lagoon, about 1500, drawn in code to match refs/locked/scene_lagoon.png.
// Everything that does not move is baked once into offscreen canvases; each frame then paints one picture
// and a little life on top: light shafts, the bell, kelp, bubbles, fish, motes, the lantern, the lamps.
import { canvasOf, hash } from '../art/base';
import type { Ctx } from '../art/base';
import { SURFACE, paintPalaces, paintWater } from './lagoonBack';
import { LANTERN, paintBed, paintBedThings, paintGondola } from './lagoonBed';
import { paintCourier } from './lagoonCourier';
import { B, arch, disc, outlined, poly, ring, stroke } from './lagoonKit';
import { BELL, OPEN, coral, paintTower, paintTowerBase, paintTowerGrowth } from './lagoonTower';
import { VH, VW, holeTop } from './types';
import type { Scene } from './types';
import { wakerOf } from './wake';
import { wake } from './lagoonWake';

const half = (v: number) => Math.round(v * 2) / 2;

/* ---------- baked layers ---------- */

let backCv: HTMLCanvasElement | undefined;
const backLayer = (): HTMLCanvasElement => {
  if (backCv) return backCv;
  const [cv, c] = canvasOf(VW, VH);
  paintWater(c);
  paintPalaces(c);
  paintBed(c);
  c.drawImage(outlined(VW, VH, '#182226', paintGondola), 0, 0);
  paintTowerBase(c);
  paintTower(c);
  paintTowerGrowth(c);
  paintBedThings(c);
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
/** The inside of open pigeonhole i: the sorting rack on the back wall under a hanging oil lamp, and that room's own clutter. */
const glowLayer = (i: number): HTMLCanvasElement => {
  const hit = glowCv[i];
  if (hit) return hit;
  const [cv, c] = canvasOf(OPEN.w, OPEN.h);
  const lx = 30;
  const ly = 12;
  const wood = '#3a2a28';
  const woodLite = '#6a4a34';
  // the rack of pigeonholes on the back wall; the letters in it are dim, well below the flying letter's cream
  B(c, 14, 16, 30, 20, wood);
  for (let j = 0; j < 3; j++) for (let n = 0; n < 5; n++) {
    const x = 15 + n * 5.8;
    const y = 17 + j * 6.3;
    B(c, x, y, 4.8, 5.3, '#1d1620');
    const r = hash(n + i * 7, j + 300 + i * 13);
    if (r < 0.5) {
      const up = r < 0.2 ? -1 : 0;
      B(c, x + 0.5, y + 2.5 + up, 3.5, 2.5, '#7d6648');
      B(c, x + 0.5, y + 2.5 + up, 3.5, 0.5, '#a38a62');
      if (r < 0.28) B(c, x + 2, y + 3.5, 1, 1, '#8f2e1c');
    } else if (r > 0.9) {
      B(c, x + 1, y + 1.5, 2.5, 3.5, '#5a4636');
      B(c, x + 1, y + 1.5, 2.5, 0.5, '#7d6648');
    }
  }
  B(c, 14, 16, 30, 1, woodLite);
  // warm light pooling from the lamp, in many close steps so it reads as glow and not as rings
  for (let r = 21; r >= 3; r -= 1.5) {
    c.globalAlpha = 0.036;
    disc(c, lx, ly + 2, r, r * 0.9, r > 13 ? '#f0a850' : '#ffb347', 0.5);
  }
  c.globalAlpha = 1;
  // the floor inside, lit along its edge
  B(c, 0, 36.5, OPEN.w, 3.5, wood);
  B(c, 8, 36.5, 36, 0.5, '#a8743a');
  B(c, 18, 36.5, 22, 0.5, '#e0a85a');
  // the lamp on its chain
  B(c, lx - 0.25, 0, 0.5, ly - 3, '#8a6a3a');
  B(c, lx - 2, ly - 3, 4, 1, '#d2a044');
  B(c, lx - 1.5, ly - 2, 3, 4, '#ffd98a');
  B(c, lx - 0.5, ly - 1.5, 1, 2.5, '#fff8dc');
  B(c, lx - 2.5, ly + 2, 5, 1, '#d2a044');
  B(c, lx - 1, ly + 3, 2, 1, '#8a6a3a');
  // each room keeps something of its own by the wall, all in dark warm tones
  const kind = i % 5;
  if (kind === 0) {
    // a tied mail sack
    disc(c, 8, 33, 4, 4, '#6b5236', 0.5);
    disc(c, 7, 32, 2.5, 2.5, '#84683f', 0.5);
    B(c, 7, 28, 2.5, 1.5, '#4b3826');
    B(c, 6.5, 26.5, 3.5, 1.5, '#84683f');
  } else if (kind === 1) {
    // a brass balance for weighing letters
    B(c, 8, 27, 0.5, 9.5, '#a8743a');
    B(c, 3.5, 28, 9.5, 0.5, '#d2a044');
    B(c, 3.5, 28.5, 0.5, 3, '#8a6a3a');
    B(c, 12.5, 28.5, 0.5, 4, '#8a6a3a');
    B(c, 2, 31.5, 3.5, 1, '#d2a044');
    B(c, 11, 32.5, 3.5, 1, '#d2a044');
    B(c, 6.5, 35.5, 3.5, 1, '#8a6a3a');
  } else if (kind === 2) {
    // an iron-bound strongbox
    B(c, 3, 30, 10, 6.5, '#4b3826');
    B(c, 3, 30, 10, 1.5, '#6b5236');
    B(c, 5, 30, 1, 6.5, '#2a2a30');
    B(c, 10, 30, 1, 6.5, '#2a2a30');
    B(c, 7.5, 32, 1.5, 1.5, '#d2a044');
  } else if (kind === 3) {
    // a stack of tied parcels
    B(c, 3, 32, 9, 4.5, '#6b5236');
    B(c, 4.5, 28.5, 6, 3.5, '#5a4636');
    B(c, 3, 32, 9, 0.5, '#84683f');
    B(c, 4.5, 28.5, 6, 0.5, '#84683f');
    B(c, 7, 28.5, 0.5, 8, '#2d1f1c');
  } else {
    // a wine flask in its straw, and a seal press
    disc(c, 6, 33, 3, 3.5, '#5d7a4c', 0.5);
    B(c, 5.5, 27.5, 1.5, 3, '#3d5a3c');
    B(c, 4, 33.5, 4.5, 3, '#84683f');
    B(c, 10.5, 33, 2.5, 3.5, '#4b3826');
    B(c, 11.25, 31, 1, 2, '#a8743a');
  }
  maskToArch(c);
  glowCv[i] = cv;
  return cv;
};

let shutCv: HTMLCanvasElement | undefined;
/** The pair of green Venetian shutters, closed: boards, iron strap hinges, ring pulls. */
const shutLayer = (): HTMLCanvasElement => {
  if (shutCv) return shutCv;
  const [cv, c] = canvasOf(OPEN.w, OPEN.h);
  const { w, h } = OPEN;
  B(c, 0, 0, w, h, '#2d6b58');
  for (let x = 0; x < w; x += 5.9) {
    B(c, x, 0, 1, h, '#3d8468');
    B(c, x + 1, 0, 0.5, h, '#357660');
    B(c, x + 5.4, 0, 0.5, h, '#1c4a42');
  }
  // the frame of each leaf and the gap where they meet
  B(c, 0, h - 2, w, 2, '#245848');
  B(c, 0, h - 2, w, 0.5, '#1c4a42');
  B(c, w / 2 - 1.5, 0, 1, h, '#3d8468');
  B(c, w / 2 - 0.5, 0, 1, h, '#0f2a2c');
  B(c, w / 2 + 0.5, 0, 0.5, h, '#1c4a42');
  B(c, 0, 0, 1, h, '#1c4a42');
  B(c, w - 1, 0, 1, h, '#1c4a42');
  // strap hinges of black iron, with nail heads
  for (const y of [16, 31]) {
    for (const side of [0, 1]) {
      const x = side ? w - 13 : 1;
      B(c, x, y, 12, 1.5, '#161b22');
      B(c, x, y, 12, 0.5, '#3b454e');
      B(c, side ? x - 1 : x + 12, y - 0.5, 1, 2.5, '#161b22');
      for (let i = 0; i < 3; i++) B(c, x + 2 + i * 4, y + 0.5, 0.5, 0.5, '#7b8790');
    }
  }
  ring(c, w / 2 - 4.5, 24, 1.5, 0.5, '#d2a044', 0.5);
  ring(c, w / 2 + 4.5, 24, 1.5, 0.5, '#d2a044', 0.5);
  // weather: lifted paint, a little weed
  for (let i = 0; i < 16; i++) B(c, hash(i, 401) * (w - 3), 4 + hash(i, 403) * (h - 8), 0.5, 1.5 + hash(i, 405) * 2, i % 3 ? '#1c4a42' : '#4d9478');
  B(c, 3, h - 3.5, 5, 1.5, '#5d7a4c');
  B(c, w - 11, h - 3, 4, 1, '#5d7a4c');
  // the shadow of the arch on the boards
  c.globalAlpha = 0.25;
  B(c, 0, 0, w, 3.5, '#0f2a2c');
  c.globalAlpha = 1;
  maskToArch(c);
  shutCv = cv;
  return cv;
};

let frontCv: HTMLCanvasElement | undefined;
/** The near silhouettes at the bottom corners: rock, fan coral, the ribs of a wreck. */
const frontLayer = (): HTMLCanvasElement => {
  if (frontCv) return frontCv;
  const [cv, c] = canvasOf(VW, VH);
  const ink = '#06101a';
  const face = '#0c1c2a';
  const edge = '#12283a';
  // left corner
  coral(c, 8, 590, 50, ink, ink, 31, 0.55, 4.5, 2.5);
  coral(c, 46, 608, 34, ink, ink, 32, 0.6, 4.5, 2.5);
  coral(c, 88, 622, 34, ink, ink, 33, 0.7, 4.5, 2.5);
  poly(c, [[0, 578], [8, 580], [20, 590], [36, 598], [52, 604], [70, 611], [92, 619], [112, 630], [124, 640], [0, 640]], ink);
  poly(c, [[0, 598], [18, 602], [34, 612], [20, 622], [0, 616]], face);
  poly(c, [[44, 614], [66, 618], [84, 630], [62, 636], [48, 628]], face);
  poly(c, [[0, 628], [22, 626], [40, 636], [30, 640], [0, 640]], edge);
  stroke(c, 20, 590.5, 36, 598.5, 1, edge, 0.5);
  stroke(c, 52, 604.5, 70, 611.5, 1, edge, 0.5);
  // right corner: wreck timbers crossing, rock, fan coral
  stroke(c, 236, 632, 300, 598, 4, ink, 0.5);
  stroke(c, 256, 640, 268, 596, 3, ink, 0.5);
  stroke(c, 280, 640, 296, 590, 3, ink, 0.5);
  stroke(c, 244, 612, 310, 620, 3, ink, 0.5);
  B(c, 266, 592, 5, 3, ink);
  B(c, 293, 586, 5, 3, ink);
  coral(c, 338, 580, 62, ink, ink, 34, 0.5, 4.5, 2.5);
  coral(c, 356, 566, 40, ink, ink, 35, 0.6, 4.5, 2.5);
  poly(c, [[226, 640], [240, 630], [262, 624], [288, 616], [310, 606], [328, 592], [344, 576], [360, 564], [360, 640]], ink);
  poly(c, [[300, 624], [326, 606], [344, 612], [336, 630], [308, 636]], face);
  poly(c, [[340, 590], [360, 580], [360, 606], [348, 606]], face);
  poly(c, [[250, 640], [270, 630], [296, 634], [300, 640]], edge);
  stroke(c, 310, 606.5, 328, 592.5, 1, edge, 0.5);
  stroke(c, 238, 630.5, 298, 598, 0.5, edge, 0.5);
  frontCv = cv;
  return cv;
};

/* ---------- life ---------- */

type Kelp = { x: number; y: number; h: number; w: number; lean: number; col: string; lite: string };
const TEAL = { col: '#2b7364', lite: '#4d9c82' };
const GREEN = { col: '#456f38', lite: '#73a052' };
const KELP: readonly Kelp[] = [
  { x: 297, y: 75, h: 24, w: 3.5, lean: -0.05, ...TEAL },
  { x: 301, y: 75, h: 17, w: 3, lean: 0.1, ...TEAL },
  { x: 286, y: 145, h: 32, w: 4, lean: -0.04, ...TEAL },
  { x: 290, y: 145, h: 23, w: 3.5, lean: 0.08, ...TEAL },
  { x: 355, y: 146, h: 38, w: 4, lean: -0.06, ...GREEN },
  { x: 358, y: 146, h: 27, w: 3.5, lean: 0.02, ...GREEN },
  { x: 295, y: 507, h: 38, w: 4, lean: 0.04, ...TEAL },
  { x: 299, y: 507, h: 26, w: 3.5, lean: 0.12, ...TEAL },
  { x: 343, y: 507, h: 34, w: 4, lean: -0.05, ...GREEN },
  { x: 349, y: 507, h: 60, w: 4.5, lean: -0.03, ...GREEN },
  { x: 354, y: 507, h: 46, w: 4, lean: 0.04, ...GREEN },
  { x: 358, y: 507, h: 68, w: 4.5, lean: -0.02, ...GREEN },
  { x: 184, y: 578, h: 18, w: 3, lean: 0.05, ...TEAL },
  { x: 188, y: 578, h: 12, w: 2.5, lean: -0.1, ...TEAL },
];
const FRONT_KELP: readonly Kelp[] = [
  { x: 28, y: 600, h: 40, w: 5, lean: 0.06, col: '#06101a', lite: '#06101a' },
  { x: 66, y: 612, h: 34, w: 4.5, lean: -0.05, col: '#06101a', lite: '#06101a' },
  { x: 318, y: 606, h: 46, w: 5, lean: -0.08, col: '#06101a', lite: '#06101a' },
  { x: 350, y: 580, h: 44, w: 4.5, lean: -0.1, col: '#06101a', lite: '#06101a' },
];

const paintKelp = (c: Ctx, list: readonly Kelp[], t: number, highlight: boolean) => {
  list.forEach((k, n) => {
    const at = (s: number) => {
      const u = s / k.h;
      return half(k.x + k.lean * s + Math.sin(t * 1.1 + n * 1.7 + s * 0.08) * u * 3.2 + Math.sin(s * 0.22 + n) * u * 1.4);
    };
    const wide = (s: number) => Math.max(1, half(k.w * (1 - (s / k.h) * 0.65) * (0.8 + 0.2 * Math.sin(s * 0.5 + n))));
    c.fillStyle = k.col;
    for (let s = 0; s < k.h; s++) c.fillRect(at(s) - wide(s) / 2, k.y - s - 1, wide(s), 1);
    if (!highlight) return;
    c.fillStyle = k.lite;
    for (let s = 2; s < k.h - 2; s++) if (s % 6 < 4) c.fillRect(at(s) - wide(s) / 2, k.y - s - 1, 0.5, 1);
  });
};

const paintBell = (c: Ctx, t: number) => {
  const sway = Math.sin(t * 0.9) * 2.4;
  const { x, y } = BELL;
  const bronze = '#b08a45';
  const lite = '#dcbc6c';
  const dark = '#7a5a2a';
  const at = (d: number) => half(x + (sway * d) / 20);
  B(c, at(0) - 1.5, y - 1, 3, 3, dark);
  B(c, at(2) - 3, y + 2, 6, 1.5, bronze);
  for (let d = 3.5; d < 19; d += 0.5) {
    const k = (d - 3.5) / 15.5;
    const hw = half(4 + 5 * Math.pow(k, 0.55) + (k > 0.85 ? (k - 0.85) * 14 : 0));
    const cx = at(d);
    c.fillStyle = bronze;
    c.fillRect(cx - hw, y + d, hw * 2, 0.5);
    c.fillStyle = lite;
    c.fillRect(cx - hw + 1.5, y + d, 1.5, 0.5);
    c.fillStyle = dark;
    c.fillRect(cx + hw - 2.5, y + d, 2.5, 0.5);
  }
  B(c, at(8) - 7, y + 8, 14, 0.5, dark);
  B(c, at(16.5) - 9.5, y + 16.5, 19, 0.5, dark);
  B(c, at(19) - 10.5, y + 19, 21, 1, dark);
  B(c, at(19) - 10.5, y + 18.5, 4, 0.5, lite);
  const clap = half(x + (sway * 22) / 12);
  B(c, clap - 1.5, y + 20, 3, 3, dark);
  B(c, clap - 1.5, y + 20, 1, 1, bronze);
};

const paintShafts = (c: Ctx, t: number) => {
  // two wandering shafts of light, breathing in and out
  for (let i = 0; i < 2; i++) {
    const x = 150 + i * 62 + Math.sin(t * 0.21 + i * 2) * 14;
    const len = 250 + i * 40;
    const a = 0.02 + 0.015 * Math.sin(t * 0.6 + i * 2.4);
    const w = 16 + i * 8;
    c.fillStyle = '#b4f0e6';
    // five slices, each fainter than the one above, so the shaft dies away
    for (let j = 0; j < 5; j++) {
      const y0 = (len * j) / 5;
      const y1 = (len * (j + 1)) / 5;
      c.globalAlpha = a * (1 - j / 5);
      c.beginPath();
      c.moveTo(half(x - y0 * 0.3), SURFACE + y0);
      c.lineTo(half(x + w - y0 * 0.3), SURFACE + y0);
      c.lineTo(half(x + w - y1 * 0.3), SURFACE + y1);
      c.lineTo(half(x - y1 * 0.3), SURFACE + y1);
      c.fill();
    }
  }
  // glints running along the surface line
  c.globalAlpha = 0.7;
  c.fillStyle = '#b9ece4';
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

const VENTS: readonly (readonly [number, number, number])[] = [[150, 556, 150], [262, 500, 120], [10, 536, 170], [232, 520, 200]];

const paintDrift = (c: Ctx, t: number) => {
  // bubbles climbing from the silt
  c.fillStyle = '#a9e6e2';
  VENTS.forEach(([vx, vy, rise], v) => {
    for (let i = 0; i < 4; i++) {
      const life = (t * (0.11 + v * 0.013) + i / 4 + v * 0.37) % 1;
      c.globalAlpha = 0.55 * Math.min(1, (1 - life) * 3) * Math.min(1, life * 8);
      bubble(c, vx + Math.sin(t * 1.4 + i * 2.3 + v) * (2 + life * 5) + i * 3, vy - life * rise, i % 2 ? 1.5 : 1);
    }
  });
  // motes of plankton, glowing and going out
  for (let i = 0; i < 18; i++) {
    const a = Math.max(0, Math.sin(t * (0.5 + hash(i, 601) * 0.9) + i * 1.9));
    if (a < 0.05) continue;
    const x = half((hash(i, 603) * VW + Math.sin(t * 0.3 + i) * 6 + t * 1.5) % VW);
    const y = half(70 + ((hash(i, 605) * 520 - t * (1 + hash(i, 607) * 2)) % 520 + 520) % 520);
    c.fillStyle = '#9ff2e2';
    c.globalAlpha = a * 0.28;
    c.fillRect(x - 1, y, 3, 1);
    c.fillRect(x, y - 1, 1, 3);
    c.globalAlpha = a * 0.9;
    c.fillRect(x, y, 1, 1);
  }
  c.globalAlpha = 1;
  // fish: small, the colour of the water, low between the palaces
  const fish = (x: number, y: number, dir: number, s: number, body: string, belly: string) => {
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
  const lane = (i: number, y: number, speed: number, dir: number, s: number, body: string, belly: string) => {
    const span = VW + 60;
    const p = ((hash(i, 701) * span + t * speed) % span + span) % span;
    const x = dir > 0 ? p - 30 : VW + 30 - p;
    fish(x, y + Math.sin(t * 0.8 + i) * 2, dir, s, body, belly);
  };
  lane(0, 484, 6, -1, 1.5, '#6f8a80', '#a9bfa6');
  // a school keeping formation low over the silt, below where the letters fly
  const span = VW + 90;
  const lead = ((t * 9) % span) - 45;
  SCHOOL.forEach(([dx, dy], n) => fish(lead - dx + Math.sin(t * 1.3 + n) * 1.5, 499 + dy + Math.sin(t * 1.1 + n * 1.9) * 1.5, 1, 1, '#4f8f93', '#a3cfc0'));
  lane(1, 474, 5, -1, 0.5, '#3f8f9a', '#5aa6ae');
  lane(2, 477, 5, -1, 0.5, '#3f8f9a', '#5aa6ae');
  lane(3, 470, 5.2, -1, 0.5, '#3f8f9a', '#5aa6ae');
  lane(4, 196, 3, 1, 0.5, '#185a69', '#185a69');
  lane(5, 201, 3.1, 1, 0.5, '#185a69', '#185a69');
};

const SCHOOL: readonly (readonly [number, number])[] = [[0, 0], [11, -4], [13, 4], [24, -1], [33, 5]];

let haloCv: HTMLCanvasElement | undefined;
/** The lantern's bloom: gold at the flame, going green-gold as it thins into the water. */
const haloLayer = (): HTMLCanvasElement => {
  if (haloCv) return haloCv;
  const [cv, c] = canvasOf(64, 64);
  for (let r = 31; r >= 4; r -= 1.5) {
    c.globalAlpha = 0.02;
    disc(c, 32, 32, r, r, r > 20 ? '#bfe89a' : r > 12 ? '#e6e08a' : '#ffd27a', 0.5);
  }
  c.globalAlpha = 1;
  haloCv = cv;
  return cv;
};

/** The moon hand of the clock creeps round the dial, a tick a second. */
const paintClockHand = (c: Ctx, t: number) => {
  const a = (Math.floor(t) / 40) * Math.PI * 2 + 0.5;
  const cx = 319.5;
  const cy = 432;
  stroke(c, cx, cy, cx + Math.cos(a) * 9, cy + Math.sin(a) * 9, 0.5, '#d9dde0', 0.5);
  B(c, cx + Math.cos(a) * 10 - 1, cy + Math.sin(a) * 10 - 1, 2, 2, '#f1f4f2');
  B(c, cx - 1, cy - 1, 2, 2, '#e2ae45');
};

const paintLanternLight = (c: Ctx, t: number) => {
  const f = 0.85 + 0.1 * Math.sin(t * 9) + 0.05 * Math.sin(t * 23 + 1);
  const { x, y } = LANTERN;
  c.globalAlpha = f;
  c.drawImage(haloLayer(), x - 32, y - 42);
  c.globalAlpha = 1;
  const tall = half(4 + f * 2.5);
  B(c, x - 2, y - 5 - tall, 4, tall, '#ff9a3c');
  B(c, x - 1.5, y - 6 - tall, 3, 2, '#ff9a3c');
  B(c, x - 1, y - 4.5 - tall + 1, 2, tall - 1, '#ffe08a');
  B(c, x - 0.5, y - 6.5, 1, 2, '#fffbe6');
  B(c, x - 0.5, y - 7 - tall, 1, 1.5, '#ffc45a');
};

/** The red postmark struck on a shut pigeonhole: a double ring, a little pigeon, three wavy cancelling lines. */
const postmark = (c: Ctx, cx: number, cy: number, s: number) => {
  const red = '#d23a1e';
  const dark = '#8f2414';
  ring(c, cx + 0.5, cy + 0.5, 10 * s, 1.5, '#0f2a2c', 0.5);
  ring(c, cx, cy, 10 * s, 1.5, red, 0.5);
  ring(c, cx, cy, 7 * s, 0.5, red, 0.5);
  if (s > 1.15) return;
  // the pigeon in the middle
  B(c, cx - 3, cy - 1, 6, 3, red);
  B(c, cx + 1, cy - 3, 3, 3, red);
  B(c, cx + 4, cy - 2, 1.5, 1, red);
  B(c, cx - 5, cy - 2, 3, 1.5, red);
  B(c, cx - 1, cy + 2, 0.5, 2, red);
  B(c, cx + 1, cy + 2, 0.5, 2, red);
  B(c, cx + 2.5, cy - 2.5, 0.5, 0.5, '#f6ecd4');
  B(c, cx - 2, cy, 3, 0.5, dark);
  // dots around the ring, standing in for the name of the office
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * 6.283 + 0.3;
    B(c, cx + Math.cos(a) * 8.5 - 0.5, cy + Math.sin(a) * 8.5 - 0.5, 1, 1, red);
  }
  // cancelling waves running off to the right
  for (let j = 0; j < 3; j++) {
    for (let i = 0; i < 9; i++) B(c, cx + 11.5 + i, cy - 4 + j * 4 + (Math.floor(i / 2) % 2 ? 0.5 : -0.5), 1, 1, red);
  }
};

const waker = wakerOf(wake);
export const scene: Scene = {
  id: 'lagoon',
  back: (c, t, community) => {
    // THE LIVING POSTCARD: what the day's shared letters add (./lagoonWake.ts); at level 0 the back as it is
    waker.back(c, backLayer(), community, t);
    waker.live(c, community, t);
    paintShafts(c, t);
    paintBell(c, t);
    paintClockHand(c, t);
    paintKelp(c, KELP, t, true);
    paintDrift(c, t);
    paintLanternLight(c, t);
  },
  hole: (c, i, open, since, t) => {
    const x = OPEN.x;
    const y = holeTop(i);
    const k = Math.min(1, Math.max(0, since / 0.2));
    const shut = open ? 1 - k : k;
    if (shut < 1) {
      // open: the lamp inside burns, each one flickering on its own beat
      c.globalAlpha = 0.8 + 0.14 * Math.sin(t * 7 + i * 2.1) + 0.06 * Math.sin(t * 17 + i);
      c.drawImage(glowLayer(i), x, y);
      c.globalAlpha = 1;
    }
    if (shut > 0) {
      // the two leaves swing in from the jambs (seen flat: each leaf widens toward the middle)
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
