// Pigeon Post, the rescue game: the pigeon throws by itself, and ONE tap rescues the letter in
// the air with the physics of the place. A post tower of five pigeonholes fills up and shuts
// hole by hole. Every map has its own force of nature and its own behaviour at the tower:
//   Chang'an  a parachute in the wind; gusts come and go; hot air stands over the brazier; late on, shutters close in turn
//   Lagoon    a bubble in the tide, which turns; a grouper patrols the water and swallows mail; late on, a moray at the windows
//   Moon      a jet kick and no air; the hatches are docking rings that narrow after the third letter, magnetised in turn
//   Orbit     nothing falls; the courier drifts; the tap switches on the capsule's magnet and the
//             wheel's field swings it round with the turning ring of hatches while it draws it in
// Rules only; no browser here. Time is counted in whole steps everywhere: the page and the
// referee run the same steps, and slow motion is only a matter of how fast steps are shown.

export const STEP = 1 / 120;
export const VW = 360;
export const VH = 640;
export const GROUND = 520;

export type WorldId = 'earth' | 'sea' | 'moon' | 'orbit';
export type Launch = { vx: number; vy: number };
export type World = {
  id: WorldId;
  name: string;
  /** the age and country of the map, for the slip */
  age: string;
  tapWord: string;
  how: string;
  /** one line that names the place's own force, shown before the first throw */
  force: string;
  /** what the tap does to the speed at that instant */
  kick: { vx: number; vy: number };
  /** the ten throws of the level, easy first */
  throws: Launch[];
  /** other throws the pigeon knows: used when the level's own throw could not fairly reach what is still open */
  spares: Launch[];
  /** steps between a letter ending and the next throw: before and after the tower first reopens */
  gap: [number, number];
};

export const WORLDS: Record<WorldId, World> = {
  earth: {
    id: 'earth', name: "CHANG'AN", age: 'TANG CHINA 750', tapWord: 'UMBRELLA!', how: 'TAP: OPEN THE UMBRELLA', force: 'GUSTS PUSH. HOT AIR LIFTS.',
    kick: { vx: 0, vy: 0 },
    throws: [{ vx: 100, vy: -380 }, { vx: 80, vy: -380 }, { vx: 80, vy: -450 }, { vx: 100, vy: -480 }, { vx: 100, vy: -490 }, { vx: 120, vy: -460 }, { vx: 100, vy: -395 }, { vx: 80, vy: -410 }, { vx: 120, vy: -395 }, { vx: 100, vy: -400 }],
    spares: [{ vx: 60, vy: -505 }, { vx: 60, vy: -435 }, { vx: 120, vy: -455 }, { vx: 70, vy: -485 }],
    gap: [58, 44],
  },
  sea: {
    id: 'sea', name: 'THE LAGOON', age: 'VENICE 1500', tapWord: 'BUBBLE!', how: 'TAP: BLOW THE BUBBLE', force: 'TIDE TURNS. MIND THE FISH.',
    kick: { vx: 0, vy: 0 },
    throws: [{ vx: 240, vy: -240 }, { vx: 240, vy: -200 }, { vx: 340, vy: -360 }, { vx: 340, vy: -240 }, { vx: 340, vy: -200 }, { vx: 340, vy: -280 }, { vx: 340, vy: -360 }, { vx: 290, vy: -200 }, { vx: 290, vy: -160 }, { vx: 315, vy: -160 }],
    spares: [{ vx: 340, vy: -360 }, { vx: 315, vy: -360 }, { vx: 290, vy: -360 }, { vx: 340, vy: -200 }, { vx: 240, vy: -320 }, { vx: 315, vy: -200 }, { vx: 230, vy: -380 }, { vx: 260, vy: -380 }],
    gap: [54, 40],
  },
  moon: {
    id: 'moon', name: 'THE MOON', age: 'TRANQUILLITY 2069', tapWord: 'JET!', how: 'TAP: FIRE THE JET', force: 'NO AIR. A LIT RING PULLS.',
    kick: { vx: 26, vy: -130 },
    throws: [{ vx: 80, vy: -120 }, { vx: 84, vy: -110 }, { vx: 64, vy: -185 }, { vx: 76, vy: -140 }, { vx: 70, vy: -125 }, { vx: 76, vy: -170 }, { vx: 72, vy: -140 }, { vx: 84, vy: -130 }, { vx: 76, vy: -110 }, { vx: 64, vy: -170 }],
    spares: [{ vx: 64, vy: -185 }, { vx: 82, vy: -160 }],
    gap: [52, 38],
  },
  orbit: {
    id: 'orbit', name: 'THE STAR RING', age: 'ORBIT 2150', tapWord: 'MAGNET!', how: 'TAP: MAGNET ON', force: 'TAP WITH A HATCH ON YOUR LINE',
    kick: { vx: 0, vy: 0 },
    throws: [{ vx: 100, vy: -57 }, { vx: 100, vy: -57 }, { vx: 99, vy: 59 }, { vx: 94, vy: 67 }, { vx: 99, vy: 59 }, { vx: 94, vy: 67 }, { vx: 94, vy: 67 }, { vx: 94, vy: 67 }, { vx: 94, vy: 67 }, { vx: 94, vy: 67 }],
    spares: [{ vx: 56, vy: -42 }, { vx: 69, vy: -49 }, { vx: 56, vy: 42 }, { vx: 69, vy: 49 }],
    gap: [50, 36],
  },
};
/** the ladder of places, easiest first */
export const ORDER: WorldId[] = ['earth', 'sea', 'moon', 'orbit'];

