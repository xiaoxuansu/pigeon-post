// Drawing tools of the Star Ring scene: rectangles on the half-unit grid, so every edge stays a hard pixel.
import { R, canvasOf, hash } from '../art/base';
import type { Ctx } from '../art/base';

export const H = 0.5;
export const TAU = Math.PI * 2;
export type Pt = readonly [number, number];
export type Sprite = { cv: HTMLCanvasElement; w: number; h: number };

/** Bakes a w x h unit picture once. */
export const bake = (w: number, h: number, draw: (c: Ctx) => void): Sprite => {
  const [cv, c] = canvasOf(w, h);
  draw(c);
  return { cv, w, h };
};
/** Draws a baked picture on the half-unit grid. */
export const put = (c: Ctx, s: Sprite, x: number, y: number) => c.drawImage(s.cv, Math.round(x * 2) / 2, Math.round(y * 2) / 2, s.w, s.h);

/** Paints a w x h unit picture pixel by pixel: `col` gets the centre of each half-unit pixel, measured from (ox, oy). */
export const pixels = (c: Ctx, w: number, h: number, ox: number, oy: number, col: (x: number, y: number) => string | null) => {
  for (let y = 0; y < h; y += H)
    for (let x = 0; x < w; x += H) {
      const k = col(x + H / 2 - ox, y + H / 2 - oy);
      if (k) R(c, x, y, H, H, k);
    }
};
/** A filled ellipse, one half-unit row at a time. */
export const disc = (c: Ctx, cx: number, cy: number, rx: number, ry: number, col: string) => {
  for (let y = -ry; y < ry; y += H) {
    const k = (y + H / 2) / ry;
    const hw = Math.round(rx * Math.sqrt(Math.max(0, 1 - k * k)) * 2) / 2;
    if (hw > 0) R(c, cx - hw, cy + y, hw * 2, H, col);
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
/** A stroke through several points. */
export const path = (c: Ctx, pts: readonly Pt[], w: number, col: string) =>
  pts.forEach((a, k) => {
    const b = pts[k + 1];
    if (b) seg(c, a[0], a[1], b[0], b[1], w, col);
  });
/** A one-pixel circle outline. */
export const hoop = (c: Ctx, cx: number, cy: number, r: number, col: string, w = H) => {
  const n = Math.ceil(r * 7);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    R(c, cx + Math.cos(a) * r - w / 2, cy + Math.sin(a) * r - w / 2, w, w, col);
  }
};
/** The picture sheared sideways, row by row: a flat way to set a small thing adrift at a tilt. */
export const lean = (s: Sprite, k: number): Sprite => {
  const pad = Math.ceil(Math.abs(k) * s.h);
  return bake(s.w + pad, s.h, (c) => {
    for (let y = 0; y < s.h; y += H) {
      const dx = Math.round((k > 0 ? (s.h - y) * k : -y * k) * 2) / 2;
      c.drawImage(s.cv, 0, y, s.w, H, dx, y, s.w, H);
    }
  });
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
export const fbm = (x: number, y: number, s: number) => (noise(x, y, s) + 0.5 * noise(x * 2, y * 2, s + 7) + 0.25 * noise(x * 4, y * 4, s + 13)) / 1.75;
export const smooth = (k: number) => {
  const u = Math.max(0, Math.min(1, k));
  return u * u * (3 - 2 * u);
};
export const rgb = (h: string): readonly [number, number, number] => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

/** A w x h unit picture painted at `scale` pixels per unit, finer than the screen, for a thing that will be turned: `col` gets each pixel's centre measured from (ox, oy). */
export const fine = (w: number, h: number, scale: number, ox: number, oy: number, col: (x: number, y: number) => string | null): Sprite => {
  const [cv, c] = canvasOf(w, h, scale);
  const W = Math.ceil(w * scale);
  const Hh = Math.ceil(h * scale);
  const img = c.createImageData(W, Hh);
  const seen = new Map<string, readonly [number, number, number]>();
  for (let py = 0; py < Hh; py++)
    for (let px = 0; px < W; px++) {
      const k = col((px + 0.5) / scale - ox, (py + 0.5) / scale - oy);
      if (!k) continue;
      let v = seen.get(k);
      if (!v) {
        v = rgb(k);
        seen.set(k, v);
      }
      const o = (py * W + px) * 4;
      img.data[o] = v[0];
      img.data[o + 1] = v[1];
      img.data[o + 2] = v[2];
      img.data[o + 3] = 255;
    }
  c.putImageData(img, 0, 0);
  return { cv, w, h };
};
