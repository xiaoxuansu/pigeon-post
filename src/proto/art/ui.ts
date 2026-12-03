// Interface: status slip, scroll banner, aim gauge, marks, delivery card.
// Everything that does not change every frame is baked once into a small
// offscreen canvas and blitted; only numbers and the gauge are drawn live.
import { PAL, R, VH, VW, canvasOf, hash } from './base';
import type { Ctx } from './base';

/* ---------- small tools ---------- */

const INK = PAL.ink;
const PAPER_HI = '#fdf6e2';
const PAPER_EDGE_LIT = '#eadcb8';
const PAPER_EDGE_DARK = '#cbb588';
const RULE = '#d6b891';

/** Paint a little picture from rows of letters; each letter is a colour, '.' is nothing. */
const bitmap = (c: Ctx, x: number, y: number, rows: string[], pal: Record<string, string>, scale = 1) => {
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      const col = pal[row[i] ?? '.'];
      if (col) R(c, x + i * scale, y + j * scale, scale, scale, col);
    }
  });
};

const ICON_PAL: Record<string, string> = {
  k: PAL.line, w: '#fffaf0', s: PAL.paperShade, t: '#c2a880', r: PAL.red, R: PAL.redDark, g: PAL.gold, d: PAL.goldDark,
  b: PAL.blue, l: '#a8d4ea', j: PAL.jade, o: '#f08a2c', n: PAL.wood,
};
const ENVELOPE = [
  'kkkkkkkkkkkkk',
  'kttwwwwwwwttk',
  'kwwttwwwttwwk',
  'kwwwwtttwwwwk',
  'kwwwwrrrwwwwk',
  'kwwwwrrrwwwwk',
  'kwwwwwwwwwwwk',
  'ksssssssssssk',
  'kkkkkkkkkkkkk',
];
const KITE = [
  '.....k.....',
  '....krk....',
  '...krkgk...',
  '..krrkggk..',
  '.krrrkgggk.',
  'krrrrkggggk',
  '.kgggkrrrk.',
  '..kggkrrk..',
  '...kgkrk...',
  '....kkk....',
  '.....k.....',
  '....j......',
  '.....r.....',
  '......j....',
];
const DROP = [
  '....k....',
  '...kbk...',
  '...kbk...',
  '..kblbk..',
  '..kbbbk..',
  '.kblbbbk.',
  '.kblbbbk.',
  '.kbbbbbk.',
  '.kbbbbbk.',
  '..kbbbk..',
  '...kkk...',
];
const HOURGLASS = [
  'kkkkkkkkk',
  'kdgggggdk',
  '.kwwwwwk.',
  '.kwgggwk.',
  '..kwgwk..',
  '...kgk...',
  '..kwgwk..',
  '.kwwgwwk.',
  '.kwgggwk.',
  'kdgggggdk',
  'kkkkkkkkk',
];

// Seal-script-like carving, one pattern per letterbox: one-pixel cream strokes cut into the red, nine pixels square.
const SEAL_MARKS = [
  ['111101111', '100000001', '101111101', '101000101', '101011101', '101000001', '101111111', '100000000', '111111111'],
  ['101010111', '101010100', '101010111', '101010001', '111010111', '000010000', '111111111', '100000001', '111111111'],
  ['111111111', '000010000', '111010111', '101010101', '101010101', '111010111', '000010000', '011111110', '000000000'],
  ['111011101', '101010101', '101110111', '100000000', '111111111', '000000001', '111101111', '100101001', '111101111'],
];

/* ---------- a body alphabet with lower case: caps 7 high, x-height 5, proportional ---------- */