/* ---------- the post tower ---------- */

export const HOLES = 5;
export const RACK = { x: 296, top: 168, holes: HOLES, pitch: 46, gap: 6, w: 52 };
export const holeTop = (i: number): number => RACK.top + i * RACK.pitch + RACK.gap / 2;
export const holeMid = (i: number): number => holeTop(i) + (RACK.pitch - RACK.gap) / 2;
const OPENING = RACK.pitch - RACK.gap;
const rackBottom = RACK.top + RACK.holes * RACK.pitch;

/** The part of each opening that takes mail, as offsets from the opening's top: holes are unequal on purpose. */
const MOUTHS: Record<WorldId, [number, number][]> = {
  // a blind hangs over the top window; the others are a little narrower than the frame
  earth: [[13, OPENING], [3, OPENING - 1], [2, OPENING - 1], [2, OPENING], [3, OPENING]],
  // each arch takes mail a little inside its frame (a stone sill above and below): by eye the Lagoon now sits between Chang'an and the Moon
  sea: [[2, OPENING - 2], [2, OPENING - 2], [2, OPENING - 2], [2, OPENING - 2], [2, OPENING - 2]],
  // docking rings: wide at the start of the level; they close in two stages (see TIGHTEN), the two end ones a little narrower
  moon: [[5, 35], [5, 35], [5, 35], [5, 35], [7, 33]],
  // not used: the Star Ring's hatches ride a ring, and their opening is ringHalf(n)
  orbit: [[0, OPENING], [0, OPENING], [0, OPENING], [0, OPENING], [0, OPENING]],
};
/**
 * OWNER'S RULE: later letters may have narrower holes. The share of its full height a mouth still has on letter n:
 * three stages of a level (letters 1-3, 4-6, 7-10). Only the Moon's docking rings do it (the Star Ring's hatches
 * have their own iris, ringHalf); the page draws the rings exactly this wide, and says when they narrow.
 */
const TIGHTEN: Record<WorldId, [number, number, number]> = { earth: [1, 1, 1], sea: [1, 1, 1], moon: [1, 0.66, 0.66], orbit: [1, 1, 1] };
/** the stage of the level letter n is in. The sixth letter is the breather: the one thrown as the tower reopens after a clean first five finds everything wide open again. */
export const stageOf = (n: number): 0 | 1 | 2 => (n < 3 || n === 5 ? 0 : n < 5 ? 1 : 2);
/** top and bottom (in screen units) of the part of pigeonhole i that takes mail on letter n */
export const mouthOf = (id: WorldId, i: number, n = 0): [number, number] => {
  const m = MOUTHS[id][i] ?? [0, OPENING];
  const mid = holeTop(i) + (m[0] + m[1]) / 2;
  const half = ((m[1] - m[0]) / 2) * TIGHTEN[id][stageOf(n)];
  return [mid - half, mid + half];
};

/* ---------- each place's own force: all of it a function of the letter and its step ---------- */

const TAU = Math.PI * 2;

