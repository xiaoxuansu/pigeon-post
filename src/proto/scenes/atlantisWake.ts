// ATLANTIS WAKES: what the day's shared letters add to the drowned city (THE LIVING POSTCARD, see ./wake.ts).
// Three steps in the sea's own terms, with a small thing more on the even levels so each name is true:
//   1 THE GLOW-WORMS WAKE   strings of glow-worms under the cornices of the far citadel and round its summit shrine;
//                           the palace's tall window at the left lit from within
//   2 THE WINDOWS GLOW      the far hall's round window and the head of its great window lit; the palace's roundel
//   3 THE LANTERN FISH      three lantern fish nosing about in the open water above the city; small shells glowing
//                           on the sand of the sea floor
//   4 THE ALTAR FIRES       a fire on the altar at each terrace corner of the citadel; more shells on the sand
//   5 THE GREAT BELL        the great bell on the tower's crown in a wide light; a shoal turning above the far city
// WHERE: the open water above the corridor (y 160 up), the far city right of the corridor's slope (x 224 on, above
// y 344), the palace's face at the left edge (x under 40) and the sand under the file (y 536 on). Nothing in the
// file's lane or near a scallop, nothing on the tower's five doors, nothing on the diving bell's way down.
// Nothing new looks like a scallop or a bottle: the shells on the sand are small spiral snails, the fish are dark.
// THE PLAYER'S OWN LIGHTS: ten pearl lamps on a line down the palace's left edge.
import { R } from '../art/base';
import type { Ctx } from '../art/base';
import { arch, disc } from './atlantisKit';
import { glowOf } from './wake';
import type { Wake, Zone } from './wake';

const WORM = '#9ff8e4';
const WORM_CORE = '#eafff8';
const WORM_GLOW = '120,250,220';
const LAMP = '#ffd98a';
const LAMP_CORE = '#fff4d0';
const LAMP_GLOW = '255,210,130';
const FIRE = '#ffb04a';
const FISH = '#123846';
const FISH_L = '#1f5262';
const PEARL_D = '#1d4a58';
/** the citadel's tiers, as atlantisBack.ts builds them: the cornice's y and its left end */
const TIERS: readonly (readonly [number, number])[] = [[206, 262], [228, 250], [250, 238], [270, 226]];
/** the great bell on the tower's crown (atlantisTower.ts BELL) */
const BELL = { x: 319.5, y: 106 };
const ownAt = (k: number) => ({ x: 6, y: 442 - k * 18 });
/** the bell's rings of light: radius and strength; and the open water they are drawn in */
const RINGS: readonly (readonly [number, number])[] = [[70, 0.5], [104, 0.42], [138, 0.34], [172, 0.26], [206, 0.2]];
const RING_BOX = { x: 150, y: 136, w: 210, h: 196 };
/** small glowing snails on the open sand, [x, y]: the first three from level 3, the rest from level 4 */
const SHELLS: readonly (readonly [number, number])[] = [[170, 607], [222, 622], [268, 614], [150, 628], [306, 548]];

/** a strand of glow-worms hanging under a cornice from x0 to x1: points of light that droop between their holds */
const worms = (c: Ctx, x0: number, x1: number, y: number, seed: number) => {
  for (let x = x0; x <= x1; x += 3) {
    const k = ((x - x0) % 12) / 12;
    const yy = y + 1 + Math.round(Math.sin(k * Math.PI) * 3 * 2) / 2 + ((x + seed) % 7 === 0 ? 2 : 0);
    R(c, x - 1, yy - 1, 3.5, 3.5, `rgba(${WORM_GLOW},0.3)`);
    R(c, x, yy, 1.5, 1.5, (x + seed) % 5 === 0 ? WORM_CORE : WORM);
  }
};
/** a window lit from within: the opening filled with lamplight, brighter at its foot */
const litArch = (c: Ctx, x: number, y: number, w: number, h: number, rise: number) => {
  c.globalAlpha = 0.55;
  arch(c, x, y, w, h, rise, LAMP, 0.5);
  c.globalAlpha = 0.5;
  arch(c, x + 2, y + rise * 0.6, w - 4, h - rise * 0.6, rise * 0.4, LAMP_CORE, 0.5);
  c.globalAlpha = 1;
};
/** a small spiral snail lying on the sand with a glow of its own */
const snail = (c: Ctx, x: number, y: number) => {
  glowOf(c, x, y, 9, WORM_GLOW, 0.13);
  disc(c, x, y, 4, 3, '#1f6a72', 0.5);
  disc(c, x - 0.5, y - 0.5, 3, 2.5, WORM, 0.5);
  disc(c, x - 0.5, y - 0.5, 1.5, 1, WORM_CORE, 0.5);
  R(c, x + 3.5, y + 1.5, 2.5, 1, '#1f6a72');
};
/** a fire on a terrace altar (x, y: the top of the altar block) */
const altar = (c: Ctx, x: number, y: number) => {
  glowOf(c, x + 1.5, y - 2, 7, LAMP_GLOW, 0.09);
  R(c, x + 0.5, y - 3, 2, 3, FIRE);
  R(c, x + 1, y - 4.5, 1, 2, LAMP);
  R(c, x + 1, y - 1.5, 1, 1, LAMP_CORE);
};

