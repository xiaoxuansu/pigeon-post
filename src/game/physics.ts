// The game's physics contract. Units are cells and seconds.
// One cell is 16 px on a 640 x 360 screen, so a screen is 40 x 22 cells.
// This file is used by the game and by tools/roomcheck.mjs alike: a room is
// only "playable" if this exact code says so.
//
// Feel model: taken from the reference game's player tuning (itself in the
// Celeste tradition), converted from pixels to cells (÷16). The courier
// answers instantly; weight is shown by animation (stretch on take-off,
// squash on landing, lean), never by sluggish controls.

export const CELL_PX = 16;
export const SCREEN = { cols: 40, rows: 22 };
export const STEP = 1 / 60; // the simulation always advances in 60 Hz steps

/** The pull of the Earth in this world's units. Other bodies scale it. */
export const EARTH_GRAVITY = 56.25; // 900 px/s^2

/** How the courier moves on foot. */
export const MOVE = {
  run: 7.5, // 120 px/s
  accel: 75, // reaches full speed in 0.1 s
  decel: 87.5, // stops in under 0.09 s
  turn: 112.5, // reversing is faster still
  airMult: 0.65, // less authority in the air
  jumpSpeed: 17.8, // 285 px/s -> apex just under 3 cells
  jumpCut: 0.45, // let go early: keep this share of the upward speed
  halfGravBelow: 2.5, // near the apex, while jump is held, gravity halves
  maxFall: 18.75,
  coyote: 0.1, // s of grace after leaving a ledge
  jumpBuffer: 0.1, // s a jump press is remembered before landing
  cornerNudge: 0.25, // cells the courier slips sideways past a corner he bonks
  ladderUp: 3.75,
  ladderDown: 5.6,
  // animation-only weight
  stretchJump: 0.22,
  squashLand: 0.3,
};

/**
 * The relay horse of the Tang post roads. Much faster than the courier and,
 * unlike him, genuinely heavy: it takes a stretch of road to reach a gallop
 * and a stretch to stop. A long flat jump. It does not climb.
 */
export const RIDE = {
  run: 20.5,
  accel: 24,
  decel: 32,
  turn: 40,
  airMult: 0.4,
  jumpSpeed: 19.85,
  jumpCut: 0.6,
  halfGravBelow: 0,
  maxFall: 18.75,
  coyote: 0.06,
  jumpBuffer: 0.1,
  cornerNudge: 0,
  ladderUp: 0,
  ladderDown: 0,
  stretchJump: 0.12,
  squashLand: 0.2,
  /** hand height above the ground when throwing from the saddle, cells */
  hand: 2.1,
};

/** Throwing: wind-up time and how much of the launcher's speed a snap throw gets. */
export const THROW = {
  windUp: 0.45, // s to full power
  minPower: 0.4,
};

/** Per-place physics. */
export type Place = {
  gravity: number; // cells / s^2, downward
  /** speed of the medium at a point (wind, current, updraft), cells / s */
  flow: (x: number, y: number) => { x: number; y: number };
};

/** What is being thrown: how hard the medium grips it. */
export type Carrier = { name: string; drag: number };
export const LETTER: Carrier = { name: 'letter', drag: 0.48 };
/** A letter tied to a paper kite: the air owns it. */
export const KITE: Carrier = { name: 'kite', drag: 5.75 };

/** How fast each launcher sends the mail, cells / s. */
export const LAUNCH = {
  arm: 27.4,
  spear: 38.3,
};

export type Vec = { x: number; y: number };

export type ThrowResult = {
  path: Vec[];
  hit: 'target' | 'solid' | 'out' | 'timeout';
  end: Vec;
};

export type Mail = { x: number; y: number; vx: number; vy: number };

/** Advances one piece of mail by dt. The only place mail physics lives. */
export const stepMail = (m: Mail, place: Place, carrier: Carrier, dt: number): void => {
  const f = place.flow(m.x, m.y);
  m.vx += carrier.drag * (f.x - m.vx) * dt;
  m.vy += (place.gravity + carrier.drag * (f.y - m.vy)) * dt;
  m.x += m.vx * dt;
  m.y += m.vy * dt;
};

/** True when mail entering letterbox row `cy` came down through its mouth. */
export const dropsIn = (prevY: number, m: Mail, cy: number): boolean =>
  m.vy > 0 && prevY < cy + 0.35;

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
  const m: Mail = { x: from.x, y: from.y, vx: velocity.x, vy: velocity.y };
  const path: Vec[] = [{ x: m.x, y: m.y }];
  for (let i = 0; i < 120 * 6; i++) {
    const prevY = m.y;
    stepMail(m, place, carrier, dt);
    const { x, y } = m;
    if (i % 4 === 0) path.push({ x, y });
    const cx = Math.floor(x);
    const cy = Math.floor(y);
    if (isTarget(cx, cy)) {
      // A letterbox is a jar: its mouth faces up. Mail only goes in if it
      // drops in from above; anything else glances off the side.
      return { path, hit: dropsIn(prevY, m, cy) ? 'target' : 'solid', end: { x, y } };
    }
    if (cx < 0 || cx >= bounds.cols || cy >= bounds.rows || cy < -30) {
      return { path, hit: 'out', end: { x, y } };
    }
    if (cy >= 0 && isSolid(cx, cy)) return { path, hit: 'solid', end: { x, y } };
  }
  return { path, hit: 'timeout', end: { x: m.x, y: m.y } };
};