/** Chang'an: how much stronger than the steady wind the gust blows right now (0 = steady). The first letters fly in steady air. */
export const GUST_PERIOD = 264;
export const gustAt = (n: number, s: number): number => {
  if (n < 3) return 0;
  const p = (((s + n * 83) % GUST_PERIOD) + GUST_PERIOD) % GUST_PERIOD / GUST_PERIOD;
  const bump = p < 0.4 ? Math.sin((p / 0.4) * Math.PI) : 0;
  return (n < 6 ? 0.45 : 0.7) * bump * bump;
};
const WIND = 150;
/** Chang'an: the brazier's column of hot air; an open parachute rises in it */
export const BRAZIER = { x0: 206, x1: 268, top: 372, lift: 260 };
const inBrazier = (x: number, y: number): boolean => x >= BRAZIER.x0 && x <= BRAZIER.x1 && y >= BRAZIER.top;

/**
 * Chang'an: in the last letters a servant goes round the tower closing one shutter at a time, on the beat of
 * the street drum. Only windows that still take mail are visited, top to bottom; a shut one knocks mail back.
 * `at` is the window shut right now (-1 = none); `soon` the one the servant is at, about to shut.
 */
export const SHUTTER_FROM = 6;
export const SHUTTER_BEAT = 108;
/** the share of a beat the servant takes to swing the shutter to (the warning); it stays shut for the rest */
export const SHUTTER_WARN = 0.65;
export const shutterAt = (n: number, s: number, open: boolean[]): { at: number; soon: number } => {
  if (n < SHUTTER_FROM) return { at: -1, soon: -1 };
  let count = 0;
  for (let i = 0; i < HOLES; i++) if (open[i]) count++;
  if (!count) return { at: -1, soon: -1 };
  const beat = Math.floor(s / SHUTTER_BEAT);
  const within = (s % SHUTTER_BEAT) / SHUTTER_BEAT;
  let k = (beat + n) % count;
  let which = -1;
  for (let i = 0; i < HOLES && which < 0; i++) {
    if (!open[i]) continue;
    if (k === 0) which = i;
    k--;
  }
  // every letter starts with all shutters open: first the warning, then the short shut
  return within < SHUTTER_WARN ? { at: -1, soon: which } : { at: which, soon: which };
};

/** Lagoon: the current, as a share of its full strength toward the tower; below zero it runs back out. Early letters see a steady flood. */
export const TIDE_PERIOD = 312;
export const tideAt = (n: number, s: number): number => {
  if (n < 2) return 1;
  const p = (((s + n * 71) % TIDE_PERIOD) + TIDE_PERIOD) % TIDE_PERIOD / TIDE_PERIOD;
  const ebb = n < 6 ? -0.2 : -0.45;
  if (p < 0.56) return 1;
  if (p < 0.66) return 1 + ((p - 0.56) / 0.1) * (ebb - 1);
  if (p < 0.9) return ebb;
  return ebb + ((p - 0.9) / 0.1) * (1 - ebb);
};
/** Lagoon: which window the moray's head is out of right now (-1 = none); it knocks mail back. `soon` is the window it is moving to. */
const MORAY_BEAT = 108;
const MORAY_ROUND = [2, 0, 3, 1, 4];
export const morayAt = (n: number, s: number): { at: number; soon: number } => {
  if (n < 7) return { at: -1, soon: -1 };
  const q = s + n * 47;
  const beat = Math.floor(q / MORAY_BEAT);
  const within = (q % MORAY_BEAT) / MORAY_BEAT;
  const here = MORAY_ROUND[beat % MORAY_ROUND.length] ?? 0;
  const next = MORAY_ROUND[(beat + 1) % MORAY_ROUND.length] ?? 0;
  return within < 0.55 ? { at: here, soon: here } : { at: -1, soon: next };
};

/**
 * Lagoon: the grouper. From the fourth letter it patrols one line of open water, there and back, and swallows
 * whatever meets it: a sinking bottle or a rising bubble alike. Low windows are reached underneath it.
 */
export const FISH = { rx: 19, ry: 10, mid: 208, reach: 56 };
/** where on its round the grouper is when each letter is thrown (steps) */
export const FISH_PHASE = [0, 0, 0, 35, 524, 655, 29, 440, 176, 200];
export type Fish = { x: number; y: number; dir: 1 | -1 };
export const fishAt = (n: number, s: number): Fish | null => {
  if (n < 3) return null;
  const period = n < 6 ? 560 : n < 9 ? 470 : 400;
  const a = (TAU * (s + (FISH_PHASE[n] ?? 0))) / period;
  return { x: FISH.mid + FISH.reach * Math.sin(a), y: n < 6 ? 286 : 318, dir: Math.cos(a) >= 0 ? 1 : -1 };
};
const eaten = (f: Fish, x: number, y: number): boolean => {
  const dx = (x - f.x) / FISH.rx;
  const dy = (y - f.y) / FISH.ry;
  return dx * dx + dy * dy <= 1;
};

