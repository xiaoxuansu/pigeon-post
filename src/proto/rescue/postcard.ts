// Pigeon Post, the rescue game: THE LIVING POSTCARD as it is drawn. No page state here: the page hands in what
// the store told it. Three things:
//   1. the meter in five cells, one for each community level of the day (bright: it was once too dim to find)
//   2. the flock: the day's couriers as small birds standing in a row. A COUNT only; nobody is named by a bird
//   3. THE PLACEHOLDER for what each level adds to a scene, until the scenes paint their own (see the end)
import { PAL, R } from '../art/base';
import type { Ctx } from '../art/base';
import { text7, text7Edged, width7 } from '../art/font7';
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

/* ---------- 3. THE PLATE ---------- */
// THE LIVING POSTCARD AS A THING OF ITS OWN: a postcard of paper with an air-mail edge (red and blue stripes, as on
// the envelopes of the age of the air mail), never a dark band of the interface. On it, in plain words, what everyone
// does here today, a BIG bar of five cells with the count against the next level written on it in large figures,
// and what comes next; the day's flock stands on its lower edge.
//   full     sentence / the bar (34 units) / NEXT and the flock                   80 units tall
//   compact  sentence / the bar (34 units) with the count and NEXT on it, the flock beside it   62 units tall
//            (Beat City and Steam City, where the picture has no more room)

export const PLATE_FULL = 80;
export const PLATE_COMPACT = 62;
export const PLATE_BAR = 34;
/** a band of air-mail stripes, `h` tall: red, paper, blue, paper, each slanted */
const airmail = (c: Ctx, x: number, y: number, w: number, h: number) => {
  R(c, x, y, w, h, PAL.paper);
  for (let r = 0; r < h; r += 0.5) {
    for (let k = -2; k * 6 < w + 12; k++) {
      const sx = x + k * 6 + r * 1.2;
      const x0 = Math.max(x, sx), x1 = Math.min(x + w, sx + 3.5);
      if (x1 > x0) R(c, x0, y + r, x1 - x0, 0.5, k % 2 === 0 ? PAL.red : PAL.blue);
    }
  }
};
/**
 * The five cells as a BIG bar: a dark socket, five cells with a clear notch between them and the number of the level
 * small in the corner of each, full cells in lamp gold, the cell being worked on filled as far as the day stands in
 * it, its edge breathing. `flash` (0 or 1) whitens the newest full cell.
 */
export const paintBigBar = (c: Ctx, x: number, y: number, w: number, h: number, o: Office, t: number, flash = 0) => {
  const gap = 4;
  const cw = (w - 4 - gap * (LEVEL_MOST - 1)) / LEVEL_MOST;
  R(c, x, y, w, h, '#2b2030');
  for (let k = 0; k < LEVEL_MOST; k++) {
    const cx = x + 2 + k * (cw + gap);
    const cy = y + 2;
    const ch = h - 4;
    R(c, cx, cy, cw, ch, '#4e4060');
    R(c, cx, cy, cw, 2, '#5f5072');
    const full = k < o.stage ? 1 : k === o.stage ? officeFill(o) : 0;
    if (full > 0) {
      const fw = Math.max(3, Math.round(cw * full));
      const newest = k === o.stage - 1 && flash > 0;
      R(c, cx, cy, fw, ch, newest ? '#fff3c4' : k < o.stage ? '#eaa52a' : '#d98a1c');
      R(c, cx, cy, fw, 3, newest ? '#ffffff' : '#ffd977');
      R(c, cx, cy + ch - 3, fw, 3, k < o.stage ? '#a8651a' : '#8a4f14');
      // the edge of the cell being filled breathes, so the bar is seen to be ALIVE
      if (k === o.stage && full < 1 && Math.floor(t * 2) % 2 === 0) R(c, cx + fw - 2, cy, 2, ch, '#fff3c4');
    }
    text7(c, String(k + 1), cx + cw - 3, cy + ch - 9, full >= 1 ? '#8a4f14' : '#8f80a0', 1, 'right');
  }
};
export type PlateWordsShown = { sentence: string; bar: string; next: string; top: boolean };
/**
 * THE PLATE in the box b (x, y, w; its height is PLATE_FULL or PLATE_COMPACT). `bare`: rows of words in place of the
 * bar (a warm-up round on another place, whose painting is not today's: nothing is filled against it).
 */
