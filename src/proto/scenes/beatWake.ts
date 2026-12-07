// BEAT CITY WAKES: what the day's shared letters add to the yard (THE LIVING POSTCARD, see ./wake.ts).
// Three steps in the street's own terms, with a small thing more on the even levels so each name is true:
//   1 THE WINDOWS WAKE    the fire escape's window lit, a plant on its sill; far over the wall the city's roofs with
//                         lit windows; the player's speaker stands at the left edge
//   2 THE SIGNS LIGHT UP  two small neon signs on the wall, in pictures (a cup, a heart), never letters
//   3 THE BULBS GO UP     strings of bulbs along the four cables over the wall; a speaker on the right-hand kerb
//   4 THE SPEAKERS GLOW   a second speaker at the wall's right end; every speaker's meter lit; lights on the fire escape
//   5 THE FINAL CHORUS    the whole wall's neon: the mural traced in tubes; a crowd's hands raised at the foot
// THE CORRIDOR covers nearly the whole yard (the board kicks the sleeve anywhere on the table), so what is added
// stands in the few places it leaves: the sky over the wall, the wall's right end and kerb, the left wall beside the
// half-pipe, and the foot of the picture either side of the beat bar. On the wall itself (which the corridor covers)
// only FAR marks: small still lamps and thin tubes, dimmer than a sleeve, painted into the wall. No speaker has a
// coloured ring or plate (that is what an instrument's light looks like); its meter is a row of small square lamps.
// Nothing beats in time: what moves moves on the cover and the card only, never in play.
// THE PLAYER'S OWN LIGHTS: the ten lamps of the meter on the speaker at the left edge.
import { R } from '../art/base';
import type { Ctx } from '../art/base';
import { INK, NEON, ringPx } from './beatKit';
import { VW } from './types';
import { dot, glowOf } from './wake';
import type { Wake, Zone } from './wake';

const WARM = '#e8b35a';
const WARM_CORE = '#ffe2a0';
const WARM_GLOW = '255,190,110';
const BOX = '#1a1c2a';
const BOX_L = '#2c3046';
const CONE = '#0d0e16';
const LED_OFF = '#2e3446';
/** the player's own speaker at the left edge, beside the half-pipe: its meter is the player's own ten lamps */
const OWN = { x: 2, y: 398, w: 13, h: 56 };
const ownAt = (k: number) => ({ x: OWN.x + 4, y: OWN.y + OWN.h - 8 - k * 4.5 });
const ownCol = (k: number) => (k >= 8 ? '#ff5a5a' : k >= 6 ? '#ffd84a' : '#7dff9a');

