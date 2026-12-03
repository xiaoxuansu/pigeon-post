// The look of the Tang age, drawn in code: nothing here is a sprite, every
// shape is built from rectangles. Strictly flat side view — depth comes only
// from layers that scroll at different speeds, never from perspective.
// Style source: refs/candidates/flat_tang_a1.png.

export type Ctx = CanvasRenderingContext2D;
export const VW = 640;
export const VH = 352;
const U = 16;

export const PAL = {
  ink: '#1a1420',
  line: '#2b2030',
  red: '#c8371b',
  redDark: '#8f2414',
  redLight: '#e8582c',
  gold: '#f2c14e',
  goldDark: '#b98420',
  wall: '#efe6d6',
  wallShade: '#d8cab2',
  stone: '#cdbf9f',
  stoneLight: '#e6dcc2',
  stoneShade: '#a8987a',
  stoneDark: '#7d6e58',
  tile: '#3d444d',
  tileLight: '#59626d',
  tileDark: '#24292f',
  wood: '#7a4a2a',
  woodDark: '#55321b',
  earth: '#c2915c',
  earthLight: '#dcae76',
  earthDark: '#8c6540',
  leaf: '#3f7a4a',
  leafDark: '#2a5738',
  jade: '#2f8f84',
  blue: '#4f7fb3',
  water: '#3d93a0',
  waterLight: '#7fd0d4',
  spring: '#55bdb4',
  paper: '#f6ecd4',
  paperShade: '#e2d3b0',
};