/** Moon: which docking ring's magnet is on right now: the open hatches take turns, top to bottom (-1 = none left). */
export const MAGNET = { reach: 56, pull: 430, after: 0.35 };
export const magnetAt = (n: number, s: number, open: boolean[]): number => {
  let count = 0;
  for (let i = 0; i < HOLES; i++) if (open[i]) count++;
  if (!count) return -1;
  const dwell = n < 4 ? 156 : n < 7 ? 126 : 102;
  let k = Math.floor((s + n * 53) / dwell) % count;
  for (let i = 0; i < HOLES; i++) {
    if (!open[i]) continue;
    if (k === 0) return i;
    k--;
  }
  return -1;
};

/**
 * Orbit: the hub and its ring of five hatches, which really turns. Once tapped, the capsule is swung round the hub
 * at `carry` of the ring's own turning rate while it is drawn in at `draw` units a second: so it lands on what
 * stood on its line to the hub when the magnet came on (one rule for all ten letters: tap when an open hatch
 * stands on your line to the wheel). `r` is the docking rail the hatches ride round. A capsule that lands on
 * the rail between hatches clings there for `grip` steps while the ring turns on under it; an open hatch that
 * sweeps under it in that time takes it (LUCKY: a hair's breadth, so it stays rare). A shut hatch stays shut.
 */
export const RING = { x: 236, y: 292, r: 58, draw: 100, carry: 1, grip: 2, rate: 1.85, gain: 0.05 };
/** the hatches are irises that close through the level: half the opening, in radians, for letter n */
export const RING_IRIS = [0.29, 0.24, 0.19];
export const ringHalf = (n: number): number => RING_IRIS[n < 3 ? 0 : n < 6 ? 1 : 2] ?? 0.19;
/** how fast the ring turns for letter n (radians a second): a little faster with every letter */
export const ringRate = (n: number): number => RING.rate + RING.gain * n;
/**
 * Where the ring stands when each letter is thrown (radians). Hatch 1 has always just left the courier's line to the
 * hub, by a margin that differs from letter to letter: so a tap at the instant of the throw never delivers, and the
 * same hatch comes round first every time, which is no use to a thumb that taps on a count instead of looking
 * (tools/rescue-check.mjs counts both).
 */
export const RING_PHASE = [3.563, 3.606, 3.752, 3.88, 3.571, 3.54, 3.897, 3.661, 3.713, 3.726];
export const ringAt = (n: number, s: number): number => (RING_PHASE[n] ?? 0) + ringRate(n) * s * STEP;
/** the angle of hatch i on the ring right now */
export const hatchAngle = (n: number, s: number, i: number): number => ringAt(n, s) + (i * TAU) / HOLES;
const turn = (a: number): number => {
  let d = a % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
};

/* ---------- one letter ---------- */

/**
 * `s` is whole steps since the throw. `knock` is the pigeonhole (or shelf) it last hit; `mag` the ring now pulling it;
 * `grip` the steps it has clung to the Star Ring's rail (0 = it is not on the rail).
 */
export type Mail = { x: number; y: number; vx: number; vy: number; tapped: boolean; s: number; bounces: number; knock: number; mag: number; grip: number };
/** `hull`: on the Star Ring's rail between hatches, and no open hatch came by in time */
export type Miss = 'ground' | 'over' | 'away' | 'shut' | 'eaten' | 'hull';
export type End = { kind: 'in'; hole: number; perfect: boolean; lucky: boolean } | { kind: 'miss'; where: Miss };
export const START = { x: 62, y: 452 };
/** where the courier's hand is for letter n: fixed on his perch, except in orbit, where he floats */
export const startOf = (id: WorldId, n: number): { x: number; y: number } =>
  id === 'orbit' ? { x: 46 + 12 * Math.sin(n * 2.1), y: 292 + 26 * Math.sin(n * 1.7 + 0.5) } : START;

