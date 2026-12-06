// THE LAGOON WAKES: what the day's shared letters add to the drowned Venice (THE LIVING POSTCARD, see ./wake.ts).
// Three steps in the place's own terms, with a small thing more on the even levels so each name is true:
//   1 A LAMP ON THE COLUMN  two more lamps hang from the courier's column and its lantern throws a wider light;
//                           the great window of the palace on the left lights up
//   2 THE WINDOWS LIGHT     every window of that palace
//   3 THE LAMPS HANG        two gondolas lie on the surface overhead, lamps let down from the first on long lines
//   4 THE SHELL BUNTING     strings of shells along the palace's cornice and balcony
//   5 THE FESTIVAL BARGE    a great gilded barge on the surface, a row of lamps hung deep into the water under it
// TRUE TO THE PLACE: no new fish (a fish means GULP), no drifting things, no arrows. Lamps are warm glass ferali.
// WHERE: the upper left of the water and the left palace (the corridor runs from the column up to the tower and
// leaves them free), the surface band at the very top. Nothing on or beside the tower or its bell.
// THE PLAYER'S OWN LIGHTS: ten lamps on the line let down from the first gondola, at the left edge.
import { R } from '../art/base';
import type { Ctx } from '../art/base';
import { glowOf } from './wake';
import type { Wake, Zone } from './wake';

const WARM = '#ffd98a';
const CORE = '#fff6d0';
const GLOW = '255,206,120';
const HULL = '#0f2c36';
const HULL_L = '#245662';
const FRAME = '#1c3c44';
const SURFACE = 40;
const ownAt = (k: number) => ({ x: 7, y: 72 + k * 14 });

