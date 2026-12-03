// Drawing tools of the Moon scene: everything is rectangles on the half-unit grid, so edges stay hard pixels.
import { R, canvasOf, hash } from '../art/base';
import type { Ctx } from '../art/base';

export const H = 0.5;
export type Pt = readonly [number, number];
export type Sprite = { cv: HTMLCanvasElement; w: number; h: number };

/** Bakes a w x h unit picture once. */
export const bake = (w: number, h: number, draw: (c: Ctx) => void): Sprite => {
  const [cv, c] = canvasOf(w, h);
  draw(c);
  return { cv, w, h };
};
/** Draws a baked picture with its size stated, so it lands right on any context that is scaled to units. */
export const put = (c: Ctx, s: Sprite, x: number, y: number) => c.drawImage(s.cv, Math.round(x * 2) / 2, Math.round(y * 2) / 2, s.w, s.h);

/** A filled ellipse, one half-unit row at a time. */
export const disc = (c: Ctx, cx: number, cy: number, rx: number, ry: number, col: string) => {
  for (let y = -ry; y < ry; y += H) {
    const k = (y + H / 2) / ry;
    const hw = Math.round(rx * Math.sqrt(Math.max(0, 1 - k * k)) * 2) / 2;
    if (hw > 0) R(c, cx - hw, cy + y, hw * 2, H, col);
  }
};
/** An ellipse painted pixel by pixel: `col` gets the position inside the ellipse (-1..1) and on the picture. */
export const blob = (c: Ctx, cx: number, cy: number, rx: number, ry: number, col: (nx: number, ny: number, x: number, y: number) => string | null) => {
  for (let y = -ry; y < ry; y += H)
    for (let x = -rx; x < rx; x += H) {
      const nx = (x + H / 2) / rx;
      const ny = (y + H / 2) / ry;
      if (nx * nx + ny * ny > 1) continue;
      const k = col(nx, ny, cx + x, cy + y);
      if (k) R(c, cx + x, cy + y, H, H, k);
    }
};
/** A filled polygon by scanlines. */
export const poly = (c: Ctx, pts: readonly Pt[], col: string) => {
  let y0 = Infinity;
  let y1 = -Infinity;
  for (const p of pts) {
    y0 = Math.min(y0, p[1]);
    y1 = Math.max(y1, p[1]);
  }
  for (let y = Math.floor(y0 * 2) / 2; y < y1; y += H) {
    const yc = y + H / 2;
    const xs: number[] = [];
    pts.forEach((a, i) => {
      const b = pts[(i + 1) % pts.length];
      if (b && a[1] <= yc !== b[1] <= yc) xs.push(a[0] + ((yc - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
    });
    xs.sort((p, q) => p - q);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const l = Math.round((xs[i] ?? 0) * 2) / 2;
      const r = Math.round((xs[i + 1] ?? 0) * 2) / 2;
      if (r > l) R(c, l, y, r - l, H, col);
    }
  }
};
/** A straight stroke of square dabs, w units thick. */
export const seg = (c: Ctx, x0: number, y0: number, x1: number, y1: number, w: number, col: string) => {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2));
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    R(c, x0 + (x1 - x0) * k - w / 2, y0 + (y1 - y0) * k - w / 2, w, w, col);
  }
};
/** A checkerboard of `step`-unit cells. */
export const dith = (c: Ctx, x: number, y: number, w: number, h: number, col: string, step = H, par = 0) => {
  for (let j = 0; j * step < h; j++) for (let i = 0; i * step < w; i++) if ((i + j + par) % 2 === 0) R(c, x + i * step, y + j * step, step, step, col);
};
/** A dithered round glow: solid-ish inside r0, checker out to r1. */
export const glow = (c: Ctx, cx: number, cy: number, r0: number, r1: number, inner: string, outer: string) => {
  for (let y = -r1; y < r1; y += H)
    for (let x = -r1; x < r1; x += H) {
      const d = Math.hypot(x + H / 2, y + H / 2);
      if (d > r1) continue;
      const on = (Math.round((cx + x) * 2) + Math.round((cy + y) * 2)) % 2 === 0;
      if (d < r0) R(c, cx + x, cy + y, H, H, on ? inner : outer);
      else if (on) R(c, cx + x, cy + y, H, H, outer);
    }
};

const FOIL = ['#fff4c4', '#f7d27a', '#e8ae45', '#cf8a2a', '#a8681e', '#7a4a18'];
/** Creased amber foil: broad diagonal facets in three tones, a pale crease on each facet's leading edge, a fold shadow on its trailing one. `edge` darkens the columns near the left rim; `sc` makes the facets larger. */
export const foil = (c: Ctx, x: number, y: number, w: number, h: number, seed: number, edge = 0, sc = 1) => {
  const fw = 4 * sc;
  for (let yy = y; yy < y + h; yy += H)
    for (let xx = x; xx < x + w; xx += H) {
      const d = xx + yy + seed * 1.5;
      const a = Math.floor(d / fw);
      const b = Math.floor((xx - yy * 1.2 + seed * 3) / (6 * sc));
      const k = hash(a * 7 + seed, b * 3 + seed);
      const fa = d - a * fw;
      let n = k < 0.2 ? 1 : k < 0.62 ? 2 : k < 0.88 ? 3 : 4;
      if (fa < 0.5 && k < 0.7) n = 0;
      else if (fa < 1 && k < 0.3) n = 0;
      else if (fa >= fw - 0.5 * sc) n += 1;
      if (hash(Math.round(xx * 2) + seed, Math.round(yy * 2)) > 0.993) n = -1;
      if (xx - x < edge) n = Math.max(n, 0) + 2;
      else if (xx - x < edge * 2) n = Math.max(n, 0) + 1;
      R(c, xx, yy, H, H, n < 0 ? '#ffffff' : (FOIL[Math.min(5, n)] ?? '#e8ae45'));
    }
};
/** Smooth value noise in 0..1. */
export const noise = (x: number, y: number, s: number) => {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const a = hash(xi + s * 31, yi);
  const b = hash(xi + 1 + s * 31, yi);
  const d = hash(xi + s * 31, yi + 1);
  const e = hash(xi + 1 + s * 31, yi + 1);
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  return a + (b - a) * ux + (d - a) * uy + (a - b - d + e) * ux * uy;
};