export const mailOf = (id: WorldId, n: number, l: Launch): Mail => {
  const p = startOf(id, n);
  return { x: p.x, y: p.y, vx: l.vx, vy: l.vy, tapped: false, s: 0, bounces: 0, knock: -1, mag: -1, grip: 0 };
};
export const tap = (w: World, m: Mail): void => {
  if (m.tapped) return;
  m.tapped = true;
  m.vx += w.kick.vx;
  m.vy += w.kick.vy;
};

export const LETTERS = 10;
/** the sixth letter (counted from 0): thrown as the tower reopens after a clean first five, it is the level's breather, never its hardest */
export const BREATHER = 5;
const MAX_STEPS = 780;
/**
 * PERFECT is rare: dead centre of the mouth, within this share of its half-height, and never off a knock.
 * LUCKY is rarer: a letter that has been knocked back once is tumbling, and goes in only if it comes back to the
 * very middle of an open mouth (within `second` of its half-height); anything else is its second knock.
 */
export const PERFECT_SHARE: Record<WorldId, number> = { earth: 0.14, sea: 0.12, moon: 0.1, orbit: 0 };
export const SECOND_SHARE: Record<WorldId, number> = { earth: 0.6, sea: 0.35, moon: 0.5, orbit: 0 };

/** a shut door, a shelf edge, the moray: the mail is knocked back once; a second knock and it drops */
const knockBack = (m: Mail, hole: number): End | null => {
  m.bounces++;
  m.knock = hole;
  if (m.bounces >= 2) return { kind: 'miss', where: 'shut' };
  m.x = RACK.x - 1;
  m.vx = -Math.max(70, Math.abs(m.vx) * 0.5);
  m.vy *= 0.55;
  return null;
};

/** the hatch nearest to angle `a` on the ring at step `s` of letter n, and how far off its centre (radians) */
export const hatchNear = (n: number, s: number, a: number): { hole: number; off: number } => {
  let hole = 0;
  let off = 9;
  for (let i = 0; i < HOLES; i++) {
    const o = Math.abs(turn(a - hatchAngle(n, s, i)));
    if (o < off) {
      off = o;
      hole = i;
    }
  }
  return { hole, off };
};
const PERFECT_ARC = 0.03;

const stepOrbit = (n: number, m: Mail, open: boolean[]): End | null => {
  const dx0 = m.x - RING.x;
  const dy0 = m.y - RING.y;
  const d0 = Math.hypot(dx0, dy0);
  const half = ringHalf(n);
  if (m.grip > 0) {
    // on the rail: it stays where it landed, and the ring turns on under it
    m.s++;
    const at = hatchNear(n, m.s, Math.atan2(dy0, dx0));
    if (at.off <= half) {
      m.knock = at.hole;
      // the first hatch to come by settles it: an open one scoops the capsule up, a shut one does not
      if (open[at.hole]) return { kind: 'in', hole: at.hole, perfect: false, lucky: true };
      return { kind: 'miss', where: 'shut' };
    }
    if (++m.grip > RING.grip) return { kind: 'miss', where: 'hull' };
    return null;
  }
  if (m.tapped && d0 > RING.r) {
    // the magnet is on: swung round the hub with the ring, and drawn in steadily
    const a = Math.atan2(dy0, dx0) + RING.carry * ringRate(n) * STEP;
    const d = Math.max(RING.r, d0 - RING.draw * STEP);
    const x = RING.x + Math.cos(a) * d;
    const y = RING.y + Math.sin(a) * d;
    m.vx = (x - m.x) / STEP;
    m.vy = (y - m.y) / STEP;
    m.x = x;
    m.y = y;
  } else {
    m.x += m.vx * STEP;
    m.y += m.vy * STEP;
  }
  m.s++;
  const dx = m.x - RING.x;
  const dy = m.y - RING.y;
  const d = Math.hypot(dx, dy);
  if (d0 > RING.r && d <= RING.r) {
    const at = hatchNear(n, m.s, Math.atan2(dy, dx));
    m.knock = at.hole;
    if (at.off <= half) {
      if (open[at.hole]) return { kind: 'in', hole: at.hole, perfect: at.off < PERFECT_ARC, lucky: false };
      // a shut hatch stays shut: out here nothing gives that one back
      m.bounces++;
      return { kind: 'miss', where: 'shut' };
    }
    if (RING.grip <= 0) return { kind: 'miss', where: 'hull' };
    // between hatches: it clings to the rail for a moment
    m.x = RING.x + (dx / d) * RING.r;
    m.y = RING.y + (dy / d) * RING.r;
    m.vx = 0;
    m.vy = 0;
    m.grip = 1;
    return null;
  }
  if (m.x > VW + 30 || m.x < -30 || m.y < -30 || m.y > VH + 30) return { kind: 'miss', where: 'over' };
  if (m.s > MAX_STEPS) return { kind: 'miss', where: 'away' };
  return null;
};

