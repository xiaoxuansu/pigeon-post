// THE MOON WAKES: what the day's shared letters add to the post base (THE LIVING POSTCARD, see ./wake.ts).
// Three steps in the place's own terms, with a small thing more on the even levels so each name is true:
//   1 EARTH ANSWERS      a relay mast on the courier's cliff; the Earth shines and a light on it answers; lamps along
//   2 THE ARRAY UNFOLDS  the path on the plain; the mast unfolds its solar wings, an array stands on the plain
//   3 THE BEACONS WAKE   the mast's beacon, three relay satellites in the left sky, three beacons on the plain,
//                        a rover parked with its lamps on
//   4 THE DISH TURNS     a dish on the mast, turned to the Earth
//   5 FULL CONTACT       the Earth in a great glow with a flare and a bright ring, its whole night side lit; every
//                        relay flares; the dish's feed lamp is lit; landing lights along the cliff's edge; signals
//                        climb from the dish to the Earth. (All of it above y 470: the cover's panel hides the plain.)
// TRUE TO THE PLACE: no air, so no flame and no flutter; no beam is drawn (light is not seen in a vacuum): the
// signals are points. Every new light is COOL WHITE or blue: amber and red are the hatches' own signal here.
// WHERE: the left sky and the cliff (the corridor leaves them free) and the plain below the landing line (y 544 on).
// Nothing on or beside the tower, its dish, its docking rings; nothing on the plain where letters land.
// THE PLAYER'S OWN LIGHTS: ten lamps up the relay mast.
import { R } from '../art/base';
import type { Ctx } from '../art/base';
import { dot, glowOf } from './wake';
import type { Wake, Zone } from './wake';

const WHITE = '#e8f6ff';
const BLUE = '#8fd0ff';
const STEEL = '#aab4c6';
const STEEL_D = '#5a6272';
const DARK = '#2a303c';
const COOL = '150,210,255';
const EARTH = { x: 88, y: 152, r: 18 }; // as moon.ts paints it
const MAST = { x: 9, foot: 469, top: 374 };
const ownAt = (k: number) => ({ x: 3.5, y: 460 - k * 8 });
const DISH = { x: 13, y: 364 };

