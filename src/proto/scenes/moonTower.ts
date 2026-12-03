// The lunar post tower of Mare Tranquillitatis, 2150: five habitat drums on a gold-foil landing stage,
// one round hatch per drum. The hatches sit exactly on the five contract openings.
import { R, hash, text } from '../art/base';
import type { Ctx } from '../art/base';
import { GROUND, RACK, VW, holeTop } from './types';
import { H, bake, blob, dith, disc, foil, glow, poly, put, seg } from './moonKit';
import type { Sprite } from './moonKit';

const PX = RACK.x; // left face of every opening
const OW = RACK.w - 5;
const OH = RACK.pitch - RACK.gap;
const BL = PX - 7; // left side of the drums
const CX = PX + OW / 2; // hatch centre
const RX = OW / 2;
const RY = OH / 2;

const INK = '#17131a';
const WHITE = '#f6f7f0';
const W2 = '#dfe3e2';
const W3 = '#bcc2c9';
const W4 = '#8e95a0';
const MECH = '#6b717c';
const MECH_L = '#9aa0aa';
const MECH_D = '#3a3e48';
const MECH_K = '#24262d';
const OR = '#e8682a';
const OR_L = '#f8a45c';
const OR_D = '#a8401f';
const RUST = '#9a4226';
const RUST_L = '#b85a32';
const RUST_D = '#74301d';
const LAMP = '#ffe9a8';
const REDL = '#e2452a';
const GOLD = '#d9a441';
const GOLD_L = '#f8d584';
const GOLD_D = '#96692a';

const cellTop = (i: number) => RACK.top + i * RACK.pitch;

const SKY = '#020204';
const CX0 = BL + 6; // the collars are a waist: narrower than the drums, so black sky notches the silhouette
/** The collar between two drums: a dark ring of gear, narrower than the drums, with a red lamp on its nose and lit bars. */
const collar = (c: Ctx, y: number, n: number) => {
  const x = CX0;
  R(c, x - H, y - 2.5, VW - x + H, 5, INK);
  R(c, x, y - 2, VW - x, 4, MECH_D);
  R(c, x, y - 2, VW - x, H, '#565b66');
  R(c, x, y + 1.5, VW - x, H, MECH_K);
  // the nose lamp, proud of the collar on the sky side
  R(c, x - 3.5, y - 2, 3.5, 4, INK);
  R(c, x - 3, y - 1.5, 3, 3, '#7a1c12');
  R(c, x - 2.5, y - 1.5, 2.5, 2.5, REDL);
  R(c, x - 2, y - 1, 1, 1, '#ff9a6a');
  // red lit bar in its frame
  R(c, x + 1.5, y - 1.5, 9, 3, MECH_L);
  R(c, x + 2, y - 1, 8, 2, '#7a2418');
  R(c, x + 2.5, y - 0.5, 7, 1, REDL);
  R(c, x + 3, y - 0.5, 3, H, '#ff9a6a');
  // long amber bar
  R(c, x + 12, y - 1.5, 17, 3, '#7a3a14');
  R(c, x + 12.5, y - 1, 16, 2, n % 2 ? '#f0903a' : OR);
  R(c, x + 13.5, y - 1, 10, H, '#ffd08a');
  R(c, x + 12.5, y + 0.5, 16, H, OR_D);
  // the centred red lamp in its square housing
  R(c, x + 30.5, y - 2, 5, 4, MECH_K);
  R(c, x + 31, y - 1.5, 4, 3, MECH_L);
  R(c, x + 31.5, y - 1, 3, 2, '#7a1c12');
  R(c, x + 32, y - 1, 2, 1.5, n % 2 ? REDL : '#ff8a3a');
  R(c, x + 32, y - 1, 1, H, '#ffd0b0');
  // gadget, lit counter, cable heads
  R(c, x + 37, y - 1.5, 5, 3, MECH);
  R(c, x + 37.5, y - 1, 4, 1, MECH_L);
  R(c, x + 38.5, y, 2, 1, OR);
  R(c, x + 43.5, y - 1.5, 8, 3, '#565b66');
  for (let k = 0; k < 4; k++) R(c, x + 44.5 + k * 2, y - 0.5, 1, 1, k % 2 ? MECH_K : MECH_L);
  R(c, x + 53, y - 1, 12, 1, OR_D);
  R(c, x + 53, y + 0.5, 12, H, '#7a3a14');
};
// how far the gold cap steps in from the drum's side, by distance from its outer edge: a rounded shoulder in pixels
const capIn = (d: number) => (d < 0.5 ? 4.5 : d < 1 ? 3 : d < 1.5 ? 2 : d < 2.5 ? 1 : d < 3.5 ? 0.5 : 0);

