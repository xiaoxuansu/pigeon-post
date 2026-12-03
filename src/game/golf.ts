// Par Avion: the rules, with no browser in them. A hole is one tall screen in
// one place; every place has its own physics. The mail is thrown, lies where
// it lands, and is thrown again from there. Fewest throws wins.
// The page plays with this file, the solver finds par with it, and the server
// can re-run any record with it.

export const ENGINE = 6;
export const W = 22;
export const H = 40;
export const ARM = 40; // cells per second at full pull, unless the place says otherwise
/** How a pull becomes a throw: `full` art units of finger travel is the whole arm, and strength is (travel / full) ^ ease. */
export const PULL = { full: 140, ease: 1.3 };
/** The rules run at this many steps a second. A tap is kept as the step of its flight it came on. */
export const HZ = 240;

export type Carrier = {
  id: string;
  name: string;
  /** how hard the medium grips it (multiplies the place's drag) */
  drag: number;
  /** how much of its weight the medium carries: above 1 it rises */
  buoy: number;
  /** how lively it is off a surface (multiplies the surface's bounce) */
  bounce: number;
  /** how hard a surface holds it once it is down (multiplies the surface's friction): without it, 1. Paper clings to ice; a sled does not */
  grip?: number;
  /** how much harder the medium grips it up and down than sideways: without it, 1. A paper plane keeps its speed and hardly sinks */
  sink?: number;
};

export type Place = {
  id: string;
  name: string;
  gravity: number;
  /** drag of the medium on a plain letter, 1/s */
  drag: number;
  /** buoyancy the medium gives a plain letter (0 in air and vacuum) */
  lift: number;
  carriers: Carrier[];
  blurb: string;
  /** cells per second at full pull here, when it is not ARM (a stiff suit on the Moon) */
  arm?: number;
};

const plain = (drag: number): Carrier => ({ id: 'letter', name: 'Letter', drag, buoy: 1, bounce: 1 });
export const PLACES: Record<string, Place> = {
  tang: {
    id: 'tang', name: 'Chang\'an, 750', gravity: 56.25, drag: 0.48, lift: 0,
    carriers: [plain(1), { id: 'kite', name: 'Kite', drag: 12, buoy: 1, bounce: 0.2 }],
    blurb: 'Air you can lean on. Heat rises from a brazier; a kite goes where the air goes.',
  },
  sea: {
    id: 'sea', name: 'The drowned lagoon', gravity: 56.25, drag: 2.6, lift: 0.86,
    carriers: [
      { id: 'anchor', name: 'Bottle on a stone', drag: 0.7, buoy: 0.45, bounce: 0.3 },
      { id: 'bottle', name: 'Corked bottle', drag: 1, buoy: 1.9, bounce: 0.4 },
      { id: 'flooded', name: 'Flooded bottle', drag: 0.7, buoy: 0.45, bounce: 0.3 },
    ],
    blurb: 'Water holds everything back. A corked bottle falls upward; one that is tied to a stone, or full of water, sinks.',
  },
  moon: {
    id: 'moon', name: 'Mare Tranquillitatis, 2150', gravity: 9.3, drag: 0, lift: 0,
    carriers: [{ id: 'capsule', name: 'Capsule', drag: 1, buoy: 1, bounce: 3 }, { id: 'retro', name: 'Capsule, braked', drag: 1, buoy: 1, bounce: 3 }],
    blurb: 'One sixth the pull and no air at all. Nothing slows down unless it fires its own jet.',
    arm: 16,
  },
  ice: {
    id: 'ice', name: 'Norton Sound, 1925', gravity: 56.25, drag: 0.48, lift: 0,
    carriers: [
      { id: 'letter', name: 'Letter', drag: 2.4, buoy: 1, bounce: 0.2, grip: 30 },
      { id: 'sled', name: 'Sled', drag: 0.5, buoy: 1, bounce: 2, grip: 0.4 },
    ],
    blurb: 'Sea ice. Paper lies where it falls; anything on runners never stops sliding.',
  },
  desert: {
    id: 'desert', name: 'Cape Juby, 1927', gravity: 56.25, drag: 0.4, lift: 0,
    carriers: [plain(1), { id: 'plane', name: 'Paper plane', drag: 0.3, buoy: 1, bounce: 0.2, sink: 70 }],
    blurb: 'Hot, thin air over sand. A folded letter drops like a stone; with wings it keeps its speed and hardly sinks.',
  },
};
export const armOf = (p: Place): number => p.arm ?? ARM;

