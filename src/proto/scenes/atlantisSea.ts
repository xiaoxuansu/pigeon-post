// Atlantis, what the rule plays with: the five swimming scallops, the lantern jellyfish and its bottle, the diving
// bell on its chains, the rip, and the three depths of the file. All of it is painted from numbers the page hands
// over (the rules' own: where each mouth is, how wide it gapes, how fast the rip runs), so what is seen is what is
// judged. Flat 2D, drawn in code; every still shape is baked once with the one-unit outline the scene's objects have.
import { canvasOf, hash } from '../art/base';
import type { Ctx } from '../art/base';
import { BELL_PERCH, FILE, FILE_Y, RIP } from '../../game/rescue';
import { B, disc, outlined, poly, stroke } from './atlantisKit';
import type { P } from './atlantisKit';

const INK = '#16303e';

/* ---------- the scallops ---------- */

type Tone = { base: string; lite: string; dark: string; rib: string };
/** each of the five its own colour: coral, amber, rose, lilac, pearl */
const TONES: readonly Tone[] = [
  { base: '#e9785a', lite: '#ffb08a', dark: '#b14a38', rib: '#c85c44' },
  { base: '#f0aa3c', lite: '#ffd98a', dark: '#b06e1e', rib: '#d08a28' },
  { base: '#e2689c', lite: '#ffa8c8', dark: '#a53a6c', rib: '#c44c80' },
  { base: '#a88be4', lite: '#d4c2ff', dark: '#6c54b0', rib: '#8a6ccc' },
  { base: '#efe2c4', lite: '#fffaf0', dark: '#b3a07a', rib: '#d2c29c' },
];
/** a fed scallop keeps a memory of its colour under the grey */
const FED: readonly Tone[] = [
  { base: '#6c5a5e', lite: '#86747a', dark: '#44383e', rib: '#57484e' },
  { base: '#6e6450', lite: '#8a7f66', dark: '#454032', rib: '#5a5240' },
  { base: '#6a566a', lite: '#857086', dark: '#433646', rib: '#574658' },
  { base: '#5c5a78', lite: '#777594', dark: '#3a3950', rib: '#4b4a64' },
  { base: '#6c6e68', lite: '#878a82', dark: '#444642', rib: '#585a54' },
];
const SW = 48;
const SH = 46;
/** where the middle of the lip sits inside a scallop's sprite */
const SX = 24;
const SY = 26;
const LOBES = 7;

