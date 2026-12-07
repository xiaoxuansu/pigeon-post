// THE THUMBNAIL for the Devpost gallery list: three candidates, each a piece of mail, 2400 x 1600, drawn only with the
// game's own painters (imported read-only from src/) and its own pixel alphabet. tools/submission/thumbnail.mjs loads
// this page in headless Chrome, calls window.thumb(name) and screenshots the canvas, then window.small() for the
// 300 x 200 view it is really seen at.
// COPIED, not imported (they live inside src/proto/rescue.ts, which runs the whole game when imported):
//   painterOf / ringPainter / paintAtlantisStill  -> `painterOf` below (the same few lines)
//   postmark (the red struck ring with its bar)    -> `postmark` below
import { PAL, R, canvasOf } from '../../src/proto/art/base';
import type { Ctx } from '../../src/proto/art/base';
import { paintLetter } from '../../src/proto/art/cast';
import { text7, width7 } from '../../src/proto/art/font7';
import { HOLES, RING, VH, VW } from '../../src/game/rescue';
import type { WorldId } from '../../src/game/rescue';
import { scene as changanScene } from '../../src/proto/scenes/changan';
import { scene as moonScene } from '../../src/proto/scenes/moon';
import { scene as starScene } from '../../src/proto/scenes/starring';
import { scene as atlantisScene } from '../../src/proto/scenes/atlantis';
import { paintStillSea } from '../../src/proto/scenes/atlantisSea';
import { paintStill as paintSteamStill, scene as steamScene } from '../../src/proto/scenes/steam';
import { paintStill as paintBeatStill, paintTable, scene as beatScene } from '../../src/proto/scenes/beat';
import type { InstLook } from '../../src/proto/scenes/beat';
import { BOARDS, INSTRUMENTS } from '../../src/game/rescue';
import type { Community, Pose } from '../../src/proto/scenes/types';
import { STAMP, paintCancel, paintStamp } from '../../src/proto/rescue/stamps';
import type { Painter } from '../../src/proto/rescue/stamps';

/* ---------- the game's own painters, gathered ---------- */

const SIX: WorldId[] = ['earth', 'atlantis', 'steam', 'beat', 'moon', 'orbit'];
// (copied from src/proto/rescue.ts: painterOf and its ringPainter / paintAtlantisStill)
const RING_STAMP = 0.32;
const ringPainter: Painter = {
  back: (cx, t) => {
    starScene.back(cx, t);
    starScene.ring(cx, RING_STAMP, t);
  },
  hole: (cx, i, isOpen, since, t) => {
    const a = RING_STAMP + (i * Math.PI * 2) / HOLES;
    starScene.hatch(cx, i, RING.x + Math.cos(a) * RING.r, RING.y + Math.sin(a) * RING.r, a, isOpen, since, t);
  },
};
const painterOf = (id: WorldId): Painter | undefined =>
  id === 'orbit' ? ringPainter
    : id === 'atlantis' ? { back: (q: Ctx, t: number) => { atlantisScene.back(q, t); paintStillSea(q, t); }, hole: () => undefined }
      : id === 'steam' ? { back: paintSteamStill, hole: () => undefined }
        : id === 'beat' ? { back: paintBeatStill, hole: () => undefined }
          : id === 'earth' ? changanScene : id === 'moon' ? moonScene : undefined;
const courierOf: Record<string, (c: Ctx, x: number, y: number, pose: Pose, t: number) => void> = {
  earth: changanScene.courier,
  atlantis: atlantisScene.courier,
  steam: steamScene.courier,
  beat: beatScene.courier,
  moon: moonScene.courier,
  orbit: starScene.courier,
};
const sceneBack = (id: WorldId) => (c: Ctx) => {
  const p = painterOf(id);
  if (!p) return;
  p.back(c, 0);
  for (let i = 0; i < 5; i++) p.hole(c, i, true, 9, 0);
};

/* ---------- sprites: painted in units, blown up crisp ---------- */

