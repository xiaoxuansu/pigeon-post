// Shared tools of the code-drawn art: palette, rectangle, hash, pixel alphabet.
// The look of the Tang age, drawn in code: nothing here is a sprite, every
// shape is built from rectangles. Strictly flat side view — depth comes only
// from layers that scroll at different speeds, never from perspective.
// Style source: refs/candidates/flat_tang_a1.png.

export type Ctx = CanvasRenderingContext2D;
export const VW = 640;
export const VH = 352;
export const U = 16;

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

export const R = (c: Ctx, x: number, y: number, w: number, h: number, col: string) => {
  c.fillStyle = col;
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};
export const hash = (a: number, b = 0) => {
  let h = (a * 374761393 + b * 668265263) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
export const canvasOf = (w: number, h: number): [HTMLCanvasElement, Ctx] => {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d');
  if (!c) throw new Error('no 2d context');
  return [cv, c];
};

/* ---------- a 3 x 5 pixel alphabet ---------- */

export const GLYPHS: Record<string, string> = {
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