/** a small picture of 5 x 5 cells for the neon signs: no letters */
type Sign = 'cup' | 'heart';
const SIGNS: Record<Sign, readonly string[]> = {
  cup: ['.....', '####.', '#####', '####.', '.##..'],
  heart: ['##.##', '#####', '#####', '.###.', '..#..'],
};
const sign = (c: Ctx, k: Sign, x: number, y: number, col: string) => {
  R(c, x - 2, y - 2, 14, 14, INK);
  R(c, x - 1.5, y - 1.5, 13, 13, '#0d0d16');
  c.globalAlpha = 0.75;
  SIGNS[k].forEach((row, j) => {
    for (let i = 0; i < row.length; i++) if (row[i] === '#') R(c, x + i * 2, y + j * 2, 2, 2, col);
  });
  c.globalAlpha = 1;
};
/** a speaker cabinet standing on the ground: two dark cones and, at its top, a short meter of square lamps */
const speaker = (c: Ctx, x: number, y: number, w: number, h: number, lit: number) => {
  R(c, x - 0.5, y - 0.5, w + 1, h + 1, INK);
  R(c, x, y, w, h, BOX);
  R(c, x, y, w, 1, BOX_L);
  const r = (w - 4) / 2;
  dot(c, x + w / 2, y + h - r - 3, r, CONE);
  dot(c, x + w / 2, y + h - r - 3, r * 0.4, BOX_L);
  dot(c, x + w / 2, y + h - 3 * r - 6, r * 0.7, CONE);
  for (let i = 0; i < 4; i++) R(c, x + 2 + i * ((w - 5) / 3), y + 2.5, 1.5, 1.5, i < lit ? ownCol(i * 2 + (lit > 3 ? 2 : 0)) : LED_OFF);
};
/** the foot's two corners, clear of the boards and of the letter's way (the right one from y 514, the left from 524) */
const STACK_R = { x: 323, y: 514, w: 35, h: 64 };
const STACK_L = { x: 2, y: 524, w: 32, h: 54 };
const stack = (c: Ctx, b: { x: number; y: number; w: number; h: number }, neon: boolean) => {
  const half = Math.floor((b.w - 3) / 2);
  if (neon) glowOf(c, b.x + b.w / 2, b.y + b.h / 2, b.w / 2, '255,90,200', 0.22);
  speaker(c, b.x + 1, b.y + 1, half, b.h - 2, 4);
  speaker(c, b.x + 2 + half, b.y + 1, half, b.h - 2, 4);
  if (!neon) return;
  // a neon tube round the stack
  R(c, b.x, b.y, b.w, 2, NEON.mag);
  R(c, b.x, b.y + b.h - 2, b.w, 2, NEON.mag);
  R(c, b.x, b.y, 2, b.h, NEON.cyan);
  R(c, b.x + b.w - 2, b.y, 2, b.h, NEON.cyan);
  // the cones ring with light
  for (const cx of [b.x + 1 + half / 2, b.x + 2 + half * 1.5]) {
    ringPx(c, cx, b.y + b.h - half / 2 - 3, half / 2 - 1, half / 2 - 2, NEON.yel);
  }
};
/** a string of bulbs along a cable as beatBack.ts hangs it (the same curve), one bulb every `every` units */
const bulbs = (c: Ctx, x0: number, y0: number, x1: number, y1: number, sag: number, every: number) => {
  for (let x = x0 + every / 2; x < x1; x += every) {
    const k = (x - x0) / (x1 - x0);
    const y = y0 + (y1 - y0) * k + sag * 4 * k * (1 - k) + 1.5;
    R(c, x - 1, y - 1, 3, 3.5, `rgba(${WARM_GLOW},0.18)`);
    R(c, x - 0.5, y, 1.5, 2, Math.round(x / every) % 3 === 0 ? NEON.mag : Math.round(x / every) % 3 === 1 ? WARM : NEON.cyan);
  }
};
/** the city far over the wall: a row of flat roofs, one dark tone, with a few lit windows */
const ROOFS: readonly (readonly [number, number])[] = [[0, 60], [22, 56], [40, 62], [66, 54], [96, 59], [172, 55], [198, 61], [226, 57], [262, 63], [288, 58], [336, 60]];
const roofs = (c: Ctx) => {
  ROOFS.forEach(([x, y], i) => {
    const w = (ROOFS[i + 1]?.[0] ?? VW) - x;
    R(c, x, y, w, 67 - y, '#141b3c');
    R(c, x, y, w, 0.5, '#26305a');
    for (let j = 0; j < 3; j++) {
      const wx = x + 3 + ((i * 7 + j * 9) % Math.max(1, w - 5));
      const wy = y + 2 + ((i + j) % 2) * 3;
      if (wy < 65 && (i + j) % 3 !== 2) R(c, wx, wy, 1.5, 1.5, j === 1 ? '#ffd98a' : '#c8a058');
    }
  });
};
/** the crowd at the foot: heads, and hands raised, as silhouettes; [x, height of the hand, phase] */
const HANDS: readonly (readonly [number, number, number])[] = [
  [10, 606, 0], [26, 612, 1.3], [42, 604, 2.1], [58, 614, 0.7], [74, 607, 2.9], [90, 612, 1.8], [106, 605, 0.4],
  [254, 607, 1.1], [270, 613, 2.6], [286, 604, 0.2], [302, 611, 1.9], [318, 606, 3.1], [334, 613, 0.9], [350, 605, 2.2],
];
const CROWD = '#06060c';
/** where the crowd stands: either side of the beat bar */
const CROWD_SPANS: readonly (readonly [number, number])[] = [[0, 120], [240, VW]];
const crowd = (c: Ctx, t: number, moving: boolean) => {
  // a row of heads and shoulders along the very foot, either side of the beat bar
  for (const [x0, x1] of CROWD_SPANS) for (let x = x0 + 6; x < x1; x += 13) dot(c, x, 636, 6, CROWD);
  for (const [x, y, ph] of HANDS) {
    const sway = moving ? Math.sin(t * 2.2 + ph) : 0;
    const hy = y + Math.round(sway * 2);
    const lean = moving ? Math.sin(t * 1.3 + ph) * 1.5 : 0;
    // the forearm from the crowd up to the open hand, three fingers spread
    for (let yy = hy + 6; yy < 640; yy += 1) R(c, x - 1.5 + lean * ((640 - yy) / 34), yy, 3, 1, CROWD);
    const hx = x + lean;
    R(c, hx - 3, hy, 6, 6.5, CROWD);
    R(c, hx - 3, hy - 4.5, 1.5, 5, CROWD);
    R(c, hx - 0.75, hy - 5.5, 1.5, 6, CROWD);
    R(c, hx + 1.5, hy - 4.5, 1.5, 5, CROWD);
    R(c, hx + 3, hy + 1.5, 2, 2.5, CROWD);
  }
};
/** the yellow bolt of the mural, as its four strokes: [x0, y0, x1, y1] */
const BOLT: readonly (readonly [number, number, number, number])[] = [[204, 104, 226, 96], [226, 96, 220, 114], [220, 114, 236, 112], [236, 112, 210, 140]];
const paint = (c: Ctx, level: number) => {
  // the player's speaker at the left edge: its meter's ten lamps dark until a letter of their own lights each
  R(c, OWN.x - 0.5, OWN.y - 0.5, OWN.w + 1, OWN.h + 1, INK);
  R(c, OWN.x, OWN.y, OWN.w, OWN.h, BOX);
  R(c, OWN.x, OWN.y, OWN.w, 1, BOX_L);
  R(c, OWN.x + 2.5, OWN.y + 2.5, 7, OWN.h - 5, '#10111a');
  for (let k = 0; k < 10; k++) {
    const p = ownAt(k);
    R(c, p.x, p.y, 3, 3, LED_OFF);
  }
  // 1: the fire escape's window lit, a plant on its sill (far); the city's roofs over the wall
  roofs(c);
  c.globalAlpha = 0.7;
  R(c, 85, 89, 16, 12, WARM);
  R(c, 87, 91, 12, 8, WARM_CORE);
  c.globalAlpha = 1;
  R(c, 90, 97, 6, 4, INK); // the pot
  R(c, 92.5, 92, 1, 5, INK);
  R(c, 89, 93, 3, 1.5, INK);
  R(c, 94, 94, 3, 1.5, INK);
  R(c, 90.5, 91, 2, 1, INK);
  if (level >= 2) {
    sign(c, 'cup', 26, 118, NEON.cyan);
    sign(c, 'heart', 173, 116, NEON.mag);
  }
  if (level >= 3) {
    bulbs(c, 0, 82, 144, 74, 12, 12);
    bulbs(c, 0, 90, 144, 80, 9, 12);
    bulbs(c, 166, 74, VW, 88, 14, 12);
    bulbs(c, 166, 80, VW, 76, 18, 12);
    speaker(c, 347, 266, 12, 32, level >= 4 ? 4 : 2);
  }
  // THE BULBS GO UP (3): a stack of two big speakers in the foot's right corner, beside the right board, seen on the
  // cover; THE FINAL CHORUS (5): its twin in the left corner, both outlined in neon, a pool of light under each
  if (level >= 3) stack(c, STACK_R, true);
  if (level >= 5) stack(c, STACK_L, true);
  if (level >= 4) {
    speaker(c, 346, 118, 13, 46, 4); // on a bracket on the wall
    // the lower pane of the fire escape's window, and lights along its rail
    c.globalAlpha = 0.5;
    R(c, 85, 103, 34, 11, WARM);
    c.globalAlpha = 1;
    for (let x = 70; x < 142; x += 6) R(c, x, 101, 1.5, 1.5, (x / 6) % 2 ? WARM_CORE : NEON.mag);
  }
  if (level >= 5) {
    // the whole wall's neon: the mural's shapes traced in thin tubes (it was painted; now it is lit)
    c.globalAlpha = 0.8;
    ringPx(c, 256, 122, 28.5, 27.5, NEON.mag);
    ringPx(c, 256, 122, 19.5, 18.5, NEON.mag);
    ringPx(c, 322, 128, 24.5, 23.5, NEON.cyan);
    ringPx(c, 322, 128, 15.5, 14.5, NEON.cyan);
    ringPx(c, 322, 128, 7.5, 6.5, NEON.orange);
    R(c, 284, 96, 1, 44, NEON.mag);
    for (const [x0, y0, x1, y1] of BOLT) {
      const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2);
      for (let i = 0; i <= n; i++) R(c, x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, 1, 1, NEON.yel);
    }
    // a tube along the wall's coping, end to end
    R(c, 0, 71, VW, 1, NEON.violet);
    c.globalAlpha = 1;
  }
};
const live = (c: Ctx, t: number, level: number, lights: number, moving: boolean) => {
  // the player's own lamps: lit from the foot up, the top ones red as a meter's are
  for (let k = 0; k < lights; k++) {
    const p = ownAt(k);
    R(c, p.x - 0.5, p.y - 0.5, 4, 4, `rgba(${WARM_GLOW},0.2)`);
    R(c, p.x, p.y, 3, 3, ownCol(k));
  }
  if (lights > 0 && moving) glowOf(c, OWN.x + 6.5, OWN.y + OWN.h - 8 - (lights - 1) * 4.5, 5, '255,255,220', 0.05 + 0.05 * Math.sin(t * 3));
  if (level >= 5) {
    crowd(c, t, moving);
  }
};

