// Par Avion: the rules, with no browser in them. A hole is one tall screen in
// one place; every place has its own physics. The mail is thrown, lies where
// it lands, and is thrown again from there. Fewest throws wins.
// The page plays with this file, the solver finds par with it, and the server
// can re-run any record with it.

export const ENGINE = 2;
export const W = 22;
export const H = 40;
export const ARM = 40; // cells per second at full pull: a full throw crosses the screen

export type Carrier = {
  id: string;
  name: string;
  /** how hard the medium grips it (multiplies the place's drag) */
  drag: number;
  /** how much of its weight the medium carries: above 1 it rises */
  buoy: number;
  /** how lively it is off a surface (multiplies the surface's bounce) */
  bounce: number;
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
    carriers: [{ id: 'bottle', name: 'Bottle', drag: 1, buoy: 1.45, bounce: 0.4 }, { id: 'stone', name: 'Stone', drag: 0.7, buoy: 0.45, bounce: 0.3 }],
    blurb: 'Water holds everything back. A corked bottle rises; a letter tied to a stone sinks. Currents carry both.',
  },
  moon: {
    id: 'moon', name: 'Mare Tranquillitatis, 2150', gravity: 9.3, drag: 0, lift: 0,
    carriers: [plain(1), { id: 'capsule', name: 'Capsule', drag: 1, buoy: 1, bounce: 3 }],
    blurb: 'One sixth the pull and no air at all. Nothing slows down; the gentlest throw goes a long way.',
  },
};

export type Zone = { x: number; y: number; w: number; h: number; fx: number; fy: number };
export type Hole = {
  id: string;
  place: string;
  name: string;
  rows: string[];
  zones: Zone[];
  start: { x: number; y: number };
  /** the one thing here that goes against instinct: every hole must have one (shown as the hint) */
  twist: string;
  story: string;
  /** how many of each carrier the courier is given; without it, as many as needed */
  hand?: Record<string, number>;
  /** par as the solver found it (tools/golf-check.mjs proves it), so the page need not search */
  par?: number;
  /** stamps: optional things to pick up on the way, by flying the mail through them */
  stamps?: { x: number; y: number }[];
};

