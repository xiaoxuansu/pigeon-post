// The sea bed under the lagoon and what lies on it: pale rippled sand, the sunk gondola with its iron ferro,
// the winged lion of St Mark, amphorae half buried, and the broken Corinthian column the courier stands on.
// All static; baked once by lagoon.ts. Reference: refs/locked/scene_lagoon.png.
import { hash } from '../art/base';
import type { Ctx } from '../art/base';
import { B, arch, disc, outlined, poly, ring, speckle, stroke } from './lagoonKit';
import type { P } from './lagoonKit';
import { GROUND, VH, VW } from './types';

const SAND: readonly string[] = ['#3c8a85', '#4b998d', '#5ea998', '#70b8a2', '#82c4ab'];
const SAND_LITE = '#a3d8bd';
const SAND_SHADOW = '#3f8a84';

/** The top of the sand drift number n (0 = farthest) at x. */
const driftTop = (n: number, x: number): number => {
  const y = [GROUND - 5, 534, 552, 574, 602][n] ?? GROUND;
  const amp = [2, 3, 4, 4, 5][n] ?? 3;
  const f = [0.045, 0.03, 0.024, 0.03, 0.022][n] ?? 0.03;
  const ph = [0, 0.5, 2.2, 4.0, 1.2][n] ?? 0;
  return Math.round(y + Math.sin(x * f + ph) * amp + Math.sin(x * f * 2.3 + ph * 2) * amp * 0.4);
};

export const paintBed = (c: Ctx) => {
  SAND.forEach((col, n) => {
    c.fillStyle = col;
    for (let x = 0; x < VW; x += 2) {
      const y = driftTop(n, x);
      c.fillRect(x, y, 2, VH - y);
    }
    // each drift has a lit crest and a checkered foot where it meets the next, so the steps read as soft ripples
    const next = SAND[n + 1];
    c.fillStyle = next ?? SAND_LITE;
    for (let x = 0; x < VW; x += 2) {
      const y = driftTop(n, x);
      if (hash(x, n + 60) < 0.7) c.fillRect(x, y, 2, 1);
      if (next) {
        const y2 = driftTop(n + 1, x);
        if ((x / 2) % 2 === 0) c.fillRect(x, y2 - 2, 2, 1);
        if ((x / 2) % 4 === 1) c.fillRect(x, y2 - 4, 2, 1);
      }
    }
  });
  // the pool of light where the shafts reach the sand, between the column and the lion
  const pool = (cx: number, cy: number, rx: number, ry: number, col: string) => {
    c.fillStyle = col;
    for (let y = cy - ry; y < cy + ry; y++) {
      const d = (y + 0.5 - cy) / ry;
      const hw = rx * Math.sqrt(1 - d * d);
      for (let x = Math.round((cx - hw) / 2) * 2; x < cx + hw; x += 2) {
        const edge = Math.abs(x - cx) / hw;
        if (edge < 0.7 || (x / 2 + y) % 2 === 0) c.fillRect(x, y, 2, 1);
      }
    }
  };
  pool(176, 592, 60, 7, '#7dc0a8');
  pool(180, 592, 38, 4, '#8fcdb2');
  pool(120, 628, 50, 6, '#94d0b5');
  pool(232, 624, 44, 5, '#94d0b5');
  pool(190, 546, 46, 4, '#57a394');
  // long ripple bands of lighter sand, thin and level
  for (let i = 0; i < 40; i++) {
    const y = Math.round(530 + hash(i, 61) * 106);
    const x = hash(i, 63) * VW;
    const w = 10 + hash(i, 65) * 34;
    const col = y > 600 ? SAND_LITE : y > 572 ? '#93d0b6' : y > 550 ? '#7cc0a8' : '#5fab99';
    B(c, x, y, w, 1, col);
    B(c, x + 3, y + 1, w * 0.6, 0.5, y > 572 ? '#62a996' : '#458f88');
  }
  // pebbles and shell grit
  for (let i = 0; i < 26; i++) {
    const y = 530 + hash(i, 71) * 104;
    const x = hash(i, 73) * VW;
    B(c, x, y, 3, 1.5, '#3b837f');
    B(c, x, y, 2, 0.5, '#b4dfc6');
  }
  speckle(c, 0, 526, VW, 110, '#3f8a84', 80, 77);
  speckle(c, 0, 540, VW, 96, '#b4dfc6', 46, 79);
};

/* ---------- amphorae ---------- */

const PROFILE: readonly P[] = [[0, 0.8], [2, 2], [6, 5], [11, 7], [15, 7], [18, 5.5], [20, 2.8], [24, 2.6], [24.5, 3.8], [26, 3.8]];

