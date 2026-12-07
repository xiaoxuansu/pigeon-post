// The rescue screen in Chang'an, Tang China, about 750, at sunset: drawn in code to match refs/locked/scene_changan.png.
// Strictly flat side elevation. Everything that does not move is baked once into two offscreen canvases
// (behind the flight, in front of it); a frame is two drawImage calls and a handful of small marks.
import { PAL, R, canvasOf, hash } from '../art/base';
import type { Ctx } from '../art/base';
import { paintPigeon } from '../art/cast';
import { lantern } from '../art/world';
import { GROUND, RACK, VH, VW, holeTop } from './types';
import type { Pose, Scene } from './types';
import { wakerOf } from './wake';
import { wake } from './changanWake';

/* ---------- palette, taken from the locked picture ---------- */

const INK = '#1a1016';
const NIGHT = '#060b1a'; // the foreground silhouettes
const RED = '#c8371b';
const RED_L = '#e8582c';
const RED_H = '#f47a3c';
const RED_D = '#8f2414';
const RED_DD = '#5a1410';
const GOLD = '#f2c14e';
const GOLD_L = '#ffe9a8';
const GOLD_D = '#b98420';
const GOLD_DD = '#6a4614';
const WALL = '#ecdfcc';
const WALL_S = '#cdb6a4';
const WALL_D = '#a89084';
const T_OUT = '#1c2a2c'; // glazed tile: outline
const T_TR = '#2f4a48'; // the trough between two ribs
const T_TR_D = '#263c3c';
const T_RIB_D = '#557a60';
const T_RIB = '#6f9670';
const T_RIB_L = '#93b888';
const T_RIDGE = '#476659';
const STONE = '#c6ae98';
const STONE_L = '#e2cfb4';
const STONE_S = '#a08a7a';
const STONE_D = '#6e5a56';

/* ---------- small tools ---------- */

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const half = (v: number) => Math.round(v * 2) / 2;

/** A filled disc built of half-unit rows. */
const disc = (c: Ctx, cx: number, cy: number, r: number, col: string) => {
  for (let dy = -r; dy < r; dy += 0.5) {
    const w = half(Math.sqrt(Math.max(0, r * r - (dy + 0.25) * (dy + 0.25))));
    if (w > 0) R(c, cx - w, cy + dy, w * 2, 0.5, col);
  }
};
type Lamp = { x: number; y: number; drop: number };
/** A lantern to hang at x, y on a cord `drop` long: it is drawn every frame, swinging, so only its place is kept. */
const hang = (lamps: Lamp[], x: number, y: number, drop: number) => {
  lamps.push({ x, y, drop });
};
/** A checker of one-unit cells: level 1 = a quarter, 2 = half, 3 = three quarters. */
const dither = (c: Ctx, x: number, y: number, w: number, h: number, col: string, level: number, inside?: (px: number, py: number) => boolean) => {
  c.fillStyle = col;
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const px = Math.floor(x) + i, py = Math.floor(y) + j;
      const on = level === 1 ? (px & 1) === 0 && (py & 1) === 0 : level === 2 ? ((px + py) & 1) === 0 : !((px & 1) === 1 && (py & 1) === 1);
      if (on && (!inside || inside(px + 0.5, py + 0.5))) c.fillRect(px, py, 1, 1);
    }
  }
};

/* ---------- glazed tile ---------- */

/** One half-unit column of a tiled roof, from yTop to yBot. `k` counts half units along the roof, `per` is the rib spacing in half units. */
const tileCol = (c: Ctx, x: number, yTop: number, yBot: number, k: number, per: number) => {
  if (yBot <= yTop) return;
  const f = (((k % per) + per) % per) / per;
  const rib = f >= 0.1 && f < 0.5;
  const col = f < 0.1 ? T_OUT : f < 0.2 ? T_RIB_D : f < 0.36 ? T_RIB_L : f < 0.5 ? T_RIB : f < 0.6 ? T_OUT : f < 0.85 ? T_TR : T_TR_D;
  R(c, x, yTop, 0.5, yBot - yTop, col);
  if (rib) {
    // the joints of the half-round tiles
    const off = hash(Math.floor(k / per), 7) * 3;
    for (let y = yTop + 2 + off; y < yBot - 1; y += 5) R(c, x, y, 0.5, 0.5, f < 0.36 ? T_RIB : T_RIB_D);
  } else if (f >= 0.6 && yBot - yTop > 4) R(c, x, yTop, 0.5, 1, T_TR_D);
};
/** The round tile ends along an eave: a drip tile under every rib. Two units tall. */
const endCol = (c: Ctx, x: number, y: number, k: number, per: number) => {
  const f = (((k % per) + per) % per) / per;
  const rib = f >= 0.1 && f < 0.5;
  R(c, x, y, 0.5, 2, T_OUT);
  if (rib) {
    R(c, x, y + 0.5, 0.5, 1, f < 0.36 ? T_RIB_L : T_RIB_D);
    if (f >= 0.2 && f < 0.36) R(c, x, y + 0.5, 0.5, 0.5, '#b4d2a0');
  } else if (f >= 0.6) R(c, x, y, 0.5, 1, T_TR_D);
};
/** A row of square rafter ends on a red fascia. */
const fasciaCol = (c: Ctx, x: number, y: number, h: number, k: number) => {
  R(c, x, y, 0.5, h, RED_D);
  R(c, x, y, 0.5, 0.5, RED);
  const m = ((k % 6) + 6) % 6;
  if (m < 3 && h >= 1.5) {
    R(c, x, y + 0.5, 0.5, Math.min(1.5, h - 1), m === 0 ? GOLD_L : m === 1 ? GOLD : GOLD_D);
  }
  R(c, x, y + h - 0.5, 0.5, 0.5, RED_DD);
};

/* ---------- timber ---------- */

const post = (c: Ctx, x: number, y: number, w: number, h: number) => {
  R(c, x, y, w, h, RED);
  R(c, x, y, 0.5, h, RED_DD);
  R(c, x + 0.5, y, 1, h, RED_H);
  R(c, x + 1.5, y, 1, h, RED_L);
  R(c, x + w - 2, y, 1.5, h, RED_D);
  R(c, x + w - 0.5, y, 0.5, h, RED_DD);
};
const beam = (c: Ctx, x: number, y: number, w: number, h: number) => {
  R(c, x, y, w, h, RED);
  R(c, x, y, w, 0.5, RED_DD);
  R(c, x, y + 0.5, w, 0.5, RED_H);
  R(c, x, y + h - 1, w, 0.5, RED_D);
  R(c, x, y + h - 0.5, w, 0.5, RED_DD);
};
/** A bracket set (dougong) eight units tall, widest at the top, on a gilt bearing block. `left` adds arms stepping out to hold a corner. */
const dougong = (c: Ctx, cx: number, y: number, left = 0, right = 0) => {
  const arm = (x0: number, x1: number, yy: number, hh: number) => {
    R(c, x0, yy, x1 - x0, hh, RED_DD);
    R(c, x0 + 0.5, yy, x1 - x0 - 1, hh - 0.5, RED_L);
    R(c, x0 + 0.5, yy, x1 - x0 - 1, 0.5, RED_H);
    // gilt bearing blocks at both ends and the middle
    R(c, x0, yy - 0.5, 2, 1.5, GOLD_DD);
    R(c, x0 + 0.5, yy - 0.5, 1, 1, GOLD);
    R(c, x1 - 2, yy - 0.5, 2, 1.5, GOLD_DD);
    R(c, x1 - 1.5, yy - 0.5, 1, 1, GOLD);
  };
  arm(cx - 7 - left, cx + 7 + right, y + 0.5, 2);
  arm(cx - 5 - left * 0.6, cx + 5 + right * 0.6, y + 3, 2);
  arm(cx - 3, cx + 3, y + 5.5, 1.5);
  R(c, cx - 1, y, 2, 6, RED_D);
  R(c, cx - 1, y, 1, 6, RED);
  R(c, cx - 2.5, y + 6.5, 5, 1.5, GOLD_DD); // the big block on the post
  R(c, cx - 2, y + 6.5, 4, 1, GOLD);
  R(c, cx - 2, y + 6.5, 2, 0.5, GOLD_L);
};
/** The inverted-V strut of Tang halls (renzi gong), between two bracket sets. */
const renzi = (c: Ctx, cx: number, y: number, h: number) => {
  for (let k = 0; k < h * 2; k++) {
    const d = k * 0.7;
    R(c, cx - d - 1.5, y + k / 2, 2, 0.5, RED_D);
    R(c, cx + d - 0.5, y + k / 2, 2, 0.5, RED_D);
    R(c, cx - d - 1, y + k / 2, 1, 0.5, RED_L);
    R(c, cx + d, y + k / 2, 1, 0.5, RED);
  }
  R(c, cx - 1.5, y - 1, 3, 1.5, GOLD_DD);
  R(c, cx - 1, y - 1, 2, 1, GOLD);
};

/* ---------- the sky ---------- */

// Flat bands of colour as in the locked picture; each melts into the next through a broad screen of checker.
// [top of the flat band, depth of the screen above it, colour]
export const BANDS: [number, number, string][] = [
  [0, 0, '#ca6569'], [98, 30, '#e3786e'], [190, 26, '#f69172'], [232, 18, '#fda86f'], [292, 22, '#ffc772'], [340, 22, '#fde281'],
];
const streak = (c: Ctx, x: number, y: number, w: number, col: string, hi: string, seed: number) => {
  R(c, x + w * 0.1, y, w * 0.8, 1, col);
  R(c, x, y + 1, w, 1, col);
  R(c, x + w * (0.2 + hash(seed, 1) * 0.2), y - 1, w * 0.3, 1, col);
  R(c, x + w * 0.55, y - 0.5, w * 0.2, 0.5, col);
  R(c, x + w * 0.05, y + 2, w * (0.5 + hash(seed, 2) * 0.3), 0.5, col);
  R(c, x + w * 0.15, y, w * 0.5, 0.5, hi);
};
const SUN = { x: 180, y: 388, r: 27 };
const sky = (c: Ctx) => {
  for (let i = 0; i < BANDS.length; i++) {
    const b = BANDS[i];
    const n = BANDS[i + 1];
    if (!b) continue;
    R(c, 0, b[0] - b[1], VW, (n ? n[0] : GROUND) - b[0] + b[1], b[2]);
    if (i === 0) continue;
    // the screen: a quarter, a half, three quarters of the old colour left showing
    const prev = BANDS[i - 1]?.[2] ?? b[2];
    const q = Math.round(b[1] * 0.3);
    dither(c, 0, b[0] - b[1], VW, q, prev, 3);
    dither(c, 0, b[0] - b[1] + q, VW, b[1] - q * 2, prev, 2);
    dither(c, 0, b[0] - q, VW, q, prev, 1);
  }
  // thin clouds lying flat in the light
  streak(c, 0, 257, 118, '#fbb77c', '#fdc68c', 1);
  streak(c, 206, 216, 84, '#f9a47c', '#fbb288', 2);
  streak(c, 228, 311, 36, '#ffd68c', '#ffe2a4', 3);
  streak(c, 36, 381, 52, '#f6b678', '#f9c488', 4);
  streak(c, 236, 384, 50, '#f6b878', '#f9c688', 5);
  streak(c, 0, 322, 96, '#ffd890', '#ffe6a8', 6);
  streak(c, 132, 150, 60, '#ec8674', '#f0927c', 7);
  // the sun, low and pale, one flat tone: the hills cut it
  disc(c, SUN.x, SUN.y, SUN.r, '#ffecaa');
};

