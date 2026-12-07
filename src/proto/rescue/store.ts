// Pigeon Post, the rescue game: everything that is remembered or shared goes through one small door,
// the Store. The page never touches localStorage, the calendar or the clipboard itself.
// Two stores, one type.
// The LOCAL store: this browser only, guarded so the page works with no storage at all, and with no other
// people in it. Its board is filled with SAMPLE rounds (../../game/rescueSamples.ts): each one played by a
// scripted thumb under the rules, accepted by the referee, and marked `sample: true`; the page labels them.
// The REDDIT store: the same calls as fetches to this app's own server (src/server/routes/pp.ts), where the
// referee replays every round and the board is real people. It is chosen by `serveFromReddit()` (the Reddit
// client calls it before the page loads); if the server does not answer, it steps back to the local store,
// so the page still plays. See docs/design/SERVER-RESCUE.md.
import { LETTERS, WORLDS } from '../../game/rescue';
import type { WorldId } from '../../game/rescue';
import { DAY_MS, RULES, SAYS_MAX, START, dayOf, pack, rank, replay, seedOf, unpack, worldOfDay } from '../../game/rescueRecord';
import type { DayRound, Replayed } from '../../game/rescueRecord';
import { THUMBS, playSample } from '../../game/rescueSamples';
import { FLOCK_NAMES, LADDER_NOW, LEVEL_MOST, LOST_MAPS, LOST_MOST, LOST_OFFICE, LOST_TRIES, NO_LOST, crossedBy, levelGoal, lostOf, lostThrow, officeOf, questionOf, saveFlight } from '../../game/rescueCommunity';
import type { LostOffer, LostWire, Milestone, Office, Question, RescueWire, Stranger } from '../../game/rescueCommunity';

export type { LostOffer, LostWire, Office, Question, RescueWire, Stranger } from '../../game/rescueCommunity';
/**
 * the post office after a round: `gained` is what this round added to the day's letters (0 for practice that was not a
 * new best), `crossed` the community levels (1 to 5) that this very addition crossed, as the server's counter decided it
 */
export type OfficeAfter = Office & { gained: number; crossed: number[] };
/** the week so far (Monday to Sunday, UTC): the same guarded letters as the day's post office, and the people who brought them */
export type Week = { letters: number; couriers: number };

export type Today = {
  /** days since START, from 0; shown as "day + 1" */
  day: number;
  world: WorldId;
  /** tomorrow's map, for the teaser */
  nextWorld: WorldId;
  /** when tomorrow's letters open, epoch ms */
  opensNext: number;
  /** on Reddit: the player's user name ('' when signed out). Not set by the local store. */
  name?: string;
  /** on Reddit: the day of the post the page was opened in, when that is an earlier day than `day` (an archive post) */
  postDay?: number;
  /** on Reddit: the page is in THE EVERGREEN POST, the one post that always plays today */
  evergreen?: boolean;
  /** on Reddit: what everyone has done on `day` so far, for showing other people on the cover */
  crowd?: Presence;
  /** on Reddit: the best line written on a letter yesterday, with its writer, or null */
  yesterday?: TopLine | null;
  /** the Global Post Office of `day` (see officeLines in ../../game/rescueCommunity). `office.real` is false in the local store. */
  office?: Office;
  /** on Reddit, in an archive post: the post office of the post's own day as it ended (else not set) */
  postOffice?: Office;
  /** the day's postcard question: `prompt` stands in the empty line on the letter, `ask` is the pinned comment */
  question?: Question;
  /** on Reddit: this week's letters and couriers so far */
  week?: Week;
  /** the Lost Letter Office as the visit opens: letters saved, strangers' postmarks, one letter to save. Not set: the office is off. */
  lost?: LostWire;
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
export type Saved = {
  ok: boolean;
  why: string;
  newBest: boolean;
  firstStamp: boolean;
  profile: Profile;
  /** the day's post office after this round, and what the round added to it; not set when the round was not kept */
  office?: OfficeAfter;
  /** the Lost Letter Office, after a round of today: one letter of somebody else's to save, or null (not set: the office is off) */
  offer?: LostOffer | null;
};
export type Posted = 'posted' | 'copied' | 'failed';
/**
 * Other people on a day's ten letters. `real` is false in the local store (nobody else is there).
 * `players` have a row on the board; `rounds` and `letters` count every round played and every letter
 * delivered, practice included; `rank` is the caller's place on the board (0 = no row yet);
 * `firstIn[n]` is how many players delivered letter n in their FIRST round of the day, out of `firsts`.
 */
export type Presence = { real: boolean; players: number; rounds: number; letters: number; rank: number; firsts: number; firstIn: number[] };
export type TopLine = { who: string; says: string; points: number };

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
  /** The result as text onto the clipboard, to paste. It never posts anything. */
  post(text: string): Promise<Posted>;
  /** How many people have played a day, how many letters they delivered, and the caller's place. */
  presence(day: number): Promise<Presence>;
  /**
   * The player's best round of that day as a comment under the day's post, IN THE PLAYER'S OWN NAME. Only ever
   * call it from a button that says so. The server writes the text itself; once a day. Local store: 'failed'.
   */
  comment(day: number): Promise<Posted>;
  /**
   * On Reddit only, and only from its own key in the album: asks the server to set the player's user flair in this
   * subreddit from their best stamp. Answers the flair's text, or '' when it was not set (the game says nothing then).
   */
  wear?: () => Promise<string>;
  /** THE LOST LETTER OFFICE (not set: there is none here). The office as it stands for the player right now. */
  lost?: () => Promise<LostWire>;
  /** one try at a lost letter: the ticket and the tap step. The store flies it once from the filed state before it believes it. */
  rescue?: (id: string, tap: number) => Promise<RescueWire>;
  /** the player has been shown the new postmarks strangers left on their letters */
  sawStrangers?: () => Promise<void>;
  /** On Reddit only: reports the line on that player's letter of a day to the moderators. True when the report was taken. */
  report?: (day: number, who: string) => Promise<boolean>;
  /**
   * ONLY THE SCRIPTED SAMPLE DAY of the standalone test build (not set anywhere else): sets how far the sample
   * couriers have brought the day (community level 0 to 5) and answers the level now set. With no number it only asks.
   */
  sampleLevel?: (k?: number) => number;
};

