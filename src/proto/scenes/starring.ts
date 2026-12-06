// Map 04, the Star Ring, drawn in code to match refs/locked/scene_starring.png: a wheel of pale metal and violet glass
// that keeps the memories of every civilisation, turning in weightlessness over the dark edge of a planet. A violet
// nebula in dithered bands, constellations in cyan thread, relics of the old ages adrift round the wheel.
// Strictly flat: every layer is a parallel plane, nothing recedes.
import { PAL, R, hash } from '../art/base';
import type { Ctx } from '../art/base';
import { RING, VH, VW } from './types';
import type { RingScene } from './types';
import { wakerOf } from './wake';
import { wake } from './starringWake';
import { H, TAU, bake, fbm, fine, hoop, lean, noise, path, pixels, put, rgb, seg, smooth } from './starringKit';
import type { Pt, Sprite } from './starringKit';
import { paintCourier } from './starringCourier';

/* ---------- the sky ---------- */

// navy to violet, in the order the nebula climbs
const SKY = ['#0a1028', '#0e1532', '#121a3f', '#1b2050', '#2a2464', '#3b2a78', '#4c3290', '#6646ae'];
const HALO_R = 84.5;
const HALO = '#8f86d8';
const HALO_HI = '#cdc6f6';
const PLANET_R = 317;
const PLANET_Y = 505 + PLANET_R;
/** How far above (+) or below (-) the planet's edge a point is. */
const overPlanet = (x: number, y: number) => Math.hypot(x - 180, y - PLANET_Y) - PLANET_R;

/** The nebula's band at a unit cell: 0 (bare navy) to 7 (the brightest violet), dithered where one band meets the next. */
const skyBand = (ux: number, uy: number): number => {
  const n1 = fbm(ux / 70, uy / 70, 1);
  // a river of dust from the upper right down to the lower left, bent by slow noise
  const d = (ux - 322) * 0.77 + (uy - 150) * 0.638 + (n1 - 0.5) * 170;
  const w = 48 + 46 * noise(ux / 90, uy / 90, 3);
  // the score slip's band stays calm, and so does the open space the letters cross
  const g = Math.exp(-(d * d) / (w * w)) * smooth((uy - 56) / 110) * (0.42 + 0.58 * smooth(Math.hypot((ux - 96) / 78, (uy - 296) / 100) - 0.15));
  const cloud = smooth((n1 - 0.44) / 0.22) * smooth((uy - 30) / 60);
  if (g < 0.02 && cloud <= 0) return 0;
  const n3 = fbm(ux / 9, uy / 9, 5);
  const v = g < 0.02 ? 0 : g * (0.12 + 0.95 * fbm(ux / 26, uy / 26, 2) + 0.5 * n3);
  const q = Math.max(v * 6.4, cloud * (1.2 + 0.9 * n3));
  let band = Math.floor(q);
  const f = q - band;
  if (f > 0.6 && (ux + uy) % 2 === 0) band++;
  else if (f > 0.86) band++;
  return Math.min(7, band);
};

type Star = { x: number; y: number; s: number; col: string };
const STAR_COLS = ['#ffffff', '#cfd6ff', '#9aa4e6', '#7fe3ea', '#c8a8ff', '#6f78c0'];
const stars: Star[] = [];
for (let i = 0; i < 380; i++) {
  const x = Math.floor(hash(i, 11) * VW * 2) / 2;
  const y = Math.floor(hash(i, 12) * 560 * 2) / 2;
  const k = hash(i, 13);
  // fewer and fainter in the slip's band at the top
  if (y < 52 && k < 0.6) continue;
  if (overPlanet(x, y) < 6) continue;
  stars.push({ x, y, s: k > 0.93 ? 1 : H, col: STAR_COLS[y < 52 ? 4 + Math.floor(hash(i, 14) * 2) : Math.floor(hash(i, 15) * 6)] ?? '#ffffff' });
}
// the four-pointed ones
const SPARKS: readonly (readonly [number, number, number, string])[] = [
  [97, 167, 3, '#ffffff'], [337, 128, 2.5, '#d9b8ff'], [54, 453, 3, '#ffffff'], [70, 437, 2, '#cfd6ff'], [150, 478, 2.5, '#ffffff'],
  [37, 139, 2, '#9fe9f0'], [252, 146, 3, '#cfd6ff'], [224, 66, 1.5, '#9fe9f0'], [14, 316, 2, '#c8a8ff'], [340, 300, 2, '#ffffff'],
  [118, 96, 1.5, '#ffffff'], [206, 490, 2, '#c8a8ff'], [330, 470, 2, '#9fe9f0'],
];
const spark = (c: Ctx, x: number, y: number, r: number, col: string) => {
  R(c, x - r, y, r * 2 + H, H, col);
  R(c, x, y - r, H, r * 2 + H, col);
  R(c, x - H, y - H, 1.5, 1.5, col);
  R(c, x, y, H, H, '#ffffff');
};

