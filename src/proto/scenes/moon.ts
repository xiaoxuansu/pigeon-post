// The rescue screen at Mare Tranquillitatis, the Moon, 2150 — drawn in code to match refs/locked/scene_moon.png.
// Flat side elevation: black sky and the Earth, two pale dune layers, the dust plain with the station's
// kit, the courier's rock ledge with its beacon lamp and flag, and the post tower of habitat drums.
// Everything that does not move is baked once; a frame is one blit and a handful of rectangles.
import { R, canvasOf, hash } from '../art/base';
import type { Ctx } from '../art/base';
import { GROUND, VH, VW } from './types';
import type { Scene } from './types';
import { wakerOf } from './wake';
import { wake } from './moonWake';
import { H, bake, blob, disc, dith, glow, noise, poly, put, seg } from './moonKit';
import type { Pt, Sprite } from './moonKit';
import { paintMoonCourier } from './moonCourier';
import { paintDish, paintHatch, paintTower, paintTowerLights } from './moonTower';

const SKY = '#020204';
const PALE = '#cfd9d7';
const PALE_L = '#e2eae8';
const DUNE = '#a7b0ba';
const DUNE_D = '#98a1ac';
const PLAIN = '#a9b0b9';
const PLAIN_D = '#959ca7';
const PLAIN_K = '#838a96';
const ROCK_T = '#b7babf';
const ROCK_L = '#d6d8d9';
const ROCK = '#5d616b';
const ROCK_2 = '#71767f';
const ROCK_D = '#474b55';
const ROCK_K = '#2c2e36';
const INK = '#17131a';
const DARK = '#050508';

const LEDGE_Y = 470; // where the courier's feet stand
const LAMP_X = 30;

/* ---------- sky ---------- */

// the few stars that twinkle (the rest are baked): x, y, phase
const TWINKLE: readonly (readonly [number, number, number])[] = [
  [48, 52, 0], [118, 86, 2.1], [214, 62, 4.0], [238, 18, 1.2], [188, 186, 3.3], [50, 252, 5.1], [70, 312, 0.7], [190, 288, 2.8], [222, 340, 4.4], [150, 120, 1.9], [262, 232, 3.9], [20, 150, 5.6],
];

const paintSky = (c: Ctx) => {
  R(c, 0, 0, VW, VH, SKY);
  for (let i = 0; i < 150; i++) {
    const x = Math.floor(hash(i, 1) * VW * 2) / 2;
    const y = Math.floor(hash(i, 2) * 500 * 2) / 2;
    const k = hash(i, 3);
    // the score slip's band stays calm: only the faintest dust of stars up there
    const col = y < 52 ? '#3a4050' : k < 0.55 ? '#4f5666' : k < 0.86 ? '#8f99aa' : '#e4ecf8';
    R(c, x, y, k > 0.95 && y > 52 ? 1 : H, k > 0.95 && y > 52 ? 1 : H, col);
  }
  // a faint band of far stars, low over the dunes
  for (let i = 0; i < 60; i++) R(c, Math.floor(hash(i, 7) * VW * 2) / 2, 380 + Math.floor(hash(i, 8) * 100 * 2) / 2, H, H, '#2c3240');
};

const EARTH = { x: 88, y: 152, r: 18 };
const EW = 40;
/** The Earth on a 40-unit tile, centre at 20, 20. `turn` slides the map under the light: seas and land slowly, cloud bands faster. */
const paintEarth = (c: Ctx, turn: number) => {
  const r = EARTH.r;
  const ex = EW / 2;
  const ey = EW / 2;
  c.clearRect(0, 0, EW, EW);
  // thin air: one ring of pale blue
  blob(c, ex, ey, r + 0.5, r + 0.5, (nx, ny) => (Math.hypot(nx, ny) > 0.93 && -nx * 0.6 - ny * 0.8 > -0.2 ? '#7fb6e0' : null));
  const SEA = ['#9fd0ee', '#5f9fd6', '#3f77b8', '#28508c', '#172f58'];
  const LAND = ['#cfe6b0', '#8fc07a', '#5a9a5c', '#356e4c', '#1c3f38'];
  const CLOUD = ['#ffffff', '#eef6f6', '#c9dce6', '#8fa6c0', '#4a5f84'];
  for (let y = -r; y < r; y++)
    for (let x = -r; x < r; x++) {
      const nx = (x + 0.5) / r;
      const ny = (y + 0.5) / r;
      const d = nx * nx + ny * ny;
      if (d > 1) continue;
      const light = -nx * 0.6 - ny * 0.8 + (1 - d) * 0.5; // sun from the upper left
      let n = light > 0.95 ? 0 : light > 0.35 ? 1 : light > -0.1 ? 2 : light > -0.5 ? 3 : 4;
      if (n === 1 && (x + y) % 2 === 0 && light < 0.5) n = 2;
      if (n === 2 && (x + y) % 2 === 0 && light < 0) n = 3;
      // stretch the map towards the limb so it reads as a globe drawn flat
      const u = EARTH.x + x * (1 + d * 0.5);
      const v = EARTH.y + y * (1 + d * 0.5);
      const land = noise((u - turn * 0.5) / 6.5 + 3, v / 5 + 1, 2) + 0.35 * noise((u - turn * 0.5) / 2.5, v / 2.5, 5);
      const cloud = noise((u - turn) / 7 - 2, v / 2.6 + 9, 8) + 0.3 * noise((u - turn) / 2, v / 2, 4);
      const pal = cloud > 0.86 ? CLOUD : land > 0.74 ? LAND : SEA;
      R(c, ex + x, ey + y, 1, 1, pal[n] ?? SEA[2] ?? '#3f77b8');
    }
  // round the pixel disc's rim on the half-unit grid
  blob(c, ex, ey, r, r, (nx, ny) => {
    const k = Math.hypot(nx, ny);
    if (k < 0.955) return null;
    const light = -nx * 0.6 - ny * 0.8;
    return light > 0.3 ? '#bfe0f4' : light > -0.3 ? '#3f77b8' : '#101f3c';
  });
};