export type Zone = { x: number; y: number; w: number; h: number; fx: number; fy: number };
/** The one tap of a flight: the mail becomes another thing, and the place takes hold of it. */
export type Tap = {
  /** the carrier it becomes */
  to: string;
  /** the word shouted when it happens */
  word: string;
  /** how much of its sideways and its up-and-down speed it keeps at that instant (a jet that brakes): without it, all */
  keep?: { x: number; y: number };
};
export type Hole = {
  id: string;
  place: string;
  name: string;
  rows: string[];
  zones: Zone[];
  start: { x: number; y: number };
  /** what is thrown here: one of the place's carriers */
  mail: string;
  /** what one tap in flight does to it. A hole without it is a plain throw. */
  tap?: Tap;
  /** the tap in a sentence, for the first days: what to do, not when */
  how: string;
  /** the trick of the hole, given only when asked for */
  twist: string;
  /** the question the hole asks when it opens: it must not give the answer away */
  ask: string;
  /** the first, small hint: where to look, not what to do */
  nudge: string;
  story: string;
  /** par: what a decent thumb makes of it (tools/golf-check.mjs holds it against one). One throw is always possible: that is the ace */
  par: number;
  /** stamps: optional things to pick up on the way, by flying the mail through them */
  stamps?: { x: number; y: number }[];
};

// Tiles: '#' stone, 's' sand or dust (no bounce), 'i' ice or glass (slides), 'c' hanging cloth (stops mail dead, and it drops),
// 'x' lost (a chasm), 'a' jar with its mouth up, 'v' jar hanging mouth down, '.' open.
const SURF: Record<string, { e: number; mu: number }> = { '#': { e: 0.32, mu: 0.9 }, s: { e: 0, mu: 3 }, i: { e: 0.15, mu: 0.08 }, c: { e: 0, mu: 3 } };

type Box = [x: number, y: number, w: number, h: number, ch: string];
const build = (boxes: Box[]): string[] => {
  const g: string[][] = Array.from({ length: H }, () => Array.from({ length: W }, () => '.'));
  for (const [x, y, w, h, ch] of boxes) for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
    const row = g[j];
    if (row && i >= 0 && i < W) row[i] = ch;
  }
  return g.map((r) => r.join(''));
};

