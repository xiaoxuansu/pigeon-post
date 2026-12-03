// Architecture, plants, materials: the scenery layer and the layer the courier touches.
// Everything is built from filled rectangles. Two rules run through the file:
//   - the play layer (bakeTiles) is outlined in INK and uses full-strength colour;
//   - the scenery (bakeScenery) has no ink outline and sits a tone quieter.
import { PAL, R, U, VH, canvasOf, hash, text } from './base';
import type { Ctx } from './base';

/* ---------- colour and texture tools ---------- */

const INK = PAL.ink;
const RED_DEEP = '#5e1a12';
const SHADOW = 'rgba(30,18,40,0.24)';
const SHADOW_SOFT = 'rgba(30,18,40,0.12)';

const mix = (a: string, b: string, t: number): string => {
  const p = (s: string, i: number) => parseInt(s.slice(i, i + 2), 16);
  const ch = (i: number) => Math.round(p(a, i) + (p(b, i) - p(a, i)) * t).toString(16).padStart(2, '0');
  return '#' + ch(1) + ch(3) + ch(5);
};

/** A checkerboard of one colour: the stepped transition between two shade bands. */
const dith = (c: Ctx, x: number, y: number, w: number, h: number, col: string, phase = 0) => {
  for (let yy = 0; yy < h; yy++) for (let xx = (yy + phase + x) & 1; xx < w; xx += 2) R(c, x + xx, y + yy, 1, 1, col);
};

/** The same at the size of one real pixel: the fine transition. */
const dithF = (c: Ctx, x: number, y: number, w: number, h: number, col: string) => {
  const p = Math.round(x * 2);
  for (let yy = 0; yy < h * 2; yy++) for (let xx = (yy + p) & 1; xx < w * 2; xx += 2) R(c, x + xx / 2, y + yy / 2, 0.5, 0.5, col);
};

/** Old lime plaster: rain streaks from the top, damp rising from the foot, flecks, hairline cracks. */
const plasterTex = (c: Ctx, x: number, y: number, w: number, h: number, base: string, seed: number) => {
  const st = mix(base, '#7a5a48', 0.14);
  const st2 = mix(base, '#7a5a48', 0.07);
  const lt = mix(base, '#ffffff', 0.3);
  for (let i = x; i < x + w; i += 3) {
    const n = hash(i, seed);
    if (n > 0.9) {
      const len = 4 + hash(i, seed + 1) * h * 0.35;
      R(c, i, y, 1, len, st2);
      R(c, i, y, 1, len * 0.5, st);
    } else if (n < 0.08) {
      const len = 3 + hash(i, seed + 2) * 12;
      R(c, i, y + h - len, 2, len, st2);
    }
    if (hash(i, seed + 3) > 0.84) R(c, i, y + 6 + hash(i, seed + 4) * (h - 12), 2, 1, hash(i, seed + 5) > 0.5 ? st : lt);
  }
  for (let i = x + 30 + hash(seed, 9) * 40; i < x + w - 12; i += 70 + hash(i, seed + 6) * 80) {
    const cy = y + h * (0.25 + hash(i, seed + 7) * 0.4);
    const dir = hash(i, seed + 8) > 0.5 ? 1 : -1;
    for (let k = 0; k < 5; k++) R(c, i + k * dir, cy + k * 2, 1, 2, st);
    R(c, i + 5 * dir, cy + 10, 2, 1, st);
  }
};

/** Coursed stone seen flat: staggered blocks, most joints only hinted, chipped corners, moss low down. */
const stoneWall = (c: Ctx, x: number, y: number, w: number, h: number, base: string, seed: number, quiet = true) => {
  const joint = mix(base, '#5a4a3a', quiet ? 0.2 : 0.38);
  const lite = mix(base, '#fff6e0', 0.22);
  const dark = mix(base, '#5a4a3a', 0.1);
  const CH = 12;
  const BW = 24;
  R(c, x, y, w, h, base);
  for (let row = 0; row * CH < h; row++) {
    const yy = y + row * CH;
    const hh = Math.min(CH, y + h - yy);
    const off = (row % 2) * (BW / 2) + Math.floor(hash(row, seed) * 6);
    for (let bx = x - off; bx < x + w; bx += BW) {
      const n = hash(bx, seed + row * 13);
      const x0 = Math.max(x, bx);
      const ww = Math.min(x + w, bx + BW) - x0;
      if (ww <= 0) continue;
      if (n > 0.82) R(c, x0, yy, ww, hh, lite);
      else if (n < 0.14) R(c, x0, yy, ww, hh, dark);
      const show = quiet ? hash(bx, seed + row * 7 + 3) > 0.52 : true;
      if (show) {
        R(c, x0, yy + hh - 1, ww, 1, joint);
        if (bx >= x) R(c, bx, yy, 1, hh, joint);
        if (n > 0.3) R(c, x0 + 1, yy, Math.max(0, ww - 2), 1, lite);
        if (hash(bx, seed + row + 31) > 0.7 && bx >= x) R(c, bx, yy + hh - 3, 2, 2, joint); // chipped corner
      }
      if (y + h - yy <= CH * 2 && hash(bx, seed + 41) > 0.45) {
        const mx = x0 + hash(bx, seed + 43) * Math.max(1, ww - 5);
        R(c, mx, yy + hh - 1, 4, 1, '#7f9a5c');
        R(c, mx + 1, yy + hh - 2, 2, 1, '#93ad6b');
      }
    }
  }
};

/* ---------- building blocks of Tang architecture ---------- */

type RoofPal = { tile: string; light: string; dark: string; out: string; ends: string; near: boolean };
const NEAR_ROOF: RoofPal = { tile: PAL.tile, light: '#6a7078', dark: PAL.tileDark, out: INK, ends: '#a2acb8', near: true };
const FAR_ROOF: RoofPal = { tile: '#6a8b91', light: '#78999e', dark: '#55787f', out: '#55787f', ends: '#78999e', near: false };
const QUIET_ROOF: RoofPal = { tile: '#474e58', light: '#6c7480', dark: '#2e333b', out: '#221e29', ends: '#98a2ae', near: true };

type Ribs = { cols: string[]; lip: string };
const ribCache = new Map<RoofPal, Ribs>();
/** The eight real-pixel columns of one tile rib and its channel: a lit crown, the turn into shade, the rib's own shadow in the channel. */
const ribsOf = (p: RoofPal): Ribs => {
  let r = ribCache.get(p);
  if (!r) {
    const hi = mix(p.light, p.ends, 0.55);
    const ch = mix(p.tile, p.dark, 0.45);
    r = { cols: [hi, p.light, p.light, p.tile, p.dark, mix(p.dark, p.out, 0.5), ch, ch], lip: hi };
    ribCache.set(p, r);
  }
  return r;
};

/**
 * One real-pixel column (half a unit wide) of a tiled slope; n counts such columns. Ribs run down it on a
 * four-unit pitch; a course line every four rows cuts each rib into tiles, the butt of every tile catching
 * a line of light, and the pan tiles in the channel break joint with them; three value bands lie across the
 * whole roof: lit under the ridge, plain, shaded toward the eave.
 */
const tileCol = (c: Ctx, X: number, y0: number, y1: number, n: number, p: RoofPal, bandTop: number, bandH: number) => {
  if (y1 <= y0) return;
  const rb = ribsOf(p);
  const m = ((n % 8) + 8) % 8;
  R(c, X, y0, 0.5, y1 - y0, rb.cols[m] ?? p.tile);
  if (m <= 4) {
    for (let r = bandTop + 3; r < y1; r += 4) {
      if (r < y0) continue;
      R(c, X, r, 0.5, 0.5, m <= 2 ? p.dark : p.out);
      if (m <= 2 && r + 0.5 < y1) R(c, X, r + 0.5, 0.5, 0.5, rb.lip);
    }
  } else if (m >= 6) for (let r = bandTop + 1; r < y1; r += 4) if (r >= y0) R(c, X, r, 0.5, 0.5, p.dark);
  const lit = bandTop + Math.round(bandH * 0.34);
  const shade = bandTop + Math.round(bandH * 0.66);
  const odd = (n & 1) === 1;
  if (y0 < lit) R(c, X, y0, 0.5, Math.min(y1, lit + (odd ? 0.5 : 0)) - y0, 'rgba(205,220,240,0.14)');
  const s0 = Math.max(y0, shade - (odd ? 0.5 : 0));
  if (y1 > s0) R(c, X, s0, 0.5, y1 - s0, 'rgba(10,8,20,0.28)');
};

/**
 * One real-pixel column of the eave's edge: round tile ends three units across — a bright rim, a boss in the
 * middle, a shaded foot — with a drip tile between each pair, and a heavy shadow line beneath. b is the eave's underside.
 */
const eaveCol = (c: Ctx, X: number, b: number, n: number, p: RoofPal) => {
  const k = ((n % 8) + 8) % 8;
  R(c, X, b - 4, 0.5, 1, p.dark);
  R(c, X, b - 3, 0.5, 3, p.out);
  if (k >= 6) R(c, X, b - 3, 0.5, k === 6 ? 2 : 1.5, p.dark); // the drip tile
  else {
    const edge = k === 0 || k === 5;
    const yT = b - 3 + (edge ? 0.5 : 0);
    const hh = edge ? 2 : 3;
    R(c, X, yT, 0.5, hh, k >= 4 ? p.dark : p.tile);
    R(c, X, yT, 0.5, k === 0 ? hh - 0.5 : 0.5, p.ends);
    if (k === 2 || k === 3) R(c, X, b - 2, 0.5, 1, k === 2 ? p.ends : p.light);
    if (!edge) R(c, X, b - 0.5, 0.5, 0.5, p.dark);
  }
  R(c, X, b, 0.5, 2, p.out);
};

/**
 * A hipped roof in side elevation. The slope sags: steep under the ridge, flattening to the eave,
 * and the corners sweep up as one solid stroke. Built one real-pixel column at a time.
 */
const roofWith = (c: Ctx, x: number, y: number, w: number, h: number, p: RoofPal, finials = true, ridge = true) => {
  const span = Math.max(4, Math.round(w * 0.27)); // how far the ridge stops short of the eave ends
  const T = w >= 100 ? 11 : w >= 60 ? 8 : 5; // how far the lifted corners reach past the eave
  const S = w >= 100 ? 22 : w >= 60 ? 14 : 8; // where the lift begins
  const LIFT = Math.max(3, Math.min(8, Math.round(h * 0.36)));
  const thick = p.near ? Math.max(5, Math.min(7, Math.round(h * 0.28))) : 3;
  const half = (q: number) => Math.round(q * 2) / 2;
  const slope = (d: number) => (d >= span ? 0 : half((h - 1) * Math.pow(1 - d / span, 0.62)));
  const bottom = (d: number) => h - (d >= S ? 0 : half(LIFT * Math.pow((S - d) / (S + T), 1.5)));
  const top = (d: number): number => {
    const b = bottom(d);
    if (d < 0) return b - 3 - (d <= -T + 2 ? 2 : d <= -T + 3.5 ? 1 : 0); // the tip: three units of body, the very end curls up
    return Math.min(slope(d), b - thick);
  };
  for (let i = -T; i < w + T; i += 0.5) {
    const d = Math.min(i, w - 0.5 - i);
    const t = top(d);
    const b = bottom(d);
    const X = x + i;
    if (!p.near) {
      // far roofs: flat colour and ribs one step darker, nothing that could shimmer
      R(c, X, y + t, 0.5, b - t, p.tile);
      if (((Math.floor(i) % 3) + 3) % 3 === 0 && i % 1 === 0) R(c, X, y + t + 1, 0.5, b - t - 1, p.dark);
      R(c, X, y + b - 2, 0.5, 2, p.dark);
      continue;
    }
    if (d < 0) {
      // the upswept corner: a solid stroke in the outline colour with a lit spine
      R(c, X, y + t - 1, 0.5, b - t + 3, p.out);
      R(c, X, y + t, 0.5, 0.5, p.ends);
      R(c, X, y + t + 0.5, 0.5, 0.5, p.light);
      R(c, X, y + t + 1, 0.5, b - t - 1, p.tile);
      R(c, X, y + b - 1, 0.5, 1, p.dark);
      continue;
    }
    const n = Math.round(i * 2);
    tileCol(c, X, y + t, y + b - 4, n, p, y, h);
    eaveCol(c, X, y + b, n, p);
    R(c, X, y + b, 0.5, 2 + Math.max(0, bottom(d + 0.5) - b), p.out);
    R(c, X, y + t - 1, 0.5, Math.max(1.5, Math.min(top(d - 0.5), b) - t + 1), p.out); // the hip: a heavy line down the slope
    if (d < span && d > 1) R(c, X, y + t + 0.5, 0.5, 0.5, p.light); // a thread of light along the hip tiles
  }
  if (!ridge) return;
  // ridge beam
  const rx = x + span - 2;
  const rw = w - span * 2 + 4;
  if (p.near) {
    R(c, rx, y - 4, rw, 5, p.out);
    R(c, rx + 1, y - 3.5, rw - 2, 0.5, p.ends);
    R(c, rx + 1, y - 3, rw - 2, 1, p.light);
    R(c, rx + 1, y - 2, rw - 2, 1, p.tile);
    R(c, rx + 1, y - 1, rw - 2, 0.5, p.dark);
    for (let i = 5; i < rw - 3; i += 6) {
      R(c, rx + i, y - 3.5, 0.5, 3, p.out); // joints between the ridge tiles
      R(c, rx + i + 0.5, y - 3, 0.5, 2, p.ends);
    }
  } else {
    R(c, rx, y - 3, rw, 4, p.dark);
    R(c, rx + 1, y - 3, rw - 2, 2, p.light);
  }
  if (!finials) return;
  // owl-tail ridge ends (chiwen): a tall block whose horn curls inward over the ridge
  const g = w >= 120 ? 1 : 0;
  const body = p.near ? p.out : p.dark;
  for (const side of [0, 1]) {
    const ex = side === 0 ? rx - 2 : rx + rw + 2;
    const blk = (dx: number, dy: number, bw: number, bh: number, col: string) => R(c, side === 0 ? ex + dx : ex - dx - bw, y + dy, bw, bh, col);
    blk(0, -8 - g, 6 + g, 8 + g, body);
    blk(0, -10 - g, 4, 2, body);
    if (w >= 60) {
      blk(1, -12 - g, 4, 2, body);
      blk(3, -14 - g, 4, 2, body);
      blk(6, -13 - g, 2, 3, body);
      blk(7, -11 - g, 1.5, 1.5, body);
    }
    if (p.near) {
      blk(1, -7 - g, 2, 5 + g, p.tile);
      blk(1, -9 - g, 2, 2, p.tile);
      blk(0.5, -7.5 - g, 0.5, 6 + g, p.light);
      blk(1, -7 - g, 1, 3, p.light);
      blk(3.5, -6 - g, 0.5, 5 + g, p.dark);
      // scales down the creature's back, an eye
      for (let s = 0; s < 3; s++) blk(4, -6 - g + s * 2, 1.5, 0.5, p.tile);
      blk(2, -4.5, 1, 1, p.ends);
      blk(2.5, -4, 0.5, 0.5, p.out);
      if (w >= 60) {
        blk(2, -11 - g, 2, 1, p.tile);
        blk(2, -11.5 - g, 2.5, 0.5, p.light);
        blk(4, -13 - g, 2, 1, p.light);
        blk(4, -13.5 - g, 2.5, 0.5, p.ends);
      }
    }
  }
  if (p.near && w >= 120) {
    const m = x + Math.floor(w / 2);
    R(c, m - 3, y - 6, 6, 2, p.out);
    R(c, m - 2, y - 8, 4, 2, PAL.goldDark);
    R(c, m - 1, y - 9, 2, 1, PAL.gold);
    R(c, m - 1.5, y - 7.5, 0.5, 1.5, PAL.gold);
    R(c, m - 0.5, y - 9.5, 1, 0.5, '#fff0b0');
  }
};

/** A tiled roof seen from the side: a low, wide slope, eaves that lift at the ends. */
export const roof = (c: Ctx, x: number, y: number, w: number, h: number, far = false) => roofWith(c, x, y, w, h, far ? FAR_ROOF : NEAR_ROOF);

/** The tiled cap of a long wall: a straight strip of ribbed tile under a ridge, over a row of round tile ends. */
const tileBand = (c: Ctx, x: number, y: number, w: number, h: number, p: RoofPal) => {
  if (!p.near) {
    R(c, x, y, w, h, p.tile);
    R(c, x, y, w, 2, p.dark);
    R(c, x, y + 1, w, 1, p.light);
    for (let i = 1; i < w - 1; i += 3) R(c, x + i, y + 2, 1, h - 2, p.light);
    R(c, x, y + h - 2, w, 2, p.dark);
    return;
  }
  for (let i = 0; i < w; i += 0.5) {
    tileCol(c, x + i, y + 3, y + h - 4, Math.round(i * 2), p, y, h);
    eaveCol(c, x + i, y + h, Math.round(i * 2), p);
  }
  R(c, x, y - 1, w, 4, p.out);
  R(c, x, y - 0.5, w, 0.5, p.ends);
  R(c, x, y, w, 1, p.light);
  R(c, x, y + 1, w, 1, p.tile);
  for (let i = 4; i < w - 2; i += 6) R(c, x + i, y - 0.5, 0.5, 2.5, p.out);
};
/** A row of bracket sets (dougong) under an eave, on a painted beam. Ten pixels tall. */
export const brackets = (c: Ctx, x: number, y: number, w: number, far = false) => {
  if (far) {
    R(c, x, y, w, 2, '#6f8486');
    R(c, x, y + 7, w, 2, '#8a9a98');
    for (let i = 2; i < w - 8; i += 12) {
      R(c, x + i, y + 2, 9, 2, '#8a9a98');
      R(c, x + i + 2, y + 4, 5, 2, '#8a9a98');
      R(c, x + i + 3, y + 6, 3, 1, '#6f8486');
      R(c, x + i + 10, y + 3, 1, 3, '#7c9a9c');
    }
    return;
  }
  R(c, x, y, w, 7, '#8a7264'); // the band sits in the eave's shade
  R(c, x, y, w, 2, '#5a4640');
  R(c, x, y + 5, w, 2, '#a48c7a');
  const n = Math.max(1, Math.floor((w - 4) / 16));
  const pad = Math.floor((w - n * 16 + 5) / 2);
  for (let k = 0; k < n; k++) {
    const i = x + pad + k * 16;
    R(c, i, y + 1, 11, 3, PAL.red); // top arm, three pixels: lit, body, dark underside
    R(c, i, y + 1, 11, 1, PAL.redLight);
    R(c, i, y + 3, 11, 1, RED_DEEP);
    R(c, i, y + 2, 1, 1, PAL.gold); // gilt arm ends
    R(c, i + 10, y + 2, 1, 1, PAL.gold);
    R(c, i + 2, y + 4, 7, 3, PAL.red); // lower arm
    R(c, i + 2, y + 6, 7, 1, RED_DEEP);
    R(c, i + 2, y + 5, 1, 1, PAL.gold);
    R(c, i + 8, y + 5, 1, 1, PAL.gold);
    R(c, i + 4, y + 2, 3, 4, PAL.redDark); // the block the arms cross on
    R(c, i + 5, y + 3, 1, 1, PAL.gold);
    if (k < n - 1) {
      // an inverted-V strut between two sets
      R(c, i + 13, y + 1, 1, 2, PAL.red);
      R(c, i + 12, y + 3, 1, 2, PAL.redDark);
      R(c, i + 14, y + 3, 1, 2, PAL.redDark);
      R(c, i + 11, y + 5, 2, 2, RED_DEEP);
      R(c, i + 14, y + 5, 2, 2, RED_DEEP);
    }
  }
  // the painted beam: vermilion with jade, blue and gold panels
  R(c, x, y + 7, w, 3, PAL.red);
  R(c, x, y + 7, w, 1, PAL.redLight);
  R(c, x, y + 9, w, 1, RED_DEEP);
  for (let i = 3; i + 12 < w; i += 16) {
    R(c, x + i, y + 8, 5, 1, PAL.jade);
    R(c, x + i + 5, y + 8, 1, 1, PAL.gold);
    R(c, x + i + 6, y + 8, 4, 1, PAL.blue);
    R(c, x + i + 10, y + 8, 1, 1, PAL.gold);
  }
};
export const column = (c: Ctx, x: number, y: number, h: number, w = 5, far = false) => {
  if (far) {
    R(c, x, y, w, h, '#7f9496');
    R(c, x, y, 1, h, '#8fa4a4');
    R(c, x + w - 1, y, 1, h, '#6f8486');
    return;
  }
  R(c, x, y, w, h, PAL.red);
  const lt = w >= 7 ? 2 : 1;
  R(c, x, y, lt, h, PAL.redLight);
  if (w >= 7) {
    R(c, x, y, 1, h, '#f07a48');
    for (let yy = 0; yy < h; yy += 2) R(c, x + lt, y + yy, 1, 1, PAL.redLight); // stepped turn out of the light
  }
  const dk = w >= 7 ? 3 : w >= 5 ? 2 : 1;
  R(c, x + w - dk, y, dk, h, PAL.redDark);
  if (w >= 5) for (let yy = 0; yy < h; yy += 2) R(c, x + w - dk - 1, y + yy, 1, 1, PAL.redDark); // stepped turn into shade
  R(c, x + w - 1, y, 1, h, RED_DEEP);
  if (w >= 5) {
    R(c, x + (w >= 7 ? 1 : 0.5), y + 6, 0.5, h - 14, '#ff9a66'); // a thread of sheen down the lacquer
    R(c, x + w - 0.5, y + 4, 0.5, h - 9, '#3f100c');
  }
  // capital: a gilt collar under a bearing block
  R(c, x - 1, y, w + 2, 3, PAL.redDark);
  R(c, x - 1, y, w + 2, 1, PAL.red);
  R(c, x - 1, y + 3, w + 2, 1, PAL.goldDark);
  R(c, x, y + 3, 2, 1, PAL.gold);
  R(c, x - 1, y + 3, w + 2, 0.5, PAL.gold);
  R(c, x - 1, y + 2.5, w + 2, 0.5, RED_DEEP);
  R(c, x, y + 4, w, 2, SHADOW);
  if (w >= 7) {
    // sparrow braces spreading under the beam
    for (const s of [-1, 1]) {
      const bx = s < 0 ? x - 7 : x + w + 1;
      R(c, bx, y, 6, 2, PAL.red);
      R(c, bx, y + 1, 6, 1, PAL.redDark);
      R(c, s < 0 ? bx + 2 : bx, y + 2, 4, 2, PAL.redDark);
      R(c, s < 0 ? bx + 4 : bx, y + 4, 2, 1, RED_DEEP);
      R(c, s < 0 ? bx + 1 : bx + 4, y, 1, 1, PAL.gold);
    }
    R(c, x, y + h - 9, w, 1, PAL.goldDark); // a gilt band above the base
  }
  // stone drum base on a plinth
  R(c, x - 1, y + h - 5, w + 2, 2, PAL.stoneLight);
  R(c, x - 2, y + h - 3, w + 4, 3, PAL.stone);
  R(c, x - 2, y + h - 3, w + 4, 1, PAL.stoneLight);
  R(c, x + w, y + h - 3, 2, 3, PAL.stoneShade);
  R(c, x - 2, y + h - 1, w + 4, 1, PAL.stoneDark);
  R(c, x - 1, y + h - 5, w + 2, 0.5, '#f6eeda');
  R(c, x - 1, y + h - 3.5, w + 2, 0.5, PAL.stoneShade);
  R(c, x - 2, y + h - 3, 0.5, 2, '#f6eeda');
};

