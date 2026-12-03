// The cast: courier, relay horse, living letterbox, kite, letter.
//
// The two animated bodies (courier, horse) are not painted rect by rect: each
// frame their parts (rows, capsules, discs, boxes, lines) are rasterised into
// a small grid of colour indices in local coordinates (x forward, y up from
// the feet), the grid gets an automatic one-pixel dark outline, and is then
// sent to the canvas as run-length rectangles. That keeps poses free (two-bone
// legs, swinging arms, streaming tails) while every pixel stays crisp.
import { PAL, R, canvasOf } from './base';
import type { Ctx } from './base';

/* ---------- colour indices ---------- */

const OUT = 1, CAP = 2, CAPH = 3, ROBE = 4, ROBEL = 5, ROBES = 6, GREY = 7, GREYL = 8, GREYS = 9, BEAK = 10, BEAKS = 11;
const INK = 12, WHITE = 13, BAG = 14, BAGL = 15, BAGS = 16, GOLD = 17, CREAM = 18, CREAMS = 19, RED = 20, REDL = 21;
const COAT = 22, COATL = 23, COATS = 24, COATD = 25, MANE = 26, MANEH = 27, JADE = 28, JADES = 29, WOOD = 30, WOODL = 31;
const HOOF = 32, GOLDS = 33, REDD = 34, LEGN = 35, LEGNS = 36, OCHRE = 37, ROBEH = 38, ROBED = 39, REIN = 40, COATDD = 41, CAPT = 42;
const WOODS = 43, GREYH = 44, COATH = 45, MUZ = 46, IRON = 47, TAILA = 48, TAILB = 49, EDGE = 255;

const COL: string[] = new Array<string>(256).fill('#ff00ff');
const setCols = (pairs: [number, string][]) => { for (const [k, v] of pairs) COL[k] = v; };
setCols([
  [OUT, '#17111a'], [EDGE, '#17111a'], [CAP, '#262731'], [CAPT, '#1b1b24'], [CAPH, '#41465b'],
  [ROBEL, '#3a8284'], [ROBE, '#286168'], [ROBES, '#1a444d'], [ROBED, '#112f38'], [ROBEH, '#62aaa4'],
  [GREY, '#727f97'], [GREYL, '#9aa7bd'], [GREYS, '#515c73'], [GREYH, '#c3cddc'], [TAILA, '#66728a'], [TAILB, '#48536a'],
  [BEAK, '#f6953a'], [BEAKS, '#c9651f'], [INK, '#120e16'], [WHITE, '#ffffff'],
  [BAG, '#93592f'], [BAGL, '#bd8048'], [BAGS, '#5e3519'],
  [GOLD, '#f2c14e'], [GOLDS, '#b98420'], [CREAM, '#f6ecd4'], [CREAMS, '#cdb98e'],
  [RED, '#c8371b'], [REDL, '#ea5a2e'], [REDD, '#8f2414'], [REIN, '#b5301a'],
  [COAT, '#a5622e'], [COATL, '#c07f42'], [COATH, '#d39a58'], [COATS, '#7f4722'], [COATD, '#683a1b'], [COATDD, '#4f2b14'],
  [LEGN, '#a5622e'], [LEGNS, '#8a4e24'], [MUZ, '#c98f58'], [MANE, '#2b1b18'], [MANEH, '#5a3d30'], [HOOF, '#241815'],
  [JADE, '#4f9a7a'], [JADES, '#3a7a63'], [OCHRE, '#c2933c'], [WOOD, '#6e4224'], [WOODL, '#9a673c'], [WOODS, '#472816'], [IRON, '#d9c690'],
]);
// thin dark things that must not grow an outline of their own
const NO_EDGE = new Uint8Array(256);
for (const k of [OUT, REIN, EDGE]) NO_EDGE[k] = 1;
const COAT_GROUP = new Uint8Array(256);
for (const k of [COAT, COATL, COATS, COATH]) COAT_GROUP[k] = 1;
const ROBE_GROUP = new Uint8Array(256);
for (const k of [ROBE, ROBEL, ROBES, ROBED]) ROBE_GROUP[k] = 1;
// what a material turns into where its top edge faces the dusk sky
const SUNLIT = new Uint8Array(256);
for (const [k, v] of [[CAP, CAPH], [CAPT, CAP], [ROBE, ROBEL], [ROBES, ROBE], [ROBEL, ROBEH], [GREY, GREYL], [GREYS, GREY], [GREYL, GREYH], [BAG, BAGL]] as const) SUNLIT[k] = v;

/* ---------- the raster grid ---------- */

const GW = 96, GH = 76, OX = 48, OY = 50;
const grid = new Uint8Array(GW * GH);
let bx0 = GW, by0 = GH, bx1 = -1, by1 = -1;
const TAU = Math.PI * 2;