const BODY: Record<string, string> = {
  A: '.###.|#...#|#...#|#####|#...#|#...#|#...#', B: '####.|#...#|#...#|####.|#...#|#...#|####.', C: '.###.|#...#|#....|#....|#....|#...#|.###.',
  D: '####.|#...#|#...#|#...#|#...#|#...#|####.', E: '####|#...|#...|###.|#...|#...|####', F: '####|#...|#...|###.|#...|#...|#...',
  G: '.###.|#...#|#....|#.###|#...#|#...#|.###.', H: '#...#|#...#|#...#|#####|#...#|#...#|#...#', I: '###|.#.|.#.|.#.|.#.|.#.|###',
  J: '..##|...#|...#|...#|...#|#..#|.##.', K: '#...#|#..#.|#.#..|##...|#.#..|#..#.|#...#', L: '#...|#...|#...|#...|#...|#...|####',
  M: '#...#|##.##|#.#.#|#.#.#|#...#|#...#|#...#', N: '#...#|##..#|##..#|#.#.#|#..##|#..##|#...#', O: '.###.|#...#|#...#|#...#|#...#|#...#|.###.',
  P: '####.|#...#|#...#|####.|#....|#....|#....', Q: '.###.|#...#|#...#|#...#|#.#.#|#..#.|.##.#|....#', R: '####.|#...#|#...#|####.|#.#..|#..#.|#...#',
  S: '.###.|#...#|#....|.###.|....#|#...#|.###.', T: '#####|..#..|..#..|..#..|..#..|..#..|..#..', U: '#...#|#...#|#...#|#...#|#...#|#...#|.###.',
  V: '#...#|#...#|#...#|#...#|.#.#.|.#.#.|..#..', W: '#...#|#...#|#...#|#.#.#|#.#.#|##.##|#...#', X: '#...#|#...#|.#.#.|..#..|.#.#.|#...#|#...#',
  Y: '#...#|#...#|.#.#.|..#..|..#..|..#..|..#..', Z: '#####|....#|...#.|..#..|.#...|#....|#####',
  a: '....|....|.##.|...#|.###|#..#|.###', b: '#...|#...|###.|#..#|#..#|#..#|###.', c: '....|....|.###|#...|#...|#...|.###',
  d: '...#|...#|.###|#..#|#..#|#..#|.###', e: '....|....|.##.|#..#|####|#...|.###', f: '.##|#..|###|#..|#..|#..|#..',
  g: '....|....|.###|#..#|#..#|#..#|.###|...#|.##.', h: '#...|#...|###.|#..#|#..#|#..#|#..#', i: '#|.|#|#|#|#|#',
  j: '.#|..|.#|.#|.#|.#|.#|.#|#.', k: '#...|#...|#..#|#.#.|##..|#.#.|#..#', l: '#|#|#|#|#|#|#',
  m: '.....|.....|####.|#.#.#|#.#.#|#.#.#|#.#.#', n: '....|....|###.|#..#|#..#|#..#|#..#', o: '....|....|.##.|#..#|#..#|#..#|.##.',
  p: '....|....|###.|#..#|#..#|#..#|###.|#...|#...', q: '....|....|.###|#..#|#..#|#..#|.###|...#|...#', r: '...|...|#.#|##.|#..|#..|#..',
  s: '....|....|.###|#...|.##.|...#|###.', t: '.#.|.#.|###|.#.|.#.|.#.|..#', u: '....|....|#..#|#..#|#..#|#..#|.###',
  v: '.....|.....|#...#|#...#|.#.#.|.#.#.|..#..', w: '.....|.....|#...#|#.#.#|#.#.#|#.#.#|.#.#.', x: '....|....|#..#|#..#|.##.|#..#|#..#',
  y: '....|....|#..#|#..#|#..#|#..#|.###|...#|.##.', z: '....|....|####|...#|.##.|#...|####',
  '0': '.##.|#..#|#..#|#..#|#..#|#..#|.##.', '1': '.#.|##.|.#.|.#.|.#.|.#.|###', '2': '.##.|#..#|...#|..#.|.#..|#...|####',
  '3': '###.|...#|...#|.##.|...#|...#|###.', '4': '...#|..##|.#.#|#..#|####|...#|...#', '5': '####|#...|###.|...#|...#|#..#|.##.',
  '6': '.##.|#...|#...|###.|#..#|#..#|.##.', '7': '####|...#|..#.|..#.|.#..|.#..|.#..', '8': '.##.|#..#|#..#|.##.|#..#|#..#|.##.',
  '9': '.##.|#..#|#..#|.###|...#|...#|.##.',
  '.': '.|.|.|.|.|.|#', ',': '..|..|..|..|..|.#|.#|#.', "'": '#|#|.|.|.|.|.', '"': '#.#|#.#|...|...|...|...|...', ':': '.|.|#|.|.|.|#',
  '-': '...|...|...|...|###|...|...', '—': '.....|.....|.....|.....|#####|.....|.....', '!': '#|#|#|#|#|.|#', '?': '.##.|#..#|...#|..#.|.#..|....|.#..',
  '·': '.|.|.|#|.|.|.', '%': '#..#|...#|..#.|..#.|.#..|#...|#..#', '+': '...|...|.#.|###|.#.|...|...',
  '←': '..#..|.#...|#####|.#...|..#..|.....|.....', '→': '..#..|...#.|#####|...#.|..#..|.....|.....', '(': '.#|#.|#.|#.|#.|#.|.#', ')': '#.|.#|.#|.#|.#|.#|#.', '/': '..#|..#|.#.|.#.|.#.|#..|#..',
};
const bodyRows = new Map<string, string[]>();
const bodyGlyph = (ch: string): string[] | null => {
  const src = BODY[ch];
  if (!src) return null;
  let rows = bodyRows.get(ch);
  if (!rows) {
    rows = src.split('|');
    bodyRows.set(ch, rows);
  }
  return rows;
};
/** Width in pixels of a line set in the body alphabet. */
export const bodyWidth = (str: string, scale = 1): number => {
  let w = 0;
  for (const ch of str) w += (bodyGlyph(ch)?.[0]?.length ?? 2) + 1;
  return Math.max(0, w - 1) * scale;
};
/** Set a line in the body alphabet; y is the top of the capitals, the baseline is 6 px lower (times scale). */
export const bodyText = (c: Ctx, str: string, x: number, y: number, col: string, align: 'left' | 'center' | 'right' = 'left', scale = 1) => {
  let ox = Math.round(align === 'left' ? x : align === 'center' ? x - bodyWidth(str, scale) / 2 : x - bodyWidth(str, scale));
  c.fillStyle = col;
  for (const ch of str) {
    const rows = bodyGlyph(ch);
    if (!rows) {
      ox += 3 * scale;
      continue;
    }
    for (let j = 0; j < rows.length; j++) {
      const row = rows[j] ?? '';
      // neighbouring pixels of a row go down as one rectangle
      for (let i = 0; i < row.length; i++) {
        if (row[i] !== '#') continue;
        let n = 1;
        while (row[i + n] === '#') n++;
        c.fillRect(ox + i * scale, y + j * scale, n * scale, scale);
        i += n - 1;
      }
    }
    ox += ((rows[0]?.length ?? 2) + 1) * scale;
  }
};

/** A random walk between 0 and max with steps of one: the profile of a torn edge. */
const tornEdge = (n: number, seed: number, max: number, calm: number): number[] => {
  const out: number[] = [];
  let v = Math.floor(hash(seed, 99) * (max + 1));
  for (let i = 0; i < n; i++) {
    if (hash(i, seed) > calm) v += hash(i, seed + 1) > 0.5 ? 1 : -1;
    v = Math.max(0, Math.min(max, v));
    out.push(max === 0 ? 0 : v);
  }
  return out;
};

/**
 * A sheet of aged paper with torn edges, an ink outline that follows the
 * tear, shaded rim, fibres and a drop shadow. The paper's box starts at
 * (PAD, PAD) inside the returned canvas.
 */
const PAD = 2;
const paperSheet = (w: number, h: number, seed: number, maxTB: number, maxLR: number, calm = 0.6): HTMLCanvasElement => {
  const [cv, c] = canvasOf(w + PAD * 2 + 2, h + PAD * 2 + 3);
  const top = tornEdge(w, seed + 1, maxTB, calm);
  const bot = tornEdge(w, seed + 2, maxTB, calm);
  const left = tornEdge(h, seed + 3, maxLR, calm);
  const right = tornEdge(h, seed + 4, maxLR, calm);
  const inside = (i: number, j: number) => {
    if (i < 0 || j < 0 || i >= w || j >= h) return false;
    if ((i === 0 || i === w - 1) && (j === 0 || j === h - 1)) return false;
    return i >= (left[j] ?? 0) && i < w - (right[j] ?? 0) && j >= (top[i] ?? 0) && j < h - (bot[i] ?? 0);
  };
  R(c, PAD + 2, PAD + 3, w, h, 'rgba(20,14,26,0.4)');
  R(c, PAD + 1, PAD + h + 1, w, 1, 'rgba(20,14,26,0.55)'); // a hard line of shadow right under the sheet
  const band = 5;
  if (w > band * 2 && h > band * 2) R(c, PAD + band, PAD + band, w - band * 2, h - band * 2, PAL.paper);
  for (let j = -1; j <= h; j++) {
    for (let i = -1; i <= w; i++) {
      if (i >= band && i < w - band && j >= band && j < h - band) {
        i = w - band - 1; // skip the interior in one stride
        continue;
      }
      if (!inside(i, j)) {
        if (inside(i - 1, j) || inside(i + 1, j) || inside(i, j - 1) || inside(i, j + 1)) R(c, PAD + i, PAD + j, 1, 1, INK);
        else if (i >= 0 && j >= 0 && i < w && j < h) c.clearRect(PAD + i, PAD + j, 1, 1);
        continue;
      }
      const dl = i - (left[j] ?? 0);
      const dr = w - 1 - (right[j] ?? 0) - i;
      const dt = j - (top[i] ?? 0);
      const db = h - 1 - (bot[i] ?? 0) - j;
      const d = Math.min(dl, dr, dt, db);
      const lowSide = Math.min(dr, db) <= Math.min(dl, dt);
      let col = PAL.paper;
      if (d === 0) col = lowSide ? PAPER_EDGE_DARK : PAPER_HI;
      else if (d === 1) col = lowSide ? ((i + j) & 1 ? PAL.paperShade : PAPER_EDGE_DARK) : (i + j) & 1 ? PAPER_EDGE_LIT : PAL.paper;
      else if (d === 2) col = (i + j) & 1 ? (lowSide ? PAL.paperShade : PAPER_EDGE_LIT) : PAL.paper;
      else if (d === 3 && hash(i, j + seed) > 0.55) col = PAPER_EDGE_LIT;
      R(c, PAD + i, PAD + j, 1, 1, col);
    }
  }
  // fibres and foxing
  const n = Math.round((w * h) / 70);
  for (let k = 0; k < n; k++) {
    const i = band + Math.floor(hash(k, seed + 7) * (w - band * 2));
    const j = band + Math.floor(hash(k, seed + 8) * (h - band * 2));
    const kind = hash(k, seed + 9);
    if (kind > 0.8) R(c, PAD + i, PAD + j, 2, 1, PAPER_EDGE_LIT);
    else if (kind > 0.45) R(c, PAD + i, PAD + j, 1, 1, '#efe3c6');
    else R(c, PAD + i, PAD + j, 1, 1, PAPER_HI);
  }
  return cv;
};