export type Light = { x: number; y: number; r: number; col: string };

/**
 * A round silk lantern: a stepped oval nine wide (eleven when big) in three reds round a hot core,
 * two ribs, gilt caps, a knotted tassel. (x, y) is the top-left of its 7-wide cap; halo paints two
 * warm discs on whatever wall is behind it.
 */
export const lantern = (c: Ctx, x: number, y: number, lights: Light[] | null, drop = 6, big = false, halo = false) => {
  const ax = x + 3.5; // the axis it hangs on
  const hw = big ? 5.5 : 4.5;
  const bh = big ? 13 : 10;
  const my = y + 2 + Math.floor(bh / 2);
  if (halo) {
    blob(c, x + 3, my, 16, 'rgba(255,170,80,0.10)');
    blob(c, x + 3, my, 10, 'rgba(255,186,96,0.18)');
  }
  R(c, x + 3, y - drop, 1, drop, PAL.line);
  R(c, x + 3, y - drop, 0.5, drop, '#4a3a4a');
  // gilt cap: a loop, a crown, a collar
  R(c, x + 2.5, y - 0.5, 2, 0.5, PAL.goldDark);
  R(c, x + 2, y, 3, 1, PAL.gold);
  R(c, x + 2, y, 2, 0.5, '#fff0b0');
  R(c, x + 1, y + 1, 5, 1, PAL.goldDark);
  R(c, x + 1, y + 1, 4, 0.5, PAL.gold);
  R(c, x + 1, y + 1.5, 5, 0.5, '#8a5e14');
  const dk = '#4a0f0c';
  const rows = bh * 2;
  for (let r = 0; r < rows; r++) {
    const vv = Math.abs(((r + 0.5) / rows) * 2 - 1);
    const half = Math.max(2, Math.round(hw * Math.pow(1 - Math.pow(vv, 2.7), 1 / 2.7) * 2) / 2);
    const Y = y + 2 + r / 2;
    const low = r > rows * 0.74;
    R(c, ax - half, Y, half * 2, 0.5, dk);
    if (r === 0 || r === rows - 1) continue;
    R(c, ax - half + 0.5, Y, half * 2 - 1, 0.5, low ? '#8f1e10' : '#b22a14'); // deep red at the edge
    if (half >= 3) {
      R(c, ax - half + 1.5, Y, half * 2 - 3.5, 0.5, low ? '#c02e16' : '#d8361a'); // vermilion
      const w = Math.round(half * 0.9 * 2) / 2;
      R(c, ax - w / 2 - 0.5, Y, w, 0.5, low ? '#d8361a' : '#f0562a'); // orange belly, toward the light
      if (vv < 0.45) R(c, ax - 1, Y, 2, 0.5, '#ffb85a'); // the flame showing through
      if (vv < 0.24) R(c, ax - 0.5, Y, 1, 0.5, '#ffe9a8');
    }
    // ribs: four bamboo hoops seen edge on, bowing with the silk
    for (const f of [-0.84, -0.46, 0.46, 0.84]) R(c, ax + Math.round(f * half * 2) / 2 - (f < 0 ? 0 : 0.5), Y, 0.5, 0.5, f < 0 ? '#a02410' : '#7a160c');
    if (vv > 0.3 && vv < 0.62 && r < rows / 2) R(c, ax - half + 1, Y, 0.5, 0.5, '#ff9a6a'); // sheen on the lit shoulder
  }
  const yb = y + 2 + bh;
  R(c, x + 1, yb, 5, 1, PAL.goldDark);
  R(c, x + 1, yb, 4, 0.5, PAL.gold);
  R(c, x + 2, yb + 1, 3, 1, PAL.gold);
  R(c, x + 2, yb + 1.5, 3, 0.5, '#8a5e14');
  R(c, x + 3, yb + 2, 1, 1, PAL.gold); // the knot
  R(c, x + 3, yb + 2, 0.5, 0.5, '#fff0b0');
  const tl = big ? 4.5 : 3;
  for (let k = 0; k < 4; k++) R(c, x + 2.5 + k * 0.5, yb + 3, 0.5, tl - (k === 0 || k === 3 ? 0.5 : 0) + (k === 1 ? 1 : 0), k === 0 ? '#f0562a' : k === 3 ? '#8f1e10' : k === 1 ? '#d8361a' : '#b22a14');
  if (lights) lights.push({ x: x + 3.5, y: my, r: big ? 28 : 24, col: '255,150,60' });
};
/** An embroidered hanging banner on a rod, swallow-tailed. Seven pixels wide. */
export const banner = (c: Ctx, x: number, y: number, col: string, len = 14) => {
  const dk = mix(col, '#1a1420', 0.35);
  const lt = mix(col, '#ffffff', 0.3);
  R(c, x - 2, y, 9, 1, PAL.goldDark); // rod
  R(c, x - 2, y, 1, 2, PAL.gold);
  R(c, x + 6, y, 1, 2, PAL.gold);
  R(c, x - 1, y + 1, 7, len, col);
  R(c, x - 1, y + 1, 1, len, lt);
  R(c, x + 4, y + 1, 2, len, dk);
  for (let yy = 1; yy <= len; yy += 2) R(c, x + 3, y + yy, 1, 1, dk);
  R(c, x - 1, y + 1, 7, 1, dk);
  R(c, x - 1, y + 3, 7, 1, PAL.gold); // gold border
  R(c, x + 2, y + 5, 1, 1, PAL.gold); // a small diamond emblem
  R(c, x + 1, y + 6, 3, 1, PAL.gold);
  R(c, x, y + 7, 5, 1, PAL.gold);
  R(c, x + 1, y + 8, 3, 1, PAL.gold);
  R(c, x + 2, y + 9, 1, 1, PAL.gold);
  R(c, x + 2, y + 7, 1, 1, PAL.red);
  if (len >= 18) {
    R(c, x + 1, y + 12, 3, 1, lt);
    R(c, x + 2, y + 11, 1, 3, lt);
  }
  R(c, x - 1, y + len - 2, 7, 1, PAL.gold);
  // swallow tail: two points and a notch between
  R(c, x - 1, y + len + 1, 3, 2, col);
  R(c, x + 3, y + len + 1, 3, 2, dk);
  R(c, x - 1, y + len + 3, 2, 2, col);
  R(c, x + 4, y + len + 3, 2, 2, dk);
  R(c, x - 1, y + len + 5, 1, 1, col);
  R(c, x + 5, y + len + 5, 1, 1, dk);
  R(c, x - 1, y + len + 1, 1, 4, lt);
};

// One peony bloom at real-pixel size, seven units across: ruffled petals in rings round a gold heart.
const BLOOM = [
  '....pppppp....',
  '..ppmmmmmmpp..',
  '.pmmmpppmmmmd.',
  '.pmmpmmmmpmmd.',
  'pmmpmmddmmpmmd',
  'pmmpmdyydmpmmd',
  'pmmmmdyyddmmmd',
  'pmmpmmddddpmmd',
  'pmmmpmmmmpmmdd',
  '.mmmmppppmmmd.',
  '.dmmmmmmmmmdd.',
  '..ddmmmmmmdd..',
  '...oddddddo...',
  '.....oooo.....',
];

/**
 * Peonies, lush, about 28 by 27: big layered blooms over a dark leaf mass that spills over the rim.
 * kind 0 stands in a blue-and-white porcelain bowl, kind 1 in an ochre trough with a gilt fret.
 * x is the left of a 16-wide footprint (the planter overhangs it), y the ground it stands on.
 */
export const peonies = (c: Ctx, x: number, y: number, kind = 0) => {
  const cx = x + 8;
  const top = y - 10;
  if (kind === 0) {
    const navy = '#27405f';
    R(c, cx - 12, y - 10, 24, 1, navy);
    R(c, cx - 13, y - 9, 26, 2, navy);
    R(c, cx - 12, y - 9, 24, 2, '#f4f6f6');
    R(c, cx - 12, y - 7, 24, 4, navy);
    R(c, cx - 11, y - 7, 22, 4, '#eef2f4');
    R(c, cx - 11, y - 7, 22, 1, PAL.blue);
    R(c, cx - 10, y - 3, 20, 1, navy);
    R(c, cx - 9, y - 3, 18, 1, '#e4eaee');
    R(c, cx - 8, y - 2, 16, 1, navy);
    R(c, cx - 7, y - 2, 14, 1, '#cfd8e0');
    R(c, cx - 6, y - 1, 12, 1, navy);
    R(c, cx - 5, y - 1, 10, 1, '#9fb0c2');
    R(c, cx + 5, y - 9, 7, 2, '#dfe6ea'); // the side turned from the light
    R(c, cx + 6, y - 6, 5, 3, '#cfd8e0');
    R(c, cx + 5, y - 3, 4, 1, '#b8c4d0');
    R(c, cx - 12, y - 9, 17, 0.5, '#ffffff'); // glaze catching the light on the rim
    R(c, cx - 11, y - 3.5, 22, 0.5, PAL.blue);
    R(c, cx - 10.5, y - 6.5, 0.5, 3, '#ffffff');
    for (let k = -10; k <= 6; k += 5) {
      R(c, cx + k + 3.5, y - 6, 1, 0.5, navy); // a leaf off each scroll, a dot between
      R(c, cx + k + 4, y - 5.5, 0.5, 1, PAL.blue);
      R(c, cx + k + 0.5, y - 6, 1, 0.5, PAL.blue);
      // a painted cobalt scroll
      R(c, cx + k, y - 5, 3, 1, PAL.blue);
      R(c, cx + k + 2, y - 6, 2, 1, PAL.blue);
      R(c, cx + k + 1, y - 4, 1, 1, navy);
      R(c, cx + k + 3, y - 4, 1, 1, PAL.blue);
    }
  } else {
    const och = '#b88838';
    const ochD = '#7a5418';
    R(c, cx - 15, y - 11, 30, 4, ochD);
    R(c, cx - 14, y - 10, 28, 2, '#e0b660');
    R(c, cx - 14, y - 10, 28, 1, '#f6dc98');
    R(c, cx - 14, y - 8, 28, 7, ochD);
    R(c, cx - 13, y - 8, 26, 6, och);
    R(c, cx - 13, y - 8, 26, 1, '#8f6a26');
    R(c, cx + 6, y - 7, 7, 5, '#9c7030');
    for (let k = -11; k <= 7; k += 6) {
      // a gilt key-fret
      R(c, cx + k, y - 6, 5, 1, PAL.gold);
      R(c, cx + k, y - 6, 1, 3, PAL.gold);
      R(c, cx + k, y - 4, 3, 1, PAL.gold);
      R(c, cx + k + 2, y - 5, 1, 1, PAL.goldDark);
    }
    R(c, cx - 12, y - 1, 5, 1, ochD);
    R(c, cx + 7, y - 1, 5, 1, ochD);
    R(c, cx - 14, y - 10, 20, 0.5, '#fff0c0'); // a gilt lip, studs along the foot
    R(c, cx - 13, y - 7.5, 26, 0.5, '#d6a84e');
    R(c, cx - 13, y - 2.5, 26, 0.5, '#8f6a26');
    for (let k = -12; k <= 11; k += 3) R(c, cx + k, y - 3.5, 1, 0.5, PAL.gold);
  }
  // the leaf mass, with a few leaves hanging over the rim
  const discs: Disc[] = [[cx - 8, top - 4, 6], [cx + 8, top - 4, 6], [cx, top - 7, 8], [cx - 5, top - 11, 5], [cx + 5, top - 11, 5], [cx - 12, top - 2, 3.4], [cx + 12, top - 2, 3.4]];
  foliage(c, discs, x * 7 + kind * 3, LEAF, 0);
  for (const [dx, dy, w, col] of [[-14, 0, 4, LEAF.mid], [-12, 2, 2, LEAF.dark], [10, 0, 4, LEAF.dark], [11, 2, 2, LEAF.mid], [-3, 0, 3, LEAF.light], [3, 1, 2, LEAF.mid]] as const) R(c, cx + dx, top + dy, w, 1, col);
  // blooms: seven across, three tones — a pale lit rim, the petal colour, a deep heart and underside
  const bloom = (fx: number, fy: number, mid: string, deep: string, pale: string) => {
    const ink: Record<string, string> = { p: pale, m: mid, d: deep, y: '#f6d06a', o: mix(deep, '#1a1420', 0.45) };
    BLOOM.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        const col = ink[row[i] ?? '.'];
        if (col) R(c, fx + i / 2, fy + j / 2, 0.5, 0.5, col);
      }
    });
  };
  const PINK = ['#e8799a', '#b03a5e', '#ffd0d8'] as const;
  const RED = ['#d2364c', '#8a1a2e', '#ff8f9c'] as const;
  const PALE = ['#f6c3cf', '#d98aa2', '#fff4f4'] as const;
  const order = kind === 0 ? [PINK, RED, PALE, RED, PALE, PINK] : [RED, PINK, RED, PALE, PINK, RED];
  const SPOTS = [[-14, -9], [-8, -15], [0, -18], [7, -12], [-5, -8], [2, -9]] as const;
  SPOTS.forEach(([dx, dy], i) => {
    const p = order[i] ?? PINK;
    bloom(cx + dx, top + dy, p[0], p[1], p[2]);
  });
  // one bud on a stem
  R(c, cx + 12, top - 13, 1, 5, LEAF.mid);
  R(c, cx + 11, top - 17, 3, 4, RED[0]);
  R(c, cx + 11, top - 17, 1, 2, RED[2]);
  R(c, cx + 12, top - 14, 2, 1, RED[1]);
};
export const blob = (c: Ctx, cx: number, cy: number, r: number, col: string) => {
  for (let dy = -r; dy <= r; dy += 2) {
    const w = Math.round(Math.sqrt(Math.max(0, r * r - dy * dy)));
    R(c, cx - w, cy + dy, w * 2, 2, col);
  }
};

/* ---------- foliage: clumps of leaves, lit from the upper left ---------- */

type Disc = readonly [number, number, number];
type LeafPal = { out: string; dark: string; mid: string; light: string; hi: string };
const LEAF: LeafPal = { out: '#17302b', dark: PAL.leafDark, mid: PAL.leaf, light: '#5c9c62', hi: '#8cc47c' };
const fadeLeaf = (k: number, to = '#5f9388'): LeafPal => ({
  out: mix(LEAF.out, to, k), dark: mix(LEAF.dark, to, k), mid: mix(LEAF.mid, to, k), light: mix(LEAF.light, to, k), hi: mix(LEAF.hi, to, k),
});

const discAt = (discs: readonly Disc[], px: number, py: number): number => {
  for (let i = discs.length - 1; i >= 0; i--) {
    const d = discs[i];
    if (!d) continue;
    const dx = px - d[0];
    const dy = py - d[1];
    if (dx * dx + dy * dy <= d[2] * d[2]) return i;
  }
  return -1;
};

/**
 * Paints a union of discs as leafage at the size of real pixels: a one-pixel rim, three shade bands per
 * clump with dithered turns, and short leaf strokes a tone up or down scattered through them.
 */
const foliage = (c: Ctx, discs: readonly Disc[], seed: number, p: LeafPal, under = 0) => {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const [cx, cy, r] of discs) {
    x0 = Math.min(x0, Math.floor(cx - r));
    y0 = Math.min(y0, Math.floor(cy - r));
    x1 = Math.max(x1, Math.ceil(cx + r));
    y1 = Math.max(y1, Math.ceil(cy + r));
  }
  const W = (x1 - x0 + 1) * 2 + 2;
  const H = (y1 - y0 + 1) * 2 + 2;
  const grid = new Int16Array(W * H).fill(-1);
  for (let gy = 1; gy < H - 1; gy++) for (let gx = 1; gx < W - 1; gx++) grid[gy * W + gx] = discAt(discs, x0 + (gx - 1) / 2 + 0.25, y0 + (gy - 1) / 2 + 0.25);
  const at = (gx: number, gy: number): number => (gx < 0 || gy < 0 || gx >= W || gy >= H ? -1 : (grid[gy * W + gx] ?? -1));
  const U2 = under * 2;
  for (let gy = 1; gy < H - 1; gy++) {
    const py = y0 + (gy - 1) / 2;
    let run = '';
    let rs = 1;
    for (let gx = 1; gx <= W - 1; gx++) {
      let col = '';
      const i = gx < W - 1 ? at(gx, gy) : -1;
      const d = i >= 0 ? discs[i] : undefined;
      if (d) {
        if (at(gx - 1, gy) < 0 || at(gx + 1, gy) < 0 || at(gx, gy - 1) < 0 || at(gx, gy + 1) < 0) col = p.out;
        else {
          const px = x0 + (gx - 1) / 2;
          const r = d[2];
          const ax = (px - (d[0] - r * 0.26)) / (r * 0.8);
          const ay = (py - (d[1] - r * 0.32)) / (r * 0.8);
          const m = ax * ax + ay * ay;
          const bx = (px - (d[0] - r * 0.4)) / (r * 0.45);
          const by = (py - (d[1] - r * 0.5)) / (r * 0.45);
          const l = bx * bx + by * by;
          const odd = ((gx + gy) & 1) === 0;
          const n = hash(Math.floor(px + (gy & 2) * 0.25) * 3 + seed, gy * 5 + 1); // a leaf: one unit long, one real pixel thick
          col = l < 0.7 || (l < 1 && odd) ? p.light : m < 0.8 || (m < 1 && odd) ? p.mid : p.dark;
          // the underside of the whole mass is in its own shade
          if (under > 0 && (at(gx, gy + U2) < 0 || (odd && at(gx, gy + U2 + 4) < 0))) col = p.dark;
          if (n > 0.9) col = col === p.dark ? p.mid : col === p.mid ? p.light : p.hi;
          else if (n < 0.09) col = col === p.light ? p.mid : col === p.mid ? p.dark : p.out;
        }
      }
      if (col !== run) {
        if (run) R(c, x0 + (rs - 1) / 2, py, (gx - rs) / 2, 0.5, run);
        run = col;
        rs = gx;
      }
    }
  }
};

/**
 * A lychee tree in fruit: a round, heavy crown of leaf clumps on a forked trunk, small red fruit in
 * threes hanging through the lower two thirds. fade pushes it back into the air of the scene.
 */