/* ---------- the far layers: hills, the city, the tree line ---------- */

/** A range of hills: rounded peaks ([x, height, half-width]) on a rolling base. */
const peaks = (c: Ctx, base: number, ps: [number, number, number][], seed: number, col: string, lit?: string) => {
  for (let x = 0; x < VW; x += 0.5) {
    let a = Math.sin(x * 0.043 + seed * 3.1) * 2.2 + Math.sin(x * 0.097 + seed) * 1.1;
    for (const [px, h, w] of ps) {
      const d = Math.abs(x - px) / w;
      if (d < 1) a += h * Math.pow(Math.cos((d * Math.PI) / 2), 1.6);
    }
    const y = half(base - a);
    R(c, x, y, 0.5, GROUND - y, col);
    if (lit) R(c, x, y, 0.5, 1, lit);
  }
};
/** A far building as one flat tone: a hip roof with lifted ends on a hall. */
const farHall = (c: Ctx, cx: number, y: number, w: number, col: string, pale: string) => {
  const h = Math.round(w * 0.22);
  for (let i = 0; i < h * 2; i++) {
    const k = i / (h * 2);
    const half_ = w * (0.2 + 0.3 * Math.pow(k, 1.7));
    R(c, cx - half_, y + i / 2, half_ * 2, 0.5, col);
  }
  // lifted eave ends, owl-tail ridge ends
  R(c, cx - w * 0.5 - 2, y + h - 1.5, 3, 1, col);
  R(c, cx + w * 0.5 - 1, y + h - 1.5, 3, 1, col);
  R(c, cx - w * 0.5 - 3, y + h - 2.5, 2, 1, col);
  R(c, cx + w * 0.5 + 1, y + h - 2.5, 2, 1, col);
  R(c, cx - w * 0.2 - 1, y - 2.5, 2, 3, col);
  R(c, cx + w * 0.2 - 1, y - 2.5, 2, 3, col);
  R(c, cx - w * 0.2 - 2, y - 3.5, 2, 1.5, col);
  R(c, cx + w * 0.2, y - 3.5, 2, 1.5, col);
  // the hall under it: a pale colonnade between two beams
  R(c, cx - w * 0.42, y + h, w * 0.84, 14, col);
  R(c, cx - w * 0.42, y + h + 3, w * 0.84, 5, pale);
  for (let i = 0; i <= 8; i++) R(c, cx - w * 0.42 + (i * w * 0.84) / 8 - 0.5, y + h + 3, 1, 5, col);
  R(c, cx - w * 0.42, y + h + 5, w * 0.84, 0.5, col);
};
const farPagoda = (c: Ctx, cx: number, top: number, col: string) => {
  R(c, cx - 0.5, top, 1, 11, col);
  R(c, cx - 2, top + 3, 4, 1, col);
  R(c, cx - 1.5, top + 5.5, 3, 1, col);
  R(c, cx - 2.5, top + 8, 5, 1, col);
  let y = top + 11;
  for (let s = 0; s < 7; s++) {
    const w = 15 + s * 4.3;
    // roof: a peak, a spread, lifted tips
    R(c, cx - w * 0.3, y, w * 0.6, 1, col);
    R(c, cx - w * 0.42, y + 1, w * 0.84, 1, col);
    R(c, cx - w * 0.52, y + 2, w * 1.04, 1, col);
    R(c, cx - w * 0.6, y + 3, w * 1.2, 1.5, col);
    R(c, cx - w * 0.6 - 1.5, y + 2.5, 2, 1, col);
    R(c, cx + w * 0.6 - 0.5, y + 2.5, 2, 1, col);
    R(c, cx - w * 0.6 - 2.5, y + 1.5, 1.5, 1, col);
    R(c, cx + w * 0.6 + 1, y + 1.5, 1.5, 1, col);
    const bh = 7 + s * 0.9;
    R(c, cx - w * 0.36, y + 4.5, w * 0.72, bh, col);
    y += 4.5 + bh;
  }
  R(c, cx - 26, y, 52, GROUND - y, col);
};
const treeLine = (c: Ctx, base: number, seed: number, col: string, r0: number, r1: number, step: number) => {
  for (let x = -6; x < VW + 6; x += step) {
    const k = Math.round(x);
    const r = r0 + hash(k, seed) * (r1 - r0);
    disc(c, x + hash(k, seed + 1) * 4, base - hash(k, seed + 2) * 5, r, col);
    // a spiky crown here and there
    if (hash(k, seed + 3) > 0.6) {
      const tx = x + hash(k, seed + 4) * 5;
      R(c, tx, base - r - 5, 1, 4, col);
      R(c, tx - 1, base - r - 3, 3, 1.5, col);
      R(c, tx - 2, base - r - 1, 5, 2, col);
    }
  }
  R(c, 0, base, VW, GROUND - base, col);
};
const farCity = (c: Ctx) => {
  peaks(c, 412, [[96, 40, 62], [20, 16, 40], [262, 22, 54], [352, 34, 50], [190, 8, 40]], 2.2, '#a2c7b6', '#b9d6c0');
  dither(c, 0, 426, VW, 6, '#8fbcb0', 2);
  peaks(c, 432, [[24, 26, 50], [150, 12, 46], [300, 34, 62], [226, 14, 30]], 5.3, '#72ada9', '#86bcb3');
  dither(c, 0, 446, VW, 5, '#62a0a2', 2);
  peaks(c, 452, [[70, 10, 60], [200, 6, 50], [330, 12, 50]], 8.9, '#4f8f96');
  // the city in the haze: a great pagoda, halls, a wall
  farPagoda(c, 219, 391, '#6c8690');
  farHall(c, 128, 458, 58, '#3f7a84', '#7c9a98');
  farHall(c, 262, 472, 34, '#3f7a84', '#6f9296');
  R(c, 0, 486, VW, 6, '#3f7a84');
  for (let x = 2; x < VW; x += 7) R(c, x, 484.5, 4, 1.5, '#3f7a84'); // the battlements of the ward wall
  dither(c, 0, 490, VW, 4, '#3a7077', 2);
};
const farTrees = (c: Ctx) => {
  treeLine(c, 500, 11, '#3a7077', 4, 7, 9);
  treeLine(c, 510, 31, '#2b5a64', 3.5, 6.5, 8);
};
const far = (c: Ctx) => {
  farCity(c);
  farTrees(c);
};

/* ---------- the terrace, the brazier ---------- */

