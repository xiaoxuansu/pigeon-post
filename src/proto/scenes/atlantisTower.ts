// The bell tower of Atlantis: pale blue-white marble with fluted pilasters, bands of bronze gone green, shell and
// trident ornament, a domed top over a bell that still glows. Its five arched windows are the pigeonholes and sit
// exactly on the contract rectangles (RACK / holeTop). Reference: refs/locked/scene_atlantis.png.
import { canvasOf, hash } from '../art/base';
import type { Ctx } from '../art/base';
import { B, arch, bush, coral, disc, dome, moss, poly, ring, scallop, stroke } from './atlantisKit';
import { RACK, holeTop } from './types';

export const OPEN = { x: RACK.x, w: RACK.w - 5, h: RACK.pitch - RACK.gap, rise: 4 };
/** How far the belfry is squeezed so the dome stays under the score slip. */
const D = 12;
export const BELL = { x: 319.5, y: 100 + D - 1 };

const M = { white: '#f2fbf9', lite: '#e2f4f2', base: '#c9e7e9', shade: '#a4cfd7', deep: '#7cb0be', vein: '#93c6cf', ink: '#1f4252' };
const Z = { bronze: '#8c7240', lite: '#bfa25a', dark: '#5a4628', verd: '#4fa696', verdLite: '#8bd2bc', verdDark: '#2c7570', ground: '#6e5a34', gold: '#e8c56a' };

const FL = 293; // the marble face between the pilasters
const FW = 53;
const PL = 283;
const PR = 346;
const PW = 10;
const CX = 319.5;

const pilaster = (c: Ctx, x: number, y0: number, y1: number) => {
  const h = y1 - y0;
  B(c, x - 0.5, y0, PW + 1, h, M.ink);
  B(c, x, y0, PW, h, M.base);
  for (let f = 0; f < 4; f++) {
    B(c, x + 0.5 + f * 2.5, y0, 1, h, f === 0 ? M.white : M.lite);
    B(c, x + 1.5 + f * 2.5, y0, 1, h, f === 3 ? M.deep : M.shade);
  }
};

const collar = (c: Ctx, x: number, y: number) => {
  B(c, x - 2, y - 0.5, PW + 4, 6.5, M.ink);
  B(c, x - 1.5, y, PW + 3, 5.5, Z.bronze);
  B(c, x - 1.5, y, PW + 3, 1, Z.lite);
  B(c, x - 1.5, y + 4.5, PW + 3, 1, Z.dark);
  B(c, x, y + 1.5, 3.5, 1.5, Z.verd);
  B(c, x + 5, y + 2, 4.5, 1.5, Z.verdLite);
  B(c, x + 3, y + 3.5, 3, 1, Z.verd);
};

/** A band of bronze across the face: verdigris edge lines, a garland of swags hung from gilt knots, a shell boss in the middle. */
const band = (c: Ctx, x: number, y: number, w: number, h: number) => {
  B(c, x, y, w, h, Z.ground);
  B(c, x, y, w, 0.5, Z.verdLite);
  B(c, x, y + 0.5, w, 0.5, Z.verd);
  B(c, x, y + h - 1, w, 0.5, Z.verd);
  B(c, x, y + h - 0.5, w, 0.5, Z.verdDark);
  const cx = x + w / 2;
  const drop = h >= 5.5 ? 1 : 0.5;
  for (const s of [-1, 1]) {
    for (let i = 0; i * 8 < w / 2 - 5; i++) {
      const x0 = cx + s * (5 + i * 8);
      for (let p = 0; p < 8; p++) {
        const k = Math.sin((p + 0.5) * (Math.PI / 8));
        const dy = Math.round(k * drop * 2 * 2) / 2 / 2 + (k > 0.6 ? drop / 2 : 0);
        const px = s > 0 ? x0 + p : x0 - p - 1;
        if (px < x + 0.5 || px > x + w - 1.5) continue;
        B(c, px, y + 1.5 + Math.round(dy * 2) / 2, 1, 0.5, Z.verdLite);
        if (k > 0.9) B(c, px, y + 2 + Math.round(dy * 2) / 2, 1, 0.5, Z.verd);
      }
      const kx = s > 0 ? x0 - 0.5 : x0 - 0.5;
      if (kx > x && kx < x + w - 1) B(c, kx, y + 1, 1, 1, Z.gold);
    }
  }
  for (let i = 0; i < w / 12; i++) B(c, x + 2 + hash(i, y) * (w - 6), y + h - 1.5, 1.5 + hash(i, y + 2) * 2, 0.5, Z.dark);
  // the shell boss
  const r = Math.min(3.5, h / 2 + 1);
  disc(c, cx, y + h / 2, r + 1, h / 2 + 0.5, M.ink, 0.5);
  disc(c, cx, y + h / 2, r + 0.5, h / 2, Z.verdDark, 0.5);
  scallop(c, cx, y + h - 0.5, r, Z.verdLite, '#d8fff0', Z.verdDark);
};