export const lycheeTree = (c: Ctx, x: number, y: number, s: number, scale = 1, fade = 0) => {
  x = Math.round(x);
  y = Math.round(y);
  const f = (col: string) => (fade > 0 ? mix(col, '#5f9388', fade) : col);
  const h = Math.round((32 + Math.round(hash(s, 1) * 6)) * scale);
  const bark = f('#2e1a10');
  const wood = f(PAL.wood);
  const woodDk = f(PAL.woodDark);
  const woodLt = f('#a06a3c');
  const lean = hash(s, 2) > 0.5 ? 1 : -1;
  // trunk: a flared foot, a slight lean, then a Y fork whose limbs vanish into the crown
  const fork = Math.round(h * 0.52);
  for (let k = 0; k < fork; k++) {
    const tx = x + (k > fork * 0.5 ? lean : 0);
    R(c, tx - 3, y - k - 1, 7, 1, bark);
    R(c, tx - 2, y - k - 1, 5, 1, woodDk);
    R(c, tx - 2, y - k - 1, 2, 1, wood);
    R(c, tx - 2.5, y - k - 1, 0.5, 1, woodLt); // a lit edge
    if (k % 3 === 0) R(c, tx - 2, y - k - 1, 1, 1, woodLt);
    if (k % 4 < 3) R(c, tx - 0.5 + ((k >> 2) & 1), y - k - 1, 0.5, 1, bark); // bark furrows, broken
    if (k % 5 === 2) R(c, tx + 1, y - k - 1, 1.5, 0.5, bark);
    if (k % 7 === 3) R(c, tx - 1.5, y - k - 1, 1, 0.5, woodDk);
  }
  R(c, x - 5, y - 3, 11, 3, bark);
  R(c, x - 4, y - 3, 9, 2, woodDk);
  R(c, x - 4, y - 3, 3, 1, wood);
  R(c, x - 7, y - 1, 15, 1, bark);
  const fx0 = x + lean;
  const rise = h - fork + 6;
  for (let k = 0; k < rise; k++) {
    const dl = Math.round(k * 0.75);
    const dr = Math.round(k * 0.6);
    R(c, fx0 - 4 - dl, y - fork - k - 1, 5, 1, bark);
    R(c, fx0 - 3 - dl, y - fork - k - 1, 3, 1, woodDk);
    R(c, fx0 - 3 - dl, y - fork - k - 1, 1, 1, wood);
    R(c, fx0 + dr, y - fork - k - 1, 4, 1, bark);
    R(c, fx0 + 1 + dr, y - fork - k - 1, 2, 1, woodDk);
  }
  R(c, fx0 - 1, y - fork - 3, 3, 3, bark); // the crotch of the fork
  for (let k = 0; k < 4; k++) R(c, fx0 + 5 + Math.round(rise * 0.4) + k * 2, y - fork - Math.round(rise * 0.7) - k, 2, 1, bark); // a side twig
  const q = scale * 1.15;
  const cy = y - h - Math.round(13 * q);
  const discs: Disc[] = [
    [x, cy, 17 * q],
    [x - 10 * q, cy + 3 * q, 13 * q],
    [x + 10 * q, cy + 3 * q, 13 * q],
  ];
  const N = 10;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + hash(s + 11, i) * 0.4;
    const low = Math.sin(a) > 0.3;
    discs.push([x + Math.cos(a) * 20 * q, cy + Math.sin(a) * (low ? 11 : 14) * q, (low ? 6 : 7 + hash(s + 13, i) * 3) * q]);
  }
  discs.push([x - 5 * q, cy - 5 * q, 9 * q], [x + 7 * q, cy - 2 * q, 8 * q], [x - 2 * q, cy + 6 * q, 7 * q]);
  const pal = fade > 0 ? fadeLeaf(fade) : LEAF;
  if (fade >= 0.1) pal.out = pal.dark; // set back from the play layer: no outline darker than its own shade
  foliage(c, discs, s * 17, pal, 5);
  // lighter leaf clumps where the light falls, upper left
  for (let i = 0; i < 9; i++) {
    const lx = Math.round(x - 16 * q + hash(s + 21, i) * 20 * q);
    const ly = Math.round(cy - 14 * q + hash(s + 22, i) * 14 * q);
    if (discAt(discs, lx - 2, ly - 2) < 0 || discAt(discs, lx + 4, ly + 3) < 0) continue;
    R(c, lx, ly, 3, 1, pal.hi);
    R(c, lx + 1, ly + 1, 3, 1, pal.light);
  }
  // fruit: single small lychees, grouped in threes
  const red = f('#d8382c');
  const hi = f('#ff9c6a');
  const deep = f('#7e1a1a');
  const far = fade >= 0.3;
  const inside = (px: number, py: number) => discAt(discs, px - 2, py - 2) >= 0 && discAt(discs, px + 5, py + 5) >= 0;
  const groups = Math.round((far ? 4 : 7) * scale);
  const placed: [number, number][] = [];
  const TRIO = [[0, 0, 3], [4, 2, 2], [-2, 3, 2]] as const;
  for (let i = 0, made = 0; made < groups && i < 80; i++) {
    const bx = Math.round(x + (hash(s + 3, i) - 0.5) * 60 * q);
    const by = Math.round(cy + (hash(s + 5, i) - 0.3) * 34 * q);
    if (!inside(bx - 2, by) || !inside(bx + 4, by + 4)) continue;
    if (placed.some(([qx, qy]) => Math.abs(qx - bx) < 10 && Math.abs(qy - by) < 8)) continue;
    placed.push([bx, by]);
    made++;
    for (const [dx, dy, sz] of TRIO) {
      // one round fruit: a short stalk, a glint, a dark foot, its shadow on the leaves
      const z = far ? 1.5 : sz === 3 ? 3 : 2.5;
      const fx = bx + dx;
      const fy = by + dy;
      R(c, fx + 0.5, fy + z, z - 0.5, 0.5, pal.dark);
      R(c, fx + 0.5, fy, z - 1, 0.5, red);
      R(c, fx, fy + 0.5, z, z - 1, red);
      R(c, fx + 0.5, fy + z - 0.5, z - 1, 0.5, deep);
      if (far) continue;
      R(c, fx, fy + z - 1, z, 0.5, deep);
      R(c, fx + z - 0.5, fy + 1, 0.5, z - 2, deep);
      R(c, fx + 0.5, fy + 0.5, 1, 0.5, hi);
      R(c, fx + 0.5, fy + 1, 0.5, 0.5, hi);
      R(c, fx + z / 2, fy - 1, 0.5, 1, bark);
    }
  }
};
/** A low run of hedge or shrubs between x0 and x1, standing on yb. */
const hedge = (c: Ctx, x0: number, x1: number, yb: number, hgt: number, seed: number, p: LeafPal) => {
  const discs: Disc[] = [];
  for (let x = x0; x < x1; x += 9) {
    const r = hgt * (0.45 + hash(x, seed) * 0.3);
    discs.push([x + hash(x, seed + 1) * 5, yb - r * 0.9 - hash(x, seed + 2) * hgt * 0.3, r]);
  }
  foliage(c, discs, seed, p);
};

/** A carved window: a vermilion frame around glowing gold lattice. */
const lattice = (c: Ctx, x: number, y: number, w: number, h: number, kind: number) => {
  R(c, x - 4, y - 4, w + 8, h + 8, RED_DEEP);
  R(c, x - 3, y - 3, w + 6, h + 6, PAL.red);
  R(c, x - 3, y - 3, w + 6, 1, PAL.redLight);
  R(c, x - 3, y - 3, 1, h + 6, PAL.redLight);
  R(c, x + w + 2, y - 3, 1, h + 6, PAL.redDark);
  R(c, x - 1, y - 1, w + 2, h + 2, RED_DEEP);
  R(c, x, y, w, h, '#eda844');
  R(c, x + 3, y + 2, w - 6, h - 6, '#f6c05a'); // the glow gathers toward the middle
  R(c, x + 8, y + 5, w - 16, h - 16, '#fbd47a');
  R(c, x + 15, y + 9, w - 30, h - 30, '#fee6a0');
  dith(c, x + 3, y + h - 4, w - 6, 2, '#eda844');
  const bar = '#a8481c';
  const pane = Math.floor(w / 3);
  if (kind === 0) {
    for (let i = 3; i < w; i += 4) R(c, x + i, y, 1, h, bar);
    for (let j = 3; j < h; j += 4) R(c, x, y + j, w, 1, bar);
    for (let i = 3; i < w; i += 8) for (let j = 3; j < h; j += 8) R(c, x + i - 1, y + j - 1, 3, 3, bar); // knots where bars cross
  } else {
    for (let i = 2; i < w; i += 3) R(c, x + i, y, 1, h, bar);
    for (const j of [Math.floor(h * 0.2), Math.floor(h * 0.5), Math.floor(h * 0.8)]) R(c, x, y + j, w, 2, bar);
  }
  for (const i of [pane, pane * 2]) {
    R(c, x + i - 1, y, 3, h, PAL.redDark);
    R(c, x + i - 1, y, 1, h, PAL.red);
  }
  R(c, x, y, w, 2, 'rgba(94,26,18,0.5)'); // the frame's shadow on the paper
};

/** A big three-tier bracket set standing on a beam whose top is yb; cx is the column axis. */
const dougong = (c: Ctx, cx: number, yb: number) => {
  const arm = (half: number, y: number) => {
    R(c, cx - half, y, half * 2, 4, PAL.red);
    R(c, cx - half, y, half * 2, 1, PAL.redLight);
    R(c, cx - half, y + 2, half * 2, 2, PAL.redDark); // a dark underside: the arm is a heavy timber
    R(c, cx - half, y + 3, half * 2, 1, RED_DEEP);
    R(c, cx - half - 2, y - 3, 5, 4, PAL.redDark); // bearing blocks at the ends
    R(c, cx + half - 3, y - 3, 5, 4, PAL.redDark);
    R(c, cx - half - 2, y - 3, 5, 1, PAL.red);
    R(c, cx + half - 3, y - 3, 5, 1, PAL.red);
    R(c, cx - half - 1, y, 2, 3, PAL.goldDark); // gilt arm ends
    R(c, cx + half - 1, y, 2, 3, PAL.goldDark);
    R(c, cx - half - 1, y, 1, 2, PAL.gold);
    R(c, cx + half - 1, y, 1, 2, PAL.gold);
    R(c, cx - half + 1, y + 0.5, half * 2 - 2, 0.5, '#f07a48'); // a thread of light along the arm's upper arris
    R(c, cx - half - 2, y - 3, 0.5, 4, PAL.red);
    R(c, cx + half - 3, y - 3, 0.5, 4, PAL.red);
    R(c, cx - half + 2.5, y - 3, 0.5, 4, RED_DEEP);
    R(c, cx + half + 1.5, y - 3, 0.5, 4, RED_DEEP);
    R(c, cx - half - 1, y + 2.5, 2, 0.5, '#8a5e14');
    R(c, cx + half - 1, y + 2.5, 2, 0.5, '#8a5e14');
  };
  R(c, cx - 5, yb - 5, 10, 5, PAL.redDark);
  R(c, cx - 5, yb - 5, 10, 1, PAL.red);
  R(c, cx - 4, yb - 1, 8, 1, RED_DEEP);
  arm(9, yb - 9);
  arm(15, yb - 16);
  arm(21, yb - 23);
  R(c, cx - 3, yb - 12, 6, 3, PAL.redDark);
  R(c, cx - 3, yb - 19, 6, 3, PAL.redDark);
  R(c, cx - 1, yb - 8, 2, 2, PAL.gold);
  R(c, cx - 1, yb - 15, 2, 2, PAL.gold);
  R(c, cx - 1, yb - 22, 2, 2, PAL.gold);
};

/** The inverted-V strut that stands between two bracket sets. */
const strut = (c: Ctx, mx: number, yb: number) => {
  for (let k = 0; k < 7; k++) {
    R(c, mx - 3 - k * 2, yb - 16 + k * 2, 4, 3, PAL.red);
    R(c, mx - 1 + k * 2, yb - 16 + k * 2, 4, 3, PAL.redDark);
    R(c, mx - 3 - k * 2, yb - 14 + k * 2, 4, 1, RED_DEEP);
    R(c, mx - 1 + k * 2, yb - 14 + k * 2, 4, 1, RED_DEEP);
  }
  R(c, mx - 4, yb - 22, 8, 6, PAL.redDark);
  R(c, mx - 4, yb - 22, 8, 1, PAL.red);
  R(c, mx - 1, yb - 20, 2, 2, PAL.gold);
  R(c, mx - 17, yb - 2, 6, 2, PAL.redDark);
  R(c, mx + 11, yb - 2, 6, 2, PAL.redDark);
};

// Seal-script-like carving, one pattern per letterbox (the same four the status slip shows), nine marks square.
const SEAL_MARKS = [
  ['111101111', '100000001', '101111101', '101000101', '101011101', '101000001', '101111111', '100000000', '111111111'],
  ['101010111', '101010100', '101010111', '101010001', '111010111', '000010000', '111111111', '100000001', '111111111'],
  ['111111111', '000010000', '111010111', '101010101', '101010101', '111010111', '000010000', '011111110', '000000000'],
  ['111011101', '101010101', '101110111', '100000000', '111111111', '000000001', '111101111', '100101001', '111101111'],
];
/** A letterbox's seal as a small gilt-framed plaque, 7.5 square: it ties a jar to the door it opens. */
const sealTag = (c: Ctx, x: number, y: number, n: number) => {
  R(c, x, y, 7.5, 7.5, INK);
  R(c, x + 0.5, y + 0.5, 6.5, 6.5, PAL.gold);
  R(c, x + 0.5, y + 6.5, 6.5, 0.5, PAL.goldDark);
  R(c, x + 6.5, y + 0.5, 0.5, 6.5, PAL.goldDark);
  R(c, x + 1, y + 1, 5.5, 5.5, PAL.red);
  R(c, x + 1, y + 1, 5.5, 0.5, PAL.redLight);
  (SEAL_MARKS[((n % 4) + 4) % 4] ?? []).forEach((row, j) => {
    for (let i = 0; i < 9; i++) if (row[i] === '1') R(c, x + 1.5 + i / 2, y + 1.5 + j / 2, 0.5, 0.5, '#fff3d6');
  });
};

/* ---------- the room itself ---------- */

export type RoomView = {
  W: number;
  H: number;
  at: (x: number, y: number) => string;
  /** true when this door or bridge cell is currently solid / present */
  open: (ch: string) => boolean;
  isDoor: (ch: string) => boolean;
  isBridge: (ch: string) => boolean;
  isBox: (ch: string) => boolean;
};

/** The room last baked: the per-frame painters ask it where a zone of wind or steam begins and ends. */
let roomRef: RoomView | null = null;

/** Old plaster in two bands: the upper wall catches the lantern light, the lower third sits a tone darker. */
const plasterWall = (c: Ctx, x: number, y: number, w: number, h: number, top: string, low: string, seed: number) => {
  const split = Math.round(h * 0.62);
  R(c, x, y, w, h, top);
  R(c, x, y + split + 3, w, h - split - 3, low);
  dith(c, x, y + split, w, 3, low);
  for (let i = x; i < x + w; i += 2) if (hash(i, seed + 70) > 0.5) R(c, i, y + split - 1 - Math.floor(hash(i, seed + 71) * 2), 1, 1, low);
  plasterTex(c, x, y + 4, w, h - 8, top, seed);
  // sparse brick marks where the render has worn through
  const mark = mix(low, '#6a5448', 0.3);
  for (let i = x + 14; i < x + w - 14; i += 26) {
    if (hash(i, seed + 72) < 0.55) continue;
    const my = y + 10 + Math.floor(hash(i, seed + 73) * (h - 22));
    R(c, i, my, 8, 1, mark);
    R(c, i + (hash(i, seed + 74) > 0.5 ? 0 : 7), my - 4, 1, 4, mark);
    if (hash(i, seed + 75) > 0.5) R(c, i + 3, my + 4, 7, 1, mark);
  }
};

