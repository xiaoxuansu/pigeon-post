// Architecture, plants, materials: the scenery layer and the layer the courier touches.
import { PAL, R, U, VH, VW, canvasOf, hash, text, textWidth } from './base';
import type { Ctx } from './base';

/* ---------- building blocks of Tang architecture ---------- */

/** A tiled roof seen from the side: a low, wide slope, eaves that lift at the ends. */
export const roof = (c: Ctx, x: number, y: number, w: number, h: number, far = false) => {
  const tile = far ? '#6a8b91' : PAL.tile;
  const light = far ? '#78999e' : PAL.tileLight;
  const dark = far ? '#55787f' : PAL.tileDark;
  for (let r = 0; r < h; r++) {
    const k = 1 - r / (h - 1 || 1);
    const inset = Math.round(Math.pow(k, 1.7) * w * 0.22);
    R(c, x + inset, y + r, w - inset * 2, 1, tile);
  }
  for (let i = 2; i < w - 2; i += 3) {
    for (let r = 0; r < h; r++) {
      const k = 1 - r / (h - 1 || 1);
      const inset = Math.round(Math.pow(k, 1.7) * w * 0.22);
      if (i > inset && i < w - inset) R(c, x + i, y + r, 1, 1, r % 4 === 3 ? dark : light);
    }
  }
  const topInset = Math.round(w * 0.22);
  R(c, x + topInset - 2, y - 2, w - topInset * 2 + 4, 3, dark); // ridge
  R(c, x + topInset - 4, y - 5, 3, 4, dark); // owl-tail finials
  R(c, x + w - topInset + 1, y - 5, 3, 4, dark);
  R(c, x - 3, y + h - 1, w + 6, 2, dark); // eave line
  R(c, x - 6, y + h - 3, 4, 2, dark); // lifted tips
  R(c, x + w + 2, y + h - 3, 4, 2, dark);
  R(c, x - 8, y + h - 5, 3, 2, dark);
  R(c, x + w + 5, y + h - 5, 3, 2, dark);
  if (!far) for (let i = 0; i < w; i += 3) R(c, x + i, y + h + 1, 2, 1, PAL.tileLight); // round tile ends
};

/** A row of bracket sets (dougong) under an eave. */
export const brackets = (c: Ctx, x: number, y: number, w: number, far = false) => {
  const red = far ? '#8a9a98' : PAL.red;
  const dk = far ? '#6f8486' : PAL.redDark;
  const jade = far ? '#7c9a9c' : PAL.jade;
  R(c, x, y, w, 2, dk);
  R(c, x, y + 7, w, 2, red);
  for (let i = 2; i < w - 8; i += 12) {
    R(c, x + i, y + 2, 9, 2, red);
    R(c, x + i + 2, y + 4, 5, 2, red);
    R(c, x + i + 3, y + 6, 3, 1, dk);
    R(c, x + i + 10, y + 3, 1, 3, jade);
  }
};

export const column = (c: Ctx, x: number, y: number, h: number, w = 5, far = false) => {
  R(c, x, y, w, h, far ? '#7f9496' : PAL.red);
  R(c, x, y, 1, h, far ? '#8fa4a4' : PAL.redLight);
  R(c, x + w - 1, y, 1, h, far ? '#6f8486' : PAL.redDark);
  if (!far) {
    R(c, x - 1, y, w + 2, 2, PAL.goldDark);
    R(c, x - 1, y + h - 3, w + 2, 3, PAL.stoneShade);
  }
};

export type Light = { x: number; y: number; r: number; col: string };

export const lantern = (c: Ctx, x: number, y: number, lights: Light[] | null, drop = 6) => {
  R(c, x + 3, y - drop, 1, drop, PAL.line);
  R(c, x + 1, y, 5, 1, PAL.goldDark);
  R(c, x, y + 1, 7, 7, '#e2401c');
  R(c, x + 2, y + 1, 3, 7, '#ff7a3a');
  R(c, x + 3, y + 2, 1, 5, '#ffd27a');
  R(c, x + 1, y + 8, 5, 1, PAL.goldDark);
  R(c, x + 3, y + 9, 1, 3, PAL.gold);
  if (lights) lights.push({ x: x + 3.5, y: y + 4, r: 26, col: '255,150,60' });
};

