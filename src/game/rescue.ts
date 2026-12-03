// Prototype B of the owner's round-5 proposal: the pigeon throws by itself, and ONE tap
// rescues the letter in the air with the physics of the place (parachute, jet, bubble).
// A rack of pigeonholes fills up and shuts hole by hole. Rules only; no browser here.

export const STEP = 1 / 120;
export const VW = 360;
export const VH = 640;
export const GROUND = 520;

export type WorldId = 'earth' | 'moon' | 'sea';
/** how the mail is pushed about: drawn toward speed (ux, uy) at rate k, plus plain gravity g */
export type Mode = { k: number; ux: number; uy: number; g: number };
export type Launch = { vx: number; vy: number };
export type World = {
  id: WorldId;
  name: string;
  tapWord: string;
  how: string;
  before: Mode;
  after: Mode;
  /** what the tap does to the speed at that instant */
  kick: { vx: number; vy: number; keep: number };
  launches: Launch[];
};

export const WORLDS: Record<WorldId, World> = {
  earth: {
    id: 'earth', name: "CHANG'AN", tapWord: 'CHUTE!', how: 'TAP TO OPEN THE PARACHUTE',
    before: { k: 0, ux: 0, uy: 0, g: 700 },
    after: { k: 5, ux: 150, uy: 60, g: 0 },
    kick: { vx: 0, vy: 0, keep: 1 },
    launches: [{ vx: 110, vy: -650 }, { vx: 130, vy: -600 }, { vx: 90, vy: -650 }, { vx: 70, vy: -650 }],
  },
  moon: {
    id: 'moon', name: 'THE MOON', tapWord: 'JET!', how: 'TAP TO FIRE THE JET',
    before: { k: 0, ux: 0, uy: 0, g: 110 },
    after: { k: 0, ux: 0, uy: 0, g: 110 },
    kick: { vx: 26, vy: -130, keep: 1 },
    launches: [{ vx: 84, vy: -150 }, { vx: 92, vy: -120 }, { vx: 76, vy: -175 }, { vx: 100, vy: -95 }],
  },
  sea: {
    id: 'sea', name: 'THE LAGOON', tapWord: 'BUBBLE!', how: 'TAP TO BLOW THE BUBBLE',
    before: { k: 1.5, ux: 0, uy: 130, g: 0 },
    after: { k: 1.8, ux: 85, uy: -175, g: 0 },
    kick: { vx: 0, vy: 0, keep: 1 },
    launches: [{ vx: 300, vy: -260 }, { vx: 320, vy: -220 }, { vx: 260, vy: -340 }, { vx: 280, vy: -300 }],
  },
};
export const ORDER: WorldId[] = ['earth', 'sea', 'moon'];

/* ---------- the rack of pigeonholes ---------- */

export const RACK = { x: 296, top: 168, holes: 5, pitch: 46, gap: 6, w: 52 };
export const holeTop = (i: number): number => RACK.top + i * RACK.pitch + RACK.gap / 2;
export const holeMid = (i: number): number => holeTop(i) + (RACK.pitch - RACK.gap) / 2;
const rackBottom = RACK.top + RACK.holes * RACK.pitch;

export type Mail = { x: number; y: number; vx: number; vy: number; tapped: boolean; t: number; bounces: number };
export type End = { kind: 'in'; hole: number; perfect: boolean; lucky: boolean } | { kind: 'miss'; where: 'ground' | 'over' | 'away' };
export const START = { x: 62, y: 452 };

export const launchOf = (w: World, n: number): Mail => {
  const l = w.launches[n % w.launches.length] ?? { vx: 100, vy: -300 };
  return { x: START.x, y: START.y, vx: l.vx, vy: l.vy, tapped: false, t: 0, bounces: 0 };
};
export const tap = (w: World, m: Mail): void => {
  if (m.tapped) return;
  m.tapped = true;
  m.vx = m.vx * w.kick.keep + w.kick.vx;
  m.vy = m.vy * w.kick.keep + w.kick.vy;
};