/** Hairline cracks and veins on a strip of marble. */
const cracks = (c: Ctx, x: number, y: number, w: number, h: number, n: number, seed: number) => {
  for (let i = 0; i < n; i++) {
    let px = x + hash(i, seed) * w;
    let py = y + 3 + hash(i, seed + 1) * (h - 10);
    const dir = hash(i, seed + 2) < 0.5 ? -1 : 1;
    for (let s = 0; s < 3; s++) {
      const nx = Math.max(x, Math.min(x + w - 0.5, px + dir * (1 + hash(i * 5 + s, seed + 3) * 2.5)));
      const ny = py + 1.5 + hash(i * 5 + s, seed + 4) * 3;
      stroke(c, px, py, nx, ny, 0.5, s === 1 ? M.ink : M.deep, 0.5);
      px = nx;
      py = ny;
    }
  }
};

/** A trident in bronze relief, its foot at x, y. */
const trident = (c: Ctx, x: number, y: number, h: number) => {
  B(c, x - 0.5, y - h + 5, 1, h - 5, Z.bronze);
  B(c, x - 0.5, y - h + 5, 0.5, h - 5, Z.lite);
  B(c, x - 2.5, y - h + 7, 5, 1, Z.bronze);
  B(c, x - 2.5, y - h + 3, 1, 4, Z.bronze);
  B(c, x + 1.5, y - h + 3, 1, 4, Z.bronze);
  B(c, x - 0.5, y - h + 1, 1, 4, Z.lite);
  B(c, x - 3, y - h + 2, 2, 1, Z.lite);
  B(c, x + 1, y - h + 2, 2, 1, Z.bronze);
  B(c, x - 1, y - h, 2, 1.5, Z.lite);
  B(c, x - 1.5, y - 1, 3, 1, Z.dark);
  B(c, x - 0.5, y - h * 0.45, 1, 1.5, Z.verd);
};

/** A small gilt trident on a plain marble tablet set into a pilaster, centred on x, its foot at y. */
const tablet = (c: Ctx, x: number, y: number) => {
  B(c, x - 4, y - 13.5, 8, 15, M.ink);
  B(c, x - 3.5, y - 13, 7, 14, M.lite);
  B(c, x - 3.5, y - 13, 7, 0.5, M.white);
  B(c, x + 3, y - 13, 0.5, 14, M.shade);
  B(c, x - 0.5, y - 9, 1, 8.5, Z.bronze);
  B(c, x - 0.5, y - 9, 0.5, 8.5, Z.gold);
  B(c, x - 2.5, y - 7.5, 5, 1, Z.bronze);
  B(c, x - 2.5, y - 10.5, 1, 3, Z.bronze);
  B(c, x + 1.5, y - 10.5, 1, 3, Z.bronze);
  B(c, x - 0.5, y - 12, 1, 3.5, Z.gold);
  B(c, x - 3, y - 11, 1.5, 1, Z.gold);
  B(c, x + 1.5, y - 11, 1.5, 1, Z.bronze);
  B(c, x - 1.5, y - 1, 3, 1, Z.dark);
};