export const banner = (c: Ctx, x: number, y: number, col: string, len = 14) => {
  R(c, x, y, 4, len, col);
  R(c, x, y, 4, 1, PAL.goldDark);
  R(c, x + 1, y + 3, 2, 2, PAL.gold);
  R(c, x, y + len, 1, 2, col);
  R(c, x + 3, y + len, 1, 2, col);
};

export const peonies = (c: Ctx, x: number, y: number) => {
  R(c, x, y - 5, 16, 5, PAL.blue);
  R(c, x + 1, y - 4, 14, 1, '#dfe8f0');
  R(c, x - 1, y - 6, 18, 1, PAL.goldDark);
  for (let i = 0; i < 6; i++) {
    const lx = x + 1 + i * 2.5;
    R(c, lx, y - 10 - (i % 2) * 2, 4, 5 + (i % 2) * 2, i % 2 ? PAL.leaf : PAL.leafDark);
  }
  for (const [dx, dy] of [[2, -13], [7, -15], [12, -12], [5, -10], [10, -9]] as const) {
    R(c, x + dx, y + dy, 3, 3, '#e86a8a');
    R(c, x + dx + 1, y + dy, 1, 1, '#ffd0d8');
  }
};

export const blob = (c: Ctx, cx: number, cy: number, r: number, col: string) => {
  for (let dy = -r; dy <= r; dy += 2) {
    const w = Math.round(Math.sqrt(Math.max(0, r * r - dy * dy)));
    R(c, cx - w, cy + dy, w * 2, 2, col);
  }
};

/** A lychee tree in fruit: a round, heavy crown on a forked trunk. */
export const lycheeTree = (c: Ctx, x: number, y: number, s: number) => {
  const h = 26 + Math.round(hash(s, 1) * 10);
  R(c, x - 2, y - h, 5, h, PAL.woodDark);
  R(c, x - 1, y - h, 2, h, PAL.wood);
  R(c, x - 9, y - h + 4, 8, 3, PAL.woodDark);
  R(c, x + 2, y - h + 8, 9, 3, PAL.woodDark);
  const cy = y - h - 8;
  blob(c, x, cy + 4, 24, PAL.leafDark);
  blob(c, x - 15, cy + 9, 14, PAL.leafDark);
  blob(c, x + 16, cy + 10, 14, PAL.leafDark);
  blob(c, x - 4, cy - 1, 18, PAL.leaf);
  blob(c, x + 11, cy + 3, 12, PAL.leaf);
  blob(c, x - 14, cy + 5, 10, PAL.leaf);
  blob(c, x - 7, cy - 8, 9, '#5c9c62');
  for (let i = 0; i < 24; i++) {
    const fx = x + (hash(s + 3, i) - 0.5) * 54;
    const fy = cy + 4 + (hash(s + 5, i) - 0.5) * 36;
    R(c, fx, fy, 3, 3, '#d43a2f');
    R(c, fx, fy, 1, 1, '#ff9a7a');
  }
};

/* ---------- the room itself ---------- */

export type RoomView = {
  W: number;
  H: number;
  at: (x: number, y: number) => string;
  /** true when this door or bridge cell is currently solid / present */
  open: (ch: string) => boolean;
  isDoor: (ch: string) => boolean;
  isBridge: (ch: string) => boolean;
  isBox: (ch: string) => boolean;
};