/** paints into a w x h unit canvas (2 px a unit) and returns it; draw it big with smoothing off */
const sprite = (w: number, h: number, paint: (c: Ctx) => void): HTMLCanvasElement => {
  const [cv, c] = canvasOf(w, h, 2);
  paint(c);
  return cv;
};
/** a sprite's real bitmap, drawn so that one unit is k pixels, its unit (ox, oy) at x, y */
const blit = (g: CanvasRenderingContext2D, cv: HTMLCanvasElement, x: number, y: number, k: number, ox = 0, oy = 0, rot = 0) => {
  const bw = (cv as unknown as { width: number }).width; // reports units
  const bh = (cv as unknown as { height: number }).height;
  g.save();
  g.imageSmoothingEnabled = false;
  g.translate(x, y);
  if (rot) g.rotate(rot);
  g.drawImage(cv, -ox * k, -oy * k, bw * k, bh * k);
  g.restore();
};
/** a courier, alone, feet at (fx, fy) of a 120 x 120 box */
const courierSprite = (id: string, pose: Pose, t = 0.3): HTMLCanvasElement =>
  sprite(120, 120, (c) => {
    const f = courierOf[id];
    if (!f) return;
    // a few frames first: painters that follow their own clock settle
    for (let k = 0; k < 4; k++) {
      c.clearRect(0, 0, 120, 120);
      f(c, 60, 100, pose, t + k * 0.001);
    }
  });
/** one stamp, earned, its teeth bitten out in `bg` (the colour of what it lies on); top left of the stamp at unit (4, 4) */
const stamps = new Map<string, HTMLCanvasElement>();
const stampOn = (id: WorldId, bg: string, press = 1): HTMLCanvasElement => {
  const key = `${id}|${bg}|${press}`;
  const had = stamps.get(key);
  if (had) return had;
  const cv = sprite(STAMP.w + 16, STAMP.h + 16, (c) => paintStamp(c, id, painterOf(id), 4, 4, true, bg, press));
  stamps.set(key, cv);
  return cv;
};
/** a courier cut tight out of its box: the box's bitmap and the rectangle (in bitmap pixels) that holds him */
type Cut = { cv: HTMLCanvasElement; x: number; y: number; w: number; h: number };
const courierCut = (id: string, pose: Pose, t = 0.3): Cut => {
  const cv = courierSprite(id, pose, t);
  const c = cv.getContext('2d')!;
  // only the window round the bird (no tether or bubbles far off), in bitmap pixels (2 a unit)
  const x0 = 76, y0 = 108, x1 = 186, y1 = 214;
  const d = c.getImageData(x0, y0, x1 - x0, y1 - y0).data;
  let lx = 1e9, ly = 1e9, hx = -1, hy = -1;
  for (let y = 0; y < y1 - y0; y++) for (let x = 0; x < x1 - x0; x++) if ((d[(y * (x1 - x0) + x) * 4 + 3] ?? 0) > 40) { lx = Math.min(lx, x); hx = Math.max(hx, x); ly = Math.min(ly, y); hy = Math.max(hy, y); }
  return { cv, x: x0 + lx, y: y0 + ly, w: hx - lx + 1, h: hy - ly + 1 };
};
/** draws a cut with its feet (bottom of the box at unit 100, i.e. bitmap 200) at fx, fy and its unit 60 at fx; k pixels a unit */
const drawCut = (cut: Cut, fx: number, fy: number, k: number, flip = false) => {
  const b = k / 2; // pixels per bitmap pixel
  g.save();
  g.imageSmoothingEnabled = false;
  g.translate(fx, fy);
  if (flip) g.scale(-1, 1);
  g.drawImage(cut.cv, cut.x, cut.y, cut.w, cut.h, (cut.x - 120) * b, (cut.y - 200) * b, cut.w * b, cut.h * b);
  g.restore();
};
const letterSprite = (spin: number) => sprite(20, 20, (c) => paintLetter(c, 10, 10, spin));

/* ---------- drawing helpers on the big canvas ---------- */

