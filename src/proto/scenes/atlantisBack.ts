// Atlantis, everything behind the tower: the water, the drowned city as pale flat layers (a great temple, a small
// temple, a round tholos, a hall and the stepped citadel), the white sand and what lies on it (a galley wreck, a
// trident, the colossal head of the sea god, scallop shells, column drums), and the broken column the courier stands on.
// Reference: refs/locked/scene_atlantis.png. Strictly flat: every layer is an elevation.
import { canvasOf, hash } from '../art/base';
import type { Ctx } from '../art/base';
import { B, arch, disc, dome, poly, ring, scallop, stroke } from './atlantisKit';
import type { P } from './atlantisKit';
import { GROUND, VH, VW } from './types';

export const SURFACE = 40;
export const LANTERN = { x: 28, y: 468 };
/** Points of living light on the drowned city: [x, y]. */
export const LIGHTS: readonly P[] = [
  [89, 296], [116, 313], [272, 187], [262, 203], [250, 225], [238, 247], [226, 267], [206, 264], [181, 339], [44, 250],
  [236, 310], [124, 470], [308, 446], [60, 392], [154, 420], [222, 443], [28, 292], [338, 478], [19, 394], [246, 427],
];

/** Light shafts leaning down from the surface: [x at the surface, width, length, strength]. They are painted live, from baked sprites. */
export const SHAFTS: readonly (readonly [number, number, number, number])[] = [
  // three broad shafts from the top centre, as the locked scene has them, and three thin ones between
  [108, 48, 380, 0.15], [150, 7, 250, 0.12], [186, 36, 350, 0.165], [236, 7, 230, 0.12], [262, 42, 340, 0.14], [304, 9, 190, 0.08],
];

const BANDS: readonly (readonly [number, string])[] = [
  [SURFACE, '#24747f'], [64, '#206d7a'], [120, '#1f6877'], [190, '#1e6474'], [270, '#1e6072'], [350, '#1f5d6f'], [430, '#205b6c'],
];

export const paintWater = (c: Ctx) => {
  // above the surface line: the calm band the score slip sits on
  B(c, 0, 0, VW, SURFACE, '#44a3a9');
  for (let i = 0; i < 26; i++) {
    const y = 3 + Math.floor(hash(i, 3) * 15) * 2;
    B(c, Math.floor(hash(i, 5) * VW), y, 14 + Math.floor(hash(i, 7) * 40), 1, hash(i, 9) < 0.5 ? '#4cabb0' : '#3f9aa2');
  }
  B(c, 0, SURFACE - 5, VW, 1, '#50aeb2');
  B(c, 0, SURFACE - 3, VW, 1.5, '#74c6c6');
  B(c, 0, SURFACE - 1.5, VW, 1.5, '#318a94');
  for (let i = 0; i < 30; i++) B(c, Math.floor(hash(i, 11) * VW), SURFACE - 3, 4 + hash(i, 13) * 10, 1, '#9cdcd8');

  BANDS.forEach(([y, col], i) => {
    const next = BANDS[i + 1];
    B(c, 0, y, VW, (next ? next[0] : GROUND + 4) - y, col);
    if (i > 0) {
      c.fillStyle = col;
      for (let x = 0; x < VW; x += 2) {
        c.fillRect(x, y - 1, 1, 1);
        if ((x / 2) % 2 === 0) c.fillRect(x + 1, y - 3, 1, 1);
      }
    }
  });

  // the bright water just under the surface: a pale band that shows below the score slip, stepping down into the deep
  const PALE: readonly (readonly [number, number, string])[] = [[SURFACE, 16, '#86d6d0'], [56, 4, '#68c0be'], [60, 4, '#4ea8ac'], [64, 5, '#3a929a'], [69, 5, '#2c7f8a']];
  for (const [y, h, col] of PALE) {
    B(c, 0, y, VW, h, col);
    c.fillStyle = col;
    for (let x = 0; x < VW; x += 2) c.fillRect(x + ((y / 2) % 2), y + h, 1, 1);
  }
  for (let i = 0; i < 22; i++) B(c, Math.floor(hash(i, 21) * VW), 53 + Math.floor(hash(i, 23) * 3) * 2, 6 + hash(i, 25) * 16, 1, '#c8f4ec');

};

/* ---------- the drowned city ---------- */

type Tone = { base: string; dark: string; lite: string };
const FAR: Tone = { base: '#2f8190', dark: '#256e7e', lite: '#4396a3' };
const MID: Tone = { base: '#4a9dab', dark: '#3a8a99', lite: '#62b3be' };
const NEAR: Tone = { base: '#74bac2', dark: '#5ca6b0', lite: '#a2dadb' };
const CIT: Tone = { base: '#55a0aa', dark: '#46909c', lite: '#72b8c0' };

/** A row of n columns between x0 and x1: shaft, capital and base, each with one shaded flute. */
const columns = (c: Ctx, x0: number, x1: number, n: number, y: number, h: number, w: number, k: Tone) => {
  for (let i = 0; i < n; i++) {
    const x = Math.round(x0 + ((x1 - x0 - w) * i) / (n - 1));
    B(c, x, y, w, h, k.base);
    B(c, x, y, 1, h, k.lite);
    if (w >= 4) B(c, x + w - 1.5, y, 1, h, k.dark);
    B(c, x - 1, y, w + 2, 1.5, k.lite);
    B(c, x - 1, y + h - 1.5, w + 2, 1.5, k.lite);
  }
};

/** A window roundel cut with four lobes. */
const quatrefoil = (c: Ctx, x: number, y: number, r: number, k: Tone, hole: string) => {
  ring(c, x, y, r, 1, k.lite, 0.5);
  disc(c, x, y, r - 1, r - 1, k.base, 0.5);
  const q = r * 0.36;
  for (const [dx, dy] of [[-q, 0], [q, 0], [0, -q], [0, q]]) disc(c, x + (dx ?? 0), y + (dy ?? 0), q, q, hole, 0.5);
};