/** One habitat drum: gold foil shoulders, white enamel, the hatch ring and the service column on its right. */
const drum = (c: Ctx, i: number) => {
  const y0 = cellTop(i);
  const cy = y0 + RACK.pitch / 2;
  // white enamel
  R(c, BL, y0 + 7, VW - BL, 32, WHITE);
  R(c, BL, y0 + 7, 1, 32, W4);
  R(c, BL + 1, y0 + 7, 1.5, 32, W3);
  R(c, BL + 2.5, y0 + 7, 1.5, 32, W2);
  R(c, BL + 4, y0 + 7, H, 32, W3); // panel seam
  // gold cap and foot, each with a rounded shoulder: the corners step in, and sky shows between drums
  foil(c, BL, y0 + 2.5, VW - BL, 4.5, 11 + i * 5, 2);
  foil(c, BL, y0 + 39, VW - BL, 4.5, 29 + i * 5, 2);
  for (let r = 0; r < 9; r++) {
    const ins = capIn(r * H);
    for (const y of [y0 + 2.5 + r * H, y0 + 43 - r * H]) {
      R(c, BL - H, y, ins + H, H, SKY);
      R(c, BL + ins - H, y, H, H, '#5a3c16');
    }
  }
  R(c, BL + 4, y0 + 2, VW - BL - 4, H, '#5a3c16');
  R(c, BL + 4.5, y0 + 2.5, VW - BL - 4.5, H, '#fff4c4');
  R(c, BL + 4, y0 + 43.5, VW - BL - 4, H, '#5a3c16');
  R(c, BL + 3, y0 + 42.5, VW - BL - 3, 1, '#a8681e');
  R(c, BL, y0 + 6.5, VW - BL, H, '#4a3214');
  R(c, BL, y0 + 39, VW - BL, H, '#4a3214');
  R(c, BL, y0 + 7, VW - BL, H, '#ffffff');
  R(c, BL + 4.5, y0 + 38, VW - BL - 4.5, 1, W2);

  // service column on the right of the hatch
  const sx = PX + OW + 2; // 345
  R(c, sx, y0 + 6.5, H, 33, W3);
  for (let k = 0; k < 16; k++) R(c, sx + 1, y0 + 7.5 + k * 2, H, H, W4);
  R(c, sx + 2, y0 + 6.5, VW - sx - 2, 33, '#c9ced3');
  R(c, sx + 2, y0 + 6.5, H, 33, '#e9ecec');
  // vent box with orange slats
  R(c, sx + 3.5, y0 + 9, 11.5, 12.5, MECH_K);
  R(c, sx + 4, y0 + 9.5, 11, 11.5, MECH);
  R(c, sx + 4, y0 + 9.5, 11, H, MECH_L);
  for (let k = 0; k < 4; k++) {
    R(c, sx + 5, y0 + 11 + k * 2.5, 9, 1.5, '#7a2418');
    R(c, sx + 5, y0 + 11 + k * 2.5, 9, 1, k === (i + 1) % 4 ? '#ff9a4a' : OR);
    R(c, sx + 5, y0 + 11 + k * 2.5, 9, H, k === (i + 1) % 4 ? '#ffd08a' : OR_L);
  }
  // storey plate with its number
  R(c, sx + 3.5, y0 + 23, 11.5, 8, MECH_K);
  R(c, sx + 4, y0 + 23.5, 11, 7, MECH_L);
  R(c, sx + 4, y0 + 23.5, 11, H, '#c4c8cf');
  text(c, String(RACK.holes - i), sx + 6, y0 + 24, MECH_K, 1);
  R(c, sx + 11, y0 + 24.5, 2, 1, OR);
  R(c, sx + 11, y0 + 26.5, 2, 1, '#4f7fb3');
  R(c, sx + 11, y0 + 28.5, 2, 1, MECH_D);
  // pipe socket and the grey riser that runs down to the next drum
  R(c, sx + 3.5, y0 + 32.5, 6, 5, MECH_K);
  R(c, sx + 4, y0 + 33, 5, 4, MECH_D);
  R(c, sx + 5, y0 + 34, 2.5, 2, OR);
  R(c, sx + 5, y0 + 34, 2.5, H, OR_L);
  R(c, sx + 9, y0 + 33.5, 6, 3, MECH_K);
  R(c, sx + 9, y0 + 34, 6, 2, MECH_L);
  R(c, sx + 9, y0 + 34, 6, H, '#c4c8cf');
  // hull marks left of the service seam: two status lamps
  R(c, sx - 0.5, y0 + 6.5, H, 33, W2);

  // the hatch: ring, hull thickness, the room inside
  disc(c, CX, cy, RX, RY, INK);
  blob(c, CX, cy, RX - H, RY - H, (nx, ny) => {
    const l = -nx * 0.62 - ny * 0.78;
    const r = Math.hypot(nx, ny);
    if (r > 0.94) return l > 0.2 ? OR : OR_D;
    return l > 0.55 ? OR_L : l < -0.5 ? OR_D : OR;
  });
  disc(c, CX, cy, RX - 3.5, RY - 3.5, INK);
  disc(c, CX, cy, RX - 4, RY - 4, '#565c6a');
  blob(c, CX, cy, RX - 4, RY - 4, (nx, ny) => (nx < -0.55 && ny < 0.3 ? '#737a88' : nx > 0.2 ? '#2b2e38' : null));
  // the room: black, a hanging lamp, a shelf of sorted mail
  const icx = CX + 2.5;
  const lx = icx + 3;
  const ly = cy - 7;
  blob(c, icx, cy, RX - 6.5, RY - 4.5, (_nx, ny, x, y) => {
    const d = Math.hypot(x - lx, (y - ly) * 0.9);
    const on = (Math.round(x * 2) + Math.round(y * 2)) % 2 === 0;
    if (ny > 0.62) return on ? '#241a12' : '#15100e'; // floor in the lamp's pool
    if (d < 5) return on ? '#5a3f18' : '#2a1d10';
    if (d < 10) return on ? '#2a1d10' : '#0b090d';
    if (d < 15) return on ? '#15100e' : '#07060a';
    return '#07060a';
  });
  // lamp
  R(c, lx, cy - RY + 5.5, H, ly - (cy - RY + 5.5) - 1, '#3a3020');
  R(c, lx - 1.5, ly - 1.5, 3.5, 1, '#8a6a2a');
  R(c, lx - 1, ly - 0.5, 2.5, 2, '#ffd76a');
  R(c, lx - 0.5, ly - 0.5, 1.5, 1.5, '#fff6d2');
  // pigeonhole shelf with letters, lit from above
  const sy = cy + 4;
  R(c, icx - 9, sy, 20, 1, '#4a3520');
  R(c, icx - 9, sy, 20, H, '#7a5a30');
  R(c, icx - 9, sy - 7, 1, 7, '#3a2a1a');
  R(c, icx + 10, sy - 7, 1, 7, '#3a2a1a');
  R(c, icx - 9, sy - 7.5, 20, H, '#4a3520');
  for (let k = 0; k < 4; k++) {
    const x = icx - 7.5 + k * 4.5;
    R(c, x + 3.5, sy - 7, H, 7, '#3a2a1a');
    const n = Math.floor(hash(i * 7 + k, 3) * 3);
    for (let m = 0; m <= n; m++) {
      R(c, x, sy - 1.5 - m * 2, 3, 1.5, m === n ? '#a8834a' : '#7a5c34');
      R(c, x, sy - 1 - m * 2, 3, H, '#4f3a22');
    }
    if (hash(i, k + 9) > 0.5) R(c, x + 2, sy - 1.5 - n * 2, 1, 1, '#8f2414');
  }
  // sacks under the shelf
  R(c, icx - 6, sy + 4, 6, 4, '#3d3122');
  R(c, icx - 5, sy + 3, 4, 1, '#3d3122');
  R(c, icx - 5.5, sy + 4.5, 2, 1, '#5a4830');
  R(c, icx + 3, sy + 5, 5, 3, '#33291c');
  // hinge blocks on the left of the ring
  for (const hy of [cy - 9, cy + 6]) {
    R(c, PX - 4, hy, 5, 3.5, INK);
    R(c, PX - 3.5, hy + H, 4, 2.5, MECH_L);
    R(c, PX - 3.5, hy + 2, 4, 1, MECH);
  }
  // a glint on the ring
  R(c, CX - 14, cy - 15.5, 5, H, '#ffd9a8');
  R(c, CX - 17, cy - 13.5, 2, H, '#ffd9a8');
};

