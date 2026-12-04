// The bell tower of Atlantis: pale blue-white marble with fluted pilasters, bands of bronze gone green, shell and
// trident ornament, a domed top over a bell that still glows. Its five arched windows are the pigeonholes and sit
// exactly on the contract rectangles (RACK / holeTop). Reference: refs/locked/scene_atlantis.png.
import { canvasOf, hash } from '../art/base';
import type { Ctx } from '../art/base';
import { B, arch, bush, coral, disc, dome, moss, poly, ring, scallop, stroke } from './atlantisKit';
import { RACK, holeTop } from './types';

export const OPEN = { x: RACK.x, w: RACK.w - 5, h: RACK.pitch - RACK.gap, rise: 4 };
export const BELL = { x: 319.5, y: 106 };

const M = { white: '#f2fcfa', lite: '#dbf3f1', base: '#bfe5e6', shade: '#9bcfd6', deep: '#6ea9b8', vein: '#86bfca', ink: '#1f4252' };
const Z = { bronze: '#8c7240', lite: '#bfa25a', dark: '#5a4628', verd: '#4fa696', verdLite: '#8bd2bc', verdDark: '#2c7570', ground: '#75603a', gold: '#e8c56a' };

const CX = 319.5;
const PL = 276; // the corner pilasters; the right one runs off the picture
const PR = 354;
const PW = 9;
const WL = 285; // the marble wall between them
const WW = 69;
const LEDGE = 146; // top of the ledge the bell stage stands on
const FOOT = 401; // top of the ledge under the lowest window

const pilaster = (c: Ctx, x: number, y0: number, y1: number, w = PW) => {
  const h = y1 - y0;
  B(c, x - 0.5, y0, w + 1, h, M.ink);
  B(c, x, y0, w, h, M.base);
  B(c, x, y0, 1, h, M.white);
  B(c, x + w - 1.5, y0, 1.5, h, M.shade);
  const n = Math.floor((w - 2) / 2.5);
  for (let f = 0; f < n; f++) {
    const fx = x + 1.5 + f * ((w - 3) / n);
    B(c, fx, y0, 1, h, f === 0 ? M.white : M.lite);
    B(c, fx + 1, y0, 0.5, h, f === n - 1 ? M.deep : M.shade);
  }
};

const collar = (c: Ctx, x: number, y: number) => {
  B(c, x - 2, y - 0.5, PW + 4, 6.5, M.ink);
  B(c, x - 1.5, y, PW + 3, 5.5, Z.bronze);
  B(c, x - 1.5, y, PW + 3, 1, Z.lite);
  B(c, x - 1.5, y + 4.5, PW + 3, 1, Z.dark);
  B(c, x, y + 1.5, 3.5, 1.5, Z.verd);
  B(c, x + 5, y + 2, 3.5, 1.5, Z.verdLite);
  B(c, x + 3, y + 3.5, 3, 1, Z.verd);
};

