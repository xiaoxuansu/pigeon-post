// The cast: courier, relay horse, living letterbox, kite, letter.
import { PAL, R, U, VH, VW, canvasOf, hash, text, textWidth } from './base';
import type { Ctx } from './base';

/* ---------- the cast ---------- */

export type PigeonPose = { x: number; y: number; facing: number; squash: number; lean: number; phase: number; moving: boolean; grounded: boolean; mounted: boolean; charging: boolean; kite: boolean; climbing: boolean };

/** The courier in Tang dress: black futou cap, round-collared robe, red satchel. */
export const paintPigeon = (c: Ctx, p: PigeonPose) => {
  const sy = 1 + p.squash;
  const sxk = 1 - p.squash * 0.7;
  const f = p.facing;
  // local pixels: x forward, y up from the feet; lean shears with height
  const P = (lx: number, ly: number, w: number, h: number, col: string) => {
    const shear = p.lean * (ly + h / 2) * 0.16;
    const x0 = f > 0 ? lx : -lx - w;
    R(c, p.x + x0 * sxk + shear * f * (f > 0 ? 1 : 1), p.y - (ly + h) * sy, Math.max(1, w * sxk), Math.max(1, h * sy), col);
  };
  const swing = p.moving && p.grounded ? Math.sin(p.phase * Math.PI * 2) : 0;
  if (!p.mounted) {
    const tuck = p.grounded ? 0 : 2;
    if (p.climbing) {
      P(-3, 1 + (Math.sin(p.phase * 12) > 0 ? 2 : 0), 2, 3, '#e8883a');
      P(1, 1 + (Math.sin(p.phase * 12) > 0 ? 0 : 2), 2, 3, '#e8883a');
    } else {
      P(-3 + swing * 3, tuck, 2, 4 - tuck, '#e8883a');
      P(1 - swing * 3, tuck, 2, 4 - tuck, '#e8883a');
      P(-3 + swing * 3, tuck, 3, 1, '#c96a24');
      P(1 - swing * 3, tuck, 3, 1, '#c96a24');
    }
  }
  // tail feathers, robe, belt
  P(-7, 6, 4, 3, '#5f6c80');
  P(-8, 5, 3, 2, '#4d5868');
  P(-5, 3, 10, 9, '#2f7a76');
  P(-5, 3, 10, 2, '#1f5a58');
  P(-5, 3, 2, 9, '#49958f');
  P(-5, 8, 10, 1, PAL.line);
  // breast and wing
  P(-4, 11, 9, 6, '#75839a');
  P(-1, 10, 6, 5, '#93a0b6');
  P(-5, 9, 5, 6, '#6c7a8f');
  P(-5, 9, 4, 1, '#566277');
  // the red strap and the satchel with its painted pebble
  P(-3, 15, 2, 2, PAL.red);
  P(-1, 13, 2, 2, PAL.red);
  P(1, 11, 2, 2, PAL.red);
  P(2, 6, 5, 5, '#8a5a34');
  P(2, 10, 5, 1, '#6d4320');
  P(2, 6, 5, 1, '#55321b');
  P(4, 7, 2, 2, '#fff6dc');
  // head
  P(-3, 17, 8, 6, '#75839a');
  P(-3, 17, 8, 1, '#5f6b80');
  P(5, 18, 3, 2, '#e8883a');
  P(5, 18, 3, 1, '#c96a24');
  P(2, 20, 2, 2, PAL.ink);
  P(3, 21, 1, 1, '#ffffff');
  // the futou cap with its two tails
  P(-4, 22, 9, 3, PAL.ink);
  P(-2, 25, 5, 2, PAL.ink);
  P(-1, 27, 3, 1, PAL.ink);
  P(-6, 21, 2, 2, PAL.ink);
  P(-7, 19, 2, 2, PAL.ink);
  // the throwing wing
  if (p.charging) {
    P(-8, 12, 4, 2, '#6c7a8f');
    P(-10, 14, 3, 2, '#6c7a8f');
    if (p.kite) {
      P(-14, 15, 5, 5, PAL.red);
      P(-13, 16, 3, 3, PAL.gold);
    } else {
      P(-13, 15, 4, 3, PAL.paper);
      P(-12, 16, 1, 1, PAL.red);
    }
  }
};

/** The relay horse: a bay with a jade saddle-cloth and a red chest tassel. */
export const paintHorse = (c: Ctx, x: number, y: number, facing: number, phase: number, speed: number, grounded: boolean) => {
  const f = facing;
  const P = (lx: number, ly: number, w: number, h: number, col: string) => R(c, x + (f > 0 ? lx : -lx - w), y - ly - h, w, h, col);
  const moving = speed > 1;
  const g = phase * Math.PI * 2;
  const bob = moving && grounded ? Math.round(Math.sin(g * 2) * 1) : moving ? -1 : 0;
  const legs: [number, number][] = [[-11, 0], [-7, Math.PI], [6, Math.PI * 0.5], [10, Math.PI * 1.5]];
  for (const [lx, off] of legs) {
    const s = moving ? (grounded ? Math.sin(g + off) : off < 2 ? -0.9 : 0.9) : 0;
    const lift = moving && grounded ? Math.max(0, Math.cos(g + off)) * 3 : !grounded ? 3 : 0;
    P(lx + s * 5, lift, 3, 11 - lift, lx < 0 ? '#6d4320' : '#7a4c26');
    P(lx + s * 5, lift, 3, 2, PAL.ink);
  }
  // tail, barrel, neck, head
  P(-18, 12 + bob, 4, 3, '#3d2410');
  P(-20, 5 + bob, 3, 9, '#3d2410');
  P(-15, 10 + bob, 29, 11, '#8a5a34');
  P(-15, 19 + bob, 29, 2, '#a06a3e');
  P(-15, 10 + bob, 29, 2, '#6d4320');
  P(10, 16 + bob, 7, 12, '#8a5a34');
  P(12, 24 + bob, 11, 7, '#8a5a34');
  P(20, 23 + bob, 4, 4, '#6d4320');
  P(13, 30 + bob, 2, 3, '#6d4320');
  P(18, 27 + bob, 2, 2, PAL.ink);
  P(8, 20 + bob, 5, 10, '#3d2410'); // mane
  P(11, 29 + bob, 4, 2, '#3d2410');
  // tack: bridle, saddle-cloth, saddle, tassel
  P(16, 24 + bob, 1, 6, PAL.red);
  P(-7, 12 + bob, 15, 9, PAL.jade);
  P(-7, 12 + bob, 15, 1, PAL.gold);
  P(-7, 20 + bob, 15, 1, PAL.gold);
  P(-4, 20 + bob, 9, 3, PAL.woodDark);
  P(-5, 22 + bob, 2, 2, PAL.woodDark);
  P(5, 22 + bob, 2, 2, PAL.woodDark);
  P(11, 12 + bob, 2, 5, PAL.red);
  P(11, 10 + bob, 2, 2, PAL.gold);
};

