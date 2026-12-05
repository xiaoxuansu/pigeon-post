// Steam City, about 1850: the inside of the mail-sorting engine house, everything that never moves. Painted in code to
// match refs/locked/scene_steam.png: a brick hall with three tall lit windows, the iron gantry the little locomotive
// runs on, lattice columns, forked brass pipes, the open slate band the letter falls through, the pit in its brick
// block, the piston's cylinder, the beds of the two belts, the cobbles. Baked once; the machine is painted over it.
import { R, hash } from '../art/base';
import type { Ctx } from '../art/base';
import { ARM, BELT_LOW, BELT_UP, COBBLES, GRATE, PISTON } from '../../game/rescue';
import { VH, VW } from './types';
import { H, disc, dith, glow, poly, seg } from './moonKit';
import { BODY, BRASS, BRICK, COPPER, DEEP, INK, IRON, RED, RED_L, SHADE, bricks, dial, flangeH, flangeV, girder, lattice, pipeH, pipeV, valve } from './steamKit';
import type { Tones } from './steamKit';

/** the deck the train's wheels run on */
export const DECK = 152;
/** the wheels the dressing turns, and where its steam comes out */
export const BIG_GEAR = { x: 232, y: 176 };
export const VENTS = { pipe: { x: 66, y: 300 }, pot: { x: 333, y: 347 } };
export const FURNACE = { x: 306, y: 552, w: 26, h: 30 };
export const LAMPS = [13, 347];
/** where a belt's bed begins at the left, and how thick it is */
export const bedOf = (b: { y: number; mid: number; reach: number }): { x: number; y: number } => ({ x: b.mid - b.reach - 26, y: b.y + BODY });
export const BED = 13;
export const ROLLERS = [8, 36, 64, 92];
/** the top of the piston's cylinder, and of the block the pit is cut in */
export const CYL = PISTON.bottom + BODY + 8;
export const BLOCK = GRATE.y + GRATE.deep + 1;
export const PIT = { x0: GRATE.mid - GRATE.reach - 22, x1: GRATE.mid + GRATE.reach + 22 };

/** the one darker tone laid flat over what the windows do not light, and where the foot of the hall begins */
const GLOOM = 'rgba(10,7,12,0.38)';
const FOOT = 468;
const STONE: Tones = { k: '#272120', d: '#3a322e', m: '#4c433c', l: '#60554b', h: '#7a6c5e' };
const GLASS = ['#f8d8a8', '#f3c08c', '#e9a670', '#d98d5a', '#c0764c', '#a8623f'];

/** A tall arched opening: a brick recess, a ring of voussoirs, and warm glass in small panes. */
const archWindow = (c: Ctx, cx: number, top: number, bottom: number) => {
  const half = (y: number, hw: number, t: number) => (y < t + hw ? Math.sqrt(Math.max(0, hw * hw - (t + hw - y) ** 2)) : hw);
  for (let y = top - 22; y < bottom + 8; y += H) {
    const o = half(y, 36, top - 22);
    const i = half(y, 31, top - 17);
    // the ring of the arch, then the shaded recess inside it
    if (o > 0) R(c, cx - o, y, o * 2, H, y < top + 14 ? (Math.floor(Math.atan2(top + 14 - y, o) * 9) % 2 ? BRICK.l : BRICK.m) : BRICK.d);
    if (y >= top - 17 && i > 0) R(c, cx - i, y, i * 2, H, SHADE.m);
  }
  for (let y = top - 17; y < bottom + 8; y += 4) {
    const i = half(y, 31, top - 17);
    for (let x = cx - i + ((y / 4) % 2 ? 0 : 4); x < cx + i - 6; x += 8) if (hash(Math.round(x), Math.round(y)) > 0.35) R(c, x, y, 7, 3, hash(Math.round(x), Math.round(y) + 9) > 0.6 ? SHADE.l : SHADE.h);
  }
  for (let y = top; y < bottom; y += H) {
    const w = half(y, 22, top);
    if (w <= 0) continue;
    R(c, cx - w - 1.5, y - 1.5, w * 2 + 3, 2, '#2a1512');
  }
  for (let y = top; y < bottom; y += H) {
    const w = half(y, 22, top);
    if (w <= 0) continue;
    const k = (y - top) / (bottom - top);
    R(c, cx - w, y, w * 2, H, GLASS[Math.min(5, Math.floor(k * 5.2 + hash(Math.round(y * 2), 3) * 0.5))] ?? '#e9a670');
    // glazing bars: the uprights, and a cross bar every eleven units
    for (let m = -14; m <= 14; m += 7) if (Math.abs(m) < w - 1) R(c, cx + m - H, y, 1.5, H, '#5a3020');
    if (Math.round((y - top) * 2) % 22 < 2 && y > top + 6) R(c, cx - w, y, w * 2, H, '#5a3020');
  }
  // the sill
  R(c, cx - 28, bottom, 56, 3, INK);
  R(c, cx - 27.5, bottom, 55, 2, BRICK.h);
};

