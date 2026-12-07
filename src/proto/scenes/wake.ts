// THE LIVING POSTCARD IN THE SCENES: what the shared letters of a day add to a place (see Community in ./types).
// One helper for every place, so each paints its levels the same way and costs a frame nothing:
//   - what stands still at a level is painted ONCE over a copy of the scene's own baked back, and the frame draws that
//     copy in place of the bare one: still ONE drawImage, as before. Only the level in view is kept.
//   - what moves (a wheel turning, dancers, lamps breathing) is a few small marks a frame, and it moves on the cover
//     and the card only: while a round is in play (`still`) it stands in one fixed pose.
//   - a level gained is cross-faded in over FADE seconds (the level only ever changes between rounds).
// Level 0 is the scene's own baked back, the very same canvas: today's painting exactly.
// EVERY place lists what it adds as ZONES (rectangles in units). ./wake.test.ts holds them against the letter's
// corridor (./corridor.ts, made from the rules' flights by tools/letter-mask.mjs) and against the targets.
import { canvasOf } from '../art/base';
import type { Ctx } from '../art/base';
import { VH, VW } from './types';
import type { Community } from './types';

/**
 * One thing a level adds: `from` is the first level that shows it. `far`: small still marks in the far layer, dimmer
 * than a letter (the judges' ruling allows those behind the corridor; everything else must stand clear of it).
 * `moves`: it moves on the cover and the card (never in play). `behind`: a faint wash painted into the sky or the far
 * hills BEFORE the targets and the tower are painted, so it lies behind them and never over them (Chang'an's night).
 */
export type Zone = { from: number; what: string; x: number; y: number; w: number; h: number; far?: boolean; moves?: boolean; behind?: boolean };
/** 'sky' is painted over the sky alone, before anything stands in front of it (Chang'an: the night falling) */
export type Layer = 'sky' | 'far' | 'mid' | 'near';
export type Wake = {
  /** the map's id in the rules (the key of its corridor) */
  world: string;
  zones: Zone[];
  /**
   * Everything that stands still at `level` (1 to 5). A place with depth to keep calls it once for each of its
   * layers while it bakes its back again ('sky', 'far', 'mid', then 'near': see Chang'an); every other place is painted
   * once, over a copy of its own back, as 'near'.
   */
  paint: (c: Ctx, level: number, layer: Layer) => void;
  /** everything that moves, and the player's own lights (0 to 10): drawn each frame; `moving` is false while a round is in play */
  live: (c: Ctx, t: number, level: number, lights: number, moving: boolean) => void;
};
export const LEVELS = 5;
export const LIGHTS = 10;
export const FADE = 0.6;
const whole = (v: number | undefined, most: number): number => (v === undefined || !Number.isFinite(v) ? 0 : Math.max(0, Math.min(most, Math.floor(v))));
export const levelOf = (m: Community | undefined): number => whole(m?.level, LEVELS);
export const lightsOf = (m: Community | undefined): number => whole(m?.lights, LIGHTS);
/** the three-step places: nothing, levels 1 and 2, levels 3 and 4, level 5 */
export const stepOf = (level: number): 0 | 1 | 2 | 3 => (level >= 5 ? 3 : level >= 3 ? 2 : level >= 1 ? 1 : 0);

export type Waker = {
  /**
   * Draws the scene's baked back as the day has made it (at level 0: the bare back itself). `make` bakes the back
   * of a level for a place that paints its additions between its own layers; without it they go over a copy.
   */
  back: (c: Ctx, base: HTMLCanvasElement, m: Community | undefined, t: number, make?: (level: number) => HTMLCanvasElement) => void;
  /** draws what moves and the player's own lights; the scene calls it where those belong among its own marks */
  live: (c: Ctx, m: Community | undefined, t: number) => void;
};
export const wakerOf = (w: Wake): Waker => {
  let kept: { level: number; base: HTMLCanvasElement; cv: HTMLCanvasElement } | null = null;
  let shown = -1;
  let was: { cv: HTMLCanvasElement; at: number } | null = null;
  const copyOf = (base: HTMLCanvasElement, level: number): HTMLCanvasElement => {
    const [cv, g] = canvasOf(VW, VH);
    g.drawImage(base, 0, 0, VW, VH);
    w.paint(g, level, 'near');
    return cv;
  };
  const at = (base: HTMLCanvasElement, level: number, make?: (level: number) => HTMLCanvasElement): HTMLCanvasElement => {
    if (level <= 0) return base;
    if (kept && kept.level === level && kept.base === base) return kept.cv;
    const cv = make ? make(level) : copyOf(base, level);
    kept = { level, base, cv };
    return cv;
  };
  return {
    back: (c, base, m, t, make) => {
      const level = levelOf(m);
      if (shown >= 0 && shown !== level) {
        // the picture as it stood a moment ago fades out over the new one
        const old = shown <= 0 ? base : kept && kept.level === shown ? kept.cv : null;
        was = old ? { cv: old, at: t } : null;
      }
      shown = level;
      c.drawImage(at(base, level, make), 0, 0, VW, VH);
      if (!was) return;
      const k = (t - was.at) / FADE;
      if (k < 0 || k >= 1) {
        was = null;
        return;
      }
      c.globalAlpha = 1 - k;
      c.drawImage(was.cv, 0, 0, VW, VH);
      c.globalAlpha = 1;
    },
    live: (c, m, t) => {
      const level = levelOf(m);
      const lights = lightsOf(m);
      if (level <= 0 && lights <= 0) return;
      w.live(c, t, level, lights, m?.still !== true);
    },
  };
};

/* ---------- small tools the places share ---------- */

/** a filled disc built of half-unit rows */
export const dot = (c: Ctx, cx: number, cy: number, r: number, col: string) => {
  for (let dy = -r; dy < r; dy += 0.5) {
    const w = Math.round(Math.sqrt(r * r - (dy + 0.25) * (dy + 0.25)) * 2) / 2;
    if (w > 0) {
      c.fillStyle = col;
      c.fillRect(cx - w, cy + dy, w * 2, 0.5);
    }
  }
};
/** a soft pool of light: four flat discs of one faint colour (`rgb` as "r,g,b"), each wider */
export const glowOf = (c: Ctx, x: number, y: number, r: number, rgb: string, a = 0.1) => {
  for (let k = 0; k < 4; k++) dot(c, x, y, r * (1 - k / 4), `rgba(${rgb},${a})`);
};