const gClear = () => {
  if (bx1 >= bx0) for (let y = by0; y <= by1; y++) grid.fill(0, y * GW + bx0, y * GW + bx1 + 1);
  bx0 = GW; by0 = GH; bx1 = -1; by1 = -1;
};
const cell = (gx: number, gy: number) => (gx < 0 || gy < 0 || gx >= GW || gy >= GH ? 0 : grid[gy * GW + gx] ?? 0);
/** only: 0 = always, >0 = only over that index, -1 = only over nothing, -2 = only over the horse's coat, -3 = only over the robe. */
const put = (lx: number, ly: number, k: number, only = 0) => {
  const gx = OX + lx, gy = OY - 1 - ly;
  if (gx < 1 || gy < 1 || gx >= GW - 1 || gy >= GH - 1) return;
  const i = gy * GW + gx;
  if (only !== 0) {
    const cur = grid[i] ?? 0;
    if (only === -1 ? cur !== 0 : only === -2 ? COAT_GROUP[cur] !== 1 : only === -3 ? ROBE_GROUP[cur] !== 1 : cur !== only) return;
  }
  grid[i] = k;
  if (gx < bx0) bx0 = gx;
  if (gx > bx1) bx1 = gx;
  if (gy < by0) by0 = gy;
  if (gy > by1) by1 = gy;
};
const box = (x: number, y: number, w: number, h: number, k: number, only = 0) => {
  const x0 = Math.round(x), y0 = Math.round(y);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) put(x0 + i, y0 + j, k, only);
};
/** One row of pixels from x0 to x1 inclusive. */
const row = (y: number, x0: number, x1: number, k: number, only = 0) => { for (let x = x0; x <= x1; x++) put(x, y, k, only); };
const cap = (x0: number, y0: number, x1: number, y1: number, r0: number, r1: number, k: number, only = 0) => {
  const rm = Math.max(r0, r1);
  const xa = Math.floor(Math.min(x0, x1) - rm), xb = Math.ceil(Math.max(x0, x1) + rm);
  const ya = Math.floor(Math.min(y0, y1) - rm), yb = Math.ceil(Math.max(y0, y1) + rm);
  const dx = x1 - x0, dy = y1 - y0, dd = dx * dx + dy * dy;
  for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
    const qx = x + 0.5 - x0, qy = y + 0.5 - y0;
    let t = dd > 1e-6 ? (qx * dx + qy * dy) / dd : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const ex = qx - dx * t, ey = qy - dy * t, rr = r0 + (r1 - r0) * t;
    if (ex * ex + ey * ey <= rr * rr) put(x, y, k, only);
  }
};
const disc = (cx: number, cy: number, rx: number, ry: number, k: number, only = 0) => {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
    const ex = (x + 0.5 - cx) / rx, ey = (y + 0.5 - cy) / ry;
    if (ex * ex + ey * ey <= 1) put(x, y, k, only);
  }
};
const seg = (x0: number, y0: number, x1: number, y1: number, k: number, only = 0) => {
  let ax = Math.floor(x0), ay = Math.floor(y0);
  const bx = Math.floor(x1), by = Math.floor(y1);
  const dx = Math.abs(bx - ax), dy = -Math.abs(by - ay);
  const sx = ax < bx ? 1 : -1, sy = ay < by ? 1 : -1;
  let err = dx + dy;
  for (let guard = 0; guard < 96; guard++) {
    put(ax, ay, k, only);
    if (ax === bx && ay === by) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; ax += sx; }
    if (e2 <= dx) { err += dx; ay += sy; }
  }
};
/** Every empty cell that touches a painted one becomes the dark outline. */
const outline = () => {
  if (bx1 < bx0) return;
  const xa = Math.max(1, bx0 - 1), xb = Math.min(GW - 2, bx1 + 1), ya = Math.max(1, by0 - 1), yb = Math.min(GH - 2, by1 + 1);
  for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
    const i = y * GW + x;
    if (grid[i] !== 0) continue;
    const a = grid[i - 1] ?? 0, b = grid[i + 1] ?? 0, u = grid[i - GW] ?? 0, d = grid[i + GW] ?? 0;
    if ((a !== 0 && NO_EDGE[a] !== 1) || (b !== 0 && NO_EDGE[b] !== 1) || (u !== 0 && NO_EDGE[u] !== 1) || (d !== 0 && NO_EDGE[d] !== 1)) grid[i] = EDGE;
  }
  bx0 = xa; bx1 = xb; by0 = ya; by1 = yb;
};
/** Clean bands: a light band along the top edge of a material and a shadow band along its bottom edge. */
const rim = (mid: number, light: number, shadow: number, group: Uint8Array, topD: number, botD: number) => {
  for (let y = by0; y <= by1; y++) for (let x = bx0; x <= bx1; x++) {
    const i = y * GW + x;
    if (grid[i] !== mid) continue;
    let dn = 0;
    while (dn < botD && group[cell(x, y + 1 + dn)] === 1) dn++;
    let up = 0;
    while (up < topD && group[cell(x, y - 1 - up)] === 1) up++;
    if (dn < botD) grid[i] = shadow;
    else if (up < topD) grid[i] = light;
  }
};
/** After the outline: every pixel right under the top outline catches the dusk light, so the figure lifts off the scenery. */
const sunRim = () => {
  for (let y = by0 + 1; y <= by1; y++) for (let x = bx0; x <= bx1; x++) {
    const i = y * GW + x;
    const lit = SUNLIT[grid[i] ?? 0] ?? 0;
    if (lit !== 0 && grid[i - GW] === EDGE) grid[i] = lit;
  }
};
/** Row runs: used by the courier. Rows may be scaled (squash) and sheared (lean). */
const flushRows = (c: Ctx, X: number, Y: number, f: number, sxk: number, syk: number, lean: number) => {
  if (bx1 < bx0) return;
  for (let gy = by0; gy <= by1; gy++) {
    const ly = OY - 1 - gy;
    const top = Y - Math.round((ly + 1) * syk), h = Math.round((ly + 1) * syk) - Math.round(ly * syk);
    if (h <= 0) continue;
    const sh = Math.round(lean * Math.max(0, ly - 2) * 0.13);
    let gx = bx0;
    while (gx <= bx1) {
      const k = grid[gy * GW + gx] ?? 0;
      if (k === 0) { gx++; continue; }
      let e = gx + 1;
      while (e <= bx1 && grid[gy * GW + e] === k) e++;
      const a = Math.round((gx - OX) * sxk), b = Math.round((e - OX) * sxk);
      if (b > a) {
        c.fillStyle = COL[k] ?? '#ff00ff';
        c.fillRect(f > 0 ? X + a + sh : X - b - sh, top, b - a, h);
      }
      gx = e;
    }
  }
};
/** Column runs: used by the horse, whose whole body may pitch (each column slides up or down). */
const flushCols = (c: Ctx, X: number, Y: number, f: number, pitch: number, pivot: number) => {
  if (bx1 < bx0) return;
  for (let gx = bx0; gx <= bx1; gx++) {
    const lx = gx - OX;
    const off = Math.round((lx - pivot) * pitch);
    const sx = f > 0 ? X + lx : X - lx - 1;
    let gy = by0;
    while (gy <= by1) {
      const k = grid[gy * GW + gx] ?? 0;
      if (k === 0) { gy++; continue; }
      let e = gy + 1;
      while (e <= by1 && grid[e * GW + gx] === k) e++;
      c.fillStyle = COL[k] ?? '#ff00ff';
      c.fillRect(sx, Y - OY + gy - off, 1, e - gy);
      gy = e;
    }
  }
};

/** Rising or falling? The painters are not told, so they watch their own subject's height between frames. */
type Track = { x: number; y: number; rising: boolean };
const risingOf = (tr: Track, x: number, y: number, guess: boolean) => {
  const near = Math.abs(x - tr.x) <= 14 && Math.abs(y - tr.y) <= 14;
  if (!near) tr.rising = guess;
  else if (y !== tr.y) tr.rising = y < tr.y;
  tr.x = x;
  tr.y = y;
  return tr.rising;
};
const pigeonTrack: Track = { x: -999, y: -999, rising: true };
const horseTrack: Track = { x: -999, y: -999, rising: true };

/* ---------- the courier ---------- */

export type PigeonPose = { x: number; y: number; facing: number; squash: number; lean: number; phase: number; moving: boolean; grounded: boolean; mounted: boolean; charging: boolean; kite: boolean; climbing: boolean };

/** The saddle's rise and fall over one stride; the rider shares it. */
const horseBob = (phase: number, gallop: boolean) => (gallop ? Math.round((1 - Math.cos(phase * TAU)) * 0.75) : 0);

/** One sleeve with a grey wing-hand at its end. A near arm is ringed in the robe's darkest tone where it lies on the body. */
const arm = (sx: number, sy: number, ex: number, ey: number, hx: number, hy: number, near: boolean) => {
  if (near) {
    cap(sx, sy, ex, ey, 2.5, 2.5, ROBED, -3);
    cap(ex, ey, hx, hy, 2.5, 2.2, ROBED, -3);
  }
  const sl = near ? ROBEL : ROBES;
  const mx = ex + (hx - ex) * 0.62, my = ey + (hy - ey) * 0.62;
  cap(sx, sy, ex, ey, 1.55, 1.55, sl);
  cap(ex, ey, mx, my, 1.55, 1.45, sl);
  cap(mx, my, hx, hy, 1.3, 1.0, near ? GREYL : GREYS);
  if (near) cap(sx, sy - 1, ex, ey - 1, 0.6, 0.6, ROBE, ROBEL);
};
// a raised wing, root at the left, tip up and out: light leading edge, stepped finger feathers with dark tips
const WING = ['.......LL', '.....LLLM', '...LLLMMS', '..LLMMMS.', '.LLMMMSS.', 'LLMMMS.S.', 'MMMSS.S..', 'MSS.S....'];
/** A raised, spread wing on a short sleeve. */
const wing = (sx: number, sy: number, dir: number, near: boolean) => {
  WING.forEach((line, r) => {
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '.' || ch === undefined) continue;
      const k = ch === 'L' ? (near ? GREYL : GREY) : ch === 'M' ? (near ? GREY : GREYS) : near ? GREYS : CAPH;
      put(sx + dir * (i + 1), sy + 7 - r, k);
    }
  });
  if (near) cap(sx, sy, sx + dir * 1.5, sy + 1, 2.4, 2.4, ROBED, -3);
  cap(sx - dir, sy - 0.5, sx + dir * 1.5, sy + 1, 1.6, 1.6, near ? ROBEL : ROBES);
};
/** What the wind-up hand holds: the sealed letter or the little kite. */
const heldThing = (x: number, y: number, kite: boolean) => {
  if (kite) {
    for (let i = 0; i <= 10; i++) {
      const w = i <= 4 ? i : Math.round(((10 - i) * 4) / 6);
      if (w > 0) {
        row(y + 5 - i, x - w, x - 1, i <= 4 ? REDL : RED);
        row(y + 5 - i, x + 1, x + w, i <= 4 ? RED : REDD);
      }
      put(x, y + 5 - i, GOLD);
    }
    row(y + 1, x - 4, x + 4, GOLD);
    put(x - 4, y + 1, GOLDS); put(x + 4, y + 1, GOLDS);
    // one ribbon
    box(x - 1, y - 7, 2, 1, RED); box(x, y - 8, 2, 1, GOLD); box(x - 1, y - 9, 2, 1, RED); box(x - 2, y - 10, 2, 1, GOLD);
  } else {
    box(x - 4, y - 2, 8, 5, CREAM);
    put(x - 4, y + 2, CREAMS); put(x + 3, y + 2, CREAMS);
    put(x - 3, y + 1, CREAMS); put(x + 2, y + 1, CREAMS);
    put(x - 2, y, CREAMS); put(x + 1, y, CREAMS);
    row(y, x - 1, x, RED);
    row(y - 1, x - 1, x, REDD);
  }
};