const BRAZIER = { x: 237, y: GROUND }; // under the column of hot air the rules use (src/game/rescue.ts BRAZIER, x 206 to 268)
/** A lotus roundel cut in stone, as on the paving bricks of the Tang palaces: eight petals round a seed head. */
const roundel = (c: Ctx, cx: number, cy: number, warm: boolean) => {
  disc(c, cx, cy, 8.5, '#3a2c34');
  disc(c, cx, cy, 8, warm ? '#b0907a' : '#8c7870');
  disc(c, cx, cy, 7, warm ? '#7c5e52' : '#5e4e4c');
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
    const px = half(cx + Math.cos(a) * 4.2), py = half(cy + Math.sin(a) * 4.2);
    disc(c, px, py, 2, warm ? '#c8a488' : '#a08c82');
    R(c, px - 1, py - 1.5, 1.5, 1, warm ? '#f0cc9c' : '#bca89a');
    R(c, px - 0.25, py + 0.5, 0.5, 1, warm ? '#8c6a5a' : '#6e5c58');
  }
  disc(c, cx, cy, 2.5, '#3a2c34');
  disc(c, cx, cy, 2, warm ? '#e8c08c' : '#b8a496');
  for (const [dx, dy] of [[-1, -1], [0.5, -1], [-1, 0.5], [0.5, 0.5]]) R(c, cx + (dx ?? 0), cy + (dy ?? 0), 0.5, 0.5, '#5e4e4c');
};
const WALL_TOP = GROUND + 12, WALL_BOT = GROUND + 54;
const terrace = (c: Ctx) => {
  R(c, 0, GROUND, VW, VH - GROUND, '#171624');
  // the retaining wall: courses of grey brick, going dark toward the garden below
  for (let row = 0; row < 7; row++) {
    const y = WALL_TOP + row * 6;
    for (let i = -1; i < 20; i++) {
      const x = i * 20 + (row & 1 ? 10 : 0);
      const h = hash(i, row + 40);
      const base = h > 0.8 ? '#84706a' : h < 0.2 ? '#665450' : '#75615b';
      R(c, x, y, 20, 6, base);
      R(c, x, y, 20, 0.5, '#8c7870');
      R(c, x, y + 5.5, 20, 0.5, '#4c3c40');
      R(c, x + 19.5, y, 0.5, 6, '#4c3c40');
      if (h > 0.9) R(c, x + 4, y + 2, 5, 0.5, '#5a4846');
    }
  }
  // moss and weather
  for (let i = 0; i < 70; i++) R(c, hash(i, 91) * VW, WALL_TOP + 1 + hash(i, 92) * 38, 1 + hash(i, 93) * 2.5, 0.5, hash(i, 94) > 0.45 ? '#5d6a58' : '#5a4846');
  for (let i = 0; i < 9; i++) {
    const mx = hash(i, 95) * VW, my = WALL_TOP + 26 + hash(i, 96) * 12;
    dither(c, mx, my, 7 + hash(i, 97) * 8, 3, '#4e6452', 2);
  }
  // the firelight on the wall under the brazier
  dither(c, BRAZIER.x - 58, WALL_TOP, 116, 4, '#c8946a', 1);
  dither(c, BRAZIER.x - 46, WALL_TOP, 92, 7, '#c8946a', 2);
  dither(c, BRAZIER.x - 34, WALL_TOP + 7, 68, 5, '#b98a62', 2);
  dither(c, BRAZIER.x - 24, WALL_TOP + 12, 48, 5, '#b98a62', 1);
  // buttresses of dressed stone, and a lotus roundel between each pair
  for (let x = 30; x < VW; x += 60) {
    R(c, x - 5, WALL_TOP, 10, WALL_BOT - WALL_TOP, '#8c7870');
    R(c, x - 5, WALL_TOP, 0.5, WALL_BOT - WALL_TOP, '#3a2c34');
    R(c, x - 4.5, WALL_TOP, 1.5, WALL_BOT - WALL_TOP, '#a8948a');
    R(c, x + 3, WALL_TOP, 1.5, WALL_BOT - WALL_TOP, '#6a5852');
    R(c, x + 4.5, WALL_TOP, 0.5, WALL_BOT - WALL_TOP, '#3a2c34');
    for (let y = WALL_TOP + 9; y < WALL_BOT; y += 10) R(c, x - 4.5, y, 9, 0.5, '#5e4e4c');
    R(c, x - 6, WALL_TOP, 12, 3, '#9c887c');
    R(c, x - 6, WALL_TOP + 2.5, 12, 0.5, '#3a2c34');
    R(c, x - 6, WALL_TOP, 12, 0.5, '#b8a496');
  }
  for (let x = 0; x <= VW; x += 60) roundel(c, x, WALL_TOP + 12, x === BRAZIER.x);
  // the wall goes into shadow toward its foot
  for (let row = 0; row < 7; row++) {
    c.globalAlpha = 0.08 + row * 0.085;
    R(c, 0, WALL_TOP + row * 6, VW, 6, '#151424');
  }
  c.globalAlpha = 1;
  // the battered plinth: two courses stepping out
  R(c, 0, WALL_BOT, VW, 5, '#4a3d44');
  R(c, 0, WALL_BOT, VW, 0.5, '#6a5a5c');
  R(c, 0, WALL_BOT + 5, VW, 6, '#3a3038');
  R(c, 0, WALL_BOT + 5, VW, 0.5, '#57484e');
  for (let x = 8; x < VW; x += 32) {
    R(c, x, WALL_BOT + 0.5, 0.5, 4.5, '#2a2230');
    R(c, x + 16, WALL_BOT + 5.5, 0.5, 5.5, '#2a2230');
  }
  // the string course under the coping: a row of carved lotus petals between two fillets
  const sy = GROUND + 6;
  R(c, 0, sy, VW, 6, '#8a756c');
  for (let x = -1; x < VW; x += 4) {
    const warm = Math.abs(x + 2 - BRAZIER.x) < 44;
    R(c, x, sy + 1, 0.5, 4, '#4c3c40');
    R(c, x + 0.5, sy + 1, 3.5, 3, warm ? '#d8b48c' : '#b09c8e');
    R(c, x + 1, sy + 1, 2.5, 1, warm ? '#f6dcae' : '#cdb9a6');
    R(c, x + 0.5, sy + 4, 1, 1, '#5e4e4c');
    R(c, x + 3, sy + 4, 1, 1, '#5e4e4c');
    R(c, x + 1.5, sy + 4, 1.5, 0.5, warm ? '#d8b48c' : '#b09c8e');
    R(c, x + 2, sy + 2.5, 0.5, 1.5, '#6e5c58');
  }
  R(c, 0, sy + 5, VW, 0.5, '#a8948a');
  R(c, 0, sy + 5.5, VW, 0.5, '#2a2028');
  // the coping: long slabs of pale stone
  R(c, 0, GROUND, VW, 6, STONE);
  R(c, 0, GROUND, VW, 0.5, INK);
  R(c, 0, GROUND + 0.5, VW, 1, STONE_L);
  R(c, 0, GROUND + 4.5, VW, 1, STONE_S);
  R(c, 0, GROUND + 5.5, VW, 1, '#3a2c34');
  for (let x = 14; x < VW; x += 26) {
    R(c, x, GROUND + 0.5, 0.5, 5, STONE_D);
    R(c, x + 0.5, GROUND + 1.5, 0.5, 3, STONE_L);
  }
  for (let x = BRAZIER.x - 40; x < BRAZIER.x + 40; x += 0.5) {
    const d = Math.abs(x - BRAZIER.x) / 40;
    if (hash(Math.round(x * 2), 5) > d) R(c, x, GROUND + 0.5, 0.5, 1, '#ffd89a');
    if (hash(Math.round(x * 2), 6) > d * 1.3) R(c, x, GROUND + 1.5, 0.5, 3, '#e8c49a');
  }
};
const brazierGlow = (c: Ctx) => {
  const { x, y } = BRAZIER;
  const cy = y - 13;
  const inR = (r: number) => (px: number, py: number) => (px - x) * (px - x) + (py - cy) * (py - cy) < r * r && py < y;
  dither(c, x - 46, cy - 46, 92, 60, '#d9b582', 1, inR(45));
  dither(c, x - 46, cy - 46, 92, 60, '#d9b582', 2, inR(40));
  c.globalAlpha = 0.55;
  for (let dy = -30; dy < 13; dy += 0.5) {
    const w = half(Math.sqrt(Math.max(0, 30 * 30 - dy * dy)));
    R(c, x - w, cy + dy, w * 2, 0.5, '#c9a878');
  }
  c.globalAlpha = 0.4;
  for (let dy = -18; dy < 13; dy += 0.5) {
    const w = half(Math.sqrt(Math.max(0, 18 * 18 - dy * dy)));
    R(c, x - w, cy + dy, w * 2, 0.5, '#f0c888');
  }
  c.globalAlpha = 1;
};
const brazier = (c: Ctx) => {
  const { x, y } = BRAZIER;
  // three cabriole legs
  for (const s of [-1, 1]) {
    const lx = (d: number) => (s < 0 ? x - d - 1.5 : x + d);
    R(c, lx(7), y - 8, 1.5, 3, '#5a2c1c');
    R(c, lx(8), y - 5.5, 1.5, 3, '#6e3a22');
    R(c, lx(9), y - 3, 1.5, 3, '#5a2c1c');
    R(c, lx(9.5), y - 1, 2.5, 1, '#3a1c16');
    R(c, lx(8), y - 5.5, 0.5, 2, '#c8742c');
  }
  R(c, x - 1.5, y - 9, 3, 9, '#6e3a22');
  R(c, x - 1.5, y - 9, 1, 9, '#c8742c');
  R(c, x + 1, y - 9, 0.5, 9, '#3a1c16');
  R(c, x - 2.5, y - 1, 5, 1, '#3a1c16');
  // the bronze bowl
  const rows: [number, number, string][] = [[12, 1, '#3a1c16'], [11.5, 1.5, '#7a4426'], [10.5, 1.5, '#6e3a22'], [9, 1.5, '#5a2c1c'], [7, 1.5, '#4a2218'], [4.5, 1, '#3a1c16']];
  let yy = y - 15.5;
  for (const [w, h, col] of rows) {
    R(c, x - w, yy, w * 2, h, col);
    yy += h;
  }
  R(c, x - 12, y - 15.5, 24, 0.5, GOLD);
  R(c, x - 11, y - 15, 22, 0.5, '#e8a23c');
  R(c, x - 10.5, y - 13, 5, 0.5, '#c8742c');
  R(c, x - 9, y - 11.5, 3, 0.5, '#a05a28');
  for (let i = -3; i <= 3; i++) R(c, x + i * 3 - 0.5, y - 12.5, 1, 1, i & 1 ? GOLD_D : '#e8a23c'); // a band of gilt bosses
  // upturned ears
  for (const s of [-1, 1]) {
    const ex = s < 0 ? x - 14 : x + 12;
    R(c, ex, y - 17.5, 2, 3, GOLD_D);
    R(c, s < 0 ? ex - 0.5 : ex + 1, y - 19, 1.5, 2, GOLD);
    R(c, s < 0 ? ex : ex + 1, y - 19, 0.5, 1, GOLD_L);
  }
  // the bed of coals
  R(c, x - 9, y - 17, 18, 1.5, '#8f2414');
  for (let i = 0; i < 9; i++) R(c, x - 8.5 + i * 2, y - 17.5 - (i & 1 ? 0.5 : 0), 1.5, 1, i % 3 === 0 ? '#ffb85a' : '#e8582c');
};

/* ---------- the relay hall at the left: the courier's perch ---------- */

