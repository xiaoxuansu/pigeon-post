// Far layers, the dark foreground, and the light over everything.
// Everything here is baked once into strips; only the light is per-frame.
import { PAL, R, U, VH, VW, canvasOf, hash } from './base';
import type { Ctx } from './base';
import type { Light } from './world';

/* ---------- small tools ---------- */

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** Ordered-dither threshold in 0..1 for a pixel. */
const bayer = (x: number, y: number) => ((BAYER[(y & 3) * 4 + (x & 3)] ?? 0) + 0.5) / 16;
const TAU = Math.PI * 2;
/** A sine that closes exactly over the 640 px strip, so strips tile. */
const wave = (x: number, k: number, ph: number) => Math.sin((x / VW) * TAU * k + ph);

/** A filled disc from one-pixel rows. */
const disc = (c: Ctx, cx: number, cy: number, r: number, col: string) => {
  for (let dy = -r; dy <= r; dy++) {
    const hw = Math.floor(Math.sqrt(r * r - dy * dy) + 0.35);
    R(c, cx - hw, cy + dy, hw * 2 + 1, 1, col);
  }
};

/** Draw something three times so it wraps cleanly across the strip seam. */
const wrapped = (draw: (ox: number) => void) => {
  draw(0);
  draw(-VW);
  draw(VW);
};

/* ---------- sky ---------- */

const SKY: [number, string][] = [
  [0, '#c9606a'],
  [20, '#d66c68'],
  [40, '#e17b66'],
  [60, '#ea8c66'],
  [82, '#f29e68'],
  [104, '#f7b16c'],
  [126, '#fac378'],
  [148, '#fcd48a'],
  [172, '#fee3a2'],
  [198, '#fff0c2'],
];

type CloudTone = { body: string; lit: string; rim: string };
const cloudTone = (y: number): CloudTone =>
  y < 48
    ? { body: '#e0806a', lit: '#f09c70', rim: '#c2586a' }
    : y < 100
      ? { body: '#f4a672', lit: '#fcc486', rim: '#e07e66' }
      : { body: '#fcd08c', lit: '#ffeab4', rim: '#f4a86e' };

/** A flat-bottomed bank of cloud with a lumpy top, lit from below by the low sun. */
const cloud = (c: Ctx, x0: number, base: number, w: number, h: number, seed: number) => {
  const t = cloudTone(base);
  const lumps: [number, number, number][] = [];
  const n = Math.max(3, Math.round(w / 16));
  for (let i = 0; i < n; i++) lumps.push([((i + 0.5 + (hash(i, seed) - 0.5) * 0.7) / n) * w, 5 + hash(i, seed + 3) * (w / n) * 0.9, 0.45 + hash(i, seed + 5) * 0.55]);
  for (let i = 0; i < w; i++) {
    const env = Math.sqrt(Math.max(0, 1 - ((i - w / 2) / (w / 2)) ** 2));
    let top = 0;
    for (const [lx, lr, lh] of lumps) {
      const d = (i - lx) / lr;
      if (Math.abs(d) < 1) top = Math.max(top, Math.sqrt(1 - d * d) * lh);
    }
    const hh = Math.round(h * env * (0.25 + 0.75 * top));
    if (hh < 1) {
      if (env > 0.2 && bayer(x0 + i, base) < 0.5) R(c, x0 + i, base - 1, 1, 1, t.body);
      continue;
    }
    const x = x0 + i;
    R(c, x, base - hh, 1, hh, t.body);
    R(c, x, base - hh, 1, 1, t.rim); // the crest is in shadow
    if (hh > 5 && bayer(x, base - hh + 1) < 0.5) R(c, x, base - hh + 1, 1, 1, t.rim);
    // the lit belly: lower third, with a dithered upper edge
    const lit = Math.max(1, Math.round(hh * 0.38));
    R(c, x, base - lit, 1, lit, t.lit);
    if (bayer(x, base - lit - 1) < 0.5 && hh > lit + 2) R(c, x, base - lit - 1, 1, 1, t.lit);
    if (bayer(x, base - lit - 2) < 0.25 && hh > lit + 3) R(c, x, base - lit - 2, 1, 1, t.lit);
    // the underside melts into the sky
    if (bayer(x, base) < 0.5 * env) R(c, x, base, 1, 1, t.body);
    if (bayer(x, base + 1) < 0.22 * env) R(c, x, base + 1, 1, 1, t.body);
  }
};

/** A long thin streak of cloud. */
const streak = (c: Ctx, x0: number, y: number, w: number) => {
  const t = cloudTone(y);
  for (let i = 0; i < w; i++) {
    const env = Math.min(1, Math.min(i, w - i) / 14);
    if (bayer(x0 + i, y) < env) R(c, x0 + i, y, 1, 1, t.lit);
    if (bayer(x0 + i, y + 1) < env * 0.8) R(c, x0 + i, y + 1, 1, 1, t.body);
    if (env >= 1 && bayer(x0 + i, y - 1) < 0.3) R(c, x0 + i, y - 1, 1, 1, t.body);
  }
};

const SUN_X = 215;
const SUN_Y = 160;

const paintSky = (s: Ctx) => {
  SKY.forEach(([y, col], i) => {
    const nextY = SKY[i + 1]?.[0] ?? VH;
    R(s, 0, y, VW, nextY - y, col);
    const next = SKY[i + 1]?.[1];
    if (!next) return;
    // the lower part of every band dissolves into the next one
    const zone = Math.min(14, nextY - y - 4);
    for (let yy = nextY - zone; yy < nextY; yy++) {
      const f = (yy - (nextY - zone) + 0.5) / zone;
      for (let x = 0; x < VW; x++) if (bayer(x, yy) < f) R(s, x, yy, 1, 1, next);
    }
  });
  // the sun, low behind Mount Li: halo first, then the disc
  const sx = SUN_X;
  const sy = SUN_Y;
  for (let dy = -64; dy <= 40; dy++) {
    for (let dx = -72; dx <= 72; dx++) {
      const d = Math.hypot(dx, dy * 1.12);
      if (d > 70 || d < 26) continue;
      const k = 1 - (d - 26) / 44;
      if (bayer(sx + dx, sy + dy) < k * k * 0.95) R(s, sx + dx, sy + dy, 1, 1, d < 40 ? '#fff4c8' : '#ffe9ac');
    }
  }
  disc(s, sx, sy, 27, '#fff3c6');
  disc(s, sx, sy, 24, '#fff9dc');
  disc(s, sx - 3, sy - 4, 15, '#fffdf0');
  // homing birds, tiny against the glow
  const birds: [number, number][] = [[136, 112], [146, 106], [158, 114], [302, 92], [314, 97]];
  for (const [bx, by] of birds) {
    R(s, bx, by, 2, 1, '#9a4f5c');
    R(s, bx + 2, by + 1, 1, 1, '#9a4f5c');
    R(s, bx + 3, by, 2, 1, '#9a4f5c');
  }
};

