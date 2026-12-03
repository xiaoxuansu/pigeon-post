// The cast: courier, relay horse, living letterbox, kite, letter.
//
// The two animated bodies (courier, horse) are not painted rect by rect: each
// frame their parts (capsules, discs, boxes, lines, small pixel pictures) are
// rasterised into a grid of colour indices at REAL-pixel precision (two to a
// unit) in local coordinates (x forward, y up from the feet), the grid gets an
// automatic one-pixel dark outline and a warm rim, and is then stamped on the
// canvas as one small image. That keeps poses free (two-bone legs, swinging
// arms, streaming tails) while every pixel stays crisp. Jar, kite and letter do
// not bend, so they are baked once, pixel by pixel, and stamped.
//
// Weight: the painters keep a little memory of their subject between frames
// (how fast it rises or falls, how long it has been winding up, where its
// loose parts are) so robe hem, cap tails, satchel, mane and tail lag the body.
import { PAL, R, canvasOf, hash } from './base';
import type { Ctx } from './base';

/* ---------- colour indices ---------- */

const OUT = 1, CAP = 2, CAPH = 3, ROBE = 4, ROBEL = 5, ROBES = 6, GREY = 7, GREYL = 8, GREYS = 9, BEAK = 10, BEAKS = 11;
const INK = 12, WHITE = 13, BAG = 14, BAGL = 15, BAGS = 16, GOLD = 17, CREAM = 18, CREAMS = 19, RED = 20, REDL = 21;
const COAT = 22, COATL = 23, COATS = 24, COATD = 25, MANE = 26, MANEH = 27, JADE = 28, JADES = 29, WOOD = 30, WOODL = 31;
const HOOF = 32, GOLDS = 33, REDD = 34, LEGN = 35, LEGNS = 36, OCHRE = 37, ROBEH = 38, ROBED = 39, REIN = 40, COATDD = 41, CAPT = 42;
const WOODS = 43, GREYH = 44, COATH = 45, MUZ = 46, IRON = 47, TAILA = 48, TAILB = 49, CAPR = 50, RIMP = 51, STRAP = 52, BELT = 53;
const COATR = 54, KOR = 55, JADEL = 56, CREAMH = 57, HOOFL = 58, BEAKL = 59, STRAPL = 60, EDGE = 255;