// constellations: cyan thread between small bright nodes
const LINE = '#2c93a8';
const LINE_D = '#1f6c86';
const NODE = '#9ff4f6';
const FIGURES: readonly (readonly Pt[])[] = [
  [[147, 193], [172, 203], [169, 218], [149, 212], [147, 193]],
  [[172, 203], [180, 184]],
  [[258, 158], [281, 148], [297, 167], [311, 186]],
  [[297, 167], [276, 174], [259, 190]],
  [[132, 352], [164, 362], [180, 383], [206, 404], [190, 414], [156, 388], [134, 400], [132, 352]],
  [[156, 388], [164, 362]],
  [[190, 414], [200, 440], [176, 452]],
  [[285, 406], [297, 432], [313, 441], [301, 455]],
  [[56, 118], [76, 110], [92, 126], [84, 142]],
  [[36, 402], [56, 414], [50, 434], [74, 442]],
  [[318, 236], [334, 250], [330, 270]],
];
const figures = (c: Ctx) => {
  FIGURES.forEach((f, n) => {
    path(c, f, H, n > 7 ? LINE_D : LINE);
    f.forEach((p, k) => {
      if ((n + k) % 3 === 0) {
        R(c, p[0] - 1, p[1], 2.5, H, NODE);
        R(c, p[0], p[1] - 1, H, 2.5, NODE);
      } else R(c, p[0] - H, p[1] - H, 1.5, 1.5, NODE);
      R(c, p[0], p[1], H, H, '#ffffff');
    });
  });
};
/** A small star chart: a ringed disc of the sky with its hours ticked off, the way the old astronomers drew one. */
const chart = (c: Ctx, x: number, y: number, r: number, seed: number) => {
  hoop(c, x, y, r, LINE_D);
  hoop(c, x, y, r - 2, '#18506c');
  hoop(c, x + r * 0.2, y - r * 0.15, r * 0.55, '#18506c'); // the ecliptic, off-centre
  R(c, x - r + 2, y, r * 2 - 4, H, '#18506c');
  R(c, x, y - r + 2, H, r * 2 - 4, '#18506c');
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU;
    R(c, x + Math.cos(a) * (r + 1.5), y + Math.sin(a) * (r + 1.5), k % 3 ? H : 1, k % 3 ? H : 1, LINE);
  }
  for (let k = 0; k < 7; k++) {
    const a = hash(seed, k) * TAU;
    const d = hash(seed + 1, k) * (r - 3);
    R(c, x + Math.cos(a) * d, y + Math.sin(a) * d, k < 2 ? 1 : H, k < 2 ? 1 : H, k < 2 ? NODE : LINE);
  }
};

const PLANET = ['#0b112b', '#10173a', '#171d46', '#282c5e', '#4d4496', '#8fa0e0'];
const paintSky = (c: Ctx) => {
  const W = VW * 2;
  const Hh = VH * 2;
  const band = new Uint8Array(VW * VH);
  for (let uy = 0; uy < VH; uy++) for (let ux = 0; ux < VW; ux++) band[uy * VW + ux] = skyBand(ux, uy);
  const sky = SKY.map(rgb);
  const planet = PLANET.map(rgb);
  const halo = ['#7a5cd0', '#5a40ae', '#40308a', '#241c58'].map(rgb);
  const limb = rgb('#5d5ab0');
  const gap = rgb('#14123a');
  const ringCol = rgb(HALO);
  const ringHi = rgb(HALO_HI);
  const img = c.createImageData(W, Hh);
  const d = img.data;
  for (let py = 0; py < Hh; py++)
    for (let px = 0; px < W; px++) {
      const x = (px + 0.5) / 2;
      const y = (py + 0.5) / 2;
      const ux = px >> 1;
      const uy = py >> 1;
      const chk = (ux + uy) % 2 === 0;
      let col = sky[band[uy * VW + ux] ?? 0] ?? sky[0];
      const e = overPlanet(x, y);
      if (e < 16) {
        // the planet: a flat dark limb with one lit line along its edge and a breath of violet above it
        if (e > 9) col = chk && ux % 2 === 0 ? halo[3] : col;
        else if (e > 4) col = chk ? halo[3] : col;
        else if (e > 1) col = chk ? halo[2] : halo[3];
        else if (e > 0) col = limb;
        else if (e > -2.5) col = planet[5];
        else if (e > -6) col = planet[4];
        else if (e > -7.5) col = chk ? planet[4] : planet[3];
        else if (e > -17) col = planet[3];
        else if (e > -18.5) col = chk ? planet[3] : planet[2];
        else if (e > -34) col = planet[2];
        else if (e > -35.5) col = chk ? planet[2] : planet[1];
        else if (e > -58) col = planet[1];
        else if (e > -59.5) col = chk ? planet[1] : planet[0];
        else col = planet[0];
      }
      // the wheel's halo, and the violet air seen through its open middle
      const r = Math.hypot(x - RING.x, y - RING.y);
      if (r < 90) {
        if (r < 40) col = chk ? sky[4] : sky[3];
        else if (r > 78) {
          // a thin lilac ring standing off the rim, dark between, and only a breath of glow outside it
          if (r < HALO_R - H) col = gap;
          else if (r < HALO_R + H) col = r < HALO_R && x - RING.x + (y - RING.y) < -r * 0.7 ? ringHi : ringCol;
          else if (r < HALO_R + 1.5) col = halo[2];
          else if (r < HALO_R + 3.5) col = chk ? halo[3] : col;
          else col = chk && ux % 2 === 0 ? halo[3] : col;
        }
      }
      const o = (py * W + px) * 4;
      d[o] = col?.[0] ?? 0;
      d[o + 1] = col?.[1] ?? 0;
      d[o + 2] = col?.[2] ?? 0;
      d[o + 3] = 255;
    }
  c.putImageData(img, 0, 0);
  for (const s of stars) R(c, s.x, s.y, s.s, s.s, s.col);
  // star dust thick in the nebula's brighter folds
  for (let i = 0; i < 1100; i++) {
    const x = Math.floor(hash(i, 21) * VW);
    const y = 56 + Math.floor(hash(i, 22) * 470);
    const b = band[y * VW + x] ?? 0;
    if (b < 3 || overPlanet(x, y) < 8 || hash(i, 23) > 0.2 + b * 0.1) continue;
    R(c, x + (i % 2) * H, y + (i % 3 ? 0 : H), H, H, i % 7 === 0 ? '#ffffff' : i % 3 === 0 ? '#9fe9f0' : b > 4 ? '#d6c2ff' : '#8f86d8');
  }
  // the grain of the far sky: fine stars in two steps, crowding along the nebula's ridges
  for (let i = 0; i < 5200; i++) {
    const x = Math.floor(hash(i, 61) * VW * 2) / 2;
    const y = 52 + Math.floor(hash(i, 62) * 480 * 2) / 2;
    const b = band[Math.floor(y) * VW + Math.floor(x)] ?? 0;
    const lane = Math.hypot((x - 100) / 80, (y - 296) / 100) < 1 ? 0.3 : 1;
    if (hash(i, 63) > (0.05 + b * 0.075) * lane || overPlanet(x, y) < 8) continue;
    const rr = Math.hypot(x - RING.x, y - RING.y);
    if (rr > 77 && rr < HALO_R + 1) continue;
    R(c, x, y, H, H, hash(i, 64) < 0.3 + b * 0.05 ? '#a9b0e0' : '#5a5f9a');
  }
  // a dusting of faint stars inside the wheel's window
  for (let i = 0; i < 26; i++) {
    const a = hash(i, 31) * TAU;
    const r = Math.sqrt(hash(i, 32)) * 37;
    R(c, RING.x + Math.cos(a) * r, RING.y + Math.sin(a) * r, H, H, i % 3 ? '#b9a8f0' : '#ffffff');
  }
  path(c, [[RING.x + 14, RING.y - 22], [RING.x + 26, RING.y - 12], [RING.x + 22, RING.y + 2]], H, LINE_D);
  path(c, [[RING.x - 28, RING.y + 12], [RING.x - 16, RING.y + 24]], H, LINE_D);
  for (const [x, y, r, col] of SPARKS) spark(c, x, y, r, col);
  figures(c);
  chart(c, 322, 92, 10, 5);
  chart(c, 34, 498, 8, 9);
  chart(c, 26, 214, 6, 14);
};