/** Cloud banks on their own strip, so they can drift and slide against the sky. */
const paintClouds = (k: Ctx) => {
  // high and rosy, lower and golden
  const banks: [number, number, number, number][] = [
    [-30, 28, 180, 17], [220, 20, 130, 11], [430, 34, 200, 20],
    [90, 58, 160, 15], [340, 62, 110, 10], [530, 72, 150, 16],
    [-20, 94, 130, 13], [180, 102, 200, 19], [460, 108, 140, 13],
    [50, 134, 120, 11], [370, 142, 180, 15], [566, 132, 110, 11],
    [300, 170, 130, 9], [470, 176, 120, 9],
  ];
  const streaks: [number, number, number][] = [[250, 42, 120], [10, 76, 90], [560, 92, 90], [300, 124, 90], [0, 156, 80], [400, 160, 110], [540, 158, 80], [30, 190, 100]];
  wrapped((ox) => {
    banks.forEach(([x, y, w, h], i) => cloud(k, ox + x, y, w, h, i * 13 + 1));
    for (const [x, y, w] of streaks) streak(k, ox + x, y, w);
  });
};

/* ---------- mountains ---------- */

type Peak = [number, number, number, number]; // centre x, height, half-width, roundness 0..1
type RidgeTone = { body: string; lit: string; fold: string; mist: string };

const ridgeTop = (x: number, base: number, peaks: Peak[], seed: number) => {
  let h = 0;
  for (const [cx, ph, hw, round] of peaks) {
    let d = Math.abs(x - cx);
    d = Math.min(d, VW - d);
    const k = 1 - d / hw;
    if (k <= 0) continue;
    const bell = k * k * (3 - 2 * k);
    h = Math.max(h, ph * (round * bell + (1 - round) * k));
  }
  h += 2.5 * wave(x, 9, seed) + 1.5 * wave(x, 17, seed * 2.1) + 1 * wave(x, 31, seed * 0.7);
  return Math.round(base - Math.max(0, h));
};

const ridge = (f: Ctx, base: number, peaks: Peak[], seed: number, t: RidgeTone, mistTo: number) => {
  const tops: number[] = [];
  for (let x = 0; x < VW; x++) tops.push(ridgeTop(x, base, peaks, seed));
  for (let x = 0; x < VW; x++) {
    const y = tops[x] ?? base;
    const prev = tops[(x + VW - 2) % VW] ?? y;
    const next = tops[(x + 2) % VW] ?? y;
    R(f, x, y, 1, VH - y, t.body);
    // folds: a darker tone hangs below the crest, deeper on the slopes away from the sun
    const away = next > prev ? 1 : next < prev ? 0 : 0.5; // falling to the right = facing right
    const sunSide = x < SUN_X ? away : 1 - away;
    const foldAt = y + 5 + Math.round(5 * sunSide + 3 * (0.5 + 0.5 * wave(x, 23, seed + 1)));
    R(f, x, foldAt + 2, 1, VH - foldAt - 2, t.fold);
    for (let d = 0; d < 3; d++) if (bayer(x, foldAt + d) < 0.3 + d * 0.25) R(f, x, foldAt + d, 1, 1, t.fold);
    // the lit edge: thicker on the slope that faces the sun
    R(f, x, y, 1, sunSide > 0.5 ? 2 : 1, t.lit);
    if (sunSide > 0.5 && bayer(x, y + 2) < 0.5) R(f, x, y + 2, 1, 1, t.lit);
  }
  // evening mist lies solid at the foot of the ridge; only its upper edge is dithered
  for (let x = 0; x < VW; x++) {
    const top = base - 10 + Math.round(3 * wave(x, 3, seed) + 2 * wave(x, 7, seed * 1.7));
    if (top < (tops[x] ?? base) + 6) continue;
    R(f, x, top, 1, mistTo - top, t.mist);
    for (let d = 1; d <= 3; d++) if (bayer(x, top - d) < 0.8 - d * 0.22) R(f, x, top - d, 1, 1, t.mist);
  }
  return tops;
};

type PagodaTone = { body: string; lit: string; dark: string; glow: string };
/** A tall slender pagoda: one air tone, a lit edge towards the sun, dark under the eaves. */
const pagoda = (f: Ctx, cx: number, baseY: number, tiers: number, tone: PagodaTone, litLeft: boolean, s = 1) => {
  const tierH = Math.round(11 * s);
  const roofH = Math.round(4 * s);
  let y = baseY - tiers * tierH;
  // spire with rings and a jewel
  const sp = Math.round(17 * s);
  R(f, cx - 1, y - sp, 2, sp, tone.body);
  R(f, cx, y - sp - 3, 1, 3, tone.body);
  const rings = s > 1 ? 6 : 4;
  for (let i = 0; i < rings; i++) {
    const wide = i >= rings / 2 ? 1 : 0;
    R(f, cx - 2 - wide, y - sp + 4 + i * 3, 4 + wide * 2, 1, tone.dark);
    if (s > 1) R(f, cx - 2 - wide, y - sp + 4 + i * 3, 1, 1, tone.lit);
  }
  R(f, cx - 3, y - 2, 6, 2, tone.dark);
  for (let i = 0; i < tiers; i++) {
    const hb = Math.round((4 + i * 1.6) * s); // half body width
    const he = Math.round((9 + i * 2.1) * s); // half eave width
    // roof: stepped rows sweeping out and down
    for (let r = 0; r < roofH; r++) {
      const k = r / (roofH - 1);
      const half = Math.round(hb + 1 + (he - hb - 1) * k ** 1.6);
      R(f, cx - half, y + r, half * 2, 1, tone.body);
      if (r > 0 && r < roofH - 1 && s > 1) for (let i2 = cx - half + ((r * 2) % 3); i2 < cx + half; i2 += 3) R(f, i2, y + r, 1, 1, tone.dark); // tile courses
    }
    R(f, litLeft ? cx - he : cx, y + roofH - 2, he, 1, tone.lit);
    // tips turned up
    R(f, cx - he - 2, y + roofH - 3, 3, 2, tone.body);
    R(f, cx + he - 1, y + roofH - 3, 3, 2, tone.body);
    R(f, cx - he - 3, y + roofH - 5, 1, 3, tone.body);
    R(f, cx + he + 2, y + roofH - 5, 1, 3, tone.body);
    R(f, cx - he + 1, y + roofH - 1, he * 2 - 2, 1, tone.dark); // eave shadow
    // body
    const by = y + roofH;
    const bh = tierH - roofH;
    R(f, cx - hb, by, hb * 2, bh, tone.body);
    R(f, litLeft ? cx - hb : cx + hb - 1, by, 1, bh, tone.lit);
    R(f, cx - hb + 1, by, hb * 2 - 2, 1, tone.dark); // bracket line
    // a door of evening light, slit windows, and a balcony rail
    const dh = Math.max(3, bh - 4);
    R(f, cx - 1, by + 2, s > 1 ? 3 : 2, dh, i % 2 ? tone.dark : tone.glow);
    if (hb > 6) {
      R(f, cx - hb + 2, by + 2, s > 1 ? 2 : 1, dh, tone.dark);
      R(f, cx + hb - (s > 1 ? 4 : 3), by + 2, s > 1 ? 2 : 1, dh, tone.dark);
    }
    if (s > 1 && hb > 11) {
      R(f, cx - Math.round(hb / 2) - 1, by + 3, 2, dh - 1, i % 3 === 1 ? tone.glow : tone.dark);
      R(f, cx + Math.round(hb / 2), by + 3, 2, dh - 1, tone.dark);
    }
    R(f, cx - hb - 1, y + tierH - 1, hb * 2 + 2, 1, tone.dark);
    if (s > 1) for (let i2 = cx - hb; i2 < cx + hb; i2 += 3) R(f, i2, y + tierH - 3, 1, 2, tone.dark);
    y += tierH;
  }
};

