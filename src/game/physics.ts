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
  // feel: the courier has weight — he takes time to get going and to stop
  accelGround: 46, // cells / s^2
  accelAir: 22,
  friction: 52,
  coyote: 0.09, // s of grace after leaving a ledge
  jumpBuffer: 0.1, // s a jump press is remembered before landing
  jumpCut: 0.45, // letting go early keeps this share of the upward speed
  climb: 4.5,
};

/**
 * The relay horse of the Tang post roads. Much faster than the courier, and
 * much heavier: slow to get going, slow to stop, a long flat jump.
 */
export const RIDE = {
  run: 15,
  jumpSpeed: 14.5,
  maxFall: 26,
  accelGround: 13,
  accelAir: 5,
  friction: 17,
  coyote: 0.06,
  jumpBuffer: 0.1,
  jumpCut: 0.6,
  climb: 0,
  /** hand height above the ground when throwing from the saddle, cells */
  hand: 2.1,
};

/** Throwing: wind-up time and how much of the launcher's speed a snap throw gets. */
export const THROW = {
  windUp: 0.55, // s to full power
  minPower: 0.4,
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