/** One fixed step. `open[i]` says which pigeonholes still take mail. Returns how it ended, if it did. */
export const step = (w: World, m: Mail, open: boolean[]): End | null => {
  const mode = m.tapped ? w.after : w.before;
  m.vx += mode.k * (mode.ux - m.vx) * STEP;
  m.vy += (mode.g + mode.k * (mode.uy - m.vy)) * STEP;
  const px = m.x;
  m.x += m.vx * STEP;
  m.y += m.vy * STEP;
  m.t += STEP;
  if (px < RACK.x && m.x >= RACK.x && m.y >= RACK.top && m.y <= rackBottom) {
    const i = Math.min(RACK.holes - 1, Math.floor((m.y - RACK.top) / RACK.pitch));
    const inOpening = m.y >= holeTop(i) && m.y <= holeTop(i) + RACK.pitch - RACK.gap;
    if (inOpening && open[i]) return { kind: 'in', hole: i, perfect: Math.abs(m.y - holeMid(i)) < 7, lucky: m.bounces > 0 };
    // a shut door or a shelf edge: it knocks the mail back, and the place may yet carry it in elsewhere
    m.x = RACK.x - 1;
    m.vx = -Math.max(70, Math.abs(m.vx) * 0.5);
    m.vy *= 0.55;
    m.bounces++;
  }
  // under the rack stands its stone foot: nothing slips past below
  if (px < RACK.x && m.x >= RACK.x && m.y > rackBottom) {
    m.x = RACK.x - 1;
    m.vx = -Math.max(50, Math.abs(m.vx) * 0.4);
    m.bounces++;
  }
  if (m.y >= GROUND) return { kind: 'miss', where: 'ground' };
  if (m.x > VW + 30 || m.y < -260) return { kind: 'miss', where: 'over' };
  if (m.x < -30 || m.t > 9 || m.bounces > 4) return { kind: 'miss', where: 'away' };
  return null;
};

/** Flies one letter with the tap at a given time (seconds, or a negative number for none). */
export const flight = (w: World, n: number, tapAt: number, open: boolean[]): End => {
  const m = launchOf(w, n);
  for (let i = 0; i < 9 / STEP + 10; i++) {
    if (!m.tapped && tapAt >= 0 && m.t >= tapAt) tap(w, m);
    const e = step(w, m, open);
    if (e) return e;
  }
  return { kind: 'miss', where: 'away' };
};

/* ---------- a round ---------- */

export const LETTERS = 10;
export type Round = { world: WorldId; taps: number[] };
export type Score = { delivered: number; perfect: number; lucky: number; bestCombo: number; flushes: number; postmarks: 0 | 1 | 2 | 3; points: number };

/** The referee: replays a round from its tap steps (-1 = no tap) and scores it. */
export const judge = (r: Round): Score => {
  const w = WORLDS[r.world];
  let open = Array.from({ length: RACK.holes }, () => true);
  const s: Score = { delivered: 0, perfect: 0, lucky: 0, bestCombo: 0, flushes: 0, postmarks: 0, points: 0 };
  let combo = 0;
  for (let n = 0; n < LETTERS; n++) {
    const at = r.taps[n] ?? -1;
    const e = flight(w, n, at < 0 ? -1 : at * STEP, open);
    if (e.kind === 'in') {
      combo++;
      s.delivered++;
      if (e.perfect) s.perfect++;
      if (e.lucky) s.lucky++;
      s.points += 100 * combo + (e.perfect ? 150 : 0) + (e.lucky ? 100 : 0);
      open[e.hole] = false;
      if (open.every((o) => !o)) {
        open = open.map(() => true);
        s.flushes++;
        s.points += 500;
      }
    } else combo = 0;
    s.bestCombo = Math.max(s.bestCombo, combo);
  }
  s.postmarks = s.delivered >= LETTERS ? 3 : s.delivered >= 7 ? 2 : s.delivered >= 4 ? 1 : 0;
  return s;
};
