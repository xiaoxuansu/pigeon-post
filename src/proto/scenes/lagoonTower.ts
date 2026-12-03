// The drowned bell tower that is the post rack: rose brick between white Istrian-stone corners, five arched
// windows exactly on the contract's openings, a bell chamber and a roof that breaks the surface, a clock
// in blue and gold like the Torre dell'Orologio (1499), a water door, and everything the sea has grown on it.
import { hash } from '../art/base';
import type { Ctx } from '../art/base';
import { B, arch, bricks, disc, poly, ring, speckle, stroke } from './lagoonKit';
import type { BrickTones } from './lagoonKit';
import { SURFACE } from './lagoonBack';
import { RACK, holeTop } from './types';

export const OPEN = { x: RACK.x, w: RACK.w - 5, h: RACK.pitch - RACK.gap, rise: 14 };
export const BELL = { x: 319.5, y: 108.5 };
const X0 = 283;
const X1 = 356;
const PLINTH = 508;

const BRICK: BrickTones = { base: '#c98789', mortar: '#ad6e76', light: '#d99c99', dark: '#b8797e' };
const BASEBRICK: BrickTones = { base: '#6b8985', mortar: '#4e6b6c', light: '#7f9d95', dark: '#5b7977' };
const ST = { pale: '#f1efe3', base: '#dfded0', shade: '#b9baa9', dark: '#8e9488', deep: '#6d756f' };

/** A corner pier of dressed stone blocks, long and short alternately. */
const quoins = (c: Ctx, x: number, y: number, w: number, h: number, inward: number, seed: number) => {
  B(c, x, y, w, h, ST.base);
  let yy = y;
  let j = 0;
  while (yy < y + h) {
    const bh = Math.min(j % 2 ? 6 : 8, y + h - yy);
    const long = j % 2 === 0;
    const bx = long && inward < 0 ? x - 2 : x;
    const bw = long ? w + 2 : w;
    B(c, bx, yy, bw, bh, ST.base);
    B(c, bx, yy, bw, 0.5, ST.pale);
    B(c, bx, yy, 0.5, bh, ST.pale);
    B(c, bx, yy + bh - 0.5, bw, 0.5, ST.shade);
    B(c, bx + bw - 0.5, yy, 0.5, bh, ST.shade);
    const r = hash(j, seed);
    if (r < 0.3) B(c, bx + 2 + r * 8, yy + 2, 0.5, bh - 3, ST.shade);
    else if (r > 0.75) B(c, bx + 1, yy + 2 + r * 2, 3, 0.5, ST.dark);
    if (hash(j, seed + 5) < 0.25) B(c, bx + 1, yy + 1, bw - 2, bh - 2, '#d3d4c3');
    yy += bh;
    j++;
  }
};

const band = (c: Ctx, x: number, y: number, w: number, h: number) => {
  B(c, x, y, w, h, ST.base);
  B(c, x, y, w, 1, ST.pale);
  B(c, x, y + h - 1, w, 1, ST.shade);
  for (let i = x + 7; i < x + w; i += 13) B(c, i, y + 1, 0.5, h - 2, ST.shade);
};

const paintOpening = (c: Ctx, y: number) => {
  const { x, w, h, rise } = OPEN;
  // the stone surround with its keystone
  arch(c, x - 3, y - 3, w + 6, h + 3, rise + 3, ST.shade, 0.5);
  arch(c, x - 2.5, y - 2.5, w + 5, h + 2.5, rise + 2.5, ST.pale, 0.5);
  arch(c, x - 1.5, y - 1.5, w + 3.5, h + 1.5, rise + 1.5, ST.base, 0.5);
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (0.08 + (i * 0.84) / 8);
    const cx = x + w / 2;
    const cy = y + rise;
    const ix = cx - Math.cos(a) * (w / 2);
    const iy = cy - Math.sin(a) * rise;
    const ox = cx - Math.cos(a) * (w / 2 + 2.5);
    const oy = cy - Math.sin(a) * (rise + 2.5);
    if (i !== 4) stroke(c, ix, iy, ox, oy, 0.5, ST.shade, 0.5);
  }
  B(c, x + w / 2 - 2.5, y - 4.5, 5, 5, ST.pale);
  B(c, x + w / 2 - 2.5, y - 4.5, 5, 0.5, '#ffffff');
  B(c, x + w / 2 + 2, y - 4, 0.5, 4.5, ST.shade);
  B(c, x + w / 2 - 1.5, y, 3, 0.5, ST.shade);
  // imposts at the springing
  B(c, x - 3.5, y + rise, 3.5, 2, ST.pale);
  B(c, x - 3.5, y + rise + 2, 3.5, 0.5, ST.shade);
  B(c, x + w, y + rise, 3.5, 2, ST.pale);
  B(c, x + w, y + rise + 2, 3.5, 0.5, ST.shade);
  // the dark room behind: a paler reveal, then the deep
  arch(c, x, y, w, h, rise, '#252a40', 0.5);
  arch(c, x + 1.5, y + 1.5, w - 2, h - 1.5, rise - 0.5, '#181828', 0.5);
  arch(c, x + 4, y + 5, w - 6, h - 5, rise - 2, '#12121d', 0.5);
  // the sill
  B(c, x - 4.5, y + h, w + 9, 2.5, ST.pale);
  B(c, x - 4.5, y + h, w + 9, 0.5, '#ffffff');
  B(c, x - 4.5, y + h + 2.5, w + 9, 1, ST.shade);
  B(c, x - 3, y + h + 3.5, w + 6, 0.5, BRICK.mortar);
  B(c, x - 2, y + h + 2.5, 2, 1.5, ST.base);
  B(c, x + w, y + h + 2.5, 2, 1.5, ST.base);
};