let g: CanvasRenderingContext2D;
let W = 2400;
let H = 1600;
const rect = (x: number, y: number, w: number, h: number, col: string) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
const type = (s: string, x: number, y: number, col: string, k: number, align: 'left' | 'center' | 'right' = 'left') => text7(g, s, x, y, col, k, align);
/** type with a solid drop shadow / edge in pixel steps */
const typeShadow = (s: string, x: number, y: number, col: string, shadow: string, k: number, align: 'left' | 'center' | 'right' = 'left', d = 1) => {
  for (let i = 1; i <= d; i++) text7(g, s, x + i * Math.round(k / 2), y + i * Math.round(k / 2), shadow, k, align);
  text7(g, s, x, y, col, k, align);
};
const disc = (cx: number, cy: number, r: number, col: string) => { g.fillStyle = col; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill(); };
/** the game's red postmark (copied from rescue.ts `postmark`), in pixels */
const postmark = (cx: number, cy: number, r: number, col = PAL.red, paper = PAL.paper) => {
  const k = r / 20;
  disc(cx, cy, r, col);
  disc(cx, cy, Math.round(r - 5 * k), paper);
  disc(cx, cy, Math.round(r - 10 * k), col);
  rect(cx - r + 7 * k, cy - 2 * k, (r - 7 * k) * 2, 4 * k, paper);
  rect(cx - r + 10 * k, cy - k, (r - 10 * k) * 2, 2 * k, col);
};
/** the game's air-mail band (src/proto/rescue/postcard.ts `airmail`, slanted red / paper / blue / paper), in pixels with step s */
const airmail = (x: number, y: number, w: number, h: number, s: number, vertical = false) => {
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  rect(x, y, w, h, PAL.paper);
  const len = vertical ? h : w;
  const thick = vertical ? w : h;
  for (let r = 0; r < thick; r += s) {
    for (let k = -Math.ceil(thick / (6 * s)) - 2; k * 6 * s < len + 12 * s; k++) {
      const a = k * 6 * s + r * 1.2;
      const col = ((k % 2) + 2) % 2 === 0 ? PAL.red : PAL.blue;
      if (vertical) rect(x + r, y + a, s, 3.5 * s, col);
      else rect(x + a, y + r, 3.5 * s, s, col);
    }
  }
  g.restore();
};
/** a dotted arc: pixel squares along a quadratic */
const dotted = (pts: [number, number][], step: number, size: number, col: string, from = 0, to = 1) => {
  // sample a Catmull-Rom-ish chain of quadratics through the points
  const path: [number, number][] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i]!;
    const [x1, y1] = pts[i + 1]!;
    for (let t = 0; t < 1; t += 0.002) path.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t]);
  }
  let acc = 0;
  let last = path[0]!;
  const n0 = Math.floor(path.length * from), n1 = Math.floor(path.length * to);
  for (let i = n0; i < n1; i++) {
    const p = path[i]!;
    acc += Math.hypot(p[0] - last[0], p[1] - last[1]);
    last = p;
    if (acc >= step) { acc = 0; rect(p[0] - size / 2, p[1] - size / 2, size, size, col); }
  }
};
/** a parabola from a to b peaking `lift` above the higher end, as points */
const arc = (a: [number, number], b: [number, number], lift: number, n = 60): [number, number][] => {
  const out: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 4 * lift * t * (1 - t)]);
  }
  return out;
};
/** the game's TAP ring: a gold ring, pixel-stepped, with the word over it */
const tapRing = (cx: number, cy: number, r: number, th: number, word = 'TAP!', k = 8) => {
  g.save();
  g.strokeStyle = PAL.gold;
  g.lineWidth = th;
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.stroke();
  g.strokeStyle = PAL.ink;
  g.lineWidth = Math.max(2, th / 3);
  g.beginPath();
  g.arc(cx, cy, r + th / 2 + g.lineWidth / 2, 0, Math.PI * 2);
  g.stroke();
  g.restore();
  if (word) { typeShadow(word, cx, cy - r - th - 7 * k - 10, PAL.gold, PAL.ink, k, 'center'); }
};
const paperGrain = (x: number, y: number, w: number, h: number, col: string, n: number, s: number, seed = 1) => {
  let q = seed * 9301 + 49297;
  const rnd = () => { q = (q * 9301 + 49297) % 233280; return q / 233280; };
  for (let i = 0; i < n; i++) rect(x + Math.floor(rnd() * w / s) * s, y + Math.floor(rnd() * h / s) * s, s, s, col);
};

/* ---------- the designs ---------- */

const DESIGNS: Record<string, () => void> = {};

DESIGNS.probe = () => {
  rect(0, 0, W, H, '#14161a');
  const poses: Pose[] = ['idle', 'windup', 'release', 'cheer', 'dismay'];
  SIX.forEach((id, row) => poses.forEach((p, col) => {
    rect(20 + col * 250, 20 + row * 255, 240, 240, '#2a2f38');
    drawCut(courierCut(id, p), 140 + col * 250, 230 + row * 255, 4);
  }));
  SIX.forEach((id, i) => blit(g, stampOn(id, '#14161a'), 1300 + (i % 3) * 330, 40 + Math.floor(i / 3) * 420, 4));
};