/** The top of the roof at x: the eave end he stands on is level at `feet`, then lifts to its tip; behind him the slope climbs to the main ridge. */
const RIDGE_X = 20;
const perchTop = (x: number, feet: number) => (x >= 48 ? feet - Math.pow(Math.max(0, x - 68), 2) * 0.016 : feet - 0.046 * Math.pow(48 - Math.max(x, RIDGE_X), 2));
const perchBot = (x: number, feet: number) => (x <= 62 ? feet + 8 : feet + 8 - Math.pow((x - 62) / 26, 2) * 10);
const TIP = 88;
const pavilion = (c: Ctx, feet: number, lamps: Lamp[]) => {
  const eave = feet + 8;
  // the back wall and the open bay
  R(c, 0, eave + 4, 5, GROUND - eave - 4, WALL_S);
  R(c, 0, eave + 4, 5, 8, WALL_D);
  // under the eave: fascia with rafter ends, a beam, the bracket zone on a white band, the lintel
  for (let x = 0; x < TIP - 6; x += 0.5) {
    const lift = eave - perchBot(x, feet);
    fasciaCol(c, x, eave - lift, 3, Math.round(x * 2));
    if (x < 76) R(c, x, eave + 3 - lift * 0.7, 0.5, 2, x > 66 ? RED_D : RED_DD);
  }
  R(c, 0, eave + 5, 66, 9, WALL);
  R(c, 0, eave + 5, 66, 1.5, WALL_D);
  R(c, 0, eave + 6.5, 66, 1, WALL_S);
  beam(c, 0, eave + 3.5, 70, 2);
  renzi(c, 19.5, eave + 8, 4.5);
  renzi(c, 44.5, eave + 8, 4.5);
  dougong(c, 7, eave + 5.5);
  dougong(c, 32, eave + 5.5);
  dougong(c, 57, eave + 5.5, 0, 6);
  // the corner arm reaching out under the lifted tip
  R(c, 66, eave + 1.5, 9, 2, RED_DD);
  R(c, 66, eave + 1.5, 8.5, 1.5, RED_L);
  R(c, 74, eave + 0.5, 3, 1.5, RED_DD);
  R(c, 74, eave + 0.5, 2.5, 1, RED_H);
  R(c, 69, eave + 4, 4, 1.5, RED_D);
  R(c, 73.5, eave + 2.5, 2, 2, GOLD_DD);
  R(c, 74, eave + 2.5, 1, 1.5, GOLD);
  beam(c, 0, eave + 13.5, 66, 3);
  R(c, 64, eave + 13, 3, 4, RED_DD);
  R(c, 64.5, eave + 13.5, 2, 3, GOLD_D);
  R(c, 64.5, eave + 13.5, 1, 1.5, GOLD);
  // columns on stone bases
  const colTop = eave + 16.5;
  for (const x of [4, 54]) {
    post(c, x, colTop, 6, GROUND - 2 - colTop);
    R(c, x - 1, GROUND - 2, 8, 2, STONE);
    R(c, x - 1, GROUND - 2, 8, 0.5, STONE_L);
    R(c, x - 1, GROUND - 0.5, 8, 0.5, STONE_D);
    R(c, x, colTop, 6, 1, RED_DD);
    R(c, x, colTop + 2.5, 6, 1, GOLD_D);
    R(c, x + 0.5, colTop + 2.5, 2, 0.5, GOLD);
  }
  // a low rail between them
  beam(c, 10, GROUND - 9, 44, 2);
  R(c, 31, GROUND - 7, 2, 7, RED_D);
  R(c, 31, GROUND - 7, 1, 7, RED);
  R(c, 20, GROUND - 7, 1, 7, RED_D);
  R(c, 42, GROUND - 7, 1, 7, RED_D);
  hang(lamps, 28.5, colTop + 2, 2);

  // the roof: glazed ribs running down to a row of drip tiles
  const ridge = half(perchTop(0, feet));
  for (let x = 0; x < TIP; x += 0.5) {
    const k = Math.round(x * 2) + 3;
    const top = half(perchTop(x, feet));
    const bot = half(perchBot(x, feet));
    // the band of capping tiles is as thick as the slope is steep
    const steep = Math.abs(perchTop(x + 0.5, feet) - perchTop(x, feet)) * 2;
    const th = x < RIDGE_X ? 6.5 : half(clamp(3.2 * Math.sqrt(1 + steep * steep), 2.5, 10));
    if (bot - top > 4.5) {
      tileCol(c, x, top + th - 0.5, bot - 2, k, 13);
      endCol(c, x, bot - 2, k, 13);
    } else {
      R(c, x, top + 2, 0.5, Math.max(0.5, bot - top - 2), T_OUT);
      if (bot - top > 3) R(c, x, top + 2.5, 0.5, 0.5, T_RIB_D);
    }
    R(c, x, top, 0.5, th, T_OUT);
    R(c, x, top + 0.5, 0.5, th - 1, T_RIDGE);
    R(c, x, top + 0.5, 0.5, 0.5, x > 36 ? '#7da078' : '#6a9070');
    if (x < RIDGE_X) {
      // the main ridge: courses of tile laid flat
      R(c, x, top + 2, 0.5, 0.5, T_OUT);
      R(c, x, top + 2.5, 0.5, 0.5, '#5f8468');
      R(c, x, top + 4.5, 0.5, 0.5, T_OUT);
    } else if (th > 3.5) {
      R(c, x, top + 1, 0.5, 0.5, '#6a9070');
      R(c, x, top + th * 0.5, 0.5, 0.5, '#3a5850');
    }
    if (x >= 48 && Math.round(x * 2) % 12 === 0) R(c, x, top + 0.5, 0.5, 1.5, T_OUT);
  }
  // the tip: a lifted beak
  const ty = half(perchTop(TIP, feet));
  R(c, TIP - 1, ty, 3, 2, T_OUT);
  R(c, TIP + 1.5, ty - 1, 1.5, 2, T_OUT);
  R(c, TIP - 0.5, ty + 0.5, 2, 0.5, '#7da078');
  // the owl-tail ridge end (chiwen): the creature bites the ridge, its tail sweeps up and curls inward over the roof
  const H = 31;
  const right = (u: number) => (u < 0.55 ? 25.5 : 25.5 - 8.5 * Math.pow((u - 0.55) / 0.45, 2.2));
  const left = (u: number) => (u < 0.22 ? 9.5 + u * 5 : u < 0.6 ? 10.6 + ((u - 0.22) / 0.38) * 6.4 : u < 0.86 ? 17 - Math.pow((u - 0.6) / 0.26, 1.3) * 11.5 : 5.5 + Math.pow((u - 0.86) / 0.14, 2) * 5);
  for (let pass = 0; pass < 2; pass++) {
    for (let j = 0; j < H * 2; j++) {
      const u = j / (H * 2), y = ridge - j / 2 - 0.5;
      const l = half(left(u)), r = half(right(u));
      if (pass === 0) R(c, l - 0.5, y - 0.5, r - l + 1, 1.5, T_OUT);
      else {
        R(c, l, y, r - l, 0.5, T_RIDGE);
        R(c, r - 1.5, y, 1, 0.5, '#6a9070'); // the lit back
        if (u > 0.6) R(c, l + 0.5, y, Math.min(1.5, r - l - 1), 0.5, '#3a5850'); // the hollow of the curl
        if (j % 7 < 2 && u < 0.86) R(c, r - 5, y, 3, 0.5, j % 7 === 0 ? '#2f4a48' : '#93b888'); // scales down its back
      }
    }
  }
  // the tip of the tail, hooking down
  R(c, 4.5, ridge - 27.5, 4, 3.5, T_OUT);
  R(c, 5, ridge - 27.5, 3, 3, T_RIDGE);
  R(c, 5, ridge - 25, 2, 0.5, '#3a5850');
  // the groove of the spiral
  for (let j = 0; j < 14; j++) R(c, half(13.5 + Math.sin(j / 4.4) * 4.5), ridge - 12 - j, 0.5, 1, '#2f4a48');
  R(c, 10, ridge - 26.5, 6, 0.5, '#2f4a48');
  // the head: brow, gilt eye, the jaw biting the ridge, a tooth
  R(c, 12, ridge - 10, 6, 1, '#2f4a48');
  R(c, 12, ridge - 10.5, 4, 0.5, '#93b888');
  R(c, 13, ridge - 8.5, 3, 3, T_OUT);
  R(c, 13.5, ridge - 8, 2, 2, GOLD);
  R(c, 13.5, ridge - 8, 1, 1, GOLD_L);
  R(c, 14.5, ridge - 7, 1, 1, INK);
  R(c, 6.5, ridge - 5.5, 4.5, 6, T_OUT); // the snout
  R(c, 7, ridge - 5, 3.5, 5, T_RIDGE);
  R(c, 7, ridge - 5, 3.5, 0.5, '#7da078');
  R(c, 9.5, ridge - 2.5, 7, 1, T_OUT); // the line of the mouth
  R(c, 8.5, ridge - 1.5, 1, 1.5, WALL);
  R(c, 11, ridge - 1.5, 1, 1, WALL);
  R(c, 18, ridge - 4, 5.5, 0.5, '#2f4a48');
};

/* ---------- the post tower ---------- */

const WALL_X = RACK.x - 6; // the outer face of the corner post
const OPEN_W = RACK.w - 5;
const OPEN_H = RACK.pitch - RACK.gap;
const POST_R = RACK.x + OPEN_W; // the post right of the opening
const AXIS = RACK.x + OPEN_W / 2 + 0.5; // the tower's centre line: the spire stands on it
const TOP = RACK.top; // top of the first lintel

/** Dim furnishing behind an opening: the sorting shelves of the post room, a lamp on its stand. Kept very dark. */
const room = (c: Ctx, i: number) => {
  const x = RACK.x, y = holeTop(i);
  R(c, x, y, OPEN_W, OPEN_H, '#12070e');
  R(c, x, y, OPEN_W, 2, '#0a0408');
  R(c, x, y, 1.5, OPEN_H, '#2a1016'); // the thickness of the wall, catching the last light
  R(c, x + 1.5, y, 0.5, OPEN_H, '#1c0a10');
  // pigeonholes for scrolls
  const sx = x + 6, sy = y + 6;
  for (let r = 0; r <= 3; r++) R(c, sx, sy + r * 7, 36, 0.5, '#2a141a');
  for (let q = 0; q <= 6; q++) R(c, sx + q * 6, sy, 0.5, 21.5, '#2a141a');
  for (let r = 0; r < 3; r++) {
    for (let q = 0; q < 6; q++) {
      const h = hash(q + i * 7, r + 60);
      if (h > 0.45) {
        const n = h > 0.8 ? 3 : 2;
        for (let s = 0; s < n; s++) {
          R(c, sx + q * 6 + 1 + s * 1.5, sy + r * 7 + 4.5 - (s & 1), 1.5, 1.5, s === 1 ? '#4a2c26' : '#3a2022');
          R(c, sx + q * 6 + 1.5 + s * 1.5, sy + r * 7 + 5 - (s & 1), 0.5, 0.5, '#6a4632');
        }
      }
    }
  }
  // the floor, a low table
  R(c, x + 2, y + OPEN_H - 3, OPEN_W - 2, 3, '#1e0c10');
  R(c, x + 2, y + OPEN_H - 3, OPEN_W - 2, 0.5, '#34161a');
};
const LAMP = { dx: 30, dy: 30 };

/**
 * The tiled eave between two storeys. Across the face it is `deep` units of tile edge; beyond the wall it is a real roof:
 * the hip ridge climbs to the corner post, the tile field runs out to a lifted tip, a bracket stack carries it.
 */
const eave = (c: Ctx, gy: number, tip: number, deep: number, lamps: Lamp[]) => {
  const L = WALL_X - tip;
  const big = deep > 8;
  const per = big ? 10 : 8;
  const dOf = (x: number) => clamp((WALL_X - x) / L, 0, 1);
  const top = (x: number) => {
    if (x >= WALL_X) return gy;
    const d = dOf(x);
    return gy - (big ? 0 : 9) + 10 * Math.pow(d, 0.65) - (big ? 13 : 10) * Math.pow(Math.max(0, (d - 0.55) / 0.45), 2);
  };
  const bot = (x: number) => {
    const d = dOf(x);
    return gy + deep + 1.5 * d - (big ? 14 : 11) * Math.pow(Math.max(0, (d - 0.5) / 0.5), 2);
  };
  // the corner bracket stack under the overhang: three arms stepping out from the post, a gilt block on every end
  const by = gy + deep;
  const arm = (len: number, yy: number, lit: string) => {
    R(c, WALL_X - len, yy, len, 2, RED_DD);
    R(c, WALL_X - len + 0.5, yy + 0.5, len - 0.5, 1, lit);
    R(c, WALL_X - len + 0.5, yy + 0.5, len - 0.5, 0.5, RED_H);
    R(c, WALL_X - len - 0.5, yy - 0.5, 2.5, 2, GOLD_DD);
    R(c, WALL_X - len, yy - 0.5, 1.5, 1.5, GOLD);
    R(c, WALL_X - len, yy - 0.5, 1, 0.5, GOLD_L);
  };
  arm(17, by, RED_L);
  arm(12, by + 2, RED);
  arm(7, by + 4, RED_L);
  for (const bx of [WALL_X - 11.5, WALL_X - 6.5]) {
    R(c, bx, by - 0.5, 2, 1.5, GOLD_DD); // bearing blocks between the arms
    R(c, bx + 0.5, by - 0.5, 1, 1, GOLD);
  }
  R(c, WALL_X - 6, by + 1.5, 2, 1.5, GOLD_DD);
  R(c, WALL_X - 5.5, by + 1.5, 1, 1, GOLD);
  R(c, WALL_X - 3, by + 6, 3, 2, GOLD_DD);
  R(c, WALL_X - 2.5, by + 6, 2.5, 1.5, GOLD);
  R(c, WALL_X - 2.5, by + 6, 1.5, 0.5, GOLD_L);
  // the slanting lever arm (ang) poking out past the stack
  R(c, WALL_X - 21, by - 2.5, 4, 1.5, RED_DD);
  R(c, WALL_X - 20.5, by - 2.5, 3, 1, RED_H);
  for (let x = tip; x < VW; x += 0.5) {
    const k = Math.round((x - AXIS) * 2) + 400;
    const t = half(top(x)), b = half(bot(x));
    if (b - t >= 5) {
      tileCol(c, x, t + 1, b - 3, k, per);
      endCol(c, x, b - 3.5, k, per);
      fasciaCol(c, x, b - 1.5, 1.5, k);
    } else {
      R(c, x, t + 1, 0.5, Math.max(0.5, b - t - 1), T_OUT);
      if (b - t > 2.5) R(c, x, t + 1.5, 0.5, 0.5, T_RIB_D);
      if (b - t > 3.5) R(c, x, b - 1, 0.5, 1, RED_D);
    }
    const out = x < WALL_X;
    const th = out ? (dOf(x) < 0.3 ? 3 : 2) : 1;
    R(c, x, t, 0.5, th, T_OUT);
    R(c, x, t + 0.5, 0.5, th - 1, out ? T_RIDGE : '#5f8468');
    if (out) R(c, x, t + 0.5, 0.5, 0.5, '#7da078');
  }
  const ty = half(top(tip));
  R(c, tip - 1.5, ty - 1, 2, 2, T_OUT);
  R(c, tip - 2.5, ty - 2, 1.5, 1.5, T_OUT);
  R(c, tip - 3, ty - 3, 1, 1.5, T_OUT);
  const hookY = half(bot(tip + 4));
  const ly = hookY + (big ? 6 : 5);
  hang(lamps, tip + 0.5, ly, ly - hookY + 1);
};

