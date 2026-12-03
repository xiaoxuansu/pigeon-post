// The pixel alphabet of the art kit, with digits redrawn the way a seven-segment display draws them:
// at ten pixels tall the kit's own 9 read as a 3 and its 8 as a blur, and a score has to be read at a glance.
import { GLYPHS } from '../art/base';
import type { Ctx } from '../art/base';

const DIGITS: Record<string, string> = {
  '0': '111101101101111', '1': '010110010010111', '2': '111001111100111', '3': '111001111001111', '4': '101101111001001',
  '5': '111100111001111', '6': '111100111101111', '7': '111001001001001', '8': '111101111101111', '9': '111101111001111',
  x: '000101010101000',
};
// Three pixels are too few for a W, an M or a percent sign: in the kit W read as H and % as X. These are five wide.
const WIDE: Record<string, string> = {
  W: '1000110001101011010101010',
  M: '1000111011101011000110001',
  '%': '1100111010001000101110011',
};
const wide = (ch: string): string | undefined => WIDE[ch.toUpperCase()];
export type Align = 'left' | 'center' | 'right';
export const inkWidth = (s: string, scale = 1): number => {
  let n = 0;
  for (const ch of s) n += wide(ch) ? 6 : 4;
  return n * scale - scale;
};
/** Writes `s` in pixels. Digits are the clear ones; a lower-case x is a small times sign; W, M and % are five wide; everything else is the kit's alphabet. */
export const ink = (c: Ctx, s: string, x: number, y: number, col: string, scale = 1, align: Align = 'left'): void => {
  let ox = Math.round(align === 'left' ? x : align === 'center' ? x - inkWidth(s, scale) / 2 : x - inkWidth(s, scale));
  c.fillStyle = col;
  for (const ch of s) {
    const w = DIGITS[ch] ? undefined : wide(ch);
    if (w) {
      for (let i = 0; i < 25; i++) if (w[i] === '1') c.fillRect(ox + (i % 5) * scale, y + Math.floor(i / 5) * scale, scale, scale);
      ox += 6 * scale;
      continue;
    }
    const g = DIGITS[ch] ?? GLYPHS[ch.toUpperCase()];
    if (g) for (let i = 0; i < 15; i++) if (g[i] === '1') c.fillRect(ox + (i % 3) * scale, y + Math.floor(i / 3) * scale, scale, scale);
    ox += 4 * scale;
  }
};