// the robe from hem to collar: a bell, widest at the hem, with the chest pushed forward
const ROBE_ROWS: readonly (readonly [number, number])[] = [[-7, 6], [-7, 6], [-7, 6], [-7, 6], [-6, 6], [-6, 6], [-6, 6], [-6, 7], [-6, 7], [-6, 7], [-5, 6], [-4, 5]];
const I_BELT = 5, I_SH = 10, I_COLLAR = 11;
const rowI = new Int8Array(16), rowA = new Int8Array(16), rowB = new Int8Array(16);

const pigeonSide = (p: PigeonPose, rise: boolean) => {
  const g = p.phase * TAU;
  const ride = p.mounted;
  const riding = ride && p.moving && p.grounded;
  const run = p.moving && p.grounded && !ride;
  const air = !p.grounded && !ride;
  const jump = air && rise, fall = air && !rise;
  const crouch = !ride && p.grounded ? Math.min(3, Math.round(Math.max(0, -p.squash) * 10) + (p.charging ? 1 : 0)) : 0;
  const cg = Math.cos(g), sg = Math.sin(g);
  const bob = run && Math.abs(sg) > 0.7 ? 1 : 0; // up on the passing frames
  const B = ride ? 1 + horseBob(p.phase, riding) : fall ? 3 : 2 + bob - Math.min(1, crouch);

  /* which robe rows this pose has */
  let n = 0;
  for (let i = 0; i < ROBE_ROWS.length; i++) {
    const r = ROBE_ROWS[i];
    if (!r) continue;
    if (run && i === 0) continue; // the hem lifts off the legs
    if ((crouch >= 2 && i === 2) || (crouch >= 3 && i === 3)) continue; // coiled
    if (ride && (i === 1 || i === 2)) continue; // seated
    let a = r[0], b = r[1];
    if (run) { if (i === 1) { a -= 2; b -= 1; } else if (i === 2) a -= 1; } // hem flares back
    if (fall && i < 2) { a -= 1; b += 1; } // hem balloons
    if (ride) { if (i === 0) { a = -4; b = 3; } else if (i < I_BELT) { a = -5; b = 5; } }
    rowI[n] = i; rowA[n] = a; rowB[n] = b; n++;
    if (jump && i === 8) { rowI[n] = i; rowA[n] = a; rowB[n] = b; n++; } // stretched
  }
  const y0 = run ? B + 1 : B;
  const H = y0 + n; // first row of the head
  let yBelt = y0 + 4, ySh = y0 + 7;
  for (let k = 0; k < n; k++) { if (rowI[k] === I_BELT) yBelt = y0 + k; if (rowI[k] === I_SH) ySh = y0 + k; }

  /* far arm, behind everything */
  if (p.charging) arm(3, ySh, 7, ySh + 0.6, 11.5, ySh + 1.4, false); // pointing at the target
  else if (ride) arm(3, ySh, 6, ySh - 2.5, 9.5, ySh - 3.5, false);
  else if (fall) wing(6, ySh - 1, 1, false);
  else if (run) {
    const s = -cg;
    arm(2, ySh, 2 + s * 3.5, ySh - 2 + Math.abs(s) * 0.8, 2 + s * (s > 0 ? 9 : 7), ySh - 2.5 + Math.abs(s) * 2.2, false);
  }

  /* legs and feet */
  if (!ride) {
    if (run) {
      for (const [hx, ph, kl] of [[-2, g + Math.PI, BEAKS], [1, g, BEAK]] as const) {
        const fx = Math.round(hx - 5.5 * Math.cos(ph));
        const lift = Math.round(Math.max(0, Math.sin(ph + 0.5)) * 3.5);
        seg(hx, y0 - 1, fx, lift + 1, kl);
        if (lift === 0) box(fx, 0, 3, 1, kl);
        else if (Math.cos(ph) > 0) { box(fx - 1, lift, 2, 1, kl); put(fx - 2, lift - 1, kl); } // kicked back, toes down
        else { box(fx, lift, 3, 1, kl); put(fx + 2, lift + 1, kl); }
      }
    } else if (jump) {
      // tucked up under the hem as two claws
      box(-4, y0 - 1, 2, 1, BEAKS); put(-4, y0 - 2, BEAKS);
      box(1, y0 - 1, 2, 1, BEAK); put(1, y0 - 2, BEAK);
    } else if (fall) {
      // dangling, toes spread for the landing
      box(-3, 1, 1, y0 - 1, BEAKS); row(0, -4, -2, BEAKS); put(-5, 1, BEAKS);
      box(2, 1, 1, y0 - 1, BEAK); row(0, 1, 3, BEAK); put(4, 1, BEAK);
    } else {
      const sp = crouch > 0 ? 1 : 0;
      for (let y = 1; y < y0; y++) { put(-3 - sp, y, BEAKS); put(1 + sp, y, BEAK); }
      row(0, -3 - sp, -1 - sp, BEAKS);
      row(0, 1 + sp, 3 + sp, BEAK);
    }
  }

  /* tail feathers poke out behind, under the satchel */
  {
    const tx = run ? -2 : fall ? -1 : ride ? 2 : 0, ty = y0 + (run || fall ? 1 : 0) + (ride ? 2 : 0);
    row(ty + 2, -8 + tx, -7 + tx, TAILA);
    row(ty + 1, -9 + tx, -7 + tx, TAILA);
    row(ty, -10 + tx, -8 + tx, TAILB);
  }

  /* robe in three clean bands: lit chest and front, mid, shadow at the back, under the belt and on the hem */
  for (let k = 0; k < n; k++) {
    const i = rowI[k] ?? 0, a = rowA[k] ?? 0, b = rowB[k] ?? 0, y = y0 + k;
    const skirt = i < I_BELT;
    const litFrom = skirt ? b - 3 : i >= I_SH ? b - 6 : b - 5;
    for (let x = a; x <= b; x++) {
      let col = x >= litFrom ? ROBEL : x <= a + 1 ? ROBES : ROBE;
      if (i === I_BELT - 1 || i === 0) col = x >= litFrom ? ROBE : ROBES; // under the belt; the hem band
      if (skirt && i > 0 && !ride && (x === -3 || x === 0 || x === 3)) col = ROBED; // pleats
      if (i === I_COLLAR) col = x <= a + 1 ? ROBEL : ROBEH; // round collar
      put(x, y, col);
    }
    if (i === I_SH) row(y, -1, 3, ROBE, ROBEL); // the collar's shadow on the chest
  }
  if (ride) {
    // the robe drapes over the saddle-cloth; the near foot sits in its stirrup
    row(B - 1, -3, 5, ROBE); put(-3, B - 1, ROBES); put(5, B - 1, ROBEL); put(4, B - 1, ROBEL);
    row(B - 2, -1, 5, ROBE); put(-1, B - 2, ROBES); put(5, B - 2, ROBEL);
    row(B - 3, 1, 5, ROBES);
    row(B - 4, 2, 4, ROBES); put(1, B - 3, ROBED);
    put(3, B - 5, BEAKS);
    row(B - 6, 3, 5, BEAK);
    row(B - 7, 2, 5, IRON);
    put(2, B - 6, IRON); put(2, B - 5, BAGS); put(2, B - 4, BAGS, -3);
  }

  /* belt, strap, badge, satchel */
  for (let x = -7; x <= 7; x++) put(x, yBelt, x <= -4 ? BAGS : BAG, -3);
  seg(4, ySh + 1, -5, yBelt + 1, BAG, -3);
  seg(4, ySh, -4, yBelt + 1, ROBED, -3); // the strap's shadow line
  box(2, yBelt + 3, 2, 1, GOLD); box(2, yBelt + 2, 2, 1, GOLDS);
  const sw = run ? Math.round(-sg * 0.8) : jump ? -1 : fall ? 1 : 0; // the satchel lags the body
  const sx0 = ride ? -7 : -8, sy0 = (ride ? yBelt - 2 : yBelt - 4) + sw;
  box(sx0 - 1, sy0 - 1, 8, 7, OUT, -3);
  box(sx0, sy0, 6, 5, BAG);
  row(sy0, sx0, sx0 + 5, BAGS);
  row(sy0 + 3, sx0, sx0 + 5, BAGL); row(sy0 + 4, sx0, sx0 + 5, BAGL);
  row(sy0 + 2, sx0, sx0 + 5, BAGS); // the flap's edge
  put(sx0 + 2, sy0 + 2, GOLD); put(sx0 + 2, sy0 + 1, GOLDS); // buckle
  put(sx0 + 5, sy0 + 3, BAG); put(sx0 + 5, sy0 + 4, BAG);

  /* head: a round dome that runs straight into the shoulders */
  const hx = p.charging ? (ride ? 1 : -1) : 0;
  for (let j = 0; j < 5; j++) row(H + j, hx - 5, hx + 5, GREY);
  for (let j = 0; j < 5; j++) put(hx - 5, H + j, GREYS);
  put(hx - 4, H, GREYS); put(hx - 4, H + 1, GREYS); put(hx - 3, H, GREYS);
  box(hx + 1, H, 4, 2, GREYL); put(hx + 5, H + 1, GREYL); put(hx + 4, H + 2, GREYL); put(hx + 5, H + 2, GREYL);
  // eye under a slanted brow
  put(hx + 1, H + 2, WHITE); put(hx + 1, H + 3, WHITE); put(hx + 3, H + 2, WHITE);
  put(hx + 2, H + 2, INK); put(hx + 2, H + 3, INK);
  put(hx, H + 4, INK); put(hx + 1, H + 4, INK); put(hx + 2, H + 4, INK); put(hx + 3, H + 3, INK);
  // beak: orange above, darker below, a pale cere at its base
  row(H + 2, hx + 6, hx + 8, BEAK);
  row(H + 1, hx + 6, hx + 7, BEAKS);
  put(hx + 6, H + 3, GREYH); put(hx + 5, H + 3, GREYL);
  // futou: a rounded cap low on the brow, a knob standing at the top-back
  row(H + 5, hx - 5, hx + 5, CAPT);
  row(H + 6, hx - 5, hx + 5, CAP);
  row(H + 7, hx - 5, hx + 3, CAP);
  box(hx - 4, H + 8, 4, 2, CAP);
  put(hx - 4, H + 8, CAPT); put(hx - 1, H + 8, CAPT); // where the knob is tied
  put(hx + 4, H + 6, CAPH); put(hx + 3, H + 6, CAPH);
  put(hx - 5, H + 6, CAPT);
  // its two soft tails, hanging behind the neck
  const tx = hx - 5.5, ty = H + 5.5;
  if (run || riding) {
    const w = Math.sin(g * 2) * 0.9;
    cap(tx, ty, tx - 5, ty + 1.5 + w, 0.62, 0.6, CAP);
    cap(tx, ty - 0.6, tx - 4.6, ty - 2.2 - w, 0.62, 0.6, CAP);
  } else if (fall) {
    cap(tx, ty, tx - 2.4, ty + 4.6, 0.62, 0.6, CAP);
    cap(tx, ty, tx - 4.6, ty + 2.2, 0.62, 0.6, CAP);
  } else if (jump) {
    cap(tx, ty, tx - 4.2, ty - 1.8, 0.62, 0.6, CAP);
    cap(tx, ty, tx - 2.2, ty - 4.4, 0.62, 0.6, CAP);
  } else {
    cap(tx, ty, tx - 2.2, ty - 4.8, 0.62, 0.6, CAP);
    cap(tx - 0.2, ty, tx - 3.8, ty - 2.4, 0.62, 0.6, CAP);
  }

  /* near arm, in front */
  if (p.charging) {
    // wound up: elbow high, hand back behind the cap, the mail held ready
    arm(-1, ySh, -5, ySh + 2.5, -7.5, ySh + 6.5, true);
    heldThing(-10, ySh + (p.kite ? 12 : 10), p.kite);
  } else if (ride) arm(0, ySh, 3.5, ySh - 3, 8, ySh - 4, true); // hand on the reins
  else if (fall) wing(-5, ySh - 1, -1, true);
  else if (jump) arm(0, ySh, -2.5, ySh - 3, 1, ySh - 5.5, true); // folded tight
  else if (run) {
    const s = cg;
    arm(0, ySh, s * 3.5, ySh - 2 + Math.abs(s) * 0.8, s * (s > 0 ? 10 : 7.5), ySh - 2.5 + Math.abs(s) * 2.2, true);
  } else if (crouch > 1) arm(0, ySh, -3.5, ySh - 1.5, -7, ySh - 1.5, true); // out for balance
  else {
    // at rest: a wide sleeve hanging at the side, a wingtip showing under the cuff
    box(-2, ySh - 5, 1, 6, ROBED, -3);
    row(ySh - 6, -2, 1, ROBED, -3);
    box(-1, ySh - 5, 3, 6, ROBEL);
    box(-1, ySh - 5, 1, 5, ROBE);
    row(ySh - 5, -1, 1, ROBE);
  }
};