/* ---------- dunes and plain ---------- */

const ridgeA = (x: number) => Math.round(487 - 15 * Math.exp(-((x - 112) ** 2) / 2400) - 24 * Math.exp(-((x - 226) ** 2) / 3000) - 8 * Math.exp(-((x - 352) ** 2) / 1500));
const ridgeB = (x: number) => Math.round(502 - 9 * Math.exp(-((x - 64) ** 2) / 1800) - 8 * Math.exp(-((x - 300) ** 2) / 4000) + 2 * Math.sin(x * 0.045));

const paintDunes = (c: Ctx) => {
  for (let x = 0; x < VW; x++) {
    const a = ridgeA(x);
    R(c, x, a, 1, GROUND - a, PALE);
    R(c, x, a, 1, H, PALE_L);
    // the shaded flank: each dune keeps a pale crest and a long grey lee, as cut paper
    const lee = Math.round(a + 4 + 11 * (0.5 + 0.5 * Math.sin(x * 0.036 + 2.6)) + 6 * Math.max(0, Math.sin(x * 0.019 + 0.4)));
    R(c, x, lee, 1, GROUND - lee, DUNE);
    const b = ridgeB(x);
    R(c, x, b, 1, GROUND - b, PALE);
    const lee2 = Math.round(b + 3 + 5 * (0.5 + 0.5 * Math.sin(x * 0.03 + 5.2)));
    R(c, x, lee2, 1, GROUND - lee2, DUNE_D);
  }
  // the far flat of the mare, pale, right up to the ground line
  R(c, 0, 511, VW, GROUND - 511, PALE);
  R(c, 0, 511, VW, H, PALE_L);
  for (let i = 0; i < 26; i++) R(c, Math.floor(hash(i, 21) * VW), 513 + Math.floor(hash(i, 22) * 6), 2 + Math.floor(hash(i, 23) * 6), H, '#bcc7c7');
};

