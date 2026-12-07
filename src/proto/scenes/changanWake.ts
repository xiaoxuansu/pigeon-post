// CHANG'AN WAKES: what the day's shared letters add to the painting (THE LIVING POSTCARD, see ./wake.ts).
// The night of Shangyuan, the lantern festival at the first full moon, when the curfew was lifted for three nights
// and the ward gates stood open. Five states, each ADDING to the one before; level 0 is the painting as it is.
//   1 FIRST LIGHT        the far hall lights its bays; a first walker with a hand lantern; lamps under the trees
//   2 THE GATES OPEN     the ward gate stands open and lit; lamps along the ward wall; a string of lanterns from
//                        the pavilion's eave; people come out into the street
//   3 THE STOMPING SONG  a line of dancers arm in arm (tage) and one whirl dancer (huxuan) on her round rug
//   4 THE LAMP TREES     two lamp trees (dengshu) over the dancers; the pagoda's eaves and every far ward lit
//   5 THE LAMP WHEEL     the great lamp wheel (denglun) turning behind the pavilion; the dancers double
// HISTORY (the judges' ruling): gates and wards open at night, the stomping song, a whirl dance, lamp trees and a
// lamp wheel are of the age. NOT here, and never to be added: dragon dance, sky lanterns, fireworks, a drum tower,
// rows of roof beasts. The post tower's own windows are never lit: on the tower a lit window means "open".
// WHERE: everything that has a body stands LEFT of and BELOW the letter's corridor (the lower left of the picture:
// x under 176 below y 456, and the left edge x under 52) or behind the pavilion. Only small still lamp dots of the
// far city (`far` in ZONES) lie behind the corridor, as the ruling allows. Nothing is on or beside the tower.
// THE PLAYER'S OWN LIGHTS: a mast at the left edge with ten lanterns on it, one lit for each letter of one's own.
import { R, canvasOf } from '../art/base';
import { VW } from './types';
import type { Ctx } from '../art/base';
import type { Layer, Wake, Zone } from './wake';

const INK = '#1a1016';
const RED = '#c8371b';
const RED_L = '#e8582c';
const RED_D = '#8f2414';
const RED_DD = '#5a1410';
const GOLD = '#f2c14e';
const GOLD_L = '#ffe9a8';
const GOLD_D = '#b98420';
const BRONZE = '#6a4614';
const SKIN = '#f0c9a4';
const WARM = '#ffcf70'; // a lit paper window far off
const CORE = '#fff3c4';
const TAU = Math.PI * 2;
const GROUND = 520;

const disc = (c: Ctx, cx: number, cy: number, r: number, col: string) => {
  for (let dy = -r; dy < r; dy += 0.5) {
    const w = Math.round(Math.sqrt(r * r - (dy + 0.25) * (dy + 0.25)) * 2) / 2;
    if (w > 0) R(c, cx - w, cy + dy, w * 2, 0.5, col);
  }
};
/** a soft pool of lamp light: a few flat discs, each fainter and wider */
const pool = (c: Ctx, x: number, y: number, r: number, a = 0.1) => {
  for (let k = 0; k < 4; k++) disc(c, x, y, r * (1 - k / 4), `rgba(255,190,96,${a})`);
};
/** a lamp seen far off: an amber point with a pale heart */
const lamp = (c: Ctx, x: number, y: number) => {
  R(c, x - 1, y - 1, 2, 2, '#ffb84a');
  R(c, x - 0.5, y - 0.5, 1, 1, CORE);
};
/** a far lamp behind the letter's corridor: one dim amber unit, never brighter */
const farLamp = (c: Ctx, x: number, y: number) => R(c, x - 0.75, y - 0.75, 1.5, 1.5, 'rgba(255,190,104,0.66)');
/** a small red silk lantern, its top at x, y */
const silk = (c: Ctx, x: number, y: number, lit = true) => {
  R(c, x - 1, y, 2, 0.5, GOLD_D);
  R(c, x - 1.5, y + 0.5, 3, 3, lit ? RED_L : '#8a4a40');
  R(c, x - 1.5, y + 0.5, 0.5, 3, lit ? RED : '#6e3a34');
  if (lit) R(c, x - 0.5, y + 1.5, 1, 1, GOLD_L);
  R(c, x - 1, y + 3.5, 2, 0.5, GOLD_D);
  R(c, x - 0.25, y + 4, 0.5, 1.5, lit ? GOLD : '#8a6a3a');
};

/* ---------- people ---------- */