const DISH = { x: 322, y: 137 };
/** The dish's pedestal, fixed to the roof. */
const pedestal = (c: Ctx) => {
  poly(c, [[316, 163.5], [320, 147], [326, 147], [331, 163.5]], MECH_K);
  poly(c, [[317.5, 163.5], [320.5, 148], [325.5, 148], [329.5, 163.5]], MECH);
  poly(c, [[321, 163.5], [322, 148], [324, 148], [325.5, 163.5]], MECH_D);
  for (let k = 0; k < 5; k++) R(c, 321 - k * 0.2, 150.5 + k * 2.5, 3.5 + k * 0.4, 1, k % 2 ? '#f0903a' : OR);
  R(c, 320, 143, 6, 5, MECH_K);
  R(c, 320.5, 143.5, 5, 4, MECH);
  R(c, 322, 144.5, 2, 2, REDL);
};
/** The dish's bowl on a 64 x 44 tile: a tilted bowl of ribs with its feed horn, flat as a cut-out. */
const bowl = (c: Ctx) => {
  const cx = 32;
  const cy = 28;
  const ang = -0.3;
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const el = (ox: number, oy: number, rx: number, ry: number, col: (u: number, v: number, x: number, y: number) => string | null) => {
    for (let y = -30; y < 30; y += H)
      for (let x = -30; x < 30; x += H) {
        const u = ((x + 0.25 - ox) * ca + (y + 0.25 - oy) * sa) / rx;
        const v = (-(x + 0.25 - ox) * sa + (y + 0.25 - oy) * ca) / ry;
        if (u * u + v * v > 1) continue;
        const k = col(u, v, cx + x, cy + y);
        if (k) R(c, cx + x, cy + y, H, H, k);
      }
  };
  // bowl: dark underside, then the pale face
  el(0.8, 3, 27.5, 8.5, () => INK);
  el(0.8, 2.6, 27, 8, (u) => (u < -0.3 ? '#4a4f5a' : '#5d636e'));
  el(0, 0, 27.5, 7.5, () => INK);
  el(0, 0, 27, 7, (u, v, x, y) => {
    const r = Math.hypot(u, v);
    if (r > 0.9) return '#e9eef0';
    const a = Math.atan2(v, u);
    const rib = Math.abs(((a / (Math.PI / 4)) % 1) + 0.0) < 0.07 || Math.abs((a / (Math.PI / 4)) % 1) > 0.93;
    if (rib) return '#6b717c';
    if (Math.abs(r - 0.55) < 0.035) return '#8e95a0';
    const on = (Math.round(x * 2) + Math.round(y * 2)) % 2 === 0;
    if (u < -0.15) return on && r < 0.86 ? '#9aa3ad' : '#aeb7be';
    if (u > 0.45) return '#d4dcde';
    return on && u < 0.1 ? '#aeb7be' : '#c2cbd0';
  });
  // feed horn on three struts
  const fx = cx - 6.5;
  const fy = cy - 20;
  seg(c, cx - 18, cy + 4.5, fx, fy, 1, MECH_D);
  seg(c, cx + 17, cy - 6, fx, fy, 1, MECH_D);
  seg(c, cx, cy, fx, fy, 1.5, '#4a4f5a');
  seg(c, cx, cy, fx, fy, H, MECH_L);
  disc(c, fx, fy, 2.5, 2.5, INK);
  disc(c, fx, fy, 2, 2, MECH_L);
  R(c, fx - 1, fy - 1.5, 1.5, 1, '#e9eef0');
};