/** A little tiered pine for the nearest ridge line. */
const pine = (f: Ctx, x: number, y: number, h: number, col: string, lit: string) => {
  R(f, x, y - h, 1, h, col);
  for (let i = 0; i < h - 2; i++) {
    const w = 1 + Math.floor(((i % 4) + Math.floor(i / 4) * 1.5) * 0.9);
    R(f, x - w, y - h + 1 + i, w * 2 + 1, 1, col);
    if (i % 4 === 0 && w > 0) R(f, x - w, y - h + 1 + i, Math.max(1, w), 1, lit);
  }
};

const paintFar = (f: Ctx) => {
  // four ridges, each a step darker and nearer; the sun sits in the saddle of the first
  ridge(f, 236, [[60, 130, 135, 0.9], [SUN_X, 66, 75, 1], [335, 122, 125, 0.8], [470, 92, 100, 0.5], [588, 112, 105, 0.6]], 1.2, { body: '#86bdb6', lit: '#c4e0c6', fold: '#78b0ae', mist: '#b4d6c8' }, 262);
  ridge(f, 252, [[10, 98, 110, 0.6], [140, 104, 110, 0.8], [282, 52, 70, 0.3], [400, 86, 100, 0.9], [530, 114, 120, 0.6]], 4.1, { body: '#63a5a8', lit: '#92c8bc', fold: '#5697a0', mist: '#96c4bc' }, 276);
  pagoda(f, 290, 222, 6, { body: '#76849a', lit: '#9ea8b0', dark: '#62708a', glow: '#f6d79a' }, true, 1.5);
  // a small hill temple on the other shoulder
  pagoda(f, 498, 176, 3, { body: '#6c93a2', lit: '#8fb4b0', dark: '#5c8496', glow: '#f6d79a' }, true);
  const t3 = ridge(f, 270, [[60, 50, 100, 0.5], [225, 64, 110, 0.9], [350, 40, 90, 0.6], [470, 62, 90, 0.4], [600, 54, 80, 0.8]], 2.6, { body: '#41868e', lit: '#66aaa6', fold: '#357881', mist: '#6fb0ac' }, 292);
  // pines along the third ridge, as specks
  for (let x = 6; x < VW; x += 5 + Math.floor(hash(x, 41) * 9)) {
    if (hash(x, 5) < 0.45) continue;
    const y = (t3[x] ?? 270) + 2;
    pine(f, x, y, 5 + Math.floor(hash(x, 9) * 4), '#357881', '#4f9498');
  }
  const t4 = ridge(f, 296, [[120, 50, 120, 0.7], [300, 34, 100, 0.5], [420, 58, 110, 0.8], [560, 44, 90, 0.6], [0, 30, 70, 0.6]], 5.3, { body: '#2d6c76', lit: '#458c90', fold: '#245c66', mist: '#3f7f86' }, 330);
  for (let x = 3; x < VW; x += 4 + Math.floor(hash(x, 43) * 7)) {
    if (hash(x, 6) < 0.3) continue;
    const y = (t4[x] ?? 296) + 3;
    pine(f, x, y, 7 + Math.floor(hash(x, 10) * 6), '#245c66', '#3b7d82');
  }
};

/* ---------- middle distance: the other halls of the palace, in mist ---------- */

type HallTone = { roof: string; roofLit: string; roofDark: string; wall: string; wallLit: string; post: string; dark: string; glow: string };
const HALL_FAR: HallTone = { roof: '#5a8692', roofLit: '#74a0a4', roofDark: '#4a7684', wall: '#a8c6be', wallLit: '#c0d8c8', post: '#8cb0ae', dark: '#74a0a2', glow: '#f2dfae' };
const HALL_NEAR: HallTone = { roof: '#3c6474', roofLit: '#527c88', roofDark: '#2c5264', wall: '#8eb0ae', wallLit: '#a8c6bc', post: '#6f989c', dark: '#56848c', glow: '#f6d898' };

