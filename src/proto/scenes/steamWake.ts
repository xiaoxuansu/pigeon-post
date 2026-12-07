// STEAM CITY WAKES: what the day's shared letters add to the sorting hall (THE LIVING POSTCARD, see ./wake.ts).
// Three steps, with a small thing more on the even levels:
//   1 THE BOILER LIGHTS         a gas lamp hung under the gantry, a bracket lamp on the right-hand column
//   2 THE GEARS TURN            two more bracket lamps
//   3 THE PIPES RUN             a string of bulbs under the gantry, a lit sight-glass on the brass pipe, the
//   4 THE WORKS ASSEMBLE        furnace's glow on the wall beside it; more bulbs, on the right-hand column
//   5 THE GREAT CLOCK STRIKES   the great clock under the gantry at the left, lit, its hands at twelve; bunting
// The letters here fall in three lanes, so the corridor is three columns: everything stands BETWEEN and beside them
// (x under 44, x 100 to 140, x over 324), clear of the gear, the arm's swing and every mailbox. Nothing moves in play.
// THE PLAYER'S OWN LIGHTS: ten pilot lamps up the left-hand column.
import { R } from '../art/base';
import type { Ctx } from '../art/base';
import { dot, glowOf } from './wake';
import type { Wake, Zone } from './wake';

const BRASS = '#d9a441';
const BRASS_D = '#8a6420';
const IRON = '#23262e';
const WARM = '#ffd27a';
const CORE = '#fff3c4';
const GLOW = '255,180,90';
const ownAt = (k: number) => ({ x: 8, y: 440 - k * 22 });

const gasLamp = (c: Ctx, x: number, y: number) => {
  glowOf(c, x, y + 5, 15, GLOW, 0.07);
  R(c, x - 2.5, y, 5, 1.5, IRON);
  R(c, x - 3.5, y + 1.5, 7, 8, IRON);
  R(c, x - 2.5, y + 2, 5, 7, WARM);
  R(c, x - 1, y + 4, 2, 4.5, CORE);
  R(c, x - 0.25, y + 2, 0.5, 7, 'rgba(35,38,46,0.6)');
  R(c, x - 2, y + 9.5, 4, 1, BRASS_D);
};
const hung = (c: Ctx, x: number, from: number, y: number) => {
  R(c, x - 0.5, from, 1, y - from, IRON);
  gasLamp(c, x, y);
};
/** a lamp on an iron bracket from a column; `dir` is the side the lamp stands out on */
const bracket = (c: Ctx, x: number, y: number, dir: 1 | -1) => {
  R(c, dir > 0 ? x - 8 : x, y - 1, 8, 1, IRON);
  R(c, dir > 0 ? x - 8 : x + 7, y - 1, 1, 6, IRON);
  gasLamp(c, x, y);
};
const bulbs = (c: Ctx, x0: number, x1: number, y: number, sag: number) => {
  const n = Math.round((x1 - x0) / 6);
  for (let x = x0; x <= x1; x += 0.5) {
    const u = (x - x0) / (x1 - x0);
    R(c, x, y + sag * 4 * u * (1 - u), 0.5, 0.5, IRON);
  }
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const bx = x0 + (x1 - x0) * u, by = y + sag * 4 * u * (1 - u) + 0.5;
    R(c, bx - 2, by - 0.5, 4, 4, `rgba(${GLOW},0.22)`);
    R(c, bx - 1, by, 2, 2.5, WARM);
    R(c, bx - 0.5, by + 0.5, 1, 1.5, CORE);
  }
};
const bunting = (c: Ctx, x0: number, x1: number, y: number, sag: number) => {
  const n = Math.round((x1 - x0) / 6);
  for (let x = x0; x <= x1; x += 0.5) {
    const u = (x - x0) / (x1 - x0);
    R(c, x, y + sag * 4 * u * (1 - u), 0.5, 0.5, '#c9b08a');
  }
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    const bx = x0 + (x1 - x0) * u, by = y + sag * 4 * u * (1 - u) + 0.5;
    const col = i % 3 === 0 ? '#c8371b' : i % 3 === 1 ? '#f6ecd4' : BRASS;
    for (let k = 0; k < 5; k++) R(c, bx - 2 + k * 0.4, by + k, 4 - k * 0.8, 1, col);
  }
};
const CLOCK = { x: 25, y: 209, r: 15 };
const clock = (c: Ctx) => {
  const { x, y, r } = CLOCK;
  glowOf(c, x, y, r + 3.5, GLOW, 0.08);
  R(c, x - 1, y - r - 5, 2, 5, IRON); // hung from the gantry
  dot(c, x, y, r, IRON);
  dot(c, x, y, r - 1, BRASS);
  dot(c, x, y, r - 2.5, BRASS_D);
  dot(c, x, y, r - 3, '#fff3d2');
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    const big = k % 3 === 0;
    R(c, x + Math.sin(a) * (r - 5) - (big ? 1 : 0.5), y - Math.cos(a) * (r - 5) - (big ? 1 : 0.5), big ? 2 : 1, big ? 2 : 1, IRON);
  }
  // both hands at twelve: it strikes
  R(c, x - 0.75, y - r + 5.5, 1.5, r - 5, IRON);
  R(c, x + 0.25, y - r + 8, 1, r - 8, '#c8371b');
  dot(c, x, y, 1.5, IRON);
  R(c, x - 0.5, y - 0.5, 1, 1, BRASS);
};
/**
 * THE PIPES RUN (3): a great steam main down the open band between the letter's lanes (x 100 to 144), its joints
 * glowing, steam light in its gauges: the works come alive from the gantry to the floor.
 */