/** An amphora whose pointed foot is at x, y and whose long axis runs at angle `deg` (-90 = standing upright). */
const amphora = (c: Ctx, x: number, y: number, deg: number, s = 1) => {
  const base = '#a9714b';
  const lite = '#cb9666';
  const dark = '#7a4c33';
  const deep = '#4a2f26';
  const a = (deg * Math.PI) / 180;
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  // the lit side is whichever flank faces up and to the left
  const up = 0.5 * sa - ca > 0 ? 1 : -1;
  const at = (u: number, v: number): P => [x + (u * ca - v * up * sa) * s, y + (u * sa + v * up * ca) * s];
  const band = (k0: number, k1: number, col: string, u0 = 0, u1 = 26) => {
    const pr = PROFILE.filter(([u]) => u >= u0 && u <= u1);
    poly(c, [...pr.map(([u, r]) => at(u, r * k0)), ...[...pr].reverse().map(([u, r]) => at(u, r * k1))], col, 0.5);
  };
  const line = (u0: number, v0: number, u1: number, v1: number, w: number, col: string) => {
    const [x0, y0] = at(u0, v0);
    const [x1, y1] = at(u1, v1);
    stroke(c, x0, y0, x1, y1, w, col, 0.5);
  };
  // handles, behind the neck
  for (const side of [1, -1]) {
    line(17.5, 5.5 * side, 22, 6.5 * side, 1.5, dark);
    line(22, 6.5 * side, 23.5, 3 * side, 1.5, dark);
    line(19.5, 4.2 * side, 22, 4.2 * side, 1.5, dark);
    line(18, 5.5 * side, 22, 6 * side, 0.5, side > 0 ? lite : base);
  }
  band(1, -1, base);
  band(0.25, 0.8, lite, 3, 19.5);
  band(-0.45, -1, dark, 2, 24);
  band(0.3, 0.75, lite, 20, 26);
  // the painted band at the shoulder, a thinner one on the belly, and the dark mouth
  line(16.5, -6.2, 16.5, 6.2, 1, deep);
  line(15, -6.6, 15, 6.6, 0.5, dark);
  line(8.5, -5.6, 8.5, 5.6, 0.5, dark);
  line(26, -3, 26, 3, 1, deep);
  line(24.5, -3.4, 24.5, 3.4, 0.5, dark);
};

/* ---------- the gondola ---------- */

const yAt = (pts: readonly P[], x: number): number => {
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    if (a && b && x >= a[0] && x <= b[0]) return a[1] + ((x - a[0]) / (b[0] - a[0])) * (b[1] - a[1]);
  }
  return pts[pts.length - 1]?.[1] ?? 0;
};
const run = (c: Ctx, pts: readonly P[], w: number, col: string, dy = 0) => {
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    if (a && b) stroke(c, a[0], a[1] + dy, b[0], b[1] + dy, w, col, 0.5);
  }
};