const backOf: Record<string, (c: Ctx, t: number, m?: Community) => void> = {
  earth: changanScene.back, atlantis: atlantisScene.back, steam: steamScene.back, beat: beatScene.back, moon: moonScene.back, orbit: starScene.back,
};
/** a place's whole picture, 360 x 640 units: `still` = the stamp's picture (painterOf), else the scene's back at a community level */
const placeSprite = (id: WorldId, still: boolean, level = 0): HTMLCanvasElement => {
  const key = `${id}|${still}|${level}`;
  const had = scenes.get(key);
  if (had) return had;
  const cv = sprite(VW, VH, (c) => {
    if (still && id === 'beat') {
      // Beat City's still WITHOUT its skater on the half-pipe (copied from scenes/beat.ts paintStill, the rider left out): he is on the cover himself
      beatScene.back(c, 0);
      const inst: InstLook[] = INSTRUMENTS.map((q) => ({ x: q.x, y: q.y, gape: q.gape, state: 'open', since: 9, jolt: 0 }));
      const b = BOARDS[0] ?? { hx: 0, hy: 0, tx: 1, ty: 0 };
      paintTable(c, { inst, bump: [0, 0, 0, 0], turn: 0.6, flip: 0, pad: null, reach: (Math.hypot(b.tx - b.hx, b.ty - b.hy) / 5) * 0.43, half: 1, through: 0.6, t: 0 });
      return;
    }
    if (still) { sceneBack(id)(c); return; }
    backOf[id]?.(c, 0.4, { level, lights: 10 });
    if (id === 'orbit') starScene.ring(c, RING_STAMP, 0.4);
    const p = painterOf(id);
    if (p && id !== 'orbit') for (let i = 0; i < 5; i++) p.hole(c, i, true, 9, 0);
  });
  scenes.set(key, cv);
  return cv;
};
DESIGNS.probe2 = () => {
  rect(0, 0, W, H, '#14161a');
  SIX.forEach((id, i) => {
    g.drawImage(placeSprite(id, true), i * 400, 0, 396, 704);
    g.drawImage(placeSprite(id, false, 5), i * 400, 800, 396, 704);
  });
};

/** the place names as the game writes them (WORLDS in src/game/rescue.ts) */
const NAME: Record<string, string> = { earth: "CHANG'AN", atlantis: 'ATLANTIS', steam: 'STEAM CITY', beat: 'BEAT CITY', moon: 'THE MOON', orbit: 'THE STAR RING' };
/** the stamps' frame colours (copied from src/proto/rescue/stamps.ts FRAME) */
const FRAME: Record<string, [string, string]> = {
  earth: ['#c8371b', '#f2c14e'], moon: ['#aab0bc', '#f08a3c'], orbit: ['#3c3590', '#a98cf0'],
  atlantis: ['#1d6f7a', '#9ff8e4'], steam: ['#7a4a22', '#e8b658'], beat: ['#3a2a6a', '#ff5fb8'],
};
/** Chang'an's evening sky, top to bottom (SKIN.earth.sky in src/proto/rescue.ts) */
const CHANGAN_SKY = ['#de7468', '#e68268', '#ee9368', '#f4a56a', '#f8b86e', '#fbca78', '#fddc8c', '#feeaa8'];

/** a flat air-mail envelope, centre cx, cy, w x h, turned by rot, with a stamp of `id` in its corner */
const envelope = (cx: number, cy: number, w: number, h: number, rot: number, id: WorldId | null, k = 1.5) => {
  g.save();
  g.translate(cx, cy);
  g.rotate(rot);
  rect(-w / 2 + 8, -h / 2 + 10, w, h, 'rgba(26,20,32,0.35)');
  const b = Math.max(6, Math.round(h * 0.075));
  g.save();
  g.translate(-w / 2, -h / 2);
  rect(0, 0, w, h, PAL.paper);
  airmail(0, 0, w, b, Math.max(2, b / 7));
  airmail(0, h - b, w, b, Math.max(2, b / 7));
  airmail(0, 0, b, h, Math.max(2, b / 7), true);
  airmail(w - b, 0, b, h, Math.max(2, b / 7), true);
  // the address, as two ruled lines
  rect(w * 0.3, h * 0.55, w * 0.45, Math.max(3, h * 0.04), PAL.line);
  rect(w * 0.3, h * 0.7, w * 0.35, Math.max(3, h * 0.04), PAL.line);
  if (id) {
    const st = stampOn(id, PAL.paper, 0);
    g.imageSmoothingEnabled = k < 2;
    g.drawImage(st, w - b - 8 - STAMP.w * k, b + 6, (STAMP.w + 16) * k, (STAMP.h + 16) * k);
    g.imageSmoothingEnabled = false;
  }
  g.restore();
  g.restore();
};

