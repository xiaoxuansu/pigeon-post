// The colossal marble head of the sea god of Atlantis, sunk to its beard in the sand, seen full face: a heavy
// frowning brow over blank eyes, a long straight nose, a moustache sweeping out over a beard parted into thick
// S-curled locks, hair falling in waves at both sides, and a bronze band on the brow from which red coral has
// grown like the tines of a crown. Flat classical modelling in a few marble tones, lit from the upper left.
// Reference: refs/locked/scene_atlantis.png (bottom right).
import type { Ctx } from '../art/base';
import { B, disc, poly, ring, stroke } from './atlantisKit';
import type { P } from './atlantisKit';

const S = { white: '#f0fbf8', lite: '#cfeaea', mid: '#a2ced5', shade: '#73a9b8', dark: '#4d8298', deep: '#2c586e' };
type Tone = { base: string; hi: string; lo: string };
const LIT: Tone = { base: S.lite, hi: S.white, lo: S.mid };
const MIDT: Tone = { base: S.mid, hi: S.lite, lo: S.shade };
const SHD: Tone = { base: S.shade, hi: S.mid, lo: S.dark };
const BACK: Tone = { base: S.dark, hi: S.shade, lo: S.deep };
const TASH_ENDS: readonly (readonly [number, boolean])[] = [[12.5, true], [59.5, false]];
const OX = 226;
const OY = 506;
const CX = 36;

/** The beard's locks: [x at the chin line, length, tone, phase]. */
const LOCKS: readonly (readonly [number, number, Tone, number])[] = [
  [14, 27, LIT, 0.4], [22.5, 36, LIT, 2.1], [31.5, 43, MIDT, 3.6], [40.5, 43, MIDT, 0.9], [49.5, 36, SHD, 2.6], [58, 27, SHD, 4.4],
];
/** The hair at each side: [x at the temple, top, length, tone, phase, drift outward]. */
const HAIR: readonly (readonly [number, number, number, Tone, number, number])[] = [
  [15, 20, 44, MIDT, 0, -0.1], [10, 21, 50, LIT, 1.6, -0.08], [5.5, 25, 42, MIDT, 3.1, -0.02],
  [57, 20, 44, SHD, 0.8, 0.1], [62, 21, 50, MIDT, 2.4, 0.08], [66.5, 25, 42, SHD, 3.9, 0.02],
];

