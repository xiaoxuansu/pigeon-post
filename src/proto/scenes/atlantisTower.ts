// The bell tower of Atlantis: pale blue-white marble with fluted pilasters, bands of bronze gone green, shell and
// trident ornament, a domed top over a bell that still glows. Its five arched windows are the pigeonholes and sit
// exactly on the contract rectangles (RACK / holeTop). Reference: refs/locked/scene_atlantis.png.
import { canvasOf, hash } from '../art/base';
import type { Ctx } from '../art/base';
import { B, arch, bush, coral, disc, dome, moss, poly, ring, scallop, stroke } from './atlantisKit';
import { RACK, holeTop } from './types';

export const OPEN = { x: RACK.x, w: RACK.w - 5, h: RACK.pitch - RACK.gap, rise: 4 };
export const BELL = { x: 319.5, y: 106 };

const M = { white: '#f2fcfa', lite: '#dbf3f1', base: '#c6e9e9', shade: '#9bcfd6', deep: '#6ea9b8', vein: '#86bfca', ink: '#1f4252' };
const Z = { bronze: '#8c7240', lite: '#b39a5c', dark: '#5a4628', verd: '#4fa696', verdLite: '#8bd2bc', verdDark: '#2c7570', ground: '#7d6a44', gold: '#c9ad62' };

const CX = 319.5;
const PL = 276; // the corner pilasters; the right one runs off the picture
const PR = 355;
const PW = 9;
const WL = 286; // the marble wall between them
const WW = 68;
const LEDGE = 146; // top of the ledge the bell stage stands on
const STOREY = 398; // under the lowest window: the band, then a blind storey with a shell niche
const SHAFT = 484; // where the marble shaft ends
/** Top of the low ashlar ledge the tower stands on, where the coral garden grows. */
export const FOOT = 490;

/** A fluted pilaster: every mark is a whole unit wide. */
const pilaster = (c: Ctx, x: number, y0: number, y1: number, w = PW) => {
  const h = y1 - y0;
  B(c, x - 1, y0, w + 2, h, M.ink);
  B(c, x, y0, w, h, M.lite);
  B(c, x, y0, 1, h, M.white);
  for (let f = 0; f < 3; f++) B(c, x + 2 + Math.round((f * (w - 5)) / 2), y0, 1, h, M.shade);
  B(c, x + w - 1, y0, 1, h, M.shade);
};

const collar = (c: Ctx, x: number, y: number) => {
  B(c, x - 2, y, PW + 4, 6, M.ink);
  B(c, x - 1, y + 1, PW + 2, 4, Z.bronze);
  B(c, x - 1, y + 1, PW + 2, 1, Z.lite);
  B(c, x - 1, y + 4, PW + 2, 1, Z.dark);
  B(c, x, y + 2, 3, 2, Z.verd);
  B(c, x + 5, y + 2, 3, 1, Z.verdLite);
  B(c, x + 4, y + 3, 3, 1, Z.verd);
};

/** A band of bronze across the wall: a garland of verdigris swags hung from dull gilt knots, a shell boss in the middle. */
const band = (c: Ctx, x: number, y: number, w: number, h: number) => {
  const tall = h > 4;
  B(c, x, y, w, h, Z.ground);
  B(c, x, y, w, 1, tall ? Z.lite : Z.dark);
  if (tall) {
    B(c, x, y - 1, w, 1, M.ink);
    B(c, x, y + h - 1, w, 1, Z.dark);
    B(c, x, y + h, w, 1, M.ink);
  }
  const per = tall ? 12 : 8;
  const drop = tall ? h - 5 : 1;
  const mid = Math.floor(w / 2);
  for (let px = 0; px < w; px++) {
    const k = (((px - mid) % per) + per) % per;
    const d = Math.round(Math.sin(((k + 0.5) / per) * Math.PI) * drop);
    B(c, x + px, y + 1 + d, 1, tall ? 2 : 1, Math.floor(px / 2) % 3 === 0 ? Z.verdLite : Z.verd);
    if (tall && px % 5 === 2) B(c, x + px, y + 3 + d, 1, 1, Z.verdDark);
    if (k === 0) B(c, x + px, y + 1, 1, tall ? 2 : 1, Z.gold);
  }
  // the shell boss, a fan standing on the band's lower edge
  const r = tall ? 5 : 3;
  const cx = x + mid;
  B(c, cx - r - 1, y + h - (tall ? 5 : 2), r * 2 + 2, tall ? 5 : 2, M.ink);
  B(c, cx - r + 1, y + h - (tall ? 6 : 3), r * 2 - 2, 1, M.ink);
  B(c, cx - r, y + h - (tall ? 4 : 2), r * 2, tall ? 4 : 2, Z.verdLite);
  B(c, cx - r + 2, y + h - (tall ? 5 : 3), r * 2 - 4, 1, '#c4f2de');
  for (let i = 1; i < r * 2; i += 2) B(c, cx - r + i, y + h - (tall ? 3 : 1), 1, tall ? 3 : 1, Z.verdDark);
};