/** One sweeping hip roof, flat: the eave line curves up to the corner tips. */
const farRoof = (c: Ctx, x: number, y: number, w: number, h: number, t: HallTone) => {
  const topHalf = w * 0.3;
  for (let r = 0; r < h; r++) {
    const k = r / (h - 1);
    const half = Math.round(topHalf + (w / 2 - topHalf) * k ** 1.9);
    const cx = x + w / 2;
    R(c, cx - half, y + r, half * 2, 1, t.roof);
    // tile courses: one lit pixel in four, staggered so the roof reads as tiled
    for (let i = Math.ceil((cx - half) / 4) * 4; i < cx + half; i += 4) if ((r + (i >> 2)) % 2 === 0) R(c, i, y + r, 1, 1, t.roofLit);
  }
  const cx = Math.round(x + w / 2);
  const th = Math.round(topHalf);
  // ridge beam with owl-tail ends
  R(c, cx - th - 1, y - 2, th * 2 + 2, 2, t.roofDark);
  R(c, cx - th - 1, y - 2, th * 2 + 2, 1, t.roofLit);
  R(c, cx - th - 2, y - 4, 2, 4, t.roofDark);
  R(c, cx + th, y - 4, 2, 4, t.roofDark);
  R(c, cx - th - 3, y - 5, 2, 2, t.roofDark);
  R(c, cx + th + 1, y - 5, 2, 2, t.roofDark);
  // eave: dark edge, lit lip, tips turned up
  R(c, x, y + h - 1, w, 1, t.roofDark);
  R(c, x - 2, y + h - 2, 3, 1, t.roofDark);
  R(c, x + w - 1, y + h - 2, 3, 1, t.roofDark);
  R(c, x - 4, y + h - 3, 3, 1, t.roofDark);
  R(c, x + w + 1, y + h - 3, 3, 1, t.roofDark);
  R(c, x - 5, y + h - 5, 2, 2, t.roofDark);
  R(c, x + w + 3, y + h - 5, 2, 2, t.roofDark);
  R(c, x + 2, y + h - 2, w - 4, 1, t.roofLit);
};

const farHall = (c: Ctx, x: number, baseY: number, w: number, tiers: number, t: HallTone, seed: number, grand = false) => {
  // terrace
  R(c, x - 8, baseY - 5, w + 16, 5, t.post);
  R(c, x - 8, baseY - 5, w + 16, 1, t.wallLit);
  for (let i = x - 6; i < x + w + 8; i += 6) R(c, i, baseY - 3, 1, 3, t.dark);
  let y = baseY - 5;
  const inset = grand ? 22 : 15;
  for (let k = 0; k < tiers; k++) {
    const tw = w - k * inset * 2;
    const tx = x + k * inset;
    const bodyH = grand ? (k === 0 ? 24 : 14) : k === 0 ? 17 : 11;
    const roofH = grand ? (k === tiers - 1 ? 24 : 15) : k === tiers - 1 ? 13 : 9;
    // body
    R(c, tx + 5, y - bodyH, tw - 10, bodyH, t.wall);
    R(c, tx + 5, y - bodyH, tw - 10, 2, t.dark); // shadow under the eave
    for (let i = tx + 5; i < tx + tw - 5; i += 2) R(c, i, y - bodyH + 2, 1, 1, t.dark); // bracket row
    const bays = Math.max(2, Math.round((tw - 10) / (grand ? 17 : 13)));
    const bw = (tw - 12) / bays;
    for (let b = 0; b <= bays; b++) {
      const px = Math.round(tx + 5 + b * bw);
      R(c, px, y - bodyH + 3, 2, bodyH - 3, t.post);
      R(c, px, y - bodyH + 3, 1, bodyH - 3, t.dark);
      if (b < bays) {
        // a lattice window in each bay; a few are lit
        const wx = px + 4;
        const ww = Math.round(bw) - 6;
        const lit = hash(b + k * 7, seed) > 0.6;
        if (ww > 2) {
          R(c, wx, y - bodyH + 5, ww, bodyH - 9, lit ? t.glow : t.dark);
          R(c, wx + Math.floor(ww / 2), y - bodyH + 5, 1, bodyH - 9, t.post);
          R(c, wx, y - bodyH + 5 + Math.floor((bodyH - 9) / 2), ww, 1, t.post);
        }
      }
    }
    R(c, tx + 3, y - 2, tw - 6, 2, t.post); // balcony / sill
    R(c, tx + 3, y - 2, tw - 6, 1, t.wallLit);
    y -= bodyH;
    farRoof(c, tx - (grand ? 10 : 6), y - roofH + 1, tw + (grand ? 20 : 12), roofH, t);
    y -= roofH + 1;
    if (k < tiers - 1) y += 2;
  }
};

/** The high stone terrace the great hall stands on: plain wall, a balustrade, one flight of steps. */
const podium = (c: Ctx, x: number, y: number, w: number, h: number, t: HallTone) => {
  R(c, x, y, w, h, t.post);
  R(c, x, y, w, 1, t.wallLit);
  R(c, x, y + 1, w, 1, t.wall);
  for (let j = y + 8; j < y + h; j += 7) R(c, x, j, w, 1, t.dark); // stone courses
  for (let i = x + 3; i < x + w - 2; i += 9) {
    R(c, i, y - 5, 2, 5, t.wall); // baluster posts
    R(c, i, y - 6, 2, 1, t.wallLit);
  }
  R(c, x, y - 3, w, 1, t.wall); // rail
  const sx = Math.round(x + w / 2 - 12);
  R(c, sx, y - 6, 24, h + 6, t.wall);
  for (let j = y - 4; j < y + h; j += 3) R(c, sx, j, 24, 1, t.dark); // steps
  R(c, sx - 2, y - 6, 2, h + 6, t.dark);
  R(c, sx + 24, y - 6, 2, h + 6, t.dark);
};

/** A long wall with a tiled cap that ties the distant halls together. */
const farWall = (c: Ctx, x: number, y: number, w: number, t: HallTone) => {
  R(c, x, y, w, 12, t.wall);
  R(c, x, y + 8, w, 4, t.post);
  R(c, x - 2, y - 4, w + 4, 4, t.roof);
  R(c, x - 2, y - 4, w + 4, 1, t.roofLit);
  R(c, x - 2, y - 1, w + 4, 1, t.roofDark);
  for (let i = x; i < x + w; i += 3) R(c, i, y - 3, 1, 2, t.roofDark);
  for (let i = x + 10; i < x + w - 6; i += 22) R(c, i, y, 2, 12, t.dark);
};

type LeafTone = { dark: string; mid: string; lit: string };
/** A round crown of leaves in three tones, lit from the upper left. */
const crown = (c: Ctx, cx: number, cy: number, r: number, t: LeafTone, seed: number) => {
  cx = Math.round(cx);
  cy = Math.round(cy);
  r = Math.round(r);
  disc(c, cx, cy, r, t.dark);
  disc(c, cx - Math.round(r * 0.22), cy - Math.round(r * 0.28), Math.round(r * 0.66), t.mid);
  for (let dy = -r; dy <= 0; dy++) {
    for (let dx = -r; dx <= r * 0.4; dx++) {
      const d = Math.hypot(dx + r * 0.3, dy + r * 0.4);
      if (d < r * 0.5 && hash(cx + dx, cy + dy + seed) > 0.55 && ((dx + dy) & 1) === 0) R(c, cx + dx, cy + dy, 2, 1, t.lit);
    }
  }
  // leaf notches so the outline is not a perfect circle
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + hash(i, seed) * 0.6;
    R(c, cx + Math.cos(a) * (r + 0.5) - 1, cy + Math.sin(a) * (r + 0.5) - 1, 3, 2, t.dark);
  }
};