const paintPlain = (c: Ctx) => {
  R(c, 0, GROUND, VW, VH - GROUND, PLAIN);
  R(c, 0, GROUND, VW, H, '#8f96a1');
  dith(c, 0, GROUND + H, VW, 1, '#b9c1c6', 1);
  // the plain darkens towards us in flat bands with a dithered seam
  R(c, 0, 566, VW, VH - 566, PLAIN_D);
  dith(c, 0, 562, VW, 4, PLAIN_D, 1);
  R(c, 0, 600, VW, VH - 600, PLAIN_K);
  dith(c, 0, 596, VW, 4, PLAIN_K, 1);
  // flat scuffs in the dust: a dark dash with a light lip under it, nothing round
  for (const [x, y, w] of [[126, 529, 7], [176, 527, 5], [236, 531, 8], [286, 529, 6], [150, 556, 9], [226, 571, 7], [282, 566, 10], [128, 586, 8], [196, 606, 11], [262, 592, 7], [306, 578, 6], [170, 578, 5]] satisfies [number, number, number][]) {
    R(c, x, y, w, 1, '#7b828e');
    R(c, x + 1, y - H, w - 3, H, '#8a919c');
    R(c, x + 1, y + 1, w - 1, H, '#c9d0d3');
  }
  // pebbles in clusters: a dark stone, a 1-pixel highlight, a shadow dash
  for (let g = 0; g < 9; g++) {
    const gx = 112 + hash(g, 41) * 210;
    const gy = GROUND + 9 + hash(g, 42) * 92;
    const n = 3 + Math.floor(hash(g, 43) * 4);
    for (let i = 0; i < n; i++) {
      const x = Math.round(gx + (hash(g * 9 + i, 44) - 0.5) * 22);
      const y = Math.round(gy + (hash(g * 9 + i, 45) - 0.5) * 7);
      const k = hash(g * 9 + i, 46);
      if (k < 0.45) {
        R(c, x, y, 1.5, 1, '#7b828e');
        R(c, x, y, H, H, '#dfe5e6');
      } else if (k < 0.8) {
        R(c, x, y, 2.5, 1.5, '#8a919c');
        R(c, x + H, y - H, 1.5, H, '#8a919c');
        R(c, x + H, y, 1, H, '#eef2f2');
        R(c, x, y + 1.5, 3.5, H, '#6f7682');
      } else {
        R(c, x, y, 4, 2, '#b9c0c6');
        R(c, x + 1, y - 1, 2, 1, '#b9c0c6');
        R(c, x + 1, y - 1, 1.5, H, '#f4f7f6');
        R(c, x, y, 1.5, H, '#eef2f2');
        R(c, x + 2.5, y + 1, 1.5, 1, '#8a919c');
        R(c, x, y + 2, 5.5, H, '#6f7682');
      }
    }
  }
  // lone specks
  for (let i = 0; i < 40; i++) R(c, 40 + Math.floor(hash(i, 31) * 310), GROUND + 5 + Math.floor(hash(i, 32) * 110), 1, H, hash(i, 33) < 0.6 ? '#7b828e' : '#dfe5e6');
  // the courier's trail: pairs of dark prints from the cliff foot up to the rover's track
  for (let i = 0; i < 11; i++) {
    const x = 100 + i * 9.5;
    const y = 583 - i * 3.6 + (i % 2 ? 1.5 : 0);
    for (const [ox, oy] of [[0, 0], [4, 1.5]] satisfies [number, number][]) {
      R(c, x + ox, y + oy, 3, 1.5, y > 566 ? '#6f7682' : '#7f8692');
      R(c, x + ox + H, y + oy - H, 2, H, y > 566 ? '#6f7682' : '#7f8692');
      R(c, x + ox + H, y + oy + 1.5, 2.5, H, '#c0c7cb');
    }
  }
};

/* ---------- the station's kit on the plain ---------- */

const solarPanel = (c: Ctx, x: number, y: number, w: number, h: number) => {
  const lean = h * 0.32;
  const quad = (g: number): Pt[] => [[x - lean + g, y - h + g], [x - lean + w - g, y - h + g], [x + w - g, y - g], [x + g, y - g]];
  R(c, x + w * 0.3, y - 2, 1, 4, INK);
  R(c, x + w * 0.7, y - 2, 1, 4, INK);
  R(c, x - 2, y + 2, w + 4, 1.5, PLAIN_D);
  poly(c, quad(-H), INK);
  poly(c, quad(0), '#c2ccd6');
  poly(c, quad(1), '#1f3a6e');
  const cols = Math.max(2, Math.round(w / 5));
  const rows = Math.max(2, Math.round(h / 4.5));
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const cy = y - h + 1.5 + (j * (h - 2.5)) / rows;
      const cx = x - lean * (1 - (cy - (y - h)) / h) + 1.5 + (i * (w - 2.5)) / cols;
      const cw = (w - 2.5) / cols - 1;
      const ch = (h - 2.5) / rows - 1;
      R(c, cx, cy, cw, ch, '#35589c');
      R(c, cx, cy, cw, H, '#5f86c8');
    }
};

const ROVER_Y = 541;
const DOG_Y = 540;