/** A crack branching down a strip of marble, one unit wide, in the soft grey-blue of the reference. */
const cracks = (c: Ctx, x: number, y: number, w: number, h: number, n: number, seed: number) => {
  for (let i = 0; i < n; i++) {
    let px = Math.round(x + hash(i, seed) * (w - 1));
    let py = Math.round(y + 2 + hash(i, seed + 1) * Math.max(1, h - 14));
    const dir = hash(i, seed + 2) < 0.5 ? -1 : 1;
    for (let s = 0; s < 4; s++) {
      const len = 2 + Math.round(hash(i * 5 + s, seed + 4) * 2);
      B(c, px, py, 1, len, s === 1 ? M.deep : M.vein);
      py += len;
      px = Math.max(x, Math.min(x + w - 1, px + dir * (s === 2 ? -1 : 1)));
    }
  }
};

/** Veined marble: soft lighter and greyer clouds in flat patches, no line thinner than a unit. */
const marble = (c: Ctx, x: number, y: number, w: number, h: number, seed: number) => {
  const n = Math.max(2, Math.round((w * h) / 90));
  for (let i = 0; i < n; i++) {
    const bw = 2 + Math.round(hash(i, seed + 22) * Math.min(4, w - 3));
    const bx = Math.round(x + hash(i, seed + 20) * (w - bw));
    const by = Math.round(y + hash(i, seed + 21) * (h - 3));
    const col = hash(i, seed + 23) < 0.6 ? M.lite : M.shade;
    B(c, bx, by, bw, 1, col);
    B(c, bx + 1, by + 1, Math.max(1, bw - 2), 1, col);
  }
};

/** A trident inlaid in the wall in dull bronze, its foot at x, y; s = 2 draws it twice the size. */
const trident = (c: Ctx, x: number, y: number, h: number, s = 1) => {
  const col = '#a3915f';
  const lo = '#786c48';
  B(c, x, y - h + 3 * s, s, h - 3 * s, col);
  B(c, x - 2 * s, y - h + 5 * s, 5 * s, s, col);
  B(c, x - 2 * s, y - h + s, s, 4 * s, col);
  B(c, x + 2 * s, y - h + s, s, 4 * s, col);
  B(c, x, y - h, s, 3 * s, col);
  if (s > 1) {
    B(c, x - 2 * s - 1, y - h + s, 1, 2, col);
    B(c, x + 3 * s, y - h + s, 1, 2, col);
    B(c, x + s - 1, y - h + 3 * s, 1, h - 3 * s, lo);
  }
  B(c, x - s, y, 3 * s, 1, lo);
  B(c, x, y - Math.round(h * 0.4), s, 2, Z.verd);
};

export const paintTowerBase = (c: Ctx) => {
  // the low wall of ashlar the tower stands on, its foot in the sand
  const K = { base: '#9cc6ca', mortar: '#6a9dab', lite: '#b8dadb', dark: '#82b2bb', deep: '#4d8496' };
  B(c, 261, FOOT + 6, 99, 50, M.ink);
  B(c, 262, FOOT + 6, 98, 50, K.mortar);
  for (let j = 0; j < 8; j++) {
    const y = FOOT + 7 + j * 6;
    const off = j % 2 ? 8 : 0;
    for (let i = -1; i < 8; i++) {
      const x = 263 + i * 16 + off;
      const xa = Math.max(262, x);
      const xb = Math.min(360, x + 15);
      if (xb <= xa) continue;
      const r = hash(i + 40, j);
      B(c, xa, y, xb - xa, 5, r < 0.22 ? K.lite : r > 0.72 ? K.dark : K.base);
      B(c, xa, y, xb - xa, 1, r > 0.72 ? K.base : K.lite);
      if (r > 0.45 && r < 0.6) B(c, xa + 4, y + 2, 3, 1, K.dark);
    }
  }
  B(c, 262, FOOT + 6, 98, 2, K.deep);
  // the ledge slab
  B(c, 257, FOOT - 1, 103, 8, M.ink);
  B(c, 258, FOOT, 102, 6, M.lite);
  B(c, 258, FOOT, 102, 2, M.white);
  B(c, 258, FOOT + 4, 102, 2, M.shade);
  B(c, 300, FOOT + 2, 1, 4, M.deep);
  B(c, 301, FOOT + 1, 1, 2, M.deep);
  B(c, 338, FOOT + 3, 1, 3, M.deep);
};

