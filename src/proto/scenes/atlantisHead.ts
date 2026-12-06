// The colossal marble head of the sea god of Atlantis, sunk to its beard in the sand and leaning: turned a little to
// our left, a heavy frowning brow over blank eyes, a long nose, a drooping moustache over a beard of thick waving
// locks, hair flowing wide on the shaded side, and a bronze band on the brow from which red coral has grown like the
// tines of a crown. Modelled in four sea-green marble tones (light, half-light, shade, deep), lit from the upper left.
// Reference: refs/locked/scene_atlantis.png (bottom right).
import type { Ctx } from '../art/base';
import { B, disc, poly, stroke } from './atlantisKit';
import type { P } from './atlantisKit';

const S = { white: '#eef9f6', lite: '#cde8e7', mid: '#a3ccd2', shade: '#79a8b5', dark: '#4f8298', deep: '#2f5a6e', pit: '#1c4157' };
type Tone = { base: string; hi: string; lo: string };
const LIT: Tone = { base: S.lite, hi: S.white, lo: S.mid };
const MIDT: Tone = { base: S.mid, hi: S.lite, lo: S.shade };
const SHD: Tone = { base: S.shade, hi: S.mid, lo: S.dark };
const BACK: Tone = { base: S.dark, hi: S.shade, lo: S.deep };
// (lowered 8 units and its coral cut shorter, 2026-12-05: the crown's tips end under the deepest lane of scallops, below y 500)
export const HEAD = { x: 210, y: 516 };
const FX = 32; // the middle of the face; the hair spreads further on the right, so the head reads as turned

/** The beard's locks: [x at the chin line, length, tone, phase]. */
const LOCKS: readonly (readonly [number, number, Tone, number])[] = [
  [11, 22, LIT, 0.4], [19.5, 37, LIT, 2.1], [28.5, 30, LIT, 3.6], [36.5, 43, MIDT, 0.9], [45.5, 33, MIDT, 2.6], [54, 25, SHD, 4.4],
];
/** The hair at each side: [x at the temple, top, length, tone, phase, drift outward]. */
const HAIR: readonly (readonly [number, number, number, Tone, number, number])[] = [
  [12, 19, 38, MIDT, 0, -0.1], [7.5, 21, 44, LIT, 1.6, -0.06], [3.5, 26, 34, MIDT, 3.1, 0],
  [52, 17, 46, MIDT, 0.8, 0.1], [57.5, 17, 54, SHD, 2.4, 0.14], [63, 19, 52, MIDT, 3.9, 0.16], [68.5, 24, 42, SHD, 5.2, 0.14],
];

