// Drawing tools and colours of Steam City (about 1850): brick, iron, brass, copper and steam, all in hard rectangles
// on the half-unit grid like every other place.
import { R, canvasOf, hash } from '../art/base';
import type { Ctx } from '../art/base';
import { H, disc, seg } from './moonKit';
import type { Sprite } from './moonKit';

export const INK = '#17131a';
export type Tones = { k: string; d: string; m: string; l: string; h: string };
export const IRON: Tones = { k: '#1f1c22', d: '#2e2a31', m: '#454049', l: '#625c66', h: '#8a838c' };
export const BRASS: Tones = { k: '#5a3a14', d: '#8a5e22', m: '#c08a30', l: '#e3b24c', h: '#f8dc8a' };
export const COPPER: Tones = { k: '#4a2214', d: '#7a3a20', m: '#a8552e', l: '#c8733c', h: '#e69a5c' };
/** brick in the light of the tall windows */
export const BRICK: Tones = { k: '#1f100e', d: '#431d17', m: '#56261d', l: '#6b3124', h: '#84402c' };
/** brick in the shade of the hall */
export const SHADE: Tones = { k: '#150f12', d: '#221618', m: '#2d1d1d', l: '#392523', h: '#452c28' };
/** brick at the very back, under the belts */
export const DEEP: Tones = { k: '#0d090c', d: '#150e11', m: '#1b1215', l: '#22171a', h: '#2a1c1d' };
export const RED = '#b5362a';
export const RED_L = '#d9553a';
export const RED_D = '#7a2018';
export const VAPOUR = ['#f4f4f0', '#d3d7da', '#a9aeb6'];
/** how tall a mailbox stands below its lip */
export const BODY = 32;

/** A wall of bricks on the picture's own grid (8 x 4 units, every other course shifted), so neighbouring walls line up. */
export const bricks = (c: Ctx, x: number, y: number, w: number, h: number, p: Tones, seed = 0) => {
  R(c, x, y, w, h, p.k);
  for (let j = Math.floor(y / 4); j * 4 < y + h; j++) {
    const off = j % 2 ? 4 : 0;
    for (let i = Math.floor((x - off) / 8); i * 8 + off < x + w; i++) {
      const x0 = Math.max(x, i * 8 + off);
      const x1 = Math.min(x + w, i * 8 + off + 7.5);
      const y0 = Math.max(y, j * 4);
      const y1 = Math.min(y + h, j * 4 + 3.5);
      if (x1 <= x0 || y1 <= y0) continue;
      const k = hash(i + seed * 13, j + seed * 7);
      R(c, x0, y0, x1 - x0, y1 - y0, k < 0.2 ? p.d : k < 0.8 ? p.m : k < 0.95 ? p.l : p.h);
      if (k > 0.45 && k < 0.8) R(c, x0, y0, x1 - x0, H, p.l);
    }
  }
};

/** A riveted lattice column: two uprights and crossed braces between them. */
export const lattice = (c: Ctx, x: number, y: number, w: number, h: number, p: Tones) => {
  for (let yy = y; yy < y + h; yy += w) {
    const y1 = Math.min(y + h, yy + w);
    seg(c, x + 2, yy, x + w - 2, y1, 1, p.k);
    seg(c, x + w - 2, yy, x + 2, y1, 1, p.d);
    R(c, x, yy - 1, w, 2, p.d);
    R(c, x, yy - 1, w, H, p.m);
  }
  for (const ux of [x, x + w - 3]) {
    R(c, ux - H, y, 4, h, INK);
    R(c, ux, y, 3, h, p.d);
    R(c, ux, y, 1, h, p.m);
  }
};
/** A lattice girder lying flat: two chords and a zigzag of braces. */
export const girder = (c: Ctx, x: number, y: number, w: number, h: number, p: Tones) => {
  for (let xx = x, k = 0; xx < x + w; xx += h, k++) {
    const x1 = Math.min(x + w, xx + h);
    if (k % 2) seg(c, xx, y + 2, x1, y + h - 2, 1.5, p.d);
    else seg(c, xx, y + h - 2, x1, y + 2, 1.5, p.d);
    R(c, xx - 1, y, 2, h, p.d);
  }
  for (const uy of [y, y + h - 3]) {
    R(c, x, uy - H, w, 4, INK);
    R(c, x, uy, w, 3, p.d);
    R(c, x, uy, w, 1, p.l);
  }
  for (let xx = x + 3; xx < x + w; xx += 8) R(c, xx, y + 1.5, 1, 1, p.k);
};