/* A. THE ENVELOPE: the picture IS an air-mail envelope */
DESIGNS.a = () => {
  rect(0, 0, W, H, PAL.line);
  const ex = 44, ey = 44, ew = W - 88, eh = H - 88;
  rect(ex + 14, ey + 18, ew, eh, 'rgba(0,0,0,0.5)');
  rect(ex, ey, ew, eh, PAL.paper);
  paperGrain(ex, ey, ew, eh, '#ebdfc2', 2600, 6, 3);
  const B = 64;
  airmail(ex, ey, ew, B, 8);
  airmail(ex, ey + eh - B, ew, B, 8);
  airmail(ex, ey, B, eh, 8, true);
  airmail(ex + ew - B, ey, B, eh, 8, true);
  // the name, hand-set: ink over a red pull that missed its register
  const tx = 170;
  typeShadow('PIGEON', tx, 170, PAL.ink, PAL.red, 30, 'left', 1);
  typeShadow('POST', tx, 170 + 7 * 30 + 50, PAL.ink, PAL.red, 30, 'left', 1);
  // the address, on ruled lines
  const ay = 760;
  type('TO: WHOEVER IS WAITING', tx, ay, PAL.line, 8);
  rect(tx, ay + 7 * 8 + 14, 1030, 5, PAL.stoneShade);
  type('TEN LETTERS. ONE TAP EACH.', tx, ay + 100, PAL.red, 8);
  rect(tx, ay + 100 + 7 * 8 + 14, 1030, 5, PAL.stoneShade);
  // the six stamps, stuck on in a hurry
  const spots: [WorldId, number, number, number][] = [
    ['earth', 1335, 120, -0.05], ['atlantis', 1640, 104, 0.04], ['steam', 1945, 128, -0.03],
    ['beat', 1360, 470, 0.06], ['moon', 1665, 450, -0.04], ['orbit', 1960, 478, 0.05],
  ];
  for (const [id, x, y, r] of spots) {
    const st = stampOn(id, PAL.paper, 0);
    blit(g, st, x + 150, y + 190, 4, 4 + STAMP.w / 2, 4 + STAMP.h / 2, r);
  }
  // the postmark, struck across them: a date ring and its wavy lines running off over the stamps
  postmarkBig(1320, 500, 5, 'ANY AGE', 'ANY PLACE');
  // the pigeon on the corner of the envelope, just thrown
  const fx = 380, fy = ey + eh - B + 6;
  drawCut(courierCut('earth', 'release'), fx, fy, 16);
  // couriers of other ages along the same edge, watching it go
  drawCut(courierCut('moon', 'windup'), 1380, fy, 13);
  // the letter's way: up, over, and about to miss the edge
  const a: [number, number] = [650, 1150];
  const b: [number, number] = [2130, 1250];
  dotted(arc(a, b, 230), 40, 14, PAL.line, 0, 0.9);
  blit(g, letterSprite(2.2), b[0], b[1], 12, 10, 10);
  // where it was going: off the envelope
  dotted(arc(b, [2420, 1640], -40), 40, 14, 'rgba(43,32,48,0.35)');
  tapRing(b[0], b[1], 135, 22, 'TAP!', 9);
};

/* B. THE PIGEON, HUGE */
/** each place's stretch of the panorama: x of a 160-unit slice of its 360 x 640 picture, its name and age */
const STRIP: Record<string, { x: number; label: string }> = {
  earth: { x: 200, label: "CHANG'AN 750" }, atlantis: { x: 200, label: 'ATLANTIS' }, steam: { x: 140, label: 'STEAM CITY 1850' },
  beat: { x: 170, label: 'BEAT CITY 1989' }, moon: { x: 200, label: 'THE MOON 2069' }, orbit: { x: 156, label: 'STAR RING 2150' },
};
/** THE SIX PLACES AS ONE PANORAMA: six slices of the places' own pictures (the stamps' painters), oldest at the left, cut apart by a thin dark seam; `dim` darkens it */
const panorama = (dim: number) => {
  const sw = W / 6;
  const k = H / VH; // pixels a unit (2.5 at 1600 tall)
  SIX.forEach((id, i) => {
    const pic = placeSprite(id, true);
    const x0 = Math.round(i * sw);
    g.imageSmoothingEnabled = false;
    g.drawImage(pic, STRIP[id]!.x * 2, 0, (sw / k) * 2, VH * 2, x0, 0, Math.ceil(sw), H);
    // the Moon's slice: the Earth in its sky, as its stamp has it
    if (id === 'moon') g.drawImage(pic, 56 * 2, 119 * 2, 64 * 2, 64 * 2, x0 + 30, 120, 64 * k, 64 * k);
  });
  if (dim > 0) rect(0, 0, W, H, `rgba(20,16,28,${dim})`);
  for (let i = 1; i < 6; i++) rect(Math.round(i * sw) - 3, 0, 6, H, PAL.ink);
};