/** Roof deck with its warning lamps. */
const roof = (c: Ctx) => {
  pedestal(c);
  R(c, BL + 4, 163, VW - BL - 4, 7, INK);
  R(c, BL + 4.5, 163.5, VW - BL - 4.5, 6, MECH);
  R(c, BL + 4.5, 163.5, VW - BL - 4.5, 1, MECH_L);
  R(c, BL + 4.5, 168, VW - BL - 4.5, 1.5, '#4a4f5a');
  for (let k = 0; k < 5; k++) {
    const x = BL + 8 + k * 14;
    R(c, x, 165, 7, 2.5, MECH_K);
    R(c, x + 0.5, 165.5, 6, 1.5, k % 2 ? '#f0903a' : OR);
    R(c, x + 1, 165.5, 3, H, '#ffd08a');
  }
  for (const x of BEACONS) {
    R(c, x - 3.5, 161.5, 7, 2, MECH_K);
    R(c, x - 3, 158.5, 6, 3.5, '#7a1c12');
    R(c, x - 2.5, 158, 5, 1, '#7a1c12');
    R(c, x - 2.5, 159, 5, 2.5, REDL);
    R(c, x - 2, 159.5, 3.5, 1, '#ff8a5a');
  }
};
const BEACONS = [303, 345];