const SKIRTS = [RED, '#2f8f84', GOLD, RED_L, '#93b888', '#ecdfcc', '#d86a8a'];
const ROBES = ['#ecdfcc', GOLD_L, '#f6b8a0', '#ecdfcc', RED_L, '#7fd0d4', '#ecdfcc'];
/** a woman of the Tang in a high-waisted skirt, 13.5 units tall, feet at x, fy; `lift` raises her on a stomp */
const woman = (c: Ctx, x: number, fy: number, k: number, lift = 0, dim = false) => {
  const y = fy - lift;
  const skirt = SKIRTS[k % SKIRTS.length] ?? RED;
  const robe = ROBES[k % ROBES.length] ?? '#ecdfcc';
  if (lift > 0) R(c, x - 1.5, fy - 0.5, 3, 0.5, 'rgba(10,20,30,0.5)');
  R(c, x - 2, y - 7, 4, 5, skirt);
  R(c, x - 2.5, y - 3, 5, 3, skirt);
  R(c, x - 2.5, y - 0.5, 5, 0.5, dim ? INK : RED_DD);
  R(c, x - 1.5, y - 9.5, 3, 2.5, robe);
  R(c, x - 1, y - 11.5, 2, 2, SKIN);
  R(c, x - 1.5, y - 12.5, 3, 1.5, INK);
  R(c, x - 0.5, y - 13.5, 1.5, 1, INK);
  if (dim) R(c, x - 2.5, y - 13.5, 5, 13.5, 'rgba(20,44,54,0.42)');
};
/** somebody out for the night with a lantern on a stick; `dir` is the side the lantern is carried on */
const walker = (c: Ctx, x: number, fy: number, k: number, dir: 1 | -1) => {
  woman(c, x, fy, k);
  R(c, x + dir * 1.5 - (dir < 0 ? 2.5 : 0), fy - 9, 2.5, 1, ROBES[k % ROBES.length] ?? '#ecdfcc'); // the arm
  R(c, x + dir * 4 - 0.25, fy - 10, 0.5, 2, INK); // the stick's cord
  pool(c, x + dir * 4, fy - 6.5, 5, 0.09);
  R(c, x + dir * 4 - 1, fy - 8, 2, 0.5, RED_D);
  R(c, x + dir * 4 - 1.5, fy - 7.5, 3, 3, WARM);
  R(c, x + dir * 4 - 0.5, fy - 6.5, 1, 1, CORE);
  R(c, x + dir * 4 - 1, fy - 4.5, 2, 0.5, RED_D);
};
const LINE = { x0: 107, step: 6.5, n: 7, fy: 519.5 };
/** the stomping song: a row arm in arm, every other one up on her toes; `beat` swaps who is up */
const paintLine = (c: Ctx, ox: number, oy: number, beat: 0 | 1, second: boolean) => {
  if (second) {
    // the second row behind, half a step along, in the shade of the first
    for (let i = 0; i < LINE.n - 1; i++) woman(c, LINE.x0 + LINE.step * (i + 0.5) - ox, LINE.fy - 4.5 - oy, i + 3, (i + beat) % 2 === 0 ? 1 : 0, true);
  }
  // the sleeves, linked from end to end
  R(c, LINE.x0 - 3 - ox, LINE.fy - 9 - oy, LINE.step * (LINE.n - 1) + 6, 1, '#f4e4c8');
  for (let i = 0; i < LINE.n; i++) woman(c, LINE.x0 + LINE.step * i - ox, LINE.fy - oy, i, (i + beat) % 2 === 1 ? 1 : 0);
  for (let i = 0; i < LINE.n - 1; i++) R(c, LINE.x0 + LINE.step * (i + 0.5) - 1 - ox, LINE.fy - 8.5 - oy, 2, 1, '#f4e4c8');
};
const WHIRL = { x: 81, fy: 519 };
/** the whirl dancer: one performer turning on a small round rug, her sleeves and skirt flying; three poses */
const paintWhirl = (c: Ctx, x: number, fy: number, pose: number) => {
  const wide = pose === 1 ? 4 : 6;
  // the skirt, flaring
  R(c, x - 2, fy - 8, 4, 3, RED);
  R(c, x - wide + 1.5, fy - 5, wide * 2 - 3, 2, RED);
  R(c, x - wide, fy - 3, wide * 2, 2.5, RED_L);
  R(c, x - wide, fy - 1, wide * 2, 0.5, GOLD);
  R(c, x - 1, fy - 0.5, 2, 0.5, INK);
  // jacket, belt, head, a small cap
  R(c, x - 1.5, fy - 11.5, 3, 3.5, '#2f8f84');
  R(c, x - 1.5, fy - 8.5, 3, 0.5, GOLD);
  R(c, x - 1, fy - 13.5, 2, 2, SKIN);
  R(c, x - 1.5, fy - 14.5, 3, 1.5, INK);
  R(c, x - 0.5, fy - 15.5, 1, 1, GOLD);
  // the long sleeves and the scarf: level, one up and one down, the other way
  const pale = '#f4e4c8';
  if (pose === 0) {
    R(c, x - 7.5, fy - 11, 6, 1, pale);
    R(c, x + 1.5, fy - 11, 6, 1, pale);
    R(c, x - 8.5, fy - 10.5, 1.5, 2, pale);
    R(c, x + 7, fy - 12, 1.5, 2, pale);
  } else if (pose === 1) {
    for (let k = 0; k < 6; k++) {
      R(c, x - 2 - k, fy - 11 - k * 0.8, 1.5, 1, pale);
      R(c, x + 1 + k, fy - 10.5 + k * 0.6, 1.5, 1, pale);
    }
  } else {
    for (let k = 0; k < 6; k++) {
      R(c, x + 1 + k, fy - 11 - k * 0.8, 1.5, 1, pale);
      R(c, x - 2 - k, fy - 10.5 + k * 0.6, 1.5, 1, pale);
    }
  }
};

