// Par Avion: what can be read out of a finished round, with no browser in it.
// A round is only its throws and their taps; everything shown about it (where each throw came
// down, the result line, the place on the board) is worked out again here by
// flying it. The page and a server use the same file, so neither can be told a
// number the rules did not produce.
import { ENGINE, HOLES, HZ, PLACES, W, H, flyStroke, hand, mouths, strokeFault } from './golf';
import type { Hole, Round, Spot, Stroke } from './golf';

/** Where one throw of a round ended. A lost throw is marked at the edge it left by. */
export type Mark = { x: number; y: number; end: 'in' | 'rest' | 'lost'; c: string; hang: boolean; from: { x: number; y: number }; tapped: boolean };
export type Traced = {
  /** true when the round is legal: this engine, this hole, the mail the hole gives, no throw harder than the arm, no tap the hole does not have */
  legal: boolean;
  why: string;
  delivered: boolean;
  throws: number;
  lost: number;
  stamps: number;
  /** how many of the throws were tapped in flight */
  taps: number;
  /** how long the mail was in the air over the whole round, in steps of the rules (HZ a second): the tie-break on the board */
  steps: number;
  marks: Mark[];
};

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

/** Flies a round throw by throw. Unlike the referee it also describes a round that never reaches the jar: a round given up is still a round. */
export const retrace = (r: Round): Traced => {
  const none: Traced = { legal: false, why: '', delivered: false, throws: 0, lost: 0, stamps: 0, taps: 0, steps: 0, marks: [] };
  if (r.v !== ENGINE) return { ...none, why: 'made under other flight rules' };
  const h = HOLES.find((x) => x.id === r.hole);
  if (!h) return { ...none, why: 'no such hole' };
  if (r.strokes.length === 0 || r.strokes.length > 60) return { ...none, why: 'no throws, or far too many' };
  let at: Spot = { x: h.start.x, y: h.start.y, hang: false };
  const stamps = new Set<number>();
  const marks: Mark[] = [];
  let lost = 0;
  let taps = 0;
  let steps = 0;
  for (let i = 0; i < r.strokes.length; i++) {
    const s = r.strokes[i];
    const fault = strokeFault(h, s);
    if (!s || fault) return { ...none, why: fault };
    const from = hand(at);
    const out = flyStroke(h, at, s);
    if (s.tap !== undefined && !out.tapped) return { ...none, why: 'a tap recorded after the mail had landed' };
    out.got.forEach((n) => stamps.add(n));
    steps += out.steps;
    if (out.tapped) taps++;
    marks.push({ x: clamp(out.x, 0.3, W - 0.3), y: clamp(out.y, 0.3, H - 0.3), end: out.end, c: s.c, hang: out.hang, from, tapped: out.tapped });
    if (out.end === 'in') {
      if (i !== r.strokes.length - 1) return { ...none, why: 'throws recorded after it was already in' };
      return { legal: true, why: '', delivered: true, throws: r.strokes.length, lost, stamps: stamps.size, taps, steps, marks };
    }
    if (out.end === 'lost') lost++;
    else at = { x: out.x, y: out.y, hang: out.hang };
  }
  return { legal: true, why: 'the mail never reaches the jar', delivered: false, throws: r.strokes.length, lost, stamps: stamps.size, taps, steps, marks };
};

const jarOf = (h: Hole): { x: number; y: number } => mouths(h)[0] ?? { x: W / 2, y: H / 2 };

/**
 * A round as a row of squares, one per throw, that tells how it went without telling how to do it:
 * green went in, yellow came down nearer the jar than it was thrown from, orange came down further
 * away, black was lost. No carrier, no direction, no place: the route stays a secret.
 */
export const tiles = (r: Round, t: Traced = retrace(r)): string => {
  const h = HOLES.find((x) => x.id === r.hole);
  if (!h) return '';
  const jar = jarOf(h);
  return t.marks.map((m) => {
    if (m.end === 'in') return '🟩';
    if (m.end === 'lost') return '⬛';
    return Math.hypot(m.x - jar.x, m.y - jar.y) < Math.hypot(m.from.x - jar.x, m.from.y - jar.y) ? '🟨' : '🟧';
  }).join('');
};

/** One throw is an ace, whatever par is. */
export const scoreWord = (n: number, par: number): string => (n === 1 ? 'ace!' : n < par ? `${par - n} under par` : n === par ? 'par' : `${n - par} over par`);
/** Time in the air, to a hundredth of a second: the same number on every machine, because it is counted in steps of the rules. */
export const airTime = (steps: number): string => (steps / HZ).toFixed(2);

/** The result as a comment: a small picture of the round, the score, the stamp, the time in the air, and the line on the letter. Never the route. */
export const shareText = (r: Round, day: number, streak: number, t: Traced = retrace(r), aces = 0): string => {
  const h = HOLES.find((x) => x.id === r.hole);
  const p = h ? PLACES[h.place] : undefined;
  if (!h || !p) return '';
  const all = h.stamps?.length ?? 0;
  const bits: string[] = [];
  if (all) bits.push(t.stamps >= all ? '📮 stamp' : '▫️ no stamp');
  if (t.delivered) bits.push(`⏱ ${airTime(t.steps)}s in the air`);
  if (aces > 1) bits.push(`🎯 ${aces} aces in a row`);
  if (streak > 1) bits.push(`🔥 ${streak} days`);
  const score = t.delivered ? (t.throws === 1 ? `ACE${t.stamps >= all && all ? ' · PERFECT' : ''}` : `${t.throws} throws · par ${h.par}`) : `not delivered after ${t.throws}`;
  const says = r.says.trim();
  return [`Par Avion #${day + 1} · ${p.name} · ${h.name}`, `${tiles(r, t)}  ${score}`, bits.join(' · '), says ? `“${says}”` : ''].filter((s) => s).join('  \n'); // two spaces before each break: Reddit's markdown keeps the lines apart
};

/** How two finished rounds are ranked: delivered first, then fewer throws, then more stamps, then fewer lost, then less time in the air. */
export const rank = (a: Traced, b: Traced): number => Number(b.delivered) - Number(a.delivered) || a.throws - b.throws || b.stamps - a.stamps || a.lost - b.lost || a.steps - b.steps;

/** A round as a short string, and back. Throws are kept to a thousandth of a cell a second, which is finer than a finger; a tap is the whole number it is. */
export const pack = (r: Round): string => JSON.stringify([r.v, r.hole, r.strokes.map((s) => (s.tap === undefined ? [s.c, Math.round(s.vx * 1000) / 1000, Math.round(s.vy * 1000) / 1000] : [s.c, Math.round(s.vx * 1000) / 1000, Math.round(s.vy * 1000) / 1000, s.tap])), r.says]);
export const unpack = (raw: unknown): Round | null => {
  if (!Array.isArray(raw)) return null;
  const [v, hole, list, says]: unknown[] = raw;
  if (typeof v !== 'number' || typeof hole !== 'string' || !Array.isArray(list)) return null;
  const strokes: Stroke[] = [];
  for (const k of list) {
    if (!Array.isArray(k)) return null;
    const [c, vx, vy, tap]: unknown[] = k;
    if (typeof c !== 'string' || typeof vx !== 'number' || typeof vy !== 'number') return null;
    if (tap !== undefined && typeof tap !== 'number') return null;
    strokes.push(tap === undefined ? { c, vx, vy } : { c, vx, vy, tap });
  }
  return { v, hole, strokes, says: typeof says === 'string' ? says.slice(0, 60) : '' };
};