// Tiles: '#' stone, 's' sand or dust (no bounce), 'i' ice (slides), 'x' lost (water in air, a chasm),
// 'a' jar with its mouth up, 'v' jar hanging mouth down, '.' open.
const SURF: Record<string, { e: number; mu: number }> = { '#': { e: 0.32, mu: 0.9 }, s: { e: 0, mu: 3 }, i: { e: 0.15, mu: 0.03 } };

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
    id: 'tang-1', place: 'tang', name: 'The balcony',
    rows: build([[0, 38, W, 2, '#'], [10, 35, 5, 3, '#'], [12, 34, 1, 1, 'a']]),
    zones: [],
    start: { x: 4.5, y: 38 },
    twist: 'A full pull sails over the wall. The jar wants a soft, high lob.',
    story: 'Chang\'an under the Tang was the largest city on Earth, a million people inside its walls. Its post stations stood a day\'s ride apart, and an urgent letter could cross the empire by relay in days.',
  },
  {
    id: 'tang-2', place: 'tang', name: 'Under the eave',
    rows: build([[0, 38, W, 2, '#'], [14, 13, 7, 25, '#'], [12, 5, 10, 1, '#'], [17, 12, 1, 1, 'a']]),
    zones: [{ x: 6, y: 9, w: 3, h: 29, fx: 0, fy: -33 }, { x: 4, y: 7, w: 14, h: 4, fx: 15, fy: 0 }],
    start: { x: 3.5, y: 38 },
    twist: 'Do not aim at the jar. Give the kite to the hot air over the brazier and let the wind under the eave finish it.',
    story: 'In 549 the besieged city of Jiankang is said to have sent a kite over the enemy lines to call for help. Paper kites carried messages in China long before they were toys.',
  },
  {
    id: 'sea-1', place: 'sea', name: 'The bell',
    rows: build([[0, 38, W, 2, 's'], [9, 18, 13, 2, '#'], [9, 20, 1, 6, '#'], [16, 20, 1, 1, 'v'], [0, 30, 4, 8, '#']]),
    zones: [{ x: 4, y: 26, w: 18, h: 4, fx: -9, fy: 0 }],
    start: { x: 6.5, y: 38 },
    twist: 'The jar hangs mouth down, so the way in is from below: a corked bottle falls upward.',
    story: 'Around 1500 Leonardo da Vinci, working for Venice, sketched a diving apparatus of leather and cane so that men might walk the lagoon floor. He kept the full design to himself, writing that men would use it for murder at the bottom of the sea.',
  },
  {
    id: 'moon-1', place: 'moon', name: 'The rille',
    rows: build([[0, 36, 7, 4, 's'], [7, 39, 9, 1, 'x'], [16, 34, 6, 6, 's'], [19, 33, 1, 1, 'a'], [10, 0, 2, 22, '#']]),
    zones: [],
    start: { x: 3.5, y: 36 },
    twist: 'Nothing slows down up here. Throw far more gently than feels right, and mind the wall overhead.',
    story: 'In 1971 Alan Shepard hit two golf balls on the Moon with a club head fixed to a sampling tool. He said the second went "miles and miles"; later measurements put it at about forty yards. With no air and one sixth the pull, even that was a one-handed swing in a stiff suit.',
  },
  {
    id: 'sea-2', place: 'sea', name: 'The wreck',
    rows: build([[0, 38, W, 2, 's'], [0, 8, 8, 1, '#'], [8, 24, 14, 2, '#'], [14, 11, 8, 1, '#'], [19, 12, 1, 1, 'v'], [21, 12, 1, 12, '#'], [17, 12, 1, 9, '#']]),
    zones: [{ x: 9, y: 14, w: 8, h: 6, fx: -4, fy: 0 }],
    start: { x: 5.5, y: 38 },
    twist: 'Two bottles, two stones, and each does one job. A bottle takes you up; a stone takes you across; and the current moves whatever rises through it.',
    story: 'Messages in bottles were once science. From 1846 the US Coast Survey threw bottles overboard to chart the Gulf Stream, each with a note asking the finder to write back with where it washed up.',
    hand: { bottle: 2, stone: 2 },
    par: 3,
    stamps: [{ x: 13.5, y: 12.5 }],
  },
];

export const cell = (h: Hole, x: number, y: number): string => (x < 0 || x >= W || y < 0 ? '.' : y >= H ? '#' : (h.rows[y]?.[x] ?? '.'));
const hard = (c: string) => c === '#' || c === 's' || c === 'i';
export const flow = (h: Hole, x: number, y: number) => {
  let fx = 0;
  let fy = 0;
  for (const z of h.zones) if (x >= z.x && x < z.x + z.w && y >= z.y && y < z.y + z.h) {
    fx += z.fx;
    fy += z.fy;
  }
  return { x: fx, y: fy };
};

export type Ball = { x: number; y: number; vx: number; vy: number };
export type Outcome = { end: 'in' | 'rest' | 'lost'; x: number; y: number; hang: boolean; steps: number; got: number[] };
export type Trail = { x: number; y: number }[];

const DT = 1 / 240;
/**
 * Flies the mail until it goes in, comes to rest, or is lost. Deterministic.
 * `hang` is true when it came to rest pressed up under something (a bottle under a ledge).
 */