const lamp = (c: Ctx, x: number) => {
  const y = COBBLES;
  glow(c, x, y - 60, 12, 28, '#b8661e', '#70401a');
  R(c, x - 1.5, y - 50, 3, 50, INK);
  R(c, x - 1, y - 50, 2, 50, IRON.d);
  R(c, x - 1, y - 50, H, 50, IRON.l);
  R(c, x - 3.5, y - 4, 7, 4, INK);
  R(c, x - 3, y - 3.5, 6, 3.5, IRON.m);
  // the lantern: an iron cage, a cap, the flame's glass
  R(c, x - 8, y - 72, 16, 22, INK);
  R(c, x - 7, y - 70, 14, 18, '#f08a2c');
  R(c, x - 5.5, y - 68, 11, 15, '#ffb347');
  R(c, x - 3, y - 65, 6, 11, '#ffe08a');
  R(c, x - 1.5, y - 62, 3, 7, '#fff8dc');
  R(c, x - 7, y - 70, 1, 18, IRON.k);
  R(c, x + 6, y - 70, 1, 18, IRON.k);
  R(c, x - 9.5, y - 74, 19, 3, INK);
  R(c, x - 9, y - 73.5, 18, 2, IRON.l);
  R(c, x - 6, y - 77.5, 12, 4, INK);
  R(c, x - 5.5, y - 77, 11, 3, IRON.m);
  R(c, x - 2, y - 80.5, 4, 3.5, INK);
  R(c, x - 8, y - 52, 16, 3, INK);
  R(c, x - 7.5, y - 51.5, 15, 2, IRON.l);
};

/** The bed of a belt: the dark loop, its rollers, and the brackets that carry it. The cleats and the pins are the machine's. */
const beltBed = (c: Ctx, b: { y: number; mid: number; reach: number }) => {
  const { x, y } = bedOf(b);
  R(c, x - 1.5, y - H, VW - x + 4, BED + 1, INK);
  R(c, x - 1, y, VW - x + 4, BED, IRON.k);
  R(c, x - 1, y, VW - x + 4, 2.5, IRON.d);
  R(c, x - 1, y + BED - 2.5, VW - x + 4, 2.5, IRON.d);
  R(c, x - 1, y + BED - 3, VW - x + 4, H, IRON.m);
  for (const dx of ROLLERS) {
    const cx = x + dx;
    const cy = y + BED / 2;
    disc(c, cx, cy, 4.5, 4.5, INK);
    disc(c, cx, cy, 4, 4, BRASS.d);
    disc(c, cx - H, cy - H, 3, 3, BRASS.m);
    disc(c, cx, cy, 1.5, 1.5, BRASS.k);
  }
  // the end cap, proud of the loop
  R(c, x - 3, y + 1, 3, BED - 2, INK);
  R(c, x - 2.5, y + 1.5, 2, BED - 3, IRON.m);
};