/** A band of bronze across the wall: dark edges, a garland of verdigris swags hung from gilt knots, a shell boss in the middle, stains. */
const band = (c: Ctx, x: number, y: number, w: number, h: number, boss: number) => {
  B(c, x, y, w, h, M.ink);
  B(c, x, y + 0.5, w, h - 1, Z.ground);
  B(c, x, y + 0.5, w, 0.5, Z.lite);
  B(c, x, y + h - 1, w, 0.5, Z.dark);
  const cx = x + w / 2;
  const drop = Math.max(0.5, Math.round((h - 3) * 0.6 * 2) / 2);
  const swag = h >= 7 ? 10 : 8;
  for (const s of [-1, 1]) {
    for (let i = 0; i * swag < w / 2 - boss - 2; i++) {
      const x0 = cx + s * (boss + 2 + i * swag);
      for (let p = 0; p < swag; p++) {
        const k = Math.sin((p + 0.5) * (Math.PI / swag));
        const dy = Math.round(k * drop * 2) / 2;
        const px = s > 0 ? x0 + p : x0 - p - 1;
        if (px < x + 0.5 || px > x + w - 1.5) continue;
        B(c, px, y + 1.5 + dy, 1, h >= 7 ? 1.5 : 1, (p + i) % 3 === 0 ? Z.verdLite : Z.verd);
        if (k > 0.8) B(c, px, y + 1 + dy, 1, 0.5, Z.verdLite);
        if (h >= 7 && p % 3 === 1) B(c, px, y + 3 + dy, 1, 0.5, Z.verdDark);
      }
      if (x0 > x + 1 && x0 < x + w - 2) {
        B(c, x0 - 1, y + 1, 2, 2, Z.gold);
        B(c, x0 - 0.5, y + 1.5, 1, 1, Z.lite);
      }
    }
  }
  // verdigris weeping down from the garland, and worn bare bronze
  for (let i = 0; i < w / 9; i++) B(c, x + 2 + hash(i, y) * (w - 6), y + h - 2, 1.5 + hash(i, y + 2) * 2.5, 1, hash(i, y + 4) < 0.5 ? Z.verdDark : Z.verd);
  for (let i = 0; i < w / 14; i++) B(c, x + 2 + hash(i, y + 6) * (w - 6), y + 1, 2 + hash(i, y + 8) * 3, 0.5, Z.lite);
  // the shell boss, a fan standing on the band's lower edge
  disc(c, cx, y + h - 0.5, boss + 1.5, Math.min(boss + 1.5, h), M.ink, 0.5);
  dome(c, cx, y + h - 0.5, boss + 1, Math.min(boss + 1, h - 0.5), Z.verdDark, 0.5);
  scallop(c, cx, y + h - 0.5, Math.min(boss, h - 1), Z.verdLite, '#d8fff0', Z.verdDark);
};

/** Hairline cracks branching down a strip of marble. */
const cracks = (c: Ctx, x: number, y: number, w: number, h: number, n: number, seed: number) => {
  for (let i = 0; i < n; i++) {
    let px = x + hash(i, seed) * w;
    let py = y + 2 + hash(i, seed + 1) * (h - 12);
    const dir = hash(i, seed + 2) < 0.5 ? -1 : 1;
    for (let s = 0; s < 4; s++) {
      const nx = Math.max(x, Math.min(x + w - 0.5, px + dir * (0.5 + hash(i * 5 + s, seed + 3) * 2.5) * (s === 2 ? -1 : 1)));
      const ny = py + 1.5 + hash(i * 5 + s, seed + 4) * 3;
      stroke(c, px, py, nx, ny, 0.5, s === 1 ? M.ink : M.deep, 0.5);
      px = nx;
      py = ny;
    }
  }
};

/** Veined marble: soft lighter clouds, grey-blue veins wandering across. */
const marble = (c: Ctx, x: number, y: number, w: number, h: number, seed: number) => {
  const n = Math.max(2, Math.round((w * h) / 110));
  for (let i = 0; i < n; i++) {
    const bx = x + hash(i, seed + 20) * (w - 4);
    const by = y + hash(i, seed + 21) * (h - 3);
    const bw = 2 + hash(i, seed + 22) * Math.min(6, w - 3);
    B(c, bx, by, bw, 1, hash(i, seed + 23) < 0.6 ? M.lite : M.shade);
    B(c, bx + 1, by + 1, bw * 0.6, 0.5, hash(i, seed + 23) < 0.6 ? M.lite : M.shade);
  }
  for (let i = 0; i < n; i++) {
    let px = x + 1 + hash(i, seed) * (w - 2);
    let py = y + 1 + hash(i, seed + 1) * (h - 6);
    const dir = hash(i, seed + 2) < 0.5 ? -1 : 1;
    const segs = 2 + Math.floor(hash(i, seed + 3) * 3);
    for (let s = 0; s < segs; s++) {
      const nx = Math.max(x + 0.5, Math.min(x + w - 1, px + dir * (1 + hash(i * 7 + s, seed + 4) * 2.5)));
      const ny = Math.min(y + h - 1, py + 1 + hash(i * 7 + s, seed + 5) * 3);
      stroke(c, px, py, nx, ny, 0.5, s === 0 && i % 3 === 0 ? M.deep : M.vein, 0.5);
      px = nx;
      py = ny;
    }
  }
};

