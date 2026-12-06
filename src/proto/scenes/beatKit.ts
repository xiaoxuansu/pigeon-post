// Drawing tools and colours of Beat City (the present day): a yard at night that is one great pinball table. Night
// blue, asphalt and brick, and four neon colours, all in hard rectangles on the half-unit grid like every other place.
import { R, hash } from '../art/base';
import type { Ctx } from '../art/base';
import { H, disc } from './moonKit';
import type { Tones } from './steamKit';

export const INK = '#0a0a12';
export const NEON = { mag: '#ff3fa4', cyan: '#3fe0ff', yel: '#ffe04a', orange: '#ff8a3c', green: '#7dff9a', violet: '#a66bff' };
/** each instrument's own colour: its light, and its pad on the boards (boombox, cymbal, snare, drum pad, kick drum) */
export const INSTRUMENT_COL = ['#5fe0ff', '#ffd84a', '#ff6fc0', '#7dff9a', '#ff9a4a'];
/** the brick of the back wall, low in contrast, and the same brick where no lamp reaches */
export const WALL: Tones = { k: '#1b1c2a', d: '#2c2e42', m: '#393c54', l: '#454964', h: '#555a79' };
export const PAVE: Tones = { k: '#1e2130', d: '#353a52', m: '#434962', l: '#555c7a', h: '#727a9a' };
export const CHROME: Tones = { k: '#2a2e3c', d: '#5a6072', m: '#8a93aa', l: '#c9d2e0', h: '#f2f6ff' };
export const NIGHT = '#0f101a';
export const CREAM = '#efe4c8';
export const CREAM_L = '#fff6e0';
export const CREAM_D = '#cdbf9c';

const two = (v: number): string => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0');
/** colour a mixed k of the way to colour b (both written #rrggbb) */
export const mix = (a: string, b: string, k: number): string => {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (sh: number): string => {
    const x = (pa >> sh) & 255;
    const y = (pb >> sh) & 255;
    return two(x + (y - x) * k);
  };
  return `#${ch(16)}${ch(8)}${ch(0)}`;
};
/** how a thing is lit: as it is, or sunk toward the night by k */
export type Shade = (col: string) => string;
const shades = new Map<number, Shade>();
export const shadeOf = (k: number): Shade => {
  let s = shades.get(k);
  if (!s) {
    const memo = new Map<string, string>();
    s = (col) => {
      if (k <= 0) return col;
      let out = memo.get(col);
      if (!out) {
        out = mix(col, NIGHT, k);
        memo.set(col, out);
      }
      return out;
    };
    shades.set(k, s);
  }
  return s;
};

/** A flat ring between radius r0 and r1 (squashed to `sy` of its height), one half-unit row at a time. */
export const ringPx = (c: Ctx, cx: number, cy: number, r1: number, r0: number, col: string, sy = 1) => {
  const ry = r1 * sy;
  for (let y = -ry; y < ry; y += H) {
    const k = (y + H / 2) / sy;
    const o = Math.round(Math.sqrt(Math.max(0, r1 * r1 - k * k)) * 2) / 2;
    const i = Math.abs(k) < r0 ? Math.round(Math.sqrt(r0 * r0 - k * k) * 2) / 2 : 0;
    if (o <= i) continue;
    if (i <= 0) R(c, cx - o, cy + y, o * 2, H, col);
    else {
      R(c, cx - o, cy + y, o - i, H, col);
      R(c, cx + i, cy + y, o - i, H, col);
    }
  }
};
/** An ellipse leaning by `slope` (rise over run), one half-unit column at a time: every pixel stays hard. */
export const tiltDisc = (c: Ctx, cx: number, cy: number, rx: number, ry: number, slope: number, col: string) => {
  for (let x = -rx; x < rx; x += H) {
    const k = (x + H / 2) / rx;
    const hh = Math.round(ry * Math.sqrt(Math.max(0, 1 - k * k)) * 2) / 2;
    if (hh > 0) R(c, cx + x, cy - hh + Math.round(slope * x * 2) / 2, H, hh * 2, col);
  }
};