const paintClock = (c: Ctx, cx: number, cy: number) => {
  const gold = '#e2ae45';
  const goldDark = '#a87a26';
  disc(c, cx + 0.5, cy + 1, 19.5, 19.5, '#9a6066', 0.5);
  ring(c, cx, cy, 19, 3, ST.base, 0.5);
  ring(c, cx, cy, 19, 1, ST.pale, 0.5);
  ring(c, cx, cy, 16.5, 1, ST.shade, 0.5);
  disc(c, cx, cy, 15.5, 15.5, goldDark, 0.5);
  disc(c, cx, cy, 14.5, 14.5, '#2a5596', 0.5);
  ring(c, cx, cy, 10, 0.5, gold, 0.5);
  disc(c, cx, cy, 9.5, 9.5, '#1f3f78', 0.5);
  // the twenty-four hours
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const r = 12.25;
    const big = i % 6 === 0;
    B(c, cx + Math.cos(a) * r - (big ? 1 : 0.5), cy + Math.sin(a) * r - (big ? 1 : 0.5), big ? 2 : 1, big ? 2 : 1, gold);
  }
  // stars on the inner sky, and the moon
  for (let i = 0; i < 12; i++) {
    const a = hash(i, 201) * 6.283;
    const r = 2.5 + hash(i, 203) * 6;
    B(c, cx + Math.cos(a) * r, cy + Math.sin(a) * r, 0.5, 0.5, i % 3 ? gold : '#f6ecd4');
  }
  disc(c, cx - 4.5, cy + 3.5, 2, 2, '#d9dde0', 0.5);
  disc(c, cx - 3.7, cy + 3, 1.6, 1.6, '#1f3f78', 0.5);
  // the sun hand
  stroke(c, cx, cy, cx + 8, cy - 7.5, 1, gold, 0.5);
  disc(c, cx + 9, cy - 8.5, 2.5, 2.5, gold, 0.5);
  B(c, cx + 8.5, cy - 9, 1, 1, '#fff3c4');
  for (const [dx, dy] of RAYS) B(c, cx + 9 + dx * 3.5 - 0.25, cy - 8.5 + dy * 3.5 - 0.25, 0.5, 0.5, gold);
  disc(c, cx, cy, 2, 2, gold, 0.5);
  B(c, cx - 0.5, cy - 0.5, 1, 1, goldDark);
  // weed along the bottom of the dial
  B(c, cx - 9, cy + 17, 5, 1.5, '#5d7a4c');
  B(c, cx - 7, cy + 18.5, 1, 4, '#4a6540');
};
const RAYS: readonly (readonly [number, number])[] = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]];

