// The lagoon behind the play: water bands and light shafts, the drowned palaces as pale flat layers,
// The sea bed and the things on it are in lagoonBed.ts.
// All of it is static and is baked once by lagoon.ts. Reference: refs/locked/scene_lagoon.png.
import { hash } from '../art/base';
import type { Ctx } from '../art/base';
import { B, arch, disc, poly, ring, stroke } from './lagoonKit';
import type { P } from './lagoonKit';
import { GROUND, VW } from './types';

export const SURFACE = 40;

/* ---------- water ---------- */

const BANDS: readonly (readonly [number, string])[] = [
  [SURFACE, '#27808a'],
  [70, '#247a84'],
  [110, '#22747f'],
  [160, '#206e7a'],
  [215, '#1e6876'],
  [275, '#1d6473'],
  [340, '#1c6071'],
  [420, '#1d6373'],
  [470, '#1f6876'],
];

export const paintWater = (c: Ctx) => {
  // above the surface line: the calm band the score slip sits on
  B(c, 0, 0, VW, SURFACE, '#3d97a1');
  for (let i = 0; i < 26; i++) {
    const y = 3 + Math.floor(hash(i, 3) * 15) * 2;
    const x = Math.floor(hash(i, 5) * VW);
    const w = 14 + Math.floor(hash(i, 7) * 40);
    B(c, x, y, w, 1, hash(i, 9) < 0.5 ? '#46a1aa' : '#398f9a');
  }
  B(c, 0, SURFACE - 5, VW, 1, '#4aa6ae');
  B(c, 0, SURFACE - 3, VW, 1.5, '#6dbfc2');
  B(c, 0, SURFACE - 1.5, VW, 1.5, '#2f8792');
  for (let i = 0; i < 30; i++) B(c, Math.floor(hash(i, 11) * VW), SURFACE - 3, 4 + hash(i, 13) * 10, 1, '#93d6d4');

  BANDS.forEach(([y, col], i) => {
    const next = BANDS[i + 1];
    const y1 = next ? next[0] : GROUND + 4;
    B(c, 0, y, VW, y1 - y, col);
    if (i > 0) {
      // a two-row checker softens the step between bands
      c.fillStyle = col;
      for (let x = 0; x < VW; x += 2) {
        c.fillRect(x, y - 1, 1, 1);
        if ((x / 2) % 2 === 0) c.fillRect(x + 1, y - 3, 1, 1);
      }
    }
  });

  // light shafts leaning down from the surface, each a flat translucent band that thins out with depth
  const shafts: readonly (readonly [number, number, number, number])[] = [
    [96, 26, 300, 0.05],
    [138, 14, 250, 0.07],
    [168, 34, 330, 0.055],
    [214, 10, 220, 0.07],
    [236, 24, 290, 0.05],
    [272, 12, 200, 0.045],
  ];
  for (const [x, w, len, a] of shafts) {
    // faint, and fading out in eight steps instead of ending on an edge
    for (let y = 0; y < len; y += 2) {
      const k = y / len;
      c.globalAlpha = a * 0.9 * (Math.ceil((1 - k * k) * 8) / 8);
      c.fillStyle = '#9fe6df';
      c.fillRect(Math.round(x - y * 0.3 - k * 3), SURFACE + y, Math.round(w + k * 6), 2);
    }
  }
  c.globalAlpha = 1;
};

/* ---------- the drowned palaces ---------- */

type Tone = { body: string; line: string; lite: string; hole: string };

const balustrade = (c: Ctx, x: number, y: number, w: number, h: number, k: Tone) => {
  B(c, x, y, w, 1.5, k.lite);
  B(c, x, y + h - 1, w, 1, k.lite);
  for (let i = x + 1; i < x + w - 1; i += 3) B(c, i, y + 1.5, 1, h - 2.5, k.line);
};