export const paintGondola = (c: Ctx) => {
  const hull = '#6b5237';
  const hullDark = '#4b3826';
  const hullDeep = '#35281d';
  const plank = '#8a6c46';
  const rim = '#b0935f';
  const bilge = '#2a2420';
  const thwart = '#84683f';
  // bow to the left with its iron, the stern running up behind the tower's plinth
  const far: P[] = [[112, 522], [122, 538], [140, 549], [166, 554], [200, 552], [236, 543], [262, 530], [282, 518]];
  const near: P[] = [[112, 524], [122, 542], [140, 556], [166, 563], [200, 562], [236, 553], [262, 540], [282, 528]];
  const keel: P[] = [[108, 530], [118, 556], [136, 571], [164, 578], [200, 577], [236, 568], [262, 554], [282, 540]];
  // the inside, seen over the near gunwale: dark bilge, ribs, four thwarts
  poly(c, [...far, ...[...near].reverse()], bilge);
  for (let x = 146; x < 276; x += 7) stroke(c, x, yAt(far, x) + 1.5, x - 1.5, yAt(near, x - 1.5), 0.5, hullDark, 0.5);
  run(c, far.slice(2), 0.5, hullDark, 3);
  for (const x of [158, 190, 222, 250]) {
    poly(c, [[x, yAt(far, x) + 1], [x + 9, yAt(far, x + 9) + 1], [x + 6.5, yAt(near, x + 6.5)], [x - 2.5, yAt(near, x - 2.5)]], thwart, 0.5);
    stroke(c, x + 0.5, yAt(far, x) + 1.5, x + 9, yAt(far, x + 9) + 1.5, 0.5, rim, 0.5);
    stroke(c, x + 9, yAt(far, x + 9) + 2, x + 7, yAt(near, x + 7) - 0.5, 0.5, hullDeep, 0.5);
  }
  // a little silt and one forgotten oar-rest (the forcola) on the near side
  B(c, 204, yAt(near, 204) - 5, 2, 5, plank);
  B(c, 203, yAt(near, 204) - 6, 4, 1.5, rim);
  // the hull below the near gunwale: three browns, plank lines following the sheer
  poly(c, [...near, ...[...keel].reverse()], hull);
  poly(c, [...near.map(([x, y]): P => [x, y + 8]).slice(1), ...[...keel].reverse().slice(0, 7)], hullDark);
  run(c, near, 0.5, hullDeep, 4.5);
  run(c, near.slice(1), 0.5, hullDeep, 9);
  run(c, near.slice(1), 0.5, plank, 2);
  run(c, keel.slice(1), 1, hullDeep, -0.5);
  for (let i = 0; i < 9; i++) {
    const x = 132 + i * 16 + hash(i, 87) * 6;
    B(c, x, yAt(near, x) + 2.5, 0.5, 2, hullDeep);
    B(c, x + 7, yAt(near, x + 7) + 5, 0.5, 4, hullDeep);
  }
  // both gunwales, the far one thinner
  run(c, far, 1, plank);
  run(c, near, 1.5, rim);
  run(c, near, 0.5, '#cdb079', -0.5);
  // the ferro: a tall blade of grey steel with a curled crest and six teeth toward the bow
  const iron = '#8e9a94';
  const ironLite = '#b9c4b8';
  const ironDark = '#56635f';
  poly(c, [[110, 532], [105, 520], [103.5, 508], [105, 500], [109, 496], [114, 496], [117, 499], [117, 503], [114, 504], [113, 501], [110, 502], [109, 508], [110, 520], [115, 531]], iron, 0.5);
  B(c, 104, 502, 1, 16, ironLite);
  B(c, 109, 496, 5, 0.5, ironLite);
  B(c, 108.5, 508, 1, 14, ironDark);
  for (let i = 0; i < 6; i++) {
    const y = 506 + i * 3.5;
    B(c, 98, y, 7, 1.5, iron);
    B(c, 98, y, 7, 0.5, ironLite);
    B(c, 97.5, y + 0.5, 1, 1, ironDark);
  }
  B(c, 109.5, 512, 5, 1.5, iron);
  // weed and silt on the hull
  for (let i = 0; i < 9; i++) B(c, 130 + hash(i, 81) * 130, 566 + hash(i, 83) * 8, 4 + hash(i, 85) * 6, 1, '#55674a');
};

/* ---------- the lion of St Mark ---------- */

