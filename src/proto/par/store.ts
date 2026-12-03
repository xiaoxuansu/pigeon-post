// Par Avion: everything that is remembered or shared goes through one small
// door, the Store. The page never touches localStorage or a server itself.
// Here is the LOCAL store: this browser only, guarded so the page works with
// no storage at all, and with no other people in it. Until a server exists the
// board is filled with SAMPLE rounds (../../game/samples.ts), each flown by the
// rules and marked `sample: true`; the page labels them wherever they show.
// The Reddit version is the same type with fetch calls inside: see docs/design/SERVER.md.
import { HOLES } from '../../game/golf';
import type { Round } from '../../game/golf';
import { pack, rank, retrace, unpack } from '../../game/record';
import type { Mark, Traced } from '../../game/record';
import { SAMPLES } from '../../game/samples';

/** Day 1 of the route: midnight UTC. Day n plays hole (n - 1) mod the number of holes. */
export const START = Date.UTC(2026, 11, 1);
const DAY_MS = 86400000;

export type Today = {
  /** days since START, from 0 */
  day: number;
  hole: string;
  nextHole: string;
  /** when tomorrow's hole opens, epoch ms */
  opensNext: number;
};
export type HoleMark = { n: number; stamps: number; day: number };
export type DayMark = { n: number; stamps: number };
export type Profile = {
  /** days in a row on which the day's own hole was delivered, counting today or ending yesterday */
  streak: number;
  longest: number;
  days: Record<string, DayMark>;
  /** the best delivery on each hole, on its day or later from the archive */
  holes: Record<string, HoleMark>;
};
export type Entry = { id: string; who: string; sample: boolean; mine: boolean; round: Round; t: Traced };
export type Dot = Mark & { sample: boolean; mine: boolean };
export type Letter = { who: string; sample: boolean; mine: boolean; says: string };
export type Saved = { ok: boolean; why: string; newBest: boolean; profile: Profile };
export type Posted = 'posted' | 'copied' | 'failed';

export type Store = {
  /** 'local': this browser, sample players. 'reddit': the post's server, real ones. */
  kind: 'local' | 'reddit';
  today(): Promise<Today>;
  profile(): Promise<Profile>;
  /** A finished round, delivered or not. The store re-flies it before it believes it. */
  saveRound(day: number, round: Round): Promise<Saved>;
  /** The line written on the letter, for the player's round on this hole. */
  writeLine(hole: string, says: string): Promise<void>;
  /** Everyone's best round on a hole, best first. Only asked for after the player has finished it. */
  board(hole: string): Promise<Entry[]>;
  /** Where everyone's mail came down on a hole: every throw of every round. */
  spots(hole: string): Promise<Dot[]>;
  letters(hole: string): Promise<Letter[]>;
  /** The result as a comment under the day's post (here: onto the clipboard, to paste). */
  post(text: string): Promise<Posted>;
};

type Kept = { days: Record<string, DayMark>; holes: Record<string, HoleMark>; rounds: Record<string, unknown[]>; lines: Record<string, string> };
const KEY = 'par-avion.store.v1';
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

const read = (): Kept => {
  const kept: Kept = { days: {}, holes: {}, rounds: {}, lines: {} };
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    if (!isRecord(raw)) return kept;
    if (isRecord(raw.days)) for (const [k, v] of Object.entries(raw.days)) {
      const n = isRecord(v) ? num(v.n) : null;
      const s = isRecord(v) ? num(v.stamps) : null;
      if (n !== null && s !== null) kept.days[k] = { n, stamps: s };
    }
    if (isRecord(raw.holes)) for (const [k, v] of Object.entries(raw.holes)) {
      const n = isRecord(v) ? num(v.n) : null;
      const s = isRecord(v) ? num(v.stamps) : null;
      const d = isRecord(v) ? num(v.day) : null;
      if (n !== null && s !== null && d !== null) kept.holes[k] = { n, stamps: s, day: d };
    }
    if (isRecord(raw.rounds)) for (const [k, v] of Object.entries(raw.rounds)) if (Array.isArray(v)) kept.rounds[k] = v.slice(-8);
    if (isRecord(raw.lines)) for (const [k, v] of Object.entries(raw.lines)) if (typeof v === 'string') kept.lines[k] = v.slice(0, 60);
  } catch {
    // no storage here (or it is full of something else): nothing is remembered, and nothing breaks
  }
  return kept;
};