const quatrefoil = (c: Ctx, cx: number, cy: number, r: number, k: Tone) => {
  ring(c, cx, cy, r, 1, k.lite, 0.5);
  const d = r * 0.36;
  const s = r * 0.3;
  disc(c, cx - d, cy, s, s, k.hole, 0.5);
  disc(c, cx + d, cy, s, s, k.hole, 0.5);
  disc(c, cx, cy - d, s, s, k.hole, 0.5);
  disc(c, cx, cy + d, s, s, k.hole, 0.5);
};

/** A Venetian Gothic window: pointed head with a little finial, a lighter frame, a darker recess. */
const gothic = (c: Ctx, x: number, y: number, w: number, h: number, k: Tone, bars = false) => {
  const rise = w * 0.95;
  arch(c, x - 1.5, y - 2, w + 3, h + 2, rise + 2, k.lite, 0.5);
  arch(c, x, y, w, h, rise, k.hole, 0.5);
  B(c, x + w / 2 - 0.5, y - 5, 1, 3.5, k.lite);
  disc(c, x + w / 2, y - 6, 1.5, 1.5, k.lite, 0.5);
  if (bars) {
    for (let i = 1; i < 4; i++) B(c, x + (w * i) / 4 - 0.25, y + 4, 0.5, h - 4, k.body);
    for (let j = y + rise * 0.7; j < y + h; j += 6) B(c, x, j, w, 0.5, k.body);
  }
};

const arcade = (c: Ctx, x: number, y: number, w: number, h: number, n: number, k: Tone) => {
  const bay = w / n;
  for (let i = 0; i < n; i++) {
    const bx = x + i * bay;
    arch(c, bx + 1, y - 1, bay - 2, h + 1, bay * 0.75, k.lite, 0.5);
    arch(c, bx + 2, y, bay - 4, h, bay * 0.7, k.hole, 0.5);
  }
  for (let i = 0; i <= n; i++) {
    const px = x + i * bay;
    B(c, px - 1, y + bay * 0.7, 2, h - bay * 0.7, k.body);
    B(c, px - 2, y + bay * 0.7 - 1, 4, 1.5, k.lite);
    B(c, px - 0.5, y + bay * 0.7 + 1, 0.5, h - bay * 0.7 - 1, k.lite);
  }
};

/** The Venetian Gothic loggia: slender shafts with capitals, each arch head filled with a pierced trefoil. */
const traceried = (c: Ctx, x: number, y: number, w: number, h: number, n: number, k: Tone) => {
  const bay = w / n;
  const spring = Math.round(bay * 0.72);
  for (let i = 0; i < n; i++) {
    const bx = x + i * bay;
    const mx = bx + bay / 2;
    arch(c, bx + 0.5, y - 1.5, bay - 1, spring + 1.5, bay * 0.8, k.lite, 0.5);
    arch(c, bx + 1.5, y, bay - 3, spring, bay * 0.74, k.body, 0.5);
    B(c, bx + 2, y + spring, bay - 4, h - spring, k.hole);
    // the trefoil: one lobe above, two below, and the opening running up into it
    disc(c, mx, y + 5.5, 3, 3, k.hole, 0.5);
    disc(c, mx - 3.5, y + 10.5, 3, 3, k.hole, 0.5);
    disc(c, mx + 3.5, y + 10.5, 3, 3, k.hole, 0.5);
    B(c, mx - 2.5, y + 7, 5, spring - 7, k.hole);
    B(c, mx - 5.5, y + 12, 11, spring - 12, k.hole);
    B(c, mx - 0.25, y + 1, 0.5, 2, k.lite);
    disc(c, mx, y - 3, 1.25, 1.25, k.lite, 0.5);
    B(c, mx - 0.5, y - 2.5, 1, 2, k.lite);
  }
  for (let i = 0; i <= n; i++) {
    const px = x + i * bay;
    B(c, px - 2, y + spring, 4, h - spring, k.hole);
    B(c, px - 0.75, y + spring + 2, 1.5, h - spring - 2, k.lite);
    B(c, px + 0.25, y + spring + 2, 0.5, h - spring - 2, k.body);
    B(c, px - 2.5, y + spring - 1, 5, 1.5, k.lite);
    B(c, px - 1.5, y + spring + 0.5, 3, 1.5, k.body);
    B(c, px - 1.5, y + spring + 0.5, 3, 0.5, k.line);
  }
};