/** The winged lion, couchant, facing the courier, a paw on the open Gospel: carved stone gone green in the water. */
const paintLion = (c: Ctx) => {
  const X = 226;
  const Y = 598;
  const base = '#9db3a4';
  const lite = '#bccdbb';
  const pale = '#dbe6d5';
  const shade = '#78938a';
  const dark = '#506c69';
  const ink = '#27403f';
  // tail: out behind the haunch, curling up to its tuft
  stroke(c, X + 80, Y - 5, X + 93, Y - 3, 2.5, shade, 0.5);
  stroke(c, X + 93, Y - 3, X + 96, Y - 13, 2.5, shade, 0.5);
  stroke(c, X + 80, Y - 6, X + 92, Y - 4, 0.5, lite, 0.5);
  poly(c, [[X + 94, Y - 12], [X + 98.5, Y - 14], [X + 99, Y - 21], [X + 96, Y - 25], [X + 93.5, Y - 19]], base, 0.5);
  stroke(c, X + 95, Y - 14, X + 96.5, Y - 23, 0.5, pale, 0.5);
  stroke(c, X + 97.5, Y - 15, X + 98, Y - 20, 0.5, dark, 0.5);

  // body: back, rump, belly
  poly(c, [[X + 26, Y - 30], [X + 44, Y - 31], [X + 62, Y - 28], [X + 76, Y - 27], [X + 85, Y - 20], [X + 88, Y - 8], [X + 86, Y], [X + 30, Y], [X + 26, Y - 12]], base);
  stroke(c, X + 44, Y - 30.5, X + 62, Y - 27.5, 1, lite, 0.5);
  stroke(c, X + 62, Y - 27.5, X + 76, Y - 26.5, 1, lite, 0.5);
  poly(c, [[X + 38, Y - 10], [X + 58, Y - 8], [X + 58, Y - 3], [X + 38, Y - 3]], shade);
  poly(c, [[X + 40, Y - 6], [X + 56, Y - 5], [X + 56, Y - 3], [X + 40, Y - 3]], dark);
  for (let i = 0; i < 4; i++) stroke(c, X + 44 + i * 4, Y - 24 + i * 0.5, X + 43 + i * 4, Y - 13, 0.5, shade, 0.5);
  // haunch and the hind leg folded forward under it
  disc(c, X + 72, Y - 13, 13, 13, lite);
  disc(c, X + 73.5, Y - 11, 12, 12, base);
  ring(c, X + 72, Y - 13, 13, 0.5, shade, 0.5);
  B(c, X + 60, Y - 2, 26, 2, shade);
  B(c, X + 50, Y - 6, 26, 6, base);
  B(c, X + 50, Y - 6, 24, 1, lite);
  B(c, X + 48, Y - 5, 6, 5, lite);
  B(c, X + 48, Y - 5, 6, 0.5, pale);
  B(c, X + 50, Y - 2.5, 0.5, 2.5, dark);
  B(c, X + 52, Y - 2.5, 0.5, 2.5, dark);
  B(c, X + 54, Y - 1, 22, 1, shade);

  // the wing: eight rows of feathers, each row three feathers long, shortest at the bottom
  const feather = (x0: number, y0: number, x1: number, y1: number, w: number, tone: string) => {
    poly(c, [[x0, y0 - w / 2 + 1], [x1 - 3, y1 - w / 2 + 1], [x1 + 0.5, y1 + 1], [x1 - 3, y1 + w / 2 + 1], [x0, y0 + w / 2 + 1]], dark, 0.5);
    poly(c, [[x0, y0 - w / 2], [x1 - 3, y1 - w / 2], [x1, y1], [x1 - 3, y1 + w / 2], [x0, y0 + w / 2]], tone, 0.5);
    stroke(c, x0, y0 - w / 2 + 0.25, x1 - 3, y1 - w / 2 + 0.25, 0.5, pale, 0.5);
  };
  poly(c, [[X + 38, Y - 46], [X + 56, Y - 44], [X + 54, Y - 29], [X + 36, Y - 30]], shade);
  for (let r = 6; r >= 0; r--) {
    const xl = X + 41 + r * 1.2;
    const xr = X + 99 - r * 7.6;
    const y0 = Y - 61 + r * 3.6;
    const yy = (x: number) => y0 - (x - xl) * 0.1 + (r > 4 ? (x - xl) * 0.06 : 0);
    const len = xr - xl;
    const m1 = xl + len * 0.42;
    const m2 = xl + len * 0.74;
    feather(m2 - 2, yy(m2 - 2), xr, yy(xr), 3.2, r % 2 ? base : shade);
    feather(m1 - 2, yy(m1 - 2), m2 + 1, yy(m2 + 1), 3.4, r % 2 ? lite : base);
    feather(xl, yy(xl), m1 + 1, yy(m1 + 1), 3.6, r % 2 ? pale : lite);
  }
  // the arm of the wing: up from the shoulder, then the long leading edge
  stroke(c, X + 37, Y - 34, X + 41, Y - 60, 5, dark, 0.5);
  stroke(c, X + 36.5, Y - 34, X + 40.5, Y - 61, 4.5, lite, 0.5);
  stroke(c, X + 35, Y - 36, X + 39, Y - 61, 1, pale, 0.5);
  stroke(c, X + 41, Y - 63, X + 98, Y - 68.5, 2, lite, 0.5);
  stroke(c, X + 41, Y - 64, X + 97, Y - 69.5, 0.5, pale, 0.5);
  for (let i = 0; i < 4; i++) stroke(c, X + 36.5 + i * 0.4, Y - 40 - i * 5, X + 40 + i * 0.4, Y - 41.5 - i * 5, 0.5, shade, 0.5);

  // fore legs stretched out toward the column; the near paw rests on the open book
  B(c, X + 8, Y - 10, 26, 4, shade);
  B(c, X + 4, Y - 10, 6, 4, base);
  disc(c, X + 33, Y - 9, 7, 9, base);
  B(c, X + 4, Y - 7, 32, 7, base);
  B(c, X + 4, Y - 7, 32, 1.5, lite);
  B(c, X + 9, Y - 1.5, 27, 1.5, shade);
  B(c, X - 1, Y - 7.5, 9, 7.5, lite);
  B(c, X - 1, Y - 7.5, 9, 1, pale);
  B(c, X + 1.5, Y - 3.5, 0.5, 3.5, dark);
  B(c, X + 4, Y - 3.5, 0.5, 3.5, dark);
  B(c, X - 12, Y - 3.5, 12, 3.5, pale);
  B(c, X - 12, Y - 1, 12, 1, shade);
  B(c, X - 6.25, Y - 3.5, 0.5, 3, dark);
  B(c, X - 11, Y - 2.5, 4, 0.5, shade);
  B(c, X - 5, Y - 2.5, 3.5, 0.5, shade);

  // the mane: overlapping pointed locks falling round the face and down the chest
  disc(c, X + 22, Y - 31, 15, 21, dark);
  disc(c, X + 24, Y - 14, 11, 11, dark);
  for (let j = 0; j < 9; j++) for (let i = 0; i < 8; i++) {
    const lx = X + 6 + i * 4.6 + (j % 2) * 2.3;
    const ly = Y - 52 + j * 5.2;
    const ex = (lx - (X + 22)) / 15.5;
    const ey = (ly + 3 - (Y - 27)) / 24;
    if (ex * ex + ey * ey > 1) continue;
    const fx = (lx - (X + 8)) / 10.5;
    const fy = (ly + 4 - (Y - 37)) / 13;
    if (fx * fx + fy * fy < 1) continue;
    const tone = hash(i, j + 110) < 0.3 ? lite : hash(i, j + 110) < 0.75 ? base : shade;
    const lock = (dx: number, dy: number, col: string) =>
      poly(c, [[lx - 2.5 + dx, ly - 0.5 + dy], [lx + 2 + dx, ly - 1.5 + dy], [lx + 2.5 + dx, ly + 4 + dy], [lx - 1 + dx, ly + 8.5 + dy], [lx - 2 + dx, ly + 3.5 + dy]], col, 0.5);
    lock(0.5, 1, dark);
    lock(0, 0, tone);
    stroke(c, lx - 2, ly, lx - 1.5, ly + 3.5, 0.5, tone === shade ? base : pale, 0.5);
    stroke(c, lx + 0.5, ly + 0.5, lx + 0.5, ly + 5, 0.5, tone === shade ? dark : shade, 0.5);
  }

  // the head, turned a little toward us: brow, long nose, muzzle, chin
  disc(c, X + 17, Y - 50.5, 3, 3, base, 0.5);
  B(c, X + 16.5, Y - 51, 1.5, 2, dark);
  poly(c, [[X + 8, Y - 51], [X + 15, Y - 51], [X + 18, Y - 45], [X + 18, Y - 32], [X + 14, Y - 25], [X + 7, Y - 23], [X + 2.5, Y - 24.5], [X + 0.5, Y - 28], [X - 2, Y - 31], [X - 2.5, Y - 36], [X + 1.5, Y - 40], [X + 3.5, Y - 46], [X + 5, Y - 50]], lite, 0.5);
  poly(c, [[X + 7, Y - 51], [X + 14, Y - 51], [X + 15.5, Y - 46], [X + 3.5, Y - 46]], pale, 0.5);
  poly(c, [[X + 12.5, Y - 41], [X + 18, Y - 42], [X + 18, Y - 32], [X + 14, Y - 25], [X + 10, Y - 26], [X + 11, Y - 32]], base, 0.5);
  B(c, X + 3, Y - 45.5, 13, 1.5, shade);
  B(c, X + 9.5, Y - 44, 4, 1.5, ink);
  B(c, X + 9.5, Y - 42.5, 4, 0.5, dark);
  B(c, X + 3, Y - 44, 2.5, 1.5, ink);
  poly(c, [[X + 5.5, Y - 44], [X + 9, Y - 44], [X + 6.5, Y - 35], [X + 1, Y - 35]], pale, 0.5);
  B(c, X + 8.5, Y - 42, 0.5, 6, shade);
  disc(c, X + 4.5, Y - 31, 5.5, 3.5, pale, 0.5);
  B(c, X - 2.5, Y - 36.5, 6, 2.5, dark);
  B(c, X + 0.5, Y - 36.5, 3, 0.5, shade);
  B(c, X + 2, Y - 34, 0.5, 3.5, dark);
  B(c, X - 1.5, Y - 30.5, 10, 0.5, dark);
  B(c, X + 8.5, Y - 30, 1, 1, dark);
  B(c, X + 5, Y - 33, 0.5, 0.5, shade);
  B(c, X + 6.5, Y - 32.5, 0.5, 0.5, shade);
  disc(c, X + 4.5, Y - 27, 4, 2.5, lite, 0.5);
  B(c, X + 2, Y - 24.5, 6, 0.5, shade);

  // moss on the back and the wing
  disc(c, X + 56, Y - 29, 6, 1.5, '#5d7a4c', 0.5);
  disc(c, X + 76, Y - 26.5, 4, 1.5, '#5d7a4c', 0.5);
  B(c, X + 57, Y - 28, 1, 4, '#4c6a40');
  disc(c, X + 66, Y - 66.5, 5, 1.5, '#5d7a4c', 0.5);
  B(c, X + 64, Y - 66, 1, 3.5, '#4c6a40');
};