/* ---------- relics adrift ---------- */

// slate-blue, so every relic sits behind a cream letter
const S0 = '#1e2640';
const S1 = '#364260';
const S2 = '#4a5878';
const S3 = '#6a7a98';
const S4 = '#8e9cb8';
const P1 = '#56637f';
const P2 = '#7684a0';
const P3 = '#97a3bc';
// old bronze: the same slate with a breath of verdigris
const BR0 = '#1c2a3c';
const BR1 = '#3a5266';
const BR2 = '#4d6c7c';
const BR3 = '#7697a2';
const SAND = '#c2a25c';

/** Greece: a fluted column drum under its Ionic capital, broken off below. */
const column = bake(21, 25, (c) => {
  R(c, 0, 0, 21, 3, S0);
  R(c, 0.5, 0.5, 20, 2, S4);
  R(c, 0.5, 2, 20, H, S2);
  for (const x of [0, 14.5]) {
    // the volute, wound to its eye
    R(c, x, 2.5, 6.5, 6.5, S0);
    R(c, x + 0.5, 3, 5.5, 5.5, S3);
    R(c, x + 1.5, 4, 3.5, 3.5, S1);
    R(c, x + 2, 4.5, 2.5, 2.5, S3);
    R(c, x + 2.5, 5, 1.5, 1.5, S1);
    R(c, x + 3, 5.5, H, H, S4);
  }
  R(c, 6.5, 3, 8, 3.5, S3);
  for (let k = 0; k < 4; k++) R(c, 7 + k * 2, 3.5, 1, 2, k % 2 ? S4 : S1); // egg and dart
  R(c, 4.5, 6.5, 12, 2, S0);
  R(c, 5, 7, 11, 1, S2);
  R(c, 4.5, 8.5, 12, 16, S0);
  R(c, 5, 8.5, 11, 15.5, S3);
  for (let k = 0; k < 5; k++) {
    R(c, 6 + k * 2, 8.5, H, 15.5, S1);
    R(c, 6.5 + k * 2, 8.5, H, 15.5, S4);
  }
  R(c, 14.5, 8.5, 1.5, 15.5, S2);
  R(c, 5, 8.5, 11, 1, S2);
  // the break
  c.clearRect(4.5, 22.5, 3, 2.5);
  c.clearRect(10, 23.5, 2.5, 1.5);
  c.clearRect(14, 22, 2.5, 3);
  R(c, 7.5, 23.5, 2.5, H, S0);
  R(c, 12.5, 23, 1.5, H, S0);
  R(c, 5, 22, 2.5, H, S0);
  R(c, 14, 21.5, 2, H, S0);
});
/** Tang China: a length of hall roof, grey tile in rows, owl-tail finials on the ridge, the eaves swept up. */
const roof = bake(30, 17, (c) => {
  // ridge and chiwen
  R(c, 8, 2, 14, 2.5, S0);
  R(c, 8.5, 2.5, 13, 1.5, S2);
  R(c, 8.5, 2.5, 13, H, S4);
  for (const [x, s] of [[7.5, 1], [22.5, -1]] satisfies [number, number][]) {
    R(c, x - 2, 0, 4, 4.5, S0);
    R(c, x - 1.5, 0.5, 3, 3.5, S3);
    R(c, x - 1.5 + (s > 0 ? 2 : 0), 0, 1, 1.5, S4);
    R(c, x - 1.5 + (s > 0 ? 0 : 2), 0.5, 1, 2, S0);
    R(c, x - 0.5, 2, 1, 1, S1);
  }
  // the slope, curving out to the eaves
  for (let j = 0; j < 8; j++) {
    const hw = Math.round((7.5 + j * 0.6 + (j > 4 ? (j - 4) * 1.1 : 0)) * 2) / 2;
    R(c, 15 - hw - H, 4.5 + j, hw * 2 + 1, 1, S0);
    R(c, 15 - hw, 4.5 + j, hw * 2, 1, j % 2 ? S1 : S2);
    for (let x = 15 - hw + 0.5; x < 15 + hw - 0.5; x += 2) R(c, x, 4.5 + j, H, 1, j % 2 ? S2 : S3);
  }
  // upturned corners, round tile ends along the eave
  R(c, 0, 10, 3, 1.5, S0);
  R(c, 27, 10, 3, 1.5, S0);
  R(c, 0, 9.5, 1.5, 1, S4);
  R(c, 28.5, 9.5, 1.5, 1, S4);
  R(c, 0.5, 12.5, 29, 1.5, S0);
  for (let x = 1; x < 28.5; x += 2) R(c, x, 12.5, 1.5, 1, S4);
  // a bracket set under the eave
  R(c, 6.5, 14, 17, 1, S1);
  R(c, 9, 15, 12, 1, S0);
  for (let k = 0; k < 3; k++) R(c, 9.5 + k * 4.5, 15, 2, 1, S3);
  R(c, 12.5, 16, 5, 1, S1);
});
/** Zhou China: a bronze chime bell, rows of bosses on its face and the mouth cut in an arch. */
const bell = bake(18, 23, (c) => {
  R(c, 6.5, 0, 5, 4.5, BR0);
  R(c, 7, 0.5, 4, 3.5, BR2);
  R(c, 7, 0.5, 4, H, BR3);
  R(c, 8, 1.5, 2, 2.5, BR0);
  R(c, 4, 4, 10, 2, BR0);
  R(c, 4.5, 4.5, 9, 1, BR3);
  for (let y = 6; y < 22.5; y += H) {
    const hw = Math.round((5 + (y - 6) * 0.19 + (y > 20.5 ? 0.5 : 0)) * 2) / 2;
    R(c, 9 - hw - H, y, hw * 2 + 1, H, BR0);
    R(c, 9 - hw, y, hw * 2, H, BR1);
    R(c, 9 - hw, y, 1.5, H, BR2);
    R(c, 9 + hw - 2, y, 2, H, BR0);
  }
  R(c, 7.5, 6, 3, 13, BR2); // the plain middle panel
  R(c, 8.5, 6, 1, 13, BR3);
  R(c, 8, 9, 2, H, BR0); // its inscription
  R(c, 8, 11, 2, H, BR0);
  R(c, 8, 13, 2, H, BR0);
  for (let j = 0; j < 4; j++)
    for (const x of [4.5, 12]) {
      R(c, x, 7.5 + j * 3, 1.5, 1.5, BR0);
      R(c, x, 7.5 + j * 3, 1, 1, BR3);
    }
  R(c, 3, 19.5, 12, H, BR3);
  R(c, 3, 20.5, 12, H, BR0);
  // the arched mouth
  c.clearRect(5.5, 21.5, 7, 1.5);
  c.clearRect(4, 22, 10, 1);
  R(c, 5.5, 21, 7, H, BR0);
});
/** The hourglass of the scholars: turned posts, two bulbs, the sand still falling. */
const glass = bake(13, 19, (c) => {
  for (const y of [0, 16.5]) {
    R(c, 0, y, 13, 2.5, S0);
    R(c, 0.5, y + 0.5, 12, 1.5, S3);
    R(c, 0.5, y + 0.5, 12, H, S4);
  }
  for (const x of [0.5, 10.5]) {
    R(c, x, 2.5, 2, 14, S0);
    R(c, x + 0.5, 2.5, 1, 14, S2);
    R(c, x, 9, 2, 1, S3);
  }
  for (let j = 0; j < 14; j += H) {
    const k = Math.abs(j - 6.75) / 6.75;
    const hw = Math.round((0.5 + 3.5 * Math.sqrt(k)) * 2) / 2;
    R(c, 6.5 - hw - H, 2.5 + j, hw * 2 + 1, H, S3);
    R(c, 6.5 - hw, 2.5 + j, hw * 2, H, '#1a2240');
    if (j < 5.5 && j > 3) R(c, 6.5 - hw + H, 2.5 + j, hw * 2 - 1, H, SAND);
    if (j > 11) R(c, 6.5 - hw + H, 2.5 + j, hw * 2 - 1, H, SAND);
    if (j > 10 && j <= 11) R(c, 5 + (11 - j), 2.5 + j, 3 - (11 - j) * 2, H, '#dcc078');
  }
  R(c, 6.25, 8, H, 5, '#dcc078');
  R(c, 4, 3.5, H, 2.5, S4);
});
/** A handscroll opened between its rollers: columns of writing, a red seal at the end. */
const scroll = bake(24, 18, (c) => {
  R(c, 3, 2, 18, 14, S0);
  R(c, 3.5, 2.5, 17, 13, P2);
  R(c, 3.5, 2.5, 17, 1, P3);
  R(c, 3.5, 14.5, 17, 1, P1);
  for (let k = 0; k < 7; k++) {
    const x = 6 + k * 2;
    for (let y = 4.5; y < 13.5; y += 1.5) if (hash(k, y * 2) > 0.2) R(c, x, y, 1, hash(k + 9, y * 2) > 0.5 ? 1 : H, S1);
  }
  R(c, 6, 11.5, 2, 2, '#9a5058');
  R(c, 6.5, 12, 1, 1, P3);
  for (const x of [0, 20]) {
    R(c, x, 1, 4, 16, S0);
    R(c, x + 0.5, 1.5, 3, 15, S2);
    R(c, x + 0.5, 1.5, 1, 15, S4);
    R(c, x + 2.5, 1.5, 1, 15, S1);
    R(c, x + 1, 0, 2, 1.5, S0);
    R(c, x + 1.5, 0, 1, 1, S3);
    R(c, x + 1, 16.5, 2, 1.5, S0);
    R(c, x + 1.5, 17, 1, 1, S3);
  }
});
/** A papyrus roll hanging open: lines of script, the top and foot still curled. */
const papyrus = bake(13, 16, (c) => {
  R(c, 1, 2, 11, 12, S0);
  R(c, 1.5, 2, 10, 12, P2);
  R(c, 9.5, 2, 2, 12, P1);
  for (let y = 4; y < 12.5; y += 1.5) {
    R(c, 3, y, 4 + Math.floor(hash(y * 2, 4) * 4), H, S1);
    if (hash(y * 2, 5) > 0.5) R(c, 8.5, y, 1.5, H, S1);
  }
  R(c, 3, 5.5, 1.5, 1.5, '#4a8a96'); // an eye of Horus in faded blue
  R(c, 1.5, 2, 1, 12, P3);
  for (const y of [0, 13]) {
    R(c, 0, y, 13, 3, S0);
    R(c, 0.5, y + 0.5, 12, 2, P3);
    R(c, 0.5, y + 1.5, 12, 1, P1);
    R(c, 1, y + 1, 1.5, 1, S0);
    R(c, 1.5, y + 1, H, H, P3);
  }
});
/** An archive card: a header band, typed lines, one corner clipped and a punched hole. */
const cardOf = (tone: string) =>
  bake(10, 12, (c) => {
    R(c, 0, 0, 10, 12, S0);
    R(c, 0.5, 0.5, 9, 11, tone);
    c.clearRect(8, 0, 2, 2);
    R(c, 7.5, 0.5, H, 2, S0);
    R(c, 8, 2, 2, H, S0);
    R(c, 1.5, 1.5, 5, 1.5, S1);
    R(c, 2, 2, 2, H, P3);
    for (let y = 4.5; y < 10; y += 1.5) R(c, 1.5, y, 4 + Math.floor(hash(y * 2, 8) * 4), H, S1);
    R(c, 7, 9, 1.5, 1.5, S0);
    R(c, 1.5, 10, 2, H, '#9a5058');
  });