const paintDoor = (c: Ctx) => {
  const x = 304;
  const y = 462;
  arch(c, x - 0.5, y - 0.5, 32, 47, 16, ST.shade, 0.5);
  arch(c, x, y, 31, 46, 15.5, ST.pale, 0.5);
  arch(c, x + 1, y + 1, 29, 45, 14.5, ST.base, 0.5);
  arch(c, x + 3, y + 3, 25, 43, 12.5, '#2a1f24', 0.5);
  arch(c, x + 4, y + 4, 23, 42, 11.5, '#4a3630', 0.5);
  for (let i = 0; i < 5; i++) B(c, x + 4 + i * 4.6, y + 6, 0.5, 40, '#33252a');
  for (let i = 0; i < 5; i++) B(c, x + 5 + i * 4.6, y + 8 + (i === 0 || i === 4 ? 6 : 0), 0.5, 36, '#5d463a');
  for (const by of [y + 20, y + 36]) {
    B(c, x + 4, by, 23, 2, '#1e2228');
    B(c, x + 4, by, 23, 0.5, '#3b434c');
    for (let i = 0; i < 5; i++) B(c, x + 6 + i * 4.6, by + 0.5, 1, 1, '#6b7680');
  }
  ring(c, x + 21, y + 29, 2, 0.5, '#c9973f', 0.5);
  B(c, x + 15.25, y + 4, 0.5, 42, '#1e1619');
  B(c, x + 13.5, y - 2, 4, 4, ST.pale);
  B(c, x + 17, y - 1.5, 0.5, 3.5, ST.shade);
};

/* ---------- things the sea has grown ---------- */

const MOSS = { lite: '#93a04c', base: '#6f7f3a', dark: '#4c5c2e' };

export const moss = (c: Ctx, x: number, y: number, w: number, drips: readonly (readonly [number, number])[], seed: number) => {
  for (const [dx, len] of drips) {
    for (let s = 0; s < len; s++) {
      const k = s / len;
      const ww = k < 0.5 ? 2.5 : k < 0.8 ? 1.5 : 1;
      const wob = Math.round(Math.sin(s * 0.35 + dx) * 1.2) / 2;
      B(c, x + dx + wob - ww / 2, y + s, ww, 1, k > 0.6 ? MOSS.dark : MOSS.base);
      if (s % 5 === 2 && k < 0.7) B(c, x + dx + wob - ww / 2, y + s, 0.5, 1.5, MOSS.lite);
    }
  }
  disc(c, x + w / 2, y, w / 2, 3, MOSS.dark, 0.5);
  disc(c, x + w / 2, y - 1, w / 2 - 0.5, 2.5, MOSS.base, 0.5);
  for (let i = 0; i < w / 3; i++) B(c, x + 1 + hash(i, seed) * (w - 3), y - 3 + hash(i, seed + 1) * 2.5, 2, 1, MOSS.lite);
  for (let i = 0; i < w / 4; i++) B(c, x + 1 + hash(i, seed + 2) * (w - 3), y + 0.5 + hash(i, seed + 3) * 2, 1.5, 1, MOSS.dark);
};

/** A branching coral: a trunk that forks and forks again, drawn in square dabs. */
export const coral = (c: Ctx, x: number, y: number, h: number, base: string, lite: string, seed: number, spread = 0.5, w0 = 2, wMin = 1) => {
  const grow = (px: number, py: number, ang: number, len: number, w: number, depth: number, id: number) => {
    const ex = px + Math.sin(ang) * len;
    const ey = py - Math.cos(ang) * len;
    stroke(c, px, py, ex, ey, w, base, 0.5);
    stroke(c, px - 0.5, py, ex - 0.5, ey, 0.5, lite, 0.5);
    if (depth <= 0) {
      B(c, ex - w / 2, ey - 1, w, 1, lite);
      if (wMin > 2) disc(c, ex, ey, w * 0.9, w * 0.9, base, 0.5);
      return;
    }
    const n = hash(id, seed) < 0.35 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const a = ang + (i - (n - 1) / 2) * spread * (0.9 + hash(id * 3 + i, seed + 1) * 0.5) + (hash(id + i, seed + 2) - 0.5) * 0.2;
      grow(ex, ey, a, len * (0.62 + hash(id * 5 + i, seed + 3) * 0.2), Math.max(wMin, w - 0.5), depth - 1, id * 3 + i + 1);
    }
  };
  grow(x, y, 0, h * 0.42, w0, 3, 1);
};

/** A mound of soft coral: a cluster of little domes. */
export const bush = (c: Ctx, x: number, y: number, w: number, h: number, base: string, lite: string, dark: string, seed: number) => {
  disc(c, x, y, w / 2, h * 0.5, dark, 0.5);
  const n = Math.max(4, Math.round(w / 2.2));
  for (let i = 0; i < n; i++) {
    const bx = x - w / 2 + 2 + hash(i, seed) * (w - 4);
    const by = y - hash(i, seed + 1) * h * 0.75;
    const r = 1.8 + hash(i, seed + 2) * 1.8;
    disc(c, bx, by + 0.5, r, r, dark, 0.5);
    disc(c, bx, by, r, r - 0.5, base, 0.5);
    disc(c, bx - 0.5, by - 0.5, r * 0.5, r * 0.45, lite, 0.5);
  }
};