/** Everything below the rack: the service neck, the gold landing stage, ladder and leg. */
const stage = (c: Ctx) => {
  const y0 = cellTop(RACK.holes); // 398
  // service neck
  R(c, BL + 9, y0 + 1.5, VW - BL - 9, 19, MECH_K);
  R(c, BL + 9.5, y0 + 1.5, VW - BL - 9.5, 18.5, MECH_D);
  for (let k = 0; k < 7; k++) R(c, BL + 11 + k * 9, y0 + 2, 1, 18, k % 2 ? '#2c2f38' : '#4a4f5a');
  R(c, BL + 9.5, y0 + 9, VW - BL - 9.5, H, '#565b66');
  // lamp box
  R(c, 303, y0 + 5, 9, 11, MECH_K);
  R(c, 303.5, y0 + 5.5, 8, 10, MECH);
  R(c, 305, y0 + 7, 5, 6, '#7a2418');
  R(c, 305.5, y0 + 7.5, 4, 5, '#ff8a3a');
  R(c, 306, y0 + 8, 2.5, 3, '#ffe0a0');
  // lit slat panel over the ladder
  R(c, 325, y0 + 4, 15, 13.5, MECH_K);
  R(c, 325.5, y0 + 4.5, 14, 12.5, '#7a2418');
  for (let k = 0; k < 4; k++) {
    R(c, 326.5, y0 + 5.5 + k * 3, 12, 2, REDL);
    R(c, 326.5, y0 + 5.5 + k * 3, 12, 1, '#ff9a4a');
    R(c, 328, y0 + 5.5 + k * 3, 6, H, '#ffd08a');
  }
  // small tanks and boxes
  R(c, 314, y0 + 11, 7, 9, MECH_K);
  R(c, 314.5, y0 + 11.5, 6, 8.5, MECH_L);
  R(c, 314.5, y0 + 11.5, 2, 8.5, '#c4c8cf');
  R(c, 315.5, y0 + 9.5, 4, 2, MECH);
  R(c, 343, y0 + 6, 9, 9, MECH_K);
  R(c, 343.5, y0 + 6.5, 8, 8, '#4a4f5a');
  R(c, 345, y0 + 8, 5, 2, MECH_K);
  R(c, 345, y0 + 11.5, 2, 2, OR);
  R(c, 348, y0 + 11.5, 2, 2, '#4f7fb3');
  // the red warning lamp on its bent orange pipe, at the left
  for (const [x, y] of [[300, y0 + 20], [299, y0 + 12], [299.5, y0 + 9.5], [301, y0 + 8], [303, y0 + 7.5]] satisfies [number, number][]) R(c, x - 1.5, y - 1.5, 2.5, 2.5, '#5a2410');
  R(c, 298.5, y0 + 10, 1.5, 11, OR);
  R(c, 299, y0 + 8.5, 1.5, 2, OR);
  R(c, 300, y0 + 7.5, 3, 1.5, OR);
  R(c, 298.5, y0 + 10, H, 10, OR_L);
  R(c, 295, y0 + 11.5, 4, 5, '#7a1c12');
  R(c, 295.5, y0 + 12, 3, 4, REDL);
  R(c, 295.5, y0 + 12.5, 1.5, 1.5, '#ff8a5a');

  // deck plate
  const dy = y0 + 20.5;
  R(c, BL - 1.5, dy, VW - BL + 1.5, 4, INK);
  R(c, BL - 1, dy + H, VW - BL + 1, 3, MECH_L);
  R(c, BL - 1, dy + H, VW - BL + 1, 1, '#d0d4da');
  R(c, BL - 1, dy + 2.5, VW - BL + 1, 1, MECH);
  for (let x = BL + 2; x < VW; x += 6) R(c, x, dy + 1.5, 1, H, MECH_D);

  // gold stage
  const sy = dy + 4; // 422.5
  const sh = 54;
  R(c, BL + 1.5, sy, VW - BL - 1.5, sh, INK);
  foil(c, BL + 2, sy, VW - BL - 2, sh - H, 77, 1.5, 2.5);
  // big foil facets: pale sheets and dark folds, as the reference's crumpled panels
  poly(c, [[BL + 5, sy + 3], [BL + 15, sy + 2], [BL + 21, sy + 20], [BL + 9, sy + 30]], '#f8d584');
  poly(c, [[BL + 8, sy + 5], [BL + 13, sy + 4], [BL + 17, sy + 16], [BL + 11, sy + 22]], '#fff3c0');
  dith(c, BL + 6, sy + 22, 12, 8, '#e6b655');
  poly(c, [[BL + 4, sy + 36], [BL + 22, sy + 50], [BL + 4, sy + 52]], '#c9953a');
  dith(c, BL + 4, sy + 36, 10, 14, '#a67628');
  seg(c, BL + 3, sy + 2, BL + 25, sy + 52, H, GOLD_D);
  seg(c, BL + 25, sy + 2, BL + 3, sy + 52, H, GOLD_D);
  seg(c, BL + 3.5, sy + 2, BL + 25.5, sy + 52, H, '#fff3c0');
  R(c, BL + 26, sy, 1, sh - H, '#4a3214');
  // white enamel panels either side of the ladder, chevron-cut at the foot
  const panel = (x: number, w: number, flip: boolean) => {
    const b = sy + 40;
    const pts: [number, number][] = flip ? [[x, sy + 3], [x + w, sy + 3], [x + w, b - 8], [x, b]] : [[x, sy + 3], [x + w, sy + 3], [x + w, b], [x, b - 8]];
    poly(c, pts.map(([px, py]): [number, number] => [px + (px === x ? -H : H), py + (py === sy + 3 ? -H : H)]), INK);
    poly(c, pts, WHITE);
    R(c, x, sy + 20, w, H, W3);
    R(c, x, sy + 3, 1, 20, W2);
    for (let k = 0; k < 8; k++) {
      R(c, x + 1.5, sy + 4.5 + k * 3.5, H, H, W4);
      R(c, x + w - 2, sy + 4.5 + k * 3.5, H, H, W4);
    }
    for (let k = 0; k < 3; k++) R(c, x + 3 + k * 2.5, sy + 4.5, H, H, W4);
  };
  panel(BL + 28, 10.5, false);
  panel(BL + 51.5, 10.5, true);
  // right-hand foil with red and gold cables looping down from the neck
  seg(c, VW - 14, sy + 4, VW - 2, sy + 44, H, GOLD_D);
  poly(c, [[VW - 8, sy + 8], [VW, sy + 6], [VW, sy + 30]], '#f8d584');
  const cable = (pts: readonly (readonly [number, number])[], col: string, hi: string) => {
    pts.forEach((p, k) => {
      const q = pts[k + 1];
      if (!q) return;
      seg(c, p[0], p[1], q[0], q[1], 2.5, INK);
    });
    pts.forEach((p, k) => {
      const q = pts[k + 1];
      if (!q) return;
      seg(c, p[0], p[1], q[0], q[1], 1.5, col);
      seg(c, p[0] - H, p[1] - H, q[0] - H, q[1] - H, H, hi);
    });
  };
  cable([[346, y0 + 16], [347, sy - 4], [351, sy + 3], [352, sy + 12], [356, sy + 18], [361, sy + 20]], '#c8372b', '#ff7a5a');
  cable([[352, y0 + 17], [353, sy - 2], [356, sy + 6], [357, sy + 10], [361, sy + 12]], GOLD, GOLD_L);
  // stage rims
  R(c, BL + 1.5, sy, VW - BL - 1.5, 1, '#5a3c16');
  R(c, BL + 2, sy + 1, VW - BL - 2, H, '#fff3c0');
  R(c, BL + 1.5, sy + sh - 1.5, VW - BL - 1.5, 1.5, '#4a3214');
  // leg hinge on the stage's corner
  R(c, BL - 1, sy + 7, 7, 7, INK);
  R(c, BL - 0.5, sy + 7.5, 6, 6, GOLD);
  R(c, BL - 0.5, sy + 7.5, 6, 1, GOLD_L);
  R(c, BL + 1.5, sy + 9.5, 2.5, 2.5, '#5a3c16');
  R(c, BL + 2, sy + 10, 1.5, 1.5, GOLD_L);

  // underside and engine bell
  const uy = sy + sh; // 476.5
  poly(c, [[BL + 6, uy], [VW, uy], [VW, uy + 6], [BL + 12, uy + 6]], MECH_K);
  poly(c, [[BL + 7.5, uy], [VW, uy], [VW, uy + 5], [BL + 13, uy + 5]], MECH_D);
  for (let x = BL + 14; x < VW; x += 8) R(c, x, uy + 1, 1, 4, '#4a4f5a');
  poly(c, [[321, uy + 6], [347, uy + 6], [351, uy + 17], [317, uy + 17]], MECH_K);
  poly(c, [[322, uy + 6], [346, uy + 6], [349.5, uy + 16.5], [318.5, uy + 16.5]], '#4a4f5a');
  poly(c, [[324, uy + 6], [329, uy + 6], [327, uy + 16.5], [320.5, uy + 16.5]], MECH);
  R(c, 319, uy + 10, 30, H, MECH_K);
  R(c, 318, uy + 13.5, 32, H, MECH_K);

  // the leg: white upper strut, grey knee, gold shin, wide footpad just below the ground line
  const knee: [number, number] = [268.5, uy + 12];
  const pad: [number, number] = [258, GROUND + 6];
  // two gold braces from the stage's underside to the knee
  seg(c, BL + 10, uy + 1.5, knee[0] + 2, knee[1] - 1, 3.5, INK);
  seg(c, BL + 22, uy + 4.5, knee[0] + 3, knee[1] + 1.5, 3, INK);
  seg(c, BL + 10, uy + 1.5, knee[0] + 2, knee[1] - 1, 2.5, GOLD);
  seg(c, BL + 10, uy + 1, knee[0] + 2, knee[1] - 1.5, 1, GOLD_L);
  seg(c, BL + 22, uy + 4.5, knee[0] + 3, knee[1] + 1.5, 2, GOLD_D);
  seg(c, BL + 22, uy + 4, knee[0] + 3, knee[1] + 1, H, GOLD);
  seg(c, BL + 1.5, sy + 12, knee[0], knee[1], 5, INK);
  seg(c, BL + 1.5, sy + 12, knee[0], knee[1], 4, WHITE);
  seg(c, BL + 2.5, sy + 12.5, knee[0] + 1, knee[1] + 0.5, 1.5, W3);
  seg(c, BL + 0.5, sy + 11.5, knee[0] - 1, knee[1] - 0.5, 1, '#ffffff');
  seg(c, knee[0], knee[1], pad[0] + 1, pad[1], 5, INK);
  seg(c, knee[0], knee[1], pad[0] + 1, pad[1], 4, GOLD);
  seg(c, knee[0] - 1, knee[1], pad[0], pad[1], 1.5, GOLD_L);
  seg(c, knee[0] + 1.5, knee[1], pad[0] + 2.5, pad[1], 1, GOLD_D);
  R(c, knee[0] - 3.5, knee[1] - 3.5, 7, 7, INK);
  R(c, knee[0] - 3, knee[1] - 3, 6, 6, MECH_L);
  R(c, knee[0] - 3, knee[1] - 3, 6, 1.5, '#c4c8cf');
  R(c, knee[0] - 3, knee[1] + 1.5, 6, 1.5, MECH);
  R(c, pad[0] - 12, pad[1], 26, 4, INK);
  R(c, pad[0] - 11.5, pad[1] + H, 25, 3, GOLD);
  R(c, pad[0] - 11.5, pad[1] + H, 25, 1, GOLD_L);
  R(c, pad[0] - 11.5, pad[1] + 2.5, 25, 1, GOLD_D);

  // ladder from the stage to the dust, and the centre probe's pad
  const lx = BL + 40; // 329
  const lw = 10;
  const ltop = y0 + 17;
  const lbot = GROUND - 12;
  R(c, lx + 1, sy + 3, lw - 2, lbot - sy - 16, '#e9ecec');
  R(c, lx + lw / 2 - 1, uy + 17, 2, GROUND + 3 - uy - 17, INK);
  R(c, lx + lw / 2 - 0.5, uy + 17, 1, GROUND + 3 - uy - 17, GOLD);
  R(c, lx - 2.5, GROUND + 3, lw + 5, 3.5, INK);
  R(c, lx - 2, GROUND + 3.5, lw + 4, 2.5, GOLD);
  R(c, lx - 2, GROUND + 3.5, lw + 4, 1, GOLD_L);
  for (let y = ltop + 3; y < lbot - 1; y += 3.5) {
    R(c, lx, y - H, lw, 2, INK);
    R(c, lx, y, lw, 1, y < uy ? '#c9892f' : '#a67628');
    R(c, lx, y, lw, H, y < uy ? '#f0b85a' : '#c9892f');
  }
  for (const x of [lx - 1, lx + lw - 1]) {
    R(c, x - H, ltop, 2.5, lbot - ltop, INK);
    R(c, x, ltop, 1.5, lbot - ltop, '#b07a30');
    R(c, x, ltop, H, lbot - ltop, '#e6b655');
  }
};

