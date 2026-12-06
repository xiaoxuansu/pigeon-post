// THE STAR RING WAKES: what the day's shared letters add (THE LIVING POSTCARD, see ./wake.ts).
// On this map the letter can be almost anywhere (the courier floats and the wheel throws mail about), so the
// corridor leaves only the top band of the sky and a wedge at the top left free. Everything with a body is there.
// Three steps, with a small thing more on the even levels so each name is true:
//   1 A BEACON LIGHTS    a mooring spar at the top left with a beacon on its head; the first lights on the planet
//   2 THE CITY LIGHTS    a city's lights along the planet's dark edge
//   3 THE FAR STATION    a station stands at the head of the spar, its docks lit; a faint halo behind each relic
//   4 THE LANTERN SHIPS  small ships with lanterns, moored along the top of the sky and at the station
//   5 THE AURORA         a curtain of green light across the top of the sky; running lights on the spar
// NEVER the wheel, its hatches or its lamps; no drifting things (debris is a play signal here). The city's lights,
// the aurora's faint fringe and its glow on the planet's edge lie BEHIND the corridor: they are `far` in ZONES,
// still and dim (the ruling allows far haze there). New lights are cyan, white and pale gold: never hatch orange.
// WHERE THE COVER SHOWS IT: the cover's slip and its Living Postcard plate hide everything above y 92, so the top
// band of the sky is seen in play only. The free wedge UNDER the plate (left of a line from about x 116 at y 96 down
// to x 32 at y 150) holds the station, three of the lantern ships and a bright fall of the aurora: there each step
// can be told from the last on the cover too.
// THE PLAYER'S OWN LIGHTS: ten lamps down the mooring spar.
import { R, hash } from '../art/base';
import type { Ctx } from '../art/base';
import { glowOf } from './wake';
import type { Wake, Zone } from './wake';

const CYAN = '#8ff0ff';
const COOL = '140,230,255';
const SLATE = '#3a4178';
const SLATE_L = '#6a74b8';
const SLATE_D = '#232850';
const PALE = '#ffe9a8';
const SPAR = { x: 7, top: 92, foot: 167 };
const ownAt = (k: number) => ({ x: 3, y: 99 + k * 7 });
const PLANET = { x: 180, y: 822, r: 317 }; // as starring.ts paints it

