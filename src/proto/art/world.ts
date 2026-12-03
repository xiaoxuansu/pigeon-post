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
const NEAR_ROOF: RoofPal = { tile: PAL.tile, light: PAL.tileLight, dark: PAL.tileDark, out: INK, ends: '#8f9aa6', near: true };
const FAR_ROOF: RoofPal = { tile: '#6a8b91', light: '#78999e', dark: '#55787f', out: '#55787f', ends: '#78999e', near: false };
const MIST_ROOF: RoofPal = { tile: '#8f9296', light: '#a2a5a6', dark: '#787b82', out: '#787b82', ends: '#a2a5a6', near: false };
const QUIET_ROOF: RoofPal = { tile: '#4a515b', light: '#636c77', dark: '#31363e', out: '#2a2630', ends: '#8a94a0', near: true };

const SIL_ROOF: RoofPal = { tile: '#33294a', light: '#4a3d63', dark: '#2a2140', out: '#2a2140', ends: '#33294a', near: false };

/**
 * A hipped roof in side elevation. The slope sags: steep under the ridge, flattening to the eave,
 * and the last few pixels of the eave lift at full thickness. Built column by column.
 */
const roofWith = (c: Ctx, x: number, y: number, w: number, h: number, p: RoofPal, finials = true) => {
  const span = Math.max(4, Math.round(w * 0.27)); // how far the ridge stops short of the eave ends
  const T = w >= 100 ? 9 : w >= 60 ? 5 : 3; // how far the lifted corners reach past the eave
  const S = w >= 100 ? 18 : 8; // where the lift begins
  const LIFT = Math.max(2, Math.min(7, Math.round(h * 0.26)));
  const thick = Math.max(3, Math.min(5, Math.round(h * 0.22)));
  const slope = (d: number) => (d >= span ? 0 : Math.round((h - 1) * Math.pow(1 - d / span, 0.62)));
  const bottom = (d: number) => h - (d >= S ? 0 : Math.round(LIFT * Math.pow((S - d) / (S + T), 1.5)));
  const top = (d: number): number => {
    if (d < -T) return bottom(-T);
    const b = bottom(d);
    if (d < 0) return b - thick + (d <= -T + 1 ? 1 : 0);
    return Math.min(slope(d), b - thick);
  };
  const lit = Math.max(2, Math.round(h * 0.3));
  const shade = Math.max(2, Math.round(h * 0.22));
  for (let i = -T; i < w + T; i++) {
    const d = Math.min(i, w - 1 - i);
    const t = top(d);
    const b = bottom(d);
    const X = x + i;
    R(c, X, y + t, 1, b - t, p.tile);
    if (p.near) {
      if (t < lit) R(c, X, y + t, 1, lit - t, 'rgba(190,210,235,0.1)');
      R(c, X, y + Math.max(t, b - shade), 1, b - Math.max(t, b - shade), 'rgba(10,8,20,0.2)');
      // tile ribs run down the slope: a light crest and its shadow
      const m = ((i % 4) + 4) % 4;
      if (m === 2) R(c, X, y + t + 1, 1, b - t - 1, p.light);
      else if (m === 3) R(c, X, y + t + 1, 1, b - t - 1, p.dark);
      for (let r = 3; r < h; r += 4) if (r > t && r < b - 2) R(c, X, y + r, 1, 1, 'rgba(10,8,20,0.26)');
      R(c, X, y + t, 1, Math.max(1, Math.min(top(d - 1), b) - t), p.out); // outline of the slope
      R(c, X, y + b - 2, 1, 1, p.dark);
      R(c, X, y + b - 1, 1, 1, ((i + T) & 3) < 2 ? p.ends : p.dark); // round tile ends
      R(c, X, y + b, 1, 1 + Math.max(0, bottom(d + 1) - b), p.out);
    } else {
      // far roofs: flat colour and ribs one step darker, nothing that could shimmer
      if (((i % 3) + 3) % 3 === 0) R(c, X, y + t + 1, 1, b - t - 1, p.dark);
      R(c, X, y + b - 2, 1, 2, p.dark);
    }
  }
  // ridge: a dark body under a lighter band
  const rx = x + span - 2;
  const rw = w - span * 2 + 4;
  R(c, rx, y - 3, rw, 4, p.dark);
  R(c, rx + 1, y - 3, rw - 2, 2, p.light);
  if (p.near) {
    R(c, rx, y - 4, rw, 1, p.out);
    R(c, rx, y, rw, 1, p.out);
  }
  if (!finials) return;
  // owl-tail ridge ends: small solid blocks whose tip turns inward
  const big = w >= 120 ? 1 : 0;
  const fw = 5 + big;
  for (const side of [0, 1]) {
    const fx = side === 0 ? rx - 2 : rx + rw + 2 - fw;
    const nub = side === 0 ? fx + 2 : fx;
    R(c, fx, y - 7 - big, fw, 7 + big, p.near ? p.out : p.dark);
    R(c, nub, y - 9 - big, fw - 2, 2, p.near ? p.out : p.dark);
    if (p.near) {
      R(c, fx + 1, y - 6 - big, fw - 2, 4 + big, p.dark);
      R(c, nub + 1, y - 8 - big, fw - 4, 2, p.dark);
    }
  }
  if (p.near && w >= 120) {
    const m = x + Math.floor(w / 2);
    R(c, m - 3, y - 6, 6, 2, p.out);
    R(c, m - 2, y - 8, 4, 2, PAL.goldDark);
    R(c, m - 1, y - 9, 2, 1, PAL.gold);
  }
};

/** A tiled roof seen from the side: a low, wide slope, eaves that lift at the ends. */
export const roof = (c: Ctx, x: number, y: number, w: number, h: number, far = false) => roofWith(c, x, y, w, h, far ? FAR_ROOF : NEAR_ROOF);

