// Beat City, the present day: the yard at night, everything that never moves. Painted in code to match
// refs/locked/scene_beat.png: a slice of night sky, a brick wall with one great abstract mural, a ladder, a fire
// escape and cables, the half-pipe at the top left, the giant record the table stands on, the pavement at its sides,
// the funnel to the drain, a street lamp, a cassette and a record in each bottom corner. Baked once; the table's
// furniture (bumpers, instruments, boards) is painted over it from the rules' own numbers.
import { R, hash } from '../art/base';
import type { Ctx } from '../art/base';
import { BOARDS, DRAIN, PIPE } from '../../game/rescue';
import { VH, VW } from './types';
import { H, blob, disc, poly, seg } from './moonKit';
import { CHROME, CREAM, INK, NEON, PAVE, WALL, bricks, cassette, mix, picture, ringPx, smallRecord } from './beatKit';

/** the half-pipe: a quarter pipe of radius `r`; the top of a swing is `top` radians up its curve, the other end `flat` along its ledge */
export const RIDE = { r: 100, top: 0.82, flat: 34 };
/** the middle of the pipe's curve: placed so that at the top of a swing the pigeon's hand is exactly where the rules drop the sleeve (PIPE) */
export const pipeMid = (): { x: number; y: number } => ({ x: PIPE.x - 8 + RIDE.r * Math.sin(RIDE.top), y: PIPE.y + 19 - RIDE.r * Math.cos(RIDE.top) });
/** where the skateboard is on the pipe: u = 1 at the top of a swing, 0 at the foot of the curve, -1 at the far end of the ledge; `tilt` is the slope under it */
export const rideAt = (u: number): { x: number; y: number; tilt: number } => {
  const o = pipeMid();
  if (u < 0) return { x: o.x - u * RIDE.flat, y: o.y + RIDE.r, tilt: 0 };
  const a = RIDE.top * u;
  return { x: o.x - RIDE.r * Math.sin(a), y: o.y + RIDE.r * Math.cos(a), tilt: a };
};

/** where the sky ends and the wall begins, and where the wall meets the yard */
export const WALL_TOP = 70;
export const WALL_FOOT = 172;
/** the giant record the table stands on */
export const DISC = { x: 180, y: 404, rx: 164, ry: 148 };
/** THE KERB round the table: a strip of paving down each side (this wide), its inner edge a pale line that runs on down the funnel to the drain */
export const KERB = { w: 12, left: 237, right: 216, foot: 500 };
/** the two street lamps (their lanterns), the neon sign on the wall, the row of lamps at the foot */
export const LAMPS = [{ x: 14, y: 540 }, { x: 346, y: 540 }];
export const SIGN = { x: 12, y: 84, w: 50, h: 22 };
export const BEAT_BAR = { x: 134, y: 631, pitch: 13, lamps: 8 };

const SKY = ['#18265c', '#1d2f6e', '#23397f', '#29438f'];
const YARD = '#1f2233';
const VINYL = { rim: '#15161f', in: '#0d0e16', groove: '#20222f', sheen: '#2a2e48' };
const RAMP = { k: '#232a3d', d: '#38425a', m: '#48546f', l: '#6a7694', h: '#9ba8c4' };
/** one flat darker tone over what no lamp reaches (never a gradient) */
const GLOOM = 'rgba(8,8,16,0.34)';