const mast = (c: Ctx) => {
  // a lattice mast: two legs drawing together, braced all the way up
  const n = (MAST.foot - MAST.top) * 2;
  for (let i = 0; i <= n; i++) {
    const y = MAST.foot - i / 2;
    const half = 3 - (2 * i) / n;
    R(c, MAST.x - half - 0.5, y, 1, 0.5, STEEL);
    R(c, MAST.x + half - 0.5, y, 1, 0.5, STEEL_D);
  }
  for (let k = 0; k < 12; k++) {
    const y = MAST.foot - 4 - k * 8;
    const half = 3 - (2 * (MAST.foot - y)) / (MAST.foot - MAST.top);
    R(c, MAST.x - half, y, half * 2, 0.5, STEEL_D);
    for (let j = 0; j < 8; j++) R(c, MAST.x - half + ((half * 2) * j) / 8, y - j, 0.5, 1, k % 2 ? STEEL_D : '#7a8494');
  }
  R(c, MAST.x - 4, MAST.foot - 1, 8, 1.5, STEEL_D);
  R(c, MAST.x - 1, MAST.top - 4, 2, 4, STEEL);
  // ten lamp sockets, dark until a letter of the player's own lights each
  for (let k = 0; k < 10; k++) {
    const p = ownAt(k);
    R(c, p.x + 2, p.y + 0.5, MAST.x - p.x - 3, 0.5, STEEL_D);
    R(c, p.x - 0.5, p.y - 0.5, 3, 3, DARK);
    R(c, p.x, p.y, 2, 2, '#46505f');
  }
};
const panel = (c: Ctx, x: number, y: number, w: number, h: number) => {
  R(c, x, y, w, h, STEEL);
  R(c, x + 0.5, y + 0.5, w - 1, h - 1, '#27458a');
  for (let i = 1; i * 4 < w; i++) R(c, x + i * 4, y + 0.5, 0.5, h - 1, '#6f9ad8');
  R(c, x + 0.5, y + h / 2 - 0.25, w - 1, 0.5, '#6f9ad8');
  R(c, x + 0.5, y + 0.5, w - 1, 0.5, '#9cc0f0');
};
const groundLamp = (c: Ctx, x: number, y: number) => {
  glowOf(c, x, y, 6, COOL, 0.07);
  R(c, x - 0.5, y, 1, 3, STEEL_D);
  R(c, x - 1.5, y - 2, 3, 3, '#4a6a9a');
  R(c, x - 1, y - 1.5, 2, 2, '#ffffff');
  R(c, x - 1.5, y + 3, 3, 0.5, 'rgba(40,48,60,0.5)');
};
const beaconPost = (c: Ctx, x: number, y: number) => {
  glowOf(c, x, y - 7, 7, COOL, 0.09);
  R(c, x - 0.5, y - 6, 1, 6, STEEL);
  R(c, x - 2, y, 4, 1, STEEL_D);
  R(c, x - 1.5, y - 8.5, 3, 3, BLUE);
  R(c, x - 0.5, y - 7.5, 1, 1, '#ffffff');
  R(c, x - 3, y + 1, 7, 0.5, 'rgba(40,48,60,0.5)');
};
const rover = (c: Ctx, x: number, y: number) => {
  // parked, facing left, both lamps on and their light lying on the dust
  for (let k = 0; k < 14; k++) R(c, x - 4 - k * 1.5, y - 3 + k * 0.2, 1.5, 3.5 - k * 0.2, `rgba(${COOL},${0.2 - k * 0.012})`);
  R(c, x, y - 7, 18, 5, '#c9ced6');
  R(c, x, y - 7, 18, 1, '#e6eaf0');
  R(c, x + 10, y - 11, 6, 4, '#8a919c');
  R(c, x + 11, y - 10, 4, 2, '#27458a');
  R(c, x + 15, y - 15, 0.5, 5, STEEL);
  R(c, x + 14, y - 16, 2.5, 1, STEEL);
  for (const wx of [2, 9, 16]) {
    dot(c, x + wx, y - 1, 2.5, DARK);
    R(c, x + wx - 0.5, y - 1.5, 1, 1, STEEL_D);
  }
  R(c, x - 1, y - 6, 1.5, 1.5, WHITE);
  R(c, x - 1, y - 3.5, 1.5, 1, WHITE);
  R(c, x - 2, y + 1.5, 22, 0.5, 'rgba(40,48,60,0.5)');
};
const dish = (c: Ctx) => {
  // a small dish on the mast's head, turned up and to the right: to the Earth
  for (let k = 0; k <= 16; k++) {
    const u = k / 16;
    const px = DISH.x - 4 + u * 8, py = DISH.y - 4 + u * 8;
    const deep = Math.sin(Math.PI * u) * 3.5;
    for (let d = 0; d <= deep; d += 0.5) R(c, px - d, py + d, 1, 0.5, d > deep - 1 ? STEEL_D : '#d8dee8');
    R(c, px, py, 1, 0.5, WHITE);
  }
  for (let d = 0; d < 6; d += 0.5) R(c, DISH.x + d, DISH.y - d, 0.5, 0.5, STEEL);
  R(c, DISH.x + 5.5, DISH.y - 7, 1.5, 1.5, BLUE);
  R(c, MAST.x - 0.5, DISH.y + 3, 1.5, MAST.top - DISH.y, STEEL_D);
};
/** three relay satellites parked in a rising line between the mast and the Earth: the chain the signals hop along */
const RELAYS = [[30, 318], [50, 258], [68, 204]];
const relay = (c: Ctx, x: number, y: number) => {
  glowOf(c, x, y, 7, COOL, 0.07);
  panel(c, x - 9, y - 2, 6, 4);
  panel(c, x + 3, y - 2, 6, 4);
  R(c, x - 3, y - 0.25, 6, 0.5, STEEL_D);
  R(c, x - 2, y - 2.5, 4, 5, '#d8dee8');
  R(c, x - 2, y - 2.5, 4, 1, '#ffffff');
  R(c, x - 0.5, y - 4.5, 1, 2, STEEL);
  R(c, x - 1, y + 2.5, 2, 1, STEEL_D);
};
const PATH = [72, 104, 136, 168, 200, 232];
/**
 * THE BEACONS WAKE (3): a tall lattice tower on the courier's cliff, beside the relay mast, a cool beacon at every
 * stage of it: the base is seen to wake from far off. (x 18 to 38: left of the courier and of the letter's way.)
 */