/** The rover on a 34 x 26 tile: wheels on the tile's bottom edge less 1.5, nose to the right. */
const paintRover = (c: Ctx) => {
  const x = 4;
  const y = 24;
  R(c, x - 2, y, 30, 1.5, PLAIN_D);
  // deck and cabin
  R(c, x, y - 8.5, 26, 4, INK);
  R(c, x + H, y - 8, 25, 3, '#7b828e');
  R(c, x + H, y - 8, 25, 1, '#aeb5be');
  R(c, x + 1, y - 13.5, 13, 5.5, INK);
  R(c, x + 1.5, y - 13, 12, 4.5, '#e6e2d2');
  R(c, x + 1.5, y - 13, 12, 1, '#fbf8ec');
  R(c, x + 3, y - 11.5, 8, 2, '#24262d');
  R(c, x + 3.5, y - 11.5, 2, 1, '#6fb9c4');
  R(c, x + 8, y - 11.5, 1, 2, '#e6e2d2');
  R(c, x + 12, y - 10.5, 1, 1, '#e8682a');
  // instrument box and whip aerials at the back
  R(c, x + 17, y - 12.5, 8, 4.5, INK);
  R(c, x + 17.5, y - 12, 7, 3.5, '#6b717c');
  R(c, x + 17.5, y - 12, 7, 1, '#9aa0aa');
  R(c, x + 19, y - 19, H, 7, INK);
  R(c, x + 21.5, y - 22, H, 10, INK);
  R(c, x + 23.5, y - 15.5, H, 3.5, INK);
  // mast camera: a little dish with a blue eye
  seg(c, x + 5, y - 13.5, x + 4, y - 17, 1, INK);
  disc(c, x + 3.5, y - 19.5, 3, 3, INK);
  disc(c, x + 3.5, y - 19.5, 2.5, 2.5, '#dfe5e6');
  disc(c, x + 3.5, y - 19.5, 1.5, 1.5, '#5f9fd6');
  R(c, x + 3, y - 20.5, 1, H, '#eaf6fb');
  // rocker arms and three wheels
  seg(c, x + 4.5, y - 3, x + 13, y - 5.5, 1, INK);
  seg(c, x + 13, y - 5.5, x + 21.5, y - 3, 1, INK);
  for (const wx of [x + 4.5, x + 13, x + 21.5]) {
    disc(c, wx, y - 3, 3.5, 3.5, INK);
    disc(c, wx, y - 3, 3, 3, '#3a3e48');
    disc(c, wx, y - 3, 1.5, 1.5, '#aeb5be');
    R(c, wx - H, y - 3.5, 1, 1, '#565b66');
  }
};
const ROVER_WHEELS = [4.5, 13, 21.5];
// tread lugs round a wheel, eight to the turn
const LUGS: readonly (readonly [number, number])[] = [[2.5, -0.5], [1.5, 1.5], [-0.5, 2.5], [-2.5, 1.5], [-3, -0.5], [-2, -2.5], [-0.5, -3], [1.5, -2.5]];

/** The station's robot dog on an 18 x 14 tile, a black cut-out against the pale flat; two strides. */
const paintDog = (c: Ctx, stride: number) => {
  const x = 3;
  const y = 12;
  const K = '#0d0e13';
  R(c, x - 3, y, 16, 1.5, PLAIN_D);
  R(c, x, y - 7, 10, 3.5, K);
  R(c, x + 8.5, y - 11, 2.5, 5, K); // neck and head, raised
  R(c, x + 8, y - 11.5, 4, 2, K);
  R(c, x - 1.5, y - 9.5, H, 3, K); // tail aerial
  R(c, x - 2, y - 10, 1.5, 1, K);
  const legs: [number, number][] = stride ? [[x, 1.5], [x + 3, -1], [x + 6.5, 1], [x + 9, -1.5]] : [[x, -1.5], [x + 3, 1], [x + 6.5, -1], [x + 9, 1.5]];
  for (const [lx, kx] of legs) {
    R(c, lx, y - 4, 1, 2, K);
    R(c, lx + Math.min(kx, 0), y - 2.5, Math.abs(kx) + 1, 1, K);
    R(c, lx + kx, y - 2, 1, 2, K);
    R(c, lx + kx - H, y - H, 2, H, K);
  }
  R(c, x + 2, y - 6.5, 3, H, '#3a3e48');
};

// a back-and-forth run with a rest at each end: 0..1 along the run, and whether it is moving (and which way)
const patrol = (t: number, period: number, rest: number): { at: number; dir: number } => {
  const s = (((t % period) + period) % period) / period;
  const go = (1 - 2 * rest) / 2;
  if (s < go) return { at: s / go, dir: 1 };
  if (s < go + rest) return { at: 1, dir: 0 };
  if (s < 2 * go + rest) return { at: 1 - (s - go - rest) / go, dir: -1 };
  return { at: 0, dir: 0 };
};

/* ---------- the courier's ledge ---------- */