/** The great palace at the left edge, the farthest and dimmest layer: a low gable, a tall pointed window over a balcony, a traceried arcade, a water gate. */
const greatTemple = (c: Ctx) => {
  const k = FAR;
  const hole = '#22687a';
  // half of its gable shows; the ridge is off the picture to the left
  poly(c, [[-2, 234], [66, 262], [66, 268], [-2, 268]], k.base);
  stroke(c, -2, 234, 66, 262, 1, k.lite, 0.5);
  B(c, -2, 268, 68, 6, k.base);
  B(c, -2, 268, 68, 1, k.lite);
  for (let x = 1; x < 64; x += 5) B(c, x, 270.5, 3, 2.5, k.dark);
  // the wall, a corner strip, string courses
  B(c, 0, 274, 62, 250, k.base);
  B(c, 57, 274, 5, 250, k.dark);
  B(c, 57, 274, 1, 250, k.lite);
  for (const y of [282, 368, 384, 452]) {
    B(c, 0, y, 62, 1, k.lite);
    B(c, 0, y + 1, 62, 1, k.dark);
  }
  // the tall pointed window with its roundel, colonnettes and balcony
  ring(c, 28, 292, 3.5, 1, k.lite, 0.5);
  arch(c, 14, 300, 28, 62, 22, k.lite, 0.5);
  arch(c, 15.5, 302.5, 25, 59.5, 20, k.dark, 0.5);
  arch(c, 18, 306, 20, 56, 17, hole, 0.5);
  B(c, 27.5, 312, 1, 50, k.dark);
  for (const x of [12, 42]) {
    B(c, x, 318, 2, 44, k.lite);
    B(c, x - 0.5, 316, 3, 2, k.lite);
  }
  B(c, 8, 350, 40, 1.5, k.lite);
  for (let x = 10; x < 47; x += 3) B(c, x, 351.5, 1, 9, k.lite);
  B(c, 7, 360, 42, 2, k.lite);
  B(c, 9, 362, 38, 2, k.dark);
  // the traceried arcade: cusped arches on colonnettes, a quatrefoil over each column
  B(c, 0, 386, 57, 66, k.dark);
  for (let i = 0; i < 3; i++) {
    const x = 1 + i * 19;
    arch(c, x, 400, 17, 42, 13, k.lite, 0.5);
    arch(c, x + 1.5, 402.5, 14, 39.5, 11, hole, 0.5);
    disc(c, x + 3.5, 409, 2.5, 2.5, k.dark, 0.5);
    disc(c, x + 13.5, 409, 2.5, 2.5, k.dark, 0.5);
    B(c, x + 17, 412, 2, 30, k.lite);
    B(c, x + 16.5, 410, 3, 2, k.lite);
    quatrefoil(c, x + 18, 394, 5, k, hole);
    // the balustrade between the columns
    for (let bx = x + 1; bx < x + 16; bx += 3) B(c, bx, 434, 1, 8, k.base);
    B(c, x, 433, 17, 1, k.lite);
  }
  B(c, 0, 442, 58, 2, k.lite);
  // the water gates below
  for (const x of [2, 31]) {
    arch(c, x, 464, 24, 60, 15, k.dark, 0.5);
    arch(c, x + 2, 467, 20, 57, 13, hole, 0.5);
    B(c, x + 25.5, 476, 2, 48, k.lite);
  }
};

const citadel = (c: Ctx) => {
  const k = CIT;
  // the shrine on the summit
  poly(c, [[262, 196], [282, 184], [302, 196]], k.base);
  B(c, 264, 196, 40, 10, k.dark);
  columns(c, 265, 300, 5, 196, 10, 2, k);
  // the tiers, each wider than the one above, with pilaster strips and a cornice
  const tops = [206, 228, 250, 270];
  tops.forEach((y, i) => {
    const x = 262 - i * 12;
    const h = (tops[i + 1] ?? 292) - y;
    B(c, x, y, 300 - x, h, k.base);
    B(c, x - 1.5, y, 302 - x, 1.5, k.lite);
    B(c, x - 1, y + 1.5, 301 - x, 1, k.dark);
    for (let px = x + 3; px < 290; px += 6) B(c, px, y + 5, 2, h - 6, k.dark);
    B(c, x, y + 4, 300 - x, 0.5, k.dark);
    // a little altar on each terrace corner, where a light still burns
    B(c, x - 0.5, y - 3, 3, 3, k.base);
  });
  // the great stair climbing the middle, in flights
  tops.forEach((y, i) => {
    const h = (tops[i + 1] ?? 292) - y;
    const x0 = 276 - i * 5;
    poly(c, [[x0, y + 1], [x0 + 7, y + 1], [x0 + 2, y + h], [x0 - 5, y + h]], k.lite);
    for (let s = 2; s < h; s += 3) B(c, x0 - (5 * s) / h, y + s, 7, 1, k.base);
  });
};

const smallTemple = (c: Ctx) => {
  const k = MID;
  poly(c, [[61, 317], [89, 300], [117, 317]], k.base);
  poly(c, [[68, 316], [89, 303.5], [110, 316]], k.dark);
  stroke(c, 61, 316.5, 89, 300, 1, k.lite, 0.5);
  stroke(c, 89, 300, 117, 316.5, 1, k.lite, 0.5);
  B(c, 87.5, 297, 3, 3, k.lite);
  B(c, 60, 313, 3, 4, k.lite);
  B(c, 115, 313, 3, 4, k.lite);
  B(c, 62, 317, 54, 5, k.base);
  B(c, 62, 317, 54, 1, k.lite);
  for (let x = 64; x < 114; x += 4) B(c, x, 319, 2, 2.5, k.dark);
  B(c, 65, 322, 48, 52, k.dark);
  columns(c, 65, 113, 6, 322, 52, 4, k);
  B(c, 62, 374, 54, 2, k.lite);
  B(c, 60, 376, 58, 3, k.base);
};

const tholos = (c: Ctx) => {
  const k = MID;
  dome(c, 181, 358, 24, 17, k.base, 1);
  dome(c, 176, 357, 15, 12, k.lite, 1);
  dome(c, 178, 358, 15, 11, k.base, 1);
  for (const rx of [8, 16]) {
    for (let y = 342; y < 358; y++) {
      const d = (358 - y) / 17;
      const hw = rx * Math.sqrt(1 - d * d);
      B(c, 181 - hw, y, 0.5, 1, k.dark);
      B(c, 181 + hw, y, 0.5, 1, k.dark);
    }
  }
  B(c, 180, 338, 2, 4, k.lite);
  B(c, 155, 358, 52, 2, k.lite);
  B(c, 156, 360, 50, 4, k.base);
  for (let x = 158; x < 205; x += 4) B(c, x, 361, 2, 2, k.dark);
  B(c, 159, 364, 44, 58, k.dark);
  B(c, 172, 380, 18, 42, '#2f7c8c');
  columns(c, 158, 204, 6, 364, 58, 4, k);
  B(c, 154, 422, 54, 2, k.lite);
  B(c, 152, 424, 58, 3, k.base);
};