/** Scenery behind the play space: never collides, always a tone quieter. */
export const bakeScenery = (v: RoomView, lights: Light[]): HTMLCanvasElement => {
  const [cv, c] = canvasOf(v.W * U, VH);
  let gate = v.W;
  for (let x = 0; x < v.W; x++) for (let y = 0; y < v.H; y++) if (v.at(x, y) === 'A' && x < gate) gate = x;
  const groundY = (x: number) => {
    for (let y = v.H - 1; y >= 0; y--) if (v.at(x, y) !== '#' && v.at(x, y) !== '^') return (y + 1) * U;
    return VH;
  };
  const gy = groundY(2);

  // the post road: grass, the outer palace wall as the gate nears, lychee orchards
  R(c, 0, gy - 7, gate * U, 7, '#5f9a58');
  R(c, 0, gy - 8, gate * U, 1, '#7fb56c');
  for (let x = 0; x < gate * U; x += 4) if (hash(x, 44) > 0.55) R(c, x, gy - 9 - hash(x, 6) * 4, 2, 3 + hash(x, 6) * 4, hash(x, 1) > 0.5 ? PAL.leaf : '#6fa35f');
  const wx = 36 * U;
  const ww = gate * U - wx;
  const wt = gy - 104;
  R(c, wx, wt, ww, gy - wt, '#ecdccb');
  R(c, wx, gy - 20, ww, 20, '#d6c4ad');
  R(c, wx, gy - 21, ww, 1, PAL.stoneDark);
  for (let x = wx; x < wx + ww; x += 2) if (hash(x, 15) > 0.85) R(c, x, wt + 12 + hash(x, 19) * 60, 2, 1, '#dccab6');
  for (let x = wx + 8; x < wx + ww; x += 64) {
    column(c, x, wt + 4, gy - wt - 4, 4);
    lantern(c, x + 18, wt + 22, lights, 8);
    lantern(c, x + 42, wt + 22, lights, 8);
  }
  R(c, wx, wt + 12, ww, 2, PAL.redDark);
  for (let x = wx - 6; x < wx + ww; x += 200) roof(c, x, wt - 10, 196, 12);
  for (let x = 12; x < gate - 1; x += 5) {
    const tx = x * U + hash(x, 2) * 30;
    lycheeTree(c, tx, gy - 4, x);
  }
  lycheeTree(c, 1.2 * U, gy - 4, 99);
  // relay station where the horse waits
  const sx = 4 * U;
  R(c, sx - 6, gy - 46, 112, 46, PAL.wallShade);
  R(c, sx - 6, gy - 12, 112, 12, PAL.stoneShade);
  for (let i = 0; i < 5; i++) column(c, sx - 4 + i * 26, gy - 46, 46, 4);
  brackets(c, sx - 10, gy - 55, 120);
  roof(c, sx - 22, gy - 72, 144, 15);
  R(c, sx + 26, gy - 40, 18, 9, PAL.woodDark);
  text(c, 'POST', sx + 28, gy - 38, PAL.gold);
  lantern(c, sx + 8, gy - 40, lights);
  lantern(c, sx + 84, gy - 40, lights);
  for (let i = 0; i < 3; i++) R(c, sx + 124 + i * 14, gy - 12, 2, 12, PAL.woodDark); // hitching rail
  R(c, sx + 122, gy - 10, 32, 2, PAL.wood);

  // the palace: a continuous hall behind the play space
  const px0 = (gate + 1) * U;
  const pw = v.W * U - px0;
  const pgy = groundY(gate + 4);
  R(c, px0, 96, pw, pgy - 96, '#e6dcc8');
  for (let x = px0; x < px0 + pw; x += 2) if (hash(x, 5) > 0.82) R(c, x, 100 + hash(x, 9) * (pgy - 110), 2, 1, '#d9cdb6');
  R(c, px0, pgy - 26, pw, 26, '#d2c5ab'); // dado
  R(c, px0, pgy - 27, pw, 1, PAL.stoneDark);
  for (let x = px0 + 20; x < px0 + pw; x += 96) {
    column(c, x, 110, pgy - 110, 6);
    // lattice windows between the columns
    if (x + 96 < px0 + pw) {
      R(c, x + 24, 142, 52, 62, '#8f2414');
      R(c, x + 27, 145, 46, 56, '#f6c666');
      R(c, x + 27, 145, 46, 18, '#fbd98a');
      for (let i = 0; i < 46; i += 4) R(c, x + 27 + i, 145, 1, 56, '#b2501e');
      for (let i = 0; i < 56; i += 5) R(c, x + 27, 145 + i, 46, 1, '#b2501e');
      R(c, x + 49, 145, 2, 56, '#8f2414');
      lights.push({ x: x + 50, y: 172, r: 52, col: '255,190,90' });
    }
  }
  R(c, px0, 108, pw, 4, PAL.redDark); // tie beam
  brackets(c, px0, 99, pw);
  for (let x = px0 + 44; x < px0 + pw; x += 96) {
    lantern(c, x, 122, lights, 10);
    lantern(c, x + 48, 122, lights, 10);
    banner(c, x + 22, 114, [PAL.jade, PAL.blue, '#e2a23a', '#b84a6a'][Math.floor(hash(x, 12) * 4)] ?? PAL.jade);
  }
  // the great roof above the hall, broken into bays
  for (let x = px0 - 10; x < px0 + pw; x += 320) roof(c, x, 70, 310, 28);
  for (let x = px0 + 60; x < px0 + pw; x += 150) if (hash(x, 70) > 0.35) peonies(c, x, pgy);
  return cv;
};