/** Mesopotamia: a clay tablet pressed with wedges. */
const tablet = bake(13, 10, (c) => {
  R(c, 0.5, 0, 12, 10, S0);
  R(c, 0, 1, 13, 8, S0);
  R(c, 1, 0.5, 11, 9, S1);
  R(c, 0.5, 1.5, 12, 7, S1);
  R(c, 1, 0.5, 11, 1, S2);
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 6; i++) {
      if (hash(i, j + 40) < 0.2) continue;
      const x = 2 + i * 1.5 + (j % 2) * 0.5;
      const y = 2.5 + j * 1.5;
      R(c, x, y, 1, H, S3);
      if (hash(i + 3, j) > 0.5) R(c, x, y + H, H, H, S3);
    }
  c.clearRect(11, 8, 2, 2);
  R(c, 10.5, 8, H, 2, S0);
});
/** The Andes: a quipu, the knotted cords that kept the Inca accounts. */
const quipu = bake(16, 13, (c) => {
  R(c, 0, 0.5, 16, 2, S0);
  R(c, 0.5, 1, 15, 1, '#7a7284');
  const cords = ['#8a5a62', '#8e9cb8', '#587a84', '#9a8a62', '#8e9cb8', '#8a5a62', '#6a7a98'];
  cords.forEach((col, k) => {
    const x = 1.5 + k * 2;
    const len = 5 + Math.floor(hash(k, 70) * 5);
    R(c, x - H, 2, 2, len + 1, S0);
    R(c, x, 2, 1, len, col);
    for (let j = 0; j < 3; j++) if (hash(k, 71 + j) > 0.35) R(c, x - H, 3.5 + j * 2.5 > len ? len : 3.5 + j * 2.5, 2, 1, S4);
  });
});

