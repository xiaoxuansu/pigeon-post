// The cast: courier, relay horse, living letterbox, kite, letter.
//
// The two animated bodies (courier, horse) are not painted rect by rect: each
// frame their parts (rows, capsules, discs, boxes, lines) are rasterised into
// a small grid of colour indices in local coordinates (x forward, y up from
// the feet), the grid gets an automatic one-pixel dark outline, and is then
// sent to the canvas as run-length rectangles. That keeps poses free (two-bone
// legs, swinging arms, streaming tails) while every pixel stays crisp.
//
// Weight: the painters keep a little memory of their subject between frames
// (how fast it rises or falls, how long it has been winding up, where its
// loose parts are) so robe hem, cap tails, satchel, mane and tail lag the body.
import { PAL, R, canvasOf } from './base';
import type { Ctx } from './base';

/* ---------- colour indices ---------- */

const OUT = 1, CAP = 2, CAPH = 3, ROBE = 4, ROBEL = 5, ROBES = 6, GREY = 7, GREYL = 8, GREYS = 9, BEAK = 10, BEAKS = 11;
const INK = 12, WHITE = 13, BAG = 14, BAGL = 15, BAGS = 16, GOLD = 17, CREAM = 18, CREAMS = 19, RED = 20, REDL = 21;
const COAT = 22, COATL = 23, COATS = 24, COATD = 25, MANE = 26, MANEH = 27, JADE = 28, JADES = 29, WOOD = 30, WOODL = 31;
const HOOF = 32, GOLDS = 33, REDD = 34, LEGN = 35, LEGNS = 36, OCHRE = 37, ROBEH = 38, ROBED = 39, REIN = 40, COATDD = 41, CAPT = 42;
const WOODS = 43, GREYH = 44, COATH = 45, MUZ = 46, IRON = 47, TAILA = 48, TAILB = 49, CAPR = 50, RIMP = 51, STRAP = 52, BELT = 53;
const COATR = 54, KOR = 55, JADEL = 56, CREAMH = 57, HOOFL = 58, EDGE = 255;

const COL: string[] = new Array<string>(256).fill('#ff00ff');
const setCols = (pairs: [number, string][]) => { for (const [k, v] of pairs) COL[k] = v; };
setCols([
  [OUT, '#17111a'], [EDGE, '#17111a'], [CAP, '#24242e'], [CAPT, '#18181f'], [CAPH, '#474d63'], [CAPR, '#b9ab9c'],
  [ROBEL, '#2c7c80'], [ROBE, '#1f5d66'], [ROBES, '#16444e'], [ROBED, '#0f2f39'], [ROBEH, '#5fb0a6'], [RIMP, '#f0d2a6'],
  [GREY, '#5c677d'], [GREYL, '#7b879d'], [GREYS, '#434c61'], [GREYH, '#b4bdcd'], [TAILA, '#6d7890'], [TAILB, '#4a546a'],
  [BEAK, '#f6953a'], [BEAKS, '#c9651f'], [INK, '#120e16'], [WHITE, '#ffffff'],
  [BAG, '#9a5c30'], [BAGL, '#c58a4e'], [BAGS, '#6b3d1e'], [STRAP, '#a9532c'], [BELT, '#7d4826'],
  [GOLD, '#f2c14e'], [GOLDS, '#b98420'], [CREAM, '#f6ecd4'], [CREAMS, '#cdb98e'], [CREAMH, '#fffaf0'],
  [RED, '#c8371b'], [REDL, '#ea5a2e'], [REDD, '#8f2414'], [REIN, '#b5301a'], [KOR, '#f79a3c'],
  [COAT, '#a5622e'], [COATL, '#c07f42'], [COATH, '#d39a58'], [COATR, '#ecbb78'], [COATS, '#7f4722'], [COATD, '#683a1b'], [COATDD, '#4f2b14'],
  [LEGN, '#a5622e'], [LEGNS, '#8a4e24'], [MUZ, '#c98f58'], [MANE, '#2b1b18'], [MANEH, '#5a3d30'], [HOOF, '#241815'], [HOOFL, '#4a3a34'],
  [JADE, '#4f9a7a'], [JADES, '#3a7a63'], [JADEL, '#7cc4a0'], [OCHRE, '#d8a542'], [WOOD, '#6e4224'], [WOODL, '#9a673c'], [WOODS, '#472816'], [IRON, '#d9c690'],
]);
// thin dark things that must not grow an outline of their own
const NO_EDGE = new Uint8Array(256);
for (const k of [OUT, REIN, EDGE]) NO_EDGE[k] = 1;
const COAT_GROUP = new Uint8Array(256);
for (const k of [COAT, COATL, COATS, COATH, MUZ]) COAT_GROUP[k] = 1;
const ROBE_GROUP = new Uint8Array(256);
for (const k of [ROBE, ROBEL, ROBES, ROBED, ROBEH]) ROBE_GROUP[k] = 1;
// what a material turns into where its top edge faces the dusk sky: a warm rim inside the outline
const SUNLIT = new Uint8Array(256);
for (const [k, v] of [
  [CAP, CAPR], [CAPT, CAPH], [CAPH, CAPR], [ROBE, ROBEH], [ROBES, ROBEL], [ROBEL, RIMP], [ROBEH, RIMP], [ROBED, ROBE],
  [GREY, GREYL], [GREYS, GREY], [GREYL, GREYH], [TAILA, GREYL], [BAG, BAGL], [BAGS, BAG],
  [COAT, COATH], [COATL, COATR], [COATH, COATR], [COATS, COAT], [LEGN, COATL], [MANE, MANEH], [WOOD, WOODL], [WOODS, WOOD], [MUZ, COATR],
] as const) SUNLIT[k] = v;

/* ---------- the raster grid ---------- */

const GW = 112, GH = 80, OX = 56, OY = 54;
const grid = new Uint8Array(GW * GH);
let bx0 = GW, by0 = GH, bx1 = -1, by1 = -1;
const TAU = Math.PI * 2;
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

const gClear = () => {
  if (bx1 >= bx0) for (let y = by0; y <= by1; y++) grid.fill(0, y * GW + bx0, y * GW + bx1 + 1);
  bx0 = GW; by0 = GH; bx1 = -1; by1 = -1;
};
const cell = (gx: number, gy: number) => (gx < 0 || gy < 0 || gx >= GW || gy >= GH ? 0 : grid[gy * GW + gx] ?? 0);
/** only: 0 = always, >0 = only over that index, -1 = only over nothing, -2 = only over the horse's coat, -3 = only over the robe, -4 = only over something. */
const put = (lx: number, ly: number, k: number, only = 0) => {
  const gx = OX + lx, gy = OY - 1 - ly;
  if (gx < 1 || gy < 1 || gx >= GW - 1 || gy >= GH - 1) return;
  const i = gy * GW + gx;
  if (only !== 0) {
    const cur = grid[i] ?? 0;
    if (only === -1 ? cur !== 0 : only === -2 ? COAT_GROUP[cur] !== 1 : only === -3 ? ROBE_GROUP[cur] !== 1 : only === -4 ? cur === 0 : cur !== only) return;
  }
  grid[i] = k;
  if (gx < bx0) bx0 = gx;
  if (gx > bx1) bx1 = gx;
  if (gy < by0) by0 = gy;
  if (gy > by1) by1 = gy;
};
const box = (x: number, y: number, w: number, h: number, k: number, only = 0) => {
  const x0 = Math.round(x), y0 = Math.round(y);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) put(x0 + i, y0 + j, k, only);
};
/** One row of pixels from x0 to x1 inclusive. */
const row = (y: number, x0: number, x1: number, k: number, only = 0) => { for (let x = x0; x <= x1; x++) put(x, y, k, only); };
const cap = (x0: number, y0: number, x1: number, y1: number, r0: number, r1: number, k: number, only = 0) => {
  const rm = Math.max(r0, r1);
  const xa = Math.floor(Math.min(x0, x1) - rm), xb = Math.ceil(Math.max(x0, x1) + rm);
  const ya = Math.floor(Math.min(y0, y1) - rm), yb = Math.ceil(Math.max(y0, y1) + rm);
  const dx = x1 - x0, dy = y1 - y0, dd = dx * dx + dy * dy;
  for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
    const qx = x + 0.5 - x0, qy = y + 0.5 - y0;
    let t = dd > 1e-6 ? (qx * dx + qy * dy) / dd : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const ex = qx - dx * t, ey = qy - dy * t, rr = r0 + (r1 - r0) * t;
    if (ex * ex + ey * ey <= rr * rr) put(x, y, k, only);
  }
};
const disc = (cx: number, cy: number, rx: number, ry: number, k: number, only = 0) => {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
    const ex = (x + 0.5 - cx) / rx, ey = (y + 0.5 - cy) / ry;
    if (ex * ex + ey * ey <= 1) put(x, y, k, only);
  }
};
/** A one-pixel line; with k2 and every, each every-th pixel is a stud of colour k2. */
const seg = (x0: number, y0: number, x1: number, y1: number, k: number, only = 0, k2 = 0, every = 0) => {
  let ax = Math.floor(x0), ay = Math.floor(y0);
  const bx = Math.floor(x1), by = Math.floor(y1);
  const dx = Math.abs(bx - ax), dy = -Math.abs(by - ay);
  const sx = ax < bx ? 1 : -1, sy = ay < by ? 1 : -1;
  let err = dx + dy;
  for (let guard = 0; guard < 110; guard++) {
    put(ax, ay, every > 0 && guard % every === 1 ? k2 : k, only);
    if (ax === bx && ay === by) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; ax += sx; }
    if (e2 <= dx) { err += dx; ay += sy; }
  }
};
/** Every empty cell that touches a painted one becomes the dark outline. */
const outline = () => {
  if (bx1 < bx0) return;
  const xa = Math.max(1, bx0 - 1), xb = Math.min(GW - 2, bx1 + 1), ya = Math.max(1, by0 - 1), yb = Math.min(GH - 2, by1 + 1);
  for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
    const i = y * GW + x;
    if (grid[i] !== 0) continue;
    const a = grid[i - 1] ?? 0, b = grid[i + 1] ?? 0, u = grid[i - GW] ?? 0, d = grid[i + GW] ?? 0;
    if ((a !== 0 && NO_EDGE[a] !== 1) || (b !== 0 && NO_EDGE[b] !== 1) || (u !== 0 && NO_EDGE[u] !== 1) || (d !== 0 && NO_EDGE[d] !== 1)) grid[i] = EDGE;
  }
  bx0 = xa; bx1 = xb; by0 = ya; by1 = yb;
};
/** Clean bands: a light band along the top edge of a material and a shadow band along its bottom edge. */
const rim = (mid: number, light: number, shadow: number, group: Uint8Array, topD: number, botD: number) => {
  for (let y = by0; y <= by1; y++) for (let x = bx0; x <= bx1; x++) {
    const i = y * GW + x;
    if (grid[i] !== mid) continue;
    let dn = 0;
    while (dn < botD && group[cell(x, y + 1 + dn)] === 1) dn++;
    let up = 0;
    while (up < topD && group[cell(x, y - 1 - up)] === 1) up++;
    if (dn < botD) grid[i] = shadow;
    else if (up < topD) grid[i] = light;
  }
};
/** After the outline: every pixel right under the top outline catches the dusk light, so the figure lifts off the scenery. */
const sunRim = () => {
  for (let y = by0 + 1; y <= by1; y++) for (let x = bx0; x <= bx1; x++) {
    const i = y * GW + x;
    const lit = SUNLIT[grid[i] ?? 0] ?? 0;
    if (lit !== 0 && grid[i - GW] === EDGE) grid[i] = lit;
  }
};
/** Row runs: used by the courier. Rows are sheared by the lean (the feet stay put, the head travels). */
const flushRows = (c: Ctx, X: number, Y: number, f: number, lean: number) => {
  if (bx1 < bx0) return;
  for (let gy = by0; gy <= by1; gy++) {
    const ly = OY - 1 - gy;
    const sh = Math.round(lean * Math.max(0, ly - 2) * 0.13);
    let gx = bx0;
    while (gx <= bx1) {
      const k = grid[gy * GW + gx] ?? 0;
      if (k === 0) { gx++; continue; }
      let e = gx + 1;
      while (e <= bx1 && grid[gy * GW + e] === k) e++;
      const a = gx - OX, b = e - OX;
      c.fillStyle = COL[k] ?? '#ff00ff';
      c.fillRect(f > 0 ? X + a + sh : X - b - sh, Y - ly - 1, b - a, 1);
      gx = e;
    }
  }
};
/** Column runs: used by the horse, whose whole body may pitch (each column slides up or down). */
const flushCols = (c: Ctx, X: number, Y: number, f: number, pitch: number, pivot: number) => {
  if (bx1 < bx0) return;
  for (let gx = bx0; gx <= bx1; gx++) {
    const lx = gx - OX;
    const off = Math.round((lx - pivot) * pitch);
    const sx = f > 0 ? X + lx : X - lx - 1;
    let gy = by0;
    while (gy <= by1) {
      const k = grid[gy * GW + gx] ?? 0;
      if (k === 0) { gy++; continue; }
      let e = gy + 1;
      while (e <= by1 && grid[e * GW + gx] === k) e++;
      c.fillStyle = COL[k] ?? '#ff00ff';
      c.fillRect(sx, Y - OY + gy - off, 1, e - gy);
      gy = e;
    }
  }
};