/** One fixed step of letter n. `open[i]` says which pigeonholes still take mail. Returns how it ended, if it did. */
export const step = (w: World, n: number, m: Mail, open: boolean[]): End | null => {
  if (w.id === 'orbit') return stepOrbit(n, m, open);
  let k = 0;
  let ux = 0;
  let uy = 0;
  let g = 0;
  if (w.id === 'earth') {
    if (m.tapped) {
      k = 5;
      ux = WIND * (1 + gustAt(n, m.s));
      uy = inBrazier(m.x, m.y) ? -BRAZIER.lift : 60;
    } else g = 420;
  } else if (w.id === 'sea') {
    if (m.tapped) {
      k = 1.8;
      ux = 85 * tideAt(n, m.s);
      uy = -175;
    } else {
      k = 1.5;
      uy = 130;
    }
  } else g = 110;
  m.vx += k * (ux - m.vx) * STEP;
  m.vy += (g + k * (uy - m.vy)) * STEP;
  m.mag = -1;
  if (w.id === 'moon') {
    const p = magnetAt(n, m.s, open);
    if (p >= 0) {
      const dx = RACK.x + 4 - m.x;
      const dy = holeMid(p) - m.y;
      const d = Math.hypot(dx, dy);
      if (d < MAGNET.reach && d > 0.5) {
        // a capsule that has been knocked has a bent catch plate: the ring holds it far less
        const a = (MAGNET.pull * (1 - d / MAGNET.reach) + 120) * (m.bounces > 0 ? MAGNET.after : 1);
        m.vx += (a * dx * STEP) / d;
        m.vy += (a * dy * STEP) / d;
        m.mag = p;
      }
    }
  }
  const px = m.x;
  m.x += m.vx * STEP;
  m.y += m.vy * STEP;
  m.s++;
  if (w.id === 'sea') {
    const f = fishAt(n, m.s);
    if (f && eaten(f, m.x, m.y)) return { kind: 'miss', where: 'eaten' };
  }
  if (px < RACK.x && m.x >= RACK.x) {
    if (m.y >= RACK.top && m.y <= rackBottom) {
      const i = Math.min(HOLES - 1, Math.floor((m.y - RACK.top) / RACK.pitch));
      const [lo, hi] = mouthOf(w.id, i, n);
      const guarded = (w.id === 'sea' && morayAt(n, m.s).at === i) || (w.id === 'earth' && shutterAt(n, m.s, open).at === i);
      if (m.y >= lo && m.y <= hi && open[i] && !guarded) {
        const off = Math.abs(m.y - (lo + hi) / 2) / ((hi - lo) / 2);
        if (m.bounces === 0) return { kind: 'in', hole: i, perfect: off < PERFECT_SHARE[w.id], lucky: false };
        if (off <= SECOND_SHARE[w.id]) return { kind: 'in', hole: i, perfect: false, lucky: true };
      }
      const e = knockBack(m, i);
      if (e) return e;
    } else if (m.y > rackBottom) {
      // under the tower stands its stone foot: nothing slips past below
      const e = knockBack(m, HOLES);
      if (e) return e;
    }
  }
  if (m.y >= GROUND) return { kind: 'miss', where: 'ground' };
  if (m.x > VW + 30 || m.y < (w.id === 'sea' ? 64 : -200)) return { kind: 'miss', where: 'over' };
  if (m.x < -30 || m.s > MAX_STEPS) return { kind: 'miss', where: 'away' };
  return null;
};

/** Flies letter n, thrown as `l`, with the tap at a whole step (or a negative number for none). */
export const flight = (w: World, n: number, l: Launch, tapStep: number, open: boolean[]): { end: End; steps: number } => {
  const m = mailOf(w.id, n, l);
  for (;;) {
    if (!m.tapped && tapStep >= 0 && m.s >= tapStep) tap(w, m);
    const e = step(w, n, m, open);
    if (e) return { end: e, steps: m.s };
  }
};