/** A small trident in gilt bronze relief on the wall, its foot at x, y. */
const trident = (c: Ctx, x: number, y: number, h: number) => {
  B(c, x - 0.5, y - h + 4, 1.5, h - 4, M.deep);
  B(c, x - 1, y - h + 5, 1.5, h - 5, Z.bronze);
  B(c, x - 1, y - h + 5, 0.5, h - 5, Z.gold);
  B(c, x - 3, y - h + 6.5, 5.5, 1.5, Z.bronze);
  B(c, x - 3, y - h + 6.5, 5.5, 0.5, Z.gold);
  B(c, x - 3, y - h + 2.5, 1, 4, Z.bronze);
  B(c, x + 1.5, y - h + 2.5, 1, 4, Z.bronze);
  B(c, x - 0.75, y - h + 0.5, 1, 6, Z.lite);
  B(c, x - 3.5, y - h + 1.5, 2, 1, Z.gold);
  B(c, x + 1, y - h + 1.5, 2, 1, Z.lite);
  B(c, x - 1.25, y - h, 2, 1, Z.gold);
  B(c, x - 2, y - 1, 3.5, 1, Z.dark);
  B(c, x - 1, y - h * 0.45, 1.5, 1.5, Z.verd);
};

export const paintTowerBase = (c: Ctx) => {
  // the ruined plinth of ashlar the tower stands on, running down behind the head and into the sand
  const K = { base: '#8fbcc2', mortar: '#5f94a2', lite: '#aed3d5', dark: '#74a6b1', deep: '#4d8496' };
  B(c, 272.5, FOOT + 6, 90, 210, M.ink);
  B(c, 273, FOOT + 6, 90, 210, K.mortar);
  for (let j = 0; j < 36; j++) {
    const y = FOOT + 6.5 + j * 6;
    const off = j % 2 ? 7 : 0;
    for (let i = -1; i < 8; i++) {
      const x = 273.5 + i * 14 + off;
      const xa = Math.max(273.5, x);
      const xb = Math.min(360, x + 13.5);
      if (xb <= xa) continue;
      const r = hash(i + 40, j);
      B(c, xa, y, xb - xa, 5.5, r < 0.22 ? K.lite : r > 0.72 ? K.dark : K.base);
      B(c, xa, y, xb - xa, 0.5, r < 0.5 ? M.lite : K.lite);
      B(c, xa, y + 5, xb - xa, 0.5, K.dark);
      if (r > 0.45 && r < 0.6) stroke(c, xa + 3, y + 1, xa + 5 + r * 5, y + 4.5, 0.5, K.deep, 0.5);
      // a stone fallen out here and there
      if (r > 0.94 && xb - xa > 10) {
        B(c, xa + 1, y + 0.5, xb - xa - 3, 5, K.deep);
        B(c, xa + 1, y + 0.5, xb - xa - 3, 2, '#356c80');
      }
    }
  }
  // the shadow under the ledge, and green stains running down the stone
  c.globalAlpha = 0.35;
  B(c, 273, FOOT + 6, 90, 4, K.deep);
  c.globalAlpha = 0.2;
  B(c, 273, FOOT + 10, 90, 3, K.deep);
  c.globalAlpha = 0.3;
  for (let i = 0; i < 9; i++) B(c, 276 + hash(i, 331) * 80, FOOT + 6, 2 + hash(i, 333) * 3, 8 + hash(i, 335) * 30, i % 2 ? '#6f9a80' : '#5f94a2');
  c.globalAlpha = 1;
  // the ledge slab
  B(c, 269.5, FOOT - 0.5, 92, 7, M.ink);
  B(c, 270, FOOT, 91, 6, M.lite);
  B(c, 270, FOOT, 91, 1.5, M.white);
  B(c, 270, FOOT + 3, 91, 0.5, M.shade);
  B(c, 270, FOOT + 4.5, 91, 1.5, M.shade);
  stroke(c, 300, FOOT + 1, 303, FOOT + 6, 0.5, M.deep, 0.5);
  stroke(c, 338, FOOT + 2, 336, FOOT + 6, 0.5, M.deep, 0.5);
};