/* ---------- the column ---------- */

const PETALS: readonly P[] = [[-2.5, 0], [2.5, 0], [0, -2.5], [0, 2.5]];

/** The broken Corinthian column the courier stands on: its top slab is at y = top, he stands at x = 54. */
const paintColumn = (c: Ctx, top: number) => {
  const pale = '#d6dbc8';
  const lite = '#b7c2af';
  const base = '#96a899';
  const shade = '#6e847b';
  const dark = '#4d645e';
  const deep = '#34494a';
  const cx = 46;
  const shaftTop = top + 58;
  const foot = 614;
  // it leans: the shaft steps a unit to the left every dozen rows on the way down
  const lean = (y: number) => -Math.floor((y - shaftTop) / 12);
  // the fluted shaft: seven flutes, lit from the left
  const flute: readonly (readonly [number, string])[] = [[1, deep], [1.5, shade], [2, base], [1.5, lite]];
  for (let y = shaftTop; y < foot; y++) {
    const x0 = cx - 21 + lean(y);
    let x = x0;
    for (let f = 0; f < 7; f++) {
      for (const [w, col] of flute) {
        const tone = f >= 5 && col === lite ? base : f >= 5 && col === base ? shade : f === 0 && col === lite ? pale : col;
        c.fillStyle = tone;
        c.fillRect(x, y, w, 1);
        x += w;
      }
    }
    c.fillStyle = dark;
    c.fillRect(x, y, 1, 1);
    c.fillStyle = deep;
    c.fillRect(x0 - 0.5, y, 0.5, 1);
  }
  // the rounded heads of the flutes under the necking
  for (let f = 0; f < 7; f++) {
    B(c, cx - 21 + f * 6, shaftTop, 6, 1.5, base);
    B(c, cx - 20 + f * 6, shaftTop + 1.5, 1, 0.5, base);
    B(c, cx - 16.5 + f * 6, shaftTop + 1.5, 1.5, 0.5, base);
  }
  // cracks, chips and weed on the shaft
  for (let i = 0; i < 14; i++) {
    const y = shaftTop + 8 + hash(i, 91) * (foot - shaftTop - 14);
    const x = cx - 20 + lean(y) + hash(i, 93) * 36;
    B(c, x, y, 2 + hash(i, 95) * 3, 1, deep);
    B(c, x + 1, y + 1, 1, 2, dark);
  }
  stroke(c, cx + 8, shaftTop + 4, cx + 4, shaftTop + 22, 0.5, deep, 0.5);
  stroke(c, cx + 4, shaftTop + 22, cx + 7, shaftTop + 34, 0.5, deep, 0.5);
  for (let i = 0; i < 8; i++) {
    const y = shaftTop + 6 + hash(i, 97) * 50;
    const x = cx - 22 + lean(y) + (i % 2) * 40 + hash(i, 99) * 4;
    disc(c, x, y, 3, 2.5, '#41604f', 0.5);
    disc(c, x + 1, y - 1, 1.5, 1.5, '#5d7a4c', 0.5);
  }

  /* the capital: a bell wrapped in two tiers of acanthus, stalks scrolling out to the corner volutes */
  const bellTop = top + 12;
  const bellBot = top + 52;
  for (let y = bellTop; y < bellBot; y++) {
    const k = (y - bellTop) / (bellBot - bellTop);
    const hw = 34 - 11 * Math.pow(k, 0.6);
    B(c, cx - hw + 1, y, hw * 2, 1, shade);
    B(c, cx + hw * 0.45 + 1, y, hw * 0.55, 1, dark);
  }
  for (let i = 0; i < 6; i++) B(c, cx - 14 + i * 6, bellTop + 2, 0.5, 20, dark);
  // necking and astragal
  B(c, cx - 24, bellBot, 48, 2, lite);
  B(c, cx - 24, bellBot, 48, 0.5, pale);
  B(c, cx - 25, bellBot + 2, 50, 2.5, base);
  B(c, cx - 25, bellBot + 2, 50, 0.5, lite);
  B(c, cx - 24, bellBot + 4.5, 48, 1.5, shade);
  for (let i = 0; i < 12; i++) B(c, cx - 23 + i * 4, bellBot + 2.5, 0.5, 1.5, shade);

  const volute = (x: number, y: number, r: number, dir: number) => {
    disc(c, x + 0.5, y + 1, r + 0.5, r + 0.5, deep, 0.5);
    disc(c, x, y, r, r, pale, 0.5);
    ring(c, x, y, r - 1, 1, lite, 0.5);
    ring(c, x, y, r - 2, 1, shade, 0.5);
    disc(c, x + dir * 0.5, y + 0.5, r - 4, r - 4, pale, 0.5);
    ring(c, x + dir * 0.5, y + 0.5, r - 4, 0.5, dark, 0.5);
    disc(c, x + dir * 0.5, y + 0.5, 1.25, 1.25, shade, 0.5);
    B(c, x + dir * 0.5 - 0.5, y, 1, 1, deep);
    // the scroll opens toward the stalk
    B(c, x - dir * (r - 2.5), y + 1, 1.5, r - 2, pale);
    B(c, x - dir * (r - 2.5) + (dir > 0 ? 1.5 : -0.5), y + 1.5, 0.5, r - 2.5, shade);
  };
  // stalks rising from behind the leaves: outer pair to the corners, inner pair to the middle
  const stalk = (x0: number, y0: number, x1: number, y1: number, tone: string) => {
    stroke(c, x0, y0 + 1, x1, y1 + 1, 2.5, deep, 0.5);
    stroke(c, x0, y0, x1, y1, 2.5, tone, 0.5);
    stroke(c, x0, y0 - 1, x1, y1 - 1, 0.5, pale, 0.5);
  };
  stalk(cx - 9, bellTop + 22, cx - 25, bellTop + 12, lite);
  stalk(cx + 11, bellTop + 22, cx + 27, bellTop + 12, base);
  stalk(cx - 3, bellTop + 22, cx - 8, bellTop + 12, lite);
  stalk(cx + 5, bellTop + 22, cx + 10, bellTop + 12, base);
  volute(cx - 8, bellTop + 7.5, 5.5, 1);
  volute(cx + 10, bellTop + 7.5, 5.5, -1);
  volute(cx - 31, bellTop + 9, 9, 1);
  volute(cx + 33, bellTop + 9, 9, -1);

  /** One acanthus leaf: x is its middle, y its top; the tip curls forward and throws a shadow. */
  const leaf = (x: number, y: number, w: number, h: number, tone: string, rib: string) => {
    const half = w / 2;
    const body = (dx: number, dy: number, col: string) =>
      poly(c, [[x - half * 0.7 + dx, y + h + dy], [x - half + dx, y + h * 0.62 + dy], [x - half * 0.85 + dx, y + h * 0.4 + dy], [x - half + dx, y + h * 0.22 + dy], [x - half * 0.6 + dx, y + 1 + dy], [x + half * 0.6 + dx, y + 1 + dy], [x + half + dx, y + h * 0.22 + dy], [x + half * 0.85 + dx, y + h * 0.4 + dy], [x + half + dx, y + h * 0.62 + dy], [x + half * 0.7 + dx, y + h + dy]], col, 0.5);
    body(0.5, 0, deep);
    body(-0.5, 0, deep);
    body(0, 0, tone);
    // lobes: cuts in from each edge and veins running up and out from the midrib
    for (const k of [0.3, 0.5, 0.7, 0.88]) {
      const yy = y + h * k;
      B(c, x - half, yy, 2, 1, deep);
      B(c, x + half - 2, yy, 2, 1, deep);
      stroke(c, x - 1, yy + 2, x - half + 2, yy - 1, 0.5, shade, 0.5);
      stroke(c, x + 1, yy + 2, x + half - 2, yy - 1, 0.5, shade, 0.5);
      B(c, x - half + 0.5, yy - 1.5, 1.5, 1, pale);
    }
    B(c, x - 0.5, y + 4, 1, h - 4, rib);
    B(c, x + 0.5, y + 4, 0.5, h - 4, shade);
    // the curled tip
    disc(c, x, y + 3, half * 0.7, 2, deep, 0.5);
    disc(c, x, y + 2, half * 0.7, 2, pale, 0.5);
    B(c, x - half * 0.4, y + 2.5, half * 0.8, 0.5, lite);
    B(c, x - 0.25, y + 0.5, 0.5, 3, shade);
  };
  for (const dx of [-17.5, -6, 6, 17.5]) leaf(cx + dx + 1, bellTop + 12, 12, 24, dx > 0 ? base : lite, dx > 0 ? lite : pale);
  for (const dx of [-21, -10.5, 0, 10.5, 21]) leaf(cx + dx + 1, bellBot - 17, 11, 17, dx > 6 ? base : lite, dx > 6 ? lite : pale);

  // the abacus: a moulded slab, corners chipped, a rosette on the middle of its edge
  B(c, cx - 37, top + 8, 76, 2, shade);
  B(c, cx - 36, top + 10, 74, 2, dark);
  B(c, cx - 41, top, 84, 8, lite);
  B(c, cx - 41, top, 84, 2, pale);
  B(c, cx - 41, top + 6, 84, 2, shade);
  B(c, cx - 41, top + 3.5, 84, 0.5, base);
  c.clearRect(cx + 40, top + 4, 3, 4);
  c.clearRect(cx + 41.5, top + 2.5, 1.5, 1.5);
  c.clearRect(cx - 41, top + 5.5, 2, 2.5);
  c.clearRect(cx - 12, top, 3, 1);
  c.clearRect(cx + 22, top, 5, 0.5);
  disc(c, cx + 1, top + 7.5, 5.5, 5, deep, 0.5);
  disc(c, cx + 1, top + 7, 5, 4.5, lite, 0.5);
  for (const [dx, dy] of PETALS) disc(c, cx + 1 + dx, top + 7 + dy, 2, 2, pale, 0.5);
  B(c, cx + 0.5, top + 3, 0.5, 8, shade);
  B(c, cx - 3, top + 6.75, 8, 0.5, shade);
  disc(c, cx + 1, top + 7, 1.25, 1.25, dark, 0.5);
  // cracks, stains and weed on the slab and capital
  for (let i = 0; i < 9; i++) B(c, cx - 38 + hash(i, 101) * 72, top + 2.5 + hash(i, 103) * 3, 2 + hash(i, 105) * 3, 0.5, shade);
  stroke(c, cx - 28, top + 1, cx - 25, top + 6, 0.5, dark, 0.5);
  stroke(c, cx + 16, top + 2, cx + 18.5, top + 7.5, 0.5, dark, 0.5);
  stroke(c, cx + 22, bellTop + 16, cx + 19, bellTop + 27, 0.5, deep, 0.5);
  disc(c, cx - 39, top + 8, 3, 2.5, '#41604f', 0.5);
  B(c, cx - 40, top + 9, 1, 7, '#41604f');
  B(c, cx - 38, top + 9, 1, 3, '#5d7a4c');
  disc(c, cx + 24, top + 8.5, 3.5, 2, '#41604f', 0.5);
  B(c, cx + 23, top + 9, 1, 5, '#41604f');
  disc(c, cx - 22, bellBot + 1, 4, 2, '#41604f', 0.5);
  B(c, cx - 23, bellBot + 2, 1, 6, '#41604f');
  disc(c, cx - 21, bellBot, 2, 1.5, '#5d7a4c', 0.5);
};