const cache = new Map<string, HTMLCanvasElement>();
const baked = (key: string, make: () => HTMLCanvasElement): HTMLCanvasElement => {
  let cv = cache.get(key);
  if (!cv) {
    if (cache.size > 40) cache.clear();
    cv = make();
    cache.set(key, cv);
  }
  return cv;
};

/* ---------- seals ---------- */

/**
 * A 13 x 13 seal slot. Fed: a red block with a one-pixel paper line inside its border and a
 * carved pattern of its own, the ink worn off in a few places. Not fed: a dark recess with a pale rim.
 */
const seal = (c: Ctx, x: number, y: number, on: boolean, n: number) => {
  if (on) {
    R(c, x + 1, y, 11, 13, PAL.redDark);
    R(c, x, y + 1, 13, 11, PAL.redDark);
    R(c, x + 1, y + 1, 11, 11, PAL.red);
    R(c, x + 1, y, 11, 1, PAL.redLight);
    R(c, x, y + 1, 1, 10, PAL.redLight);
    // the paper line inside the border, broken at the corners
    R(c, x + 2, y + 1, 9, 1, '#fff3d6');
    R(c, x + 2, y + 11, 9, 1, '#f0dcb8');
    R(c, x + 1, y + 2, 1, 9, '#fff3d6');
    R(c, x + 11, y + 2, 1, 9, '#f0dcb8');
    bitmap(c, x + 2, y + 2, SEAL_MARKS[n % SEAL_MARKS.length] ?? [], { '1': '#fff3d6', '0': PAL.red });
    // the stone did not print evenly: a few strokes are lost, and the border is nicked
    for (let k = 0; k < 3; k++) R(c, x + 3 + Math.floor(hash(n, 6 + k) * 7), y + 3 + Math.floor(hash(n, 9 + k) * 7), 1, 1, PAL.red);
    R(c, x + 2 + Math.floor(hash(n, 13) * 8), y + 11, 2, 1, PAL.red);
    R(c, x + 12, y + 3 + Math.floor(hash(n, 14) * 6), 1, 2, PAL.paper);
  } else {
    R(c, x + 1, y, 11, 13, INK);
    R(c, x, y + 1, 13, 11, INK);
    // the pale rim of the recess, as on the locked sheet
    R(c, x + 2, y + 1, 9, 11, '#cdbf9f');
    R(c, x + 1, y + 2, 11, 9, '#cdbf9f');
    R(c, x + 2, y + 1, 9, 1, '#a8987a');
    R(c, x + 1, y + 2, 1, 9, '#a8987a');
    R(c, x + 2, y + 2, 9, 9, '#241c2c');
    R(c, x + 2, y + 2, 9, 2, '#16101c'); // the recess is deepest under its upper lip
    R(c, x + 2, y + 2, 2, 9, '#16101c');
    R(c, x + 4, y + 10, 7, 1, '#3a2e42');
    R(c, x + 10, y + 4, 1, 7, '#3a2e42');
  }
};

/* ---------- status slip ---------- */

export type SealPress = { left: boolean; right: boolean; jump: boolean };
export type Hud = { fed: boolean[]; throws: number; soaked: number; seconds: number; kite: boolean; hasKite: boolean; steamOn: boolean; title: string; touch?: SealPress };

const bakeSlip = (fed: boolean[], kite: boolean): HTMLCanvasElement => {
  const label = kite ? 'KITE' : 'LETTER';
  const w = 23 + fed.length * 15 + 3 + bodyWidth(label) + 7;
  const h = 21;
  const cv = paperSheet(w, h, 77, 2, 2, 0.55);
  const c = cv.getContext('2d');
  if (!c) return cv;
  const x = PAD;
  const y = PAD;
  if (kite) bitmap(c, x + 6, y + 4, KITE, ICON_PAL);
  else bitmap(c, x + 5, y + 6, ENVELOPE, ICON_PAL);
  fed.forEach((on, i) => seal(c, x + 23 + i * 15, y + 4, on, i));
  const lx = x + 23 + fed.length * 15 + 3;
  bodyText(c, label, lx, y + 6, INK);
  R(c, lx, y + 15, bodyWidth(label), 1, PAL.red);
  return cv;
};

// the tally slip on the right: the same torn paper and height as the letter slip,
// throws beside a letter, time beside an hourglass; ink pictures, seal-red figures
const TAG_W = 96;
const bakeTag = (): HTMLCanvasElement => {
  const cv = paperSheet(TAG_W, 21, 31, 2, 2, 0.55);
  const c = cv.getContext('2d');
  if (!c) return cv;
  bitmap(c, PAD + 6, PAD + 6, ENVELOPE, ICON_PAL);
  bitmap(c, PAD + 49, PAD + 5, HOURGLASS, ICON_PAL);
  // a dotted fold between the two tallies, and a red rule under each figure
  for (let j = 4; j < 17; j += 3) R(c, PAD + 43, PAD + j, 1, 2, PAPER_EDGE_DARK);
  R(c, PAD + 23, PAD + 15, 16, 1, PAL.red);
  R(c, PAD + 62, PAD + 15, 28, 1, PAL.red);
  return cv;
};