/** A solid bank of mist: flat colour, a wavy top, and only two or three dithered rows where it thins out. */
const mistBank = (c: Ctx, y0: number, y1: number, col: string, seed: number) => {
  for (let x = 0; x < VW; x++) {
    const top = y0 + Math.round(2.5 * wave(x, 2, seed) + 1.5 * wave(x, 5, seed * 2.3));
    R(c, x, top, 1, y1 - top, col);
    if (bayer(x, top - 1) < 0.6) R(c, x, top - 1, 1, 1, col);
    if (bayer(x, top - 2) < 0.3) R(c, x, top - 2, 1, 1, col);
  }
};

/** A lens of mist lying across the foot of a hall: solid, with a one-row dithered crest. */
const mistWisp = (c: Ctx, x: number, y: number, w: number, h: number, col: string) => {
  for (let i = 0; i < w; i++) {
    const env = Math.sin((Math.PI * i) / w);
    const hh = Math.round(h * env);
    if (hh < 1) continue;
    const top = y - (hh >> 1);
    R(c, x + i, top, 1, hh, col);
    if (env > 0.35 && bayer(x + i, top - 1) < 0.5) R(c, x + i, top - 1, 1, 1, col);
  }
};

/** A continuous clipped hedge: lumpy top, a lit rim, shadow gathering under every lump. */
const hedge = (c: Ctx, y0: number, t: LeafTone, seed: number) => {
  const tops: number[] = [];
  for (let x = 0; x < VW; x++) tops.push(y0 + 6);
  for (let lx = 0; lx < VW; lx += 11 + Math.floor(hash(lx, seed) * 8)) {
    const r = 8 + Math.floor(hash(lx, seed + 1) * 7);
    const cy = y0 + 8 + Math.floor(hash(lx, seed + 2) * 4);
    for (let dx = -r; dx <= r; dx++) {
      const x = (((lx + dx) % VW) + VW) % VW;
      const top = cy - Math.round(Math.sqrt(r * r - dx * dx));
      if (top < (tops[x] ?? 0)) tops[x] = top;
    }
  }
  for (let x = 0; x < VW; x++) {
    const y = tops[x] ?? y0;
    const prev = tops[(x + VW - 1) % VW] ?? y;
    const next = tops[(x + 1) % VW] ?? y;
    R(c, x, y, 1, VH - y, t.mid);
    // shadow fills the lower body and the notches between lumps
    const sh = Math.max(y + 5, y0 + 9 + Math.round(2 * wave(x, 11, seed)));
    R(c, x, sh + 1, 1, VH - sh, t.dark);
    if (bayer(x, sh) < 0.5) R(c, x, sh, 1, 1, t.dark);
    if (y > prev && y > next) R(c, x, y, 1, 4, t.dark);
    // lit rim on the side of each lump that faces the low sun
    if (y <= prev) R(c, x, y, 1, y < prev ? 2 : 1, t.lit);
    else R(c, x, y, 1, 1, t.dark);
    if (hash(x, seed + 9) > 0.86 && y + 3 < sh) R(c, x, y + 3, 2, 1, t.lit);
  }
};

const paintMid = (m: Ctx) => {
  // the farther court, pale with distance
  wrapped((ox) => {
    farWall(m, ox + 150, 248, 150, HALL_FAR);
    farHall(m, ox + 196, 250, 96, 2, HALL_FAR, 3);
    farHall(m, ox + 318, 252, 70, 1, HALL_FAR, 5);
  });
  const farTrees: LeafTone = { dark: '#4a8a8a', mid: '#5b9c96', lit: '#74b2a4' };
  for (let x = -6; x < VW + 10; x += 11) {
    const r = 7 + hash(x, 3) * 6;
    wrapped((ox) => crown(m, ox + x + hash(x, 2) * 5, 260 - hash(x, 7) * 5, r, farTrees, x));
  }
  R(m, 0, 260, VW, VH - 260, '#4a8a8a');
  mistBank(m, 266, 280, '#a4cabc', 0.7);
  // the nearer court: a hall behind the relay station, a linking wall, and the great hall on its high terrace
  wrapped((ox) => {
    farWall(m, ox + 176, 270, 236, HALL_NEAR);
    farHall(m, ox + 22, 280, 150, 2, HALL_NEAR, 11);
    podium(m, ox + 396, 236, 214, 50, HALL_NEAR);
    farHall(m, ox + 410, 236, 186, 2, HALL_NEAR, 17, true);
    mistWisp(m, ox + 150, 281, 150, 5, '#a4cabc');
  });
  const nearTrees: LeafTone = { dark: '#2c6668', mid: '#377878', lit: '#4c9088' };
  for (let x = -10; x < VW + 14; x += 13) {
    const r = 9 + hash(x, 13) * 6;
    wrapped((ox) => crown(m, ox + x + hash(x, 12) * 6, 284 - hash(x, 17) * 7, r, nearTrees, x + 99));
  }
  R(m, 0, 286, VW, VH - 286, '#2c6668');
  // a dark hedge closes the orchard off from the halls, so the lychee crowns stand clear of them
  hedge(m, 286, { dark: '#274f44', mid: '#33644f', lit: '#467a5c' }, 23);
};

/* ---------- nearest of all: flat blue-black shapes that frame the view ---------- */

const NIGHT = '#0e1420';
const FORE_K = 1.35; // how much faster than the room this layer slides

/** One broad pointed leaf: full where it leaves the bush, widest a third of the way out, curling to a point. */
const leafBlade = (g: Ctx, x: number, y: number, ang: number, len: number, wid: number, bend: number) => {
  let px = x;
  let py = y;
  let a = ang;
  for (let s = 0; s < len; s++) {
    const k = s / len;
    const w = Math.max(1, Math.round(wid * Math.sin(Math.PI * (0.22 + 0.78 * k ** 0.85))));
    R(g, Math.round(px - w / 2), Math.round(py - w / 2), w, w, NIGHT);
    px += Math.cos(a);
    py -= Math.sin(a);
    a -= bend / len;
  }
};