/** The whole hall, everything that stands still. */
export const paintHall = (c: Ctx) => {
  /* the walls: lit brick above the gantry, shaded brick behind the machine, the deepest under the belts */
  bricks(c, 0, 0, VW, 204, BRICK, 1);
  R(c, 0, 0, VW, 54, 'rgba(20,10,12,0.5)');
  bricks(c, 0, 204, VW, COBBLES - 204, SHADE, 2);
  bricks(c, 0, 500, VW, COBBLES - 500, DEEP, 3);
  R(c, 0, 200, VW, 5, INK);
  R(c, 0, 200.5, VW, 3, STONE.d);
  R(c, 0, 200.5, VW, 1, STONE.l);
  archWindow(c, 64, 62, 168);
  archWindow(c, 180, 62, 168);
  archWindow(c, 296, 62, 168);
  dith(c, 0, 168, VW, 32, 'rgba(20,10,12,0.35)', H);

  /* the corner under the gantry is out of the windows' light: one flat tone darker */
  poly(c, [[0, 205], [196, 205], [24, 338], [24, BLOCK], [0, BLOCK]], GLOOM);

  /* the open band the letter falls through: slate dark, running down from the right to the left */
  const band: readonly (readonly [number, number])[] = [[196, 208], [276, 208], [276, 372], [134, 468], [24, 468], [24, 338]];
  poly(c, band, '#262a34');
  poly(c, [[204, 216], [268, 216], [268, 366], [132, 458], [34, 458], [34, 342]], '#2b303b');
  seg(c, 24, 338, 196, 208, 1, '#191c24');
  seg(c, 276, 372, 134, 468, 1, '#191c24');
  for (let i = 0; i < 46; i++) {
    const x = 40 + hash(i, 31) * 226;
    const y = 216 + hash(i, 32) * 240;
    if (y > 338 - (x - 24) * 0.756 + 10 && y < 468 - (x - 134) * 0.676 - 8) R(c, x, y, 5 + hash(i, 33) * 6, H, i % 3 ? '#30353f' : '#232730');
  }
  // the roof brace along the band's upper edge
  seg(c, 38, 322, 194, 204, 2, INK);
  seg(c, 38, 321, 194, 203, 1, IRON.m);

  /* iron behind the machine: columns, the far girders */
  lattice(c, 277, 0, 16, 500, IRON);
  lattice(c, 338, 0, 20, 500, IRON);
  girder(c, 198, 158, VW - 198, 26, { ...IRON, l: IRON.m });
  lattice(c, 2, 186, 18, BLOCK - 186, IRON);
  R(c, 60.5, 186, 7, BLOCK - 186, INK);
  R(c, 61, 186, 6, BLOCK - 186, IRON.d);
  R(c, 61, 186, 1.5, BLOCK - 186, IRON.m);
  for (let y = 196; y < BLOCK; y += 22) R(c, 60, y, 8, 2, IRON.k);
  // the arched bracket under the gantry
  for (let k = 0; k <= 40; k++) {
    const a = (k / 40) * (Math.PI / 2);
    R(c, 68 + (1 - Math.cos(a)) * 46 - 1.5, 240 - Math.sin(a) * 54 - 1.5, 3, 3, INK);
  }
  for (let k = 0; k <= 40; k++) {
    const a = (k / 40) * (Math.PI / 2);
    R(c, 68 + (1 - Math.cos(a)) * 46 - 1, 240 - Math.sin(a) * 54 - 1, 2, 2, IRON.m);
  }

  /* the gantry: rail, deck, lattice girder, the buffer stop at its end */
  girder(c, -2, DECK + 6, 200, 28, IRON);
  R(c, -2, DECK - H, 200, 7, INK);
  R(c, -2, DECK, 199.5, 6, IRON.m);
  R(c, -2, DECK, 199.5, 1.5, IRON.h);
  R(c, -2, DECK + 4.5, 199.5, 1.5, IRON.k);
  for (let x = 4; x < 196; x += 12) R(c, x, DECK + 2.5, 1.5, 1.5, IRON.k);
  R(c, 195, 186, 6, 22, INK);
  R(c, 195.5, 186, 5, 21.5, IRON.d);
  R(c, 187.5, DECK - 14, 9, 14, INK);
  R(c, 188, DECK - 13.5, 8, 13.5, IRON.m);
  R(c, 186, DECK - 15, 5, 8, INK);
  R(c, 186.5, DECK - 14.5, 4, 7, RED);
  R(c, 186.5, DECK - 14.5, 4, 1.5, RED_L);

  /* brass: the long pipe with its elbow and vent, the thin pipe to the copper pot */
  pipeH(c, 130, 384, 190, 3, BRASS);
  pipeH(c, -2, 325, 112, 10, BRASS);
  pipeV(c, 116, 335, 138, 10, BRASS);
  // the elbow
  R(c, 109.5, 324.5, 17, 11, INK);
  R(c, 110, 325, 16, 10, BRASS.m);
  R(c, 110, 326, 14, 2.5, BRASS.l);
  R(c, 110, 326, 12, H, BRASS.h);
  R(c, 123, 328, 3, 8, BRASS.d);
  R(c, 117, 332, 6, 4, BRASS.m);
  R(c, 117, 334, 2.5, 2, BRASS.l);
  flangeH(c, 92, 325, 10, BRASS);
  flangeH(c, 20, 325, 10, BRASS);
  flangeV(c, 116, 348, 10, BRASS);
  flangeV(c, 116, 428, 10, BRASS);
  R(c, 113, 472, 16, 5, INK);
  R(c, 113.5, 472.5, 15, 4, BRASS.d);
  R(c, 113.5, 472.5, 15, 1.5, BRASS.l);
  // the vent on the long pipe
  pipeV(c, 62, 306, 19, 8, BRASS);
  R(c, 59.5, 302.5, 13, 4.5, INK);
  R(c, 60, 303, 12, 3.5, BRASS.m);
  R(c, 60, 303, 12, 1.5, BRASS.h);
  flangeV(c, 62, 320, 8, BRASS);
  valve(c, 40, 330, 6);
  valve(c, 121, 446, 6);
  // the copper pot on the far column, its own vent on top
  const px = VENTS.pot.x;
  R(c, px - 3.5, 348, 7, 6, INK);
  R(c, px - 3, 348.5, 6, 5.5, COPPER.m);
  R(c, px - 3, 348.5, 2, 5.5, COPPER.h);
  R(c, px - 14.5, 353.5, 29, 45, INK);
  R(c, px - 14, 354, 28, 44, COPPER.m);
  R(c, px - 12, 354, 5, 44, COPPER.l);
  R(c, px - 11, 356, 1.5, 40, COPPER.h);
  R(c, px + 8, 354, 6, 44, COPPER.d);
  for (const y of [360, 388]) {
    R(c, px - 15, y - H, 30, 4, INK);
    R(c, px - 14.5, y, 29, 3, BRASS.d);
    R(c, px - 14.5, y, 29, 1, BRASS.l);
  }
  R(c, px - 4, 371, 8, 8, INK);
  R(c, px - 3.5, 371.5, 7, 7, '#ff9a3c');
  R(c, px - 2.5, 373, 5, 4.5, '#ffd27a');

  /* under the belts: the two brick blocks, the pit, the furnace door, the dial on its stand */
  bricks(c, 0, BLOCK, 140, COBBLES - BLOCK, BRICK, 4);
  bricks(c, 296, 500, VW - 296, COBBLES - 500, BRICK, 5);
  const cap = (x: number, y: number, w: number) => {
    R(c, x, y - H, w, 4, INK);
    R(c, x, y, w, 3, STONE.m);
    R(c, x, y, w, 1, STONE.h);
  };
  cap(0, BLOCK, 140);
  cap(296, 500, 64);
  R(c, 139.5, BLOCK, 1.5, COBBLES - BLOCK, BRICK.k);
  R(c, 295.5, 500, 1.5, COBBLES - 500, BRICK.k);
  // the foot of the hall, where the windows' light does not reach: the same flat tone darker (the lamps stand in it)
  R(c, 0, FOOT, VW, COBBLES - FOOT, GLOOM);
  // the pit: dark inside, a course of back bricks, lit jambs
  R(c, PIT.x0 - 2.5, BLOCK + 3, PIT.x1 - PIT.x0 + 5, COBBLES - BLOCK - 3, INK);
  R(c, PIT.x0 - 2, BLOCK + 3, PIT.x1 - PIT.x0 + 4, COBBLES - BLOCK - 3, BRICK.h);
  bricks(c, PIT.x0, BLOCK + 5, PIT.x1 - PIT.x0, COBBLES - BLOCK - 5, DEEP, 6);
  dith(c, PIT.x0, BLOCK + 5, PIT.x1 - PIT.x0, 26, '#0a0709', H);
  R(c, PIT.x0, COBBLES - 4, PIT.x1 - PIT.x0, 4, STONE.d);
  R(c, PIT.x0, COBBLES - 4, PIT.x1 - PIT.x0, 1, STONE.m);
  // the rail the grate slides on
  R(c, 0, BLOCK - 1.5, 138, 2, INK);
  R(c, 0, BLOCK - 1, 138, 1, IRON.l);
  // the furnace door: an iron arch in the right-hand block (its fire is the machine's)
  const f = FURNACE;
  for (let y = -6; y < f.h; y += H) {
    const w = y < 0 ? Math.sqrt(Math.max(0, (f.w / 2 + 3) ** 2 - (y * 2.6) ** 2)) : f.w / 2 + 3;
    R(c, f.x + f.w / 2 - w, f.y + y, w * 2, H, y < -5 || w < 3 ? INK : IRON.m);
  }
  R(c, f.x - 3, f.y - 1, 3, f.h + 1, IRON.l);
  R(c, f.x, f.y, f.w, f.h, '#1a0a08');
  R(c, f.x - 4, f.y + f.h, f.w + 8, 3, INK);
  R(c, f.x - 3.5, f.y + f.h, f.w + 7, 2, IRON.l);
  // the dial on its stand, and the stop valve beside it
  R(c, 237.5, 542, 7, 34, INK);
  R(c, 238, 542, 6, 34, IRON.m);
  R(c, 238, 542, 2, 34, IRON.h);
  R(c, 231.5, 574, 19, 22, INK);
  R(c, 232, 574.5, 18, 21.5, IRON.d);
  R(c, 232, 574.5, 18, 2, IRON.l);
  dial(c, 241, 528, 13, -0.9);
  R(c, 279.5, 566, 7, 30, INK);
  R(c, 280, 566, 6, 30, COPPER.d);
  R(c, 280, 566, 2, 30, COPPER.l);
  valve(c, 283, 560, 6);
  // the post under the lower belt
  const low = bedOf(BELT_LOW);
  R(c, 306.5, low.y + BED, 6, 500 - low.y - BED, INK);
  R(c, 307, low.y + BED, 5, 500 - low.y - BED, COPPER.d);
  R(c, 307, low.y + BED, 1.5, 500 - low.y - BED, COPPER.l);

  /* the piston's cylinder and the sleeve its box sinks into */
  const x = PISTON.x;
  R(c, x - 24.5, PISTON.clear + 2, 49, CYL - PISTON.clear, INK);
  R(c, x - 24, PISTON.clear + 2.5, 48, CYL - PISTON.clear, '#141116');
  dith(c, x - 24, PISTON.clear + 2.5, 48, 10, IRON.k, 1);
  for (let y = PISTON.clear + 14; y < CYL - 4; y += 12) R(c, x - 24, y, 48, 1, IRON.k);
  R(c, x - 18.5, CYL - H, 37, COBBLES - CYL + H, INK);
  R(c, x - 18, CYL, 36, COBBLES - CYL, IRON.m);
  R(c, x - 15, CYL, 5, COBBLES - CYL, IRON.l);
  R(c, x - 14, CYL + 2, 1.5, COBBLES - CYL - 2, IRON.h);
  R(c, x + 10, CYL, 8, COBBLES - CYL, IRON.d);
  for (const y of [CYL, CYL + 22, COBBLES - 8]) {
    R(c, x - 21.5, y - H, 43, 6, INK);
    R(c, x - 21, y, 42, 5, y === CYL ? BRASS.d : IRON.d);
    R(c, x - 21, y, 42, 1.5, y === CYL ? BRASS.l : IRON.h);
  }

  /* the beds of the two belts, and the brackets under the upper one */
  const up = bedOf(BELT_UP);
  for (const bx of [282, 343]) {
    R(c, bx, up.y + BED, 8, 12, INK);
    R(c, bx + H, up.y + BED, 7, 11.5, IRON.m);
    R(c, bx + H, up.y + BED, 2, 11.5, IRON.h);
  }
  beltBed(c, BELT_UP);
  beltBed(c, BELT_LOW);
  // the bearing the arm's wheel turns on
  R(c, ARM.px - 5, ARM.py - 46, 10, 46, INK);
  R(c, ARM.px - 4.5, ARM.py - 46, 9, 46, IRON.m);
  R(c, ARM.px - 4.5, ARM.py - 46, 2.5, 46, IRON.h);

  /* the cobbles */
  R(c, 0, COBBLES, VW, VH - COBBLES, STONE.k);
  for (let j = 0; COBBLES + 3 + j * 6 < VH; j++)
    for (let i = -1; i * 12 < VW; i++) {
      const k = hash(i + 40, j + 90);
      const sx = i * 12 + (j % 2 ? 6 : 0);
      const sy = COBBLES + 3 + j * 6;
      R(c, sx, sy, 11, 5, k < 0.3 ? STONE.d : k < 0.8 ? STONE.m : STONE.l);
      R(c, sx, sy, 11, 1, k < 0.3 ? STONE.m : k < 0.8 ? STONE.l : STONE.h);
    }
  R(c, 0, COBBLES - H, VW, 3.5, INK);
  R(c, 0, COBBLES, VW, 2.5, STONE.l);
  R(c, 0, COBBLES, VW, 1, STONE.h);
  for (const lx of LAMPS) lamp(c, lx);
};