/** The room's name on a hanging signboard: red lacquer, a gold line inside the edge, gold lettering. */
const bakeTitle = (title: string): HTMLCanvasElement => {
  const w = bodyWidth(title) + 30;
  const h = 17;
  const [cv, c] = canvasOf(w + 4, h + 8);
  const x = 1;
  const y = 4;
  // two hanger loops
  for (const hx of [x + 12, x + w - 16]) {
    R(c, hx, 0, 5, 6, INK);
    R(c, hx + 1, 0, 3, 5, PAL.gold);
    R(c, hx + 2, 0, 1, 4, INK);
    R(c, hx + 1, 4, 3, 1, PAL.goldDark);
  }
  // a hard shadow, and one pale pixel all round so the board parts from dark roofs
  R(c, x + 2, y + h + 1, w - 1, 2, 'rgba(20,14,26,0.5)');
  slab(c, x - 1, y - 1, w + 2, h + 2, '#f6e2a8', 2);
  slab(c, x, y, w, h, INK, 2);
  // lacquer in three bands
  slab(c, x + 1, y + 1, w - 2, h - 2, PAL.red, 1);
  R(c, x + 2, y + 1, w - 4, 2, PAL.redLight);
  R(c, x + 2, y + h - 4, w - 4, 3, PAL.redDark);
  // the gold line inside the edge, its corners notched
  R(c, x + 4, y + 3, w - 8, 1, PAL.gold);
  R(c, x + 4, y + h - 4, w - 8, 1, PAL.goldDark);
  R(c, x + 3, y + 4, 1, h - 8, PAL.gold);
  R(c, x + w - 4, y + 4, 1, h - 8, PAL.goldDark);
  // a gold stud at each end
  for (const ex of [x + 7, x + w - 10]) {
    R(c, ex, y + 7, 3, 3, PAL.goldDark);
    R(c, ex, y + 7, 2, 2, '#ffe9a8');
  }
  bodyText(c, title, x + Math.round(w / 2), y + 6, '#4a120c', 'center');
  bodyText(c, title, x + Math.round(w / 2), y + 5, '#ffe08a', 'center');
  return cv;
};

// The page may ask for the thumb buttons with <html data-touch-ui="left jump"> (the value lists
// what is held down). The attribute is read once and then only when it changes, never per frame.
let asked: string | undefined;
let askedWatched = false;
const watchAsked = () => {
  askedWatched = true;
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const read = () => {
    asked = root.dataset['touchUi'];
    askedPress.left = !!asked && asked.includes('left');
    askedPress.right = !!asked && asked.includes('right');
    askedPress.jump = !!asked && asked.includes('jump');
  };
  read();
  if (typeof MutationObserver !== 'undefined') new MutationObserver(read).observe(root, { attributes: true, attributeFilter: ['data-touch-ui'] });
};
const askedPress: SealPress = { left: false, right: false, jump: false };

let slipCv: HTMLCanvasElement | null = null;
let slipKey = -1;
let titleCv: HTMLCanvasElement | null = null;
let titleOf = '';
let clock = '';
let clockSec = -1;

export const paintHud = (c: Ctx, h: Hud) => {
  // the slip is re-baked only when a seal or the letter changes; the key is a plain number
  let key = h.kite ? 1 : 0;
  for (let i = 0; i < h.fed.length; i++) key = key * 2 + (h.fed[i] ? 1 : 0);
  key = key * 8 + h.fed.length;
  if (!slipCv || key !== slipKey) {
    slipCv = bakeSlip(h.fed, h.kite);
    slipKey = key;
  }
  c.drawImage(slipCv, 5 - PAD, 5 - PAD);
  const tag = baked('tag', bakeTag);
  const tx = VW - 5 - TAG_W;
  c.drawImage(tag, tx - PAD, 5 - PAD);
  bodyText(c, String(h.throws), tx + 23, 11, PAL.redDark);
  const sec = Math.floor(h.seconds);
  if (sec !== clockSec) {
    clockSec = sec;
    clock = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  }
  bodyText(c, clock, tx + 62, 11, PAL.redDark);
  if (!titleCv || titleOf !== h.title) {
    titleCv = bakeTitle(h.title);
    titleOf = h.title;
  }
  c.drawImage(titleCv, Math.round(VW / 2 - titleCv.width / 2), 0);
  // carved seal buttons: when the game passes their state, or when the page asks for them
  if (!askedWatched) watchAsked();
  if (h.touch) paintSealButtons(c, h.touch);
  else if (asked !== undefined) paintSealButtons(c, askedPress);
};

/* ---------- carved seal buttons for thumbs ---------- */

/** Where the three buttons sit, in game pixels: use the same boxes to hit-test touches. */
export const SEAL_BUTTONS = {
  left: { x: 8, y: VH - 46, w: 42, h: 42 },
  right: { x: 56, y: VH - 46, w: 42, h: 42 },
  jump: { x: VW - 56, y: VH - 52, w: 48, h: 48 },
};

const STONE = '#a8642c';
const STONE_LIT = '#d08a44';
const STONE_DARK = '#7c4418';
const LIP = '#6a2012';
const LIP_DARK = '#481408';
const FACE = '#c8371b';
const FACE_LIT = '#f0703a';
const FACE_CUT = '#a02a14';

/** A rectangle with its corners stepped off. */
const slab = (c: Ctx, x: number, y: number, w: number, h: number, col: string, r = 2) => {
  for (let i = 0; i < r; i++) R(c, x + r - i, y + i, w - (r - i) * 2, h - i * 2, col);
  R(c, x, y + r, w, h - r * 2, col);
};
const disc = (c: Ctx, cx: number, cy: number, r: number, col: string) => {
  for (let dy = -r; dy <= r; dy++) {
    const hw = Math.floor(Math.sqrt(r * r - dy * dy) + 0.4);
    R(c, cx - hw, cy + dy, hw * 2 + 1, 1, col);
  }
};

const ARROW = [
  '.......kk.........',
  '......kgk.........',
  '.....kggk.........',
  '....kgggkkkkkkkkk.',
  '...kgggghhhhhhhhk.',
  '..kgggggggggggggk.',
  '.kggggggggggggggk.',
  '..kdddddggggggggk.',
  '...kddddddddddddk.',
  '....kdddkkkkkkkkk.',
  '.....kddk.........',
  '......kdk.........',
  '.......kk.........',
];
const RUNNER = [
  '..........kkk....',
  '.........kgggk...',
  '.........kgggk.kk',
  '.........kgggkkgk',
  '....kkkk..kkkkggk',
  '...kggggkkggggkk.',
  '..kggkkgggggkk...',
  '.kggk.kggggk.....',
  '.kkk..kggggk.....',
  '.....kgggggk.....',
  '....kggggggkk....',
  '...kgggkkgggk....',
  '.kkgggk..kgggk...',
  'kggggk....kggk...',
  'kgggk.....kggk...',
  '.kkk......kgggk..',
  '...........kkkk..',
];
const GLYPH_PAL: Record<string, string> = { k: '#5a1c10', g: PAL.gold, h: '#ffe9a8', d: PAL.goldDark };