/* ---------- memory between frames ---------- */

// The game clock in seconds. The letterbox and kite painters are handed it every frame; the courier and the
// horse are not, so they read it here. If nobody has set it, one paint counts as one tick.
let clock = 0, clockOn = false;
const seeClock = (t: number) => { clock = t; clockOn = true; };

type Trk = { x: number; y: number; t: number };
/** Ticks since this subject was last painted, or -1 if this paint is a different subject (a specimen, a teleport, the first frame). */
const follow = (tr: Trk, x: number, y: number): number => {
  const near = Math.abs(x - tr.x) <= 26 && Math.abs(y - tr.y) <= 60;
  const dt = clockOn ? (clock - tr.t) * 60 : 1;
  tr.x = x; tr.y = y; tr.t = clock;
  return !near || dt < -0.01 || dt > 24 ? -1 : Math.max(0, dt);
};
/** A loose part: trails its target, and swings past it when the target changes (start, stop, landing). */
type Loose = { f: number; s: number };
const ease = (l: Loose, target: number, dt: number) => {
  if (dt < 0) { l.f = target; l.s = target; return; }
  l.f += (target - l.f) * (1 - Math.pow(0.55, dt));
  l.s += (target - l.s) * (1 - Math.pow(0.84, dt));
};
const swing = (l: Loose) => l.f + (l.f - l.s) * 0.9;

/** What the horse tells its rider: how the saddle moves this frame. */
const MT = { lift: 0, ext: 0, air: false, av: 0, landT: 99, rein: 0, gal: false };

/* ---------- the courier ---------- */

/**
 * charge (0..1), release (ticks since the letter left the hand) and vy (the controller's vertical speed, cells per
 * second, down positive) are optional: when the controller does not pass them the painter measures them itself.
 */
export type PigeonPose = { x: number; y: number; facing: number; squash: number; lean: number; phase: number; moving: boolean; grounded: boolean; mounted: boolean; charging: boolean; kite: boolean; climbing: boolean; charge?: number; release?: number; vy?: number };

type Anim = { av: number; airT: number; landT: number; charge: number; rel: number; lx: number; ly: number; tick: number; stop: number; still: boolean };
const AN: Anim = { av: 0, airT: 99, landT: 99, charge: 0, rel: 99, lx: 0, ly: 0, tick: 0, stop: 99, still: false };
const CS = { trk: { x: -999, y: -999, t: 0 }, airT: 99, landT: 99, chT: 0, relT: 99, stopT: 99, stillT: 0, wasCh: false, wasAir: false, wasMove: false, lx: { f: 0, s: 0 }, ly: { f: 0, s: 0 }, n: 0 };

/** One sleeve with a grey feather-hand at its end. A near arm is ringed in the robe's darkest tone where it lies on the body. */
const arm = (sx: number, sy: number, ex: number, ey: number, hx: number, hy: number, near: boolean) => {
  if (near) {
    cap(sx, sy, ex, ey, 3.0, 3.0, ROBED, -3);
    cap(ex, ey, hx, hy, 3.0, 2.6, ROBED, -3);
  }
  const sl = near ? ROBEL : ROBES;
  const mx = ex + (hx - ex) * 0.6, my = ey + (hy - ey) * 0.6;
  cap(sx, sy, ex, ey, 2.0, 2.0, sl);
  cap(ex, ey, mx, my, 2.0, 1.9, sl);
  if (near) { cap(sx, sy - 1, ex, ey - 1, 1.0, 1.0, ROBE, ROBEL); cap(ex, ey - 1, mx, my - 1, 1.0, 0.9, ROBE, ROBEL); }
  cap(mx, my, hx, hy, 1.6, 1.2, near ? GREYL : GREY);
  put(Math.floor(hx), Math.floor(hy), near ? GREYH : GREYL);
};
/** A spread wing: a fan of five stepped feathers in three rows (dark coverts, mid, light tips) on a short sleeve. open 0.5 = level, 1 = raised. */
const wing = (rx: number, ry: number, dir: number, near: boolean, open: number, flut: number) => {
  const o = clamp((open - 0.5) * 2, 0, 1);
  const a0 = ((-14 + 36 * o + flut * 9) * Math.PI) / 180, a1 = ((40 + 42 * o + flut * 9) * Math.PI) / 180;
  const RR = 9 + 3 * o;
  const kS = near ? GREY : GREYS, kM = near ? GREYL : GREY, kL = near ? GREYH : GREYL;
  for (let j = -6; j <= RR + 1; j++) for (let i = 0; i <= RR + 1; i++) {
    const dx = i + 0.5, dy = j + 0.5;
    const r = Math.hypot(dx, dy), th = Math.atan2(dy, dx);
    if (th < a0 || th > a1) continue;
    const f = ((th - a0) / (a1 - a0)) * 5;
    const fi = Math.min(4, Math.floor(f)), ff = f - fi;
    const Rf = RR - (4 - fi) * 1.4;
    if (r > Rf) continue;
    let k = r < Rf * 0.36 ? kS : r < Rf * 0.7 ? kM : kL;
    if (fi > 0 && ff < 0.24 && r > Rf * 0.42) k = near ? GREYS : TAILB; // the gap between two feathers
    put(Math.round(rx) + dir * i, Math.round(ry) + j, k);
  }
  if (near) cap(rx - dir, ry, rx + dir * 1.5, ry + 0.5, 3.0, 2.8, ROBED, -3);
  cap(rx - dir * 1.5, ry - 0.5, rx + dir * 1.5, ry + 0.8, 2.0, 1.9, near ? ROBEL : ROBES);
};
/** What the wind-up hand holds: the sealed letter (7 x 5) or the little kite. */
const heldThing = (x: number, y: number, kite: boolean) => {
  if (kite) {
    for (let i = 0; i <= 10; i++) {
      const w = i <= 4 ? i : Math.round(((10 - i) * 4) / 6);
      if (w > 0) {
        row(y + 5 - i, x - w, x - 1, i <= 4 ? KOR : RED);
        row(y + 5 - i, x + 1, x + w, i <= 4 ? REDL : REDD);
      }
      put(x, y + 5 - i, GOLD);
    }
    row(y + 1, x - 4, x + 4, GOLD);
    put(x - 4, y + 1, GOLDS); put(x + 4, y + 1, GOLDS); put(x, y + 1, CREAMH);
    // two ribbons
    put(x - 1, y - 6, RED); put(x - 1, y - 7, RED); put(x - 2, y - 8, RED); put(x - 2, y - 9, REDD); put(x - 1, y - 10, RED);
    put(x + 1, y - 6, GOLD); put(x + 2, y - 7, GOLD); put(x + 2, y - 8, GOLDS); put(x + 1, y - 9, GOLD);
  } else {
    box(x - 3, y - 2, 7, 5, CREAM);
    row(y + 2, x - 3, x + 3, CREAMH);
    row(y - 2, x - 3, x + 3, CREAMS);
    put(x - 3, y + 2, CREAMS); put(x + 3, y + 2, CREAMS);
    put(x - 2, y + 1, CREAMS); put(x + 2, y + 1, CREAMS);
    put(x - 1, y, CREAMS); put(x + 1, y, CREAMS);
    put(x, y, RED); put(x, y - 1, REDD);
  }
};

// the robe from hem to collar: one continuous bell, 15 wide at the hem, 12 at the shoulder
const ROBE_ROWS: readonly (readonly [number, number])[] = [
  [-7, 7], [-7, 7], [-7, 7], [-7, 7], [-7, 7], [-7, 6], [-7, 6], [-7, 6],
  [-6, 6], [-6, 6], [-6, 6], [-6, 6], [-6, 5], [-6, 5], [-6, 5], [-5, 4],
];
const I_BELT = 6, I_SH = 13, I_COLLAR = 15;
const rowI = new Int8Array(24), rowA = new Int8Array(24), rowB = new Int8Array(24);

