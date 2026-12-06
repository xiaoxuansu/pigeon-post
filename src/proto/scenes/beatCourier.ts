// The courier in Beat City, the present day: the pigeon as a skater. An oversized orange hoodie with a teal stripe, a
// flat-brim cap worn sideways, headphones round his neck, white sneakers, the mail bag with a record in it. HE KEEPS
// THE BEAT WITH HIS FEET AND HIS BOARD, never with his head: on the beat his back foot stamps the tail and the nose
// pops, on the half beat his front foot taps the nose down. His own moves: he holds the sleeve high over his head to
// drop it, the board spins under him when a record goes in, and he pulls his hood down over his eyes when one is lost.
// The body is baked upright; the legs and the board are painted every frame on the slope the page hands in, and the
// whole of him is then set down at one size, so every pixel stays hard. The board's wheels touch at (x, y).
import { R, canvasOf } from '../art/base';
import type { Ctx } from '../art/base';
import type { Pose } from './types';
import { H, bake, disc, poly, put, seg } from './moonKit';
import type { Sprite } from './moonKit';
import { CHROME, CREAM, CREAM_L, INK, NEON } from './beatKit';

const GREY = '#7d8494';
const GREY_L = '#a3aab8';
const GREY_D = '#5a6070';
const GREY_K = '#3c404c';
const BEAK = '#f0903a';
const BEAK_D = '#c05a22';
const HOOD = '#f47a20';
const HOOD_L = '#ff9d48';
const HOOD_D = '#bf5512';
const TEAL = '#2ab8a8';
const TEAL_L = '#7cebd8';
const TEAL_D = '#1a7f78';
const CAP = '#6a3fb0';
const CAP_L = '#9368d8';
const CAP_D = '#432474';
const BAG = '#7a4a2a';
const BAG_L = '#9a6238';
const BAG_D = '#4f2e18';
const DECK = '#6a7188';

type Look = 'keen' | 'blink' | 'glad' | 'hid';
type Rig = { hx: number; hy: number; look: Look; beakOpen: boolean; hood: boolean };
const RIGS: Record<Pose, Rig> = {
  idle: { hx: 0, hy: 0, look: 'keen', beakOpen: false, hood: false },
  windup: { hx: -1, hy: 0, look: 'keen', beakOpen: false, hood: false },
  release: { hx: 1.5, hy: 0.5, look: 'keen', beakOpen: true, hood: false },
  cheer: { hx: 0, hy: -1, look: 'glad', beakOpen: true, hood: false },
  dismay: { hx: 0.5, hy: 1.5, look: 'hid', beakOpen: false, hood: true },
};

/** A length of wing that tapers from a to b (half-widths w0 to w1): light along its top, the edges of its coverts beneath. */
const plume = (c: Ctx, a: readonly [number, number], b: readonly [number, number], w0: number, w1: number, far: boolean) => {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const ux = (b[0] - a[0]) / len;
  const uy = (b[1] - a[1]) / len;
  const s = ux > 0 ? 1 : -1;
  const nx = uy * s;
  const ny = -ux * s;
  const quad = (g0: number, g1: number): [number, number][] => [[a[0] + nx * g0, a[1] + ny * g0], [b[0] + nx * g1, b[1] + ny * g1], [b[0] - nx * g1, b[1] - ny * g1], [a[0] - nx * g0, a[1] - ny * g0]];
  poly(c, quad(w0 + H, w1 + H), GREY_K);
  disc(c, a[0], a[1], w0 + H, w0 + H, GREY_K);
  poly(c, quad(w0, w1), far ? GREY_D : GREY);
  disc(c, a[0], a[1], w0, w0, far ? GREY_D : GREY);
  if (!far) seg(c, a[0] + nx * (w0 - 1), a[1] + ny * (w0 - 1), b[0] + nx * (w1 - 1), b[1] + ny * (w1 - 1), 1, GREY_L);
  for (const k of [0.35, 0.68]) {
    const w = w0 + (w1 - w0) * k;
    const px = a[0] + (b[0] - a[0]) * k - nx * w;
    const py = a[1] + (b[1] - a[1]) * k - ny * w;
    seg(c, px, py, px + nx * w * 0.9 - ux * 1.5, py + ny * w * 0.9 - uy * 1.5, 1, far ? GREY_K : GREY_D);
  }
};
/**
 * A RAISED WING, shoulder to tip, as one tapered feathered shape: broad at the shoulder, narrowing to the wrist, and
 * ending in three pointed flight feathers (the middle one longest), each a small blade, never a row of fingers.
 */