export const paintTower = (c: Ctx) => {
  /* ---- the wall with the five windows ---- */
  B(c, WL - 0.5, 160, WW + 1, FOOT - 160, M.ink);
  B(c, WL, 160, WW, FOOT - 160, M.base);
  pilaster(c, PL, 168, FOOT);
  pilaster(c, PR, 168, FOOT);
  for (const x of [PL, PR]) {
    // capital and base of each pilaster
    B(c, x - 1.5, 160, PW + 3, 8.5, M.ink);
    B(c, x - 1, 160.5, PW + 2, 2.5, M.white);
    B(c, x - 1, 163, PW + 2, 2, M.lite);
    B(c, x, 165, PW, 1.5, M.shade);
    ring(c, x + PW / 2, 163.5, 2, 0.5, M.deep, 0.5);
    B(c, x - 1.5, FOOT - 6, PW + 3, 6, M.ink);
    B(c, x - 1, FOOT - 5.5, PW + 2, 2, M.lite);
    B(c, x - 1, FOOT - 3.5, PW + 2, 3.5, M.base);
    collar(c, x, holeTop(1) + OPEN.h + 0.5);
    collar(c, x, holeTop(3) + OPEN.h + 0.5);
  }
  // the corbel table of little arches under the great band
  B(c, WL, 160, WW, 8, M.lite);
  for (let k = 0; k < 9; k++) {
    arch(c, WL + 1.5 + k * 7.5, 161, 6, 7, 3, M.ink, 0.5);
    arch(c, WL + 2 + k * 7.5, 161.5, 5, 6.5, 2.5, M.deep, 0.5);
    arch(c, WL + 2.5 + k * 7.5, 162.5, 4, 5.5, 2, M.shade, 0.5);
    B(c, WL + 0.5 + k * 7.5, 160, 1, 3, M.white);
  }
  B(c, WL, 167.5, WW, 0.5, M.ink);
  B(c, WL, 168, WW, 1.5, M.white);
  B(c, WL, 169.5, WW, 1, M.shade);
  B(c, WL, 170.5, WW, 0.5, M.ink);
  for (let i = 0; i < RACK.holes; i++) {
    const y = holeTop(i);
    // the storey's marble: lit down its left edge, shaded down its right, veined and cracked
    B(c, WL, y, 1.5, OPEN.h, M.lite);
    B(c, WL + WW - 2, y, 2, OPEN.h, M.shade);
    marble(c, WL + 1, y + 1, 7, OPEN.h - 2, 70 + i * 13);
    marble(c, 346.5, y + 1, 6.5, OPEN.h - 2, 76 + i * 13);
    cracks(c, WL + 1, y, 7, OPEN.h, 1, 60 + i * 9);
    cracks(c, 346.5, y, 6.5, OPEN.h, 1, 64 + i * 9);
    cracks(c, PL + 1, y, PW - 2, OPEN.h, 1, 160 + i * 7);
    // the moulded frame, outside the opening; the opening is the contract rectangle, its head only just rounded
    B(c, OPEN.x - 3, y, OPEN.w + 6, OPEN.h, M.ink);
    B(c, OPEN.x - 2.5, y, OPEN.w + 5, OPEN.h, M.white);
    B(c, OPEN.x - 1, y, OPEN.w + 2.5, OPEN.h, M.lite);
    B(c, OPEN.x + OPEN.w, y, 1.5, OPEN.h, M.shade);
    arch(c, OPEN.x - 0.5, y - 0.5, OPEN.w + 1, OPEN.h + 0.5, OPEN.rise + 0.5, M.ink, 0.5);
    arch(c, OPEN.x, y, OPEN.w, OPEN.h, OPEN.rise, '#12303f', 0.5);
    // a keystone mark and shadow lines in the corners of the head
    B(c, OPEN.x - 2.5, y, 2, 0.5, M.shade);
    B(c, OPEN.x + OPEN.w + 0.5, y, 2, 0.5, M.deep);
    // a gilt trident on the wall each side
    trident(c, WL + 4.5, y + 30, 19);
    trident(c, 350, y + 30, 19);
  }
  for (let i = 0; i < RACK.holes; i++) {
    const y = holeTop(i) + OPEN.h;
    // the sill, then the bronze band filling the rest of the gap
    B(c, OPEN.x - 5, y - 0.5, OPEN.w + 10, 2.5, M.ink);
    B(c, OPEN.x - 4.5, y, OPEN.w + 9, 1.5, M.white);
    B(c, OPEN.x + 20, y + 1, OPEN.w - 15.5, 0.5, M.shade);
    if (i < RACK.holes - 1) band(c, WL, y + 1.5, WW, 4.5, 3.5);
    else {
      B(c, WL, y + 1.5, WW, 4.5, M.base);
      B(c, WL, y + 1.5, WW, 0.5, M.ink);
      marble(c, WL + 1, y + 2, WW - 2, 4, 141);
    }
  }

  /* ---- the great band and the ledge over the windows ---- */
  band(c, 277, 151.5, 86, 8.5, 5);
  B(c, 272.5, LEDGE - 0.5, 90, 6, M.ink);
  B(c, 273, LEDGE, 89, 5, M.lite);
  B(c, 273, LEDGE, 89, 1.5, M.white);
  B(c, 273, LEDGE + 3.5, 89, 1.5, M.shade);
  for (let x = 276; x < 360; x += 4) B(c, x, LEDGE + 2, 2, 1, M.shade);

  /* ---- the bell stage ---- */
  const BT = 93;
  B(c, 282.5, BT, 75, LEDGE - BT, M.ink);
  B(c, 283, BT, 74, LEDGE - BT, M.base);
  marble(c, 294, BT + 2, 51, 12, 21);
  pilaster(c, 283, BT + 4.5, LEDGE, 10);
  pilaster(c, 346, BT + 4.5, LEDGE, 10);
  for (const x of [283, 346]) {
    B(c, x - 1.5, BT, 13, 5, M.ink);
    B(c, x - 1, BT, 12, 2.5, M.white);
    B(c, x, BT + 2.5, 10, 2, M.shade);
    B(c, x - 1, LEDGE - 4, 12, 4, M.lite);
    B(c, x - 1, LEDGE - 4.5, 12, 0.5, M.ink);
    cracks(c, x + 1, BT + 14, 8, 30, 2, 31 + x);
  }
  const AY = BT + 5.5;
  arch(c, CX - 21, AY, 42, LEDGE - AY, 21, M.ink, 0.5);
  arch(c, CX - 20.5, AY + 0.5, 41, LEDGE - AY - 0.5, 20.5, M.white, 0.5);
  arch(c, CX - 19, AY + 2, 38, LEDGE - AY - 2, 19, M.lite, 0.5);
  arch(c, CX - 18, AY + 3, 36, LEDGE - AY - 3, 18, M.shade, 0.5);
  arch(c, CX - 17, AY + 4, 34, LEDGE - AY - 4, 17, M.ink, 0.5);
  // the glow inside the bell chamber, brightest round the bell
  const GH = LEDGE - AY - 4.5;
  const [glow, g] = canvasOf(33, GH);
  B(g, 0, 0, 33, GH, '#126670');
  const steps: readonly (readonly [number, string])[] = [[30, '#157681'], [25, '#198891'], [20, '#1e9b9f'], [15.5, '#25aeaa'], [11.5, '#2fc1b4'], [7.5, '#45d6c2']];
  for (const [r, col] of steps) disc(g, 16.5, BELL.y + 11 - (AY + 4.5), r, r * 1.08, col, 0.5);
  const [mask, m] = canvasOf(33, GH);
  arch(m, 0, 0, 33, GH, 16.5, '#000000', 0.5);
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(mask, 0, 0);
  c.drawImage(glow, CX - 16.5, AY + 4.5);
  // the yoke beam the bell hangs from, on two brackets
  B(c, CX - 16.5, BELL.y - 4, 33, 3, '#0d4a56');
  B(c, CX - 16.5, BELL.y - 4, 33, 0.5, '#2a8f92');
  B(c, CX - 3, BELL.y - 5, 6, 5, '#0d4a56');
  B(c, CX - 2, BELL.y - 4, 4, 3, '#2a8f92');
  // dolphins in the spandrels, heads toward the keystone
  for (const s of [-1, 1]) {
    const dx = CX + s * 20.5;
    poly(c, [[dx - s * 1.5, BT + 9], [dx + s * 3.5, BT + 5.5], [dx + s * 5.5, BT + 8], [dx + s * 2, BT + 11.5], [dx + s * 1.5, BT + 16], [dx - s * 1, BT + 16]], '#4f86a8', 0.5);
    poly(c, [[dx - s * 0.5, BT + 9.5], [dx + s * 3.5, BT + 6.5], [dx + s * 4.5, BT + 8]], '#86b6d0', 0.5);
    B(c, dx + (s > 0 ? 4.5 : -6), BT + 7, 1.5, 1, '#4f86a8');
    B(c, dx - (s > 0 ? 2 : -0.5), BT + 16, 3, 1, '#4f86a8');
    B(c, dx + (s > 0 ? -2.5 : 1.5), BT + 7.5, 1.5, 1.5, '#4f86a8');
    B(c, dx + s * 2.5 - 0.25, BT + 7.5, 0.5, 0.5, M.white);
  }
  B(c, CX - 2.5, AY - 1.5, 5, 5, M.ink);
  B(c, CX - 2, AY - 1, 4, 4, Z.verdLite);
  B(c, CX - 2, AY - 1, 4, 1, '#d8fff0');

  /* ---- cornice with a wave frieze ---- */
  const CT = 78;
  B(c, 278.5, CT - 0.5, 84, 16, M.ink);
  B(c, 279, CT, 83, 3.5, M.lite);
  B(c, 279, CT, 83, 1, M.white);
  B(c, 280, CT + 3.5, 81, 1.5, Z.bronze);
  B(c, 280, CT + 3.5, 81, 0.5, Z.lite);
  B(c, 281, CT + 5, 79, 7, M.lite);
  for (let x = 282; x < 358; x += 7) {
    if (Math.abs(x + 3.5 - CX) < 7.5) continue;
    B(c, x, CT + 9.5, 6.5, 1.5, '#4f86a8');
    B(c, x + 3, CT + 8, 3.5, 1.5, '#4f86a8');
    B(c, x + 2, CT + 6.5, 3.5, 1.5, '#4f86a8');
    B(c, x + 1.5, CT + 7.5, 1, 1.5, '#4f86a8');
    B(c, x + 3.5, CT + 8.5, 1, 1, M.lite);
    B(c, x, CT + 11, 7, 0.5, '#7fb0c8');
  }
  disc(c, CX, CT + 9, 6, 4.5, M.ink, 0.5);
  disc(c, CX, CT + 9, 5.5, 4, Z.dark, 0.5);
  scallop(c, CX, CT + 12, 5, Z.lite, '#f0d68a', Z.dark);
  B(c, 280, CT + 12, 81, 1.5, Z.bronze);
  B(c, 280, CT + 13, 81, 0.5, Z.dark);
  B(c, 281, CT + 13.5, 79, 1.5, M.shade);

  /* ---- the dome: pale and glassy, ribbed, lit on its left shoulder; a bronze ball on top ---- */
  const DR = 34;
  const DH = 22;
  dome(c, CX, CT, DR + 0.5, DH + 0.5, M.ink, 0.5);
  dome(c, CX, CT, DR, DH, '#b4dfe3', 0.5);
  for (let y = CT - DH; y < CT; y += 0.5) {
    const d = (CT - y) / DH;
    if (d >= 1) continue;
    const hw = DR * Math.sqrt(1 - d * d);
    B(c, CX + hw * 0.6, y, hw * 0.4, 0.5, '#93c5d0');
    B(c, CX + hw * 0.86, y, hw * 0.14, 0.5, '#7ab0c0');
    B(c, CX - hw * 0.84, y, hw * 0.4, 0.5, '#d6f1ef');
    B(c, CX - hw * 0.74, y, hw * 0.14, 0.5, '#f4fdfb');
    for (const k of [0.3, 0.58, 0.8, 0.95]) {
      B(c, CX - hw * k, y, 0.5, 0.5, '#7fb4c2');
      B(c, CX - hw * k + 0.5, y, 0.5, 0.5, '#e4f7f5');
      B(c, CX + hw * k, y, 0.5, 0.5, '#6fa5b6');
    }
    B(c, CX - 0.25, y, 0.5, 0.5, '#7fb4c2');
  }
  // lead bands round the dome
  for (const k of [0.34, 0.68]) {
    const y = CT - DH * k;
    const hw = DR * Math.sqrt(1 - k * k);
    B(c, CX - hw, y, hw * 2, 0.5, '#7fb4c2');
  }
  B(c, CX - 5, CT - DH - 2, 10, 3, M.ink);
  B(c, CX - 4.5, CT - DH - 1.5, 9, 2, Z.bronze);
  B(c, CX - 4.5, CT - DH - 1.5, 9, 0.5, Z.lite);
  disc(c, CX, CT - DH - 4, 3.5, 3.5, M.ink, 0.5);
  disc(c, CX, CT - DH - 4, 3, 3, Z.bronze, 0.5);
  disc(c, CX - 1, CT - DH - 5, 1.5, 1.5, Z.lite, 0.5);
};