/** The grey riser that links each drum's socket to the next drum down, with its elbows and flanges, and the orange feed line sagging beside it. */
const pipes = (c: Ctx) => {
  const sx = PX + OW + 2;
  const px = sx + 11; // pipe's left edge: 356
  for (let i = 0; i < RACK.holes; i++) {
    const y0 = cellTop(i);
    const ya = y0 + 33; // socket stub
    const yb = y0 + RACK.pitch + (i < RACK.holes - 1 ? 9.5 : 6); // down into the next drum's vent box, or the neck
    // elbow out of the socket
    R(c, sx + 8.5, ya, 4, 4, INK);
    R(c, sx + 8.5, ya + H, 4, 3, MECH_L);
    R(c, sx + 8.5, ya + H, 4, 1, '#d0d4da');
    R(c, sx + 8.5, ya + 2.5, 4, 1, MECH);
    // the riser
    R(c, px, ya, 4, yb - ya, INK);
    R(c, px + H, ya + H, 3.5, yb - ya - H, MECH_L);
    R(c, px + H, ya + H, 1, yb - ya - H, '#d0d4da');
    R(c, px + 2.5, ya + H, 1.5, yb - ya - H, MECH);
    R(c, px + H, ya + H, 1.5, 1, '#e9ecec');
    // flanges: under the elbow, either side of the collar, at the foot
    for (const fy of [ya + 5, y0 + RACK.pitch - 4.5, y0 + RACK.pitch + 3, yb - 2]) {
      R(c, px - H, fy, 4.5, 2, INK);
      R(c, px, fy + H, 4, 1, MECH_D);
      R(c, px, fy + H, 1.5, H, MECH_L);
    }
    // orange feed line: from the socket, sagging through the collar to the next drum
    const ax = sx + 6;
    const ay = y0 + 37.5;
    const bx = sx + 7.5;
    const by = y0 + RACK.pitch + 8.5;
    for (let pass = 0; pass < 2; pass++)
      for (let k = 0; k <= 40; k++) {
        const u = k / 40;
        const x = ax + (bx - ax) * u - Math.sin(u * Math.PI) * 4.5;
        const y = ay + (by - ay) * u;
        if (pass === 0) R(c, x - H, y - H, 2, 2, '#4a1c10');
        else R(c, x, y, 1, 1, u > 0.3 && u < 0.6 ? OR_L : OR);
      }
  }
};