/** a fan: ribs radiating from the hinge to a scalloped edge. `r` is hinge to rim, `SPREAD` its half angle (radians either side of upright), `squash` flattens it (a valve tipped toward the eye). */
const fan = (c: Ctx, hx: number, hy: number, r: number, SPREAD: number, squash: number, k: Tone) => {
  const at = (a: number, d: number): P => [hx + Math.sin(a) * d, hy - Math.cos(a) * d * squash];
  const rim: P[] = [];
  for (let i = 0; i <= 12; i++) rim.push(at(-SPREAD + (2 * SPREAD * i) / 12, r - 1.5));
  poly(c, [[hx - 3, hy], ...rim, [hx + 3, hy]], k.base, 0.5);
  // the scalloped edge: one round lobe at the end of every rib
  const step = (2 * SPREAD) / LOBES;
  for (let i = 0; i < LOBES; i++) {
    const a = -SPREAD + step * (i + 0.5);
    const [x, y] = at(a, r - 2.2);
    disc(c, x, y, 2.7, 2.7 * Math.max(0.6, squash), k.base, 0.5);
    disc(c, x - 0.4, y - 0.6 * squash, 1.5, 1.2 * Math.max(0.6, squash), k.lite, 0.5);
  }
  // the ribs: the grooves between the lobes run down to the hinge
  for (let i = 0; i <= LOBES; i++) {
    const a = -SPREAD + step * i;
    const [x0, y0] = at(a, 4);
    const [x1, y1] = at(a, r - 2.6);
    stroke(c, x0, y0, x1, y1, 1, k.dark, 0.5);
  }
  // a band of growth across the ribs, and light on the crown of each
  for (let i = 0; i < LOBES; i++) {
    const a = -SPREAD + step * (i + 0.5);
    const [x, y] = at(a, r * 0.6);
    B(c, x - 0.5, y, 1, 1, k.rib);
    const [lx, ly] = at(a, r * 0.82);
    B(c, lx - 0.5, ly - 0.5, 1, 1.5, k.lite);
  }
};
/** a colour between two others (t 0 gives a, 1 gives b) */
const mix = (a: string, b: string, t: number): string => {
  const ch = (h: string, i: number): number => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2].map((i) => Math.round(ch(a, i) + (ch(b, i) - ch(a, i)) * t).toString(16).padStart(2, '0')).join('')}`;
};
/**
 * The far valve of an open scallop, its inside toward us: a pale half-fan in a light tint of the scallop's own
 * colour, plainly ribbed (every rib runs back to the hinge), its rim a row of small points each tipped in the
 * shell's full colour. Nothing round or puffy: it has to read as the other half of the same shell.
 */
const farValve = (c: Ctx, hx: number, hy: number, r: number, SPREAD: number, k: Tone) => {
  const at = (a: number, d: number): P => [hx + Math.sin(a) * d, hy - Math.cos(a) * d];
  const pale = mix(k.lite, '#ffffff', 0.45);
  const groove = mix(k.base, k.lite, 0.35);
  const N = 9;
  const step = (2 * SPREAD) / N;
  // the rim: one shallow point at the end of every rib
  const rim: P[] = [];
  for (let i = 0; i < N; i++) {
    rim.push(at(-SPREAD + step * i, r - 3.2));
    rim.push(at(-SPREAD + step * (i + 0.5), r - 1));
  }
  rim.push(at(SPREAD, r - 3.2));
  poly(c, [[hx - 3, hy], ...rim, [hx + 3, hy]], pale, 0.5);
  // the half nearer the hinge lies in the shell's own shade
  const low: P[] = [];
  for (let i = 0; i <= 12; i++) low.push(at(-SPREAD + (2 * SPREAD * i) / 12, r * 0.74));
  poly(c, [[hx - 3, hy], ...low, [hx + 3, hy]], mix(k.lite, k.base, 0.3), 0.5);
  // the ribs: a groove between every two, all the way back to the hinge
  for (let i = 0; i <= N; i++) {
    const a = -SPREAD + step * i;
    const [x0, y0] = at(a, 4);
    const [x1, y1] = at(a, r - 3.4);
    stroke(c, x0, y0, x1, y1, 1, i === 0 || i === N ? k.dark : groove, 0.5);
  }
  // light on the crown of every rib, and its tip in the shell's full colour
  for (let i = 0; i < N; i++) {
    const a = -SPREAD + step * (i + 0.5);
    const [lx, ly] = at(a, r - 6.5);
    B(c, lx - 0.5, ly, 1, 2.5, '#ffffff');
    const [tx, ty] = at(a, r - 1.6);
    B(c, tx - 1, ty - 0.5, 2, 1.5, k.base);
    B(c, tx - 0.5, ty - 1, 1, 0.5, k.dark);
  }
};
/** the hinge with its two ears: the square shoulders every scallop has */
const hinge = (c: Ctx, hx: number, hy: number, k: Tone) => {
  B(c, hx - 7, hy - 2.5, 14, 3.5, k.dark);
  B(c, hx - 7, hy - 2.5, 14, 1, k.base);
  B(c, hx - 2, hy - 3.5, 4, 5, k.rib);
  B(c, hx - 1, hy - 3.5, 2, 1, k.lite);
};
/**
 * One scallop, seen from in front of its gape: the far valve stands up behind (a pale ribbed half-fan), the
 * near valve is tipped toward the eye, and between them is the dark mouth, exactly `gape` wide on the line of the
 * lip, edged by the mantle with its row of blue eyes. `clap` 0 to 2 lowers the far valve (the stroke it swims by).
 * The hinge leads a little to the left: it swims hinge-first.
 */
const paintOpen = (c: Ctx, gape: number, k: Tone, clap: number) => {
  const hx = SX - 3;
  const hy = SY + 16;
  farValve(c, hx + 1.5, hy, 34 - clap * 2.5, 0.6, k);
  // the mouth
  const g = gape / 2;
  disc(c, SX, SY - 1.5, g + 1.5, 5, '#f2c9a0', 0.5);
  disc(c, SX, SY - 1, g, 4, '#0b1a26', 0.5);
  disc(c, SX, SY + 0.5, g * 0.6, 1.5, '#17364a', 0.5);
  fan(c, hx, hy, 19, 0.98, 0.84, k);
  hinge(c, hx, hy, k);
  // the lip that takes mail: a bright bar exactly as wide as the gape
  B(c, SX - g, SY - 1, gape, 2, '#fff3c4');
  B(c, SX - g, SY - 1, gape, 0.5, '#ffffff');
  // the eyes along the mantle: tiny, blue, each with a spark
  const eyes = Math.max(4, Math.round(gape / 4.5));
  for (let i = 0; i < eyes; i++) {
    const u = (i + 0.5) / eyes;
    const x = SX - g + u * gape;
    const y = SY - 1.5 - 3.4 * Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2));
    B(c, x - 0.75, y - 0.75, 1.5, 1.5, '#1c6fd8');
    B(c, x - 0.25, y - 0.75, 0.5, 0.5, '#c8f0ff');
  }
};
/** fed and shut: one fan, both valves together, dim, with the corner of its letter caught in the seam */
const paintFed = (c: Ctx, k: Tone) => {
  const hx = SX - 3;
  const hy = SY + 16;
  // the letter's corner and its seal, pinched at the rim
  B(c, SX - 3, SY - 14, 8, 8, '#f6ecd4');
  B(c, SX - 3, SY - 14, 8, 1, '#ffffff');
  B(c, SX + 3, SY - 14, 2, 2, '#e2d3b0');
  B(c, SX - 0.5, SY - 12, 3, 2.5, '#c8371b');
  fan(c, hx + 1, hy, 25, 0.74, 1, k);
  hinge(c, hx, hy, k);
  // the seam where the valves meet
  B(c, SX - 14, SY - 2.5, 28, 0.5, k.dark);
};
const sprites = new Map<string, HTMLCanvasElement>();
const spriteOf = (i: number, open: boolean, gape: number, clap: number): HTMLCanvasElement => {
  const key = `${i}/${open ? 'o' : 'f'}/${gape}/${clap}`;
  const had = sprites.get(key);
  if (had) return had;
  const tone = (open ? TONES : FED)[i % TONES.length] ?? { base: '#e9785a', lite: '#ffb08a', dark: '#b14a38', rib: '#c85c44' };
  const cv = outlined(SW, SH, INK, (q) => (open ? paintOpen(q, gape, tone, clap) : paintFed(q, tone)));
  sprites.set(key, cv);
  return cv;
};

export type ScallopLook = {
  /** the middle of its lip, as the rules have it */
  x: number;
  y: number;
  gape: number;
  /** its identity, 0 to 4: its colour */
  i: number;
  open: boolean;
  /** false while it passes behind scenery: nothing can touch it */
  live: boolean;
  /** seconds since it was fed or reopened */
  since: number;
  /** how fast the file swims (units a second): it sets the beat of the clapping */
  swim: number;
};
/** an out-of-play scallop is not drawn within EDGE_GONE units of the lane's end, and is whole EDGE_FADE units further in */
const EDGE_GONE = 3;
const EDGE_FADE = 12;
/** how long one clap takes at this pace: a racing file claps fast */
const clapPeriod = (swim: number): number => 0.42 + 13 / Math.max(10, swim);
/** One scallop of the file. An open one swims by clapping: the far valve dips, and a jet of bubbles is left behind it. */
export const paintScallop = (c: Ctx, s: ScallopLook, t: number) => {
  const period = clapPeriod(s.swim);
  const u = (((t + s.i * 0.37) / period) % 1 + 1) % 1;
  const clap = !s.open ? 0 : u < 0.1 ? 1 : u < 0.22 ? 2 : u < 0.32 ? 1 : 0;
  const snap = !s.open && s.since < 0.12 ? 1 : 0;
  const x = Math.round(s.x * 2) / 2;
  const y = Math.round((s.y + (s.open ? Math.sin(t * 2.2 + s.i * 1.9) * 0.6 : 0) + snap) * 2) / 2;
  // Out of play it is at the very end of the lane, coming in or going out: it thins away over the last few units
  // before the lane's edge (never a see-through ghost hanging over the column or the tower's foot).
  const edge = Math.min(s.x - FILE.x0, FILE.x1 - s.x);
  const shown = s.live ? 1 : Math.max(0, Math.min(1, (edge - EDGE_GONE) / EDGE_FADE));
  if (shown <= 0) return;
  c.globalAlpha = shown;
  if (s.open && s.live) {
    // the jet: three bubbles thrown out behind (the file swims left) on every clap
    const age = (u - 0.16 + 1) % 1;
    for (let b = 0; b < 3; b++) {
      const a = age + b * 0.12;
      if (a > 0.75) continue;
      const bx = x + 15 + a * (16 + b * 5) + b * 2;
      const by = y - 2 - b * 3 - a * 9;
      c.globalAlpha = 0.8 * (1 - a / 0.75);
      B(c, bx - 1, by - 1, 2, 2, '#dff6ff');
      B(c, bx - 0.5, by - 0.5, 0.5, 0.5, '#ffffff');
    }
    c.globalAlpha = 1;
  }
  c.globalAlpha = shown;
  c.drawImage(spriteOf(s.i, s.open, Math.round(s.gape), clap), x - SX, y - SY);
  c.globalAlpha = 1;
};

/* ---------- the three depths ---------- */

let lanesCv: HTMLCanvasElement | undefined;
/** The file swims at three depths: three lanes of clear water over the bed, each with its mark at the bell's end. */
export const paintLanes = (c: Ctx) => {
  if (!lanesCv) {
    const [cv, q] = canvasOf(360, 640);
    lanesCv = cv;
    {
      const depths = [...new Set(FILE_Y)].sort((a, b) => a - b);
      depths.forEach((y, k) => {
        // a veil of deeper water, thinning out toward both ends (so it is a lane, not a box)
        q.globalAlpha = 0.085 + k * 0.02;
        for (let e = 0; e < 3; e++) B(q, FILE.x0 + 8 + e * 10, y - 9 + e * 2, FILE.x1 - FILE.x0 - 16 - e * 20, 27 - e * 4, '#06222e');
        q.globalAlpha = 0.3;
        // the lane's floor line, dashed
        for (let x = FILE.x0 - 4; x < FILE.x1 + 4; x += 8) B(q, x, y + 18, 4, 0.5, '#9fe0e6');
        q.globalAlpha = 0.75;
        // its mark: one, two or three pips, shallow to deep
        for (let p = 0; p <= k; p++) B(q, FILE.x0 - 4 + p * 3, y + 14, 2, 2, '#bfeef2');
      });
      q.globalAlpha = 1;
    }
  }
  c.drawImage(lanesCv, 0, 0);
};

/* ---------- the rip ---------- */

/**
 * The rip: the band of fast water a falling bottle is carried along in. `run` is its speed (units a second, above
 * zero toward the tower); `clock` is seconds of flow. The band is always there as a strip of lighter water with a hard
 * top and bottom (fainter while the water is still), so its place is known before it ever runs. Running, it is streaks
 * with a bright head, chevrons that point the way it goes, and bits of weed carried along; the faster it runs, the
 * more chevrons and streaks (two chevrons at 105 units a second, five at 300): direction and speed both read in a
 * still picture.
 */
export const paintRip = (c: Ctx, run: number, clock: number) => {
  const x0 = 44;
  const x1 = 308;
  const w = x1 - x0;
  const h = RIP.y1 - RIP.y0;
  // THE BAND IS A PLACE: a flat strip of lighter water with a hard top and bottom, there in still water too
  c.globalAlpha = run === 0 ? 0.08 : 0.16;
  B(c, x0, RIP.y0, w, h, '#c4f4f6');
  B(c, x0 - 6, RIP.y0 + 3, 6, h - 6, '#c4f4f6');
  B(c, x1, RIP.y0 + 3, 6, h - 6, '#c4f4f6');
  c.globalAlpha = run === 0 ? 0.3 : 0.6;
  B(c, x0, RIP.y0 - 1, w, 1, '#d8fbfb');
  B(c, x0, RIP.y1, w, 1, '#d8fbfb');
  c.globalAlpha = run === 0 ? 0.2 : 0.4;
  B(c, x0, RIP.y1 + 1, w, 0.5, '#0a2a38');
  c.globalAlpha = 1;
  if (run === 0) return;
  const dir = run > 0 ? 1 : -1;
  const pace = Math.abs(run);
  // HOW FAST IT RUNS IS COUNTED OUT: two chevrons for the slowest water, five for the fastest, and streaks to match
  const many = Math.max(2, Math.min(5, Math.round(1 + pace / 75)));
  const wrap = (v: number): number => x0 + ((((v - x0) % w) + w) % w);
  // streaks: each a dash with a bright head at its leading end, longer in faster water
  for (let k = 0; k < many * 4; k++) {
    const y = RIP.y0 + 3 + hash(k, 31) * (h - 6);
    const len = 6 + hash(k, 32) * 8 + pace * 0.07;
    const speed = run * (0.75 + hash(k, 33) * 0.5);
    const head = wrap(x0 + hash(k, 34) * w + speed * clock);
    c.globalAlpha = 0.6 + hash(k, 35) * 0.35;
    for (let d = 0; d < len; d += 2) {
      const x = head - dir * d;
      if (x < x0 || x > x1 - 2) continue;
      B(c, x, Math.round(y * 2) / 2, 2, d < 4 ? 1.5 : 1, d < 4 ? '#ffffff' : '#cdf3f7');
    }
  }
  // chevrons riding the water, dark-edged so they read on the pale city behind
  for (let k = 0; k < many; k++) {
    // (they turn round inside the band, a margin in from each end, so the count on screen is always the whole count)
    const span = w - 24;
    const x = x0 + 12 + (((((k + 0.3) * (span / many) + run * clock) % span) + span) % span);
    const y = RIP.y0 + h / 2;
    for (const [col, grow, a] of [[INK, 1, 0.55], ['#ffffff', 0, 0.95]] as const) {
      c.globalAlpha = a;
      for (let d = 0; d < 5; d++) {
        B(c, x - dir * d * 1.5 - grow / 2, y - d * 1.5 - 1 - grow / 2, 2 + grow, 2 + grow, col);
        B(c, x - dir * d * 1.5 - grow / 2, y + d * 1.5 - 1 - grow / 2, 2 + grow, 2 + grow, col);
      }
    }
  }
  // torn weed, carried along
  for (let k = 0; k < 4; k++) {
    const x = wrap(x0 + hash(k, 41) * w + run * 0.9 * clock);
    const y = RIP.y0 + 4 + hash(k, 42) * (h - 8) + Math.sin(clock * 5 + k) * 1.5;
    c.globalAlpha = 0.8;
    B(c, x, y, 3, 1, '#5fae7a');
    B(c, x - dir * 2, y + 1, 2, 1, '#3f8a62');
  }
  c.globalAlpha = 1;
};

/* ---------- the bottle and the lantern jellyfish ---------- */

/** The bottle the letter travels in: pale glass, a cork, the rolled letter with its red seal. `lean` (-1 to 1) tips it the way the water carries it. */
export const paintBottle = (c: Ctx, x: number, y: number, lean = 0) => {
  const l = Math.max(-1, Math.min(1, lean));
  const sx = (dy: number): number => x + l * dy * -0.45;
  // outline
  B(c, sx(-10) - 2.5, y - 11, 5, 4, INK);
  B(c, sx(-6) - 3, y - 8, 6, 3, INK);
  B(c, sx(0) - 4.5, y - 6, 9, 13, INK);
  // cork, neck, body
  B(c, sx(-10) - 1.5, y - 10, 3, 2.5, '#a9713f');
  B(c, sx(-10) - 1.5, y - 10, 3, 0.5, '#d49a62');
  B(c, sx(-6) - 2, y - 7.5, 4, 2.5, '#c9f2ee');
  B(c, sx(0) - 3.5, y - 5, 7, 11, '#bfeee6');
  B(c, sx(0) - 3.5, y - 5, 1.5, 11, '#effffb');
  B(c, sx(0) + 2, y - 5, 1.5, 11, '#8fd0cc');
  // the letter, rolled, with its seal
  B(c, sx(1) - 1.5, y - 3, 3.5, 8, '#f6ecd4');
  B(c, sx(1) - 1.5, y, 3.5, 1.5, '#c8371b');
};

/**
 * The lantern jellyfish, the carrier: a glowing bell whose arms hold the bottle by the neck. (x, y) is the middle of
 * its rim; the bottle hangs 13 units under it.
 */
export const paintJellyfish = (c: Ctx, x: number, y: number, alpha: number, t: number, holding: boolean) => {
  if (alpha <= 0) return;
  const beat = Math.sin(t * 5);
  const rx = beat > 0 ? 10 : 11;
  const ry = beat > 0 ? 11 : 10;
  const px = Math.round(x);
  const py = Math.round(y);
  // its light: flat rounded steps
  c.globalAlpha = 0.1 * alpha;
  disc(c, px, py - 3, 24, 24, '#5fe6d2', 1);
  c.globalAlpha = 0.14 * alpha;
  disc(c, px, py - 3, 16, 16, '#9ff8e4', 1);
  c.globalAlpha = alpha;
  // arms first, so the bell sits over their roots
  for (let k = 0; k < 5; k++) {
    const bx = px - rx + 2 + (k * (rx * 2 - 4)) / 4;
    const n = holding ? (k === 0 || k === 4 ? 8 : 5) : 9 + (k % 2) * 3;
    for (let s = 0; s < n; s += 1) {
      const pull = holding ? (px - bx) * (s / n) * 0.7 : 0;
      const sway = Math.sin(t * 6 + k * 1.3 + s * 0.6) * (holding ? 0.4 : 0.5 + s * 0.12);
      B(c, bx + pull + sway - 0.5, py + 1 + s, 1.5, 1.5, s < n / 2 ? '#7ff0dc' : '#2fb3aa');
    }
  }
  // the bell: a dark rim line, a bright dome, the lantern inside
  for (let yy = -ry; yy < 0; yy++) {
    const d = (Math.abs(yy) - 0.5) / ry;
    const hw = Math.round(rx * Math.sqrt(1 - d * d));
    B(c, px - hw - 1, py + yy - 1, hw * 2 + 2, 2, '#147a80');
  }
  for (let yy = -ry; yy < 0; yy++) {
    const d = (Math.abs(yy) - 0.5) / ry;
    const hw = Math.round(rx * Math.sqrt(1 - d * d));
    B(c, px - hw, py + yy, hw * 2, 1, '#5fe6d2');
    if (hw > 3) B(c, px - hw + 2, py + yy, Math.round(hw * 0.7), 1, '#b8fff0');
  }
  B(c, px - 5, py - ry + 2, 4, 2, '#effffb');
  B(c, px - 2, py - 6, 4, 4, '#fff3c4');
  B(c, px - 1, py - 5, 2, 2, '#ffffff');
  B(c, px - rx, py - 1, rx * 2, 1, '#2fb3aa');
  B(c, px - rx - 1, py, rx * 2 + 2, 1.5, '#1f8f94');
  for (let k = 0; k < 4; k++) B(c, px - rx + 2 + k * ((rx * 2 - 5) / 3), py - 1, 1, 1, '#b8fff0');
  c.globalAlpha = 1;
};

/* ---------- the diving bell ---------- */

const BW = 64;
const BH = 56;
let bellCv: HTMLCanvasElement | undefined;
/** the bell itself, baked: a brass dome gone green in bands, a round port with a lamp behind it, a deck on top to stand on */
const bellSprite = (): HTMLCanvasElement => {
  if (bellCv) return bellCv;
  bellCv = outlined(BW, BH, INK, (c) => {
    const cx = BW / 2;
    const K = { brass: '#c79a3c', lite: '#f0cf78', dark: '#8c6a2a', deep: '#5e4518', green: '#3f9486', greenL: '#74c4ad', greenD: '#2a7068' };
    // the deck and its two shackles
    B(c, cx - 20, 4, 40, 4, K.dark);
    B(c, cx - 20, 4, 40, 1, K.lite);
    for (const dx of [-17, 17]) {
      B(c, cx + dx - 2, 1, 4, 3, K.brass);
      B(c, cx + dx - 1, 0, 2, 1, K.lite);
    }
    for (let x = cx - 17; x <= cx + 17; x += 6) B(c, x - 0.5, 6, 1, 1, K.deep);
    // the dome: shoulders, then the straight wall, then the flared skirt
    for (let y = 8; y < 18; y++) {
      const u = (y - 8) / 10;
      const hw = 14 + 7 * Math.sqrt(1 - (1 - u) * (1 - u));
      B(c, cx - hw, y, hw * 2, 1, K.brass);
      B(c, cx - hw, y, 3, 1, K.lite);
      B(c, cx + hw - 4, y, 4, 1, K.dark);
    }
    B(c, cx - 21, 18, 42, 22, K.brass);
    B(c, cx - 21, 18, 3, 22, K.lite);
    B(c, cx - 17, 18, 1, 22, K.lite);
    B(c, cx + 15, 18, 6, 22, K.dark);
    // bands gone green, with rivets
    for (const y of [18, 37]) {
      B(c, cx - 21, y, 42, 3, K.green);
      B(c, cx - 21, y, 42, 0.5, K.greenL);
      B(c, cx + 15, y, 6, 3, K.greenD);
      for (let x = cx - 18; x <= cx + 18; x += 6) B(c, x - 0.5, y + 1, 1, 1, K.greenL);
    }
    // the skirt
    poly(c, [[cx - 21, 40], [cx + 21, 40], [cx + 25, 47], [cx - 25, 47]], K.brass, 0.5);
    B(c, cx - 25, 46, 50, 2.5, K.dark);
    B(c, cx - 25, 46, 50, 0.5, K.lite);
    B(c, cx - 22, 41, 3, 5, K.lite);
    // weed and a barnacle or two: it has hung here a long time
    B(c, cx - 21, 21, 2, 6, K.greenD);
    B(c, cx - 20, 27, 1, 4, K.green);
    B(c, cx + 12, 40, 2, 4, K.greenD);
    B(c, cx + 9, 33, 2, 2, '#e8e2d0');
    B(c, cx - 12, 43, 2, 2, '#e8e2d0');
    // the port: a brass ring, bolts, sea-green glass with the lamp's light in it
    disc(c, cx, 28, 8, 8, K.deep, 0.5);
    disc(c, cx, 28, 7, 7, K.lite, 0.5);
    disc(c, cx, 28, 5.5, 5.5, '#123c48', 0.5);
    disc(c, cx, 28, 4.5, 4.5, '#2f8f94', 0.5);
    disc(c, cx + 1, 29, 2.5, 2.5, '#ffd98a', 0.5);
    B(c, cx - 3, 25, 2.5, 1.5, '#dffff8');
    for (const [dx, dy] of [[0, -6.5], [6.5, 0], [0, 6.5], [-6.5, 0]] as const) B(c, cx + dx - 0.5, 28 + dy - 0.5, 1, 1, K.deep);
  });
  return bellCv;
};
/**
 * The diving bell the courier rides, hung on two chains from the surface: (fx, top) is where his feet stand, and the
 * rules sink that a notch with every letter. A breath of bubbles leaks from under the skirt.
 */
export const paintDivingBell = (c: Ctx, fx: number, top: number, t: number) => {
  const x = Math.round(fx * 2) / 2;
  const y = Math.round(top * 2) / 2;
  // the chains: long links and short, link by link up to the surface
  for (const dx of [-17, 17]) {
    B(c, x + dx - 1.5, 40, 3, y - 40, INK);
    for (let ly = y - 6, k = 0; ly > 36; ly -= 6, k++) {
      B(c, x + dx - 1, ly, 2, 4, k % 2 ? '#b58a38' : '#d8b05a');
      B(c, x + dx - 0.5, ly + 4, 1, 2, '#7a5c24');
      B(c, x + dx - 1, ly, 0.5, 4, '#f0cf78');
    }
  }
  c.drawImage(bellSprite(), x - BW / 2, y - 5);
  // the breath from under the skirt
  for (let k = 0; k < 4; k++) {
    const u = ((t * 0.45 + k * 0.27) % 1 + 1) % 1;
    const bx = x + 22 + Math.sin(u * 9 + k * 2) * 2.5 + k;
    const by = y + 42 - u * 54;
    if (by < 44) continue;
    c.globalAlpha = 0.75 * (1 - u);
    const r = u < 0.5 ? 2 : 1.5;
    B(c, bx - r / 2, by - r / 2, r, r, '#dff6ff');
    B(c, bx - r / 2, by - r / 2, 0.5, 0.5, '#ffffff');
  }
  c.globalAlpha = 1;
};

/* ---------- the place at rest: for the stamp, the album and the card ---------- */

/** The rule's own things standing still, over the painted back: the lanes, the file with all five open, the bell, the jellyfish with its bottle. */
export const paintStillSea = (c: Ctx, t: number) => {
  paintLanes(c);
  paintRip(c, 0, 0);
  for (let i = 0; i < FILE_Y.length; i++) {
    paintScallop(c, { x: FILE.x0 + 30 + i * FILE.gap, y: FILE_Y[i] ?? 472, gape: 30, i, open: true, live: true, since: 9, swim: 20 }, t);
  }
  paintDivingBell(c, BELL_PERCH.x - 8, BELL_PERCH.top + 18, t);
  paintJellyfish(c, 150, 371, 1, t, true);
  paintBottle(c, 150, 384);
};