const spire = (c: Ctx, x: number, y: number) => {
  const ring = (w: number, yy: number, h: number) => {
    R(c, x - w / 2 - 0.5, yy - 0.5, w + 1, h + 1, GOLD_DD);
    R(c, x - w / 2, yy, w, h, GOLD);
    R(c, x - w / 2, yy, Math.max(1, w * 0.3), h, GOLD_L);
    R(c, x + w / 2 - Math.max(1, w * 0.3), yy, Math.max(1, w * 0.3), h, GOLD_D);
    R(c, x - w / 2, yy + h - 0.5, w, 0.5, GOLD_D);
  };
  // the dew basin and its lotus base
  ring(18, y - 3, 3);
  ring(13, y - 6, 2.5);
  ring(9, y - 9, 2.5);
  for (let i = -2; i <= 2; i++) R(c, x + i * 3.5 - 0.5, y - 2.5, 1, 2, GOLD_D);
  ring(12, y - 13, 3.5);
  ring(6, y - 15.5, 2);
  // nine rings on the mast
  R(c, x - 1.5, y - 44, 3, 29, GOLD_DD);
  R(c, x - 1, y - 44, 1, 29, GOLD);
  for (let i = 0; i < 9; i++) ring(11.5 - i * 0.6, y - 18.5 - i * 3, 1.5);
  // the canopy with its hanging hooks
  ring(19, y - 46.5, 1.5);
  ring(11, y - 48.5, 1.5);
  R(c, x - 10.5, y - 45, 1.5, 2, GOLD_DD);
  R(c, x + 9, y - 45, 1.5, 2, GOLD_DD);
  R(c, x - 10.5, y - 45, 1, 1.5, GOLD);
  R(c, x + 9, y - 45, 1, 1.5, GOLD_D);
  // the jewel and the needle
  ring(4, y - 51.5, 2.5);
  ring(7, y - 56, 4);
  ring(5, y - 59, 2.5);
  ring(3, y - 61.5, 2);
  ring(1, y - 66, 4);
};

const topRoof = (c: Ctx, lamps: Lamp[]) => {
  const peak = TOP - 50, eave = TOP - 13; // top of the cap, bottom of the tile field
  const tip = WALL_X - 30;
  const span = AXIS - 11 - (tip + 6);
  const top = (x0: number) => {
    const x = x0 > AXIS ? AXIS * 2 - x0 : x0;
    if (x >= AXIS - 11) return peak;
    if (x >= tip + 6) {
      const u = (AXIS - 11 - x) / span;
      return peak + (eave - 7 - peak) * (1 - Math.pow(1 - u, 2.3));
    }
    return eave - 7 - Math.pow((tip + 6 - x) / 6, 1.4) * 4.5;
  };
  const bot = (x0: number) => {
    const x = x0 > AXIS ? AXIS * 2 - x0 : x0;
    return x >= tip + 18 ? eave + 2 : eave + 2 - Math.pow((tip + 18 - x) / 18, 2) * 9.5;
  };
  // the bracket zone under it: a white band, bracket sets on the posts, the inverted V between
  const by = TOP - 10;
  R(c, WALL_X, by, VW - WALL_X, 10, WALL);
  R(c, WALL_X, by, VW - WALL_X, 2.5, WALL_D);
  R(c, WALL_X, by + 2.5, VW - WALL_X, 1, WALL_S);
  renzi(c, (WALL_X + 3 + AXIS) / 2, by + 4, 3.5);
  renzi(c, (POST_R + 3 + AXIS) / 2, by + 4, 3.5);
  dougong(c, WALL_X + 3, by + 1.5, 7, 0);
  dougong(c, AXIS, by + 1.5);
  dougong(c, POST_R + 3, by + 1.5);
  R(c, WALL_X - 16, by - 1, 16, 2, RED_DD); // the corner arm under the overhang
  R(c, WALL_X - 15.5, by - 0.5, 15, 1, RED_L);
  R(c, WALL_X - 17, by - 2, 2.5, 2, GOLD_DD);
  R(c, WALL_X - 16.5, by - 2, 1.5, 1.5, GOLD);
  for (let x = tip; x < VW; x += 0.5) {
    const k = Math.round((x - AXIS) * 2) + 401;
    const t = half(top(x)), b = half(bot(x));
    if (b - t >= 6) {
      tileCol(c, x, t + 2, b - 2, k, 11);
      endCol(c, x, b - 2, k, 11);
      if (x > tip + 8) fasciaCol(c, x, b, 3, k);
    } else {
      R(c, x, t + 2, 0.5, Math.max(0.5, b - t - 2), T_OUT);
      if (b - t > 3.5) R(c, x, t + 2.5, 0.5, 0.5, T_RIB_D);
      if (b - t > 4.5) R(c, x, b - 1, 0.5, 1, RED_D);
    }
    // the hip ridge: a band of capping tiles, lit along its top
    R(c, x, t, 0.5, 3, T_OUT);
    R(c, x, t + 0.5, 0.5, 2, T_RIDGE);
    R(c, x, t + 0.5, 0.5, 0.5, '#7da078');
  }
  const ty = half(top(tip));
  R(c, tip - 1.5, ty - 1, 2, 2.5, T_OUT);
  R(c, tip - 3, ty - 2.5, 2, 2, T_OUT);
  // the cap the spire stands on
  R(c, AXIS - 12.5, peak - 1, 25, 4, T_OUT);
  R(c, AXIS - 12, peak - 0.5, 24, 1, '#7da078');
  R(c, AXIS - 12, peak + 0.5, 24, 2, T_RIDGE);
  for (let i = -2; i <= 2; i++) R(c, AXIS + i * 5 - 0.25, peak + 0.5, 0.5, 2, T_OUT);
  spire(c, AXIS, peak - 1);
  hang(lamps, tip + 1, eave + 7, half(eave + 7 - bot(tip + 4.5)) + 1);
};

/** One storey of timber round its opening: posts, the bay to the right, sill. */
const storey = (c: Ctx, i: number) => {
  const y = holeTop(i);
  // the bay right of the opening: white panels between red rails
  R(c, POST_R + 6, y, VW - POST_R - 6, OPEN_H, WALL);
  R(c, POST_R + 6, y, VW - POST_R - 6, 1.5, WALL_D);
  R(c, POST_R + 6, y + 1.5, VW - POST_R - 6, 1, WALL_S);
  beam(c, POST_R + 6, y + 8, VW - POST_R, 2);
  beam(c, POST_R + 6, y + 29, VW - POST_R, 2);
  R(c, POST_R + 8, y + 31, 1.5, 9, RED_D);
  R(c, POST_R + 6, y + 31, VW, 9, WALL_S);
  R(c, POST_R + 8.5, y + 31, 1, 9, RED);
  for (let x = POST_R + 7.5; x < VW; x += 2) R(c, x, y + 11, 1, 17, x > POST_R + 8 ? RED : RED_D); // a window of upright bars
  R(c, POST_R + 6, y + 10, VW, 1, WALL_D);
  post(c, WALL_X, y, 6, OPEN_H);
  post(c, POST_R, y, 6, OPEN_H);
  // gilt collars on the posts, a gilt frame line round the opening
  for (const px of [WALL_X, POST_R]) {
    R(c, px, y + 3, 6, 1.5, GOLD_DD);
    R(c, px + 0.5, y + 3, 5, 1, GOLD);
    R(c, px + 0.5, y + 3, 2, 0.5, GOLD_L);
    R(c, px, y + OPEN_H - 4.5, 6, 1.5, GOLD_DD);
    R(c, px + 0.5, y + OPEN_H - 4.5, 5, 1, GOLD_D);
  }
  room(c, i);
};

/* ---------- writing: real characters, cut on the pixel grid ---------- */

const glyph = (c: Ctx, rows: string[], x: number, y: number, col: string, cell = 0.5) => {
  c.fillStyle = col;
  for (let j = 0; j < rows.length; j++) {
    const row = rows[j] ?? '';
    for (let i = 0; i < row.length; i++) if (row[i] === '#') c.fillRect(x + i * cell, y + j * cell, cell, cell);
  }
};
// 驛, the relay station: the name board over the door
const G_YI = [
  '.########.#########',
  '.#..#.....#..#.#..#',
  '.#..#.....#..#.#..#',
  '.#######..#########',
  '.#..#.........#....',
  '.#..#......#######.',
  '.#######......#....',
  '.#..#.....#########',
  '.########...#...#..',
  '........#....#.#...',
  '.#.#.#..#..#######.',
  '.#.#.#..#.....#....',
  '#.#.#.#.#.#########',
  '.......##.....#....',
  '......##......#....',
];
// 長安, Chang'an: the banner
const G_CHANG = [
  '..#######..',
  '..#........',
  '..######...',
  '..#........',
  '..######...',
  '..#........',
  '###########',
  '..#..#.....',
  '..#...#....',
  '..#.#..#...',
  '..##....##.',
  '..#.......#',
];
const G_AN = [
  '.....#.....',
  '###########',
  '#....#....#',
  '....#......',
  '###########',
  '...#....#..',
  '..#....#...',
  '...##.#....',
  '.....#.....',
  '...##.##...',
  '###.....##.',
];
// 信, a letter: the seal
const G_XIN = [
  '..#....#..',
  '.#..######',
  '.#........',
  '##...####.',
  '.#........',
  '.#...####.',
  '.#........',
  '.#...####.',
  '.#...#..#.',
  '.#...####.',
];
// 封, sealed: brushed beside it
const G_FENG = [
  '..#......#.',
  '.###.....#.',
  '..#...#####',
  '#####....#.',
  '.........#.',
  '..#...#..#.',
  '.###...#.#.',
  '..#......#.',
  '..#......#.',
  '#####..#.#.',
  '........#..',
];

/* ---------- the ground storey: a timber hall on a stone base, the gate of the post ---------- */