type Relic = { s: Sprite; x: number; y: number; ph: number };
const relics: readonly Relic[] = [
  { s: column, x: 148, y: 232, ph: 0.3 },
  { s: roof, x: 187, y: 190, ph: 1.7 },
  { s: bell, x: 233, y: 180, ph: 2.9 },
  { s: lean(scroll, 0.15), x: 287, y: 190, ph: 4.1 },
  { s: glass, x: 334, y: 226, ph: 5.3 },
  { s: lean(tablet, -0.3), x: 144, y: 352, ph: 0.9 },
  { s: lean(cardOf(P2), 0.25), x: 119, y: 404, ph: 2.2 },
  { s: lean(cardOf(P1), -0.2), x: 114, y: 399, ph: 2.2 },
  { s: papyrus, x: 330, y: 360, ph: 3.4 },
  { s: glass, x: 274, y: 398, ph: 4.6 },
  { s: lean(bell, -0.18), x: 228, y: 401, ph: 5.8 },
  { s: lean(cardOf(P2), -0.3), x: 318, y: 402, ph: 1.2 },
  { s: lean(cardOf(P1), 0.3), x: 300, y: 432, ph: 0.1 },
  { s: quipu, x: 338, y: 316, ph: 3.0 },
];

/* ---------- the wheel ---------- */