export const paintPlate = (c: Ctx, b: { x: number; y: number; w: number }, words: PlateWordsShown, o: Office, t: number, look: { compact: boolean; bare?: string[] | undefined; flash?: number }) => {
  const h = look.compact ? PLATE_COMPACT : PLATE_FULL;
  const { x, y, w } = b;
  // its shadow on the picture, the paper, the air-mail edges top and bottom
  R(c, x + 2, y + 2, w, h, 'rgba(10,8,14,0.55)');
  R(c, x, y, w, h, PAL.paper);
  airmail(c, x, y, w, 3);
  airmail(c, x, y + h - 3, w, 3);
  R(c, x, y, 1, h, PAL.paperShade);
  R(c, x + w - 1, y, 1, h, PAL.paperShade);
  text7(c, words.sentence, x + w / 2, y + 6, PAL.line, 2, 'center');
  const by = y + 23;
  if (look.bare) {
    look.bare.slice(0, 2).forEach((row, i) => text7(c, row, x + w / 2, by + 2 + i * 18, i === 0 ? PAL.red : PAL.line, 2, 'center'));
    return;
  }
  const flock = look.compact ? BIRD_W * 3 + 8 : 0;
  const bx = x + 6, bw = w - 12 - flock;
  paintBigBar(c, bx, by, bw, PLATE_BAR, o, t, look.flash ?? 0);
  const edge = 'rgba(20,16,28,0.92)';
  if (look.compact) {
    // one row on the bar: the count, large (two edged rows on one bar ran into each other; what comes next is said by the ticker at the foot)
    const size = width7(words.bar, 3) <= bw - 12 ? 3 : 2;
    text7Edged(c, words.bar, bx + bw / 2, by + (PLATE_BAR - 7 * size) / 2, '#ffffff', edge, size, 'center');
    paintFlock(c, x + w - 6, y + h - 4, flock - 4, o, t, true);
    return;
  }
  const big = width7(words.bar, 3) <= bw - 12 ? 3 : 2;
  text7Edged(c, words.bar, bx + bw / 2, by + (PLATE_BAR - 7 * big) / 2, '#ffffff', edge, big, 'center');
  text7(c, words.next, x + 8, y + 61, words.top ? PAL.goldDark : PAL.red, 2);
  paintFlock(c, x + w - 6, y + h - 3, w - 22 - width7(words.next, 2), o, t, true);
};

/* ---------- 4. THE PLACEHOLDER ---------- */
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

/* ---------- 5. THE WAKING, ANNOUNCED ---------- */
// When the day reaches a level the place says so in the MIDDLE of the picture: a festival banner across it (what
// wakes, the level and its name, whose letters woke it) while the new things of that level come alight in the scene,
// each with a short sparkle. It opens, holds WAKE_HOLD seconds and closes.

export const WAKE_OPEN = 0.18;
export const WAKE_HOLD = 1.4;
export const WAKE_CLOSE = 0.3;
export const WAKE_ALL = WAKE_OPEN + WAKE_HOLD + WAKE_CLOSE;
export const WAKE_H = 84;
/**
 * The banner, its middle at y, `u` seconds after it began (nothing outside 0 to WAKE_ALL). Three rows: `head` large
 * (THE CITY WAKES, or WHILE YOU WERE AWAY), `name` (LEVEL 3 · THE STOMPING SONG) and `who` (WOKEN BY YOU), each only
 * when it is not ''.
 */