const G0 = RACK.top + RACK.holes * RACK.pitch; // 398: under the last sill
const BASE = GROUND - 20;
const BANNER = { x: WALL_X - 16, y: G0 + 35, w: 12, h: 44 };
/** The banner of the post, flat: teal silk, gilt border, the city's name. Fluttered slice by slice when it is drawn. */
const bannerFlat = (c: Ctx) => {
  const { w } = BANNER;
  R(c, 0, 0, w, 38, '#143a40');
  R(c, 0.5, 0, w - 1, 37.5, '#2f8f84');
  R(c, 0.5, 0, 1.5, 37.5, '#55bdb4');
  R(c, w - 2.5, 0, 2, 37.5, '#1f6a66');
  R(c, 1.5, 1.5, w - 3, 0.5, GOLD);
  R(c, 1.5, 35.5, w - 3, 0.5, GOLD);
  R(c, 1.5, 1.5, 0.5, 34, GOLD_D);
  R(c, w - 2, 1.5, 0.5, 34, GOLD_D);
  glyph(c, G_CHANG, 3.5, 5, '#0f3238');
  glyph(c, G_CHANG, 3, 4.5, GOLD_L);
  glyph(c, G_AN, 3.5, 13.5, '#0f3238');
  glyph(c, G_AN, 3, 13, GOLD_L);
  // a gilt roundel under the name, a lotus of eight dots
  disc(c, w / 2, 26.5, 3.5, GOLD_D);
  disc(c, w / 2, 26.5, 3, '#1f6a66');
  for (let k = 0; k < 8; k++) R(c, half(w / 2 + Math.cos((k * Math.PI) / 4) * 2) - 0.25, half(26.5 + Math.sin((k * Math.PI) / 4) * 2) - 0.25, 0.5, 0.5, GOLD);
  R(c, w / 2 - 0.5, 26, 1, 1, GOLD_L);
  R(c, 3, 32, w - 6, 0.5, GOLD);
  R(c, 4, 33, w - 8, 0.5, GOLD_D);
  // swallow tail and tassels
  R(c, 0, 38, 4.5, 2.5, '#143a40');
  R(c, w - 4.5, 38, 4.5, 2.5, '#143a40');
  R(c, 0.5, 37.5, 3.5, 2.5, '#2f8f84');
  R(c, w - 4, 37.5, 3.5, 2.5, '#1f6a66');
  R(c, 0.5, 40, 2, 1.5, '#2f8f84');
  R(c, w - 2.5, 40, 2, 1.5, '#1f6a66');
  R(c, 1, 41.5, 1, 2.5, RED);
  R(c, w - 2, 41.5, 1, 2.5, RED_D);
};
const groundStorey = (c: Ctx, lamps: Lamp[]) => {
  const x0 = RACK.x;
  // the sill of the fifth storey
  beam(c, WALL_X - 1, G0 - 3, VW, 3.5);
  for (let x = WALL_X + 2; x < VW; x += 6) {
    R(c, x, G0 - 2, 1.5, 1.5, GOLD_D);
    R(c, x, G0 - 2, 1, 1, GOLD);
  }
  // the bracket zone under the great eave: a white band, a full row of bracket sets and inverted Vs
  const by = G0 + 16;
  R(c, WALL_X, by, VW - WALL_X, 11.5, WALL);
  R(c, WALL_X, by, VW - WALL_X, 2.5, WALL_D);
  R(c, WALL_X, by + 2.5, VW - WALL_X, 1, WALL_S);
  renzi(c, (WALL_X + 3 + AXIS) / 2, by + 5, 3.5);
  renzi(c, (POST_R + 3 + AXIS) / 2, by + 5, 3.5);
  dougong(c, WALL_X + 3, by + 2.5, 7, 0);
  dougong(c, AXIS, by + 2.5);
  dougong(c, POST_R + 3, by + 2.5);
  const top = by + 11; // 425: the lintel
  // the wall: white panels in a red frame
  R(c, WALL_X, top, VW - WALL_X, BASE - top, WALL);
  R(c, WALL_X, top + 3, VW - WALL_X, 2, WALL_D);
  R(c, WALL_X, top + 5, VW - WALL_X, 1, WALL_S);
  // the bay at the right: a window of upright bars over a panel
  beam(c, POST_R + 6, top + 14, VW, 2);
  beam(c, POST_R + 6, top + 44, VW, 2);
  for (let x = POST_R + 7.5; x < VW; x += 2) R(c, x, top + 16, 1, 28, x > POST_R + 8 ? RED : RED_D);
  R(c, POST_R + 6, top + 16, VW, 1, WALL_D);
  R(c, POST_R + 6, top + 46, VW, BASE - top - 46, WALL_S);
  R(c, POST_R + 8.5, top + 46, 1.5, BASE - top - 46, RED_D);
  // the transom: lattice either side of the name board
  const dl = AXIS - 15, dr = AXIS + 15; // the door's jambs, outer faces
  const head = top + 21; // 446: the door head
  for (const [lx, lw] of [[x0, dl - x0], [dr, POST_R - dr]]) {
    if (lx === undefined || lw === undefined) continue;
    R(c, lx, top + 4, lw, head - top - 4, '#f6d48a');
    R(c, lx, top + 4, lw, 4, '#ffe9a8');
    R(c, lx, head - 5, lw, 5, '#e8b060');
    for (let x = lx + 1; x < lx + lw - 0.5; x += 2) R(c, x, top + 4, 1, head - top - 4, '#9a2816');
    R(c, lx, top + 11, lw, 1, '#9a2816');
    R(c, lx, top + 4, lw, 0.5, RED_DD);
  }
  beam(c, WALL_X, top, VW, 3.5);
  // side panels beside the door, a rail across each
  beam(c, x0, head + 26, dl - x0, 2);
  beam(c, dr, head + 26, POST_R - dr, 2);
  R(c, x0, head + 3, dl - x0, 1.5, WALL_D);
  R(c, dr, head + 3, POST_R - dr, 1.5, WALL_D);
  R(c, x0, head + 28, dl - x0, BASE - head - 28, WALL_S);
  R(c, dr, head + 28, POST_R - dr, BASE - head - 28, WALL_S);
  post(c, WALL_X, top + 3.5, 6, BASE - top - 3.5);
  post(c, POST_R, top + 3.5, 6, BASE - top - 3.5);
  for (const px of [WALL_X, POST_R]) {
    R(c, px, top + 7, 6, 1.5, GOLD_DD);
    R(c, px + 0.5, top + 7, 5, 1, GOLD);
    R(c, px + 0.5, top + 7, 2, 0.5, GOLD_L);
    R(c, px, BASE - 5, 6, 1.5, GOLD_DD);
    R(c, px + 0.5, BASE - 5, 5, 1, GOLD_D);
  }
  // the gate: two studded leaves in a red frame
  const gx = dl + 4, gw = dr - dl - 8, gt = head + 3, gb = BASE;
  R(c, dl - 0.5, head, dr - dl + 1, gb - head, RED_DD);
  post(c, dl, head, 4, gb - head);
  post(c, dr - 4, head, 4, gb - head);
  beam(c, dl - 2, head, dr - dl + 4, 3.5);
  for (let x = dl; x < dr - 1; x += 5) {
    R(c, x + 0.5, head + 1, 1.5, 1.5, GOLD_D);
    R(c, x + 0.5, head + 1, 1, 1, GOLD);
  }
  R(c, gx, gt, gw, gb - gt, '#9a2816');
  R(c, gx, gt, gw, 1.5, RED_DD);
  for (let p = 0; p < gw; p += gw / 6) R(c, gx + p, gt, 0.5, gb - gt, '#6e1a12');
  R(c, gx + gw / 2 - 0.5, gt, 1, gb - gt, RED_DD);
  R(c, gx + 0.5, gt + 1.5, 1, gb - gt, '#b83420');
  R(c, gx + gw / 2 + 0.5, gt + 1.5, 1, gb - gt, '#b83420');
  for (let r = 0; r < 6; r++) {
    for (let q = 0; q < 4; q++) {
      const sx = gx + 2 + q * 5.5 + (q > 1 ? 1.5 : 0), sy = gt + 5 + r * 8;
      R(c, sx - 0.5, sy - 0.5, 2.5, 2.5, '#5a2c12');
      R(c, sx, sy, 1.5, 1.5, GOLD);
      R(c, sx, sy, 0.5, 0.5, GOLD_L);
    }
  }
  for (const s of [-1, 1]) {
    const hx = gx + gw / 2 + s * 3.5 - 1.5;
    R(c, hx, gt + 23, 3, 3, GOLD_DD); // beast-mask ring handles
    R(c, hx + 0.5, gt + 23.5, 2, 2, GOLD);
    R(c, hx, gt + 26, 3, 3.5, GOLD_D);
    R(c, hx + 1, gt + 27, 1, 1.5, '#9a2816');
  }
  R(c, gx, gb - 2.5, gw, 2.5, RED_DD); // the threshold
  R(c, gx, gb - 2.5, gw, 0.5, RED);
  // the name board: gilt frame, blue field, 驛 in gold
  const pw = 15, ph = 12.5, px = AXIS - pw / 2, py = top + 5.5;
  R(c, px - 1, py - 1, pw + 2, ph + 2, GOLD_DD);
  R(c, px - 0.5, py - 0.5, pw + 1, ph + 1, GOLD);
  R(c, px - 0.5, py - 0.5, pw + 1, 0.5, GOLD_L);
  R(c, px - 0.5, py + ph, pw + 1, 0.5, GOLD_D);
  R(c, px + 0.5, py + 0.5, pw - 1, ph - 1, '#173c6a');
  R(c, px + 0.5, py + 0.5, pw - 1, 1, '#102c50');
  glyph(c, G_YI, px + 3, py + 3, '#0c2240');
  glyph(c, G_YI, px + 2.5, py + 2.5, GOLD_L);
  // the stone base: a moulded plinth with a sunk panel, front steps between two sloping cheek stones
  R(c, x0 - 11, BASE, VW, 20, STONE);
  R(c, x0 - 12, BASE, VW, 3, STONE_L);
  R(c, x0 - 12, BASE, VW, 0.5, INK);
  R(c, x0 - 12, BASE + 2.5, VW, 0.5, STONE_S);
  R(c, x0 - 12, BASE + 16, VW, 4, STONE_S);
  R(c, x0 - 12, BASE + 16, VW, 0.5, STONE_L);
  R(c, x0 - 12.5, BASE, 0.5, 20, STONE_D);
  R(c, x0 - 11, BASE + 3, 1, 13, '#f6dcae');
  for (const [sx, sw] of [[x0 - 8, dl - 5 - x0 + 8], [dr + 5, VW - dr - 5]]) {
    if (sx === undefined || sw === undefined) continue;
    R(c, sx, BASE + 5, sw, 9, STONE_S); // a sunk panel
    R(c, sx, BASE + 5, sw, 0.5, STONE_D);
    R(c, sx, BASE + 5, 0.5, 9, STONE_D);
    R(c, sx + 0.5, BASE + 13.5, sw - 0.5, 0.5, STONE_L);
    for (let x = sx + 2.5; x < sx + sw - 3; x += 5) {
      R(c, x, BASE + 7.5, 3.5, 4, '#b49c8a'); // a row of lotus petals in it
      R(c, x + 0.5, BASE + 7, 2.5, 1, '#d8c4aa');
      R(c, x + 1, BASE + 11.5, 1.5, 0.5, '#b49c8a');
    }
  }
  for (let s = 0; s < 4; s++) {
    const sy = BASE + s * 5;
    R(c, dl - 2, sy, dr - dl + 4, 5, s & 1 ? '#bca692' : STONE);
    R(c, dl - 2, sy, dr - dl + 4, 0.5, INK);
    R(c, dl - 2, sy + 0.5, dr - dl + 4, 1, STONE_L);
    R(c, dl - 2, sy + 4, dr - dl + 4, 1, STONE_S);
  }
  for (const cx of [dl - 5, dr + 2]) {
    R(c, cx, BASE, 3, 20, STONE);
    R(c, cx, BASE, 3, 0.5, INK);
    R(c, cx, BASE, 0.5, 20, STONE_D);
    R(c, cx + 0.5, BASE + 0.5, 1, 19.5, STONE_L);
    R(c, cx + 2.5, BASE, 0.5, 20, STONE_D);
  }
  // shade toward the right, away from the sun
  c.globalAlpha = 0.16;
  R(c, x0 + 40, G0 + 16, VW, GROUND - G0 - 16, '#4a3a52');
  c.globalAlpha = 1;
  eave(c, G0, WALL_X - 37, 16, lamps);
  // the arm the banner hangs from
  R(c, BANNER.x - 3, BANNER.y - 3, WALL_X - BANNER.x + 3, 2, RED_DD);
  R(c, BANNER.x - 2.5, BANNER.y - 2.5, WALL_X - BANNER.x + 2.5, 1, RED_L);
  R(c, BANNER.x - 4, BANNER.y - 4, 2.5, 3.5, GOLD_DD);
  R(c, BANNER.x - 3.5, BANNER.y - 4, 1.5, 2.5, GOLD);
  R(c, WALL_X - 5, BANNER.y - 1, 5, 1.5, RED_D);
};

