// A bolder, taller pixel alphabet for anything a player must read at a glance:
// seven pixels tall on a five-wide grid, proportional (an I is narrower than an M).
// Drawn for this game, dot by dot; the small 3 x 5 alphabet in base.ts stays for fine print.
import type { Ctx } from './base';

const ROWS = 7;
// each glyph: seven rows, '#' is ink. Empty columns on the right are trimmed, so widths vary.
const SRC: Record<string, string> = {
  A: '.###./#...#/#...#/#####/#...#/#...#/#...#',
  B: '####./#...#/#...#/####./#...#/#...#/####.',
  C: '.###./#...#/#..../#..../#..../#...#/.###.',
  D: '####./#...#/#...#/#...#/#...#/#...#/####.',
  E: '#####/#..../#..../####./#..../#..../#####',
  F: '#####/#..../#..../####./#..../#..../#....',
  G: '.###./#...#/#..../#.###/#...#/#...#/.####',
  H: '#...#/#...#/#...#/#####/#...#/#...#/#...#',
  I: '###/.#./.#./.#./.#./.#./###',
  J: '..###/...#./...#./...#./...#./#..#./.##..',
  K: '#...#/#..#./#.#../##.../#.#../#..#./#...#',
  L: '#..../#..../#..../#..../#..../#..../#####',
  M: '#...#/##.##/#.#.#/#.#.#/#...#/#...#/#...#',
  N: '#...#/##..#/#.#.#/#.#.#/#..##/#...#/#...#',
  O: '.###./#...#/#...#/#...#/#...#/#...#/.###.',
  P: '####./#...#/#...#/####./#..../#..../#....',
  Q: '.###./#...#/#...#/#...#/#.#.#/#..#./.##.#',
  R: '####./#...#/#...#/####./#.#../#..#./#...#',
  S: '.####/#..../#..../.###./....#/....#/####.',
  T: '#####/..#../..#../..#../..#../..#../..#..',
  U: '#...#/#...#/#...#/#...#/#...#/#...#/.###.',
  V: '#...#/#...#/#...#/#...#/#...#/.#.#./..#..',
  W: '#...#/#...#/#...#/#.#.#/#.#.#/##.##/#...#',
  X: '#...#/#...#/.#.#./..#../.#.#./#...#/#...#',
  Y: '#...#/#...#/.#.#./..#../..#../..#../..#..',
  Z: '#####/....#/...#./..#../.#.../#..../#####',
  '0': '.###./#...#/#..##/#.#.#/##..#/#...#/.###.',
  '1': '.#./##./.#./.#./.#./.#./###',
  '2': '.###./#...#/....#/...#./..#../.#.../#####',
  '3': '####./....#/....#/.###./....#/....#/####.',
  '4': '...#./..##./.#.#./#..#./#####/...#./...#.',
  '5': '#####/#..../####./....#/....#/#...#/.###.',
  '6': '.###./#..../#..../####./#...#/#...#/.###.',
  '7': '#####/....#/...#./..#../..#../..#../..#..',
  '8': '.###./#...#/#...#/.###./#...#/#...#/.###.',
  '9': '.###./#...#/#...#/.####/....#/....#/.###.',
  '.': './././././#/#',
  ',': '../../../../.#/.#/#.',
  ':': './#/#/././#/#',
  ';': '../.#/.#/../.#/.#/#.',
  '!': '#/#/#/#/#/./#',
  '?': '.###./#...#/....#/...#./..#../...../..#..',
  '-': '..../..../..../####/..../..../....',
  _: '..../..../..../..../..../..../####',
  '+': '...../..#../..#../#####/..#../..#../.....',
  '=': '..../..../####/..../####/..../....',
  '/': '....#/....#/...#./..#../.#.../#..../#....',
  '%': '##..#/##..#/...#./..#../.#.../#..##/#..##',
  "'": '#/#/././././.',
  '"': '#.#/#.#/.../.../.../.../...',
  '(': '.#/#./#./#./#./#./.#',
  ')': '#./.#/.#/.#/.#/.#/#.',
  '#': '.#.#./.#.#./#####/.#.#./#####/.#.#./.#.#.',
  '*': '...../#.#.#/.###./#####/.###./#.#.#/.....',
  '>': '#.../.#../..#./...#/..#./.#../#...',
  '<': '...#/..#./.#../#.../.#../..#./...#',
  '·': './././#/././.',
  '×': '...../...../#...#/.#.#./..#../.#.#./#...#',
};

type Glyph = { w: number; dots: [number, number][] };
const GLYPHS7 = new Map<string, Glyph>();
for (const [ch, src] of Object.entries(SRC)) {
  const rows = src.split('/');
  const dots: [number, number][] = [];
  let w = 0;
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) if (row[x] === '#') {
      dots.push([x, y]);
      w = Math.max(w, x + 1);
    }
  });
  GLYPHS7.set(ch, { w: Math.max(w, rows[0]?.length ?? 1), dots });
}
const SPACE = 3;
const pick = (ch: string): Glyph | undefined => GLYPHS7.get(ch) ?? GLYPHS7.get(ch.toUpperCase());

/** height of a line of this type at a scale, in units */
export const height7 = (scale = 1): number => ROWS * scale;
/** width of a string in units: glyphs are one pixel apart */
export const width7 = (s: string, scale = 1): number => {
  let w = 0;
  for (const ch of s) w += ((ch === ' ' ? SPACE : (pick(ch)?.w ?? SPACE)) + 1) * scale;
  return Math.max(0, w - scale);
};
/** Draws a string with its top left (or top centre, or top right) at x, y. Letters are upper case; use '×' for the small cross in "×2". */
export const text7 = (c: Ctx, s: string, x: number, y: number, col: string, scale = 1, align: 'left' | 'center' | 'right' = 'left'): void => {
  let ox = Math.round(align === 'left' ? x : align === 'center' ? x - width7(s, scale) / 2 : x - width7(s, scale));
  c.fillStyle = col;
  for (const ch of s) {
    const g = ch === ' ' ? undefined : pick(ch);
    if (g) for (const [dx, dy] of g.dots) c.fillRect(ox + dx * scale, y + dy * scale, scale, scale);
    ox += ((g?.w ?? SPACE) + 1) * scale;
  }
};
/** The same string with a one-pixel dark edge under it, for type over a busy picture. */
export const text7Edged = (c: Ctx, s: string, x: number, y: number, col: string, edge: string, scale = 1, align: 'left' | 'center' | 'right' = 'left'): void => {
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]]) text7(c, s, x + (dx ?? 0) * scale, y + (dy ?? 0) * scale, edge, scale, align);
  text7(c, s, x, y, col, scale, align);
};