const raised = (c: Ctx, a: readonly [number, number], b: readonly [number, number], far: boolean) => {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const ux = (b[0] - a[0]) / len;
  const uy = (b[1] - a[1]) / len;
  const turn = Math.atan2(uy, ux);
  const body = far ? GREY_D : GREY;
  // the three flight feathers first (the arm of the wing lies over their roots)
  const blade = (da: number, long: number, wide: number, col: string) => {
    const fx = Math.cos(turn + da);
    const fy = Math.sin(turn + da);
    const root: [number, number] = [b[0] - ux * 2, b[1] - uy * 2];
    const pts = (w: number, l: number): [number, number][] => [[root[0] - fy * w, root[1] + fx * w], [root[0] + fx * l * 0.6 - fy * w, root[1] + fy * l * 0.6 + fx * w], [root[0] + fx * l, root[1] + fy * l], [root[0] + fx * l * 0.6 + fy * w, root[1] + fy * l * 0.6 - fx * w], [root[0] + fy * w, root[1] - fx * w]];
    poly(c, pts(wide + 0.75, long + 1), GREY_K);
    poly(c, pts(wide, long), col);
  };
  blade(0.5, 6.5, 1.5, far ? GREY_K : GREY_D);
  blade(-0.5, 6.5, 1.5, body);
  blade(0, 8.5, 1.75, far ? GREY_D : GREY_L);
  plume(c, a, b, 3.2, 1.8, far);
};
/** the flight feathers at the end of a wing: `count` of them fanned about the angle `turn`, the middle one longest */
const tips = (c: Ctx, x: number, y: number, turn: number, far: boolean, count = 3, long = 5.5) => {
  const half = (count - 1) / 2;
  for (let k = -half; k <= half; k++) {
    const a = turn + k * 0.42;
    const len = long - Math.abs(k) * 1.1;
    seg(c, x, y, x + Math.cos(a) * len, y + Math.sin(a) * len, 2.5, GREY_K);
    seg(c, x, y, x + Math.cos(a) * (len - 0.5), y + Math.sin(a) * (len - 0.5), 1.5, far ? GREY_D : k ? GREY : GREY_L);
  }
};

/** the flat-brim cap, worn sideways: its crown's middle at x, y, the brim out over the back of his head */
const cap = (c: Ctx, x: number, y: number) => {
  R(c, x - 6, y - 2.5, 12.5, 5.5, INK);
  R(c, x - 5, y - 4, 10.5, 2, INK);
  R(c, x - 5.5, y - 2, 11.5, 4.5, CAP);
  R(c, x - 4.5, y - 3.5, 9.5, 2, CAP);
  R(c, x - 3.5, y - 3.5, 6.5, 1, CAP_L);
  R(c, x - 5.5, y - 1, 2, 3.5, CAP_D);
  R(c, x + 1, y - 2.5, 4.5, 4, HOOD);
  R(c, x + 1, y - 2.5, 4.5, 1, HOOD_L);
  R(c, x - 0.5, y - 4.5, 1.5, 1, CAP_L);
  R(c, x - 5.5, y + 1.5, 11.5, 1, CAP_D);
  // the brim: flat, straight out behind, teal under it
  R(c, x - 13, y + 0.5, 8, 3, INK);
  R(c, x - 12.5, y + 1, 7.5, 1, HOOD_L);
  R(c, x - 12.5, y + 2, 7.5, 1, TEAL_D);
};