export const HOLES: Hole[] = [
  {
    id: 'tang-1', place: 'tang', name: 'The balcony', mail: 'letter',
    rows: build([[0, 38, 17, 2, '#'], [17, 39, 5, 1, 'x'], [0, 22, 1, 16, '#'], [14, 28, 3, 10, '#'], [13, 29, 1, 8, 'c'], [12, 37, 1, 1, 'a']]),
    zones: [],
    start: { x: 6.5, y: 38 },
    stamps: [{ x: 10.5, y: 28.5 }],
    how: 'Pull back, let go.',
    twist: 'Do not aim at the jar. Aim past it: the silk banner stops a letter dead and it drops straight in. For the stamp, throw high, but not over the wall: the canal is behind it.',
    ask: 'Pull back, let go. Feed the jar.',
    nudge: 'Pull further back, and let go. A throw that is too hard is caught by the banner behind the jar.',
    story: 'Chang\'an under the Tang was the largest city on Earth, a million people inside its walls. Its post stations stood a day\'s ride apart, and an urgent letter could cross the empire by relay in days.',
    par: 2,
  },
  {
    id: 'tang-2', place: 'tang', name: 'The chimney pot', mail: 'letter', tap: { to: 'kite', word: 'KITE!' },
    rows: build([[0, 38, W, 2, '#'], [0, 0, 1, 38, '#'], [13, 18, 9, 20, '#'], [21, 4, 1, 14, '#'], [20, 18, 1, 1, 'a']]),
    zones: [{ x: 9, y: 10, w: 4, h: 28, fx: 0, fy: -30 }, { x: 6, y: 6, w: 15, h: 12, fx: 18, fy: 0 }],
    start: { x: 3.5, y: 38 },
    stamps: [{ x: 6.5, y: 28.5 }],
    how: 'Tap while it flies: the letter opens into a kite, and a kite goes where the air goes.',
    twist: 'No arm can throw onto the roof. Open the kite in the hot air over the brazier: the heat lifts it, the wind takes it across the roof, and it slides into the pot. For the stamp, open it at the near edge of the heat.',
    ask: 'The jar is up on the roof. Tap once while the letter is in the air.',
    nudge: 'Something is burning at the foot of the tower. Open the kite above it.',
    story: 'In 549 the besieged city of Jiankang is said to have sent a kite over the enemy lines to call for help. Paper kites carried messages in China long before they were toys.',
    par: 2,
  },
  {
    id: 'sea-1', place: 'sea', name: 'The bell', mail: 'anchor', tap: { to: 'bottle', word: 'CUT!' },
    rows: build([[0, 38, W, 2, 's'], [0, 0, W, 2, '#'], [0, 2, 1, 36, '#'], [21, 2, 1, 36, '#'], [1, 18, 9, 2, '#'], [10, 18, 11, 2, 'i'], [20, 19, 1, 1, 'v']]),
    zones: [{ x: 10, y: 20, w: 11, h: 4, fx: 9, fy: 0 }],
    start: { x: 3.5, y: 38 },
    stamps: [{ x: 17.5, y: 34.5 }],
    how: 'Tap while it sinks: the stone is cut loose, and a corked bottle falls upward.',
    twist: 'The jar hangs mouth down, so the way in is from below. Let the stone carry the bottle out under the smooth part of the ledge, then cut: it rises, and the current slides it along to the jar. For the stamp, let it sink almost to the sand first.',
    ask: 'The jar hangs mouth down. Tap once to cut the stone loose.',
    nudge: 'Watch the water under the pale part of the ledge: it is moving toward the jar.',
    story: 'Around 1500 Leonardo da Vinci, working for Venice, sketched a diving apparatus of leather and cane so that men might walk the lagoon floor. He kept the full design to himself, writing that men would use it for murder at the bottom of the sea.',
    par: 2,
  },
  {
    id: 'moon-1', place: 'moon', name: 'The crater', mail: 'capsule', tap: { to: 'retro', word: 'BRAKE!', keep: { x: 0.25, y: 0.3 } },
    rows: build([[0, 28, 6, 12, 's'], [0, 0, 1, 28, 's'], [6, 31, 8, 9, 's'], [14, 35, 8, 5, 's'], [17, 35, 1, 1, 'a'], [18, 19, 4, 21, '#']]),
    zones: [],
    start: { x: 3.5, y: 28 },
    stamps: [{ x: 9.5, y: 24 }],
    how: 'Tap while it flies: the capsule fires its jet, loses nearly all its speed, and drops.',
    twist: 'With no air, nothing slows down by itself, and the rock wall throws a capsule straight back. Throw so that it passes over the crater, and brake above the jar: it drops in. For the stamp, throw high.',
    ask: 'The jar is down in the crater, under the rock wall. Tap once to brake.',
    nudge: 'A capsule keeps its sideways speed for ever, unless it brakes. Brake over the crater.',
    story: 'In 1971 Alan Shepard hit two golf balls on the Moon with a club head fixed to a sampling tool. He said the second went "miles and miles". Later measurements put it at about forty yards. With no air and one sixth the pull, even that was a one-handed swing in a stiff suit.',
    par: 2,
  },
  {
    id: 'tang-3', place: 'tang', name: 'The arcade', mail: 'letter', tap: { to: 'kite', word: 'KITE!' },
    rows: build([[0, 38, W, 2, '#'], [0, 0, 1, 38, '#'], [1, 38, 14, 2, 's'], [15, 0, 7, 35, '#'], [15, 35, 1, 1, 'c'], [21, 35, 1, 3, '#'], [19, 38, 1, 1, 'a']]),
    zones: [{ x: 14, y: 33, w: 7, h: 5, fx: 16, fy: 0 }, { x: 1, y: 8, w: 14, h: 26, fx: -22, fy: 0 }],
    start: { x: 3.5, y: 38 },
    stamps: [{ x: 9.5, y: 30 }],
    how: 'Tap while it flies: the letter opens into a kite, and a kite goes where the air goes.',
    twist: 'Two winds. The high one blows an open kite back; the low one sweeps it under the arcade and into the jar. So open the kite late and low. For the stamp, throw the letter high and still open it low.',
    ask: 'The jar is at the back of the arcade. Two winds blow here.',
    nudge: 'Look at which way each wind goes. An open kite goes with it; a folded letter hardly cares.',
    story: 'Tang couriers carried a paper pass stamped at every station, and were flogged for each day they came late. The fastest grade of post was held to some three hundred li, about a hundred miles, in a day.',
    par: 2,
  },
  {
    id: 'sea-2', place: 'sea', name: 'The wreck', mail: 'bottle', tap: { to: 'flooded', word: 'FLOOD!' },
    rows: build([[0, 38, W, 2, 's'], [0, 0, W, 2, '#'], [0, 2, 1, 36, '#'], [21, 2, 1, 36, '#'], [9, 28, 2, 10, '#'], [18, 38, 2, 1, 'i'], [20, 38, 1, 1, 'a']]),
    zones: [{ x: 18, y: 34, w: 3, h: 4, fx: 8, fy: 0 }, { x: 1, y: 12, w: 20, h: 14, fx: 5, fy: 0 }],
    start: { x: 3.5, y: 38 },
    stamps: [{ x: 6.5, y: 20.5 }],
    how: 'Today the bottle floats. Tap while it rises: the cork comes out, it fills, and it sinks.',
    twist: 'A corked bottle falls upward, so it clears the hull by itself. Pull the cork once it is past the hull: it sinks onto the smooth deck and the current slides it to the jar. For the stamp, flood it the moment it is over.',
    ask: 'The jar is behind the hull. Today the bottle floats: tap once to sink it.',
    nudge: 'Let it rise over the hull before you pull the cork.',
    story: 'Messages in bottles were once science. From 1846 the US Coast Survey threw bottles overboard to chart the Gulf Stream, each with a note asking the finder to write back with where it washed up.',
    par: 2,
  },
  {
    id: 'moon-2', place: 'moon', name: 'Under your own ledge', mail: 'capsule', tap: { to: 'retro', word: 'BRAKE!', keep: { x: 0.25, y: 0.3 } },
    rows: build([[0, 0, 2, 40, 's'], [0, 0, 2, 22, '#'], [2, 22, 7, 3, 's'], [2, 22, 7, 1, 'i'], [0, 36, W, 4, 's'], [2, 36, 8, 1, 'i'], [4, 36, 1, 1, 'a'], [15, 0, 7, 40, '#']]),
    zones: [],
    start: { x: 5.5, y: 22 },
    stamps: [{ x: 8.5, y: 13.5 }],
    how: 'Tap while it flies: the capsule fires its jet, loses nearly all its speed, and drops.',
    twist: 'The jar is under your feet, so throw away from it: the rock wall gives a capsule back, and it comes home under the ledge. Brake once it is under there: it drops onto the glass and slides to the jar. For the stamp, throw high.',
    ask: 'The jar is right under your feet. Dust swallows a capsule; bare rock gives it back.',
    nudge: 'You cannot throw down through your own ledge. What is on the far side that would send a capsule back?',
    story: 'On the Moon a dropped thing falls as slowly as in a dream: Apollo 15\'s David Scott let go a hammer and a falcon feather together, and with no air they reached the dust at the same instant.',
    par: 2,
  },
];