/** the mural: bold abstract shapes, no figures and no words, sunk a little into the brick so the sleeve reads over it */
const mural = (c: Ctx) => {
  const m = (col: string) => mix(col, WALL.m, 0.2);
  const ground = m('#1d2f78');
  // the ground of it: a ragged splash
  poly(c, [[196, 92], [214, 80], [246, 84], [270, 76], [306, 82], [340, 78], [354, 96], [350, 128], [356, 150], [330, 160], [296, 154], [262, 162], [228, 156], [204, 160], [190, 138], [198, 116]], ground);
  for (let k = 0; k < 9; k++) R(c, 200 + hash(k, 71) * 150, 158 + hash(k, 72) * 4, 2, 4 + hash(k, 73) * 9, ground);
  // a great magenta hook, a teal ring, a yellow bolt, orange wedges
  ringPx(c, 256, 122, 28, 19, m(NEON.mag));
  R(c, 228, 122, 56, 40, ground);
  R(c, 275, 96, 9, 44, m(NEON.mag));
  R(c, 262, 132, 22, 9, m(NEON.mag));
  ringPx(c, 322, 128, 24, 15, m('#18a8b8'));
  poly(c, [[322, 104], [348, 104], [348, 128], [322, 128]], ground);
  disc(c, 322, 128, 7, 7, m(NEON.orange));
  disc(c, 322, 128, 2.5, 2.5, ground);
  poly(c, [[204, 104], [226, 96], [220, 114], [236, 112], [210, 140], [216, 120], [202, 122]], m(NEON.yel));
  poly(c, [[236, 88], [262, 84], [250, 100]], m('#18a8b8'));
  poly(c, [[296, 86], [318, 82], [310, 100], [298, 98]], m(NEON.yel));
  poly(c, [[334, 138], [352, 132], [348, 154], [336, 152]], m(NEON.mag));
  poly(c, [[232, 142], [254, 146], [240, 158]], m(NEON.orange));
  poly(c, [[286, 144], [306, 140], [300, 156]], m('#18a8b8'));
  R(c, 210, 150, 16, 5, m(NEON.mag));
  // drips
  R(c, 279, 150, 2, 14, m(NEON.mag));
  R(c, 246, 150, 2, 9, m(NEON.orange));
  R(c, 326, 150, 2, 11, m('#18a8b8'));
  R(c, 214, 150, 2, 7, m(NEON.yel));
  // the courses of the brick show through the paint
  for (let y = WALL_TOP + 3.5; y < WALL_FOOT; y += 4) R(c, 188, y, 170, H, 'rgba(10,10,18,0.4)');
  for (let j = 0; j * 4 + WALL_TOP < WALL_FOOT; j++) for (let x = 188 + (j % 2 ? 4 : 0); x < 358; x += 8) R(c, x + 7.5, WALL_TOP + j * 4, H, 3.5, 'rgba(10,10,18,0.28)');
};

const lampPost = (c: Ctx, x: number, y: number) => {
  // its warm pool on the paving: two flat tones, one inside the other (never a checker)
  disc(c, x, y + 4, 40, 34, 'rgba(255,176,84,0.1)');
  disc(c, x, y + 2, 25, 21, 'rgba(255,190,104,0.13)');
  // the post, the bracket, the lantern with its warm glass
  R(c, x - 2, y + 12, 4, VH - y - 12, INK);
  R(c, x - 1.5, y + 12, 3, VH - y - 12, '#1e2130');
  R(c, x - 1.5, y + 12, 1, VH - y - 12, '#343a52');
  R(c, x - 4, y + 36, 8, 3, INK);
  R(c, x - 3.5, y + 36.5, 7, 2, '#343a52');
  R(c, x - 7.5, y - 11, 15, 3.5, INK);
  R(c, x - 7, y - 10.5, 14, 2.5, '#2a2f44');
  R(c, x - 3, y - 14, 6, 3.5, INK);
  R(c, x - 2.5, y - 13.5, 5, 3, '#2a2f44');
  R(c, x - 6.5, y - 7.5, 13, 18, INK);
  R(c, x - 6, y - 7, 12, 17, '#ffb648');
  R(c, x - 4, y - 5, 8, 12, '#ffd98a');
  R(c, x - 2, y - 3, 4, 7, '#fff6d8');
  R(c, x - 0.5, y - 7, 1, 17, '#7a5220');
  R(c, x - 5, y + 10, 10, 3, INK);
  R(c, x - 4.5, y + 10, 9, 2, '#2a2f44');
};