/** Seen from behind on a ladder: mostly cap, two tails down the back, the strap, the satchel on one hip, wing-hands on the rungs. */
const pigeonBack = (p: PigeonPose) => {
  const s = Math.sin(p.phase * 12) > 0;
  const B = 3;
  const la = s ? 2 : 0, ra = s ? 0 : 2;
  const H = B + 12;
  // feet on the rungs
  for (let y = 1 + ra; y < B; y++) put(-5, y, BEAKS);
  for (let y = 1 + la; y < B; y++) put(4, y, BEAKS);
  row(ra, -6, -4, BEAK);
  row(la, 3, 5, BEAK);
  // tail fan under the hem
  row(B - 1, -3, 2, GREY); put(-1, B - 1, GREYL); put(0, B - 1, GREYL); put(-3, B - 1, GREYS); put(2, B - 1, GREYS);
  row(B - 2, -2, 1, GREY); put(-2, B - 2, GREYS); put(1, B - 2, GREYS);
  row(B - 3, -1, 0, GREYS);
  // reaching arms, hands up at head height
  cap(-6, B + 10, -8.5, H + 0.5 + la, 1.6, 1.5, ROBEL);
  disc(-8.5, H + 2.5 + la, 1.5, 1.5, GREYL);
  cap(5, B + 10, 7.5, H + 0.5 + ra, 1.6, 1.5, ROBE);
  disc(7.5, H + 2.5 + ra, 1.5, 1.5, GREY);
  // the back of the robe: lit left edge, a darker fold down the middle, shadow on the right
  ROBE_ROWS.forEach(([a0, b0], i) => {
    const a = a0, b = i >= I_BELT + 2 ? -a0 - 1 : b0;
    for (let x = a; x <= b; x++) {
      let col = x <= a + 1 ? ROBEL : x >= b - 2 ? ROBES : ROBE;
      if (x === -1 || (x === 0 && i < I_BELT)) col = ROBES;
      if (i === 0 || i === I_BELT - 1) col = x <= a + 1 ? ROBE : ROBES;
      if (i < I_BELT && i > 0 && (x === -4 || x === 3)) col = ROBED;
      put(x, B + i, col);
    }
  });
  row(B + I_BELT, -6, 5, BAG, -3); row(B + I_BELT, 3, 5, BAGS);
  seg(-4, B + 11, 4, B + 6, BAG, -3);
  seg(-4, B + 10, 3, B + 6, ROBED, -3);
  // satchel on the hip, swinging with the climb
  const bx = 2 + (s ? 0 : 1), by = B + 1;
  box(bx - 1, by - 1, 8, 7, OUT, -3);
  box(bx, by, 6, 5, BAG);
  row(by + 3, bx, bx + 5, BAGL); row(by + 4, bx, bx + 5, BAGL); row(by + 2, bx, bx + 5, BAGS);
  row(by, bx, bx + 5, BAGS);
  put(bx + 3, by + 2, GOLD); put(bx + 3, by + 1, GOLDS);
  // the head is almost all cap; only a rim of grey at the nape
  row(H, -5, 4, GREY); put(-5, H, GREYL); put(3, H, GREYS); put(4, H, GREYS);
  for (let j = 1; j <= 6; j++) row(H + j, -5, 4, CAP);
  row(H + 7, -4, 3, CAP);
  row(H + 1, -5, 4, CAPT);
  box(-2, H + 8, 4, 2, CAP);
  put(-2, H + 8, CAPT); put(1, H + 8, CAPT);
  for (let j = 3; j <= 6; j++) put(-5, H + j, CAPH);
  put(-4, H + 6, CAPH);
  for (let j = 2; j <= 6; j++) put(4, H + j, CAPT);
  // the two tails hang down the back
  const w = s ? 0 : 1;
  cap(-2.5, H + 1, -3.5 - w, H - 5, 1.8, 1.7, OUT, -3);
  cap(1.5, H + 1, 2.5 + (1 - w), H - 5, 1.8, 1.7, OUT, -3);
  cap(-2.5, H + 1, -3.5 - w, H - 5, 0.9, 0.8, CAP);
  cap(1.5, H + 1, 2.5 + (1 - w), H - 5, 0.9, 0.8, CAP);
  put(-3, H - 1, CAPH, CAP); put(1, H - 1, CAPH, CAP);
};