/** One square button, 42 x 42: stone body on a darker lip, a red face cut with seal lines, a gold arrow. */
const bakeSquareSeal = (dir: 1 | -1, down: boolean): HTMLCanvasElement => {
  const [cv, c] = canvasOf(42, 42);
  const o = down ? 2 : 0; // pressed: the body sinks into its lip
  slab(c, 0, o, 42, 42 - o, PAL.ink, 3);
  slab(c, 1, 5, 40, 36, LIP, 3);
  R(c, 4, 39, 34, 1, LIP_DARK);
  R(c, 1, 34, 40, 1, LIP_DARK);
  const y = 1 + o;
  slab(c, 1, y, 40, 36, STONE, 3);
  R(c, 4, y, 34, 1, STONE_LIT);
  R(c, 1, y + 3, 1, 29, STONE_LIT);
  R(c, 4, y + 35, 34, 1, STONE_DARK);
  R(c, 40, y + 3, 1, 30, STONE_DARK);
  // chips and cracks in the stone
  R(c, 28, y + 1, 1, 2, STONE_DARK);
  R(c, 29, y + 2, 1, 2, STONE_DARK);
  R(c, 2, y + 22, 2, 1, STONE_DARK);
  R(c, 12, y + 34, 1, 2, STONE_DARK);
  R(c, 37, y + 12, 2, 1, STONE_LIT);
  // the carved face
  slab(c, 4, y + 3, 34, 30, FACE_CUT, 2);
  slab(c, 5, y + 4, 32, 28, FACE, 2);
  R(c, 6, y + 4, 30, 1, FACE_LIT);
  R(c, 5, y + 6, 1, 24, FACE_LIT);
  // inner border line
  R(c, 8, y + 7, 26, 1, FACE_LIT);
  R(c, 8, y + 28, 26, 1, FACE_LIT);
  R(c, 8, y + 7, 1, 22, FACE_LIT);
  R(c, 33, y + 7, 1, 22, FACE_LIT);
  // seal-script strokes in the corners, cut shallow
  const cuts: [number, number, number, number][] = [
    [11, 10, 8, 2], [11, 10, 2, 6], [15, 14, 4, 2], [23, 10, 8, 2], [29, 10, 2, 6], [23, 14, 4, 2],
    [11, 25, 8, 2], [11, 21, 2, 6], [15, 21, 4, 2], [23, 25, 8, 2], [29, 21, 2, 6], [23, 21, 4, 2],
  ];
  for (const [cx, cy, w, h] of cuts) {
    R(c, cx, y + cy, w, h, FACE_CUT);
    R(c, cx, y + cy + h, w, 1, '#d8482a');
  }
  // the arrow
  ARROW.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      const col = GLYPH_PAL[row[i] ?? '.'];
      if (col) R(c, dir < 0 ? 11 + i : 30 - i, y + 12 + j, 1, 1, col);
    }
  });
  return cv;
};

/** The round jump seal, 48 across. */
const bakeRoundSeal = (down: boolean): HTMLCanvasElement => {
  const [cv, c] = canvasOf(48, 48);
  const o = down ? 2 : 0;
  disc(c, 23, 21 + o, 21, PAL.ink);
  disc(c, 23, 26, 21, PAL.ink);
  R(c, 2, 21 + o, 43, 6 - o, PAL.ink);
  disc(c, 23, 26, 20, LIP);
  R(c, 3, 21, 41, 6, LIP);
  for (let dx = -14; dx <= 14; dx += 2) R(c, 23 + dx, 26 + Math.floor(Math.sqrt(400 - dx * dx)) - 1, 1, 1, LIP_DARK);
  const cy = 21 + o;
  disc(c, 23, cy, 20, STONE);
  for (let dx = -12; dx <= 12; dx++) R(c, 23 + dx, cy - Math.floor(Math.sqrt(400 - dx * dx)), 1, 1, STONE_LIT);
  for (let dx = -12; dx <= 12; dx++) R(c, 23 + dx, cy + Math.floor(Math.sqrt(400 - dx * dx)), 1, 1, STONE_DARK);
  R(c, 36, cy - 14, 2, 1, STONE_DARK);
  R(c, 8, cy + 12, 1, 2, STONE_DARK);
  disc(c, 23, cy, 17, FACE_CUT);
  disc(c, 23, cy, 16, FACE);
  disc(c, 23, cy, 13, FACE_LIT);
  disc(c, 23, cy, 12, FACE);
  for (let dx = -9; dx <= 9; dx++) R(c, 23 + dx, cy - Math.floor(Math.sqrt(256 - dx * dx)), 1, 1, FACE_LIT);
  bitmap(c, 15, cy - 9, RUNNER, GLYPH_PAL);
  return cv;
};

/** The three thumb buttons of the locked sheet; a held button sinks two pixels into its lip. */
export const paintSealButtons = (c: Ctx, p: SealPress) => {
  const l = SEAL_BUTTONS.left;
  const r = SEAL_BUTTONS.right;
  const j = SEAL_BUTTONS.jump;
  c.drawImage(baked(`sq-1${p.left}`, () => bakeSquareSeal(-1, p.left)), l.x, l.y);
  c.drawImage(baked(`sq1${p.right}`, () => bakeSquareSeal(1, p.right)), r.x, r.y);
  c.drawImage(baked(`rd${p.jump}`, () => bakeRoundSeal(p.jump)), j.x, j.y);
};

/* ---------- message banner: a small hanging scroll ---------- */

/** A turned wooden rod with gold bands and knobbed ends. */
const rod = (c: Ctx, x: number, y: number, w: number) => {
  R(c, x + 4, y - 1, w - 8, 8, INK);
  R(c, x + 4, y, w - 8, 1, '#a8703e');
  R(c, x + 4, y + 1, w - 8, 2, PAL.wood);
  R(c, x + 4, y + 3, w - 8, 2, PAL.woodDark);
  R(c, x + 4, y + 5, w - 8, 1, '#3a2012');
  for (const [kx, dir] of [[x, 1], [x + w - 4, -1]] as const) {
    // knob: neck, bead, tip
    R(c, kx, y, 4, 6, INK);
    R(c, kx + (dir > 0 ? -1 : 2), y + 1, 3, 4, INK);
    R(c, kx + (dir > 0 ? 1 : 0), y + 1, 3, 4, PAL.woodDark);
    R(c, kx + (dir > 0 ? 1 : 0), y + 1, 3, 1, PAL.wood);
    R(c, kx + (dir > 0 ? 0 : 3), y + 2, 1, 2, '#3a2012');
    // gold band where the rod meets the paper
    const bx = dir > 0 ? x + 6 : x + w - 9;
    R(c, bx, y, 3, 6, PAL.goldDark);
    R(c, bx, y, 3, 1, '#ffe08a');
    R(c, bx, y + 1, 3, 2, PAL.gold);
    const bx2 = dir > 0 ? x + 11 : x + w - 12;
    R(c, bx2, y, 1, 6, PAL.goldDark);
    R(c, bx2, y, 1, 2, PAL.gold);
  }
};

