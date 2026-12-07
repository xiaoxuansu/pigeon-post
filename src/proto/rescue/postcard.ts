// Pigeon Post, the rescue game: THE LIVING POSTCARD as it is drawn. No page state here: the page hands in what
// the store told it. Three things:
//   1. the meter in five cells, one for each community level of the day (bright: it was once too dim to find)
//   2. the flock: the day's couriers as small birds standing in a row. A COUNT only; nobody is named by a bird
//   3. THE PLACEHOLDER for what each level adds to a scene, until the scenes paint their own (see the end)
import { PAL, R } from '../art/base';
import type { Ctx } from '../art/base';
import { text7Edged, width7 } from '../art/font7';
import { LEVEL_MOST, OFFICE_MOST, flockBirds, officeFill } from '../../game/rescueCommunity';
import type { Office } from '../../game/rescueCommunity';
import type { Community } from '../scenes/types';

const GOLD = PAL.gold;

/* ---------- 1. the meter ---------- */

/**
 * Five cells in a row, x to x + w: a cell behind the day's level is full and bright, the cell being worked on is
 * filled as far as the letters stand inside it, the rest are dark. `flash` (0 to 1) blinks the newest full cell.
 */
export const paintCells = (c: Ctx, x: number, y: number, w: number, h: number, o: Office, flash = 0): void => {
  const gap = 2;
  const cw = (w - gap * (LEVEL_MOST - 1)) / LEVEL_MOST;
  R(c, x - 1, y - 1, w + 2, h + 2, '#0e0b14');
  for (let k = 0; k < LEVEL_MOST; k++) {
    const cx = x + k * (cw + gap);
    R(c, cx, y, cw, h, '#4a3d58');
    R(c, cx, y, cw, 1.5, '#5d4e6c');
    const full = k < o.stage ? 1 : k === o.stage ? officeFill(o) : 0;
    if (full <= 0) continue;
    const fw = Math.max(3, Math.round(cw * full));
    const newest = k === o.stage - 1 && flash > 0;
    R(c, cx, y, fw, h, newest ? '#fff3c4' : k < o.stage ? '#e9a826' : '#c9781c');
    R(c, cx, y, fw, 2, newest ? '#ffffff' : GOLD);
    R(c, cx, y + h - 2, fw, 2, k < o.stage ? '#a8651a' : '#8a4f14');
  }
};
/** the same five cells with one row of words on them */
export const paintMeter = (c: Ctx, x: number, y: number, w: number, o: Office, label: string, flash = 0): void => {
  paintCells(c, x, y, w, 17, o, flash);
  if (label) text7Edged(c, label, x + w / 2, y + 2, '#ffffff', 'rgba(20,16,28,0.9)', 2, 'center');
};

/* ---------- 2. the flock ---------- */

/** the birds are drawn at twice the size of the picture's own units: a courier must read as a bird at phone size, not as a speck */
const BIRD_K = 2;
export const BIRD_W = 11 * BIRD_K;
/**
 * One pigeon standing on the line y, its tail at x, looking right. `own`: the player's own, outlined in gold.
 * `grey`: a bird of yesterday. `paper`: it stands on the card's paper, not on the cover's dark plate.
 */
export const paintBird = (c: Ctx, x: number, y: number, t: number, k: number, own: boolean, grey: boolean, paper = false): void => {
  // a bird looks about now and then: its head dips for a moment, each at its own time
  const dip = !grey && Math.floor(t * 2 + k * 1.7) % 9 === 0 ? 1 : 0;
  const body = grey ? (paper ? '#c4b9a6' : '#5c5766') : paper ? (k % 3 === 1 ? '#6f7890' : k % 3 === 2 ? '#857f96' : '#7a8698') : k % 3 === 1 ? '#c5cde0' : k % 3 === 2 ? '#d9d3e6' : '#cfd9e6';
  const dark = grey ? (paper ? '#a89d8a' : '#48434f') : paper ? '#434a5c' : '#7d86a0';
  const B = (dx: number, dy: number, w: number, h: number, col: string): void => R(c, x + dx * BIRD_K, y + dy * BIRD_K, w * BIRD_K, h * BIRD_K, col);
  if (own) {
    // a clear gold outline all round the player's own bird
    B(-1, -8, 9, 7, GOLD);
    B(5, -10 + dip, 5, 6, GOLD);
    B(8, -8 + dip, 3, 3, GOLD);
  }
  B(0, -7, 2, 2, dark); // tail
  B(1, -7, 6, 5, body); // body
  B(2, -5, 4, 2, dark); // wing
  B(6, -9 + dip, 3, 4, body); // head
  B(7.5, -8 + dip, 1, 1, '#14101c'); // eye
  B(9, -7 + dip, 1.5, 1, grey ? '#6e6878' : '#e8963c'); // beak
  B(3, -2, 1, 2, grey ? '#6e6878' : '#d0603c'); // legs
  B(5, -2, 1, 2, grey ? '#6e6878' : '#d0603c');
};
/**
 * The day's flock standing on the line y, its right end at `right`, in at most `room` units: one bird for each
 * courier (the caller's own first from the right, in gold, when they are one of them), then "+N" for those that do
 * not fit. With two couriers or fewer, yesterday's flock stands to their left in grey. Never a bird nobody played.
 */