/** The whole tower, baked into the back layer. */
export const paintTower = (c: Ctx) => {
  stage(c);
  for (let i = 0; i < RACK.holes; i++) drum(c, i);
  for (let i = 1; i <= RACK.holes; i++) collar(c, cellTop(i), i);
  pipes(c);
  roof(c);
};

/* ---------- hatch doors ---------- */

const doorFace = (c: Ctx, cx: number, cy: number, rx: number, ry: number) => {
  disc(c, cx, cy, rx, ry, INK);
  blob(c, cx, cy, rx - H, ry - H, (nx, ny) => {
    const l = -nx * 0.62 - ny * 0.78;
    return l > 0.5 ? '#f6b45a' : l < -0.45 ? '#a8581e' : '#e08a2e';
  });
  disc(c, cx, cy, rx - 3, ry - 3, '#5a2414');
  blob(c, cx, cy, rx - 3.5, ry - 3.5, (nx, ny) => {
    const l = -nx * 0.62 - ny * 0.78;
    const r = Math.hypot(nx, ny);
    if (Math.abs(r - 0.82) < 0.035) return l > 0 ? RUST_D : '#c4683c';
    return l > 0.6 ? RUST_L : l < -0.5 ? RUST_D : RUST;
  });
};

let shut: Sprite | undefined;
let tag: Sprite | undefined;
let ajar: Sprite | undefined;
let warm: Sprite | undefined;
let halo: Sprite | undefined;
let dishTile: Sprite | undefined;

const shutDoor = (): Sprite =>
  (shut ??= bake(OW, OH, (c) => {
    const cx = RX;
    const cy = RY;
    doorFace(c, cx, cy, RX, RY);
    // bolts round the rim
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2 + 0.26;
      const x = cx + Math.cos(a) * (RX - 2) - H;
      const y = cy + Math.sin(a) * (RY - 2) - H;
      R(c, x, y, 1, 1, '#7a3a14');
      R(c, x, y, H, H, '#ffe0a0');
    }
    // the little lit window of the reference's door
    R(c, cx - 3, cy - 13.5, 6, 6.5, '#4a1c10');
    R(c, cx - 2.5, cy - 13, 5, 5.5, '#ffb05a');
    R(c, cx - 2, cy - 12.5, 4, 4.5, LAMP);
    R(c, cx - 1.5, cy - 12, 1.5, 2, '#ffffff');
    // latch bar on the right, hinge straps on the left
    R(c, cx + 13, cy - 4, 3, 9, '#4a1c10');
    R(c, cx + 13.5, cy - 3.5, 2, 8, MECH_L);
    R(c, cx + 13.5, cy - 3.5, 2, 1, '#e9ecec');
    for (const y of [cy - 9, cy + 6]) {
      R(c, 0, y, 8, 3.5, INK);
      R(c, 0, y + H, 7.5, 2.5, MECH_L);
      R(c, 0, y + 2, 7.5, 1, MECH);
      R(c, 5.5, y + 1, 1, 1, MECH_D);
    }
  }));

/** The cancelled label: a paper slip across the shut hatch with the red postmark of the lunar post, 2150. */
const postmark = (): Sprite =>
  (tag ??= bake(34, 17, (c) => {
    const RED = '#c8371b';
    R(c, 1, 0, 32, 17, '#3a1a10');
    R(c, 0, 1, 34, 15, '#3a1a10');
    R(c, 1, 1, 32, 15, '#f6ecd4');
    R(c, 1, 14, 32, 2, '#e2d3b0');
    R(c, 1, 1, 32, H, '#fffaf0');
    // round date stamp with a crescent moon
    disc(c, 9, 8.5, 6.5, 6.5, RED);
    disc(c, 9, 8.5, 5.5, 5.5, '#f6ecd4');
    disc(c, 9, 8.5, 3.5, 3.5, RED);
    disc(c, 10.5, 7.5, 3, 3, '#f6ecd4');
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      R(c, 9 + Math.cos(a) * 4.7 - 0.25, 8.5 + Math.sin(a) * 4.7 - 0.25, H, H, RED);
    }
    // wavy cancel lines and the year
    for (let k = 0; k < 2; k++) for (let x = 0; x < 15; x += H) R(c, 17 + x, 3 + k * 2.5 + (Math.floor(x / 2) % 2 ? 0 : H), H, 1, RED);
    text(c, '2150', 17, 9, RED, 1);
  }));