/** A pipe lying flat, `t` thick, lit from above. */
export const pipeH = (c: Ctx, x: number, y: number, w: number, t: number, p: Tones) => {
  R(c, x, y - H, w, t + 1, INK);
  R(c, x, y, w, t, p.m);
  R(c, x, y + 1, w, Math.max(1, t * 0.25), p.l);
  R(c, x, y + 1, w, H, p.h);
  R(c, x, y + t * 0.7, w, t * 0.3, p.d);
};
/** A pipe standing up, `t` thick, lit from the left. */
export const pipeV = (c: Ctx, x: number, y: number, h: number, t: number, p: Tones) => {
  R(c, x - H, y, t + 1, h, INK);
  R(c, x, y, t, h, p.m);
  R(c, x + 1, y, Math.max(1, t * 0.25), h, p.l);
  R(c, x + 1, y, H, h, p.h);
  R(c, x + t * 0.7, y, t * 0.3, h, p.d);
};
/** A flange round a flat pipe (at x) or a standing one (at y). */
export const flangeH = (c: Ctx, x: number, y: number, t: number, p: Tones) => {
  R(c, x - H, y - 2, 4, t + 4, INK);
  R(c, x, y - 1.5, 3, t + 3, p.d);
  R(c, x, y - 1.5, 3, 2, p.l);
  R(c, x, y - 1.5, 1, t + 3, p.m);
};
export const flangeV = (c: Ctx, x: number, y: number, t: number, p: Tones) => {
  R(c, x - 2, y - H, t + 4, 4, INK);
  R(c, x - 1.5, y, t + 3, 3, p.d);
  R(c, x - 1.5, y, 2, 3, p.l);
  R(c, x - 1.5, y, t + 3, 1, p.m);
};
/** A hand wheel on a valve. */
export const valve = (c: Ctx, cx: number, cy: number, r: number) => {
  disc(c, cx, cy, r + 1, r + 1, INK);
  disc(c, cx, cy, r, r, BRASS.d);
  disc(c, cx, cy, r - 1.5, r - 1.5, SHADE.d);
  R(c, cx - r, cy - H, r * 2, 1, BRASS.m);
  R(c, cx - H, cy - r, 1, r * 2, BRASS.m);
  disc(c, cx, cy, 1.5, 1.5, BRASS.l);
};
/** A pressure dial: brass rim, cream face, a needle at `turn` radians. */
export const dial = (c: Ctx, cx: number, cy: number, r: number, turn: number) => {
  disc(c, cx, cy, r + 1, r + 1, INK);
  disc(c, cx, cy, r, r, BRASS.d);
  disc(c, cx - H, cy - H, r - 1, r - 1, BRASS.l);
  disc(c, cx, cy, r - 2, r - 2, '#efe2c2');
  for (let k = 0; k < 7; k++) {
    const a = Math.PI * (1 + k / 6);
    R(c, cx + Math.cos(a) * (r - 3.5) - H, cy + Math.sin(a) * (r - 3.5) - H, 1, 1, '#5a4a3a');
  }
  seg(c, cx, cy, cx + Math.cos(turn) * (r - 4), cy + Math.sin(turn) * (r - 4), 1, RED);
  R(c, cx - 1, cy - 1, 2, 2, INK);
};

