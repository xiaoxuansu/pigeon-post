// Pigeon Post, the rescue game: everything that is remembered or shared goes through one small door,
// the Store. The page never touches localStorage, the calendar or the clipboard itself.
// Here is the LOCAL store: this browser only, guarded so the page works with no storage at all, and with
// no other people in it. Until a server exists, the day's board is filled with SAMPLE rounds
// (../../game/rescueSamples.ts): each one played by a scripted thumb under the rules, accepted by the
// referee, and marked `sample: true`; the page labels them on every row.
// The Reddit version is the same type with fetch calls inside: see docs/design/SERVER-RESCUE.md.
import { ORDER } from '../../game/rescue';
import type { WorldId } from '../../game/rescue';
import { DAY_MS, RULES, SAYS_MAX, START, dayOf, pack, rank, replay, unpack, worldOfDay } from '../../game/rescueRecord';
import type { DayRound, Replayed } from '../../game/rescueRecord';
import { THUMBS, playSample } from '../../game/rescueSamples';

export type Today = {
  /** days since START, from 0; shown as "day + 1" */
  day: number;
  world: WorldId;
  /** tomorrow's map, for the teaser */
  nextWorld: WorldId;
  /** when tomorrow's letters open, epoch ms */
  opensNext: number;
};
/** the best round of one day, as the referee scored it */
export type DayMark = { points: number; delivered: number; postmarks: number; gold: boolean };
/** the best on one map over all its days; `day` is the day its stamp was first earned (-1 = not yet) */
export type MapMark = DayMark & { day: number; rounds: number };
export type Profile = {
  /** days in a row on which the day's own letters were played to the end, counting today or ending yesterday */
  streak: number;
  longest: number;
  /** by day number: only rounds finished on their own day count here */
  days: Record<string, DayMark>;
  maps: Partial<Record<WorldId, MapMark>>;
};
export type Entry = { id: string; who: string; sample: boolean; mine: boolean; round: DayRound; t: Replayed };
export type Saved = { ok: boolean; why: string; newBest: boolean; firstStamp: boolean; profile: Profile };
export type Posted = 'posted' | 'copied' | 'failed';

export type Store = {
  /** 'local': this browser, sample players. 'reddit': the post's server, real ones. */
  kind: 'local' | 'reddit';
  today(): Promise<Today>;
  profile(): Promise<Profile>;
  /** A finished round. The store replays it with the referee before it believes it. */
  saveRound(round: DayRound): Promise<Saved>;
  /** The line written on the letter, for the player's round of that day. */
  writeLine(day: number, says: string): Promise<void>;
  /** Everyone's best round on a day's ten letters, best first: points, then perfects, then the earlier taps. */
  board(day: number): Promise<Entry[]>;
  /** The result as a comment under the day's post (here: onto the clipboard, to paste). */
  post(text: string): Promise<Posted>;
};

type Kept = { days: Record<string, DayMark>; maps: Partial<Record<WorldId, MapMark>>; rounds: Record<string, unknown>; lines: Record<string, string> };
const KEY = 'pigeon-post.rescue.store.v1';
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const isWorld = (s: string): s is WorldId => ORDER.some((id) => id === s);
const markOf = (v: unknown): DayMark | null => {
  if (!isRecord(v)) return null;
  const points = num(v.points);
  const delivered = num(v.delivered);
  const postmarks = num(v.postmarks);
  if (points === null || delivered === null || postmarks === null) return null;
  return { points, delivered, postmarks, gold: v.gold === true };
};