/** a glass lamp on a line, its top at x, y; unlit it is only its dark frame */
const ferale = (c: Ctx, x: number, y: number, lit: boolean, big = false) => {
  if (big) {
    glowOf(c, x, y + 4, 12, GLOW, 0.08);
    R(c, x - 1, y, 2, 1, FRAME);
    R(c, x - 3, y + 1, 6, 6.5, FRAME);
    R(c, x - 2.5, y + 1.5, 5, 5.5, WARM);
    R(c, x - 2.5, y + 1.5, 5, 1, '#ffe9b0');
    R(c, x - 1, y + 2.5, 2, 4, CORE);
    R(c, x - 0.25, y + 1.5, 0.5, 5.5, 'rgba(28,60,68,0.5)');
    R(c, x - 2, y + 7.5, 4, 1, FRAME);
    return;
  }
  if (lit) glowOf(c, x, y + 3, 9, GLOW, 0.07);
  R(c, x - 1, y, 2, 1, FRAME);
  R(c, x - 2, y + 1, 4, 4.5, FRAME);
  R(c, x - 1.5, y + 1.5, 3, 3.5, lit ? WARM : '#2f5a62');
  if (lit) R(c, x - 0.5, y + 2, 1, 2.5, CORE);
  R(c, x - 1.5, y + 5.5, 3, 0.5, FRAME);
};
/** the light a hung lamp lets fall through the water: a column that thins out */
const fall = (c: Ctx, x: number, y: number, deep: number) => {
  for (let k = 0; k < deep; k += 2) R(c, x - 3 - k * 0.04, y + 6 + k, 6 + k * 0.08, 2, `rgba(${GLOW},${0.09 * (1 - k / deep)})`);
};
const line = (c: Ctx, x: number, y0: number, y1: number) => {
  for (let y = y0; y < y1; y += 1) R(c, x - 0.25, y, 0.5, 0.5, '#bfe6e2');
};
/** a pointed window lit from inside: `w` wide, its point at `top` */
const pointed = (c: Ctx, cx: number, top: number, w: number, h: number, a = 0.86) => {
  const rise = w * 0.75;
  for (let y = 0; y < h; y += 0.5) {
    const half = y >= rise ? w / 2 : (w / 2) * Math.sin(((y + 0.5) / rise) * (Math.PI / 2));
    R(c, cx - half, top + y, half * 2, 0.5, `rgba(255,214,128,${a})`);
  }
  R(c, cx - 0.25, top + rise * 0.6, 0.5, h - rise * 0.6, '#3d8e98'); // the mullion
  R(c, cx - w / 2, top + rise + 1, w, 0.5, '#3d8e98');
};
/** a gondola seen from below, lying on the surface: `x` its stern, `len` its length */
const gondola = (c: Ctx, x: number, len: number) => {
  R(c, x - 2, SURFACE, len + 5, 2, HULL);
  R(c, x, SURFACE + 2, len, 3, HULL);
  R(c, x + 3, SURFACE + 5, len - 7, 2.5, HULL);
  R(c, x + 8, SURFACE + 7.5, len - 18, 1.5, HULL);
  R(c, x + 3, SURFACE + 5, len - 7, 0.5, HULL_L);
  R(c, x + len + 2, SURFACE - 1.5, 2, 3, HULL); // the iron at the prow, just breaking down through the surface
  R(c, x - 3, SURFACE, 1.5, 1, HULL);
};
const BARGE = { x: 58, len: 124 };
/** the gilded barge of state from below: a deep red hull, gold along its wales, a row of oar ports */
const barge = (c: Ctx) => {
  const { x, len } = BARGE;
  R(c, x - 3, SURFACE, len + 8, 3, '#5a1410');
  R(c, x, SURFACE + 3, len + 2, 6, '#7a1f1a');
  R(c, x + 4, SURFACE + 9, len - 8, 6, '#6a1a16');
  R(c, x + 12, SURFACE + 15, len - 26, 4, '#4a1210');
  R(c, x + 24, SURFACE + 19, len - 50, 2, '#3a0e0c');
  R(c, x - 3, SURFACE + 2.5, len + 8, 1, '#f2c14e');
  R(c, x, SURFACE + 8.5, len + 2, 0.5, '#b98420');
  R(c, x + 4, SURFACE + 14.5, len - 8, 0.5, '#b98420');
  for (let i = 0; i < 20; i++) R(c, x + 6 + i * 6, SURFACE + 5, 2, 1.5, '#f2c14e');
  for (let i = 0; i < 9; i++) R(c, x + 10 + i * 13, SURFACE + 11, 3, 1.5, '#ffe9a8');
  // the carved prow and the stern lifted through the surface
  R(c, x + len + 5, SURFACE - 2, 3, 5, '#f2c14e');
  R(c, x + len + 8, SURFACE - 3, 2, 3, '#b98420');
  R(c, x - 6, SURFACE - 1, 3, 3, '#f2c14e');
};
/** where the barge's lamps hang: [x, depth of the lamp] */
const HUNG = [[70, 92], [87, 126], [104, 100], [121, 142], [138, 106], [155, 124], [171, 96]];
const A_HUNG = [[26, 104], [42, 128]];
/** shells on a string from (x0, y) to (x1, y), sagging: scallops white, rose and gold in turn */
const shells = (c: Ctx, x0: number, x1: number, y: number, sag: number) => {
  const n = Math.round((x1 - x0) / 5.5);
  for (let x = x0; x <= x1; x += 0.5) {
    const u = (x - x0) / (x1 - x0);
    R(c, x, y + sag * 4 * u * (1 - u), 0.5, 0.5, '#d8f0ea');
  }
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const sx = x0 + (x1 - x0) * u, sy = y + sag * 4 * u * (1 - u) + 0.5;
    const col = i % 3 === 0 ? '#fff6e6' : i % 3 === 1 ? '#ffb0a0' : '#ffd98a';
    R(c, sx - 1.5, sy, 3, 1, col);
    R(c, sx - 1, sy + 1, 2, 1, col);
    R(c, sx - 0.5, sy + 2, 1, 0.5, '#c8a070');
  }
};
const paint = (c: Ctx, level: number) => {
  // the column: a wider pool round its lantern, two small lamps hung from the ends of its slab
  glowOf(c, 24, 456, 26, GLOW, 0.05);
  line(c, 7, 476, 479);
  ferale(c, 7, 479, true);
  line(c, 87, 476, 479);
  ferale(c, 87, 479, true);
  // the palace on the left: its great window
  glowOf(c, 32.5, 312, 22, GLOW, 0.05);
  pointed(c, 32.5, 293, 19, 36);
  if (level >= 2) {
    for (const cx of [9.5, 32.5, 55]) {
      pointed(c, cx, 371, 13, 27);
      R(c, cx - 2, 356, 4, 4, 'rgba(255,214,128,0.8)');
      R(c, cx - 3, 357, 6, 2, 'rgba(255,214,128,0.8)');
    }
    pointed(c, 8, 432, 12, 36, 0.7);
    glowOf(c, 32, 386, 30, GLOW, 0.035);
  }
  if (level >= 3) {
    gondola(c, 4, 46);
    gondola(c, 206, 42);
    for (const [x = 0, y = 0] of A_HUNG) {
      line(c, x, SURFACE + 8, y);
      fall(c, x, y, 46);
      ferale(c, x, y, true, true);
    }
  }
  if (level >= 4) {
    shells(c, 1, 65, 346, 2.5);
    shells(c, 1, 65, 402, 3);
  }
  if (level >= 5) {
    barge(c);
    for (const [x = 0, y = 0] of HUNG) {
      line(c, x, SURFACE + 15, y);
      fall(c, x, y, 26);
      ferale(c, x, y, true, true);
    }
  }
  // the line of the player's own ten lamps, let down at the left edge (from the first gondola, once it is there)
  line(c, 7, SURFACE, 72 + 9 * 14);
  for (let k = 0; k < 10; k++) ferale(c, ownAt(k).x, ownAt(k).y, false);
};
const live = (c: Ctx, t: number, level: number, lights: number, moving: boolean) => {
  for (let k = 0; k < lights; k++) {
    const p = ownAt(k);
    const high = moving && Math.sin(t * 2.4 + k * 1.3) > 0.5;
    R(c, p.x - 3.5, p.y - 0.5, 7, 7.5, `rgba(${GLOW},0.25)`);
    R(c, p.x - 1.5, p.y + 1.5, 3, 3.5, WARM);
    R(c, p.x - 0.5, p.y + 2, 1, high ? 3 : 2.5, CORE);
  }
  if (level < 5 || !moving) return;
  // the barge's lamps breathe, one after another
  for (let i = 0; i < HUNG.length; i++) {
    const p = HUNG[i];
    if (p && Math.sin(t * 2 + i * 1.1) > 0.6) R(c, (p[0] ?? 0) - 1, (p[1] ?? 0) + 2.5, 2, 4, '#ffffff');
  }
};
const ZONES: Zone[] = [
  { from: 1, what: "the line of the player's own ten lamps", x: 3, y: 40, w: 9, h: 166, moves: true },
  { from: 1, what: "a wider light round the column's lantern, a lamp hung at its left end", x: 0, y: 430, w: 52, h: 64 },
  { from: 1, what: "a lamp hung at the right end of the column's slab", x: 78, y: 473, w: 18, h: 19 },
  { from: 1, what: "the palace's great window lit", x: 10, y: 290, w: 45, h: 44 },
  { from: 2, what: 'every window of the left palace', x: 0, y: 354, w: 68, h: 64 },
  { from: 2, what: "the palace's water door lit", x: 0, y: 430, w: 16, h: 40 },
  { from: 3, what: 'the first gondola and the lamps let down from it', x: 0, y: 38, w: 56, h: 185 },
  { from: 3, what: 'the second gondola', x: 202, y: 38, w: 50, h: 12 },
  { from: 4, what: "shells strung along the palace's cornice", x: 0, y: 344, w: 67, h: 8 },
  { from: 4, what: "shells strung along the palace's balcony", x: 0, y: 400, w: 67, h: 9 },
  { from: 5, what: 'the festival barge on the surface', x: 50, y: 36, w: 144, h: 20 },
  { from: 5, what: "the barge's keel", x: 62, y: 56, w: 114, h: 6 },
  { from: 5, what: 'its lamps hung into the water, their light', x: 56, y: 54, w: 128, h: 58, moves: true },
  { from: 5, what: 'the deeper of its lamps, their light', x: 56, y: 112, w: 114, h: 48, moves: true },
  { from: 5, what: 'the light under the last lamp', x: 164, y: 112, w: 14, h: 20 },
  { from: 5, what: 'the light under the deepest lamp', x: 114, y: 160, w: 16, h: 16 },
];
export const wake: Wake = { world: 'sea', zones: ZONES, paint, live };