const veins = (c: Ctx, x: number, y: number, w: number, h: number, n: number, seed: number) => {
  for (let i = 0; i < n; i++) {
    let px = x + 2 + hash(i, seed) * (w - 4);
    let py = y + 2 + hash(i, seed + 1) * (h - 4);
    const dir = hash(i, seed + 2) < 0.5 ? -1 : 1;
    const segs = 2 + Math.floor(hash(i, seed + 3) * 3);
    for (let s = 0; s < segs; s++) {
      const nx = Math.max(x + 0.5, Math.min(x + w - 1, px + dir * (1.5 + hash(i * 7 + s, seed + 4) * 3)));
      const ny = Math.min(y + h - 1, py + 1 + hash(i * 7 + s, seed + 5) * 3.5);
      stroke(c, px, py, nx, ny, 0.5, s === 0 && i % 3 === 0 ? M.deep : M.vein, 0.5);
      px = nx;
      py = ny;
    }
  }
  for (let i = 0; i < n; i++) B(c, x + 1 + hash(i, seed + 6) * (w - 5), y + 1 + hash(i, seed + 7) * (h - 2), 2 + hash(i, seed + 8) * 3, 0.5, M.lite);
};

export const paintTowerBase = (c: Ctx) => {
  // the plinth of ashlar the tower stands on, running down behind the head and the sand
  const K = { base: '#a9d0d6', mortar: '#6f9fb0', lite: '#c4e2e4', dark: '#8dbac5' };
  B(c, 280.5, 504, 80, 100, K.mortar);
  for (let j = 0; j < 12; j++) {
    const y = 504.5 + j * 8;
    const off = j % 2 ? 9 : 0;
    for (let i = -1; i < 6; i++) {
      const x = 281 + i * 18 + off;
      const xa = Math.max(281, x);
      const xb = Math.min(360, x + 17.5);
      if (xb <= xa) continue;
      const r = hash(i + 40, j);
      B(c, xa, y, xb - xa, 7.5, r < 0.2 ? K.lite : r > 0.8 ? K.dark : K.base);
      B(c, xa, y, xb - xa, 0.5, K.lite);
      if (r > 0.45 && r < 0.6) B(c, xa + 3, y + 3, 5, 0.5, K.mortar);
    }
  }
  B(c, 280.5, 504, 0.5, 100, M.ink);
  // the ledge slab
  B(c, 276.5, 499.5, 84, 5, M.ink);
  B(c, 277, 500, 83, 4, M.lite);
  B(c, 277, 500, 83, 1, M.white);
  B(c, 277, 503, 83, 1, M.shade);
};

