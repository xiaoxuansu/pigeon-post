// The layout page of the capture kit: lays captured phone screens out on one canvas, with captions in the game's
// own pixel alphabet (src/proto/art/font7.ts, imported read-only). The kit loads this page in headless Chrome,
// calls window.compose(spec) and screenshots the canvas. Also used by the video's compositor (window.font7).
import { text7, width7 } from '../../src/proto/art/font7';

type Item =
  | { type: 'phone'; src: string; x: number; y: number; w: number; h: number }
  | { type: 'text'; s: string; x: number; y: number; col: string; scale: number; align?: 'left' | 'center' | 'right' }
  | { type: 'image'; src: string; x: number; y: number; w: number; h: number; smooth?: boolean }
  | { type: 'rect'; x: number; y: number; w: number; h: number; col: string };
type Spec = { w: number; h: number; bg: string; items: Item[] };

const load = (src: string): Promise<HTMLImageElement> =>
  new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => rej(new Error(`cannot load ${src}`));
    im.src = src;
  });

const round = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
};

/** a phone: a dark bezel round the screen, the screen drawn crisp (whole-number steps of the 3x capture where it can) */
export const drawPhone = (c: CanvasRenderingContext2D, im: CanvasImageSource, x: number, y: number, w: number, h: number, smooth = true) => {
  const b = Math.max(8, Math.round(w * 0.035));
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.55)';
  c.shadowBlur = b * 3;
  c.shadowOffsetY = b;
  round(c, x - b, y - b, w + 2 * b, h + 2 * b, b * 2.2);
  c.fillStyle = '#0b0a10';
  c.fill();
  c.restore();
  round(c, x - b, y - b, w + 2 * b, h + 2 * b, b * 2.2);
  c.strokeStyle = '#3a3340';
  c.lineWidth = 2;
  c.stroke();
  c.save();
  round(c, x, y, w, h, b * 0.9);
  c.clip();
  c.imageSmoothingEnabled = smooth;
  c.imageSmoothingQuality = 'high';
  c.drawImage(im, x, y, w, h);
  c.restore();
};

const compose = async (spec: Spec): Promise<{ ok: true }> => {
  const cv = document.getElementById('out') as HTMLCanvasElement;
  cv.width = spec.w;
  cv.height = spec.h;
  cv.style.width = `${spec.w}px`;
  cv.style.height = `${spec.h}px`;
  const c = cv.getContext('2d')!;
  c.fillStyle = spec.bg;
  c.fillRect(0, 0, spec.w, spec.h);
  // a faint vignette, from the page's own dark (the game's ink), so the edges are not flat
  const g = c.createRadialGradient(spec.w / 2, spec.h * 0.45, spec.h * 0.2, spec.w / 2, spec.h * 0.5, spec.w * 0.7);
  g.addColorStop(0, 'rgba(255,255,255,0.035)');
  g.addColorStop(1, 'rgba(0,0,0,0.30)');
  c.fillStyle = g;
  c.fillRect(0, 0, spec.w, spec.h);
  for (const it of spec.items) {
    if (it.type === 'rect') {
      c.fillStyle = it.col;
      c.fillRect(it.x, it.y, it.w, it.h);
    } else if (it.type === 'image') {
      c.imageSmoothingEnabled = it.smooth ?? true;
      c.imageSmoothingQuality = 'high';
      c.drawImage(await load(it.src), it.x, it.y, it.w, it.h);
    } else if (it.type === 'phone') {
      drawPhone(c, await load(it.src), it.x, it.y, it.w, it.h);
    } else {
      c.imageSmoothingEnabled = false;
      text7(c, it.s, it.x, it.y, it.col, it.scale, it.align ?? 'left');
    }
  }
  return { ok: true };
};

Object.assign(window, { compose, font7: { text7, width7 }, drawPhone });
