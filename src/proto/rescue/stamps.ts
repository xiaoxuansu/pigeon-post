// Pigeon Post, the rescue game: the stamps, drawn in code after refs/locked/stamps.png.
// A toothed cream paper edge, a thin frame in the map's colour, a small flat picture, an empty value box in
// the top right corner, and one round red cancellation mark over the lower right corner once it is earned.
// No lettering on a stamp. The picture INSIDE is the map's own painted scene, made small (its post tower),
// so a stamp can never show a different tower from the one the player delivered to.
import { PAL, R, canvasOf } from '../art/base';
import type { Ctx } from '../art/base';
import { width7 } from '../art/font7';
import { VH, VW } from '../../game/rescue';
import type { WorldId } from '../../game/rescue';

export const STAMP = { w: 76, h: 94 };
const PIC = { x: 9, y: 9, w: 58, h: 76 };
/** frame colours by theme: vermilion and warm gold, teal, silver and orange, indigo and violet */
const FRAME: Record<WorldId, [string, string]> = {
  earth: ['#c8371b', '#f2c14e'],
  sea: ['#1f7f86', '#7fe0d0'],
  moon: ['#aab0bc', '#f08a3c'],
  orbit: ['#3c3590', '#a98cf0'],
  atlantis: ['#1d6f7a', '#9ff8e4'],
  steam: ['#7a4a22', '#e8b658'],
  beat: ['#3a2a6a', '#ff5fb8'],
};
/**
 * The part of each 360 x 640 scene its stamp shows: the post tower, from its roof down (the same shape as the
 * picture, 58 : 76). `inset` is a second, small piece of the same scene set into the top left corner: on the
 * Moon, the Earth in the sky, which is what the stamp is named for.
 */
type Crop = { x: number; y: number; w: number; h: number; inset?: { x: number; y: number; w: number; h: number; size: number } };
const CROPS: Record<WorldId, Crop> = {
  earth: { x: 200, y: 100, w: 160, h: 210 },
  sea: { x: 222, y: 92, w: 138, h: 181 },
  moon: { x: 232, y: 128, w: 128, h: 168, inset: { x: 66, y: 129, w: 44, h: 44, size: 17 } },
  orbit: { x: 148, y: 176, w: 176, h: 231 }, // the whole wheel
  atlantis: { x: 60, y: 330, w: 190, h: 249 }, // the sea bed the scallops swim over
  steam: { x: 170, y: 60, w: 190, h: 249 }, // the upper belt, the gears and the arm
  beat: { x: 60, y: 270, w: 240, h: 314 }, // the three speakers and the turning record
};

/** what paints a place: the scene's own back layer and its five windows, or nothing where a map has no painting yet */
export type Painter = { back: (c: Ctx, t: number) => void; hole: (c: Ctx, i: number, open: boolean, since: number, t: number) => void };
const pictures = new Map<WorldId, HTMLCanvasElement>();
/** a placeholder picture for a map with no painted scene yet: the turning ring among stars */
const paintRing = (c: Ctx) => {
  R(c, 0, 0, PIC.w, PIC.h, '#0b0d1c');
  R(c, 0, PIC.h - 22, PIC.w, 22, '#141838');
  for (let i = 0; i < 26; i++) R(c, (i * 37) % PIC.w, (i * 53) % PIC.h, 1, 1, i % 3 ? '#9fb0d0' : '#ffffff');
  const cx = 30;
  const cy = 40;
  c.strokeStyle = '#8a8fa0';
  c.lineWidth = 5;
  c.beginPath();
  c.arc(cx, cy, 19, 0, Math.PI * 2);
  c.stroke();
  c.strokeStyle = '#4a4f62';
  c.lineWidth = 1.5;
  for (let s = 0; s < 5; s++) {
    const a = (s * Math.PI * 2) / 5 + 0.3;
    c.beginPath();
    c.moveTo(cx + Math.cos(a) * 5, cy + Math.sin(a) * 5);
    c.lineTo(cx + Math.cos(a) * 17, cy + Math.sin(a) * 17);
    c.stroke();
    R(c, cx + Math.cos(a + 0.63) * 19 - 2, cy + Math.sin(a + 0.63) * 19 - 2, 4, 4, '#ffb347');
  }
  R(c, cx - 4, cy - 4, 8, 8, '#8a8fa0');
  R(c, cx - 2, cy - 2, 4, 4, '#7fe0ff');
  R(c, 6, 66, 6, 4, '#d9dde4');
  R(c, 6, 67.5, 6, 1, PAL.red);
};
const pictureOf = (id: WorldId, painter: Painter | undefined): HTMLCanvasElement => {
  const had = pictures.get(id);
  if (had) return had;
  const [cv, c] = canvasOf(PIC.w, PIC.h);
  if (painter) {
    // the whole scene once, at full size, then the tower taken out of it and made small
    const [full, f] = canvasOf(VW, VH);
    painter.back(f, 0);
    for (let i = 0; i < 5; i++) painter.hole(f, i, true, 9, 0);
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = 'high';
    const k = CROPS[id];
    c.drawImage(full, k.x, k.y, k.w, k.h, 0, 0, PIC.w, PIC.h);
    if (k.inset) c.drawImage(full, k.inset.x, k.inset.y, k.inset.w, k.inset.h, 3, 5, k.inset.size, k.inset.size);
    c.imageSmoothingEnabled = false;
  } else paintRing(c);
  pictures.set(id, cv);
  return cv;
};