/** the quarter pipe at the top left: its body, the pale riding surface along the curve, the coping at its lip, the ledge at its foot */
const halfPipe = (c: Ctx) => {
  const o = pipeMid();
  const foot = o.y + RIDE.r;
  const end = o.x + RIDE.flat + 16;
  const lip = 1.45;
  const at = (a: number, r: number): [number, number] => [o.x - r * Math.sin(a), o.y + r * Math.cos(a)];
  const body: [number, number][] = [[0, at(lip, RIDE.r)[1]]];
  for (let a = lip; a > 0; a -= 0.04) body.push(at(a, RIDE.r));
  body.push([o.x, foot], [end, foot], [end, foot + 8], [0, foot + 8]);
  // its shadow on the yard, then the body
  R(c, 0, foot + 8, end + 3, 5, 'rgba(8,8,16,0.45)');
  poly(c, body.map(([x, y]): [number, number] => [x + 0.5, y - 0.75]), INK);
  R(c, 0, foot + 8, end + 0.5, 1, INK);
  R(c, end, foot - 0.5, 1, 9, INK);
  poly(c, body, RAMP.d);
  // panels of the side wall: a lighter tone toward the curve, seams, bolts
  for (let a = lip; a > 0.02; a -= 0.02) {
    const [x, y] = at(a, RIDE.r);
    R(c, x - 9, y, 9, 2.5, RAMP.m);
  }
  const top = (x: number): number => (x <= o.x - RIDE.r * Math.sin(lip) ? at(lip, RIDE.r)[1] + 5 : o.y + Math.sqrt(Math.max(0, RIDE.r * RIDE.r - (o.x - x) * (o.x - x))) + 3);
  for (let x = 14; x < o.x - 20; x += 26) R(c, x, top(x), 1, foot - top(x) + 2, RAMP.k);
  for (let x = 14; x < o.x - 20; x += 26) for (let y = foot - 4; y > top(x + 3) + 5; y -= 22) R(c, x + 3, y, 1.5, 1.5, RAMP.l);
  R(c, 0, foot + 2, end, 6, RAMP.k);
  R(c, 0, foot + 2, end, 1, RAMP.d);
  // the riding surface: a pale band along the curve and the ledge
  for (let a = lip; a > 0; a -= 0.008) {
    const [x, y] = at(a, RIDE.r);
    R(c, x - 1, y - 1, 3.5, 3.5, RAMP.l);
  }
  for (let a = lip; a > 0; a -= 0.008) {
    const [x, y] = at(a, RIDE.r - 1);
    R(c, x, y, 1.5, 1.5, RAMP.h);
  }
  R(c, o.x, foot - 1, end - o.x, 3, RAMP.l);
  R(c, o.x, foot - 1, end - o.x, 1, RAMP.h);
  // the deck at the top, and the steel coping on its lip
  const [lx, ly] = at(lip, RIDE.r);
  R(c, 0, ly - 1.5, lx + 2, 6, INK);
  R(c, 0, ly - 1, lx + 1, 5, RAMP.m);
  R(c, 0, ly - 1, lx + 1, 1.5, RAMP.h);
  disc(c, lx + 1, ly, 3, 3, INK);
  disc(c, lx + 1, ly, 2.5, 2.5, CHROME.m);
  R(c, lx - 0.5, ly - 1.5, 2, 1, CHROME.h);
  // stickers on its side: a star, a pair of notes, and a small record in a frame (pictures, never letters)
  picture(c, 'star', 28, foot - 35, 1.5, mix(NEON.mag, RAMP.d, 0.4));
  picture(c, 'note', 42, foot - 31, 1.5, mix(NEON.cyan, RAMP.d, 0.45));
  R(c, 3, foot - 16, 9, 11, mix(NEON.yel, RAMP.d, 0.5));
  R(c, 4, foot - 15, 7, 9, RAMP.d);
  picture(c, 'record', 4, foot - 14, 1, mix(NEON.yel, RAMP.d, 0.3));
};