/** Everything the courier can touch. Re-baked when a door or a bridge changes. */
export const bakeTiles = (v: RoomView): HTMLCanvasElement => {
  const [cv, c] = canvasOf(v.W * U, VH);
  let gate = v.W;
  for (let x = 0; x < v.W; x++) for (let y = 0; y < v.H; y++) if (v.at(x, y) === 'A' && x < gate) gate = x;
  const sol = (x: number, y: number) => v.at(x, y) === '#';
  for (let y = 0; y < v.H; y++) {
    for (let x = 0; x < v.W; x++) {
      const ch = v.at(x, y);
      const X = x * U;
      const Y = y * U;
      if (ch === '#') {
        const top = !sol(x, y - 1);
        const colHeight = (() => {
          let n = 0;
          for (let yy = y; yy >= 0 && sol(x, yy); yy--) n++;
          for (let yy = y + 1; yy < v.H && sol(x, yy); yy++) n++;
          return n;
        })();
        const thin = !sol(x - 1, y) && !sol(x + 1, y);
        const floor = y >= v.H - 2 && (sol(x - 1, y) || sol(x + 1, y) || v.at(x - 1, y) === '^' || v.at(x + 1, y) === '^');
        const stele = thin && top && (sol(x - 1, y + 1) || sol(x + 1, y + 1));
        if (stele) {
          // a carved way-stone on the road
          R(c, X + 3, Y + 3, U - 6, U - 3, PAL.stone);
          R(c, X + 4, Y + 1, U - 8, 2, PAL.stone);
          R(c, X + 3, Y + 3, 2, U - 3, PAL.stoneLight);
          R(c, X + U - 5, Y + 3, 2, U - 3, PAL.stoneShade);
          R(c, X + 1, Y + U - 2, U - 2, 2, PAL.stoneShade);
          for (const dy of [5, 8, 11]) R(c, X + 6, Y + dy, 4, 1, PAL.stoneDark);
          R(c, X + 7, Y + 4, 2, 9, PAL.stoneDark);
        } else if (thin && colHeight >= 8) {
          // a palace wall seen end-on: white plaster in a vermilion frame
          R(c, X, Y, U, U, PAL.wall);
          R(c, X, Y, 3, U, PAL.red);
          R(c, X + U - 3, Y, 3, U, PAL.red);
          R(c, X + 3, Y, 1, U, PAL.redDark);
          R(c, X + U - 4, Y, 1, U, PAL.wallShade);
          if (y % 5 === 0) R(c, X, Y, U, 3, PAL.red);
          if (y % 5 === 0) R(c, X, Y + 3, U, 1, PAL.redDark);
          if (!sol(x, y + 1)) {
            R(c, X - 3, Y + U - 6, U + 6, 6, PAL.tileDark);
            R(c, X - 5, Y + U - 8, U + 10, 3, PAL.tile);
            R(c, X - 1, Y + U - 1, U + 2, 1, PAL.goldDark);
          }
        } else if (thin && colHeight >= 3) {
          // a lacquered beam or pillar
          R(c, X, Y, U, U, PAL.red);
          R(c, X, Y, 2, U, PAL.redLight);
          R(c, X + U - 2, Y, 2, U, PAL.redDark);
          if (y % 3 === 0) R(c, X, Y + 6, U, 3, PAL.goldDark);
          if (y % 3 === 0) R(c, X + 6, Y + 6, 4, 3, PAL.gold);
          if (top) R(c, X - 2, Y, U + 4, 3, PAL.goldDark);
          if (!sol(x, y + 1) && !v.isDoor(v.at(x, y + 1))) R(c, X - 2, Y + U - 3, U + 4, 3, PAL.goldDark);
        } else if (floor && x < gate) {
          R(c, X, Y, U, U, PAL.earth);
          for (let i = 0; i < 5; i++) R(c, X + hash(x * 9 + i, y) * 14, Y + 4 + hash(x, y * 7 + i) * 10, 2, 1, PAL.earthDark);
          if (top) {
            R(c, X, Y, U, 3, PAL.earthLight);
            R(c, X, Y + 3, U, 1, PAL.earthDark);
            if (hash(x, 31) > 0.55) R(c, X + hash(x, 4) * 12, Y - 2, 1, 2, PAL.leaf);
          }
        } else if (floor) {
          R(c, X, Y, U, U, PAL.stone);
          R(c, X, Y + 8, U, 1, PAL.stoneShade);
          R(c, X + ((y % 2) * 8), Y, 1, 8, PAL.stoneShade);
          R(c, X + (((y + 1) % 2) * 8), Y + 8, 1, 8, PAL.stoneShade);
          if (top) {
            R(c, X, Y, U, 3, PAL.stoneLight);
            R(c, X, Y + 3, U, 1, PAL.stoneDark);
          }
        } else if (y <= 3) {
          // the underside of a great eave
          R(c, X, Y, U, U, PAL.tile);
          for (let i = 1; i < U; i += 3) R(c, X + i, Y, 1, U - 4, PAL.tileLight);
          R(c, X, Y + U - 4, U, 4, PAL.redDark);
          R(c, X + 2, Y + U - 3, 5, 2, PAL.red);
          R(c, X + 10, Y + U - 3, 4, 2, PAL.jade);
          if (!sol(x - 1, y)) R(c, X - 5, Y + U - 8, 6, 3, PAL.tileDark);
          if (!sol(x + 1, y)) R(c, X + U - 1, Y + U - 8, 6, 3, PAL.tileDark);
        } else {
          // a white marble terrace
          R(c, X, Y, U, U, PAL.wall);
          R(c, X, Y + U - 1, U, 1, PAL.wallShade);
          if (hash(x, y) > 0.6) R(c, X + 3, Y + 6, 8, 1, PAL.wallShade);
          if (!sol(x - 1, y)) R(c, X, Y, 2, U, '#fffaf0');
          if (!sol(x + 1, y)) R(c, X + U - 2, Y, 2, U, PAL.stoneShade);
          if (top) {
            R(c, X - (sol(x - 1, y) ? 0 : 2), Y, U + (sol(x + 1, y) ? 0 : 2) + (sol(x - 1, y) ? 0 : 2), 4, PAL.stoneLight);
            R(c, X, Y + 4, U, 1, PAL.stoneDark);
            R(c, X + 3, Y + 6, 10, 2, PAL.stoneShade); // carved band
          }
        }
      } else if (ch === '=') {
        R(c, X, Y, U, 4, PAL.red);
        R(c, X, Y, U, 1, PAL.redLight);
        R(c, X, Y + 4, U, 1, PAL.redDark);
        R(c, X + 5, Y + 5, 6, 2, PAL.redDark);
        R(c, X + 7, Y + 7, 2, 2, PAL.redDark);
      } else if (ch === 'l') {
        R(c, X + 3, Y, 2, U, PAL.woodDark);
        R(c, X + 11, Y, 2, U, PAL.woodDark);
        R(c, X + 3, Y + 3, 10, 2, PAL.wood);
        R(c, X + 3, Y + 11, 10, 2, PAL.wood);
      } else if (v.isDoor(ch) && v.open(ch)) {
        R(c, X + 1, Y, U - 2, U, '#b5301a');
        R(c, X + 1, Y, 2, U, PAL.redLight);
        R(c, X + U - 3, Y, 2, U, PAL.redDark);
        for (const dy of [3, 11]) for (const dx of [5, 10]) R(c, X + dx, Y + dy, 2, 2, PAL.gold);
        if (v.at(x, y + 1) === '#' ) R(c, X + 7, Y + 2, 2, 6, PAL.goldDark);
      } else if (v.isBridge(ch) && v.open(ch)) {
        R(c, X, Y, U, 4, PAL.red);
        R(c, X, Y, U, 1, PAL.redLight);
        R(c, X, Y + 4, U, 1, PAL.redDark);
        if (x % 3 === 0) {
          R(c, X + 6, Y - 9, 3, 9, PAL.red);
          R(c, X + 5, Y - 11, 5, 2, PAL.goldDark);
        }
        R(c, X, Y - 6, U, 1, PAL.redDark);
      } else if (ch === 'E') {
        // the far door, thrown open, light pouring out
        R(c, X - 10, Y - 34, 36, 50, PAL.redDark);
        R(c, X - 7, Y - 31, 30, 47, '#fff0b8');
        R(c, X - 3, Y - 27, 22, 43, '#fffbe6');
        R(c, X - 14, Y - 31, 7, 47, '#d8521f');
        R(c, X + 23, Y - 31, 7, 47, '#d8521f');
        for (const dy of [-24, -12, 0, 10]) {
          R(c, X - 12, Y + dy, 2, 2, PAL.gold);
          R(c, X + 26, Y + dy, 2, 2, PAL.gold);
        }
        R(c, X - 14, Y - 38, 44, 5, PAL.goldDark);
      } else if (ch === 'L') {
        R(c, X + 2, Y + 9, 12, 7, PAL.wood);
        R(c, X + 3, Y + 6, 9, 4, PAL.paper);
        R(c, X + 5, Y + 4, 8, 3, '#fffaf0');
        R(c, X + 8, Y + 5, 2, 1, PAL.red);
      }
    }
  }
  return cv;
};