export const fly = (h: Hole, carrier: Carrier, from: Ball, trail: Trail | null): Outcome => {
  const p = PLACES[h.place];
  const got: number[] = [];
  if (!p) return { end: 'lost', x: from.x, y: from.y, hang: false, steps: 0, got };
  const b = { ...from };
  const k = p.drag * carrier.drag;
  const g = p.gravity * (1 - p.lift * carrier.buoy);
  let still = 0;
  for (let i = 0; i < 240 * 30; i++) {
    if (h.stamps && i % 4 === 0) h.stamps.forEach((s, n) => {
      if (!got.includes(n) && Math.hypot(s.x - b.x, s.y - b.y) < 0.9) got.push(n);
    });
    const f = flow(h, b.x, b.y);
    b.vx += k * (f.x - b.vx) * DT;
    b.vy += (g + k * (f.y - b.vy)) * DT;
    const prevY = b.y;
    // sideways
    const nx = b.x + b.vx * DT;
    const cxn = cell(h, Math.floor(nx), Math.floor(b.y));
    if (hard(cxn) || cxn === 'a' || cxn === 'v') b.vx = -b.vx * (SURF[cxn]?.e ?? 0.3) * carrier.bounce;
    else b.x = nx;
    // up and down
    const ny = b.y + b.vy * DT;
    const cy = Math.floor(ny);
    const c = cell(h, Math.floor(b.x), cy);
    if (c === 'a' && b.vy > 0 && prevY < cy + 0.35) return { end: 'in', x: b.x, y: ny, hang: false, steps: i, got };
    if (c === 'v' && b.vy < 0 && prevY > cy + 0.65) return { end: 'in', x: b.x, y: ny, hang: false, steps: i, got };
    if (hard(c) || c === 'a' || c === 'v') {
      const s = SURF[c] ?? { e: 0.3, mu: 0.9 };
      const into = Math.abs(b.vy);
      const e = Math.min(0.9, s.e * carrier.bounce);
      const pressing = g * Math.sign(b.vy) > 0; // weight (or lift) holds it against this surface
      if (into * e > 1.6) {
        b.vy = -b.vy * e;
        b.vx *= 1 - Math.min(0.9, s.mu * 0.35);
      } else {
        b.vy = 0;
        if (pressing) {
          const slow = s.mu * Math.abs(g) * DT;
          b.vx = Math.abs(b.vx) <= slow ? 0 : b.vx - Math.sign(b.vx) * slow;
          if (Math.abs(b.vx) < 0.05 && Math.hypot(f.x, f.y) * k < Math.abs(g) * s.mu) still++;
          else still = 0;
          if (still > 24) return { end: 'rest', x: b.x, y: b.y, hang: g < 0, steps: i, got };
        }
      }
    } else {
      b.y = ny;
      still = 0;
    }
    if (trail && i % 6 === 0) trail.push({ x: b.x, y: b.y });
    const here = cell(h, Math.floor(b.x), Math.floor(b.y));
    if (here === 'x' || b.x < -1 || b.x > W + 1 || b.y > H + 1 || b.y < -12) return { end: 'lost', x: b.x, y: b.y, hang: false, steps: i, got };
  }
  return { end: 'lost', x: b.x, y: b.y, hang: false, steps: 240 * 30, got };
};

/** Where the hand is when the courier stands (or hangs) at a resting place. */
export const hand = (at: { x: number; y: number; hang: boolean }): { x: number; y: number } => ({ x: at.x, y: at.hang ? at.y + 0.6 : at.y - 1.2 });

export type Stroke = { c: string; vx: number; vy: number };
export type Round = { v: number; hole: string; strokes: Stroke[]; says: string };
export type Verdict = { ok: true; throws: number; lost: number; stamps: number } | { ok: false; why: string };