/** A bush of broad leaves, h pixels tall: a solid mound, and pointed leaves fanning out of it. */
const frond = (g: Ctx, cx: number, h: number, seed: number) => {
  const rw = Math.round(h * 0.5);
  const mh = h * 0.5;
  for (let dx = -rw; dx <= rw; dx++) {
    const hh = Math.round(mh * Math.sqrt(1 - (dx / (rw + 0.5)) ** 2));
    R(g, cx + dx, VH - hh, 1, hh, NIGHT);
  }
  const n = 7 + Math.floor(hash(seed, 1) * 3);
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    const a = Math.PI * (0.93 - 0.86 * u) + (hash(seed, i + 2) - 0.5) * 0.2;
    const up = Math.sin(a);
    const len = h * (0.42 + 0.26 * up) * (0.82 + 0.3 * hash(seed, i + 9));
    const ox = cx + Math.cos(a) * rw * 0.7;
    const oy = VH - 2 - up * mh * 0.7;
    leafBlade(g, ox, oy, a, len, Math.max(3, Math.round(h * 0.17)), (u - 0.5) * 1.5);
  }
};

/** A lantern's glow as two flat rings, the outer edge of each broken by an ordered dither. */
const ringHalo = (g: Ctx, x: number, y: number) => {
  for (let dy = -13; dy <= 13; dy++) for (let dx = -13; dx <= 13; dx++) {
    const d = Math.hypot(dx, dy) + (bayer(x + dx, y + dy) - 0.5) * 0.9;
    if (d < 7.5) R(g, x + dx, y + dy, 1, 1, 'rgba(255,170,84,0.34)');
    else if (d < 11.5) R(g, x + dx, y + dy, 1, 1, 'rgba(255,150,70,0.16)');
  }
};

const gateLantern = (g: Ctx, x: number, y: number, drop: number) => {
  R(g, x, y - drop, 1, drop, NIGHT);
  R(g, x - 1, y, 3, 1, PAL.goldDark);
  R(g, x - 2, y + 1, 5, 1, '#a02410');
  R(g, x - 3, y + 2, 7, 6, '#a02410');
  R(g, x - 2, y + 8, 5, 1, '#a02410');
  R(g, x - 2, y + 2, 5, 6, '#e2401c');
  R(g, x - 1, y + 1, 3, 8, '#e2401c');
  R(g, x - 1, y + 2, 3, 6, '#ff7a3a');
  R(g, x, y + 3, 1, 4, '#ffd27a');
  R(g, x + 2, y + 2, 1, 6, '#c2321a'); // rib in shade
  R(g, x - 1, y + 9, 3, 1, PAL.goldDark);
  R(g, x, y + 10, 1, 3, PAL.gold);
};

/**
 * A roofed gate in silhouette, 162 px across: swept roof with upturned tips,
 * two thick posts, a tie beam, and small lit lanterns hanging under the beam.
 */
const gate = (g: Ctx, cx: number) => {
  const top = VH - 150;
  const lamps: [number, number][] = [[-54, 5], [-18, 4], [0, 9], [18, 5], [54, 7]];
  const beamY = top + 46;
  for (const [dx, drop] of lamps) ringHalo(g, cx + dx, beamY + 5 + drop + 5);
  // roof: a concave sweep from the short ridge out to the eaves
  for (let r = 0; r < 26; r++) {
    const half = Math.round(18 + 55 * (r / 25) ** 1.7);
    R(g, cx - half, top + r, half * 2, 1, NIGHT);
  }
  R(g, cx - 73, top + 26, 146, 5, NIGHT); // eave board
  for (const sgn of [-1, 1]) {
    // upturned tips, stepping up and out
    const e = cx + sgn * 73;
    R(g, sgn > 0 ? e : e - 4, top + 23, 4, 6, NIGHT);
    R(g, sgn > 0 ? e + 3 : e - 7, top + 20, 4, 6, NIGHT);
    R(g, sgn > 0 ? e + 6 : e - 9, top + 16, 3, 6, NIGHT);
    R(g, sgn > 0 ? e + 8 : e - 10, top + 12, 2, 6, NIGHT);
    // ridge end: an owl-tail finial
    const rr = cx + sgn * 18;
    R(g, sgn > 0 ? rr - 1 : rr - 3, top - 4, 4, 5, NIGHT);
    R(g, sgn > 0 ? rr + 1 : rr - 4, top - 7, 3, 4, NIGHT);
    // post, its bracket arms under the eave, and a plinth
    const px = cx + sgn * 36 - 5;
    R(g, px, top + 30, 10, VH - top - 30, NIGHT);
    R(g, px - 3, top + 31, 16, 3, NIGHT);
    R(g, px - 6, top + 31, 22, 1, NIGHT);
    R(g, px - 2, top + 34, 14, 2, NIGHT);
    R(g, px - 2, VH - 9, 14, 9, NIGHT);
    R(g, px - 1, VH - 12, 12, 3, NIGHT);
    // tie-beam end, cut on the slant in two steps
    const be = cx + sgn * 64;
    R(g, sgn > 0 ? be : be - 3, beamY + 1, 3, 3, NIGHT);
  }
  R(g, cx - 14, top - 1, 28, 2, NIGHT); // ridge beam
  R(g, cx - 64, beamY, 128, 5, NIGHT); // tie beam
  R(g, cx - 31, top + 38, 62, 2, NIGHT); // upper rail between the posts
  for (let i = -26; i <= 24; i += 10) R(g, cx + i, top + 40, 2, 6, NIGHT); // its struts
  for (const [dx, drop] of lamps) gateLantern(g, cx + dx, beamY + 5 + drop, drop);
};

// Where things stand that the foreground must never hide, in room pixels:
// the three low letterbox brackets, both ladders, the high eave jar and the exit door.
const KEEP_CLEAR = [64, 100, 131, 133, 139, 149, 157].map((t) => t * U);
// Water the courier has to judge: the ford and the spring pool.
const KEEP_LOW: [number, number][] = [[26 * U, 35 * U], [114 * U, 126 * U]];

/** The stretch of this layer that can ever lie over a room object while that object is on screen. */
const shadowOf = (x0: number, x1: number): [number, number] => [FORE_K * x0 - (FORE_K - 1) * VW, FORE_K * x1];