/** The lantern standing on the slab: brass frame and warm glass. The flame and its halo are painted live. */
export const LANTERN = { x: 24, y: 470 };
const paintLantern = (c: Ctx) => {
  const { x, y } = LANTERN;
  const brass = '#a8743a';
  const lite = '#dba85a';
  const dark = '#5e3d22';
  ring(c, x, y - 28, 4, 1.5, brass, 0.5);
  B(c, x - 4, y - 28.5, 1, 1.5, lite);
  B(c, x - 2, y - 25, 4, 2, dark);
  arch(c, x - 5, y - 23, 10, 4, 4, brass, 0.5);
  B(c, x - 3, y - 22.5, 2, 1, lite);
  B(c, x - 7, y - 19, 14, 2, brass);
  B(c, x - 7, y - 19, 14, 0.5, lite);
  B(c, x - 6, y - 17, 12, 14, '#f3c777');
  B(c, x - 6, y - 17, 1.5, 14, brass);
  B(c, x + 4.5, y - 17, 1.5, 14, dark);
  B(c, x - 0.5, y - 17, 1, 14, brass);
  B(c, x - 6, y - 17, 12, 1, dark);
  B(c, x - 7.5, y - 3, 15, 2, brass);
  B(c, x - 7.5, y - 3, 15, 0.5, lite);
  B(c, x - 6.5, y - 1, 13, 1, dark);
};