const TOWER = { x: 28, foot: 468, top: 236 };
const beaconTower = (c: Ctx) => {
  const h = TOWER.foot - TOWER.top;
  for (let d = 0; d < h; d += 0.5) {
    const k = d / h;
    const half = 3 + (1 - k) * 6;
    R(c, TOWER.x - half, TOWER.foot - d, 1, 0.5, STEEL);
    R(c, TOWER.x + half - 1, TOWER.foot - d, 1, 0.5, STEEL_D);
  }
  for (let y = TOWER.top + 8; y < TOWER.foot; y += 12) {
    const half = 3 + ((y - TOWER.top) / h) * 6;
    for (let x = -half; x < half; x += 0.5) R(c, TOWER.x + x, y + (x + half) * 0.55, 0.5, 0.5, STEEL_D);
    R(c, TOWER.x - half, y, half * 2, 0.5, STEEL);
  }
  for (let y = TOWER.top; y < TOWER.foot - 20; y += 36) {
    glowOf(c, TOWER.x, y, 8, COOL, 0.16);
    dot(c, TOWER.x, y, 2.5, BLUE);
    dot(c, TOWER.x, y, 1.2, WHITE);
  }
  glowOf(c, TOWER.x, TOWER.top - 6, 12, COOL, 0.2);
  R(c, TOWER.x - 0.5, TOWER.top - 12, 1, 12, STEEL);
  dot(c, TOWER.x, TOWER.top - 12, 3, WHITE);
};
/** FULL CONTACT (5): the Earth answers in great rings of light round it (no beam: rings round a lit world) */
const EARTH_RINGS: readonly (readonly [number, number])[] = [[26, 0.75], [32, 0.55], [38, 0.38]];
const earthRings = (c: Ctx) => {
  for (const [r, a] of EARTH_RINGS) {
    const n = Math.ceil(r * Math.PI * 4);
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2;
      R(c, EARTH.x + Math.cos(ang) * r - 0.75, EARTH.y + Math.sin(ang) * r - 0.75, 1.5, 1.5, `rgba(${COOL},${a})`);
    }
  }
  glowOf(c, EARTH.x, EARTH.y, 39, COOL, 0.07);
};
const paint = (c: Ctx, level: number) => {
  if (level >= 3) beaconTower(c);
  if (level >= 5) earthRings(c);
  // the Earth shines (its own disc is drawn over this each frame)
  glowOf(c, EARTH.x, EARTH.y, level >= 5 ? 34 : 26, COOL, level >= 5 ? 0.09 : 0.06);
  if (level >= 5) {
    glowOf(c, EARTH.x, EARTH.y, 32, COOL, 0.1);
    for (let k = 0; k < 30; k++) {
      const a = `rgba(${COOL},${0.7 * (1 - k / 30)})`;
      R(c, EARTH.x + EARTH.r + k, EARTH.y - 0.5, 1, 1, a);
      R(c, EARTH.x - EARTH.r - k - 1, EARTH.y - 0.5, 1, 1, a);
      if (k < 26) {
        R(c, EARTH.x - 0.5, EARTH.y - EARTH.r - k - 1, 1, 1, a);
        R(c, EARTH.x - 0.5, EARTH.y + EARTH.r + k, 1, 1, a);
      }
    }
    // a bright ring round the Earth: contact is made (two rings of points, never a beam)
    for (let i = 0; i < 96; i++) {
      const a = (i / 96) * Math.PI * 2;
      R(c, Math.round((EARTH.x + Math.cos(a) * 24) * 2) / 2 - 0.5, Math.round((EARTH.y + Math.sin(a) * 24) * 2) / 2 - 0.5, 1, 1, `rgba(${COOL},0.75)`);
      if (i % 2 === 0) R(c, Math.round((EARTH.x + Math.cos(a) * 30) * 2) / 2 - 0.25, Math.round((EARTH.y + Math.sin(a) * 30) * 2) / 2 - 0.25, 0.5, 0.5, `rgba(${COOL},0.5)`);
    }
  }
  mast(c);
  for (const x of PATH) groundLamp(c, x, 552);
  if (level >= 2) {
    // the wings of the mast, and the array on the plain
    R(c, MAST.x + 1, 405, 40, 0.5, STEEL_D);
    panel(c, MAST.x + 4, 400, 17, 10);
    panel(c, MAST.x + 23, 400, 17, 10);
    for (let i = 0; i < 3; i++) {
      panel(c, 112 + i * 21, 560, 19, 8);
      R(c, 120 + i * 21, 568, 1, 3, STEEL_D);
      R(c, 114 + i * 21, 571, 16, 0.5, 'rgba(40,48,60,0.5)');
    }
  }
  if (level >= 3) {
    R(c, MAST.x - 1.5, MAST.top - 7, 3, 3, DARK);
    for (const [x = 0, y = 0] of RELAYS) relay(c, x, y);
    for (const x of [88, 190, 248]) beaconPost(c, x, 582);
    rover(c, 214, 574);
  }
  if (level >= 4) dish(c);
  if (level < 5) return;
  // FULL CONTACT, where the cover shows it: every relay flares, the dish's feed lamp is lit, and landing lights
  // stand along the cliff's edge between the mast and the courier
  for (const [x = 0, y = 0] of RELAYS) {
    glowOf(c, x, y, 8, COOL, 0.12);
    R(c, x - 8, y - 5.5, 16, 0.5, `rgba(${COOL},0.8)`);
    R(c, x - 0.25, y - 8, 0.5, 5.5, `rgba(${COOL},0.8)`);
  }
  glowOf(c, FEED.x, FEED.y, 9, COOL, 0.16);
  R(c, FEED.x - 6, FEED.y - 0.25, 12, 0.5, `rgba(${COOL},0.8)`);
  R(c, FEED.x - 0.25, FEED.y - 6, 0.5, 12, `rgba(${COOL},0.8)`);
  R(c, FEED.x - 1.5, FEED.y - 1.5, 3, 3, '#ffffff');
  for (const x of PAD) groundLamp(c, x, 465.5);
};
/** the dish's feed, at the tip of its arm */
const FEED = { x: DISH.x + 6.25, y: DISH.y - 6.25 };
/** landing lights on the cliff's edge */
const PAD = [17, 24, 31, 38];
/** where on the Earth's face the lights answer, from its centre */
const CITIES = [[-9, 4], [-4, -8], [6, 9], [10, -3], [-12, -3], [2, -12], [-6, 11], [12, 5], [0, 3], [7, -10], [-10, 9], [4, 13], [-2, -3], [13, -8]];
const live = (c: Ctx, t: number, level: number, lights: number, moving: boolean) => {
  for (let k = 0; k < lights; k++) {
    const p = ownAt(k);
    R(c, p.x - 1.5, p.y - 1.5, 5, 5, `rgba(${COOL},0.28)`);
    R(c, p.x, p.y, 2, 2, moving && Math.sin(t * 2.2 + k * 1.7) > 0.6 ? '#ffffff' : WHITE);
  }
  if (level < 1) return;
  // the Earth answers: points of light on its face, one of them flashing
  const n = level >= 5 ? CITIES.length : level >= 3 ? 8 : level >= 2 ? 5 : 3;
  for (let i = 0; i < n; i++) {
    const p = CITIES[i];
    if (p) R(c, EARTH.x + (p[0] ?? 0), EARTH.y + (p[1] ?? 0), 1, 1, '#fff6d0');
  }
  if (level >= 5) {
    // the whole night side answers: lights all over the Earth's face (they stand still)
    for (let i = 0; i < 44; i++) {
      const a = i * 2.399963, r = 16 * Math.sqrt((i + 0.5) / 44);
      R(c, Math.round(EARTH.x + Math.cos(a) * r), Math.round(EARTH.y + Math.sin(a) * r), 1, 1, i % 4 === 0 ? '#ffffff' : '#fff6d0');
    }
  }
  const on = !moving || Math.floor(t * 1.6) % 2 === 0;
  if (on) {
    R(c, EARTH.x - 10, EARTH.y + 3.5, 3, 2, '#ffffff');
    R(c, EARTH.x - 9.5, EARTH.y + 3, 2, 3, '#ffffff');
  }
  if (level < 3) return;
  // the mast's beacon
  const lit = !moving || Math.floor(t * 1.6) % 2 === 1;
  R(c, MAST.x - 1, MAST.top - 6.5, 2, 2, lit ? '#ffffff' : BLUE);
  if (lit) {
    R(c, MAST.x - 4, MAST.top - 6, 8, 1, `rgba(${COOL},0.7)`);
    R(c, MAST.x - 0.5, MAST.top - 9.5, 1, 8, `rgba(${COOL},0.7)`);
  }
  for (let i = 0; i < RELAYS.length; i++) {
    const p = RELAYS[i];
    const blink = !moving || Math.floor(t * 1.6 + i * 0.5) % 2 === 0;
    if (p) R(c, (p[0] ?? 0) - 0.5, (p[1] ?? 0) - 5.5, 1, 1, blink ? '#ffffff' : BLUE);
  }
  if (level < 5 || !moving) return;
  // FULL CONTACT: signals climb from the dish to the Earth, a point at a time (never a line, and never in play)
  for (let k = 0; k < 5; k++) {
    const u = (t * 0.35 + k / 5) % 1;
    const x = DISH.x + 6 + (EARTH.x - 14 - DISH.x - 6) * u, y = DISH.y - 7 + (EARTH.y + 14 - DISH.y + 7) * u;
    R(c, x - 1, y - 1, 2, 2, u > 0.5 ? WHITE : BLUE);
  }
};
const ZONES: Zone[] = [
  { from: 1, what: "the relay mast and the player's own ten lamps", x: 1, y: 362, w: 14, h: 109, moves: true },
  { from: 1, what: 'the Earth shining, the lights that answer on it', x: 60, y: 124, w: 56, h: 56, moves: true },
  { from: 1, what: 'lamps along the path on the plain', x: 64, y: 545, w: 176, h: 14 },
  { from: 2, what: "the mast's solar wings", x: 9, y: 399, w: 42, h: 12 },
  { from: 2, what: 'the array on the plain', x: 110, y: 558, w: 66, h: 14 },
  { from: 3, what: "the mast's beacon", x: 4, y: 363, w: 10, h: 10, moves: true },
  { from: 3, what: 'three beacons and a parked rover on the plain', x: 80, y: 557, w: 176, h: 28 },
  { from: 3, what: 'three relay satellites in the left sky', x: 20, y: 196, w: 58, h: 130, moves: true },
  { from: 4, what: 'the dish on the mast, turned to the Earth', x: 4, y: 355, w: 18, h: 20 },
  { from: 5, what: 'the Earth in a great glow, a bright ring round it', x: 54, y: 118, w: 68, h: 68 },
  // (the rings are declared as strips that follow their round, so no box reaches into the letter's way)
  ...Array.from({ length: 10 }, (_, i): Zone => {
    const y = EARTH.y - 40 + i * 8;
    const near = Math.min(Math.abs(y - EARTH.y), Math.abs(y + 8 - EARTH.y));
    const half = Math.sqrt(Math.max(0, 40 * 40 - (y <= EARTH.y && y + 8 >= EARTH.y ? 0 : near * near)));
    return { from: 5, what: 'great rings of light round the Earth (a strip of them)', x: EARTH.x - half - 1, y, w: half * 2 + 2, h: 8 };
  }),
  { from: 3, what: 'a tall lattice tower of beacons on the cliff', x: TOWER.x - 13, y: TOWER.top - 18, w: 26, h: TOWER.foot - TOWER.top + 21 },
  { from: 5, what: 'every relay flares', x: 20, y: 194, w: 58, h: 134 },
  { from: 5, what: "the dish's feed lamp, lit", x: 9, y: 347, w: 21, h: 21 },
  { from: 5, what: "landing lights along the cliff's edge", x: 10, y: 458, w: 36, h: 14 },
  { from: 5, what: "the arms of the Earth's flare", x: 39, y: 150, w: 98, h: 4 },
  { from: 5, what: "the arms of the Earth's flare", x: 86, y: 107, w: 4, h: 90 },
  { from: 5, what: 'signals climbing to the Earth (cover and card only)', x: 16, y: 296, w: 30, h: 64, moves: true },
  { from: 5, what: 'signals climbing to the Earth (cover and card only)', x: 34, y: 230, w: 30, h: 68, moves: true },
  { from: 5, what: 'signals climbing to the Earth (cover and card only)', x: 54, y: 164, w: 26, h: 68, moves: true },
];
export const wake: Wake = { world: 'moon', zones: ZONES, paint, live };