export const cell = (h: Hole, x: number, y: number): string => (x < 0 || x >= W || y < 0 ? '.' : y >= H ? '#' : (h.rows[y]?.[x] ?? '.'));
const hard = (c: string) => c === '#' || c === 's' || c === 'i' || c === 'c';
export const flow = (h: Hole, x: number, y: number) => {
  let fx = 0;
  let fy = 0;
  for (const z of h.zones) if (x >= z.x && x < z.x + z.w && y >= z.y && y < z.y + z.h) {
    fx += z.fx;
    fy += z.fy;
  }
  return { x: fx, y: fy };
};
const NONE: Carrier = { id: '', name: '', drag: 1, buoy: 1, bounce: 1 };
const carrierOf = (h: Hole, id: string): Carrier => PLACES[h.place]?.carriers.find((c) => c.id === id) ?? NONE;
/** What is thrown on a hole. */
export const mailOf = (h: Hole): Carrier => carrierOf(h, h.mail);
/** What it becomes at the tap, or null on a hole with no tap. */
export const tappedOf = (h: Hole): Carrier | null => (h.tap ? carrierOf(h, h.tap.to) : null);

/** A jar's mouth: the middle of its rim, and which way it opens. Mail is caught a little to either side of the cell, as by a funnel. */
export type Mouth = { x: number; y: number; up: boolean };
export const CATCH = 0.95; // half the width of the funnel, in cells
const REACH = 0.7; // how far out from the rim the funnel reaches
const mouthsOf = new WeakMap<Hole, Mouth[]>();
export const mouths = (h: Hole): Mouth[] => {
  const have = mouthsOf.get(h);
  if (have) return have;
  const out: Mouth[] = [];
  h.rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] === 'a') out.push({ x: x + 0.5, y, up: true });
      if (row[x] === 'v') out.push({ x: x + 0.5, y: y + 1, up: false });
    }
  });
  mouthsOf.set(h, out);
  return out;
};