/** The referee: replays a round stroke by stroke and says whether it really ends in the jar. */
export const judge = (r: Round): Verdict => {
  if (r.v !== ENGINE) return { ok: false, why: 'made under other flight rules' };
  const h = HOLES.find((x) => x.id === r.hole);
  const p = h ? PLACES[h.place] : undefined;
  if (!h || !p) return { ok: false, why: 'no such hole' };
  if (r.strokes.length === 0 || r.strokes.length > 60) return { ok: false, why: 'no throws, or far too many' };
  let at = { x: h.start.x, y: h.start.y, hang: false };
  let lost = 0;
  const used: Record<string, number> = {};
  const stamps = new Set<number>();
  for (let i = 0; i < r.strokes.length; i++) {
    const s = r.strokes[i];
    const carrier = p.carriers.find((c) => c.id === s?.c);
    if (!s || !carrier) return { ok: false, why: 'a carrier this place does not have' };
    if (!Number.isFinite(s.vx) || !Number.isFinite(s.vy) || Math.hypot(s.vx, s.vy) > ARM + 0.01) return { ok: false, why: 'thrown harder than an arm can throw' };
    used[carrier.id] = (used[carrier.id] ?? 0) + 1;
    if (h.hand && (used[carrier.id] ?? 0) > (h.hand[carrier.id] ?? 0)) return { ok: false, why: 'more mail than the courier was given' };
    const from = hand(at);
    const out = fly(h, carrier, { x: from.x, y: from.y, vx: s.vx, vy: s.vy }, null);
    out.got.forEach((n) => stamps.add(n));
    if (out.end === 'in') return i === r.strokes.length - 1 ? { ok: true, throws: r.strokes.length, lost, stamps: stamps.size } : { ok: false, why: 'throws recorded after it was already in' };
    if (out.end === 'lost') lost++;
    else at = { x: out.x, y: out.y, hang: out.hang };
  }
  return { ok: false, why: 'the mail never reaches the jar' };
};

/**
 * Par by search: breadth-first over resting places, trying every carrier at a spread of
 * angles and strengths. Returns the fewest throws found and one way to do it.
 */
export const solve = (h: Hole, maxDepth = 4, withStamps = false): { par: number; way: Stroke[]; tried: number } | null => {
  const want = withStamps ? (h.stamps?.length ?? 0) : 0;
  const p = PLACES[h.place];
  if (!p) return null;
  type Node = { at: { x: number; y: number; hang: boolean }; way: Stroke[]; got: number[] };
  const spent = (way: Stroke[], id: string) => way.filter((s) => s.c === id).length;
  let frontier: Node[] = [{ at: { x: h.start.x, y: h.start.y, hang: false }, way: [], got: [] }];
  const seen = new Set<string>();
  let tried = 0;
  for (let depth = 1; depth <= maxDepth; depth++) {
    const next: Node[] = [];
    for (const n of frontier) {
      const from = hand(n.at);
      for (const c of p.carriers) if (!h.hand || spent(n.way, c.id) < (h.hand[c.id] ?? 0)) for (let deg = 0; deg < 360; deg += 5) for (const pw of [0.12, 0.2, 0.3, 0.42, 0.55, 0.7, 0.85, 1]) {
        tried++;
        const a = (deg * Math.PI) / 180;
        const s: Stroke = { c: c.id, vx: Math.cos(a) * ARM * pw, vy: -Math.sin(a) * ARM * pw };
        const out = fly(h, c, { x: from.x, y: from.y, vx: s.vx, vy: s.vy }, null);
        const got = [...new Set([...n.got, ...out.got])].sort();
        if (out.end === 'in') {
          if (got.length >= want) return { par: depth, way: [...n.way, s], tried };
          continue;
        }
        if (out.end !== 'rest') continue;
        const key = `${Math.round(out.x * 2)},${Math.round(out.y * 2)},${out.hang ? 1 : 0}${h.hand ? ',' + p.carriers.map((k) => spent(n.way, k.id) + (k.id === c.id ? 1 : 0)).join('') : ''}${want ? ',s' + got.join('') : ''}`;
        if (seen.has(key)) continue;
        seen.add(key);
        next.push({ at: { x: out.x, y: out.y, hang: out.hang }, way: [...n.way, s], got });
      }
    }
    frontier = next.slice(0, 400);
  }
  return null;
};
