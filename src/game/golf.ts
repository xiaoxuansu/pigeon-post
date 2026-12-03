// Par Avion: the rules, with no browser in them. A hole is one tall screen in
// one place; every place has its own physics. The mail is thrown, lies where
// it lands, and is thrown again from there. Fewest throws wins.
// The page plays with this file, the solver finds par with it, and the server
// can re-run any record with it.

export const ENGINE = 4;
export const W = 22;
export const H = 40;
export const ARM = 40; // cells per second at full pull, unless the place says otherwise
/** How a pull becomes a throw: `full` art units of finger travel is the whole arm, and strength is (travel / full) ^ ease. */
export const PULL = { full: 140, ease: 1.3 };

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
    carriers: [{ id: 'bottle', name: 'Bottle', drag: 1, buoy: 1.45, bounce: 0.4 }, { id: 'stone', name: 'Stone', drag: 0.7, buoy: 0.45, bounce: 0.3 }],
    blurb: 'Water holds everything back. A corked bottle rises; a letter tied to a stone sinks. Currents carry both.',
  },
  moon: {
    id: 'moon', name: 'Mare Tranquillitatis, 2150', gravity: 9.3, drag: 0, lift: 0,
    carriers: [plain(1), { id: 'capsule', name: 'Capsule', drag: 1, buoy: 1, bounce: 3 }],
    blurb: 'One sixth the pull and no air at all. Nothing slows down, and the gentlest throw goes a long way.',
    arm: 16,
  },
};
export const armOf = (p: Place): number => p.arm ?? ARM;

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
  /** the question the hole asks when it opens: it must not give the answer away */
  ask: string;
  /** the first, small hint: where to look, not what to do */
  nudge: string;
  story: string;
  /** which of the place's carriers this hole offers; without it, all of them */
  offers?: string[];
  /** how many of each carrier the courier is given; without it, as many as needed */
  hand?: Record<string, number>;
  /** the fewest throws there are, as the solver found it (tools/golf-check.mjs proves it) */
  best: number;
  /** par: what a good thumb makes of it. Never below `best`; golf-check holds it against a noisy thumb */
  par: number;
  /** stamps: optional things to pick up on the way, by flying the mail through them */
  stamps?: { x: number; y: number }[];
};