const paint = (c: Ctx, level: number) => {
  // the line of the player's own ten pearl lamps, dark until a letter of their own lights each
  R(c, 5.75, ownAt(9).y - 6, 0.5, ownAt(0).y - ownAt(9).y + 6, '#2a5d6a');
  for (let k = 0; k < 10; k++) {
    const p = ownAt(k);
    disc(c, p.x, p.y + 2, 2.5, 2.5, PEARL_D, 0.5);
    R(c, p.x - 1, p.y + 0.5, 1, 1, '#3a7180');
  }
  // 1: glow-worms under the citadel's cornices and round its shrine; the palace's tall window lit
  TIERS.forEach(([y, x0], i) => worms(c, x0 + 1, 289, y + 2, i * 3));
  worms(c, 264, 300, 197, 5);
  litArch(c, 18, 306, 20, 56, 17);
  R(c, 27.5, 312, 1, 50, '#256e7e');
  if (level >= 2) {
    // the far hall's round window, and the head of its great arched window, leaded in squares
    glowOf(c, 236, 310, 8, LAMP_GLOW, 0.1);
    disc(c, 236, 310, 4.5, 4.5, LAMP, 0.5);
    disc(c, 236, 310, 2.5, 2.5, LAMP_CORE, 0.5);
    R(c, 235.5, 305.5, 1, 9, '#4a9dab');
    R(c, 231.5, 309.5, 9, 1, '#4a9dab');
    c.globalAlpha = 0.6;
    arch(c, 248, 324, 36, 18, 18, LAMP, 0.5);
    c.globalAlpha = 1;
    for (let x = 254; x < 284; x += 6) R(c, x, 326, 1, 16, '#4a9dab');
    R(c, 248, 334, 36, 1, '#4a9dab');
    // the palace's roundel over its window
    disc(c, 28, 292, 2.5, 2.5, LAMP, 0.5);
    R(c, 27.5, 291.5, 1, 1, LAMP_CORE);
  }
  if (level >= 3) for (const [x, y] of SHELLS.slice(0, 3)) snail(c, x, y);
  if (level >= 4) {
    TIERS.forEach(([y, x0]) => altar(c, x0 - 0.5, y - 3));
    for (const [x, y] of SHELLS.slice(3)) snail(c, x, y);
  }
  if (level >= 5) {
    // THE GREAT BELL RINGS: rings of its light spreading from the tower's crown down over the far city, drawn
    // where the water is open (right of the letter's way, above the city's foot)
    for (const [r, a] of RINGS) {
      for (let k = 0; k < 900; k++) {
        const ang = Math.PI * 0.5 + (k / 900) * Math.PI * 0.75;
        const x = BELL.x + Math.cos(ang) * r, y = BELL.y + Math.sin(ang) * r * 0.9;
        if (x < RING_BOX.x || y < RING_BOX.y || y > RING_BOX.y + RING_BOX.h || x > RING_BOX.x + RING_BOX.w) continue;
        R(c, x - 1, y - 1, 2.5, 2.5, `rgba(190,255,235,${a})`);
        R(c, x - 0.25, y - 0.25, 1, 1, `rgba(255,250,220,${a + 0.2})`);
      }
    }
    // the great bell's light: a wide soft halo round the crown of the tower
    glowOf(c, BELL.x, BELL.y + 4, 30, '190,255,235', 0.12);
    glowOf(c, BELL.x, BELL.y + 4, 18, LAMP_GLOW, 0.16);
  }
};

/** one lantern fish: a dark body, a lure on a stalk over its head with a bright bulb; `dir` 1 swims right */
/** one lantern fish, drawn BIG (k times): a dark body, a lure on a stalk over its head with a bright bulb; `dir` 1 swims right */
const BIG = 1.7;
const bigFish = (c: Ctx, x: number, y: number, dir: 1 | -1, glow: number, k = BIG) => {
  const Rk = (dx: number, dy: number, w: number, h: number, col: string) => R(c, x + dx * k, y + dy * k, w * k, h * k, col);
  glowOf(c, x + dir * 10 * k, y - 7 * k, 9 * k, LAMP_GLOW, 0.1 + glow * 0.05);
  disc(c, x, y, 7 * k, 4 * k, FISH, 0.5);
  Rk(-dir * 7 - (dir > 0 ? 4 : 0), -3.5, 4, 7, FISH);
  Rk(-4, -3.5, 6, 1, FISH_L);
  Rk(dir * 3.5 - 0.75, -1.5, 1.5, 1.5, '#cfe8e5');
  // the stalk, arcing forward from the forehead, and the bulb of light at its end
  Rk(dir * 1.5 - 0.25, -7.5, 0.5, 4, FISH_L);
  Rk(dir * 1.5 + (dir > 0 ? 0 : -8), -8, 8.5, 0.5, FISH_L);
  Rk(dir * 10 - 1.5, -8.5, 3, 3, LAMP);
  Rk(dir * 10 - 0.5, -7.5, 1, 1, LAMP_CORE);
};
/** where each lantern fish swims: a slow loop of its own in the open water */
// (in the open water between the cover's plate and the city, right of the letter's way: seen on the cover)
const FISHES: readonly (readonly [number, number, number])[] = [[208, 158, 0], [240, 186, 2.1], [200, 214, 4.3]];
const SHOAL = { x: 214, y: 262, rx: 52, ry: 22, n: 30 };

