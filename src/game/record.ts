// Par Avion: what can be read out of a finished round, with no browser in it.
// A round is only its throws; everything shown about it (where each throw came
// down, the result line, the place on the board) is worked out again here by
// flying it. The page and a server use the same file, so neither can be told a
// number the rules did not produce.
import { ENGINE, HOLES, PLACES, W, H, armOf, fly, hand, mouths, offered } from './golf';
import type { Hole, Round, Spot, Stroke } from './golf';

/** Where one throw of a round ended. A lost throw is marked at the edge it left by. */
export type Mark = { x: number; y: number; end: 'in' | 'rest' | 'lost'; c: string; hang: boolean; from: { x: number; y: number } };
export type Traced = {
  /** true when the round is legal: this engine, this hole, carriers the hole gives, no throw harder than the arm, no more mail than the bag held */
  legal: boolean;
  why: string;
  delivered: boolean;
  throws: number;
  lost: number;
  stamps: number;
  /** what is still in the bag at the end, when the hole rations it */
  left: Record<string, number> | null;
  marks: Mark[];
};

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

/** Flies a round throw by throw. Unlike the referee it also describes a round that never reaches the jar: a real loss is still a real round. */
export const retrace = (r: Round): Traced => {
  const none: Traced = { legal: false, why: '', delivered: false, throws: 0, lost: 0, stamps: 0, left: null, marks: [] };
  if (r.v !== ENGINE) return { ...none, why: 'made under other flight rules' };
  const h = HOLES.find((x) => x.id === r.hole);
  const p = h ? PLACES[h.place] : undefined;
  if (!h || !p) return { ...none, why: 'no such hole' };
  if (r.strokes.length === 0 || r.strokes.length > 60) return { ...none, why: 'no throws, or far too many' };
  let at: Spot = { x: h.start.x, y: h.start.y, hang: false };
  const left = h.hand ? { ...h.hand } : null;
  const stamps = new Set<number>();
  const marks: Mark[] = [];
  let lost = 0;
  for (let i = 0; i < r.strokes.length; i++) {
    const s = r.strokes[i];
    const carrier = offered(h).find((c) => c.id === s?.c);
    if (!s || !carrier) return { ...none, why: 'a carrier this hole does not offer' };
    if (!Number.isFinite(s.vx) || !Number.isFinite(s.vy) || Math.hypot(s.vx, s.vy) > armOf(p) + 0.01) return { ...none, why: 'thrown harder than an arm can throw' };
    if (left) {
      if ((left[carrier.id] ?? 0) < 1) return { ...none, why: 'more mail than the courier was given' };
      left[carrier.id] = (left[carrier.id] ?? 0) - 1;
    }
    const from = hand(at);
    const out = fly(h, carrier, { x: from.x, y: from.y, vx: s.vx, vy: s.vy }, null);
    out.got.forEach((n) => stamps.add(n));
    marks.push({ x: clamp(out.x, 0.3, W - 0.3), y: clamp(out.y, 0.3, H - 0.3), end: out.end, c: carrier.id, hang: out.hang, from });
    if (out.end === 'in') {
      if (i !== r.strokes.length - 1) return { ...none, why: 'throws recorded after it was already in' };
      return { legal: true, why: '', delivered: true, throws: r.strokes.length, lost, stamps: stamps.size, left, marks };
    }
    if (out.end === 'lost') lost++;
    else at = { x: out.x, y: out.y, hang: out.hang };
  }
  return { legal: true, why: 'the mail never reaches the jar', delivered: false, throws: r.strokes.length, lost, stamps: stamps.size, left, marks };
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

export const scoreWord = (n: number, par: number): string => (n === 1 ? 'in one!' : n < par ? `${par - n} under par` : n === par ? 'par' : `${n - par} over par`);

/** The result as a comment: a small picture of the round, the score, the stamp, what came home in the bag, and the line on the letter. Never the route. */
export const shareText = (r: Round, day: number, streak: number, t: Traced = retrace(r)): string => {
  const h = HOLES.find((x) => x.id === r.hole);
  const p = h ? PLACES[h.place] : undefined;
  if (!h || !p) return '';
  const all = h.stamps?.length ?? 0;
  const spare = t.left ? Object.values(t.left).reduce((n, v) => n + v, 0) : -1;
  const bits: string[] = [];
  if (all) bits.push(t.stamps >= all ? '📮 stamp' : '▫️ no stamp');
  if (spare >= 0) bits.push(spare > 0 ? `🎒 ${spare} left` : '🎒 empty');
  if (streak > 1) bits.push(`🔥 ${streak} days`);
  const score = t.delivered ? `${t.throws} throw${t.throws === 1 ? '' : 's'} · par ${h.par}${t.throws <= h.par && t.stamps >= all ? ' · PERFECT' : ''}` : `not delivered after ${t.throws}`;
  const says = r.says.trim();
  return [`Par Avion #${day + 1} · ${p.name} · ${h.name}`, `${tiles(r, t)}  ${score}`, bits.join(' · '), says ? `“${says}”` : ''].filter((s) => s).join('  \n'); // two spaces before each break: Reddit's markdown keeps the lines apart
};

/** How two finished rounds are ranked: delivered first, then fewer throws, then more stamps, then fewer lost. */
export const rank = (a: Traced, b: Traced): number => Number(b.delivered) - Number(a.delivered) || a.throws - b.throws || b.stamps - a.stamps || a.lost - b.lost;

/** A round as a short string, and back. Throws are kept to a thousandth of a cell a second, which is finer than a finger. */
export const pack = (r: Round): string => JSON.stringify([r.v, r.hole, r.strokes.map((s) => [s.c, Math.round(s.vx * 1000) / 1000, Math.round(s.vy * 1000) / 1000]), r.says]);
export const unpack = (raw: unknown): Round | null => {
  if (!Array.isArray(raw)) return null;
  const [v, hole, list, says]: unknown[] = raw;
  if (typeof v !== 'number' || typeof hole !== 'string' || !Array.isArray(list)) return null;
  const strokes: Stroke[] = [];
  for (const k of list) {
    if (!Array.isArray(k)) return null;
    const [c, vx, vy]: unknown[] = k;
    if (typeof c !== 'string' || typeof vx !== 'number' || typeof vy !== 'number') return null;
    strokes.push({ c, vx, vy });
  }
  return { v, hole, strokes, says: typeof says === 'string' ? says.slice(0, 60) : '' };
};