const COL: string[] = new Array<string>(256).fill('#ff00ff');
const RGBA = new Uint32Array(256);
const setCols = (pairs: [number, string][]) => {
  for (const [k, v] of pairs) {
    COL[k] = v;
    const n = parseInt(v.slice(1), 16);
    RGBA[k] = (0xff000000 | ((n & 0xff) << 16) | (n & 0xff00) | (n >> 16)) >>> 0; // little-endian ABGR
  }
};
setCols([
  [OUT, '#17111a'], [EDGE, '#17111a'], [CAP, '#24242e'], [CAPT, '#18181f'], [CAPH, '#474d63'], [CAPR, '#b9ab9c'],
  [ROBEL, '#2c7c80'], [ROBE, '#1f5d66'], [ROBES, '#16444e'], [ROBED, '#0f2f39'], [ROBEH, '#5fb0a6'], [RIMP, '#f0d2a6'],
  [GREY, '#566176'], [GREYL, '#75819a'], [GREYS, '#3d4659'], [GREYH, '#b9c3d6'], [TAILA, '#6d7890'], [TAILB, '#4a546a'],
  [BEAK, '#f6953a'], [BEAKS, '#c9651f'], [BEAKL, '#ffc070'], [STRAPL, '#cf7a48'], [INK, '#120e16'], [WHITE, '#ffffff'],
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
// and where its front edge faces the low sun: a brighter rim still (the courier's accent against busy scenery)
const SUNFRONT = new Uint8Array(256);
for (const [k, v] of [
  [CAP, CAPR], [CAPT, CAPR], [CAPH, CAPR], [ROBE, ROBEH], [ROBES, ROBEH], [ROBEL, RIMP], [ROBEH, RIMP], [ROBED, ROBEL],
  [GREY, GREYH], [GREYS, GREYL], [GREYL, GREYH], [TAILA, GREYH], [BAG, BAGL], [BAGS, BAGL],
] as const) SUNFRONT[k] = v;

/* ---------- the raster grid ---------- */

// The grid is in REAL pixels: two to a unit. Every primitive below takes its coordinates in units (x forward,
// y up from the feet, halves allowed) and rasterises at real-pixel precision, so curves are smooth, the outline is
// one real pixel, and `dot` / `stamp` place single real pixels for faces, studs, feather tips and dithering.
const GW = 256, GH = 184, OX = 128, OY = 132;
const grid = new Uint8Array(GW * GH);
let bx0 = GW, by0 = GH, bx1 = -1, by1 = -1;
const TAU = Math.PI * 2;
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

const gClear = () => {
  if (bx1 >= bx0) for (let y = by0; y <= by1; y++) grid.fill(0, y * GW + bx0, y * GW + bx1 + 1);
  bx0 = GW; by0 = GH; bx1 = -1; by1 = -1;
};
const cell = (gx: number, gy: number) => (gx < 0 || gy < 0 || gx >= GW || gy >= GH ? 0 : grid[gy * GW + gx] ?? 0);
/** One real pixel at real-pixel coordinates. only: 0 = always, >0 = only over that index, -1 = only over nothing, -2 = only over the horse's coat, -3 = only over the robe, -4 = only over something. */
const P = (ix: number, iy: number, k: number, only = 0) => {
  const gx = OX + ix, gy = OY - 1 - iy;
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
/** What is at a unit position (its lower-left real pixel). */
const at = (lx: number, ly: number) => cell(OX + Math.round(lx * 2), OY - 1 - Math.round(ly * 2));
/** One real pixel, placed in units. */
const dot = (lx: number, ly: number, k: number, only = 0) => P(Math.round(lx * 2), Math.round(ly * 2), k, only);
const box = (x: number, y: number, w: number, h: number, k: number, only = 0) => {
  const x0 = Math.round(x * 2), y0 = Math.round(y * 2), w2 = Math.round(w * 2), h2 = Math.round(h * 2);
  for (let j = 0; j < h2; j++) for (let i = 0; i < w2; i++) P(x0 + i, y0 + j, k, only);
};
/** One unit square. */
const put = (lx: number, ly: number, k: number, only = 0) => box(lx, ly, 1, 1, k, only);
/** One unit-high row from x0 to x1 inclusive. */
const row = (y: number, x0: number, x1: number, k: number, only = 0) => box(x0, y, x1 - x0 + 1, 1, k, only);
const cap = (x0: number, y0: number, x1: number, y1: number, r0: number, r1: number, k: number, only = 0) => {
  const rm = Math.max(r0, r1);
  const xa = Math.floor((Math.min(x0, x1) - rm) * 2), xb = Math.ceil((Math.max(x0, x1) + rm) * 2);
  const ya = Math.floor((Math.min(y0, y1) - rm) * 2), yb = Math.ceil((Math.max(y0, y1) + rm) * 2);
  const dx = x1 - x0, dy = y1 - y0, dd = dx * dx + dy * dy;
  for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
    const qx = (x + 0.5) / 2 - x0, qy = (y + 0.5) / 2 - y0;
    let t = dd > 1e-6 ? (qx * dx + qy * dy) / dd : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const ex = qx - dx * t, ey = qy - dy * t, rr = r0 + (r1 - r0) * t;
    if (ex * ex + ey * ey <= rr * rr) P(x, y, k, only);
  }
};
const disc = (cx: number, cy: number, rx: number, ry: number, k: number, only = 0) => {
  for (let y = Math.floor((cy - ry) * 2); y <= Math.ceil((cy + ry) * 2); y++) for (let x = Math.floor((cx - rx) * 2); x <= Math.ceil((cx + rx) * 2); x++) {
    const ex = ((x + 0.5) / 2 - cx) / rx, ey = ((y + 0.5) / 2 - cy) / ry;
    if (ex * ex + ey * ey <= 1) P(x, y, k, only);
  }
};
/** A line th real pixels thick (default 2 = one unit); with k2 and every, a stud of colour k2 sits every every-th unit. */
const seg = (x0: number, y0: number, x1: number, y1: number, k: number, only = 0, k2 = 0, every = 0, th = 2) => {
  const ax = Math.floor(x0 * 2), ay = Math.floor(y0 * 2), bx = Math.floor(x1 * 2), by = Math.floor(y1 * 2);
  const n = Math.max(1, Math.abs(bx - ax), Math.abs(by - ay));
  for (let i = 0; i <= n; i++) {
    const fx = Math.round(ax + ((bx - ax) * i) / n), fy = Math.round(ay + ((by - ay) * i) / n);
    const kk = every > 0 && i % (every * 2) >= 2 && i % (every * 2) < 4 ? k2 : k;
    for (let b = 0; b < th; b++) for (let a = 0; a < th; a++) P(fx + a, fy + b, kk, only);
  }
};
/** A hair line: one real pixel thick, between two points given in units (halves kept). */
const hair = (x0: number, y0: number, x1: number, y1: number, k: number, only = 0) => {
  const ax = Math.round(x0 * 2), ay = Math.round(y0 * 2), bx = Math.round(x1 * 2), by = Math.round(y1 * 2);
  const n = Math.max(1, Math.abs(bx - ax), Math.abs(by - ay));
  for (let i = 0; i <= n; i++) P(Math.round(ax + ((bx - ax) * i) / n), Math.round(ay + ((by - ay) * i) / n), k, only);
};
// a small picture written out pixel by pixel: one character is one real pixel
const LEG: Record<string, number> = {};
/** Stamps a pixel picture with its top-left corner at x, y (units). '.' leaves what is there. */
const stamp = (x: number, y: number, rows: readonly string[], only = 0) => {
  const x0 = Math.round(x * 2), y0 = Math.round(y * 2) - 1;
  rows.forEach((s, r) => {
    for (let i = 0; i < s.length; i++) {
      const k = LEG[s[i] ?? '.'];
      if (k !== undefined) P(x0 + i, y0 - r, k, only);
    }
  });
};
/** Turns `base` into `to` on one side of a line through cx, cy (normal ax, ay, threshold t, all in units); the border is dithered at real-pixel size. */
const shade = (x0: number, y0: number, x1: number, y1: number, base: number, to: number, cx: number, cy: number, ax: number, ay: number, t: number, soft = 0.5) => {
  const xa = Math.max(1 - OX, Math.round(x0 * 2)), xb = Math.min(GW - 2 - OX, Math.round(x1 * 2));
  const ya = Math.max(2 - GH + OY, Math.round(y0 * 2)), yb = Math.min(OY - 2, Math.round(y1 * 2));
  for (let iy = ya; iy <= yb; iy++) for (let ix = xa; ix <= xb; ix++) {
    const i = (OY - 1 - iy) * GW + OX + ix;
    if (grid[i] !== base) continue;
    const v = ax * ((ix + 0.5) / 2 - cx) + ay * ((iy + 0.5) / 2 - cy) - t;
    if (v > soft || (v > -soft && ((ix + iy) & 1) === 0)) grid[i] = to;
  }
};
/** Every empty cell that touches a painted one becomes the dark outline: one real pixel. */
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
/** Clean bands: a light band along the top edge of a material and a shadow band along its bottom edge (depths in real pixels), each ending in a dithered row. */
const rim = (mid: number, light: number, shadow: number, group: Uint8Array, topD: number, botD: number) => {
  for (let y = by0; y <= by1; y++) for (let x = bx0; x <= bx1; x++) {
    const i = y * GW + x;
    if (grid[i] !== mid) continue;
    let dn = 0;
    while (dn <= botD && group[cell(x, y + 1 + dn)] === 1) dn++;
    let up = 0;
    while (up <= topD && group[cell(x, y - 1 - up)] === 1) up++;
    if (dn < botD || (dn === botD && (x + y) & 1)) grid[i] = shadow;
    else if (up < topD || (up === topD && (x + y) & 1)) grid[i] = light;
  }
};
/** After the outline: every pixel right under the top outline catches the dusk light, so the figure lifts off the scenery. */
const sunRim = (front = false) => {
  for (let y = by0 + 1; y <= by1; y++) for (let x = bx0; x <= bx1; x++) {
    const i = y * GW + x;
    const k = grid[i] ?? 0;
    if (k === 0 || k === EDGE) continue;
    if (grid[i - GW] === EDGE) { const lit = (front ? SUNFRONT[k] : 0) || SUNLIT[k] || 0; if (lit !== 0) grid[i] = lit; }
    else if (front && grid[i + 1] === EDGE) { const lit = SUNFRONT[k] ?? 0; if (lit !== 0) grid[i] = lit; }
  }
};

// The finished grid goes to the canvas as one small image: the pixels are written into a buffer (rows sheared by
// the lean, columns slid by the pitch, mirrored for facing) and stamped with a single drawImage.
const BW = 288, BH = 232, BOX = 144, BOY = 160;
type Blit = { cv: HTMLCanvasElement; cx: Ctx; img: ImageData; px: Uint32Array };
let blit: Blit | null = null;
let dx0 = BW, dy0 = BH, dx1 = -1, dy1 = -1;
/** lean shears the rows (the feet stay put, the head travels); pitch slides the columns about the pivot (the horse's jump). */
const flush = (c: Ctx, X: number, Y: number, f: number, lean: number, pitch = 0, pivot = 0) => {
  if (bx1 < bx0) return;
  if (!blit) {
    const [cv, cx] = canvasOf(BW, BH, 1);
    const img = cx.createImageData(BW, BH);
    blit = { cv, cx, img, px: new Uint32Array(img.data.buffer) };
  }
  const px = blit.px;
  if (dx1 >= dx0) for (let y = dy0; y <= dy1; y++) px.fill(0, y * BW + dx0, y * BW + dx1 + 1);
  dx0 = BW; dy0 = BH; dx1 = -1; dy1 = -1;
  for (let gy = by0; gy <= by1; gy++) {
    const iy = OY - 1 - gy;
    const sh = Math.round(lean * Math.max(0, iy - 4) * 0.13);
    for (let gx = bx0; gx <= bx1; gx++) {
      const k = grid[gy * GW + gx] ?? 0;
      if (k === 0) continue;
      const ix = gx - OX;
      const off = pitch !== 0 ? Math.round((ix - pivot * 2) * pitch) : 0;
      const tx = (f > 0 ? ix + sh : -(ix + sh) - 1) + BOX, ty = -iy - 1 - off + BOY;
      if (tx < 0 || ty < 0 || tx >= BW || ty >= BH) continue;
      px[ty * BW + tx] = RGBA[k] ?? 0;
      if (tx < dx0) dx0 = tx;
      if (tx > dx1) dx1 = tx;
      if (ty < dy0) dy0 = ty;
      if (ty > dy1) dy1 = ty;
    }
  }
  if (dx1 < dx0) return;
  const w = dx1 - dx0 + 1, h = dy1 - dy0 + 1;
  blit.cx.putImageData(blit.img, 0, 0, dx0, dy0, w, h);
  c.drawImage(blit.cv, dx0, dy0, w, h, Math.round(X * 2) / 2 + (dx0 - BOX) / 2, Math.round(Y * 2) / 2 + (dy0 - BOY) / 2, w / 2, h / 2);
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
  // the clock only runs while a letterbox or a kite is on screen; when it has not moved, one paint is one tick
  const d = clockOn ? (clock - tr.t) * 60 : 1;
  const dt = d > 0.01 && d <= 24 ? d : 1;
  tr.x = x; tr.y = y; tr.t = clock;
  return near ? dt : -1;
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
const half = (v: number) => Math.round(v * 2) / 2;

/** Three feather tips at the end of a hand, pointing along dx, dy. */
const fingers = (hx: number, hy: number, dx: number, dy: number, near: boolean) => {
  const d = Math.max(0.01, Math.hypot(dx, dy)), ux = dx / d, uy = dy / d;
  const kA = near ? GREYL : GREY, kB = near ? GREYH : GREYL, kG = near ? GREYS : TAILB;
  cap(hx, hy, hx + ux * 1.6, hy + uy * 1.6, 1.25, 0.5, kA);
  cap(hx - uy * 0.9, hy + ux * 0.9, hx - uy * 0.9 + ux * 1.1, hy + ux * 0.9 + uy * 1.1, 0.7, 0.4, kA);
  hair(hx - uy * 0.3, hy + ux * 0.3, hx - uy * 0.3 + ux * 1.4, hy + ux * 0.3 + uy * 1.4, kG);
  hair(hx + uy * 0.5, hy - ux * 0.5 + 0.5, hx + uy * 0.5 + ux * 1.6, hy - ux * 0.5 + uy * 1.6 + 0.5, kB, kA);
};
/** One full sleeve with a grey feather-hand at its end. A near arm is ringed in the robe's darkest tone where it lies on the body. */
const arm = (sx: number, sy: number, ex: number, ey: number, hx: number, hy: number, near: boolean) => {
  if (near) {
    cap(sx, sy, ex, ey, 2.75, 2.75, ROBED, -3);
    cap(ex, ey, hx, hy, 2.75, 2.3, ROBED, -3);
  }
  const sl = near ? ROBEL : ROBES;
  const mx = ex + (hx - ex) * 0.62, my = ey + (hy - ey) * 0.62;
  cap(sx, sy, ex, ey, 2.2, 2.2, sl);
  cap(ex, ey, mx, my, 2.2, 2.0, sl);
  if (near) {
    // the sleeve's shadowed underside, a lit top, a fold at the elbow
    cap(sx, sy - 1.1, ex, ey - 1.1, 1.0, 1.0, ROBE, ROBEL);
    cap(ex, ey - 1.1, mx, my - 1.1, 1.0, 0.9, ROBE, ROBEL);
    hair(ex - 0.5, ey + 1.2, ex + 0.4, ey - 1.6, ROBES, ROBEL);
    hair(sx, sy + 1.6, ex, ey + 1.6, ROBEH, ROBEL);
  }
  // cuff, then the feather hand
  const d = Math.max(0.01, Math.hypot(hx - ex, hy - ey)), ux = (hx - ex) / d, uy = (hy - ey) / d;
  hair(mx - uy * 1.8, my + ux * 1.8, mx + uy * 1.8, my - ux * 1.8, near ? ROBEH : ROBE, sl);
  cap(mx + ux * 0.6, my + uy * 0.6, hx, hy, 1.7, 1.3, near ? GREYL : GREY);
  fingers(hx, hy, ux, uy, near);
};
/** A spread wing: a fan of five round-tipped feathers in three rows (dark coverts, mid, light tips) on a short sleeve. open 0.5 = level, 1 = raised. */
const wing = (rx: number, ry: number, dir: number, near: boolean, open: number, flut: number) => {
  const o = clamp((open - 0.5) * 2, 0, 1);
  const a0 = ((-12 + 14 * o + flut * 9) * Math.PI) / 180, a1 = ((42 + 42 * o + flut * 9) * Math.PI) / 180;
  const RR = 10 + 4 * o;
  const kS = GREYS, kM = near ? GREY : TAILB, kL = near ? GREYL : GREY, kG = CAP;
  const X0 = Math.round(rx * 2), Y0 = Math.round(ry * 2), N = Math.ceil((RR + 1) * 2);
  for (let jj = -14; jj <= N; jj++) for (let ii = 0; ii <= N; ii++) {
    const dx = (ii + 0.5) / 2, dy = (jj + 0.5) / 2;
    const r = Math.hypot(dx, dy), th = Math.atan2(dy, dx);
    if (th < a0 || th > a1) continue;
    const f = ((th - a0) / (a1 - a0)) * 5;
    const fi = Math.min(4, Math.floor(f)), ff = f - fi;
    const edge = Math.abs(ff - 0.5) * 2; // 0 on the feather's shaft, 1 at its side
    const Rf = RR - (4 - fi) * 1.4 - edge * edge * 1.3; // round tips
    if (r > Rf) continue;
    const band = r / (RR - (4 - fi) * 1.4);
    let k = band < 0.34 ? kS : band < 0.66 ? kM : kL;
    // the rows overlap like scales: a dark line under each row, a dithered step into it
    if ((band > 0.3 && band < 0.34) || (band > 0.62 && band < 0.66)) k = kG;
    else if (band > 0.25 && band < 0.3 && (ii + jj) & 1) k = kM;
    if (fi > 0 && ff < 0.13 && band > 0.36) k = kG; // the gap between two feathers
    else if (edge < 0.12 && band > 0.66) k = near ? GREYH : GREYL; // the shaft catches the light
    P(X0 + (dir > 0 ? ii : -ii - 1), Y0 + jj, k);
  }
  if (near) cap(rx - dir, ry, rx + dir * 1.5, ry + 0.5, 2.9, 2.7, ROBED, -3);
  cap(rx - dir * 1.5, ry - 0.5, rx + dir * 1.5, ry + 0.8, 2.2, 2.0, near ? ROBEL : ROBES);
  if (near) hair(rx - dir * 1.5, ry + 1.5, rx + dir * 1.5, ry + 2.6, ROBEH, ROBEL);
};
/** What the wind-up hand holds: the sealed letter (7 x 5) or the little kite. */
const heldThing = (x: number, y: number, kite: boolean) => {
  if (kite) {
    // a diamond 9 wide, 11 tall, four differently lit quarters on gold spars
    for (let r = 0; r < 22; r++) {
      const hw = r < 9 ? r + 1 : Math.max(1, Math.round(((21 - r) * 9) / 12));
      const upper = r < 9;
      for (let i = 1; i <= hw; i++) {
        P(x * 2 - i, (y + 5) * 2 + 1 - r, i === hw ? GOLD : upper ? KOR : RED);
        P(x * 2 + i, (y + 5) * 2 + 1 - r, i === hw ? GOLDS : upper ? REDL : REDD);
      }
      P(x * 2, (y + 5) * 2 + 1 - r, GOLD);
    }
    box(x - 4, y + 1, 8.5, 0.5, GOLD, -4);
    dot(x, y + 1, CREAMH);
    // two ribbons
    hair(x - 0.5, y - 6, x - 1.5, y - 8, RED); hair(x - 1.5, y - 8, x - 0.5, y - 10.5, RED); hair(x, y - 6, x - 1, y - 8, REDD); hair(x - 1, y - 8, x, y - 10, REDD);
    hair(x + 0.5, y - 6, x + 2, y - 7.5, GOLD); hair(x + 2, y - 7.5, x + 1, y - 9.5, GOLD); hair(x + 1, y - 6, x + 2.5, y - 7.5, GOLDS);
  } else {
    box(x - 3, y - 2, 7, 5, CREAM);
    box(x - 3, y + 2.5, 7, 0.5, CREAMH);
    box(x - 3, y - 2, 7, 0.5, CREAMS);
    hair(x - 3, y + 2, x + 0.25, y + 0.25, CREAMS); hair(x + 3.5, y + 2, x + 0.25, y + 0.25, CREAMS);
    hair(x - 3, y - 1.5, x - 1, y - 0.5, CREAMS); hair(x + 3.5, y - 1.5, x + 1.5, y - 0.5, CREAMS);
    box(x - 0.5, y - 0.5, 1.5, 1.5, RED); dot(x - 0.5, y + 0.5, REDL); dot(x + 0.5, y - 0.5, REDD);
  }
};

// the robe, one continuous bell: its back and front edge at height i (0 at the hem, 16 at the collar)
const robeA = (i: number) => -7 + clamp((i - 6) / 9, 0, 1) * 1.2 + Math.max(0, i - 14.4) * 1.0;
const robeB = (i: number) => 8 - clamp((i - 3) / 11, 0, 1) * 1.8 - Math.max(0, i - 14.4) * 1.1;
const I_BELT = 6, I_SH = 13;
type RobeMods = { ride: boolean; lx: number; crouch: number; stretch: number; falling: boolean; rising: boolean; knee: boolean };
/** Paints the robe from i = iLo up to the collar over n units of height starting at y0. back = seen from behind (symmetrical about cx). */
const robe = (y0: number, n: number, iLo: number, m: RobeMods, back = false, cx = 0) => {
  const Y0 = Math.round(y0 * 2), rows = Math.round(n * 2);
  for (let j = 0; j < rows; j++) {
    const i = iLo + ((j + 0.5) / rows) * (16 - iLo);
    let a = robeA(i), b = robeB(i);
    if (back) { const hw = (b - a) / 2; a = cx + 0.5 - hw; b = cx + 0.5 + hw; }
    if (!m.ride && i < I_BELT) {
      const d = (I_BELT - i) / I_BELT; // 1 at the hem, 0 at the belt
      a += m.lx * 0.6 * d;
      b += m.lx * 0.35 * d;
      if (m.crouch >= 2) { a -= 0.9 * d; b += 0.9 * d; } // squashed wide
      if (m.stretch >= 2) { a += 0.8 * d; b -= 0.3 * d; } // stretched narrow
      if (m.falling) { a -= 1.2 * d; b += 1.2 * d; } // the hem balloons
      if (m.rising) { a += 0.9 * d; b -= 0.9 * d; } // the hem is still on its way up
      if (m.knee) b += 1.3 * d; // the front knee opens the hem
    }
    const xa = Math.round(a * 2), xb = Math.round(b * 2) - 1, iy = Y0 + j;
    for (let x = xa; x <= xb; x++) {
      const df = back ? x - xa : xb - x, db = back ? xb - x : x - xa; // the lit side, the shadowed side
      const chk = ((x + iy) & 1) === 0;
      let col = df < 4 || (df < 6 && chk) ? ROBEL : db < 3 || (db < 5 && chk) ? ROBES : ROBE;
      if (j === 0 && !m.ride) col = df < 4 ? ROBE : db < 4 ? ROBED : ROBES; // the hem's dark edge
      else if (j === 1 && !m.ride && db >= 4 && chk) col = ROBES;
      if (i >= I_BELT - 0.6 && i < I_BELT) col = df < 4 ? ROBE : ROBES; // the belt's shadow
      if (i >= 15.1) col = db < 3 ? ROBEL : ROBEH; // round collar
      else if (i >= 14.5 && df >= 5 && db >= 6) col = ROBES; // its shadow on the chest
      P(x, iy, col);
    }
    // folds falling from the belt to the hem: a dark crease with a lit ridge beside it
    if (!m.ride && i < I_BELT - 0.4) {
      const d = (I_BELT - i) / I_BELT;
      for (const fx of back ? [cx - 3.5, cx + 0.5, cx + 4] : [-4, -0.5, 3.5]) {
        if (i > 4.4 && (iy & 1)) continue; // the crease fades out toward the belt
        const x = Math.round((fx + m.lx * 0.5 * d) * 2);
        P(x, iy, i < 2.2 ? ROBED : ROBES, -3);
        if (i < 3.8) P(x + (back ? -1 : 1), iy, ROBEL, ROBE);
      }
    }
  }
};

LEG.K = OUT; LEG.k = INK; LEG.W = WHITE; LEG.c = GREYH; LEG.O = BEAK; LEG.o = BEAKS; LEG.y = BEAKL; LEG.g = GOLD; LEG.G = GOLDS;
LEG.J = JADEL; LEG.j = JADE; LEG.b = BAG; LEG.B = BAGL; LEG.s = BAGS; LEG.f = WOODS; LEG.e = GREY; LEG.E = GREYL; LEG.x = GREYS;
LEG.n = COATS; LEG.r = RED; LEG.R = REDL; LEG.d = REDD; LEG.p = CREAM; LEG.q = CREAMS; LEG.w = CREAMH; LEG.t = BELT; LEG.l = COATR;

const SATCHEL = [
  '...KKKKKKKKKK...',
  '..KBBBBBBBBBbK..',
  '.KbbbbbbbbbbbsK.',
  '.KbbbbbbbbbbbsK.',
  '.KbbbbbbbbbbssK.',
  '.KsbbbbbbbbbssK.',
  '.KfssbbbbbbssfK.',
  '.KbffsggGssffsK.',
  '.KBBbffgGffbbsK.',
  '.KBbbbbffbbbbsK.',
  '.KbbbbbbbbbbssK.',
  '.KbbbbbbbbbsssK.',
  '..KsbbbbbbsssK..',
  '...KKKKKKKKKK...',
];
/** The satchel: 7 x 6, rounded corners, a flap with a stitched edge over the top half, a gold clasp. x, y = its lower-left corner. */
const satchel = (x: number, y: number) => stamp(half(x) - 0.5, half(y) + 6.5, SATCHEL);

const EYE = [
  'kk.....',
  'kkkk...',
  '.kkkkkk',
  '..Wkkk.',
  '..kkkx.',
  '...xx..',
];
const BEAKP = [
  'cc......',
  'ccyyy...',
  'cyOOOyy.',
  '.OOOOOOO',
  '.ooOOOo.',
  '..oooo..',
];
const BADGE = ['.gg.', 'gJJg', 'gJjG', '.GG.'];
const FOOT_N = ['..OO....', '..Oo....', '.yOOOy..', 'OOoOOoOO'];
const FOOT_F = ['..oo....', '..oo....', '.ooooo..', 'oooooooo'];

/** The head: a big round dome straight on the collar, angry brow, pale cere, stout beak; the futou cap with its knob. */
const head = (hx: number, H: number) => {
  const cx = hx + 0.5, cy = H + 5.3;
  disc(cx, cy, 6.5, 5.9, GREY);
  box(cx - 5, H - 0.5, 10.5, 3, GREY); // no neck: the jowl sits on the collar
  // darker nape, lighter cheek and throat
  shade(cx - 7, H - 1, cx + 7, H + 9, GREY, GREYS, cx, cy, -1, 0.25, 3.4);
  shade(cx - 7, H - 1, cx + 7.5, H + 9, GREY, GREYL, cx, cy, 0.62, -0.78, 3.3);
  // futou: a snug cap following the skull, lower at the nape, its front edge ending above the eye
  const xa = Math.round((cx - 7.5) * 2), xb = Math.round((cx + 7.5) * 2), ya = Math.round((H + 3) * 2), yb = Math.round((H + 12.5) * 2);
  for (let iy = ya; iy <= yb; iy++) for (let ix = xa; ix <= xb; ix++) {
    const ux = (ix + 0.5) / 2 - cx, uy = (iy + 0.5) / 2 - cy;
    const e = (ux / 6.8) * (ux / 6.8) + (uy / 6.2) * (uy / 6.2);
    const edge = 2.1 + 0.2 * ux; // the cap's lower edge, above cy
    if (e > 1 || uy < edge) continue;
    const e2 = ((ux + 0.8) / 6.2) * ((ux + 0.8) / 6.2) + ((uy + 0.7) / 5.9) * ((uy + 0.7) / 5.9);
    P(ix, iy, uy < edge + 0.5 ? CAPT : e2 > 1 && ux > -1.5 ? CAPH : ux < -4.2 ? CAPT : CAP);
  }
  // the round knob at the back top, tied on
  disc(cx - 2.6, H + 11.6, 2.9, 2.3, CAP);
  disc(cx - 2.0, H + 12.5, 1.3, 0.7, CAPH, CAP);
  hair(cx - 5, H + 9.7, cx - 0.2, H + 10.4, CAPT);
  dot(cx - 5, H + 12, CAPT); dot(cx - 5, H + 11.5, CAPT);
  // face
  stamp(cx + 1, H + 7.5, EYE);
  stamp(cx + 5, H + 5.5, BEAKP);
};

/** The cap's two soft tails: each hangs behind the nape in a floppy curve, and trails the head. */
const capTails = (tx: number, ty: number, lx: number, ly: number, flap: number) => {
  const ribbon = (rx: number, ry: number, len: number, k: number, hi: number) => {
    const dx = rx + lx * 1.15, dy = ry + ly * 1.2;
    const m = len / Math.max(1, Math.hypot(dx, dy));
    const mx = tx + dx * m * 0.55, my = ty + dy * m * 0.55;
    const ex = mx + dx * m * 0.4 + 0.5, ey = my + dy * m * 0.45 - 1.6 + Math.max(0, ly) * 0.8;
    cap(tx, ty, mx, my, 0.95, 0.9, k);
    cap(mx, my, ex, ey, 0.9, 0.6, k);
    hair(tx - 0.3, ty + 0.5, mx, my + 0.5, hi, k);
  };
  ribbon(-4.8, -0.8 - flap, 5.6, CAPT, CAP);
  ribbon(-2.0, -4.6 + flap, 5.4, CAP, CAPH);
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

  /* squash and stretch */
  let crouch = 0, stretch = 0;
  if (!ride) {
    crouch = clamp(half(Math.max(0, -p.squash) * 11), 0, 3);
    stretch = clamp(half(Math.max(0, p.squash) * 12), 0, 2);
    if (takeoff) stretch = 2;
    if (ch >= 0) crouch = Math.min(3, crouch + half(ch * 3));
    if (relK === 1) stretch = Math.max(stretch, 1);
    if (relK === 3 && A.rel < 9) crouch = Math.max(crouch, 1);
  }
  /* the run: two strides a cycle; down after each contact, up and off the ground between */
  let bob = 0;
  if (run) {
    const b = -0.4 - 1.7 * Math.sin(g * 2 + 0.3);
    bob = half(b);
    if (b < -1.7) crouch = Math.max(crouch, 1);
  }
  const flight = Math.max(0, bob);

  /* the robe: where it starts, how tall it is */
  const iLo = ride ? 5 : run || falling ? 2 : 0;
  const n = 16 - iLo + stretch - crouch;
  const y0 = ride ? 1 : run ? 4 + bob : falling ? 4 : 2;
  const H = y0 + n; // the collar line: the head sits straight on it
  const yBelt = half(y0 + (n * Math.max(0, I_BELT - iLo)) / (16 - iLo));
  const ySh = half(y0 + (n * (I_SH - iLo)) / (16 - iLo));
  const mods: RobeMods = { ride, lx: A.lx, crouch, stretch, falling, rising, knee: run && cg > 0.5 };
  const hemA = ride ? -7 : robeA(iLo) + A.lx * 0.6 * ((I_BELT - iLo) / I_BELT);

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
  else if (!air) {
    // at rest the far wing-tip shows in front of the robe, as on the reference sheet
    cap(6.2, ySh - 4.5, 7.4, ySh - 7.2, 1.3, 0.6, GREY);
    hair(6.6, ySh - 4.5, 7.4, ySh - 7, GREYS);
  }

  /* legs and feet */
  if (!ride) {
    if (run) {
      for (const [hx, th, kl, kd] of [[-2, g + Math.PI, BEAKS, BEAKS], [1, g, BEAK, BEAKS]] as const) {
        const fx = half(hx + 6.5 * Math.cos(th));
        const lift = half(Math.max(0, -Math.sin(th + 0.45)) * 4.5) + flight;
        const back = Math.cos(th) < -0.2 && lift > 0;
        cap(hx + 0.5, y0 - 0.5, fx + 0.5, lift + 1.4, 0.75, 0.7, kl);
        if (back) { cap(fx + 0.3, lift + 1, fx - 1.6, lift - 0.6, 0.7, 0.45, kl); cap(fx + 0.3, lift + 1, fx - 0.4, lift - 1.0, 0.6, 0.4, kd); } // kicked up behind, toes down
        else if (lift > 0) { cap(fx + 0.3, lift + 0.6, fx + 2.6, lift + 1.2, 0.7, 0.45, kl); cap(fx + 0.3, lift + 0.6, fx + 2.4, lift + 0.2, 0.6, 0.4, kd); } // swinging through, toes up
        else { box(fx - 1, 0, 4, 0.5, kl); box(fx - 0.5, 0.5, 2.5, 0.5, kl); dot(fx + 0.5, 0, kd); dot(fx + 2, 0, kd); } // heel down
      }
    } else if (takeoff) {
      // pushed off: legs straight down, toes pointing, trailing
      cap(-2.5, y0, -3, -1, 0.7, 0.6, BEAKS); cap(-3, -1, -4, -2.2, 0.6, 0.4, BEAKS);
      cap(1.5, y0, 1, -1, 0.7, 0.6, BEAK); cap(1, -1, 0, -2.2, 0.6, 0.4, BEAK); hair(1, -0.5, 0.5, -2, BEAKS);
    } else if (rising) {
      // tucked up under the hem as two claws
      cap(-3.5, y0, -3, y0 - 1.2, 0.8, 0.7, BEAKS); cap(-3, y0 - 1.4, -1.8, y0 - 1.8, 0.6, 0.4, BEAKS);
      cap(1.5, y0, 2, y0 - 1.2, 0.8, 0.7, BEAK); cap(2, y0 - 1.4, 3.2, y0 - 1.8, 0.6, 0.4, BEAK); dot(2, y0 - 1.5, BEAKS);
    } else if (falling) {
      // reaching down, toes spread for the landing
      for (const [lx, kl] of [[-3, BEAKS], [2, BEAK]] as const) {
        cap(lx + 0.5, y0, lx + 0.5, -0.6, 0.7, 0.6, kl);
        cap(lx + 0.5, -0.8, lx - 1.4, -1.9, 0.55, 0.35, kl); cap(lx + 0.5, -0.8, lx + 2.4, -1.9, 0.55, 0.35, kl); cap(lx + 0.5, -0.8, lx + 0.5, -2.3, 0.5, 0.35, kl);
      }
    } else {
      const sp = crouch >= 2 ? 1 : 0;
      const liftB = relK === 1 ? 2 : 0; // the back foot comes off the ground as the throw goes
      stamp(-5 - sp - (liftB ? 1 : 0), 2 + liftB, FOOT_F);
      stamp(0.5 + sp, 2, FOOT_N);
    }
  }

  /* tail feathers: a small grey wedge low behind the hem, three layered quills */
  {
    const contact = run && Math.abs(Math.sin(g)) < 0.38 ? 1 : 0;
    const tx = ride ? 0 : half(A.lx * 0.4) + hemA + 7;
    const ty = y0 + (ride ? 1 : 0) + contact + half(A.ly * 0.4) - (ch >= 0 ? half(ch * 2) : 0);
    cap(-6 + tx, ty + 2.6, -11 + tx, ty + 1.6, 1.0, 0.45, TAILA);
    cap(-6 + tx, ty + 1.7, -12 + tx, ty + 0.5, 1.0, 0.45, TAILA);
    cap(-6 + tx, ty + 0.9, -10.6 + tx, ty - 0.1, 0.9, 0.45, TAILB);
    hair(-7 + tx, ty + 1.9, -11.2 + tx, ty + 1, TAILB, TAILA);
    hair(-7 + tx, ty + 3, -10.6 + tx, ty + 2, GREYH, TAILA);
  }

  /* robe: deep teal, lit front band, shadowed back, dithered between, a dark hem and three folds below the belt */
  robe(y0, n, iLo, mods);
  if (ride) {
    // the skirt hangs down the horse's flank over the saddle-cloth; the near foot rests in its stirrup
    const drape: readonly (readonly [number, number])[] = [[-4, 5], [-3.5, 5], [-3, 5], [-2.5, 5], [-2, 4.5], [-1.5, 4.5], [-1, 4], [-1, 4], [-1, 4], [-0.5, 4], [-0.5, 3.5], [0, 3.5], [0, 3], [0, 3], [0, 3], [0.5, 3]];
    drape.forEach(([a, b], j) => {
      const y = 0.5 - j * 0.5;
      for (let x = a; x <= b + 0.5; x += 0.5) {
        const chk = ((x * 2 + j) & 1) === 0;
        dot(x, y, j === 15 ? (x >= b - 1 ? ROBE : ROBED) : x >= b - 1 || (x >= b - 2 && chk) ? ROBEL : x <= a + 0.5 || (x <= a + 1 && chk) ? ROBES : (x === 2 || x === 0) && j > 3 ? ROBES : ROBE);
      }
    });
    stamp(0, -7.5, FOOT_N);
    box(-1, -10, 5, 0.5, IRON); box(-1, -9.5, 0.5, 1.5, IRON); box(3.5, -9.5, 0.5, 1.5, IRON);
  }

  /* belt, strap with its shadow, badge */
  box(-9, yBelt, 18, 1, BELT, -3);
  box(-9, yBelt, 18, 0.5, BAGS, BELT);
  box(3, yBelt, 1, 1, GOLD, BELT); dot(3.5, yBelt, GOLDS, GOLD);
  seg(4.5, ySh + 0.5, -5, yBelt + 0.5, ROBED, -3);
  seg(4.5, ySh + 1, -5, yBelt + 1, STRAP, -3);
  hair(4.5, ySh + 1.5, -5, yBelt + 1.5, STRAPL, STRAP);
  stamp(1.5, yBelt + 5, BADGE, -4);

  /* satchel on the near hip, hung on the strap: it lags the body */
  {
    const sbx = half(A.lx * 0.3), sby = half(A.ly * 0.35) - (run ? half(bob * 0.5) : 0) + (falling ? 1 : 0);
    satchel(-9 + sbx, (ride ? yBelt - 3 : yBelt - 5) + sby);
  }

  /* head and cap */
  const hx = ch >= 0 ? -half(ch) : relK === 1 ? 1 : ride && MT.air && MT.av > 0.3 ? 1 : 0;
  // the cap's two soft tails first, so the cap overlaps their roots
  capTails(hx - 5.6, H + 6.4, A.lx, A.ly, run || riding ? Math.sin(g * 2) * 0.9 : 0);
  head(hx, H);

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
    const sw = A.lx * 0.3;
    arm(-2, ySh - 0.5, -2.4 + sw * 0.4, ySh - 3.5, -2.8 + sw, ySh - 7.6, true);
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
  const sw = half(A.lx); // loose parts swing to the other side, late
  const cx = tx + 0.5;
  // feet on the rungs: one a rung up with the knee out, the other reaching down
  for (const s of [-1, 1] as const) {
    const fy = side === s ? 0 : side === -s ? 5 : 2;
    const out = side === -s ? 2 : 0;
    const fx = s * (4 + out) + (s < 0 ? -1 : 0);
    cap(s * 3 + cx, B + 0.5, fx + 0.5, fy + 1.2, 0.75, 0.65, BEAKS);
    box(fx - 1, fy, 3, 0.5, BEAK); box(fx - 0.5, fy + 0.5, 2, 0.5, BEAK); dot(fx, fy, BEAKS); dot(fx + 1, fy, BEAKS);
  }
  // reaching arms: teal sleeves, grey feather hands on the rails
  for (const s of [-1, 1] as const) {
    const hy = side === s ? H + 12 : side === -s ? B + 11 : H + 4;
    const hxp = s > 0 ? 6.5 : -7.5;
    cap(s * 5 + cx, ySh, hxp + 0.5, hy - 2, 2.3, 2.0, s < 0 ? ROBEL : ROBE);
    cap(s * 5 + cx + s * 0.8, ySh - 0.5, hxp + 0.5 + s * 0.8, hy - 2.5, 0.9, 0.8, s < 0 ? ROBE : ROBES);
  }
  const hands = () => {
   for (const s of [-1, 1] as const) {
    const hy = side === s ? H + 12 : side === -s ? B + 11 : H + 4;
    const hxp = s > 0 ? 6.5 : -7.5;
    hair(hxp - 1.2, hy - 1.6, hxp + 2.2, hy - 1.6, s < 0 ? ROBEH : ROBEL);
    disc(hxp + 0.5, hy, 1.9, 1.7, s < 0 ? GREYL : GREY);
    for (const o of [-1, 0, 1]) { cap(hxp + 0.5 + o * 1.1, hy + 0.6, hxp + 0.5 + o * 1.3, hy + 2.1, 0.55, 0.4, s < 0 ? GREYL : GREY); }
    hair(hxp - 0.1, hy + 0.4, hxp - 0.1, hy + 1.8, GREYS); hair(hxp + 1, hy + 0.4, hxp + 1, hy + 1.8, GREYS);
    dot(hxp - 0.5, hy + 2, GREYH);
   }
  };
  // tail fan under the hem: five quills
  {
    const fx = cx - Math.sign(sw) * 0.5;
    for (const o of [-2, -1, 0, 1, 2]) {
      cap(fx + o * 0.9, B + 0.5, fx + o * 1.7, B - 4 + Math.abs(o) * 0.7, 1.0, 0.7, o === 0 ? GREYL : Math.abs(o) === 1 ? GREY : GREYS);
    }
    for (const o of [-1.5, -0.5, 0.5, 1.5]) hair(fx + o * 0.9, B, fx + o * 1.6, B - 3.2, TAILB);
    dot(fx, B - 4, GREYH); dot(fx - 0.5, B - 4, GREYH);
  }
  // the back of the robe: lit left edge, shadow on the right, folds below the belt
  robe(B, 16, 0, { ride: false, lx: 0, crouch: 0, stretch: 0, falling: false, rising: false, knee: false }, true, tx);
  hair(cx, B + 7.5, cx, B + 14, ROBES, ROBE); // the seam down the back
  box(-9 + tx, B + I_BELT, 18, 1, BELT, -3);
  box(-9 + tx, B + I_BELT, 18, 0.5, BAGS, BELT);
  seg(-5 + tx, B + 13.5, 5 + tx, B + 6.5, ROBED, -3);
  seg(-5 + tx, B + 14, 5 + tx, B + 7, STRAP, -3);
  hair(-5 + tx, B + 14.5, 5 + tx, B + 7.5, STRAPL, STRAP);
  // satchel on the right hip
  satchel(2 + tx + sw, B + 1 + (Math.abs(sw) > 1 ? 1 : 0));
  // the head from behind: a rim of grey nape, the cap over it, the knob on top
  const cy = H + 5.3;
  disc(cx, cy, 6.5, 5.9, GREY);
  box(cx - 5, H - 0.5, 10, 3, GREY);
  shade(cx - 7, H - 1, cx + 7, H + 9, GREY, GREYS, cx, cy, 1, 0, 3.2);
  shade(cx - 7, H - 1, cx + 7, H + 9, GREY, GREYL, cx, cy, -1, 0, 3.6);
  const xa = Math.round((cx - 7.5) * 2), xb = Math.round((cx + 7.5) * 2), ya = Math.round((H + 2) * 2), yb = Math.round((H + 12.5) * 2);
  for (let iy = ya; iy <= yb; iy++) for (let ix = xa; ix <= xb; ix++) {
    const ux = (ix + 0.5) / 2 - cx, uy = (iy + 0.5) / 2 - cy;
    const e = (ux / 6.8) * (ux / 6.8) + (uy / 6.2) * (uy / 6.2);
    const edge = -2.6 + 0.045 * ux * ux; // the cap comes low on the nape
    if (e > 1 || uy < edge) continue;
    const e2 = ((ux - 0.9) / 6.2) * ((ux - 0.9) / 6.2) + ((uy + 0.6) / 5.9) * ((uy + 0.6) / 5.9);
    P(ix, iy, uy < edge + 0.5 ? CAPT : e2 > 1 && ux < 1 ? CAPH : ux > 4.2 ? CAPT : CAP);
  }
  disc(cx, H + 11.6, 2.9, 2.3, CAP);
  disc(cx - 0.8, H + 12.4, 1.2, 0.7, CAPH, CAP);
  hair(cx - 2.6, H + 9.9, cx + 2.6, H + 9.9, CAPT); // where the knob is tied
  // the two tails hang down the nape and swing with the climb
  for (const s of [-1, 1] as const) {
    const x0 = cx + s * 2, x1 = cx + s * 3.4 + sw * 0.8;
    cap(x0, H + 3.5, x1, H - 2.5, 1.3, 1.1, OUT, -4);
    cap(x0, H + 3.5, x1, H - 2.5, 0.8, 0.6, CAP);
    hair(x0 - 0.5, H + 3.5, x1 - 0.5, H - 2, CAPH, CAP);
  }
  hands();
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
  sunRim(true);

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
  flush(c, p.x, p.y + dy, p.facing, lean);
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
  box(fx - 2, fy + 1.5, 4, 0.5, COATDD); // coronet
  hair(fx + 1, fy + 0.5, fx + 1.5, fy + 1, HOOFL); dot(fx - 1.5, fy, HOOFL);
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
      hair(a[0] - (fast ? 0 : 0.6), a[1] - (fast ? 0.7 : 0), b[0] - (fast ? 0 : 0.5), b[1] - (fast ? 0.6 : 0), COATS, MANE); // single hairs
      hair(a[0] + (fast ? 0 : 1.9), a[1] + (fast ? 1.9 : 0), b[0] + (fast ? 0 : 1.7), b[1] + (fast ? 1.7 : 0), MANEH, MANE);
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
  cap(px + 2 + earBack, py + 3, px + 2.7 + earBack * 1.6, py + 7.2, 1.1, 0.4, COATD); // far ear
  cap(8 + len, fy, -9, ry, 7.3, 6.5, COAT); // barrel: deep chest, the belly rising to the flank
  disc(-12, ry + 1.2, 7.6, 7.7, COAT); // haunch, standing above the back
  disc(-9, ry - 3, 5.2, 4.6, COAT); // stifle
  disc(10 + len, fy + 0.3, 6.6, 8.3, COAT); // chest
  disc(7 + len, fy + 4.6, 5, 4.6, COAT); // withers
  cap(n0x, n0y, px, py, 6.0, 4.0, COAT); // neck
  disc((n0x + px) / 2 - 1.6, (n0y + py) / 2 + 1.4, 4.6, 4.6, COAT); // arched crest
  cap(p1x, p1y, mx, my, 4.2, 3.0, COAT); // head
  disc(p1x + hdx * 2.4 - 0.9, p1y + hdy * 2.4 - 2.2, 3.9, 3.9, COAT); // round jaw
  rim(COAT, COATL, COATS, COAT_GROUP, 4, 6);
  // near ear: a tapered leaf with a dark hollow and a lit edge
  {
    const ex = px - 0.3 + earBack, ey = py + 3;
    cap(ex, ey, ex + 0.7 + earBack * 1.3, ey + 4.9, 1.5, 0.45, COAT);
    hair(ex + 0.3, ey + 0.5, ex + 0.8 + earBack, ey + 3.4, COATD);
    hair(ex - 0.7, ey + 0.5, ex + 0.1 + earBack, ey + 4, COATH, COAT);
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
      hair(ax + 0.4, ay - 0.2, ax - 1.2 - 3.4 * flow, ay - 1.2 + (2.0 + up) * flow, MANEH, MANE); // a lit strand on each tuft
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
  // eye: dark, a glint, a heavy lid above and a lit rim below
  stamp(half(p1x + hdx * 3.6 + nx * 2.0) - 1, half(p1y + hdy * 3.6 + ny * 2.0) + 1.5, HEYE);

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
  box(-10, 19 + s, 12, 0.5, GOLDS, OCHRE); // the border's shadowed lower edge
  for (let xx = -9; xx <= 0; xx += 2) { dot(xx + 0.5, 25.5 + s, JADEL, JADE); dot(xx + 1.5, 24.5 + s, JADES, JADE); } // a woven row
  for (let xx = -10; xx <= 1; xx++) { dot(xx + 0.25, 18.5 + s, OCHRE, -2); dot(xx + 0.25, 18 + s, GOLDS, -2); } // fringe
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
  for (let xx = -10; xx <= 1; xx++) dot(xx + 0.25, 28.5 + s, WOODL, WOOD); // stitching
  hair(-6.5, 29.5 + s, -2, 29.5 + s, IRON, WOODL);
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

const HEYE = ['nnnn.', 'kkkkn', 'kWkkl', '.kkl.'];
const horseStand: (HTMLCanvasElement | undefined)[] = [];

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
    const slot = facing > 0 ? 0 : 1;
    let cv = horseStand[slot];
    if (!cv) {
      const made = canvasOf(BW / 2, BH / 2);
      gClear();
      horseRaster({ phase: 0, gal: false, air: false, av: 0, landT: 99, flow: 0 });
      flush(made[1], BOX / 2, BOY / 2, facing, 0);
      cv = made[0];
      horseStand[slot] = cv;
    }
    MT.lift = 0; MT.rein = 0;
    c.drawImage(cv, Math.round(x * 2) / 2 - BOX / 2, Math.round(y * 2) / 2 - BOY / 2);
    return;
  }
  gClear();
  horseRaster({ phase, gal, air, av, landT: HS.landT, flow });
  // the whole body tilts with the jump: nose up on the way up, level at the top, nose down coming in
  flush(c, x, y, facing, 0, air ? 0.19 * av : 0, -1);
};

/* ---------- baked pictures: the things that do not bend are painted once, pixel by pixel ---------- */

const ENV_EDGE = '#17111a';
/** Bakes a w x h unit canvas from a per-real-pixel colour function ('' = empty); with edge, empty pixels touching paint become the outline. */
const bakePx = (w: number, h: number, colourAt: (x: number, y: number) => string, edge = ''): HTMLCanvasElement => {
  const [cv, c] = canvasOf(w, h);
  const W = w * 2, H = h * 2;
  const m: string[] = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) m.push(colourAt(x, y));
  const full = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && (m[y * W + x] ?? '') !== '';
  for (let y = 0; y < H; y++) {
    let x = 0;
    while (x < W) {
      let k = m[y * W + x] ?? '';
      if (k === '' && edge && (full(x - 1, y) || full(x + 1, y) || full(x, y - 1) || full(x, y + 1))) k = edge;
      if (k === '') { x++; continue; }
      let e = x + 1;
      while (e < W && (m[y * W + e] ?? '') === k) e++;
      R(c, x / 2, y / 2, (e - x) / 2, 0.5, k);
      x = e;
    }
  }
  return cv;
};
/** Paints a pixel picture (one character = one real pixel) with its top-left at x, y. */
const paintMap = (c: Ctx, x: number, y: number, rows: readonly string[], leg: Record<string, string>) => {
  rows.forEach((s, r) => {
    let i = 0;
    while (i < s.length) {
      const k = leg[s[i] ?? '.'];
      if (k === undefined) { i++; continue; }
      let e = i + 1;
      while (e < s.length && s[e] === s[i]) e++;
      R(c, x + i / 2, y + r / 2, (e - i) / 2, 0.5, k);
      i = e;
    }
  });
};

/* ---------- the letter's face, shared by every envelope on screen ---------- */

const ENV_V = '#b99a68', ENV_SEAL = '#c8371b', ENV_SEAL_L = '#f58a62', ENV_SEAL_D = '#8f2414', ENV_TOP = '#fffaf0', ENV_FLAP = '#fbf2dc', ENV_LOW = '#d2bd92';
/** Colour of an envelope w x h real pixels at column i, row j (top first): edge, lit top, the flap's V, two lower folds, a round wax seal. */
const envPx = (i: number, j: number, w: number, h: number): string => {
  if (i < 0 || j < 0 || i >= w || j >= h) return '';
  if (i === 0 || j === 0 || i === w - 1 || j === h - 1) return ENV_EDGE;
  const cx = (w - 1) / 2, cy = h * 0.52;
  const sr = w >= 20 ? 2.7 : 1.7;
  const sx = i - cx, sy = j - cy;
  if (sx * sx + sy * sy <= sr * sr) return sx + sy < -sr * 0.55 ? ENV_SEAL_L : sx + sy > sr * 0.75 ? ENV_SEAL_D : ENV_SEAL;
  const k = 1 - Math.abs(sx) / (cx - 1); // 0 at the sides, 1 at the middle
  const vy = 1 + k * (cy - 1);
  if (Math.abs(j - vy) < 0.62) return ENV_V; // the flap's edge
  if (j === 1) return ENV_TOP;
  if (j < vy) return ENV_FLAP;
  const ly = h - 2 - k * (h - 2 - cy);
  if (Math.abs(j - ly) < 0.5 && k < 0.7 && (i & 1) === 0) return ENV_LOW; // the lower folds, faint
  if (j === h - 2) return ENV_LOW; // shadow along the bottom
  return PAL.paper;
};
const EW = 12, EH = 8;
let envBig: HTMLCanvasElement | null = null, envSmall: HTMLCanvasElement | null = null;
/** An upright envelope, 12 x 8, top-left at x, y. */
const envelope = (c: Ctx, x: number, y: number) => {
  if (!envBig) envBig = bakePx(EW, EH, (i, j) => envPx(i, j, EW * 2, EH * 2));
  c.drawImage(envBig, x, y);
};
/** The small one that hangs from the kite or sticks out of a mouth: 8 x 6 with its edge. */
const envelopeSmall = (c: Ctx, x: number, y: number) => {
  if (!envSmall) envSmall = bakePx(8, 6, (i, j) => envPx(i, j, 16, 12));
  c.drawImage(envSmall, x, y);
};

/* ---------- the letterbox ---------- */

// a sancai jar, 26 x 26.5 (28 x 28 with its outline): flared rim with a dark mouth, short neck, a globe of a body, a cream foot
const JW = 28, JH = 28, JDX = -6, JDY = -11;
const JCX = 28, JROWS = 53, JRC = 25; // real pixels: the middle column, the rows of the jar itself (the outline goes round them), the widest row
/** Half the jar's width (real pixels) at row r. */
const jarHalf = (r: number): number => {
  if (r < 0 || r >= JROWS) return 0;
  if (r < 4) return r === 0 || r === 3 ? 15 : 16; // rim
  if (r < 7) return 13; // neck
  if (r >= 49) return r === 52 ? 13 : 14; // foot
  if (r <= JRC) return Math.round(26 * Math.sqrt(1 - ((JRC - r) / 21.2) * ((JRC - r) / 21.2)));
  const t = (r - JRC) / 24;
  return Math.round(14 + 12 * Math.sqrt(Math.max(0, 1 - t * t)));
};
// the glaze pools on the two shoulders and runs down in drips of unequal length, green and cream side by side, the brow left bare:
// offset from the middle column, half width, length, green or cream
const JDRIPS: readonly (readonly [number, number, number, string])[] = [
  [-20.5, 3, 19, 'g'], [-15, 2.5, 27, 'c'], [-10, 2.5, 12, 'g'], [-5.5, 1.5, 5, 'c'],
  [6, 1.5, 4, 'c'], [10.5, 2.5, 9, 'g'], [15.5, 2.5, 18, 'c'], [21, 3, 25, 'g'],
];
const JC = { K: '#17111a', a: '#f2b24a', h: '#ffdf9a', A: '#dd8f24', D: '#b46a1b', d: '#8a4c1a', dd: '#5e3214', G: '#4ba35a', g: '#2f7446', Gl: '#86cf80', C: '#f6ecd0', c: '#cfbb90', M: '#1c1012' };
const jarPx = (x: number, y: number): string => {
  const r = y - 1;
  const hw = jarHalf(r);
  const dx = x + 0.5 - JCX;
  if (hw === 0 || Math.abs(dx) > hw) return '';
  const chk = ((x + y) & 1) === 0;
  const fromR = hw - dx, fromL = hw + dx; // distance from the right and left edge
  if (r === 0) return dx < 6 ? JC.h : JC.a; // the rim's lit lip
  if (r <= 2) return Math.abs(dx) < (r === 1 ? 9 : 10) ? JC.M : dx < 0 ? JC.a : JC.A; // the dark mouth
  if (r === 3) return fromR < 6 ? JC.d : JC.D; // under the rim
  if (r < 6) return fromR < 6 ? JC.dd : JC.d; // neck, in the rim's shadow
  if (r >= 49) return r === 52 || fromR < 5 || (fromR < 7 && chk) ? JC.c : r === 49 && fromL > 3 ? JC.c : JC.C; // unglazed foot
  // glaze: a thin collar round the neck, then the drips
  if (r < 8) return fromR < 5 ? JC.g : fromL < 4 ? JC.Gl : JC.G;
  for (const [frac, w0, len, kind] of JDRIPS) {
    const end = 8 + len;
    if (r > end) continue;
    const cx = JCX + frac;
    const w = w0 + (r < 11 ? 0.6 : 0) - (r === end ? 1 : 0) + (r >= end - 3 && r < end ? 0.5 : 0);
    const ddx = x + 0.5 - cx;
    if (Math.abs(ddx) > w) continue;
    const low = r >= end - 1;
    if (kind === 'g') return low || ddx > w - 1.1 ? JC.g : ddx < -w + 1.1 && r < end - 2 ? JC.Gl : JC.G;
    return low || ddx > w - 1.1 ? JC.c : JC.C;
  }
  // bare amber: light upper-left, mid, dark lower-right, dithered between; a darker crescent along the lower right edge
  const dg = (dx / 26) * 0.95 + (r - 27) / 23;
  if (r >= 47 && (hash(x >> 1, 7) > 0.45 || fromL < 2)) return r === 48 || hash(x >> 1, 3) > 0.5 ? JC.C : JC.D; // the glaze stops in a ragged edge
  if (fromR < 3 && dg > 0.1) return JC.d;
  if (fromR < 5 && dg > 0.25 && chk) return JC.d;
  if (fromL < 2 && r > 12 && r < 40) return JC.h; // the dusk on the left edge
  if (dg > 0.74 || (dg > 0.64 && chk)) return JC.D;
  if (dg < -0.62 || (dg < -0.5 && chk)) return JC.a;
  return JC.A;
};

const FACE: Record<string, string> = { K: '#17111a', k: '#17111a', W: '#fff8e8', h: '#ffffff', a: JC.a, A: JC.A, D: JC.D, d: JC.d, M: '#3a1214', T: '#e4503a', t: '#f58a70', B: '#f0845a', b: '#e86a48', H: JC.h };
const EYE_BORED = ['...dddddd...', '.aaaaaaaaaa.', 'aaaaaaaaaaaa', 'KKKKKKKKKKKK', 'KWWWhkkkWWWK', 'KWWWkkkkWWWK', '.KWWWkkWWWK.', '..KKKKKKKK..', '....DDDD....'];
const EYE_SHUT = ['...dddddd...', '.aaaaaaaaaa.', 'aaaaaaaaaaaa', 'aaaaaaaaaaaa', 'aaaaaaaaaaaa', 'KaaaaaaaaaaK', '.KKaaaaaaKK.', '...KKKKKK...', '....DDDD....'];
const EYE_GLAD = ['...KKKK...', '.KKK..KKK.', 'KK......KK', 'K........K'];
const EYE_WIDE = ['.KKKKK....', '......KKK.', '..KKKKKK..', '.KWWWWWWK.', 'KWWWhkkWWK', 'KWWWkkkWWK', 'KWWWWkWWWK', '.KWWWWWWK.', '..KKKKKK..'];
const EYE_SQUINT = ['..KKKKKK..', '.KK....KK.', 'KK......KK', '...DDDD...'];
const MOUTH_OPEN = ['..KKKK..', '.KMMMMK.', 'KMMMMMMK', 'KMMMMMMK', 'KMTTTTMK', '.KTttTK.', '..KKKK..'];
const SMILE = ['K..............K', 'KK............KK', '.KKK........KKK.', '...KKKKKKKKKK...', '.....DDDDDD.....'];
const BLUSH = ['.BBBB.', 'BBbbBB', '.BBBB.'];

const jars: (HTMLCanvasElement | undefined)[] = [];
/** The jar with one of its faces: 0 waiting, 1 blinking, 2 fed, 3 chewing, 4 chewing with the jaw down. */
const jarOf = (mood: number): HTMLCanvasElement => {
  const have = jars[mood];
  if (have) return have;
  const cv = bakePx(JW, JH, jarPx, JC.K);
  const c = cv.getContext('2d');
  if (!c) return cv;
  const X = (px: number) => px / 2, Y = (r: number) => (r + 1) / 2; // real pixels to units
  // one cream specular on the bare amber of the upper-left shoulder
  R(c, X(18), Y(11), 1.5, 3, JC.C); R(c, X(17), Y(12), 0.5, 2, JC.C); R(c, X(21), Y(12), 0.5, 1.5, JC.C); R(c, X(19), Y(18), 1, 0.5, JC.h);
  R(c, X(18), Y(11), 0.5, 0.5, '#ffffff');
  if (mood <= 1) {
    for (const ex of [13, 31]) paintMap(c, X(ex), Y(21), mood === 1 ? EYE_SHUT : EYE_BORED, FACE);
    paintMap(c, X(24), Y(32), MOUTH_OPEN, FACE);
  } else if (mood === 2) {
    for (const ex of [14, 32]) paintMap(c, X(ex), Y(25), EYE_GLAD, FACE);
    paintMap(c, X(20), Y(32), SMILE, FACE);
    paintMap(c, X(9), Y(32), BLUSH, FACE); paintMap(c, X(41), Y(32), BLUSH, FACE);
  } else {
    const jaw = mood === 4 ? 1 : 0;
    paintMap(c, X(30), Y(19 + jaw), EYE_WIDE, FACE);
    paintMap(c, X(15), Y(23 + jaw), EYE_SQUINT, FACE);
    // the cheek: a lighter bulge that pushes the outline out
    const bx = 11, by = 36 - jaw, br = 8;
    for (let y = -br - 1; y <= br + 1; y++) for (let x = -br - 1; x <= br + 1; x++) {
      const d = Math.hypot(x + 0.5, y + 0.5);
      if (d > br + 1) continue;
      const inside = jarPx(bx + x, by + y + 1) !== '';
      let k = '';
      if (d > br) k = !inside || x + y > 2 ? (inside ? JC.d : JC.K) : '';
      else k = d < 2.6 && x < 0 && y < 0 ? JC.h : x + y < -5 || (x + y < -3 && ((x + y) & 1) === 0) ? JC.h : x + y > 6 ? JC.A : JC.a;
      if (d <= br && Math.hypot(x + 3.5, y + 3.5) < 1.8) k = '#fff3cf';
      if (k) R(c, X(bx + x), Y(by + y), 0.5, 0.5, k);
    }
    // the mouth, and the envelope half out of it
    R(c, X(24), Y(34 + jaw), 4.5, 3, FACE.M ?? JC.M);
    R(c, X(23), Y(35 + jaw), 0.5, 2, JC.K); R(c, X(24), Y(33 + jaw), 4, 0.5, JC.K); R(c, X(24), Y(40 + jaw), 4, 0.5, JC.K);
    envelopeSmall(c, X(28), Y(32 + jaw * 2));
    R(c, X(27), Y(33 + jaw), 1, 0.5, JC.K); R(c, X(27), Y(40 + jaw), 1, 0.5, JC.K);
  }
  jars[mood] = cv;
  return cv;
};

/** A living letterbox: a three-colour glazed jar that blinks and chews. X, Y is the top-left of its tile; the jar stands on the tile's floor and is bigger than the tile. */
export const paintJar = (c: Ctx, X: number, Y: number, fed: boolean, chew: number, blink: boolean, t: number) => {
  seeClock(t);
  const chewing = fed && chew > 0.004;
  const bite = chewing && chew > 0.06;
  const jx = X + JDX, jy = Y + JDY;
  if (bite) c.drawImage(jarOf(4), 0, 0, JW, JH - 1, jx, jy + 1, JW, JH - 1); // the jar squats a pixel on each bite
  else c.drawImage(jarOf(chewing ? 3 : fed ? 2 : blink ? 1 : 0), jx, jy);
  if (!fed) {
    // the sign above it: a letter, please
    const bob = Math.round(Math.sin(t * 3 + X) * 3) / 2;
    envelope(c, X + 2, Y - 21 + bob);
    R(c, X + 7, Y - 13 + bob, 2, 0.5, ENV_EDGE);
    R(c, X + 7.5, Y - 12.5 + bob, 1, 0.5, ENV_EDGE);
  }
};

/* ---------- kite and letter ---------- */

const KQ = { ul: '#ffb45c', ulh: '#ffd592', ur: '#ee6a34', urs: '#d9502a', ll: '#c8371b', lls: '#a92c17', lr: '#8f2414', lrs: '#6e1a10' };
const kites: (HTMLCanvasElement | undefined)[] = [];
/** The diamond: four differently lit quarters, a gold edge, gold cross spars with a boss where they meet. Baked once per size. */
const kiteOf = (small: boolean): HTMLCanvasElement => {
  const slot = small ? 1 : 0;
  const have = kites[slot];
  if (have) return have;
  const A = small ? 9 : 15, top = small ? 8 : 14, bot = small ? 12 : 20; // real pixels: half width, rows above and below the cross spar
  const W = small ? 10 : 16, H = small ? 12 : 19;
  const cx = W; // the middle, between two columns
  const cv = bakePx(W, H, (x, y) => {
    const r = y - 2;
    if (r < 0 || r >= top + bot) return '';
    const hw = r < top ? Math.round(((r + 1) * A) / top) : Math.max(1, Math.round(((top + bot - r) * A) / bot));
    const dx = x < cx ? cx - x : x - cx + 1; // 1 = next to the middle
    if (dx > hw) return '';
    const left = x < cx, upper = r < top;
    if (dx === 1) return left ? PAL.gold : PAL.goldDark; // the upright spar
    if (r === top - 1) return PAL.gold;
    if (r === top) return PAL.goldDark; // the cross spar and its shadow
    if (dx === hw) return left || upper ? PAL.gold : PAL.goldDark; // the bound edge
    const grain = small ? 5 : 6;
    if (upper && left) return (x + r) % grain === 0 || dx === hw - 1 ? KQ.ulh : KQ.ul;
    if (upper) return (x - r + 60) % grain === 0 ? KQ.urs : KQ.ur;
    if (left) return (x - r + 60) % grain === 0 ? KQ.lls : KQ.ll;
    return (x + r) % grain === 0 || dx === hw - 1 ? KQ.lrs : KQ.lr;
  }, PAL.ink);
  const c = cv.getContext('2d');
  if (c) {
    const by = (top + 2) / 2;
    R(c, cx / 2 - 1, by - 1, 2, 2, PAL.goldDark);
    R(c, cx / 2 - 1, by - 1, 1.5, 1.5, PAL.gold);
    R(c, cx / 2 - 0.5, by - 0.5, 0.5, 0.5, '#fff2c0');
  }
  kites[slot] = cv;
  return cv;
};

/** The paper kite: a diamond of four differently lit quarters on gold spars, a red and a gold ribbon. The small one is in flight with the mail tied on. */
export const paintKite = (c: Ctx, X: number, Y: number, t: number, small = false) => {
  seeClock(t);
  const cv = kiteOf(small);
  const W = small ? 10 : 16, top = small ? 6 : 9;
  const x0 = X + 0.5 - W / 2, y0 = Y - top - 1;
  const tipY = y0 + (small ? 11 : 18);
  // two separate ribbons from the lower tip, waving against each other, each in two tones with a dark edge
  const len = small ? 20 : 24;
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < len; i++) {
    const w = i < len - 6 ? 1.5 : 1;
    const s = Math.sin(t * 5 + i * 0.36) * (0.5 + i * 0.085);
    const far = Math.min(2, i * 0.22);
    const xr = Math.round((X - far + s - 0.5) * 2) / 2, xg = Math.round((X + far - s + 0.5) * 2) / 2;
    const y = tipY + i / 2;
    if (pass === 0) {
      R(c, xr - 0.5, y, w + 1, 0.5, PAL.ink);
      if (i < len - 2) R(c, xg - 0.5, y, w + 1, 0.5, PAL.ink);
      if (i === len - 1) R(c, xr, y + 0.5, w, 0.5, PAL.ink);
      if (i === len - 3) R(c, xg, y + 0.5, w, 0.5, PAL.ink);
    } else {
      R(c, xr, y, w, 0.5, i % 8 >= 6 ? PAL.redDark : PAL.red);
      R(c, xr, y, 0.5, 0.5, PAL.redLight);
      if (i < len - 2) { R(c, xg, y, w, 0.5, i % 8 < 2 ? PAL.goldDark : PAL.gold); R(c, xg, y, 0.5, 0.5, '#ffe9a0'); }
    }
  }
  if (small) {
    // the mail it carries: a small envelope on a short cream string from the side corner, clear of the tails
    const sx = X - 5, sy = y0 + 5;
    R(c, sx, sy, 0.5, 1, PAL.paper); R(c, sx - 0.5, sy + 1, 0.5, 1, PAL.paper); R(c, sx - 1, sy + 2, 0.5, 1, PAL.paper);
    R(c, sx - 0.5, sy + 0.5, 0.5, 0.5, PAL.paperShade); R(c, sx - 1, sy + 1.5, 0.5, 0.5, PAL.paperShade);
    envelopeSmall(c, sx - 5.5, sy + 3);
  }
  c.drawImage(cv, x0, y0);
};

const letterTurns: (HTMLCanvasElement | undefined)[] = [];
/** The thrown letter: a sealed envelope turning end over end, in sixteen crisp steps (each baked once). */
export function paintLetter(c: Ctx, X: number, Y: number, spin: number) {
  const step = ((Math.round(spin / (Math.PI / 8)) % 16) + 16) % 16;
  let cv = letterTurns[step];
  if (!cv) {
    const a = step * (Math.PI / 8);
    const ca = Math.cos(a), sa = Math.sin(a);
    cv = bakePx(18, 18, (x, y) => {
      const dx = x + 0.5 - 18, dy = y + 0.5 - 18;
      return envPx(Math.floor(dx * ca + dy * sa + EW), Math.floor(-dx * sa + dy * ca + EH), EW * 2, EH * 2);
    });
    letterTurns[step] = cv;
  }
  c.drawImage(cv, X + 0.5 - 9, Y + 0.5 - 9);
}