/** The courier in Tang dress: black futou cap, teal round-collared robe, brown satchel on a strap. */
export const paintPigeon = (c: Ctx, p: PigeonPose) => {
  gClear();
  const air = !p.grounded && !p.mounted && !p.climbing;
  const run = p.moving && p.grounded && !p.mounted && !p.climbing;
  const riding = p.mounted && p.moving && p.grounded;
  const rise = risingOf(pigeonTrack, p.x, p.y, p.squash >= 0.15);
  if (p.climbing) pigeonBack(p);
  else pigeonSide(p, rise);
  outline();
  sunRim();
  const sq = p.climbing || p.mounted ? 0 : p.squash;
  const syk = 1 + (sq > 0 ? sq * 0.55 : sq * 0.3);
  const sxk = 1 - (sq > 0 ? sq * 0.35 : sq * 0.45);
  let lean = 0;
  if (!p.climbing) {
    lean = p.lean * (p.facing < 0 ? -1 : 1); // forward is positive from here on
    if (p.charging) lean = -1.0; // coiled back, whatever the feet are doing
    else if (run) lean = Math.max(lean, 0.8) + 0.3;
    else if (riding) lean += 1.1;
    else if (air) lean += rise ? 0.5 : -0.3;
  }
  flushRows(c, p.x, p.y, p.facing, sxk, syk, lean);
};

/* ---------- the relay horse ---------- */

/** A two-bone leg from hip to fetlock; the joint bends toward dir. A muscled upper leg, a thin cannon, a joint bump, a dark hoof. */
const leg = (hx: number, hy: number, tx: number, ty: number, dir: number, ku: number, kl: number, r0: number, r1: number) => {
  const L1 = 7.2, L2 = 7.1, full = L1 + L2 - 0.05;
  let dx = tx - hx, dy = ty - hy;
  let d = Math.hypot(dx, dy);
  let s = 1;
  if (d > full) {
    const m = full * 1.07;
    if (d > m) { dx *= m / d; dy *= m / d; d = m; }
    s = d / full;
  }
  if (d < 1.5) d = 1.5;
  const l1 = L1 * s, l2 = L2 * s;
  const a = (d * d + l1 * l1 - l2 * l2) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const ux = dx / d, uy = dy / d;
  let px = -uy, py = ux;
  if (px * dir < 0 || (px === 0 && py > 0)) { px = -px; py = -py; }
  const kx = hx + ux * a + px * h, ky = hy + uy * a + py * h;
  const ex = hx + dx, ey = hy + dy;
  cap(kx, ky, ex, ey, 1.1, 1.0, kl);
  cap(hx, hy, kx, ky, r0, r1, ku);
  disc(kx, ky, 1.5, 1.5, ku);
  disc(ex, ey + 0.6, 1.3, 1.2, kl); // fetlock
  const fx = Math.floor(ex), fy = Math.floor(ey - 1.8);
  box(fx - 1, fy, 3, 2, HOOF);
};

// the gallop, as four key frames of hoof targets (dx from the hip, height): near hind, far hind, near fore, far fore
const HKEYS: readonly (readonly number[])[] = [
  [-8.5, 3.2, -6.5, 4.6, 8.5, 4.2, 6.5, 6.2], // extended: hinds flung back, fores reaching
  [-6, 6.5, -3, 7.5, 4, 1.8, 8, 3.4], // the fores land
  [5, 3.4, 6, 4.8, -1, 7.5, 1.5, 9.5], // gathered: hinds reach under, fores folded
  [2, 1.8, 4.5, 1.8, 4.5, 8.5, 7.5, 7.5], // the hinds drive
];
const hkey = (phase: number, k: number) => {
  const t = (((phase % 1) + 1) % 1) * 4;
  const i = Math.floor(t) & 3;
  let f = t - Math.floor(t);
  f = f * f * (3 - 2 * f);
  const a = HKEYS[i]?.[k] ?? 0, b = HKEYS[(i + 1) & 3]?.[k] ?? 0;
  return a + (b - a) * f;
};