/** Scenery behind the play space: never collides, no ink outline, always a tone quieter. */
export const bakeScenery = (v: RoomView, lights: Light[]): HTMLCanvasElement => {
  roomRef = v;
  const [cv, c] = canvasOf(v.W * U, VH);
  let gate = v.W;
  for (let x = 0; x < v.W; x++) for (let y = 0; y < v.H; y++) if (v.at(x, y) === 'A' && x < gate) gate = x;
  // the tall walls inside the palace divide it: hall, open court, inner room
  const walls: number[] = [];
  for (let x = gate + 1; x < v.W; x++) if (v.at(x, 0) === '#' && v.at(x, 4) === '#' && v.at(x, 8) === '#') walls.push(x);
  const hallEnd = walls[0] ?? v.W;
  const lastWall = walls.length > 1 ? (walls[walls.length - 1] ?? v.W) : v.W;
  const groundY = (x: number) => {
    for (let y = v.H - 1; y >= 0; y--) if (v.at(x, y) !== '#' && v.at(x, y) !== '^') return (y + 1) * U;
    return VH;
  };
  const gy = groundY(2);
  const gRow = Math.round(gy / U);
  /** something the courier must read clearly hangs in the air near this x */
  const busy = (px: number) => {
    const tx = Math.floor(px / U);
    for (let xx = tx - 2; xx <= tx + 2; xx++) for (let y = gRow - 7; y < gRow - 1; y++) if (v.at(xx, y) === '=' || v.isBox(v.at(xx, y))) return true;
    return false;
  };

  /* --- the post road --- */
  const roadW = Math.min(v.W, gate + 1) * U; // runs on behind the gate's own tile
  const wx = 36 * U;
  const far = fadeLeaf(0.42);
  far.out = far.dark;
  const soft = fadeLeaf(0.5, '#9cc87a'); // low growth that sits with the verge, never darker than it
  soft.out = soft.dark;
  // orchard depth: a pale back row of trees, a hedge, a fence
  for (let x = 2; x * U < wx; x += 4) lycheeTree(c, x * U + hash(x, 21) * 24, gy - 18, x + 40, 0.72 + hash(x, 22) * 0.14, 0.45);
  hedge(c, -6, wx + 8, gy - 8, 20, 5, far);
  for (let x = 4; x < wx; x += 22) {
    R(c, x, gy - 26, 3, 18, '#5a3a24');
    R(c, x, gy - 26, 1, 18, '#7d5434');
    R(c, x - 1, gy - 27, 5, 2, '#4a2e1c');
  }
  R(c, 0, gy - 23, wx, 2, '#6b4429');
  R(c, 0, gy - 23, wx, 1, '#8a5d38');
  R(c, 0, gy - 16, wx, 2, '#5a3a24');

  // the outer palace wall as the gate nears
  const wb = gy - 10;
  const wt = wb - 84;
  const ww = roadW - wx;
  const plaster = '#e2d0c6'; // pink-grey lime
  const plasterLow = '#cfbbb0';
  plasterWall(c, wx, wt, ww, wb - wt, plaster, plasterLow, 15);
  // posts keep clear of anything that hangs in front of the wall
  const spans: [number, number][] = [];
  for (let x = 0; x < gate; x++) for (let y = gRow - 8; y < gRow; y++) if (v.at(x, y) === '=') spans.push([x * U - 7, x * U + U + 2]);
  let phase = 8;
  for (let o = 8; o < 72; o += 4) {
    let clash = false;
    for (let x = wx + o; x < wx + ww - 4; x += 64) for (const [a, b] of spans) if (x >= a && x <= b) clash = true;
    if (!clash) {
      phase = o;
      break;
    }
  }
  // a stone plinth course along the foot
  R(c, wx, wb - 8, ww, 8, '#b7a694');
  R(c, wx, wb - 9, ww, 1, '#e6dccf');
  R(c, wx, wb - 8, ww, 1, '#9a8a7a');
  R(c, wx, wb - 2, ww, 2, '#9f8f7e');
  for (let x = wx + 9; x < wx + ww; x += 22) {
    R(c, x, wb - 7, 1, 7, '#9a8a7a');
    if (hash(x, 62) > 0.6) R(c, x + 4, wb - 1, 5, 1, '#7f9a5c');
  }
  // a gatehouse stands on the wall and breaks the long cap: column stubs, a bracket band, its roof
  const ghx = wx + Math.floor(ww * 0.42);
  const capTop = wt - 22;
  R(c, ghx, capTop - 22, 150, 22, '#c9b6a8');
  for (let i = 0; i < 150; i += 37) {
    const cxp = ghx + Math.min(i, 146);
    R(c, cxp, capTop - 12, 4, 12, PAL.red);
    R(c, cxp, capTop - 12, 1, 12, PAL.redLight);
    R(c, cxp + 3, capTop - 12, 1, 12, PAL.redDark);
    if (i + 37 < 150) {
      // a shuttered opening in each bay
      R(c, cxp + 11, capTop - 9, 18, 8, '#8f2414');
      R(c, cxp + 12, capTop - 8, 16, 6, '#b98a4a');
      for (let j = 2; j < 16; j += 3) R(c, cxp + 12 + j, capTop - 8, 1, 6, '#8f5a2a');
      R(c, cxp + 12, capTop - 5, 16, 1, '#8f5a2a');
    }
  }
  brackets(c, ghx - 3, capTop - 22, 156);
  R(c, ghx, capTop - 12, 150, 2, SHADOW);
  roofWith(c, ghx - 18, capTop - 22 - 20, 186, 17, QUIET_ROOF);
  // the wall's long tiled cap, a tile and a half tall
  tileBand(c, wx - 6, capTop, ww + 6, 20, QUIET_ROOF);
  R(c, wx - 9, capTop - 3, 5, 25, QUIET_ROOF.out); // the cap's end
  R(c, wx - 12, capTop - 6, 5, 5, QUIET_ROOF.out);
  R(c, wx - 8, capTop - 2, 2, 20, QUIET_ROOF.tile);
  R(c, wx, wt, ww, 4, PAL.red);
  R(c, wx, wt, ww, 1, PAL.redLight);
  R(c, wx, wt + 3, ww, 1, RED_DEEP);
  R(c, wx, wt + 4, ww, 4, SHADOW); // shadow of the eave on the plaster
  dith(c, wx, wt + 8, ww, 2, SHADOW);
  R(c, wx - 3, wt - 2, 6, wb - wt + 2, PAL.redDark); // end pier
  R(c, wx - 3, wt - 2, 2, wb - wt + 2, PAL.red);
  for (let x = wx + phase, k = 0; x < wx + ww - 4; x += 64, k++) {
    if (x + 50 < wx + ww) {
      // a dense string of lanterns in every bay, each with its halo on the plaster
      const mid = k % 2 === 1;
      for (const dx of mid ? [12, 50] : [12, 31, 50]) if (!busy(x + dx + 3)) lantern(c, x + dx, wt + 13, null, 9, false, true);
      if (!busy(x + 34)) {
        lights.push({ x: x + 34, y: wt + 20, r: 32, col: '255,150,60' });
        if (mid) banner(c, x + 31, wt + 5, k % 4 === 1 ? PAL.jade : '#c9902e', 18);
      }
    }
    column(c, x, wt + 4, wb - wt - 4, 5);
    R(c, x + 5, wt + 10, 2, wb - wt - 16, SHADOW_SOFT);
  }

  // the verge: light turf in three tones with seed heads and a few flowers
  R(c, 0, gy - 10, roadW, 10, '#6aa65a');
  R(c, 0, gy - 10, roadW, 2, '#93c672');
  dith(c, 0, gy - 8, roadW, 1, '#93c672');
  R(c, 0, gy - 3, roadW, 3, '#538f4e');
  dith(c, 0, gy - 4, roadW, 1, '#538f4e');
  for (let x = 0; x < roadW; x += 3) {
    const n = hash(x, 44);
    if (n > 0.5) {
      const hgt = 2 + Math.floor(hash(x, 6) * 4);
      R(c, x, gy - 10 - hgt, 1, hgt + 1, n > 0.8 ? '#a4d27e' : '#7fb568');
      if (n > 0.9) R(c, x + 1, gy - 9 - hgt, 1, hgt, '#5f9a58');
    }
    if (hash(x, 45) > 0.93) R(c, x, gy - 7 + hash(x, 46) * 4, 1, 1, hash(x, 47) > 0.5 ? '#f4e9a8' : '#f2c1cf');
    if (hash(x, 48) > 0.8) R(c, x, gy - 6 + hash(x, 49) * 4, 2, 1, '#538f4e');
  }

  // before the wall, a second, quieter row of round trees: their crowns stand above head height
  for (let x = 38, k = 0; x < gate - 2; x += 5 + Math.floor(hash(k, 73) * 2), k++) {
    const tx = Math.round(x * U + 30 + hash(x, 12) * 14);
    if (!busy(tx)) lycheeTree(c, tx, gy - 8, x + 70, 0.74 + hash(x, 14) * 0.1, 0.34);
  }
  // the orchard proper: uneven spacing, uneven size; a step back from the play layer
  for (let x = 15, k = 0; x < gate - 2; x += 4 + Math.floor(hash(k, 71) * 3), k++) {
    const tx = Math.round(x * U + hash(x, 2) * 22);
    const sc = 0.88 + hash(x, 8) * 0.24;
    if (busy(tx)) hedge(c, tx - 16, tx + 16, gy - 4, 8, x, soft);
    else lycheeTree(c, tx, gy - 4 - Math.round(hash(x, 9) * 3), x, sc, 0.15);
  }
  lycheeTree(c, 1.2 * U, gy - 4, 99, 0.94, 0.15);
  for (let x = 20; x < roadW; x += 70 + hash(x, 3) * 50) if (!busy(x)) hedge(c, x, x + 22 + hash(x, 4) * 16, gy - 3, 7, x, soft);

  // the relay station where the horse waits: an open pavilion on a stone plinth under a two-tier roof
  const sx = 4 * U - 6;
  const sw = 112;
  const colTop = gy - 52;
  R(c, sx + 2, colTop, sw - 4, 46, 'rgba(30,18,40,0.3)'); // the dusk inside
  R(c, sx + 2, colTop, sw - 4, 12, 'rgba(30,18,40,0.26)');
  dith(c, sx + 2, colTop + 12, sw - 4, 2, 'rgba(30,18,40,0.26)');
  // plinth and steps
  R(c, sx - 5, gy - 6, sw + 10, 6, PAL.stone);
  R(c, sx - 5, gy - 6, sw + 10, 1, PAL.stoneLight);
  R(c, sx - 5, gy - 2, sw + 10, 2, PAL.stoneShade);
  for (let i = 6; i < sw + 6; i += 14) R(c, sx - 5 + i, gy - 5, 1, 3, PAL.stoneShade);
  R(c, sx + sw / 2 - 17, gy - 4, 34, 4, PAL.stoneLight);
  R(c, sx + sw / 2 - 17, gy - 2, 34, 1, PAL.stoneShade);
  R(c, sx + sw / 2 - 21, gy - 2, 42, 2, PAL.stone);
  R(c, sx + sw / 2 - 21, gy - 2, 42, 1, PAL.stoneLight);
  // low balustrade in the side bays
  const colsX = [sx + 1, sx + 35, sx + 72, sx + 106];
  for (const [a, b] of [[sx + 6, sx + 35], [sx + 77, sx + 106]] as const) {
    R(c, a, gy - 19, b - a, 2, PAL.red);
    R(c, a, gy - 19, b - a, 1, PAL.redLight);
    R(c, a, gy - 9, b - a, 2, PAL.redDark);
    for (let i = a + 3; i < b; i += 4) R(c, i, gy - 17, 1, 8, PAL.redDark);
    R(c, a, gy - 14, b - a, 1, PAL.red);
  }
  for (const x of colsX) column(c, x, colTop, 46, 5);
  // tie beam, bracket band
  R(c, sx - 2, colTop - 1, sw + 4, 5, PAL.red);
  R(c, sx - 2, colTop - 1, sw + 4, 1, PAL.redLight);
  R(c, sx - 2, colTop + 3, sw + 4, 1, RED_DEEP);
  for (let i = 8; i < sw - 12; i += 34) {
    R(c, sx + i, colTop + 1, 10, 2, PAL.jade);
    R(c, sx + i + 10, colTop + 1, 1, 2, PAL.gold);
    R(c, sx + i + 11, colTop + 1, 7, 2, PAL.blue);
  }
  R(c, sx + 2, colTop + 4, sw - 4, 2, SHADOW);
  const eaveY = colTop - 11;
  brackets(c, sx - 6, eaveY, sw + 12);
  R(c, sx - 6, eaveY, sw + 12, 2, 'rgba(10,8,20,0.3)'); // the eave's shadow on the bracket band
  // lower tier: a broad skirt of tile; then a short red-and-white drum; then the upper roof with its ridge and horns
  const lw = sw + 56;
  const lx = sx - 28;
  const lh = 16;
  const ly = eaveY - lh - 2;
  roofWith(c, lx, ly, lw, lh, NEAR_ROOF, false, false);
  const lspan = Math.round(lw * 0.27);
  const dx0 = lx + lspan - 6;
  const dw = lw - lspan * 2 + 12;
  const dy = ly - 7;
  R(c, dx0, dy, dw, 8, '#e4d6ca');
  R(c, dx0, dy + 5, dw, 3, PAL.red);
  R(c, dx0, dy + 5, dw, 1, PAL.redLight);
  R(c, dx0, dy + 7, dw, 1, RED_DEEP);
  for (let i = 0; i < dw; i += 13) {
    R(c, dx0 + i, dy, 3, 5, PAL.red);
    R(c, dx0 + i, dy, 1, 5, PAL.redLight);
    R(c, dx0 + i + 2, dy, 1, 5, PAL.redDark);
    if (i + 13 < dw) R(c, dx0 + i + 5, dy + 2, 6, 2, '#b98a4a');
  }
  R(c, dx0, dy, dw, 2, 'rgba(10,8,20,0.34)');
  const uh = 18;
  roofWith(c, dx0 - 20, dy - uh - 2, dw + 40, uh, NEAR_ROOF);
  // the station's name board
  const bx = sx + sw / 2 - 12;
  R(c, bx - 1, colTop + 5, 26, 11, RED_DEEP);
  R(c, bx, colTop + 6, 24, 9, '#3a2416');
  R(c, bx, colTop + 6, 24, 1, PAL.goldDark);
  R(c, bx, colTop + 14, 24, 1, PAL.goldDark);
  R(c, bx, colTop + 6, 1, 9, PAL.goldDark);
  R(c, bx + 23, colTop + 6, 1, 9, PAL.goldDark);
  text(c, 'POST', bx + 5, colTop + 8, PAL.gold);
  lantern(c, sx - 22, colTop - 1, lights, 10, true);
  lantern(c, sx + sw + 15, colTop - 1, lights, 10, true);
  banner(c, sx + 12, colTop + 5, PAL.jade, 18);
  banner(c, sx + sw - 17, colTop + 5, PAL.blue, 18);

  /* --- the great hall, filling the screen behind the first court --- */
  const px0 = (gate + 1) * U;
  const hw = Math.min(v.W, hallEnd + 1) * U - px0;
  const pgy = groundY(gate + 4);
  if (hw > 0) {
    // drawn on its own sheet so that nothing of it can spill past the walls at either end
    const [hcv, hc] = canvasOf(hw, VH);
    hc.translate(-px0, 0);
    const OFF = 14; // room for the eave above the bracket tier
    const wallCol = '#e3d4c9';
    const wallLow = '#d3c1b5';
    const LEDGE = pgy - 84;
    R(hc, px0, 0, hw, LEDGE, wallCol);
    plasterTex(hc, px0, 44 + OFF, hw, 40, wallCol, 5);
    R(hc, px0, 180 + OFF, hw, LEDGE - 180 - OFF, wallLow);
    dith(hc, px0, 177 + OFF, hw, 3, wallLow);
    plasterTex(hc, px0, 166 + OFF, hw, LEDGE - 168 - OFF, wallLow, 6);
    // the eave seen from below: tile ends, then rafters in shadow
    R(hc, px0, 0, hw, 4, PAL.tileDark);
    for (let i = 1; i < hw; i += 4) R(hc, px0 + i, 1, 3, 3, i % 8 === 1 ? '#a2acb8' : '#8f9aa6');
    R(hc, px0, 4, hw, 2, '#1f1a24');
    R(hc, px0, 6, hw, OFF - 6, '#3f1810');
    for (let i = 2; i < hw; i += 7) {
      R(hc, px0 + i, 6, 4, OFF - 8, '#7a2e1c');
      R(hc, px0 + i, 6, 4, 1, '#a04426');
      R(hc, px0 + i + 3, 6, 1, OFF - 8, '#5a2214');
    }
    R(hc, px0, OFF - 2, hw, 2, RED_DEEP);
    // under the eave: bracket sets in three tiers and struts between them, all in deep shade
    R(hc, px0, OFF, hw, 30, '#a8917f');
    R(hc, px0, OFF, hw, 8, '#5e4a44');
    dith(hc, px0, OFF + 8, hw, 2, '#5e4a44');
    R(hc, px0, OFF + 10, hw, 8, '#8a7466');
    dith(hc, px0, OFF + 18, hw, 2, '#8a7466');
    const BAY = 88;
    const bays = Math.max(1, Math.round(hw / BAY));
    const bay = hw / bays;
    const axis = (k: number) => Math.round(px0 + k * bay);
    for (let k = 0; k <= bays; k++) {
      dougong(hc, axis(k), OFF + 30);
      if (k < bays) strut(hc, Math.round((axis(k) + axis(k + 1)) / 2), OFF + 30);
    }
    R(hc, px0, OFF, hw, 4, 'rgba(10,8,20,0.34)'); // the eave's shadow falls across the top tier
    dith(hc, px0, OFF + 4, hw, 2, 'rgba(10,8,20,0.3)');
    // the great architrave, painted in panels
    const AR = OFF + 30;
    R(hc, px0, AR, hw, 9, PAL.red);
    R(hc, px0, AR, hw, 1, PAL.redLight);
    R(hc, px0, AR + 8, hw, 1, RED_DEEP);
    for (let k = 0; k < bays; k++) {
      const a = axis(k);
      const b = axis(k + 1);
      const m = Math.round((a + b) / 2);
      for (const s of [a + 8, b - 30]) {
        R(hc, s, AR + 2, 22, 5, PAL.jade);
        R(hc, s + 1, AR + 3, 20, 1, '#58bcab');
        R(hc, s + 4, AR + 5, 14, 1, '#1f6f68');
        R(hc, s - 1, AR + 2, 1, 5, PAL.gold);
        R(hc, s + 22, AR + 2, 1, 5, PAL.gold);
      }
      R(hc, m - 9, AR + 2, 18, 5, PAL.blue);
      R(hc, m - 9, AR + 2, 18, 1, '#7aa6d6');
      R(hc, m - 3, AR + 3, 6, 3, PAL.gold);
      R(hc, m - 1, AR + 4, 2, 1, PAL.red);
      R(hc, m - 10, AR + 2, 1, 5, PAL.gold);
      R(hc, m + 9, AR + 2, 1, 5, PAL.gold);
    }
    R(hc, px0, AR + 9, hw, 4, SHADOW);
    dith(hc, px0, AR + 13, hw, 2, SHADOW);
    // window head, sill and apron rails
    const rail = (y: number, h: number) => {
      R(hc, px0, y, hw, h, PAL.red);
      R(hc, px0, y, hw, 1, PAL.redLight);
      R(hc, px0, y + h - 1, hw, 1, PAL.redDark);
      R(hc, px0, y + h, hw, 2, SHADOW_SOFT);
    };
    rail(84 + OFF, 5);
    rail(162 + OFF, 4);
    rail(196 + OFF, 2);
    for (let k = 0; k < bays; k++) {
      const a = axis(k);
      const b = axis(k + 1);
      const w = Math.min(60, b - a - 28);
      const lx2 = Math.round((a + b) / 2 - w / 2);
      // lanterns in a row with their halos on the wall, a pair of banners in the middle of every other bay
      const m = Math.round((a + b) / 2);
      const hang = k % 2 === 0 ? [a + 13, a + 29, b - 36, b - 20] : [a + 13, a + 29, m - 3, b - 36, b - 20];
      for (const x of hang) lantern(hc, x, 48 + OFF, null, 9, true, true);
      lights.push({ x: a + 24, y: 56 + OFF, r: 28, col: '255,150,60' }, { x: b - 24, y: 56 + OFF, r: 28, col: '255,150,60' });
      if (k % 2 === 0) {
        const cols = [PAL.jade, '#c9902e', PAL.blue, '#b84a6a'];
        banner(hc, m - 8, 41 + OFF, cols[k % 4] ?? PAL.jade, 24);
        banner(hc, m + 4, 41 + OFF, cols[(k + 1) % 4] ?? PAL.blue, 20);
      }
      lattice(hc, lx2, 96 + OFF, w, 60, k % 2);
      lights.push({ x: (a + b) / 2, y: 126 + OFF, r: 46, col: '255,190,90' });
      // apron panels under the sill
      for (let i = a + 12; i + 18 < b - 6; i += 22) {
        R(hc, i, 170 + OFF, 18, 22, '#d9c8bb');
        R(hc, i, 170 + OFF, 18, 1, '#c2ae9f');
        R(hc, i, 170 + OFF, 1, 22, '#c2ae9f');
        R(hc, i + 17, 170 + OFF, 1, 22, '#efe4d8');
        R(hc, i, 191 + OFF, 18, 1, '#efe4d8');
      }
    }
    // stout columns, each under its own bracket cluster
    for (let k = 0; k <= bays; k++) {
      column(hc, axis(k) - 5, AR + 9, LEDGE - AR - 9, 10);
      R(hc, axis(k) + 5, AR + 16, 3, LEDGE - AR - 21, SHADOW_SOFT); // the column's shadow on the wall
    }
    // the podium the hall stands on: plain pink-grey render a tone under the paving in front of it, so
    // that nothing here can be taken for a floor. No dark line, no cast shadow under the ledge.
    const pod = '#cdbfb4';
    const podD = '#bfb0a5';
    const podL = '#dacfc5';
    plasterWall(hc, px0, LEDGE, hw, pgy - LEDGE, pod, podD, 44);
    R(hc, px0, LEDGE - 1, hw, 3, '#e6dcd0'); // the ledge: a pale lip, nothing more
    R(hc, px0, LEDGE + 2, hw, 1, podL);
    R(hc, px0, LEDGE + 3, hw, 1, podD);
    // one long sunk panel band, carved very low
    const PY = LEDGE + 22;
    for (let x = px0 + 6; x + 38 < px0 + hw; x += 44) {
      R(hc, x, PY, 38, 1, podD);
      R(hc, x, PY, 1, 22, podD);
      R(hc, x + 37, PY, 1, 22, podL);
      R(hc, x, PY + 21, 38, 1, podL);
    }
    // footing course
    R(hc, px0, pgy - 9, hw, 9, '#b8a89b');
    R(hc, px0, pgy - 10, hw, 1, podL);
    for (let x = px0 + 7; x < px0 + hw; x += 26) R(hc, x, pgy - 9, 1, 9, '#a39386');
    for (let x = px0 + 3; x < px0 + hw; x += 9) if (hash(x, 420) > 0.7) R(hc, x, pgy - 1 - Math.floor(hash(x, 421) * 2), 3 + Math.floor(hash(x, 422) * 4), 1, '#8fa27a');
    // peonies along the ledge: bowls and troughs by turns
    for (let k = 0, n = 0; k < bays; k++) {
      const m = Math.round((axis(k) + axis(k + 1)) / 2);
      if (k % 3 !== 2 && !busy(m - 22)) peonies(hc, m - 30, LEDGE - 1, n++ % 2);
      if (!busy(m + 22)) peonies(hc, m + 14, LEDGE - 1, n++ % 2);
    }
    c.drawImage(hcv, px0, 0);
  }

  /* --- the open court beyond the hall: far crowns, a wall under a tiled cap, a marble balustrade --- */
  const cx0 = Math.min(v.W, hallEnd + 1) * U;
  const cx1 = Math.min(v.W, lastWall + 1) * U;
  const cw = cx1 - cx0;
  if (cw > 0) {
    // tree crowns over the far wall: overlapping rounds in two teal greens, a lighter rim on top
    c.save();
    c.beginPath();
    c.rect(cx0, 0, cw, VH); // the crowns stay inside the court: none may show past the walls at either end
    c.clip();
    for (let x = cx0 - 8; x < cx1 + 8; x += 13) {
      const r = 9 + Math.floor(hash(x, 601) * 6);
      const ty = 258 - Math.floor(hash(x, 602) * 8);
      blob(c, x, ty, r, '#4f837c');
      blob(c, x - 1, ty - 2, r - 2, '#62978c');
      R(c, x - r + 4, ty - r + 1, r, 2, '#7fb09e');
      R(c, x - r + 2, ty - r + 3, 4, 2, '#7fb09e');
      R(c, x - r + 5, ty - r + 0.5, r - 3, 0.5, '#9cc6b0');
      for (let k = 0; k < 4; k++) R(c, x - r * 0.6 + hash(x, 610 + k) * r * 1.2, ty - r * 0.5 + hash(x, 620 + k) * r, 2, 0.5, k % 2 ? '#3f736e' : '#74a898');
    }
    c.restore();
    // the court's far wall under a tiled cap: pink-grey, a tone under the paving
    const fw = '#cbbdb2';
    R(c, cx0, 262, cw, 46, fw);
    plasterTex(c, cx0, 268, cw, 22, fw, 33);
    R(c, cx0, 262, cw, 2, '#b08a7a');
    R(c, cx0, 264, cw, 2, SHADOW_SOFT);
    for (let x = cx0 + 20; x < cx1; x += 58) {
      R(c, x, 264, 3, 40, '#bf998a');
      R(c, x, 264, 1, 40, '#cfad9e');
    }
    const HAZE_ROOF: RoofPal = { tile: '#878b92', light: '#9a9ea4', dark: '#6c7079', out: '#6c7079', ends: '#9a9ea4', near: false };
    tileBand(c, cx0, 250, cw, 12, HAZE_ROOF);
    // marble balustrade on a plinth, in two clear bands: a light rail, a mid body
    const mb = '#d6ccc1';
    const mbL = '#e8e0d6';
    const mbS = '#b9ada1';
    R(c, cx0, pgy - 13, cw, 13, '#c0b3a7');
    R(c, cx0, pgy - 14, cw, 1, mbL);
    for (let x = cx0 + 11; x < cx1; x += 24) R(c, x, pgy - 12, 1, 12, '#b0a397');
    R(c, cx0, pgy - 26, cw, 12, mb); // body
    R(c, cx0, pgy - 31, cw, 4, mbL); // handrail
    R(c, cx0, pgy - 27, cw, 1, mbS);
    for (let x = cx0 + 6; x < cx1 - 6; x += 34) {
      R(c, x + 9, pgy - 23, 18, 6, mbS); // one long sunk panel between posts
      R(c, x + 10, pgy - 22, 16, 5, '#c8bdb1');
      R(c, x - 1, pgy - 36, 7, 22, mbL); // post
      R(c, x + 4, pgy - 36, 2, 22, mb);
      R(c, x, pgy - 40, 5, 4, mbL); // bud finial
      R(c, x + 1, pgy - 42, 3, 2, mbL);
      R(c, x + 4, pgy - 40, 1, 4, mb);
    }
  }

  /* --- a great eave reaching out from a tall wall: the roof above it, the brackets and beam beneath --- */
  for (let y = 0; y <= 3; y++) {
    for (let x = gate + 1; x < v.W; x++) {
      if (v.at(x, y) !== '#' || v.at(x - 1, y) === '#') continue;
      let x1 = x;
      while (v.at(x1 + 1, y) === '#') x1++;
      if (x1 - x < 2) continue;
      let wallX = -1;
      for (let k = x1 + 1; k <= x1 + 4; k++) if (v.at(k, y) === '#' && v.at(k, y + 4) === '#') wallX = k;
      const L = x * U;
      const Rt = wallX > 0 ? wallX * U : (x1 + 1) * U;
      const Y = y * U;
      const q = QUIET_ROOF;
      // the roof slope above the eave, sagging toward its free end
      for (let X = L - 8; X < Rt; X += 0.5) {
        const d = X - (L - 8);
        const top = d >= 52 ? 0 : Math.round((Y - 1 - (Y - 1) * Math.pow(d / 52, 1.8)) * 2) / 2;
        tileCol(c, X, top, Y, Math.round(X * 2), q, 0, Y);
        R(c, X, top, 0.5, 1.5, q.out);
        R(c, X, top + 1.5, 0.5, 0.5, q.light);
      }
      // where the eave meets the wall: fascia, rafter ends
      const nx = (x1 + 1) * U;
      if (Rt > nx) {
        R(c, nx, Y, Rt - nx, 16, '#4f2016');
        R(c, nx, Y, Rt - nx, 3, q.dark);
        for (let i = 1; i < Rt - nx; i += 4) R(c, nx + i, Y + 1, 2, 2, q.ends);
        for (let i = 2; i + 4 <= Rt - nx; i += 7) {
          R(c, nx + i, Y + 5, 4, 9, '#8a3620');
          R(c, nx + i, Y + 5, 4, 1, '#b24c2a');
        }
        R(c, nx, Y + 14, Rt - nx, 2, RED_DEEP);
      }
      // bracket sets on a painted beam, in the eave's shadow
      R(c, L + 2, Y + 16, Rt - L - 2, 12, '#8a7264');
      brackets(c, L + 2, Y + 17, Rt - L - 2);
      R(c, L + 2, Y + 16, Rt - L - 2, 3, 'rgba(10,8,20,0.34)');
      R(c, L + 2, Y + 27, Rt - L - 2, 2, SHADOW);
      dith(c, L + 2, Y + 29, Rt - L - 2, 2, SHADOW);
      R(c, L, Y + 22, 3, 6, PAL.redDark); // the beam's carved end
      R(c, L - 2, Y + 24, 3, 3, PAL.redDark);
      x = x1;
    }
  }

  /* --- the inner room past the last wall: dim above, but warm and light to head height, where the courier stands --- */
  const ix0 = (lastWall + 1) * U;
  if (lastWall + 1 < v.W) {
    const iw = v.W * U - ix0;
    const wallD = '#5e4852';
    const wallD2 = '#4a3846';
    const lacq = '#7a2a22';
    const lacqL = '#9a3a2a';
    const lacqD = '#521a1a';
    R(c, ix0, 0, iw, pgy, wallD);
    R(c, ix0, 0, iw, 60, wallD2);
    dith(c, ix0, 60, iw, 3, wallD2);
    for (let x = ix0 + 9; x < ix0 + iw; x += 17) R(c, x, 70, 1, 20 + hash(x, 500) * 60, '#523f4b'); // old stains
    // ceiling beam on dim bracket sets
    R(c, ix0, 34, iw, 4, lacqD);
    for (let x = ix0 + 4; x + 12 < ix0 + iw; x += 18) {
      R(c, x, 38, 12, 3, lacq);
      R(c, x, 38, 12, 1, lacqL);
      R(c, x + 2, 41, 8, 3, lacq);
      R(c, x + 4, 44, 4, 2, lacqD);
      R(c, x + 5, 40, 2, 1, '#a87a2a');
    }
    R(c, ix0, 46, iw, 7, lacq);
    R(c, ix0, 46, iw, 1, lacqL);
    R(c, ix0, 52, iw, 1, lacqD);
    for (let x = ix0 + 6; x + 14 < ix0 + iw; x += 24) {
      R(c, x, 48, 8, 3, '#2a6a64');
      R(c, x + 8, 48, 1, 3, '#a87a2a');
      R(c, x + 9, 48, 6, 3, '#3a5c86');
    }
    R(c, ix0, 53, iw, 3, 'rgba(20,10,30,0.3)');
    // a lattice screen with lamplight behind it
    const sxx = ix0 + 36;
    const sww = iw - 42;
    R(c, sxx - 3, 98, sww + 6, 62, lacqD);
    R(c, sxx - 2, 99, sww + 4, 60, lacq);
    R(c, sxx - 2, 99, sww + 4, 1, lacqL);
    R(c, sxx, 101, sww, 56, '#a8702c');
    R(c, sxx + 4, 105, sww - 8, 46, '#c08836');
    R(c, sxx + 9, 111, sww - 18, 32, '#d49c44');
    for (let i = 3; i < sww; i += 4) R(c, sxx + i, 101, 1, 56, '#5e2c18');
    for (let j = 3; j < 56; j += 4) R(c, sxx, 101 + j, sww, 1, '#5e2c18');
    for (let i = 3; i < sww; i += 8) for (let j = 3; j < 56; j += 8) R(c, sxx + i - 1, 101 + j - 1, 3, 3, '#5e2c18');
    R(c, sxx + Math.floor(sww / 2) - 1, 101, 3, 56, lacqD);
    lights.push({ x: sxx + sww / 2, y: 128, r: 24, col: '255,180,90' });
    // the wall brightens in steps toward the floor: the light of the open door fills the room's lower half
    const warm1 = '#7c5f5a';
    const warm2 = '#a07a62';
    const warm3 = '#c29a72';
    R(c, ix0, 176, iw, pgy - 176, warm1);
    dith(c, ix0, 173, iw, 3, warm1);
    R(c, ix0, pgy - 84, iw, 84, warm2);
    dith(c, ix0, pgy - 87, iw, 3, warm2);
    // rails across the wall, a dado below: light, so a dark courier stands out against it
    R(c, ix0, 170, iw, 4, lacq);
    R(c, ix0, 170, iw, 1, lacqL);
    R(c, ix0, 173, iw, 1, lacqD);
    R(c, ix0, pgy - 54, iw, 54, warm3);
    R(c, ix0, pgy - 56, iw, 2, lacq);
    R(c, ix0, pgy - 56, iw, 1, lacqL);
    R(c, ix0, pgy - 54, iw, 1, '#8a6a52');
    for (let x = ix0 + 34; x + 20 < ix0 + iw; x += 24) {
      R(c, x, pgy - 46, 20, 34, '#cfa87e');
      R(c, x, pgy - 46, 20, 1, '#a88462');
      R(c, x, pgy - 46, 1, 34, '#a88462');
      R(c, x + 19, pgy - 46, 1, 34, '#e0bc90');
      R(c, x, pgy - 13, 20, 1, '#e0bc90');
    }
    // dark red columns with gilt collars; the nearer one catches the light of the door
    for (const [x, warm] of [[ix0 + 2, false], [ix0 + 24, true]] as const) {
      R(c, x, 53, 7, pgy - 53, lacq);
      R(c, x, 53, 2, pgy - 53, lacqL);
      R(c, x + 5, 53, 2, pgy - 53, lacqD);
      R(c, x - 1, 53, 9, 3, lacqD);
      R(c, x - 1, 56, 9, 1, '#a87a2a');
      R(c, x - 1, pgy - 12, 9, 1, '#a87a2a');
      if (warm) {
        R(c, x + 5, pgy - 62, 2, 62, '#c8632e');
        R(c, x + 6, pgy - 46, 1, 46, '#f09a4a');
        dith(c, x + 4, pgy - 50, 1, 50, '#c8632e');
      }
      R(c, x - 1, pgy - 5, 9, 2, '#b8a898');
      R(c, x - 2, pgy - 3, 11, 3, '#a09080');
      R(c, x - 2, pgy - 3, 11, 1, '#cfc0ae');
    }
    // two hanging lanterns
    lantern(c, ix0 + 12, 150, lights, 12);
    lantern(c, ix0 + 52, 176, lights, 12);
    // the floor line: a skirting and a stone threshold step toward the door
    R(c, ix0, pgy - 4, iw, 4, '#a89482');
    R(c, ix0, pgy - 4, iw, 1, '#d8c8b0');
    R(c, ix0 + 30, pgy - 6, iw - 30, 6, '#b8a48e');
    R(c, ix0 + 30, pgy - 6, iw - 30, 1, '#ecdcc0');
    R(c, ix0 + 30, pgy - 6, 1, 6, '#8a7868');
  }

  // doorways in the tall walls: the thickness of the wall shades what shows through
  // (seen once the door has opened: a framed passage, deepest under the lintel, never a flat dark block)
  for (const x of [gate, ...walls]) {
    for (let y = 0; y < v.H; y++) {
      if (!v.isDoor(v.at(x, y)) || v.isDoor(v.at(x, y - 1))) continue;
      let y1 = y;
      while (v.isDoor(v.at(x, y1 + 1))) y1++;
      const X = x * U;
      const top = y * U;
      const hgt = (y1 + 1) * U - top;
      const SH = 'rgba(30,18,40,0.2)';
      R(c, X, top, U, hgt, SH);
      R(c, X, top, U, 7, SH);
      dithF(c, X, top + 7, U, 1.5, SH);
      R(c, X, top, U, 3, SH);
      dithF(c, X, top + 3, U, 1, SH);
      R(c, X + 1.5, top, 2, hgt, 'rgba(30,18,40,0.14)'); // the jamb's own shadow
      dithF(c, X + 3.5, top, 1, hgt, 'rgba(30,18,40,0.14)');
      for (const [jx, a, b] of [[X, PAL.red, PAL.redDark], [X + U - 1.5, PAL.redDark, RED_DEEP]] as const) {
        R(c, jx, top, 1.5, hgt, b);
        R(c, jx, top, 0.5, hgt, a);
      }
      R(c, X, top + hgt - 2, U, 2, PAL.stoneShade); // the sill
      R(c, X, top + hgt - 2, U, 0.5, PAL.stoneLight);
    }
  }

  // water: the still body, and the stone lip of the sunk pools
  bakeWaterBody(c, v);
  return cv;
};
/** Everything the courier can touch. Re-baked when a door or a bridge changes. Crisp, outlined in ink. */
export const bakeTiles = (v: RoomView): HTMLCanvasElement => {
  roomRef = v;
  const [cv, c] = canvasOf(v.W * U, VH);
  let gate = v.W;
  for (let x = 0; x < v.W; x++) for (let y = 0; y < v.H; y++) if (v.at(x, y) === 'A' && x < gate) gate = x;
  const sol = (x: number, y: number) => v.at(x, y) === '#';
  const wet = (x: number, y: number) => v.at(x, y) === '^';

  const earth = (x: number, y: number, top: boolean) => {
    const X = x * U;
    const Y = y * U;
    const base = top ? '#c4935e' : '#a87c4e';
    R(c, X, Y, U, U, base);
    // rammed in layers: faint broken strata
    for (const sy of [10, 13]) for (let i = 0; i < 4; i++) if (hash(x * 4 + i, y * 9 + sy) > 0.5) R(c, X + i * 4, Y + sy + (hash(x + i, sy) > 0.7 ? 1 : 0), 4, 1, mix(base, PAL.earthDark, 0.4));
    if (top) {
      // the trodden surface: pale sand, breaking up into the earth below in ragged patches
      const sand = '#d9b98a';
      R(c, X, Y + 1, U, 5, sand);
      R(c, X, Y + 1, U, 1, '#efd6a8');
      for (let i = 0; i < U; i += 2) {
        const n = hash(X + i, 70);
        if (n > 0.6) R(c, X + i, Y + 1, 2, 1, '#f8e4bc');
        if (n > 0.35) R(c, X + i, Y + 6, 2, n > 0.7 ? 2 : 1, sand);
        if (n < 0.2) R(c, X + i, Y + 5, 2, 1, base);
        if (hash(X + i, 71) > 0.82) R(c, X + i, Y + 8 + Math.floor(hash(X + i, 72) * 2), 2, 1, sand);
      }
      for (let i = 0; i < 2; i++) if (hash(x * 3 + i, 73) > 0.4) R(c, X + 1 + hash(x * 7 + i, 74) * 11, Y + 3 + i, 3, 1, '#caa676');
      // a hoof print now and then, a pebble or two in two tones
      if (hash(x, 75) > 0.62) {
        const hx = Math.floor(X + 3 + hash(x, 76) * 8);
        R(c, hx, Y + 3, 1, 2, '#b08a5a');
        R(c, hx + 3, Y + 3, 1, 2, '#b08a5a');
        R(c, hx + 1, Y + 2, 2, 1, '#b08a5a');
      }
      for (let i = 0; i < 2; i++) {
        if (hash(x * 5 + i, y + 60) < 0.5) continue;
        const pxx = Math.floor(X + 1 + hash(x * 3 + i, y + 61) * 11);
        const pyy = Math.floor(Y + 7 + hash(x * 3 + i, y + 62) * 6);
        R(c, pxx, pyy, 3, 2, i ? PAL.stoneShade : '#bfae8e');
        R(c, pxx, pyy, 2, 1, PAL.stoneLight);
        R(c, pxx, pyy + 2, 3, 1, PAL.earthDark);
      }
      for (let i = 0; i < U; i += 0.5) {
        const n = hash(X * 2 + i * 2, y + 80);
        if (n > 0.9) R(c, X + i, Y + 2 + Math.floor(hash(X * 2 + i * 2, 81) * 8) / 2, 0.5, 0.5, '#b08a5a');
        else if (n < 0.09) R(c, X + i, Y + 1.5 + Math.floor(hash(X * 2 + i * 2, 82) * 9) / 2, 1, 0.5, '#f8e4bc');
        else if (n > 0.84) R(c, X + i, Y + 7 + Math.floor(hash(X * 2 + i * 2, 83) * 12) / 2, 0.5, 0.5, PAL.earthDark);
      }
      R(c, X, Y, U, 1, INK);
      // grass breaks the top line: a tuft every ten to twenty pixels
      if (!sol(x, y - 1)) {
        for (let i = 0; i < 2; i++) {
          if (hash(x * 2 + i, 31) < 0.42) continue;
          const tx = Math.floor(X + i * 8 + hash(x * 2 + i, 4) * 5);
          R(c, tx, Y - 2, 1, 4, PAL.leaf);
          R(c, tx + 1, Y - 4, 1, 6, '#6fa35f');
          R(c, tx + 2, Y - 1, 1, 3, PAL.leafDark);
          if (hash(x * 2 + i, 32) > 0.5) R(c, tx + 3, Y - 3, 1, 4, '#8cc47c');
          R(c, tx - 1, Y, 5, 1, '#538f4e');
          R(c, tx - 0.5, Y - 3, 0.5, 3.5, '#8cc47c');
          R(c, tx + 2.5, Y - 4.5, 0.5, 4.5, '#a4d27e');
          R(c, tx + 1, Y - 5, 0.5, 1.5, '#a4d27e');
        }
      }
    } else {
      dith(c, X, Y + 7, U, 2, '#96693f');
      R(c, X, Y + 9, U, 7, '#96693f');
      for (let i = 0; i < 2; i++) R(c, X + hash(x + i, 90) * 12, Y + 10 + hash(x + i, 91) * 4, 3, 2, '#7d5634');
    }
    for (const side of [-1, 1]) {
      if (sol(x + side, y)) continue;
      const ex = side < 0 ? X : X + U - 1;
      R(c, side < 0 ? X + 1 : X + U - 3, Y + (top ? 1 : 0), 2, U, PAL.earthDark);
      R(c, ex, Y, 1, U, INK);
      if (top && wet(x + side, y)) {
        // the bank: a dark cut of wet earth, stones shoring it, turf hanging over the edge
        R(c, side < 0 ? X + 1 : X + U - 4, Y + 3, 3, U - 3, '#5e3e24');
        dith(c, side < 0 ? X + 4 : X + U - 6, Y + 3, 2, U - 3, '#6e4a2c');
        R(c, side < 0 ? X + 1 : X + U - 6, Y + 7, 5, 4, PAL.stoneShade);
        R(c, side < 0 ? X + 1 : X + U - 6, Y + 7, 4, 1, PAL.stoneLight);
        R(c, side < 0 ? X + 1 : X + U - 5, Y + 12, 4, 3, PAL.stoneDark);
        const gx = side < 0 ? X - 4 : X + U - 8;
        R(c, gx, Y - 1, 12, 4, '#3f7a4a');
        R(c, gx + 1, Y - 2, 10, 4, '#538f4e');
        R(c, gx + 1, Y - 2, 10, 2, '#6aa65a');
        R(c, gx + 2, Y - 3, 7, 1, '#93c672');
        for (const [dx, hh] of [[0, 4], [2, 7], [4, 5], [6, 8], [8, 5], [10, 7], [11, 4]] as const) {
          const bx = side < 0 ? gx + 11 - dx : gx + dx;
          R(c, bx, Y - 2 - (hh >> 1), 1, hh >> 1, dx % 4 ? '#7fb568' : '#a4d27e'); // blades standing
          if (dx > 5) R(c, bx, Y + 2, 1, hh - 2, dx % 4 ? '#3f7a4a' : '#538f4e'); // blades hanging over the water
        }
      }
    }
  };

  const paving = (x: number, y: number, top: boolean) => {
    const X = x * U;
    const Y = y * U;
    const brick = '#a89880';
    const joint = '#7d6e58';
    if (top) {
      // a dressed slab over brick: ink line, bright lip, the slab's face, a kerb shadow, then three courses in running bond
      R(c, X, Y, U, U, brick);
      R(c, X, Y, U, 1, INK);
      R(c, X, Y + 1, U, 2, '#f0e6d0');
      R(c, X, Y + 1, U, 0.5, '#fbf4e2');
      for (let i = 0; i < U; i++) {
        const n = hash(X + i, 50);
        if (n > 0.7) R(c, X + i, Y + 1.5, 1, 0.5, '#fbf4e2');
        else if (n < 0.14) R(c, X + i, Y + 2.5, 1, 0.5, '#d6c9ab'); // wear on the arris
      }
      R(c, X, Y + 3, U, 3, '#bfb092');
      dithF(c, X, Y + 3, U, 0.5, '#d6c9ab');
      R(c, X, Y + 5, U, 0.5, '#ad9e82');
      R(c, X, Y + 5.5, U, 0.5, '#94866c');
      R(c, X, Y + 6, U, 1, '#5f5446');
      if (x % 2 === 0) {
        R(c, X, Y + 1, 0.5, 5, PAL.stoneShade); // a joint between slabs
        R(c, X + 0.5, Y + 1, 0.5, 2, '#fbf4e2');
      }
      if (hash(x, 51) > 0.72) for (let k = 0; k < 6; k++) R(c, X + 6 + k / 2, Y + 1.5 + k / 2, 0.5, 0.5, PAL.stoneShade); // crack
      if (hash(x, 52) > 0.8) {
        R(c, X + 10, Y + 1, 3, 0.5, '#d6c9ab'); // a chip out of the lip
        R(c, X + 10.5, Y + 1.5, 2, 0.5, '#bfb092');
      }
      for (let k = 0; k < 3; k++) {
        const yy = 7 + k * 3;
        R(c, X, Y + yy, U, 0.5, k === 0 ? '#75664f' : joint);
        R(c, X, Y + yy + 0.5, U, 0.5, '#b8a88e');
        for (let bx = (k % 2) * 4 - 8; bx < U; bx += 8) {
          const n = hash(x * 16 + bx, y * 3 + k + 53);
          const a0 = Math.max(0, bx + 1);
          const a1 = Math.min(U, bx + 8);
          if (n > 0.76) R(c, X + a0, Y + yy + 1, a1 - a0, 2, '#b5a58c');
          else if (n < 0.22) R(c, X + a0, Y + yy + 1, a1 - a0, 2, '#9b8b73');
          if (bx >= 0) {
            R(c, X + bx, Y + yy + 0.5, 0.5, 2.5, joint);
            R(c, X + bx + 0.5, Y + yy + 1, 0.5, 2, '#b8a88e');
          }
          if (n > 0.42 && n < 0.56 && a1 - a0 > 5) R(c, X + a0 + 1.5, Y + yy + 1.5, 2.5, 0.5, '#8f7f68'); // a chipped face
          if (n > 0.9 && a1 - a0 > 5) R(c, X + a0 + 3, Y + yy + 2, 2, 0.5, '#c4b59c');
        }
        if (hash(x, yy + 55) > 0.62) {
          const mx = X + Math.floor(hash(x, yy + 56) * 22) / 2;
          R(c, mx, Y + yy, 4, 0.5, '#6f8a4f');
          R(c, mx + 0.5, Y + yy + 0.5, 2.5, 0.5, '#557040');
          R(c, mx + 1, Y + yy - 0.5, 1.5, 0.5, '#8fa86a');
        }
      }
      if (v.at(x, y - 1) === 'u') {
        // a bronze grille over the steam vent, let into a stone surround
        const first = v.at(x - 1, y - 1) !== 'u';
        const last = v.at(x + 1, y - 1) !== 'u';
        R(c, X, Y, U, 8, INK);
        R(c, X, Y + 1, U, 1, '#8a6a3a');
        for (let i = 0; i < U; i += 4) {
          R(c, X + i + 1, Y + 1, 2, 6, '#a87a34');
          R(c, X + i + 1, Y + 1, 2, 1, '#e0b25a');
          R(c, X + i + 1, Y + 5, 2, 2, '#6f4e22');
        }
        R(c, X, Y + 4, U, 1, '#8a6a3a'); // a cross bar
        if (first) {
          R(c, X, Y + 1, 3, 6, '#f0e6d0');
          R(c, X + 2, Y + 1, 1, 6, PAL.stoneShade);
          R(c, X + 3, Y + 1, 1, 6, INK);
        }
        if (last) {
          R(c, X + 13, Y + 1, 3, 6, '#f0e6d0');
          R(c, X + 13, Y + 1, 1, 6, PAL.stoneShade);
          R(c, X + 12, Y + 1, 1, 6, INK);
        }
      }
    } else {
      R(c, X, Y, U, U, '#9a8a72');
      for (let k = 0; k < 6; k++) {
        const yy = k * 3;
        R(c, X, Y + yy, U, 0.5, joint);
        R(c, X, Y + yy + 0.5, U, 0.5, '#a89880');
        for (let bx = ((k + 1) % 2) * 4; bx < U; bx += 8) {
          R(c, X + bx, Y + yy + 0.5, 0.5, 2.5, joint);
          const n = hash(x * 16 + bx, y * 3 + k + 63);
          if (n > 0.7) R(c, X + bx + 1, Y + yy + 1, Math.min(7, U - bx - 1), 2, '#a3937b');
          else if (n < 0.2) R(c, X + bx + 1, Y + yy + 1, Math.min(7, U - bx - 1), 2, '#8c7c66');
        }
      }
      R(c, X, Y + 9, U, 7, 'rgba(40,30,44,0.16)');
      dithF(c, X, Y + 8, U, 1, 'rgba(40,30,44,0.16)');
    }
    for (const side of [-1, 1]) {
      if (sol(x + side, y)) continue;
      R(c, side < 0 ? X + 1 : X + U - 3, Y + 1, 2, U - 1, top ? '#8f806a' : joint);
      R(c, side < 0 ? X : X + U - 1, Y, 1, U, INK);
    }
  };

  const stele = (X: number, Y: number) => {
    // a way-stone as broad as its tile: a round-headed block with a pale top, on a foot
    R(c, X + 3, Y, 10, 1, INK);
    R(c, X + 1, Y + 1, 14, 1, INK);
    R(c, X, Y + 2, 16, 14, INK);
    R(c, X + 3, Y + 1, 10, 1, '#f6eeda');
    R(c, X + 1, Y + 2, 14, 2, '#f0e6d0');
    R(c, X + 1, Y + 4, 14, 9, PAL.stone);
    R(c, X + 1, Y + 4, 2, 9, PAL.stoneLight);
    R(c, X + 12, Y + 4, 3, 9, PAL.stoneShade);
    dith(c, X + 11, Y + 4, 1, 9, PAL.stoneShade);
    R(c, X + 1, Y + 4, 14, 1, '#b9aa8c');
    R(c, X + 1, Y + 13, 14, 2, '#b9aa8c');
    R(c, X + 1, Y + 13, 14, 1, PAL.stoneDark);
    R(c, X + 12, Y + 14, 3, 1, PAL.stoneShade);
    // three worn characters
    for (const dy of [5, 8, 11]) {
      const k = (dy >> 1) & 1;
      R(c, X + 5, Y + dy, 5.5, 0.5, PAL.stoneDark);
      R(c, X + 7.5, Y + dy, 0.5, 2.5, PAL.stoneDark);
      R(c, X + 5.5 + k * 3, Y + dy + 1, 2, 0.5, PAL.stoneDark);
      R(c, X + 5 + (1 - k) * 4.5, Y + dy + 1.5, 0.5, 1, PAL.stoneDark);
      R(c, X + 6 + k * 2, Y + dy + 2, 2.5, 0.5, PAL.stoneDark);
      R(c, X + 5.5, Y + dy + 0.5, 2, 0.5, '#e6dcc2'); // the cut's lit lower lip
      R(c, X + 8, Y + dy + 0.5, 2.5, 0.5, '#e6dcc2');
    }
    R(c, X + 1, Y + 9, 1, 2, INK); // a chip
    R(c, X + 1, Y + 14, 4, 1, '#6f8a4f'); // moss at the foot
    R(c, X + 1, Y + 15, 2, 1, '#557040');
    R(c, X + 10, Y + 15, 3, 1, '#6f8a4f');
  };

  const tallWall = (x: number, y: number) => {
    const X = x * U;
    const Y = y * U;
    let bw = y;
    while (sol(x, bw + 1)) bw++;
    const fromFoot = bw - y;
    // a palace wall seen end-on: a white plaster panel in a thick vermilion frame
    R(c, X, Y, U, U, PAL.wall);
    R(c, X + 4, Y, 2, U, PAL.wallShade); // the frame's shadow on the panel
    R(c, X + 10, Y, 2, U, '#fbf5e8');
    // rain stains and hairline cracks
    if (hash(x, y + 20) > 0.4) R(c, X + 6 + hash(x, y) * 4, Y + hash(x, y + 21) * 6, 1, 5 + hash(x, y + 22) * 8, '#e2d6c2');
    if (hash(x, y + 23) > 0.6) R(c, X + 6 + hash(x, y + 24) * 3, Y + 4 + hash(x, y + 25) * 8, 2, 1, '#dccfb8');
    if (hash(x, y + 26) > 0.8) for (let k = 0; k < 4; k++) R(c, X + 9 - k, Y + 5 + k * 2, 1, 2, '#cfc0a8');
    R(c, X + 1, Y, 3, U, PAL.red);
    R(c, X + 1, Y, 1, U, PAL.redLight);
    R(c, X + 3, Y, 1, U, PAL.redDark);
    R(c, X + 12, Y, 3, U, PAL.red);
    R(c, X + 12, Y, 1, U, PAL.redLight);
    R(c, X + 14, Y, 1, U, PAL.redDark);
    if (fromFoot % 5 === 4 && y > 1) {
      // a cross rail closes one long panel and opens the next
      R(c, X + 1, Y + 5, 14, 6, PAL.red);
      R(c, X + 1, Y + 5, 14, 1, PAL.redLight);
      R(c, X + 1, Y + 10, 14, 1, RED_DEEP);
      R(c, X + 4, Y + 11, 8, 2, PAL.wallShade);
      R(c, X + 6, Y + 7, 4, 2, PAL.gold);
      R(c, X + 7, Y + 7, 2, 2, PAL.jade);
    } else if (fromFoot % 5 === 3 && y > 1) R(c, X + 4, Y + 14, 8, 2, '#e6dac6'); // the panel's foot
    R(c, X, Y, 1, U, INK);
    R(c, X + 15, Y, 1, U, INK);
    if (y === 0) {
      // the wall's own roof: a heavy tiled cap three tiles wide that overhangs both faces
      R(c, X + 1, Y + 12, 14, 4, PAL.redDark);
      roofWith(c, X - 16, Y + 5, 48, 9, NEAR_ROOF);
    }
    if (y === 1) {
      // a cluster of bracket arms carries the cap
      const tier = (half: number, yy: number) => {
        R(c, X + 8 - half - 1, Y + yy - 1, half * 2 + 2, 5, INK);
        R(c, X + 8 - half, Y + yy, half * 2, 3, PAL.red);
        R(c, X + 8 - half, Y + yy, half * 2, 1, PAL.redLight);
        R(c, X + 8 - half, Y + yy + 2, half * 2, 1, PAL.redDark);
        R(c, X + 8 - half, Y + yy + 1, 2, 1, PAL.gold);
        R(c, X + 6 + half, Y + yy + 1, 2, 1, PAL.gold);
      };
      R(c, X - 14, Y, U + 28, 2, 'rgba(10,8,20,0.34)');
      tier(20, 1);
      tier(15, 5);
      tier(10, 9);
      R(c, X + 1, Y + 13, 14, 2, PAL.goldDark);
      R(c, X + 1, Y + 13, 14, 1, PAL.gold);
      R(c, X + 1, Y + 15, 14, 1, RED_DEEP);
      R(c, X + 7, Y + 2, 2, 9, PAL.gold);
    }
    if (!sol(x, y + 1)) {
      // over the doorway: a tiled hood on a gilt lintel
      roofWith(c, X - 14, Y + 1, 44, 8, NEAR_ROOF, false);
      R(c, X - 4, Y + 11, U + 8, 5, INK);
      R(c, X - 3, Y + 12, U + 6, 3, PAL.goldDark);
      R(c, X - 3, Y + 12, U + 6, 1, PAL.gold);
      for (const dx of [-1, 4, 10, 15]) R(c, X + dx, Y + 13, 2, 1, PAL.red);
      R(c, X + 7, Y + 13, 2, 1, PAL.jade);
    }
  };

  const hangingPost = (x: number, y: number, top: boolean) => {
    const X = x * U;
    const Y = y * U;
    const bottom = !sol(x, y + 1) && !v.isDoor(v.at(x, y + 1));
    // a dressed stone block hung from the eave on cords: the same stone as every other thing that stops a throw
    R(c, X, Y, U, U, PAL.stone);
    R(c, X + 1, Y, 3, U, PAL.stoneLight);
    dith(c, X + 4, Y, 1, U, PAL.stoneLight);
    R(c, X + 11, Y, 4, U, PAL.stoneShade);
    dith(c, X + 10, Y, 1, U, PAL.stoneShade);
    R(c, X + 1, Y + 15, 14, 1, PAL.stoneDark); // the joint between two blocks
    R(c, X + 1, Y, 10, 1, '#f0e6d0');
    if (hash(x, y + 30) > 0.4) for (let k = 0; k < 3; k++) R(c, X + 6 + k, Y + 5 + k * 2, 1, 2, PAL.stoneShade);
    R(c, X, Y, 1, U, INK);
    R(c, X + 15, Y, 1, U, INK);
    if (!top && !bottom) {
      // a carved lozenge
      for (let k = 0; k < 4; k++) {
        R(c, X + 7 - k, Y + 4 + k, 1, 1, PAL.stoneDark);
        R(c, X + 8 + k, Y + 4 + k, 1, 1, PAL.stoneDark);
        R(c, X + 7 - k, Y + 11 - k, 1, 1, '#f0e6d0');
        R(c, X + 8 + k, Y + 11 - k, 1, 1, '#f0e6d0');
      }
    }
    if (top) {
      R(c, X - 1, Y, U + 2, 1, INK);
      R(c, X - 1, Y + 1, U + 2, 3, PAL.goldDark);
      R(c, X, Y + 1, U, 1, PAL.gold);
      R(c, X - 1, Y + 4, U + 2, 1, INK);
      R(c, X - 2, Y, 1, 5, INK);
      R(c, X + U + 1, Y, 1, 5, INK);
      let up = y - 1;
      while (up >= 0 && !sol(x, up)) up--;
      if (up >= 0 && y - up < 8) {
        for (const dx of [4, 11]) {
          R(c, X + dx, (up + 1) * U, 1, Y - (up + 1) * U, INK);
          for (let yy = (up + 1) * U + 2; yy < Y; yy += 4) R(c, X + dx, yy, 1, 1, PAL.goldDark);
        }
      }
    }
    if (bottom) {
      R(c, X - 1, Y + 11, U + 2, 1, INK);
      R(c, X - 1, Y + 12, U + 2, 3, PAL.goldDark);
      R(c, X, Y + 12, U, 1, PAL.gold);
      R(c, X - 1, Y + 15, U + 2, 1, INK);
      R(c, X - 2, Y + 11, 1, 5, INK);
      R(c, X + U + 1, Y + 11, 1, 5, INK);
      R(c, X, Y + 16, U, 3, SHADOW);
    }
  };

  const eave = (x: number, y: number) => {
    const X = x * U;
    const Y = y * U;
    // a great eave seen from the side: ribbed tile above, round tile ends, a painted beam below
    for (let i = 0; i < U; i += 0.5) {
      tileCol(c, X + i, Y + 1, Y + 6, Math.round((X + i) * 2), NEAR_ROOF, Y - 4, 16);
      eaveCol(c, X + i, Y + 10, Math.round((X + i) * 2), NEAR_ROOF);
    }
    R(c, X, Y, U, 1, INK);
    R(c, X, Y + 12, U, 3, PAL.red);
    R(c, X, Y + 12, U, 1, PAL.redLight);
    R(c, X + 1, Y + 13, 5, 1, PAL.jade);
    R(c, X + 6, Y + 13, 1, 1, PAL.gold);
    R(c, X + 8, Y + 13, 5, 1, PAL.blue);
    R(c, X + 13, Y + 13, 1, 1, PAL.gold);
    R(c, X, Y + 15, U, 1, INK);
    R(c, X, Y + 16, U, 3, SHADOW);
    dith(c, X, Y + 19, U, 2, SHADOW);
    for (const side of [-1, 1]) {
      if (sol(x + side, y)) continue;
      const e = side < 0 ? X : X + U - 1;
      R(c, e, Y, 1, U, INK);
      let joins = false;
      for (let k = 1; k <= 4; k++) if (sol(x + side * k, y) && sol(x + side * k, y + 4)) joins = true;
      if (joins) continue;
      // the eave's tip lifts as one solid stroke
      for (let k = 0; k < 4; k++) {
        const tx = side < 0 ? X - 4 - k * 3 : X + U + k * 3;
        R(c, tx, Y + 6 - k * 2 - (k === 3 ? 1 : 0), 4, 5, INK);
        R(c, tx + (side < 0 ? 1 : 0), Y + 7 - k * 2 - (k === 3 ? 1 : 0), 3, 2, PAL.tile);
        R(c, tx + (side < 0 ? 1 : 0), Y + 7 - k * 2 - (k === 3 ? 1 : 0), 3, 1, '#6a7078');
      }
    }
  };

  // cloud scrolls for the terrace's carved band, one tile wide
  const SCROLL = ['..XXXX....XXXX..', '.X....X..X....X.', '.X.XX.X..X.XX.X.', '.X.X..X..X..X.X.', '.X..XX....XX..X.', '..X...XXXX...X..', '...XX......XX...', '.....XXXXXX.....'];
  const marble = (x: number, y: number, top: boolean) => {
    const X = x * U;
    const Y = y * U;
    const left = !sol(x - 1, y);
    const right = !sol(x + 1, y);
    let ty = y;
    while (sol(x, ty - 1)) ty--;
    const depth = y - ty;
    const foot = y + 1 >= v.H - 2;
    // cool white marble: nothing else on the screen is this colour
    const white = '#f0f3f9';
    const hi = '#ffffff';
    const sh = '#c9cedb';
    const dk = '#9298aa';
    R(c, X, Y, U, U, white);
    // grey veins wandering across the block
    for (let n = 0; n < 2; n++) {
      if (hash(x + n * 5, y + 9) < 0.35) continue;
      let vx = X + Math.floor(hash(x * 7 + n, y) * 6);
      let vy = Y + 3 + Math.floor(hash(x + n, y * 7) * 9);
      const dir = hash(x + n, y + 3) > 0.5 ? 1 : -1;
      for (let k = 0; k < 5 && vx < X + U - 2; k++) {
        const len = 2 + Math.floor(hash(x + k, y + 4 + n) * 3);
        R(c, vx, vy, len, 0.5, n ? '#c6cbd8' : '#9aa1b6');
        if (!n && k % 2 === 0) R(c, vx + 0.5, vy + 0.5, len - 1, 0.5, '#d2d7e2');
        vx += len;
        vy += dir;
      }
      if (!n) R(c, vx - 4, vy - dir * 3, 0.5, 3, '#aab0c2');
    }
    const band = depth === 2 || (depth === 1 && foot);
    if (band) {
      // the carved frieze: cloud scrolls cut deep into a sunk panel — a dark recess, a white lit edge
      R(c, X, Y, U, 1, sh);
      R(c, X, Y + 1, U, 1, dk);
      R(c, X, Y + 2, U, 12, '#d6dae4');
      R(c, X, Y + 2, U, 2, '#bcc1cf');
      dithF(c, X, Y + 4, U, 0.5, '#bcc1cf');
      R(c, X, Y + 14, U, 1, hi);
      R(c, X, Y + 15, U, 1, sh);
      SCROLL.forEach((row, j) => {
        for (let i = 0; i < U; i++) if (row[i] === 'X') R(c, X + i, Y + 6 + j, 1, 1, hi);
      });
      SCROLL.forEach((row, j) => {
        for (let i = 0; i < U; i++) if (row[i] === 'X') R(c, X + i, Y + 5 + j, 1, 1, '#757b90');
      });
      if (left) {
        R(c, X + 1, Y + 1, 3, 14, white);
        R(c, X + 4, Y + 1, 1, 14, dk);
      }
      if (right) {
        R(c, X + 11, Y + 1, 4, 14, white);
        R(c, X + 11, Y + 1, 1, 14, hi);
      }
    } else if (!top && !foot) {
      // a plain course with one fine joint
      R(c, X, Y + 15, U, 1, sh);
      if ((x + y) % 2 === 0) {
        R(c, X + 8, Y, 0.5, 15, '#c9cedb');
        R(c, X + 8.5, Y, 0.5, 15, '#ffffff');
      }
    }
    if (left) {
      R(c, X + 1, Y, 2, U, hi);
      R(c, X, Y, 1, U, INK);
    }
    if (right) {
      R(c, X + 11, Y, 4, U, sh);
      dith(c, X + 10, Y, 1, U, sh);
      R(c, X + 14, Y, 1, U, dk);
      R(c, X + 15, Y, 1, U, INK);
    }
    const l = left ? 3 : 0;
    const r = right ? 3 : 0;
    if (top) {
      // an overhanging cornice in two fillets
      R(c, X - l, Y, U + l + r, 1, INK);
      R(c, X - l, Y + 1, U + l + r, 2, hi);
      R(c, X - l, Y + 3, U + l + r, 1, white);
      R(c, X - l, Y + 4, U + l + r, 1, dk);
      R(c, X - (left ? 1 : 0), Y + 5, U + (left ? 1 : 0) + (right ? 1 : 0), 2, white);
      R(c, X - (left ? 1 : 0), Y + 5, U + (left ? 1 : 0) + (right ? 1 : 0), 1, sh);
      R(c, X, Y + 7, U, 1, dk);
      R(c, X, Y + 8, U, 2, 'rgba(60,60,90,0.16)');
      if (left) {
        R(c, X - 4, Y, 1, 5, INK);
        R(c, X - 3, Y + 5, 2, 1, INK);
        R(c, X - 2, Y + 5, 1, 3, INK);
        R(c, X - 1, Y + 7, 1, 1, INK);
      }
      if (right) {
        R(c, X + U + 3, Y, 1, 5, INK);
        R(c, X + U + 1, Y + 5, 2, 1, INK);
        R(c, X + U + 1, Y + 5, 1, 3, INK);
        R(c, X + U, Y + 7, 1, 1, INK);
        R(c, X + U, Y + 1, 3, 3, sh);
      }
    }
    if (foot) {
      // a stepped plinth
      const e1l = left ? 1 : 0;
      const e1r = right ? 1 : 0;
      R(c, X, Y + 7, U, 1, dk);
      R(c, X - e1l, Y + 8, U + e1l + e1r, 4, white);
      R(c, X - e1l, Y + 8, U + e1l + e1r, 1, hi);
      R(c, X - e1l, Y + 11, U + e1l + e1r, 1, dk);
      R(c, X - l, Y + 12, U + l + r, 4, white);
      R(c, X - l, Y + 12, U + l + r, 1, hi);
      R(c, X - l, Y + 14, U + l + r, 1, sh);
      R(c, X - l, Y + 15, U + l + r, 1, dk);
      if (left) {
        R(c, X - 2, Y + 8, 1, 4, INK);
        R(c, X - 4, Y + 12, 1, 4, INK);
        R(c, X - 3, Y + 11, 2, 1, INK);
      }
      if (right) {
        R(c, X + U + 1, Y + 8, 1, 4, INK);
        R(c, X + U + 3, Y + 12, 1, 4, INK);
        R(c, X + U + 1, Y + 11, 2, 1, INK);
        R(c, X + U - 2, Y + 9, 3, 2, sh);
        R(c, X + U, Y + 13, 3, 2, sh);
      }
    }
  };

  const balcony = (x: number, y: number) => {
    const X = x * U;
    const Y = y * U;
    const left = v.at(x - 1, y) !== '=';
    const right = v.at(x + 1, y) !== '=';
    R(c, X, Y + 8, U, 3, SHADOW); // its shadow on whatever is behind
    // low railing behind whatever stands on the deck
    R(c, X, Y - 9, U, 1, INK);
    R(c, X, Y - 8, U, 2, PAL.red);
    R(c, X, Y - 8, U, 1, PAL.redLight);
    R(c, X, Y - 6, U, 1, RED_DEEP);
    R(c, X, Y - 3, U, 1, PAL.redDark);
    for (let i = 3; i < U; i += 4) R(c, X + i, Y - 5, 1, 5, PAL.redDark);
    for (const [on, px] of [[left, X], [right, X + U - 4]] as const) {
      if (!on) continue;
      R(c, px, Y - 12, 4, 12, INK);
      R(c, px + 1, Y - 11, 2, 11, PAL.red);
      R(c, px + 1, Y - 11, 1, 11, PAL.redLight);
      R(c, px, Y - 14, 4, 2, INK);
      R(c, px + 1, Y - 14, 2, 2, PAL.gold);
      R(c, px + 1, Y - 15, 2, 1, INK);
    }
    // deck: a plank lip over a lacquered fascia
    R(c, X, Y, U, 8, INK);
    R(c, X, Y + 1, U, 1, '#e2a868');
    R(c, X, Y + 2, U, 1, '#a8662f');
    R(c, X, Y + 3, U, 4, PAL.red);
    R(c, X, Y + 3, U, 1, PAL.redLight);
    R(c, X, Y + 6, U, 1, PAL.redDark);
    R(c, X + 7, Y + 4, 2, 2, PAL.gold);
    if (left) R(c, X, Y, 1, 8, INK);
    if (right) R(c, X + U - 1, Y, 1, 8, INK);
    const box = v.at(x, y - 1);
    if (v.isBox(box)) sealTag(c, X + 4.5, Y + 1, box.charCodeAt(0) - 97); // the jar's own seal on the fascia
    // fretwork under the deck, a hanging lotus post at each end
    R(c, X, Y + 8, U, 1, PAL.redDark);
    R(c, X, Y + 11, U, 1, PAL.redDark);
    for (let i = 1; i < U; i += 4) R(c, X + i, Y + 9, 2, 2, PAL.red);
    R(c, X, Y + 12, U, 1, INK);
    for (const [on, px] of [[left, X], [right, X + U - 4]] as const) {
      if (!on) continue;
      R(c, px, Y + 8, 4, 7, INK);
      R(c, px + 1, Y + 8, 2, 5, PAL.red);
      R(c, px + 1, Y + 8, 1, 5, PAL.redLight);
      R(c, px + 1, Y + 13, 2, 1, PAL.gold);
      R(c, px + 1, Y + 15, 2, 1, INK);
    }
    if (left && right) return;
    // a carved cloud-scroll corbel under each end, stepping in toward the middle
    const bx = left ? X + 4 : X + U - 4;
    const WIDE = [13, 9, 7, 5, 4, 3, 3, 2, 2];
    WIDE.forEach((w, k) => {
      const x0 = left ? bx : bx - w;
      R(c, x0 - (left ? 0 : 1), Y + 12 + k, w + 1, 2, INK);
      R(c, x0, Y + 12 + k, w, 1, k < 2 ? PAL.red : k < 5 ? PAL.redDark : RED_DEEP);
    });
    R(c, left ? bx + 1 : bx - 12, Y + 12, 11, 1, PAL.redLight);
    R(c, left ? bx + 2 : bx - 4, Y + 14, 2, 2, PAL.gold); // the scroll's eye
  };

  const ladder = (x: number, y: number) => {
    const X = x * U;
    const Y = y * U;
    const head = v.at(x, y - 1) !== 'l';
    const y0 = head ? Y - 3 : Y;
    // two slim rails; between them only the rungs, set well apart — whatever is behind shows through the gaps
    const r0 = y0 + (head ? 0.5 : 0);
    for (const px of [X + 1.5, X + 11.5]) {
      R(c, px, y0, 3, Y + U - y0, INK);
      R(c, px + 0.5, r0, 2, Y + U - r0, PAL.wood);
      R(c, px + 0.5, r0, 0.5, Y + U - r0, '#c08a52');
      R(c, px + 2, r0, 0.5, Y + U - r0, PAL.woodDark);
      if (head) R(c, px + 0.5, r0, 2, 0.5, '#e0b47a');
      if (hash(x + px, y) > 0.4) R(c, px + 1.5, Y + 3 + Math.floor(hash(x, y + px) * 8), 0.5, 4, PAL.woodDark); // grain
      if (hash(x + px, y + 5) > 0.6) R(c, px + 1, Y + 1 + Math.floor(hash(x, y + px + 5) * 10), 0.5, 2.5, '#a8703e');
    }
    for (const dy of [2.5, 10.5]) {
      R(c, X + 4.5, Y + dy + 2.5, 7, 1, 'rgba(26,20,32,0.22)'); // the rung's shadow on the wall behind
      R(c, X + 4.5, Y + dy - 0.5, 7, 3, INK);
      R(c, X + 4.5, Y + dy, 7, 0.5, '#e0b47a');
      R(c, X + 4.5, Y + dy + 0.5, 7, 1, '#a8703e');
      R(c, X + 4.5, Y + dy + 1.5, 7, 0.5, PAL.woodDark);
      R(c, X + 6 + (dy > 5 ? 2 : 0), Y + dy + 0.5, 2, 0.5, '#8a5a30');
      for (const px of [X + 2.5, X + 12.5]) {
        R(c, px, Y + dy + 0.5, 1, 1, '#e0b47a'); // the peg that pins the rung
        R(c, px + 0.5, Y + dy + 1, 0.5, 0.5, PAL.woodDark);
      }
    }
  };

  const door = (x: number, y: number, ch: string) => {
    const X = x * U;
    const Y = y * U;
    let t = y;
    while (v.at(x, t - 1) === ch) t--;
    let b = y;
    while (v.at(x, b + 1) === ch) b++;
    // a pair of studded leaves, seen closed, in dark green lacquer: no other thing in the palace is this colour
    const field = '#1f4a3e';
    const lit = '#33705c';
    const deep = '#122e26';
    R(c, X, Y, U, U, field);
    R(c, X + 1, Y, 1, U, PAL.goldDark); // gilt jambs
    R(c, X + 14, Y, 1, U, PAL.goldDark);
    R(c, X + 2, Y, 1, U, lit); // each leaf has a lit edge and a shaded one
    R(c, X + 9, Y, 1, U, lit);
    R(c, X + 6, Y, 1, U, deep);
    R(c, X + 13, Y, 1, U, deep);
    R(c, X + 7, Y, 1, U, INK); // the seam between the leaves
    R(c, X + 8, Y, 1, U, deep);
    for (const dy of [2, 7, 12]) {
      for (const dx of [3, 5, 10, 12]) {
        R(c, X + dx, Y + dy, 1, 1, PAL.gold);
        R(c, X + dx, Y + dy + 1, 1, 1, deep);
      }
    }
    R(c, X, Y, 1, U, INK);
    R(c, X + 15, Y, 1, U, INK);
    if (y === t) {
      R(c, X, Y, U, 1, INK);
      R(c, X + 1, Y + 1, 14, 1, PAL.goldDark);
      R(c, X + 1, Y + 2, 14, 1, 'rgba(10,8,20,0.35)'); // the hood's shadow
      R(c, X + 1, Y + 3, 14, 1, 'rgba(10,8,20,0.18)');
      sealTag(c, X + 4.5, Y + 5, ch.toLowerCase().charCodeAt(0) - 97); // whose letter opens this door
    }
    if (y === Math.floor((t + b + 1) / 2)) {
      // one great ring knocker on a round plate across the seam
      R(c, X + 4, Y + 1, 8, 9, field);
      R(c, X + 5, Y + 1, 6, 4, PAL.goldDark);
      R(c, X + 6, Y, 4, 6, PAL.goldDark);
      R(c, X + 6, Y + 1, 4, 3, PAL.gold);
      R(c, X + 7, Y + 2, 2, 1, deep);
      R(c, X + 5, Y + 6, 6, 5, PAL.gold); // the ring
      R(c, X + 6, Y + 6, 4, 4, field);
      R(c, X + 5, Y + 10, 6, 1, PAL.goldDark);
      R(c, X + 6, Y + 11, 4, 1, deep);
    }
    if (y === b) {
      // a gilt kick-plate over a stone threshold
      R(c, X + 1, Y + 10, 14, 1, PAL.gold);
      R(c, X + 1, Y + 11, 14, 1, PAL.goldDark);
      R(c, X - 1, Y + 12, U + 2, 4, INK);
      R(c, X, Y + 13, U, 3, PAL.stone);
      R(c, X, Y + 13, U, 1, PAL.stoneLight);
      R(c, X + 11, Y + 14, 5, 2, PAL.stoneShade);
    }
  };

  const bridge = (x: number, y: number, ch: string) => {
    const X = x * U;
    const Y = y * U;
    const left = v.at(x - 1, y) !== ch;
    const right = v.at(x + 1, y) !== ch;
    // balustrade: a top rail, a mid rail, a solid lower panel in every bay
    R(c, X, Y - 12, U, 4, INK);
    R(c, X, Y - 11, U, 2, PAL.red);
    R(c, X, Y - 11, U, 1, PAL.redLight);
    R(c, X, Y - 7, U, 2, INK);
    R(c, X, Y - 7, U, 1, PAL.redDark);
    R(c, X, Y - 5, U, 5, PAL.redDark);
    R(c, X, Y - 5, U, 1, PAL.red);
    R(c, X, Y - 1, U, 1, RED_DEEP);
    const post = left || right || x % 3 === 0;
    if (post) {
      const px = left ? X : right ? X + U - 6 : X + 5;
      R(c, px, Y - 15, 6, 15, INK);
      R(c, px + 1, Y - 14, 4, 14, PAL.red);
      R(c, px + 1, Y - 14, 1, 14, PAL.redLight);
      R(c, px + 4, Y - 14, 1, 14, PAL.redDark);
      R(c, px + 1, Y - 14, 4, 1, PAL.goldDark);
      R(c, px + 1, Y - 19, 4, 4, INK); // a gilt ball finial
      R(c, px, Y - 18, 6, 2, INK);
      R(c, px + 1, Y - 18, 4, 2, PAL.gold);
      R(c, px + 2, Y - 19, 2, 4, PAL.gold);
      R(c, px + 3, Y - 17, 2, 1, PAL.goldDark);
      R(c, px + 1, Y + 7, 4, 9, INK); // a leg into the water
      R(c, px + 2, Y + 7, 2, 9, RED_DEEP);
      R(c, px + 2, Y + 7, 1, 9, PAL.redDark);
    }
    // plank deck: a lit top, joints every eight pixels, a dark underside
    R(c, X, Y, U, 8, INK);
    R(c, X, Y + 1, U, 1, '#f08a50');
    R(c, X, Y + 2, U, 3, PAL.red);
    R(c, X, Y + 5, U, 1, PAL.redDark);
    R(c, X, Y + 6, U, 1, RED_DEEP);
    for (const i of [0, 8]) R(c, X + i, Y + 1, 1, 5, PAL.redDark);
    R(c, X, Y + 8, U, 2, SHADOW);
    if (left) R(c, X, Y, 1, 8, INK);
    if (right) R(c, X + U - 1, Y, 1, 8, INK);
  };

  /** A mooring post on a bank, a rope looped round it: here the water begins. */
  const mooring = (px: number, Y: number) => {
    R(c, px, Y - 12, 5, 12, PAL.woodDark);
    R(c, px + 1, Y - 11, 3, 11, PAL.wood);
    R(c, px + 1, Y - 11, 1, 11, '#a8703e');
    R(c, px, Y - 13, 5, 2, '#2e1a10');
    R(c, px + 1, Y - 13, 3, 1, '#a8703e');
    R(c, px, Y - 8, 5, 2, '#d8c49a');
    R(c, px, Y - 7, 5, 1, '#a8946a');
  };

  const exitDoor = (X: number, Y: number) => {
    // the far door, thrown open, light pouring out
    const x0 = X - 14;
    const y0 = Y - 38;
    const B = Y + U;
    R(c, x0 - 1, y0 - 7, 46, B - y0 + 7, INK);
    R(c, x0, y0, 44, B - y0, PAL.redDark); // frame
    R(c, x0, y0, 2, B - y0, PAL.red);
    R(c, x0 + 3, y0 + 3, 38, B - y0 - 3, RED_DEEP);
    // the light inside, hottest in the middle
    R(c, x0 + 4, y0 + 4, 36, B - y0 - 4, '#ffd27a');
    R(c, x0 + 11, y0 + 4, 22, B - y0 - 4, '#ffe9a8');
    dith(c, x0 + 9, y0 + 4, 2, B - y0 - 4, '#ffe9a8');
    dith(c, x0 + 33, y0 + 4, 2, B - y0 - 4, '#ffe9a8');
    R(c, x0 + 16, y0 + 4, 12, B - y0 - 4, '#fffbe6');
    dith(c, x0 + 14, y0 + 4, 2, B - y0 - 4, '#fffbe6');
    dith(c, x0 + 28, y0 + 4, 2, B - y0 - 4, '#fffbe6');
    // the two leaves swung flat against the frame
    for (const lx of [x0 + 4, x0 + 31]) {
      R(c, lx, y0 + 4, 9, B - y0 - 4, '#d8521f');
      R(c, lx, y0 + 4, 1, B - y0 - 4, '#f0803c');
      R(c, lx + 8, y0 + 4, 1, B - y0 - 4, '#a8380f');
      for (let yy = y0 + 8; yy < B - 4; yy += 7) {
        R(c, lx + 2, yy, 2, 2, PAL.gold);
        R(c, lx + 5, yy, 2, 2, PAL.gold);
      }
      R(c, lx + 3, y0 + 26, 3, 4, PAL.goldDark);
      R(c, lx + 3, y0 + 29, 3, 3, PAL.gold);
      R(c, lx + 4, y0 + 30, 1, 1, '#d8521f');
    }
    // gilt lintel under a small tiled hood
    R(c, x0, y0 - 2, 44, 5, PAL.goldDark);
    R(c, x0, y0 - 2, 44, 1, PAL.gold);
    for (let i = 4; i < 42; i += 8) R(c, x0 + i, y0, 4, 2, PAL.red);
    R(c, x0 - 3, y0 - 6, 50, 4, PAL.tile);
    for (let i = -2; i < 47; i += 4) {
      R(c, x0 + i, y0 - 6, 1, 4, '#6a7078');
      R(c, x0 + i + 1, y0 - 6, 1, 4, PAL.tileDark);
    }
    R(c, x0 - 4, y0 - 7, 52, 1, INK);
    R(c, x0 - 4, y0 - 7, 1, 5, INK);
    R(c, x0 + 47, y0 - 7, 1, 5, INK);
    R(c, x0 - 3, y0 - 3, 50, 1, INK);
    R(c, x0 + 4, B - 2, 36, 2, '#fff3c8'); // light on the threshold
  };

  const mailPile = (X: number, Y: number) => {
    // a lacquer tray of sealed letters
    R(c, X, Y + 11, 16, 5, INK);
    R(c, X + 1, Y + 12, 14, 3, PAL.woodDark);
    R(c, X + 1, Y + 12, 14, 1, PAL.wood);
    R(c, X + 1, Y + 13, 2, 2, PAL.goldDark);
    R(c, X + 13, Y + 13, 2, 2, PAL.goldDark);
    R(c, X + 6, Y + 13, 4, 1, PAL.red);
    R(c, X + 1, Y + 6, 12, 6, INK);
    R(c, X + 2, Y + 7, 10, 4, PAL.paper);
    R(c, X + 2, Y + 10, 10, 1, PAL.paperShade);
    R(c, X + 6, Y + 8, 2, 2, PAL.red);
    R(c, X + 4, Y + 2, 11, 6, INK);
    R(c, X + 5, Y + 3, 9, 4, '#fffaf0');
    R(c, X + 5, Y + 6, 9, 1, PAL.paperShade);
    R(c, X + 6, Y + 4, 1, 1, PAL.paperShade);
    R(c, X + 12, Y + 4, 1, 1, PAL.paperShade);
    R(c, X + 7, Y + 5, 1, 1, PAL.paperShade);
    R(c, X + 11, Y + 5, 1, 1, PAL.paperShade);
    R(c, X + 9, Y + 4, 2, 2, PAL.red);
    R(c, X + 9, Y + 4, 1, 1, PAL.redLight);
  };

  const ladders: [number, number][] = [];
  for (let y = 0; y < v.H; y++) {
    for (let x = 0; x < v.W; x++) {
      const ch = v.at(x, y);
      const X = x * U;
      const Y = y * U;
      if (ch === '#') {
        const top = !sol(x, y - 1);
        const colHeight = (() => {
          let n = 0;
          for (let yy = y; yy >= 0 && sol(x, yy); yy--) n++;
          for (let yy = y + 1; yy < v.H && sol(x, yy); yy++) n++;
          return n;
        })();
        const thin = !sol(x - 1, y) && !sol(x + 1, y);
        const floor = y >= v.H - 2 && (sol(x - 1, y) || sol(x + 1, y) || wet(x - 1, y) || wet(x + 1, y));
        const isStele = thin && top && (sol(x - 1, y + 1) || sol(x + 1, y + 1));
        if (isStele) stele(X, Y);
        else if (thin && colHeight >= 8) tallWall(x, y);
        else if (thin && colHeight >= 3) hangingPost(x, y, top);
        else if (floor && x < gate) earth(x, y, top || y === v.H - 2);
        else if (floor) paving(x, y, top || y === v.H - 2);
        else if (y <= 3) eave(x, y);
        else marble(x, y, top);
      } else if (ch === '=') balcony(x, y);
      else if (ch === 'l') ladders.push([x, y]);
      else if (v.isDoor(ch) && v.open(ch)) door(x, y, ch);
      else if (v.isBridge(ch) && v.open(ch)) bridge(x, y, ch);
      else if (ch === 'E') exitDoor(X, Y);
      else if (ch === 'L') mailPile(X, Y);
      else if (ch === '^' && x < gate && !wet(x, y - 1)) {
        // reeds at the river's banks (drawn over the water, which moves beneath)
        for (const side of [-1, 1]) {
          if (!sol(x + side, y)) continue;
          const bx = side < 0 ? X + 2 : X + U - 8;
          R(c, bx, Y - 7, 1, 10, PAL.leafDark);
          R(c, bx + 2, Y - 11, 1, 14, PAL.leaf);
          R(c, bx + 2, Y - 14, 1, 4, '#6b4226');
          R(c, bx + 4, Y - 5, 1, 8, '#6fa35f');
          R(c, bx + 5, Y - 9, 1, 11, PAL.leafDark);
          R(c, bx + 5, Y - 11, 1, 3, '#6b4226');
          R(c, bx + 1, Y - 3, 1, 1, '#6fa35f');
        }
        if (!sol(x - 1, y) && !sol(x + 1, y)) {
          if (x % 3 === 1) {
            // a lily pad, now and then in flower
            const lx = X + 2 + Math.floor(hash(x, 95) * 6);
            const ly = Y + 5 + Math.floor(hash(x, 96) * 4);
            R(c, lx, ly, 7, 2, '#2f7a52');
            R(c, lx + 1, ly - 1, 5, 1, '#4f9f62');
            R(c, lx + 1, ly, 4, 1, '#6fc078');
            R(c, lx + 3, ly, 1, 2, '#2f7a52');
            if (hash(x, 97) > 0.4) {
              R(c, lx + 4, ly - 2, 2, 2, '#f6c3cf');
              R(c, lx + 4, ly - 2, 1, 1, '#fff4f4');
            }
          } else if (x % 5 === 2) {
            // a rock breaking the surface
            R(c, X + 4, Y, 9, 5, PAL.stoneDark);
            R(c, X + 5, Y - 2, 6, 3, PAL.stoneDark);
            R(c, X + 5, Y - 1, 6, 5, PAL.stoneShade);
            R(c, X + 6, Y - 1, 4, 2, PAL.stoneLight);
            R(c, X + 9, Y + 1, 3, 3, PAL.stoneDark);
            R(c, X + 3, Y + 4, 11, 1, '#f4fff6');
          }
        }
      }
      // a mooring post on each bank of a ford
      if (v.isBridge(ch) && wet(x, y + 1)) {
        if (sol(x + 1, y)) mooring(X + U + 3, Y);
      }
    }
  }
  for (const [x, y] of ladders) ladder(x, y);
  // light from the open door lies along the floor
  for (let y = 0; y < v.H; y++) {
    for (let x = 0; x < v.W; x++) {
      if (v.at(x, y) !== 'E') continue;
      const B = (y + 1) * U;
      const x0 = x * U - 14;
      R(c, x0 - 22, B + 1, 22, 2, 'rgba(255,226,150,0.5)');
      dith(c, x0 - 44, B + 1, 22, 2, 'rgba(255,226,150,0.45)');
      R(c, x0 - 10, B + 3, 10, 1, 'rgba(255,226,150,0.35)');
      dith(c, x0 - 26, B + 3, 16, 1, 'rgba(255,226,150,0.3)');
      R(c, x0 + 4, B + 1, 40, 3, 'rgba(255,240,190,0.6)');
    }
  }
  return cv;
};
/* ---------- the parts of the room that move: water, steam, wind ---------- */