// Tiles: '#' stone, 's' sand or dust (no bounce), 'i' ice (slides), 'c' hanging cloth (stops mail dead, and it drops),
// 'x' lost (water in air, a chasm), 'a' jar with its mouth up, 'v' jar hanging mouth down, '.' open.
const SURF: Record<string, { e: number; mu: number }> = { '#': { e: 0.32, mu: 0.9 }, s: { e: 0, mu: 3 }, i: { e: 0.15, mu: 0.03 }, c: { e: 0, mu: 3 } };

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
    rows: build([[0, 38, W, 2, '#'], [0, 22, 1, 16, '#'], [14, 20, 8, 18, '#'], [13, 21, 1, 16, 'c'], [12, 37, 1, 1, 'a']]),
    zones: [],
    start: { x: 6.5, y: 38 },
    offers: ['letter'],
    stamps: [{ x: 10.5, y: 28.5 }],
    twist: 'Do not aim at the jar. Aim past it: the silk banner stops a letter dead and it drops straight in.',
    ask: 'Pull back, let go. Feed the jar.',
    nudge: 'Pull further back, and let go. A throw that is too hard is caught by the banner behind the jar.',
    story: 'Chang\'an under the Tang was the largest city on Earth, a million people inside its walls. Its post stations stood a day\'s ride apart, and an urgent letter could cross the empire by relay in days.',
    best: 1, par: 1,
  },
  {
    id: 'tang-2', place: 'tang', name: 'Under the eave',
    rows: build([[0, 38, W, 2, '#'], [12, 13, 8, 15, '#'], [12, 30, 8, 8, '#'], [9, 30, 3, 1, '#'], [10, 5, 12, 1, '#'], [21, 6, 1, 32, '#'], [20, 37, 1, 1, 'a']]),
    zones: [{ x: 6, y: 9, w: 3, h: 29, fx: 0, fy: -33 }, { x: 4, y: 7, w: 11, h: 4, fx: 15, fy: 0 }],
    start: { x: 4.5, y: 38 },
    hand: { letter: 2, kite: 2 },
    stamps: [{ x: 19.5, y: 9.5 }],
    twist: 'No arm can throw over the tower. A kite given to the hot air over the brazier is carried up and blown onto the roof, and a letter dropped from there falls to the jar. Or throw a letter hard and steep onto the ledge, and then flat through the window.',
    ask: 'The jar is behind the tower. What goes up by itself?',
    nudge: 'Something is burning at the foot of the tower. Watch the air above it.',
    story: 'In 549 the besieged city of Jiankang is said to have sent a kite over the enemy lines to call for help. Paper kites carried messages in China long before they were toys.',
    best: 2, par: 2,
  },
  {
    id: 'sea-1', place: 'sea', name: 'The bell',
    rows: build([[0, 38, W, 2, 's'], [0, 0, W, 2, '#'], [9, 18, 13, 2, '#'], [9, 20, 1, 6, '#'], [16, 20, 1, 1, 'v'], [0, 30, 4, 8, '#']]),
    zones: [{ x: 4, y: 26, w: 18, h: 4, fx: -9, fy: 0 }],
    start: { x: 6.5, y: 38 },
    hand: { bottle: 2, stone: 2 },
    stamps: [{ x: 12.5, y: 24 }],
    twist: 'The jar hangs mouth down, so the way in is from below. A corked bottle falls upward, and a stone walks you along the floor to stand under it.',
    ask: 'The jar hangs mouth down. How do you get in from below?',
    nudge: 'Throw one of each and watch which way it falls.',
    story: 'Around 1500 Leonardo da Vinci, working for Venice, sketched a diving apparatus of leather and cane so that men might walk the lagoon floor. He kept the full design to himself, writing that men would use it for murder at the bottom of the sea.',
    best: 2, par: 2,
  },
  {
    id: 'moon-1', place: 'moon', name: 'The rille',
    rows: build([[0, 30, 7, 2, 's'], [0, 30, 1, 10, 's'], [1, 38, 6, 2, '#'], [1, 32, 1, 1, 'v'], [7, 39, 6, 1, 'x'], [13, 36, 9, 4, 's'], [21, 22, 1, 14, 's']]),
    zones: [],
    start: { x: 5, y: 30 },
    hand: { letter: 3, capsule: 2 },
    stamps: [{ x: 7.5, y: 35.5 }],
    twist: 'Dust swallows a throw and bare rock gives it back, but only to a capsule. From the far side, bounce a capsule off the cave floor up into the jar. Or throw anything into the cave and finish from under the jar.',
    ask: 'The jar hangs under your own ledge. Nothing floats on the Moon.',
    nudge: 'You cannot reach the cave from up here. Get across first, then look back: the cave floor is bare rock, not dust.',
    story: 'In 1971 Alan Shepard hit two golf balls on the Moon with a club head fixed to a sampling tool. He said the second went "miles and miles". Later measurements put it at about forty yards. With no air and one sixth the pull, even that was a one-handed swing in a stiff suit.',
    best: 2, par: 2,
  },
  {
    id: 'sea-2', place: 'sea', name: 'The wreck',
    rows: build([[0, 38, W, 2, 's'], [0, 0, W, 2, '#'], [0, 8, 8, 1, '#'], [0, 9, 1, 29, '#'], [8, 24, 11, 2, '#'], [6, 33, 2, 5, 's'], [18, 26, 1, 10, '#'], [20, 24, 2, 12, '#'], [14, 11, 8, 1, '#'], [19, 12, 1, 1, 'v'], [21, 12, 1, 12, '#'], [17, 12, 1, 9, '#']]),
    zones: [{ x: 9, y: 14, w: 8, h: 6, fx: -4, fy: 0 }, { x: 8, y: 26, w: 10, h: 12, fx: -8, fy: 0 }],
    start: { x: 2.5, y: 38 },
    hand: { bottle: 3, stone: 2 },
    stamps: [{ x: 11.5, y: 22 }],
    twist: 'Each thing does one job. A bottle takes you up, a stone takes you across, and a current pushes back whatever passes through it. There are two ways in: over the deck, or along the floor and up the chimney under the jar.',
    ask: 'Three bottles, two stones. The jar is up in the wreck.',
    nudge: 'You cannot reach the jar from here. Where can a bottle take you? Where can a stone?',
    story: 'Messages in bottles were once science. From 1846 the US Coast Survey threw bottles overboard to chart the Gulf Stream, each with a note asking the finder to write back with where it washed up.',
    best: 3, par: 3,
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
/** The carriers a hole offers, in the order of the place. */
export const offered = (h: Hole): Carrier[] => (PLACES[h.place]?.carriers ?? []).filter((c) => !h.offers || h.offers.includes(c.id));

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
export type Outcome = { end: 'in' | 'rest' | 'lost'; x: number; y: number; hang: boolean; steps: number; got: number[] };
export type Trail = { x: number; y: number }[];
export type Spot = { x: number; y: number; hang: boolean };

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
  const jars = mouths(h);
  let still = 0;
  for (let i = 0; i < 240 * 30; i++) {
    if (h.stamps && i % 4 === 0) h.stamps.forEach((s, n) => {
      if (!got.includes(n) && Math.hypot(s.x - b.x, s.y - b.y) < 0.9) got.push(n);
    });
    // the funnel: mail moving into a mouth, a little to either side of it, is in
    for (const m of jars) {
      if (Math.abs(b.x - m.x) >= CATCH) continue;
      if (m.up ? b.vy > 0 && b.y > m.y - REACH && b.y < m.y + 0.15 : b.vy < 0 && b.y < m.y + REACH && b.y > m.y - 0.15) return { end: 'in', x: b.x, y: b.y, hang: false, steps: i, got };
    }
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
    // gone: into a chasm, off a side, or out of the top with nothing to bring it back (anything that rises is gone at once)
    if (here === 'x' || b.x < -1 || b.x > W + 1 || b.y > H + 1 || b.y < (g < 0 ? -1 : -12)) return { end: 'lost', x: b.x, y: b.y, hang: false, steps: i, got };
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
  let at: Spot = { x: h.start.x, y: h.start.y, hang: false };
  let lost = 0;
  const used: Record<string, number> = {};
  const stamps = new Set<number>();
  for (let i = 0; i < r.strokes.length; i++) {
    const s = r.strokes[i];
    const carrier = offered(h).find((c) => c.id === s?.c);
    if (!s || !carrier) return { ok: false, why: 'a carrier this hole does not offer' };
    if (!Number.isFinite(s.vx) || !Number.isFinite(s.vy) || Math.hypot(s.vx, s.vy) > armOf(p) + 0.01) return { ok: false, why: 'thrown harder than an arm can throw' };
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

export type Found = { par: number; way: Stroke[]; tried: number; spots: Spot[] };
/** Where a search starts when it is not the tee: a resting place, what is left in the bag, the stamps already taken. */
export type Lie = { at: Spot; left: Record<string, number> | null; got: number[] };
const POWERS = [0.12, 0.2, 0.3, 0.42, 0.55, 0.7, 0.85, 1];
/**
 * The fewest throws by search: breadth-first over resting places, trying every carrier at a spread of
 * angles and strengths. Returns the number found and one way to do it. With `from` it answers
 * "can it still be done from here with what is left", which is how the page knows a dead end.
 */
export const solve = (h: Hole, maxDepth = 4, withStamps = false, from?: Lie, step = 5): Found | null => {
  const run = search(h, maxDepth, withStamps, from, step);
  for (;;) {
    const r = run.next();
    if (r.done) return r.value;
  }
};
/**
 * The same search, a slice at a time: it yields every `every` flights so a page can spread it over
 * frames and never hold one up. The value it returns at the end is what `solve` returns.
 */
export function* search(h: Hole, maxDepth = 4, withStamps = false, from?: Lie, step = 5, every = 40): Generator<number, Found | null, void> {
  const want = withStamps ? (h.stamps?.length ?? 0) : 0;
  const p = PLACES[h.place];
  if (!p) return null;
  const arm = armOf(p);
  const cs = offered(h);
  type Node = { at: Spot; way: Stroke[]; got: number[]; left: Record<string, number> | null; spots: Spot[] };
  const bag0 = from ? from.left : h.hand ? { ...h.hand } : null;
  let frontier: Node[] = [{ at: from?.at ?? { x: h.start.x, y: h.start.y, hang: false }, way: [], got: from?.got ?? [], left: bag0, spots: [] }];
  const seen = new Set<string>();
  let tried = 0;
  for (let depth = 1; depth <= maxDepth; depth++) {
    const next: Node[] = [];
    for (const n of frontier) {
      const o = hand(n.at);
      for (const c of cs) if (!n.left || (n.left[c.id] ?? 0) > 0) for (let deg = 0; deg < 360; deg += step) for (const pw of POWERS) {
        tried++;
        if (tried % every === 0) yield tried;
        const a = (deg * Math.PI) / 180;
        const s: Stroke = { c: c.id, vx: Math.cos(a) * arm * pw, vy: -Math.sin(a) * arm * pw };
        const out = fly(h, c, { x: o.x, y: o.y, vx: s.vx, vy: s.vy }, null);
        const got = [...new Set([...n.got, ...out.got])].sort();
        if (out.end === 'in') {
          if (got.length >= want) return { par: depth, way: [...n.way, s], tried, spots: n.spots };
          continue;
        }
        if (out.end !== 'rest') continue;
        const left = n.left ? { ...n.left, [c.id]: (n.left[c.id] ?? 0) - 1 } : null;
        const key = `${Math.round(out.x * 2)},${Math.round(out.y * 2)},${out.hang ? 1 : 0}${left ? ',' + cs.map((k) => left[k.id] ?? 0).join('') : ''}${want ? ',s' + got.join('') : ''}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const at = { x: out.x, y: out.y, hang: out.hang };
        next.push({ at, way: [...n.way, s], got, left, spots: [...n.spots, at] });
      }
    }
    frontier = next.slice(0, 400);
  }
  return null;
}