export const paintFlock = (c: Ctx, right: number, y: number, room: number, o: Office, t: number, paper = false): void => {
  const fits = Math.max(0, Math.floor(room / BIRD_W));
  const all = flockBirds(o.couriers);
  const today = Math.min(all.birds, fits);
  const more = all.more + (all.birds - today);
  let x = right;
  if (more > 0) {
    const tag = `+${more}`;
    text7Edged(c, tag, x, y - 16, paper ? '#2b2030' : '#ffffff', paper ? 'rgba(246,236,212,0.9)' : 'rgba(20,16,28,0.9)', 2, 'right');
    x -= width7(tag, 2) + 4;
  }
  for (let i = 0; i < today && x - BIRD_W >= right - room; i++) {
    x -= BIRD_W;
    paintBird(c, x, y, t, i, i === 0 && o.flock.mine, false, paper);
  }
  if (o.couriers > 2 || o.yesterday.couriers <= 0) return;
  x -= 5;
  const was = flockBirds(o.yesterday.couriers).birds;
  for (let i = 0; i < was && x - BIRD_W >= right - room; i++) {
    x -= BIRD_W;
    paintBird(c, x, y, t, i + 3, false, true, paper);
  }
};

/* ---------- 3. THE PLACEHOLDER ---------- */
// What a community level adds to a place is the scenes' own work (src/proto/scenes/*.ts: each `back` is handed the
// Community). Until a scene paints it, this plain mark stands in so the level and the player's own lights can be SEEN
// to change: a column of lamps at the far left edge of the picture (x 3 to 17, y 150 to 262: sky or far wall on
// every map, outside the letter's corridor and far from every target), one lamp for each level reached, and beside
// them one small dot for each letter of the player's own.
// TO REMOVE IT FOR A MAP: add the map's id to PAINTED below when its scene paints the levels itself. When every map
// is there, delete this section and its one call in drawBack (src/proto/rescue.ts).
// PAINTED (src/proto/scenes/*Wake.ts, on the helper ./../scenes/wake.ts): Chang'an in five states; the Lagoon, the
// Moon, the Star Ring, Steam City, Atlantis and Beat City in three steps. Every map paints its own levels now, so the
// placeholder is drawn on none of them; it stays only for a map added later before its scene is painted.

/** the maps whose own scene paints the community levels: the placeholder is not drawn on them */
export const PAINTED: ReadonlySet<string> = new Set<string>(['earth', 'sea', 'moon', 'orbit', 'steam', 'atlantis', 'beat']);

export const paintPlaceholder = (c: Ctx, world: string, m: Community): void => {
  if (PAINTED.has(world) || (m.level <= 0 && m.lights <= 0)) return;
  const level = Math.max(0, Math.min(LEVEL_MOST, Math.floor(m.level)));
  const lights = Math.max(0, Math.min(OFFICE_MOST, Math.floor(m.lights)));
  for (let k = 0; k < level; k++) {
    const y = 150 + k * 16;
    R(c, 3, y, 9, 12, '#3a2a3a');
    R(c, 4, y + 1, 7, 10, '#ffd27a');
    R(c, 5, y + 3, 5, 6, '#fff3c4');
    R(c, 6, y - 2, 3, 2, '#3a2a3a');
  }
  for (let i = 0; i < lights; i++) R(c, 14, 150 + i * 8, 3, 3, '#ffe9a8');
};