/** Water, steam and wind: the parts of the room that move. */
export const paintWater = (c: Ctx, v: RoomView, camPx: number, t: number, sx: number, sy: number) => {
  const x0 = Math.floor(camPx / U) - 1;
  for (let x = x0; x < x0 + 43; x++) {
    for (let y = 0; y < v.H; y++) {
      if (v.at(x, y) !== '^') continue;
      const X = x * U - camPx + sx;
      const Y = y * U + sy;
      const hot = x > 80;
      const surface = v.at(x, y - 1) !== '^';
      R(c, X, Y, U, U, hot ? PAL.spring : PAL.water);
      if (surface) {
        const wob = Math.round(Math.sin(t * 2.2 + x * 0.9) * 1.5);
        R(c, X, Y + 2 + wob, U, 2, hot ? '#c9f4ea' : PAL.waterLight);
        R(c, X + ((Math.floor(t * 6) + x * 5) % 16), Y + 7, 4, 1, hot ? '#a9ecdf' : '#62b6c0');
        if (hot) {
          for (let i = 0; i < 2; i++) {
            const k = (t * 0.35 + hash(x, i) + i * 0.5) % 1;
            c.globalAlpha = 0.5 * (1 - k);
            R(c, X + hash(x, i + 3) * 12 + Math.sin(t + x + i) * 3, Y - k * 46, 3 + k * 5, 3 + k * 3, '#ffffff');
            c.globalAlpha = 1;
          }
        }
      } else R(c, X, Y, U, U, hot ? '#3f9f98' : '#2f7c8a');
    }
  }
};

export const paintFlow = (c: Ctx, X: number, Y: number, fx: number, fy: number, seed: number, t: number, up: boolean) => {
  if (up) {
    for (let i = 0; i < 2; i++) {
      const k = (t * 0.7 + hash(seed, i)) % 1;
      c.globalAlpha = 0.5 * Math.sin(k * Math.PI);
      const bx = X + hash(seed, i + 5) * 10 + Math.sin(t * 2 + seed) * 3;
      const by = Y + U - k * U * 2;
      const sz = 5 + k * 6;
      R(c, bx, by, sz, sz - 2, '#ffffff');
      R(c, bx + 2, by - 2, sz - 4, 2, '#ffffff');
      R(c, bx - 2, by + 2, 2, sz - 6, '#fff3e0');
    }
  } else {
    const k = (t * 0.9 + hash(seed, 1)) % 1;
    c.globalAlpha = 0.5 * Math.sin(k * Math.PI);
    const dx = Math.sign(fx) * (k - 0.5) * U * 1.6;
    R(c, X + 8 + dx, Y + 3 + hash(seed, 2) * 10, 7, 1, '#fff6e0');
  }
  c.globalAlpha = 1;
  void fy;
};