type WaterCol = { top: number; hot: boolean; bankL: boolean; bankR: boolean };
type Moving = { cols: Map<number, WaterCol>; vents: [number, number][]; poles: [number, number, number][] };
let moving: Moving | null = null;
let movingFor: RoomView | null = null;
/** which way the headwind blows: learnt from the first wind cell painted, so a pennant can stream with it */
let windDir = -1;

const WATER_COOL = { upper: '#7fe6d6', body: '#46bfb8', low: '#34a0a4', deep: '#2a7f8c', dash: '#c8f6ee' };
const WATER_HOT = { upper: '#a8f0e2', body: '#6cd6ca', low: '#4cb6b2', deep: '#3a9696', dash: '#dcfaf2' };
const FOAM = '#f4fff6';

/** Where the room's water lies, where steam vents open, where a wind pennant stands. Worked out once per room. */
const surveyMoving = (v: RoomView): Moving => {
  if (moving && movingFor === v) return moving;
  let gate = v.W;
  for (let x = 0; x < v.W; x++) for (let y = 0; y < v.H; y++) if (v.at(x, y) === 'A' && x < gate) gate = x;
  const m: Moving = { cols: new Map(), vents: [], poles: [] };
  for (let x = 0; x < v.W; x++) {
    for (let y = 0; y < v.H; y++) {
      const ch = v.at(x, y);
      if (ch === 'u' && v.at(x, y + 1) === '#') m.vents.push([x, y + 1]);
      if (ch !== '^' || m.cols.has(x)) continue;
      // under a bridge that is not yet there the water stands almost to the ground line
      const raised = v.isBridge(v.at(x, y - 1));
      const by = raised ? y - 1 : y;
      m.cols.set(x, { top: y * U - (raised ? U - 4 : 0), hot: x > gate, bankL: v.at(x - 1, by) === '#', bankR: v.at(x + 1, by) === '#' });
      if (raised && v.at(x - 1, by) === '#') {
        let x1 = x;
        while (v.isBridge(v.at(x1 + 1, by))) x1++;
        m.poles.push([x * U - 11, by * U, 50], [Math.round(((x + x1 + 1) / 2) * U), by * U + 6, 64]);
      }
    }
  }
  moving = m;
  movingFor = v;
  return m;
};