export const paintTower = (c: Ctx) => {
  /* ---- the shaft with the five windows, and the base storey ---- */
  B(c, FL - 0.5, 162, FW + 1, 338, M.ink);
  B(c, FL, 162, FW, 338, M.base);
  B(c, FL, 162, 2, 338, M.lite);
  B(c, FL + FW - 3, 162, 3, 338, M.shade);
  veins(c, FL, 401, FW, 97, 26, 7);
  pilaster(c, PL, 168, 500);
  pilaster(c, PR, 168, 500);
  for (const x of [PL, PR]) {
    // capital and base of each pilaster
    B(c, x - 1.5, 162, PW + 3, 6.5, M.ink);
    B(c, x - 1, 162, PW + 2, 2, M.white);
    B(c, x - 1, 164, PW + 2, 2, M.lite);
    B(c, x, 166, PW, 2, M.shade);
    B(c, x - 1.5, 494.5, PW + 3, 5.5, M.ink);
    B(c, x - 1, 495, PW + 2, 2, M.lite);
    B(c, x - 1, 497, PW + 2, 3, M.base);
    collar(c, x, 258.5);
    collar(c, x, 350.5);
  }
  // corbel table of little arches under the ledge
  for (let k = 0; k < 9; k++) {
    arch(c, FL + 1 + k * 5.8, 162.5, 4.5, 4.5, 2.2, M.deep, 0.5);
    arch(c, FL + 1.5 + k * 5.8, 163.5, 3.5, 3.5, 1.7, M.shade, 0.5);
  }
  for (let i = 0; i < RACK.holes; i++) {
    const y = holeTop(i);
    // the moulded frame, outside the opening; the opening is the contract rectangle, its head only just rounded
    arch(c, OPEN.x - 3, y - 1.5, OPEN.w + 6, OPEN.h + 1.5, OPEN.rise + 2, M.ink, 0.5);
    arch(c, OPEN.x - 2.5, y - 1, OPEN.w + 5, OPEN.h + 1, OPEN.rise + 1.5, M.white, 0.5);
    arch(c, OPEN.x - 1.5, y - 0.5, OPEN.w + 3, OPEN.h + 0.5, OPEN.rise + 1, M.shade, 0.5);
    arch(c, OPEN.x - 0.5, y - 0.5, OPEN.w + 1, OPEN.h + 0.5, OPEN.rise + 0.5, M.ink, 0.5);
    arch(c, OPEN.x, y, OPEN.w, OPEN.h, OPEN.rise, '#0e2136', 0.5);
    // cracks in the marble of this storey, a gilt trident on each pilaster
    cracks(c, PL, y, PW + 2.5, OPEN.h, 2, 60 + i * 9);
    cracks(c, PR - 2.5, y, PW + 2.5, OPEN.h, 2, 64 + i * 9);
    tablet(c, PL + PW / 2, y + 27);
    tablet(c, PR + PW / 2, y + 27);
  }
  for (let i = 0; i < RACK.holes; i++) {
    const y = holeTop(i) + OPEN.h;
    // the sill, then the bronze band filling the rest of the gap
    B(c, FL, y, FW, 1.5, M.ink);
    B(c, FL + 0.5, y, FW - 1, 1, M.white);
    B(c, FL, y + 1.5, FW, 4.5, M.ink);
    band(c, FL + 0.5, y + 1.5, FW - 1, 4);
  }

  /* ---- the base storey: a shell medallion over a sealed bronze door, tridents either side ---- */
  ring(c, CX, 424, 13, 1, M.ink, 0.5);
  ring(c, CX, 424, 12.5, 2, Z.bronze, 0.5);
  ring(c, CX, 424, 12.5, 0.5, Z.lite, 0.5);
  disc(c, CX, 424, 10.5, 10.5, '#7fb4c2', 0.5);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 6.283 + 0.4;
    B(c, CX + Math.cos(a) * 11.5 - 0.5, 424 + Math.sin(a) * 11.5 - 0.5, 1.5, 1, i % 2 ? Z.verd : Z.verdLite);
  }
  scallop(c, CX, 431, 9, M.lite, M.white, M.deep);
  arch(c, CX - 15, 444.5, 30, 55.5, 15, M.ink, 0.5);
  arch(c, CX - 14.5, 445, 29, 55, 14.5, M.white, 0.5);
  arch(c, CX - 13, 446.5, 26, 53.5, 13, M.shade, 0.5);
  arch(c, CX - 12, 447.5, 24, 52.5, 12, M.ink, 0.5);
  arch(c, CX - 11.5, 448, 23, 52, 11.5, Z.verdDark, 0.5);
  arch(c, CX - 10.5, 449.5, 21, 50.5, 10.5, Z.verd, 0.5);
  for (const dx of [-9, 1.5]) {
    B(c, CX + dx, 462, 7.5, 14, Z.verdDark);
    B(c, CX + dx + 0.5, 462.5, 6.5, 13, Z.verd);
    B(c, CX + dx + 0.5, 462.5, 6.5, 0.5, Z.verdLite);
    B(c, CX + dx, 480, 7.5, 16, Z.verdDark);
    B(c, CX + dx + 0.5, 480.5, 6.5, 15, Z.verd);
    B(c, CX + dx + 0.5, 480.5, 6.5, 0.5, Z.verdLite);
  }
  B(c, CX - 0.5, 448, 1, 52, M.ink);
  for (let i = 0; i < 10; i++) B(c, CX - 9 + hash(i, 301) * 17, 452 + hash(i, 303) * 44, 2 + hash(i, 305) * 3, 1, i % 3 ? Z.bronze : Z.verdLite);
  ring(c, CX - 3, 478, 1.5, 0.5, Z.lite, 0.5);
  ring(c, CX + 3, 478, 1.5, 0.5, Z.lite, 0.5);
  trident(c, 299, 492, 34);
  trident(c, 340, 492, 34);

  /* ---- the ledge over the windows ---- */
  B(c, 280.5, 155.5, 78, 7, M.ink);
  band(c, 281, 156, 77, 6);
  B(c, 278.5, 150.5, 82, 5.5, M.ink);
  B(c, 279, 151, 81, 4.5, M.lite);
  B(c, 279, 151, 81, 1, M.white);
  B(c, 279, 154.5, 81, 1, M.shade);

  /* ---- the belfry ---- */
  B(c, 285.5, 82 + D, 68, 69 - D, M.ink);
  B(c, 286, 82 + D, 67, 69 - D, M.base);
  veins(c, 296, 84 + D, 47, 10, 4, 21);
  pilaster(c, 286, 86 + D, 151);
  pilaster(c, 343, 86 + D, 151);
  for (const x of [286, 343]) {
    B(c, x - 1.5, 82 + D, PW + 3, 4.5, M.ink);
    B(c, x - 1, 82 + D, PW + 2, 2, M.white);
    B(c, x, 84 + D, PW, 2, M.shade);
    B(c, x - 1, 147, PW + 2, 4, M.lite);
    B(c, x - 1, 146.5, PW + 2, 0.5, M.ink);
    cracks(c, x, 104, PW, 38, 2, 31 + x);
  }
  const AY = 88.5 + D;
  arch(c, CX - 19.5, AY, 39, 151 - AY, 19.5, M.ink, 0.5);
  arch(c, CX - 19, AY + 0.5, 38, 150.5 - AY, 19, M.white, 0.5);
  arch(c, CX - 17.5, AY + 2, 35, 149 - AY, 17.5, M.shade, 0.5);
  arch(c, CX - 16, AY + 3.5, 32, 147.5 - AY, 16, M.ink, 0.5);
  // the glow inside the bell chamber, brightest round the bell
  const GH = 147 - AY;
  const [glow, g] = canvasOf(31, GH);
  B(g, 0, 0, 31, GH, '#157078');
  const steps: readonly (readonly [number, string])[] = [[27, '#18808a'], [22, '#1c939a'], [17, '#22a7a6'], [12.5, '#2cbcb0'], [8.5, '#3fd2bf']];
  for (const [r, col] of steps) disc(g, 15.5, BELL.y + 10 - (AY + 4), r, r * 1.05, col, 0.5);
  const [mask, m] = canvasOf(31, GH);
  arch(m, 0, 0, 31, GH, 15.5, '#000000', 0.5);
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(mask, 0, 0);
  c.drawImage(glow, CX - 15.5, AY + 4);
  // the yoke beam the bell hangs from
  B(c, CX - 15.5, BELL.y - 3.5, 31, 2.5, '#0f5560');
  B(c, CX - 15.5, BELL.y - 3.5, 31, 0.5, '#2a8f92');
  // dolphins in the spandrels, heads toward the keystone
  for (const s of [-1, 1]) {
    const dx = CX + s * 19;
    poly(c, [[dx - s * 1, 90 + D], [dx + s * 4, 87 + D], [dx + s * 5.5, 89 + D], [dx + s * 2, 92 + D], [dx + s * 1.5, 96 + D], [dx - s * 0.5, 96 + D]], '#4f86a8', 0.5);
    B(c, dx + (s > 0 ? 4.5 : -6), 88 + D, 1.5, 1, '#4f86a8');
    B(c, dx - (s > 0 ? 1.5 : -0.5), 96 + D, 2.5, 1, '#4f86a8');
    B(c, dx + s * 2.5 - 0.25, 88.5 + D, 0.5, 0.5, M.white);
  }
  B(c, CX - 2, 86.5 + D, 4, 3.5, M.ink);
  B(c, CX - 1.5, 87 + D, 3, 2.5, Z.verdLite);

  c.save();
  c.translate(0, D);
  /* ---- cornice with a wave frieze, the dome, the finial ---- */
  B(c, 281.5, 65.5, 76, 17, M.ink);
  B(c, 282, 80, 75, 2, M.lite);
  B(c, 283, 78.5, 73, 1.5, Z.bronze);
  B(c, 284, 70.5, 71, 8, M.lite);
  for (let x = 285; x < 352; x += 7) {
    if (Math.abs(x + 3 - CX) < 6) continue;
    B(c, x, 75.5, 6, 1.5, '#4f86a8');
    B(c, x + 3, 74, 3, 1.5, '#4f86a8');
    B(c, x + 2, 72.5, 3, 1.5, '#4f86a8');
    B(c, x + 1.5, 73.5, 1, 1, '#4f86a8');
    B(c, x, 77, 7, 0.5, '#7fb0c8');
  }
  disc(c, CX, 74.5, 5, 3.5, Z.dark, 0.5);
  scallop(c, CX, 77.5, 4.5, Z.lite, '#e0c47a', Z.dark);
  B(c, 283, 69, 73, 1.5, Z.bronze);
  B(c, 283, 69, 73, 0.5, Z.lite);
  B(c, 280.5, 65.5, 78, 4, M.ink);
  B(c, 281, 66, 77, 3, M.lite);
  B(c, 281, 66, 77, 1, M.white);

  dome(c, CX, 66, 31, 20, M.ink, 0.5);
  dome(c, CX, 66, 30.5, 19.5, '#b9e0e4', 0.5);
  // light on the left shoulder, shade on the right, ribs between
  for (let y = 46; y < 66; y += 0.5) {
    const d = (66 - y) / 19.5;
    if (d >= 1) continue;
    const hw = 30.5 * Math.sqrt(1 - d * d);
    B(c, CX + hw * 0.62, y, hw * 0.38, 0.5, '#98c8d2');
    B(c, CX - hw * 0.8, y, hw * 0.35, 0.5, '#dcf3f1');
    B(c, CX - hw * 0.7, y, hw * 0.12, 0.5, '#f4fdfb');
    for (const k of [0.34, 0.66, 0.9]) {
      B(c, CX - hw * k, y, 0.5, 0.5, '#7fb4c2');
      B(c, CX + hw * k, y, 0.5, 0.5, '#7fb4c2');
    }
    B(c, CX - 0.25, y, 0.5, 0.5, '#7fb4c2');
  }
  B(c, CX - 4, 44.5, 8, 2.5, M.ink);
  B(c, CX - 3.5, 45, 7, 1.5, Z.bronze);
  B(c, CX - 3.5, 45, 7, 0.5, Z.lite);
  disc(c, CX, 42.5, 3, 3, M.ink, 0.5);
  disc(c, CX, 42.5, 2.5, 2.5, Z.bronze, 0.5);
  disc(c, CX - 0.5, 42, 1, 1, Z.lite, 0.5);
  c.restore();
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