const paintFore = (g: Ctx, W: number) => {
  // a low dark verge along the whole edge
  for (let x = 0; x < W; x += 2) {
    const hgt = 5 + Math.round(1.4 * Math.sin(x * 0.045) + 1.1 * Math.sin(x * 0.117 + 2) + hash(x, 61));
    R(g, x, VH - hgt, 2, hgt, NIGHT);
    if (hash(x, 63) > 0.9) R(g, x, VH - hgt - 2, 1, 2, NIGHT);
  }
  const clear = KEEP_CLEAR.map((wx) => shadowOf(wx - 40, wx + U + 40));
  const low = KEEP_LOW.map(([a, b]) => shadowOf(a, b));
  const within = (zs: [number, number][], f: number, pad: number) => zs.some(([a, b]) => f + pad > a && f - pad < b);
  // gates stand only where nothing they could cover is in play: the left end of the road,
  // the empty wall before the first bracket, and the open court after the palace gate
  // only the gate at the very start: playing showed the others hid the horse at the
  // moment of the saddle throw and the courier in the first court
  const gates = [-4].filter((cx) => !within(clear, cx, 81));
  // frond clumps: three or four to a screen, tall only where the ground below them is all they cover
  const clumps: [number, number][] = [];
  for (let f = 96; f < W - 30; f += 150 + Math.floor(hash(f, 71) * 70)) {
    if (gates.some((cx) => Math.abs(f - cx) < 100)) continue;
    const tall = within(low, f, 20) ? 15 : within(clear, f, 24) ? 26 : 30 + Math.floor(hash(f, 73) * 7);
    clumps.push([f, tall + Math.floor(hash(f, 75) * 3)]);
  }
  // planting at the feet of every gate, and in the corners where the camera comes to rest
  for (const cx of gates) clumps.push([cx - 92, 30], [cx - 70, 36], [cx + 68, 36], [cx + 92, 28]);
  clumps.push([606, 36], [634, 28], [W - VW + 4, 32], [W - VW + 30, 24], [W - 36, 22], [W - 8, 28]);
  for (const cx of gates) gate(g, cx);
  clumps.forEach(([f, h], i) => frond(g, f, h, i * 7 + 3));
};

/* ---------- baking and scrolling ---------- */

export type Backdrop = { sky: HTMLCanvasElement; clouds: HTMLCanvasElement; far: HTMLCanvasElement; mid: HTMLCanvasElement; fore: HTMLCanvasElement };

/** roomPx: the room's width in pixels; the foreground is one long strip made to that length, so nothing in it repeats. */
export const bakeBackdrop = (roomPx = 160 * U): Backdrop => {
  const [sky, s] = canvasOf(VW, VH);
  paintSky(s);
  const [clouds, k] = canvasOf(VW, VH);
  paintClouds(k);
  const [far, f] = canvasOf(VW, VH);
  paintFar(f);
  const [mid, m] = canvasOf(VW, VH);
  paintMid(m);
  const W = Math.ceil(Math.max(0, roomPx - VW) * FORE_K) + VW;
  const [fore, g] = canvasOf(W, VH);
  paintFore(g, W);
  return { sky, clouds, far, mid, fore };
};

const strip = (c: Ctx, cv: HTMLCanvasElement, offset: number) => {
  const W = cv.width;
  const o = ((Math.round(offset) % W) + W) % W;
  c.drawImage(cv, -o, 0);
  if (o > W - VW) c.drawImage(cv, W - o, 0);
};

export const paintBackdrop = (c: Ctx, b: Backdrop, camPx: number) => {
  c.drawImage(b.sky, 0, 0);
  // the clouds drift on the evening wind, and slide a little as the courier travels
  strip(c, b.clouds, camPx * 0.045 + performance.now() * 0.0012);
  strip(c, b.far, camPx * 0.08);
  strip(c, b.mid, camPx * 0.25);
};
export const paintForeground = (c: Ctx, b: Backdrop, camPx: number) => strip(c, b.fore, camPx * FORE_K);

/* ---------- light ---------- */

// Dusk is a tint that MULTIPLIES the picture, laid in flat bands (so plaster
// turns warm beige-grey but keeps all its drawing). Lanterns and windows lift
// the tint in small stepped pools, never past a cap, so a lit wall stays
// cream and never burns out. Glow is two flat rings, not a soft falloff.

type Sprite = { cv: HTMLCanvasElement; ox: number; oy: number };

/**
 * Bake a light shape in hard steps. level(dx, dy) says how deep inside the
 * shape a pixel lies: below 1 is outside, 1..2 the outer step, 2 and up the
 * inner one. Where the level crosses a whole number, an ordered dither breaks the edge.
 */
const stepSprite = (w: number, h: number, ox: number, oy: number, fills: string[], level: (dx: number, dy: number) => number): Sprite => {
  const [cv, c] = canvasOf(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = level(x - ox, y - oy);
    if (v < 0.5) continue;
    const n = Math.min(fills.length, Math.floor(v + (bayer(x, y) - 0.5) * 0.36));
    const col = fills[n - 1];
    if (n >= 1 && col) R(c, x, y, 1, 1, col);
  }
  return { cv, ox, oy };
};

const sprites = new Map<string, Sprite>();
const sprite = (key: string, make: () => Sprite): Sprite => {
  let s = sprites.get(key);
  if (!s) {
    s = make();
    sprites.set(key, s);
  }
  return s;
};
const put = (c: Ctx, s: Sprite, x: number, y: number) => c.drawImage(s.cv, Math.round(x) - s.ox, Math.round(y) - s.oy);

const LIFT = ['rgb(16,18,18)', 'rgb(34,38,38)']; // what a light gives back to the dusk tint: half, then all
const CAP = 'rgb(250,243,230)'; // the brightest the tint may ever get: a lit white wall stays about #e6d6bc

/** A lantern's pool: an oval that hangs lower than it rises. */
const ovalLevel = (rx: number, up: number, down: number) => (dx: number, dy: number) => {
  const e = Math.hypot(dx / rx, dy / (dy < 0 ? up : down));
  return 1 + (1 - e) / 0.45;
};
const lanternLift = (r: number) =>
  sprite(`ll${r}`, () => {
    const rx = Math.round(r * 0.72);
    const up = Math.round(r * 0.42);
    const down = Math.round(r * 0.86);
    return stepSprite(rx * 2 + 5, up + down + 5, rx + 2, up + 2, LIFT, ovalLevel(rx, up, down));
  });
