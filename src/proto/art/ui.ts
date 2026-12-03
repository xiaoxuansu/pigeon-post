// Interface: status slip, scroll banner, aim gauge, marks, delivery card.
import { PAL, R, U, VH, VW, canvasOf, hash, text, textWidth } from './base';
import type { Ctx } from './base';
import { paintKite } from './cast';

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