const bakeScroll = (lines: string[], scale: number): HTMLCanvasElement => {
  const lh = 10 * scale;
  const pw = Math.max(...lines.map((l) => bodyWidth(l, scale))) + 34;
  const ph = lines.length * lh + 7;
  const W = pw + 12;
  const px = 6;
  const py = 7;
  const [cv, c] = canvasOf(W + 4, py + ph + 10);
  // a hard shadow, two pixels down: the scroll hangs in front of the roofs
  R(c, 3, py + ph + 6, W - 4, 2, 'rgba(20,14,26,0.5)');
  R(c, W - 1, py + 2, 2, ph + 4, 'rgba(20,14,26,0.3)');
  c.drawImage(paperSheet(pw, ph, 5 + lines.length, 0, 1, 0.8), px - PAD, py - PAD);
  // silk mounting: a faded strip top and bottom, the rods' shadow on the paper
  R(c, px + 1, py + 1, pw - 2, 2, '#d9c08e');
  R(c, px + 1, py + 3, pw - 2, 1, '#b9975c');
  R(c, px + 1, py + ph - 3, pw - 2, 2, '#d9c08e');
  R(c, px + 1, py + ph - 4, pw - 2, 1, '#b9975c');
  for (let i = px + 3; i < px + pw - 3; i += 4) {
    R(c, i, py + 2, 2, 1, '#b9975c');
    R(c, i, py + ph - 3, 2, 1, '#b9975c');
  }
  R(c, px + 1, py + 1, pw - 2, 1, 'rgba(26,20,32,0.35)');
  lines.forEach((l, i) => bodyText(c, l, px + Math.round((pw - 10) / 2), py + 6 + i * lh, INK, 'center', scale));
  // the writer's seal: seven pixels square, a carved frame and a dot
  const sx = px + pw - 12;
  const sy = py + ph - 12;
  R(c, sx, sy, 7, 7, PAL.red);
  R(c, sx, sy + 6, 7, 1, PAL.redDark);
  R(c, sx + 6, sy, 1, 7, PAL.redDark);
  R(c, sx + 1, sy + 1, 5, 1, PAL.paper);
  R(c, sx + 1, sy + 5, 5, 1, PAL.paper);
  R(c, sx + 1, sy + 1, 1, 5, PAL.paper);
  R(c, sx + 5, sy + 1, 1, 5, PAL.paper);
  R(c, sx + 3, sy + 3, 1, 1, PAL.paper);
  rod(c, 0, py - 6, W);
  rod(c, 0, py + ph - 1, W);
  return cv;
};

// On a narrow screen (a phone held upright shows the 640 px picture at about 0.6x) the scroll is
// written at double size. The canvas width is measured once and again only when the window changes.
let bigType: boolean | null = null;
const wantsBigType = (c: Ctx): boolean => {
  if (bigType === null) {
    const measure = () => {
      const w = c.canvas.clientWidth;
      bigType = w > 0 && w < 520;
    };
    measure();
    if (typeof window !== 'undefined') window.addEventListener('resize', measure);
  }
  return bigType ?? false;
};

/**
 * The message scroll: one thin line hung directly under the name board, clear of the lanes the
 * letters and the kite fly in; a long message breaks into two lines instead of shrinking.
 */
export const paintToast = (c: Ctx, msg: string, k: number) => {
  const scale = wantsBigType(c) ? 2 : 1;
  const cv = baked(`toast|${scale}|${msg}`, () => bakeScroll(wrap(msg, scale === 2 ? 270 : 300), scale));
  const x = Math.round(VW / 2 - cv.width / 2) + 2;
  const a = Math.min(1, k * 6);
  const y = Math.round(21 - (1 - a) * 10);
  c.globalAlpha = a;
  c.drawImage(cv, x, y);
  c.globalAlpha = 1;
};

/** Break a message into lines no wider than maxPx (measured at scale 1). */
const wrap = (s: string, maxPx: number): string[] => {
  const out: string[] = [];
  let line = '';
  for (const word of s.split(' ')) {
    const next = line ? line + ' ' + word : word;
    if (line && bodyWidth(next) > maxPx) {
      out.push(line);
      line = word;
    } else line = next;
  }
  if (line) out.push(line);
  return out;
};

/* ---------- result marks ---------- */

/** A verdict, pressed on like a small red seal. */
export const paintMark = (c: Ctx, X: number, Y: number, label: string, alpha: number) => {
  c.globalAlpha = alpha;
  const up = label.toUpperCase();
  const w = bodyWidth(up) + 12;
  const x = Math.round(X - w / 2);
  const y = Math.round(Y - 6);
  R(c, x + 1, y + 2, w, 15, 'rgba(20,14,26,0.35)');
  R(c, x + 1, y, w - 2, 15, PAL.redDark);
  R(c, x, y + 1, w, 13, PAL.redDark);
  R(c, x + 1, y + 1, w - 2, 13, PAL.red);
  R(c, x + 1, y + 1, w - 2, 1, PAL.redLight);
  R(c, x + 1, y + 13, w - 2, 1, '#a82c16');
  // carved inner frame
  R(c, x + 2, y + 2, w - 4, 1, PAL.paper);
  R(c, x + 2, y + 12, w - 4, 1, PAL.paper);
  R(c, x + 2, y + 2, 1, 11, PAL.paper);
  R(c, x + w - 3, y + 2, 1, 11, PAL.paper);
  bodyText(c, up, x + Math.round(w / 2), y + 4, PAL.paper, 'center');
  c.globalAlpha = 1;
};

/* ---------- wind-up gauge ---------- */

