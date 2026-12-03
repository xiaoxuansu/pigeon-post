// Far layers, the dark foreground, and the light over everything.
import { PAL, R, U, VH, VW, canvasOf, hash, text, textWidth } from './base';
import type { Ctx } from './base';
import { blob, brackets, column, roof } from './world';
import type { Light } from './world';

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