/* ---------- what the server sends (src/server/core/pp.ts answers with these, the Reddit store reads them) ---------- */

export type TodayWire = {
  day: number;
  world: WorldId;
  nextWorld: WorldId;
  opensNext: number;
  seed: number;
  /** the day of the post the page is in, or -1 when the post is not one of the daily posts */
  postDay: number;
  /** true in THE EVERGREEN POST: the one post that stores no day and always plays today */
  evergreen: boolean;
  name: string;
  signedIn: boolean;
  profile: Profile;
  crowd: Presence;
  yesterday: TopLine | null;
  /** the post office of `day` */
  office: Office;
  /** the post office of the post's own day when the page is in an archive post, else null */
  postOffice: Office | null;
  question: Question;
  week: Week;
  /** the Lost Letter Office for the caller; not sent while it is switched off or nobody is signed in */
  lost?: LostWire;
};
/** One row of a day's board. Taps are never sent for anybody but the caller: a board cannot be copied. */
export type RowWire = { id: string; who: string; mine: boolean; says: string; taps: number[]; t: Replayed };
export type BoardWire = { day: number; world: WorldId; rows: RowWire[]; crowd: Presence };
export type RoundWire = Saved & {
  /** true when this round became the player's row on the day's board (their first, or better than the one there) */
  counted: boolean;
  crowd: Presence;
  // `office` (from Saved) is set on every round that was kept; `offer` on a round of today while the Lost Letter Office is on
};
export type LineWire = { ok: boolean; why: string; says: string };
export type CommentWire = { state: 'posted' | 'already' | 'failed'; why: string };
/** the answer to POST /flair: `text` is the flair that was set ('' when it was not) */
export type FlairWire = { ok: boolean; why: string; text: string };

/** the scripted office of this browser: tickets saved, tries used on each, postmarks already shown */
type KeptOffice = { saved: string[]; tries: Record<string, number>; seen: string[] };
type Kept = { days: Record<string, DayMark>; maps: Partial<Record<WorldId, MapMark>>; rounds: Record<string, unknown>; lines: Record<string, string>; office: KeptOffice };
const KEY = 'pigeon-post.rescue.store.v1';
export const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
/** any map the rules know, whether or not it has a day in the rotation (so a map can join or leave the calendar and keep its marks) */
export const isWorld = (s: string): s is WorldId => Object.hasOwn(WORLDS, s);
export const markOf = (v: unknown): DayMark | null => {
  if (!isRecord(v)) return null;
  const points = num(v.points);
  const delivered = num(v.delivered);
  const postmarks = num(v.postmarks);
  if (points === null || delivered === null || postmarks === null) return null;
  return { points, delivered, postmarks, gold: v.gold === true };
};

