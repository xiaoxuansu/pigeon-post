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

// Soft humps in flat tones, paler with distance: no modelling, only a one-pixel
// pale rim along the crest and a band of haze lying over the foot of each layer.
type Hump = [number, number, number, number, number]; // centre x, height, reach to the left, reach to the right, flat share of the top 0..1
type RidgeTone = { body: string; rim: string; haze: string };

const ridgeTop = (x: number, base: number, humps: Hump[], seed: number) => {
  let h = 0;
  for (const [cx, ph, hl, hr, flat] of humps) {
    let d = x - cx;
    if (d > VW / 2) d -= VW;
    if (d < -VW / 2) d += VW;
    const u = Math.abs(d) / (d < 0 ? hl : hr);
    if (u >= 1) continue;
    // a level top, then a rounded shoulder that eases out at the foot
    const v = u <= flat ? 1 : 0.5 + 0.5 * Math.cos((Math.PI * (u - flat)) / (1 - flat));
    h = Math.max(h, ph * v);
  }
  h += 2 * wave(x, 5, seed) + 1.5 * wave(x, 11, seed * 2.1);
  // stepped: the crest moves in treads of one unit
  return Math.round(base - Math.max(0, h));
};

const ridge = (f: Ctx, base: number, humps: Hump[], seed: number, t: RidgeTone, hazeH = 26) => {
  const tops: number[] = [];
  for (let x = 0; x < VW; x++) tops.push(ridgeTop(x, base, humps, seed));
  for (let x = 0; x < VW; x++) {
    const y = tops[x] ?? base;
    R(f, x, y, 1, VH - y, t.body);
    R(f, x, y, 1, 0.5, t.rim);
    // where the crest steps, the rim turns the corner with it
    const prev = tops[(x + VW - 1) % VW] ?? y;
    const next = tops[(x + 1) % VW] ?? y;
    if (prev > y) R(f, x, y, 0.5, Math.min(2, prev - y), t.rim);
    if (next > y) R(f, x + 0.5, y, 0.5, Math.min(2, next - y), t.rim);
  }
  // haze over the foot, in two dithered steps and a solid sill
  const y0 = base - hazeH;
  const a = Math.round(hazeH * 0.42);
  const b = Math.round(hazeH * 0.8);
  for (let x = 0; x < VW; x++) {
    const top = tops[x] ?? base;
    const lift = Math.round(2 * wave(x, 3, seed + 0.5) + wave(x, 7, seed * 1.3));
    for (let j = 0; j < hazeH; j += 0.5) {
      const y = y0 + j + lift;
      if (y <= top + 3) continue;
      const k = j < a ? 0.25 : j < b ? 0.5 : 0.8;
      // the dither is laid at real-pixel size, so the haze reads as a tone and not as a pattern
      if (bayer(x * 2, y * 2) < k) R(f, x, y, 0.5, 0.5, t.haze);
      if (bayer(x * 2 + 1, y * 2) < k) R(f, x + 0.5, y, 0.5, 0.5, t.haze);
    }
    R(f, x, base + lift, 1, 6, t.haze);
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
  // three mountain layers, each a step deeper and nearer; the sun sits in the saddle of the first
  ridge(f, 238, [[52, 138, 150, 118, 0.07], [SUN_X, 58, 84, 80, 0.22], [338, 112, 104, 96, 0.12], [432, 84, 80, 96, 0.3], [584, 100, 112, 104, 0.1]], 1.2, { body: '#a2cbc4', rim: '#c8e4d2', haze: '#cfe6d2' }, 30);
  ridge(f, 254, [[4, 84, 120, 150, 0.2], [146, 102, 124, 96, 0.1], [282, 48, 84, 90, 0.34], [404, 80, 104, 124, 0.24], [536, 116, 134, 104, 0.06]], 4.1, { body: '#74aeae', rim: '#98cabe', haze: '#a9d0c6' }, 28);
  pagoda(f, 290, 222, 6, { body: '#76849a', lit: '#9ea8b0', dark: '#62708a', glow: '#f6d79a' }, true, 1.5);
  // a small hill temple on the other shoulder
  pagoda(f, 498, 176, 3, { body: '#6c93a2', lit: '#8fb4b0', dark: '#5c8496', glow: '#f6d79a' }, true);
  const t3 = ridge(f, 272, [[66, 54, 124, 110, 0.3], [226, 68, 118, 132, 0.2], [352, 40, 100, 90, 0.4], [470, 62, 100, 96, 0.26], [602, 54, 92, 100, 0.3]], 2.6, { body: '#4a8d93', rim: '#6eaea8', haze: '#84b9b2' }, 22);
  // pines along the third layer, as specks
  for (let x = 6; x < VW; x += 5 + Math.floor(hash(x, 41) * 9)) {
    if (hash(x, 5) < 0.45) continue;
    const y = (t3[x] ?? 270) + 2;
    pine(f, x, y, 5 + Math.floor(hash(x, 9) * 4), '#3d7f87', '#5a9a9c');
  }
  // wooded foothills close the mountains off from the palace
  const t4 = ridge(f, 298, [[120, 46, 130, 120, 0.3], [300, 32, 100, 110, 0.4], [420, 54, 110, 110, 0.3], [560, 42, 96, 96, 0.4], [0, 30, 80, 80, 0.4]], 5.3, { body: '#2f6f78', rim: '#468c90', haze: '#4a8a8e' }, 16);
  for (let x = 3; x < VW; x += 4 + Math.floor(hash(x, 43) * 7)) {
    if (hash(x, 6) < 0.3) continue;
    const y = (t4[x] ?? 296) + 3;
    pine(f, x, y, 7 + Math.floor(hash(x, 10) * 6), '#245c66', '#3b7d82');
  }
};

/* ---------- middle distance: the other halls of the palace, in mist ---------- */

type HallTone = { roof: string; roofLit: string; roofDark: string; wall: string; wallLit: string; post: string; dark: string; glow: string };
// One haze family per depth: the farther court is a pale teal silhouette with almost no drawing,
// the nearer court is teal in two shade bands with its bays and a few lit windows.
const HALL_FAR: HallTone = { roof: '#6c9aa0', roofLit: '#6c9aa0', roofDark: '#5f8e96', wall: '#8db6b0', wallLit: '#9cc2b8', post: '#8db6b0', dark: '#7ea9a6', glow: '#f2dfae' };
const HALL_NEAR: HallTone = { roof: '#3c6474', roofLit: '#527c88', roofDark: '#2c5264', wall: '#8eb0ae', wallLit: '#a8c6bc', post: '#6f989c', dark: '#56848c', glow: '#f6d898' };

/** One sweeping hip roof, flat: the eave line curves up to the corner tips. */
const farRoof = (c: Ctx, x: number, y: number, w: number, h: number, t: HallTone) => {
  const topHalf = w * 0.3;
  for (let r = 0; r < h; r++) {
    const k = r / (h - 1);
    const half = Math.round(topHalf + (w / 2 - topHalf) * k ** 1.9);
    const cx = x + w / 2;
    R(c, cx - half, y + r, half * 2, 1, t.roof);
    if (t.roofLit === t.roof) continue; // too far off for tiles
    // tiles: hair-fine lit ridges running down the slope, and a darker course line every third row
    for (let i = Math.ceil((cx - half) / 2) * 2; i < cx + half; i += 2) R(c, i, y + r, 0.5, 1, t.roofLit);
    if (r % 3 === 2) R(c, cx - half, y + r + 0.5, half * 2, 0.5, t.roofDark);
  }
  const cx = Math.round(x + w / 2);
  const th = Math.round(topHalf);
  // ridge beam; at each end a thin horn that rises and curls inward
  R(c, cx - th - 1, y - 2, th * 2 + 2, 2, t.roofDark);
  R(c, cx - th - 1, y - 2, th * 2 + 2, 1, t.roofLit);
  R(c, cx - th - 2, y - 5, 2, 5, t.roofDark);
  R(c, cx + th, y - 5, 2, 5, t.roofDark);
  R(c, cx - th - 1, y - 7, 1, 3, t.roofDark);
  R(c, cx + th, y - 7, 1, 3, t.roofDark);
  R(c, cx - th, y - 7, 1, 1, t.roofDark);
  R(c, cx + th - 1, y - 7, 1, 1, t.roofDark);
  // eave: dark edge, lit lip, tips turned up
  R(c, x, y + h - 1, w, 1, t.roofDark);
  R(c, x - 2, y + h - 2, 3, 1, t.roofDark);
  R(c, x + w - 1, y + h - 2, 3, 1, t.roofDark);
  R(c, x - 4, y + h - 3, 3, 1, t.roofDark);
  R(c, x + w + 1, y + h - 3, 3, 1, t.roofDark);
  R(c, x - 5, y + h - 5, 2, 2, t.roofDark);
  R(c, x + w + 3, y + h - 5, 2, 2, t.roofDark);
  R(c, x + 2, y + h - 2, w - 4, 1, t.roofLit);
  // round tile ends along the eave
  if (t.roofLit !== t.roof) for (let i = x + 2; i < x + w - 2; i += 2) R(c, i + 0.5, y + h - 1, 1, 0.5, t.roofLit);
};

const farHall = (c: Ctx, x: number, baseY: number, w: number, tiers: number, t: HallTone, seed: number, grand = false, plain = false) => {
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
    const bays = Math.max(2, Math.round((tw - 10) / (grand ? 17 : 13)));
    const bw = (tw - 12) / bays;
    if (plain) {
      // too far for drawing: one long slot of shade, and a single lit bay
      R(c, tx + 8, y - bodyH + 5, tw - 16, Math.max(2, bodyH - 10), t.dark);
      const lb = Math.floor(hash(k, seed) * bays);
      R(c, Math.round(tx + 8 + lb * bw), y - bodyH + 5, Math.max(3, Math.round(bw) - 4), Math.max(2, bodyH - 10), t.glow);
    } else if (k > 0) {
      // upper storey: one long horizontal slot under the eave, cut by the posts, a stretch of it lit
      for (let i = tx + 5; i < tx + tw - 5; i += 2) R(c, i, y - bodyH + 2, 1, 1, t.dark); // bracket row
      const sy = y - bodyH + 5;
      const sh = Math.max(3, bodyH - 10);
      R(c, tx + 8, sy, tw - 16, sh, t.dark);
      const lb = 1 + Math.floor(hash(k, seed + 2) * Math.max(1, bays - 2));
      R(c, Math.round(tx + 6 + lb * bw), sy, Math.round(bw * (grand ? 2 : 1)), sh, t.glow);
      for (let b = 0; b <= bays; b++) {
        const px = Math.round(tx + 5 + b * bw);
        R(c, px, y - bodyH + 3, 2, bodyH - 3, t.post);
        R(c, px, y - bodyH + 3, 1, bodyH - 3, t.dark);
      }
    } else {
      // ground storey: column bays, each filled with narrow upright bars; two or three glow
      for (let i = tx + 5; i < tx + tw - 5; i += 2) R(c, i, y - bodyH + 2, 1, 1, t.dark); // bracket row
      for (let b = 0; b <= bays; b++) {
        const px = Math.round(tx + 5 + b * bw);
        R(c, px, y - bodyH + 3, 2, bodyH - 3, t.post);
        R(c, px, y - bodyH + 3, 1, bodyH - 3, t.dark);
        if (b >= bays) continue;
        const wx = px + 3;
        const ww = Math.round(bw) - 4;
        const wy = y - bodyH + 5;
        const wh = bodyH - 10;
        if (ww < 3 || wh < 3) continue;
        const lit = hash(b + k * 7, seed) > 0.72;
        R(c, wx, wy, ww, wh, lit ? t.glow : t.dark);
        for (let i = wx + 1; i < wx + ww; i += 1.5) R(c, i, wy, 0.5, wh, lit ? '#d9a860' : t.post); // the bars, hair-fine
        R(c, wx, wy + Math.round(wh / 3), ww, 0.5, lit ? '#d9a860' : t.post); // one rail across them
        R(c, wx, wy + wh, ww, 1, t.wallLit); // sill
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
    farHall(m, ox + 196, 250, 96, 2, HALL_FAR, 3, false, true);
    farHall(m, ox + 318, 252, 70, 1, HALL_FAR, 5, false, true);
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
const FORE_K = 1.15; // how much faster than the room this layer slides
const FORE_H = 176; // only this much of the bottom of the screen is ever touched by the layer, so only that is stored
const GROUND = 32; // the walking line lies this far above the bottom edge

/** One leaf as stepped squares along a curving spine, laid at half-unit steps; `tear` cuts a notch every so many units, as on a banana leaf. */
const blade = (g: Ctx, x: number, y: number, ang: number, len: number, wid: number, bend: number, tear = 0) => {
  let px = x;
  let py = y;
  let a = ang;
  for (let s = 0; s < len; s += 0.5) {
    const k = s / len;
    let w = Math.max(1, wid * Math.sin(Math.PI * (0.2 + 0.8 * k ** 0.8)));
    if (tear && Math.floor(s) % tear === tear - 1 && w > 3) w *= 0.45;
    R(g, px - w / 2, py - w / 2, w, w, NIGHT);
    px += Math.cos(a) * 0.5;
    py -= Math.sin(a) * 0.5;
    a -= (bend / len) * 0.5;
  }
};

/** A filled disc in half-unit rows: the rounded masses of the near planting. */
const blob = (g: Ctx, cx: number, cy: number, r: number) => {
  for (let dy = -r; dy <= r; dy += 0.5) {
    const hw = Math.sqrt(Math.max(0, r * r - dy * dy));
    R(g, cx - hw, cy + dy, hw * 2, 0.5, NIGHT);
  }
};

/** Banana: a short trunk and four or five broad torn leaves that arch out and droop. */
const banana = (g: Ctx, cx: number, h: number, seed: number) => {
  R(g, cx - 2, VH - Math.round(h * 0.45), 5, Math.round(h * 0.45), NIGHT);
  const n = 4 + Math.floor(hash(seed, 1) * 2);
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    const a = Math.PI * (0.86 - 0.72 * u) + (hash(seed, i + 2) - 0.5) * 0.16;
    const side = u < 0.5 ? -1 : 1;
    const len = h * (0.62 + 0.3 * Math.sin(a)) * (0.9 + 0.2 * hash(seed, i + 9));
    blade(g, cx + side * 1, VH - h * 0.42, a, len, Math.max(5, Math.round(h * 0.24)), side * (0.9 + 1.2 * Math.abs(u - 0.5)), 5);
  }
  blade(g, cx, VH - h * 0.4, Math.PI / 2, h * 0.6, Math.max(3, Math.round(h * 0.12)), 0.2); // the furled new leaf
};

/** Fern: many thin fronds that rise and fall over, each feathered with leaflets. */
const fern = (g: Ctx, cx: number, h: number, seed: number) => {
  const n = 8 + Math.floor(hash(seed, 1) * 3);
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    const side = u < 0.5 ? -1 : 1;
    let a = Math.PI * (0.8 - 0.6 * u) + (hash(seed, i + 2) - 0.5) * 0.2;
    const len = Math.round(h * (0.75 + 0.45 * Math.sin(a)) * (0.85 + 0.3 * hash(seed, i + 5)));
    let px = cx + side * 2;
    let py = VH - 2;
    for (let s = 0; s < len; s++) {
      const k = s / len;
      R(g, px, py, k < 0.6 ? 1.5 : 1, 1.5, NIGHT);
      if (s % 2 === 1 && k > 0.12) {
        // a pair of leaflets, each tapering to a point half a unit wide
        const l = Math.max(1, 4.5 * Math.sin(Math.PI * k) + 1);
        R(g, px, py - l * 0.6, 1, l * 1.2 + 1, NIGHT);
        R(g, px + 0.25, py - l, 0.5, l * 2 + 1, NIGHT);
      }
      px += Math.cos(a);
      py -= Math.sin(a);
      a -= (side * 2.1) / len;
    }
  }
  R(g, cx - 4, VH - 5, 9, 5, NIGHT);
};

/** Peony bush: a mound of rounded masses with three-lobed leaves breaking the outline and a few buds on stalks. */
const bush = (g: Ctx, cx: number, h: number, seed: number) => {
  const n = 5 + Math.floor(hash(seed, 1) * 2);
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n - 0.5;
    const r = Math.round(h * (0.3 + 0.16 * hash(seed, i + 2)));
    const x = Math.round(cx + u * h * 1.5);
    const y = Math.round(VH - (h - r) * (1 - 1.5 * u * u) * (0.75 + 0.25 * hash(seed, i + 7)));
    blob(g, x, y, r);
    R(g, x - r, y, r * 2, VH - y, NIGHT);
    // leaves: a stepped point with two side lobes, pushed out of the mass
    for (let j = 0; j < 5; j++) {
      const a = Math.PI * (0.1 + 0.8 * hash(seed + i, j + 11));
      const lx = Math.round(x + Math.cos(a) * (r + 1));
      const ly = Math.round(y - Math.sin(a) * (r + 1));
      R(g, lx - 2, ly - 1, 5, 3, NIGHT);
      R(g, lx - 1.5, ly - 2, 4, 1, NIGHT);
      R(g, lx - 1, ly - 3, 3, 1, NIGHT);
      R(g, lx - 0.5, ly - 3.5, 2, 0.5, NIGHT);
      R(g, lx, ly - 4, 1, 0.5, NIGHT);
      R(g, lx + (Math.cos(a) > 0 ? 2 : -3), ly - 2, 2, 2, NIGHT);
      R(g, lx + (Math.cos(a) > 0 ? 3.5 : -3.5), ly - 2.5, 1, 0.5, NIGHT);
    }
  }
  for (let i = 0; i < 2; i++) {
    const x = Math.round(cx + (hash(seed, i + 20) - 0.5) * h);
    const top = VH - h - 3 - Math.floor(hash(seed, i + 22) * 4);
    R(g, x, top, 1, h, NIGHT);
    R(g, x - 1, top - 3, 3, 3, NIGHT);
    R(g, x - 2, top - 2, 5, 1, NIGHT);
  }
};

/** Reeds: thin jointed stalks of uneven height with seed heads, and a skirt of short blades. */
const reeds = (g: Ctx, cx: number, h: number, seed: number) => {
  const n = 6 + Math.floor(hash(seed, 1) * 3);
  for (let i = 0; i < n; i++) {
    const x0 = cx + Math.round((i - n / 2) * 4 + hash(seed, i + 2) * 3);
    const hh = Math.round(h * (0.55 + 0.45 * hash(seed, i + 4)));
    const lean = (hash(seed, i + 6) - 0.5) * 0.5;
    for (let s = 0; s < hh; s++) R(g, Math.round(x0 + lean * s), VH - s, s < hh * 0.5 ? 2 : 1, 1, NIGHT);
    const tx = Math.round(x0 + lean * hh);
    if (i % 2 === 0) {
      R(g, tx - 1, VH - hh - 5, 3, 6, NIGHT);
      R(g, tx, VH - hh - 7, 1, 2, NIGHT);
    } else blade(g, tx, VH - hh * 0.7, lean > 0 ? 0.5 : Math.PI - 0.5, hh * 0.4, 3, lean > 0 ? 0.8 : -0.8);
  }
  for (let i = -3; i <= 3; i++) blade(g, cx + i * 4, VH - 2, Math.PI / 2 - i * 0.28, h * 0.42, 3, i * 0.3);
};

const PLANTS = [banana, fern, bush, reeds];
// a banana's leaves arch well above its nominal height, so it is drawn smaller to stay under the same line as the rest
const plant = (g: Ctx, kind: number, cx: number, h: number, seed: number) => (PLANTS[kind % PLANTS.length] ?? fern)(g, Math.round(cx), Math.round(kind % PLANTS.length === 0 ? h * 0.8 : h), seed);

/** A lantern's glow as two flat rings; the outer one is an ordered dither. */
const ringHalo = (g: Ctx, x: number, y: number) => {
  for (let dy = -17; dy <= 17; dy += 0.5) for (let dx = -17; dx <= 17; dx += 0.5) {
    const d = Math.hypot(dx, dy);
    const t = bayer((x + dx) * 2, (y + dy) * 2);
    if (d < 6) R(g, x + dx, y + dy, 0.5, 0.5, 'rgba(255,196,110,0.42)');
    else if (d < 10 && (d < 9 || t < 0.5)) R(g, x + dx, y + dy, 0.5, 0.5, 'rgba(255,170,84,0.34)');
    else if (d < 16.5 && t < (d < 13.5 ? 0.5 : 0.25)) R(g, x + dx, y + dy, 0.5, 0.5, 'rgba(255,150,70,0.3)');
  }
};

const gateLantern = (g: Ctx, x: number, y: number, drop: number) => {
  R(g, x + 0.25, y - drop, 0.5, drop, NIGHT);
  R(g, x - 1, y, 3, 1, PAL.goldDark);
  R(g, x - 1, y, 3, 0.5, PAL.gold);
  // body: a barrel in half-unit steps, dark red rim, lit heart
  const rows: [number, number][] = [[2, 1], [2.5, 1.5], [3, 2], [3.5, 2.5], [3.5, 6.5], [3, 7], [2.5, 7.5], [2, 8]];
  R(g, x - 1.5, y + 1, 4, 8, '#a02410');
  for (const [hw, yy] of rows) R(g, x + 0.5 - hw, y + yy, hw * 2, yy === 2.5 ? 4 : 0.5, '#a02410');
  R(g, x - 2, y + 2, 5, 6, '#e2401c');
  R(g, x - 1, y + 1.5, 3, 7, '#e2401c');
  R(g, x - 1, y + 2.5, 3, 5, '#ff7a3a');
  R(g, x, y + 3, 1, 4, '#ffd27a');
  R(g, x + 0.25, y + 3.5, 0.5, 2.5, '#fff2c0');
  // ribs, half a unit wide
  for (const rx of [-1.5, -0.5, 1, 2]) R(g, x + rx, y + 2, 0.5, 6, '#c2321a');
  R(g, x - 2.5, y + 3, 0.5, 4, '#7c1a0c');
  R(g, x + 3, y + 3, 0.5, 4, '#7c1a0c');
  R(g, x - 1, y + 9, 3, 1, PAL.goldDark);
  R(g, x - 1, y + 9, 3, 0.5, PAL.gold);
  R(g, x, y + 10, 1, 1, '#c2321a');
  R(g, x + 0.25, y + 11, 0.5, 3, PAL.gold);
};

/**
 * A roofed gate in silhouette: swept roof with a ridge and upturned tips, two posts on plinths,
 * a tie beam, a rail of struts, and lit lanterns hanging under the beam so red glows through the black.
 * k is its size (1 = 124 px of roof); lamps are offsets from the centre line.
 */
const gate = (g: Ctx, cx: number, k: number, lamps: number[]) => {
  const q = (v: number) => Math.round(v * k);
  const top = VH - q(142);
  const beamY = top + q(46);
  const eave = q(62);
  const ridgeHalf = q(16);
  const roofH = q(24);
  const drops = lamps.map((dx, i) => 4 + Math.floor(hash(i, Math.round(cx) + 7) * 3) * 3);
  lamps.forEach((dx, i) => ringHalo(g, cx + dx, beamY + 5 + (drops[i] ?? 4) + 5));
  // roof: a concave sweep from the short ridge out to the eaves
  for (let r = 0; r < roofH; r += 0.5) {
    const half = ridgeHalf + (eave - ridgeHalf) * (r / (roofH - 0.5)) ** 1.7;
    R(g, cx - half, top + r, half * 2, 0.5, NIGHT);
  }
  // round tile ends along the eave, and the ridge's row of tile caps
  for (let i = -eave + 2; i < eave - 2; i += 3) R(g, cx + i, top + roofH + 5, 1.5, 1.5, NIGHT);
  for (let i = -ridgeHalf + 3; i < ridgeHalf - 2; i += 2) R(g, cx + i, top - 1.5, 1, 0.5, NIGHT);
  R(g, cx - eave, top + roofH, eave * 2, 5, NIGHT); // eave board
  const pw = k < 0.9 ? 7 : 8;
  for (const sgn of [-1, 1]) {
    // upturned tips, stepping up and out
    const e = cx + sgn * eave;
    R(g, sgn > 0 ? e : e - 4, top + roofH - 3, 4, 6, NIGHT);
    R(g, sgn > 0 ? e + 3 : e - 7, top + roofH - 6, 4, 6, NIGHT);
    R(g, sgn > 0 ? e + 6 : e - 9, top + roofH - 10, 3, 6, NIGHT);
    R(g, sgn > 0 ? e + 8 : e - 10, top + roofH - 14, 2, 6, NIGHT);
    // ridge end: a horn that curls inward
    const rr = cx + sgn * ridgeHalf;
    R(g, sgn > 0 ? rr - 2 : rr - 1, top - 5, 3, 6, NIGHT);
    R(g, sgn > 0 ? rr - 3 : rr + 1, top - 8, 2, 4, NIGHT);
    // post, its bracket arms under the eave, and a plinth
    const px = cx + sgn * q(32) - pw / 2;
    R(g, px, top + roofH + 4, pw, VH - top - roofH - 4, NIGHT);
    R(g, px - 3, top + roofH + 5, pw + 6, 3, NIGHT);
    R(g, px - 6, top + roofH + 5, pw + 12, 1, NIGHT);
    R(g, px - 2, top + roofH + 8, pw + 4, 2, NIGHT);
    R(g, px - 2, VH - 9, pw + 4, 9, NIGHT);
    R(g, px - 1, VH - 12, pw + 2, 3, NIGHT);
    // tie-beam end, stepped
    const be = cx + sgn * q(56);
    R(g, sgn > 0 ? be : be - 3, beamY + 1, 3, 3, NIGHT);
  }
  R(g, cx - ridgeHalf + 2, top - 1, ridgeHalf * 2 - 4, 2, NIGHT); // ridge beam
  R(g, cx - 1, top - 5, 3, 4, NIGHT); // ridge jewel
  R(g, cx - q(56), beamY, q(112), 5, NIGHT); // tie beam
  R(g, cx - q(32), top + roofH + q(12), q(64), 2, NIGHT); // upper rail between the posts
  for (let i = -q(26); i <= q(24); i += 8) R(g, cx + i, top + roofH + q(12) + 2, 2, beamY - top - roofH - q(12) - 2, NIGHT); // its struts
  lamps.forEach((dx, i) => gateLantern(g, cx + dx, beamY + 5 + (drops[i] ?? 4), drops[i] ?? 4));
};

// Where things stand that the foreground must never hide, in room pixels:
// the three low letterbox brackets, both ladders, the high eave jar and the exit door.
const KEEP_CLEAR = [64, 100, 131, 133, 139, 149, 157].map((t) => t * U);
// Water the courier has to judge (the ford and the spring pool), with two tiles of bank on either side.
const KEEP_LOW: [number, number][] = [[24 * U, 37 * U], [112 * U, 128 * U]];

/** The stretch of this layer that can ever lie over a room object while that object is on screen. */
const shadowOf = (x0: number, x1: number): [number, number] => [FORE_K * x0 - (FORE_K - 1) * VW, FORE_K * x1];

const paintFore = (g: Ctx, W: number) => {
  const clear = KEEP_CLEAR.map((wx) => shadowOf(wx - 40, wx + U + 40));
  const low = KEEP_LOW.map(([a, b]) => shadowOf(a, b));
  const within = (zs: [number, number][], f: number, pad: number) => zs.some(([a, b]) => f + pad > a && f - pad < b);
  // A low dark bank along the very bottom: it swells and sinks but never reaches the top tile of
  // the ground, carries fine grass at half-unit width, and all but vanishes over water.
  for (let x = 0; x < W; x += 0.5) {
    const wet = within(low, x, 6);
    const xi = Math.floor(x);
    const swell = Math.max(0, Math.sin(x * 0.019 + 0.6)) ** 2 * 4 + Math.max(0, Math.sin(x * 0.047 + 2.1)) * 1.5;
    const hgt = wet ? 1 + Math.round(hash(xi, 61)) * 0.5 : 3.5 + swell + 0.8 * Math.sin(x * 0.117 + 2) + hash(xi, 61) * 0.5;
    R(g, x, VH - hgt, 0.5, hgt, NIGHT);
    if (wet) continue;
    const hx = Math.round(x * 2);
    if (hash(hx, 63) > 0.8) R(g, x, VH - hgt - 1 - hash(hx, 64) * 3.5, 0.5, 5, NIGHT); // a blade of grass
    if (hash(hx, 65) > 0.985) {
      // a seeded stalk
      const top = hgt + 4 + hash(hx, 66) * 3;
      R(g, x, VH - top, 0.5, top, NIGHT);
      R(g, x - 0.5, VH - top - 1.5, 1.5, 2, NIGHT);
      R(g, x, VH - top - 2.5, 0.5, 1, NIGHT);
    }
  }
  // Gates, as [centre, size, lamps]. This layer slides only a little faster than the room, so each
  // gate stays over one short stretch of it: the left edge of the road (posts off screen at the start,
  // only eave and lanterns reach in), the blank hall wall between the second and third letterbox,
  // and the bank before the spring pool. None can cover a letterbox, a ladder, the door or water.
  const gates: [number, number, number[]][] = [
    [-30, 1, [38, 51]],
    // PLAY RULE (do not add gates back): a gate anywhere but the very start stood over a
    // place where the player throws — the first court (jar b) and the bank of the pool
    // (the run-up for jar c). Foreground may frame the start; it may never cover play.
  ];
  const stand = gates.filter(([cx, k]) => cx < 0 || !within(clear, cx, 72 * k));
  // Planting. Away from the gates nothing rises above the walking line, so a clump can pass
  // in front of the ground but never in front of the courier's feet or a letterbox.
  type Clump = [number, number, number]; // kind, centre, height
  const clumps: Clump[] = [];
  let n = 0;
  for (let f = 150; f < W - 60; f += 150 + Math.floor(hash(f, 71) * 110)) {
    n++;
    if (within(low, f, 64) || stand.some(([cx, k]) => Math.abs(f - cx) < 130 * k)) continue;
    const cap = within(clear, f, 30) ? 20 : GROUND - 4;
    const h = Math.min(cap, 22 + Math.floor(hash(f, 73) * 8));
    // a pile: a broad mound of peony for mass, one leading plant over it, a smaller neighbour on either side
    clumps.push([2, f, h * 0.62], [n * 2, f - h * 0.2, h], [n + 1, f + h * 1.15, h * 0.74], [n + 3, f - h * 1.3, h * 0.62]);
  }
  // the corners where the camera comes to rest: left of the start (no taller than the courier's knee), right of the door
  clumps.push([2, 4, 20], [0, -2, 30], [1, 26, 22], [3, 12, 28]);
  clumps.push([2, W - 16, 22], [0, W - 6, 26], [1, W - 44, 22], [3, W - 28, 26]);
  // at the feet of every gate that stands clear of the start
  for (const [cx, k] of stand) {
    if (cx < 0) continue;
    const o = Math.round(32 * k);
    clumps.push([0, cx - o - 22, 40 * k], [1, cx - o - 44, 28 * k], [2, cx + o + 20, 30 * k], [3, cx + o + 40, 34 * k], [1, cx + o - 12, 20 * k]);
  }
  for (const [cx, k, lamps] of stand) gate(g, cx, k, lamps);
  // a guard: past the first two tiles of the road, no leaf may rise to the walking line
  g.save();
  g.beginPath();
  g.rect(-200, 0, 232, VH);
  g.rect(32, VH - GROUND + 2, W, GROUND);
  g.clip();
  clumps.forEach(([kind, f, h], i) => {
    if (within(low, f, h)) return;
    plant(g, kind, f, h, i * 7 + 3);
  });
  g.restore();
};

/* ---------- baking and scrolling ---------- */

/** fore: the near layer, cut into pieces no wider than FORE_CHUNK units so no canvas outgrows a phone's largest texture. */
export type Backdrop = { sky: HTMLCanvasElement; clouds: HTMLCanvasElement; far: HTMLCanvasElement; mid: HTMLCanvasElement; fore: HTMLCanvasElement[]; foreW: number };
const FORE_CHUNK = 1024;
const FORE_LOW = 48; // away from the gate at the start nothing in the layer stands taller than this

/** roomPx: the room's width in pixels; the foreground is one long low strip made to that length, so nothing in it repeats. */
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
  const fore: HTMLCanvasElement[] = [];
  for (let x0 = 0; x0 < W; x0 += FORE_CHUNK) {
    const h = x0 === 0 ? FORE_H : FORE_LOW;
    const [cv, g] = canvasOf(Math.min(FORE_CHUNK, W - x0), h);
    g.translate(-x0, h - VH);
    paintFore(g, W);
    fore.push(cv);
  }
  return { sky, clouds, far, mid, fore, foreW: W };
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
export const paintForeground = (c: Ctx, b: Backdrop, camPx: number) => {
  const o = Math.max(0, Math.min(b.foreW - VW, Math.round(camPx * FORE_K)));
  for (let i = 0; i < b.fore.length; i++) {
    const cv = b.fore[i];
    const x = i * FORE_CHUNK - o;
    if (!cv || x >= VW || x + cv.width <= 0) continue;
    c.drawImage(cv, x, VH - cv.height);
  }
};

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
  // worked at half-unit steps: the dither that breaks each edge is one real pixel
  for (let y = 0; y < h; y += 0.5) {
    // pixels of one step that lie side by side go down as a single rectangle
    let run = 0;
    let from = 0;
    for (let x = 0; x <= w; x += 0.5) {
      let n = 0;
      if (x < w) {
        const v = level(x - ox, y - oy);
        if (v >= 0.5) n = Math.max(0, Math.min(fills.length, Math.floor(v + (bayer(x * 2, y * 2) - 0.5) * 0.36)));
      }
      if (n === run) continue;
      const col = fills[run - 1];
      if (run > 0 && col) {
        c.fillStyle = col;
        c.fillRect(from, y, x - from, 0.5);
      }
      run = n;
      from = x;
    }
  }
  return { cv, ox, oy };
};

