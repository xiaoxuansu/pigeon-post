// The pixel alphabet of the art kit, with digits redrawn the way a seven-segment display draws them:
// at ten pixels tall the kit's own 9 read as a 3 and its 8 as a blur, and a score has to be read at a glance.
import { GLYPHS } from '../art/base';
import type { Ctx } from '../art/base';

const DIGITS: Record<string, string> = {
  '0': '111101101101111', '1': '010110010010111', '2': '111001111100111', '3': '111001111001111', '4': '101101111001001',
  '5': '111100111001111', '6': '111100111101111', '7': '111001001001001', '8': '111101111101111', '9': '111101111001111',
  x: '000101010101000',
};
export type Align = 'left' | 'center' | 'right';
export const inkWidth = (s: string, scale = 1): number => s.length * 4 * scale - scale;
/** Writes `s` in pixels. Digits are the clear ones; a lower-case x is a small times sign; everything else is the kit's alphabet. */
export const ink = (c: Ctx, s: string, x: number, y: number, col: string, scale = 1, align: Align = 'left'): void => {
  let ox = Math.round(align === 'left' ? x : align === 'center' ? x - inkWidth(s, scale) / 2 : x - inkWidth(s, scale));
  c.fillStyle = col;
  for (const ch of s) {
    const g = DIGITS[ch] ?? GLYPHS[ch.toUpperCase()];
    if (g) for (let i = 0; i < 15; i++) if (g[i] === '1') c.fillRect(ox + (i % 3) * scale, y + Math.floor(i / 3) * scale, scale, scale);
    ox += 4 * scale;
  }
};