/** Dark iron at the bottom corners, in front of the flight: two wheels half sunk in the cobbles and two small dials. */
export const paintFront = (c: Ctx) => {
  const wheel = (cx: number, cy: number, r: number) => {
    for (let y = -r; y < r; y += H)
      for (let x = -r; x < r; x += H) {
        const d = Math.hypot(x + 0.25, y + 0.25);
        const a = Math.atan2(y, x);
        const tooth = (((a / (Math.PI / 7)) % 1) + 1) % 1 < 0.5;
        if (d > r || (d > r - 4 && !tooth)) continue;
        const spoke = Math.abs(Math.sin(a * 3)) < 0.3 || d < 9 || d > r - 14;
        if (!spoke) continue;
        R(c, cx + x, cy + y, H, H, d > r - 1 || (d > r - 12.5 && d < r - 11.5) || (d < 7 && d > 6) ? '#2a180e' : d > r - 9 ? '#7a4a22' : '#5e3818');
      }
  };
  wheel(4, 98, 46);
  wheel(356, 98, 44);
  wheel(52, 100, 18);
  wheel(310, 100, 16);
  R(c, 101, 70, 3, 22, INK);
  R(c, 101.5, 70, 2, 22, BRASS.d);
  dial(c, 102.5, 66, 8, -2.2);
  R(c, 307.5, 68, 3, 24, INK);
  R(c, 308, 68, 2, 24, BRASS.d);
  dial(c, 309, 64, 8, -0.7);
};