/** The satchel: 7 x 6, rounded bottom corners, a dark flap over the top three rows, a gold clasp. */
const satchel = (x: number, y: number) => {
  box(x - 1, y - 1, 9, 8, OUT, -4);
  box(x, y + 1, 7, 5, BAG);
  row(y, x + 1, x + 5, BAG);
  row(y + 1, x + 1, x + 5, BAGL); put(x + 1, y + 2, BAGL);
  put(x + 6, y + 1, BAGS); put(x + 6, y + 2, BAGS); row(y, x + 4, x + 5, BAGS);
  for (let j = 3; j <= 5; j++) row(y + j, x, x + 6, BAGS);
  row(y + 5, x + 1, x + 5, BAG); // the flap's lit top
  put(x + 3, y + 3, GOLD); put(x + 3, y + 2, GOLDS);
};

/** The head: a big round dome straight on the collar, angry brow, pale cere, stout beak; the futou cap with its knob. */
const head = (hx: number, H: number) => {
  row(H, hx - 5, hx + 5, GREY);
  for (let j = 1; j <= 5; j++) row(H + j, hx - 6, hx + 6, GREY);
  // darker nape, lighter cheek
  for (let j = 0; j <= 5; j++) { put(hx - 6, H + j, GREYS); put(hx - 5, H + j, GREYS); }
  put(hx - 4, H, GREYS); put(hx - 4, H + 1, GREYS); put(hx - 3, H, GREYS);
  row(H, hx + 1, hx + 5, GREYL); row(H + 1, hx, hx + 6, GREYL); row(H + 2, hx + 1, hx + 4, GREYL);
  // eye under a slanted brow
  put(hx + 2, H + 3, WHITE); put(hx + 3, H + 3, INK); put(hx + 2, H + 2, INK); put(hx + 3, H + 2, INK);
  put(hx + 1, H + 4, INK); put(hx + 2, H + 4, INK); put(hx + 3, H + 4, INK); put(hx + 4, H + 3, INK);
  // cere and beak
  box(hx + 5, H + 2, 2, 2, GREYH);
  row(H + 2, hx + 7, hx + 9, BEAK);
  row(H + 1, hx + 7, hx + 8, BEAKS);
  // futou: a snug cap, a round knob at the back top
  row(H + 6, hx - 6, hx + 6, CAPT);
  row(H + 7, hx - 6, hx + 5, CAP);
  row(H + 8, hx - 6, hx + 3, CAP);
  box(hx - 6, H + 9, 5, 2, CAP);
  row(H + 11, hx - 5, hx - 3, CAP);
  row(H + 7, hx, hx + 4, CAPH); put(hx + 2, H + 8, CAPH); put(hx + 1, H + 8, CAPH);
  put(hx - 3, H + 10, CAPH); put(hx - 2, H + 10, CAPH); put(hx - 2, H + 9, CAPH);
  put(hx - 1, H + 8, CAPT); put(hx - 6, H + 8, CAPT);
};

const pigeonSide = (p: PigeonPose, A: Anim) => {
  const g = p.phase * TAU;
  const ride = p.mounted;
  const riding = ride && p.moving && p.grounded;
  const run = p.moving && p.grounded && !ride;
  const air = !p.grounded && !ride;
  const cg = Math.cos(g);
  const ch = p.charging ? A.charge : -1;
  const relK = A.rel < 3 ? 1 : A.rel < 7 ? 2 : A.rel < 11 ? 3 : 0;
  const takeoff = air && A.airT < 3 && A.av > 0.2;
  const falling = air && A.av < -0.25;
  const rising = air && A.av > 0.25;

  /* squash and stretch, in whole rows */
  let crouch = 0, stretch = 0;
  if (!ride) {
    crouch = clamp(Math.round(Math.max(0, -p.squash) * 11), 0, 3);
    stretch = clamp(Math.round(Math.max(0, p.squash) * 12), 0, 2);
    if (takeoff) stretch = 2;
    if (ch >= 0) crouch = Math.min(3, crouch + Math.round(ch * 3));
    if (relK === 1) stretch = Math.max(stretch, 1);
    if (relK === 3 && A.rel < 9) crouch = Math.max(crouch, 1);
  }
  /* the run: two strides a cycle; down after each contact, up and off the ground between */
  let bob = 0;
  if (run) {
    const b = -0.4 - 1.7 * Math.sin(g * 2 + 0.3);
    bob = Math.round(b);
    if (b < -1.7) crouch = Math.max(crouch, 1);
  }
  const flight = Math.max(0, bob);

  /* which robe rows this pose has */
  let n = 0;
  for (let i = 0; i < ROBE_ROWS.length; i++) {
    const r = ROBE_ROWS[i];
    if (!r) continue;
    if (ride && i < 5) continue; // seated: the skirt is the drape below
    if ((run || falling) && i < 2) continue; // the hem lifts off the legs
    if ((crouch >= 1 && i === 4) || (crouch >= 2 && i === 3) || (crouch >= 3 && i === 9)) continue;
    let a = r[0], b = r[1];
    if (!ride && i < I_BELT) {
      const d = (I_BELT - i) / I_BELT; // 1 at the hem, 0 at the belt
      a += Math.round(A.lx * 0.6 * d);
      b += Math.round(A.lx * 0.35 * d);
      if (crouch >= 2 && i <= 2) { a -= 1; b += 1; } // squashed wide
      if (stretch >= 2) a += 1; // stretched narrow
      if (falling && i <= 3) { a -= 1; b += 1; } // the hem balloons
      if (rising && i <= 1) { a += 1; b -= 1; } // the hem is still on its way up
      if (run && i <= 3 && cg > 0.5) b += 1; // the front knee opens the hem
    }
    rowI[n] = i; rowA[n] = a; rowB[n] = b; n++;
    if ((stretch >= 1 && i === 9) || (stretch >= 2 && i === 11)) { rowI[n] = i; rowA[n] = a; rowB[n] = b; n++; }
  }
  const y0 = ride ? 1 : run ? 4 + bob : falling ? 4 : 2;
  const H = y0 + n; // first row of the head
  let yBelt = y0 + 1, ySh = y0 + n - 3;
  for (let k = 0; k < n; k++) { if (rowI[k] === I_BELT) yBelt = y0 + k; if (rowI[k] === I_SH) ySh = y0 + k; }

  const open = air ? clamp(0.5 - A.av * 1.4, 0, 1) : 0;
  const wings = air && !takeoff && open >= 0.25 && ch < 0;
  const flut = wings && open > 0.8 ? ((A.tick / 3) & 1 ? 1 : -1) * 0.5 : 0;
  const braced = !ride && !air && crouch >= 2 && ch < 0 && relK === 0; // just landed: wings out low
  const rein = ride ? MT.rein : 0;
  const reach = ride && MT.air && MT.av < -0.3 ? 2 : 0;

  /* far arm, behind everything */
  if (ch >= 0) arm(3, ySh, 7, ySh + 0.5 + ch, 11.5, ySh + 1 + ch * 2, false); // pointing at the target
  else if (relK === 1 || relK === 2) arm(1, ySh, -4, ySh - 1, -8, ySh - 2.5, false); // flung back for balance
  else if (ride) arm(3, ySh, 6, ySh - 3, 9.5 + rein + reach, ySh - 5.5, false);
  else if (wings) wing(5, ySh + (open > 0.8 ? 2 : 0), 1, false, open, -flut);
  else if (run) {
    const s = cg;
    arm(2, ySh, 2 + s * 3, ySh - 3 + Math.abs(s), 2 + s * (s > 0 ? 8 : 7), ySh - 5.5 + Math.abs(s) * (s > 0 ? 4.5 : 2.5), false);
  } else if (braced) arm(2, ySh, 6, ySh - 2, 10, ySh - 3.5, false);

  /* legs and feet */
  if (!ride) {
    if (run) {
      for (const [hx, th, kl] of [[-2, g + Math.PI, BEAKS], [1, g, BEAK]] as const) {
        const fx = Math.round(hx + 6.5 * Math.cos(th));
        const lift = Math.round(Math.max(0, -Math.sin(th + 0.45)) * 4.5) + flight;
        const back = Math.cos(th) < -0.2 && lift > 0;
        cap(hx + 0.5, y0 - 0.5, fx + 0.5, lift + 1.5, 0.8, 0.8, kl);
        if (back) { box(fx - 1, lift, 2, 1, kl); put(fx - 2, lift - 1, kl); put(fx - 1, lift + 1, kl); } // kicked up behind, toes down
        else if (lift > 0) { box(fx, lift, 3, 1, kl); put(fx + 2, lift + 1, kl); } // swinging through, toes up
        else { box(fx - 1, 0, 4, 1, kl); put(fx - 1, 1, kl); } // heel down
      }
    } else if (takeoff) {
      // pushed off: legs straight down, toes pointing, trailing
      box(-3, -1, 1, y0 + 1, BEAKS); put(-4, -2, BEAKS); put(-3, -2, BEAKS);
      box(1, -1, 1, y0 + 1, BEAK); put(0, -2, BEAK); put(1, -2, BEAK);
    } else if (rising) {
      // tucked up under the hem as two claws
      box(-4, y0 - 1, 2, 1, BEAKS); put(-4, y0 - 2, BEAKS); put(-3, y0 - 2, BEAKS);
      box(1, y0 - 1, 2, 1, BEAK); put(1, y0 - 2, BEAK); put(2, y0 - 2, BEAK);
    } else if (falling) {
      // reaching down, toes spread for the landing
      box(-3, -1, 1, y0 + 1, BEAKS); row(-2, -4, -2, BEAKS); put(-5, -1, BEAKS); put(-1, -1, BEAKS);
      box(2, -1, 1, y0 + 1, BEAK); row(-2, 1, 3, BEAK); put(4, -1, BEAK); put(0, -1, BEAK);
    } else {
      const sp = crouch >= 2 ? 1 : 0;
      const liftB = relK === 1 ? 2 : 0; // the back foot comes off the ground as the throw goes
      put(-3 - sp - (liftB ? 1 : 0), 1 + liftB, BEAKS); row(liftB, -4 - sp - (liftB ? 1 : 0), -2 - sp - (liftB ? 1 : 0), BEAKS);
      put(2 + sp, 1, BEAK); row(0, 1 + sp, 3 + sp, BEAK);
    }
  }

  /* tail feathers: a small grey wedge low behind the hem */
  {
    const contact = run && Math.abs(Math.sin(g)) < 0.38 ? 1 : 0;
    const tx = ride ? 0 : Math.round(A.lx * 0.4) + (rowA[0] ?? -7) + 7;
    const ty = y0 + (ride ? 1 : 0) + contact + Math.round(A.ly * 0.4) - (ch >= 0 ? Math.round(ch * 2) : 0);
    row(ty + 2, -10 + tx, -8 + tx, TAILA);
    row(ty + 1, -11 + tx, -8 + tx, TAILA);
    row(ty, -12 + tx, -8 + tx, TAILB);
    put(-12 + tx, ty, GREYL); put(-11 + tx, ty + 1, GREYL);
  }

  /* robe: deep teal, lit front band, shadowed back, a dark scalloped hem and three folds below the belt */
  for (let k = 0; k < n; k++) {
    const i = rowI[k] ?? 0, a = rowA[k] ?? 0, b = rowB[k] ?? 0, y = y0 + k;
    const skirt = i < I_BELT;
    for (let x = a; x <= b; x++) {
      let col = x >= b - 2 ? ROBEL : x <= a + 1 ? ROBES : ROBE;
      if (k === 0 && !ride) col = x >= b - 2 ? ROBE : x <= a + 1 ? ROBED : ROBES; // the hem band
      else if (skirt && !ride && (x === -4 || x === -1 || x === 3)) col = k === 1 ? ROBED : ROBES; // folds
      if (i === I_BELT - 1) col = x >= b - 2 ? ROBE : ROBES; // the belt's shadow
      if (i === I_COLLAR) col = x <= a + 1 ? ROBEL : ROBEH; // round collar
      if (i === I_COLLAR - 1 && x >= -2 && x <= 3) col = ROBE; // its shadow on the chest
      put(x, y, col);
    }
  }
  if (ride) {
    // the skirt hangs down the horse's flank over the saddle-cloth; the near foot rests in its stirrup
    const drape: readonly (readonly [number, number])[] = [[-4, 5], [-3, 5], [-2, 5], [-1, 4], [-1, 4], [-1, 4], [0, 3], [0, 3]];
    drape.forEach(([a, b], j) => {
      for (let x = a; x <= b; x++) put(x, -j, j === 7 ? (x >= b - 1 ? ROBE : ROBED) : x >= b - 1 ? ROBEL : x <= a ? ROBES : x === 2 && j > 1 ? ROBES : ROBE);
    });
    put(1, -8, BEAKS);
    row(-9, 0, 3, BEAK);
    row(-10, -1, 3, IRON); put(-1, -9, IRON);
  }

  /* belt, strap with its shadow, badge */
  for (let x = -8; x <= 8; x++) put(x, yBelt, x <= -3 ? BAGS : BELT, -3);
  seg(4, ySh + 1, -5, yBelt + 1, STRAP, -3);
  seg(4, ySh, -5, yBelt, ROBED, -3);
  put(2, yBelt + 4, GOLD, -3); put(3, yBelt + 4, JADEL, -3); put(2, yBelt + 3, JADEL, -3); put(3, yBelt + 3, GOLDS, -3);

  /* satchel on the near hip, hung on the strap: it lags the body */
  {
    const sbx = Math.round(A.lx * 0.3), sby = Math.round(A.ly * 0.35) - (run ? Math.round(bob * 0.5) : 0) + (falling ? 1 : 0);
    satchel(-9 + sbx, (ride ? yBelt - 3 : yBelt - 5) + sby);
  }

  /* head and cap */
  const hx = ch >= 0 ? -Math.round(ch) : relK === 1 ? 1 : ride && MT.air && MT.av > 0.3 ? 1 : 0;
  head(hx, H);
  // the cap's two soft tails, hanging behind the nape
  {
    const tx = hx - 6.5, ty = H + 6.6;
    const flap = run || riding ? Math.sin(g * 2) * 0.9 : 0;
    const ribbon = (rx: number, ry: number, len: number, k: number) => {
      const dx = rx + A.lx * 1.15, dy = ry + A.ly * 1.2;
      const m = len / Math.max(1, Math.hypot(dx, dy));
      cap(tx, ty, tx + dx * m, ty + dy * m, 1.0, 0.85, k);
    };
    ribbon(-4.4, -3.2 - flap, 5.2, CAPT);
    ribbon(-2.4, -5.2 + flap, 5.8, CAP);
  }

  /* near arm, in front */
  if (ch >= 0) {
    // the wind-up: the hand travels from in front of the shoulder, up and over, to behind the cap
    const phi = (ch * 160 * Math.PI) / 180;
    const sx = -1, sy = ySh;
    const hxp = sx + 9 * Math.cos(phi), hyp = sy + 1 + 9 * Math.sin(phi);
    const ex = (sx + hxp) / 2 - Math.sin(phi) * 0.5, ey = (sy + hyp) / 2 + 1.5 + ch;
    const tr = ch > 0.85 && (A.tick >> 1) & 1 ? 1 : 0; // straining at full draw
    arm(sx, sy, ex, ey, hxp, hyp + tr, true);
    const ux = Math.cos(phi), uy = Math.sin(phi);
    if (p.kite) heldThing(Math.round(hxp + ux * 2), Math.round(hyp + uy * 2 + 9) + tr, true);
    else heldThing(Math.round(hxp + ux * 4), Math.round(hyp + uy * 3 + 1) + tr, false);
  } else if (relK === 1) arm(-1, ySh, 4, ySh + 1.5, 10.5, ySh + 2.5, true); // flung fully forward
  else if (relK === 2) {
    const t = (A.rel - 3) / 4;
    arm(-1, ySh, 3.5, ySh - 1 - t * 2, 9.5 - t * 2.5, ySh + 1 - t * 6, true); // following through, down and forward
  } else if (ride) arm(0, ySh, 3.5, ySh - 3.5, 7 + rein + reach, ySh - 6, true); // hand on the reins
  else if (wings) wing(-5, ySh + (open > 0.8 ? 2 : 0), -1, true, open, flut);
  else if (run) {
    const s = -cg; // opposite the near leg
    arm(0, ySh, s * 3, ySh - 3 + Math.abs(s), s * (s > 0 ? 9 : 7.5), ySh - 5.5 + Math.abs(s) * (s > 0 ? 5 : 2.5), true);
  } else if (braced) arm(0, ySh, -4, ySh - 2, -8.5, ySh - 3, true);
  else {
    // at rest (and tight to the body on the way up): a wide sleeve hanging at the side, the feather hand under the cuff
    const sw = Math.round(A.lx * 0.3);
    box(-5, ySh - 5, 1, 6, ROBED, -3);
    row(ySh - 6, -5, 0, ROBED, -3); put(0, ySh - 5, ROBED, -3);
    box(-4, ySh - 4, 4, 5, ROBEL);
    box(-1, ySh - 4, 1, 4, ROBE);
    row(ySh - 4, -4, -1, ROBE);
    box(-4 + sw, ySh - 6, 3, 2, GREYL); put(-4 + sw, ySh - 7, GREYL); put(-3 + sw, ySh - 7, GREY);
    put(-2 + sw, ySh - 6, GREY);
  }
};