const paintFarthest = (c: Ctx) => {
  // the palest, farthest wall: a ruined loggia glowing in the distance
  const k: Tone = { body: '#6fbfca', line: '#5fb0bd', lite: '#8dd5da', hole: '#9adfe1' };
  poly(c, [[112, GROUND], [112, 398], [124, 398], [124, 388], [140, 388], [140, 380], [153, 380], [153, 394], [170, 394], [170, 386], [186, 386], [198, 400], [210, 400], [210, GROUND]], k.body);
  B(c, 124, 388, 29, 1, k.lite);
  B(c, 153, 394, 33, 1, k.lite);
  for (let i = 0; i < 3; i++) {
    const x = 126 + i * 27;
    arch(c, x - 1, 417, 22, 110, 18, k.lite, 0.5);
    arch(c, x, 418.5, 20, 110, 17, k.hole, 0.5);
    B(c, x + 9.5, 404, 1, 6, k.lite);
    ring(c, x + 10, 408, 3, 1, k.lite, 0.5);
  }
  B(c, 112, 412, 98, 1, k.line);
  // a paler slab further off still, behind the gap
  B(c, 96, 440, 20, 80, '#7fcad3');
  arch(c, 100, 452, 12, 70, 9, '#9adfe1', 0.5);
};

const paintMidLeft = (c: Ctx) => {
  // a house with a Venetian flared chimney, between the palace and the far loggia
  const k: Tone = { body: '#58a9b6', line: '#4b9aa8', lite: '#6dbcc6', hole: '#4792a1' };
  poly(c, [[60, GROUND], [60, 352], [84, 360], [108, 368], [116, 372], [116, 404], [126, 410], [126, GROUND]], k.body);
  B(c, 60, 352, 2, 4, k.lite);
  stroke(c, 60, 352.5, 116, 372, 1, k.lite, 0.5);
  // chimneys: a straight flue with the flared Venetian bell top
  const chimney = (x: number, top: number, base: number) => {
    B(c, x, top + 6, 5, base - top - 6, k.body);
    poly(c, [[x - 2, top], [x + 7, top], [x + 5.5, top + 6], [x - 0.5, top + 6]], k.body, 0.5);
    B(c, x - 2, top, 9, 1, k.lite);
    B(c, x, top + 6, 0.5, base - top - 6, k.lite);
  };
  chimney(95, 336, 366);
  poly(c, [[108, 368], [110.5, 342], [113, 368]], k.body, 0.5);
  const wins: readonly P[] = [[72, 384], [92, 392], [106, 400]];
  for (const [x, y] of wins) {
    arch(c, x, y, 6, 12, 4, k.hole, 0.5);
    B(c, x - 1, y + 12, 8, 1, k.lite);
  }
  B(c, 60, 430, 66, 1, k.line);
  arch(c, 86, 448, 16, 70, 10, k.hole, 0.5);
  arch(c, 108, 452, 12, 70, 8, k.hole, 0.5);
};