const live = (c: Ctx, t: number, level: number, lights: number, moving: boolean) => {
  const tt = moving ? t : 0;
  for (let k = 0; k < lights; k++) {
    const p = ownAt(k);
    const pulse = moving ? 0.5 + 0.5 * Math.sin(t * 2 + k * 1.3) : 0.5;
    glowOf(c, p.x, p.y + 2, 5, LAMP_GLOW, 0.12 + pulse * 0.06);
    disc(c, p.x, p.y + 2, 2.5, 2.5, LAMP, 0.5);
    R(c, p.x - 1, p.y + 1, 1.5, 1.5, LAMP_CORE);
  }
  if (level >= 3) {
    for (const [x0, y0, ph] of FISHES) {
      const s = Math.sin(tt * 0.35 + ph);
      const x = x0 + s * 22;
      const y = y0 + Math.sin(tt * 0.6 + ph * 2) * 4;
      bigFish(c, x, y, Math.cos(tt * 0.35 + ph) >= 0 ? 1 : -1, moving ? 0.5 + 0.5 * Math.sin(t * 3 + ph) : 0.5);
    }
  }
  if (level >= 5) {
    // the shoal turns above the far city: small silver fish on one wheeling ellipse, each a little off it
    for (let i = 0; i < SHOAL.n; i++) {
      const a = tt * 0.5 + (i / SHOAL.n) * Math.PI * 2;
      const wob = Math.sin(i * 2.7) * 4;
      const x = SHOAL.x + Math.cos(a) * (SHOAL.rx + wob);
      const y = SHOAL.y + Math.sin(a) * (SHOAL.ry + wob * 0.5);
      const dir = Math.sin(a) >= 0 ? -1 : 1;
      R(c, x - 3, y - 1, 6, 2, '#eafcf8');
      R(c, x - 3, y + 1, 6, 0.5, '#7fbfc4');
      R(c, x - dir * 3.5 - 1, y - 1.5, 1.5, 3, '#a9dcdc');
    }
    // the bell's light breathes
    if (moving) glowOf(c, BELL.x, BELL.y + 4, 22, '190,255,235', 0.03 + 0.03 * Math.sin(t * 1.4));
  }
};

const ZONES: Zone[] = [
  { from: 1, what: "the player's own ten pearl lamps on their line", x: 0, y: 272, w: 13, h: 178, moves: true },
  { from: 1, what: "glow-worms under the citadel's cornices", x: 224, y: 206, w: 70, h: 76 },
  { from: 1, what: "glow-worms round the citadel's summit shrine", x: 262, y: 196, w: 42, h: 12 },
  { from: 1, what: "the palace's tall window, lit", x: 17, y: 305, w: 23, h: 58 },
  { from: 2, what: "the far hall's round window, lit", x: 227, y: 301, w: 18, h: 18 },
  { from: 2, what: "the head of the far hall's great window, lit", x: 247, y: 323, w: 38, h: 20 },
  { from: 2, what: "the palace's roundel, lit", x: 25, y: 289, w: 6, h: 6 },
  { from: 3, what: 'three big lantern fish in the open water above the city', x: 136, y: 124, w: 170, h: 112, moves: true },
  { from: 3, what: 'glowing snails on the sand', x: 160, y: 597, w: 118, h: 35 },
  { from: 4, what: "fires on the citadel's terrace altars", x: 218, y: 186, w: 54, h: 90 },
  { from: 4, what: 'more glowing snails on the sand', x: 140, y: 538, w: 176, h: 100 },
  { from: 5, what: "the great bell's light on the tower's crown", x: 289, y: 79, w: 61, h: 62, moves: true },
  { from: 5, what: 'a shoal turning over the far city', x: 154, y: 232, w: 120, h: 60, moves: true },
  { from: 5, what: "the great bell's rings of light spreading over the far city", x: RING_BOX.x - 2, y: RING_BOX.y - 2, w: RING_BOX.w + 2, h: RING_BOX.h + 4 },
];
export const wake: Wake = { world: 'atlantis', zones: ZONES, paint, live };
