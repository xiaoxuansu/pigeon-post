// Atlantis, everything behind the tower: the water, the drowned city as pale flat layers (a great temple, a small
// temple, a round tholos, a hall and the stepped citadel), the white sand and what lies on it (a galley wreck, a
// trident, the colossal head of the sea god, scallop shells, column drums), and the broken column the courier stands on.
// Reference: refs/locked/scene_atlantis.png. Strictly flat: every layer is an elevation.
import { hash } from '../art/base';
import type { Ctx } from '../art/base';
import { B, arch, coral, disc, dome, poly, ring, scallop, speckle, stroke } from './atlantisKit';
import type { P } from './atlantisKit';
import { GROUND, VH, VW } from './types';

export const SURFACE = 40;
export const LANTERN = { x: 25, y: 470 };
/** Points of living light on the drowned city: [x, y]. */
export const LIGHTS: readonly P[] = [
  [89, 296], [116, 313], [272, 187], [262, 203], [250, 225], [238, 247], [226, 267], [206, 264], [181, 339], [44, 250],
  [236, 310], [124, 470], [308, 446], [60, 392], [154, 420], [222, 443], [28, 292], [338, 478], [19, 394], [246, 427],
];

/** Light shafts leaning down from the surface: [x at the surface, width, length, strength]. Half is baked, half breathes live. */
export const SHAFTS: readonly (readonly [number, number, number, number])[] = [
  [104, 26, 330, 0.085], [150, 12, 280, 0.1], [182, 44, 420, 0.095], [236, 14, 260, 0.1], [262, 30, 330, 0.08], [304, 12, 200, 0.06],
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

  // light shafts leaning down from the surface, each a flat translucent band that thins out with depth
  for (const [x, w, len, a0] of SHAFTS) {
    const a = a0 * 0.55;
    for (let y = 0; y < len; y += 2) {
      const k = y / len;
      c.globalAlpha = a * (Math.ceil((1 - k * k) * 8) / 8);
      c.fillStyle = '#9fe6df';
      c.fillRect(Math.round(x - y * 0.32 - k * 3), SURFACE + y, Math.round(w + k * 6), 2);
    }
  }
  c.globalAlpha = 1;
};

/* ---------- the drowned city ---------- */

type Tone = { base: string; dark: string; lite: string };
const FAR: Tone = { base: '#2f8190', dark: '#256e7e', lite: '#4396a3' };
const MID: Tone = { base: '#4a9dab', dark: '#3a8a99', lite: '#62b3be' };
const NEAR: Tone = { base: '#5faab4', dark: '#4c98a4', lite: '#86cdd2' };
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
    arch(c, x + 1, 449, 20, 71, 10, '#78c6cd', 0.5);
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