const hall = (c: Ctx) => {
  const k = MID;
  B(c, 206, 290, 96, 232, k.base);
  // the roof line: a cornice, a row of palmette antefixes, a finial on the corner
  B(c, 203, 287, 99, 3, k.lite);
  B(c, 204, 290, 98, 1, k.dark);
  for (let x = 213; x < 290; x += 10) {
    const tall = (x - 213) % 20 === 0;
    poly(c, [[x, 287], [x + 3, tall ? 272 : 278], [x + 6, 287]], k.base, 0.5);
    B(c, x + 2.5, tall ? 274 : 280, 1, tall ? 13 : 7, k.lite);
    arch(c, x + 1.5, 282, 3, 5, 2.5, k.dark, 0.5);
    if (tall) B(c, x + 2, 269.5, 2, 2.5, k.lite);
  }
  poly(c, [[203, 287], [206.5, 266], [210, 287]], k.base, 0.5);
  B(c, 205, 262, 3, 3, k.lite);
  B(c, 206, 268, 1, 18, k.lite);
  // the engaged column up its corner
  B(c, 206, 291, 4, 230, k.lite);
  B(c, 208.5, 291, 1.5, 230, k.dark);
  for (const y of [330, 392, 438]) B(c, 205, y, 6, 2, k.lite);
  // a round window and the great arched one, leaded in squares
  ring(c, 236, 310, 7, 1.5, k.lite, 0.5);
  disc(c, 236, 310, 4.5, 4.5, k.dark, 0.5);
  B(c, 235.5, 305.5, 1, 9, k.base);
  B(c, 231.5, 309.5, 9, 1, k.base);
  arch(c, 246, 322, 40, 54, 20, k.lite, 0.5);
  arch(c, 248, 324, 36, 52, 18, k.dark, 0.5);
  for (let x = 254; x < 284; x += 6) B(c, x, 324, 1, 52, k.base);
  for (let y = 334; y < 376; y += 8) B(c, 248, y, 36, 1, k.base);
  B(c, 244, 376, 44, 2, k.lite);
  B(c, 206, 392, 96, 2, k.lite);
  B(c, 206, 394, 96, 1, k.dark);
  // a traceried gallery: quatrefoils over cusped arches on colonnettes, a balustrade behind
  B(c, 210, 416, 92, 22, k.dark);
  B(c, 206, 414, 96, 2, k.lite);
  for (const x of [222, 246, 270, 294]) quatrefoil(c, x, 427, 9, k, '#2f7c8c');
  for (const x of [234, 258, 282]) {
    B(c, x - 1.5, 418, 3, 18, k.base);
    disc(c, x, 421, 2, 2, '#2f7c8c', 0.5);
  }
  B(c, 206, 438, 96, 2, k.lite);
  for (const x of [212, 236, 260]) {
    arch(c, x, 446, 20, 76, 14, k.dark, 0.5);
    arch(c, x + 2, 449, 16, 73, 12, '#2f7c8c', 0.5);
    disc(c, x + 4.5, 458, 2.5, 2.5, k.dark, 0.5);
    disc(c, x + 15.5, 458, 2.5, 2.5, k.dark, 0.5);
    B(c, x - 2.5, 456, 1.5, 66, k.lite);
    B(c, x - 3.5, 454, 3.5, 2, k.lite);
  }
  for (let x = 213; x < 282; x += 3) B(c, x, 482, 1, 8, k.base);
  B(c, 210, 481, 74, 1.5, k.lite);
};

const causeway = (c: Ctx) => {
  const k = NEAR;
  // the nearest ruin: a broken viaduct, the brightest thing behind the flight, its arches full of light
  poly(c, [[116, 380], [120, 380], [128, 396], [146, 402], [152, 420], [160, 426], [210, 426], [210, 520], [116, 520]], k.base);
  poly(c, [[116, 380], [120, 380], [128, 396], [146, 402], [152, 420], [160, 426], [160, 428], [150, 423], [144, 405], [126, 399], [118, 384]], k.lite, 0.5);
  B(c, 116, 380, 2, 140, k.lite);
  B(c, 118, 438, 92, 1, k.dark);
  for (const x of [124, 152, 180]) {
    arch(c, x - 1.5, 446.5, 25, 74, 12.5, k.dark, 0.5);
    arch(c, x, 448, 22, 72, 11, k.lite, 0.5);
    arch(c, x + 1, 449, 20, 71, 10, '#b2e6e3', 0.5);
  }
  for (let i = 0; i < 40; i++) B(c, 119 + hash(i, 41) * 88, 404 + hash(i, 43) * 40, 3 + hash(i, 45) * 5, 0.5, hash(i, 47) < 0.6 ? k.dark : k.lite);
  B(c, 118, 432, 92, 1, k.lite);
  for (let x = 120; x < 208; x += 4) B(c, x, 434, 2, 3, k.dark);
  for (const x of [124, 152, 180]) {
    B(c, x + 9.5, 444, 3, 4, k.lite);
    B(c, x - 3.5, 462, 1.5, 58, k.dark);
    B(c, x - 4.5, 460, 3.5, 2, k.lite);
  }
};

const HAZE: readonly P[] = [[428, 0.06], [452, 0.07], [476, 0.08], [498, 0.08]];

export const paintCity = (c: Ctx) => {
  greatTemple(c);
  citadel(c);
  hall(c);
  causeway(c);
  smallTemple(c);
  tholos(c);
  // the haze that lies along the sea bed, paler toward the sand: it lifts the perch off the far city
  HAZE.forEach(([y, a], i) => {
    c.globalAlpha = a;
    B(c, 0, y, VW, 524 - y, '#c8f2ee');
    // each step's edge is broken in two-unit teeth
    if (i > 0) for (let x = (i % 2) * 2; x < VW; x += 4) B(c, x, y - 1, 2, 1, '#c8f2ee');
  });
  c.globalAlpha = 1;
  // each light: a hard bright point in a small soft cross
  for (const [x, y] of LIGHTS) {
    c.globalAlpha = 0.14;
    disc(c, x, y, 3, 3, '#6eebe1', 0.5);
    c.globalAlpha = 0.5;
    B(c, x - 0.5, y - 0.5, 1, 1, '#6eebe1');
    c.globalAlpha = 1;
  }
};

/* ---------- the sea bed ---------- */