/** Seen from behind on a ladder: the cap and its knob, two tails down the nape, the strap across the robe's back, the satchel on one hip, the tail fan, feather hands on the rails. */
const pigeonBack = (p: PigeonPose, A: Anim) => {
  const cyc = ((p.phase % 1) + 1) % 1;
  const key = A.still ? 1 : Math.floor(cyc * 4) & 3;
  const side = key === 0 ? 1 : key === 2 ? -1 : 0; // which hand is high: +1 the right one
  const up = side === 0 ? 1 : 0; // the passing keys pull the body up
  const tx = side; // the torso goes to the high hand
  const B = 3 + up, H = B + 16, ySh = B + 13;
  const sw = Math.round(A.lx); // loose parts swing to the other side, late
  // feet on the rungs: one a rung up with the knee out, the other reaching down
  for (const s of [-1, 1] as const) {
    const fy = side === s ? 0 : side === -s ? 5 : 2;
    const out = side === -s ? 2 : 0;
    const fx = s * (4 + out) + (s < 0 ? -1 : 0);
    seg(s * 3 + tx, B, fx, fy + 1, BEAKS);
    row(fy, fx - 1, fx + 1, BEAK);
  }
  // reaching arms: teal sleeves, grey feather hands on the rails
  for (const s of [-1, 1] as const) {
    const hy = side === s ? H + 12 : side === -s ? B + 11 : H + 4;
    const hxp = s > 0 ? 5 : -6;
    cap(s * 5 + tx, ySh, hxp, hy - 2, 2.1, 1.9, s < 0 ? ROBEL : ROBE);
    cap(s * 5 + tx, ySh - 1, hxp - s, hy - 3, 0.9, 0.8, s < 0 ? ROBE : ROBES);
    disc(hxp + 0.5, hy, 1.8, 1.8, s < 0 ? GREYL : GREY);
    put(hxp, hy + 1, GREYH);
  }
  // tail fan under the hem
  {
    const fx = tx - Math.sign(sw);
    row(B - 1, fx - 3, fx + 3, GREY); row(B - 2, fx - 2, fx + 2, GREY); row(B - 3, fx - 2, fx + 2, GREY); row(B - 4, fx - 1, fx + 1, GREYS);
    for (const x of [-2, 0, 2]) { put(fx + x, B - 1, GREYL); put(fx + x, B - 2, GREYL); put(fx + x, B - 3, GREYH); }
    put(fx - 3, B - 1, GREYS); put(fx + 3, B - 1, GREYS);
  }
  // the back of the robe: lit left edge, a fold down the middle, shadow on the right
  ROBE_ROWS.forEach(([a0], i) => {
    const a = a0 + tx, b = -a0 + tx;
    for (let x = a; x <= b; x++) {
      let col = x <= a + 1 ? ROBEL : x >= b - 2 ? ROBES : ROBE;
      if (i === 0) col = x <= a + 1 ? ROBE : x >= b - 2 ? ROBED : ROBES;
      else if (i < I_BELT && (x === tx - 4 || x === tx || x === tx + 3)) col = i === 1 ? ROBED : ROBES;
      else if (i > I_BELT && i < I_COLLAR && x === tx) col = ROBES;
      if (i === I_COLLAR) col = ROBEH;
      put(x, B + i, col);
    }
  });
  row(B + I_BELT, -7 + tx, 7 + tx, BELT, -3);
  seg(-5 + tx, B + 14, 4 + tx, B + 7, STRAP, -3);
  seg(-5 + tx, B + 13, 4 + tx, B + 6, ROBED, -3);
  // satchel on the right hip
  satchel(2 + tx + sw, B + 1 + (Math.abs(sw) > 1 ? 1 : 0));
  // the head from behind: a rim of grey nape, the cap over it, the knob on top
  const hx = tx;
  row(H, hx - 5, hx + 5, GREY);
  for (let j = 1; j <= 2; j++) row(H + j, hx - 6, hx + 6, GREY);
  for (let j = 0; j <= 2; j++) { put(hx - 6, H + j, GREYL); put(hx - 5, H + j, GREYL); put(hx + 5, H + j, GREYS); put(hx + 6, H + j, GREYS); }
  for (let j = 3; j <= 7; j++) row(H + j, hx - 6, hx + 6, CAP);
  row(H + 8, hx - 5, hx + 5, CAP);
  row(H + 3, hx - 6, hx + 6, CAPT);
  box(hx - 2, H + 9, 5, 2, CAP);
  row(H + 11, hx - 1, hx + 1, CAP);
  for (let j = 4; j <= 7; j++) { put(hx - 5, H + j, CAPH); put(hx + 6, H + j, CAPT); }
  put(hx - 4, H + 7, CAPH); put(hx - 1, H + 10, CAPH); put(hx - 1, H + 9, CAPH);
  put(hx - 3, H + 8, CAPT); put(hx + 3, H + 8, CAPT); // where the knob is tied
  // the two tails hang down the nape and swing with the climb
  for (const s of [-1, 1] as const) {
    const x0 = hx + s * 2 + 0.5, x1 = hx + s * 3.2 + 0.5 + sw * 0.8;
    cap(x0, H + 4, x1, H - 2.5, 2.0, 1.9, OUT, -4);
    cap(x0, H + 4, x1, H - 2.5, 1.0, 0.9, CAP);
  }
  put(hx - 2, H + 1, CAPH, CAP); put(hx + 3, H + 1, CAPH, CAP);
};