export const paintCity = (c: Ctx) => {
  greatTemple(c);
  citadel(c);
  hall(c);
  causeway(c);
  smallTemple(c);
  tholos(c);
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
/** A long flat lens of sand, its ends and upper edge broken into a checker so it melts into the bed. */
const lens = (c: Ctx, cx: number, cy: number, rx: number, ry: number, col: string) => {
  c.fillStyle = col;
  for (let y = Math.floor(cy - ry); y < cy + ry; y++) {
    const d = (y + 0.5 - cy) / ry;
    if (d <= -1 || d >= 1) continue;
    const hw = rx * Math.sqrt(1 - d * d);
    const a = Math.round(cx - hw);
    const b = Math.round(cx + hw);
    if (b <= a) continue;
    c.fillRect(a, y, b - a, 1);
    for (let k = 1; k <= 5; k++) {
      if ((a - k + y) % 2 === 0) c.fillRect(a - k, y, 1, 1);
      if ((b + k - 1 + y) % 2 === 0) c.fillRect(b + k - 1, y, 1, 1);
    }
  }
};
/** A pool of shadow on the sand: a dark core, then two rings broken into finer and finer checker. */
const pool = (c: Ctx, cx: number, cy: number, rx: number, ry: number, col: string) => {
  c.fillStyle = col;
  for (let y = Math.floor(cy - ry); y < cy + ry; y++) {
    for (let x = Math.floor(cx - rx); x < cx + rx; x++) {
      const dx = (x + 0.5 - cx) / rx;
      const dy = (y + 0.5 - cy) / ry;
      const r = dx * dx + dy * dy;
      if (r >= 1) continue;
      if (r < 0.42 || (r < 0.72 && (x + y) % 2 === 0) || (x % 2 === 0 && y % 2 === 0)) c.fillRect(x, y, 1, 1);
    }
  }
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
  // the sand: far off it lies in the water's shadow, and comes up pale toward us, in dithered steps
  const RAMP: readonly (readonly [number, string])[] = [[0, SAND.far], [5, SAND.pool], [12, SAND.deep], [24, SAND.shade], [42, SAND.base]];
  for (let x = 0; x < VW; x++) {
    const y0 = Math.round(sandTop(x));
    RAMP.forEach(([dy, col], i) => {
      c.fillStyle = col;
      const y = y0 + dy;
      c.fillRect(x, y, 1, VH - y);
      if (i === 0) return;
      // two rows of checker above each step
      if ((x + y) % 2 === 0) c.fillRect(x, y - 1, 1, 1);
      if (x % 2 === 0 && y % 2 === 0) c.fillRect(x, y - 3, 1, 1);
      if ((x + y) % 2 === 1) c.fillRect(x, y - 2, 1, 1);
    });
    c.fillStyle = SAND.deep;
    c.fillRect(x, y0, 1, 1);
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
  pool(c, 322, 598, 36, 8, SAND.deep);
  pool(c, 326, 596, 22, 4, SAND.pool);
  pool(c, 60, 610, 50, 10, SAND.deep);
  pool(c, 192, 596, 20, 4, SAND.deep);
  for (let i = 0; i < 16; i++) lens(c, 60 + hash(i, 61) * 260, 566 + hash(i, 63) * 66, 8 + hash(i, 65) * 22, 1, SAND.shade);
  speckle(c, 0, 540, VW, 98, SAND.shade, 110, 67);
  speckle(c, 0, 560, VW, 78, SAND.white, 60, 69);
  speckle(c, 0, 530, VW, 108, SAND.deep, 50, 71);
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
  disc(c, 244, 601, 40, 4, SAND.lite, 0.5);
  disc(c, 230, 600, 18, 2.5, SAND.white, 0.5);
  disc(c, 276, 599, 12, 2, SAND.base, 0.5);
  disc(c, 100, 596, 30, 3.5, SAND.base, 0.5);
  disc(c, 94, 596, 16, 2, SAND.lite, 0.5);
  disc(c, 152, 626, 32, 3.5, SAND.lite, 0.5);
  disc(c, 150, 626.5, 18, 2, SAND.white, 0.5);
  disc(c, 191, 594.5, 13, 2, SAND.lite, 0.5);
  disc(c, 324, 600, 20, 2.5, SAND.lite, 0.5);
};

const BRZ = { base: '#4f9c8c', lite: '#8ed2bd', dark: '#2c6f6c' };

/** The sea god's trident, planted in the sand and leaning. */
export const paintTrident = (c: Ctx) => {
  const x = 196;
  const y = 498;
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
  giantScallop(c, 324, 598, 17);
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

/** An acanthus leaf standing on y: narrow at the foot, swelling, ribbed and notched, its tip curled over toward us and casting a shadow. */
const acanthus = (c: Ctx, x: number, y: number, w: number, h: number, tone: number, lean = 0) => {
  const face = tone === 0 ? PS.lite : tone === 1 ? PS.mid : PS.shade;
  const hi = tone === 0 ? PS.white : tone === 1 ? PS.lite : PS.mid;
  const lo = tone === 0 ? PS.shade : tone === 1 ? PS.dark : PS.deep;
  const at = (k: number, o: number): P => [x + lean * k * k + o * w, y - h * k];
  const shape = (g: number): P[] => [at(0, -0.3 - g), at(0.3, -0.42 - g), at(0.62, -0.5 - g), at(0.9, -0.4 - g), at(1, 0), at(0.9, 0.4 + g), at(0.62, 0.5 + g), at(0.3, 0.42 + g), at(0, 0.3 + g)];
  poly(c, shape(0.5 / w), PS.pit, 0.5);
  poly(c, shape(0), face, 0.5);
  // the shaded half
  poly(c, [at(0, 0.05), at(0.9, 0.08), at(0.9, 0.4), at(0.62, 0.5), at(0.3, 0.42), at(0, 0.3)], tone === 0 ? PS.mid : tone === 1 ? PS.shade : PS.dark, 0.5);
  // lobes: notches cut into both edges, a lit rim on each
  for (let n = 0; n < 3; n++) {
    const k = 0.2 + n * 0.22;
    const [lx, ly] = at(k, -0.5 + (n === 0 ? 0.1 : 0.02));
    const [rx, ry] = at(k, 0.5 - (n === 0 ? 0.1 : 0.02));
    B(c, lx - 0.5, ly, 2, 1, PS.pit);
    B(c, rx - 1.5, ry, 2, 1, PS.pit);
    B(c, lx, ly - 1.5, 2, 1, hi);
  }
  // ribs fanning from the foot
  const [f0x, f0y] = at(0, 0);
  const [f1x, f1y] = at(0.8, 0);
  stroke(c, f0x, f0y - 1, f1x, f1y, 1, lo, 0.5);
  stroke(c, f0x - 0.5, f0y - 1, f1x - 0.5, f1y, 0.5, hi, 0.5);
  for (const o of [-0.3, 0.3]) {
    const [ax, ay] = at(0.08, o * 0.4);
    const [bx, by] = at(0.66, o);
    stroke(c, ax, ay, bx, by, 0.5, lo, 0.5);
  }
  // the curled tip, hanging over and throwing a shadow down the leaf
  const [tx, ty] = at(1, 0);
  disc(c, tx, ty + 3.5, w * 0.42, 2.5, PS.pit, 0.5);
  disc(c, tx, ty + 1.5, w * 0.46, 3, PS.deep, 0.5);
  disc(c, tx, ty + 1, w * 0.42, 2.5, hi, 0.5);
  disc(c, tx + w * 0.12, ty + 1.5, w * 0.26, 1.5, face, 0.5);
  B(c, tx - w * 0.2, ty - 1, w * 0.4, 0.5, PS.white);
};

const BARNACLES: readonly P[] = [[34, 552], [9, 574], [40, 600], [22, 618]];

/**
 * The broken column the courier stands on, massive and leaning: a moulded abacus slab with a shell boss, a Corinthian
 * capital (corner volutes, inner helices, two rows of acanthus), necking rings, and a heavy fluted shaft in the sand.
 * The slab is level and its top is at y = 470 where he stands; only the shaft leans.
 */
export const paintPerch = (c: Ctx) => {
  const S = PS;
  const top = 470;
  const CX0 = 55;
  /* the shaft: a flat shear, its foot further left than its neck */
  const SY = 534;
  const sx = (y: number) => 29 - (y - SY) * 0.11;
  const SWD = 52;
  const FL = [S.white, S.white, S.lite, S.lite, S.lite, S.mid, S.mid, S.shade];
  for (let y = SY; y < VH; y += 0.5) {
    const x = Math.round(sx(y) * 2) / 2;
    c.fillStyle = S.mid;
    c.fillRect(x, y, SWD, 0.5);
    for (let f = 0; f < 8; f++) {
      const fx = x + 1 + f * 6.4;
      c.fillStyle = FL[f] ?? S.mid;
      c.fillRect(fx, y, 3.5, 0.5);
      c.fillStyle = f < 2 ? S.lite : f < 5 ? S.mid : S.shade;
      c.fillRect(fx + 2.5, y, 1, 0.5);
      c.fillStyle = f < 5 ? S.shade : S.dark;
      c.fillRect(fx + 3.5, y, 1.5, 0.5);
      c.fillStyle = f < 5 ? S.dark : S.deep;
      c.fillRect(fx + 5, y, 0.5, 0.5);
    }
    c.fillStyle = S.deep;
    c.fillRect(x + SWD - 1.5, y, 1.5, 0.5);
  }
  // the shadow the capital throws on the top of the shaft, in steps
  for (let i = 0; i < 4; i++) {
    c.globalAlpha = 0.34 - i * 0.07;
    B(c, sx(SY), SY + i * 2.5, SWD, 2.5, S.pit);
  }
  c.globalAlpha = 1;
  // the flutes end in round heads under the necking
  for (let f = 0; f < 8; f++) disc(c, sx(SY) + 4.5 + f * 6.4, SY + 3.5, 1.5, 2, f < 5 ? S.dark : S.deep, 0.5);
  // drum joints, breaks and chips
  for (const jy of [578, 612]) {
    B(c, sx(jy), jy, SWD, 0.5, S.deep);
    B(c, sx(jy), jy + 0.5, SWD, 0.5, S.white);
  }
  for (let i = 0; i < 22; i++) B(c, sx(580) + 2 + hash(i, 91) * 46, 546 + hash(i, 93) * 90, 1 + hash(i, 95) * 2.5, 0.5, i % 3 ? S.deep : S.dark);
  stroke(c, sx(550) + 33, 541, sx(550) + 37, 552, 0.5, S.deep, 0.5);
  stroke(c, sx(550) + 37, 552, sx(550) + 34.5, 561, 0.5, S.deep, 0.5);
  stroke(c, sx(550) + 37, 552, sx(550) + 41, 557, 0.5, S.dark, 0.5);
  poly(c, [[sx(590) + SWD - 6, 584], [sx(590) + SWD, 581], [sx(590) + SWD, 594]], S.deep, 0.5);
  // weed draped down the lit side, clinging in dark clumps, and a strand from the neck
  const WEED = { base: '#3f6656', lite: '#6f9a6a', dark: '#274a3c' };
  for (let q = 0; q < 92; q++) {
    const x = sx(SY + q) + 1 + Math.sin(q * 0.17) * 3 + q * 0.02;
    const w = q < 70 ? 3 : 2;
    B(c, x, SY + 2 + q, w, 1, q % 7 < 5 ? WEED.base : WEED.dark);
    if (q % 9 === 3) B(c, x - 2, SY + 2 + q, 2.5, 2, WEED.dark);
    if (q % 9 === 7) B(c, x + w, SY + 2 + q, 2.5, 1.5, WEED.base);
    if (q % 11 === 5) B(c, x + 0.5, SY + 2 + q, 1, 1, WEED.lite);
  }
  for (let q = 0; q < 30; q++) B(c, sx(SY) + 44 + Math.sin(q * 0.3) * 1.5, SY + 1 + q, q < 20 ? 2 : 1, 1, q % 5 < 3 ? WEED.base : WEED.dark);
  const barnacle = (x: number, y: number, r: number) => {
    disc(c, x, y, r + 0.5, r + 0.5, S.deep, 0.5);
    disc(c, x, y, r, r, '#e6efe2', 0.5);
    disc(c, x, y, r * 0.45, r * 0.45, S.dark, 0.5);
  };
  for (const [bx, by] of BARNACLES) {
    barnacle(sx(by) + bx, by, 2);
    barnacle(sx(by) + bx + 3.5, by + 1.5, 1.5);
    barnacle(sx(by) + bx + 1, by + 3.5, 1.5);
    barnacle(sx(by) + bx - 2.5, by + 2, 1);
  }

  /* the necking: two rings, the upper one beaded */
  B(c, 26, 526, 58, 3, S.lite);
  B(c, 26, 526, 58, 0.5, S.white);
  B(c, 62, 526.5, 22, 2.5, S.mid);
  B(c, 27.5, 529, 55, 0.5, S.deep);
  B(c, 27.5, 529.5, 55, 3, S.mid);
  B(c, 27.5, 529.5, 30, 1, S.lite);
  B(c, 64, 530, 18.5, 2.5, S.shade);
  B(c, 28.5, 532.5, 53, 1.5, S.dark);
  for (let x = 28; x < 83; x += 3) B(c, x, 527, 1, 1.5, x < 62 ? S.mid : S.shade);

  /* the bell of the capital: dark behind the leaves, widening upward */
  poly(c, [[19, 479], [91, 479], [84, 500], [81, 526], [29, 526], [26, 500]], S.dark, 0.5);
  poly(c, [[58, 479], [91, 479], [84, 500], [81, 526], [60, 526]], S.deep, 0.5);
  B(c, 18, 479, 74, 3.5, S.pit);
  // stalks rising from behind the leaves to the corner volutes, and the inner pair to the helices
  bend(c, [43, 512], [34, 494], [20, 484], 3.5, S.deep);
  bend(c, [43, 512], [34, 494], [20, 484], 2.5, S.lite);
  bend(c, [42.5, 511], [33.5, 493.5], [20, 483.5], 0.5, S.white);
  bend(c, [67, 512], [76, 494], [90, 484], 3.5, S.pit);
  bend(c, [67, 512], [76, 494], [90, 484], 2.5, S.mid);
  bend(c, [66.5, 511], [75.5, 493.5], [89, 483.5], 0.5, S.lite);
  bend(c, [50, 512], [48, 500], [44, 492], 2.5, S.deep);
  bend(c, [50, 512], [48, 500], [44, 492], 1.5, S.lite);
  bend(c, [60, 512], [62, 500], [66, 492], 2.5, S.pit);
  bend(c, [60, 512], [62, 500], [66, 492], 1.5, S.mid);
  // the corner volutes: big scrolls under the slab's corners
  for (const [vx, lit, dir] of VOLUTES) {
    disc(c, vx, 491, 11, 11, S.pit, 0.5);
    disc(c, vx, 491, 10.5, 10.5, lit ? S.shade : S.dark, 0.5);
    spiral(c, vx, 491, 9.5, dir, S.deep, 2.5);
    spiral(c, vx, 491, 9.5, dir, lit ? S.lite : S.mid, 1.5);
    spiral(c, vx - 0.5, 490.5, 9.5, dir, lit ? S.white : S.lite, 0.5);
    disc(c, vx, 491, 2, 2, S.deep, 0.5);
    disc(c, vx, 491, 1.5, 1.5, lit ? S.white : S.lite, 0.5);
  }
  // the helices: smaller scrolls meeting under the middle of the slab
  for (const [vx, lit, dir] of HELICES) {
    disc(c, vx, 489.5, 6, 6, S.pit, 0.5);
    disc(c, vx, 489.5, 5.5, 5.5, lit ? S.shade : S.dark, 0.5);
    spiral(c, vx, 489.5, 5, dir, lit ? S.white : S.lite, 1, 1.4);
    disc(c, vx, 489.5, 1, 1, lit ? S.white : S.mid, 0.5);
  }
  // two rows of acanthus, the upper row taller, behind and between the lower, the outer leaves leaning out under the volutes
  acanthus(c, 26, 514, 13, 17, 0, -5);
  acanthus(c, 84, 514, 13, 17, 2, 5);
  acanthus(c, 40.5, 514, 13, 17, 0, -1.5);
  acanthus(c, 69.5, 514, 13, 17, 2, 1.5);
  acanthus(c, 55, 514, 14, 20, 1, 0);
  acanthus(c, 33, 526.5, 13, 13, 0, -3);
  acanthus(c, 77, 526.5, 13, 13, 2, 3);
  acanthus(c, 47.5, 526.5, 14, 14, 0, -0.5);
  acanthus(c, 62.5, 526.5, 14, 14, 1, 0.5);

  /* the abacus: a thick moulded slab, chipped at the corners, its top catching the light */
  poly(c, [[9, top], [98, top], [99.5, top + 2.5], [102, top + 3], [102.5, top + 5.5], [97, top + 9.5], [14, top + 9.5], [8, top + 5.5]], S.mid, 0.5);
  B(c, 9, top, 89, 2.5, S.white);
  B(c, 9, top + 2.5, 90, 1, S.lite);
  B(c, 8.5, top + 3.5, 93.5, 0.5, S.dark);
  B(c, 9, top + 4, 93, 2, S.lite);
  B(c, 62, top + 4, 40, 2, S.mid);
  B(c, 10.5, top + 6, 90, 0.5, S.shade);
  B(c, 12, top + 6.5, 87, 1.5, S.mid);
  B(c, 62, top + 6.5, 37, 1.5, S.shade);
  B(c, 14, top + 8, 83, 1.5, S.dark);
  B(c, 9, top, 2.5, 2, S.shade);
  B(c, 76, top + 0.5, 8, 0.5, S.lite);
  // chips and cracks
  poly(c, [[9, top], [14, top], [10.5, top + 3.5], [8, top + 3]], S.shade, 0.5);
  stroke(c, 38, top + 2, 41, top + 8, 0.5, S.deep, 0.5);
  stroke(c, 88, top + 1, 85.5, top + 7, 0.5, S.deep, 0.5);
  stroke(c, 85.5, top + 7, 87, top + 9, 0.5, S.deep, 0.5);
  // the shell boss in the middle of the slab's face
  disc(c, CX0, top + 6.5, 6, 6, S.pit, 0.5);
  disc(c, CX0, top + 6.5, 5.5, 5.5, S.dark, 0.5);
  scallop(c, CX0, top + 11, 5.5, S.lite, S.white, S.dark);
};
const VOLUTES: readonly (readonly [number, boolean, number])[] = [[18.5, true, -1], [91.5, false, 1]];
const HELICES: readonly (readonly [number, boolean, number])[] = [[46.5, true, 1], [63.5, false, -1]];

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
