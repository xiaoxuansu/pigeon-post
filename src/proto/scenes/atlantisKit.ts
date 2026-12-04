// Drawing helpers for the Atlantis scene (same technique as the lagoon kit, kept separate so Atlantis stands on its own):
// everything is built from filled rectangles snapped to a pixel grid, so curves come out as clean pixel-art stairs.
import { canvasOf, hash } from '../art/base';
import type { Ctx } from '../art/base';

export type P = readonly [number, number];

const row = (c: Ctx, xa: number, xb: number, y: number, q: number) => {
  const a = Math.round(xa / q) * q;
  const b = Math.round(xb / q) * q;
  if (b > a) c.fillRect(a, y, b - a, q);
};

/** A filled polygon, scan-converted in rows q units tall. */
export const poly = (c: Ctx, pts: readonly P[], col: string, q = 1) => {
  let y0 = Infinity;
  let y1 = -Infinity;
  for (const [, y] of pts) {
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  }
  c.fillStyle = col;
  const n = pts.length;
  for (let y = Math.floor(y0 / q) * q; y < y1; y += q) {
    const yc = y + q / 2;
    const xs: number[] = [];
    for (let i = 0; i < n; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % n];
      if (!a || !b) continue;
      const [ax, ay] = a;
      const [bx, by] = b;
      if ((ay <= yc && by > yc) || (by <= yc && ay > yc)) xs.push(ax + ((yc - ay) / (by - ay)) * (bx - ax));
    }
    xs.sort((p, r) => p - r);
    for (let i = 0; i + 1 < xs.length; i += 2) row(c, xs[i] ?? 0, xs[i + 1] ?? 0, y, q);
  }
};

/** A filled ellipse. */
export const disc = (c: Ctx, cx: number, cy: number, rx: number, ry: number, col: string, q = 1) => {
  c.fillStyle = col;
  for (let y = Math.floor((cy - ry) / q) * q; y < cy + ry; y += q) {
    const d = (y + q / 2 - cy) / ry;
    if (d <= -1 || d >= 1) continue;
    const hw = rx * Math.sqrt(1 - d * d);
    row(c, cx - hw, cx + hw, y, q);
  }
};

/** A ring of thickness th. */
export const ring = (c: Ctx, cx: number, cy: number, r: number, th: number, col: string, q = 1) => {
  c.fillStyle = col;
  const ri = r - th;
  for (let y = Math.floor((cy - r) / q) * q; y < cy + r; y += q) {
    const dy = y + q / 2 - cy;
    if (Math.abs(dy) >= r) continue;
    const ho = Math.sqrt(r * r - dy * dy);
    if (Math.abs(dy) >= ri) row(c, cx - ho, cx + ho, y, q);
    else {
      const hi = Math.sqrt(ri * ri - dy * dy);
      row(c, cx - ho, cx - hi, y, q);
      row(c, cx + hi, cx + ho, y, q);
    }
  }
};

/** Half-width of an arch at a height `up` above its springing line: round when rise = a, pointed when taller, elliptic when flatter. */
const archHalf = (a: number, rise: number, up: number): number => {
  if (up <= 0) return a;
  if (up >= rise) return 0;
  if (rise <= a) return a * Math.sqrt(1 - (up / rise) * (up / rise));
  const r = (a * a + rise * rise) / (2 * a);
  return Math.max(0, Math.sqrt(r * r - up * up) - (r - a));
};

/** An opening with an arched head: x, y is the top-left of its bounding box, the arch takes the top `rise` units. */
export const arch = (c: Ctx, x: number, y: number, w: number, h: number, rise: number, col: string, q = 1) => {
  c.fillStyle = col;
  const cx = x + w / 2;
  for (let yy = y; yy < y + h; yy += q) {
    const up = y + rise - (yy + q / 2);
    const hw = archHalf(w / 2, rise, up);
    row(c, cx - hw, cx + hw, yy, q);
  }
};

/** A straight stroke of square dabs. */
export const stroke = (c: Ctx, x0: number, y0: number, x1: number, y1: number, w: number, col: string, q = 0.5) => {
  c.fillStyle = col;
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) / q));
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    const y = y0 + ((y1 - y0) * i) / n;
    c.fillRect(Math.round((x - w / 2) / q) * q, Math.round((y - w / 2) / q) * q, w, w);
  }
};

/** A plain rectangle on the half-unit grid. */
export const B = (c: Ctx, x: number, y: number, w: number, h: number, col: string) => {
  c.fillStyle = col;
  c.fillRect(Math.round(x * 2) / 2, Math.round(y * 2) / 2, Math.round(w * 2) / 2, Math.round(h * 2) / 2);
};