/* ---------- things ---------- */

const HALL = { cx: 128, y: 458, w: 58 }; // the far hall as changan.ts draws it (farHall)
const HALL_2 = { cx: 262, y: 472, w: 34 };
/** the bays of a far hall, lit from inside: the pale colonnade turns warm between its columns */
const litHall = (c: Ctx, h: { cx: number; y: number; w: number }, far: boolean) => {
  const top = h.y + Math.round(h.w * 0.22) + 3;
  const left = h.cx - h.w * 0.42;
  const step = (h.w * 0.84) / 8;
  for (let i = 0; i < 8; i++) {
    const x = left + i * step + 0.5;
    if (far) {
      R(c, x, top + 0.5, step - 1, 4, 'rgba(255,200,112,0.66)');
      continue;
    }
    R(c, x, top, step - 1, 5, WARM);
    R(c, x, top, step - 1, 1.5, GOLD_L);
    R(c, x, top + 2, step - 1, 0.5, '#c98a3a');
  }
};
const GATE = { x: 166, wall: 486 };
/** the ward gate, open for the night: a gatehouse on the wall, light in its passage */
const gate = (c: Ctx) => {
  const x = GATE.x, y = GATE.wall;
  const tone = '#3f7a84', dark = '#2f616b';
  pool(c, x, y - 1, 8, 0.07);
  R(c, x - 8, y - 11, 16, 17, tone); // the gate's own block of wall, with its battlements
  for (let i = 0; i < 4; i++) R(c, x - 7.5 + i * 4.2, y - 12.5, 2.5, 1.5, tone);
  R(c, x - 8, y - 11, 16, 0.5, dark);
  // its hall above: a low hip roof with lifted ends, three small windows
  R(c, x - 5.5, y - 17, 11, 5, tone);
  for (let i = 0; i < 3; i++) R(c, x - 4 + i * 3, y - 16, 2, 2.5, 'rgba(255,200,112,0.8)');
  R(c, x - 8.5, y - 19.5, 17, 2.5, dark);
  R(c, x - 6, y - 21, 12, 1.5, dark);
  R(c, x - 3.5, y - 22, 7, 1, dark);
  R(c, x - 9.5, y - 20.5, 1.5, 1, dark);
  R(c, x + 8, y - 20.5, 1.5, 1, dark);
  // the passage under a round arch, open and lit, its two leaves swung back
  R(c, x - 3.5, y - 6.5, 7, 12.5, dark);
  R(c, x - 2.5, y - 7.5, 5, 1, dark);
  R(c, x - 2.5, y - 5.5, 5, 11.5, '#f0b860');
  R(c, x - 1.5, y - 6.5, 3, 1, '#f0b860');
  R(c, x - 1, y - 4, 2, 10, GOLD_L);
  R(c, x - 2.5, y - 5.5, 1, 11.5, RED_D);
  R(c, x + 1.5, y - 5.5, 1, 11.5, RED_D);
  silk(c, x - 6, y - 9);
  silk(c, x + 6, y - 9);
};
const POLE = { x: 173, top: 457 };
const EAVE = { x: 88, y: 465 };
/** a string of lanterns hoisted from the pavilion's eave to a pole by the gate: `u` 0 to 1 along it */
const cordY = (u: number) => EAVE.y + (POLE.top + 2 - EAVE.y) * u + 6 * 4 * u * (1 - u);
const garland = (c: Ctx) => {
  R(c, POLE.x - 0.5, POLE.top, 1.5, GROUND - POLE.top, RED_DD);
  R(c, POLE.x - 0.5, POLE.top, 0.5, GROUND - POLE.top, RED_D);
  R(c, POLE.x - 1, POLE.top - 1.5, 2.5, 1.5, GOLD);
  R(c, POLE.x - 0.25, POLE.top - 3, 1, 1.5, GOLD_D);
  R(c, POLE.x - 1.5, GROUND - 2, 3.5, 2, RED_DD);
  const span = POLE.x - EAVE.x;
  for (let x = 0; x <= span; x += 0.5) R(c, EAVE.x + x, cordY(x / span), 0.5, 0.5, '#4a3a4a');
  for (let i = 1; i <= 9; i++) {
    const u = i / 10;
    silk(c, EAVE.x + span * u, cordY(u) + 0.5);
  }
};
// (There was a second string here, hoisted from the head of the mast across the left sky to the pavilion's ridge.
// It is gone: the judges' notes hang lantern strings below y 470 and never across the sky, and it ended at the
// courier's head. The street's own string above is the only one.)
/* ---------- the night falling: the sky and the hills, step by step toward lantern night ---------- */