/** The bell on its own, cast in pale sea-green metal that gives off light; hung at 0, 0 of a 26 x 26 sprite's top centre. */
export const paintBellAt = (c: Ctx, x: number, y: number) => {
  const lite = '#c8fff0';
  const base = '#7fe9d2';
  const dark = '#3fb3a6';
  B(c, x - 2, y - 2, 4, 3, dark);
  B(c, x - 1, y - 1.5, 2, 1.5, '#157078');
  B(c, x - 3.5, y + 1, 7, 1.5, base);
  for (let d = 2.5; d < 19; d += 0.5) {
    const k = (d - 2.5) / 16.5;
    const hw = Math.round((4 + 5 * Math.pow(k, 0.55) + (k > 0.85 ? (k - 0.85) * 16 : 0)) * 2) / 2;
    c.fillStyle = base;
    c.fillRect(x - hw, y + d, hw * 2, 0.5);
    c.fillStyle = lite;
    c.fillRect(x - hw + 1.5, y + d, 2, 0.5);
    c.fillStyle = dark;
    c.fillRect(x + hw - 2.5, y + d, 2.5, 0.5);
  }
  B(c, x - 6.5, y + 7.5, 13, 0.5, dark);
  B(c, x - 9, y + 16, 18, 0.5, dark);
  B(c, x - 11, y + 19, 22, 1.5, base);
  B(c, x - 11, y + 19, 6, 0.5, lite);
  B(c, x - 11, y + 20, 22, 0.5, dark);
  B(c, x - 1.5, y + 20.5, 3, 3, dark);
  B(c, x - 1.5, y + 20.5, 1, 1, lite);
};