/** The still body of the water, baked under everything that moves on it: bands, dither, standing glints, the banks' dark reflection. */
const bakeWaterBody = (c: Ctx, v: RoomView) => {
  movingFor = null;
  const m = surveyMoving(v);
  for (const [x, wc] of m.cols) {
    const X = x * U;
    const p = wc.hot ? WATER_HOT : WATER_COOL;
    const T = wc.top;
    const D = VH - T;
    if (T % U !== 0) {
      // the stone lip of a sunk pool, above the water line
      const cy = Math.floor(T / U) * U;
      stoneWall(c, X, cy, U, T - cy, '#8a7c68', 91 + x, false);
      R(c, X, cy, U, 1.5, SHADOW);
    }
    R(c, X, T, U, D, p.body);
    R(c, X, T + 1.5, U, 5.5, p.upper);
    dithF(c, X, T + 7, U, 1, p.upper);
    if (D > 16) {
      R(c, X, T + 16, U, D - 16, p.low);
      dithF(c, X, T + 15, U, 1, p.low);
    }
    if (D > 24) {
      R(c, X, T + 24, U, D - 24, p.deep);
      dithF(c, X, T + 23, U, 1, p.deep);
    }
    // standing glints: staggered rows of dashes, white near the surface, paling with depth
    for (let row = 0, dy = 3; dy < D - 1; row++, dy += 2.5 + (row % 2) * 0.5) {
      for (let k = 0; k < 2; k++) {
        const n = hash(x * 7 + k, row * 13 + 5);
        if (n < 0.28) continue;
        const dx = Math.floor(hash(x * 3 + k, row + 50) * 26) / 2;
        const len = Math.min(U - dx, 2 + Math.floor(hash(x + k, row + 60) * 5));
        if (len <= 0) continue;
        R(c, X + dx, T + dy, len, 0.5, dy < 8 ? FOAM : dy < 15 ? p.dash : dy < 23 ? p.upper : p.body);
        if (n > 0.7 && len > 2) R(c, X + dx + 1, T + dy + 0.5, len - 1.5, 0.5, dy < 8 ? p.body : dy < 15 ? p.low : p.deep); // the trough under a crest
      }
    }
    for (const [on, bx, ex] of [[wc.bankL, X, X + 3], [wc.bankR, X + U - 3, X + U - 4]] as const) {
      if (!on) continue;
      R(c, bx, T + 1.5, 3, D - 1.5, p.deep);
      dithF(c, ex, T + 1.5, 1, D - 1.5, p.deep);
      R(c, bx === X ? X + 4.5 : X + U - 6.5, T + 5, 2, 0.5, p.deep);
      R(c, bx === X ? X + 4 : X + U - 7, T + 11, 3, 0.5, p.deep);
    }
  }
  // the poles of the wind pennants: plain weathered timber, set back, no outline
  for (const [px, gy, hgt] of m.poles) {
    R(c, px, gy - hgt, 2, hgt + 8, '#6b4a30');
    R(c, px, gy - hgt, 0.5, hgt + 8, '#a07a52');
    R(c, px + 1.5, gy - hgt, 0.5, hgt + 8, '#4a3020');
    for (let yy = gy - hgt + 9; yy < gy; yy += 11) R(c, px, yy, 2, 0.5, '#4a3020');
    R(c, px - 0.5, gy - hgt - 1.5, 3, 1.5, PAL.goldDark);
    R(c, px, gy - hgt - 3, 2, 1.5, PAL.gold);
    R(c, px + 0.5, gy - hgt - 3.5, 1, 0.5, '#fff0b0');
    R(c, px - 0.5, gy - hgt + 1, 3, 0.5, PAL.goldDark); // the ring the cloth is tied to
    R(c, px - 0.5, gy - hgt + 7, 3, 0.5, PAL.goldDark);
  }
};