// THE SKY DARKENS WITH EVERY LEVEL: a flat violet of the night laid over the sunset, strongest at the top and thinning
// to almost nothing at the horizon, in bands (the alpha is stepped, as the painting's own sky is). It is a tint only:
// the letter (paper white) and the tower (painted after it) are not darkened; tools/... src/server/scenes.test.ts
// proves the letter is at least as readable against the darkened sky as against the bare one, at every height.
export const SKY_NIGHT = [0, 0.2, 0.38, 0.55, 0.7, 0.85];
export const NIGHT_RGB: [number, number, number] = [18, 16, 58];
const HORIZON = 430;
/** how much of the night lies over the sky at height y and `level` (0 to 1) */
// (the night comes down from the top: at each level it reaches a little lower, fading out over 40 units above that line)
const REACH = [0, 200, 250, 290, 292, 292];
export const nightAt = (level: number, y: number): number => {
  const l = Math.max(0, Math.min(5, level));
  const a = SKY_NIGHT[l] ?? 0;
  const reach = REACH[l] ?? 0;
  if (a <= 0 || y >= Math.min(HORIZON, reach)) return 0;
  const edge = Math.min(1, (reach - y) / 40);
  return Math.round(a * edge * (0.16 + 0.84 * Math.pow(1 - y / HORIZON, 1.25)) * 50) / 50;
};
// (the tint is painted over the sky alone, before the tower: the tower and its openings stand in front of it, untouched)
const CITY_GLOW = { top: 370, w: 250 };
const skyNight = (c: Ctx, level: number) => {
  for (let y = 0; y < HORIZON; y += 2) {
    const a = nightAt(level, y);
    if (a > 0) R(c, 0, y, VW, 2, `rgba(${NIGHT_RGB.join(',')},${a})`);
  }
  // from the lamp trees on, the city's own light warms the low sky over it (a faint band, left of the tower)
  if (level >= 4) for (let k = 0; k < 5; k++) R(c, 0, CITY_GLOW.top + k * 8, CITY_GLOW.w, 8, `rgba(255,150,80,${(level >= 5 ? 0.04 : 0.025) * (k + 1)})`);
};
const HILLS = { top: 404, foot: 494 };
const HILL_NIGHT = [0, 0.06, 0.12, 0.18, 0.25, 0.32];
/** the hills go dusk with the sky: the tint comes in softly from y 404 (between the first peaks) and is whole from 428 down */
const hillsNight = (c: Ctx, level: number) => {
  const a = HILL_NIGHT[level] ?? 0;
  if (a <= 0) return;
  const col = (k: number) => `rgba(${NIGHT_RGB.join(',')},${Math.round(a * k * 50) / 50})`;
  for (let k = 0; k < 4; k++) R(c, 0, HILLS.top + k * 6, VW, 6, col((k + 1) / 5));
  R(c, 0, HILLS.top + 24, VW, HILLS.foot - HILLS.top - 24, col(1));
};

/* ---------- the far city lights up BY WARDS, climbing the hills ---------- */

// Each ward is a small cluster of lit windows far off (dim: never brighter than a letter), with a faint pool of light.
// Rows climb with the levels: the wards along the wall (2), the first slope (3), the hills (4), the hilltops (5).
type Ward = { x: number; y: number; n: number; from: number };
const WARDS: Ward[] = (() => {
  const out: Ward[] = [];
  const row = (y0: number, y1: number, from: number, step: number, seed: number) => {
    for (let x = 6 + (seed % 5); x < VW - 4; x += step) {
      const j = Math.sin(x * 12.9898 + seed * 78.233) * 43758.5453;
      const f = j - Math.floor(j);
      out.push({ x: Math.round(x + f * 4), y: Math.round(y0 + f * (y1 - y0)), n: 3 + Math.floor(f * 4), from });
    }
  };
  row(474, 480, 2, 15, 1);
  row(458, 468, 3, 17, 2);
  row(436, 450, 4, 19, 3);
  row(413, 428, 5, 23, 4);
  return out;
})();
const ward = (c: Ctx, w: Ward) => {
  R(c, w.x - 5, w.y - 2, 10, 5, 'rgba(255,190,96,0.08)');
  for (let i = 0; i < w.n; i++) R(c, w.x - 4 + (i % 4) * 2.5, w.y + Math.floor(i / 4) * 2, 1.5, 1, 'rgba(255,206,120,0.72)');
};

/* ---------- the lamp trees: TALL, tier on tier ---------- */