const head = (c: Ctx, x: number, y: number, g: Rig, look: Look) => {
  if (g.hood) {
    // the hood pulled right up and down over his eyes: only the beak looks out
    disc(c, x - 1, y - 0.5, 8, 8, INK);
    disc(c, x - 1, y - 0.5, 7.5, 7.5, HOOD);
    disc(c, x - 3, y - 0.5, 5, 6, HOOD_D);
    disc(c, x - 0.5, y - 3, 5, 3.5, HOOD_L);
    disc(c, x + 2.5, y + 1.5, 3.5, 4, INK);
    disc(c, x + 2.5, y + 1.5, 3, 3.5, GREY);
    R(c, x - 1, y - 3, 7.5, 3.5, HOOD);
    R(c, x - 1, y, 7.5, 1, HOOD_D);
    R(c, x + 4.5, y + 1, 4, 1.5, BEAK);
    R(c, x + 4.5, y + 2.5, 3, 1, BEAK_D);
    return;
  }
  disc(c, x, y, 6, 6, INK);
  disc(c, x, y, 5.5, 5.5, GREY);
  disc(c, x + 1, y - 1, 3.5, 3.5, GREY_L);
  R(c, x - 5, y - 2, 1.5, 5, GREY_D);
  if (g.beakOpen) {
    R(c, x + 4.5, y - 1, 4, 1.5, BEAK);
    R(c, x + 4.5, y + 0.5, 2.5, 1.5, '#7a2418');
    R(c, x + 4.5, y + 2, 3, 1, BEAK_D);
  } else {
    R(c, x + 4.5, y - 0.5, 4, 1.5, BEAK);
    R(c, x + 8, y, 1, H, BEAK);
    R(c, x + 4.5, y + 1, 3, 1, BEAK_D);
  }
  R(c, x + 3.5, y - 1.5, 2, 1, '#eef0f2');
  const ex = x + 0.5;
  const ey = y - 2.5;
  if (look === 'keen') {
    R(c, ex - H, ey - H, 3, 3, GREY_K);
    R(c, ex, ey, 2, 2, '#07060a');
    R(c, ex + 1, ey, 1, 1, '#ffffff');
  } else if (look === 'blink') {
    R(c, ex - 0.5, ey + 1, 3, 1, '#07060a');
  } else if (look === 'glad') {
    R(c, ex - 0.5, ey + 0.5, 1, 1.5, '#07060a');
    R(c, ex, ey, 2, 1, '#07060a');
    R(c, ex + 1.5, ey + 0.5, 1, 1.5, '#07060a');
    R(c, ex + 1.5, y + 1, 2, 1, '#d07a84');
  }
  cap(c, x - 0.5, y - 5.5);
};

/** the record sleeve he holds: small, cream, the record's edge showing */
const miniSleeve = (c: Ctx, x: number, y: number) => {
  disc(c, x + 2.5, y, 4, 4, INK);
  disc(c, x + 2.5, y, 3.5, 3.5, '#1a1a24');
  R(c, x - 5, y - 4.5, 9, 9, INK);
  R(c, x - 4.5, y - 4, 8, 8, CREAM);
  R(c, x - 4.5, y - 4, 8, 1, CREAM_L);
  disc(c, x - 0.5, y, 2, 2, NEON.mag);
  R(c, x - 1, y - 0.5, 1, 1, INK);
};