/** The relay horse: a bay with a jade saddle-cloth edged in ochre, wooden saddle, red bridle and chest tassel. */
export const paintHorse = (c: Ctx, x: number, y: number, facing: number, phase: number, speed: number, grounded: boolean) => {
  gClear();
  const moving = speed > 1;
  const gal = moving && grounded;
  const air = !grounded;
  const rise = risingOf(horseTrack, x, y, true);
  const g = phase * TAU;
  const bob = horseBob(phase, gal);
  const rk = gal ? Math.round(Math.sin(g) * 1) : 0; // the back rocks: croup up as the fores land
  const ry = 19 + bob + rk, fy = 19 + bob - rk;
  const fast = moving || air;
  const wave = (i: number) => Math.sin(g * 2 - i * 1.1) * (fast ? 1.6 : 0);

  // hips and hoof targets
  const hHNx = -9.8, hHFx = -7, hFNx = 8, hFFx = 5.5;
  const hHy = ry - 3, hFy = fy - 4;
  let tHNx = -11.5, tHNy = 1.8, tHFx = -6.5, tHFy = 1.8, tFNx = 8.5, tFNy = 1.8, tFFx = 5, tFFy = 1.8;
  if (air) {
    if (rise) {
      tFNx = hFNx + 3; tFNy = hFy - 5.5; tFFx = hFFx + 5.5; tFFy = hFy - 4.5;
      tHNx = hHNx - 7.5; tHNy = hHy - 9.5; tHFx = hHFx - 5.5; tHFy = hHy - 10.5;
    } else {
      tFNx = hFNx + 6; tFNy = hFy - 11; tFFx = hFFx + 8.5; tFFy = hFy - 9.5;
      tHNx = hHNx + 3; tHNy = hHy - 7; tHFx = hHFx + 5; tHFy = hHy - 6;
    }
  } else if (gal) {
    tHNx = hHNx + hkey(phase, 0); tHNy = hkey(phase, 1);
    tHFx = hHFx + hkey(phase, 2); tHFy = hkey(phase, 3);
    tFNx = hFNx + hkey(phase, 4); tFNy = hkey(phase, 5);
    tFFx = hFFx + hkey(phase, 6); tFFy = hkey(phase, 7);
  }

  /* far legs: one shade darker than the coat */
  leg(hHFx, hHy, tHFx, tHFy, -1, COATS, COATD, 2.3, 1.3);
  leg(hFFx, hFy, tFFx, tFFy, 1, COATS, COATD, 2.0, 1.2);

  /* tail: a tapering curve with a highlight strand */
  const dx0 = -13.6, dy0 = ry + 2.4;
  let tp: [number, number, number][];
  if (fast) tp = [[dx0, dy0, 1.0], [-17, dy0 + 1.6 + wave(0) * 0.4, 1.5], [-21, dy0 + 1.0 + wave(1) * 0.8, 1.7], [-24.5, dy0 - 1.0 + wave(2), 1.2], [-27.5, dy0 - 1.6 + wave(3), 0.5]];
  else tp = [[dx0, dy0, 1.3], [-16, ry + 1.6, 1.7], [-17.4, 13, 2.1], [-17.8, 8, 1.8], [-16.6, 3.5, 0.7]];
  for (let i = 0; i + 1 < tp.length; i++) {
    const a = tp[i], b = tp[i + 1];
    if (a && b) cap(a[0], a[1], b[0], b[1], a[2], b[2], MANE);
  }
  for (let i = 1; i + 2 < tp.length; i++) {
    const a = tp[i], b = tp[i + 1];
    if (a && b) seg(a[0], a[1] + 0.4, b[0], b[1] + 0.4, MANEH, MANE);
  }

  /* body, neck, head */
  const ext = fast ? 1.5 : 0;
  const nod = gal ? Math.sin(g + 2.2) * 1.0 : air ? (rise ? 0.8 : -1.2) : 0;
  const n0x = 8, n0y = fy + 1.5;
  const px = 12.5 + ext, py = fy + 11.5 - ext * 0.9 + nod; // the poll
  const hdx = 0.768, hdy = -0.64, nx = 0.64, ny = 0.768; // the head's axis and its normal
  const p1x = px + 1.2, p1y = py - 0.4;
  const mx = p1x + hdx * 7.6, my = p1y + hdy * 7.6;
  const earBack = fast ? -1 : 0;
  box(px + 1 + earBack, py + 2.6, 1, 3, COATD); // far ear
  cap(5, fy - 0.2, -7, ry + 0.8, 5.4, 4.5, COAT); // barrel: deep chest, the belly rising to the flank
  disc(-8.8, ry + 0.8, 5.4, 5.4, COAT); // round croup
  disc(7.5, fy, 5, 6, COAT); // chest
  disc(5, fy + 2.6, 3.6, 3.6, COAT); // withers
  cap(n0x, n0y, px, py, 4.7, 2.9, COAT); // neck
  disc((n0x + px) / 2 - 1.2, (n0y + py) / 2 + 1.0, 3.4, 3.4, COAT); // arched crest
  cap(p1x, p1y, mx, my, 3.3, 2.4, COAT); // head
  disc(p1x + hdx * 1.8 - 0.6, p1y + hdy * 1.8 - 1.6, 3.0, 3.0, COAT); // round jaw
  rim(COAT, COATL, COATS, COAT_GROUP, 1, 2);
  // near ear
  {
    const ex = Math.round(px - 1 + earBack), ey = Math.round(py + 2.4);
    box(ex, ey, 2, 2, COAT); put(ex + (fast ? 0 : 1), ey + 2, COAT); put(ex + 1, ey, COATS);
  }
  // one round highlight on the rump and one on the shoulder
  disc(-9.4, ry + 2, 2.6, 2.1, COATL, COAT);
  disc(-9.8, ry + 2.6, 1.3, 0.9, COATH, COATL);
  disc(8, fy + 1.2, 2.0, 2.4, COATL, COAT);
  // the jaw's shadow under the cheek, the neck's shadow on the chest
  seg(n0x + 2.5, n0y - 3.5, n0x + 4.2, n0y - 0.5, COATS, COAT);
  // muzzle: a lighter band, a nostril, the line of the mouth
  disc(mx + hdx * 0.5, my + hdy * 0.5, 2.0, 2.1, MUZ, -2);
  put(Math.floor(mx + hdx * 1.0 + nx * 0.7), Math.floor(my + hdy * 1.0 + ny * 0.7), INK, MUZ);
  put(Math.floor(mx - nx * 1.4 - hdx * 0.3), Math.floor(my - ny * 1.4 - hdy * 0.3), COATD, MUZ);

  /* near legs */
  leg(hHNx, hHy, tHNx, tHNy, -1, LEGN, LEGNS, 2.8, 1.4);
  leg(hFNx, hFy, tFNx, tFNy, 1, LEGN, LEGNS, 2.3, 1.3);

  /* mane along the crest, forelock */
  const cx0 = px - 1.8, cy0 = py + 1.2, cx1 = n0x - 3.6, cy1 = n0y + 3.4;
  cap(cx0, cy0, cx1, cy1, 1.6, 1.8, MANE);
  for (let i = 0; i < 5; i++) {
    const t = i / 4;
    const ax = cx0 + (cx1 - cx0) * t, ay = cy0 + (cy1 - cy0) * t;
    if (fast) { cap(ax, ay, ax - 3.6 - i * 0.3, ay + 1.0 + wave(i) * 0.6, 1.2, 0.6, MANE); put(Math.floor(ax - 1), Math.floor(ay), MANEH, MANE); }
    else { cap(ax, ay, ax - 1.4, ay + 0.6, 1.2, 0.8, MANE, -1); put(Math.floor(ax), Math.floor(ay), MANEH, MANE); }
  }
  cap(px + 0.4, py + 2.2, px + 2.4 - ext * 0.5, py + 1.2, 0.9, 0.7, MANE);

  /* bridle: noseband, cheek-piece, browband and throat-lash, gold at the junctions */
  const bcx = mx - hdx * 2.6, bcy = my - hdy * 2.6;
  seg(bcx - nx * 3.4, bcy - ny * 3.4, bcx + nx * 3.4, bcy + ny * 3.4, RED, -2);
  const qx = p1x + hdx * 0.9, qy = p1y + hdy * 0.9;
  seg(bcx + nx * 0.3, bcy + ny * 0.3, qx + nx * 0.3, qy + ny * 0.3, RED, -2);
  seg(qx + nx * 0.3, qy + ny * 0.3, qx + nx * 3.8, qy + ny * 3.8, RED, -2);
  put(Math.floor(qx + nx * 0.3), Math.floor(qy + ny * 0.3), GOLD, RED);
  // eye
  {
    const ex = Math.floor(p1x + hdx * 3.3 + nx * 1.3), ey = Math.floor(p1y + hdy * 3.3 + ny * 1.3);
    put(ex, ey, INK); put(ex, ey + 1, COATH, -2); put(ex - 1, ey, COATS, -2);
  }

  /* tack */
  const s = bob;
  // crupper and breast strap
  seg(-8, 23 + s, -13.5, ry + 2, WOODS, -2);
  seg(4, 21 + s, 12, fy - 1, WOODS, -2);
  // girth
  box(-2, 13 + s, 2, 3, WOODS, -2);
  // saddle-cloth: a muted jade trapezoid with rounded lower corners and a thin ochre border
  for (let r = 0; r < 7; r++) {
    const yy = 16 + s + r;
    const a = r === 0 || r >= 6 ? -6 : -7, b = r === 0 || r >= 6 ? 2 : 3;
    for (let xx = a; xx <= b; xx++) {
      const edge = xx === a || xx === b || r === 0;
      put(xx, yy, edge ? OCHRE : r <= 2 ? JADES : JADE);
    }
  }
  // stirrup leather and stirrup
  box(0, 18 + s, 1, 5, WOODS);
  put(-1, 17 + s, IRON); put(1, 17 + s, IRON); row(16 + s, -1, 1, IRON);
  // saddle: a skirt on the cloth, a seat with a dipped middle, raised pommel and cantle
  row(22 + s, -6, 2, WOODS);
  row(23 + s, -7, 4, WOOD);
  row(24 + s, -8, 5, WOOD); row(24 + s, -4, 0, WOODL);
  row(25 + s, -8, -5, WOOD); row(25 + s, 2, 5, WOOD); put(-5, 25 + s, WOODS); put(2, 25 + s, WOODS);
  row(26 + s, -8, -6, WOOD); row(26 + s, 3, 5, WOOD);
  row(27 + s, -8, -7, WOODL); row(27 + s, 4, 5, WOODL);
  put(-8, 26 + s, WOODL); put(5, 26 + s, WOODL);
  // tassel: a red teardrop on a gold cap, hanging from the breast strap
  const tsw = fast ? Math.round(Math.sin(g * 2 + 1) * 1) - 1 : 0;
  const tsx = 12, tsy = fy - 2;
  put(tsx, tsy, GOLD);
  put(tsx + (tsw < 0 ? -1 : 0), tsy - 1, RED);
  row(tsy - 2, tsx - 1 + tsw, tsx + 1 + tsw, RED); put(tsx - 1 + tsw, tsy - 2, REDL);
  row(tsy - 3, tsx - 1 + tsw, tsx + 1 + tsw, RED); put(tsx - 1 + tsw, tsy - 3, REDL);
  row(tsy - 4, tsx - 1 + tsw, tsx + 1 + tsw, REDD); put(tsx - 1 + tsw, tsy - 4, RED);
  put(tsx + tsw, tsy - 5, REDD);
  // reins from the bit to the pommel
  seg(bcx - nx * 2.6, bcy - ny * 2.6, 7, 27 + s, REIN);
  seg(7, 27 + s, 6, 27 + s, REIN);

  outline();
  flushCols(c, x, y, facing, air ? (rise ? 0.2 : -0.16) : 0, -1);
};