export const paintTower = (c: Ctx) => {
  /* ---- the marble shaft: the wall with the five windows, and a blind storey below them ---- */
  B(c, WL - 1, 160, 360 - WL + 1, SHAFT - 160, M.ink);
  B(c, WL, 160, WW, SHAFT - 160, M.base);
  pilaster(c, PL, 168, SHAFT);
  pilaster(c, PR, 168, SHAFT);
  for (const x of [PL, PR]) {
    // capital and base of each pilaster
    B(c, x - 2, 160, PW + 4, 9, M.ink);
    B(c, x - 1, 161, PW + 2, 2, M.white);
    B(c, x - 1, 163, PW + 2, 2, M.lite);
    B(c, x, 165, PW, 2, M.shade);
    B(c, x - 3, SHAFT - 7, PW + 6, 14, M.ink);
    B(c, x - 1, SHAFT - 6, PW + 2, 2, M.white);
    B(c, x - 2, SHAFT - 4, PW + 4, 10, M.lite);
    B(c, x - 2, SHAFT - 4, PW + 4, 1, M.white);
    B(c, x - 2, SHAFT + 3, PW + 4, 3, M.shade);
    collar(c, x, holeTop(1) + OPEN.h);
    collar(c, x, holeTop(3) + OPEN.h);
    collar(c, x, 440);
  }
  // the corbel table of little arches under the great band
  B(c, WL, 160, WW, 8, M.lite);
  for (let k = 0; k < 9; k++) {
    arch(c, WL + 0.5 + k * 7.5, 161, 6, 7, 3, M.ink, 0.5);
    arch(c, WL + 1.5 + k * 7.5, 162, 4, 6, 2, M.shade, 0.5);
  }
  B(c, WL, 167, WW, 1, M.ink);
  for (let i = 0; i < RACK.holes; i++) {
    const y = holeTop(i);
    // the storey's marble: lit down its left edge, clouded, a crack here and there
    B(c, WL, y - 1, 1, OPEN.h + 1, M.lite);
    marble(c, WL + 1, y + 1, 5, OPEN.h - 2, 70 + i * 13);
    marble(c, 347, y + 1, 7, OPEN.h - 2, 76 + i * 13);
    if (i % 2 === 0) cracks(c, WL + 1, y + 20, 5, 20, 1, 60 + i * 9);
    else cracks(c, 348, y, 5, 24, 1, 64 + i * 9);
    // the moulded marble surround, outside the opening; the opening is the contract rectangle, its head only just rounded
    B(c, OPEN.x - 4, y - 1, OPEN.w + 8, OPEN.h + 1, M.ink);
    B(c, OPEN.x - 3, y - 1, OPEN.w + 6, OPEN.h + 1, M.white);
    B(c, OPEN.x - 1, y, 1, OPEN.h, M.lite);
    B(c, OPEN.x + OPEN.w, y - 1, 3, OPEN.h + 1, M.lite);
    B(c, OPEN.x + OPEN.w + 2, y - 1, 1, OPEN.h + 1, M.shade);
    B(c, OPEN.x, y, OPEN.w, OPEN.rise + 1, M.shade);
    arch(c, OPEN.x - 1, y - 1, OPEN.w + 2, OPEN.h + 1, OPEN.rise + 1, M.ink, 0.5);
    arch(c, OPEN.x, y, OPEN.w, OPEN.h, OPEN.rise, '#12303f', 0.5);
    // a bronze trident inlaid in the wall each side
    trident(c, WL + 2, y + 30, 18);
    trident(c, 350, y + 30, 18);
  }
  for (let i = 0; i < RACK.holes; i++) {
    const y = holeTop(i) + OPEN.h;
    // the projecting sill slab, then the bronze band filling the rest of the gap
    if (i < RACK.holes - 1) {
      B(c, WL, y + 1, WW, 4, Z.ground);
      band(c, WL, y + 1, WW, 3);
      B(c, WL, y + 4, WW, 1, Z.dark);
    }
    B(c, OPEN.x - 7, y, OPEN.w + 14, 2, M.ink);
    B(c, OPEN.x - 6, y, OPEN.w + 12, 1, M.white);
  }
  /* the blind storey: a storey band, then a shell-headed niche between two great tridents */
  band(c, WL, STOREY + 1, WW, 8);
  const NT = 420;
  const NB = 466;
  B(c, WL, STOREY + 10, 1, SHAFT - STOREY - 10, M.lite);
  marble(c, WL + 2, STOREY + 12, WW - 4, SHAFT - STOREY - 16, 141);
  cracks(c, WL + 3, STOREY + 12, 12, 40, 2, 143);
  cracks(c, 338, STOREY + 14, 12, 50, 2, 147);
  arch(c, 304, NT - 4, 32, NB - NT + 4, 16, M.ink, 0.5);
  arch(c, 305, NT - 3, 30, NB - NT + 3, 15, M.white, 0.5);
  arch(c, 307, NT - 1, 26, NB - NT + 1, 13, M.lite, 0.5);
  arch(c, 308, NT, 24, NB - NT, 12, M.ink, 0.5);
  arch(c, 309, NT + 1, 22, NB - NT - 1, 11, '#3f7f92', 0.5);
  arch(c, 311, NT + 3, 20, NB - NT - 3, 10, '#5a9aab', 0.5);
  // the shell in the niche's head
  dome(c, 320, NT + 14, 10, 11, M.lite, 0.5);
  dome(c, 319, NT + 14, 6, 8, M.white, 0.5);
  for (let i = 0; i <= 6; i++) {
    const a = Math.PI * (0.08 + (0.84 * i) / 6);
    stroke(c, 320, NT + 13.5, 320 - Math.cos(a) * 9, NT + 13.5 - Math.sin(a) * 10, 1, M.deep, 0.5);
  }
  B(c, 310, NT + 14, 20, 1, M.deep);
  B(c, 317, NT + 13, 6, 2, M.white);
  trident(c, 319, NB - 4, 26, 2);
  B(c, 300, NB, 40, 5, M.ink);
  B(c, 301, NB, 38, 2, M.white);
  B(c, 301, NB + 2, 38, 2, M.shade);
  trident(c, 294, NB - 6, 32, 2);
  trident(c, 342, NB - 6, 32, 2);

  /* ---- the great band and the ledge over the windows ---- */
  band(c, 277, 152, 83, 8);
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
  const DH = 19;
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
  disc(c, CX, CT - DH - 4, 3, 3, M.ink, 0.5);
  disc(c, CX, CT - DH - 4, 2.5, 2.5, Z.bronze, 0.5);
  disc(c, CX - 1, CT - DH - 5, 1, 1, Z.lite, 0.5);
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

const CORAL: readonly [string, string] = ['#c9796a', '#e6a892'];

/** Everything that has grown on the tower and does not move: weed with hanging strands, coral, anemones and sponges. */
export const paintTowerGrowth = (c: Ctx) => {
  // on the cornice, against the dome
  moss(c, 290, 77.5, 26, [[3, 8], [9, 15], [14, 24], [21, 7]], 1);
  coral(c, 343, 78, 24, CORAL[0], CORAL[1], 21, 0.6, 2.5, 1.5);
  coral(c, 353, 78, 14, CORAL[0], CORAL[1], 22, 0.7, 2, 1.5);
  bush(c, 333, 77, 10, 5, '#5a62a0', '#8a92c8', '#3a4274', 3);
  // on the ledge under the bell: the tower's upper garden
  coral(c, 279, LEDGE, 30, CORAL[0], CORAL[1], 23, 0.65, 2.5, 1.5);
  moss(c, 271, LEDGE + 2, 15, [[2, 20], [6, 12], [11, 17]], 18);
  bush(c, 287, LEDGE - 1, 10, 6, '#6a5aa0', '#9a8ac8', '#463a70', 5);
  moss(c, 294, LEDGE + 1, 22, [[4, 9], [13, 5], [18, 11]], 6);
  bush(c, 304, LEDGE - 2, 13, 7, '#cf8a7c', '#ecbcaa', '#a05c54', 7);
  bush(c, 334, LEDGE - 2, 12, 7, '#44789f', '#7aaccc', '#2c5278', 8);
  bush(c, 349, LEDGE - 3, 18, 11, '#94528e', '#c088b8', '#643468', 9);
  moss(c, 333, LEDGE + 2, 27, [[5, 12], [10, 19], [16, 8], [22, 17]], 9);
  // the coral garden heaped on the low ledge at the tower's foot
  coral(c, 268, FOOT, 46, CORAL[0], CORAL[1], 25, 0.6, 3.5, 2);
  coral(c, 262, FOOT, 24, CORAL[0], CORAL[1], 24, 0.75, 3, 2);
  bush(c, 300, FOOT - 2, 26, 12, '#3a6f8a', '#62a0b8', '#234a64', 11);
  bush(c, 327, FOOT - 3, 22, 16, '#b4586a', '#e0909a', '#7c3248', 12);
  bush(c, 348, FOOT - 3, 22, 14, '#4a74ac', '#82aad8', '#2c4c80', 13);
  bush(c, 314, FOOT - 1, 12, 7, '#94528e', '#c088b8', '#643468', 14);
  moss(c, 284, FOOT + 1, 20, [[3, 16], [8, 27], [14, 10]], 16);
  moss(c, 336, FOOT + 1, 14, [[4, 9], [9, 5]], 21);
};