const ZONES: Zone[] = [
  { from: 3, what: "a stack of big speakers in the foot's right corner", x: STACK_R.x - 1, y: STACK_R.y - 1, w: STACK_R.w + 2, h: STACK_R.h + 2 },
  { from: 5, what: "a stack of big speakers in the foot's left corner, both in neon", x: 0, y: STACK_L.y - 1, w: STACK_L.x + STACK_L.w + 1, h: STACK_L.h + 2 },
  { from: 1, what: "the player's own speaker at the left edge, its meter of ten lamps", x: 0, y: 396, w: 16, h: 60, moves: true },
  { from: 1, what: "the city's roofs and lit windows far over the wall", x: 0, y: 53, w: 360, h: 15 },
  { from: 1, what: "the fire escape's window lit, a plant on its sill", x: 84, y: 88, w: 36, h: 14, far: true },
  { from: 2, what: 'a neon sign on the wall: a cup', x: 23, y: 115, w: 16, h: 16, far: true },
  { from: 2, what: 'a neon sign on the wall: a heart', x: 170, y: 113, w: 16, h: 16, far: true },
  { from: 3, what: 'strings of bulbs along the four cables', x: 0, y: 73, w: 360, h: 28, far: true },
  { from: 3, what: 'a speaker on the right-hand kerb', x: 346, y: 265, w: 14, h: 34 },
  { from: 4, what: "a speaker on a bracket at the wall's right end", x: 345, y: 117, w: 15, h: 48 },
  { from: 4, what: "the fire escape's lower pane and the lights on its rail", x: 69, y: 100, w: 75, h: 15, far: true },
  { from: 5, what: "the mural traced in neon, and a tube along the wall's coping", x: 0, y: 70, w: 360, h: 84, far: true },
  { from: 5, what: "a crowd's hands raised at the foot, left of the beat bar", x: 0, y: 595, w: 122, h: 45, moves: true },
  { from: 5, what: "a crowd's hands raised at the foot, right of the beat bar", x: 238, y: 595, w: 122, h: 45, moves: true },
];
export const wake: Wake = { world: 'beat', zones: ZONES, paint, live };