/**
 * A thread of steam: a smooth S that sways as it climbs, thinning toward a curled head. a is its strength.
 * White alone would vanish against pale stone, so the ribbon carries a cool shade down its right side.
 */
const wisp = (c: Ctx, x: number, yb: number, h: number, t: number, ph: number, a: number) => {
  if (a <= 0.03) return;
  const STEP = 1.5;
  const n = Math.max(4, Math.ceil(h / STEP));
  const SHADE = '#5f7c90';
  let ox = 0;
  for (let j = 0; j < n; j++) {
    const f = j / n;
    ox = Math.round(Math.sin(f * 5.4 + ph + t * 1.1) * (1 + f * 4.5) * 2) / 2;
    const w = f < 0.3 ? 3 : f < 0.7 ? 2.5 : 2;
    const k = a * (f < 0.1 ? 0.45 + f * 5.5 : 1.05 - f * 0.45);
    const yy = yb - (j + 1) * STEP;
    c.globalAlpha = k * 0.5;
    R(c, x + ox + w, yy + 0.5, 1, STEP, SHADE);
    c.globalAlpha = k;
    R(c, x + ox, yy, w, STEP, '#ffffff');
  }
  // the head curls over like a hook
  const dir = Math.cos(5.4 + ph + t * 1.1) >= 0 ? 1 : -1;
  const hx = x + ox;
  const hy = yb - n * STEP;
  const blk = (dx: number, dy: number, w: number, hh: number, col: string) => R(c, dir > 0 ? hx + dx : hx + 2 - dx - w, hy + dy, w, hh, col);
  c.globalAlpha = a * 0.3;
  blk(1.5, -3.5, 4.5, 0.5, SHADE);
  blk(6, -3, 1, 4, SHADE);
  blk(3, 1, 3, 0.5, SHADE);
  c.globalAlpha = a * 0.62;
  blk(0, -3, 2, 3, '#ffffff');
  blk(1, -4.5, 4, 2, '#ffffff');
  blk(4, -3.5, 2, 3.5, '#ffffff');
  blk(2.5, -0.5, 2.5, 1.5, '#ffffff');
  c.globalAlpha = 1;
};