export type Ball = { x: number; y: number; vx: number; vy: number };
export type Outcome = {
  end: 'in' | 'rest' | 'lost';
  x: number;
  y: number;
  hang: boolean;
  steps: number;
  got: number[];
  /** true when the tap came while the mail was still in the air (a tap after the landing is no tap) */
  tapped: boolean;
  /** the closest the mail came to a jar's mouth, in cells */
  near: number;
};
export type Trail = { x: number; y: number }[];
export type Spot = { x: number; y: number; hang: boolean };

const DT = 1 / HZ;
/** A flight is over after this many steps whatever happens: nothing in these holes stays in the air so long. */
export const MAX_STEPS = HZ * 20;
/**
 * Flies the mail until it goes in, comes to rest, or is lost. Deterministic.
 * `tap` is the step at which the one tap of the flight comes (from 1), or anything below 1 for none.
 * `hang` is true when it came to rest pressed up under something (a bottle under a ledge).
 * The trail gets a point every 6 steps: 40 a second.
 */
export const fly = (h: Hole, from: Ball, trail: Trail | null, tap = 0): Outcome => {
  const p = PLACES[h.place];
  const got: number[] = [];
  if (!p) return { end: 'lost', x: from.x, y: from.y, hang: false, steps: 0, got, tapped: false, near: 99 };
  const b = { ...from };
  let carrier = mailOf(h);
  let k = p.drag * carrier.drag;
  let ky = k * (carrier.sink ?? 1);
  let grip = carrier.grip ?? 1;
  let g = p.gravity * (1 - p.lift * carrier.buoy);
  const jars = mouths(h);
  let still = 0;
  let tapped = false;
  let near = 99;
  const done = (end: Outcome['end'], steps: number, hang = false, y = b.y): Outcome => ({ end, x: b.x, y, hang, steps, got, tapped, near: end === 'in' ? 0 : near });
  for (let i = 0; i < MAX_STEPS; i++) {
    if (i === tap && i > 0 && h.tap) {
      carrier = carrierOf(h, h.tap.to);
      k = p.drag * carrier.drag;
      ky = k * (carrier.sink ?? 1);
      grip = carrier.grip ?? 1;
      g = p.gravity * (1 - p.lift * carrier.buoy);
      if (h.tap.keep) {
        b.vx *= h.tap.keep.x;
        b.vy *= h.tap.keep.y;
      }
      tapped = true;
    }
    if (i % 4 === 0) {
      if (h.stamps) h.stamps.forEach((s, n) => {
        if (!got.includes(n) && Math.hypot(s.x - b.x, s.y - b.y) < 0.9) got.push(n);
      });
      for (const m of jars) near = Math.min(near, Math.hypot(m.x - b.x, m.y - b.y));
    }
    // the funnel: mail moving into a mouth, a little to either side of it, is in
    for (const m of jars) {
      if (Math.abs(b.x - m.x) >= CATCH) continue;
      if (m.up ? b.vy > 0 && b.y > m.y - REACH && b.y < m.y + 0.15 : b.vy < 0 && b.y < m.y + REACH && b.y > m.y - 0.15) return done('in', i);
    }
    const f = flow(h, b.x, b.y);
    b.vx += k * (f.x - b.vx) * DT;
    b.vy += (g + ky * (f.y - b.vy)) * DT;
    const prevY = b.y;
    // sideways
    const nx = b.x + b.vx * DT;
    const cxn = cell(h, Math.floor(nx), Math.floor(b.y));
    const blocked = hard(cxn) || cxn === 'a' || cxn === 'v';
    if (blocked) b.vx = -b.vx * (SURF[cxn]?.e ?? 0.3) * carrier.bounce;
    else b.x = nx;
    // up and down
    const ny = b.y + b.vy * DT;
    const cy = Math.floor(ny);
    const c = cell(h, Math.floor(b.x), cy);
    if (c === 'a' && b.vy > 0 && prevY < cy + 0.35) return done('in', i, false, ny);
    if (c === 'v' && b.vy < 0 && prevY > cy + 0.65) return done('in', i, false, ny);
    if (hard(c) || c === 'a' || c === 'v') {
      const s0 = SURF[c] ?? { e: 0.3, mu: 0.9 };
      const s = grip === 1 ? s0 : { e: s0.e, mu: s0.mu * grip };
      const into = Math.abs(b.vy);
      const e = Math.min(0.9, s.e * carrier.bounce);
      // what holds it against this surface once it has stopped: its weight or lift, and any air or water moving up or down
      const push = g + ky * f.y;
      const pressing = push * Math.sign(b.vy) > 0;
      if (into * e > 1.6) {
        b.vy = -b.vy * e;
        b.vx *= 1 - Math.min(0.9, s.mu * 0.35);
      } else {
        b.vy = 0;
        if (pressing) {
          const slow = s.mu * Math.abs(push) * DT;
          b.vx = Math.abs(b.vx) <= slow ? 0 : b.vx - Math.sign(b.vx) * slow;
          // at rest: no longer sliding, and either the air or water here is too weak to move it or it is holding it against a wall
          if (Math.abs(b.vx) < 0.05 && (blocked || Math.abs(f.x) * k < Math.abs(push) * s.mu)) still++;
          else still = 0;
          if (still > 24) return done('rest', i, push < 0);
        }
      }
    } else {
      b.y = ny;
      still = 0;
    }
    if (trail && i % 6 === 0) trail.push({ x: b.x, y: b.y });
    const here = cell(h, Math.floor(b.x), Math.floor(b.y));
    // gone: into a chasm, off a side, or out of the top with nothing to bring it back (anything that rises is gone at once)
    if (here === 'x' || b.x < -1 || b.x > W + 1 || b.y > H + 1 || b.y < (g < 0 ? -1 : -12)) return done('lost', i);
  }
  return done('lost', MAX_STEPS);
};