/* ---------- fairness: what a throw offers ---------- */

/** a tap in the first 0.30 s after the throw is not asked of anybody */
export const REACT = 36;
/** every letter must offer at least this many delivering tap steps after REACT (0.25 s) */
export const FAIR = 30;
/** `fair` counts the delivering tap steps from REACT on; `run` is the longest unbroken stretch of them */
export type Offer = { untapped: End; steps: number; first: number; last: number; fair: number; run: number; perHole: number[] };
/** and at least this many of them in one unbroken stretch (0.15 s) */
export const FAIR_RUN = 18;

/** Every tap step of one throw: how many deliver (from REACT on), the first and last that do, and how many reach each hole. */
export const offerOf = (w: World, n: number, l: Launch, open: boolean[]): Offer => {
  const none = flight(w, n, l, -1, open);
  const o: Offer = { untapped: none.end, steps: none.steps, first: -1, last: -1, fair: 0, run: 0, perHole: Array.from({ length: HOLES }, () => 0) };
  let run = 0;
  for (let t = 0; t < none.steps; t++) {
    const e = flight(w, n, l, t, open).end;
    if (e.kind !== 'in') {
      run = 0;
      continue;
    }
    if (t >= REACT) o.run = Math.max(o.run, ++run);
    if (o.first < 0) o.first = t;
    o.last = t;
    if (t >= REACT) {
      o.fair++;
      o.perHole[e.hole] = (o.perHole[e.hole] ?? 0) + 1;
    }
  }
  return o;
};

export const isFair = (o: Offer): boolean => o.untapped.kind === 'miss' && o.fair >= FAIR && o.run >= FAIR_RUN;
const maskOf = (open: boolean[]): number => open.reduce((a, b, i) => a + (b ? 1 << i : 0), 0);
const chosen = new Map<string, { launch: Launch; offer: Offer }>();

/* ---------- today's ten letters: drawn from a seed, the same for everybody who holds that seed ---------- */