const OUTL = '#1a1638';
const W_OUT = '#2e2660';
const CREAM_HI = '#efeae4';
const CREAM = '#d8d2cc';
const CREAM_LO = '#a9a3b0';
const RIM_HI = '#d6d1e6';
const RIM = '#b9b3d0';
const RIM_LO = '#8d86b2';
const RIM_DK = '#6a6494';
const METAL_HI = '#ebe6e4';
const METAL = '#cfc9cf';
const METAL_LO = '#a9a3b8';
const METAL_DK = '#7f789e';
const GLASS = '#6657bc';
const GLASS_HI = '#8273d6';
const GLASS_LO = '#5244a2';
const GLASS_DK = '#3a2f80';
const WR = 80; // half the baked picture
const SLOTS = 90;
const FIFTH = TAU / 5;
const QUARTER = TAU / 4;
const LAMP_A = 0.268; // how far round from its hatch each lantern hangs
const LAMP_R = 61;
const windowLit = (slot: number) => hash(slot, 91);

const wheelPixel = (x: number, y: number): string | null => {
  const r = Math.hypot(x, y);
  if (r >= 78.5) return null;
  let th = Math.atan2(y, x);
  if (th < 0) th += TAU;
  // the five sockets the hatches sit in
  const ha = Math.round(th / FIFTH) * FIFTH;
  const hd = Math.hypot(x - Math.cos(ha) * RING.r, y - Math.sin(ha) * RING.r);
  if (hd < 10) return hd < 9 ? '#140c14' : '#2a1012';
  if (r >= 40.25) {
    if (r >= 77.5) return OUTL;
    if (r >= 76.75) return RIM_LO;
    if (r >= 75.75) return RIM_HI;
    if (r >= 70.25) {
      // the ring of small lit windows, five to a bay, a riveted rib between bays
      const s = (th / TAU) * SLOTS;
      const slot = Math.floor(s) % SLOTS;
      const f = s - Math.floor(s);
      if (slot % 6 === 5) return f > 0.3 && f < 0.7 && r >= 72.25 && r < 73.75 ? RIM_DK : RIM_LO;
      if (f > 0.14 && f < 0.86 && r >= 71.25 && r < 74.75) {
        if (f < 0.2 || f > 0.8 || r < 71.75 || r >= 74.25) return '#4a3a52';
        const k = windowLit(slot);
        return k < 0.12 ? '#3b3566' : k < 0.34 ? '#ffc866' : r < 72.5 ? '#ffe9a8' : '#fff4cc';
      }
      return RIM;
    }
    if (r >= 69.5) return RIM_LO;
    if (r >= 68.75) return OUTL;
    if (r >= 50.75) {
      const dth = th - ha;
      const ad = Math.abs(dth);
      // a little lantern beside each hatch: dark foot, warm glass, an arched cap, standing out along the radius
      const lv = (dth - LAMP_A) * r;
      const lu = r - LAMP_R;
      if (Math.abs(lv) < 2.25 && lu >= -3 && lu < 3) {
        const av = Math.abs(lv);
        if (lu >= 2.25) {
          if (av < 1) return '#3a1a14';
        } else if (lu >= 1.25) {
          if (av < 1.75) return av < 1 ? '#c8763a' : '#3a1a14';
        } else if (lu < -2.25) return '#2a1418';
        else if (lu < -1.5) return av < 1.75 ? '#6a4a4a' : '#2a1418';
        else if (av >= 1.6) return '#3a1a14';
        else return av < 0.6 && lu < 0.5 ? '#fff6d0' : lu < -0.75 ? '#ffb648' : '#ffe08a';
      }
      if (ad < 0.345) {
        // a pale mounting plate round each hatch, riveted at its corners
        if (ad >= 0.33) return OUTL;
        if (ad >= 0.31) return METAL_LO;
        if (r < 52 || r >= 67.5) return METAL_HI;
        const rv = Math.hypot(r - (r < 59 ? 53.5 : 66), (ad - 0.275) * r);
        if (dth < 0 && rv < 0.9) return METAL_DK;
        return METAL;
      }
      // violet glass between, three panes to a bay, the middle one catching more light
      const p = (ad - 0.345) / ((FIFTH / 2 - 0.345) / 1.5);
      const f = p - Math.floor(p);
      if (f < 0.07 || p > 1.5 - 0.035) return GLASS_DK;
      if (r >= 64.5 && r < 66.5) return p >= 1 ? '#a99cf0' : GLASS_HI;
      if (r < 53.5) return GLASS_LO;
      return p >= 1 ? GLASS_HI : GLASS;
    }
    if (r >= 50) return OUTL;
    // the inner ring, warm cream
    if (r >= 49) return CREAM_LO;
    if (r >= 46.5) return CREAM;
    if (r >= 43) return CREAM_HI;
    if (r >= 41) return CREAM_LO;
    return OUTL;
  }
  // the hub: a boss, a pale plate, a darker collar
  if (r < 13.5) {
    if (r >= 12.75) return OUTL;
    if (r >= 10) {
      const b = (th / TAU) * 8;
      return Math.abs(b - Math.round(b)) < 0.09 && r < 12 && r >= 10.5 ? METAL_DK : METAL_LO;
    }
    if (r >= 9.25) return OUTL;
    if (r >= 7.5) return CREAM;
    if (r >= 4) return CREAM_HI;
    if (r >= 3) return METAL_DK;
    return METAL;
  }
  // four spokes, collared at both ends
  const sa = Math.round(th / QUARTER) * QUARTER;
  const u = x * Math.cos(sa) + y * Math.sin(sa);
  const v = Math.abs(-x * Math.sin(sa) + y * Math.cos(sa));
  if (u >= 35.5 || u < 17) {
    if (v >= 5.5) return null;
    if (v >= 4.75 || (u >= 35.5 && u < 36.25) || (u >= 16.25 && u < 17)) return OUTL;
    return v < 1.5 ? CREAM_HI : u >= 38 || u < 14.5 ? METAL_LO : METAL;
  }
  if (v >= 3.5) return null;
  if (v >= 2.75) return OUTL;
  if (u >= 25 && u < 27) return METAL_DK;
  return v < 1 ? CREAM_HI : v < 2 ? METAL : METAL_LO;
};
let wheel: Sprite | null = null;
const wheelSprite = (): Sprite => (wheel ??= fine(WR * 2, WR * 2, 3, WR, WR, wheelPixel));