/** The olive, leafy weed of the reference: a leaning stem with lobed side shoots. */
const wrack = (c: Ctx, x: number, y: number, h: number, lean: number, seed: number) => {
  const base = '#77793a';
  const lite = '#9a9a4c';
  const dark = '#4f552c';
  const shoot = (px: number, py: number, dir: number, len: number) => {
    for (let s = 0; s < len; s += 1.5) {
      const sx = px + dir * s * 0.8;
      const sy = py - s * 0.75;
      disc(c, sx + 0.5, sy + 0.5, 2, 1.5, dark, 0.5);
      disc(c, sx, sy, 2, 1.5, base, 0.5);
      if (Math.round(s / 1.5) % 2 === 0) B(c, sx - 1, sy - 1, 1.5, 0.5, lite);
    }
  };
  for (let s = 0; s < h; s++) {
    const k = s / h;
    const sx = x + lean * s + Math.sin(s * 0.09 + seed) * 2.5;
    const ww = 3 - k * 1.5;
    B(c, sx - ww / 2 + 0.5, y - s, ww, 1, dark);
    B(c, sx - ww / 2, y - s, ww - 0.5, 1, base);
    if (s % 4 === 0) B(c, sx - ww / 2, y - s, 0.5, 2, lite);
    if (s > 8 && s % 11 === 5) shoot(sx, y - s, hash(s, seed) < 0.5 ? -1 : 1, 7 + (1 - k) * 9 + hash(s, seed + 1) * 4);
  }
};

export const paintTowerBase = (c: Ctx) => {
  // the plinth wall, grey-green under its silt, running off the right edge
  bricks(c, 270, PLINTH + 7, 92, 84, BASEBRICK, 9);
  B(c, 270, PLINTH + 7, 92, 2, '#4e6b6c');
  B(c, 270, PLINTH + 7, 1, 84, '#86a39a');
  for (let i = 0; i < 9; i++) B(c, 272 + hash(i, 211) * 80, PLINTH + 14 + hash(i, 213) * 60, 6, 2.5, '#58766f');
  c.globalAlpha = 0.35;
  B(c, 270, PLINTH + 60, 92, 31, '#2a6468');
  c.globalAlpha = 1;
  disc(c, 300, PLINTH + 92, 44, 6, '#2f6c6c');
  disc(c, 350, PLINTH + 93, 30, 7, '#377872');
};