const tower = (c: Ctx, lamps: Lamp[]) => {
  groundStorey(c, lamps);
  for (let i = 0; i < RACK.holes; i++) storey(c, i);
  // lintel of the top storey
  beam(c, WALL_X - 1, TOP, VW, 3);
  for (let i = 1; i < RACK.holes; i++) eave(c, holeTop(i) - RACK.gap, WALL_X - 29 - i * 1.5, 6, lamps);
  topRoof(c, lamps);
};

/* ---------- the foreground: a dark garden below the terrace, two flat layers ---------- */

const DUSK = '#0f1c33'; // the layer behind the black one
/** One pointed leaf: broad a quarter of the way along, drawn out to a tip, bending as it goes. */
const frond = (c: Ctx, x: number, y: number, ang: number, len: number, w: number, droop: number, col: string) => {
  let px = x, py = y, a = ang;
  for (let s = 0; s < len * 2; s++) {
    const k = s / (len * 2);
    const ww = Math.max(1, half(w * Math.min(1, 0.35 + k / 0.22) * Math.pow(1 - k, 0.75)));
    R(c, px - ww / 2, py - ww / 2, ww, ww, col);
    px += Math.cos(a) / 2;
    py += Math.sin(a) / 2;
    a += droop / 2;
  }
};
/** A fan of long leaves from one root, like a plantain. */
const plant = (c: Ctx, x: number, y: number, n: number, len: number, seed: number, col: string) => {
  for (let i = 0; i < n; i++) {
    const a = -Math.PI * (0.1 + (0.8 * (i + 0.2 + hash(i, seed) * 0.6)) / n);
    frond(c, x, y, a, len * (0.75 + hash(i, seed + 1) * 0.45), 6.5, (Math.cos(a) > 0 ? 1 : -1) * 0.045, col);
  }
};
/** A broad-leaf shrub: a full round mass whose outline is short wide leaves, with a gap or two for the light. */
const shrub = (c: Ctx, x: number, y: number, r: number, seed: number, col: string) => {
  for (let i = 0; i < 8; i++) disc(c, half(x + (hash(i, seed) - 0.5) * r * 1.5), half(y - hash(i, seed + 1) * r * 0.5), half(r * (0.45 + hash(i, seed + 2) * 0.25)), col);
  disc(c, x, y, half(r * 0.8), col);
  const n = Math.round(r * 1.1);
  for (let i = 0; i < n; i++) {
    const a = -Math.PI * (-0.08 + (1.16 * (i + hash(i, seed + 3) * 0.7)) / n);
    frond(c, x + Math.cos(a) * r * 0.8, y - r * 0.2 + Math.sin(a) * r * 0.6, a + (hash(i, seed + 5) - 0.5) * 0.9, 5 + hash(i, seed + 4) * 5, 5.5, (hash(i, seed + 6) - 0.5) * 0.12, col);
  }
};
const gardenBack = (c: Ctx) => {
  for (let x = 0; x < VW; x += 0.5) {
    const edge = Math.pow(Math.abs(x - 185) / 185, 2);
    const y = half(586 - edge * 36 + Math.sin(x * 0.07 + 1) * 2.5);
    R(c, x, y, 0.5, VH - y, DUSK);
  }
  for (let i = 0; i < 17; i++) {
    const x = i * 23 - 4 + hash(i, 201) * 8;
    const edge = Math.pow(Math.abs(x - 185) / 185, 2);
    shrub(c, x, 586 - edge * 40 + hash(i, 202) * 4, 9 + hash(i, 203) * 5, 210 + i, DUSK);
  }
  plant(c, 118, 582, 5, 15, 231, DUSK);
  plant(c, 252, 582, 5, 14, 233, DUSK);
};
const garden = (c: Ctx) => {
  // the ground of the garden, heaped toward the corners
  for (let x = 0; x < VW; x += 0.5) {
    const edge = Math.pow(Math.abs(x - 185) / 185, 2.2);
    const y = half(600 - edge * 46 + Math.sin(x * 0.11) * 2.5 + Math.sin(x * 0.37) * 1.2);
    R(c, x, y, 0.5, VH - y, NIGHT);
  }
  // left corner: in front of the hall's columns
  shrub(c, 2, 524, 15, 3, NIGHT);
  shrub(c, 22, 540, 17, 9, NIGHT);
  plant(c, 44, 552, 5, 19, 87, NIGHT);
  shrub(c, 48, 562, 15, 89, NIGHT);
  shrub(c, 72, 578, 13, 15, NIGHT);
  shrub(c, 96, 592, 10, 33, NIGHT);
  plant(c, 110, 598, 4, 12, 35, NIGHT);
  // right corner: in front of the tower's base
  shrub(c, 358, 526, 14, 5, NIGHT);
  shrub(c, 340, 544, 16, 95, NIGHT);
  plant(c, 318, 558, 5, 18, 97, NIGHT);
  shrub(c, 314, 568, 14, 17, NIGHT);
  shrub(c, 290, 584, 12, 41, NIGHT);
  shrub(c, 268, 596, 9, 47, NIGHT);
  // low clumps along the middle
  shrub(c, 150, 606, 9, 61, NIGHT);
  plant(c, 186, 604, 4, 11, 67, NIGHT);
  shrub(c, 222, 608, 10, 71, NIGHT);
};

/* ---------- the shut door, the seal, the lights ---------- */

/** Two leaves of a Tang plank door closed over a pigeonhole: red lacquer, gilt studs, a lattice of upright bars lit from inside. */
const doorLeaves = (c: Ctx) => {
  const w = OPEN_W, h = OPEN_H, m = w / 2;
  R(c, 0, 0, w, h, '#a82c18');
  R(c, 0, 0, w, 1, RED_DD);
  R(c, 0, h - 1, w, 1, RED_DD);
  R(c, 0, 0, 1, h, RED_DD);
  R(c, w - 1, 0, 1, h, RED_DD);
  for (const s of [0, 1]) {
    const x = s === 0 ? 1 : m + 0.5;
    const lw = m - 1.5;
    R(c, x, 1, lw, h - 2, '#b5301a');
    R(c, x, 1, lw, 0.5, RED_L);
    R(c, x, 1, 0.5, h - 2, RED_L);
    // the lattice window: upright bars over lamplit paper
    R(c, x + 2, 3, lw - 4, 11, RED_DD);
    R(c, x + 2.5, 3.5, lw - 5, 10, '#f6d48a');
    R(c, x + 2.5, 3.5, lw - 5, 3, '#ffe9a8');
    R(c, x + 2.5, 11, lw - 5, 2.5, '#e8b060');
    for (let b = 0; b < 6; b++) R(c, x + 4.5 + b * 2.5, 3.5, 1, 10, '#9a2816');
    // planks and three rows of gilt studs
    for (let p = 1; p < 4; p++) R(c, x + (p * lw) / 4, 15, 0.5, h - 16, '#8a2012');
    R(c, x + 1, 15, lw - 2, 1, '#8a2012');
    for (let r = 0; r < 3; r++) {
      for (let q = 0; q < 4; q++) {
        const sx = x + 2 + q * ((lw - 5.5) / 3), sy = 18.5 + r * 7;
        R(c, sx - 0.5, sy - 0.5, 2.5, 2.5, '#5a1c10');
        R(c, sx, sy, 1.5, 1.5, GOLD);
        R(c, sx, sy, 0.5, 0.5, GOLD_L);
        R(c, sx + 1, sy + 1, 0.5, 0.5, GOLD_D);
      }
    }
  }
  R(c, m - 0.5, 0, 1, h, RED_DD);
};
/** The paper strip pasted across the two leaves: the relay's square vermilion seal, 信, and 封 brushed in ink beside it. */
const SEAL = { w: 24, h: 13 };
const sealStrip = (c: Ctx) => {
  const { w, h } = SEAL;
  R(c, 0, 0.5, w, h - 1, '#3a2418');
  R(c, 0.5, 0, w - 1, h, '#3a2418');
  R(c, 0.5, 0.5, w - 1, h - 1, PAL.paper);
  R(c, 0.5, h - 2, w - 1, 1.5, PAL.paperShade);
  R(c, w - 2, 0.5, 1.5, h - 1, PAL.paperShade);
  const red = '#d02a1a';
  // the seal: a square frame, the character cut in relief
  R(c, 2.5, 2, 9, 9, red);
  R(c, 3.5, 3, 7, 7, PAL.paper);
  glyph(c, G_XIN, 4.5, 4, red);
  R(c, 2.5, 2, 0.5, 0.5, PAL.paper); // a worn corner
  R(c, 11, 10.5, 0.5, 0.5, PAL.paper);
  glyph(c, G_FENG, 14.5, 3.5, '#2b2030');
};
const glowSprite = (r: number, rgb: string, a: number): HTMLCanvasElement => {
  const [cv, g] = canvasOf(r * 2, r * 2);
  const n = 9;
  for (let k = 0; k < n; k++) disc(g, r, r, r * (1 - k / n), `rgba(${rgb},${(a * (0.5 + k / n)) / n * 2})`);
  return cv;
};

/* ---------- baking ---------- */

type Baked = {
  back: HTMLCanvasElement; front: HTMLCanvasElement; door: HTMLCanvasElement; seal: HTMLCanvasElement;
  glow: HTMLCanvasElement; lamp: HTMLCanvasElement; lantern: HTMLCanvasElement; banner: HTMLCanvasElement; lamps: Lamp[];
};
let baked: Baked | null = null;
const FEET = 470; // where the contract puts the courier's feet: START.y + 18
const bake = (): Baked => {
  if (baked) return baked;
  const lamps: Lamp[] = [];
  const [back, b] = canvasOf(VW, VH);
  sky(b);
  far(b);
  brazierGlow(b);
  terrace(b);
  brazier(b);
  pavilion(b, FEET, lamps);
  tower(b, lamps);
  gardenBack(b);
  const [front, f] = canvasOf(VW, VH);
  garden(f);
  const [door, d] = canvasOf(OPEN_W, OPEN_H);
  doorLeaves(d);
  const [seal, s] = canvasOf(SEAL.w, SEAL.h);
  sealStrip(s);
  const [lan, l] = canvasOf(12, 24);
  lantern(l, 2, 1, null, 0);
  const [ban, bn] = canvasOf(BANNER.w, BANNER.h);
  bannerFlat(bn);
  baked = { back, front, door, seal, glow: glowSprite(20, '255,176,90', 0.3), lamp: glowSprite(11, '255,170,80', 0.5), lantern: lan, banner: ban, lamps };
  return baked;
};

/**
 * THE LIVING POSTCARD: the back baked again as the day's players have made it (./changanWake.ts). The same painting
 * in the same order as bake(), with what the level adds put in between its layers: behind the trees, behind the
 * pavilion, and last on the terrace. Made once when the level changes (only ever between rounds), never per frame.
 */
const waker = wakerOf(wake);
const woken = (level: number): HTMLCanvasElement => {
  const [back, b] = canvasOf(VW, VH);
  sky(b);
  wake.paint(b, level, 'sky');
  farCity(b);
  wake.paint(b, level, 'far');
  farTrees(b);
  brazierGlow(b);
  wake.paint(b, level, 'mid');
  terrace(b);
  brazier(b);
  pavilion(b, FEET, []);
  tower(b, []);
  gardenBack(b);
  wake.paint(b, level, 'near');
  return back;
};