/* ---------- the hatches ---------- */

const HR = 12; // half the baked hatch
const COPPER = ['#f4b070', '#d06a30', '#9a4020', '#5a2214'];
/** One hatch: a copper collar round the opening; `hole` is the radius still open (7.5 = wide open, 0 = shut), `mark` stamps it. */
const hatchPixel = (hole: number, mark: boolean) => (x: number, y: number): string | null => {
  const d = Math.hypot(x, y);
  if (d >= 10.5) return null;
  if (d >= 10) return '#2a0f0c';
  if (d >= 8) {
    const k = (x + y) / d;
    if (d >= 9.5 && k > 0.2) return COPPER[2] ?? null;
    return (k < -0.85 ? COPPER[0] : k < 0.55 ? COPPER[1] : COPPER[2]) ?? null;
  }
  if (d >= 7.5) return '#2a0f0c';
  if (d < hole) {
    // the open mouth: dark under its upper lip, a furnace-warm light pooled low and to the right
    const e = Math.hypot(x - 2.5, y - 3);
    if (e < 2) return '#ffc45e';
    if (e < 3.5) return '#f08a2c';
    if (e < 5) return '#c2521e';
    if (e < 6.5) return '#7c2a14';
    if (e < 8.5) return '#3c1410';
    return '#1c0a0e';
  }
  if (d < hole + 0.5) return '#5a5378';
  // the lid: letter paper, shaded low, with the red postmark struck across it
  if (mark) {
    if (d >= 4.5 && d < 5.5) return PAL.red;
    if (d < 3 && (Math.abs(x) < 0.5 || Math.abs(y) < 0.5)) return PAL.red;
    if (d >= 1 && d < 2 && Math.abs(Math.abs(x) - Math.abs(y)) < 0.5) return PAL.redDark;
    if (d >= 5.5 && x > 0 && Math.abs(y - Math.round(y / 2.5) * 2.5 - Math.sin(x * 1.6) * 0.5) < 0.5 && Math.abs(y) < 4) return PAL.red;
  }
  const k = (x + y) / (d || 1);
  if (d >= 6.5) return k > 0.4 ? '#b7a9b8' : PAL.paperShade;
  if (Math.abs(x - y) < 0.5 && !mark) return PAL.paperShade;
  return k < -1 && d > 4 ? '#fffaf0' : PAL.paper;
};
type Hatches = { open: Sprite; shut: Sprite; lid: Sprite; iris: readonly Sprite[] };
let hatches: Hatches | null = null;
const hatchOf = (hole: number, mark: boolean) => bake(HR * 2, HR * 2, (c) => pixels(c, HR * 2, HR * 2, HR, HR, hatchPixel(hole, mark)));
const hatchSprites = (): Hatches =>
  (hatches ??= { open: hatchOf(7.5, false), shut: hatchOf(0, true), lid: hatchOf(0, false), iris: [hatchOf(5.5, false), hatchOf(3.5, false), hatchOf(1.5, false)] });

/* ---------- the girders in front ---------- */

const GIRDER = '#05050e';
const GIRDER_EDGE = '#1b1d48';
const girderOf = (flip: boolean) =>
  bake(100, 108, (c) => {
    const X = (x: number) => (flip ? 100 - x : x);
    const line = (x0: number, y0: number, x1: number, y1: number, w: number, col: string) => seg(c, X(x0), y0, X(x1), y1, w, col);
    // two chords running down out of the corner, laced with struts
    line(-4, 5, 106, 115, 7, GIRDER_EDGE);
    line(-4, 6, 106, 116, 7, GIRDER);
    line(-4, 33.5, 80, 117.5, 5.5, GIRDER_EDGE);
    line(-4, 34.5, 80, 118.5, 5.5, GIRDER);
    for (let a = -8; a < 90; a += 20) {
      line(a, a + 38, a + 14, a + 24, 3.5, GIRDER);
      line(a + 14, a + 24, a + 20, a + 58, 3, GIRDER);
      R(c, X(a + 14) - 3, a + 21, 6, 6, GIRDER);
      R(c, X(a + 14) - 1, a + 23, 1, 1, GIRDER_EDGE);
      R(c, X(a) - 2.5, a + 36, 5, 5, GIRDER);
    }
  });
let girders: readonly [Sprite, Sprite] | null = null;

/* ---------- the scene ---------- */

let sky: Sprite | null = null;
let glow: Sprite | null = null;
const NODES = FIGURES.flat();
const twinkles = stars.filter((s, i) => i % 19 === 0 && s.y > 60);