// the rock's upper outline: rubble mounded at the far left, then dead flat where he stands
const ledgeTop = (x: number) => (x < 3 ? -6 : x < 8 ? -8.5 : x < 10 ? -7.5 : x < 12 ? -5 : x < 14 ? -3 : x < 22 ? -1 : 0) + LEDGE_Y;
const UNDER: readonly Pt[] = [[106, 0.5], [104.5, 2], [103, 4], [100, 6.5], [95, 10], [86, 15], [76, 22], [64, 29], [56, 38], [49, 52], [42, 70], [35, 92], [29, 120], [25, 172]];
// the broken underside: the same line, cut into 2-unit columns that each break off at their own height
const ledgeUnder = (x: number) => {
  if (x < 24) return VH;
  const col = x > 99 ? x : Math.floor(x / 2) * 2 + 1;
  let y = 0.5;
  for (let i = 0; i + 1 < UNDER.length; i++) {
    const a = UNDER[i];
    const b = UNDER[i + 1];
    if (a && b && col <= a[0] && col >= b[0]) y = a[1] + ((a[0] - col) / (a[0] - b[0])) * (b[1] - a[1]);
  }
  if (x <= 99) y = Math.round(y + (hash(col, 71) - 0.5) * (x < 60 ? 7 : 5.5));
  return Math.min(VH, LEDGE_Y + y);
};
// facet seeds on a loose grid: each facet of the face is one flat grey
const facetAt = (gx: number, gy: number): readonly [number, number, number] => [gx * 15 + 2 + hash(gx, gy + 50) * 11, LEDGE_Y + 9 + gy * 13 + hash(gx + 9, gy + 60) * 9, Math.floor(hash(gx * 3 + 1, gy * 5 + 70) * 3)];