const lanternHalo = (r: number, col: string) =>
  sprite(`lh${r}${col}`, () => {
    const rx = Math.round(r * 0.56);
    const ry = Math.round(r * 0.5);
    return stepSprite(rx * 2 + 5, ry * 2 + 5, rx + 2, ry + 2, [`rgba(${col},0.07)`, `rgba(${col},0.15)`], ovalLevel(rx, ry, ry));
  });

/** A window: the lattice itself at full strength, and one stepped band of light on the wall under the sill. */
const windowLevel = (r: number) => {
  const half = Math.round(r * 0.66) + 2;
  const sill = half + 9;
  return (dx: number, dy: number) => {
    const ax = Math.abs(dx);
    if (ax <= half && Math.abs(dy) <= half) return 2.5;
    if (dy < sill || ax > half + 3) return 0;
    return Math.min(2.5, 1 + (sill + 20 - dy) / 10) - Math.max(0, ax - half) * 0.3;
  };
};
const windowLift = (r: number) =>
  sprite(`wl${r}`, () => {
    const half = Math.round(r * 0.66) + 2;
    return stepSprite(half * 2 + 9, half * 2 + 36, half + 4, half + 2, LIFT, windowLevel(r));
  });
const windowHalo = (r: number, col: string) =>
  sprite(`wh${r}${col}`, () => {
    const half = Math.round(r * 0.66) + 2;
    const lvl = windowLevel(r);
    return stepSprite(half * 2 + 9, half * 2 + 36, half + 4, half + 2, [`rgba(${col},0.05)`, `rgba(${col},0.1)`], (dx, dy) => (dy <= half ? 0 : lvl(dx, dy)));
  });

/**
 * The open door: its inside held to pale yellow, and a flat wedge of light
 * in two steps that falls from the lintel down and to the left, over wall and floor.
 */
const DOOR_REACH = 78;
const doorWedge = () =>
  sprite('door', () => {
    const top = -34; // lintel, measured from the light
    const floor = 22;
    const H = floor - top;
    const left = -22; // outer edge of the door frame
    const depth = 120; // far enough down to run off the bottom of the screen
    const reach = Math.ceil((DOOR_REACH * (depth - top)) / H);
    return stepSprite(reach + 46, depth - top, reach + 22, -top, ['rgb(248,220,166)', 'rgb(255,236,156)'], (dx, dy) => {
      if (dx > 22) return 0;
      if (dx >= left) return dy >= top + 4 ? 2.5 : 0; // the doorway and the floor right under it
      const u = left - dx;
      const v = (dy - top) / H;
      const outer = v - u / DOOR_REACH;
      const inner = v - u / (DOOR_REACH * 0.52);
      if (inner > -0.03) return 2 + Math.max(-0.5, Math.min(0.5, inner * 9));
      return 1 + Math.max(-1, Math.min(0.49, outer * 9));
    });
  });

let lightLayer: [HTMLCanvasElement, Ctx] | null = null;
let ambient: HTMLCanvasElement | null = null;

// the dusk tint by height: clear above, warm beige over the walls, deeper at the ground
const TINT: [number, [number, number, number]][] = [
  [0, [255, 246, 236]],
  [92, [240, 226, 212]],
  [206, [228, 211, 197]],
  [298, [214, 197, 186]],
];

const bakeAmbient = (): HTMLCanvasElement => {
  const [cv, a] = canvasOf(VW, VH);
  const rgb = (t: [number, number, number]) => `rgb(${t[0]},${t[1]},${t[2]})`;
  TINT.forEach(([y, t], i) => {
    const nextY = TINT[i + 1]?.[0] ?? VH;
    R(a, 0, y, VW, nextY - y, rgb(t));
    const next = TINT[i + 1]?.[1];
    if (!next) return;
    // three dithered rows carry one band into the next
    for (let d = 0; d < 3; d++) for (let x = 0; x < VW; x++) if (bayer(x, nextY - 3 + d) < 0.25 + d * 0.25) R(a, x, nextY - 3 + d, 1, 1, rgb(next));
  });
  // a gentle vignette in two steps: the corners sink a little into evening
  a.globalCompositeOperation = 'multiply';
  for (let y = 0; y < VH; y++) for (let x = 0; x < VW; x++) {
    const d = Math.hypot((x - VW / 2) / (VW * 0.58), (y - VH * 0.5) / (VH * 0.68)) + (bayer(x, y) - 0.5) * 0.05;
    if (d < 0.9) {
      if (x < VW / 2) x = VW - x - 1; // the middle of a row needs no test
      continue;
    }
    R(a, x, y, 1, 1, d < 1.04 ? 'rgb(236,226,234)' : 'rgb(214,202,220)');
  }
  a.globalCompositeOperation = 'source-over';
  return cv;
};

const isDoor = (li: Light) => li.r >= 80;
const isWindow = (li: Light) => li.r >= 40 && li.r < 80;

/** Dusk falls over everything; lanterns and windows push it back. */
export const paintLight = (c: Ctx, lights: Light[], camPx: number, t: number) => {
  lightLayer ??= canvasOf(VW, VH);
  ambient ??= bakeAmbient();
  const [cv, l] = lightLayer;
  l.globalCompositeOperation = 'source-over';
  l.globalAlpha = 1;
  l.drawImage(ambient, 0, 0);
  l.globalCompositeOperation = 'lighter';
  for (const li of lights) {
    const x = li.x - camPx;
    if (x < -80 || x > VW + 80 || isDoor(li)) continue;
    l.globalAlpha = 0.92 + 0.08 * Math.sin(t * 7 + li.x);
    put(l, isWindow(li) ? windowLift(li.r) : lanternLift(li.r), x, li.y);
  }
  l.globalAlpha = 1;
  l.globalCompositeOperation = 'darken';
  l.fillStyle = CAP;
  l.fillRect(0, 0, VW, VH);
  l.globalCompositeOperation = 'source-over';
  for (const li of lights) {
    const x = li.x - camPx;
    if (isDoor(li) && x > -40 && x < VW + 220) put(l, doorWedge(), x, li.y);
  }
  c.globalCompositeOperation = 'multiply';
  c.drawImage(cv, 0, 0);
  // glow: two flat warm rings round each lantern, one warm band under each window
  c.globalCompositeOperation = 'lighter';
  for (const li of lights) {
    const x = li.x - camPx;
    if (x < -80 || x > VW + 80 || isDoor(li)) continue;
    c.globalAlpha = 0.88 + 0.12 * Math.sin(t * 7 + li.x);
    put(c, isWindow(li) ? windowHalo(li.r, li.col) : lanternHalo(li.r, li.col), x, li.y);
  }
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-over';
};