const STUMPS: readonly P[] = [[142, 9], [150, 6], [166, 11], [188, 7], [196, 12], [228, 8]];
const TINES: readonly P[] = [[-9, 13], [-1, 19], [7, 13]];
const SAND = { base: '#aed4d6', lite: '#cfe8e5', white: '#eef9f5', shade: '#8fbcc5', deep: '#6fa2b0', pool: '#55899b', far: '#3f7387' };
const step = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
// the sand lies lower behind the wreck, so the dark rise shows above it
const sandTop = (x: number) => 517 + Math.sin(x * 0.045) * 3 + Math.sin(x * 0.11 + 1) * 1.5 + 9 * step(92, 124, x) * (1 - step(250, 282, x));
/** A long flat lens of sand or of shadow: one flat tone, its edge stepped two units at a time. */
const lens = (c: Ctx, cx: number, cy: number, rx: number, ry: number, col: string) => {
  c.fillStyle = col;
  for (let y = Math.floor(cy - ry); y < cy + ry; y++) {
    const d = (y + 0.5 - cy) / ry;
    if (d <= -1 || d >= 1) continue;
    const hw = Math.round((rx * Math.sqrt(1 - d * d)) / 2) * 2;
    if (hw > 0) c.fillRect(Math.round(cx) - hw, y, hw * 2, 1);
  }
};
const pool = lens;
/** Short ripple marks: clusters two to four units long, never a lone pixel. */
const flecks = (c: Ctx, y0: number, h: number, col: string, n: number, seed: number) => {
  for (let i = 0; i < n; i++) B(c, Math.round(hash(i, seed) * (VW - 4)), Math.round(y0 + hash(i, seed + 99) * (h - 1)), 2 + Math.round(hash(i, seed + 7) * 2), 1, col);
};

export const paintBed = (c: Ctx) => {
  // the dark rise behind the wreck, with the stumps of a drowned quay
  const hill: P[] = [[0, 520]];
  for (let x = 0; x <= 300; x += 10) hill.push([x, 492 - Math.sin(x * 0.021 + 0.4) * 7 - Math.sin(x * 0.07) * 2.5]);
  hill.push([300, 520]);
  poly(c, hill, '#1b5868');
  for (const [x, h] of STUMPS) {
    B(c, x, 486 - h - Math.sin(x * 0.021 + 0.4) * 7, 2, h + 6, '#1b5868');
  }
  const near: P[] = [[0, 524]];
  for (let x = 0; x <= 300; x += 10) near.push([x, 507 - Math.sin(x * 0.03 + 2) * 5 - Math.sin(x * 0.09) * 2]);
  near.push([300, 524]);
  poly(c, near, '#174e5e');
  // the sand: far off it lies in the water's shadow, and comes up pale toward us in flat steps
  const RAMP: readonly (readonly [number, string])[] = [[0, SAND.far], [5, SAND.pool], [12, SAND.deep], [24, SAND.shade], [42, SAND.base]];
  for (let x = 0; x < VW; x += 2) {
    const y0 = Math.round(sandTop(x));
    for (const [dy, col] of RAMP) {
      // each step's edge wanders a little on its own, in long flat runs
      const y = y0 + dy + (dy ? Math.round(Math.sin(x * 0.05 + dy) * 2 + Math.sin(x * 0.013 + dy * 2) * 2) : 0);
      c.fillStyle = col;
      c.fillRect(x, y, 2, VH - y);
    }
    c.fillStyle = SAND.deep;
    c.fillRect(x, y0, 2, 1);
  }
  // drifts: long flat lenses of light and of shadow, brighter and more of them toward us
  for (let i = 0; i < 40; i++) {
    const x = hash(i, 51) * VW;
    const y = 552 + hash(i, 53) * 84;
    const rx = 10 + hash(i, 55) * 30;
    const r = hash(i, 57);
    lens(c, x, y, rx, 1.5 + hash(i, 59) * 2, r < 0.45 ? SAND.lite : r < 0.8 ? SAND.shade : y > 580 ? SAND.white : SAND.lite);
  }
  // the bright banks in front
  lens(c, 206, 606, 90, 8, SAND.lite);
  lens(c, 190, 610, 64, 4, SAND.white);
  lens(c, 150, 578, 50, 3, SAND.lite);
  lens(c, 250, 626, 80, 5, SAND.white);
  lens(c, 110, 628, 60, 4, SAND.lite);
  // ripples: short broken lines following the bed
  for (let i = 0; i < 80; i++) {
    const x = hash(i, 73) * VW;
    const y = 540 + Math.floor(hash(i, 75) * 32) * 3;
    B(c, x, y, 6 + hash(i, 77) * 18, 1, hash(i, 79) < 0.6 ? SAND.shade : SAND.deep);
  }
  // pools of shadow where things lie: under the wreck, the column and its drums, the head, the shells, the plinth
  pool(c, 186, 558, 84, 9, SAND.pool);
  pool(c, 180, 557, 60, 5, SAND.far);
  pool(c, 104, 584, 46, 8, SAND.deep);
  pool(c, 110, 583, 30, 4, SAND.pool);
  pool(c, 162, 624, 36, 6, SAND.deep);
  pool(c, 160, 623, 22, 3, SAND.pool);
  pool(c, 252, 600, 56, 9, SAND.deep);
  pool(c, 250, 598, 40, 5, SAND.pool);
  pool(c, 312, 584, 36, 7, SAND.deep);
  pool(c, 312, 583, 22, 4, SAND.pool);
  pool(c, 60, 610, 50, 10, SAND.deep);
  pool(c, 192, 596, 20, 4, SAND.deep);
  for (let i = 0; i < 16; i++) lens(c, 60 + hash(i, 61) * 260, 566 + hash(i, 63) * 66, 8 + hash(i, 65) * 22, 1, SAND.shade);
  flecks(c, 544, 94, SAND.shade, 40, 67);
  flecks(c, 566, 72, SAND.white, 26, 69);
  flecks(c, 534, 60, SAND.deep, 18, 71);
};