/** the round red cancellation mark: two rings and three wavy lines running off to the left */
export const paintCancel = (c: Ctx, cx: number, cy: number, r: number, alpha = 0.9): void => {
  c.save();
  c.globalAlpha = alpha;
  c.strokeStyle = PAL.red;
  c.lineWidth = 1.5;
  for (const k of [r, r - 4]) {
    c.beginPath();
    c.arc(cx, cy, k, 0, Math.PI * 2);
    c.stroke();
  }
  for (let l = -1; l <= 1; l++) {
    c.beginPath();
    for (let x = -r + 4; x <= r - 4; x += 1) {
      const y = cy + l * 5 + Math.sin((x + l * 2) * 0.7) * 1.4;
      if (x === -r + 4) c.moveTo(cx + x, y);
      else c.lineTo(cx + x, y);
    }
    c.stroke();
  }
  c.restore();
};

/**
 * One stamp with its top left at x, y. `bg` is the colour of the paper it lies on (the teeth are bitten out
 * in it). Not yet earned, it is a pale ghost of itself with no cancellation mark. `press` runs 0..1 as the
 * cancellation is struck (1 = long since).
 */
export const paintStamp = (c: Ctx, id: WorldId, painter: Painter | undefined, x: number, y: number, earned: boolean, bg: string, press = 1): void => {
  const { w, h } = STAMP;
  const [frame, inner] = FRAME[id];
  // a soft shadow, then the cream paper with its teeth
  R(c, x + 1.5, y + 2, w, h, 'rgba(60,40,20,0.22)');
  R(c, x, y, w, h, '#fff8e4');
  c.fillStyle = bg;
  for (let i = 0; i <= Math.round(w / 6.33); i++) {
    const px = x + i * (w / Math.round(w / 6.33));
    for (const py of [y, y + h]) {
      c.beginPath();
      c.arc(px, py, 2, 0, Math.PI * 2);
      c.fill();
    }
  }
  for (let j = 0; j <= Math.round(h / 6.27); j++) {
    const py = y + j * (h / Math.round(h / 6.27));
    for (const px of [x, x + w]) {
      c.beginPath();
      c.arc(px, py, 2, 0, Math.PI * 2);
      c.fill();
    }
  }
  // the frame in the map's colour, a hair of its second colour inside it, then the picture
  R(c, x + PIC.x - 3, y + PIC.y - 3, PIC.w + 6, PIC.h + 6, frame);
  R(c, x + PIC.x - 1, y + PIC.y - 1, PIC.w + 2, PIC.h + 2, inner);
  c.drawImage(pictureOf(id, painter), x + PIC.x, y + PIC.y);
  // the empty value box, top right
  R(c, x + PIC.x + PIC.w - 15, y + PIC.y + 3, 12, 12, inner);
  R(c, x + PIC.x + PIC.w - 14, y + PIC.y + 4, 10, 10, 'rgba(20,16,28,0.55)');
  if (!earned) {
    // not yet earned: the stamp is there to be wanted, pale under tissue
    c.globalAlpha = 0.74;
    R(c, x + 3, y + 3, w - 6, h - 6, '#efe4c8');
    c.globalAlpha = 1;
    return;
  }
  const k = Math.max(0, Math.min(1, press));
  if (k <= 0) return;
  // struck: it lands a little large and settles
  paintCancel(c, x + w - 13, y + h - 14, 19 + (1 - k) * 10, 0.5 + 0.4 * k);
};

/** Breaks a line of the 5 x 7 type into rows no wider than `max` units. */
export const wrap7 = (s: string, max: number, scale = 2): string[] => {
  const rows: string[] = [];
  let row = '';
  for (const word of s.split(' ')) {
    const next = row ? `${row} ${word}` : word;
    if (row && width7(next, scale) > max) {
      rows.push(row);
      row = word;
    } else row = next;
  }
  if (row) rows.push(row);
  return rows;
};