/** How high the saddle carries the rider above the hooves, less the 21 the controller already allows. */
const SEAT_DY = 8;

/** The courier in Tang dress: black futou cap, teal round-collared robe, brown satchel on a strap. */
export const paintPigeon = (c: Ctx, p: PigeonPose) => {
  gClear();
  const air = !p.grounded && !p.mounted && !p.climbing;
  const run = p.moving && p.grounded && !p.mounted && !p.climbing;
  const riding = p.mounted && p.moving && p.grounded;
  const prevY = CS.trk.y;
  const dt = follow(CS.trk, p.x, p.y);
  const A = AN;

  /* how fast he rises or falls (in pixels a tick, as a share of a full-speed jump) */
  let av = air ? (p.squash >= 0.15 ? 0.9 : -1) : 0;
  if (p.vy !== undefined) av = clamp((-p.vy * 16) / 60 / 2.5, -1, 1);
  else if (dt > 0) av = clamp((prevY - p.y) / dt / 2.5, -1, 1);
  else if (dt === 0) av = A.av;
  if (!air) av = 0;

  /* timers */
  if (dt < 0) {
    CS.airT = 99; CS.landT = 99; CS.relT = 99; CS.stopT = 99; CS.stillT = 0;
    CS.chT = p.charging ? 22 : 0;
  } else {
    CS.airT = air ? (CS.wasAir ? CS.airT + dt : 0) : 99;
    CS.landT = !air && CS.wasAir ? 0 : CS.landT + dt;
    CS.chT = p.charging ? (CS.wasCh ? CS.chT + dt : 0) : 0;
    CS.relT = !p.charging && CS.wasCh ? 0 : CS.relT + dt;
    CS.stopT = !p.moving && CS.wasMove && p.grounded && !p.mounted ? 0 : CS.stopT + dt;
    CS.stillT = p.climbing && Math.abs(prevY - p.y) < 0.01 ? CS.stillT + dt : 0;
  }
  CS.wasAir = air; CS.wasCh = p.charging; CS.wasMove = p.moving;
  CS.n++;
  A.av = av;
  A.airT = CS.airT;
  A.landT = CS.landT;
  A.charge = p.charging ? clamp(p.charge ?? CS.chT / 27, 0, 1) : 0;
  A.rel = p.release ?? CS.relT;
  A.tick = clockOn ? Math.floor(clock * 60 + 0.5) : CS.n;
  A.stop = CS.stopT;
  A.still = CS.stillT > 3;
  const relK = p.charging ? 0 : A.rel < 3 ? 1 : A.rel < 7 ? 2 : A.rel < 11 ? 3 : 0;

  /* where the loose parts want to be: behind a moving body, above a falling one */
  let tlx = 0, tly = 0;
  if (p.climbing) {
    const key = A.still ? 1 : Math.floor((((p.phase % 1) + 1) % 1) * 4) & 3;
    tlx = key === 0 ? -2 : key === 2 ? 2 : 0;
  } else if (p.charging) tlx = 2 * A.charge;
  else if (relK === 1) tlx = -2.5;
  else if (relK === 2) tlx = 3;
  else if (run || riding) { tlx = -3.5; tly = 0.6; }
  else if (air) { tlx = p.moving ? -1 : 0; tly = -av * 3; }
  if (p.mounted && MT.air) tly = -MT.av * 2.5;
  ease(CS.lx, tlx, dt);
  ease(CS.ly, tly, dt);
  A.lx = clamp(swing(CS.lx), -4.5, 4.5);
  A.ly = clamp(swing(CS.ly), -4, 4);

  if (p.climbing) pigeonBack(p, A);
  else pigeonSide(p, A);
  outline();
  sunRim();

  let lean = 0, dy = 0;
  if (!p.climbing) {
    lean = p.lean * (p.facing < 0 ? -1 : 1); // forward is positive from here on
    if (p.charging) lean = -1.4 * A.charge; // coiling back as the power builds
    else if (relK === 1) lean = 1.5;
    else if (relK === 2) lean = 0.9;
    else if (relK === 3) lean = 0.25;
    else if (run) lean = Math.max(lean, 0.7) + 0.4;
    else if (riding) lean += 0.9 + 0.35 * MT.ext;
    else if (air) lean += av > 0 ? 0.4 : -0.3;
    else if (A.stop < 7 && !p.mounted) lean -= 0.75 * (1 - A.stop / 7); // braking: back on the heels
    if (p.mounted) {
      // the rider follows the saddle one key late, and rides the jump
      dy = -SEAT_DY - MT.lift;
      if (MT.gal && !MT.air) dy -= Math.max(0, Math.round(MT.ext * 1.3 + 0.2));
      if (MT.air) {
        if (MT.av > 0.3) { dy += 2; if (!p.charging && relK === 0) lean = 1.8; } // crouched over the neck
        else if (MT.av < -0.3) { if (!p.charging && relK === 0) lean = -0.7; } // leaning back for the landing
        else dy -= 1;
      } else if (MT.landT < 3) dy += 2;
    }
  }
  flushRows(c, p.x, p.y + dy, p.facing, lean);
};

/* ---------- the relay horse ---------- */

/** A two-bone leg from hip to fetlock; the joint bends toward dir. A muscled upper leg, a thinner cannon, a joint bump, a dark hoof. */
const leg = (hx: number, hy: number, tx: number, ty: number, dir: number, ku: number, kl: number, r0: number, r1: number) => {
  const L1 = 9.9, L2 = 9.6, full = L1 + L2 - 0.05;
  let dx = tx - hx, dy = ty - hy;
  let d = Math.hypot(dx, dy);
  let s = 1;
  if (d > full) {
    const m = full * 1.08;
    if (d > m) { dx *= m / d; dy *= m / d; d = m; }
    s = d / full;
  }
  if (d < 2) d = 2;
  const l1 = L1 * s, l2 = L2 * s;
  const a = (d * d + l1 * l1 - l2 * l2) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const ux = dx / d, uy = dy / d;
  let px = -uy, py = ux;
  if (px * dir < 0 || (px === 0 && py > 0)) { px = -px; py = -py; }
  const kx = hx + ux * a + px * h, ky = hy + uy * a + py * h;
  const ex = hx + dx, ey = hy + dy;
  cap(kx, ky, ex, ey, 1.6, 1.45, kl);
  cap(hx, hy, kx, ky, r0, r1, ku);
  disc(kx, ky, 2.0, 2.0, ku);
  disc(ex, ey + 0.4, 1.8, 1.6, kl); // fetlock
  const fx = Math.floor(ex), fy = Math.floor(ey - 2.4);
  box(fx - 2, fy, 4, 2, HOOF);
  put(fx + 1, fy + 1, HOOFL);
};

/** One hoof's path over a stride: on the ground from front to back, then lifted, folded and carried forward. */
const gait = (ph: number, reach: number, high: number): [number, number] => {
  const t = ((ph % 1) + 1) % 1;
  const ST = 0.3;
  if (t < ST) return [reach - 2 * reach * (t / ST), 0];
  const u = (t - ST) / (1 - ST);
  const sm = u * u * (3 - 2 * u);
  return [-reach + 2 * reach * sm + Math.sin(Math.PI * u) * -1.5, high * Math.pow(Math.sin(Math.PI * u), 0.75)];
};
const stride = (phase: number) => Math.cos(TAU * (phase - 0.32)); // +1 at full stretch, -1 gathered in the air

const HS = { trk: { x: -999, y: -999, t: 0 }, airT: 99, landT: 99, wasAir: false, flow: { f: 0, s: 0 }, av: 0 };
type HorsePose = { phase: number; gal: boolean; air: boolean; av: number; landT: number; flow: number };