const RED: readonly [string, string] = ['#dc6f58', '#f4a58c'];

/** Everything that has grown on the tower and does not move: weed pads with long hanging strands, coral, anemones and sponges. */
export const paintTowerGrowth = (c: Ctx) => {
  // on the cornice, against the dome
  moss(c, 290, 77.5, 30, [[3, 8], [9, 15], [14, 26], [20, 10], [25, 6]], 1);
  coral(c, 342, 78, 22, RED[0], RED[1], 21, 0.6, 4, 2);
  coral(c, 351, 78, 14, RED[0], RED[1], 22, 0.7, 3.5, 2);
  bush(c, 333, 77, 10, 5, '#5a62b0', '#8a92d8', '#3a4284', 3);
  moss(c, 336, 78.5, 20, [[5, 6], [12, 9]], 4);
  // on the ledge under the bell
  coral(c, 279, LEDGE, 30, RED[0], RED[1], 23, 0.65, 4, 2);
  bush(c, 285, LEDGE - 1, 10, 6, '#6a5ab0', '#9a8ad8', '#463a80', 5);
  moss(c, 272, LEDGE + 2, 14, [[1, 34], [4, 22], [8, 44], [11, 16]], 17);
  moss(c, 288, LEDGE + 1, 26, [[3, 12], [9, 7], [20, 9]], 6);
  bush(c, 303, LEDGE - 2, 13, 7, '#e08a78', '#f8c0a8', '#b05a50', 7);
  bush(c, 334, LEDGE - 2, 12, 7, '#3f7fb8', '#7ab4e0', '#2a5688', 8);
  bush(c, 349, LEDGE - 3, 18, 11, '#a04f9e', '#d088c8', '#6c3274', 9);
  moss(c, 332, LEDGE + 2, 26, [[4, 14], [9, 24], [14, 9], [17, 40], [21, 52], [24, 30]], 10);
  // tufts on the sills and bands, clear of the openings
  moss(c, 284, holeTop(1) + OPEN.h + 1, 8, [[2, 7], [5, 12]], 31);
  moss(c, 347, holeTop(2) + OPEN.h + 1, 9, [[3, 9], [6, 5]], 32);
  moss(c, 276, holeTop(3) + OPEN.h + 1, 9, [[2, 10], [5, 18], [7, 7]], 33);
  bush(c, 351, holeTop(0) + OPEN.h, 6, 3, '#e08a78', '#f8c0a8', '#b05a50', 34);
  bush(c, 289, holeTop(2) + OPEN.h, 6, 3, '#6a5ab0', '#9a8ad8', '#463a80', 35);
  // on the ledge under the lowest window, clear of the opening
  coral(c, 277, FOOT, 30, RED[0], RED[1], 25, 0.7, 4, 2.5);
  bush(c, 287, FOOT - 1, 11, 6, '#2f6f8a', '#5aa0b8', '#1f4a64', 11);
  bush(c, 352, FOOT - 1.5, 13, 8, '#c8506a', '#f08898', '#8a3048', 12);
  moss(c, 280, FOOT + 3, 18, [[4, 18], [9, 28], [13, 12]], 15);
  moss(c, 340, FOOT + 3.5, 16, [[4, 10], [10, 22]], 16);
  // growing from the sand against the plinth
  coral(c, 286, 524, 56, RED[0], RED[1], 24, 0.6, 5, 2.5);
  coral(c, 271, 526, 34, RED[0], RED[1], 26, 0.7, 4.5, 2.5);
  bush(c, 310, 522, 22, 12, '#2f6f8a', '#5aa0b8', '#1f4a64', 13);
  bush(c, 334, 520, 16, 10, '#c8506a', '#f08898', '#8a3048', 14);
  bush(c, 350, 522, 18, 13, '#3f7fb8', '#7ab4e0', '#2a5688', 18);
  bush(c, 322, 470, 10, 5, '#a04f9e', '#d088c8', '#6c3274', 19);
  moss(c, 306, 455, 14, [[4, 12], [9, 7]], 20);
};