/** The wreck of a war galley, lying on her side in the sand: curled stern-post, ram, oar ports, the stump of a mast. */
export const paintGalley = (c: Ctx) => {
  const W = { hull: '#3f4433', lite: '#5a5c40', dark: '#2b3228', deep: '#18231f', weed: '#3a6450' };
  // stern-post rising and curling over at the left
  poly(c, [[112, 536], [104, 510], [103, 496], [107, 487], [114, 484], [119, 488], [117, 493], [112, 492], [110, 498], [112, 510], [122, 530]], W.hull, 0.5);
  ring(c, 113.5, 490, 4.5, 1.5, W.lite, 0.5);
  B(c, 113, 489.5, 1.5, 1.5, W.dark);
  for (let i = 0; i < 4; i++) B(c, 99 + i * 0.5, 498 + i * 4, 5, 1.5, W.lite);
  stroke(c, 105.5, 498, 113, 532, 0.5, W.lite, 0.5);
  // the hull
  const keel = (x: number) => 554 - Math.pow(Math.abs(x - 176) / 76, 2.2) * 26;
  const rail = (x: number) => 541 - Math.pow(Math.abs(x - 180) / 78, 2) * 24 + (x - 110) * 0.02;
  for (let x = 110; x < 262; x++) {
    const y0 = Math.round(rail(x) * 2) / 2;
    const y1 = Math.round(keel(x) * 2) / 2;
    if (y1 <= y0) continue;
    c.fillStyle = W.hull;
    c.fillRect(x, y0, 1, y1 - y0);
    const h = y1 - y0;
    // strakes: light wale under the rail, dark seams, a darker bilge
    c.fillStyle = W.lite;
    c.fillRect(x, y0 + 1.5, 1, 1.5);
    c.fillStyle = W.dark;
    c.fillRect(x, y0 + 4, 1, 0.5);
    if (h > 8) c.fillRect(x, y0 + 7.5, 1, 0.5);
    if (h > 12) c.fillRect(x, y0 + 11, 1, 0.5);
    c.fillStyle = W.deep;
    if (h > 5) c.fillRect(x, y1 - Math.min(3.5, h * 0.25), 1, Math.min(3.5, h * 0.25));
    // the open inside, seen over the near rail
    c.fillStyle = W.deep;
    const in0 = y0 - Math.max(0, 7 - Math.pow(Math.abs(x - 184) / 62, 2) * 7);
    if (y0 - in0 > 0.4) c.fillRect(x, Math.round(in0 * 2) / 2, 1, y0 - Math.round(in0 * 2) / 2);
    c.fillStyle = W.lite;
    c.fillRect(x, y0, 1, 1);
  }
  // her ribs showing inside the open hull
  for (let x = 130; x < 244; x += 8) {
    const up = Math.max(0, 7 - Math.pow(Math.abs(x - 184) / 62, 2) * 7);
    if (up < 1.5) continue;
    B(c, x, rail(x) - up + 0.5, 1.5, up - 0.5, W.dark);
    B(c, x, rail(x) - up + 0.5, 0.5, up - 0.5, W.hull);
  }
  // thwarts across the open hull, oar ports along the side
  for (let x = 140; x < 240; x += 14) {
    B(c, x, rail(x) - 4.5, 5, 1.5, W.hull);
    B(c, x, rail(x) - 4.5, 5, 0.5, W.lite);
  }
  for (let x = 128; x < 250; x += 9) {
    B(c, x, rail(x) + 5, 2.5, 2, W.deep);
    B(c, x, rail(x) + 7, 2.5, 0.5, W.lite);
  }
  // butt ends of planks, a sprung plank, weed
  for (let i = 0; i < 14; i++) {
    const x = 122 + hash(i, 81) * 124;
    B(c, x, rail(x) + 2 + Math.floor(hash(i, 83) * 3) * 3.5, 0.5, 3, W.dark);
  }
  for (let i = 0; i < 9; i++) {
    const x = 126 + hash(i, 85) * 116;
    B(c, x, rail(x) + 1 + hash(i, 87) * 9, 3 + hash(i, 89) * 4, 1, W.weed);
  }
  // the painted eye near the bow, and the bronze ram
  disc(c, 247, rail(247) + 5.5, 3, 2, '#d7e6da', 0.5);
  disc(c, 247.5, rail(247) + 5.5, 1.2, 1.2, W.deep, 0.5);
  poly(c, [[256, 522], [270, 520], [272, 523], [258, 529]], '#4f9c8c', 0.5);
  B(c, 258, 522, 12, 0.5, '#86cdb8');
  // the mast stump and a trailing stay
  poly(c, [[170, 536], [173, 536], [169, 516], [166.5, 516.5]], W.hull, 0.5);
  B(c, 166, 515, 4, 1.5, W.lite);
  stroke(c, 168, 517, 150, 534, 0.5, W.dark, 0.5);
};

/** Sand drifted against things lying on the bed (painted over their feet). */
export const paintDrifts = (c: Ctx) => {
  disc(c, 158, 558, 44, 4, SAND.shade, 0.5);
  disc(c, 146, 557, 28, 2.5, SAND.base, 0.5);
  disc(c, 246, 598, 46, 7, SAND.lite, 0.5);
  disc(c, 236, 598, 28, 4, SAND.white, 0.5);
  disc(c, 268, 622, 20, 3.5, SAND.lite, 0.5);
  disc(c, 276, 599, 12, 2, SAND.base, 0.5);
  disc(c, 100, 596, 30, 3.5, SAND.base, 0.5);
  disc(c, 94, 596, 16, 2, SAND.lite, 0.5);
  disc(c, 152, 626, 32, 3.5, SAND.lite, 0.5);
  disc(c, 150, 626.5, 18, 2, SAND.white, 0.5);
  disc(c, 191, 594.5, 13, 2, SAND.lite, 0.5);
  disc(c, 307, 583, 22, 3, SAND.lite, 0.5);
};

const BRZ = { base: '#4f9c8c', lite: '#8ed2bd', dark: '#2c6f6c' };

/** The sea god's trident, planted in the sand and leaning. */
export const paintTrident = (c: Ctx) => {
  // (its head stands under the deepest lane of scallops: nothing of it rises above y 500)
  const x = 197;
  const y = 531;
  stroke(c, 207, 572, x + 0.5, y, 2, BRZ.base, 0.5);
  stroke(c, 206.5, 572, x, y, 0.5, BRZ.lite, 0.5);
  // the head: a crossbar, three barbed tines, the middle one tallest
  B(c, x - 9, y - 2, 18, 2, BRZ.base);
  B(c, x - 9, y - 2, 18, 0.5, BRZ.lite);
  B(c, x - 2, y, 4, 2, BRZ.dark);
  for (const [dx, h] of TINES) {
    B(c, x + dx, y - 2 - h, 2, h, BRZ.base);
    B(c, x + dx, y - 2 - h, 0.5, h, BRZ.lite);
    poly(c, [[x + dx - 2, y - h + 2], [x + dx + 1, y - h - 7], [x + dx + 4, y - h + 2]], BRZ.base, 0.5);
    B(c, x + dx + 0.5, y - h - 5, 0.5, 5, BRZ.lite);
    B(c, x + dx - 2, y - h + 2, 6, 0.5, BRZ.dark);
  }
  B(c, x - 9, y - 6, 1, 4, BRZ.dark);
  B(c, x + 8, y - 6, 1, 4, BRZ.dark);
};