const horseRaster = (h: HorsePose) => {
  const { phase, gal, air, av, landT } = h;
  const g = phase * TAU;
  const e = gal ? stride(phase) : 0;
  const lift = gal ? Math.round(0.5 - 1.5 * e) : 0; // the back rises as the legs gather, drops at full stretch
  const len = gal ? Math.round(0.5 + 1.5 * e) : air ? 1 : 0; // and the body lengthens
  const dip = !air && landT < 2 ? 3 : !air && landT < 4 ? 1 : 0; // the forehand takes the landing
  const ry = 22 + lift + (gal && e < -0.45 ? 1 : 0), fy = 22 + lift - dip;
  const flow = h.flow;
  const fast = flow > 0.5;

  // hips and hoof targets
  const hHNx = -13.5, hHFx = -10, hFNx = 10.5 + len, hFFx = 7.5 + len;
  const hHy = ry - 3, hFy = fy - 5;
  let tHNx = hHNx - 2, tHNy = 2.4, tHFx = hHFx + 2.5, tHFy = 2.4, tFNx = hFNx + 0.5, tFNy = 2.4, tFFx = hFFx - 2, tFFy = 2.4;
  if (air) {
    // take-off (av 1): hinds thrust out behind, fores folded to the chest; apex (0): all tucked; descent (-1): fores reaching, hinds folded
    const u = Math.max(0, av), d = Math.max(0, -av), m = 1 - u - d;
    const hx = -8 * u - 1 * m + 3 * d, hy = -17 * u - 9 * m - 8 * d;
    const fx = 4 * u + 3 * m + 8 * d, fyy = -7 * u - 8 * m - 16.5 * d;
    tHNx = hHNx + hx; tHNy = hHy + hy; tHFx = hHFx + hx + 2; tHFy = hHy + hy + 1.2;
    tFNx = hFNx + fx; tFNy = hFy + fyy; tFFx = hFFx + fx + 2.2; tFFy = hFy + fyy + 1.2;
  } else if (landT < 4 && h.flow > 0.3) {
    // touchdown: the fores are planted, the hinds are still coming down
    tFNx = hFNx + 5; tFFx = hFFx + 8;
    tHNx = hHNx + 2; tHNy = 2.4 + (4 - landT) * 1.6; tHFx = hHFx + 4; tHFy = 2.4 + (4 - landT) * 2;
  } else if (gal) {
    // four separate footfalls: far hind, near hind, far fore, near fore, then all four off the ground
    const a = gait(phase, 11, 7), b = gait(phase - 0.125, 11, 7), cc = gait(phase - 0.3, 11.5, 8.5), d = gait(phase - 0.425, 11.5, 8.5);
    tHFx = hHFx - 1 + a[0]; tHFy = 2.4 + a[1];
    tHNx = hHNx - 1 + b[0]; tHNy = 2.4 + b[1];
    tFFx = hFFx + 1 + cc[0]; tFFy = 2.4 + cc[1];
    tFNx = hFNx + 1 + d[0]; tFNy = 2.4 + d[1];
  }

  /* far legs: one shade darker than the coat */
  leg(hHFx, hHy, tHFx, tHFy, -1, COATS, COATD, 2.9, 1.9);
  leg(hFFx, hFy, tFFx, tFFy, 1, COATS, COATD, 2.5, 1.8);

  /* tail: hangs at rest, streams behind at speed; each joint follows the croup one key later than the last */
  {
    const dx0 = -19, dy0 = ry + 4.5;
    const hang: readonly (readonly [number, number, number])[] = [[0, 0, 2.0], [-3, -2.5, 2.4], [-4.6, -9, 3.0], [-5, -15.5, 3.4], [-4.2, -20.5, 1.6]];
    const fly: readonly (readonly [number, number, number])[] = [[0, 0, 2.0], [-4.5, 1.2, 2.4], [-9.5, 0.6, 3.0], [-14, -0.6, 3.3], [-18, -1.2, 1.4]];
    const pts: [number, number, number][] = [];
    for (let i = 0; i < 5; i++) {
      const a = hang[i], b = fly[i];
      if (!a || !b) continue;
      const w = gal ? -1.6 * stride(phase - 0.125 * i) * (i / 3) : 0; // the wave runs down the tail
      const up = air ? -av * i * 1.3 : 0; // falling: it streams up; rising: it trails down
      pts.push([dx0 + a[0] + (b[0] - a[0]) * flow, dy0 + a[1] + (b[1] - a[1]) * flow + (w + up) * flow, a[2] + (b[2] - a[2]) * flow]);
    }
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1];
      if (a && b) cap(a[0], a[1], b[0], b[1], a[2], b[2], MANE);
    }
    for (let i = 1; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1];
      if (!a || !b) continue;
      seg(a[0] + (fast ? 0 : 1), a[1] + (fast ? 1 : 0), b[0] + (fast ? 0 : 1), b[1] + (fast ? 1 : 0), MANEH, MANE);
      if (i >= 2) seg(a[0] - (fast ? 0 : 1.6), a[1] - (fast ? 1.6 : 0), b[0] - (fast ? 0 : 1.2), b[1] - (fast ? 1.2 : 0), MANEH, MANE);
    }
  }

  /* body, neck, head */
  const nodx = gal ? 1.6 * e : air ? (av > 0 ? 1.5 : -0.5) : 0;
  const nody = gal ? -2.4 * e : air ? (av > 0 ? -1.2 : 1) : -dip * 0.3;
  const n0x = 11 + len, n0y = fy + 3;
  const px = 20.5 + len + nodx, py = fy + 14.5 + nody; // the poll
  const hdx = 0.82, hdy = -0.572, nx = 0.572, ny = 0.82; // the head's axis and its normal
  const p1x = px + 1.4, p1y = py - 0.6;
  const mx = p1x + hdx * 8.6, my = p1y + hdy * 8.6;
  const earBack = fast || air ? -1 : 0;
  box(Math.round(px + 1) + earBack, Math.round(py + 3), 2, 4, COATD); // far ear
  cap(8 + len, fy, -9, ry, 7.3, 6.5, COAT); // barrel: deep chest, the belly rising to the flank
  disc(-12, ry + 1.2, 7.6, 7.7, COAT); // haunch, standing above the back
  disc(-9, ry - 3, 5.2, 4.6, COAT); // stifle
  disc(10 + len, fy + 0.3, 6.6, 8.3, COAT); // chest
  disc(7 + len, fy + 4.6, 5, 4.6, COAT); // withers
  cap(n0x, n0y, px, py, 6.0, 4.0, COAT); // neck
  disc((n0x + px) / 2 - 1.6, (n0y + py) / 2 + 1.4, 4.6, 4.6, COAT); // arched crest
  cap(p1x, p1y, mx, my, 4.2, 3.0, COAT); // head
  disc(p1x + hdx * 2.4 - 0.9, p1y + hdy * 2.4 - 2.2, 3.9, 3.9, COAT); // round jaw
  rim(COAT, COATL, COATS, COAT_GROUP, 2, 3);
  // near ear
  {
    const ex = Math.round(px - 1.5) + earBack, ey = Math.round(py + 3);
    box(ex, ey, 3, 2, COAT); box(ex + (earBack ? 0 : 1), ey + 2, 2, 2, COAT); put(ex + (earBack ? 0 : 1), ey + 4, COAT);
    put(ex + 1, ey + 1, COATD); put(ex + 1, ey + 2, COATD);
  }
  // muscle: the haunch's inner curve, the shoulder, round highlights on rump and shoulder
  seg(-6.5, ry + 4, -5.5, ry - 1, COATS, COAT); seg(-5.5, ry - 1, -7.5, ry - 5, COATS, COAT);
  seg(13 + len, fy + 5, 14.5 + len, fy - 2, COATS, COAT);
  disc(-13, ry + 3, 3.4, 2.6, COATL, COAT);
  disc(-13.6, ry + 3.8, 1.7, 1.1, COATH, COATL);
  disc(10.5 + len, fy + 1.5, 2.4, 3.0, COATL, COAT);
  // the jaw's shadow on the neck
  seg(n0x + 4.5, n0y + 1, n0x + 7.2, n0y + 5.5, COATS, COAT);
  // muzzle: a lighter band, a nostril, the line of the mouth
  disc(mx + hdx * 0.2, my + hdy * 0.2, 3.1, 3.1, MUZ, -2);
  {
    const qx = Math.floor(mx + hdx * 1.4 + nx * 1.0), qy = Math.floor(my + hdy * 1.4 + ny * 1.0);
    put(qx, qy, INK, MUZ); put(qx - 1, qy, COATD, MUZ);
    const lx = Math.floor(mx - nx * 1.6 - hdx * 0.6), ly = Math.floor(my - ny * 1.6 - hdy * 0.6);
    put(lx, ly, COATD, MUZ); put(lx + 1, ly, COATD, MUZ);
  }

  /* near legs: the coat above, a shade darker below the knee */
  leg(hHNx, hHy, tHNx, tHNy, -1, LEGN, LEGNS, 3.3, 2.0);
  leg(hFNx, hFy, tFNx, tFNy, 1, LEGN, LEGNS, 2.8, 1.9);

  /* mane: a thick dark crest with a stepped lower edge, tufts that lift at full stretch; a forelock */
  {
    const cx0 = px - 2.4, cy0 = py + 1.8, cx1 = n0x - 5.2, cy1 = n0y + 5.6;
    cap(cx0, cy0, cx1, cy1, 1.9, 2.0, MANE);
    for (let i = 0; i < 5; i++) {
      const t = i / 4;
      const ax = cx0 + (cx1 - cx0) * t, ay = cy0 + (cy1 - cy0) * t;
      const up = gal ? 1.6 * stride(phase - 0.06 * i - 0.1) : air ? -av * 2 : 0;
      cap(ax, ay, ax - 1.6 - 3.4 * flow, ay - 1.4 + (2.0 + up) * flow, 1.4, 0.9 - 0.2 * flow, MANE);
      put(Math.floor(ax - 0.5), Math.floor(ay + 0.8), MANEH, MANE);
    }
    cap(px + 0.2, py + 3.4, px + 3.2 - flow * 1.6, py + 1.4 + flow, 1.3, 1.0, MANE); // forelock
    put(Math.floor(px + 1), Math.floor(py + 3.6), MANEH, MANE);
  }

  /* bridle: red noseband, cheek-piece, browband and throat-lash, gold at the junctions */
  const bcx = mx - hdx * 3.2, bcy = my - hdy * 3.2;
  seg(bcx - nx * 4.2, bcy - ny * 4.2, bcx + nx * 4.2, bcy + ny * 4.2, RED, -2);
  const qx = p1x + hdx * 0.6, qy = p1y + hdy * 0.6;
  seg(bcx + nx * 0.8, bcy + ny * 0.8, qx + nx * 0.8, qy + ny * 0.8, RED, -2);
  seg(qx - nx * 0.5, qy - ny * 0.5, qx + nx * 4.6, qy + ny * 4.6, RED, -2); // browband
  seg(qx + nx * 0.8, qy + ny * 0.8, qx - nx * 4.2 - hdx * 1.5, qy - ny * 4.2 - hdy * 1.5, RED, -2); // throat-lash
  put(Math.floor(qx + nx * 0.8), Math.floor(qy + ny * 0.8), GOLD, RED);
  put(Math.floor(bcx + nx * 0.8), Math.floor(bcy + ny * 0.8), GOLD, RED);
  put(Math.floor(bcx - nx * 3.6), Math.floor(bcy - ny * 3.6), GOLD);
  // eye
  {
    const ex = Math.floor(p1x + hdx * 3.6 + nx * 2.0), ey = Math.floor(p1y + hdy * 3.6 + ny * 2.0);
    put(ex, ey, INK); put(ex + 1, ey, INK); put(ex, ey + 1, COATH, -2); put(ex + 1, ey + 1, COATH, -2); put(ex + 1, ey, WHITE, -1);
    put(ex - 1, ey, COATS, -2);
  }

  /* tack */
  const s = lift;
  // crupper and breast strap: dark red, a gold stud every third pixel
  seg(-11, 27 + s, -19, ry + 5, REDD, -2, GOLD, 3);
  seg(2, 25 + s, 16 + len, fy + 2, REDD, -2, GOLD, 3);
  // girth
  box(-5, 14 + s, 2, 5, WOODS, -2);
  // saddle-cloth: jade, a gold border, a darker lower band, stepped corners, its back corner flying at speed
  const fl = gal ? Math.round(0.6 * stride(phase - 0.125) + 0.5) : 0;
  for (let r = 0; r < 9; r++) {
    const yy = 19 + s + r;
    const a = (r === 0 ? -10 : -11) - (r <= 1 ? fl : 0), b = r === 0 ? 1 : 2;
    for (let xx = a; xx <= b; xx++) {
      const edge = xx === a || xx === b || r === 0 || (r === 1 && (xx === a + 1 || xx === b - 1) && fl === 0);
      put(xx, yy, edge ? OCHRE : r === 1 ? JADES : r === 2 ? JADES : r >= 7 ? JADEL : JADE);
    }
  }
  put(-11 - fl, 19 + s, 0); // stepped corner
  row(21 + s, -9, 0, JADE); put(-5, 23 + s, GOLDS); put(-4, 23 + s, OCHRE); put(-5, 22 + s, OCHRE); put(-4, 24 + s, GOLDS); // a small gold flower on the cloth
  // stirrup leather and stirrup
  box(-1, 20 + s, 1, 7, WOODS);
  put(-2, 19 + s, IRON); put(0, 19 + s, IRON); row(18 + s, -2, 0, IRON);
  // saddle: two leather browns, a dipped seat, raised pommel and cantle
  row(27 + s, -10, 1, WOODS);
  row(28 + s, -11, 2, WOOD);
  row(29 + s, -11, 2, WOOD); row(29 + s, -7, -2, WOODL);
  row(30 + s, -11, -8, WOOD); row(30 + s, 0, 2, WOOD); put(-8, 30 + s, WOODS); put(0, 30 + s, WOODS);
  row(31 + s, -11, -9, WOOD); row(31 + s, 1, 2, WOOD);
  row(32 + s, -11, -10, WOODL); row(32 + s, 1, 2, WOODL);
  put(-11, 28 + s, WOODS); put(2, 28 + s, WOODS);
  // tassel: gold cap, fat red body, darker tip, hanging under the chest and swinging against the stride
  {
    const tsw = gal ? -Math.round(stride(phase - 0.125)) : air ? Math.round(-av) : 0;
    const tsx = 15 + len, tsy = fy - 1 - Math.round(dip * 0.5);
    row(tsy, tsx - 1, tsx + 1, GOLD); put(tsx + 1, tsy, GOLDS);
    row(tsy - 1, tsx - 1 + Math.sign(tsw) * 0, tsx + 1, RED); put(tsx - 1, tsy - 1, REDL);
    row(tsy - 2, tsx - 1 + tsw, tsx + 1 + tsw, RED); put(tsx - 1 + tsw, tsy - 2, REDL);
    row(tsy - 3, tsx - 1 + tsw, tsx + 1 + tsw, RED); put(tsx - 1 + tsw, tsy - 3, REDL);
    row(tsy - 4, tsx - 1 + tsw, tsx + 1 + tsw, REDD);
    put(tsx + tsw, tsy - 5, REDD);
  }
  // reins from the bit to the pommel (or to the rider's hand)
  const rein = Math.round(nodx * 0.8);
  seg(bcx - nx * 3.6, bcy - ny * 3.6, 5 + rein, 32 + s, REIN);
  seg(5 + rein, 32 + s, 2, 32 + s, REIN);

  MT.lift = lift; MT.rein = rein;
  outline();
  sunRim();
};