const torso = (c: Ctx, frame: number) => {
  // tail feathers out behind
  poly(c, [[-4, -5], [-12.5, -1], [-11.5, 0.5], [-4, -1.5]], GREY_K);
  poly(c, [[-4, -4.5], [-10.5, -1.5], [-4, -2.5]], GREY_D);
  // the hood, down on his back
  disc(c, -5, -12, 4.5, 4, INK);
  disc(c, -5, -12, 4, 3.5, HOOD_D);
  R(c, -7.5, -14, 4, 1, HOOD);
  // the record in the bag, then the hoodie: oversized, round, a teal stripe across the chest
  disc(c, -9.5, -6.5, 5, 5, INK);
  disc(c, -9.5, -6.5, 4.5, 4.5, '#1a1a24');
  R(c, -12, -9, 2, H, '#4a4c66');
  disc(c, -9.5, -6.5, 1.5, 1.5, NEON.mag);
  disc(c, 0, -6.5, 7.5, 7, INK);
  disc(c, 0, -6.5, 7, 6.5, HOOD);
  R(c, -6.5, -9.5, 2.5, 6.5, HOOD_D);
  disc(c, 2.5, -10, 3, 2, HOOD_L);
  R(c, -6.5, -8, 13.5, 2.5, TEAL);
  R(c, -6.5, -8, 13.5, H, TEAL_L);
  R(c, -6.5, -6, 13.5, H, TEAL_D);
  R(c, 0, -4.5, 5.5, 3, HOOD_D);
  R(c, 0, -4.5, 5.5, H, '#8a3c0c');
  R(c, -5.5, -1.5, 11, 1.5, HOOD_D);
  // the drawstrings
  R(c, 2.5, -11.5, H, 3, CREAM);
  R(c, 4, -11.5, H, 2.5 + frame, CREAM);
  // the strap from the far shoulder to the bag at his hip
  seg(c, 4.5, -12, -6, -4, 1.5, BAG_D);
  seg(c, 4.5, -12.5, -6, -4.5, 1, BAG_L);
  R(c, -12.5, -5, 8.5, 8, INK);
  R(c, -12, -4.5, 7.5, 7, BAG);
  R(c, -12, -4.5, 7.5, 2.5, BAG_L);
  R(c, -12, -2, 7.5, H, BAG_D);
  R(c, -9, -2, 1.5, 1.5, '#f2c14e');
  // the headphones round his neck: a band and two cups
  R(c, -4.5, -14, 10, 3, INK);
  R(c, -4, -13.5, 9, 2, TEAL);
  R(c, -4, -13.5, 9, H, TEAL_L);
  R(c, -6.5, -15, 3.5, 5.5, INK);
  R(c, -6, -14.5, 2.5, 4.5, TEAL_D);
  R(c, -6, -14.5, 2.5, 1, TEAL);
  R(c, 3.5, -14.5, 3.5, 5.5, INK);
  R(c, 4, -14, 2.5, 4.5, TEAL);
  R(c, 4, -14, 2.5, 1, TEAL_L);
};

/** his body from the hips up, the hips at (0, 0) */
const paintBody = (c: Ctx, pose: Pose, frame: number) => {
  const g = RIGS[pose];
  const look: Look = frame === 2 && g.look === 'keen' ? 'blink' : g.look;
  const w = frame === 1 ? 1 : 0;
  // the far wing, behind the body
  if (pose === 'idle') {
    plume(c, [3, -10], [9, -8.5 - w], 2.5, 1.5, true);
    tips(c, 9, -8.5 - w, 0.15, true);
  }
  if (pose === 'windup') {
    plume(c, [3, -10], [8, -6], 2.5, 1.5, true);
    tips(c, 8, -6, 0.6, true);
  }
  if (pose === 'release') {
    plume(c, [-3, -10.5], [-9, -12.5], 2.5, 1.5, true);
    tips(c, -9, -12.5, 3.4, true);
  }
  if (pose === 'cheer') {
    raised(c, [3.5, -11], [9, -18 - w], true);
  }
  if (pose === 'dismay') {
    plume(c, [4, -11], [8.5, -13], 2.5, 1.5, true);
    tips(c, 8.5, -13, -1.2, true, 3, 4.5);
  }
  torso(c, w);
  head(c, g.hx + 1, g.hy - 18.5, g, look);
  // the near wing, over the body
  if (pose === 'idle') {
    plume(c, [-2, -10.5], [-6, -6 + w], 3, 2, false);
    tips(c, -6, -6 + w, 2.2, false, 3, 4.5);
  }
  if (pose === 'windup') {
    // the sleeve held high over his head, ready to drop
    plume(c, [-2, -10.5], [-7, -16], 3, 2, false);
    plume(c, [-7, -16], [-4, -25], 2, 1.5, false);
    miniSleeve(c, -3, -30);
    tips(c, -4, -25, -1.3, false, 3, 4.5);
  }
  if (pose === 'release') {
    // the wave of the wing that let the sleeve go: out in front of him, one tapered shape
    raised(c, [-1, -10.5], [8, -8], false);
  }
  if (pose === 'cheer') {
    raised(c, [-3, -11], [-9, -18.5 - w], false);
  }
  if (pose === 'dismay') {
    // both wings at the rim of the hood, dragging it down
    plume(c, [-2, -10.5], [-8, -13.5], 3, 2.2, false);
    plume(c, [-8, -13.5], [-7, -21], 2.2, 1.5, false);
    tips(c, -7, -21, -1.0, false, 3, 4.5);
  }
};