/** A checker and a sparse grid at real-pixel size, for the thinnest steps of a light. */
const chk = (dx: number, dy: number) => ((Math.round(dx * 2) + Math.round(dy * 2)) & 1) === 1;
const sparse = (dx: number, dy: number) => (Math.round(dx * 2) & 1) === 0 && (Math.round(dy * 2) & 1) === 0;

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
/**
 * A lantern's halo, laid over the picture as translucent warm colour (so it tints a pale wall
 * instead of bleaching it): a flat inner disc about ten pixels out, and an outer ring to about
 * eighteen that is half dither. A third, taller pool hangs on the wall below the lantern.
 */
const lanternHalo = (r: number, col: string) =>
  sprite(`lh${r}${col}`, () => {
    const r1 = Math.round(r * 0.38);
    const r2 = Math.round(r * 0.66);
    const down = Math.round(r * 1.05);
    const half = r2 + 2;
    return stepSprite(half * 2 + 1, half + down + 3, half, half, [`rgba(${col},0.11)`, `rgba(${col},0.18)`, `rgba(${col},0.3)`], (dx, dy) => {
      const d = Math.hypot(dx, dy);
      if (d <= r1) return 3.4;
      if (d <= r2) return chk(dx, dy) ? 2.4 : 1.4; // the ring: two tones in a checker
      // the pool on the wall below
      if (dy > 0 && Math.hypot(dx / (r2 * 0.8), dy / down) < 1) return sparse(dx, dy) ? 0 : 1.4;
      return 0;
    });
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
 * The open door. In the dusk tint its light is three nested wedges falling from the lintel down
 * and to the left over wall and floor: a bright core, a middle step, and an outer edge that is
 * only a dither. The same three wedges are then laid over the picture as warm colour, with a
 * one-pixel bright rim where the light strikes the edge of the terrace.
 */
const DOOR_REACH = 84;
const DOOR = { top: -34, floor: 22, left: -22, depth: 120 };
const doorLevel = (dx: number, dy: number): number => {
  const { top, floor, left } = DOOR;
  if (dx > 22) return 0;
  if (dx >= left) return dy >= top + 4 ? 3.5 : 0; // the doorway and the floor right under it
  const u = left - dx;
  const v = (dy - top) / (floor - top);
  if (v - u / (DOOR_REACH * 0.34) > 0) return 3.4;
  if (v - u / (DOOR_REACH * 0.66) > 0) return 2.4;
  if (v - u / DOOR_REACH > 0) return chk(dx, dy) ? 1.4 : 0;
  if (v - u / (DOOR_REACH * 1.16) > 0) return sparse(dx, dy) ? 1.4 : 0;
  return 0;
};
const doorBox = () => {
  const reach = Math.ceil((DOOR_REACH * 1.16 * (DOOR.depth - DOOR.top)) / (DOOR.floor - DOOR.top));
  return { w: reach + 46, h: DOOR.depth - DOOR.top, ox: reach + 22, oy: -DOOR.top };
};
const doorWedge = () =>
  sprite('door', () => {
    const b = doorBox();
    return stepSprite(b.w, b.h, b.ox, b.oy, ['rgb(244,218,176)', 'rgb(250,226,166)', 'rgb(255,238,160)'], doorLevel);
  });
const doorGlow = () =>
  sprite('doorglow', () => {
    const b = doorBox();
    const sp = stepSprite(b.w, b.h, b.ox, b.oy, ['rgba(255,196,110,0.1)', 'rgba(255,206,120,0.16)', 'rgba(255,222,140,0.24)'], (dx, dy) => (dx >= DOOR.left ? 0 : doorLevel(dx, dy)));
    const c = sp.cv.getContext('2d');
    if (c) {
      // the lit edge of the terrace: brightest by the door, broken up where the light thins
      for (let u = 0; u < DOOR_REACH; u++) {
        const k = u / DOOR_REACH;
        if (k > 0.66 && u % 2) continue;
        R(c, b.ox + DOOR.left - 1 - u, b.oy + DOOR.floor, 1, 1, k < 0.34 ? 'rgba(255,244,196,0.85)' : 'rgba(255,226,150,0.6)');
      }
    }
    return sp;
  });

let lightLayer: [HTMLCanvasElement, Ctx] | null = null;
let ambient: HTMLCanvasElement | null = null;

// the dusk tint by height: clear above, warm beige over the walls, deeper at the ground
// cool mauve high on the walls, clear through the middle, warm peach towards the ground
const TINT: [number, [number, number, number]][] = [
  [0, [240, 232, 244]],
  [64, [246, 236, 238]],
  [124, [244, 230, 218]],
  [214, [236, 214, 194]],
  [300, [222, 198, 180]],
];

const bakeAmbient = (): HTMLCanvasElement => {
  const [cv, a] = canvasOf(VW, VH);
  const rgb = (t: [number, number, number]) => `rgb(${t[0]},${t[1]},${t[2]})`;
  TINT.forEach(([y, t], i) => {
    const nextY = TINT[i + 1]?.[0] ?? VH;
    R(a, 0, y, VW, nextY - y, rgb(t));
    const next = TINT[i + 1]?.[1];
    if (!next) return;
    // eight dithered rows carry one band into the next, in two steps
    for (let d = 0; d < 8; d++) for (let x = 0; x < VW; x++) if (bayer(x, nextY - 8 + d) < (d < 4 ? 0.25 : 0.5)) R(a, x, nextY - 8 + d, 1, 1, rgb(next));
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

let warmed = false;
/**
 * Build every light shape the room will ever need. Call once at load with the full list of lights;
 * paintLight also does it on its first call, so nothing is ever baked when a light first scrolls into view.
 */
export const warmLights = (lights: Light[]) => {
  warmed = true;
  lightLayer ??= canvasOf(VW, VH);
  ambient ??= bakeAmbient();
  for (const li of lights) {
    if (isDoor(li)) {
      doorWedge();
      doorGlow();
    } else if (isWindow(li)) {
      windowLift(li.r);
      windowHalo(li.r, li.col);
    } else {
      lanternLift(li.r);
      lanternHalo(li.r, li.col);
    }
  }
};

/** Dusk falls over everything; lanterns and windows push it back. */
export const paintLight = (c: Ctx, lights: Light[], camPx: number, t: number) => {
  if (!warmed) warmLights(lights);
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
    if (isDoor(li) && x > -40 && x < VW + 260) put(l, doorWedge(), x, li.y);
  }
  c.globalCompositeOperation = 'multiply';
  c.drawImage(cv, 0, 0);
  // glow: a warm band under each window (added light), a tinted halo and wall pool round each lantern, the door's fan
  for (const li of lights) {
    const x = li.x - camPx;
    if (isDoor(li)) {
      if (x > -40 && x < VW + 260) {
        c.globalCompositeOperation = 'lighter';
        put(c, doorGlow(), x, li.y);
      }
      continue;
    }
    if (x < -80 || x > VW + 80) continue;
    c.globalAlpha = 0.88 + 0.12 * Math.sin(t * 7 + li.x);
    if (isWindow(li)) {
      c.globalCompositeOperation = 'lighter';
      put(c, windowHalo(li.r, li.col), x, li.y);
    } else {
      c.globalCompositeOperation = 'source-over';
      put(c, lanternHalo(li.r, li.col), x, li.y);
    }
    c.globalAlpha = 1;
  }
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-over';
};