export const paintAim = (c: Ctx, X: number, Y: number, dx: number, dy: number, charge: number, headX: number, headY: number) => {
  // a short stub of direction: beads that shrink away from the hand
  for (let i = 1; i <= 5; i++) {
    const d = i * 7 * (0.5 + charge);
    const bx = Math.round(X + dx * d);
    const by = Math.round(Y + dy * d);
    const big = i <= 2;
    R(c, bx - 1, by - 1, big ? 4 : 3, big ? 4 : 3, INK);
    R(c, bx, by, big ? 2 : 1, big ? 2 : 1, charge >= 1 ? '#ff7a3a' : PAL.gold);
    if (big) R(c, bx, by, 1, 1, '#fff0b8');
  }
  // the gauge: a red-lacquer capsule, 60 x 12, trimmed in gold, with pointed finials and a brass winding key
  const full = charge >= 1;
  const x0 = Math.round(headX) - 30;
  const y0 = Math.round(headY) - 5;
  const gold = full ? '#ffe9a8' : PAL.gold;
  const mid = y0 + 6;
  // finials: a gold diamond at each end, and small cusps above and below at the quarter points
  for (const fx of [x0 - 2, x0 + 61]) {
    for (let i = 0; i < 4; i++) R(c, fx - 4 + i, mid - 1 - i, 9 - i * 2, 3 + i * 2, INK);
    for (let i = 0; i < 3; i++) R(c, fx - 2 + i, mid - i, 5 - i * 2, 1 + i * 2, i === 0 ? PAL.goldDark : gold);
    R(c, fx, mid - 1, 1, 1, '#fff6d0');
  }
  for (const qx of [x0 + 15, x0 + 45]) {
    R(c, qx - 3, y0 - 1, 7, 2, INK);
    R(c, qx - 2, y0 - 2, 5, 1, INK);
    R(c, qx - 1, y0 - 3, 3, 1, INK);
    R(c, qx - 3, y0 + 11, 7, 2, INK);
    R(c, qx - 2, y0 + 13, 5, 1, INK);
    R(c, qx - 1, y0 + 14, 3, 1, INK);
  }
  // the capsule: darkest outline, then lacquer in three bands
  slab(c, x0, y0, 60, 12, INK, 2);
  slab(c, x0 + 1, y0 + 1, 58, 10, PAL.red, 1);
  R(c, x0 + 2, y0 + 1, 56, 1, PAL.redLight);
  R(c, x0 + 2, y0 + 10, 56, 1, PAL.redDark);
  R(c, x0 + 1, y0 + 8, 58, 2, PAL.redDark);
  R(c, x0 + 2, y0 + 8, 56, 1, '#a82c16');
  for (const qx of [x0 + 15, x0 + 45]) {
    R(c, qx - 2, y0 - 1, 5, 2, PAL.goldDark);
    R(c, qx - 1, y0 - 2, 3, 2, gold);
    R(c, qx - 2, y0 + 11, 5, 2, PAL.goldDark);
    R(c, qx - 1, y0 + 12, 3, 2, PAL.goldDark);
    R(c, qx - 1, y0 + 11, 3, 1, gold);
  }
  // gold trim round the trough
  R(c, x0 + 3, y0 + 3, 54, 6, PAL.goldDark);
  R(c, x0 + 3, y0 + 3, 54, 1, gold);
  R(c, x0 + 3, y0 + 3, 1, 5, gold);
  // the empty trough: dark maroon, deepest under its upper lip
  R(c, x0 + 4, y0 + 4, 52, 4, '#3a100c');
  R(c, x0 + 4, y0 + 4, 52, 1, '#22080a');
  // the fill, in three flat lengths: gold, then orange, then red; a lighter band along the top
  const n = Math.round(52 * Math.max(0, Math.min(1, charge)));
  const seg = (from: number, to: number, hi: string, body: string, lo: string) => {
    const a = Math.min(n, from);
    const b = Math.min(n, to);
    if (b <= a) return;
    R(c, x0 + 4 + a, y0 + 4, b - a, 1, hi);
    R(c, x0 + 4 + a, y0 + 5, b - a, 2, body);
    R(c, x0 + 4 + a, y0 + 7, b - a, 1, lo);
  };
  seg(0, 31, '#fff0b8', PAL.gold, PAL.goldDark);
  seg(31, 42, '#ffc070', '#f08a2c', '#c2601a');
  seg(42, 52, '#ff8a5c', PAL.redLight, PAL.red);
  if (n > 0 && n < 52) R(c, x0 + 4 + n - 1, y0 + 4, 1, 4, '#fffbe6');
  // the key: a stem out of the right finial, and two brass loops that flip edge-on as it winds
  const kx = x0 + 66;
  const turn = full ? 0 : Math.floor(charge * 8) % 2;
  R(c, kx, mid - 1, 4, 3, INK);
  R(c, kx, mid, 4, 1, PAL.goldDark);
  if (turn === 0) {
    R(c, kx + 3, mid - 5, 5, 11, INK);
    R(c, kx + 2, mid - 4, 7, 4, INK);
    R(c, kx + 2, mid + 1, 7, 4, INK);
    R(c, kx + 4, mid - 4, 3, 9, gold);
    R(c, kx + 3, mid - 3, 5, 2, gold);
    R(c, kx + 3, mid + 2, 5, 2, gold);
    R(c, kx + 3, mid + 3, 5, 1, PAL.goldDark);
    R(c, kx + 5, mid - 3, 1, 2, INK);
    R(c, kx + 5, mid + 2, 1, 2, INK);
    R(c, kx + 4, mid, 3, 1, PAL.goldDark);
  } else {
    R(c, kx + 3, mid - 5, 4, 11, INK);
    R(c, kx + 4, mid - 4, 2, 9, gold);
    R(c, kx + 5, mid - 4, 1, 9, PAL.goldDark);
    R(c, kx + 4, mid, 2, 1, PAL.goldDark);
  }
};

/* ---------- the delivery card ---------- */

export type Win = { title: string; throws: number; soaked: number; seconds: number; k: number };

const CARD_W = 380;
const CARD_H = 262;

/** Brush-font text snapped to hard pixels, so it sits with the rest of the drawing. */
const crispText = (c: Ctx, s: string, font: string, x: number, y: number, w: number, h: number, col: string, align: 'left' | 'center' = 'center', cut = 96) => {
  const [, t] = canvasOf(w, h, 1);
  t.font = font;
  t.textAlign = align;
  t.textBaseline = 'middle';
  t.fillStyle = '#000';
  t.fillText(s, align === 'center' ? w / 2 : 0, h / 2 + 1);
  const data = t.getImageData(0, 0, w, h).data;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if ((data[(j * w + i) * 4 + 3] ?? 0) > cut) R(c, x + i, y + j, 1, 1, col);
};

const coarsePointer = (): boolean => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;

const bakeCard = (w: Win): HTMLCanvasElement => {
  const cv = paperSheet(CARD_W, CARD_H, 211, 1, 1, 0.93);
  const c = cv.getContext('2d');
  if (!c) return cv;
  const x = PAD;
  const y = PAD;
  // red corner brackets, as on good letter paper
  for (const [cx, cy, sx, sy] of [[6, 6, 1, 1], [CARD_W - 7, 6, -1, 1], [6, CARD_H - 7, 1, -1], [CARD_W - 7, CARD_H - 7, -1, -1]] as const) {
    R(c, x + (sx > 0 ? cx : cx - 8), y + cy, 9, 1, PAL.red);
    R(c, x + cx, y + (sy > 0 ? cy : cy - 8), 1, 9, PAL.red);
    R(c, x + cx + sx * 2, y + cy + sy * 2, 1, 1, PAL.red);
  }
  // heading
  bodyText(c, 'DAY 1 · THE LYCHEE ROAD', x + 16, y + 10, PAL.red, 'left', 2);
  bodyText(c, w.title, x + 16, y + 27, '#5a4636');
  R(c, x + 14, y + 36, CARD_W - 28, 1, PAL.red);
  // a second, fainter seal by the heading: the sender's own, long dry
  const fx = x + CARD_W - 42;
  const fy = y + 9;
  const faint = '#e7a890';
  R(c, fx + 1, fy, 22, 1, faint);
  R(c, fx + 1, fy + 23, 22, 1, faint);
  R(c, fx, fy + 1, 1, 22, faint);
  R(c, fx + 23, fy + 1, 1, 22, faint);
  bitmap(c, fx + 3, fy + 3, SEAL_MARKS[2] ?? [], { '1': faint }, 2);
  for (let k = 0; k < 16; k++) R(c, fx + Math.floor(hash(k, 401) * 23), fy + Math.floor(hash(k, 402) * 23), 2, 1, PAL.paper);
  R(c, x + 14, y + 38, CARD_W - 28, 1, RULE);
  // ruled lines, one under every line of writing
  for (const ry of [60, 75, 90, 105, 138, 156, 170]) R(c, x + 14, y + ry, CARD_W - 28, 1, RULE);
  const story = [
    'Huaqing Palace, below Mount Li, in the 740s. The story goes',
    "that lychees for the emperor's consort were rushed north by",
    'relay riders, horse after horse, so the fruit arrived still',
    'fresh. A century later the poet Du Mu wrote of it:',
  ];
  story.forEach((l, i) => bodyText(c, l, x + 16, y + 50 + i * 15, PAL.line));
  // the couplet has to be real characters: brush font, snapped to hard pixels like the postmark
  crispText(c, '一骑红尘妃子笑，无人知是荔枝来。', 'bold 16px "Songti SC", "Noto Serif CJK SC", "SimSun", serif', x + 16, y + 113, 272, 22, PAL.redDark, 'left', 84);
  bodyText(c, '"A rider in red dust, and the consort smiles —', x + 16, y + 146, '#5a4a3c');
  bodyText(c, ' no one knows it is the lychees that have come."', x + 16, y + 160, '#5a4a3c');
  R(c, x + 14, y + 181, CARD_W - 28, 1, PAL.red);
  // three stat rows, each with its small picture
  const rows: [string[], number, number, string, string][] = [
    [ENVELOPE, 0, 1, 'THROWS', String(w.throws)],
    [DROP, 2, 0, 'SOAKED', String(w.soaked)],
    [HOURGLASS, 2, 0, 'TIME', `${Math.floor(w.seconds / 60)}:${String(Math.floor(w.seconds % 60)).padStart(2, '0')}`],
  ];
  rows.forEach(([icon, ix, iy, label, value], i) => {
    const ry = y + 190 + i * 17;
    bitmap(c, x + 16 + ix, ry + iy + 1, icon, ICON_PAL);
    bodyText(c, label, x + 36, ry + 3, '#4a3626');
    bodyText(c, value, x + 176, ry - 1, PAL.redDark, 'right', 2);
    R(c, x + 16, ry + 14, 162, 1, RULE);
    for (let d = x + 36 + bodyWidth(label) + 5; d < x + 176 - bodyWidth(value, 2) - 4; d += 4) R(c, d, ry + 8, 2, 2, '#b89a6e');
  });
  bodyText(c, coarsePointer() ? 'Tap Reset to ride again for fewer throws' : 'Press R to ride again for fewer throws', x + 16, y + 244, '#4a3626');
  return cv;
};