/** A fallen column drum: a fluted cylinder lying at a slant, its round end toward us on the right or left. */
const drum = (c: Ctx, x: number, y: number, len: number, d: number, slope: number, endRight: boolean) => {
  const S = { lite: '#d2ecea', mid: '#a6ccd1', shade: '#7aa9b6', dark: '#507f92' };
  for (let i = 0; i < len; i += 0.5) {
    const yy = Math.round((y + i * slope) * 2) / 2;
    c.fillStyle = S.mid;
    c.fillRect(x + i, yy, 0.5, d);
  }
  for (let f = 0; f < d; f += 3) {
    stroke(c, x, y + f + 0.25, x + len, y + f + 0.25 + len * slope, 0.5, f === 0 ? S.lite : S.shade, 0.5);
    stroke(c, x, y + f + 1, x + len, y + f + 1 + len * slope, 1, f < d / 2 ? S.lite : S.mid, 0.5);
  }
  stroke(c, x, y + d - 0.5, x + len, y + d - 0.5 + len * slope, 1, S.dark, 0.5);
  const ex = endRight ? x + len : x;
  const ey = y + d / 2 + (endRight ? len * slope : 0);
  disc(c, ex, ey, d * 0.3, d / 2, S.shade, 0.5);
  disc(c, ex - 0.5, ey - 0.5, d * 0.3 - 1, d / 2 - 1, S.lite, 0.5);
  disc(c, ex, ey, 1, 1.5, S.dark, 0.5);
};

export const paintBedThings = (c: Ctx) => {
  drum(c, 84, 556, 40, 26, 0.26, true);
  drum(c, 122, 594, 46, 20, 0.4, false);
  drum(c, 256, 606, 24, 15, 0.12, false);
  // a wine jar half sunk, dark against the bright sand
  disc(c, 138, 551, 5.5, 7, '#2f5f68', 0.5);
  B(c, 135.5, 541, 5, 4, '#2f5f68');
  B(c, 134.5, 540, 7, 1.5, '#47808a');
  ring(c, 132.5, 546, 2.5, 1, '#2f5f68', 0.5);
  ring(c, 143.5, 546, 2.5, 1, '#2f5f68', 0.5);
  disc(c, 136.5, 549, 1.5, 3.5, '#47808a', 0.5);
};

/** A giant scallop standing in the sand as a fan: nine ribs in two tones, a scalloped edge, hinge ears, its foot in shadow. */
const giantScallop = (c: Ctx, cx: number, cy: number, r: number) => {
  const T = { a: '#e9f6f2', b: '#c2dfde', groove: '#7fabb8', foot: '#9cc4cb', dark: '#5f8fa2' };
  const ribs = 9;
  const a0 = 0.16;
  const span = Math.PI - a0 * 2;
  for (let y = -r - 1; y < 0; y += 0.5) {
    for (let x = -r - 1; x < r + 1; x += 0.5) {
      const dist = Math.hypot(x + 0.25, y + 0.25);
      const ang = Math.atan2(-(y + 0.25), x + 0.25);
      if (ang < a0 || ang > Math.PI - a0) continue;
      const u = ((ang - a0) / span) * ribs;
      const n = Math.floor(u);
      const f = u - n;
      const edge = r - 1.8 + 1.8 * Math.sin(Math.PI * f);
      if (dist > edge) continue;
      const lit = (ribs - 1 - n) % 2 === 0;
      let col = lit ? T.a : T.b;
      if (f < 0.12 && dist > r * 0.22) col = T.groove;
      else if (dist > edge - 1 && lit) col = '#ffffff';
      else if (dist < r * 0.3) col = T.foot;
      // growth rings
      if (col !== T.groove && Math.abs(dist - r * 0.62) < 0.3) col = T.b;
      if (n < 2 && col !== T.groove) col = col === T.a ? T.b : T.foot;
      c.fillStyle = col;
      c.fillRect(cx + x, cy + y, 0.5, 0.5);
    }
  }
  // the hinge and its two ears
  B(c, cx - r * 0.42, cy - 2.5, r * 0.84, 3.5, T.foot);
  B(c, cx - r * 0.42, cy - 2.5, r * 0.84, 0.5, T.a);
  B(c, cx - r * 0.42, cy + 0.5, r * 0.84, 0.5, T.dark);
  B(c, cx - r * 0.2, cy - 1, r * 0.4, 1, T.groove);
};

export const paintShells = (c: Ctx) => {
  giantScallop(c, 191, 593, 13);
  giantScallop(c, 307, 581, 17);
};

/* ---------- the perch ---------- */

const PS = { white: '#eaf7f4', lite: '#c9e5e4', mid: '#a0c8cd', shade: '#739fad', dark: '#4d7c8e', deep: '#30596d', pit: '#1c4157' };

/** A scroll winding inward from its top; dir 1 winds clockwise. */
const spiral = (c: Ctx, cx: number, cy: number, r: number, dir: number, col: string, w: number, turns = 1.7) => {
  let px = cx;
  let py = cy - r;
  for (let i = 1; i <= 48; i++) {
    const k = i / 48;
    const a = -Math.PI / 2 + dir * k * Math.PI * 2 * turns;
    const rr = r * (1 - k * 0.86);
    const x = cx + Math.cos(a) * rr;
    const y = cy + Math.sin(a) * rr;
    stroke(c, px, py, x, y, w, col, 0.5);
    px = x;
    py = y;
  }
};

/** A bent stalk through three points. */
const bend = (c: Ctx, p0: P, p1: P, p2: P, w: number, col: string) => {
  let [px, py] = p0;
  for (let i = 1; i <= 14; i++) {
    const k = i / 14;
    const x = (1 - k) * (1 - k) * p0[0] + 2 * k * (1 - k) * p1[0] + k * k * p2[0];
    const y = (1 - k) * (1 - k) * p0[1] + 2 * k * (1 - k) * p1[1] + k * k * p2[1];
    stroke(c, px, py, x, y, w, col, 0.5);
    px = x;
    py = y;
  }
};