/** a small seeded generator (mulberry32): the same numbers on every machine */
export const rngOf = (seed: number): (() => number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
/** how far a day's throw may stray from the level's own, as a share of its speed, and how many it may try */
const DAILY = { spread: 0.14, tries: 10, band: 0.3 };
const ALL_OPEN = Array.from({ length: HOLES }, () => true);
const daily = new Map<string, Launch>();
/**
 * Letter n of the day with this seed (a whole number above zero; no seed, or zero, is the level as written).
 * The level's own throw for that place in the round is varied by the seed, and a variation is kept only if it
 * passes the same test every throw must pass (isFair, with the tower open) AND keeps the round's shape: one of
 * the first five letters, and the breather after them, may only be as generous as the level's own or more so,
 * one of the others only as tight or tighter, never by more than `band`; and the same holds for its roomiest
 * unbroken stretch, which is what a thumb aiming by eye lives on. So a day's ten letters run easy to hard like the
 * level does, and if no variation passes, the level's own throw is thrown. THE TWO TAUGHT LETTERS (the ones flown
 * under the gold line) are the map's own lesson and are the same every day: a day's variation could leave them
 * fair and still hard to read, and the lesson is what the other eight are learned from.
 * Letter n depends on nothing but (map, n, seed).
 */
export const TAUGHT = 2;
export const dailyThrow = (w: World, n: number, seed: number): Launch => {
  const own = w.throws[n % w.throws.length] ?? { vx: 100, vy: -300 };
  if (!Number.isInteger(seed) || seed <= 0 || n < TAUGHT) return own;
  const key = `${w.id}/${n}/${seed}`;
  const had = daily.get(key);
  if (had) return had;
  const level = offerOf(w, n, own, ALL_OPEN);
  const base = level.fair;
  const gentle = n < LETTERS / 2 || n === BREATHER;
  const r = rngOf(seed * 7919 + n * 104729 + w.id.length * 1299709 + w.id.charCodeAt(0));
  let out = own;
  for (let k = 0; k < DAILY.tries; k++) {
    const l = { vx: Math.round(own.vx * (1 + DAILY.spread * (r() * 2 - 1))), vy: Math.round(own.vy * (1 + DAILY.spread * (r() * 2 - 1))) };
    if (l.vx === own.vx && l.vy === own.vy) continue;
    const o = offerOf(w, n, l, ALL_OPEN);
    if (!isFair(o)) continue;
    const ok = gentle ? o.fair >= base && o.fair <= base * (1 + DAILY.band) && o.run >= level.run : o.fair <= base && o.fair >= base * (1 - DAILY.band) && o.run <= level.run;
    if (ok) {
      out = l;
      break;
    }
  }
  daily.set(key, out);
  return out;
};

/**
 * The throw for letter n with these holes open: the day's throw (or the level's own, with no seed) if it is
 * fair, otherwise the level's own, otherwise the first spare throw that is (when few holes are left, the pigeon
 * throws something that can reach them).
 */
export const throwFor = (w: World, n: number, open: boolean[], seed = 0): { launch: Launch; offer: Offer } => {
  const key = `${w.id}/${n}/${maskOf(open)}/${seed}`;
  const had = chosen.get(key);
  if (had) return had;
  let best: { launch: Launch; offer: Offer } | null = null;
  const own = w.throws[n % w.throws.length];
  const todays = seed > 0 ? dailyThrow(w, n, seed) : own;
  const list = own ? (todays && todays !== own ? [todays, own, ...w.spares] : [own, ...w.spares]) : w.spares;
  for (const l of list) {
    const offer = offerOf(w, n, l, open);
    if (offer.untapped.kind === 'in') continue;
    if (isFair(offer)) {
      best = { launch: l, offer };
      break;
    }
    if (!best || offer.fair > best.offer.fair) best = { launch: l, offer };
  }
  const out = best ?? { launch: { vx: 100, vy: -300 }, offer: offerOf(w, n, { vx: 100, vy: -300 }, open) };
  chosen.set(key, out);
  return out;
};

/* ---------- a round ---------- */

/** `seed` picks the day's ten letters (see dailyThrow); without it the round is the level as written */
export type Round = { world: WorldId; taps: number[]; seed?: number };
export type Score = {
  delivered: number;
  perfect: number;
  lucky: number;
  bestCombo: number;
  flushes: number;
  postmarks: 0 | 1 | 2 | 3;
  /** the rare fourth mark: all ten in, and at least GOLD_PERFECTS of them dead centre */
  gold: boolean;
  points: number;
  /** per letter: the pigeonhole it went in, or -1 */
  holes: number[];
};
export const GOLD_PERFECTS = 4;
export const emptyScore = (): Score => ({ delivered: 0, perfect: 0, lucky: 0, bestCombo: 0, flushes: 0, postmarks: 0, gold: false, points: 0, holes: [] });

/** What one letter's ending does to the score and the tower. Used by the referee and by the page alike. */
export const tally = (s: Score, combo: number, open: boolean[], e: End): { combo: number; open: boolean[]; flushed: boolean; gained: number } => {
  if (e.kind !== 'in') {
    s.holes.push(-1);
    return { combo: 0, open, flushed: false, gained: 0 };
  }
  const c = combo + 1;
  let gained = 100 * c + (e.perfect ? 150 : 0);
  s.delivered++;
  s.holes.push(e.hole);
  if (e.perfect) s.perfect++;
  if (e.lucky) s.lucky++;
  s.bestCombo = Math.max(s.bestCombo, c);
  let next = open.map((o, i) => (i === e.hole ? false : o));
  const flushed = next.every((o) => !o);
  if (flushed) {
    next = next.map(() => true);
    s.flushes++;
    gained += 500;
  }
  s.points += gained;
  s.postmarks = s.delivered >= LETTERS ? 3 : s.delivered >= 7 ? 2 : s.delivered >= 4 ? 1 : 0;
  s.gold = s.delivered >= LETTERS && s.perfect >= GOLD_PERFECTS;
  return { combo: c, open: next, flushed, gained };
};

/** The referee: replays a round from its tap steps (-1 = no tap) and scores it. */
export const judge = (r: Round): Score => {
  const w = WORLDS[r.world];
  let open = Array.from({ length: HOLES }, () => true);
  const s = emptyScore();
  let combo = 0;
  const seed = r.seed ?? 0;
  for (let n = 0; n < LETTERS; n++) {
    const at = r.taps[n] ?? -1;
    const e = flight(w, n, throwFor(w, n, open, seed).launch, Number.isInteger(at) ? at : -1, open).end;
    const t = tally(s, combo, open, e);
    combo = t.combo;
    open = t.open;
  }
  return s;
};