/* ---------- the letter's face, shared by every envelope on screen ---------- */

const EW = 12, EH = 7;
const ENV_EDGE = '#4a2c1c', ENV_V = '#b89f72', ENV_SEAL = '#c8371b', ENV_SEAL_D = '#8f2414';
/** Colour of the envelope at column i (0..11), row j (0..6, top first). */
const envAt = (i: number, j: number): string => {
  if (i < 0 || j < 0 || i >= EW || j >= EH) return '';
  if (i === 0 || j === 0 || i === EW - 1 || j === EH - 1) return ENV_EDGE;
  if ((i === 5 || i === 6) && j === 3) return ENV_SEAL;
  if ((i === 5 || i === 6) && j === 4) return ENV_SEAL_D;
  const m = i <= 5 ? i : EW - 1 - i; // 1..5 from the nearer side
  if ((m <= 2 && j === 1) || ((m === 3 || m === 4) && j === 2) || (m === 5 && j === 3)) return ENV_V; // the flap
  if ((m <= 2 && j === 5) || ((m === 3 || m === 4) && j === 4)) return PAL.paperShade; // the folds underneath
  return PAL.paper;
};
/** An upright envelope, 12 x 7, top-left at x, y. */
const envelope = (c: Ctx, x: number, y: number) => {
  R(c, x, y, EW, EH, ENV_EDGE);
  R(c, x + 1, y + 1, EW - 2, EH - 2, PAL.paper);
  for (let j = 1; j < EH - 1; j++) for (let i = 1; i < EW - 1; i++) {
    const k = envAt(i, j);
    if (k !== PAL.paper) R(c, x + i, y + j, 1, 1, k);
  }
};

/* ---------- the letterbox ---------- */

// a sancai jar, 22 x 20: flared rim, dark neck, broad shoulders, a taper to a cream foot
const JW = 22, JH = 20, JDX = -3, JDY = -4;
const JSPAN: readonly (readonly [number, number])[] = [
  [0, -1], [6, 15], [6, 15], [7, 14], [5, 16], [3, 18], [2, 19], [2, 19], [2, 19], [2, 19],
  [2, 19], [3, 18], [3, 18], [4, 17], [4, 17], [5, 16], [6, 15], [7, 14], [7, 14], [0, -1],
];
// how far down the glaze runs in each column (row index), and which glaze: g green, c cream
const JDRIP = [0, 0, 10, 11, 9, 7, 7, 5, 7, 6, 5, 6, 7, 5, 7, 6, 7, 10, 11, 9, 0, 0];
const JGLAZE = '..gggcc.gg.cc.ggccgg..';
const JC = { K: '#2a1810', a: '#f2b24a', h: '#ffd98a', A: '#dc8c22', D: '#b0661a', d: '#7c431a', dd: '#5e3214', G: '#479c58', g: '#2f7146', C: '#f3e6c0', c: '#cbb78c' };
let jarBody: HTMLCanvasElement | null = null;
const bakeJar = () => {
  const [cv, c] = canvasOf(JW, JH);
  const inside = (x: number, r: number) => { const s = JSPAN[r]; return !!s && x >= s[0] && x <= s[1]; };
  for (let r = 0; r < JH; r++) for (let x = 0; x < JW; x++) {
    if (!inside(x, r)) {
      if (inside(x - 1, r) || inside(x + 1, r) || inside(x, r - 1) || inside(x, r + 1)) R(c, x, r, 1, 1, JC.K);
      continue;
    }
    const s = JSPAN[r];
    const a = s ? s[0] : 0, b = s ? s[1] : 0;
    let col = JC.A;
    if (r === 1) col = x <= a + 1 ? JC.h : x >= b - 1 ? JC.A : JC.a; // rim
    else if (r === 2) col = x <= a ? JC.a : x >= b - 2 ? JC.D : JC.A;
    else if (r === 3) col = x >= b - 1 ? JC.dd : JC.d; // neck
    else if (r === 18) col = x >= b - 1 ? JC.c : JC.C; // foot
    else {
      const drip = JDRIP[x] ?? 0, kind = JGLAZE[x] ?? '.';
      if (r <= drip || r === 4) {
        const last = r === drip && r > 4;
        if (kind !== 'c' || r === 4) col = last || x >= b - 1 ? JC.g : JC.G; // the shoulder is all green
        else col = last ? JC.c : JC.C;
      } else if (r >= 17) col = JC.D;
      else if (x >= b - 2 || (r === 16 && x >= b - 4)) col = JC.D;
      else if (x <= a + 1) col = JC.a;
    }
    R(c, x, r, 1, 1, col);
  }
  // one glossy highlight down the left shoulder
  R(c, 4, 12, 1, 3, JC.h);
  R(c, 3, 6, 1, 2, '#8fd08a');
  return cv;
};
const JK = '#2a1810';