export const paintTower = (c: Ctx) => {
  /* the roof: a brick spire with stone hips, its tip above the water */
  c.save();
  c.beginPath();
  c.moveTo(288, 76);
  c.lineTo(299.5, SURFACE - 2);
  c.lineTo(339.5, SURFACE - 2);
  c.lineTo(351, 76);
  c.closePath();
  c.clip();
  bricks(c, 286, SURFACE - 2, 68, 80 - SURFACE, BRICK, 3);
  c.globalAlpha = 0.14;
  B(c, 326, SURFACE - 2, 30, 40, '#5a2f4a');
  c.globalAlpha = 1;
  c.restore();
  stroke(c, 288.5, 75, 300, SURFACE - 1.5, 3.5, ST.base, 0.5);
  stroke(c, 287.5, 75, 299, SURFACE - 1.5, 1, ST.pale, 0.5);
  stroke(c, 350.5, 75, 339, SURFACE - 1.5, 3.5, ST.base, 0.5);
  stroke(c, 351.5, 75, 340, SURFACE - 1.5, 1, ST.shade, 0.5);
  for (let i = 0; i < 4; i++) {
    B(c, 290 + i * 2.6, 68 - i * 8.6, 3, 0.5, ST.shade);
    B(c, 346.5 - i * 2.6, 68 - i * 8.6, 3, 0.5, ST.dark);
  }

  /* the bell chamber */
  bricks(c, 294, 86, 51, 60, BRICK, 5);
  quoins(c, 285, 86, 9, 60, 0, 11);
  quoins(c, 345, 86, 9, 60, -1, 13);
  // its arch: stone ring, the water seen through it, the beam the bell hangs from
  arch(c, 301.5, 93.5, 36, 50.5, 18, ST.shade, 0.5);
  arch(c, 302, 94, 35, 50, 17.5, ST.pale, 0.5);
  arch(c, 303, 95, 33.5, 49, 16.5, ST.base, 0.5);
  arch(c, 305, 97, 29, 47, 14.5, '#174f5e', 0.5);
  arch(c, 306.5, 98.5, 27, 45.5, 13.5, '#1b5c6a', 0.5);
  B(c, 317, 92, 5, 5, ST.pale);
  B(c, 321.5, 92.5, 0.5, 4.5, ST.shade);
  B(c, 300, 111, 5, 2, ST.pale);
  B(c, 334, 111, 5, 2, ST.pale);
  B(c, 300, 113, 5, 0.5, ST.shade);
  B(c, 334, 113, 5, 0.5, ST.shade);
  B(c, 305, 104.5, 29, 3, '#6b4a2e');
  B(c, 305, 104.5, 29, 0.5, '#93693f');
  B(c, 305, 107, 29, 0.5, '#3f2a1c');
  B(c, 315.5, 102.5, 8, 6.5, '#7e5a36');
  B(c, 315.5, 102.5, 8, 0.5, '#a67a48');
  B(c, 315.5, 105.5, 8, 0.5, '#5a3f26');
  B(c, 319, 106.5, 1, 1.5, '#2a1f1a');
  // the balustrade across the bottom of the arch
  B(c, 305, 142, 29, 2, ST.shade);
  for (let x = 306.5; x < 333; x += 4) {
    B(c, x, 133, 2, 9, ST.base);
    B(c, x, 133, 0.5, 9, ST.pale);
    B(c, x - 0.5, 136, 3, 2, ST.base);
    B(c, x + 1.5, 133, 0.5, 9, ST.shade);
  }
  B(c, 304, 131, 31, 2.5, ST.pale);
  B(c, 304, 133, 31, 0.5, ST.shade);
  // the cornice under the roof
  B(c, 285, 84, 69, 2.5, ST.base);
  B(c, 285, 86, 69, 1, ST.shade);
  B(c, 281, 81, 79, 3, ST.base);
  B(c, 281, 83.5, 79, 0.5, ST.shade);
  B(c, 278, 76, 82, 5, ST.pale);
  B(c, 278, 76, 82, 1, '#ffffff');
  B(c, 278, 80, 82, 1, ST.shade);
  for (let x = 284; x < 360; x += 12) B(c, x, 77.5, 0.5, 2.5, ST.shade);
  c.globalAlpha = 0.22;
  B(c, 294, 87, 51, 2.5, '#5a2f4a');
  c.globalAlpha = 1;

  /* the balcony cornice and its corbel arches */
  bricks(c, X0, 156, X1 - X0, 12, BRICK, 7);
  B(c, X0, 156, X1 - X0, 5.5, ST.base);
  B(c, X0, 161, X1 - X0, 0.5, ST.shade);
  for (let x = X0 + 0.5; x < X1; x += 9) {
    B(c, x, 161.5, 3, 5, ST.base);
    B(c, x, 161.5, 0.5, 5, ST.pale);
    B(c, x + 2.5, 161.5, 0.5, 5, ST.shade);
    B(c, x - 0.5, 166, 4, 1, ST.shade);
    arch(c, x + 3, 158.5, 6, 3, 3, BRICK.base, 0.5);
    arch(c, x + 3.5, 159, 5, 2.5, 2.5, BRICK.dark, 0.5);
  }
  B(c, 280, 152.5, 80, 3.5, ST.base);
  B(c, 280, 155.5, 80, 0.5, ST.shade);
  B(c, 278, 151, 82, 1.5, ST.shade);
  B(c, 276, 146, 84, 5, ST.pale);
  B(c, 276, 146, 84, 1, '#ffffff');
  B(c, 276, 150, 84, 1, ST.shade);
  for (let x = 282; x < 360; x += 12) B(c, x, 147.5, 0.5, 2.5, ST.shade);

  /* the shaft: brick between stone corners */
  bricks(c, 291, 168, 57, PLINTH - 168, BRICK, 1);
  // the right of the wall falls into shade, the left catches the light
  c.globalAlpha = 0.16;
  B(c, 338, 168, 10, PLINTH - 168, '#5a2f4a');
  c.globalAlpha = 0.08;
  B(c, 330, 168, 8, PLINTH - 168, '#5a2f4a');
  c.globalAlpha = 0.28;
  B(c, 291, 168, 57, 2, '#5a2f4a');
  c.globalAlpha = 1;
  speckle(c, 291, 170, 57, 330, '#a56a72', 40, 17, 0.5);
  quoins(c, X0, 168, 8, PLINTH - 168, 0, 21);
  quoins(c, 348, 168, 8, PLINTH - 168, -1, 23);
  B(c, X0, 168, 0.5, PLINTH - 168, ST.pale);
  B(c, X1 - 1, 168, 1, PLINTH - 168, ST.shade);
  for (let i = 0; i < RACK.holes; i++) paintOpening(c, holeTop(i));
  // the string course under the fifth window, then the clock and the water door
  band(c, 281, 401, 77, 4);
  c.globalAlpha = 0.25;
  B(c, 291, 405, 57, 1.5, '#5a2f4a');
  c.globalAlpha = 1;
  paintClock(c, 319.5, 432);
  paintDoor(c);
  // stains running down from the sills
  c.globalAlpha = 0.5;
  for (let i = 0; i < 7; i++) B(c, 292 + hash(i, 31) * 54, 406 + hash(i, 33) * 40, 0.5, 6 + hash(i, 35) * 12, '#a8686f');
  c.globalAlpha = 1;

  /* the plinth slab */
  B(c, 266, PLINTH, 96, 3, ST.pale);
  B(c, 266, PLINTH, 96, 0.5, '#ffffff');
  B(c, 266, PLINTH + 3, 96, 3, ST.base);
  B(c, 268, PLINTH + 6, 94, 1.5, ST.shade);
  for (let x = 276; x < 360; x += 17) B(c, x, PLINTH + 1, 0.5, 5, ST.shade);
  B(c, 266, PLINTH, 0.5, 6, '#ffffff');
};