const waker = wakerOf(wake);
export const scene: RingScene = {
  id: 'starring',
  back: (c, t, community) => {
    sky ??= bake(VW, VH, paintSky);
    // THE LIVING POSTCARD: what the day's shared letters add (./starringWake.ts); at level 0 the sky as it is
    waker.back(c, sky.cv, community, t);
    waker.live(c, community, t);
    // stars breathe; the four-pointed ones flare now and then
    twinkles.forEach((s, i) => {
      const k = Math.sin(t * (1.1 + (i % 5) * 0.23) + i * 1.7);
      if (k > 0.55) {
        R(c, s.x - H, s.y, 1.5, H, '#ffffff');
        R(c, s.x, s.y - H, H, 1.5, '#ffffff');
      } else if (k < -0.7) R(c, s.x, s.y, s.s, s.s, '#141535');
    });
    SPARKS.forEach(([x, y, r, col], i) => {
      if (Math.sin(t * 0.9 + i * 2.3) > 0.8) {
        R(c, x - r - 1, y, 1, H, col);
        R(c, x + r + H, y, 1, H, col);
        R(c, x, y - r - 1, H, 1, col);
        R(c, x, y + r + H, H, 1, col);
      }
    });
    // a meteor, once in a while, high up and brief
    const mt = (t % 11) - 9.6;
    if (mt > 0 && mt < 0.5) {
      const mx = 300 - mt * 260;
      const my = 70 + mt * 90;
      R(c, mx, my, 1, 1, '#ffffff');
      for (let k = 1; k < 7; k++) R(c, mx + k * 2, my - k * 0.7, 1.5, H, k < 3 ? '#cfd6ff' : '#5560a8');
    }
    // dust adrift
    for (let i = 0; i < 9; i++) {
      const x = (hash(i, 51) * VW + t * (1.5 + (i % 3))) % VW;
      const y = 70 + hash(i, 52) * 420 + Math.sin(t * 0.3 + i) * 4;
      R(c, x, y, H, H, i % 2 ? '#7f88d0' : '#b9a8f0');
    }
    // the halo breathes: one step brighter for a second in every four
    if (Math.sin(t * (TAU / 4)) > 0.7) {
      glow ??= bake(172, 172, (g) => hoop(g, 86, 86, HALO_R, HALO_HI, 1));
      put(c, glow, RING.x - 86, RING.y - 86);
    }
    // one star of the constellations flares each second
    const beat = Math.floor(t);
    const node = NODES[Math.floor(hash(beat, 77) * NODES.length)];
    if (node && t - beat < 0.6) {
      R(c, node[0] - 1.5, node[1], 3.5, H, '#ffffff');
      R(c, node[0], node[1] - 1.5, H, 3.5, '#ffffff');
      R(c, node[0] - H, node[1] - H, 1.5, 1.5, NODE);
    }
    for (const r of relics) put(c, r.s, r.x - r.s.w / 2 + Math.cos(t * 0.31 + r.ph) * 0.8, r.y - r.s.h / 2 + Math.sin(t * 0.47 + r.ph) * 1.4);
  },
  ring: (c, angle, t) => {
    const w = wheelSprite();
    c.save();
    c.translate(RING.x, RING.y);
    c.rotate(angle);
    c.imageSmoothingEnabled = true; // the wheel is baked finer than the screen, so it turns without crawling
    c.drawImage(w.cv, -WR, -WR, w.w, w.h);
    // a few windows go dark and come back, lives lived behind them
    const beat = Math.floor(t * 0.8);
    for (let k = 0; k < 4; k++) {
      const slot = Math.floor(hash(k, beat) * SLOTS);
      if (slot % 6 === 5 || windowLit(slot) < 0.12) continue;
      c.save();
      c.rotate(((slot + 0.5) / SLOTS) * TAU);
      R(c, 72, -1, 2, 2, k % 2 ? '#3b3566' : '#ffffff');
      c.restore();
    }
    c.restore();
    // the hub's beacon
    const b = Math.sin(t * 2.2);
    R(c, RING.x - 1.5, RING.y - 1.5, 3, 3, b > 0.3 ? '#48e4ea' : '#1f95a6');
    if (b > 0.75) R(c, RING.x - H, RING.y - H, 1, 1, '#ffffff');
  },
  hatch: (c, i, x, y, _facing, open, since, t) => {
    const s = hatchSprites();
    const k = Math.max(0, since) / 0.2;
    let sp = open ? s.open : s.shut;
    if (k < 1) sp = open ? (s.iris[2 - Math.min(2, Math.floor(k * 3))] ?? s.open) : ([s.iris[0], s.iris[1], s.iris[2], s.lid][Math.min(3, Math.floor(k * 4))] ?? s.lid);
    put(c, sp, x - HR, y - HR);
    const hx = Math.round(x * 2) / 2;
    const hy = Math.round(y * 2) / 2;
    if (open && k >= 1) {
      // the light inside swells and settles
      const p = Math.sin(t * 2.4 + i * 1.3);
      if (p > -0.2) R(c, hx + 1.5, hy + 2, 2, 2, '#ffd88a');
      if (p > 0.5) {
        R(c, hx + 2, hy + 2.5, 1, 1, '#fff6d8');
        R(c, hx - 0.5, hy + 4.5, 1.5, H, '#ffc45e');
      }
      const m = (t * 0.6 + i * 0.37) % 1;
      R(c, hx + 2 - m * 6, hy + 3 - m * 7, H, H, m < 0.7 ? '#ffc45e' : '#c2521e'); // a mote of light drawn up and out
    } else if (!open && since >= 0.2 && since < 0.36) {
      // the stamp lands: a ring of red jumps out and is gone
      const rr = 7 + (since - 0.2) * 22;
      for (let a = 0; a < 10; a++) R(c, hx + Math.cos(a * 0.628) * rr - H, hy + Math.sin(a * 0.628) * rr - H, 1, 1, a % 2 ? PAL.redLight : PAL.red);
    }
  },
  front: (c, t) => {
    girders ??= [girderOf(false), girderOf(true)];
    put(c, girders[0], 0, 542);
    put(c, girders[1], VW - 100, 536);
    // a red riding light on each truss
    const on = Math.sin(t * 2) > 0.2;
    R(c, 23, 571, 1.5, 1.5, on ? '#ff5a4a' : '#5a1a1c');
    R(c, VW - 21, 561, 1.5, 1.5, on ? '#5a1a1c' : '#ff5a4a');
    if (on) R(c, 22.5, 571.5, 2.5, H, '#ff9a80');
  },
  courier: (c, x, y, pose, t) => paintCourier(c, x, y, pose, t),
};