const puffs = new Map<string, Sprite>();
const PUFF_STILLS = 14;
/** A puff of steam: three round dabs that swell and thin as `u` runs 0 to 1. Drawn only while 0 < u < 1. (Stills are baked as they are first needed.) */
export const puff = (c: Ctx, x: number, y: number, u: number, size = 1, lean = 0) => {
  if (u <= 0 || u >= 1) return;
  const f = Math.floor(u * PUFF_STILLS);
  const key = `${f}:${size}`;
  const v0 = (f + 0.5) / PUFF_STILLS;
  let s = puffs.get(key);
  if (!s) {
    const [cv, g] = canvasOf(48, 48);
    for (let k = 0; k < 3; k++) {
      const v = Math.max(0, v0 - k * 0.12);
      if (v <= 0) continue;
      const r = Math.round((3 + v * 7 * size) * 2) / 2;
      const px = 24 + (k - 1) * 5 * size * v + (k === 1 ? 0 : 1);
      const py = 30 + v0 * 30 * size * k * 0.22 - r;
      disc(g, Math.round(px), Math.round(py), r, r, VAPOUR[1] ?? '#d3d7da');
      disc(g, Math.round(px) - 1, Math.round(py) - 1, Math.max(1, r - 1), Math.max(1, r - 1), VAPOUR[0] ?? '#f4f4f0');
    }
    s = { cv, w: 48, h: 48 };
    puffs.set(key, s);
  }
  const a = c.globalAlpha;
  const rise = v0 * 30 * size;
  c.globalAlpha = a * Math.min(1, (1 - u) * 2.2);
  c.drawImage(s.cv, Math.round(x + lean * rise) - 24, Math.round(y - rise) - 30, s.w, s.h);
  c.globalAlpha = a;
};

export type Gear = { r: number; root: number; rim: number; hub: number; teeth: number; spokes: number; spoke: number; tones: Tones };
const TAU = Math.PI * 2;
const inGear = (g: Gear, x: number, y: number, rot: number): boolean => {
  const r = Math.hypot(x, y);
  if (r > g.r) return false;
  if (r <= g.hub) return true;
  const a = Math.atan2(y, x) - rot;
  if (r > g.root) return (((a / (TAU / g.teeth)) % 1) + 1) % 1 < 0.5;
  if (r >= g.rim) return true;
  const sa = TAU / g.spokes;
  const d = ((a % sa) + sa) % sa;
  return r * Math.sin(Math.min(d, sa - d)) < g.spoke / 2;
};
/** One still of a toothed wheel turned by `rot`, as hard pixels: dark edge, a light bevel up and left, a dark one down and right. */
export const bakeGear = (g: Gear, rot: number): Sprite => {
  const size = g.r * 2 + 4;
  const n = size * 2;
  const mask = new Uint8Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) mask[j * n + i] = inGear(g, (i + 0.5) / 2 - size / 2, (j + 0.5) / 2 - size / 2, rot) ? 1 : 0;
  const at = (i: number, j: number): number => (i < 0 || j < 0 || i >= n || j >= n ? 0 : (mask[j * n + i] ?? 0));
  const [cv, c] = canvasOf(size, size);
  const t = g.tones;
  for (let j = 0; j < n; j++) {
    let run = 0;
    let was = '';
    for (let i = 0; i <= n; i++) {
      let col = '';
      if (i < n) {
        if (at(i, j)) {
          if (!at(i - 1, j) || !at(i + 1, j) || !at(i, j - 1) || !at(i, j + 1)) col = t.k;
          else if (!at(i - 2, j - 2) || !at(i - 3, j - 1)) col = t.l;
          else if (!at(i + 2, j + 2) || !at(i + 3, j + 1)) col = t.d;
          else col = t.m;
        } else if (at(i - 1, j) || at(i + 1, j) || at(i, j - 1) || at(i, j + 1)) col = INK;
      }
      if (col !== was) {
        if (was) R(c, (i - run) / 2, j / 2, run / 2, H, was);
        was = col;
        run = 0;
      }
      run++;
    }
  }
  // the boss and its axle
  const m = size / 2;
  disc(c, m, m, Math.max(2, g.hub - 3), Math.max(2, g.hub - 3), t.k);
  disc(c, m - H, m - H, Math.max(1.5, g.hub - 4), Math.max(1.5, g.hub - 4), t.l);
  disc(c, m, m, Math.max(1, g.hub - 6), Math.max(1, g.hub - 6), t.d);
  return { cv, w: size, h: size };
};