const TREES = [100, 146];
const TREE_TOP = 438;
/** a lamp tree (dengshu): a bronze stem with tier on tier of branches, a lamp on every tip, its crown 82 units up */
const lampTree = (c: Ctx, x: number) => {
  pool(c, x, GROUND - 44, 22, 0.06);
  R(c, x - 1, TREE_TOP + 4, 2, GROUND - TREE_TOP - 4, BRONZE);
  R(c, x - 1, TREE_TOP + 4, 0.5, GROUND - TREE_TOP - 4, GOLD_D);
  R(c, x - 3.5, GROUND - 2, 7, 2, BRONZE);
  R(c, x - 2, GROUND - 3.5, 4, 1.5, BRONZE);
  const tiers = 10;
  for (let k = 0; k < tiers; k++) {
    const y = GROUND - 14 - k * 7;
    const half = 12 - k * 1.05;
    R(c, x - half, y, half * 2, 1, BRONZE);
    R(c, x - half, y, half * 2, 0.5, GOLD_D);
    R(c, x - half - 0.5, y - 1, 1, 1.5, BRONZE);
    R(c, x + half - 0.5, y - 1, 1, 1.5, BRONZE);
    const n = Math.max(1, Math.round(half / 3));
    for (let i = 0; i <= n * 2; i++) {
      if (i === n) continue;
      lamp(c, x - half + (i * half) / n, y - 1.5);
    }
  }
  R(c, x - 1.5, TREE_TOP + 1, 3, 3, '#ffb84a');
  R(c, x - 0.5, TREE_TOP + 2, 1, 1, CORE);
  R(c, x - 0.5, TREE_TOP - 0.5, 1, 1.5, GOLD);
};
/** the lamps of the pagoda's seven eaves, at both ends of each, and a lit window in each storey: the lowest `storeys` of them */
const pagodaLamps = (c: Ctx, storeys: number) => {
  let y = 391 + 11;
  const ys: number[] = [];
  for (let s = 0; s < 7; s++) {
    ys.push(y);
    y += 4.5 + 7 + s * 0.9;
  }
  for (let s = 6; s > 6 - storeys && s >= 0; s--) {
    const yy = ys[s] ?? 0;
    const w = 15 + s * 4.3;
    farLamp(c, 219 - w * 0.6 - 1, yy + 4);
    farLamp(c, 219 + w * 0.6 + 1, yy + 4);
    R(c, 219 - 1, yy + 6, 2, Math.min(3, 4 + s * 0.5), 'rgba(255,200,112,0.66)');
  }
};

/* ---------- the mast, its strings of lanterns, and the lamp wheel at its head ---------- */