/** A living letterbox: a three-colour glazed jar that blinks and chews. X, Y is the top-left of its tile; the jar stands on the tile's floor and is a little bigger than the tile. */
export const paintJar = (c: Ctx, X: number, Y: number, fed: boolean, chew: number, blink: boolean, t: number) => {
  if (!jarBody) jarBody = bakeJar();
  const chewing = fed && chew > 0.004;
  const sq = chewing && chew > 0.06 ? 1 : 0; // the jar squats a pixel on each bite
  const jx = X + JDX, jy = Y + JDY;
  c.drawImage(jarBody, 0, sq, JW, JH - sq, jx, jy + sq, JW, JH - sq);
  const W = '#fff8e8', M = '#8a2a1c', T = '#f08a7a', B = '#ee8f62';
  if (chewing) {
    // eyes wide and rolled toward the full cheek, the letter still sticking out of the mouth
    const side = chew > 0.06 ? 1 : -1;
    for (const ex of [6, 13]) {
      R(c, jx + ex, jy + 8, 3, 1, JK);
      R(c, jx + ex, jy + 9, 3, 2, W);
      R(c, jx + ex + (side > 0 ? 2 : 0), jy + 9, 1, 2, JK);
    }
    // the cheek: a round bulge with a shine, on the far side from the letter
    const cx = jx + (side > 0 ? 4 : 14);
    R(c, cx + 1, jy + 11, 2, 1, JC.a); R(c, cx, jy + 12, 4, 2, JC.a); R(c, cx + 1, jy + 14, 2, 1, JC.a);
    R(c, cx + 1, jy + 12, 1, 1, JC.h);
    R(c, cx + 1, jy + 15, 2, 1, JC.D); R(c, cx + (side > 0 ? 4 : -1), jy + 12, 1, 2, JC.D);
    // the envelope sticking out of the corner of the mouth
    paintLetter(c, jx + (side > 0 ? 16 : 6), jy + 16, side > 0 ? 0.39 : -0.39);
    R(c, jx + (side > 0 ? 9 : 10), jy + 12, 3, 2, JK);
    R(c, jx + (side > 0 ? 8 : 13), jy + 12, 1, 1, JK);
  } else if (fed) {
    // content: eyes shut in two arcs, a smile, warm cheeks
    for (const ex of [6, 13]) {
      R(c, jx + ex, jy + 10, 1, 1, JK);
      R(c, jx + ex + 1, jy + 9, 2, 1, JK);
      R(c, jx + ex + 3, jy + 10, 1, 1, JK);
    }
    R(c, jx + 8, jy + 12, 1, 1, JK); R(c, jx + 13, jy + 12, 1, 1, JK);
    R(c, jx + 9, jy + 13, 4, 1, JK);
    R(c, jx + 4, jy + 12, 3, 1, B); R(c, jx + 15, jy + 12, 3, 1, B);
  } else {
    // waiting: heavy half-lids, mouth hanging open
    for (const ex of [5, 13]) {
      if (blink) R(c, jx + ex, jy + 10, 4, 1, JK);
      else {
        R(c, jx + ex, jy + 9, 4, 1, JK);
        R(c, jx + ex, jy + 10, 4, 1, W);
        R(c, jx + ex + 1, jy + 10, 2, 1, JK);
      }
    }
    R(c, jx + 4, jy + 10, 1, 1, JK); R(c, jx + 17, jy + 10, 1, 1, JK); // drooping outer corners
    R(c, jx + 10, jy + 12, 2, 1, JK);
    R(c, jx + 9, jy + 13, 4, 2, JK);
    R(c, jx + 10, jy + 15, 2, 1, JK);
    R(c, jx + 10, jy + 13, 2, 1, M);
    R(c, jx + 10, jy + 14, 2, 1, T);
    // the sign above it: a letter, please
    const bob = Math.round(Math.sin(t * 3 + X) * 1.5);
    envelope(c, X + 2, Y - 15 + bob);
    R(c, X + 7, Y - 8 + bob, 2, 1, ENV_EDGE);
  }
};

/* ---------- kite and letter ---------- */

export const paintKite = (c: Ctx, X: number, Y: number, t: number, small = false) => {
  const A = small ? 4 : 6, top = A, bot = small ? 7 : 10;
  const y0 = Y - (small ? 6 : 9);
  // two ribbons, two pixels wide, ink-edged where they leave the kite
  const ty = y0 + top + bot + 1, len = small ? 8 : 12;
  for (let i = 0; i < len; i++) {
    const wr = Math.round(Math.sin(t * 5 + i * 0.7) * (0.6 + i * 0.22));
    const wg = Math.round(Math.sin(t * 5 + i * 0.7 + 1.6) * (0.6 + i * 0.2));
    if (i < 4) { R(c, X - 3 + wr, ty + i, 4, 1, PAL.ink); R(c, X + wg, ty + i, 4, 1, PAL.ink); }
    if (i < len - 2) { R(c, X + 1 + wg, ty + i, 2, 1, i % 4 === 1 ? PAL.goldDark : PAL.gold); }
    R(c, X - 2 + wr, ty + i, 2, 1, i % 4 === 3 ? PAL.redDark : PAL.red);
  }
  if (small) {
    // the mail it carries, tied to the string
    const ex = X - 8, ey = ty + 2;
    R(c, X - 2, ty + 1, 1, 2, PAL.paperShade);
    R(c, ex, ey, 6, 4, ENV_EDGE);
    R(c, ex + 1, ey + 1, 4, 2, PAL.paper);
    R(c, ex + 1, ey + 1, 1, 1, ENV_V); R(c, ex + 4, ey + 1, 1, 1, ENV_V);
    R(c, ex + 2, ey + 2, 2, 1, ENV_SEAL);
  }
  for (let r = 0; r <= top + bot; r++) {
    const hw = r <= top ? r : Math.round((A * (top + bot - r)) / bot);
    const yy = y0 + r;
    R(c, X - hw - 1, yy, hw * 2 + 3, 1, PAL.ink);
    if (hw > 0) {
      const upper = r <= top;
      R(c, X - hw, yy, hw, 1, upper ? PAL.redLight : PAL.red);
      R(c, X + 1, yy, hw, 1, upper ? PAL.red : PAL.redDark);
      // dithered step between the facets
      if (!upper && hw > 1 && r % 2 === 0) R(c, X - hw, yy, 1, 1, PAL.redDark);
      if (upper && hw > 2 && r % 2 === 1) R(c, X + hw, yy, 1, 1, PAL.redDark);
    }
    R(c, X, yy, 1, 1, PAL.gold);
  }
  R(c, X, y0 - 1, 1, 1, PAL.ink);
  R(c, X, y0 + top + bot + 1, 1, 1, PAL.ink);
  R(c, X - A, y0 + top, A * 2 + 1, 1, PAL.gold);
  R(c, X - A, y0 + top, 1, 1, PAL.goldDark); R(c, X + A, y0 + top, 1, 1, PAL.goldDark);
  R(c, X, y0 + top, 1, 1, '#fff2c0');
  R(c, X, y0, 1, 1, PAL.goldDark);
};

/** The thrown letter: a sealed envelope turning end over end, in sixteen crisp steps. */
export function paintLetter(c: Ctx, X: number, Y: number, spin: number) {
  const a = Math.round(spin / (Math.PI / 8)) * (Math.PI / 8);
  const ca = Math.cos(a), sa = Math.sin(a);
  for (let dy = -7; dy <= 7; dy++) {
    let runK = '', runX = 0;
    for (let dx = -7; dx <= 8; dx++) {
      let k = '';
      if (dx <= 7) {
        const u = (dx + 0.5) * ca + (dy + 0.5) * sa, v = -(dx + 0.5) * sa + (dy + 0.5) * ca;
        k = envAt(Math.floor(u + EW / 2), Math.floor(v + EH / 2));
      }
      if (k !== runK) {
        if (runK) R(c, X + runX, Y + dy, dx - runX, 1, runK);
        runK = k;
        runX = dx;
      }
    }
  }
}