/** An acanthus leaf standing on y, chunky: a ribbed, notched blade swelling upward, whose tip curls over toward us and throws a shadow down it. */
const acanthus = (c: Ctx, x: number, y: number, w: number, h: number, tone: number, lean = 0) => {
  const face = tone === 0 ? PS.lite : tone === 1 ? PS.mid : PS.shade;
  const hi = tone === 0 ? PS.white : tone === 1 ? PS.lite : PS.mid;
  const lo = tone === 0 ? PS.shade : tone === 1 ? PS.dark : PS.deep;
  for (let pass = 0; pass < 2; pass++) {
    for (let q = 0; q < h; q++) {
      const k = q / h;
      const ww = Math.round(w * (0.55 + 0.45 * Math.sqrt(k)));
      const x0 = Math.round(x + lean * k * k - ww / 2);
      const yy = y - q - 1;
      if (pass === 0) {
        B(c, x0 - 1, yy, ww + 2, 1, PS.pit);
        continue;
      }
      B(c, x0, yy, ww, 1, face);
      B(c, x0, yy, 2, 1, hi);
      B(c, x0 + ww - Math.round(ww * 0.3), yy, Math.round(ww * 0.3), 1, lo);
      B(c, x0 + Math.floor(ww / 2), yy, 1, 1, lo);
      if (q % 5 > 2) {
        B(c, x0, yy, 1, 1, PS.pit);
        B(c, x0 + ww - 1, yy, 1, 1, PS.pit);
        B(c, x0 + 2, yy, 2, 1, q % 5 === 3 ? lo : face);
      }
    }
  }
  // the curled tip and the shadow under it
  const tx = x + lean;
  const ty = y - h;
  B(c, tx - w / 2 + 1, ty + 3, w - 2, 2, PS.deep);
  disc(c, tx, ty + 1, w / 2 + 2, 4, PS.pit, 1);
  disc(c, tx, ty + 0.5, w / 2 + 1, 3, hi, 1);
  B(c, tx + 1, ty + 1, w / 2 - 1, 2, face);
  B(c, tx - w / 2 + 1, ty - 1, 3, 1, PS.white);
};

const BARNACLES: readonly P[] = [[28, 552], [8, 574], [33, 600], [18, 618]];
const CAP = { x: 0, y: 452, w: 112, h: 84, tilt: 0.07 };

/** The capital, drawn level (its slab's top at y = 470); the perch then shears it so that it tips down to the right. */
const paintCapital = (c: Ctx) => {
  const S = PS;
  const top = 470;
  const CX0 = 54;
  /* the necking: two rings */
  B(c, 28, 521, 52, 4, S.pit);
  B(c, 29, 521, 50, 3, S.lite);
  B(c, 29, 521, 50, 1, S.white);
  B(c, 60, 522, 19, 2, S.mid);
  B(c, 26, 525, 56, 6, S.pit);
  B(c, 27, 526, 54, 4, S.mid);
  B(c, 27, 526, 30, 1, S.white);
  B(c, 27, 527, 30, 1, S.lite);
  B(c, 62, 527, 19, 3, S.shade);
  for (let x = 30; x < 80; x += 4) B(c, x, 528, 2, 1, x < 60 ? S.shade : S.dark);

  /* the bell of the capital: dark behind the leaves, widening upward */
  poly(c, [[18, 480], [90, 480], [84, 500], [78, 521], [30, 521], [24, 500]], S.dark, 1);
  poly(c, [[58, 480], [90, 480], [84, 500], [78, 521], [60, 521]], S.deep, 1);
  B(c, 18, 480, 72, 3, S.pit);
  // stalks rising from behind the leaves to the corner volutes
  bend(c, [42, 510], [34, 496], [24, 488], 4, S.pit);
  bend(c, [42, 510], [34, 496], [24, 488], 2, S.lite);
  bend(c, [66, 510], [74, 496], [84, 488], 4, S.pit);
  bend(c, [66, 510], [74, 496], [84, 488], 2, S.mid);
  // the corner volutes: thick scrolls under the slab's corners
  for (const [vx, lit, dir] of VOLUTES) {
    disc(c, vx, 489, 9, 9, S.pit, 1);
    disc(c, vx, 489, 8, 8, lit ? S.lite : S.mid, 1);
    disc(c, vx - 1, 488, 5, 5, lit ? S.white : S.lite, 1);
    spiral(c, vx, 489, 6, dir, lit ? S.dark : S.deep, 1, 1.25);
    B(c, vx - 1, 488, 2, 2, S.pit);
  }
  // the helices: smaller scrolls meeting under the middle of the slab
  for (const [vx, lit, dir] of HELICES) {
    disc(c, vx, 487, 5, 5, S.pit, 1);
    disc(c, vx, 487, 4, 4, lit ? S.lite : S.mid, 1);
    spiral(c, vx, 487, 3, dir, lit ? S.dark : S.deep, 1, 1);
  }
  // two rows of acanthus: the tall row behind, the short row in front and between
  acanthus(c, 37, 518, 13, 22, 0, -5);
  acanthus(c, 71, 518, 13, 22, 2, 5);
  acanthus(c, 54, 518, 14, 26, 1);
  acanthus(c, 33, 522, 11, 11, 0, -3);
  acanthus(c, 47, 522, 12, 13, 0, -1);
  acanthus(c, 61, 522, 12, 13, 1, 1);
  acanthus(c, 75, 522, 11, 11, 2, 3);

  /* the abacus: a thick slab, its left corner broken off, cracked, barnacled */
  poly(c, [[20, top], [95, top], [97, top + 2], [97, top + 6], [92, top + 10], [18, top + 10], [14, top + 6], [14, top + 4], [17, top + 3]], S.mid, 1);
  B(c, 20, top, 75, 2, S.white);
  B(c, 17, top + 2, 80, 1, S.lite);
  B(c, 14, top + 3, 83, 1, S.dark);
  B(c, 14, top + 4, 83, 3, S.lite);
  B(c, 60, top + 4, 37, 3, S.mid);
  B(c, 16, top + 7, 78, 1, S.shade);
  B(c, 18, top + 8, 74, 2, S.dark);
  // the break at the left corner, a bite out of the top edge, a crack through the slab
  B(c, 14, top + 4, 3, 2, S.shade);
  B(c, 17, top + 2, 4, 1, S.shade);
  B(c, 80, top, 5, 1, S.mid);
  B(c, 82, top + 1, 2, 1, S.shade);
  B(c, 72, top + 1, 1, 3, S.deep);
  B(c, 73, top + 4, 1, 3, S.deep);
  B(c, 72, top + 7, 1, 3, S.deep);
  B(c, 34, top + 4, 1, 2, S.shade);
  for (const [bx, by] of [[27, top + 5], [30, top + 6], [88, top + 5]] as const) {
    B(c, bx - 1, by - 1, 3, 3, S.dark);
    B(c, bx, by, 1, 1, S.white);
  }
  // the shell boss in the middle of the slab's face
  disc(c, CX0, top + 7, 6, 6, S.pit, 1);
  dome(c, CX0, top + 11, 5, 8, S.lite, 1);
  dome(c, CX0 - 1, top + 10, 3, 6, S.white, 1);
  for (const dx of [-3, -1, 1, 3]) B(c, CX0 + dx, top + 6 + Math.abs(dx), 1, 5 - Math.abs(dx), S.dark);
};