const paintLeftPalace = (c: Ctx) => {
  const k: Tone = { body: '#3f909c', line: '#33808d', lite: '#56a7b2', hole: '#2c7684' };
  B(c, 0, 264, 64, GROUND - 264, k.body);
  // the gable and its cornice
  poly(c, [[0, 240], [66, 262], [66, 264], [0, 264]], '#4799a5', 0.5);
  stroke(c, 0, 240.5, 66, 262.5, 1, k.lite, 0.5);
  B(c, 0, 264, 67, 2.5, k.lite);
  B(c, 0, 266.5, 66, 1, k.line);
  for (let x = 2; x < 64; x += 5) B(c, x, 268, 2.5, 2, k.lite);
  B(c, 60, 270, 1, 78, k.lite);
  B(c, 62.5, 270, 1.5, 78, k.line);
  // upper storey: one tall window in a framed panel, with its balcony
  B(c, 14, 274, 34, 1, k.line);
  B(c, 14, 274, 1, 72, k.line);
  B(c, 47, 274, 1, 72, k.line);
  gothic(c, 22, 290, 20, 40, k);
  ring(c, 32, 281.5, 3, 1, k.lite, 0.5);
  B(c, 20.5, 308, 1, 22, k.lite);
  B(c, 42.5, 308, 1, 22, k.lite);
  B(c, 17, 330, 30, 2, k.lite);
  balustrade(c, 18, 332, 28, 11, k);
  B(c, 16, 343, 32, 2, k.lite);
  B(c, 18, 345, 3, 3, k.line);
  B(c, 43, 345, 3, 3, k.line);
  // string course, then the traceried loggia
  B(c, 0, 348, 66, 2, k.lite);
  B(c, 0, 350, 64, 1, k.line);
  for (const cx of [10, 32, 54]) quatrefoil(c, cx, 359, 6, k);
  traceried(c, -1, 368, 66, 44, 3, k);
  B(c, 0, 366, 64, 0.5, k.line);
  balustrade(c, 0, 400, 64, 12, k);
  B(c, 0, 412, 66, 2.5, k.lite);
  B(c, 0, 414.5, 64, 1, k.line);
  // ground storey: wide water-gate arches
  arch(c, -8, 432, 30, 90, 15, k.lite, 0.5);
  arch(c, -6.5, 433.5, 27, 90, 13.5, k.hole, 0.5);
  arch(c, 30, 432, 30, 90, 15, k.lite, 0.5);
  arch(c, 31.5, 433.5, 27, 90, 13.5, k.hole, 0.5);
  B(c, 23, 447, 6, 73, k.body);
  B(c, 22, 446, 8, 1.5, k.lite);
  // weathering: a few darker courses
  for (let i = 0; i < 14; i++) B(c, 2 + hash(i, 41) * 54, 272 + hash(i, 43) * 70, 3 + hash(i, 45) * 5, 0.5, k.line);
};