/** Where the hand is when the courier stands (or hangs) at a resting place. */
export const hand = (at: { x: number; y: number; hang: boolean }): { x: number; y: number } => ({ x: at.x, y: at.hang ? at.y + 0.6 : at.y - 1.2 });

/** One throw: what was thrown, how, and (when there was one) the step of the flight the tap came on. */
export type Stroke = { c: string; vx: number; vy: number; tap?: number };
export type Round = { v: number; hole: string; strokes: Stroke[]; says: string };
export type Verdict = { ok: true; throws: number; lost: number; stamps: number; taps: number; steps: number } | { ok: false; why: string };

/** A throw from a resting place, flown by the rules. */
export const flyStroke = (h: Hole, at: Spot, s: Stroke, trail: Trail | null = null): Outcome => {
  const from = hand(at);
  return fly(h, { x: from.x, y: from.y, vx: s.vx, vy: s.vy }, trail, s.tap ?? 0);
};
/** What is wrong with a throw as a record, or '' when it is one an arm could have made here. */
export const strokeFault = (h: Hole, s: Stroke | undefined): string => {
  const p = PLACES[h.place];
  if (!s || !p || s.c !== h.mail) return 'mail this hole does not give';
  if (!Number.isFinite(s.vx) || !Number.isFinite(s.vy) || Math.hypot(s.vx, s.vy) > armOf(p) + 0.01) return 'thrown harder than an arm can throw';
  if (s.tap !== undefined && (!h.tap || !Number.isInteger(s.tap) || s.tap < 1 || s.tap >= MAX_STEPS)) return 'a tap this hole does not have';
  return '';
};

/** The referee: replays a round stroke by stroke, taps and all, and says whether it really ends in the jar. */
export const judge = (r: Round): Verdict => {
  if (r.v !== ENGINE) return { ok: false, why: 'made under other flight rules' };
  const h = HOLES.find((x) => x.id === r.hole);
  if (!h) return { ok: false, why: 'no such hole' };
  if (r.strokes.length === 0 || r.strokes.length > 60) return { ok: false, why: 'no throws, or far too many' };
  let at: Spot = { x: h.start.x, y: h.start.y, hang: false };
  let lost = 0;
  let taps = 0;
  let steps = 0;
  const stamps = new Set<number>();
  for (let i = 0; i < r.strokes.length; i++) {
    const s = r.strokes[i];
    const fault = strokeFault(h, s);
    if (!s || fault) return { ok: false, why: fault };
    const out = flyStroke(h, at, s);
    if (s.tap !== undefined && !out.tapped) return { ok: false, why: 'a tap recorded after the mail had landed' };
    out.got.forEach((n) => stamps.add(n));
    steps += out.steps;
    if (out.tapped) taps++;
    if (out.end === 'in') return i === r.strokes.length - 1 ? { ok: true, throws: r.strokes.length, lost, stamps: stamps.size, taps, steps } : { ok: false, why: 'throws recorded after it was already in' };
    if (out.end === 'lost') lost++;
    else at = { x: out.x, y: out.y, hang: out.hang };
  }
  return { ok: false, why: 'the mail never reaches the jar' };
};