/**
 * PICTURES for the sign and the stickers of the yard, never letters of any alphabet (the game's only lettering is its
 * own font): a pair of beamed notes, a record, a bolt of lightning, a star. Seven cells wide, seven tall.
 */
const PICTURES = {
  note: ['..#####', '..#####', '..#...#', '..#...#', '.##..##', '###.###', '##..##.'],
  record: ['.#####.', '#######', '###.###', '##.#.##', '###.###', '#######', '.#####.'],
  bolt: ['....##.', '...##..', '..##...', '.#####.', '...##..', '..##...', '.##....'],
  star: ['...#...', '...#...', '#######', '.#####.', '..###..', '.##.##.', '.#...#.'],
};
export type Picture = keyof typeof PICTURES;
export const picture = (c: Ctx, k: Picture, x: number, y: number, cell: number, col: string) => {
  PICTURES[k].forEach((row, j) => {
    for (let i = 0; i < row.length; i++) if (row[i] === '#') R(c, x + i * cell, y + j * cell, cell, cell, col);
  });
};

/** A wall of bricks on the picture's own grid (8 x 4 units, every other course shifted). */
export const bricks = (c: Ctx, x: number, y: number, w: number, h: number, p: Tones, seed = 0) => {
  R(c, x, y, w, h, p.k);
  for (let j = Math.floor(y / 4); j * 4 < y + h; j++) {
    const off = j % 2 ? 4 : 0;
    for (let i = Math.floor((x - off) / 8); i * 8 + off < x + w; i++) {
      const x0 = Math.max(x, i * 8 + off);
      const x1 = Math.min(x + w, i * 8 + off + 7.5);
      const y0 = Math.max(y, j * 4);
      const y1 = Math.min(y + h, j * 4 + 3.5);
      if (x1 <= x0 || y1 <= y0) continue;
      const k = hash(i + seed * 13, j + seed * 7);
      R(c, x0, y0, x1 - x0, y1 - y0, k < 0.22 ? p.d : k < 0.82 ? p.m : k < 0.96 ? p.l : p.h);
      if (k > 0.5 && k < 0.82) R(c, x0, y0, x1 - x0, H, p.l);
    }
  }
};

/** A small record lying flat: black vinyl, two grooves, a label. */
export const smallRecord = (c: Ctx, cx: number, cy: number, r: number, label: string, dot: string) => {
  disc(c, cx, cy, r + 0.5, r + 0.5, INK);
  disc(c, cx, cy, r, r, '#14141d');
  ringPx(c, cx, cy, r - 2, r - 2.5, '#2a2b3c');
  ringPx(c, cx, cy, r - 5, r - 5.5, '#2a2b3c');
  R(c, cx - r * 0.6, cy - r * 0.6, r * 0.35, H, '#3a3c52');
  disc(c, cx, cy, r * 0.38, r * 0.38, label);
  disc(c, cx, cy, 1, 1, dot);
};
/** A cassette lying flat, w x h units from its top left corner. */
export const cassette = (c: Ctx, x: number, y: number, w: number, h: number, body: string, stripes: readonly string[]) => {
  R(c, x - H, y - H, w + 1, h + 1, INK);
  R(c, x, y, w, h, body);
  R(c, x, y, w, 1, CREAM_L);
  R(c, x, y + h - 1.5, w, 1.5, mix(body, INK, 0.35));
  stripes.forEach((col, k) => R(c, x + 2, y + 2.5 + k * 2, w - 4, 1.5, col));
  // the window, with its two reels
  const wy = y + 3 + stripes.length * 2;
  R(c, x + w * 0.2, wy, w * 0.6, h - (wy - y) - 4, INK);
  R(c, x + w * 0.2 + H, wy + H, w * 0.6 - 1, h - (wy - y) - 5, '#23283a');
  disc(c, x + w * 0.34, wy + (h - (wy - y) - 4) / 2, 2, 2, CHROME.l);
  disc(c, x + w * 0.66, wy + (h - (wy - y) - 4) / 2, 2, 2, CHROME.l);
  R(c, x + w * 0.3, y + h - 3, w * 0.4, 1.5, mix(body, INK, 0.5));
};