/** The open door, swung out on its hinges to the left of the hatch: seen edge-on, a narrow oval. */
const openDoor = (): Sprite =>
  (ajar ??= bake(15, OH, (c) => {
    const cx = 7.5;
    const cy = RY;
    disc(c, cx, cy, 7.5, RY - 1.5, INK);
    blob(c, cx, cy, 7, RY - 2, (nx, ny) => (nx < -0.45 ? (ny < 0 ? '#f6b45a' : '#e08a2e') : ny > 0.75 ? '#a8581e' : '#e08a2e'));
    disc(c, cx + 1.5, cy, 5.5, RY - 4, '#5a2414');
    blob(c, cx + 1.5, cy, 5, RY - 4.5, (nx, ny) => (Math.abs(Math.hypot(nx, ny) - 0.78) < 0.06 ? RUST_D : ny < -0.5 ? RUST_L : ny > 0.6 ? RUST_D : RUST));
    R(c, cx - 0.5, cy - 10.5, 4, 6.5, '#4a1c10');
    R(c, cx, cy - 10, 3, 5.5, '#ffb05a');
    R(c, cx + 0.5, cy - 9.5, 2, 4.5, LAMP);
    R(c, cx + 0.5, cy - 9.5, 1, 1.5, '#ffffff');
    R(c, cx - 1, cy + 9, H, H, '#ffe0a0');
    R(c, cx + 4, cy + 9, H, H, '#ffe0a0');
    R(c, cx - 1, cy + 2, H, H, '#ffe0a0');
    R(c, cx + 4, cy + 2, H, H, '#ffe0a0');
  }));

const lampGlow = (): Sprite => (warm ??= bake(10, 10, (c) => glow(c, 5, 5, 2, 5, '#ffd76a', '#8a5a1e')));
const redHalo = (): Sprite => (halo ??= bake(18, 18, (c) => glow(c, 9, 9, 4, 9, '#b0281a', '#5a140e')));

const ease = (k: number) => 1 - (1 - k) * (1 - k);

/** One hatch over its opening: open, with the lamp alive inside and the door swung out; or shut and postmarked. */
export const paintHatch = (c: Ctx, i: number, open: boolean, since: number, t: number) => {
  const y = holeTop(i);
  const cy = y + RY;
  const k = Math.max(0, Math.min(1, since / 0.2));
  const lampOn = () => {
    c.globalAlpha = 0.35 + 0.25 * Math.sin(t * 3.1 + i * 1.7) + (hash(Math.floor(t * 9), i) > 0.9 ? 0.2 : 0);
    put(c, lampGlow(), CX + 0.5, cy - 12);
    c.globalAlpha = 1;
    R(c, CX + 5, cy - 7, 1.5, 1.5, '#fff6d2');
  };
  if (open) {
    lampOn();
    if (k < 1) {
      // the door swings back out: the cover narrows towards its hinge
      const w = OW * (1 - ease(k));
      if (w > 8) c.drawImage(shutDoor().cv, PX, y, Math.round(w * 2) / 2, OH);
    }
    if (k > 0.5) put(c, openDoor(), PX - 14.5, y);
    R(c, PX + OW + 2.5, cy - 2.5, 3, 1.5, '#9cf08a'); // status lamp: receiving
    R(c, PX + OW + 2.5, cy + 0.5, 3, 1.5, '#7b808a');
    return;
  }
  if (k < 0.6) {
    lampOn();
    const w = OW * ease(k / 0.6);
    if (k < 0.25) put(c, openDoor(), PX - 14.5, y);
    if (w > 2) c.drawImage(shutDoor().cv, PX, y, Math.round(w * 2) / 2, OH);
  } else {
    put(c, shutDoor(), PX, y);
    // the postmark comes down hard: big, then settled
    const p = (k - 0.6) / 0.4;
    const s = p < 1 ? 1.5 - 0.5 * ease(p) : 1;
    const tg = postmark();
    c.drawImage(tg.cv, Math.round((CX - (tg.w * s) / 2) * 2) / 2, Math.round((cy + 4 - (tg.h * s) / 2) * 2) / 2, tg.w * s, tg.h * s);
  }
  R(c, PX + OW + 2.5, cy - 2.5, 3, 1.5, '#7b808a');
  R(c, PX + OW + 2.5, cy + 0.5, 3, 1.5, '#ff5a3a'); // status lamp: full
};

/** The tower's own lights: roof beacons, the neck lamp, a pulse running down the collars. */
export const paintTowerLights = (c: Ctx, t: number) => {
  const h = redHalo();
  BEACONS.forEach((x, n) => {
    const a = Math.max(0, Math.sin(t * 2.4 + n * Math.PI));
    c.globalAlpha = a * 0.9;
    put(c, h, x - 9, 151);
    c.globalAlpha = 1;
    if (a > 0.5) R(c, x - 2, 159.5, 3.5, 1.5, '#ffd0b0');
  });
  c.globalAlpha = 0.45 + 0.35 * Math.sin(t * 1.3);
  put(c, h, 288, cellTop(RACK.holes) + 5);
  c.globalAlpha = 1;
  const run = Math.floor(t * 3) % (RACK.holes + 3);
  if (run >= 1 && run <= RACK.holes) {
    R(c, CX0 + 13.5, cellTop(run) - 1, 14, 1, '#fff6d2');
    R(c, CX0 - 2.5, cellTop(run) - 1.5, 2, 2, '#ffd0b0');
  }
};

/** The dish tracks a relay: it slews a unit either way and nods, a pixel at a time. */
export const paintDish = (c: Ctx, t: number) => {
  const d = (dishTile ??= bake(64, 44, bowl));
  const dx = Math.round(Math.sin(t * 0.21) * 2) / 2;
  const dy = Math.round((Math.sin(t * 0.21 + 1.2) * 0.75 + (Math.sin(t * 1.7) > 0.96 ? 0.5 : 0)) * 2) / 2;
  put(c, d, DISH.x - 32 + dx, DISH.y - 28 + dy);
};