let horseStand: HTMLCanvasElement | null = null;

/** The relay horse: a heavy bay with a jade saddle-cloth edged in gold, leather saddle, red bridle and chest tassel. */
export const paintHorse = (c: Ctx, x: number, y: number, facing: number, phase: number, speed: number, grounded: boolean) => {
  const moving = speed > 1;
  const gal = moving && grounded;
  const air = !grounded;
  const prevY = HS.trk.y;
  const dt = follow(HS.trk, x, y);
  let av = air ? 0.9 : 0;
  if (air && dt > 0) av = clamp((prevY - y) / dt / 2.6, -1, 1);
  else if (air && dt === 0) av = HS.av;
  if (dt < 0) { HS.airT = 99; HS.landT = 99; }
  else {
    HS.airT = air ? (HS.wasAir ? HS.airT + dt : 0) : 99;
    HS.landT = !air && HS.wasAir ? 0 : HS.landT + dt;
  }
  if (air && dt >= 0 && HS.airT < 3 && av > 0) av = 1; // the push-off
  HS.wasAir = air; HS.av = av;
  ease(HS.flow, moving || air ? 1 : 0, dt < 0 ? -1 : dt * 0.5);
  const flow = clamp(HS.flow.f, 0, 1);
  MT.air = air; MT.av = av; MT.landT = HS.landT; MT.gal = gal;
  MT.ext = gal ? stride(phase - 0.125) : 0;

  if (!moving && grounded && flow < 0.02 && HS.landT > 8) {
    // standing still: baked once, stamped every frame
    if (!horseStand) {
      const [cv, cc] = canvasOf(GW, GH);
      gClear();
      horseRaster({ phase: 0, gal: false, air: false, av: 0, landT: 99, flow: 0 });
      flushCols(cc, OX, OY, 1, 0, 0);
      horseStand = cv;
    }
    MT.lift = 0; MT.rein = 0;
    if (facing > 0) c.drawImage(horseStand, x - OX, y - OY);
    else {
      c.save();
      c.translate(x, 0);
      c.scale(-1, 1);
      c.drawImage(horseStand, -OX, y - OY);
      c.restore();
    }
    return;
  }
  gClear();
  horseRaster({ phase, gal, air, av, landT: HS.landT, flow });
  // the whole body tilts with the jump: nose up on the way up, level at the top, nose down coming in
  flushCols(c, x, y, facing, air ? 0.19 * av : 0, -1);
};

/* ---------- the letter's face, shared by every envelope on screen ---------- */

const EW = 12, EH = 8;
const ENV_EDGE = '#17111a', ENV_V = '#c4a878', ENV_SEAL = '#c8371b', ENV_SEAL_L = '#f0714a', ENV_SEAL_D = '#8f2414', ENV_TOP = '#fffaf0', ENV_LOW = '#d2bd92';
/** Colour of the envelope at column i (0..11), row j (0..7, top first). */
const envAt = (i: number, j: number): string => {
  if (i < 0 || j < 0 || i >= EW || j >= EH) return '';
  if (i === 0 || j === 0 || i === EW - 1 || j === EH - 1) return ENV_EDGE;
  if (i === 5 && j === 3) return ENV_SEAL_L;
  if (i === 6 && j === 3) return ENV_SEAL;
  if (i === 5 && j === 4) return ENV_SEAL;
  if (i === 6 && j === 4) return ENV_SEAL_D;
  const m = i <= 5 ? i : EW - 1 - i; // 1..5 from the nearer side
  if ((m === 1 && j === 1) || ((m === 2 || m === 3) && j === 2) || (m === 4 && j === 3)) return ENV_V; // the flap's two folds
  if (j === EH - 2) return ENV_LOW; // shadow along the bottom
  if (j === 1) return ENV_TOP; // the lit top edge
  return PAL.paper;
};
/** An upright envelope, 12 x 8, top-left at x, y. */
const envelope = (c: Ctx, x: number, y: number) => {
  R(c, x, y, EW, EH, ENV_EDGE);
  R(c, x + 1, y + 1, EW - 2, EH - 2, PAL.paper);
  for (let j = 1; j < EH - 1; j++) for (let i = 1; i < EW - 1; i++) {
    const k = envAt(i, j);
    if (k !== PAL.paper) R(c, x + i, y + j, 1, 1, k);
  }
};

/* ---------- the letterbox ---------- */

// a sancai jar, 26 x 24 (28 x 26 with its outline): flared rim with a dark mouth, short neck, a globe of a body, a cream foot
const JW = 28, JH = 26, JDX = -6, JDY = -9;
const JSPAN: readonly (readonly [number, number])[] = [
  [5, 20], [5, 20], [6, 19], [7, 18], [7, 18], [4, 21], [2, 23], [1, 24], [0, 25], [0, 25], [0, 25], [0, 25],
  [0, 25], [0, 25], [1, 24], [1, 24], [2, 23], [2, 23], [3, 22], [4, 21], [5, 20], [6, 19], [6, 19], [6, 19],
];
// the glaze runs down from the neck in separate drips: how far (row) in each column, and which glaze: g green, c cream
const JDRIP = [0, 9, 12, 13, 11, 9, 0, 0, 7, 9, 8, 0, 7, 8, 0, 0, 8, 9, 7, 0, 9, 11, 13, 12, 9, 0];
const JGLAZE = '.gggcc..ggg.cc..ggg.ccggg.';
const JC = { K: '#17111a', a: '#f2b24a', h: '#ffdf9a', A: '#dd8f24', D: '#b46a1b', d: '#8a4c1a', dd: '#5e3214', G: '#4ba35a', g: '#2f7446', Gl: '#86cf80', C: '#f6ecd0', c: '#cfbb90', M: '#1c1012' };
let jarBody: HTMLCanvasElement | null = null;
const bakeJar = () => {
  const [cv, c] = canvasOf(JW, JH);
  const inside = (x: number, r: number) => { const s = JSPAN[r]; return !!s && x >= s[0] && x <= s[1]; };
  for (let r = -1; r <= 24; r++) for (let x = -1; x <= 26; x++) {
    if (!inside(x, r)) {
      if (inside(x - 1, r) || inside(x + 1, r) || inside(x, r - 1) || inside(x, r + 1)) R(c, x + 1, r + 1, 1, 1, JC.K);
      continue;
    }
    const s = JSPAN[r];
    const a = s ? s[0] : 0, b = s ? s[1] : 0;
    const dg = (x - 12.5) / 13 + (r - 13) / 11; // the light comes from the upper left
    let col = dg < -0.72 ? JC.a : dg > 0.62 || r >= 19 ? JC.D : JC.A;
    if (r >= 5 && r <= 20 && x >= b - 1 && dg > 0.2) col = JC.d; // the dark crescent on the lower right
    if (r === 20 && x <= 9) col = JC.D;
    if (r === 0) col = x <= 16 ? JC.h : JC.a; // the rim's lit lip
    else if (r === 1) col = x >= 8 && x <= 17 ? JC.M : x <= 7 ? JC.a : JC.A; // the mouth
    else if (r === 2) col = x <= a + 1 ? JC.a : x >= b - 3 ? JC.D : JC.A;
    else if (r === 3 || r === 4) col = x >= b - 2 ? JC.dd : r === 3 ? JC.d : JC.D; // neck, in the rim's shadow
    else if (r >= 21) col = r === 23 || x >= b - 2 ? JC.c : JC.C; // unglazed foot
    else {
      const drip = JDRIP[x] ?? 0, kind = JGLAZE[x] ?? '.';
      if (drip > 0 && r <= drip) {
        const last = r === drip;
        if (kind === 'g') col = last || x >= 21 ? JC.g : x <= 3 && r <= 8 ? JC.Gl : JC.G;
        else col = last || x >= 20 ? JC.c : JC.C;
      } else if (r === 20 && (x % 3 === 1 || x === a)) col = JC.C; // the glaze stops in a ragged edge above the foot
    }
    R(c, x + 1, r + 1, 1, 1, col);
  }
  // the dusk catches the left shoulder; one cream specular on the bare amber
  R(c, 2, 9, 1, 3, JC.h); R(c, 3, 8, 1, 1, JC.h);
  R(c, 7, 8, 2, 3, JC.C); R(c, 7, 11, 1, 1, JC.h);
  R(c, 9, 23, 3, 1, '#fffaf0');
  return cv;
};
const JK = '#17111a';