/* B. THE PIGEON, HUGE: the Chang'an courier mid-throw, six air-mail envelopes flying out, the name at the upper right.
   `scenery` puts Chang'an's own painted evening behind him (thumb-b); without it the plain banded sky (thumb-b-plain). */
const drawB = (scenery: boolean) => {
  const band = H / CHANGAN_SKY.length;
  CHANGAN_SKY.forEach((col, i) => rect(0, Math.floor(i * band), W, Math.ceil(band) + 1, col));
  const gy = 1270;
  if (scenery) changanEvening(gy);
  rect(0, gy, W, H - gy, PAL.line);
  rect(0, gy, W, 12, PAL.stoneShade);
  // the name
  const tx = 1060;
  typeShadow('PIGEON', tx, 110, PAL.paper, PAL.ink, 30, 'left', 1);
  typeShadow('POST', tx, 110 + 7 * 30 + 40, PAL.paper, PAL.ink, 30, 'left', 1);
  type('TEN LETTERS. ONE TAP EACH.', tx + 6, 640, PAL.ink, 8);
  // letters out of the satchel, each with a different place's stamp
  const path: [number, number, number, number, WorldId][] = [
    [905, 905, 120, -0.45, 'earth'], [1140, 830, 140, -0.22, 'atlantis'], [1400, 800, 155, 0.1, 'steam'],
    [1670, 830, 165, -0.14, 'beat'], [1940, 905, 175, 0.2, 'moon'], [2200, 1020, 185, 0.38, 'orbit'],
  ];
  dotted([[820, 960], ...path.map((p) => [p[0], p[1]] as [number, number])], 34, 12, PAL.ink, 0, 1);
  for (const [x, y, w, r, id] of path) envelope(x, y, w * 1.45, w, r, id, w / 170);
  drawCut(courierCut('earth', 'release'), 470, gy + 6, 24);
  // the foot: the six places
  SIX.forEach((id, i) => blit(g, stampOn(id, PAL.line), 300 + i * 330, gy + 46, 2.5, 0, 0));
  // (the owner took the line A NEW PLACE EVERY DAY off the cover: the stamps say it)
};
/**
 * CHANG'AN'S EVENING behind the courier, from the place's own painting (the stamp's picture, src/proto/scenes/changan.ts):
 * its post tower with the lanterns at the left edge, and its far hills, misty pagoda and ward roofs along the horizon,
 * laid end to end (every other one turned round so the join is not seen). A veil of the sky's own bands keeps it all
 * behind the courier, the name and the letters.
 */