/**
 * Where a tap would deliver: for one throw, the spans of tap steps (multiples of `every`) after which the
 * mail ends in the jar. The page shows them; golf-check measures them.
 */
export type Spans = { plain: Outcome; spans: [number, number][] };
export const tapSpans = (h: Hole, from: Ball, every = 6): Spans => {
  const plainOut = fly(h, from, null, 0);
  const spans: [number, number][] = [];
  if (!h.tap) return { plain: plainOut, spans };
  let open = -1;
  let last = -1;
  for (let t = every; t < plainOut.steps; t += every) {
    if (fly(h, from, null, t).end === 'in') {
      if (open < 0) open = t;
      last = t;
    } else if (open >= 0) {
      spans.push([open, last]);
      open = -1;
    }
  }
  if (open >= 0) spans.push([open, last]);
  return { plain: plainOut, spans };
};

export type Found = { par: number; way: Stroke[]; tried: number; spots: Spot[] };
/** Where a search starts when it is not the tee: a resting place, and the stamps already taken. */
export type Lie = { at: Spot; got: number[] };
const POWERS = [0.12, 0.2, 0.3, 0.42, 0.55, 0.7, 0.85, 1];
const TAP_EVERY = 36; // the solver tries a tap every 0.15 s of a flight
/**
 * The fewest throws by search: breadth-first over resting places, trying a spread of angles and strengths,
 * each with no tap and with a tap at a spread of moments. Returns the number found and one way to do it.
 * With `from` it answers "can it still be done from here".
 */
export const solve = (h: Hole, maxDepth = 3, withStamps = false, from?: Lie, step = 5): Found | null => {
  const want = withStamps ? (h.stamps?.length ?? 0) : 0;
  const p = PLACES[h.place];
  if (!p) return null;
  const arm = armOf(p);
  type Node = { at: Spot; way: Stroke[]; got: number[]; spots: Spot[] };
  let frontier: Node[] = [{ at: from?.at ?? { x: h.start.x, y: h.start.y, hang: false }, way: [], got: from?.got ?? [], spots: [] }];
  const seen = new Set<string>();
  let tried = 0;
  for (let depth = 1; depth <= maxDepth; depth++) {
    const next: Node[] = [];
    for (const n of frontier) {
      const o = hand(n.at);
      for (let deg = 0; deg < 360; deg += step) for (const pw of POWERS) {
        const a = (deg * Math.PI) / 180;
        const vx = Math.cos(a) * arm * pw;
        const vy = -Math.sin(a) * arm * pw;
        const ball = { x: o.x, y: o.y, vx, vy };
        const first = fly(h, ball, null, 0);
        const last = h.tap ? first.steps : 0;
        for (let t = 0; t <= last; t += TAP_EVERY) {
          tried++;
          const out = t === 0 ? first : fly(h, ball, null, t);
          const s: Stroke = t > 0 && out.tapped ? { c: h.mail, vx, vy, tap: t } : { c: h.mail, vx, vy };
          const got = [...new Set([...n.got, ...out.got])].sort();
          if (out.end === 'in') {
            if (got.length >= want) return { par: depth, way: [...n.way, s], tried, spots: n.spots };
            continue;
          }
          if (out.end !== 'rest') continue;
          const key = `${Math.round(out.x * 2)},${Math.round(out.y * 2)},${out.hang ? 1 : 0}${want ? ',s' + got.join('') : ''}`;
          if (seen.has(key)) continue;
          seen.add(key);
          const at = { x: out.x, y: out.y, hang: out.hang };
          next.push({ at, way: [...n.way, s], got, spots: [...n.spots, at] });
        }
      }
    }
    frontier = next.slice(0, 120);
  }
  return null;
};