/** The tiled cap of a long wall: a straight strip of ribs over a row of round tile ends. */
const tileBand = (c: Ctx, x: number, y: number, w: number, h: number, p: RoofPal) => {
  R(c, x, y, w, h, p.tile);
  R(c, x, y, w, 2, p.dark);
  R(c, x, y + 1, w, 1, p.light);
  for (let i = 1; i < w - 1; i += p.near ? 4 : 3) {
    R(c, x + i, y + 2, 1, h - 2, p.light);
    if (p.near) R(c, x + i + 1, y + 2, 1, h - 2, p.dark);
  }
  R(c, x, y + Math.floor(h / 2) + 1, w, 1, 'rgba(10,8,20,0.2)');
  R(c, x - 1, y + h, w + 2, 1, p.dark);
  for (let i = 0; i < w; i += p.near ? 4 : 3) R(c, x + i, y + h, 2, 1, p.ends);
  R(c, x, y + h + 1, w, 1, p.out);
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
  R(c, x, y, w, 7, '#c9b49c'); // shadowed plaster behind the sets
  R(c, x, y, w, 1, RED_DEEP);
  R(c, x, y + 1, w, 1, PAL.redDark);
  const n = Math.max(1, Math.floor((w - 4) / 16));
  const pad = Math.floor((w - n * 16 + 5) / 2);
  for (let k = 0; k < n; k++) {
    const i = x + pad + k * 16;
    R(c, i, y + 2, 11, 2, PAL.red); // top arm
    R(c, i, y + 2, 11, 1, PAL.redLight);
    R(c, i - 1, y + 1, 2, 2, PAL.redDark); // end blocks
    R(c, i + 10, y + 1, 2, 2, PAL.redDark);
    R(c, i + 2, y + 4, 7, 2, PAL.red); // lower arm
    R(c, i + 2, y + 5, 7, 1, PAL.redDark);
    R(c, i + 4, y + 6, 3, 1, RED_DEEP); // the block it stands on
    R(c, i + 5, y + 3, 1, 1, PAL.gold);
    if (k < n - 1) {
      // an inverted-V strut between two sets
      R(c, i + 13, y + 2, 1, 2, PAL.red);
      R(c, i + 12, y + 4, 1, 2, PAL.redDark);
      R(c, i + 14, y + 4, 1, 2, PAL.redDark);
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
  // capital: a gilt collar under a bearing block
  R(c, x - 1, y, w + 2, 3, PAL.redDark);
  R(c, x - 1, y, w + 2, 1, PAL.red);
  R(c, x - 1, y + 3, w + 2, 1, PAL.goldDark);
  R(c, x, y + 3, 2, 1, PAL.gold);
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
};

export type Light = { x: number; y: number; r: number; col: string };

/** A round silk lantern with ribs, gilt caps and a tassel. (x, y) is the top-left of its 7-wide core. */
export const lantern = (c: Ctx, x: number, y: number, lights: Light[] | null, drop = 6, big = false) => {
  R(c, x + 3, y - drop, 1, drop, PAL.line);
  if (big) {
    // the hall's great lanterns: eleven wide, ribbed, a long tassel
    const dkc = '#7a1810';
    R(c, x + 1, y, 5, 1, PAL.gold);
    R(c, x, y + 1, 7, 1, PAL.goldDark);
    R(c, x, y + 2, 7, 11, dkc);
    R(c, x - 1, y + 3, 9, 9, dkc);
    R(c, x - 2, y + 4, 11, 7, dkc);
    R(c, x + 1, y + 3, 5, 9, '#d8361a');
    R(c, x, y + 4, 7, 7, '#d8361a');
    R(c, x - 1, y + 5, 9, 5, '#d8361a');
    R(c, x + 1, y + 4, 5, 7, '#f0562a'); // lit belly
    R(c, x + 2, y + 3, 3, 9, '#f0562a');
    R(c, x + 2, y + 5, 3, 5, '#ff9a4a');
    R(c, x + 3, y + 4, 1, 7, '#ff9a4a');
    R(c, x + 3, y + 5, 1, 5, '#ffd88a');
    R(c, x + 6, y + 4, 1, 7, '#b22a14'); // ribs in shade
    R(c, x + 8, y + 5, 1, 5, '#a02410');
    R(c, x, y + 5, 1, 5, '#e84a22');
    R(c, x - 1, y + 5, 1, 2, '#ff8a5a');
    R(c, x, y + 13, 7, 1, PAL.goldDark);
    R(c, x + 1, y + 14, 5, 1, PAL.gold);
    R(c, x + 3, y + 15, 1, 2, PAL.gold);
    R(c, x + 2, y + 17, 3, 2, '#d8361a');
    R(c, x + 3, y + 19, 1, 2, '#b22a14');
    if (lights) lights.push({ x: x + 3.5, y: y + 7, r: 28, col: '255,150,60' });
    return;
  }
  R(c, x + 2, y, 3, 1, PAL.gold);
  R(c, x + 1, y + 1, 5, 1, PAL.goldDark);
  R(c, x, y + 2, 7, 7, '#7a1810'); // outline
  R(c, x - 1, y + 3, 9, 5, '#7a1810');
  R(c, x + 1, y + 2, 5, 7, '#d8361a');
  R(c, x, y + 3, 7, 5, '#d8361a');
  R(c, x + 2, y + 2, 3, 7, '#f0562a'); // lit belly
  R(c, x + 1, y + 4, 5, 3, '#f0562a');
  R(c, x + 3, y + 3, 1, 5, '#ff9a4a');
  R(c, x + 3, y + 4, 1, 3, '#ffd88a');
  R(c, x + 2, y + 4, 1, 2, '#ff9a4a');
  R(c, x + 5, y + 3, 1, 5, '#b22a14'); // rib in shade
  R(c, x + 1, y + 3, 1, 1, '#ff8a5a');
  R(c, x + 1, y + 9, 5, 1, PAL.goldDark);
  R(c, x + 2, y + 10, 3, 1, PAL.gold);
  R(c, x + 3, y + 11, 1, 2, PAL.gold);
  R(c, x + 2, y + 13, 3, 1, '#d8361a');
  R(c, x + 3, y + 14, 1, 1, '#b22a14');
  if (lights) lights.push({ x: x + 3.5, y: y + 5, r: 24, col: '255,150,60' });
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

/** Peonies in a blue-and-white porcelain basin. y is the ground it stands on. */
export const peonies = (c: Ctx, x: number, y: number) => {
  const navy = '#27405f';
  // basin
  R(c, x - 1, y - 8, 18, 1, navy);
  R(c, x - 1, y - 7, 18, 2, '#f4f6f6');
  R(c, x - 1, y - 6, 18, 1, PAL.blue);
  R(c, x, y - 5, 16, 3, '#eef2f4');
  R(c, x + 12, y - 5, 4, 3, '#cfd8e0');
  R(c, x + 1, y - 2, 14, 1, '#dfe6ea');
  R(c, x + 3, y - 1, 10, 1, '#9fb0c2');
  R(c, x - 2, y - 7, 1, 2, navy);
  R(c, x + 17, y - 7, 1, 2, navy);
  R(c, x - 1, y - 5, 1, 3, navy);
  R(c, x + 16, y - 5, 1, 3, navy);
  R(c, x, y - 2, 1, 1, navy);
  R(c, x + 15, y - 2, 1, 1, navy);
  R(c, x + 2, y - 1, 1, 1, navy);
  R(c, x + 13, y - 1, 1, 1, navy);
  for (const [dx, dy, w, h] of [[2, -4, 2, 1], [5, -5, 1, 2], [7, -4, 2, 2], [10, -5, 1, 2], [12, -4, 2, 1], [4, -3, 1, 1], [9, -3, 1, 1]] as const) R(c, x + dx, y + dy, w, h, PAL.blue);
  // leaves
  const dk = PAL.leafDark;
  R(c, x - 1, y - 11, 18, 3, dk);
  R(c, x + 1, y - 14, 14, 3, dk);
  R(c, x + 3, y - 17, 10, 3, dk);
  R(c, x - 3, y - 10, 2, 1, PAL.leaf);
  R(c, x + 17, y - 11, 2, 1, PAL.leaf);
  for (const [dx, dy, w] of [[1, -11, 4], [9, -13, 5], [5, -10, 3], [12, -10, 3], [3, -15, 3], [8, -16, 3]] as const) R(c, x + dx, y + dy, w, 2, PAL.leaf);
  for (const [dx, dy] of [[2, -11], [10, -13], [4, -15], [13, -10], [7, -9]] as const) R(c, x + dx, y + dy, 2, 1, '#6aa864');
  R(c, x + 6, y - 9, 1, 1, '#17302b');
  R(c, x + 11, y - 9, 1, 1, '#17302b');
  // blossoms: a rounded head, a pale heart, a deep fold
  const bloom = (fx: number, fy: number, col: string, deep: string, hi: string) => {
    R(c, fx + 1, fy, 3, 5, col);
    R(c, fx, fy + 1, 5, 3, col);
    R(c, fx + 1, fy + 1, 2, 1, hi);
    R(c, fx + 3, fy + 3, 1, 1, deep);
    R(c, fx + 1, fy + 4, 3, 1, deep);
  };
  bloom(x, y - 17, '#e86a8a', '#b03a5e', '#ffd0d8');
  bloom(x + 6, y - 21, '#d8455a', '#8f2236', '#ff9aa6');
  bloom(x + 11, y - 18, '#f4a6b8', '#cc6a86', '#fff0f2');
  bloom(x + 4, y - 14, '#f4a6b8', '#cc6a86', '#fff0f2');
  bloom(x + 9, y - 13, '#e86a8a', '#b03a5e', '#ffd0d8');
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

/** Paints a union of discs as leafage: dark outline, three shade bands per clump, dithered turns, flecks. */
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
  for (let py = y0; py <= y1; py++) {
    let run = '';
    let rs = x0;
    for (let px = x0; px <= x1 + 1; px++) {
      let col = '';
      const i = px <= x1 ? discAt(discs, px, py) : -1;
      const d = i >= 0 ? discs[i] : undefined;
      if (d) {
        if (discAt(discs, px - 1, py) < 0 || discAt(discs, px + 1, py) < 0 || discAt(discs, px, py - 1) < 0 || discAt(discs, px, py + 1) < 0) col = p.out;
        else {
          const r = d[2];
          const ax = (px - (d[0] - r * 0.26)) / (r * 0.8);
          const ay = (py - (d[1] - r * 0.32)) / (r * 0.8);
          const m = ax * ax + ay * ay;
          const bx = (px - (d[0] - r * 0.4)) / (r * 0.45);
          const by = (py - (d[1] - r * 0.5)) / (r * 0.45);
          const l = bx * bx + by * by;
          const odd = ((px + py) & 1) === 0;
          const n = hash(px * 3 + seed, py * 5 + 1);
          col = l < 0.7 || (l < 1 && odd) ? p.light : m < 0.8 || (m < 1 && odd) ? p.mid : p.dark;
          // the underside of the whole mass is in its own shade
          if (under > 0 && (discAt(discs, px, py + under) < 0 || (odd && discAt(discs, px, py + under + 2) < 0))) col = p.dark;
          if (n > 0.93) col = col === p.dark ? p.mid : col === p.mid ? p.light : p.hi;
          else if (n < 0.06) col = col === p.light ? p.mid : col === p.mid ? p.dark : p.out;
        }
      }
      if (col !== run) {
        if (run) R(c, rs, py, px - rs, 1, run);
        run = col;
        rs = px;
      }
    }
  }
};

/** A lychee tree in fruit: a round, heavy crown of leaf clumps on a forked trunk. */
export const lycheeTree = (c: Ctx, x: number, y: number, s: number, scale = 1, fade = 0) => {
  x = Math.round(x);
  y = Math.round(y);
  const f = (col: string) => (fade > 0 ? mix(col, '#5f9388', fade) : col);
  const h = Math.round((27 + Math.round(hash(s, 1) * 6)) * scale);
  const bark = f('#2e1a10');
  const wood = f(PAL.wood);
  const woodDk = f(PAL.woodDark);
  const lean = hash(s, 2) > 0.5 ? 1 : -1;
  // trunk: a flared foot, a slight lean, then a Y fork whose limbs vanish into the crown
  const fork = Math.round(h * 0.5);
  for (let k = 0; k < fork; k++) {
    const tx = x + (k > fork * 0.5 ? lean : 0);
    R(c, tx - 3, y - k - 1, 7, 1, bark);
    R(c, tx - 2, y - k - 1, 5, 1, woodDk);
    R(c, tx - 2, y - k - 1, 2, 1, wood);
    if (k % 5 === 2) R(c, tx - 1 + (k % 2), y - k - 1, 2, 1, bark);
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
  // a short side twig
  for (let k = 0; k < 4; k++) R(c, fx0 + 5 + Math.round(rise * 0.4) + k * 2, y - fork - Math.round(rise * 0.7) - k, 2, 1, bark);
  const cy = y - h - Math.round(12 * scale);
  const discs: Disc[] = [
    [x, cy, 17 * scale],
    [x - 10 * scale, cy + 3 * scale, 13 * scale],
    [x + 10 * scale, cy + 3 * scale, 13 * scale],
  ];
  const N = 10;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + hash(s + 11, i) * 0.4;
    const low = Math.sin(a) > 0.3;
    discs.push([x + Math.cos(a) * 20 * scale, cy + Math.sin(a) * (low ? 11 : 14) * scale, (low ? 6 : 7 + hash(s + 13, i) * 3) * scale]);
  }
  discs.push([x - 5 * scale, cy - 5 * scale, 9 * scale], [x + 7 * scale, cy - 2 * scale, 8 * scale], [x - 2 * scale, cy + 6 * scale, 7 * scale]);
  const pal = fade > 0 ? fadeLeaf(fade) : LEAF;
  foliage(c, discs, s * 17, pal, 3);
  // fruit: drooping clusters hanging from the lower half of the clumps
  const red = f('#d43a2f');
  const hi = f('#ff9a7a');
  const deep = f('#8a1f1c');
  const inside = (px: number, py: number) => discAt(discs, px - 2, py - 2) >= 0 && discAt(discs, px + 4, py + 4) >= 0;
  const berry = (bx: number, by: number) => {
    R(c, bx - 1, by + 1, 4, 3, pal.out);
    R(c, bx, by, 3, 3, red);
    R(c, bx, by, 1, 1, hi);
    R(c, bx + 2, by + 2, 1, 1, deep);
  };
  const BUNCH = [[0, 0], [3, 1], [1, 3], [-2, 2], [2, 5]] as const;
  const bunches = Math.round(7 * scale);
  const placed: [number, number][] = [];
  let made = 0;
  for (let i = 0; made < bunches && i < 60; i++) {
    const bx = Math.round(x + (hash(s + 3, i) - 0.5) * 56 * scale);
    const by = Math.round(cy + (hash(s + 5, i) - 0.42) * 36 * scale);
    if (!inside(bx - 2, by) || !inside(bx + 3, by + 5)) continue;
    if (placed.some(([qx, qy]) => Math.abs(qx - bx) < 11 && Math.abs(qy - by) < 10)) continue;
    placed.push([bx, by]);
    const n = 3 + Math.floor(hash(s + 7, i) * 3);
    R(c, bx + 1, by - 2, 1, 2, pal.out); // the stalk
    for (let k = 0; k < n; k++) {
      const o = BUNCH[k];
      if (o) berry(bx + o[0], by + o[1]);
    }
    made++;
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
    R(c, cx - half, y + 3, half * 2, 1, RED_DEEP);
    R(c, cx - half - 2, y - 3, 5, 4, PAL.redDark); // bearing blocks at the ends
    R(c, cx + half - 3, y - 3, 5, 4, PAL.redDark);
    R(c, cx - half - 2, y - 3, 5, 1, PAL.red);
    R(c, cx + half - 3, y - 3, 5, 1, PAL.red);
    R(c, cx - half, y + 1, 2, 2, PAL.jade);
    R(c, cx + half - 2, y + 1, 2, 2, PAL.jade);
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
    R(c, mx - 2 - k * 2, yb - 16 + k * 2, 3, 3, PAL.red);
    R(c, mx - 1 + k * 2, yb - 16 + k * 2, 3, 3, PAL.redDark);
  }
  R(c, mx - 3, yb - 21, 6, 5, PAL.redDark);
  R(c, mx - 3, yb - 21, 6, 1, PAL.red);
  R(c, mx - 16, yb - 2, 5, 2, PAL.redDark);
  R(c, mx + 11, yb - 2, 5, 2, PAL.redDark);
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

/** Scenery behind the play space: never collides, no ink outline, always a tone quieter. */
export const bakeScenery = (v: RoomView, lights: Light[]): HTMLCanvasElement => {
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
  const soft = fadeLeaf(0.5, '#9cc87a'); // low growth that sits with the verge, never darker than it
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
  const plaster = '#dcc8b2';
  R(c, wx, wt, ww, wb - wt, plaster);
  plasterTex(c, wx, wt + 4, ww, wb - wt - 22, plaster, 15);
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
  for (let x = wx + phase - 24; x < wx + ww; x += 64) {
    if (x - 20 < wx) continue;
    // a sunk panel in every bay
    R(c, x - 20, wt + 34, 40, 1, '#c9b49c');
    R(c, x - 20, wt + 34, 1, 26, '#c9b49c');
    R(c, x + 19, wt + 34, 1, 26, '#ecdcc8');
    R(c, x - 20, wt + 60, 40, 1, '#ecdcc8');
  }
  R(c, wx, wb - 18, ww, 18, '#d6c4ac'); // dado: a pale band behind whoever walks the road
  R(c, wx, wb - 19, ww, 1, '#a8937a');
  dith(c, wx, wb - 18, ww, 1, '#c4b098');
  stoneWall(c, wx, wb - 6, ww, 6, '#b3a183', 61);
  R(c, wx, wb - 7, ww, 1, '#d9cbb0');
  // a gatehouse stands on the wall and breaks the long cap: column stubs, a bracket band, its roof
  const ghx = wx + Math.floor(ww * 0.42);
  const capTop = wt - 12;
  R(c, ghx, capTop - 22, 150, 22, '#cdb9a2');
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
  roofWith(c, ghx - 16, capTop - 22 - 15, 182, 14, QUIET_ROOF);
  tileBand(c, wx - 6, capTop, ww + 6, 10, QUIET_ROOF);
  R(c, wx - 8, wt - 14, 6, 14, PAL.tileDark); // the cap's end
  R(c, wx - 10, wt - 16, 5, 3, PAL.tileDark);
  R(c, wx, wt, ww, 4, PAL.red);
  R(c, wx, wt, ww, 1, PAL.redLight);
  R(c, wx, wt + 3, ww, 1, RED_DEEP);
  R(c, wx, wt + 4, ww, 3, SHADOW); // shadow of the eave on the plaster
  dith(c, wx, wt + 7, ww, 2, SHADOW);
  R(c, wx - 3, wt - 2, 6, wb - wt + 2, PAL.redDark); // end pier
  R(c, wx - 3, wt - 2, 2, wb - wt + 2, PAL.red);
  for (let x = wx + phase, k = 0; x < wx + ww - 4; x += 64, k++) {
    column(c, x, wt + 4, wb - wt - 4, 5);
    R(c, x + 5, wt + 10, 2, wb - wt - 16, SHADOW_SOFT);
    if (x + 50 < wx + ww) {
      const clear = !busy(x + 19) && !busy(x + 45);
      if (clear) {
        lantern(c, x + 17, wt + 13, null, 9);
        lantern(c, x + 43, wt + 13, null, 9);
        lights.push({ x: x + 34, y: wt + 20, r: 32, col: '255,150,60' });
        if (k % 2 === 1) banner(c, x + 30, wt + 5, k % 4 === 1 ? PAL.jade : '#c9902e', 18);
      }
    }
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

  // the orchard proper: uneven spacing, uneven size
  for (let x = 15, k = 0; x < gate - 2; x += 4 + Math.floor(hash(k, 71) * 3), k++) {
    const tx = Math.round(x * U + hash(x, 2) * 22);
    const sc = 0.88 + hash(x, 8) * 0.3;
    if (busy(tx)) hedge(c, tx - 16, tx + 16, gy - 4, 8, x, soft);
    else lycheeTree(c, tx, gy - 4 - Math.round(hash(x, 9) * 3), x, sc);
  }
  lycheeTree(c, 1.2 * U, gy - 4, 99, 0.94);
  for (let x = 20; x < roadW; x += 70 + hash(x, 3) * 50) if (!busy(x)) hedge(c, x, x + 22 + hash(x, 4) * 16, gy - 3, 7, x, soft);

  // the relay station where the horse waits: an open pavilion on a stone plinth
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
  // tie beam, bracket band, the great roof
  R(c, sx - 2, colTop - 1, sw + 4, 5, PAL.red);
  R(c, sx - 2, colTop - 1, sw + 4, 1, PAL.redLight);
  R(c, sx - 2, colTop + 3, sw + 4, 1, RED_DEEP);
  for (let i = 8; i < sw - 12; i += 34) {
    R(c, sx + i, colTop + 1, 10, 2, PAL.jade);
    R(c, sx + i + 10, colTop + 1, 1, 2, PAL.gold);
    R(c, sx + i + 11, colTop + 1, 7, 2, PAL.blue);
  }
  R(c, sx + 2, colTop + 4, sw - 4, 2, SHADOW);
  brackets(c, sx - 6, colTop - 11, sw + 12);
  R(c, sx - 6, colTop - 11, sw + 12, 2, 'rgba(10,8,20,0.3)'); // the eave's shadow on the bracket band
  roofWith(c, sx - 26, colTop - 42, sw + 52, 29, NEAR_ROOF);
  // the station's name board
  const bx = sx + sw / 2 - 12;
  R(c, bx - 1, colTop + 5, 26, 11, RED_DEEP);
  R(c, bx, colTop + 6, 24, 9, '#3a2416');
  R(c, bx, colTop + 6, 24, 1, PAL.goldDark);
  R(c, bx, colTop + 14, 24, 1, PAL.goldDark);
  R(c, bx, colTop + 6, 1, 9, PAL.goldDark);
  R(c, bx + 23, colTop + 6, 1, 9, PAL.goldDark);
  text(c, 'POST', bx + 5, colTop + 8, PAL.gold);
  lantern(c, sx - 18, colTop - 1, lights, 12, true);
  lantern(c, sx + sw + 11, colTop - 1, lights, 12, true);
  banner(c, sx + 12, colTop + 5, PAL.jade, 18);
  banner(c, sx + sw - 17, colTop + 5, PAL.blue, 18);
  // hitching rail with a looped rope
  const hx = sx + sw + 18;
  for (let i = 0; i < 3; i++) {
    R(c, hx + i * 15 - 1, gy - 14, 4, 14, '#2e1a10');
    R(c, hx + i * 15, gy - 13, 2, 13, PAL.wood);
    R(c, hx + i * 15 - 1, gy - 15, 4, 2, PAL.woodDark);
  }
  R(c, hx - 3, gy - 11, 38, 3, '#2e1a10');
  R(c, hx - 2, gy - 11, 36, 2, PAL.wood);
  R(c, hx - 2, gy - 11, 36, 1, '#96623a');
  for (const [dx, dy] of [[6, -8], [7, -6], [8, -5], [10, -5], [11, -6], [12, -8]] as const) R(c, hx + dx, gy + dy, 1, 2, '#d8c49a');

  /* --- the great hall, filling the screen behind the first court --- */
  const px0 = (gate + 1) * U;
  const hw = Math.min(v.W, hallEnd + 1) * U - px0;
  const pgy = groundY(gate + 4);
  if (hw > 0) {
    // drawn on its own sheet so that nothing of it can spill past the walls at either end
    const [hcv, hc] = canvasOf(hw, VH);
    hc.translate(-px0, 0);
    const OFF = 14; // room for the eave above the bracket tier
    const wallCol = '#dfcfb7';
    const LEDGE = pgy - 84;
    R(hc, px0, 0, hw, LEDGE, wallCol);
    plasterTex(hc, px0, 44 + OFF, hw, 40, wallCol, 5);
    plasterTex(hc, px0, 166 + OFF, hw, LEDGE - 168 - OFF, wallCol, 6);
    // the eave seen from below: tile ends, then rafters in shadow
    R(hc, px0, 0, hw, 4, PAL.tileDark);
    for (let i = 1; i < hw; i += 4) R(hc, px0 + i, 2, 2, 2, '#8f9aa6');
    R(hc, px0, 4, hw, 1, '#1f1a24');
    R(hc, px0, 5, hw, OFF - 5, '#4f2016');
    for (let i = 2; i < hw; i += 7) {
      R(hc, px0 + i, 6, 4, OFF - 8, '#8a3620');
      R(hc, px0 + i, 6, 4, 1, '#b24c2a');
      R(hc, px0 + i + 3, 6, 1, OFF - 8, '#662818');
    }
    R(hc, px0, OFF - 2, hw, 2, RED_DEEP);
    // under the eave: bracket sets in three tiers and struts between them
    R(hc, px0, OFF, hw, 30, '#cbb8a0');
    R(hc, px0, OFF, hw, 5, '#a3907a');
    dith(hc, px0, OFF + 5, hw, 3, '#a3907a');
    const BAY = 88;
    const bays = Math.max(1, Math.round(hw / BAY));
    const bay = hw / bays;
    const axis = (k: number) => Math.round(px0 + k * bay);
    for (let k = 0; k <= bays; k++) {
      dougong(hc, axis(k), OFF + 30);
      if (k < bays) strut(hc, Math.round((axis(k) + axis(k + 1)) / 2), OFF + 30);
    }
    R(hc, px0, OFF, hw, 3, 'rgba(10,8,20,0.28)'); // the eave's shadow falls across the top tier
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
      const lx = Math.round((a + b) / 2 - w / 2);
      lattice(hc, lx, 96 + OFF, w, 60, k % 2);
      lights.push({ x: (a + b) / 2, y: 126 + OFF, r: 46, col: '255,190,90' });
      // apron panels under the sill
      for (let i = a + 12; i + 18 < b - 6; i += 22) {
        R(hc, i, 170 + OFF, 18, 22, '#d6c4aa');
        R(hc, i, 170 + OFF, 18, 1, '#bfab90');
        R(hc, i, 170 + OFF, 1, 22, '#bfab90');
        R(hc, i + 17, 170 + OFF, 1, 22, '#efe2cc');
        R(hc, i, 191 + OFF, 18, 1, '#efe2cc');
      }
      // lanterns in a row, a pair of banners in the middle of every other bay
      const m = Math.round((a + b) / 2);
      const hang = k % 2 === 0 ? [a + 13, a + 29, b - 36, b - 20] : [a + 13, a + 29, m - 3, b - 36, b - 20];
      for (const x of hang) lantern(hc, x, 48 + OFF, null, 9, true);
      lights.push({ x: a + 24, y: 56 + OFF, r: 28, col: '255,150,60' }, { x: b - 24, y: 56 + OFF, r: 28, col: '255,150,60' });
      if (k % 2 === 0) {
        const cols = [PAL.jade, '#c9902e', PAL.blue, '#b84a6a'];
        banner(hc, m - 8, 41 + OFF, cols[k % 4] ?? PAL.jade, 24);
        banner(hc, m + 4, 41 + OFF, cols[(k + 1) % 4] ?? PAL.blue, 20);
      }
    }
    // stout columns, each under its own bracket cluster
    for (let k = 0; k <= bays; k++) {
      column(hc, axis(k) - 5, AR + 9, LEDGE - AR - 9, 10);
      R(hc, axis(k) + 5, AR + 16, 3, LEDGE - AR - 21, SHADOW_SOFT); // the column's shadow on the wall
    }
    // the stone podium the hall stands on: regular courses, a moulded lip, a band of sunk panels, a footing
    const pod = '#c8b596';
    const podJ = '#b3a082';
    const podL = '#d8c8aa';
    R(hc, px0, LEDGE, hw, pgy - LEDGE, pod);
    for (let y = LEDGE + 10, row = 0; y < pgy - 12; y += 12, row++) {
      R(hc, px0, y + 11, hw, 1, podJ);
      R(hc, px0, y + 12, hw, 1, podL);
      for (let x = px0 + (row % 2) * 14 + 5; x < px0 + hw; x += 28) {
        R(hc, x, y, 1, 11, podJ);
        if (hash(x, row + 400) > 0.72) R(hc, x, y + 9, 2, 2, podJ); // a chipped corner
        if (hash(x, row + 410) > 0.8) R(hc, x + 3, y + 11, 5, 1, '#8fa068'); // moss in a joint
      }
    }
    R(hc, px0, LEDGE - 1, hw, 2, '#efe3ca'); // the lip
    R(hc, px0, LEDGE + 1, hw, 3, '#d2c2a2');
    R(hc, px0, LEDGE + 4, hw, 1, '#8f7f66');
    R(hc, px0, LEDGE + 5, hw, 3, SHADOW);
    dith(hc, px0, LEDGE + 8, hw, 2, SHADOW);
    const PY = LEDGE + 26;
    R(hc, px0, PY - 3, hw, 1, podL);
    R(hc, px0, PY - 2, hw, 1, podJ);
    R(hc, px0, PY + 25, hw, 1, podJ);
    R(hc, px0, PY + 26, hw, 1, podL);
    R(hc, px0, PY - 1, hw, 26, '#c2af90');
    for (let x = px0 + 6; x + 38 < px0 + hw; x += 44) {
      R(hc, x, PY + 2, 38, 20, '#b8a586');
      R(hc, x, PY + 2, 38, 1, '#9c8a6e');
      R(hc, x, PY + 2, 1, 20, '#9c8a6e');
      R(hc, x + 37, PY + 2, 1, 20, podL);
      R(hc, x, PY + 21, 38, 1, podL);
      R(hc, x + 1, PY + 3, 36, 1, '#aa987a');
      // a carved lozenge with a boss, in low relief
      for (let k = 0; k < 5; k++) {
        R(hc, x + 19 - 2 - k * 2, PY + 7 + k, 2, 1, '#9c8a6e');
        R(hc, x + 19 + k * 2, PY + 7 + k, 2, 1, '#9c8a6e');
        R(hc, x + 19 - 2 - k * 2, PY + 16 - k, 2, 1, podL);
        R(hc, x + 19 + k * 2, PY + 16 - k, 2, 1, podL);
      }
      R(hc, x + 17, PY + 10, 4, 4, '#cdbb9c');
      R(hc, x + 17, PY + 13, 4, 1, '#9c8a6e');
      R(hc, x + 5, PY + 11, 4, 2, '#a6937a');
      R(hc, x + 29, PY + 11, 4, 2, '#a6937a');
    }
    R(hc, px0, pgy - 12, hw, 12, '#b5a283'); // footing course
    R(hc, px0, pgy - 13, hw, 1, '#dccdb0');
    R(hc, px0, pgy - 12, hw, 1, '#9c8a6e');
    for (let x = px0 + 7; x < px0 + hw; x += 26) R(hc, x, pgy - 11, 1, 11, '#9c8a6e');
    dith(hc, px0, pgy - 3, hw, 3, '#9c8a6e');
    for (let x = px0 + 3; x < px0 + hw; x += 9) if (hash(x, 420) > 0.6) R(hc, x, pgy - 2 - Math.floor(hash(x, 421) * 2), 3 + Math.floor(hash(x, 422) * 4), 1, '#7f9a5c');
    for (let k = 1; k < bays; k++) {
      if (k % 3 === 2) continue;
      const m = Math.round((axis(k) + axis(k + 1)) / 2);
      if (!busy(m - 18)) peonies(hc, m - 26, LEDGE - 1);
      if (!busy(m + 18)) peonies(hc, m + 10, LEDGE - 1);
    }
    // a gate in dusk silhouette before the hall, its lanterns lit
    const gx = px0 + 22;
    const gt = pgy - 82;
    const DUSK = SIL_ROOF.tile;
    const RIM = SIL_ROOF.light;
    for (const p of [gx, gx + 50]) {
      R(hc, p, gt, 6, 82, DUSK);
      R(hc, p, gt, 1, 82, RIM);
      R(hc, p + 5, gt, 1, 82, SIL_ROOF.dark);
      R(hc, p - 2, pgy - 6, 10, 6, SIL_ROOF.dark);
      R(hc, p - 1, pgy - 8, 8, 2, DUSK);
      R(hc, p - 1, pgy - 8, 8, 1, RIM);
      R(hc, p - 3, gt + 1, 12, 4, SIL_ROOF.dark); // bearing block under the roof
    }
    R(hc, gx - 9, gt + 6, 74, 5, DUSK);
    R(hc, gx - 9, gt + 6, 74, 1, RIM);
    R(hc, gx - 9, gt + 10, 74, 1, SIL_ROOF.dark);
    R(hc, gx - 4, gt + 16, 64, 3, DUSK);
    R(hc, gx - 4, gt + 16, 64, 1, RIM);
    for (const i of [14, 26, 38]) R(hc, gx + i, gt + 11, 4, 5, SIL_ROOF.dark);
    roofWith(hc, gx - 16, gt - 9, 88, 10, SIL_ROOF);
    for (const dx of [11, 25, 39]) lantern(hc, gx + dx, gt + 25, null, 6);
    lights.push({ x: gx + 28, y: gt + 31, r: 26, col: '255,150,60' });
    c.drawImage(hcv, px0, 0);
  }

  /* --- the open court beyond the hall: mist, a far hall, a marble balustrade --- */
  const cx0 = Math.min(v.W, hallEnd + 1) * U;
  const cx1 = Math.min(v.W, lastWall + 1) * U;
  const cw = cx1 - cx0;
  if (cw > 0) {
    // a hall in the mist
    const mh = cx0 + 22;
    R(c, mh + 34, 174, 110, 20, '#d8cab8');
    for (let i = 0; i < 110; i += 18) R(c, mh + 36 + i, 176, 3, 18, '#c49a86');
    R(c, mh + 34, 174, 110, 3, '#b98f7c');
    roofWith(c, mh + 20, 152, 138, 17, MIST_ROOF);
    R(c, mh + 10, 222, 158, 34, '#d8cab8');
    R(c, mh + 10, 222, 158, 3, '#b98f7c');
    for (let i = 0; i < 158; i += 20) {
      R(c, mh + 12 + i, 225, 3, 31, '#c49a86');
      if (i + 20 < 158) R(c, mh + 19 + i, 232, 10, 14, '#c2b4a4');
    }
    roofWith(c, mh - 8, 196, 194, 21, MIST_ROOF);
    // tree tops and a garden kiosk showing over the far wall
    const mist = fadeLeaf(0.62, '#b3b5a4');
    hedge(c, mh + 204, cx1, 266, 24, 7, mist);
    const kx = cx0 + Math.floor(cw * 0.7);
    R(c, kx + 12, 238, 76, 16, '#d8cab8');
    for (let i = 0; i < 76; i += 24) R(c, kx + 13 + i, 238, 3, 16, '#c49a86');
    R(c, kx + 12, 238, 76, 2, '#b98f7c');
    roofWith(c, kx, 222, 100, 13, MIST_ROOF);
    // the court's far wall under a tiled cap
    R(c, cx0, 262, cw, 44, '#d6c8b5');
    plasterTex(c, cx0, 266, cw, 24, '#d6c8b5', 33);
    R(c, cx0, 262, cw, 2, '#b98f7c');
    R(c, cx0, 264, cw, 2, SHADOW_SOFT);
    for (let x = cx0 + 20; x < cx1; x += 58) {
      R(c, x, 264, 3, 40, '#c49a86');
      R(c, x, 264, 1, 40, '#d2ab98');
    }
    tileBand(c, cx0, 252, cw, 8, MIST_ROOF);
    // marble balustrade on a plinth, a tone into the mist
    const mb = '#e6dccb';
    const mbL = '#f3ebdd';
    const mbS = '#bfb39f';
    stoneWall(c, cx0, pgy - 14, cw, 14, '#d2c6b2', 81);
    R(c, cx0, pgy - 15, cw, 2, mbL);
    R(c, cx0, pgy - 13, cw, 1, mbS);
    R(c, cx0, pgy - 31, cw, 3, mb); // handrail
    R(c, cx0, pgy - 31, cw, 1, mbL);
    R(c, cx0, pgy - 28, cw, 1, mbS);
    R(c, cx0, pgy - 26, cw, 9, mb); // carved panels
    R(c, cx0, pgy - 17, cw, 2, '#d8cdba');
    for (let x = cx0 + 6; x < cx1 - 6; x += 34) {
      for (const dx of [8, 20]) {
        R(c, x + dx, pgy - 24, 8, 5, mbS); // cloud-shaped piercings
        R(c, x + dx + 1, pgy - 25, 6, 1, mbS);
        R(c, x + dx + 2, pgy - 23, 4, 2, '#d6c8b5');
      }
      R(c, x - 1, pgy - 36, 7, 21, mb); // post
      R(c, x - 1, pgy - 36, 2, 21, mbL);
      R(c, x + 5, pgy - 36, 1, 21, mbS);
      R(c, x - 2, pgy - 38, 9, 2, mbL);
      R(c, x - 2, pgy - 36, 9, 1, mbS);
      R(c, x, pgy - 42, 5, 4, mb); // lotus-bud finial
      R(c, x + 1, pgy - 44, 3, 2, mbL);
      R(c, x + 4, pgy - 42, 1, 4, mbS);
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
      for (let X = L - 8; X < Rt; X++) {
        const d = X - (L - 8);
        const top = d >= 52 ? 0 : Math.round(Y - 1 - (Y - 1) * Math.pow(d / 52, 1.8));
        R(c, X, top, 1, Y - top, q.tile);
        const m = X & 3;
        if (m === 2) R(c, X, top + 1, 1, Y - top - 1, q.light);
        else if (m === 3) R(c, X, top + 1, 1, Y - top - 1, q.dark);
        for (let r = Y - 4; r > top; r -= 5) R(c, X, r, 1, 1, 'rgba(10,8,20,0.26)');
        R(c, X, top, 1, 1, q.out);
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
      R(c, L + 2, Y + 16, Rt - L - 2, 12, '#b9a58d');
      brackets(c, L + 2, Y + 17, Rt - L - 2);
      R(c, L + 2, Y + 16, Rt - L - 2, 4, 'rgba(10,8,20,0.3)');
      R(c, L + 2, Y + 27, Rt - L - 2, 2, SHADOW);
      dith(c, L + 2, Y + 29, Rt - L - 2, 2, SHADOW);
      R(c, L, Y + 22, 3, 6, PAL.redDark); // the beam's carved end
      R(c, L - 2, Y + 24, 3, 3, PAL.redDark);
      x = x1;
    }
  }

  /* --- the inner room past the last wall: dim and warm, so the open door still blazes --- */
  const ix0 = (lastWall + 1) * U;
  if (lastWall + 1 < v.W) {
    const iw = v.W * U - ix0;
    const wallD = '#57424e';
    const wallD2 = '#4a3846';
    const lacq = '#7a2a22';
    const lacqL = '#9a3a2a';
    const lacqD = '#521a1a';
    R(c, ix0, 0, iw, pgy, wallD);
    R(c, ix0, 0, iw, 60, wallD2);
    dith(c, ix0, 60, iw, 3, wallD2);
    for (let x = ix0 + 9; x < ix0 + iw; x += 17) R(c, x, 70, 1, 20 + hash(x, 500) * 60, '#4f3c4a'); // old stains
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
    // rails across the wall, a dado below
    R(c, ix0, 170, iw, 4, lacq);
    R(c, ix0, 170, iw, 1, lacqL);
    R(c, ix0, 173, iw, 1, lacqD);
    R(c, ix0, 174, iw, 2, 'rgba(20,10,30,0.25)');
    R(c, ix0, pgy - 40, iw, 40, '#4c3a48');
    R(c, ix0, pgy - 41, iw, 1, '#75606a');
    R(c, ix0, pgy - 40, iw, 1, '#3a2a3a');
    for (let x = ix0 + 34; x + 20 < ix0 + iw; x += 24) {
      R(c, x, pgy - 34, 20, 24, '#453442');
      R(c, x, pgy - 34, 20, 1, '#3a2a3a');
      R(c, x + 19, pgy - 34, 1, 24, '#5c4856');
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
      R(c, x - 1, pgy - 5, 9, 2, '#8a7c84');
      R(c, x - 2, pgy - 3, 11, 3, '#75686f');
      R(c, x - 2, pgy - 3, 11, 1, '#9a8c92');
    }
    // two hanging lanterns
    lantern(c, ix0 + 12, 186, lights, 12);
    lantern(c, ix0 + 52, 186, lights, 12);
    // the floor line: a skirting and a stone threshold step toward the door
    R(c, ix0, pgy - 4, iw, 4, '#6f626a');
    R(c, ix0, pgy - 4, iw, 1, '#94868c');
    R(c, ix0 + 30, pgy - 6, iw - 30, 6, '#8a7c80');
    R(c, ix0 + 30, pgy - 6, iw - 30, 1, '#c8b08a');
    R(c, ix0 + 30, pgy - 6, 1, 6, '#5a4c56');
    // the door's light on wall and floor beside it
    dith(c, ix0 + 31, pgy - 60, 3, 54, 'rgba(255,200,120,0.35)');
  }

  // doorways in the tall walls: the thickness of the wall shades what shows through
  for (const x of [gate, ...walls]) for (let y = 0; y < v.H; y++) if (v.isDoor(v.at(x, y))) R(c, x * U, y * U, U, U, 'rgba(30,18,40,0.38)');

  // sunk pools: the stone lining of the pit behind the water
  for (let x = gate + 1; x < v.W; x++) {
    for (let y = v.H - 2; y < v.H; y++) {
      const ch = v.at(x, y);
      if (ch === '#' || ch === '^') continue;
      stoneWall(c, x * U, y * U, U, U, '#9c8d74', 91 + x, false);
      R(c, x * U, y * U, U, 3, SHADOW);
    }
  }
  return cv;
};

/** Everything the courier can touch. Re-baked when a door or a bridge changes. Crisp, outlined in ink. */
export const bakeTiles = (v: RoomView): HTMLCanvasElement => {
  const [cv, c] = canvasOf(v.W * U, VH);
  let gate = v.W;
  for (let x = 0; x < v.W; x++) for (let y = 0; y < v.H; y++) if (v.at(x, y) === 'A' && x < gate) gate = x;
  const sol = (x: number, y: number) => v.at(x, y) === '#';
  const wet = (x: number, y: number) => v.at(x, y) === '^';

  const earth = (x: number, y: number, top: boolean) => {
    const X = x * U;
    const Y = y * U;
    const base = top ? PAL.earth : '#b08352';
    R(c, X, Y, U, U, base);
    // rammed in layers: faint broken strata
    for (const sy of [6, 11]) for (let i = 0; i < 4; i++) if (hash(x * 4 + i, y * 9 + sy) > 0.35) R(c, X + i * 4, Y + sy + (hash(x + i, sy) > 0.7 ? 1 : 0), 4, 1, mix(base, PAL.earthDark, 0.4));
    for (let i = 0; i < 3; i++) R(c, X + hash(x * 9 + i, y) * 14, Y + 5 + hash(x, y * 7 + i) * 9, 2, 1, mix(base, PAL.earthLight, 0.6));
    // pebbles pressed into the earth
    for (let i = 0; i < 2; i++) {
      if (hash(x * 5 + i, y + 60) < 0.45) continue;
      const pxx = Math.floor(X + 1 + hash(x * 3 + i, y + 61) * 11);
      const pyy = Math.floor(Y + 6 + hash(x * 3 + i, y + 62) * 7);
      R(c, pxx, pyy, 3, 2, PAL.stoneShade);
      R(c, pxx, pyy, 2, 1, PAL.stoneLight);
      R(c, pxx, pyy + 2, 3, 1, PAL.earthDark);
    }
    if (top) {
      R(c, X, Y, U, 1, '#5a3c22');
      R(c, X, Y + 1, U, 2, PAL.earthLight);
      for (let i = 0; i < U; i += 2) if (hash(X + i, 70) > 0.6) R(c, X + i, Y + 1, 2, 1, '#ecc892');
      dith(c, X, Y + 3, U, 1, PAL.earthLight);
      // the trodden middle of the road is paler; two cart ruts run along it
      for (let i = 0; i < U; i += 4) if (hash(X + i, 82) > 0.3) R(c, X + i, Y + 7 + (hash(X + i, 83) > 0.5 ? 1 : 0), 4, 2, '#cb9d68');
      if (hash(x, 77) > 0.15) R(c, X, Y + 5, U, 1, '#a57645');
      else R(c, X + 3, Y + 5, 6, 1, '#a57645');
      if (hash(x, 77) > 0.15) R(c, X + 2, Y + 6, 5, 1, '#d6aa72');
      if (hash(x, 80) > 0.25) R(c, X + hash(x, 81) * 4, Y + 11, 10 + hash(x, 84) * 6, 1, '#a57645');
      if (hash(x, 85) > 0.6) R(c, X + 4, Y + 12, 6, 1, '#d6aa72');
      // grass creeping in from the verge
      if (hash(x, 31) > 0.4 && !sol(x, y - 1)) {
        const tx = Math.floor(X + hash(x, 4) * 11);
        R(c, tx, Y - 2, 1, 3, PAL.leaf);
        R(c, tx + 1, Y - 4, 1, 5, '#6fa35f');
        R(c, tx + 2, Y - 1, 1, 2, PAL.leafDark);
        if (hash(x, 32) > 0.6) R(c, tx + 3, Y - 3, 1, 4, PAL.leaf);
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
        R(c, side < 0 ? X + 1 : X + U - 4, Y + 3, 3, U - 3, '#6e4a2c');
        dith(c, side < 0 ? X + 4 : X + U - 6, Y + 3, 2, U - 3, '#6e4a2c');
        R(c, side < 0 ? X + 1 : X + U - 6, Y + 6, 5, 4, PAL.stoneShade);
        R(c, side < 0 ? X + 1 : X + U - 6, Y + 6, 4, 1, PAL.stoneLight);
        R(c, side < 0 ? X + 1 : X + U - 5, Y + 12, 4, 3, PAL.stoneDark);
        const gx = side < 0 ? X - 3 : X + U - 7;
        R(c, gx, Y - 1, 10, 3, '#538f4e');
        R(c, gx + 1, Y - 2, 8, 2, '#6aa65a');
        R(c, gx + 2, Y - 3, 5, 1, '#93c672');
        for (const [dx, hh] of [[0, 4], [2, 6], [5, 5], [7, 7], [9, 4]] as const) {
          const bx = side < 0 ? gx + 9 - dx : gx + dx;
          R(c, bx, Y - 2 - (hh >> 1), 1, hh >> 1, '#7fb568'); // blades standing
          if ((side < 0 && dx > 5) || (side > 0 && dx > 5)) R(c, bx, Y + 1, 1, hh - 2, '#3f7a4a'); // blades hanging over the water
        }
        R(c, side < 0 ? X - 3 : X + U + 2, Y + 1, 1, 3, '#538f4e');
      }
    }
  };

  const paving = (x: number, y: number, top: boolean) => {
    const X = x * U;
    const Y = y * U;
    if (top) {
      // a dressed slab course over brick
      const tone = hash(x, 50);
      R(c, X, Y, U, U, tone > 0.75 ? '#d4c7a8' : tone < 0.2 ? '#c4b594' : PAL.stone);
      R(c, X, Y, U, 1, '#4f4438');
      R(c, X, Y + 1, U, 2, PAL.stoneLight);
      dith(c, X, Y + 3, U, 1, PAL.stoneLight);
      if (x % 2 === 0) {
        R(c, X, Y + 1, 1, 8, PAL.stoneShade);
        R(c, X + 1, Y + 1, 1, 2, '#f3ead2');
      }
      if (hash(x, 51) > 0.7) for (let k = 0; k < 4; k++) R(c, X + 5 + k, Y + 3 + k, 1, 1, PAL.stoneShade); // crack
      if (hash(x, 52) > 0.8) R(c, X + 9, Y + 6, 3, 1, PAL.stoneShade);
      R(c, X, Y + 8, U, 1, PAL.stoneShade);
      R(c, X, Y + 9, U, 1, PAL.stoneDark);
      R(c, X, Y + 10, U, 6, '#b3a384');
      R(c, X, Y + 10, U, 1, '#9a8a6e'); // the slab's shadow
      R(c, X + ((x % 2) * 8 + 3), Y + 11, 1, 5, '#8f7f66');
      if (v.at(x, y - 1) === 'u') {
        // a bronze grate over the steam vent
        R(c, X, Y + 1, U, 4, '#4a3f36');
        R(c, X, Y + 1, U, 1, '#8a6a3a');
        for (let i = 1; i < U; i += 3) R(c, X + i, Y + 2, 2, 2, INK);
        R(c, X, Y + 5, U, 1, '#2e2620');
      }
    } else {
      R(c, X, Y, U, U, '#a39375');
      for (const [yy, off] of [[0, 0], [8, 8]] as const) {
        R(c, X, Y + yy, U, 1, '#857660');
        R(c, X + ((off + (x % 2) * 4) % 16), Y + yy + 1, 1, 7, '#857660');
        if (hash(x, yy + 53) > 0.6) R(c, X + 2 + hash(x, yy + 54) * 8, Y + yy + 2, 5, 1, '#b3a384');
        if (hash(x, yy + 55) > 0.55) {
          const mx = X + hash(x, yy + 56) * 11;
          R(c, mx, Y + yy, 4, 1, '#6f8a4f');
          R(c, mx + 1, Y + yy + 1, 2, 1, '#557040');
        }
      }
      dith(c, X, Y + 12, U, 4, '#857660');
    }
    for (const side of [-1, 1]) {
      if (sol(x + side, y)) continue;
      R(c, side < 0 ? X + 1 : X + U - 3, Y + 1, 2, U - 1, top ? PAL.stoneShade : '#857660');
      R(c, side < 0 ? X : X + U - 1, Y, 1, U, INK);
    }
  };

  const stele = (X: number, Y: number) => {
    // a carved way-stone: round-headed tablet on a wider foot
    R(c, X + 5, Y, 6, 1, INK);
    R(c, X + 3, Y + 1, 10, 1, INK);
    R(c, X + 2, Y + 2, 12, 11, INK);
    R(c, X, Y + 12, 16, 4, INK);
    R(c, X + 5, Y + 1, 6, 1, PAL.stoneLight);
    R(c, X + 4, Y + 2, 8, 1, PAL.stone);
    R(c, X + 3, Y + 3, 10, 10, PAL.stone);
    R(c, X + 3, Y + 3, 2, 10, PAL.stoneLight);
    R(c, X + 4, Y + 2, 2, 1, PAL.stoneLight);
    R(c, X + 11, Y + 3, 2, 10, PAL.stoneShade);
    dith(c, X + 10, Y + 3, 1, 10, PAL.stoneShade);
    R(c, X + 1, Y + 13, 14, 3, PAL.stone);
    R(c, X + 1, Y + 13, 14, 1, PAL.stoneLight);
    R(c, X + 12, Y + 14, 3, 2, PAL.stoneShade);
    // three worn characters
    for (const dy of [4, 7, 10]) {
      R(c, X + 6, Y + dy, 4, 1, PAL.stoneDark);
      R(c, X + 7, Y + dy, 1, 2, PAL.stoneDark);
      R(c, X + 6 + ((dy >> 1) & 1) * 3, Y + dy + 1, 1, 1, PAL.stoneDark);
    }
    R(c, X + 3, Y + 9, 1, 2, INK); // a chip
    R(c, X + 2, Y + 13, 3, 1, '#6f8a4f'); // moss at the foot
    R(c, X + 1, Y + 14, 2, 1, '#557040');
    R(c, X + 11, Y + 12, 2, 1, '#6f8a4f');
  };

  const tallWall = (x: number, y: number) => {
    const X = x * U;
    const Y = y * U;
    let bw = y;
    while (sol(x, bw + 1)) bw++;
    const fromFoot = bw - y;
    // a palace wall seen end-on: a white plaster panel in a vermilion frame
    R(c, X, Y, U, U, PAL.wall);
    R(c, X + 3, Y, 2, U, PAL.wallShade); // the frame's shadow on the panel
    R(c, X + 11, Y, 2, U, '#fbf5e8');
    // rain stains and hairline cracks
    if (hash(x, y + 20) > 0.4) R(c, X + 6 + hash(x, y) * 4, Y + hash(x, y + 21) * 6, 1, 5 + hash(x, y + 22) * 8, '#e2d6c2');
    if (hash(x, y + 23) > 0.6) R(c, X + 5 + hash(x, y + 24) * 5, Y + 4 + hash(x, y + 25) * 8, 2, 1, '#dccfb8');
    if (hash(x, y + 26) > 0.8) for (let k = 0; k < 4; k++) R(c, X + 8 - k, Y + 5 + k * 2, 1, 2, '#cfc0a8');
    R(c, X + 1, Y, 2, U, PAL.red);
    R(c, X + 1, Y, 1, U, PAL.redLight);
    R(c, X + 13, Y, 2, U, PAL.red);
    R(c, X + 14, Y, 1, U, PAL.redDark);
    if (fromFoot % 5 === 4 && y > 1) {
      // a cross rail closes one long panel and opens the next
      R(c, X + 1, Y + 5, 14, 6, PAL.red);
      R(c, X + 1, Y + 5, 14, 1, PAL.redLight);
      R(c, X + 1, Y + 10, 14, 1, RED_DEEP);
      R(c, X + 3, Y + 11, 10, 2, PAL.wallShade);
      R(c, X + 6, Y + 7, 4, 2, PAL.gold);
      R(c, X + 7, Y + 7, 2, 2, PAL.jade);
    } else if (fromFoot % 5 === 3 && y > 1) R(c, X + 3, Y + 14, 10, 2, '#e6dac6'); // the panel's foot
    R(c, X, Y, 1, U, INK);
    R(c, X + 15, Y, 1, U, INK);
    if (y === 0) {
      // the wall's own roof: a tiled cap that overhangs both faces
      R(c, X + 1, Y + 12, 14, 4, PAL.redDark);
      roofWith(c, X - 15, Y + 4, 46, 10, NEAR_ROOF);
    }
    if (y === 1) {
      // one bracket set carries the cap
      const tier = (half: number, yy: number) => {
        R(c, X + 8 - half - 1, Y + yy - 1, half * 2 + 2, 5, INK);
        R(c, X + 8 - half, Y + yy, half * 2, 3, PAL.red);
        R(c, X + 8 - half, Y + yy, half * 2, 1, PAL.redLight);
        R(c, X + 8 - half, Y + yy + 2, half * 2, 1, PAL.redDark);
        R(c, X + 8 - half, Y + yy + 1, 2, 1, PAL.jade);
        R(c, X + 6 + half, Y + yy + 1, 2, 1, PAL.jade);
      };
      R(c, X - 13, Y, U + 26, 2, 'rgba(10,8,20,0.3)');
      tier(19, 1);
      tier(14, 5);
      tier(10, 9);
      R(c, X + 1, Y + 13, 14, 2, PAL.goldDark);
      R(c, X + 1, Y + 13, 14, 1, PAL.gold);
      R(c, X + 1, Y + 15, 14, 1, RED_DEEP);
      R(c, X + 7, Y + 2, 2, 9, PAL.gold);
    }
    if (!sol(x, y + 1)) {
      // over the doorway: a tiled hood on a gilt lintel
      roofWith(c, X - 12, Y + 3, 40, 7, NEAR_ROOF, false);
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
    // a lacquered block hung from the eave on cords
    R(c, X, Y, U, U, PAL.red);
    R(c, X + 1, Y, 3, U, PAL.redLight);
    dith(c, X + 4, Y, 1, U, PAL.redLight);
    R(c, X + 11, Y, 4, U, PAL.redDark);
    dith(c, X + 10, Y, 1, U, PAL.redDark);
    R(c, X + 5, Y + 2, 1, U - 4, '#d8452a'); // sheen
    R(c, X, Y, 1, U, INK);
    R(c, X + 15, Y, 1, U, INK);
    if (!top && !bottom) {
      R(c, X + 1, Y + 5, 14, 1, PAL.gold);
      R(c, X + 1, Y + 6, 14, 4, PAL.jade);
      R(c, X + 1, Y + 6, 14, 1, '#58bcab');
      R(c, X + 1, Y + 10, 14, 1, PAL.gold);
      R(c, X + 6, Y + 7, 4, 2, PAL.gold);
      R(c, X + 7, Y + 7, 2, 2, PAL.blue);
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
    // a great eave seen from the side: tile above, tile ends, a painted beam below
    R(c, X, Y, U, 10, PAL.tile);
    R(c, X, Y, U, 1, INK);
    R(c, X, Y + 1, U, 1, '#74808c');
    for (let i = 1; i < U; i += 4) {
      R(c, X + i, Y + 2, 1, 7, PAL.tileLight);
      R(c, X + i + 1, Y + 2, 1, 7, PAL.tileDark);
    }
    R(c, X, Y + 5, U, 1, 'rgba(10,8,20,0.3)');
    R(c, X, Y + 9, U, 2, PAL.tileDark);
    for (let i = 0; i < U; i += 4) R(c, X + i + 1, Y + 10, 2, 1, '#8f9aa6');
    R(c, X, Y + 11, U, 1, RED_DEEP);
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
      // the eave's tip lifts
      for (let k = 0; k < 3; k++) {
        const tx = side < 0 ? X - 4 - k * 3 : X + U + k * 3;
        R(c, tx, Y + 6 - k * 2, 4, 4, INK);
        R(c, tx + (side < 0 ? 1 : 0), Y + 7 - k * 2, 3, 2, PAL.tileDark);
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
    const white = '#f1ebe0';
    const hi = '#fffaf0';
    const sh = '#d3cabd';
    const dk = '#a59b8c';
    R(c, X, Y, U, U, white);
    // a vein wandering across the block
    if (hash(x, y + 9) > 0.35) {
      let vx = X + Math.floor(hash(x * 7, y) * 6);
      let vy = Y + 3 + Math.floor(hash(x, y * 7) * 8);
      const dir = hash(x, y + 3) > 0.5 ? 1 : -1;
      for (let k = 0; k < 5 && vx < X + U - 2; k++) {
        const len = 2 + Math.floor(hash(x + k, y + 4) * 3);
        R(c, vx, vy, len, 1, '#dbd3c7');
        vx += len;
        vy += dir;
      }
      R(c, vx - 4, vy - dir * 3, 1, 2, '#e3dcd0');
    }
    const band = depth === 2 || (depth === 1 && foot);
    if (band) {
      // the carved band: cloud scrolls in low relief inside a sunk panel
      R(c, X, Y, U, 1, sh);
      R(c, X, Y + 1, U, 1, dk);
      R(c, X, Y + 2, U, 12, '#e3dbcd');
      R(c, X, Y + 2, U, 1, sh);
      R(c, X, Y + 14, U, 1, hi);
      R(c, X, Y + 15, U, 1, sh);
      SCROLL.forEach((row, j) => {
        for (let i = 0; i < U; i++) if (row[i] === 'X') R(c, X + i, Y + 5 + j, 1, 1, hi);
      });
      SCROLL.forEach((row, j) => {
        for (let i = 0; i < U; i++) if (row[i] === 'X') R(c, X + i, Y + 4 + j, 1, 1, dk);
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
      if ((x + y) % 2 === 0) R(c, X + 8, Y, 1, 15, '#e6dfd3');
    }
    if (left) {
      R(c, X + 1, Y, 2, U, hi);
      R(c, X, Y, 1, U, INK);
    }
    if (right) {
      R(c, X + 12, Y, 3, U, sh);
      dith(c, X + 11, Y, 1, U, sh);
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
      R(c, X, Y + 8, U, 2, SHADOW_SOFT);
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
      R(c, X - e1l, Y + 11, U + e1l + e1r, 1, sh);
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
    for (const px of [X + 1, X + 11]) {
      R(c, px, y0, 4, Y + U - y0, INK);
      R(c, px + 1, y0 + (head ? 1 : 0), 2, Y + U - y0 - (head ? 1 : 0), PAL.wood);
      R(c, px + 1, y0 + (head ? 1 : 0), 1, Y + U - y0 - (head ? 1 : 0), '#a06a3c');
      R(c, px + 2, Y + 2 + Math.floor(hash(x + px, y) * 4), 1, 4, PAL.woodDark); // grain
      if (hash(x, y + px) > 0.5) R(c, px + 1, Y + 10, 1, 3, '#b98250');
    }
    for (const dy of [1, 5, 9, 13]) {
      R(c, X + 5, Y + dy, 6, 3, INK);
      R(c, X + 5, Y + dy, 6, 1, '#b07a48');
      R(c, X + 5, Y + dy + 1, 6, 1, PAL.wood);
    }
  };

  const door = (x: number, y: number, ch: string) => {
    const X = x * U;
    const Y = y * U;
    let t = y;
    while (v.at(x, t - 1) === ch) t--;
    let b = y;
    while (v.at(x, b + 1) === ch) b++;
    // a pair of studded leaves, seen closed: deep red field, gilt studs in a grid, a seam, ring knockers
    const field = '#a82a16';
    R(c, X, Y, U, U, field);
    R(c, X + 1, Y, 1, U, PAL.redDark); // jambs
    R(c, X + 14, Y, 1, U, RED_DEEP);
    R(c, X + 2, Y, 1, U, '#c8401f'); // each leaf has a lit edge and a shaded one
    R(c, X + 9, Y, 1, U, '#c8401f');
    R(c, X + 6, Y, 1, U, PAL.redDark);
    R(c, X + 13, Y, 1, U, PAL.redDark);
    R(c, X + 7, Y, 1, U, INK); // the seam between the leaves
    R(c, X + 8, Y, 1, U, RED_DEEP);
    for (const dy of [1, 5, 9, 13]) {
      for (const dx of [3, 5, 10, 12]) {
        R(c, X + dx, Y + dy, 1, 1, PAL.gold);
        R(c, X + dx, Y + dy + 1, 1, 1, '#6a1a10');
      }
    }
    R(c, X, Y, 1, U, INK);
    R(c, X + 15, Y, 1, U, INK);
    if (y === t) {
      R(c, X, Y, U, 1, INK);
      R(c, X + 1, Y + 1, 14, 1, PAL.goldDark);
      R(c, X + 1, Y + 2, 14, 1, 'rgba(10,8,20,0.35)'); // the hood's shadow
      R(c, X + 1, Y + 3, 14, 1, 'rgba(10,8,20,0.18)');
    }
    if (y === Math.floor((t + b + 1) / 2)) {
      // ring knockers on round plates
      for (const dx of [3, 10]) {
        R(c, X + dx - 1, Y, 5, 7, field);
        R(c, X + dx, Y, 3, 3, PAL.goldDark);
        R(c, X + dx + 1, Y, 1, 1, PAL.gold);
        R(c, X + dx, Y + 3, 3, 3, PAL.gold);
        R(c, X + dx + 1, Y + 3, 1, 2, field);
        R(c, X + dx, Y + 6, 3, 1, '#6a1a10');
      }
    }
    if (y === b) {
      // a gilt kick-plate over a stone threshold
      R(c, X + 1, Y + 10, 14, 1, PAL.goldDark);
      R(c, X + 1, Y + 11, 14, 1, PAL.redDark);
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
    // handrail
    R(c, X, Y - 11, U, 1, INK);
    R(c, X, Y - 10, U, 2, PAL.red);
    R(c, X, Y - 10, U, 1, PAL.redLight);
    R(c, X, Y - 8, U, 1, RED_DEEP);
    R(c, X, Y - 4, U, 1, PAL.redDark);
    for (let i = 2; i < U; i += 4) R(c, X + i, Y - 7, 1, 7, PAL.redDark);
    if (x % 3 === 0 || left || right) {
      const px = left ? X : right ? X + U - 5 : X + 6;
      R(c, px, Y - 14, 5, 14, INK);
      R(c, px + 1, Y - 13, 3, 13, PAL.red);
      R(c, px + 1, Y - 13, 1, 13, PAL.redLight);
      R(c, px + 3, Y - 13, 1, 13, PAL.redDark);
      R(c, px + 1, Y - 16, 3, 2, INK);
      R(c, px + 1, Y - 16, 3, 1, PAL.gold);
      R(c, px + 2, Y - 17, 1, 1, PAL.gold);
      R(c, px + 1, Y - 15, 3, 1, PAL.goldDark);
      R(c, px + 1, Y + 7, 3, 9, INK); // a leg into the water
      R(c, px + 2, Y + 7, 1, 9, RED_DEEP);
    }
    // plank deck
    R(c, X, Y, U, 7, INK);
    R(c, X, Y + 1, U, 1, '#f08a50');
    R(c, X, Y + 2, U, 3, PAL.red);
    R(c, X, Y + 5, U, 1, PAL.redDark);
    for (let i = 3; i < U; i += 4) R(c, X + i, Y + 1, 1, 4, PAL.redDark);
    R(c, X, Y + 7, U, 2, SHADOW);
    if (left) R(c, X, Y, 1, 7, INK);
    if (right) R(c, X + U - 1, Y, 1, 7, INK);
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
    for (let i = -2; i < 47; i += 3) R(c, x0 + i, y0 - 6, 1, 4, PAL.tileLight);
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

/** Water, steam and wind: the parts of the room that move. */
export const paintWater = (c: Ctx, v: RoomView, camPx: number, t: number, sx: number, sy: number) => {
  const x0 = Math.floor(camPx / U) - 1;
  for (let x = x0; x < x0 + 43; x++) {
    for (let y = 0; y < v.H; y++) {
      if (v.at(x, y) !== '^') continue;
      const X = x * U - camPx + sx;
      const Y = y * U + sy;
      const hot = x > 80;
      // the teal of the far hills, three bands from bright shallows to a dark bed
      const upper = hot ? '#a4ecd8' : '#84dcc6';
      const body = hot ? '#72d4c2' : '#56bfb0';
      const low = hot ? '#52b4a8' : '#3f9f98';
      const deep = hot ? '#3f958e' : '#2f8082';
      const foam = '#f4fff6';
      if (v.at(x, y - 1) !== '^') {
        const wob = Math.round(Math.sin(t * 2.2 + x * 0.9) * 1.2);
        R(c, X, Y, U, U, body);
        R(c, X, Y, U, 6, upper);
        for (let i = x & 1; i < U; i += 2) R(c, X + i, Y + 6, 1, 1, upper);
        R(c, X, Y + 12, U, 4, low);
        for (let i = (x + 1) & 1; i < U; i += 2) R(c, X + i, Y + 11, 1, 1, low);
        R(c, X, Y, U, 1 + wob, body);
        R(c, X, Y + 1 + wob, U, 1, foam); // the bright line of the surface
        // rows of sparkle dashes, staggered, drifting at different speeds
        for (let k = 0; k < 4; k++) {
          const gx = (Math.floor(t * (4 - k) * 0.8) + x * (5 + k * 2) + k * 9) % 20;
          const len = 3 + ((x + k * 3) % 4);
          R(c, X + gx - 4, Y + 4 + k * 3, len, 1, k === 0 ? foam : k === 1 ? '#c8f6e6' : k === 2 ? upper : body);
          if (k < 2 && (x + k) % 3 === 0) R(c, X + ((gx + 9) % 20) - 4, Y + 5 + k * 3, 2, 1, '#c8f6e6');
        }
        if (!hot && hash(x, 12) > 0.35) R(c, X + ((Math.floor(t * 3) + x * 11) % 20) - 2, Y + 8, 3, 1, '#ffe2a8'); // the sunset caught on a ripple
        for (const side of [-1, 1]) {
          if (v.at(x + side, y) !== '#') continue;
          // under the bank: its dark reflection, and a line of foam where water meets earth
          const bx = side < 0 ? X : X + U - 4;
          R(c, bx, Y + 2 + wob, 4, U - 2 - wob, deep);
          for (let j = 3; j < U; j += 2) R(c, side < 0 ? X + 4 : X + U - 5, Y + j, 1, 1, deep);
          R(c, side < 0 ? X + 5 : X + U - 7, Y + 5, 2, 1, deep);
          R(c, side < 0 ? X : X + U - 1, Y + 1 + wob, 1, U - 1 - wob, foam);
          R(c, side < 0 ? X + 1 : X + U - 6, Y + 1 + wob, 5, 1, '#ffffff');
          R(c, side < 0 ? X + 1 : X + U - 3, Y + 3 + wob, 2, 1, foam);
        }
        if (hot) {
          // steam curling off the hot spring
          for (let i = 0; i < 2; i++) {
            const k = (t * 0.3 + hash(x, i) + i * 0.5) % 1;
            const sway = Math.sin(t * 1.3 + x + i * 2 + k * 6);
            const wx = X + hash(x, i + 3) * 12 + sway * 3;
            const wy = Y - 3 - k * 44;
            c.globalAlpha = 0.62 * Math.sin(k * Math.PI);
            R(c, wx, wy, 2, 5, '#ffffff');
            R(c, wx + (sway > 0 ? 2 : -2), wy - 4, 2, 5, '#ffffff');
            R(c, wx + (sway > 0 ? 3 : -3), wy - 7, 1 + k * 3, 3, '#f4fffb');
          }
          c.globalAlpha = 1;
        }
      } else {
        R(c, X, Y, U, U, low);
        R(c, X, Y + 8, U, 8, deep);
        for (let i = x & 1; i < U; i += 2) R(c, X + i, Y + 7, 1, 1, deep);
        R(c, X + ((Math.floor(t * 2) + x * 7) % 14), Y + 3, 4, 1, body);
        R(c, X + ((Math.floor(t * 3) + x * 3) % 12), Y + 11, 3, 1, low);
      }
    }
  }
};

export const paintFlow = (c: Ctx, X: number, Y: number, fx: number, fy: number, seed: number, t: number, up: boolean) => {
  // main.ts passes seed = x * 31 + y * 17; the cell's own column and row come back out of it
  const cy = (((seed % 31) * 11) % 31 + 31) % 31;
  const cx = Math.round((seed - cy * 17) / 31);
  if (up) {
    // the steam column: a faint body, and round billows that swell as they climb
    c.globalAlpha = 0.15;
    R(c, X, Y, U, U, '#ffffff');
    if ((cx + cy) % 2 === 0) {
      const k = (t * 0.55 + hash(seed, 0)) % 1;
      const a = Math.sin(k * Math.PI);
      const r = Math.round(6 + k * 6 + hash(seed, 4) * 2);
      const bx = Math.round(X + 8 + (hash(seed, 5) - 0.5) * 8 + Math.sin(t * 1.6 + seed) * 3);
      const by = Math.round(Y + U - k * U * 2.5);
      c.globalAlpha = 0.74 * a;
      const w1 = Math.round(r * 0.55);
      const w2 = Math.round(r * 0.9);
      const q = Math.max(2, Math.round(r * 0.4));
      R(c, bx - w1, by - r, w1 * 2, q, '#ffffff');
      R(c, bx - w2, by - r + q, w2 * 2, q, '#ffffff');
      R(c, bx - r, by - r + q * 2, r * 2, r * 2 - q * 4, '#fffaf0');
      R(c, bx - w2, by + r - q * 2, w2 * 2, q, '#f2ebe2');
      R(c, bx - w1, by + r - q, w1 * 2, q, '#e0d8d0'); // the shaded underside of a billow
      // dithered rim
      for (let j = 0; j < 4; j++) {
        const yy = by - r + q + j * 2 + (seed & 1);
        R(c, bx - r - 1 - (j & 1), yy, 1, 1, '#ffffff');
        R(c, bx + r + (j & 1), yy + 1, 1, 1, '#ffffff');
      }
      R(c, bx - w1 - 2, by - r + 1, 1, 1, '#ffffff');
      R(c, bx + w1 + 1, by - r + 1, 1, 1, '#ffffff');
      c.globalAlpha = 0.4 * a;
      R(c, bx + w2 - 2, by - r - 3, 3, 3, '#ffffff'); // a wisp breaking away
    }
  } else if (cy % 2 === 1 && ((cx % 12) + 12) % 12 === (cy * 7) % 12) {
    // wind: one long ribbon to a row, two pixels thick, thinning to a tail, a single curl at its head
    const k = (t * 0.3 + hash(seed, 1)) % 1;
    const a = Math.sin(k * Math.PI);
    const dir = Math.sign(fx) || 1;
    const head = Math.round(X + 8 + dir * (k - 0.35) * 110);
    const y0 = Math.round(Y + 4 + hash(seed, 2) * 8);
    const n = 10 + Math.floor(hash(seed, 3) * 5);
    for (let j = 0; j < n; j++) {
      const wy = y0 + Math.round(Math.sin(j * 0.6 + t * 1.4 + seed) * 2.5);
      const thick = j < n * 0.55;
      c.globalAlpha = (thick ? 0.6 : 0.3) * a;
      R(c, head - dir * (j * 8 + (dir > 0 ? 8 : 0)), wy, 8, thick ? 2 : 1, '#fffaf0');
    }
    c.globalAlpha = 0.6 * a;
    const hy = y0 + Math.round(Math.sin(t * 1.4 + seed) * 2.5);
    const hx = (d: number, w: number) => (dir > 0 ? head + d : head - d - w);
    R(c, hx(0, 5), hy, 5, 2, '#fffaf0');
    R(c, hx(5, 2), hy - 2, 2, 3, '#fffaf0');
    R(c, hx(4, 2), hy - 5, 2, 3, '#fffaf0');
    R(c, hx(0, 4), hy - 6, 4, 2, '#fffaf0');
    R(c, hx(-2, 2), hy - 5, 2, 3, '#fffaf0');
    R(c, hx(0, 2), hy - 3, 2, 1, '#fffaf0');
  }
  c.globalAlpha = 1;
  void fy;
};