/* ---------- the scene ---------- */

const flame = (c: Ctx, x: number, y: number, t: number) => {
  // tongues of fire over the coals: each tapers to a point and leans on its own beat, three tones nested
  const tongue = (fx: number, h: number, w: number, lean: number, col: string) => {
    for (let r = 0; r < h; r++) {
      const k = r / h;
      const ww = Math.max(0.5, half(w * (1 - Math.pow(k, 1.4))));
      R(c, fx - ww / 2 + lean * k * k, y - r - 1, ww, 1, col);
    }
  };
  for (let pass = 0; pass < 3; pass++) {
    for (let k = 0; k < 5; k++) {
      const mid = 1 - Math.abs(k - 2) / 3;
      const beat = 0.72 + 0.28 * Math.sin(t * (6.5 + (k % 3) * 2.3) + k * 1.9);
      const h = (7 + 13 * mid) * beat;
      const lean = Math.sin(t * 4.3 + k * 1.3) * 2.5 + (k - 2) * 0.8;
      const fx = x + (k - 2) * 3.6;
      if (pass === 0) tongue(fx, h, 6, lean, '#e8582c');
      else if (pass === 1) tongue(fx, h * 0.68, 4, lean * 0.6, '#ffa838');
      else if (mid > 0.5) tongue(fx, h * 0.4, 2.5, lean * 0.3, '#ffe9a8');
    }
  }
  R(c, x - 3, y - 3, 6, 3, '#fff6d8');
  // sparks
  for (let k = 0; k < 6; k++) {
    const life = (t * 0.55 + hash(k, 3)) % 1;
    const sx = x + (hash(k, 4) - 0.5) * 14 + Math.sin(t * 2 + k * 2.1) * 3 * life;
    c.globalAlpha = 1 - life;
    R(c, sx, y - 12 - life * 30, 1, 1, k & 1 ? '#ffb85a' : '#ff8a3c');
  }
  c.globalAlpha = 1;
};

let lastPose: Pose = 'idle';
let poseAt = 0;

export const scene: Scene = {
  id: 'changan',
  back: (c, t, community) => {
    const b = bake();
    waker.back(c, b.back, community, t, woken);
    waker.live(c, community, t);
    // smoke standing over the brazier, leaning away on the evening air
    for (let k = 0; k < 10; k++) {
      const life = (t * 0.15 + k / 10) % 1;
      const sx = half(BRAZIER.x + Math.sin(t * 0.8 + k * 2.4) * (1.5 + life * 8) + life * life * 16);
      const sy = half(BRAZIER.y - 26 - life * 64);
      const r = half(1.5 + life * 4.5);
      c.globalAlpha = 0.3 * Math.sin(Math.PI * Math.pow(life, 0.7));
      R(c, sx - r, sy - r * 0.5, r * 2, r, '#8e6f78');
      R(c, sx - r * 0.5, sy - r, r, r * 2, '#8e6f78');
      R(c, sx - r * 0.5, sy - r, r, 0.5, '#b8949a');
    }
    c.globalAlpha = 1;
    // every lantern swings on its cord and breathes on its own beat
    for (let i = 0; i < b.lamps.length; i++) {
      const l = b.lamps[i];
      if (!l) continue;
      const s = half(Math.sin(t * 1.25 + i * 1.7) * 1.4 + Math.sin(t * 2.7 + i) * 0.5);
      const n = Math.max(1, Math.round(l.drop * 2));
      for (let j = 0; j < n; j++) R(c, l.x + 3 + half((s * j) / n), l.y - l.drop + j / 2, 1, 0.5, j & 1 ? PAL.line : '#4a3a4a');
      c.drawImage(b.lantern, l.x - 2 + s, l.y - 1);
      c.globalAlpha = 0.62 + 0.2 * Math.sin(t * 3.1 + i * 2.4) + 0.12 * Math.sin(t * 11.3 + i * 5.1);
      c.drawImage(b.glow, l.x + 3.5 + s - 20, l.y + 7 - 20);
      c.globalAlpha = 1;
    }
    // the banner of the post, lifting from its foot
    for (let j = 0; j < BANNER.h; j += 2) {
      const k = j / BANNER.h;
      const off = half((Math.sin(t * 2.4 - j * 0.17) * 2.6 + Math.sin(t * 1.1) * 1.2) * k * k);
      c.drawImage(b.banner, 0, j, BANNER.w, 2, BANNER.x + off, BANNER.y + j, BANNER.w, 2);
    }
    c.globalAlpha = 0.5 + 0.2 * Math.sin(t * 9) + 0.12 * Math.sin(t * 23.7);
    c.drawImage(b.glow, BRAZIER.x - 20, BRAZIER.y - 38);
    c.globalAlpha = 1;
    flame(c, BRAZIER.x, BRAZIER.y - 16.5, t);
    // far birds going home across the low sun
    for (let k = 0; k < 5; k++) {
      const bx = ((t * 6 + k * 13 + 120) % (VW + 60)) - 30 + (k % 3) * 9;
      const by = 356 + (k % 3) * 6 + (k > 2 ? 9 : 0) + Math.sin(t * 0.7 + k) * 2;
      const up = Math.sin(t * 6 + k * 2) > 0;
      R(c, bx, by, 1, 1, '#8a5a58');
      R(c, bx - 1.5, by + (up ? -1 : 0.5), 1.5, 0.5, '#8a5a58');
      R(c, bx + 1, by + (up ? -1 : 0.5), 1.5, 0.5, '#8a5a58');
    }
    // petals on the evening air: few, small, slow
    for (let k = 0; k < 9; k++) {
      const life = (t * (0.035 + hash(k, 12) * 0.03) + hash(k, 13)) % 1;
      const px = hash(k, 14) * VW * 1.2 - life * 90 + Math.sin(t * 0.9 + k * 1.3) * 6;
      const py = 60 + life * 440;
      c.globalAlpha = 0.55 * Math.sin(Math.PI * life);
      R(c, px, py, Math.sin(t * 2.3 + k) > 0 ? 1.5 : 1, 1, k % 3 === 0 ? '#ffe9c8' : '#f6b8a0');
    }
    c.globalAlpha = 1;
  },
  hole: (c, i, open, since, t) => {
    const b = bake();
    const x = RACK.x, y = holeTop(i);
    const p = clamp(since / 0.13, 0, 1);
    const shut = open ? 1 - p : p; // how far the leaves have closed
    if (shut < 1) {
      // the lamp inside the post room: a small flame and its pool of light
      const lx = x + LAMP.dx, ly = y + LAMP.dy;
      const fl = Math.sin(t * 8.3 + i * 2.1) * 0.5 + Math.sin(t * 19.7 + i) * 0.3;
      c.globalAlpha = 0.72 + 0.14 * fl;
      c.drawImage(b.lamp, lx - 11, ly - 13);
      c.globalAlpha = 1;
      R(c, lx - 2.5, ly + 3, 5, 1, '#6a3a1c');
      R(c, lx - 1.5, ly + 1.5, 3, 1.5, GOLD_D);
      R(c, lx - 1.5, ly + 1.5, 1.5, 0.5, GOLD);
      R(c, lx - 0.5, ly + 4, 1, 3, '#4a2416');
      R(c, lx - 1, ly - 1 - (fl > 0.2 ? 0.5 : 0), 2, 2.5 + (fl > 0.2 ? 0.5 : 0), '#ffa838');
      R(c, lx - 0.5, ly - 0.5, 1, 2, '#fff0b0');
      R(c, lx - 0.5 + (fl > 0 ? 0.5 : 0), ly - 2.5, 0.5, 1.5, '#ffa838');
    }
    if (shut > 0) {
      // the two leaves slide to meet in the middle
      const m = OPEN_W / 2;
      const w = half(m * (shut * shut * (3 - 2 * shut)));
      if (w > 0) {
        c.drawImage(b.door, m - w, 0, w, OPEN_H, x, y, w, OPEN_H);
        c.drawImage(b.door, m, 0, w, OPEN_H, x + OPEN_W - w, y, w, OPEN_H);
      }
    }
    if (!open) {
      // then the strip is slapped on and stamped
      const k = clamp((since - 0.1) / 0.1, 0, 1);
      if (k > 0) {
        const s = 1 + (1 - k) * (1 - k) * 0.9;
        const w = SEAL.w * s, h = SEAL.h * s;
        c.globalAlpha = Math.min(1, k * 2.5);
        c.drawImage(b.seal, 0, 0, SEAL.w, SEAL.h, x + OPEN_W / 2 - w / 2, y + 26 - h / 2, w, h);
        c.globalAlpha = 1;
        if (since < 0.34) {
          // the thump of the stamp: a ring of sparks flying off
          const e = (since - 0.1) / 0.24;
          c.globalAlpha = 1 - e;
          for (let q = 0; q < 8; q++) {
            const a = (q / 8) * Math.PI * 2 + i;
            R(c, x + OPEN_W / 2 + Math.cos(a) * (8 + e * 16) - 0.5, y + 26 + Math.sin(a) * (5 + e * 10) - 0.5, 1.5, 1.5, q & 1 ? GOLD_L : '#ff7a4a');
          }
          c.globalAlpha = 1;
        }
      }
    }
  },
  front: (c, t) => {
    c.drawImage(bake().front, 0, 0);
    // fireflies over the dark garden
    for (let k = 0; k < 11; k++) {
      const a = Math.sin(t * 1.5 + k * 2.3);
      if (a <= 0) continue;
      const fx = half(hash(k, 301) * VW + Math.sin(t * 0.5 + k * 1.9) * 10);
      const fy = half(572 + hash(k, 302) * 56 + Math.sin(t * 0.7 + k) * 5);
      c.globalAlpha = a * 0.3;
      R(c, fx - 1, fy - 1, 3, 3, '#d8f08a');
      c.globalAlpha = a;
      R(c, fx, fy, 1, 1, '#f2ffb0');
    }
    c.globalAlpha = 1;
  },
  courier: (c, x, y, pose: Pose, t) => {
    if (pose !== lastPose) {
      lastPose = pose;
      poseAt = t;
    }
    const since = t - poseAt;
    const hop = pose === 'cheer' ? Math.abs(Math.sin(t * 9)) * 9 : 0;
    const rising = Math.cos(t * 9) * Math.sin(t * 9) > 0;
    // dismay: a start and a shake of the whole bird, then he sinks into his robe and leans back from the tower
    const shaking = pose === 'dismay' && since > 0.04 && since < 0.5;
    const shake = shaking ? (Math.sin(since * 46) > 0 ? 1 : -1) * (1 - since / 0.5) * 1.5 : 0;
    paintPigeon(c, {
      x: x + half(shake),
      y: y - hop,
      facing: 1,
      squash: pose === 'dismay' ? (shaking ? 0.12 : -0.36) : 0,
      lean: pose === 'dismay' ? (shaking ? -0.3 : -1.1) : 0,
      phase: 0,
      moving: false,
      grounded: hop < 1,
      mounted: false,
      charging: pose === 'windup',
      kite: false,
      climbing: false,
      ...(pose === 'windup' ? { charge: 1 } : {}),
      ...(pose === 'release' ? { release: 1 } : {}),
      ...(pose === 'cheer' && hop >= 1 ? { vy: rising ? -6 : 6 } : {}),
    });
  },
};