/** A living letterbox: a three-colour glazed jar that blinks and chews. */
export const paintJar = (c: Ctx, X: number, Y: number, fed: boolean, chew: number, blink: boolean, t: number) => {
  const rows: [number, number][] = [[4, 8], [2, 12], [1, 14], [0, 16], [0, 16], [0, 16], [0, 16], [1, 14], [2, 12], [3, 10]];
  rows.forEach(([ix, w], i) => {
    R(c, X + ix, Y + 5 + i, w, 1, '#d98a1e');
    R(c, X + ix, Y + 5 + i, 2, 1, '#f2b040');
    R(c, X + ix + w - 2, Y + 5 + i, 2, 1, '#a8641a');
  });
  R(c, X + 4, Y + 15, 8, 1, '#7a4f22');
  // green and cream glaze running down from the shoulder
  for (const [dx, w, len] of [[2, 3, 3], [6, 2, 5], [10, 3, 2], [12, 2, 4]] as const) R(c, X + dx, Y + 5, w, len, '#3f9a6a');
  R(c, X + 4, Y + 6, 2, 2, '#f6ecd4');
  R(c, X + 9, Y + 5, 1, 4, '#f6ecd4');
  R(c, X + 4, Y + 3, 8, 2, '#3f9a6a');
  R(c, X + 3, Y + 1, 10, 2, '#2f7a52');
  R(c, X + 5, Y + 1, 6, 1, PAL.ink);
  if (fed) {
    // content: eyes closed in two small arcs, cheeks working while it chews
    for (const ex of [4, 9]) {
      R(c, X + ex, Y + 10, 1, 1, PAL.ink);
      R(c, X + ex + 1, Y + 9, 1, 1, PAL.ink);
      R(c, X + ex + 2, Y + 10, 1, 1, PAL.ink);
    }
    R(c, X + 6, Y + 12, 4, 1, PAL.ink);
    R(c, X + 2, Y + 11, 2, 1, '#e86a5a');
    R(c, X + 12, Y + 11, 2, 1, '#e86a5a');
    if (chew > 0.03) {
      R(c, X - 1, Y + 9, 2, 4, '#d98a1e');
      R(c, X + 15, Y + 9, 2, 4, '#a8641a');
    }
  } else {
    // waiting: sleepy lids, mouth a little open
    for (const ex of [4, 9]) {
      R(c, X + ex, Y + 9, 3, 1, PAL.ink);
      if (!blink) R(c, X + ex + 1, Y + 10, 1, 1, PAL.ink);
    }
    R(c, X + 7, Y + 12, 2, 2, '#7a2a1a');
    const bob = Math.round(Math.sin(t * 3 + X) * 1.5);
    R(c, X + 3, Y - 12 + bob, 10, 7, PAL.paper);
    R(c, X + 3, Y - 12 + bob, 10, 1, PAL.paperShade);
    R(c, X + 7, Y - 9 + bob, 2, 2, PAL.red);
    R(c, X + 7, Y - 3 + bob, 2, 2, PAL.line);
  }
};

export const paintKite = (c: Ctx, X: number, Y: number, t: number, small = false) => {
  const s = small ? 0.75 : 1;
  for (let i = 0; i < 9; i++) {
    const w = (i < 4 ? i + 1 : 9 - i) * 2.4 * s;
    R(c, X - w / 2, Y - 9 * s + i * 2 * s, w, 2 * s, i % 2 ? PAL.gold : PAL.red);
  }
  R(c, X - 1, Y - 9 * s, 1, 18 * s, PAL.line);
  for (let i = 0; i < 4; i++) R(c, X - 1 + Math.sin(t * 5 + i * 1.3) * 3, Y + 9 * s + i * 3, 2, 2, i % 2 ? PAL.jade : PAL.red);
};

export const paintLetter = (c: Ctx, X: number, Y: number, spin: number) => {
  const flat = Math.abs(Math.cos(spin)) > 0.5;
  if (flat) {
    R(c, X - 5, Y - 3, 10, 6, PAL.paper);
    R(c, X - 5, Y - 3, 10, 1, PAL.paperShade);
    R(c, X - 1, Y - 1, 2, 2, PAL.red);
  } else {
    R(c, X - 3, Y - 5, 6, 10, PAL.paper);
    R(c, X - 1, Y - 1, 2, 2, PAL.red);
  }
};