const read = (): Kept => {
  const kept: Kept = { days: {}, maps: {}, rounds: {}, lines: {} };
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    if (!isRecord(raw)) return kept;
    if (isRecord(raw.days)) for (const [k, v] of Object.entries(raw.days)) {
      const m = markOf(v);
      if (m) kept.days[k] = m;
    }
    if (isRecord(raw.maps)) for (const [k, v] of Object.entries(raw.maps)) {
      const m = markOf(v);
      const day = isRecord(v) ? num(v.day) : null;
      const rounds = isRecord(v) ? num(v.rounds) : null;
      if (m && isWorld(k)) kept.maps[k] = { ...m, day: day ?? -1, rounds: rounds ?? 1 };
    }
    if (isRecord(raw.rounds)) for (const [k, v] of Object.entries(raw.rounds)) if (Array.isArray(v)) kept.rounds[k] = v;
    if (isRecord(raw.lines)) for (const [k, v] of Object.entries(raw.lines)) if (typeof v === 'string') kept.lines[k] = v.slice(0, SAYS_MAX);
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
const better = (a: DayMark, b: DayMark | undefined): DayMark => ({
  points: Math.max(a.points, b?.points ?? 0),
  delivered: Math.max(a.delivered, b?.delivered ?? 0),
  postmarks: Math.max(a.postmarks, b?.postmarks ?? 0),
  gold: a.gold || (b?.gold ?? false),
});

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
  const dayNow = (): number => forceDay ?? dayOf(Date.now());
  const profileNow = (): Profile => ({ ...streakOf(kept.days, dayNow()), days: { ...kept.days }, maps: { ...kept.maps } });
  const mineOn = (day: number): { round: DayRound; t: Replayed } | null => {
    const round = unpack(kept.rounds[`${day}`]);
    if (!round || round.day !== day) return null;
    const t = replay(round);
    return t.legal ? { round: { ...round, says: kept.lines[`${day}`] ?? '' }, t } : null;
  };
  const samples = new Map<number, Entry[]>();
  const samplesOn = (day: number): Entry[] => {
    const had = samples.get(day);
    if (had) return had;
    const out: Entry[] = [];
    for (let k = 0; k < THUMBS.length; k++) {
      const s = playSample(day, k);
      if (s) out.push({ id: `sample:${day}:${s.who}`, who: s.who, sample: true, mine: false, round: s.round, t: s.t });
    }
    samples.set(day, out);
    return out;
  };
  return {
    kind: 'local',
    today: () => {
      const day = dayNow();
      const opensNext = forceDay === null ? START + (day + 1) * DAY_MS : (Math.floor(Date.now() / DAY_MS) + 1) * DAY_MS;
      return Promise.resolve({ day, world: worldOfDay(day), nextWorld: worldOfDay(day + 1), opensNext });
    },
    profile: () => Promise.resolve(profileNow()),
    saveRound: (round) => {
      const t = round.v === RULES ? replay(round) : null;
      if (!t || !t.legal) return Promise.resolve({ ok: false, why: t ? t.why : 'made under other rules', newBest: false, firstStamp: false, profile: profileNow() });
      if (round.day > dayNow()) return Promise.resolve({ ok: false, why: 'that day has not come yet', newBest: false, firstStamp: false, profile: profileNow() });
      const mark: DayMark = { points: t.score.points, delivered: t.score.delivered, postmarks: t.score.postmarks, gold: t.score.gold };
      const key = `${round.day}`;
      const old = mineOn(round.day);
      if (!old || rank(t, old.t) < 0) kept.rounds[key] = JSON.parse(pack({ ...round, says: '' }));
      const was = kept.maps[round.world];
      const newBest = mark.points > 0 && mark.points > (was?.points ?? 0);
      const firstStamp = mark.postmarks >= 1 && (was?.postmarks ?? 0) < 1;
      kept.maps[round.world] = { ...better(mark, was), day: (was?.day ?? -1) >= 0 ? (was?.day ?? -1) : mark.postmarks >= 1 ? round.day : -1, rounds: (was?.rounds ?? 0) + 1 };
      // only a round finished on its own day counts for the calendar and the streak
      if (round.day === dayNow()) kept.days[key] = better(mark, kept.days[key]);
      write();
      return Promise.resolve({ ok: true, why: '', newBest, firstStamp, profile: profileNow() });
    },
    writeLine: (day, says) => {
      kept.lines[`${day}`] = says.trim().slice(0, SAYS_MAX);
      write();
      return Promise.resolve();
    },
    board: (day) => {
      const all = samplesOn(day).slice();
      const mine = mineOn(day);
      if (mine) all.push({ id: 'me', who: 'You', sample: false, mine: true, round: mine.round, t: mine.t });
      // a player's own round goes above a sample with exactly the same result
      return Promise.resolve(all.sort((a, b) => rank(a.t, b.t) || Number(b.mine) - Number(a.mine)));
    },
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