export type BrickTones = { base: string; mortar: string; light: string; dark: string };

/** A brick wall in running bond: courses 3 units tall, bricks 6 long, a few lighter and darker bricks. */
export const bricks = (c: Ctx, x: number, y: number, w: number, h: number, k: BrickTones, seed = 1) => {
  B(c, x, y, w, h, k.base);
  for (let j = 0; j * 3 < h; j++) {
    const yy = y + j * 3;
    const hh = Math.min(2.5, y + h - yy);
    const off = j % 2 ? 3 : 0;
    for (let i = -1; i * 6 < w; i++) {
      const bx = x + i * 6 + off;
      const xa = Math.max(x, bx);
      const xb = Math.min(x + w, bx + 5.5);
      if (xb <= xa) continue;
      const r = hash(i + seed * 31, j + seed * 7);
      if (r < 0.16) B(c, xa, yy, xb - xa, hh, k.light);
      else if (r > 0.86) B(c, xa, yy, xb - xa, hh, k.dark);
      if (bx + 5.5 >= x && bx + 6 <= x + w) B(c, bx + 5.5, yy, 0.5, hh, k.mortar);
    }
    if (yy + 2.5 < y + h) B(c, x, yy + 2.5, w, 0.5, k.mortar);
  }
};

/** Loose single pixels of one colour scattered over an area. */
export const speckle = (c: Ctx, x: number, y: number, w: number, h: number, col: string, n: number, seed: number, s = 1) => {
  c.fillStyle = col;
  for (let i = 0; i < n; i++) {
    c.fillRect(Math.round(x + hash(i, seed) * (w - s)), Math.round(y + hash(i, seed + 99) * (h - s)), s, s);
  }
};

/** Paints something on its own layer and returns it with a one-unit dark outline all round, as the reference draws its objects. */
export const outlined = (w: number, h: number, ink: string, paint: (c: Ctx) => void): HTMLCanvasElement => {
  const [art, ca] = canvasOf(w, h);
  paint(ca);
  const [mono, cm] = canvasOf(w, h);
  cm.drawImage(art, 0, 0);
  cm.globalCompositeOperation = 'source-in';
  cm.fillStyle = ink;
  cm.fillRect(0, 0, w, h);
  const [out, co] = canvasOf(w, h);
  for (const [dx, dy] of AROUND) co.drawImage(mono, dx, dy);
  co.drawImage(art, 0, 0);
  return out;
};
const AROUND: readonly P[] = [[-1, 0], [1, 0], [0, -1], [0, 1], [-0.5, 0], [0.5, 0], [0, -0.5], [0, 0.5], [-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]];

/** The upper half of an ellipse: a dome seen in elevation, standing on the line y = cy. */
export const dome = (c: Ctx, cx: number, cy: number, rx: number, ry: number, col: string, q = 0.5) => {
  c.fillStyle = col;
  for (let y = Math.floor((cy - ry) / q) * q; y < cy; y += q) {
    const d = (y + q / 2 - cy) / ry;
    if (d <= -1) continue;
    const hw = rx * Math.sqrt(1 - d * d);
    row(c, cx - hw, cx + hw, y, q);
  }
};

/** A branching coral growing up from x, y. */
export const coral = (c: Ctx, x: number, y: number, h: number, base: string, lite: string, seed: number, spread = 0.5, w0 = 2, wMin = 1) => {
  const grow = (px: number, py: number, ang: number, len: number, w: number, depth: number, id: number) => {
    const ex = px + Math.sin(ang) * len;
    const ey = py - Math.cos(ang) * len;
    stroke(c, px, py, ex, ey, w, base, 0.5);
    if (lite !== base) stroke(c, px - w / 2 + 0.5, py, ex - w / 2 + 0.5, ey, 1, lite, 0.5);
    if (depth <= 0) {
      if (wMin > 2) disc(c, ex, ey, w * 0.9, w * 0.9, base, 0.5);
      else {
        disc(c, ex, ey, Math.max(1, w * 0.75), Math.max(1, w * 0.75), base, 0.5);
        B(c, ex - w / 2, ey - Math.max(1, w * 0.75), Math.max(1, w * 0.6), 1, lite);
      }
      return;
    }
    const n = hash(id, seed) < 0.35 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const a = ang + (i - (n - 1) / 2) * spread * (0.9 + hash(id * 3 + i, seed + 1) * 0.5) + (hash(id + i, seed + 2) - 0.5) * 0.2;
      grow(ex, ey, a, len * (0.62 + hash(id * 5 + i, seed + 3) * 0.2), Math.max(wMin, w - 0.5), depth - 1, id * 3 + i + 1);
    }
  };
  grow(x, y, 0, h * 0.42, w0, 3, 1);
};