const paintLedge = (c: Ctx) => {
  const T = LEDGE_Y;
  const FACE = [ROCK_2, ROCK, ROCK_D, ROCK_K];
  for (let x = 0; x < 107; x += H) {
    const top = ledgeTop(x);
    const und = ledgeUnder(x);
    const undR = Math.min(ledgeUnder(x + 2), ledgeUnder(x + 4));
    for (let y = top; y < und; y += H) {
      const on = (Math.round(x * 2) + Math.round(y * 2)) % 2 === 0;
      const on2 = (Math.floor(x) + Math.floor(y)) % 2 === 0;
      const d = y - T;
      const e = Math.min(und, undR + 1.5) - y; // how near the broken edge
      let col: string;
      if (d < 0) {
        // the rubble mound: lit crown, dithered flank
        const k = y - top;
        col = k < H ? '#eef0ee' : k < 2 ? ROCK_L : k < 4 ? (on ? ROCK_L : ROCK_T) : on ? ROCK_T : '#989ca4';
      } else if (d < H) col = k0(x) ? '#989ca4' : ROCK_L;
      else if (d < 2) col = k0(x) && d < 1.5 ? '#8d9199' : hash(Math.floor(x / 3), 81) < 0.3 && on ? '#c6c9cc' : ROCK_T;
      else if (d < 3.5) col = on ? ROCK_T : '#989ca4';
      else if (d < 5) col = on ? '#989ca4' : '#80858e';
      else if (d < 6) col = on2 ? '#80858e' : ROCK_2;
      else if (d < 7.5 && x < 101) col = d < 7 || on ? ROCK_K : ROCK_D; // the overhang's shadow under the lit crust
      else {
        // nearest two facets
        let d1 = 1e9;
        let d2 = 1e9;
        let t1 = 0;
        let t2 = 0;
        let i1 = 0;
        let i2 = 0;
        const gx0 = Math.floor((x - 2) / 15);
        const gy0 = Math.floor((y - T - 9) / 13);
        for (let j = gy0 - 1; j <= gy0 + 1; j++)
          for (let i = gx0 - 1; i <= gx0 + 1; i++) {
            const [sx, sy, tone] = facetAt(i, j);
            const dd = Math.hypot(x - sx, (y - sy) * 1.15);
            if (dd < d1) {
              d2 = d1;
              t2 = t1;
              i2 = i1;
              d1 = dd;
              t1 = tone;
              i1 = i * 31 + j;
            } else if (dd < d2) {
              d2 = dd;
              t2 = tone;
              i2 = i * 31 + j;
            }
          }
        let n = t1;
        const gap = d2 - d1;
        if (gap < 0.7 && t1 !== t2 && hash(i1 + i2, i1 * i2) < 0.55) n = 3; // a crack where two facets of different grey meet
        else if (gap < 3.5 && on) n = t2; // and a checkered band either side of it
        else if (gap < 6 && on2 && t2 > t1 && hash(Math.floor(x / 2), Math.floor(y / 2)) < 0.5) n = t2;
        // deeper under the overhang everything drops a tone, in checker
        if (d < 12 && on) n = Math.min(3, n + 1);
        if (e < 1.5) n = 3;
        else if (e < 4) n = Math.min(3, n + (on ? 2 : 1));
        else if (e < 7 && on) n = Math.min(3, n + 1);
        col = FACE[n] ?? ROCK;
      }
      R(c, x, y, H, H, col);
    }
  }
  // light catches on the facets, and a few long cracks running down the face
  for (let j = 0; j < 12; j++)
    for (let i = 0; i < 7; i++) {
      const [sx, sy, tone] = facetAt(i, j);
      if (tone === 2 || sy + 3 > ledgeUnder(sx + 6) - 5 || sy < T + 10) continue;
      R(c, sx - 3, sy - 2, 5 + Math.floor(hash(i, j) * 4), H, tone === 0 ? '#989ca4' : '#80858e');
    }
  for (const [x0, y0, x1, y1] of [[31, 8, 26, 22], [26, 22, 30, 37], [30, 37, 25, 58], [25, 58, 29, 84], [64, 8, 58, 19], [58, 19, 49, 24], [84, 8, 80, 13], [0, 34, 14, 30], [0, 70, 18, 64], [10, 98, 22, 110]] satisfies [number, number, number, number][])
    if (y1 + T < ledgeUnder(x1) - 2) seg(c, x0, T + y0, x1, T + y1, H, ROCK_K);
  // cracks and chips in the lit crust
  for (const [x, h] of [[24, 3], [42, 2], [66, 4.5], [78, 2.5], [88, 4], [97, 2]] satisfies [number, number][]) {
    R(c, x, T + 1, H, h, '#6b6f79');
    R(c, x + H, T + 1 + h * 0.5, H, h * 0.5, '#6b6f79');
  }
  for (const [x, w] of [[36, 6], [70, 5], [82, 4]] satisfies [number, number][]) {
    R(c, x, T + 2.5, w, H, '#8d9199');
    R(c, x + 1, T + 3, w, H, '#d6d8d9');
  }
  // loose rubble on the mound and at its foot
  for (const [x, y, w, h] of [[14, T - 4.5, 6, 4.5], [2, T - 11, 5, 3], [21.5, T - 2, 3, 2]] satisfies [number, number, number, number][]) {
    R(c, x, y + H, w, h - H, '#989ca4');
    R(c, x + H, y, w - 1, H, '#eef0ee');
    R(c, x, y + H, w - 1, h > 3 ? 1.5 : 1, ROCK_L);
    R(c, x + w - 1, y + 1, 1, h - 1, '#80858e');
    R(c, x, y + h - H, w, H, ROCK_D);
    dith(c, x + 1, y + 2, w - 2, h - 3, ROCK_T, H);
  }
  R(c, 47, T + H, 15, 1, '#a4a8ae'); // the courier's shadow where he stands
  dith(c, 45, T + H, 19, 1, '#a4a8ae', H);

  // beacon lamp: plinth, housing, the bulb in its guard. Half his height, as in the reference.
  const lx = LAMP_X;
  glow(c, lx + 3.5, T - 9.5, 6, 12, '#3a3014', '#241d0c');
  glow(c, lx + 3.5, T - 9.5, 3, 8, '#6a5620', '#4a3c18');
  dith(c, lx - 8, T, 24, 1.5, '#f0e2a8', H);
  R(c, lx - 4, T, 16, H, '#f6ecc0');
  R(c, lx - 3, T - 1.5, 13, 2, INK);
  R(c, lx - 2.5, T - 1, 12, 1, '#565b66');
  R(c, lx - 1.5, T - 4.5, 10, 3.5, INK);
  R(c, lx - 1, T - 4, 9, 2.5, '#c6c9cc');
  R(c, lx - 1, T - 4, 9, 1, '#eef0ee');
  R(c, lx - 1, T - 2, 9, H, '#8d9199');
  R(c, lx + H, T - 6, 6, 2, INK);
  R(c, lx + 1, T - 5.5, 5, 1, '#989ca4');
  R(c, lx + 1, T - 5.5, 5, H, '#d6d8d9');
  R(c, lx + 1, T - 13, 5, 7, '#8a6a1e');
  R(c, lx + 1.5, T - 13.5, 4, 1, '#8a6a1e');
  R(c, lx + 1.5, T - 12.5, 4, 6.5, '#ffd76a');
  R(c, lx + 2, T - 13, 3, 1, '#ffd76a');
  R(c, lx + 2.5, T - 11.5, 2, 5, '#fff6d2');

  // the post flag on its rod: no air, so a wire along the top holds it out stiff
  const fx = 91;
  R(c, fx - 2, T - 0.5, 5, 1, '#8d9199');
  R(c, fx - H, T - 25, 2, 25, INK);
  R(c, fx, T - 25, 1, 25, '#a87a4a');
  R(c, fx, T - 25, H, 25, '#c9a06a');
  R(c, fx - H, T - 26, 2, 1.5, '#d6d8d9');
  const fy = T - 24;
  R(c, fx + 1, fy - 1, 15.5, 11, INK);
  for (let i = 0; i < 14; i++) {
    const off = [0, 0, H, H, H, 0, 0, -H, -H, 0, 0, H, H, 0][i] ?? 0; // frozen ripples
    const shade = [1, 1, 0, 0, 1, 2, 1, 1, 0, 0, 1, 1, 2, 1][i] ?? 1;
    R(c, fx + 1.5 + i, fy - H + off, 1, 10, ['#8791aa', '#6f7892', '#58617a'][shade] ?? '#6f7892');
    R(c, fx + 1.5 + i, fy + 8.5 + off, 1, 1, '#4a5268');
  }
  R(c, fx + 1, fy - 1, 15.5, 1, '#d6d8d9'); // the wire
  // emblem: the post's orange horn-ring round a blue Earth
  disc(c, fx + 8.5, fy + 4.5, 4, 3.5, '#e8682a');
  disc(c, fx + 9, fy + 5, 2.5, 2, '#4a5f8c');
  R(c, fx + 10.5, fy + 6.5, 2.5, 1.5, '#6f7892');
  R(c, fx + 5.5, fy + 2.5, 1.5, 1, '#f8a45c');
  R(c, fx + 8.5, fy + 4.5, 1.5, H, '#8fc0e6');
};
// chips knocked out of the crust's edge
const k0 = (x: number) => (x > 71 && x < 74) || (x > 85 && x < 86.5) || (x > 23 && x < 25);