const R = (c: Ctx, x: number, y: number, w: number, h: number, col: string) => {
  c.fillStyle = col;
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};
const hash = (a: number, b = 0) => {
  let h = (a * 374761393 + b * 668265263) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const canvasOf = (w: number, h: number): [HTMLCanvasElement, Ctx] => {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d');
  if (!c) throw new Error('no 2d context');
  return [cv, c];
};

/* ---------- a 3 x 5 pixel alphabet ---------- */

const GLYPHS: Record<string, string> = {
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111',
  F: '111100110100100', G: '011100101101011', H: '101101111101101', I: '111010010010111', J: '001001001101010',
  K: '101101110101101', L: '100100100100111', M: '101111111101101', N: '110101101101101', O: '010101101101010',
  P: '110101110100100', Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010',
  U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101', Y: '101101010010010',
  Z: '111001010100111', '0': '111101101101111', '1': '010110010010111', '2': '110001010100111', '3': '110001010001110',
  '4': '101101111001001', '5': '111100110001110', '6': '011100110101010', '7': '111001010010010', '8': '010101010101010',
  '9': '010101011001110', '.': '000000000000010', ',': '000000000010100', ':': '000010000010000', '-': '000000111000000',
  '/': '001001010100100', '!': '010010010000010', '?': '110001010000010', "'": '010010000000000', '%': '101001010100101',
  '←': '001010100010001', '→': '100010001010100', '↑': '010111010010010', '↓': '010010010111010',
  '(': '001010010010001', ')': '100010010010100', '+': '000010111010000', '·': '000000010000000',
};
export const textWidth = (s: string, scale = 1) => s.length * 4 * scale - scale;
export const text = (c: Ctx, s: string, x: number, y: number, col: string, scale = 1, align: 'left' | 'center' | 'right' = 'left') => {
  const up = s.toUpperCase();
  let ox = align === 'left' ? x : align === 'center' ? x - textWidth(up, scale) / 2 : x - textWidth(up, scale);
  ox = Math.round(ox);
  c.fillStyle = col;
  for (const ch of up) {
    const g = GLYPHS[ch];
    if (g) for (let i = 0; i < 15; i++) if (g[i] === '1') c.fillRect(ox + (i % 3) * scale, y + Math.floor(i / 3) * scale, scale, scale);
    ox += 4 * scale;
  }
};

/* ---------- building blocks of Tang architecture ---------- */

/** A tiled roof seen from the side: a low, wide slope, eaves that lift at the ends. */
const roof = (c: Ctx, x: number, y: number, w: number, h: number, far = false) => {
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
const brackets = (c: Ctx, x: number, y: number, w: number, far = false) => {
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

const column = (c: Ctx, x: number, y: number, h: number, w = 5, far = false) => {
  R(c, x, y, w, h, far ? '#7f9496' : PAL.red);
  R(c, x, y, 1, h, far ? '#8fa4a4' : PAL.redLight);
  R(c, x + w - 1, y, 1, h, far ? '#6f8486' : PAL.redDark);
  if (!far) {
    R(c, x - 1, y, w + 2, 2, PAL.goldDark);
    R(c, x - 1, y + h - 3, w + 2, 3, PAL.stoneShade);
  }
};

export type Light = { x: number; y: number; r: number; col: string };

const lantern = (c: Ctx, x: number, y: number, lights: Light[] | null, drop = 6) => {
  R(c, x + 3, y - drop, 1, drop, PAL.line);
  R(c, x + 1, y, 5, 1, PAL.goldDark);
  R(c, x, y + 1, 7, 7, '#e2401c');
  R(c, x + 2, y + 1, 3, 7, '#ff7a3a');
  R(c, x + 3, y + 2, 1, 5, '#ffd27a');
  R(c, x + 1, y + 8, 5, 1, PAL.goldDark);
  R(c, x + 3, y + 9, 1, 3, PAL.gold);
  if (lights) lights.push({ x: x + 3.5, y: y + 4, r: 26, col: '255,150,60' });
};

const banner = (c: Ctx, x: number, y: number, col: string, len = 14) => {
  R(c, x, y, 4, len, col);
  R(c, x, y, 4, 1, PAL.goldDark);
  R(c, x + 1, y + 3, 2, 2, PAL.gold);
  R(c, x, y + len, 1, 2, col);
  R(c, x + 3, y + len, 1, 2, col);
};

const peonies = (c: Ctx, x: number, y: number) => {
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

const blob = (c: Ctx, cx: number, cy: number, r: number, col: string) => {
  for (let dy = -r; dy <= r; dy += 2) {
    const w = Math.round(Math.sqrt(Math.max(0, r * r - dy * dy)));
    R(c, cx - w, cy + dy, w * 2, 2, col);
  }
};

/** A lychee tree in fruit: a round, heavy crown on a forked trunk. */
const lycheeTree = (c: Ctx, x: number, y: number, s: number) => {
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

/* ---------- far layers (tileable strips, scrolled slower than the room) ---------- */

export type Backdrop = { sky: HTMLCanvasElement; far: HTMLCanvasElement; mid: HTMLCanvasElement; fore: HTMLCanvasElement };

export const bakeBackdrop = (): Backdrop => {
  const [sky, s] = canvasOf(VW, VH);
  const bands: [number, string][] = [[0, '#de7468'], [22, '#e68268'], [46, '#ee9368'], [72, '#f4a56a'], [100, '#f8b86e'], [130, '#fbca78'], [160, '#fddc8c'], [194, '#feeaa8']];
  bands.forEach(([y, col], i) => {
    const next = bands[i + 1]?.[0] ?? VH;
    R(s, 0, y, VW, next - y, col);
    for (let x = 0; x < VW; x += 2) if (hash(x, y) > 0.5) R(s, x, y - 1 - Math.floor(hash(x, y + 7) * 3), 2, 1, col); // dithered edge
  });
  // the sun, low behind Mount Li
  R(s, 300, 168, 44, 44, '#fff3c4');
  R(s, 294, 176, 56, 28, '#fff3c4');
  R(s, 306, 162, 32, 56, '#fff3c4');
  for (let i = 0; i < 7; i++) {
    const cx = hash(i, 91) * VW;
    const cy = 30 + hash(i, 17) * 110;
    const w = 50 + hash(i, 5) * 80;
    R(s, cx, cy, w, 3, 'rgba(255,220,180,0.7)');
    R(s, cx + 10, cy - 2, w * 0.6, 2, 'rgba(255,224,190,0.5)');
    R(s, cx + 6, cy + 3, w * 0.7, 2, 'rgba(226,128,120,0.45)');
  }

  const [far, f] = canvasOf(VW, VH);
  const ridge = (base: number, amp: number, seed: number, col: string, top: string) => {
    for (let x = 0; x < VW; x += 2) {
      const a = (x / VW) * Math.PI * 2;
      const y = base - amp * (0.5 + 0.5 * Math.sin(a * 2 + seed)) - amp * 0.45 * Math.sin(a * 5 + seed * 2.3) - amp * 0.2 * Math.sin(a * 11 + seed);
      const yy = Math.round(y / 2) * 2;
      R(f, x, yy, 2, VH - yy, col);
      R(f, x, yy, 2, 2, top);
    }
  };
  ridge(214, 46, 1.2, '#6fb0ae', '#8cc6c0');
  ridge(236, 34, 4.1, '#4f9499', '#63a8aa');
  // a pagoda on the ridge
  const pg = (x: number, y: number, col: string) => {
    R(f, x + 9, y - 16, 2, 16, col);
    for (let i = 0; i < 6; i++) {
      R(f, x + 6 - i, y + i * 12, 8 + i * 2, 9, col);
      R(f, x + 1 - i * 1.5, y + i * 12 + 8, 18 + i * 3, 3, col);
      R(f, x - 1 - i * 1.5, y + i * 12 + 7, 2, 2, col);
      R(f, x + 19 + i * 1.5, y + i * 12 + 7, 2, 2, col);
    }
  };
  pg(430, 150, '#6f8298');
  ridge(262, 24, 2.6, '#377b84', '#468c93');

  // middle distance: other halls of the palace, one misty tone, then a tree line
  const [mid, m] = canvasOf(VW, VH);
  const hall = (x: number, y: number, w: number, tiers: number) => {
    for (let t = 0; t < tiers; t++) {
      const tw = w - t * 26;
      const tx = x + t * 13;
      const ty = y - t * 34;
      roof(m, tx, ty, tw, 13, true);
      brackets(m, tx + 6, ty + 15, tw - 12, true);
      R(m, tx + 8, ty + 24, tw - 16, 12, '#a9b9b4');
      for (let i = 0; i < tw - 16; i += 14) column(m, tx + 8 + i, ty + 24, 12, 3, true);
    }
    R(m, x - 4, y + 36, w + 8, VH, '#8fa6a4');
  };
  hall(20, 226, 150, 2);
  hall(236, 240, 110, 1);
  hall(400, 220, 190, 2);
  for (let x = -10; x < VW + 20; x += 13) blob(m, x + hash(x, 2) * 6, 290 + hash(x, 7) * 8, 12 + hash(x, 3) * 8, x % 2 ? '#3f7a78' : '#357070');
  R(m, 0, 298, VW, VH - 298, '#357070');

  // nearest of all: dark leaves along the bottom edge, in front of everything
  const [fore, g] = canvasOf(VW, VH);
  for (let i = 0; i < 10; i++) {
    // low, soft clumps of leaves: they frame the road and never hide it
    const cx = hash(i, 3) * VW;
    const r = 7 + hash(i, 8) * 6;
    blob(g, cx, VH + 2, r, PAL.ink);
    blob(g, cx + r, VH + 4, r * 0.8, PAL.ink);
    blob(g, cx - r * 0.8, VH + 5, r * 0.7, PAL.ink);
    R(g, cx - 1, VH - r - 3, 2, 4, PAL.ink);
    R(g, cx + r - 2, VH - r, 2, 3, PAL.ink);
  }
  R(g, 0, VH - 3, VW, 3, PAL.ink);
  return { sky, far, mid, fore };
};

const strip = (c: Ctx, cv: HTMLCanvasElement, offset: number) => {
  const o = ((Math.round(offset) % VW) + VW) % VW;
  c.drawImage(cv, -o, 0);
  c.drawImage(cv, VW - o, 0);
};

export const paintBackdrop = (c: Ctx, b: Backdrop, camPx: number) => {
  c.drawImage(b.sky, 0, 0);
  strip(c, b.far, camPx * 0.08);
  strip(c, b.mid, camPx * 0.25);
};
export const paintForeground = (c: Ctx, b: Backdrop, camPx: number) => strip(c, b.fore, camPx * 1.35);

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

/* ---------- the cast ---------- */

export type PigeonPose = { x: number; y: number; facing: number; squash: number; lean: number; phase: number; moving: boolean; grounded: boolean; mounted: boolean; charging: boolean; kite: boolean; climbing: boolean };

/** The courier in Tang dress: black futou cap, round-collared robe, red satchel. */
export const paintPigeon = (c: Ctx, p: PigeonPose) => {
  const sy = 1 + p.squash;
  const sxk = 1 - p.squash * 0.7;
  const f = p.facing;
  // local pixels: x forward, y up from the feet; lean shears with height
  const P = (lx: number, ly: number, w: number, h: number, col: string) => {
    const shear = p.lean * (ly + h / 2) * 0.16;
    const x0 = f > 0 ? lx : -lx - w;
    R(c, p.x + x0 * sxk + shear * f * (f > 0 ? 1 : 1), p.y - (ly + h) * sy, Math.max(1, w * sxk), Math.max(1, h * sy), col);
  };
  const swing = p.moving && p.grounded ? Math.sin(p.phase * Math.PI * 2) : 0;
  if (!p.mounted) {
    const tuck = p.grounded ? 0 : 2;
    if (p.climbing) {
      P(-3, 1 + (Math.sin(p.phase * 12) > 0 ? 2 : 0), 2, 3, '#e8883a');
      P(1, 1 + (Math.sin(p.phase * 12) > 0 ? 0 : 2), 2, 3, '#e8883a');
    } else {
      P(-3 + swing * 3, tuck, 2, 4 - tuck, '#e8883a');
      P(1 - swing * 3, tuck, 2, 4 - tuck, '#e8883a');
      P(-3 + swing * 3, tuck, 3, 1, '#c96a24');
      P(1 - swing * 3, tuck, 3, 1, '#c96a24');
    }
  }
  // tail feathers, robe, belt
  P(-7, 6, 4, 3, '#5f6c80');
  P(-8, 5, 3, 2, '#4d5868');
  P(-5, 3, 10, 9, '#2f7a76');
  P(-5, 3, 10, 2, '#1f5a58');
  P(-5, 3, 2, 9, '#49958f');
  P(-5, 8, 10, 1, PAL.line);
  // breast and wing
  P(-4, 11, 9, 6, '#75839a');
  P(-1, 10, 6, 5, '#93a0b6');
  P(-5, 9, 5, 6, '#6c7a8f');
  P(-5, 9, 4, 1, '#566277');
  // the red strap and the satchel with its painted pebble
  P(-3, 15, 2, 2, PAL.red);
  P(-1, 13, 2, 2, PAL.red);
  P(1, 11, 2, 2, PAL.red);
  P(2, 6, 5, 5, '#8a5a34');
  P(2, 10, 5, 1, '#6d4320');
  P(2, 6, 5, 1, '#55321b');
  P(4, 7, 2, 2, '#fff6dc');
  // head
  P(-3, 17, 8, 6, '#75839a');
  P(-3, 17, 8, 1, '#5f6b80');
  P(5, 18, 3, 2, '#e8883a');
  P(5, 18, 3, 1, '#c96a24');
  P(2, 20, 2, 2, PAL.ink);
  P(3, 21, 1, 1, '#ffffff');
  // the futou cap with its two tails
  P(-4, 22, 9, 3, PAL.ink);
  P(-2, 25, 5, 2, PAL.ink);
  P(-1, 27, 3, 1, PAL.ink);
  P(-6, 21, 2, 2, PAL.ink);
  P(-7, 19, 2, 2, PAL.ink);
  // the throwing wing
  if (p.charging) {
    P(-8, 12, 4, 2, '#6c7a8f');
    P(-10, 14, 3, 2, '#6c7a8f');
    if (p.kite) {
      P(-14, 15, 5, 5, PAL.red);
      P(-13, 16, 3, 3, PAL.gold);
    } else {
      P(-13, 15, 4, 3, PAL.paper);
      P(-12, 16, 1, 1, PAL.red);
    }
  }
};

/** The relay horse: a bay with a jade saddle-cloth and a red chest tassel. */
export const paintHorse = (c: Ctx, x: number, y: number, facing: number, phase: number, speed: number, grounded: boolean) => {
  const f = facing;
  const P = (lx: number, ly: number, w: number, h: number, col: string) => R(c, x + (f > 0 ? lx : -lx - w), y - ly - h, w, h, col);
  const moving = speed > 1;
  const g = phase * Math.PI * 2;
  const bob = moving && grounded ? Math.round(Math.sin(g * 2) * 1) : moving ? -1 : 0;
  const legs: [number, number][] = [[-11, 0], [-7, Math.PI], [6, Math.PI * 0.5], [10, Math.PI * 1.5]];
  for (const [lx, off] of legs) {
    const s = moving ? (grounded ? Math.sin(g + off) : off < 2 ? -0.9 : 0.9) : 0;
    const lift = moving && grounded ? Math.max(0, Math.cos(g + off)) * 3 : !grounded ? 3 : 0;
    P(lx + s * 5, lift, 3, 11 - lift, lx < 0 ? '#6d4320' : '#7a4c26');
    P(lx + s * 5, lift, 3, 2, PAL.ink);
  }
  // tail, barrel, neck, head
  P(-18, 12 + bob, 4, 3, '#3d2410');
  P(-20, 5 + bob, 3, 9, '#3d2410');
  P(-15, 10 + bob, 29, 11, '#8a5a34');
  P(-15, 19 + bob, 29, 2, '#a06a3e');
  P(-15, 10 + bob, 29, 2, '#6d4320');
  P(10, 16 + bob, 7, 12, '#8a5a34');
  P(12, 24 + bob, 11, 7, '#8a5a34');
  P(20, 23 + bob, 4, 4, '#6d4320');
  P(13, 30 + bob, 2, 3, '#6d4320');
  P(18, 27 + bob, 2, 2, PAL.ink);
  P(8, 20 + bob, 5, 10, '#3d2410'); // mane
  P(11, 29 + bob, 4, 2, '#3d2410');
  // tack: bridle, saddle-cloth, saddle, tassel
  P(16, 24 + bob, 1, 6, PAL.red);
  P(-7, 12 + bob, 15, 9, PAL.jade);
  P(-7, 12 + bob, 15, 1, PAL.gold);
  P(-7, 20 + bob, 15, 1, PAL.gold);
  P(-4, 20 + bob, 9, 3, PAL.woodDark);
  P(-5, 22 + bob, 2, 2, PAL.woodDark);
  P(5, 22 + bob, 2, 2, PAL.woodDark);
  P(11, 12 + bob, 2, 5, PAL.red);
  P(11, 10 + bob, 2, 2, PAL.gold);
};

/** A living letterbox: a three-colour glazed jar that blinks and chews. */
export const paintJar = (c: Ctx, X: number, Y: number, fed: boolean, chew: number, blink: boolean, t: number) => {
  const rows: [number, number][] = [[4, 8], [2, 12], [1, 14], [0, 16], [0, 16], [0, 16], [0, 16], [1, 14], [2, 12], [3, 10]];
  rows.forEach(([ix, w], i) => {
    R(c, X + ix, Y + 5 + i, w, 1, '#d98a1e');
    R(c, X + ix, Y + 5 + i, 2, 1, '#f2b040');
    R(c, X + ix + w - 2, Y + 5 + i, 2, 1, '#a8641a');
  });
  R(c, X + 4, Y + 15, 8, 1, '#7a4f22');
  // green and cream glaze running down from the shoulder
  for (const [dx, w, len] of [[2, 3, 3], [6, 2, 5], [10, 3, 2], [12, 2, 4]] as const) R(c, X + dx, Y + 5, w, len, '#3f9a6a');
  R(c, X + 4, Y + 6, 2, 2, '#f6ecd4');
  R(c, X + 9, Y + 5, 1, 4, '#f6ecd4');
  R(c, X + 4, Y + 3, 8, 2, '#3f9a6a');
  R(c, X + 3, Y + 1, 10, 2, '#2f7a52');
  R(c, X + 5, Y + 1, 6, 1, PAL.ink);
  if (fed) {
    // content: eyes closed in two small arcs, cheeks working while it chews
    for (const ex of [4, 9]) {
      R(c, X + ex, Y + 10, 1, 1, PAL.ink);
      R(c, X + ex + 1, Y + 9, 1, 1, PAL.ink);
      R(c, X + ex + 2, Y + 10, 1, 1, PAL.ink);
    }
    R(c, X + 6, Y + 12, 4, 1, PAL.ink);
    R(c, X + 2, Y + 11, 2, 1, '#e86a5a');
    R(c, X + 12, Y + 11, 2, 1, '#e86a5a');
    if (chew > 0.03) {
      R(c, X - 1, Y + 9, 2, 4, '#d98a1e');
      R(c, X + 15, Y + 9, 2, 4, '#a8641a');
    }
  } else {
    // waiting: sleepy lids, mouth a little open
    for (const ex of [4, 9]) {
      R(c, X + ex, Y + 9, 3, 1, PAL.ink);
      if (!blink) R(c, X + ex + 1, Y + 10, 1, 1, PAL.ink);
    }
    R(c, X + 7, Y + 12, 2, 2, '#7a2a1a');
    const bob = Math.round(Math.sin(t * 3 + X) * 1.5);
    R(c, X + 3, Y - 12 + bob, 10, 7, PAL.paper);
    R(c, X + 3, Y - 12 + bob, 10, 1, PAL.paperShade);
    R(c, X + 7, Y - 9 + bob, 2, 2, PAL.red);
    R(c, X + 7, Y - 3 + bob, 2, 2, PAL.line);
  }
};

export const paintKite = (c: Ctx, X: number, Y: number, t: number, small = false) => {
  const s = small ? 0.75 : 1;
  for (let i = 0; i < 9; i++) {
    const w = (i < 4 ? i + 1 : 9 - i) * 2.4 * s;
    R(c, X - w / 2, Y - 9 * s + i * 2 * s, w, 2 * s, i % 2 ? PAL.gold : PAL.red);
  }
  R(c, X - 1, Y - 9 * s, 1, 18 * s, PAL.line);
  for (let i = 0; i < 4; i++) R(c, X - 1 + Math.sin(t * 5 + i * 1.3) * 3, Y + 9 * s + i * 3, 2, 2, i % 2 ? PAL.jade : PAL.red);
};

export const paintLetter = (c: Ctx, X: number, Y: number, spin: number) => {
  const flat = Math.abs(Math.cos(spin)) > 0.5;
  if (flat) {
    R(c, X - 5, Y - 3, 10, 6, PAL.paper);
    R(c, X - 5, Y - 3, 10, 1, PAL.paperShade);
    R(c, X - 1, Y - 1, 2, 2, PAL.red);
  } else {
    R(c, X - 3, Y - 5, 6, 10, PAL.paper);
    R(c, X - 1, Y - 1, 2, 2, PAL.red);
  }
};

/* ---------- light ---------- */

let lightLayer: [HTMLCanvasElement, Ctx] | null = null;
/** Dusk falls over everything; lanterns and windows push it back. */
export const paintLight = (c: Ctx, lights: Light[], camPx: number, t: number) => {
  lightLayer ??= canvasOf(VW, VH);
  const [cv, l] = lightLayer;
  l.globalCompositeOperation = 'source-over';
  l.clearRect(0, 0, VW, VH);
  const g = l.createLinearGradient(0, 0, 0, VH);
  g.addColorStop(0, 'rgba(90,40,90,0.10)');
  g.addColorStop(0.5, 'rgba(90,40,70,0.08)');
  g.addColorStop(1, 'rgba(50,24,70,0.26)');
  l.fillStyle = g;
  l.fillRect(0, 0, VW, VH);
  l.globalCompositeOperation = 'destination-out';
  for (const li of lights) {
    const x = li.x - camPx;
    if (x < -60 || x > VW + 60) continue;
    const r = li.r * (1 + 0.05 * Math.sin(t * 7 + li.x));
    const rg = l.createRadialGradient(x, li.y, 0, x, li.y, r);
    rg.addColorStop(0, 'rgba(0,0,0,0.95)');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    l.fillStyle = rg;
    l.fillRect(x - r, li.y - r, r * 2, r * 2);
  }
  c.drawImage(cv, 0, 0);
  c.globalCompositeOperation = 'lighter';
  for (const li of lights) {
    const x = li.x - camPx;
    if (x < -60 || x > VW + 60) continue;
    const r = li.r * (1 + 0.05 * Math.sin(t * 7 + li.x));
    const rg = c.createRadialGradient(x, li.y, 0, x, li.y, r);
    rg.addColorStop(0, `rgba(${li.col},0.34)`);
    rg.addColorStop(1, `rgba(${li.col},0)`);
    c.fillStyle = rg;
    c.fillRect(x - r, li.y - r, r * 2, r * 2);
  }
  c.globalCompositeOperation = 'source-over';
};

/* ---------- interface ---------- */

const panel = (c: Ctx, x: number, y: number, w: number, h: number) => {
  R(c, x + 1, y + 2, w, h, 'rgba(26,20,32,0.45)');
  R(c, x, y, w, h, PAL.paper);
  R(c, x, y, w, 1, '#fffaf0');
  R(c, x, y + h - 1, w, 1, PAL.paperShade);
  R(c, x, y, 2, h, PAL.red);
  R(c, x + w - 2, y, 2, h, PAL.red);
};

const seal = (c: Ctx, x: number, y: number, on: boolean, n: number) => {
  if (on) {
    R(c, x, y, 11, 11, PAL.red);
    R(c, x + 1, y + 1, 9, 9, PAL.paper);
    R(c, x + 2, y + 2, 7, 7, PAL.red);
    // a seal-script-like mark, different for each jar
    const marks = ['0111010001110', '1010111010101', '1110010011100', '0101011101010'];
    const m = marks[n % marks.length] ?? '';
    for (let i = 0; i < 15; i++) if (m[i % m.length] === '1' && (i + n) % 2 === 0) R(c, x + 3 + (i % 5), y + 3 + Math.floor(i / 5) * 2, 1, 1, PAL.paper);
  } else {
    R(c, x, y, 11, 11, PAL.line);
    R(c, x + 1, y + 1, 9, 9, '#3a2c3c');
  }
};

export type Hud = { fed: boolean[]; throws: number; soaked: number; seconds: number; kite: boolean; hasKite: boolean; steamOn: boolean; title: string };

export const paintHud = (c: Ctx, h: Hud) => {
  const w = 20 + h.fed.length * 13 + 60;
  panel(c, 6, 6, w, 17);
  for (let i = 0; i < w; i += 5) if (hash(i, 77) > 0.6) R(c, 6 + i, 22, 3, 1, 'rgba(26,20,32,0.45)'); // a torn lower edge
  h.fed.forEach((on, i) => seal(c, 12 + i * 13, 9, on, i));
  const mx = 16 + h.fed.length * 13;
  if (h.kite) paintKite(c, mx + 5, 14, 0, true);
  else {
    R(c, mx, 11, 10, 7, '#fffaf0');
    R(c, mx, 11, 10, 1, PAL.red);
    R(c, mx + 4, 14, 2, 2, PAL.red);
    R(c, mx, 17, 10, 1, PAL.paperShade);
  }
  text(c, h.kite ? 'KITE' : 'LETTER', mx + 14, 12, PAL.line);
  text(c, `THROWS ${h.throws}`, VW - 12, 9, PAL.paper, 1, 'right');
  text(c, `${Math.floor(h.seconds / 60)}:${String(Math.floor(h.seconds % 60)).padStart(2, '0')}`, VW - 12, 17, '#ffe2a8', 1, 'right');
  text(c, h.title, VW / 2, 9, 'rgba(255,246,220,0.85)', 1, 'center');
};

export const paintToast = (c: Ctx, msg: string, k: number) => {
  const lines = wrap(msg, 64);
  const w = Math.max(...lines.map((l) => textWidth(l, 1))) + 28;
  const h = lines.length * 8 + 9;
  const x = Math.round(VW / 2 - w / 2);
  const y = Math.round(40 - (1 - Math.min(1, k * 6)) * 14);
  c.globalAlpha = Math.min(1, k * 6);
  panel(c, x, y, w, h);
  for (const rx of [x - 4, x + w - 2]) {
    R(c, rx, y - 4, 6, h + 8, PAL.woodDark);
    R(c, rx + 1, y - 4, 2, h + 8, PAL.wood);
    R(c, rx - 1, y - 6, 8, 3, PAL.goldDark);
    R(c, rx - 1, y + h + 3, 8, 3, PAL.goldDark);
  }
  R(c, x + 5, y + 2, w - 10, 1, PAL.red);
  R(c, x + 5, y + h - 3, w - 10, 1, PAL.red);
  lines.forEach((l, i) => text(c, l, VW / 2, y + 5 + i * 8, PAL.line, 1, 'center'));
  c.globalAlpha = 1;
};

const wrap = (s: string, n: number): string[] => {
  const out: string[] = [];
  let line = '';
  for (const word of s.split(' ')) {
    if ((line + ' ' + word).trim().length > n) {
      out.push(line.trim());
      line = word;
    } else line += ' ' + word;
  }
  if (line.trim()) out.push(line.trim());
  return out;
};

export const paintMark = (c: Ctx, X: number, Y: number, label: string, alpha: number) => {
  c.globalAlpha = alpha;
  const w = textWidth(label) + 6;
  R(c, X - w / 2, Y - 4, w, 11, PAL.red);
  R(c, X - w / 2 + 1, Y - 3, w - 2, 9, '#d9482a');
  text(c, label, X, Y - 1, PAL.paper, 1, 'center');
  c.globalAlpha = 1;
};

export const paintAim = (c: Ctx, X: number, Y: number, dx: number, dy: number, charge: number, headX: number, headY: number) => {
  for (let i = 1; i <= 5; i++) {
    const d = i * 7 * (0.5 + charge);
    R(c, X + dx * d - 1, Y + dy * d - 1, 3, 3, PAL.ink);
    R(c, X + dx * d, Y + dy * d, 1, 1, charge >= 1 ? '#ff7a3a' : PAL.gold);
  }
  R(c, headX - 15, headY - 2, 30, 7, PAL.goldDark);
  R(c, headX - 16, headY, 32, 3, PAL.goldDark);
  R(c, headX - 14, headY - 1, 28, 5, PAL.gold);
  R(c, headX - 13, headY - 1, 26, 5, PAL.ink);
  R(c, headX - 12, headY, 24, 3, '#4a3a30');
  R(c, headX - 12, headY, 24 * charge, 3, charge >= 1 ? PAL.red : PAL.gold);
};

export type Win = { title: string; throws: number; soaked: number; seconds: number; k: number };

/** The day's delivery, stamped; and the story it unlocks. */
export const paintWin = (c: Ctx, w: Win) => {
  c.fillStyle = `rgba(26,20,32,${0.72 * Math.min(1, w.k * 2)})`;
  c.fillRect(0, 0, VW, VH);
  const slide = Math.round((1 - Math.min(1, w.k * 2.5)) * 40);
  const x = 130;
  const y = 44 + slide;
  panel(c, x, y, 380, 262);
  R(c, x + 10, y + 34, 360, 1, PAL.paperShade);
  text(c, 'DAY 1 · THE LYCHEE ROAD', x + 16, y + 12, PAL.red, 2);
  text(c, w.title, x + 16, y + 26, '#8a7a60');
  c.fillStyle = PAL.line;
  c.textAlign = 'left';
  c.font = '11px Georgia, "Songti SC", serif';
  const story = [
    'Huaqing Palace, below Mount Li, in the 740s. The story goes',
    'that lychees for the emperor\'s consort were rushed north by',
    'relay riders, horse after horse, so the fruit arrived still',
    'fresh. A century later the poet Du Mu wrote of it:',
  ];
  story.forEach((l, i) => c.fillText(l, x + 16, y + 56 + i * 15));
  c.font = '15px "Songti SC", "Noto Serif CJK SC", serif';
  c.fillStyle = PAL.redDark;
  c.fillText('一骑红尘妃子笑，无人知是荔枝来。', x + 16, y + 132);
  c.font = 'italic 11px Georgia, serif';
  c.fillStyle = '#6a5a48';
  c.fillText('"A rider in red dust, and the consort smiles —', x + 16, y + 152);
  c.fillText(' no one knows it is the lychees that have come."', x + 16, y + 166);
  R(c, x + 10, y + 182, 360, 1, PAL.paperShade);
  text(c, `THROWS ${w.throws}`, x + 16, y + 194, PAL.line, 2);
  text(c, `SOAKED ${w.soaked}`, x + 16, y + 210, PAL.line, 2);
  text(c, `TIME ${Math.floor(w.seconds / 60)}:${String(Math.floor(w.seconds % 60)).padStart(2, '0')}`, x + 16, y + 226, PAL.line, 2);
  text(c, 'PRESS R TO RIDE AGAIN FOR FEWER THROWS', x + 16, y + 246, '#8a7a60');
  // the postmark, pressed on a moment after the card arrives
  if (w.k > 0.5) {
    const s = Math.min(1, (w.k - 0.5) * 6);
    c.globalAlpha = s;
    const sx = x + 286 - Math.round((1 - s) * 6);
    const sy = y + 186 - Math.round((1 - s) * 6);
    R(c, sx, sy, 76, 60, PAL.red);
    R(c, sx + 3, sy + 3, 70, 54, PAL.paper);
    R(c, sx + 5, sy + 5, 66, 50, PAL.red);
    text(c, 'DELIVERED', sx + 38, sy + 12, PAL.paper, 1, 'center');
    c.fillStyle = PAL.paper;
    c.font = 'bold 20px "Songti SC", "Noto Serif CJK SC", serif';
    c.textAlign = 'center';
    c.fillText('已达', sx + 38, sy + 42);
    text(c, 'HUAQING', sx + 38, sy + 47, PAL.paper, 1, 'center');
    for (let i = 0; i < 4; i++) for (let j = 0; j < 30; j += 2) R(c, sx - 34 + j, sy + 14 + i * 8 + Math.round(Math.sin(j * 0.5) * 2), 2, 1, PAL.red); // cancel lines
    c.textAlign = 'left';
    c.globalAlpha = 1;
  }
};