/** The postmark: a red square seal with cancel lines, pressed on slightly askew. */
const bakeStamp = (): HTMLCanvasElement => {
  const W = 142;
  const H = 76;
  const [src, s] = canvasOf(W, H);
  const fx = 52;
  const fy = 2;
  const fw = 88;
  const fh = 72;
  const ink = PAL.red;
  // frame: a heavy outer line with cut corners, a fine inner line
  R(s, fx + 2, fy, fw - 4, 3, ink);
  R(s, fx + 2, fy + fh - 3, fw - 4, 3, ink);
  R(s, fx, fy + 2, 3, fh - 4, ink);
  R(s, fx + fw - 3, fy + 2, 3, fh - 4, ink);
  R(s, fx + 1, fy + 1, 3, 3, ink);
  R(s, fx + fw - 4, fy + 1, 3, 3, ink);
  R(s, fx + 1, fy + fh - 4, 3, 3, ink);
  R(s, fx + fw - 4, fy + fh - 4, 3, 3, ink);
  R(s, fx + 5, fy + 5, fw - 10, 1, ink);
  R(s, fx + 5, fy + fh - 6, fw - 10, 1, ink);
  R(s, fx + 5, fy + 5, 1, fh - 10, ink);
  R(s, fx + fw - 6, fy + 5, 1, fh - 10, ink);
  crispText(s, '已达', 'bold 30px "Songti SC", "Noto Serif CJK SC", "SimSun", serif', fx + 8, fy + 19, fw - 16, 34, ink);
  R(s, fx + 9, fy + 19, 10, 1, ink);
  R(s, fx + fw - 19, fy + 19, 10, 1, ink);
  R(s, fx + 9, fy + 52, 10, 1, ink);
  R(s, fx + fw - 19, fy + 52, 10, 1, ink);
  // wavy cancel lines, running off to the left
  for (let i = 0; i < 4; i++) for (let j = 0; j < 60; j++) {
    const yy = fy + 13 + i * 12 + Math.round(Math.sin(j * 0.36 + i * 0.5) * 2.8);
    R(s, j + 2, yy, 1, j % 9 === 4 ? 1 : 2, ink);
  }
  // the ink did not take everywhere
  for (let k = 0; k < 520; k++) {
    const px = Math.floor(hash(k, 301) * W);
    const py = Math.floor(hash(k, 302) * H);
    const big = hash(k, 303) > 0.86;
    s.clearRect(px, py, big ? 2 : 1, big ? 2 : 1);
  }
  for (let k = 0; k < 11; k++) s.clearRect(Math.floor(hash(k, 304) * W), Math.floor(hash(k, 305) * H), 4 + Math.floor(hash(k, 306) * 6), 1);
  // askew by two crisp shears (rows slide, then columns slide): no blurred rotation
  const lean = 0.09;
  const padX = Math.ceil(H * lean);
  const padY = Math.ceil((W + padX) * lean);
  const [mid, m] = canvasOf(W + padX, H);
  for (let j = 0; j < H; j++) m.drawImage(src, 0, j, W, 1, Math.round(j * lean), j, W, 1);
  const [out, o] = canvasOf(W + padX, H + padY);
  for (let i = 0; i < W + padX; i++) o.drawImage(mid, i, 0, 1, H, i, Math.round((W + padX - i) * lean), 1, H);
  // small lettering goes on last, letter by letter along the lean, so no glyph is cut by a shear step
  const letters = (str: string, cx: number, y: number) => {
    let lx = Math.round(cx - bodyWidth(str) / 2);
    for (const ch of str) {
      const X = lx + Math.round(y * lean);
      bodyText(o, ch, X, y + Math.round((W + padX - X) * lean), ink);
      lx += bodyWidth(ch) + 1;
      if (ch === ' ') lx += 2;
    }
  };
  letters('DELIVERED', fx + fw / 2, fy + 9);
  letters('HUAQING · 750', fx + fw / 2, fy + 57);
  return out;
};

/** The day's delivery, stamped; and the story it unlocks. */
export const paintWin = (c: Ctx, w: Win) => {
  c.fillStyle = `rgba(26,20,32,${0.72 * Math.min(1, w.k * 2)})`;
  c.fillRect(0, 0, VW, VH);
  const slide = Math.round((1 - Math.min(1, w.k * 2.5)) * 40);
  const x = 130;
  const y = 44 + slide;
  const card = baked(`card|${w.title}|${w.throws}|${w.soaked}|${Math.floor(w.seconds)}`, () => bakeCard(w));
  c.drawImage(card, x - PAD, y - PAD);
  // the postmark, pressed on a moment after the card arrives
  if (w.k > 0.5) {
    const s = Math.min(1, (w.k - 0.5) * 6);
    const stamp = baked('stamp', bakeStamp);
    c.globalAlpha = s;
    const off = Math.round((1 - s) * 6);
    c.drawImage(stamp, x + CARD_W - stamp.width - 8 - off, y + 163 - off);
    c.globalAlpha = 1;
  }
};