const read = (): Kept => {
  const kept: Kept = { days: {}, maps: {}, rounds: {}, lines: {}, office: { saved: [], tries: {}, seen: [] } };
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
    if (isRecord(raw.office)) {
      const o = raw.office;
      if (Array.isArray(o.saved)) for (const v of o.saved) if (typeof v === 'string') kept.office.saved.push(v);
      if (Array.isArray(o.seen)) for (const v of o.seen) if (typeof v === 'string') kept.office.seen.push(v);
      if (isRecord(o.tries)) for (const [k, v] of Object.entries(o.tries)) if (typeof v === 'number') kept.office.tries[k] = v;
    }
  } catch {
    // no storage here (or it is full of something else): nothing is remembered, and nothing breaks
  }
  return kept;
};

export const streakOf = (days: Record<string, DayMark>, today: number): { streak: number; longest: number } => {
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
export const better = (a: DayMark, b: DayMark | undefined): DayMark => ({
  points: Math.max(a.points, b?.points ?? 0),
  delivered: Math.max(a.delivered, b?.delivered ?? 0),
  postmarks: Math.max(a.postmarks, b?.postmarks ?? 0),
  gold: a.gold || (b?.gold ?? false),
});

const toClipboard = async (text: string): Promise<Posted> => {
  try {
    await navigator.clipboard.writeText(text);
    return 'copied';
  } catch {
    return 'failed';
  }
};

/**
 * The store of this browser. `forceDay` (from 0) pins the calendar for trying things out; without it the day comes from the clock.
 * `sampleOffice`: a small SCRIPTED Lost Letter Office, so the rescue can be played with nobody else here. Its lost
 * letters are the sample players' own (flown under the rules, like their rounds), every one is marked `sample: true`,
 * and the page asks for it only in the standalone test build.
 * `sampleDay`: a SCRIPTED DAY OF THE LIVING POSTCARD, for the standalone test build only (there is no server and
 * nobody else in it). The sample players are the day's other couriers, in a fixed order of arrival, with the letters
 * their own scripted rounds delivered; `sampleLevel` says how far they have brought the day. The page marks all of
 * it SAMPLE. Without it the post office of this browser holds the player's own best of the day and nothing else.
 */
const browserStore = (forceDay: number | null, sampleOffice = false, sampleDay = false): Store => {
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
  /** the scripted day: the community level the sample couriers have brought it to (see `sampleDay`) */
  let sampleAt = 2;
  /** the sample couriers of a day in their order of arrival (the wildest thumb first), with what each delivered */
  const arrivals = (day: number): { who: string; delivered: number }[] =>
    day < 0 ? [] : samplesOn(day).map((e) => ({ who: e.who, delivered: e.t.score.delivered })).reverse();
  /** the sample couriers' part of the day at level `k`: their letters cut at that level's goal, who had arrived by then, and who crossed each level */
  const sampleOthers = (day: number, k: number): { letters: number; couriers: number; chronicle: Milestone[] } => {
    const all = arrivals(day);
    const letters = all.length ? levelGoal(Math.max(0, Math.min(LEVEL_MOST, k))) : 0;
    const chronicle: Milestone[] = [];
    let sum = 0;
    let couriers = 0;
    for (let i = 0; i < all.length && sum < letters; i++) {
      const a = all[i];
      if (!a) break;
      const add = i === all.length - 1 ? letters - sum : Math.min(letters - sum, a.delivered);
      couriers = i + 1;
      for (const level of crossedBy(sum + add, add, LADDER_NOW)) chronicle.push({ level, who: a.who, couriers, you: false });
      sum += add;
    }
    return { letters: sum, couriers, chronicle };
  };
  // nobody else is in this browser: the post office holds the player's own best of the day, and says so (`real: false`).
  // (The scripted sample day adds the sample couriers under it: the player's letters land on top of theirs.)
  const officeNow = (): Office => {
    const day = dayNow();
    const mine = kept.days[`${day}`];
    const before = kept.days[`${day - 1}`];
    const own = mine?.delivered ?? 0;
    const others = sampleDay ? sampleOthers(day, sampleAt) : { letters: 0, couriers: 0, chronicle: [] };
    const was = sampleDay ? arrivals(day - 1) : [];
    const yesterday = { letters: (before?.delivered ?? 0) + was.reduce((a, b) => a + b.delivered, 0), couriers: (before ? 1 : 0) + was.length };
    const chronicle: Milestone[] = [...others.chronicle, ...crossedBy(others.letters + own, own, LADDER_NOW).map((level) => ({ level, who: '', couriers: others.couriers + 1, you: true }))];
    // the names of the board's top rows, as the board of this browser shows them
    const round = mineOn(day);
    const rows = sampleDay ? samplesOn(day).slice(samplesOn(day).length - others.couriers).map((e) => ({ who: e.who, t: e.t, mine: false })) : [];
    if (round) rows.push({ who: '', t: round.t, mine: true });
    rows.sort((a, b) => rank(a.t, b.t) || Number(b.mine) - Number(a.mine));
    const top = rows.slice(0, FLOCK_NAMES);
    return officeOf(others.letters + own, others.couriers + (mine ? 1 : 0), own, yesterday, false, { chronicle, flock: { top: top.map((r) => r.who), you: top.findIndex((r) => r.mine), mine: !!mine } });
  };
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
  /* ---------- the scripted Lost Letter Office (see `sampleOffice`) ---------- */
  const officeOn = sampleOffice && LOST_OFFICE;
  /** the sample players' lost letters of a day, each as a ticket */
  const sampleLost = (day: number): LostOffer[] => {
    const world = worldOfDay(day);
    if (day < 0 || !LOST_MAPS.includes(world)) return [];
    return samplesOn(day).flatMap((e, k) =>
      lostOf(e.round, world, seedOf(day), e.t).slice(-LOST_MOST).map((l) => ({ ...l, id: `sample.${day}.${k}.${l.n}`, day, world, seed: seedOf(day), who: e.who, left: LOST_TRIES - (kept.office.tries[`sample.${day}.${k}.${l.n}`] ?? 0), sample: true })),
    );
  };
  const offerNow = (): LostOffer | null => {
    if (!officeOn || !mineOn(dayNow())) return null;
    for (const day of [dayNow(), dayNow() - 1]) {
      const o = sampleLost(day).find((l) => l.left > 0 && !kept.office.saved.includes(l.id));
      if (o) return o;
    }
    return null;
  };
  /**
   * The scripted stranger: a sample player delivers the latest lost letter of the player's own round of today and of
   * yesterday, as the rounds stood WHEN THE PAGE OPENED (so it is found on the next visit, as it would be with people).
   * Only a letter some tap really delivers, found by flying it.
   */
  const strangersAtOpen: Stranger[] = [];
  if (officeOn) {
    for (const day of [dayNow(), dayNow() - 1]) {
      const mine = mineOn(day);
      const world = worldOfDay(day);
      if (!mine || !LOST_MAPS.includes(world)) continue;
      const l = lostOf(mine.round, world, seedOf(day), mine.t).pop();
      if (!l) continue;
      const th = lostThrow(world, seedOf(day), l);
      if (th.plan.offer.last >= 0 && saveFlight(world, seedOf(day), l, th.plan.offer.last).kind === 'in') strangersAtOpen.push({ day, n: l.n, world, by: THUMBS[0]?.who ?? 'Heron', sample: true });
    }
  }
  const lostNow = (): LostWire => (officeOn ? { saved: kept.office.saved.length, strangers: strangersAtOpen, news: strangersAtOpen.filter((x) => !kept.office.seen.includes(`${x.day}:${x.n}`)), offer: offerNow() } : NO_LOST);
  return {
    kind: 'local',
    today: () => {
      const day = dayNow();
      const opensNext = forceDay === null ? START + (day + 1) * DAY_MS : (Math.floor(Date.now() / DAY_MS) + 1) * DAY_MS;
      return Promise.resolve({ day, world: worldOfDay(day), nextWorld: worldOfDay(day + 1), opensNext, office: officeNow(), question: questionOf(worldOfDay(day)), ...(officeOn ? { lost: lostNow() } : {}) });
    },
    ...(officeOn
      ? {
          lost: () => Promise.resolve(lostNow()),
          rescue: (id: string, tap: number) => {
            const all = [...sampleLost(dayNow()), ...sampleLost(dayNow() - 1)];
            const o = all.find((l) => l.id === id);
            const done = (state: RescueWire['state'], left = 0): Promise<RescueWire> => Promise.resolve({ state, why: '', left, saved: kept.office.saved.length, next: state === 'missed' && left > 0 ? null : offerNow() });
            if (!o || !mineOn(dayNow())) return done('closed');
            if (kept.office.saved.includes(id)) return done('taken');
            if (o.left <= 0) return done('spent');
            kept.office.tries[id] = LOST_TRIES - o.left + 1;
            // the same one flight the server flies
            const hit = Number.isInteger(tap) && saveFlight(o.world, o.seed, o, tap).kind === 'in';
            if (hit) kept.office.saved.push(id);
            write();
            return done(hit ? 'saved' : 'missed', o.left - 1);
          },
          sawStrangers: () => {
            for (const x of strangersAtOpen) if (!kept.office.seen.includes(`${x.day}:${x.n}`)) kept.office.seen.push(`${x.day}:${x.n}`);
            write();
            return Promise.resolve();
          },
        }
      : {}),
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
      const had = round.day === dayNow() ? (kept.days[key]?.delivered ?? 0) : 0;
      if (round.day === dayNow()) kept.days[key] = better(mark, kept.days[key]);
      write();
      const saved: Saved = { ok: true, why: '', newBest, firstStamp, profile: profileNow() };
      if (round.day !== dayNow()) return Promise.resolve(saved);
      // (one browser, one thing at a time: the total read back here IS the total this addition made)
      const office = officeNow();
      const gained = Math.max(0, mark.delivered - had);
      return Promise.resolve({ ...saved, office: { ...office, gained, crossed: crossedBy(office.letters, gained, office.ladder) }, ...(officeOn ? { offer: offerNow() } : {}) });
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
    post: toClipboard,
    presence: (day) => {
      const mine = mineOn(day);
      const firstIn = Array.from({ length: LETTERS }, (_, n) => (mine && mine.t.marks[n] !== 'miss' ? 1 : 0));
      return Promise.resolve({ real: false, players: mine ? 1 : 0, rounds: mine ? 1 : 0, letters: mine ? mine.t.score.delivered : 0, rank: 0, firsts: mine ? 1 : 0, firstIn });
    },
    comment: () => Promise.resolve('failed'),
    ...(sampleDay
      ? {
          sampleLevel: (k?: number) => {
            if (k !== undefined && Number.isInteger(k)) sampleAt = Math.max(0, Math.min(LEVEL_MOST, k));
            return sampleAt;
          },
        }
      : {}),
  };
};

/* ---------- the Reddit store: the same calls, answered by this app's server ---------- */

const API = '/api/pp';
const NOBODY: Presence = { real: true, players: 0, rounds: 0, letters: 0, rank: 0, firsts: 0, firstIn: [] };
/** the server's own JSON, or null when it did not answer (or answered with an error) */
const ask = async <T>(path: string, body?: string): Promise<{ status: number; data: T | null }> => {
  try {
    const res = await fetch(`${API}${path}`, body === undefined ? { method: 'GET' } : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
    if (!res.ok && res.status !== 400 && res.status !== 401 && res.status !== 429) return { status: res.status, data: null };
    const data: T = await res.json();
    return { status: res.status, data };
  } catch {
    return { status: 0, data: null };
  }
};

/**
 * The store of a Reddit post. The server is the only one that scores: this side sends ten tap steps and shows
 * what comes back. If the first call finds no server (a local preview of the Reddit build), every call goes to
 * the browser's own store instead and `kind` says 'local', so nothing on the page pretends.
 */
export const redditStore = (): Store => {
  let fallback: Store | null = null;
  let profile: Profile = { streak: 0, longest: 0, days: {}, maps: {} };
  let dayNow = dayOf(Date.now());
  /** rounds finished in this visit that the server did not keep (signed out, or no connection): shown as the player's own row */
  const unkept = new Map<number, { round: DayRound; t: Replayed }>();
  /** the save still on its way, so a board opened straight after a round waits for it */
  let saving: Promise<unknown> = Promise.resolve();
  const crowds = new Map<number, Presence>();
  const opened: Promise<TodayWire | null> = ask<TodayWire>('/today').then((r) => {
    if (!r.data || r.status !== 200) {
      fallback = browserStore(null);
      return null;
    }
    profile = r.data.profile;
    dayNow = r.data.day;
    crowds.set(r.data.day, r.data.crowd);
    return r.data;
  });
  const local = async (): Promise<Store | null> => {
    await opened;
    return fallback;
  };
  const boardOf = async (day: number): Promise<BoardWire | null> => {
    await saving;
    const r = await ask<BoardWire>(`/board/${day}`);
    if (r.status !== 200 || !r.data) return null;
    crowds.set(day, r.data.crowd);
    return r.data;
  };
  return {
    get kind() {
      return fallback ? 'local' : 'reddit';
    },
    today: async () => {
      const td = await opened;
      if (!td) return (fallback ?? browserStore(null)).today();
      return {
        day: td.day,
        world: td.world,
        nextWorld: td.nextWorld,
        opensNext: td.opensNext,
        name: td.name,
        crowd: td.crowd,
        yesterday: td.yesterday,
        // an older server (or one mid-update) may not send these yet: then they are simply not set
        ...(td.office ? { office: td.office } : {}),
        ...(td.postOffice ? { postOffice: td.postOffice } : {}),
        ...(td.question ? { question: td.question } : {}),
        ...(td.week ? { week: td.week } : {}),
        ...(td.lost && LOST_OFFICE ? { lost: td.lost } : {}),
        ...(td.postDay >= 0 && td.postDay < td.day ? { postDay: td.postDay } : {}),
        ...(td.evergreen ? { evergreen: true } : {}),
      };
    },
    profile: async () => {
      const f = await local();
      return f ? f.profile() : profile;
    },
    saveRound: async (round) => {
      const f = await local();
      if (f) return f.saveRound(round);
      const sent = ask<RoundWire>('/round', pack({ ...round, says: '' }));
      saving = sent;
      const r = await sent;
      if (r.data && r.data.ok) {
        profile = r.data.profile;
        crowds.set(round.day, r.data.crowd);
        unkept.delete(round.day);
        return { ok: true, why: '', newBest: r.data.newBest, firstStamp: r.data.firstStamp, profile, ...(r.data.office ? { office: r.data.office } : {}), ...(r.data.offer !== undefined && LOST_OFFICE ? { offer: r.data.offer } : {}) };
      }
      // not kept by the server: the round still shows as the player's own in this visit, and the card says why
      const t = replay(round);
      const had = unkept.get(round.day);
      if (t.legal && (!had || rank(t, had.t) < 0)) unkept.set(round.day, { round, t });
      // printed after "NOT KEPT: " on the postcard, where sixteen characters fit
      const why = r.data ? r.data.why : r.status === 0 ? 'no connection' : 'no answer';
      return { ok: false, why, newBest: false, firstStamp: false, profile };
    },
    writeLine: async (day, says) => {
      const f = await local();
      if (f) return f.writeLine(day, says);
      const r = await ask<LineWire>('/line', JSON.stringify({ day, says: says.slice(0, SAYS_MAX * 4) }));
      const mine = unkept.get(day);
      if (mine && !(r.data && r.data.ok)) unkept.set(day, { ...mine, round: { ...mine.round, says: says.trim().slice(0, SAYS_MAX) } });
    },
    board: async (day) => {
      const f = await local();
      if (f) return f.board(day);
      const b = await boardOf(day);
      const rows: Entry[] = (b ? b.rows : []).map((r) => ({ id: r.id, who: r.who, sample: false, mine: r.mine, round: { v: RULES, day, world: worldOfDay(day), taps: r.taps, says: r.says }, t: r.t }));
      const mine = unkept.get(day);
      if (mine && !rows.some((r) => r.mine)) rows.push({ id: 'me', who: 'You', sample: false, mine: true, round: mine.round, t: mine.t });
      return rows.sort((x, y) => rank(x.t, y.t));
    },
    post: toClipboard,
    presence: async (day) => {
      const f = await local();
      if (f) return f.presence(day);
      const had = crowds.get(day);
      if (had && day === dayNow) return had;
      const b = await boardOf(day);
      return b ? b.crowd : (had ?? NOBODY);
    },
    comment: async (day) => {
      const f = await local();
      if (f) return 'failed';
      await saving;
      const r = await ask<CommentWire>('/comment', JSON.stringify({ day }));
      return r.data && (r.data.state === 'posted' || r.data.state === 'already') ? 'posted' : 'failed';
    },
    wear: async () => {
      const f = await local();
      if (f) return '';
      await saving;
      const r = await ask<FlairWire>('/flair', '{}');
      return r.data && r.data.ok ? r.data.text : '';
    },
    report: async (day, who) => {
      const f = await local();
      if (f) return false;
      const r = await ask<{ ok: boolean; why: string }>('/report', JSON.stringify({ day, who }));
      return !!r.data && r.data.ok;
    },
    // the Lost Letter Office: the server's own (a preview with no server has none, and says nothing)
    lost: async () => {
      const f = await local();
      if (f || !LOST_OFFICE) return NO_LOST;
      await saving;
      const r = await ask<LostWire>('/lost');
      return r.data && r.status === 200 ? r.data : NO_LOST;
    },
    rescue: async (id, tap) => {
      const f = await local();
      const r = f || !LOST_OFFICE ? null : await ask<RescueWire>('/rescue', JSON.stringify({ id, tap }));
      return r && r.data ? r.data : { state: 'closed', why: r && r.status === 0 ? 'no connection' : '', left: 0, saved: 0, next: null };
    },
    sawStrangers: async () => {
      const f = await local();
      if (!f && LOST_OFFICE) await ask<{ ok: boolean }>('/lost/seen', '{}');
    },
  };
};

/* ---------- which store the page gets ---------- */

let onReddit = false;
/** The Reddit client (src/client/pigeon-store.ts) calls this before the page's module runs: from then on the page's store is the Reddit one. */
export const serveFromReddit = (): void => {
  onReddit = true;
};
/** The page's store: the post's server inside a Reddit post, this browser anywhere else. `forceDay`, `sampleOffice` and `sampleDay` are only for the browser's store. */
export const openStore = (forceDay: number | null, sampleOffice = false, sampleDay = false): Store => (onReddit ? redditStore() : browserStore(forceDay, sampleOffice, sampleDay));
/** The name the page calls today; the same as `openStore`. */
export const localStore = openStore;

/* ---------- the last visit to each map: a small memory of this browser, beside either store ---------- */

/** how the player's last finished round on a map went: for "LAST TIME 7 IN" on the cover and the card's own goal */
export type Visit = { delivered: number; points: number; day: number };
const VISITS = 'pigeon-post.rescue.visits.v1';
const visits = (): Partial<Record<WorldId, Visit>> => {
  const out: Partial<Record<WorldId, Visit>> = {};
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(VISITS) ?? '{}');
    if (!isRecord(raw)) return out;
    for (const [k, v] of Object.entries(raw)) {
      if (!isWorld(k) || !isRecord(v)) continue;
      const delivered = num(v.delivered);
      const points = num(v.points);
      const day = num(v.day);
      if (delivered !== null && points !== null && day !== null) out[k] = { delivered, points, day };
    }
  } catch {
    // no storage here: nothing is remembered between visits, and nothing breaks
  }
  return out;
};
/** the last finished round on this map in this browser, or null (never, or a browser that keeps nothing) */
export const lastVisit = (world: WorldId): Visit | null => visits()[world] ?? null;
/** remembers a finished round as the last visit to its map */
export const noteVisit = (world: WorldId, v: Visit): void => {
  try {
    localStorage.setItem(VISITS, JSON.stringify({ ...visits(), [world]: v }));
  } catch {
    // see visits
  }
};

/* ---------- THE LIVING POSTCARD's level as the player last saw it, per day: a small memory of this browser ---------- */

// (so a level that rose while the player was away is announced once when they come back: WHILE YOU WERE AWAY)
const SEEN = 'pigeon-post.rescue.seen-level.v1';
/** the highest community level of `day` this browser has shown its player, or -1 (never, or a browser that keeps nothing) */
export const seenLevel = (day: number): number => {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(SEEN) ?? '{}');
    if (!isRecord(raw)) return -1;
    return num(raw[String(day)]) ?? -1;
  } catch {
    return -1;
  }
};
/** remembers that the player has seen `day` at `level` (only the latest few days are kept) */
export const noteSeenLevel = (day: number, level: number): void => {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(SEEN) ?? '{}');
    const kept: Record<string, number> = {};
    if (isRecord(raw)) for (const [k, v] of Object.entries(raw)) if (Number(k) > day - 7 && typeof v === 'number') kept[k] = v;
    kept[String(day)] = Math.max(level, kept[String(day)] ?? -1);
    localStorage.setItem(SEEN, JSON.stringify(kept));
  } catch {
    // see visits
  }
};