/** The whole yard, 360 x 640. */
export const paintYard = (c: Ctx) => {
  // the sky, with the moon low enough to show under the slip of paper
  SKY.forEach((col, i) => R(c, 0, (i * WALL_TOP) / SKY.length, VW, WALL_TOP / SKY.length + 1, col));
  for (let i = 0; i < 26; i++) R(c, hash(i, 51) * VW, hash(i, 52) * (WALL_TOP - 4), hash(i, 53) > 0.7 ? 1 : H, hash(i, 53) > 0.7 ? 1 : H, '#c8d8f0');
  disc(c, 318, 60, 6, 6, '#cfe3ee');
  disc(c, 316.5, 58.5, 4, 4, '#e8f4f8');
  R(c, 319, 61, 2, 1.5, '#a9c4d4');
  R(c, 315, 62.5, 1.5, 1, '#a9c4d4');

  // the wall, its coping, and the gloom at its top and its two ends
  bricks(c, 0, WALL_TOP, VW, WALL_FOOT - WALL_TOP, WALL);
  mural(c);
  R(c, 0, WALL_TOP, VW, 22, GLOOM);
  R(c, 0, WALL_TOP + 22, 8, WALL_FOOT - WALL_TOP - 22, GLOOM);
  R(c, 168, WALL_TOP + 22, 20, WALL_FOOT - WALL_TOP - 22, GLOOM);
  // (the light of the table reaches the foot of the wall: one paler course band behind the boombox, dithered at its ends)
  R(c, 176, WALL_FOOT - 14, 76, 14, 'rgba(120,150,220,0.08)');
  R(c, 186, WALL_FOOT - 8, 56, 8, 'rgba(120,150,220,0.12)');
  R(c, 0, WALL_TOP - 3.5, VW, 4.5, INK);
  R(c, 0, WALL_TOP - 3, VW, 3, WALL.h);
  R(c, 0, WALL_TOP - 3, VW, 1, '#5a5f7c');

  // the fire escape: a landing, its rail and bars, and a dark window behind it with one lit pane
  R(c, 82, 86, 40, 30, INK);
  R(c, 83, 87, 38, 28, '#0f1019');
  R(c, 85, 89, 16, 12, '#1a1630');
  R(c, 103, 89, 16, 12, '#3a2a5a');
  R(c, 103, 89, 16, 2, '#6a4a9a');
  R(c, 85, 103, 34, 11, '#141522');
  R(c, 101.5, 87, 1, 28, INK);
  R(c, 66, 124, 78, 5, INK);
  R(c, 66.5, 124.5, 77, 2, '#343850');
  R(c, 66, 102, 78, 2.5, INK);
  R(c, 66, 102, 78, 1, '#2c3046');
  for (let x = 68; x < 144; x += 6) R(c, x, 104, 1.5, 20, INK);
  R(c, 66, 129, 2, 12, INK);
  R(c, 140, 129, 2, 12, INK);
  seg(c, 68, 140, 82, 129, 1.5, INK);
  seg(c, 140, 140, 126, 129, 1.5, INK);
  // the ladder, up over the top of the wall
  for (const x of [144, 163]) {
    R(c, x - H, 50, 4, WALL_FOOT - 50, INK);
    R(c, x, 50, 3, WALL_FOOT - 50, '#161722');
    R(c, x, 50, 1, WALL_FOOT - 50, '#2c3046');
  }
  for (let y = 58; y < WALL_FOOT - 4; y += 9) {
    R(c, 146, y - H, 18, 3, INK);
    R(c, 146, y, 18, 1, '#2c3046');
  }
  // the cables, sagging from end to end
  const cable = (x0: number, y0: number, x1: number, y1: number, sag: number) => {
    for (let x = x0; x <= x1; x += H) {
      const k = (x - x0) / (x1 - x0);
      R(c, x, y0 + (y1 - y0) * k + sag * 4 * k * (1 - k), 1, 1.5, INK);
    }
  };
  cable(0, 82, 144, 74, 12);
  cable(0, 90, 144, 80, 9);
  cable(166, 74, VW, 88, 14);
  cable(166, 80, VW, 76, 18);

  // the neon sign's dark box (its tubes are lit by the table's beat)
  R(c, SIGN.x - 1.5, SIGN.y - 1.5, SIGN.w + 3, SIGN.h + 3, INK);
  R(c, SIGN.x - 1, SIGN.y - 1, SIGN.w + 2, SIGN.h + 2, '#2a2f44');
  R(c, SIGN.x, SIGN.y, SIGN.w, SIGN.h, '#0d0d16');
  R(c, SIGN.x + 6, SIGN.y - 8, 1.5, 7, INK);
  R(c, SIGN.x + SIGN.w - 8, SIGN.y - 8, 1.5, 7, INK);

  // the foot of the wall, and the yard
  R(c, 0, WALL_FOOT, VW, 4.5, INK);
  R(c, 0, WALL_FOOT, VW, 3.5, '#3a3e54');
  R(c, 0, WALL_FOOT, VW, 1, '#5a5f7c');
  R(c, 0, WALL_FOOT + 4.5, VW, VH - WALL_FOOT - 4.5, YARD);
  for (let i = 0; i < 260; i++) R(c, hash(i, 11) * VW, WALL_FOOT + 6 + hash(i, 12) * (VH - WALL_FOOT - 8), 1.5, 1, hash(i, 13) > 0.5 ? '#2e3348' : '#1a1d2a');

  // THE KERB: the table is the dark floor of the yard, and a strip of paving runs down each side of it, one flat
  // tone darker than its own edge. That edge is a pale line, and it runs on down the funnel to the drain (below).
  const kerb = (x: number, y: number, s: number) => {
    const h = KERB.foot - y;
    R(c, x, y, KERB.w, h, PAVE.k);
    for (let j = 0; j * 22 < h; j++) {
      const k = hash(j + Math.round(x), 31);
      R(c, x + H, y + j * 22 + 1, KERB.w - 1, Math.min(21, h - j * 22 - 1), k < 0.3 ? '#2b3046' : PAVE.d);
    }
    const edge = s > 0 ? x + KERB.w - 3 : x;
    R(c, edge - (s > 0 ? 0 : 1), y - 1, 4, h + 1, INK);
    R(c, edge, y, 3, h, PAVE.h);
    R(c, edge + (s > 0 ? 0 : 2), y, 1, h, '#a9b2d0');
    R(c, x, y - 1, KERB.w, 1, INK);
    R(c, x, y, KERB.w, 2, PAVE.h);
  };
  kerb(0, KERB.left, 1);
  kerb(VW - KERB.w, KERB.right, -1);

  // THE GIANT RECORD the table stands on: a paler rim with its grooves, a darker middle, two sheens of light
  const d = DISC;
  const sy = d.ry / d.rx;
  ringPx(c, d.x, d.y, d.rx + 1.5, 0, INK, sy);
  ringPx(c, d.x, d.y, d.rx, 0, VINYL.rim, sy);
  for (const k of [0.97, 0.93, 0.89, 0.85, 0.81, 0.77]) ringPx(c, d.x, d.y, d.rx * k, d.rx * k - 0.75, VINYL.groove, sy);
  ringPx(c, d.x, d.y, d.rx * 0.72 + 1, 0, INK, sy);
  ringPx(c, d.x, d.y, d.rx * 0.72, 0, VINYL.in, sy);
  for (const k of [0.62, 0.5, 0.36]) ringPx(c, d.x, d.y, d.rx * k, d.rx * k - 0.5, '#181a28', sy);
  // (the sheens: where the lamps of the street catch the grooves, up at the left and down at the right)
  blob(c, d.x, d.y, d.rx, d.ry, (nx, ny) => {
    const r = Math.hypot(nx, ny);
    if (r < 0.74 || r > 0.985) return null;
    const a = Math.atan2(ny, nx);
    const off = Math.min(Math.abs(a + 2.3), Math.abs(a - 0.84));
    if (off > 0.2) return null;
    const band = Math.floor(r * 46) % 2 === 0;
    if (off > 0.12) return band ? VINYL.groove : null;
    return band ? VINYL.sheen : null;
  });
  // (a pool of light at the middle of the table, where the bumpers stand: one flat step)
  disc(c, d.x, d.y - 14, 104, 80, '#151725');
  for (const k of [0.5, 0.36]) ringPx(c, d.x, d.y, d.rx * k, d.rx * k - 0.5, '#1d2032', sy);

  halfPipe(c);

  // the apron under the boards, the two corner blocks that funnel to the drain
  const hl = BOARDS[0] ?? { hx: 48, hy: 538, tx: 160, ty: 590 };
  const hr = BOARDS[1] ?? { hx: 312, hy: 538, tx: 200, ty: 590 };
  const dx0 = DRAIN.x - 17;
  const dx1 = DRAIN.x + 17;
  poly(c, [[hl.hx - 10, 520], [hl.hx - 10, hl.hy + 19], [dx0, 613], [dx0, VH], [dx1, VH], [dx1, 613], [hr.hx + 10, hr.hy + 19], [hr.hx + 10, 520]], '#131420');
  const corner = (s: number) => {
    const X = (x: number): number => (s > 0 ? x : VW - x);
    const pts: [number, number][] = [[X(0), 500], [X(28), 500], [X(hl.hx - 10), 532], [X(hl.hx - 10), hl.hy + 19], [X(dx0), 613], [X(dx0), VH], [X(0), VH]];
    poly(c, pts, PAVE.d);
    // its top face in flags, its inner edge THE SAME PALE KERB LINE (the wall of the funnel), one dark line under it
    for (let y = 504; y < VH; y += 20) R(c, s > 0 ? 0 : VW - 26, y, 26, 1, PAVE.k);
    seg(c, X(hl.hx - 10), hl.hy + 19, X(dx0), 613, 4, INK);
    seg(c, X(hl.hx - 10) - s, hl.hy + 18, X(dx0) - s, 612, 2.5, PAVE.h);
    seg(c, X(28), 500, X(hl.hx - 10), 532, 4, INK);
    seg(c, X(28) - s, 500, X(hl.hx - 10) - s, 532, 2.5, PAVE.h);
    R(c, X(hl.hx - 10) - 2, 532, 4, hl.hy - 513, INK);
    R(c, X(hl.hx - 10) - (s > 0 ? 2.5 : 0), 532, 2.5, hl.hy - 513, PAVE.h);
    R(c, X(dx0) - 1.5, 613, 3, VH - 613, INK);
    R(c, Math.min(X(KERB.w - 3), X(29)), 498.5, 32 - KERB.w, 3.5, INK);
    R(c, Math.min(X(KERB.w - 3), X(28)), 499, 31 - KERB.w, 2.5, PAVE.h);
  };
  corner(1);
  corner(-1);
  // the drain between the boards: a dark pit under an iron grate
  R(c, dx0 + 1.5, DRAIN.y - 7, dx1 - dx0 - 3, VH - DRAIN.y + 7, '#05050a');
  R(c, dx0 + 1.5, DRAIN.y - 7, dx1 - dx0 - 3, 1.5, INK);
  for (let x = dx0 + 5; x < dx1 - 3; x += 5) R(c, x, DRAIN.y - 4, 2, 15, '#2a2f44');
  for (let x = dx0 + 5; x < dx1 - 3; x += 5) R(c, x, DRAIN.y - 4, H, 15, '#4a5270');
  R(c, dx0 + 3, DRAIN.y + 3, dx1 - dx0 - 6, 1.5, '#2a2f44');

  // the street lamps, a cassette and a record in each bottom corner
  smallRecord(c, 82, 628, 19, NEON.mag, CREAM);
  cassette(c, 24, 588, 40, 25, CREAM, [NEON.mag, '#18a8b8']);
  smallRecord(c, 318, 604, 22, NEON.orange, INK);
  smallRecord(c, 296, 626, 15, '#18a8b8', CREAM);
  cassette(c, 248, 614, 38, 23, '#c9d2e0', [NEON.orange, NEON.violet]);
  for (const l of LAMPS) lampPost(c, l.x, l.y);

  // the row of lamps at the foot: its dark bed (the lamps are lit by the table's beat)
  const b = BEAT_BAR;
  R(c, b.x - 10, b.y - 7.5, b.pitch * (b.lamps - 1) + 20, 15, INK);
  R(c, b.x - 9, b.y - 6.5, b.pitch * (b.lamps - 1) + 18, 13, '#1a1c2a');
  R(c, b.x - 9, b.y - 6.5, b.pitch * (b.lamps - 1) + 18, 1, '#343a52');
  // the gloom of the corners no lamp reaches: the top of the yard at the right, the pavement's far ends
  R(c, VW - KERB.w + 3, KERB.right + 2, KERB.w - 3, 44, GLOOM);
  R(c, 252, WALL_FOOT + 4.5, 108, 12, GLOOM);
  R(c, 0, KERB.left + 2, KERB.w - 3, 44, GLOOM);
};