/** A long swallow-tailed streamer on a pole, snapping in the wind: it always shows which way the wind blows. */
const pennant = (c: Ctx, x: number, y: number, dir: number, t: number, seed: number) => {
  const N = 15;
  const SEG = 2.5;
  for (let j = 0; j < N; j++) {
    const oy = Math.sin(j * 0.8 - t * 10 + seed) * (0.3 + j * 0.3) + j * 0.22;
    const px = dir < 0 ? x - (j + 1) * SEG : x + 2 + j * SEG;
    const hh = 8 - j * 0.24;
    const lit = Math.sin(j * 0.8 - t * 10 + seed + 1.2) > 0.2;
    if (j >= N - 3) {
      // the forked tail
      const g = (j - (N - 4)) * 0.8;
      R(c, px, y + oy, SEG, hh / 2 - g * 0.5, PAL.jade);
      R(c, px, y + oy, SEG, 0.5, '#7fd6c4');
      R(c, px, y + oy + hh / 2 + g * 0.5, SEG, hh / 2 - g * 0.5, '#1f6f68');
      continue;
    }
    R(c, px, y + oy - 0.5, SEG, 0.5, '#123f3c');
    R(c, px, y + oy, SEG, hh, lit ? '#3aa596' : PAL.jade);
    R(c, px, y + oy, SEG, 0.5, '#7fd6c4');
    R(c, px, y + oy + hh - 1.5, SEG, 1.5, '#1f6f68');
    R(c, px, y + oy + hh, SEG, 0.5, '#123f3c');
    if (j === 1) R(c, px, y + oy + 0.5, SEG, hh - 1, PAL.gold);
    else if (j === 2) R(c, px, y + oy + 0.5, 0.5, hh - 1, PAL.goldDark);
    else if (j % 3 === 2) R(c, px + 0.5, y + oy + hh / 2 - 0.5, 1.5, 1, PAL.gold);
  }
};

/** Water, steam and wind: the parts of the room that move. Only what moves is drawn here; the body is in the scenery bake. */
export const paintWater = (c: Ctx, v: RoomView, camPx: number, t: number, sx: number, sy: number) => {
  const m = surveyMoving(v);
  const x0 = Math.floor(camPx / U) - 1;
  for (let x = x0; x < x0 + 43; x++) {
    const wc = m.cols.get(x);
    if (!wc) continue;
    const X = x * U - camPx + sx;
    const Y = wc.top + sy;
    const p = wc.hot ? WATER_HOT : WATER_COOL;
    const wob = Math.round(Math.sin(t * 2.2 + x * 0.9) * 1.2) * 0.5;
    // the bright line of the surface
    R(c, X, Y + 0.5 + wob, U, 0.5, '#ffffff');
    R(c, X, Y + 1 + wob, U, 0.5, p.dash);
    // rows of sparkle dashes drifting at different speeds
    for (let k = 0; k < 5; k++) {
      const gx = ((t * (5 - k) * 1.6 + x * (5 + k * 2) + k * 9) % 22) - 4;
      const len = Math.max(0, Math.min(2 + ((x + k * 3) % 4), U - gx, gx + 6));
      const from = Math.max(0, gx);
      if (len > 0 && from < U) R(c, X + from, Y + 3.5 + k * 3.5, Math.min(len, U - from), k < 2 ? 1 : 0.5, k === 0 ? '#ffffff' : k < 3 ? FOAM : k < 4 ? p.dash : p.upper);
      if (k < 3 && (x + k) % 2 === 0) {
        const g2 = (gx + 15) % 22;
        if (g2 < U - 2) R(c, X + g2, Y + 5 + k * 3.5, 2, 0.5, p.dash);
      }
    }
    if (!wc.hot && hash(x, 12) > 0.35) {
      const g3 = (t * 3 + x * 11) % 20;
      if (g3 < U - 3) R(c, X + g3, Y + 9, 3, 0.5, '#ffe2a8'); // the sunset caught on a ripple
    }
    // a line of foam where water meets the bank
    if (wc.bankL) {
      R(c, X, Y + 0.5 + wob, 5, 1, '#ffffff');
      R(c, X, Y + 1.5 + wob, 0.5, 5, FOAM);
      R(c, X + 1, Y + 3 + wob, 2, 0.5, FOAM);
    }
    if (wc.bankR) {
      R(c, X + U - 5, Y + 0.5 + wob, 5, 1, '#ffffff');
      R(c, X + U - 0.5, Y + 1.5 + wob, 0.5, 5, FOAM);
      R(c, X + U - 3, Y + 3 + wob, 2, 0.5, FOAM);
    }
    if (wc.hot && x % 2 === 0) {
      // steam curling off the hot spring: separate threads, each rising and fading in its own time
      const k = (t * 0.2 + hash(x, 1)) % 1;
      wisp(c, X + 3 + hash(x, 3) * 9, Y - k * 10, 18 + k * 26, t, x * 2.3, Math.min(1, Math.sin(k * Math.PI) * 1.25) * 0.92);
    }
  }
  // a small plume over each steam vent, always: the column pulses, the vent never sleeps
  for (const [vx, vy] of m.vents) {
    const X = vx * U - camPx + sx;
    if (X < -U || X > 660) continue;
    const k = (t * 0.45 + hash(vx, 7)) % 1;
    if (vx % 2 === 0) wisp(c, X + 5 + hash(vx, 8) * 6, vy * U + sy - 1 - k * 6, 12 + k * 16, t * 1.6, vx * 1.9, Math.min(1, Math.sin(k * Math.PI) * 1.3) * 0.9);
  }
  for (const [px, gy, hgt] of m.poles) {
    const X = px - camPx + sx;
    if (X < -40 || X > 680) continue;
    pennant(c, X, gy - hgt + 1 + sy, windDir, t, px);
  }
};

/* --- steam billows: baked once per size as small sprites, lit from above, a cool grey underside --- */

const billows = new Map<number, HTMLCanvasElement>();
const billow = (r: number): HTMLCanvasElement => {
  const hit = billows.get(r);
  if (hit) return hit;
  const S = Math.ceil(r * 2.7) + 2;
  const [cv, c] = canvasOf(S, S);
  const o = S / 2;
  const lobes: Disc[] = [[o, o - r * 0.1, r], [o - r * 0.64, o + r * 0.3, r * 0.6], [o + r * 0.62, o + r * 0.34, r * 0.56], [o + r * 0.25, o - r * 0.6, r * 0.52]];
  for (let py = 0; py < S; py += 0.5) {
    for (let px = 0; px < S; px += 0.5) {
      const d = lobes[discAt(lobes, px + 0.25, py + 0.25)];
      if (!d) continue;
      const rim = discAt(lobes, px + 0.25, py + 0.75) < 0 || discAt(lobes, px + 0.75, py + 0.4) < 0;
      const m = ((px - d[0]) * -0.3 + (py - d[1]) * 0.95) / d[2];
      const odd = ((px * 2 + py * 2) & 1) === 0;
      let col = m < -0.5 || (m < -0.36 && odd) ? '#ffffff' : m < 0.28 || (m < 0.42 && odd) ? '#fbf6ec' : m < 0.66 || (m < 0.8 && odd) ? '#dcdad9' : '#bcc0cb';
      if (rim && m > 0.15) col = '#9da2b4';
      R(c, px, py, 0.5, 0.5, col);
    }
  }
  billows.set(r, cv);
  return cv;
};

export const paintFlow = (c: Ctx, X: number, Y: number, fx: number, fy: number, seed: number, t: number, up: boolean) => {
  // main.ts passes seed = x * 31 + y * 17; the cell's own column and row come back out of it
  const cy = (((seed % 31) * 11) % 31 + 31) % 31;
  const cx = Math.round((seed - cy * 17) / 31);
  const v = roomRef;
  if (up) {
    // The steam column. Each column of cells paints its share once, from its lowest cell: a pale core,
    // billows that swell as they climb and spread toward the eave, thin streaks that show the lift.
    if (v && v.at(cx, cy + 1) === 'u') return;
    let top = cy;
    let left = cx;
    let right = cx;
    if (v) {
      while (v.at(cx, top - 1) === 'u') top--;
      while (v.at(left - 1, cy) === 'u') left--;
      while (v.at(right + 1, cy) === 'u') right++;
    }
    const N = right - left + 1;
    const ci = cx - left;
    const W = N * U;
    const CX = X - ci * U + W / 2;
    const H = (cy - top + 1) * U;
    const yB = Y + U;
    // core: a soft shaft, widening upward; its right side a tone cooler
    const STEPS = 8;
    for (let s = 0; s < STEPS; s++) {
      const k = (s + 0.5) / STEPS;
      const cw = W * (0.3 + k * 0.22);
      const sway = Math.sin(t * 1.3 + s * 0.9) * 1.5;
      c.globalAlpha = 0.5 - k * 0.22;
      R(c, CX - cw / 2 + (ci * cw) / N + sway, yB - (s + 1) * (H / STEPS), cw / N + 0.5, H / STEPS, ci === N - 1 ? '#d8d4d0' : '#fffaf0');
    }
    // lift streaks
    for (let j = 0; j < 3; j++) {
      const k = (t * 1.1 + hash(seed, 20 + j)) % 1;
      const hw = W * (0.2 + k * 0.2);
      c.globalAlpha = 0.75 * Math.sin(k * Math.PI);
      R(c, CX + (((ci + hash(seed, 23 + j)) / N) * 2 - 1) * hw, yB - 6 - k * (H - 16), 0.5, 9, '#ffffff');
    }
    const M = 7;
    for (let j = M - 1; j >= 0; j--) {
      const h1 = hash(seed, j);
      const k = (t * 0.4 + j / M + h1 * 0.12 + ci * 0.37) % 1;
      const r = Math.min(12, 5 + Math.round(k * 7 + h1 * 1.4));
      const hw = W * (0.2 + k * 0.24);
      const u = ((ci + 0.5 + (hash(seed, j + 7) - 0.5) * 0.9) / N) * 2 - 1;
      const bx = CX + u * hw + Math.sin(t * 1.7 + seed + j * 2.1) * 2 + Math.max(0, k - 0.84) * 40;
      const by = yB - 5 - k * (H - 8);
      const sp = billow(r);
      c.globalAlpha = Math.min(1, k / 0.05) * Math.min(1, (1 - k) / 0.16) * 0.92;
      c.drawImage(sp, Math.round((bx - sp.width / 2) * 2) / 2, Math.round((by - sp.height / 2) * 2) / 2);
    }
    if (ci === 0 || ci === N - 1) {
      // wisps peeling away from the flanks
      const side = ci === 0 ? -1 : 1;
      for (let j = 0; j < 2; j++) {
        const k = (t * 0.33 + hash(seed, 40 + j) + j * 0.5) % 1;
        const sp = billow(4);
        c.globalAlpha = 0.7 * Math.sin(k * Math.PI);
        c.drawImage(sp, Math.round((CX + side * (W * 0.34 + k * 22) - sp.width / 2) * 2) / 2, Math.round((yB - H * (0.3 + j * 0.3) - k * 46 - sp.height / 2) * 2) / 2);
      }
    }
    c.globalAlpha = 1;
    return;
  }
  const dir = Math.sign(fx) || 1;
  const here = v ? v.at(cx, cy) : 'w';
  if (here === 'w') windDir = dir;
  const edge = v ? v.at(cx - 1, cy) !== here || v.at(cx + 1, cy) !== here : false;
  // wind: short streaks rushing one way through every cell, a light stroke over a dark one so that
  // they show on pale stone and on sky alike; thicker where the zone begins and ends
  for (let j = 0; j < (edge ? 2 : 1); j++) {
    const h1 = hash(seed, 60 + j);
    const k = (t * (0.9 + h1 * 0.6) + hash(seed, 62 + j)) % 1;
    const a = Math.sin(k * Math.PI);
    const len = 6 + h1 * 8;
    const sxp = X + 8 + dir * (k - 0.5) * 44 - (dir > 0 ? len : 0);
    const syp = Y + 1.5 + hash(seed, 64 + j) * 12;
    c.globalAlpha = 0.5 * a;
    R(c, sxp + dir * 1.5, syp + 1, len, 0.5, '#2f4c5a');
    c.globalAlpha = 0.85 * a;
    R(c, sxp, syp, len, 1, '#fffaf0');
    R(c, dir > 0 ? sxp + len : sxp - 2, syp, 2, 0.5, '#ffffff');
  }
  if ((((cx * 5 + cy * 3) % 4) + 4) % 4 === 0) {
    // a petal or a leaf carried along, tumbling
    const k = (t * 0.75 + hash(seed, 70)) % 1;
    const bx = X + 8 + dir * (k - 0.5) * 76;
    const by = Y + 8 + Math.sin(k * 9 + seed) * 5;
    const pink = hash(seed, 71) > 0.45;
    const flip = Math.sin(t * 13 + seed) > 0;
    c.globalAlpha = Math.min(1, Math.sin(k * Math.PI) * 1.6);
    R(c, bx, by, flip ? 2 : 1.5, flip ? 1 : 1.5, pink ? '#f8c6d2' : '#8cc47c');
    R(c, bx + (flip ? 0 : 1), by + (flip ? 1 : 0), flip ? 2 : 0.5, flip ? 0.5 : 1.5, pink ? '#c86a86' : '#3f7a4a');
  }
  if (cy % 2 === 1 && ((cx % 6) + 6) % 6 === (cy * 5) % 6) {
    // a long ribbon of wind now and then, three pixels thick, thinning to a tail, a spiral curl at its head
    const k = (t * 0.3 + hash(seed, 1)) % 1;
    const a = Math.sin(k * Math.PI);
    const head = X + 8 + dir * (k - 0.35) * 110;
    const y0 = Y + 5 + hash(seed, 2) * 7;
    const n = 9 + Math.floor(hash(seed, 3) * 4);
    for (let j = 0; j < n; j++) {
      const wy = y0 + Math.round(Math.sin(j * 0.6 + t * 1.4 + seed) * 5) / 2;
      const th = j < n * 0.35 ? 2.5 : j < n * 0.7 ? 1.5 : 1;
      const sx0 = head - dir * (j * 8 + (dir > 0 ? 8 : 0));
      c.globalAlpha = (j < n * 0.7 ? 0.85 : 0.5) * a;
      R(c, sx0, wy, 8, th, '#fffaf0');
      c.globalAlpha = 0.4 * a;
      R(c, sx0, wy + th, 8, 0.5, '#2f4c5a');
    }
    c.globalAlpha = 0.85 * a;
    const hy = y0 + Math.round(Math.sin(t * 1.4 + seed) * 5) / 2;
    const hx = (d: number, w: number) => (dir > 0 ? head + d : head - d - w);
    // the spiral: out along the bottom, up the front, back over the top, down inside
    R(c, hx(0, 6), hy, 6, 2.5, '#fffaf0');
    R(c, hx(6, 2.5), hy - 2, 2.5, 4, '#fffaf0');
    R(c, hx(7, 2), hy - 6, 2, 4.5, '#fffaf0');
    R(c, hx(5, 2.5), hy - 8, 2.5, 2.5, '#fffaf0');
    R(c, hx(0, 5.5), hy - 9, 5.5, 2, '#fffaf0');
    R(c, hx(-2, 2.5), hy - 8, 2.5, 3, '#fffaf0');
    R(c, hx(-2.5, 2), hy - 5.5, 2, 2.5, '#fffaf0');
    R(c, hx(-1, 3), hy - 4, 3, 1.5, '#fffaf0');
    R(c, hx(2, 1.5), hy - 5, 1.5, 1.5, '#fffaf0');
    c.globalAlpha = 0.4 * a;
    R(c, hx(0, 8), hy + 2.5, 8, 0.5, '#2f4c5a');
    R(c, hx(8.5, 0.5), hy - 6, 0.5, 8, '#2f4c5a');
  }
  c.globalAlpha = 1;
  void fy;
};