const MAST = { x: 11, top: 138, foot: 446 };
/** where the k-th of the player's own lanterns hangs (0 is the lowest): on short arms left of the mast, under the wheel */
const ownAt = (k: number) => ({ x: 6, y: 392 - k * 10 });
const mast = (c: Ctx) => {
  R(c, MAST.x, MAST.top, 1.5, MAST.foot - MAST.top, RED_DD);
  R(c, MAST.x, MAST.top, 0.5, MAST.foot - MAST.top, RED_D);
  R(c, MAST.x - 0.5, MAST.top - 2, 2.5, 2, GOLD);
  R(c, MAST.x + 0.25, MAST.top - 4, 1, 2, GOLD_D);
  for (let k = 0; k < 10; k++) {
    const p = ownAt(k);
    R(c, p.x - 0.5, p.y - 1, MAST.x - p.x + 0.5, 0.5, RED_DD); // the arm
    R(c, p.x - 0.25, p.y - 1, 0.5, 1.5, INK);
    // dark until a letter of the player's own lights it
    R(c, p.x - 1.5, p.y, 3, 0.5, '#7a5a3a');
    R(c, p.x - 2.5, p.y + 0.5, 5, 5, '#8a4a40');
    R(c, p.x - 2.5, p.y + 0.5, 1, 5, '#6e3a34');
    R(c, p.x - 1.5, p.y + 5.5, 3, 0.5, '#7a5a3a');
  }
};
/** a string of lanterns hoisted from the mast at height `from` down to the pavilion's roof at x1, y1: it sags, a lantern every 9 units */
const mastString = (c: Ctx, from: number, x1: number, y1: number) => {
  const x0 = MAST.x + 1.5, y0 = from;
  const len = Math.hypot(x1 - x0, y1 - y0);
  const at = (u: number) => ({ x: x0 + (x1 - x0) * u - 5 * 4 * u * (1 - u), y: y0 + (y1 - y0) * u });
  for (let d = 0; d <= len; d += 0.5) {
    const p = at(d / len);
    R(c, p.x, p.y, 0.5, 0.5, '#4a3a4a');
  }
  for (let d = 7; d < len - 3; d += 9) {
    const p = at(d / len);
    silk(c, p.x, p.y + 0.5);
  }
};
/** the string of lanterns along the pavilion's eave, under its rafters (x 2 to 36: clear of the courier) */
const eaveString = (c: Ctx) => {
  for (let x = 2; x <= 36; x += 0.5) R(c, x, 481 + Math.sin(((x - 2) / 8.5) * Math.PI) ** 2 * 2, 0.5, 0.5, '#4a3a4a');
  for (let x = 6; x <= 34; x += 8.5) silk(c, x, 483);
};
// THE LAMP WHEEL (denglun) at the head of the mast: 148 units across, turning, every spoke and the rim hung with
// lamps; it stands in the free wedge left of the letter's way (the largest wheel that does: a search over the corridor found r 74 at
// 6, 206, its lamps 4 more) and lights the roofs under it.
const WHEEL = { x: 6, y: 206, r: 74, frames: 12, spokes: 16 };
const WHEEL_REACH = WHEEL.r + 4;
/** the wheel's frame is cut into strips that follow its round, so no strip's box ever reaches into the letter's way */
const STRIP = 14;
const stripsOf = (): { y: number; x: number; w: number }[] => {
  const out: { y: number; x: number; w: number }[] = [];
  for (let y = WHEEL.y - WHEEL_REACH; y < WHEEL.y + WHEEL_REACH; y += STRIP) {
    const near = Math.min(Math.abs(y - WHEEL.y), Math.abs(y + STRIP - WHEEL.y));
    const inside = y <= WHEEL.y && y + STRIP >= WHEEL.y ? 0 : near;
    const half = Math.sqrt(Math.max(0, WHEEL_REACH * WHEEL_REACH - inside * inside));
    out.push({ y, x: 0, w: Math.ceil(WHEEL.x + half + 1) });
  }
  return out;
};
const STRIPS = stripsOf();
const wheelFrame = (turn: number): HTMLCanvasElement[] => {
  const W = Math.ceil(WHEEL.x + WHEEL_REACH + 2), H = WHEEL_REACH * 2;
  const [cv, g] = canvasOf(W, H);
  const cx = WHEEL.x, cy = WHEEL_REACH;
  const a0 = (turn * TAU) / WHEEL.spokes;
  const ring = (r: number, w: number, col: string) => {
    const n = Math.ceil(r * TAU * 2);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const x = cx + Math.cos(a) * r;
      if (x < -w) continue;
      R(g, x - w / 2, cy + Math.sin(a) * r - w / 2, w, w, col);
    }
  };
  // its light on the night around it
  for (let k = 0; k < 5; k++) disc(g, cx, cy, WHEEL_REACH - k * 10, `rgba(255,180,84,${0.07 + k * 0.03})`);
  for (let k = 0; k < WHEEL.spokes; k++) {
    const a = a0 + (k * TAU) / WHEEL.spokes;
    for (let d = 7; d < WHEEL.r; d += 0.5) {
      R(g, cx + Math.cos(a) * d - 0.75, cy + Math.sin(a) * d - 0.75, 1.5, 1.5, RED_DD);
      R(g, cx + Math.cos(a) * d - 0.25, cy + Math.sin(a) * d - 0.25, 0.5, 0.5, GOLD_D);
    }
  }
  ring(WHEEL.r, 4, RED_DD);
  ring(WHEEL.r, 2.5, RED);
  ring(WHEEL.r - 1, 0.5, GOLD);
  ring(52, 1.5, RED_D);
  ring(29, 1, RED_D);
  disc(g, cx, cy, 8, GOLD_D);
  disc(g, cx, cy, 5.5, GOLD);
  disc(g, cx, cy, 2.5, GOLD_L);
  const lantern = (a: number, r: number, big: boolean) => {
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    if (x < -3) return;
    if (big) {
      R(g, x - 3, y - 3, 6, 6, 'rgba(255,170,80,0.35)');
      R(g, x - 2, y - 2.5, 4, 5, RED_L);
      R(g, x - 2, y - 2.5, 1, 5, RED);
      R(g, x - 1.5, y - 3, 3, 0.5, GOLD);
      R(g, x - 1.5, y + 2.5, 3, 0.5, GOLD);
      R(g, x - 0.5, y - 1, 1.5, 2, CORE);
    } else {
      R(g, x - 1.5, y - 1.5, 3, 3, RED_L);
      R(g, x - 0.5, y - 0.5, 1, 1, CORE);
    }
  };
  for (let k = 0; k < WHEEL.spokes * 2; k++) {
    const a = a0 + (k * TAU) / (WHEEL.spokes * 2);
    lantern(a, WHEEL.r, true);
    lantern(a, k % 2 === 0 ? 52 : 63, false);
    if (k % 2 === 0) lantern(a, 29, false);
    else lantern(a, 41, false);
  }
  // cut into strips, each its own small canvas, laid in the stage's own units
  return STRIPS.map((s) => {
    const [sv, sg] = canvasOf(s.w, STRIP);
    sg.drawImage(cv, 0, -(s.y - (WHEEL.y - WHEEL_REACH)));
    return sv;
  });
};
/** the wheel's two struts down to the mast's foot behind the pavilion, and its light on the roofs under it */
const wheelStand = (c: Ctx) => {
  for (let d = 0; d < MAST.foot - WHEEL.y; d += 0.5) {
    const k = d / (MAST.foot - WHEEL.y);
    R(c, WHEEL.x + 2 + k * 14, WHEEL.y + d, 1.5, 0.5, RED_DD);
    R(c, WHEEL.x - 2 - k * 9, WHEEL.y + d, 1.5, 0.5, RED_DD);
  }
};
const roofGlow = (c: Ctx) => {
  // the wheel's light on the pavilion's ridge and its owl-tail (left of the courier)
  pool(c, 18, 420, 20, 0.09);
  R(c, 0, 432, 36, 2, 'rgba(255,200,120,0.35)');
};

/* ---------- the wake ---------- */