const MAIN = { x: 112, top: 228, foot: 466, w: 16 }; // (it stops short of the pit's sliding grate, y 487)
const steamMain = (c: Ctx) => {
  for (let y = MAIN.top + 20; y < MAIN.foot; y += 40) glowOf(c, MAIN.x + MAIN.w / 2, y, 20, GLOW, 0.04);
  R(c, MAIN.x - 1, MAIN.top, MAIN.w + 2, MAIN.foot - MAIN.top, IRON);
  R(c, MAIN.x, MAIN.top, MAIN.w, MAIN.foot - MAIN.top, BRASS_D);
  R(c, MAIN.x + 3, MAIN.top, 4, MAIN.foot - MAIN.top, BRASS);
  R(c, MAIN.x + 4, MAIN.top, 1.5, MAIN.foot - MAIN.top, '#f4d07a');
  for (let y = MAIN.top + 14; y < MAIN.foot - 8; y += 34) {
    // a flanged joint, its bolts, and a round gauge glowing with the heat inside
    R(c, MAIN.x - 3, y, MAIN.w + 6, 5, IRON);
    R(c, MAIN.x - 2, y + 1, MAIN.w + 4, 3, BRASS_D);
    for (let b = 0; b < 4; b++) R(c, MAIN.x - 1 + b * 5.5, y + 1.5, 1.5, 1.5, BRASS);
    dot(c, MAIN.x + MAIN.w / 2, y + 17, 5, IRON);
    dot(c, MAIN.x + MAIN.w / 2, y + 17, 4, WARM);
    dot(c, MAIN.x + MAIN.w / 2, y + 17, 2, CORE);
    glowOf(c, MAIN.x + MAIN.w / 2, y + 17, 11, GLOW, 0.08);
  }
};
/** THE GREAT CLOCK STRIKES (5): a great lit clock face hung in the open band right of the middle lane, at twelve */
const FACE = { x: 232, y: 384, r: 24 };
const greatClock = (c: Ctx) => {
  glowOf(c, FACE.x, FACE.y, FACE.r + 6, GLOW, 0.12);
  dot(c, FACE.x, FACE.y, FACE.r + 3, IRON);
  dot(c, FACE.x, FACE.y, FACE.r + 1.5, BRASS);
  dot(c, FACE.x, FACE.y, FACE.r - 1, '#fff1c8');
  dot(c, FACE.x, FACE.y, FACE.r - 4, '#ffe6a0');
  for (let h = 0; h < 12; h++) {
    const a = (h / 12) * Math.PI * 2;
    const r0 = FACE.r - 5;
    R(c, FACE.x + Math.sin(a) * r0 - 1, FACE.y - Math.cos(a) * r0 - 1, 2, 2, h % 3 === 0 ? IRON : BRASS_D);
  }
  // both hands at twelve
  R(c, FACE.x - 1, FACE.y - FACE.r + 6, 2, FACE.r - 6, IRON);
  R(c, FACE.x - 1.5, FACE.y - FACE.r + 9, 3, FACE.r - 9, IRON);
  dot(c, FACE.x, FACE.y, 2.5, BRASS_D);
  // its hanger from the gantry above
  R(c, FACE.x - 0.5, FACE.y - FACE.r - 26, 1, 23, IRON);
};
const paint = (c: Ctx, level: number) => {
  hung(c, 121, 186, 203);
  if (level >= 3) steamMain(c);
  if (level >= 5) greatClock(c);
  bracket(c, 345, 292, 1);
  if (level >= 2) {
    bracket(c, 27, 292, 1);
    bracket(c, 345, 448, 1);
  }
  if (level >= 3) {
    bulbs(c, 101, 139, 188, 2);
    // a sight-glass on the brass pipe, lit from within
    R(c, 26, 322.5, 8, 6, BRASS_D);
    R(c, 27, 323.5, 6, 4, WARM);
    R(c, 28, 324.5, 3, 2, CORE);
    glowOf(c, 30, 325.5, 9, GLOW, 0.07);
    // the furnace's glow on the wall beside it
    glowOf(c, 346, 566, 16, '255,120,60', 0.06);
  }
  if (level >= 4) {
    bulbs(c, 328, 356, 190, 1.5);
    bulbs(c, 328, 356, 360, 1.5);
    bracket(c, 27, 400, 1);
  }
  if (level >= 5) {
    clock(c);
    bunting(c, 101, 139, 193.5, 2.5);
    bunting(c, 328, 356, 228, 2);
  }
  // ten pilot lamps up the left-hand column, dark until a letter of the player's own lights each
  for (let k = 0; k < 10; k++) {
    const p = ownAt(k);
    R(c, p.x - 2.5, p.y - 0.5, 5, 6, IRON);
    R(c, p.x - 1.5, p.y + 0.5, 3, 4, '#4a3a2c');
    R(c, p.x - 2, p.y + 5.5, 4, 1, BRASS_D);
  }
};
const live = (c: Ctx, t: number, _level: number, lights: number, moving: boolean) => {
  for (let k = 0; k < lights; k++) {
    const p = ownAt(k);
    R(c, p.x - 4, p.y - 2, 8, 9, `rgba(${GLOW},0.25)`);
    R(c, p.x - 1.5, p.y + 0.5, 3, 4, WARM);
    R(c, p.x - 0.5, p.y + 1.5, 1, moving && Math.sin(t * 2.5 + k * 1.6) > 0.5 ? 3 : 2.5, CORE);
  }
};
const ZONES: Zone[] = [
  { from: 1, what: "the player's own ten pilot lamps", x: 3, y: 238, w: 10, h: 210, moves: true },
  { from: 1, what: 'a gas lamp hung under the gantry', x: 105, y: 186, w: 32, h: 38 },
  { from: 1, what: 'a bracket lamp on the right-hand column', x: 329, y: 281, w: 31, h: 32 },
  { from: 2, what: 'a bracket lamp on the left-hand column', x: 11, y: 281, w: 32, h: 32 },
  { from: 2, what: 'a second lamp on the right-hand column', x: 329, y: 437, w: 31, h: 32 },
  { from: 3, what: 'bulbs strung under the gantry', x: 99, y: 187, w: 42, h: 8 },
  { from: 3, what: 'a lit sight-glass on the brass pipe', x: 21, y: 316, w: 18, h: 19 },
  { from: 3, what: "the furnace's glow on the wall beside it", x: 330, y: 550, w: 30, h: 32 },
  { from: 4, what: 'bulbs on the right-hand column', x: 326, y: 189, w: 32, h: 7 },
  { from: 4, what: 'bulbs on the right-hand column, lower', x: 326, y: 359, w: 32, h: 7 },
  { from: 4, what: 'a second lamp on the left-hand column', x: 11, y: 389, w: 32, h: 32 },
  { from: 5, what: 'the great clock, lit, at twelve', x: 6, y: 188, w: 38, h: 40 },
  { from: 3, what: 'the great steam main down the open band, its gauges glowing', x: 98, y: MAIN.top - 2, w: 46, h: MAIN.foot - MAIN.top + 16 },
  { from: 5, what: 'the great clock face, lit, at twelve, and its hanger', x: FACE.x - FACE.r - 7, y: FACE.y - FACE.r - 28, w: (FACE.r + 7) * 2, h: FACE.r * 2 + 36 },
  { from: 5, what: 'bunting under the gantry', x: 99, y: 193, w: 42, h: 10 },
  { from: 5, what: 'bunting on the right-hand column', x: 326, y: 227, w: 32, h: 9 },
];
export const wake: Wake = { world: 'steam', zones: ZONES, paint, live };