export const paintBedThings = (c: Ctx) => {
  const clay = '#3d2622';
  const stone = '#2a4344';
  const put = (ink: string, paint: (k: Ctx) => void) => c.drawImage(outlined(VW, VH, ink, paint), 0, 0);
  /** Sand heaped against whatever stands in it, so the thing reads as half buried. */
  const lip = (x: number, y: number, r: number, n: number) => {
    disc(c, x, y + 1.5, r, 2.5, SAND[n] ?? SAND_LITE);
    disc(c, x - 1, y + 0.5, r * 0.6, 1, SAND[n + 1] ?? SAND_LITE);
  };
  // soft shadows on the sand first, so the outlines stay on the things themselves
  const shadows: readonly (readonly [number, number, number])[] = [[84, 583, 11], [102, 597, 11], [150, 623, 20], [204, 609, 13], [272, 599, 52], [192, 578, 76], [36, 614, 30], [124, 603, 9]];
  for (const [x, y, r] of shadows) {
    disc(c, x + 3, y, r, 3, SAND_SHADOW);
    disc(c, x + 3, y + 0.5, r * 0.7, 2, '#347a78');
  }
  put(clay, (k) => amphora(k, 82, 590, -96, 1.12));
  lip(82, 583, 7, 2);
  put(clay, (k) => amphora(k, 107, 603, -116, 1.12));
  lip(104, 597, 7, 3);
  put(clay, (k) => amphora(k, 128, 581, 76, 0.9));
  lip(133, 601, 6, 3);
  put(stone, (k) => paintColumn(k, 470));
  put('#3a2416', paintLantern);
  put(clay, (k) => amphora(k, 172, 625, -166, 1.15));
  lip(163, 627, 6, 4);
  put(clay, (k) => amphora(k, 193, 617, -52, 1.15));
  lip(197, 611, 6, 3);
  put(stone, paintLion);
};
