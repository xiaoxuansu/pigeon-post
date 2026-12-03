// The game's physics contract. Units are cells and seconds.
// One cell is 16 px on a 640 x 360 screen, so a screen is 40 x 22 cells.
// This file is used by the game and by tools/roomcheck.mjs alike: a room is
// only "playable" if this exact code says so.

export const CELL_PX = 16;
export const SCREEN = { cols: 40, rows: 22 };

/** How the courier moves. */
export const MOVE = {
  run: 7, // cells / s
  jumpSpeed: 13.5, // cells / s upward  -> apex about 3 cells
  maxFall: 26,
};

/** Per-place physics. Earth gravity is the baseline; other bodies scale it. */
export type Place = {
  gravity: number; // cells / s^2, downward
  /** speed of the medium at a point (wind, current, updraft), cells / s */
  flow: (x: number, y: number) => { x: number; y: number };
};

export const EARTH_GRAVITY = 30;

/** What is being thrown: how hard the medium grips it. */
export type Carrier = { name: string; drag: number };
export const LETTER: Carrier = { name: 'letter', drag: 0.35 };
/** A letter tied to a paper kite: the air owns it. */
export const KITE: Carrier = { name: 'kite', drag: 4.2 };

/** How fast each launcher sends the mail, cells / s. */
export const LAUNCH = {
  arm: 20,
  spear: 28,
};

export type Vec = { x: number; y: number };

export type ThrowResult = {
  path: Vec[];
  hit: 'target' | 'solid' | 'out' | 'timeout';
  end: Vec;
};

/**
 * Flies one piece of mail. `y` grows downward. The mail feels gravity and
 * drag relative to the moving medium; it stops at the first solid cell.
 */
export const simulateThrow = (
  from: Vec,
  velocity: Vec,
  place: Place,
  carrier: Carrier,
  isSolid: (cx: number, cy: number) => boolean,
  isTarget: (cx: number, cy: number) => boolean,
  bounds: { cols: number; rows: number }
): ThrowResult => {
  const dt = 1 / 120;
  let x = from.x;
  let y = from.y;
  let vx = velocity.x;
  let vy = velocity.y;
  const path: Vec[] = [{ x, y }];
  for (let i = 0; i < 120 * 6; i++) {
    const f = place.flow(x, y);
    vx += carrier.drag * (f.x - vx) * dt;
    vy += (place.gravity + carrier.drag * (f.y - vy)) * dt;
    x += vx * dt;
    y += vy * dt;
    if (i % 4 === 0) path.push({ x, y });
    const cx = Math.floor(x);
    const cy = Math.floor(y);
    if (isTarget(cx, cy)) return { path, hit: 'target', end: { x, y } };
    if (cx < 0 || cx >= bounds.cols || cy >= bounds.rows || cy < -30) {
      return { path, hit: 'out', end: { x, y } };
    }
    if (cy >= 0 && isSolid(cx, cy)) return { path, hit: 'solid', end: { x, y } };
  }
  return { path, hit: 'timeout', end: { x, y } };
};

/** One jump arc of the courier, sampled; used to find where a jump can land. */
export const jumpArc = (from: Vec, runSpeed: number, place: Place): Vec[] => {
  const dt = 1 / 60;
  let x = from.x;
  let y = from.y;
  let vy = -MOVE.jumpSpeed;
  const out: Vec[] = [];
  for (let i = 0; i < 60 * 3; i++) {
    vy = Math.min(MOVE.maxFall, vy + place.gravity * dt);
    x += runSpeed * dt;
    y += vy * dt;
    out.push({ x, y });
  }
  return out;
};