/** A living letterbox: a three-colour glazed jar that blinks and chews. X, Y is the top-left of its tile; the jar stands on the tile's floor and is bigger than the tile. */
export const paintJar = (c: Ctx, X: number, Y: number, fed: boolean, chew: number, blink: boolean, t: number) => {
  seeClock(t);
  if (!jarBody) jarBody = bakeJar();
  const chewing = fed && chew > 0.004;
  const bite = chewing && chew > 0.06;
  const sq = bite ? 1 : 0; // the jar squats a pixel on each bite
  const jx = X + JDX, jy = Y + JDY;
  c.drawImage(jarBody, 0, sq, JW, JH - sq, jx, jy + sq, JW, JH - sq);
  const W = '#fff8e8', M = '#3a1214', T = '#e4503a', B = '#f0845a';
  const fx = jx + 1, fy = jy + 1; // the body's own grid
  if (chewing) {
    // one eye wide, the other squeezed over a bulging cheek, the letter still sticking out of the mouth
    R(c, fx + 15, fy + 9, 4, 1, JK);
    R(c, fx + 15, fy + 10, 4, 3, W);
    R(c, fx + 16 + (bite ? 1 : 0), fy + 10 + (bite ? 1 : 0), 2, 2, JK);
    R(c, fx + 14, fy + 10, 1, 2, JK);
    R(c, fx + 7, fy + 11, 1, 1, JK); R(c, fx + 8, fy + 10, 2, 1, JK); R(c, fx + 10, fy + 11, 1, 1, JK);
    // the cheek: a lighter bulge that pushes the outline out
    const cy = fy + 12 + (bite ? 0 : 1);
    R(c, fx - 2, cy + 1, 1, 4, JK);
    R(c, fx - 1, cy, 1, 6, JK);
    R(c, fx - 1, cy + 1, 7, 4, JC.a); R(c, fx, cy, 5, 6, JC.a);
    R(c, fx, cy + 1, 2, 2, JC.h);
    R(c, fx + 1, cy + 5, 4, 1, JC.A); R(c, fx + 5, cy + 2, 1, 3, JC.A);
    R(c, fx + 6, cy + 1, 1, 4, JC.D);
    // the mouth, and the envelope half out of it
    R(c, fx + 10, fy + 14, 4, 3, M);
    const ex = fx + 12, ey = fy + 13 + (bite ? 1 : 0);
    R(c, ex, ey, 9, 6, JK);
    R(c, ex + 1, ey + 1, 7, 4, PAL.paper);
    R(c, ex + 1, ey + 1, 7, 1, ENV_TOP);
    R(c, ex + 1, ey + 4, 7, 1, ENV_LOW);
    R(c, ex + 2, ey + 2, 1, 1, ENV_V); R(c, ex + 6, ey + 2, 1, 1, ENV_V); R(c, ex + 3, ey + 3, 1, 1, ENV_V);
    R(c, ex + 4, ey + 2, 2, 2, ENV_SEAL); R(c, ex + 4, ey + 2, 1, 1, ENV_SEAL_L);
    R(c, fx + 10, fy + 13, 3, 1, JK);
  } else if (fed) {
    // content: eyes shut in two arcs, a wide smile, warm cheeks
    for (const ex of [7, 15]) {
      R(c, fx + ex, fy + 12, 1, 1, JK);
      R(c, fx + ex + 1, fy + 11, 2, 1, JK);
      R(c, fx + ex + 3, fy + 12, 1, 1, JK);
      R(c, fx + ex + 1, fy + 10, 2, 1, JC.a);
    }
    R(c, fx + 9, fy + 14, 1, 1, JK); R(c, fx + 16, fy + 14, 1, 1, JK);
    R(c, fx + 10, fy + 15, 6, 1, JK);
    R(c, fx + 11, fy + 16, 4, 1, JC.D);
    R(c, fx + 5, fy + 14, 2, 1, B); R(c, fx + 19, fy + 14, 2, 1, B);
    R(c, fx + 5, fy + 15, 2, 1, T); R(c, fx + 19, fy + 15, 2, 1, T);
  } else {
    // waiting: heavy half-lids over white eyes, mouth hanging open on a red tongue
    for (const ex of [7, 15]) {
      if (blink) { R(c, fx + ex, fy + 11, 4, 1, JK); R(c, fx + ex, fy + 12, 4, 1, JC.D); }
      else {
        R(c, fx + ex, fy + 9, 4, 1, JC.D); // the heavy lid
        R(c, fx + ex - 1, fy + 10, 6, 1, JK);
        R(c, fx + ex, fy + 11, 4, 2, W);
        R(c, fx + ex + 1, fy + 11, 2, 2, JK);
        R(c, fx + ex, fy + 13, 4, 1, JC.D);
      }
    }
    R(c, fx + 11, fy + 14, 4, 1, JK);
    R(c, fx + 10, fy + 15, 6, 2, M);
    R(c, fx + 11, fy + 17, 4, 1, JK);
    R(c, fx + 11, fy + 16, 4, 1, T);
    R(c, fx + 12, fy + 16, 2, 1, '#f58a70');
    // the sign above it: a letter, please
    const bob = Math.round(Math.sin(t * 3 + X) * 1.5);
    envelope(c, X + 2, Y - 21 + bob);
    R(c, X + 7, Y - 13 + bob, 2, 1, ENV_EDGE);
  }
};

/* ---------- kite and letter ---------- */

/** The paper kite: a diamond of four differently lit quarters on gold spars, a red and a gold ribbon. The small one is in flight with the mail tied on. */
export const paintKite = (c: Ctx, X: number, Y: number, t: number, small = false) => {
  seeClock(t);
  const A = small ? 4 : 7, top = A, bot = small ? 6 : 9;
  const y0 = Y - (small ? 6 : 9);
  const KO = '#f79a3c', KOL = '#ffc06a';
  // two separate ribbons from the lower tip, waving against each other
  const ty = y0 + top + bot + 1, len = small ? 10 : 12;
  for (let i = 0; i < len; i++) {
    const wr = Math.round(Math.sin(t * 5 + i * 0.7) * (0.5 + i * 0.16)) - 1 - (i > 3 ? 1 : 0);
    const wg = Math.round(-Math.sin(t * 5 + i * 0.7) * (0.5 + i * 0.16)) + 1 + (i > 3 ? 1 : 0);
    const w = i < len - 3 ? 2 : 1;
    if (i < 3) { R(c, X - 1 + wr, ty + i, w + 2, 1, PAL.ink); R(c, X - 1 + wg, ty + i, w + 2, 1, PAL.ink); }
    R(c, X + wr, ty + i, w, 1, i % 4 === 3 ? PAL.redDark : PAL.red);
    if (i < len - 1) R(c, X + wg, ty + i, w, 1, i % 4 === 1 ? PAL.goldDark : PAL.gold);
  }
  if (small) {
    // the mail it carries: a 7 x 5 envelope on a short cream string from the side corner
    const sx = X - A - 1, sy = y0 + top + 1;
    R(c, sx, sy, 1, 1, PAL.paper); R(c, sx - 1, sy + 1, 1, 2, PAL.paper);
    const ex = sx - 5, ey = sy + 3;
    R(c, ex - 1, ey - 1, 9, 7, ENV_EDGE);
    R(c, ex, ey, 7, 5, PAL.paper);
    R(c, ex, ey, 7, 1, ENV_TOP);
    R(c, ex, ey + 4, 7, 1, ENV_LOW);
    R(c, ex + 1, ey + 1, 1, 1, ENV_V); R(c, ex + 5, ey + 1, 1, 1, ENV_V); R(c, ex + 2, ey + 2, 1, 1, ENV_V); R(c, ex + 4, ey + 2, 1, 1, ENV_V);
    R(c, ex + 3, ey + 2, 1, 2, ENV_SEAL); R(c, ex + 3, ey + 2, 1, 1, ENV_SEAL_L);
  }
  for (let r = 0; r <= top + bot; r++) {
    const hw = r <= top ? r : Math.round((A * (top + bot - r)) / bot);
    const yy = y0 + r;
    R(c, X - hw - 1, yy, hw * 2 + 3, 1, PAL.ink);
    if (hw > 0) {
      const upper = r < top;
      R(c, X - hw, yy, hw, 1, upper ? KO : PAL.red);
      R(c, X + 1, yy, hw, 1, upper ? PAL.redLight : PAL.redDark);
      if (upper) R(c, X - hw, yy, 1, 1, KOL); // the lit edge
      else if (r > top && hw > 1) R(c, X + hw, yy, 1, 1, '#6e1a10');
      if (!small && upper && hw > 3) R(c, X - hw + 2, yy, 1, 1, KOL); // paper grain
    }
    R(c, X, yy, 1, 1, PAL.gold);
  }
  R(c, X, y0 - 1, 1, 1, PAL.ink);
  R(c, X, y0 + top + bot + 1, 1, 1, PAL.ink);
  R(c, X - A, y0 + top, A * 2 + 1, 1, PAL.gold);
  R(c, X - A, y0 + top, 1, 1, PAL.goldDark); R(c, X + A, y0 + top, 1, 1, PAL.goldDark);
  R(c, X, y0 + top, 1, 1, '#fff2c0');
  R(c, X, y0, 1, 1, PAL.goldDark); R(c, X, y0 + top + bot, 1, 1, PAL.goldDark);
};

/** The thrown letter: a sealed envelope turning end over end, in sixteen crisp steps. */
export function paintLetter(c: Ctx, X: number, Y: number, spin: number) {
  const a = Math.round(spin / (Math.PI / 8)) * (Math.PI / 8);
  const ca = Math.cos(a), sa = Math.sin(a);
  for (let dy = -8; dy <= 8; dy++) {
    let runK = '', runX = 0;
    for (let dx = -8; dx <= 9; dx++) {
      let k = '';
      if (dx <= 8) {
        const u = (dx + 0.5) * ca + (dy + 0.5) * sa, v = -(dx + 0.5) * sa + (dy + 0.5) * ca;
        k = envAt(Math.floor(u + EW / 2), Math.floor(v + EH / 2));
      }
      if (k !== runK) {
        if (runK) R(c, X + runX, Y + dy, dx - runX, 1, runK);
        runK = k;
        runX = dx;
      }
    }
  }
}