/** A lumpy cushion of anemone or sponge, centred on x with its foot at y. */
export const bush = (c: Ctx, x: number, y: number, w: number, h: number, base: string, lite: string, dark: string, seed: number) => {
  disc(c, x, y, w / 2, h * 0.5, dark, 0.5);
  const n = Math.max(4, Math.round(w / 2.2));
  for (let i = 0; i < n; i++) {
    const bx = x - w / 2 + 2 + hash(i, seed) * (w - 4);
    const by = y - hash(i, seed + 1) * h * 0.75;
    const r = 1.8 + hash(i, seed + 2) * 1.8;
    disc(c, bx, by + 0.5, r, r, dark, 0.5);
    disc(c, bx, by, r, r - 0.5, base, 0.5);
    disc(c, bx - 0.5, by - 0.5, r * 0.5, r * 0.45, lite, 0.5);
  }
};

type Green = { base: string; lite: string; dark: string; deep: string };
const OLIVE: Green = { base: '#5f7c3a', lite: '#8aa24e', dark: '#40592c', deep: '#22382a' };
const SEAGREEN: Green = { base: '#2f6a58', lite: '#4f9478', dark: '#1f4c48', deep: '#12303a' };
/**
 * A ragged clump of weed on a ledge at y, with strands hanging from it: drips are [offset, length]. Odd seeds are olive,
 * even ones the dark blue-green of kelp; every clump has its own broken top edge.
 */
export const moss = (c: Ctx, x: number, y: number, w: number, drips: readonly (readonly [number, number])[], seed: number) => {
  const G = seed % 2 ? OLIVE : SEAGREEN;
  for (let pass = 0; pass < 2; pass++) {
    for (const [dx, len] of drips) {
      for (let s = 0; s < len; s++) {
        const k = s / len;
        const ww = k < 0.35 ? 3 : k < 0.75 ? 2 : 1;
        const px = x + dx + Math.round(Math.sin(s * 0.25 + dx + seed) * 1.2) - Math.floor(ww / 2);
        if (pass === 0) B(c, px - 1, y + s, ww + 2, 2, G.deep);
        else {
          B(c, px, y + s, ww, 1, k > 0.6 ? G.dark : G.base);
          if (s % 6 === 2 && k < 0.7) B(c, px, y + s, 1, 2, G.lite);
          // a leaf off to one side, part of the way down
          if (len > 10 && s === Math.round(len * (0.4 + hash(dx, seed) * 0.3))) B(c, px + (dx % 2 ? ww : -2), y + s, 2, 2, G.base);
        }
      }
    }
    const top = (i: number) => {
      const env = Math.pow(Math.sin((Math.PI * (i + 0.5)) / w), 0.6);
      return Math.max(1, Math.round(env * (2 + hash(Math.floor(i / 2), seed) * 4)));
    };
    for (let i = 0; i < w; i++) {
      const h = top(i);
      if (pass === 0) B(c, x + i - 1, y - h - 1, 3, h + 3, G.deep);
      else {
        B(c, x + i, y - h, 1, h + 1, G.dark);
        B(c, x + i, y - h, 1, Math.ceil(h * 0.6), G.base);
        if (hash(Math.floor(i / 2), seed + 3) < 0.45) B(c, x + i, y - h, 1, 1, G.lite);
      }
    }
  }
};

/** A scallop shell standing as a fan: hinge at the bottom centre (cx, cy), radius r. */
export const scallop = (c: Ctx, cx: number, cy: number, r: number, base: string, lite: string, rib: string) => {
  dome(c, cx, cy, r, r, base, 0.5);
  dome(c, cx - r * 0.15, cy - r * 0.1, r * 0.7, r * 0.75, lite, 0.5);
  const n = Math.max(3, Math.round(r * 0.9));
  for (let i = 0; i <= n; i++) {
    const a = Math.PI * (0.06 + (0.88 * i) / n);
    stroke(c, cx, cy - 0.5, cx - Math.cos(a) * (r - 0.5), cy - Math.sin(a) * (r - 0.5), 0.5, rib, 0.5);
  }
  B(c, cx - r * 0.3, cy - 0.5, r * 0.6, 1.5, base);
  B(c, cx - r * 0.3, cy + 0.5, r * 0.6, 0.5, rib);
};