/** Everything growing on the tower that does not move. The swaying kelp is painted live by lagoon.ts. */
export const paintTowerGrowth = (c: Ctx) => {
  const orange: readonly [string, string] = ['#e0785a', '#f4a184'];
  const pink: readonly [string, string] = ['#d95f6e', '#f08d92'];
  // roof
  coral(c, 337, 76, 22, orange[0], orange[1], 3, 0.6);
  bush(c, 350, 75, 12, 6, '#8a55b0', '#b684d6', '#5b3a82', 5);
  bush(c, 326, 75.5, 8, 4, '#4a7fc0', '#86b6e6', '#2f558c', 6);
  moss(c, 286, 76, 26, [[4, 9], [13, 22], [16, 12], [22, 6]], 7);
  moss(c, 340, 77, 14, [[6, 7]], 8);
  // balcony
  coral(c, 280, 146, 17, orange[0], orange[1], 9, 0.7);
  bush(c, 285, 145, 9, 5, '#4a7fc0', '#86b6e6', '#2f558c', 10);
  moss(c, 291, 146, 22, [[3, 8], [9, 5], [18, 10]], 11);
  disc(c, 301, 142.5, 3.5, 2.5, '#d9603a', 0.5);
  disc(c, 301, 142, 3, 2, '#f08a5a', 0.5);
  B(c, 300.5, 141.5, 1.5, 1, '#fbd9a0');
  moss(c, 276, 147, 8, [[2, 30], [4.5, 44], [6.5, 18]], 12);
  bush(c, 336, 144.5, 11, 6, '#4a7fc0', '#86b6e6', '#2f558c', 13);
  bush(c, 350, 143.5, 16, 9, '#8a55b0', '#b684d6', '#5b3a82', 14);
  moss(c, 338, 148, 16, [[5, 14], [9, 34], [12, 20]], 15);
  // base: the olive wrack, corals, soft mounds, moss over the lip of the slab
  wrack(c, 285, PLINTH, 78, -0.1, 2);
  wrack(c, 291, PLINTH, 46, 0.06, 5);
  coral(c, 268, PLINTH, 34, pink[0], pink[1], 17, 0.62);
  coral(c, 276, PLINTH, 20, orange[0], orange[1], 18, 0.7);
  bush(c, 300, PLINTH - 1, 14, 7, '#3f6f9a', '#6fa0c8', '#284a6c', 19);
  bush(c, 336, PLINTH - 1, 12, 8, '#d95f6e', '#f08d92', '#9c3c4c', 20);
  bush(c, 348, PLINTH - 1, 12, 7, '#6a63c8', '#9c98e8', '#443f8c', 21);
  coral(c, 357, PLINTH, 22, '#c8455a', '#ee7f88', 22, 0.6);
  moss(c, 282, PLINTH + 1, 26, [[6, 9], [12, 22], [15, 12]], 23);
  moss(c, 330, PLINTH + 2, 12, [[5, 8]], 24);
};