const BX = 22;
const BY = 44;
const bodies = new Map<string, Sprite>();
const bodyOf = (pose: Pose, frame: number): Sprite => {
  const key = `${pose}:${frame}`;
  let s = bodies.get(key);
  if (!s) {
    s = bake(48, 50, (c) => {
      c.translate(BX, BY);
      paintBody(c, pose, frame);
    });
    bodies.set(key, s);
  }
  return s;
};

/** a chunky white sneaker, its sole at (x, y) */
const sneaker = (c: Ctx, x: number, y: number) => {
  R(c, x - 2.5, y - 3, 6.5, 3.5, INK);
  R(c, x - 2, y - 2.5, 5.5, 2, '#f4f6fa');
  R(c, x - 2, y - 2.5, 2.5, 1, '#ffffff');
  R(c, x + 0.5, y - 2, 1.5, H, NEON.cyan);
  R(c, x - 2, y - 0.5, 5.5, H, '#b8bfd0');
};

/**
 * How he rides this frame. `tilt` is the slope under the board (radians: the ramp rises to the left); `beat` how far
 * through the beat the letter's own steps are (0 = on the beat, 0.5 = the half beat); `big` the size he is drawn at.
 */
export type RiderLook = { tilt: number; beat: number; big: number; t: number };

const SW = 76;
const SH = 72;
const OX = 38;
const OY = 60;
let scratch: [HTMLCanvasElement, Ctx] | null = null;