export const paintWakeBanner = (c: Ctx, y: number, u: number, head: string, name: string, who: string) => {
  if (u < 0 || u > WAKE_ALL) return;
  const open = u < WAKE_OPEN ? u / WAKE_OPEN : u > WAKE_OPEN + WAKE_HOLD ? 1 - (u - WAKE_OPEN - WAKE_HOLD) / WAKE_CLOSE : 1;
  const h = Math.max(2, Math.round(WAKE_H * Math.max(0, open)));
  const top = Math.round(y - h / 2);
  R(c, 0, top + 3, 360, h, 'rgba(10,8,14,0.45)');
  R(c, 0, top, 360, h, '#a3261a');
  R(c, 0, top, 360, 3, GOLD);
  R(c, 0, top + h - 3, 360, 3, GOLD);
  R(c, 0, top + 4, 360, 1, '#e8582c');
  if (open < 0.85) return;
  c.globalAlpha = Math.min(1, (open - 0.85) / 0.15);
  const big = width7(head, 3) <= 344 ? 3 : 2;
  const flick = Math.floor(u * 8) % 2 === 0;
  const rows = [name, who].filter((row) => row);
  const block = 7 * big + rows.length * 18;
  let ty = Math.round(y - block / 2);
  text7Edged(c, head, 180, ty, flick ? '#ffffff' : GOLD, '#5a1410', big, 'center');
  ty += 7 * big + 5;
  for (const row of rows) {
    text7(c, row, 180, ty, row === who ? GOLD : '#fff3c4', 2, 'center');
    ty += 18;
  }
  // a few sparks fly off the banner's edges as it opens
  for (let q = 0; q < 10; q++) {
    const k = (u - WAKE_OPEN) * 1.4;
    if (k < 0 || k > 1) break;
    c.globalAlpha = 1 - k;
    const sx = 18 + q * 36;
    R(c, sx - 2, top - 4 - k * (18 + (q % 3) * 10), 4, 4, q % 2 ? GOLD : '#fff3c4');
    R(c, sx + 14, top + h + k * (14 + (q % 4) * 8), 4, 4, q % 2 ? '#fff3c4' : GOLD);
  }
  c.globalAlpha = 1;
};
/** a small four-pointed sparkle, `s` 0 to 1 (its size in its short life) */
const spark = (c: Ctx, x: number, y: number, s: number) => {
  const r = Math.round(1 + s * 4);
  R(c, x - 0.5, y - r, 1.5, r * 2 + 1, '#fff3c4');
  R(c, x - r, y - 0.5, r * 2 + 1, 1.5, '#fff3c4');
  R(c, x - 1, y - 1, 2.5, 2.5, '#ffffff');
  if (s > 0.5) {
    R(c, x - 2, y - 2, 1, 1, GOLD);
    R(c, x + 2, y + 2, 1, 1, GOLD);
    R(c, x + 2, y - 2, 1, 1, GOLD);
    R(c, x - 2, y + 2, 1, 1, GOLD);
  }
};
/**
 * SPARKLES ON WHAT A LEVEL ADDS, `u` seconds after the banner began: a short sparkle here and there inside each
 * rectangle (the level's ZONES of its scene), each at its own moment. Seeded by the rectangle, so it never flickers
 * from frame to frame.
 */
export const paintWakeSparkles = (c: Ctx, boxes: { x: number; y: number; w: number; h: number }[], u: number) => {
  if (u < 0 || u > WAKE_OPEN + WAKE_HOLD) return;
  let budget = 48;
  boxes.forEach((b, j) => {
    const n = Math.max(1, Math.min(8, Math.round((b.w * b.h) / 900)));
    for (let i = 0; i < n && budget > 0; i++, budget--) {
      const seed = Math.sin((j + 1) * 12.9898 + (i + 1) * 78.233) * 43758.5453;
      const f = seed - Math.floor(seed);
      const g = (seed * 7.13) % 1;
      const at = ((f + g) % 1) * (WAKE_HOLD - 0.4);
      const k = (u - at) / 0.45;
      if (k < 0 || k > 1) continue;
      spark(c, b.x + Math.abs(f) * b.w, b.y + Math.abs(g) * b.h, Math.sin(k * Math.PI));
    }
  });
};