/** Everything that has grown on the tower and does not move: weed pads, coral, anemones and sponges. */
export const paintTowerGrowth = (c: Ctx) => {
  // on the cornice, against the dome
  moss(c, 291, 66.5 + D, 24, [[4, 9], [10, 17], [17, 7]], 1);
  coral(c, 343, 66 + D, 17, RED[0], RED[1], 21, 0.6, 2, 1);
  coral(c, 350, 66 + D, 12, RED[0], RED[1], 22, 0.7, 1.5, 1);
  bush(c, 332, 65.5 + D, 9, 4, '#5a62b0', '#8a92d8', '#3a4284', 3);
  moss(c, 334, 67 + D, 16, [[5, 5]], 4);
  // on the ledge under the bell
  coral(c, 283, 151, 28, RED[0], RED[1], 23, 0.65, 2, 1);
  bush(c, 287, 150, 9, 5, '#6a5ab0', '#9a8ad8', '#463a80', 5);
  moss(c, 290, 152, 24, [[1, 30], [5, 14], [12, 6]], 6);
  bush(c, 304, 149, 10, 5, '#e08a78', '#f8c0a8', '#b05a50', 7);
  bush(c, 335, 149, 12, 7, '#3f7fb8', '#7ab4e0', '#2a5688', 8);
  bush(c, 348, 148.5, 16, 9, '#a04f9e', '#d088c8', '#6c3274', 9);
  moss(c, 334, 153, 20, [[5, 28], [10, 40], [15, 20]], 10);
  // at the foot, on the plinth
  coral(c, 286, 500, 44, RED[0], RED[1], 24, 0.6, 3, 1.5);
  coral(c, 279, 500, 24, RED[0], RED[1], 25, 0.7, 2.5, 1.5);
  bush(c, 304, 499, 18, 9, '#2f6f8a', '#5aa0b8', '#1f4a64', 11);
  bush(c, 331, 499, 12, 7, '#c8506a', '#f08898', '#8a3048', 12);
  bush(c, 341, 499.5, 12, 6, '#3f7fb8', '#7ab4e0', '#2a5688', 13);
  bush(c, 353, 498.5, 14, 10, '#c8506a', '#f08898', '#8a3048', 14);
  moss(c, 296, 501.5, 16, [[5, 16], [10, 9]], 15);
  moss(c, 344, 502, 12, [[6, 7]], 16);
};