/**
 * The broken column the courier stands on: a chipped slab with a shell boss, a Corinthian capital (corner volutes,
 * helices, two rows of chunky acanthus), necking rings, and a fluted shaft leaning in the sand. The capital tips
 * down to the right a little; it is level under his feet at x = 54, y = 470.
 */
export const paintPerch = (c: Ctx) => {
  const S = PS;
  /* the shaft: a flat shear, its foot further left than its neck */
  const SY = 526;
  const sx = (y: number) => 34 - (y - SY) * 0.1;
  const SWD = 42;
  const FL = [S.white, S.white, S.lite, S.lite, S.lite, S.mid, S.mid];
  for (let y = SY; y < VH; y += 0.5) {
    const x = Math.round(sx(y) * 2) / 2;
    c.fillStyle = S.mid;
    c.fillRect(x, y, SWD, 0.5);
    for (let f = 0; f < 7; f++) {
      const fx = x + f * 6;
      c.fillStyle = FL[f] ?? S.mid;
      c.fillRect(fx, y, 3, 0.5);
      c.fillStyle = f < 2 ? S.lite : f < 5 ? S.mid : S.shade;
      c.fillRect(fx + 3, y, 1, 0.5);
      c.fillStyle = f < 5 ? S.shade : S.dark;
      c.fillRect(fx + 4, y, 1, 0.5);
      c.fillStyle = f < 5 ? S.dark : S.deep;
      c.fillRect(fx + 5, y, 1, 0.5);
    }
  }
  // the shadow the capital throws on the top of the shaft, in two flat steps
  c.globalAlpha = 0.4;
  B(c, sx(SY) - 1, SY, SWD + 2, 12, S.pit);
  c.globalAlpha = 0.22;
  B(c, sx(SY) - 1, SY + 12, SWD + 1, 5, S.pit);
  c.globalAlpha = 1;
  // drum joints, breaks and chips
  for (const jy of [578, 612]) {
    B(c, sx(jy), jy, SWD, 1, S.deep);
    B(c, sx(jy), jy + 1, SWD, 1, S.white);
  }
  for (let i = 0; i < 12; i++) B(c, sx(580) + 2 + hash(i, 91) * 36, 548 + hash(i, 93) * 88, 2 + hash(i, 95) * 2, 1, i % 3 ? S.deep : S.dark);
  stroke(c, sx(550) + 27, 543, sx(550) + 31, 552, 1, S.deep, 0.5);
  stroke(c, sx(550) + 31, 552, sx(550) + 28.5, 561, 1, S.deep, 0.5);
  poly(c, [[sx(590) + SWD - 6, 584], [sx(590) + SWD, 581], [sx(590) + SWD, 594]], S.deep, 0.5);
  // weed draped down the lit side, clinging in dark clumps, and a strand from the neck
  const WEED = { base: '#3f6656', lite: '#6f9a6a', dark: '#274a3c' };
  for (let q = 0; q < 92; q++) {
    const x = sx(SY + q) + 1 + Math.sin(q * 0.17) * 3 + q * 0.02;
    const w = q < 70 ? 3 : 2;
    B(c, x, SY + 8 + q, w, 1, q % 7 < 5 ? WEED.base : WEED.dark);
    if (q % 9 === 3) B(c, x - 2, SY + 8 + q, 3, 2, WEED.dark);
    if (q % 9 === 7) B(c, x + w, SY + 8 + q, 3, 2, WEED.base);
    if (q % 11 === 5) B(c, x + 0.5, SY + 8 + q, 1, 2, WEED.lite);
  }
  for (let q = 0; q < 30; q++) B(c, sx(SY) + 35 + Math.sin(q * 0.3) * 1.5, SY + 6 + q, q < 20 ? 2 : 1, 1, q % 5 < 3 ? WEED.base : WEED.dark);
  const barnacle = (x: number, y: number, r: number) => {
    disc(c, x, y, r + 1, r + 1, S.deep, 0.5);
    disc(c, x, y, r, r, '#e6efe2', 0.5);
    B(c, x - 0.5, y - 0.5, 1, 1, S.dark);
  };
  for (const [bx, by] of BARNACLES) {
    barnacle(sx(by) + bx, by, 2);
    barnacle(sx(by) + bx + 4, by + 2, 1.5);
    barnacle(sx(by) + bx + 1, by + 4.5, 1.5);
  }

  /* the capital, painted level and then sheared in six-unit strips so that the slab tips down to the right */
  const [cap, cc] = canvasOf(CAP.w, CAP.h);
  cc.translate(-CAP.x, -CAP.y);
  paintCapital(cc);
  for (let x = 0; x < CAP.w; x += 6) {
    const dy = Math.round((x + 3 - 54) * CAP.tilt);
    c.drawImage(cap, x, 0, 6, CAP.h, CAP.x + x, CAP.y + dy, 6, CAP.h);
  }
};
const VOLUTES: readonly (readonly [number, boolean, number])[] = [[23, true, -1], [85, false, 1]];
const HELICES: readonly (readonly [number, boolean, number])[] = [[46, true, 1], [62, false, -1]];

/** The courier's brass lantern standing on the slab (its flame is painted live). */
export const paintLantern = (c: Ctx) => {
  const { x, y } = LANTERN;
  const brass = '#b0703a';
  const lite = '#e2a55c';
  const dark = '#6f4424';
  ring(c, x, y - 21.5, 3, 1, brass, 0.5);
  B(c, x - 2, y - 18.5, 4, 1.5, dark);
  poly(c, [[x - 5.5, y - 14], [x - 3, y - 17], [x + 3, y - 17], [x + 5.5, y - 14]], brass, 0.5);
  B(c, x - 3, y - 17, 3, 0.5, lite);
  B(c, x - 6, y - 14, 12, 1.5, dark);
  B(c, x - 5, y - 12.5, 10, 10, '#f4dc9a');
  B(c, x - 5, y - 12.5, 1.5, 10, brass);
  B(c, x + 3.5, y - 12.5, 1.5, 10, dark);
  B(c, x - 5, y - 12.5, 0.5, 10, lite);
  B(c, x - 6.5, y - 2.5, 13, 2.5, brass);
  B(c, x - 6.5, y - 2.5, 13, 0.5, lite);
  B(c, x - 6.5, y - 0.5, 13, 0.5, dark);
};