const streakOf = (days: Record<string, DayMark>, today: number): { streak: number; longest: number } => {
  let d = days[`${today}`] ? today : today - 1;
  let streak = 0;
  while (d >= 0 && days[`${d}`]) {
    streak++;
    d--;
  }
  let longest = 0;
  let run = 0;
  for (let i = 0; i <= today; i++) {
    run = days[`${i}`] ? run + 1 : 0;
    longest = Math.max(longest, run);
  }
  return { streak, longest };
};

/** The store of this browser. `forceDay` (from 0) pins the calendar for trying things out; without it the day comes from the clock. */
export const localStore = (forceDay: number | null): Store => {
  const kept = read();
  const write = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(kept));
    } catch {
      // see read
    }
  };
  const dayNow = (): number => forceDay ?? Math.max(0, Math.floor((Date.now() - START) / DAY_MS));
  const holeOf = (day: number): string => HOLES[day % HOLES.length]?.id ?? '';
  const profileNow = (): Profile => ({ ...streakOf(kept.days, dayNow()), days: { ...kept.days }, holes: { ...kept.holes } });
  const mineOn = (hole: string): { round: Round; t: Traced }[] => {
    const out: { round: Round; t: Traced }[] = [];
    for (const raw of kept.rounds[hole] ?? []) {
      const round = unpack(raw);
      if (!round || round.hole !== hole) continue;
      const t = retrace(round);
      if (t.legal) out.push({ round: { ...round, says: kept.lines[hole] ?? '' }, t });
    }
    return out;
  };
  const samplesOn = (hole: string): Entry[] => {
    const out: Entry[] = [];
    for (const s of SAMPLES) {
      if (s.round.hole !== hole) continue;
      const t = retrace(s.round);
      if (t.legal) out.push({ id: `sample:${hole}:${s.who}`, who: s.who, sample: true, mine: false, round: s.round, t });
    }
    return out;
  };
  const boardNow = (hole: string): Entry[] => {
    const mine = mineOn(hole).sort((a, b) => rank(a.t, b.t))[0];
    const all = samplesOn(hole);
    if (mine) all.push({ id: 'me', who: 'You', sample: false, mine: true, round: mine.round, t: mine.t });
    // a player's own round goes above a sample with the same score
    return all.sort((a, b) => rank(a.t, b.t) || Number(b.mine) - Number(a.mine));
  };
  return {
    kind: 'local',
    today: () => {
      const day = dayNow();
      const next = forceDay === null ? START + (day + 1) * DAY_MS : (Math.floor(Date.now() / DAY_MS) + 1) * DAY_MS;
      return Promise.resolve({ day, hole: holeOf(day), nextHole: holeOf(day + 1), opensNext: next });
    },
    profile: () => Promise.resolve(profileNow()),
    saveRound: (day, round) => {
      const t = retrace(round);
      if (!t.legal) return Promise.resolve({ ok: false, why: t.why, newBest: false, profile: profileNow() });
      const list = kept.rounds[round.hole] ?? [];
      list.push(JSON.parse(pack({ ...round, says: '' })));
      kept.rounds[round.hole] = list.slice(-8);
      let newBest = false;
      if (t.delivered) {
        const old = kept.holes[round.hole];
        newBest = !old || t.throws < old.n;
        kept.holes[round.hole] = { n: Math.min(t.throws, old?.n ?? 99), stamps: Math.max(t.stamps, old?.stamps ?? 0), day: old?.day ?? day };
        if (day === dayNow() && round.hole === holeOf(day)) {
          const was = kept.days[`${day}`];
          kept.days[`${day}`] = { n: Math.min(t.throws, was?.n ?? 99), stamps: Math.max(t.stamps, was?.stamps ?? 0) };
        }
      }
      write();
      return Promise.resolve({ ok: true, why: '', newBest, profile: profileNow() });
    },
    writeLine: (hole, says) => {
      kept.lines[hole] = says.trim().slice(0, 60);
      write();
      return Promise.resolve();
    },
    board: (hole) => Promise.resolve(boardNow(hole)),
    spots: (hole) => {
      const out: Dot[] = [];
      for (const e of samplesOn(hole)) for (const m of e.t.marks) out.push({ ...m, sample: true, mine: false });
      for (const e of mineOn(hole)) for (const m of e.t.marks) out.push({ ...m, sample: false, mine: true });
      return Promise.resolve(out);
    },
    letters: (hole) => Promise.resolve(boardNow(hole).filter((e) => e.round.says.trim()).map((e) => ({ who: e.who, sample: e.sample, mine: e.mine, says: e.round.says.trim() }))),
    post: async (text) => {
      try {
        await navigator.clipboard.writeText(text);
        return 'copied';
      } catch {
        return 'failed';
      }
    },
  };
};