/* ---------- foreground ---------- */

const paintFront = (c: Ctx) => {
  // bottom-left: rock mass with the struts of an old lander frame
  poly(c, [[0, 556], [10, 552], [22, 560], [30, 574], [44, 586], [58, 600], [78, 612], [96, 630], [104, VH], [0, VH]], DARK);
  seg(c, 44, 618, 62, 580, 3, DARK);
  seg(c, 62, 580, 66, 582, 3, DARK);
  seg(c, 72, 592, 86, 628, 2.5, DARK);
  seg(c, 70, 592, 76, 590, 2.5, DARK);
  seg(c, 60, 626, 112, 616, 2.5, DARK);
  poly(c, [[2, 560], [10, 556], [18, 566], [8, 572]], '#101116');
  poly(c, [[20, 590], [40, 594], [52, 612], [30, 610]], '#0c0d12');
  // bottom-right: boulders under the tower's far leg
  poly(c, [[VW, 548], [352, 546], [342, 556], [336, 572], [322, 578], [312, 592], [296, 598], [286, 612], [270, 620], [262, VH], [VW, VH]], DARK);
  seg(c, 300, 604, 284, 596, 2, DARK);
  seg(c, 318, 590, 306, 600, 2, DARK);
  poly(c, [[340, 566], [352, 558], [VW, 566], [VW, 580], [346, 584]], '#101116');
  poly(c, [[300, 610], [322, 600], [334, 616], [312, 626]], '#0c0d12');
};

/* ---------- the scene ---------- */

let backLayer: Sprite | undefined;
let frontLayer: Sprite | undefined;
let lampHalo: Sprite | undefined;
let roverTile: Sprite | undefined;
let earthTile: { cv: HTMLCanvasElement; g: Ctx; turn: number } | undefined;
const dogTiles = new Map<number, Sprite>();

const backOf = (): Sprite =>
  (backLayer ??= bake(VW, VH, (c) => {
    paintSky(c);
    paintDunes(c);
    paintPlain(c);
    solarPanel(c, 62, 540, 17, 15);
    solarPanel(c, 84, 540, 17, 15);
    solarPanel(c, 108, 542, 10, 6);
    // the rover's wheel tracks, along the whole of its beat
    for (let i = 0; i < 26; i++) {
      R(c, 100 + i * 5, ROVER_Y + 1 + (i < 8 ? 1 : 0), 3, H, '#8a919c');
      R(c, 102 + i * 5, ROVER_Y + 4 + (i < 8 ? 1 : 0), 3, H, '#8a919c');
    }
    paintLedge(c);
    paintTower(c);
  }));

// the dog, by stride (0, 1) and heading (1 right, -1 left)
const dogOf = (stride: number, dir: number): Sprite => {
  const key = stride + (dir < 0 ? 2 : 0);
  let s = dogTiles.get(key);
  if (!s) {
    s = bake(18, 14, (g) => {
      if (dir < 0) {
        g.translate(18, 0);
        g.scale(-1, 1);
      }
      paintDog(g, stride);
    });
    dogTiles.set(key, s);
  }
  return s;
};