const changanEvening = (gy: number) => {
  const k = 2.5;
  const pic = placeSprite('earth', true);
  // the horizon: hills, pagoda and roofs, 0..275 units across, 440..566 down (the sun above it left out)
  const hx = 0, hy = 380, hw = 270, hh = 186;
  const strip = document.createElement('canvas');
  strip.width = Math.round(hw * k);
  strip.height = Math.round(hh * k);
  const st = strip.getContext('2d')!;
  st.imageSmoothingEnabled = false;
  st.drawImage(pic, hx * 2, hy * 2, hw * 2, hh * 2, 0, 0, strip.width, strip.height);
  // its top edge fades into the sky
  st.globalCompositeOperation = 'destination-in';
  const m = st.createLinearGradient(0, 0, 0, strip.height);
  m.addColorStop(0, 'rgba(0,0,0,0)');
  m.addColorStop(0.3, '#000');
  m.addColorStop(1, '#000');
  st.fillStyle = m;
  st.fillRect(0, 0, strip.width, strip.height);
  g.imageSmoothingEnabled = false;
  for (let x = 0, n = 0; x < W; x += strip.width, n++) {
    g.save();
    if (n % 2) { g.translate(x + strip.width, 0); g.scale(-1, 1); g.drawImage(strip, 0, gy - strip.height); }
    else g.drawImage(strip, x, gy - strip.height);
    g.restore();
  }
  // the post tower at the right edge (where the painting itself cuts it off), from its finial down to the ground
  const tx = 246, ty = 36, tw = 114, th = 530;
  const tower = document.createElement('canvas');
  tower.width = Math.round(tw * k);
  tower.height = Math.round(th * k);
  const tc = tower.getContext('2d')!;
  tc.imageSmoothingEnabled = false;
  tc.drawImage(pic, tx * 2, ty * 2, tw * 2, th * 2, 0, 0, tower.width, tower.height);
  // its left edge (the painting's own sky beside the eaves) fades into the sky bands
  tc.globalCompositeOperation = 'destination-in';
  const tm = tc.createLinearGradient(0, 0, tower.width, 0);
  tm.addColorStop(0, 'rgba(0,0,0,0)');
  tm.addColorStop(0.2, '#000');
  tm.addColorStop(1, '#000');
  tc.fillStyle = tm;
  tc.fillRect(0, 0, tower.width, tower.height);
  g.drawImage(tower, W - tower.width, gy - tower.height);
  // the veil: each band of sky laid thinly back over what stands in it
  const band = H / CHANGAN_SKY.length;
  g.save();
  g.globalAlpha = 0.42;
  CHANGAN_SKY.forEach((col, i) => rect(0, Math.floor(i * band), W, Math.ceil(band) + 1, col));
  g.restore();
};
DESIGNS.b = () => drawB(true);
DESIGNS['b-plain'] = () => drawB(false);