/** The skater and his board, the board's wheels touching at x, y. */
export const paintRider = (c: Ctx, x: number, y: number, pose: Pose, look: RiderLook) => {
  const [cv, g] = (scratch ??= canvasOf(SW, SH));
  g.clearRect(0, 0, SW, SH);
  const t = look.t;
  const p = ((look.beat % 1) + 1) % 1;
  const riding = pose === 'idle' || pose === 'windup' || pose === 'release';
  // THE BEAT IN HIS FEET: the back foot lifts and stamps the tail on the beat (the nose pops), the front foot lifts
  // and taps the nose down on the half beat
  const pitch = !riding ? 0 : p < 0.16 ? 0.3 * (1 - p / 0.16) : p >= 0.5 && p < 0.62 ? -0.14 * (1 - (p - 0.5) / 0.12) : 0;
  const backLift = riding && p > 0.84 ? ((p - 0.84) / 0.16) * 3 : 0;
  const frontLift = riding && p >= 0.36 && p < 0.5 ? ((p - 0.36) / 0.14) * 3 : 0;
  const a = look.tilt;
  const nx = Math.sin(a);
  const ny = -Math.cos(a);
  const ux = Math.cos(a - pitch);
  const uy = Math.sin(a - pitch);
  const dnx = Math.sin(a - pitch);
  const dny = -Math.cos(a - pitch);
  // the trick when a record goes in: he is up off the board, and it spins under him
  const air = pose === 'cheer' ? 3 + Math.abs(Math.sin(t * 9)) * 2 : 0;
  const spin = pose === 'cheer' ? Math.floor(t * 9) % 3 : 0;
  const cx = OX + nx * 3.5 + (pitch > 0 ? -ux * 2 * pitch : 0);
  const cy = OY + ny * 3.5 + pitch * 3;
  const at = (along: number, up: number): [number, number] => [cx + ux * along + dnx * up, cy + uy * along + dny * up];
  const wheel = (along: number, up: number) => {
    const [wx, wy] = at(along, up);
    disc(g, wx, wy, 2, 2, INK);
    disc(g, wx, wy, 1.5, 1.5, NEON.orange);
    R(g, wx - H, wy - H, 1, 1, CREAM_L);
  };
  const [x0, y0] = at(-9.5, 0);
  const [x1, y1] = at(9.5, 0);
  const [tx, ty] = at(-12.5, 1.5);
  const [qx, qy] = at(12.5, 1.5);
  if (spin === 1) {
    // edge on: a thin bright line, its wheels to both sides
    wheel(-7, -1.5);
    wheel(7, 1.5);
    seg(g, tx, ty, qx, qy, 2, INK);
    seg(g, tx, ty, qx, qy, 1, NEON.mag);
  } else {
    if (spin === 0) {
      wheel(-7, -2);
      wheel(7, -2);
    }
    // the deck, its two kicked ends, a line of colour along its edge
    seg(g, x0, y0, x1, y1, 3, INK);
    seg(g, x0, y0, tx, ty, 3, INK);
    seg(g, x1, y1, qx, qy, 3, INK);
    seg(g, x0, y0, x1, y1, 2, spin === 2 ? NEON.mag : DECK);
    seg(g, x0, y0, tx, ty, 2, spin === 2 ? NEON.mag : DECK);
    seg(g, x1, y1, qx, qy, 2, spin === 2 ? NEON.mag : DECK);
    const [e0x, e0y] = at(-9.5, -0.75);
    const [e1x, e1y] = at(9.5, -0.75);
    seg(g, e0x, e0y, e1x, e1y, 1, spin === 2 ? CREAM : NEON.mag);
    if (spin === 2) {
      wheel(-7, 2);
      wheel(7, 2);
    }
  }
  // his hips stand over the board, leaning half as far as the slope does; the feet are on the deck
  const lean = a * 0.5;
  const hx = cx + Math.sin(lean) * 7.5;
  const hy = cy - Math.cos(lean) * 7.5 - air;
  const [fx, fy] = at(5, 1.5 + frontLift);
  const [bx, by] = at(-5, 1.5 + backLift);
  const feet: [number, number, number][] = pose === 'cheer' ? [[hx + 4, hy + 5, 2.5], [hx - 4, hy + 4.5, -2.5]] : [[fx, fy, 2.5], [bx, by, -2.5]];
  for (const [sx, sy2, off] of feet) {
    seg(g, hx + off, hy - 1, sx, sy2 - 2.5, 1.5, BEAK_D);
    seg(g, hx + off, hy - 1, sx, sy2 - 2.5, 1, BEAK);
    sneaker(g, sx, sy2);
  }
  if (backLift > 1.5 || frontLift > 1.5) {
    // the foot that is about to come down: two small marks of air under it
    const [mx, my] = backLift > 1.5 ? at(-5, 0.5) : at(5, 0.5);
    R(g, mx - 2.5, my - 1.5, 1, 1, CHROME.l);
    R(g, mx + 2, my - 1.5, 1, 1, CHROME.l);
  }
  if (riding && (p < 0.1 || (p >= 0.5 && p < 0.58))) {
    // the stamp itself: a tick of dust at the end of the board that struck
    const [mx, my] = p < 0.1 ? at(-13, -1.5) : at(13, -1.5);
    R(g, mx - 1, my - 1, 1.5, 1.5, '#ffffff');
    R(g, mx + (p < 0.1 ? -3 : 2), my - 2.5, 1, 1, CHROME.l);
  }
  let frame = 0;
  if (pose === 'idle') frame = t % 4.1 < 0.12 ? 2 : Math.sin(t * 2.6) > 0 ? 1 : 0;
  else if (pose === 'cheer') frame = Math.sin(t * 9) > 0 ? 1 : 0;
  put(g, bodyOf(pose, frame), hx - BX, hy - BY);
  c.drawImage(cv, Math.round((x - OX * look.big) * 2) / 2, Math.round((y - OY * look.big) * 2) / 2, SW * look.big, SH * look.big);
};