/** THE LIVING POSTCARD: what the day's shared letters add (./moonWake.ts); at level 0 the back as it is */
const waker = wakerOf(wake);
export const scene: Scene = {
  id: 'moon',
  back: (c, t, community) => {
    const b = backOf();
    waker.back(c, b.cv, community, t);
    // the Earth turns: its map slides one unit every few seconds
    const turn = Math.floor(t / 2.5);
    if (!earthTile) {
      const [cv, g] = canvasOf(EW, EW);
      earthTile = { cv, g, turn: -1 };
    }
    if (earthTile.turn !== turn) {
      paintEarth(earthTile.g, turn);
      earthTile.turn = turn;
    }
    c.drawImage(earthTile.cv, EARTH.x - EW / 2, EARTH.y - EW / 2, EW, EW);
    waker.live(c, community, t);
    // stars: a few of them breathe, and the brightest throw a cross
    for (const [x, y, ph] of TWINKLE) {
      const k = Math.sin(t * (1.1 + (ph % 1)) + ph);
      R(c, x, y, 1, 1, k > 0.3 ? '#ffffff' : k > -0.4 ? '#aab4c6' : '#5a6272');
      if (k > 0.75) {
        R(c, x - 1, y + 0.25, 3, H, '#8f99aa');
        R(c, x + 0.25, y - 1, H, 3, '#8f99aa');
      }
    }
    // a relay satellite crossing, slow, under the score slip's band
    const sx = ((t * 7) % (VW + 120)) - 40;
    if (sx < 284) {
      R(c, sx, 100 - sx * 0.06, 1.5, H, '#dfe5ee');
      R(c, sx + H, 100 - sx * 0.06, H, H, Math.floor(t * 2) % 2 ? '#ffffff' : '#ff8a5a');
      R(c, sx - 1.5, 100 - sx * 0.06, 1, H, '#4f7fb3');
      R(c, sx + 2, 100 - sx * 0.06, 1, H, '#4f7fb3');
    }
    // the beacon lamp on the ledge
    const halo = (lampHalo ??= bake(28, 28, (g) => glow(g, 14, 14, 5, 14, '#8a742c', '#5a4a1c')));
    c.globalAlpha = 0.3 + 0.2 * Math.sin(t * 2.3) + (hash(Math.floor(t * 11), 5) > 0.88 ? 0.15 : 0);
    c.drawImage(halo.cv, LAMP_X + 3.5 - 14, LEDGE_Y - 9.5 - 14, 28, 28);
    c.globalAlpha = 1;
    R(c, LAMP_X + 2.5, LEDGE_Y - 11.5, 2, 5, Math.sin(t * 2.3) > 0 ? '#ffffff' : '#fff6d2');

    // the robot dog trots its beat and stops to look about
    const dg = patrol(t + 3, 23, 0.28);
    const dgx = 138 + Math.round(dg.at * 20 * 2) / 2;
    const heading = dg.dir !== 0 ? dg.dir : dg.at > 0.5 ? -1 : 1;
    put(c, dogOf(dg.dir !== 0 ? Math.floor(t * 5) % 2 : 0, heading), dgx - 3, DOG_Y - 12);
    R(c, dgx + (heading > 0 ? 7.5 : 1.5), DOG_Y - 11, 1, 1, Math.floor(t * 0.8) % 3 ? '#ff5a3a' : '#7a1c12');

    // the rover creeps along its track and back, throwing dust that falls in clean arcs (no air)
    const rv = patrol(t, 46, 0.14);
    const rx = 178 + Math.round(rv.at * 30 * 2) / 2;
    put(c, (roverTile ??= bake(34, 26, paintRover)), rx - 4, ROVER_Y - 24);
    const lug = ((Math.round(rv.at * 30 * 2) % 8) + 8) % 8;
    for (const wx of ROVER_WHEELS)
      for (const q of [0, 4]) {
        const p = LUGS[(lug + q) % 8];
        if (p) R(c, rx + wx + p[0], ROVER_Y - 3 + p[1], H, H, '#8e95a0');
      }
    if (rv.dir !== 0)
      for (let k = 0; k < 4; k++) {
        const u = (t * 1.3 + k * 0.25) % 1;
        const bx = rv.dir > 0 ? rx + 1 : rx + 25;
        R(c, bx - rv.dir * (1 + u * (4 + k * 1.5)), ROVER_Y - 1 - 4 * u * (1 - u) * (2.5 + k), k % 2 ? 1 : H, H, k % 2 ? '#dfe5e6' : '#c6cdd0');
      }
    if (Math.floor(t * 1.5) % 2) R(c, rx + 21, ROVER_Y - 23, 1.5, 1.5, '#ff5a3a');
    if (t % 4 < 0.4) R(c, rx + 3, ROVER_Y - 20, 1, 1, '#eaf6fb');
    paintDish(c, t);
    paintTowerLights(c, t);
  },
  hole: paintHatch,
  front: (c) => {
    const f = (frontLayer ??= bake(VW, 100, (g) => {
      g.translate(0, -(VH - 100));
      paintFront(g);
    }));
    put(c, f, 0, VH - 100);
  },
  courier: paintMoonCourier,
};