/* C. A SHEET OF SIX, ONE PRINTED UPSIDE DOWN (the Star Ring: there is no up in orbit) */
DESIGNS.c = () => {
  panorama(0.8);
  const tx = 110;
  typeShadow('PIGEON', tx, 160, PAL.paper, PAL.red, 25, 'left', 1);
  typeShadow('POST', tx, 160 + 7 * 25 + 44, PAL.paper, PAL.red, 25, 'left', 1);
  type('TEN LETTERS.', tx, 690, PAL.gold, 9);
  type('ONE TAP EACH.', tx, 690 + 90, PAL.gold, 9);
  type('A NEW PLACE EVERY DAY.', tx, 690 + 180, PAL.gold, 6);
  type('MISPRINT? NO.', tx, 1130, '#9aa1ab', 6);
  type('THERE IS NO UP IN ORBIT.', tx, 1130 + 64, '#9aa1ab', 6);
  // a red pencil line from the joke to the misprint
  for (let x = tx + 760; x < 1000; x += 26) rect(x, 1130 + 64 + 18, 14, 8, PAL.redLight);
  // the sheet
  const sx = 990, sy = 70, cw = 430, chh = 715, gut = 0;
  const sw = 3 * cw, sh = 2 * chh;
  rect(sx + 14, sy + 18, sw + 60, sh + 60, 'rgba(0,0,0,0.5)');
  rect(sx, sy, sw + 60, sh + 60, '#f3e6c4');
  paperGrain(sx, sy, sw + 60, sh + 60, '#e6d6b0', 1600, 6, 7);
  const ox = sx + 30, oy = sy + 30;
  // the misprint sits at the foot on the left, beside the line that explains it
  const SHEET: WorldId[] = ['earth', 'atlantis', 'steam', 'orbit', 'beat', 'moon'];
  SHEET.forEach((id, i) => {
    const x = ox + (i % 3) * (cw + gut), y = oy + Math.floor(i / 3) * (chh + gut);
    stampFace(id, x, y, cw, chh, id === 'orbit');
  });
  // the perforations between them: holes through to the table
  for (let k = 0; k <= 3; k++) for (let yy = oy + 10; yy < oy + sh; yy += 30) disc(ox + k * cw, yy, 8, PAL.line);
  for (let k = 0; k <= 2; k++) for (let xx = ox + 10; xx < ox + sw; xx += 30) disc(xx, oy + k * chh, 8, PAL.line);
};
/** one big stamp of the sheet: frame, the place's picture, the courier in its dress with a letter, the place's name */
const stampFace = (id: WorldId, x: number, y: number, w: number, h: number, inverted: boolean) => {
  const [frame, inner] = FRAME[id]!;
  const m = 30;
  rect(x + m, y + m, w - 2 * m, h - 2 * m - 70, frame);
  rect(x + m + 12, y + m + 12, w - 2 * m - 24, h - 2 * m - 94, inner);
  const px = x + m + 17, py = y + m + 17, pw = w - 2 * m - 34, ph = h - 2 * m - 104;
  g.save();
  g.beginPath();
  g.rect(px, py, pw, ph);
  g.clip();
  if (inverted) { g.translate(px + pw / 2, py + ph / 2); g.rotate(Math.PI); g.translate(-(px + pw / 2), -(py + ph / 2)); }
  const scene = sceneSprite(id);
  const crop = PICTURE[id]!;
  g.imageSmoothingEnabled = false;
  g.drawImage(scene, crop.x * 2, crop.y * 2, crop.w * 2, crop.w * 2 * (ph / pw), px, py, pw, pw * (ph / pw));
  rect(px, py, pw, ph, 'rgba(20,16,28,0.28)');
  drawCut(courierCut(id, 'windup'), px + pw / 2 + 4, py + ph - 30, 10);
  g.restore();
  // the empty value box, as the game's stamps have
  rect(px + pw - 62, py + 16, 46, 46, inner);
  rect(px + pw - 58, py + 20, 38, 38, 'rgba(20,16,28,0.55)');
  const nm = NAME[id]!;
  const sc = width7(nm, 5) <= w - 2 * m ? 5 : 4;
  type(nm, x + w / 2, y + h - m - 58, PAL.line, sc, 'center');
};
/** which part of each painted place stands behind its courier (360 x 640 units) */
const PICTURE: Record<string, { x: number; y: number; w: number }> = {
  earth: { x: 150, y: 140, w: 210 }, atlantis: { x: 40, y: 260, w: 260 }, steam: { x: 150, y: 60, w: 210 },
  beat: { x: 50, y: 250, w: 260 }, moon: { x: 200, y: 110, w: 160 }, orbit: { x: 140, y: 170, w: 200 },
};
const scenes = new Map<string, HTMLCanvasElement>();
const sceneSprite = (id: WorldId): HTMLCanvasElement => {
  const had = scenes.get(id);
  if (had) return had;
  const cv = sprite(VW, VH, sceneBack(id));
  scenes.set(id, cv);
  return cv;
};
/** the date ring and its wavy lines, in the manner of the game's cancellation (stamps.ts paintCancel), k pixels a unit */
const postmarkBig = (cx: number, cy: number, k: number, top: string, bottom: string) => {
  const cv = sprite(260, 90, (c) => {
    c.strokeStyle = PAL.red;
    c.lineWidth = 2.5;
    for (const r of [42, 37]) { c.beginPath(); c.arc(45, 45, r, 0, Math.PI * 2); c.stroke(); }
    text7(c, top, 45, 26, PAL.red, 1, 'center');
    text7(c, 'TODAY', 45, 38.5, PAL.red, 2, 'center');
    text7(c, bottom, 45, 57, PAL.red, 1, 'center');
    c.lineWidth = 2;
    for (let l = 0; l < 4; l++) {
      c.beginPath();
      for (let x = 90; x <= 196; x++) {
        const y = 22 + l * 15 + Math.sin(x * 0.18 + l) * 3;
        if (x === 90) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.stroke();
    }
  });
  g.save();
  g.globalAlpha = 0.85;
  blit(g, cv, cx, cy, k, 45, 45, -0.08);
  g.restore();
};


/* ---------- the page ---------- */

const thumb = (name: string): { ok: boolean } => {
  const cv = document.getElementById('out') as HTMLCanvasElement;
  cv.width = W;
  cv.height = H;
  g = cv.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  const d = DESIGNS[name];
  if (!d) throw new Error(`no design ${name}`);
  d();
  return { ok: true };
};
/** the big picture drawn into a 300 x 200 canvas, as the gallery list shows it */
const small = (): { ok: boolean } => {
  const big = document.getElementById('out') as HTMLCanvasElement;
  const sv = document.getElementById('small') as HTMLCanvasElement;
  sv.width = 300;
  sv.height = 200;
  const s = sv.getContext('2d')!;
  s.imageSmoothingEnabled = true;
  s.imageSmoothingQuality = 'high';
  s.drawImage(big, 0, 0, 300, 200);
  return { ok: true };
};
Object.assign(window, { thumb, small, size: (w: number, h: number) => { W = w; H = h; } });
// (kept for the designs below)
void paintCancel; void postmark;