const spar = (c: Ctx) => {
  R(c, SPAR.x, SPAR.top, 1.5, SPAR.foot - SPAR.top, SLATE);
  R(c, SPAR.x, SPAR.top, 0.5, SPAR.foot - SPAR.top, SLATE_L);
  for (let y = SPAR.top + 4; y < SPAR.foot; y += 7) R(c, SPAR.x - 2, y, 5, 0.5, SLATE_D);
  R(c, SPAR.x - 1, SPAR.foot, 3.5, 1.5, SLATE_L);
  R(c, SPAR.x - 1, SPAR.top - 3, 3.5, 3, SLATE_D); // the beacon's housing
  for (let k = 0; k < 10; k++) {
    const p = ownAt(k);
    R(c, p.x - 0.5, p.y - 0.5, 3.5, 3.5, SLATE_D);
    R(c, p.x, p.y, 2.5, 2.5, '#2c3566');
  }
};
/** the far station: it stands under the cover's plate (y 92), inside the free wedge, so it is seen on the cover */
const station = (c: Ctx) => {
  glowOf(c, 37, 107, 13, COOL, 0.07);
  // a long hull, a drum amidships, two wings of cells
  R(c, 13, 106, 48, 7, SLATE);
  R(c, 13, 106, 48, 1, SLATE_L);
  R(c, 13, 112, 48, 1, SLATE_D);
  R(c, 27, 99, 20, 20, SLATE);
  R(c, 27, 99, 20, 1.5, SLATE_L);
  R(c, 27, 117.5, 20, 1.5, SLATE_D);
  R(c, 33, 96, 8, 3, SLATE_D);
  R(c, 36.5, 93, 1, 3, SLATE_L);
  for (const x of [14, 47]) {
    R(c, x, 98, 13, 6, SLATE_D);
    R(c, x + 0.5, 98.5, 12, 5, '#27458a');
    for (let i = 1; i < 4; i++) R(c, x + i * 3.2, 98.5, 0.5, 5, '#6f9ad8');
    R(c, x + 6, 104, 1, 2, SLATE_D);
  }
  // the docks, lit: cyan ports along the hull, white bays in the drum and under the hull
  for (let i = 0; i < 8; i++) if (i < 2 || i > 5) R(c, 15 + i * 6, 108.5, 2.5, 2, CYAN);
  for (let i = 0; i < 3; i++) R(c, 30.5 + i * 5, 102.5, 3, 2.5, CYAN);
  R(c, 29.5, 108.5, 15, 5, '#141a3c');
  R(c, 30.5, 109.5, 13, 3, '#dff8ff');
  R(c, 17, 113, 7, 3, SLATE_D);
  R(c, 18, 114, 5, 1.5, '#dff8ff');
  R(c, 50, 113, 7, 3, SLATE_D);
  R(c, 51, 114, 5, 1.5, '#dff8ff');
};
/** a small ship moored, bow to the right, a lantern at each end */
const ship = (c: Ctx, x: number, y: number) => {
  glowOf(c, x - 7, y + 1, 5, '255,226,150', 0.1);
  glowOf(c, x + 9, y + 1, 5, '255,226,150', 0.1);
  R(c, x - 7, y, 14, 3, SLATE);
  R(c, x - 7, y, 14, 0.5, SLATE_L);
  R(c, x - 5, y + 3, 10, 1.5, SLATE_D);
  R(c, x + 7, y - 1, 2.5, 2.5, SLATE);
  R(c, x - 3, y - 3, 6, 3, SLATE_L);
  R(c, x - 2, y - 2, 1.5, 1, CYAN);
  R(c, x + 0.5, y - 2, 1.5, 1, CYAN);
  R(c, x - 0.25, y - 7, 0.5, 4, SLATE_L);
  R(c, x - 8, y - 0.5, 2, 2.5, PALE);
  R(c, x + 8.5, y - 0.5, 2, 2.5, PALE);
};
/** along the top of the sky (seen in play: the cover's plate hides them) */
const SHIPS = [[116, 70], [168, 62], [218, 73]];
/** in the free wedge under the cover's plate: one at the station's dock, two moored below it in file */
const DOCKED = [[76, 102], [32, 129], [17, 145]];
/** the free wedge as steps: how far down the sky is clear of the letter's corridor, left of each x (see ZONES) */
const WEDGE = [{ w: 100, y: 104 }, { w: 72, y: 120 }, { w: 48, y: 136 }, { w: 28, y: 152 }];
const wedgeFoot = (x: number): number => Math.max(...WEDGE.filter((k) => x < k.w).map((k) => k.y), 84);
const limb = (x: number, d: number) => PLANET.y - Math.sqrt(Math.max(0, (PLANET.r - d) * (PLANET.r - d) - (x - PLANET.x) * (x - PLANET.x)));
const city = (c: Ctx, n: number) => {
  for (let i = 0; i < n; i++) {
    // gathered in three towns along the dark edge, thinning out between them
    const town = [70, 176, 262][i % 3] ?? 176;
    const x = town + (hash(i, 71) - 0.5) * (i < 9 ? 26 : 86);
    const d = 3 + hash(i, 72) * hash(i, 73) * 26;
    c.fillStyle = hash(i, 74) > 0.7 ? 'rgba(160,240,255,0.3)' : 'rgba(255,224,160,0.3)';
    c.fillRect(Math.round(x * 2) / 2, Math.round(limb(x, d) * 2) / 2, 1, 1);
  }
};
const aurora = (c: Ctx) => {
  for (let x = 0; x < 256; x += 1) {
    const top = 53 + 5 * Math.sin(x * 0.045) + 3 * Math.sin(x * 0.13 + 1);
    const len = 20 + 9 * Math.sin(x * 0.083 + 2) + 4 * Math.sin(x * 0.31);
    const fade = Math.min(1, (256 - x) / 40);
    const a = (0.3 + 0.14 * Math.sin(x * 0.21)) * fade;
    R(c, x, top, 1, Math.min(len, 83.5 - top), `rgba(96,236,180,${a})`);
    R(c, x, top, 1, 3.5, `rgba(190,255,226,${a + 0.1 * fade})`);
    R(c, x, top + len * 0.6, 1, Math.max(0, Math.min(len * 0.4, 83.5 - top - len * 0.6)), `rgba(150,130,255,${a * 0.5})`);
  }
  // THE CURTAIN FALLS INTO THE FREE WEDGE at the top left, under the cover's plate: bright there, where no letter flies
  for (let x = 0; x < 100; x += 1) {
    const foot = wedgeFoot(x) - 2 - 3 * (0.5 + 0.5 * Math.sin(x * 0.37 + 1));
    const len = foot - 84;
    if (len <= 0) continue;
    const a = 0.32 + 0.1 * Math.sin(x * 0.21) + 0.08 * Math.sin(x * 0.9 + 2);
    R(c, x, 84, 1, len, `rgba(96,236,180,${a})`);
    R(c, x, 84, 1, len * 0.45, `rgba(120,255,200,${a * 0.6})`);
    R(c, x, foot - Math.min(8, len * 0.3), 1, Math.min(8, len * 0.3), `rgba(150,130,255,${a * 0.7})`);
    if (x % 7 === 3) R(c, x, 84, 1, len, 'rgba(210,255,236,0.16)');
  }
  // behind the corridor: the faint hem of the curtain, and its light on the planet's edge
  for (let x = 0; x < 360; x += 2) {
    const len = 24 + 12 * Math.sin(x * 0.06 + 1) + 6 * Math.sin(x * 0.19);
    R(c, x, 84, 2, len, 'rgba(96,236,180,0.03)');
    R(c, x, 84, 2, len * 0.55, 'rgba(96,236,180,0.03)');
    R(c, x, 84, 2, len * 0.2, 'rgba(96,236,180,0.03)');
    R(c, x, limb(x, 0) - 7, 2, 7, 'rgba(96,236,180,0.07)');
    R(c, x, limb(x, 0) - 3, 2, 3, 'rgba(150,255,210,0.09)');
  }
};
/** about where the relics drift (starring.ts): from level 3 each gets a faint cool halo, far behind the letter */
const RELICS = [[186, 190], [231, 180], [286, 188], [148, 232], [334, 225], [337, 314], [329, 358], [274, 397], [228, 400], [318, 402], [300, 432], [144, 353], [115, 400]];
const paint = (c: Ctx, level: number) => {
  if (level >= 5) aurora(c);
  if (level >= 3) for (const [x = 0, y = 0] of RELICS) glowOf(c, x, y, level >= 5 ? 15 : 12, COOL, level >= 5 ? 0.045 : 0.03);
  city(c, level >= 2 ? 54 : 9);
  if (level >= 3) station(c);
  spar(c);
  if (level >= 4) {
    for (const [x = 0, y = 0] of [...SHIPS, ...DOCKED]) ship(c, x, y);
  }
};
const live = (c: Ctx, t: number, level: number, lights: number, moving: boolean) => {
  for (let k = 0; k < lights; k++) {
    const p = ownAt(k);
    R(c, p.x - 1.5, p.y - 1.5, 5.5, 5.5, `rgba(${COOL},0.25)`);
    R(c, p.x, p.y, 2.5, 2.5, moving && Math.sin(t * 2.3 + k * 1.4) > 0.6 ? '#ffffff' : CYAN);
  }
  if (level < 1) return;
  // the beacon on the spar's head
  const on = !moving || Math.floor(t * 1.5) % 2 === 0;
  R(c, SPAR.x - 0.5, SPAR.top - 2.5, 2.5, 2, on ? '#ffffff' : '#4aa8c8');
  if (on) {
    R(c, SPAR.x - 3.5, SPAR.top - 2, 8.5, 1, `rgba(${COOL},0.7)`);
    R(c, SPAR.x + 0.25, SPAR.top - 6, 1, 9, `rgba(${COOL},0.7)`);
  }
  if (level < 5 || !moving) return;
  // the festival's running lights: one white point running down the spar, again and again
  const y = SPAR.top + 2 + ((t * 26) % (SPAR.foot - SPAR.top - 4));
  R(c, SPAR.x - 0.5, y, 2.5, 2, '#ffffff');
};
const ZONES: Zone[] = [
  { from: 1, what: "the mooring spar, its beacon, the player's own ten lamps", x: 1, y: 85, w: 12, h: 86, moves: true },
  { from: 1, what: "lights on the planet's dark edge (dim)", x: 0, y: 505, w: 360, h: 80, far: true },
  { from: 3, what: 'the far station, its docks lit', x: 12, y: 90, w: 52, h: 34 },
  ...RELICS.map(([x = 0, y = 0]): Zone => ({ from: 3, what: 'a faint halo behind a relic (dim)', x: Math.max(0, x - 15), y: y - 15, w: Math.min(30, 360 - Math.max(0, x - 15)), h: 30, far: true })),
  { from: 4, what: 'lantern ships moored along the top of the sky', x: 102, y: 52, w: 132, h: 32 },
  { from: 4, what: 'a lantern ship at the station', x: 64, y: 94, w: 26, h: 14 },
  { from: 4, what: 'a lantern ship moored under the station', x: 20, y: 120, w: 26, h: 16 },
  { from: 4, what: 'a lantern ship moored by the spar', x: 5, y: 137, w: 26, h: 15 },
  { from: 5, what: 'the aurora', x: 0, y: 44, w: 256, h: 40 },
  ...WEDGE.map((k, i): Zone => ({ from: 5, what: 'the aurora falling into the free wedge', x: 0, y: i === 0 ? 84 : (WEDGE[i - 1]?.y ?? 84), w: k.w, h: k.y - (i === 0 ? 84 : (WEDGE[i - 1]?.y ?? 84)) })),
  { from: 5, what: "the aurora's faint hem (dim)", x: 0, y: 84, w: 360, h: 48, far: true },
  { from: 5, what: "the aurora's light on the planet's edge (dim)", x: 0, y: 496, w: 360, h: 60, far: true },
];
export const wake: Wake = { world: 'orbit', zones: ZONES, paint, live };