const UNDER = [[108, 497], [121, 494.5], [137, 498], [150, 495.5], [96, 499]]; // lamps under the trees of the near ward
const UNDER_2 = [[102, 503], [114, 506], [129, 504.5], [143, 507], [158, 503.5], [166, 506], [94, 508], [122, 509.5], [152, 510]];
const paint = (c: Ctx, level: number, layer: Layer) => {
  if (layer === 'sky') {
    skyNight(c, level);
    return;
  }
  if (layer === 'far') {
    // the hills go dusk, then the wards light up, climbing them; behind the tree lines: the far hall, the ward wall and its gate
    hillsNight(c, level);
    for (const w of WARDS) if (w.from <= level) ward(c, w);
    litHall(c, HALL, false);
    silk(c, HALL.cx - HALL.w * 0.5 - 1, HALL.y + 12);
    silk(c, HALL.cx + HALL.w * 0.5 + 1, HALL.y + 12);
    if (level >= 2) {
      gate(c);
      for (let x = 95; x < 158; x += 14) lamp(c, x, 483.5);
      litHall(c, HALL_2, true);
    }
    if (level >= 3) for (let x = 185; x < 290; x += 10) farLamp(c, x, 483.5);
    if (level >= 3) pagodaLamps(c, level >= 4 ? 7 : 3);
    return;
  }
  if (layer === 'mid') {
    // behind the pavilion: the mast of the player's own lanterns, the strings climbing it, the wheel's struts
    if (level >= 5) wheelStand(c);
    mast(c);
    return;
  }
  // on the terrace and in front of the trees; two small lanterns hung under the pavilion's eave
  silk(c, 17, 488);
  silk(c, 47, 488);
  if (level >= 2) eaveString(c);
  // the strings of lanterns climb the mast: half way at the stomping song, to its head with the lamp trees
  if (level >= 3) mastString(c, 330, 34, 448);
  if (level >= 4) mastString(c, 180, 26, 440);
  if (level >= 5) roofGlow(c);
  for (const [x = 0, y = 0] of UNDER) lamp(c, x, y);
  if (level >= 3) for (const [x = 0, y = 0] of UNDER_2) lamp(c, x, y);
  if (level >= 3) for (let i = 0; i < 10; i++) farLamp(c, 186 + i * 11 + (i % 3), 496 + ((i * 5) % 14));
  if (level >= 4) for (let i = 0; i < 16; i++) farLamp(c, 182 + i * 7 + (i % 3), 495 + ((i * 7) % 16));
  if (level >= 3) {
    // her rug
    R(c, WHIRL.x - 8, GROUND - 1.5, 16, 1.5, RED_D);
    R(c, WHIRL.x - 7, GROUND - 2, 14, 0.5, RED_D);
    R(c, WHIRL.x - 8, GROUND - 0.5, 16, 0.5, GOLD_D);
  }
  if (level >= 4) for (const x of TREES) lampTree(c, x);
  if (level >= 2) garland(c);
  walker(c, 164, GROUND - 0.5, 1, -1);
  if (level >= 2) {
    walker(c, 156.5, GROUND - 0.5, 4, 1);
    walker(c, 169, GROUND - 0.5, 2, -1);
  }
};

type Sprites = { line: HTMLCanvasElement[]; line2: HTMLCanvasElement[]; whirl: HTMLCanvasElement[]; wheel: HTMLCanvasElement[][] };
let sprites: Sprites | null = null;
const LINE_BOX = { x: 102, y: 501, w: 54, h: 19 };
const WHIRL_BOX = { x: 71, y: 503, w: 20, h: 17 };
const spritesOf = (): Sprites => {
  if (sprites) return sprites;
  const lineOf = (beat: 0 | 1, second: boolean) => {
    const [cv, g] = canvasOf(LINE_BOX.w, LINE_BOX.h);
    paintLine(g, LINE_BOX.x, LINE_BOX.y, beat, second);
    return cv;
  };
  const whirlOf = (pose: number) => {
    const [cv, g] = canvasOf(WHIRL_BOX.w, WHIRL_BOX.h);
    paintWhirl(g, WHIRL.x - WHIRL_BOX.x, WHIRL.fy - WHIRL_BOX.y, pose);
    return cv;
  };
  sprites = { line: [lineOf(0, false), lineOf(1, false)], line2: [lineOf(0, true), lineOf(1, true)], whirl: [whirlOf(0), whirlOf(1), whirlOf(2)], wheel: [] };
  return sprites;
};
const wheelOf = (s: Sprites, k: number): HTMLCanvasElement[] => {
  const had = s.wheel[k];
  if (had) return had;
  const cv = wheelFrame(k / WHEEL.frames);
  s.wheel[k] = cv;
  return cv;
};
const live = (c: Ctx, t: number, level: number, lights: number, moving: boolean) => {
  if (level >= 5) {
    // the wheel turns one spoke's angle in three seconds, and stands still while a round is in play; the player's own lanterns hang in front of it
    const k = moving ? Math.floor(((t / 3) % 1) * WHEEL.frames) : 0;
    wheelOf(spritesOf(), k).forEach((cv, i) => {
      const s = STRIPS[i];
      if (s) c.drawImage(cv, s.x, s.y, s.w, STRIP);
    });
  }
  // the player's own lanterns on the mast, lit from the lowest up
  for (let k = 0; k < lights; k++) {
    const p = ownAt(k);
    const breathe = moving && Math.sin(t * 2.6 + k * 1.9) > 0.55;
    R(c, p.x - 3.5, p.y - 0.5, 7, 7, 'rgba(255,170,80,0.25)');
    R(c, p.x - 1.5, p.y, 3, 0.5, GOLD);
    R(c, p.x - 2.5, p.y + 0.5, 5, 5, RED_L);
    R(c, p.x - 2.5, p.y + 0.5, 1, 5, RED);
    R(c, p.x - 0.5, p.y + 1.5, 1.5, 3, breathe ? CORE : GOLD_L);
    R(c, p.x - 1.5, p.y + 5.5, 3, 0.5, GOLD);
  }
  if (level < 3) return;
  const s = spritesOf();
  const beat = moving ? Math.floor(t * 2.4) % 2 : 0;
  const row = s.line2[beat]; // (the song in two rows from the start: it must be seen as a crowd)
  if (row) c.drawImage(row, LINE_BOX.x, LINE_BOX.y, LINE_BOX.w, LINE_BOX.h);
  const dancer = s.whirl[moving ? Math.floor(t * 5) % 3 : 0];
  if (dancer) c.drawImage(dancer, WHIRL_BOX.x, WHIRL_BOX.y, WHIRL_BOX.w, WHIRL_BOX.h);
};