export const paintHead = (c: Ctx) => {
  // the whole head leans: a flat shear, the crown further left than the beard
  const sh = (y: number) => Math.round((46 - y) * -0.07 * 2) / 2;
  const OX = HEAD.x;
  const OY = HEAD.y;
  const g = (pts: readonly P[], col: string) => poly(c, pts.map(([x, y]): P => [OX + x + sh(y), OY + y]), col, 0.5);
  const b = (x: number, y: number, w: number, h: number, col: string) => B(c, OX + x + sh(y), OY + y, w, h >= 1 || w > 1.5 ? h : 1, col);
  const d = (x: number, y: number, rx: number, ry: number, col: string) => disc(c, OX + x + sh(y), OY + y, rx, ry, col, 0.5);
  const s = (x0: number, y0: number, x1: number, y1: number, w: number, col: string) => stroke(c, OX + x0 + sh(y0), OY + y0, OX + x1 + sh(y1), OY + y1, Math.max(1, w), col, 0.5);
  /** A thick waving lock falling from x0, y0: lit edge on the left, shaded edge on the right, a dark gap all round. */
  const lock = (x0: number, y0: number, len: number, w0: number, k: Tone, ph: number, drift: number, pull: number, wave = 2.4) => {
    const at = (q: number) => x0 + drift * q + (FX + 2 - x0) * pull * (q / len) + Math.sin(q * 0.2 + ph) * wave * Math.min(1, q / 7);
    for (let pass = 0; pass < 2; pass++) {
      for (let q = 0; q < len; q += 0.5) {
        const w = Math.max(1.5, w0 * (1 - 0.8 * Math.pow(q / len, 1.8)));
        const x = Math.round(at(q) * 2) / 2;
        if (pass === 0) {
          b(x - w / 2 - 1, y0 + q, w + 2, 0.5, S.deep);
          continue;
        }
        b(x - w / 2, y0 + q, w, 0.5, k.base);
        b(x - w / 2, y0 + q, 2, 0.5, k.hi);
        b(x + w / 2 - 2, y0 + q, 2, 0.5, k.lo);
        if (w > 5.5 && Math.floor(q / 5) % 2 === 0) b(x, y0 + q, 1, 0.5, k.lo);
      }
    }
  };

  /* the hair: a dark mass behind, then waving locks, more of them on the far (right) side */
  d(36, 24, 34, 17, S.dark);
  g([[3, 22], [0, 40], [2, 56], [9, 64], [16, 60], [16, 22]], S.dark);
  g([[50, 16], [68, 18], [75, 36], [76, 58], [70, 72], [58, 76], [50, 60]], S.deep);
  for (const [x, y, len, k, ph, drift] of HAIR) lock(x, y, len, 6, k, ph, drift, 0, 2.6);

  /* the beard: a dark ground cut into thick locks that draw together as they fall */
  g([[7, 46], [58, 46], [61, 60], [57, 74], [49, 84], [39, 91], [27, 91], [16, 83], [8, 72], [5, 58]], S.deep);
  for (let i = 0; i < 6; i++) lock(14 + i * 7.6, 54, 28 + (2.5 - Math.abs(i - 2.5)) * 5, 6, BACK, i * 1.7 + 1, 0, 0.3);
  for (const [x, len, k, ph] of LOCKS) lock(x, 52, len, 9, k, ph, 0, 0.3, 3);

  /* the face: an oval, its near side full in the light, its far side falling into shade */
  d(FX, 36, 20.5, 24.5, S.deep);
  d(FX, 36, 20, 24, S.mid);
  d(FX - 3, 35, 16.5, 22, S.lite);
  g([[FX + 9, 14], [FX + 17, 22], [FX + 20, 36], [FX + 17, 50], [FX + 11, 58], [FX + 12, 40], [FX + 13, 26]], S.shade);
  g([[FX + 14, 20], [FX + 19, 30], [FX + 19.5, 40], [FX + 16, 50], [FX + 17, 36]], S.dark);
  // the forehead: a broad lit plane, one deep line of care across it
  d(FX - 5, 21, 11, 5, S.white);
  d(FX - 3, 22.5, 11, 4.5, S.lite);
  b(FX - 12, 22.5, 16, 0.5, S.mid);
  b(FX + 5, 23, 8, 0.5, S.shade);
  // locks of the fringe showing under the crown
  for (let i = 0; i < 8; i++) {
    const x = FX - 16.5 + i * 4.8;
    d(x, 14.5, 3, 3, S.deep);
    d(x, 14, 2.5, 2.5, i < 4 ? S.lite : i < 6 ? S.mid : S.shade);
    b(x - 1.5, 12.5, 1.5, 0.5, i < 4 ? S.white : S.lite);
    b(x, 14.5, 1, 1.5, i < 6 ? S.shade : S.dark);
  }
  // the brow: two heavy ridges drawn down toward the nose, deep shadow beneath
  g([[FX - 17, 27.5], [FX - 9, 25.5], [FX - 2, 28.5], [FX - 2, 32], [FX - 9, 29.5], [FX - 17, 31]], S.white);
  g([[FX - 17.5, 30], [FX - 9, 28.5], [FX - 2, 31], [FX - 2, 33.5], [FX - 9, 31.5], [FX - 17, 33]], S.dark);
  g([[FX + 17, 27.5], [FX + 10, 25.5], [FX + 3.5, 28.5], [FX + 3.5, 32], [FX + 10, 29.5], [FX + 17, 31]], S.mid);
  g([[FX + 17.5, 30], [FX + 10, 28.5], [FX + 3.5, 31], [FX + 3.5, 33.5], [FX + 10, 31.5], [FX + 17, 33]], S.deep);
  b(FX - 1.5, 26, 0.5, 5, S.mid);
  b(FX + 2.5, 26, 0.5, 5, S.dark);
  // the sockets and the blank eyes, heavy-lidded
  d(FX - 9.5, 35.5, 7, 3.5, S.mid);
  d(FX - 9.5, 36, 5.5, 2.5, S.deep);
  d(FX - 9.5, 36.5, 5, 2, S.white);
  b(FX - 14, 34.5, 9.5, 1, S.lite);
  b(FX - 14.5, 35.5, 10, 0.5, S.deep);
  b(FX - 13.5, 38.5, 8, 0.5, S.mid);
  d(FX + 10.5, 35.5, 6.5, 3.5, S.dark);
  d(FX + 10, 36, 5, 2.5, S.pit);
  d(FX + 10, 36.5, 4.5, 2, S.lite);
  b(FX + 6, 34.5, 9, 1, S.shade);
  b(FX + 5.5, 35.5, 9.5, 0.5, S.pit);
  b(FX + 6.5, 38.5, 7.5, 0.5, S.dark);
  // the nose: long and strong, a lit ridge, a shadow down its far side, flared at the foot
  g([[FX - 1.5, 28], [FX + 3, 28], [FX + 5.5, 46], [FX - 3.5, 46]], S.lite);
  g([[FX - 0.5, 29], [FX + 1.5, 29], [FX + 2, 45], [FX - 1.5, 45]], S.white);
  g([[FX + 3, 28], [FX + 4.5, 29], [FX + 9, 46], [FX + 5.5, 48]], S.dark);
  d(FX + 1, 46.5, 6, 2.5, S.lite);
  d(FX, 46, 3, 1.5, S.white);
  d(FX + 5.5, 47, 2.5, 2, S.shade);
  b(FX - 3, 48.5, 3, 1, S.deep);
  b(FX + 2.5, 48.5, 3.5, 1, S.pit);
  // cheekbones, and the folds running from the nose to the corners of the mouth
  d(FX - 11.5, 43.5, 6, 3.5, S.white);
  d(FX - 10.5, 44.5, 6, 3, S.lite);
  d(FX + 12, 43.5, 4.5, 3, S.mid);
  s(FX - 5, 42, FX - 7.5, 50, 0.5, S.mid);
  s(FX + 7, 42, FX + 9.5, 50, 0.5, S.dark);
  b(FX - 16, 47.5, 8, 0.5, S.mid);

  /* the moustache sweeping down over a set mouth, each end rolled into a curl */
  const tash: readonly P[] = [[FX + 0.5, 49.5], [FX - 10, 51], [FX - 18, 57], [FX - 22, 65], [FX - 17, 64.5], [FX - 11.5, 58], [FX + 0.5, 55]];
  const plane: readonly P[] = [[FX - 0.5, 50.5], [FX - 10, 52], [FX - 16, 57], [FX - 10.5, 54.5], [FX - 0.5, 52.5]];
  const flip = (pts: readonly P[]): P[] => pts.map(([x, y]): P => [FX * 2 + 1.5 - x, y]);
  g(tash.map(([x, y]): P => [x, y + 1.5]), S.deep);
  g(flip(tash).map(([x, y]): P => [x, y + 1.5]), S.pit);
  g(tash, S.lite);
  g(plane, S.white);
  g(flip(tash), S.mid);
  g(flip(plane), S.lite);
  s(FX - 10, 54.5, FX - 16, 60, 0.5, S.mid);
  s(FX + 11.5, 54.5, FX + 17.5, 60, 0.5, S.shade);
  d(FX - 20, 65, 3.5, 3.5, S.deep);
  d(FX - 20, 65, 3, 3, S.lite);
  d(FX - 19.5, 65.5, 1.5, 1.5, S.mid);
  d(FX + 21.5, 65, 3.5, 3.5, S.pit);
  d(FX + 21.5, 65, 3, 3, S.mid);
  d(FX + 22, 65.5, 1.5, 1.5, S.shade);
  b(FX + 0.5, 50, 0.5, 5, S.deep);
  b(FX - 5, 55.5, 11.5, 1.5, S.pit);
  d(FX + 0.5, 58.5, 5, 2, S.mid);
  d(FX - 0.5, 58, 3.5, 1.5, S.lite);
  b(FX - 4, 60, 9, 0.5, S.deep);

  /* age: cracks, a chip out of the brow, weed in the hair */
  s(FX + 11, 15, FX + 14.5, 22, 0.5, S.pit);
  s(FX + 14.5, 22, FX + 13, 27, 0.5, S.pit);
  s(FX - 15, 48, FX - 17.5, 53, 0.5, S.shade);
  b(FX - 9, 18.5, 3, 1, S.mid);
  b(FX - 8, 19.5, 2, 0.5, S.shade);
  for (let i = 0; i < 5; i++) b(2 + i * 0.5, 34 + i * 5, 2, 1.5, '#5f8a52');
  for (let i = 0; i < 4; i++) b(70 - i * 0.5, 36 + i * 7, 2.5, 1.5, '#4a6e4a');

  /* the crown: a bronze band gone green, bowed over the brow, with thick red coral standing up from it like tines */
  const red = '#c9796a';
  const pink = '#e6a892';
  const dark = '#9a5048';
  const bandY = (x: number) => 11.5 - Math.sin(((x - 6) / 60) * Math.PI) * 5.5;
  const tine = (x: number, h: number, lean: number) => {
    const y = bandY(x) + 1;
    const tx = x + lean * h;
    s(x, y, tx, y - h, 3.5, red);
    s(x - 1, y, tx - 1, y - h, 1, pink);
    s(x + 1.5, y, tx + 1.5, y - h, 0.5, dark);
    d(tx, y - h, 2.2, 2.2, red);
    // a prong to each side, knobbed
    const ax = x + lean * h * 0.42;
    const ay = y - h * 0.42;
    s(ax, ay, ax - h * 0.3, ay - h * 0.32, 2.5, red);
    s(ax - 0.5, ay, ax - h * 0.3 - 0.5, ay - h * 0.32, 0.5, pink);
    d(ax - h * 0.3, ay - h * 0.32, 1.8, 1.8, red);
    const bx = x + lean * h * 0.62;
    const by = y - h * 0.62;
    s(bx, by, bx + h * 0.27, by - h * 0.3, 2.5, red);
    d(bx + h * 0.27, by - h * 0.3, 1.8, 1.8, red);
    b(tx - 1.5, y - h - 2, 2, 1, pink);
    b(ax - h * 0.3 - 1.5, ay - h * 0.32 - 1.5, 2, 1, pink);
    b(bx + h * 0.27 - 1, by - h * 0.3 - 1.5, 1.5, 1, pink);
  };
  tine(9, 8, -0.5);
  tine(17, 12, -0.25);
  tine(27, 15, -0.1);
  tine(37, 16.5, 0.04);
  tine(47, 14.5, 0.12);
  tine(56, 11, 0.28);
  tine(63, 8, 0.5);
  for (let x = 5; x < 67; x += 0.5) {
    const y = Math.round(bandY(x) * 2) / 2;
    b(x, y - 0.5, 0.5, 8, S.pit);
    b(x, y, 0.5, 7, '#7a6338');
    b(x, y, 0.5, 1.5, x < 40 ? '#c2a55c' : '#a0854a');
    b(x, y + 5.5, 0.5, 1.5, '#4c3a20');
    const q = Math.floor(x / 3) % 2;
    if (Math.floor(x * 2) % 6 < 4) b(x, y + 2.5, 0.5, 2, q ? '#4fa696' : '#7fcab4');
  }
  for (let x = 9; x < 65; x += 6) b(x, bandY(x) + 3, 1, 1, '#e8cf82');
  d(36, bandY(36) + 3.5, 3.5, 4, S.pit);
  d(36, bandY(36) + 3.5, 3, 3.5, '#c8ac60');
  d(36, bandY(36) + 3.5, 2, 2.5, '#8bd2bc');
  b(35, bandY(36) + 2, 1, 1, '#d8fff0');
};