export const paintHead = (c: Ctx) => {
  const g = (pts: readonly P[], col: string) => poly(c, pts.map(([x, y]): P => [OX + x, OY + y]), col, 0.5);
  const b = (x: number, y: number, w: number, h: number, col: string) => B(c, OX + x, OY + y, w, h, col);
  const d = (x: number, y: number, rx: number, ry: number, col: string) => disc(c, OX + x, OY + y, rx, ry, col, 0.5);
  const s = (x0: number, y0: number, x1: number, y1: number, w: number, col: string) => stroke(c, OX + x0, OY + y0, OX + x1, OY + y1, w, col, 0.5);
  const flip = (pts: readonly P[]): P[] => pts.map(([x, y]): P => [CX * 2 - x, y]);
  /** A thick waving lock falling from x0, y0: lit edge on the left, shaded edge on the right, a dark gap all round, a curl at its end. */
  const lock = (x0: number, y0: number, len: number, w0: number, k: Tone, ph: number, drift: number, pull: number) => {
    const at = (q: number) => x0 + drift * q + (CX - x0) * pull * (q / len) + Math.sin(q * 0.21 + ph) * 2.2 * Math.min(1, q / 8);
    for (let pass = 0; pass < 2; pass++) {
      for (let q = 0; q < len; q += 0.5) {
        const w = Math.max(1.5, w0 * (1 - 0.8 * Math.pow(q / len, 1.8)));
        const x = Math.round(at(q) * 2) / 2;
        if (pass === 0) {
          b(x - w / 2 - 1, y0 + q, w + 2, 0.5, S.deep);
          continue;
        }
        b(x - w / 2, y0 + q, w, 0.5, k.base);
        b(x - w / 2, y0 + q, 1.5, 0.5, k.hi);
        b(x + w / 2 - 1.5, y0 + q, 1.5, 0.5, k.lo);
        if (w > 4.5 && Math.floor(q / 5) % 2 === 0) b(x + 0.5, y0 + q, 0.5, 0.5, k.lo);
      }
    }
  };

  /* the hair: a dark mass behind, then three waving locks at each side */
  d(CX, 22, 31, 14, S.dark);
  g([[6, 22], [2, 40], [3, 60], [9, 72], [18, 70], [18, 22]], S.dark);
  g(flip([[6, 22], [2, 40], [3, 60], [9, 72], [18, 70], [18, 22]]), S.deep);
  for (const [x, y, len, k, ph, drift] of HAIR) lock(x, y, len, 5.5, k, ph, drift, 0);

  /* the beard: a dark ground cut into six thick locks that draw together as they fall */
  g([[11, 44], [61, 44], [64, 58], [61, 72], [53, 84], [43, 93], [29, 93], [19, 84], [11, 72], [8, 58]], S.deep);
  for (let i = 0; i < 5; i++) lock(19 + i * 8.5, 52, 30 + (2 - Math.abs(i - 2)) * 5, 6, BACK, i * 1.7 + 1, 0, 0.3);
  for (const [x, len, k, ph] of LOCKS) lock(x, 50, len, 8, k, ph, 0, 0.36);

  /* the face: forehead and cheeks as flat planes, the right side in shade */
  g([[17, 15], [55, 15], [57.5, 30], [56.5, 44], [52, 53], [20, 53], [15.5, 44], [14.5, 30]], S.mid);
  g([[17, 15], [40, 15], [38, 27], [14.5, 28]], S.lite);
  g([[14.5, 30], [30, 36], [29, 47], [20, 53], [15.5, 44]], S.lite);
  g([[49, 15], [55, 15], [57.5, 30], [56.5, 44], [52, 53], [48, 46], [51, 31]], S.shade);
  b(18, 16, 20, 1, S.white);
  // locks of the fringe showing under the crown
  for (let i = 0; i < 8; i++) {
    const x = 18.5 + i * 5;
    d(x, 16.5, 2.8, 2.5, S.deep);
    d(x, 16, 2.3, 2, i < 4 ? S.lite : i < 6 ? S.mid : S.shade);
    b(x - 1.5, 15, 1.5, 0.5, i < 4 ? S.white : S.lite);
    b(x, 16.5, 1, 1, i < 6 ? S.shade : S.dark);
  }
  // the brow: one heavy bar drawn down toward the nose, its underside in deep shadow
  g([[14.5, 25], [33, 28], [33.5, 32.5], [15, 30.5]], S.lite);
  g([[14.5, 25], [33, 28], [33, 29.5], [14.5, 26.5]], S.white);
  g([[57.5, 25], [39, 28], [38.5, 32.5], [57, 30.5]], S.mid);
  g([[57.5, 25], [39, 28], [39, 29], [57.5, 26]], S.lite);
  b(33.5, 24, 1, 6, S.shade);
  b(37.5, 24, 1, 6, S.dark);
  b(34.5, 26, 3, 3, S.mid);
  // the sockets and the blank eyes, heavy-lidded
  g([[16, 30.5], [33, 32.5], [32.5, 38], [17, 37.5]], S.dark);
  g([[56, 30.5], [39, 32.5], [39.5, 38], [55, 37.5]], S.deep);
  g([[17, 31], [32.5, 33], [32.5, 34.5], [17, 33]], S.deep);
  d(24.5, 35.5, 5.5, 2.3, S.mid);
  d(23.5, 35.3, 3.5, 1.6, S.lite);
  b(19, 33.5, 11.5, 0.5, S.deep);
  b(19.5, 37.5, 10.5, 0.5, S.shade);
  d(47.5, 35.5, 5.5, 2.3, S.shade);
  d(46.5, 35.3, 3.5, 1.6, S.mid);
  b(42, 33.5, 11.5, 0.5, S.deep);
  b(42.5, 37.5, 10.5, 0.5, S.dark);
  // the nose: long and straight, a lit ridge, a shadow down its right side
  g([[33.5, 27], [38.5, 27], [40.5, 45], [31.5, 45]], S.lite);
  g([[34.5, 28], [36.5, 28], [36.5, 43.5], [33.5, 43.5]], S.white);
  g([[38.5, 27], [40, 27], [44, 44.5], [40.5, 46.5]], S.dark);
  b(30.5, 43.5, 11.5, 3.5, S.lite);
  b(30.5, 43.5, 6, 1, S.white);
  b(40, 43.5, 3, 3.5, S.shade);
  b(31.5, 47, 3.5, 1, S.deep);
  b(37.5, 47, 3.5, 1, S.deep);
  // cheekbones, and the hollows beside the nose
  d(22.5, 42.5, 5.5, 3, S.white);
  b(17.5, 45.5, 10, 0.5, S.mid);
  d(49.5, 42.5, 5, 3, S.mid);
  s(29, 40, 27.5, 46, 0.5, S.mid);
  s(44.5, 40, 46, 46, 0.5, S.dark);

  /* the moustache sweeping out over a set mouth, each end rolled into a curl */
  const tash: readonly P[] = [[35.5, 47.5], [24, 49], [15.5, 55], [11, 62.5], [16.5, 62], [22.5, 56], [35.5, 53]];
  const plane: readonly P[] = [[34.5, 48.5], [24.5, 50], [17.5, 55], [23.5, 52.5], [34.5, 50.5]];
  g(tash.map(([x, y]): P => [x, y + 1]), S.deep);
  g(flip(tash).map(([x, y]): P => [x, y + 1]), S.deep);
  g(tash, S.lite);
  g(plane, S.white);
  g(flip(tash), S.mid);
  g(flip(plane), S.lite);
  s(24, 52.5, 18, 58, 0.5, S.mid);
  s(48, 52.5, 54, 58, 0.5, S.shade);
  for (const [x, lit] of TASH_ENDS) {
    d(x, 62.5, 3.5, 3.5, S.deep);
    d(x, 62.5, 3, 3, lit ? S.lite : S.mid);
    ring(c, OX + x, OY + 62.5, 2, 0.5, lit ? S.mid : S.shade, 0.5);
    b(x - 2.5, 60, 2, 1, lit ? S.white : S.lite);
  }
  b(36, 48, 0.5, 5, S.deep);
  b(30.5, 53.5, 11.5, 1.5, S.deep);
  b(31.5, 55, 9.5, 2, S.mid);
  b(31.5, 55, 5.5, 1, S.lite);
  b(32, 57, 8.5, 0.5, S.deep);

  /* age: cracks, a chip out of the brow, weed in the hair */
  s(47, 16, 50.5, 23, 0.5, S.deep);
  s(50.5, 23, 49, 28, 0.5, S.deep);
  s(20, 46, 17.5, 51, 0.5, S.shade);
  b(25, 20, 2.5, 1, S.mid);
  b(26, 21, 1.5, 0.5, S.shade);
  for (let i = 0; i < 5; i++) b(5 + i * 0.5, 34 + i * 5, 2, 1.5, '#5f8a52');
  for (let i = 0; i < 3; i++) b(64 - i * 0.5, 40 + i * 6, 2, 1.5, '#4a6e4a');

  /* the crown: a bronze band gone green, low on the brow, with red coral standing up from it like tines */
  const red = '#dc6f58';
  const pink = '#f6ab92';
  const dark = '#a8483c';
  const tine = (x: number, y: number, h: number, lean: number) => {
    const tx = x + lean * h;
    s(x, y, tx, y - h, 2.5, red);
    s(x - 0.5, y, tx - 0.5, y - h, 0.5, pink);
    s(x + 1, y, tx + 1, y - h, 0.5, dark);
    // a prong to each side
    const ax = x + lean * h * 0.45;
    const ay = y - h * 0.45;
    s(ax, ay, ax - h * 0.28, ay - h * 0.3, 2, red);
    s(ax - 0.5, ay, ax - h * 0.28 - 0.5, ay - h * 0.3, 0.5, pink);
    const bx = x + lean * h * 0.65;
    const by = y - h * 0.65;
    s(bx, by, bx + h * 0.25, by - h * 0.28, 1.5, red);
    b(tx - 1, y - h - 1.5, 2, 1.5, pink);
    b(ax - h * 0.28 - 1, ay - h * 0.3 - 1.5, 2, 1.5, pink);
    b(bx + h * 0.25 - 0.5, by - h * 0.28 - 1.5, 1.5, 1.5, pink);
  };
  tine(11, 10, 9, -0.45);
  tine(18, 9, 13, -0.22);
  tine(27, 8, 16, -0.08);
  tine(36, 8, 19, 0.02);
  tine(45, 8, 16, 0.1);
  tine(54, 9, 13, 0.24);
  tine(61, 10, 9, 0.45);
  b(8.5, 7.5, 55, 7, S.deep);
  b(9, 8, 54, 6, '#8c7240');
  b(9, 8, 54, 1.5, '#c8ac60');
  b(9, 13, 54, 1, '#5a4628');
  for (let i = 0; i < 9; i++) b(11 + i * 6, 10, 3.5, 2, i % 2 ? '#4fa696' : '#8bd2bc');
  for (let i = 0; i < 8; i++) b(15.5 + i * 6, 10.5, 1, 1, '#e8cf82');
  b(33, 7, 6, 8, S.deep);
  b(33.5, 7.5, 5, 7, '#c8ac60');
  d(36, 11, 2, 2.5, '#8bd2bc');
  b(35.5, 9.5, 1, 1, '#d8fff0');
};