const paintRightPalace = (c: Ctx) => {
  const k: Tone = { body: '#4a9ea9', line: '#3c8a97', lite: '#64b5be', hole: '#367f8e' };
  const x0 = 204;
  const x1 = 290;
  B(c, x0, 288, x1 - x0, GROUND - 288, k.body);
  // the parapet of pointed merlons, and the corner pinnacle
  for (let x = x0 + 12; x < x1; x += 13) {
    poly(c, [[x, 288], [x, 280], [x + 2, 280], [x + 2, 276], [x + 5, 268], [x + 8, 276], [x + 8, 280], [x + 10, 280], [x + 10, 288]], k.body, 0.5);
    arch(c, x + 3.5, 280, 3, 6, 2.5, k.hole, 0.5);
    B(c, x + 4.5, 265, 1, 3, k.body);
  }
  B(c, x0, 266, 7, 22, k.body);
  poly(c, [[x0 - 0.5, 266], [x0 + 3.5, 250], [x0 + 7.5, 266]], k.body, 0.5);
  B(c, x0 + 3, 246, 1, 5, k.body);
  B(c, x0 - 1, 266, 9, 1, k.lite);
  arch(c, x0 + 2, 272, 3, 12, 2.5, k.hole, 0.5);
  B(c, x0 - 1, 288, x1 - x0 + 1, 2.5, k.lite);
  B(c, x0, 290.5, x1 - x0, 1, k.line);
  // the corner shaft with its rings
  B(c, x0 + 1, 291.5, 3, GROUND - 291, k.line);
  B(c, x0 + 1.5, 291.5, 1, GROUND - 291, k.lite);
  for (let y = 300; y < 470; y += 22) B(c, x0, y, 5, 2, k.lite);
  // the upper wall: a roundel and the great traceried window
  ring(c, 232, 309, 7, 1.5, k.lite, 0.5);
  disc(c, 232, 309, 4.5, 4.5, k.hole, 0.5);
  B(c, 231.75, 304.5, 0.5, 9, k.lite);
  B(c, 227.5, 308.75, 9, 0.5, k.lite);
  gothic(c, 243, 326, 32, 44, k, true);
  B(c, 240, 370, 38, 2, k.lite);
  B(c, 241, 372, 36, 1, k.line);
  // diaper pattern of the wall, the faintest of lozenges
  for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) {
    const px = 212 + i * 9 + (j % 2) * 4.5;
    const py = 296 + j * 10;
    if (px > 222 && px < 280 && py > 318 && py < 374) continue;
    if (Math.hypot(px - 232, py - 309) < 10) continue;
    B(c, px, py, 1, 1, k.line);
  }
  // string course and the band of quatrefoil tracery
  B(c, x0, 386, x1 - x0, 2.5, k.lite);
  B(c, x0, 388.5, x1 - x0, 1, k.line);
  B(c, x0 + 5, 390, x1 - x0 - 5, 28, '#44959f');
  for (const cx of [222, 244, 266, 288]) {
    quatrefoil(c, cx, 403, 9, k);
    B(c, cx + 10.5, 390, 1, 28, k.lite);
  }
  B(c, x0, 418, x1 - x0, 2, k.lite);
  // the loggia: slim columns, ogee arches, a balustrade
  arcade(c, 211, 424, 88, 40, 4, k);
  balustrade(c, 211, 452, 80, 11, k);
  B(c, x0, 463, x1 - x0, 2.5, k.lite);
  B(c, x0, 465.5, x1 - x0, 1, k.line);
  // the ground arcade
  arch(c, 212, 476, 30, 50, 17, k.lite, 0.5);
  arch(c, 213.5, 477.5, 27, 50, 15.5, k.hole, 0.5);
  arch(c, 250, 476, 30, 50, 17, k.lite, 0.5);
  arch(c, 251.5, 477.5, 27, 50, 15.5, k.hole, 0.5);
  B(c, 243, 492, 6, 30, k.body);
  B(c, 242, 491, 8, 1.5, k.lite);
  for (let i = 0; i < 12; i++) B(c, 210 + hash(i, 51) * 66, 294 + hash(i, 53) * 90, 3 + hash(i, 55) * 5, 0.5, k.line);
};

export const paintPalaces = (c: Ctx) => {
  paintFarthest(c);
  paintMidLeft(c);
  paintLeftPalace(c);
  paintRightPalace(c);
  // the dark near rise of silt in front of the palaces, with mooring poles
  const d = '#1a5767';
  const dl = '#216273';
  poly(c, [[56, GROUND + 6], [56, 494], [70, 488], [92, 490], [110, 498], [130, 502], [150, 494], [176, 490], [200, 496], [226, 500], [250, 496], [290, 500], [290, GROUND + 6]], d);
  stroke(c, 70, 488.5, 92, 490.5, 1, dl, 0.5);
  stroke(c, 150, 494.5, 176, 490.5, 1, dl, 0.5);
  // bricole: bundles of three oak poles
  const pole = (x: number, top: number, lean: number) => {
    poly(c, [[x + lean, top], [x + lean + 2.5, top], [x + 2.5, 500], [x, 500]], d, 0.5);
    B(c, x + lean - 0.5, top + 3, 3.5, 1, dl);
  };
  pole(160, 470, 2);
  pole(164, 464, 0);
  pole(168, 472, -2);
  pole(214, 478, 3);
  pole(196, 482, -1);
  pole(134, 486, 1);
};