const ZONES: Zone[] = [
  { from: 1, what: 'the night falling from the top of the sky (a tint behind everything: the letter stays as readable, see the test)', x: 0, y: 0, w: VW, h: HORIZON, far: true, behind: true },
  { from: 4, what: "the city's light warming the low sky (a faint band)", x: 0, y: CITY_GLOW.top, w: CITY_GLOW.w, h: 40, far: true, behind: true },
  { from: 1, what: 'the hills going dusk (a tint behind the tower)', x: 0, y: HILLS.top, w: VW, h: HILLS.foot - HILLS.top, far: true, behind: true },
  { from: 2, what: 'the wards lit along the wall (dim)', x: 0, y: 470, w: VW, h: 14, far: true },
  { from: 3, what: 'the wards lit on the first slope (dim)', x: 0, y: 454, w: VW, h: 18, far: true },
  { from: 4, what: 'the wards lit on the hills (dim)', x: 0, y: 432, w: VW, h: 22, far: true },
  { from: 5, what: 'the wards lit on the hilltops (dim)', x: 0, y: 410, w: VW, h: 22, far: true },
  { from: 1, what: "the mast of the player's own lanterns", x: 2, y: 132, w: 12, h: 316, moves: true },
  { from: 1, what: 'the far hall lit, its eave lanterns', x: 96, y: 468, w: 64, h: 18 },
  { from: 1, what: 'lamps under the trees of the near ward', x: 92, y: 492, w: 78, h: 20 },
  { from: 1, what: "two lanterns under the pavilion's eave", x: 15, y: 488, w: 34, h: 6 },
  { from: 1, what: 'the first walker and her lantern', x: 153, y: 505, w: 15, h: 15 },
  { from: 2, what: 'the ward gate, open and lit', x: 156, y: 463, w: 20, h: 30 },
  { from: 2, what: 'lamps along the ward wall', x: 92, y: 482, w: 68, h: 4 },
  { from: 2, what: 'the string of lanterns and its pole', x: 87, y: 453, w: 89, h: 67 },
  { from: 2, what: "the string of lanterns along the pavilion's eave", x: 0, y: 480, w: 38, h: 9 },
  { from: 2, what: 'people out in the street', x: 152, y: 505, w: 20, h: 15 },
  { from: 2, what: 'the second far hall lit (dim)', x: 246, y: 481, w: 32, h: 6, far: true },
  { from: 3, what: 'a string of lanterns climbing the mast, half way', x: 4, y: 328, w: 34, h: 128 },
  { from: 3, what: 'the stomping song', x: LINE_BOX.x, y: LINE_BOX.y, w: LINE_BOX.w, h: LINE_BOX.h, moves: true },
  { from: 3, what: 'the whirl dancer on her rug', x: 71, y: 503, w: 20, h: 17.5, moves: true },
  { from: 3, what: 'lamps along the far ward wall (dim)', x: 184, y: 482, w: 102, h: 3, far: true },
  { from: 3, what: "lamps on the pagoda's eaves, storey by storey (dim)", x: 188, y: 400, w: 62, h: 94, far: true },
  { from: 3, what: 'lamps of the far wards (dim)', x: 181, y: 493, w: 122, h: 19, far: true },
  { from: 4, what: 'a string of lanterns climbing the mast to its head', x: 4, y: 178, w: 30, h: 270 },
  { from: 4, what: 'the first lamp tree, tall', x: 86, y: TREE_TOP - 1, w: 28, h: GROUND - TREE_TOP + 1 },
  { from: 4, what: 'the second lamp tree, tall', x: 132, y: TREE_TOP - 1, w: 28, h: GROUND - TREE_TOP + 1 },
  { from: 4, what: 'the lamp trees\' light on the street', x: 78, y: 454, w: 44, h: 66 },
  { from: 4, what: 'the lamp trees\' light on the street', x: 124, y: 454, w: 44, h: 66 },
  ...STRIPS.map((s) => ({ from: 5, what: 'the lamp wheel at the head of the mast (a strip of it)', x: s.x, y: s.y, w: s.w, h: STRIP, moves: true })),
  { from: 5, what: "the wheel's struts", x: 0, y: WHEEL.y, w: 30, h: MAST.foot - WHEEL.y + 1 },
  { from: 5, what: "the wheel's light on the pavilion's ridge", x: 0, y: 400, w: 38, h: 40 },
];

export const wake: Wake = { world: 'earth', zones: ZONES, paint, live };
