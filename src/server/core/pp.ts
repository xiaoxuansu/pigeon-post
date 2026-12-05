// Pigeon Post on Reddit: the post office. Everything a player's round becomes on the server is decided here,
// and nothing here trusts a number a client sent: a round arrives as ten tap steps, the REFEREE
// (replay() in src/game/rescueRecord.ts, the same flight code judge() uses) flies the day's ten letters with
// them, and only what the referee worked out is stored or shown to anyone.
// A day keeps the map and seed it was first served with (frozenDay), and the referee's outcome is stored beside
// each row, so neither a new map order nor new rules can take an old board away.
// No Devvit import in this file: it talks to a `Kv` (./kv.ts), so the tests run it against a fake one.
// The routes that call it are ../routes/pp.ts; the plan it follows is docs/design/SERVER-RESCUE.md.
import { BUILT, LETTERS, WORLDS, emptyScore } from '../../game/rescue';
import type { Miss, WorldId } from '../../game/rescue';
import { DAY_MS, RULES, SAYS_MAX, START, boardScore, dayOf, pack, rank, seedOf, unpack, worldOfDay } from '../../game/rescueRecord';
import type { DayRound, Mark, Replayed } from '../../game/rescueRecord';
import { OFFICE_MOST, calendarOf, flyAs, officeOf, questionOf, replayAs, shareCard, weekOf } from '../../game/rescueCommunity';
import type { Frozen, Office } from '../../game/rescueCommunity';
import { better, isRecord, isWorld, markOf, streakOf } from '../../proto/rescue/store';
import type { BoardWire, CommentWire, DayMark, FlairWire, LineWire, MapMark, Presence, Profile, RoundWire, RowWire, TodayWire, TopLine, Week } from '../../proto/rescue/store';
import type { Kv } from './kv';
import { fitWords } from './words';

/** the signed-in player: Reddit's id (t2_...) and user name */
export type Player = { id: string; name: string };
export type Deps = {
  kv: Kv;
  now: () => number;
  /** who is asking, or null when signed out */
  player: () => Promise<Player | null>;
  /** the post the page was opened in */
  postId: () => string | undefined;
  /** puts `text` under `parentId` (a post, t3_..., or a comment, t1_...) AS THE PLAYER who is asking; throws when Reddit refuses */
  commentAs: (parentId: string, text: string) => Promise<void>;
  /** sets the text user flair of `username` in this subreddit (done by the app's account); throws when Reddit refuses */
  flairAs: (username: string, text: string) => Promise<void>;
};

/* ---------- keys ---------- */

export const KEYS = {
  /** the day number of a daily post */
  post: (postId: string) => `pp:post:${postId}`,
  /** the daily post of a day */
  day: (d: number) => `pp:day:${d}`,
  /** hash: player -> the packed round that is their row on the day's board */
  rounds: (d: number) => `pp:rounds:${d}`,
  /** sorted set: player by boardScore */
  board: (d: number) => `pp:board:${d}`,
  /** hash: player -> the line on their letter */
  lines: (d: number) => `pp:lines:${d}`,
  /** hash: the referee's outcome of that row, written with it: what a board is read from */
  outs: (d: number) => `pp:out:${d}`,
  /** hash: players whose line of the day a moderator took off (they may not write another that day) */
  linesOff: (d: number) => `pp:lines:${d}:off`,
  /**
   * hash: counters of the day. rounds, letters (every round, practice too), firsts, in0..in9; and the post
   * office's own two: office (each player's best of the day, at most ten each) and couriers.
   */
  totals: (d: number) => `pp:tot:${d}`,
  /** hash: player -> the letters of theirs already counted in the day's post office (0 to 10) */
  office: (d: number) => `pp:gpo:${d}`,
  /** hash: the week's letters and couriers (the same guarded letters as the post office) */
  week: (w: number) => `pp:week:${w}`,
  /** hash: player -> 1, the couriers of a week */
  weekWho: (w: number) => `pp:week:${w}:u`,
  /** hash: day -> "world:seed", what the day was first served with */
  cal: 'pp:cal',
  /** the app's pinned question comment under a day's post */
  question: (d: number) => `pp:q:${d}`,
  /** hash: player -> user name */
  names: 'pp:names',
  days: (u: string) => `pp:u:${u}:days`,
  maps: (u: string) => `pp:u:${u}:maps`,
  commented: (u: string, d: number) => `pp:u:${u}:commented:${d}`,
  /** the flair text the player last asked to wear */
  flair: (u: string) => `pp:u:${u}:flair`,
  limit: (what: string, u: string, bucket: number) => `pp:rl:${what}:${u}:${bucket}`,
};

/* ---------- limits ---------- */

/** the longest body a route reads, in characters: a packed round is under 120 */
export const BODY_MAX = 600;
/** rows a board answers with (the caller's own row is added when it is further down) */
export const BOARD_ROWS = 50;
/** [seconds in a window, calls allowed in it]. A round takes twenty seconds to play, so three in twenty is already generous. */
export const LIMITS = {
  round: [20, 3],
  roundDay: [86400, 400],
  line: [60, 6],
  comment: [60, 3],
  flair: [60, 3],
} satisfies Record<string, [number, number]>;

/**
 * True while the player is inside the limit. A counter per window of time (the window is in the key, so a
 * counter that somehow never expires cannot lock anybody out for longer than its own window).
 */
export const allow = async (kv: Kv, what: keyof typeof LIMITS, u: string, now: number): Promise<boolean> => {
  const [seconds, most] = LIMITS[what];
  const key = KEYS.limit(what, u, Math.floor(now / (seconds * 1000)));
  const n = await kv.incrBy(key, 1);
  if (n === 1) await kv.expire(key, seconds * 2);
  return n <= most;
};

/* ---------- small readers ---------- */

const int = (raw: string | null | undefined): number => {
  const n = Number(raw ?? '0');
  return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
};
const json = (raw: string | null | undefined): unknown => {
  if (!raw) return null;
  try {
    const v: unknown = JSON.parse(raw);
    return v;
  } catch {
    return null;
  }
};
const markOfScore = (t: Replayed): DayMark => ({ points: t.score.points, delivered: t.score.delivered, postmarks: t.score.postmarks, gold: t.score.gold });

/* ---------- the frozen calendar ---------- */

const knownWorld = (s: string): s is WorldId => Object.hasOwn(WORLDS, s);
const frozenOf = (raw: string | undefined): Frozen | null => {
  const [world, seedRaw] = (raw ?? '').split(':');
  const seed = Number(seedRaw);
  return world && knownWorld(world) && Number.isInteger(seed) ? { world, seed } : null;
};
/** a frozen day never changes, so it is read from Redis once per server and per store */
const frozen = new WeakMap<Kv, Map<number, Frozen>>();

/**
 * The map and seed of a day, as it was FIRST SERVED. The first call for a day writes the calendar's values
 * (hSetNX: of two calls at once, one wins and both read the winner's), and freezes every earlier day that is
 * not frozen yet, back to the last one that is. From then on the code's calendar may change (four maps to
 * seven, another order, another START): this day still plays, and is refereed, as it was.
 * Only ever call it for a day that has come. Null when the frozen map no longer exists in the rules at all:
 * then nothing new is accepted for that day, and its board is still read from the stored outcomes.
 */
export const frozenDay = async (kv: Kv, day: number): Promise<Frozen | null> => {
  const memo = frozen.get(kv) ?? new Map<number, Frozen>();
  frozen.set(kv, memo);
  const had = memo.get(day);
  if (had) return had;
  let raw = await kv.hGet(KEYS.cal, `${day}`);
  if (raw === undefined) {
    for (let d = day; d >= 0; d--) {
      const c = calendarOf(d);
      if ((await kv.hSetNX(KEYS.cal, `${d}`, `${c.world}:${c.seed}`)) === 0) break;
    }
    raw = await kv.hGet(KEYS.cal, `${day}`);
  }
  const f = frozenOf(raw);
  if (f) memo.set(day, f);
  return f;
};

/* ---------- a row and its outcome ---------- */

const MARKS: Mark[] = ['in', 'perfect', 'lucky', 'miss'];
const MISSES: (Miss | '')[] = ['', 'ground', 'over', 'away', 'shut', 'eaten', 'hull'];
const postmarksOf = (v: unknown): 0 | 1 | 2 | 3 | null => (v === 0 ? 0 : v === 1 ? 1 : v === 2 ? 2 : v === 3 ? 3 : null);
const whole = (v: unknown): number | null => (typeof v === 'number' && Number.isInteger(v) ? v : null);

/** the referee's outcome as it is stored beside a row */
const packOut = (t: Replayed): string => JSON.stringify({ v: RULES, score: t.score, marks: t.marks, lost: t.lost, tapSum: t.tapSum });
/** and read back, or null when it is not one. It was written by the referee here, never by a client. */
export const outOf = (raw: unknown): Replayed | null => {
  if (!isRecord(raw) || !isRecord(raw.score) || !Array.isArray(raw.marks) || !Array.isArray(raw.lost)) return null;
  const s = raw.score;
  const delivered = whole(s.delivered);
  const perfect = whole(s.perfect);
  const lucky = whole(s.lucky);
  const bestCombo = whole(s.bestCombo);
  const flushes = whole(s.flushes);
  const points = whole(s.points);
  const postmarks = postmarksOf(s.postmarks);
  const tapSum = whole(raw.tapSum);
  if (delivered === null || perfect === null || lucky === null || bestCombo === null || flushes === null || points === null || postmarks === null || tapSum === null) return null;
  const marks: Mark[] = [];
  for (const m of raw.marks) {
    const mark = MARKS.find((x) => x === m);
    if (!mark) return null;
    marks.push(mark);
  }
  const lost: (Miss | '')[] = [];
  for (const l of raw.lost) {
    const how = MISSES.find((x) => x === l);
    if (how === undefined) return null;
    lost.push(how);
  }
  if (marks.length !== LETTERS || lost.length !== LETTERS) return null;
  const holes: number[] = [];
  if (Array.isArray(s.holes)) for (const h of s.holes) holes.push(whole(h) ?? -1);
  return { legal: true, why: '', score: { ...emptyScore(), delivered, perfect, lucky, bestCombo, flushes, postmarks, gold: s.gold === true, points, holes }, marks, lost, tapSum };
};

/**
 * A player's row of a day: the ten taps and what the referee made of them.
 * The outcome stored beside the round is the row. A row written before outcomes were stored has only its
 * round: that one is flown again, on the map it was accepted on (the store only ever holds rounds the referee
 * accepted) with the day's frozen seed, and its outcome is written down so this happens once.
 * Null when there is no row, or an old round can no longer be flown (other rules) and has no outcome.
 */
const rowFrom = async (kv: Kv, day: number, id: string, packed: string | null | undefined, out: string | null | undefined): Promise<{ taps: number[]; t: Replayed } | null> => {
  const round = unpack(json(packed));
  const taps = round && round.day === day ? round.taps : [];
  const kept = outOf(json(out));
  if (kept) return { taps, t: kept };
  if (!round || round.day !== day) return null;
  const f = await frozenDay(kv, day);
  const t = f && f.world === round.world ? replayAs(round, f) : flyAs(round, round.world, f ? f.seed : seedOf(day));
  if (!t.legal) return null;
  await kv.hSet(KEYS.outs(day), { [id]: packOut(t) });
  return { taps, t };
};
const rowOf = async (kv: Kv, day: number, id: string): Promise<{ taps: number[]; t: Replayed } | null> => {
  const [packed, out] = await Promise.all([kv.hGet(KEYS.rounds(day), id), kv.hGet(KEYS.outs(day), id)]);
  return rowFrom(kv, day, id, packed, out);
};

/**
 * The line on a letter as plain text: one row, no control or invisible characters, no links, at most
 * SAYS_MAX characters. It is only ever set as text on the page and escaped in a comment; this is the
 * second lock on the same door.
 */
export const cleanLine = (raw: string): string => {
  const flat = raw
    .normalize('NFKC')
    .replace(/[\p{Cc}\p{Cf}\p{Co}\p{Cs}\p{Zl}\p{Zp}]/gu, ' ')
    .replace(/(?:https?:\/\/|www\.)\S+/gi, ' ')
    .replace(/[<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return Array.from(flat).slice(0, SAYS_MAX).join('').trim();
};
/** a stored line as it may be shown to other players: cleaned again, and nothing at all if the word filter stops it */
const shown = (raw: string | null | undefined): string => {
  const says = cleanLine(raw ?? '');
  return fitWords(says) ? says : '';
};

/* ---------- reading ---------- */

export const profileOf = async (kv: Kv, u: string, today: number): Promise<Profile> => {
  const [daysRaw, mapsRaw] = await Promise.all([kv.hGetAll(KEYS.days(u)), kv.hGetAll(KEYS.maps(u))]);
  const days: Record<string, DayMark> = {};
  for (const [k, v] of Object.entries(daysRaw)) {
    const m = markOf(json(v));
    if (m) days[k] = m;
  }
  const maps: Partial<Record<WorldId, MapMark>> = {};
  for (const [k, v] of Object.entries(mapsRaw)) {
    const raw = json(v);
    const m = markOf(raw);
    if (!m || !isWorld(k) || !isRecord(raw)) continue;
    maps[k] = { ...m, day: typeof raw.day === 'number' ? raw.day : -1, rounds: typeof raw.rounds === 'number' ? raw.rounds : 1 };
  }
  return { ...streakOf(days, today), days, maps };
};

/** what everyone has done on a day, and the caller's place on its board */
export const crowdOf = async (kv: Kv, day: number, u: string | null): Promise<Presence> => {
  const [players, tot, at] = await Promise.all([kv.zCard(KEYS.board(day)), kv.hGetAll(KEYS.totals(day)), u ? kv.zRank(KEYS.board(day), u) : Promise.resolve(undefined)]);
  return {
    real: true,
    players,
    rounds: int(tot.rounds),
    letters: int(tot.letters),
    // zRank counts from the bottom of the set; the board reads from the top
    rank: at === undefined ? 0 : players - at,
    firsts: int(tot.firsts),
    firstIn: Array.from({ length: LETTERS }, (_, n) => int(tot[`in${n}`])),
  };
};

/**
 * The Global Post Office of a day: each courier's best delivered of that day added up (deliverTo), how many
 * couriers, the stage that count has reached, the caller's own letters in it, and the day before.
 */
export const officeOn = async (kv: Kv, day: number, u: string | null): Promise<Office> => {
  const [tot, before, mine] = await Promise.all([
    kv.hGetAll(KEYS.totals(day)),
    day > 0 ? kv.hGetAll(KEYS.totals(day - 1)) : Promise.resolve<Record<string, string>>({}),
    u ? kv.hGet(KEYS.office(day), u) : Promise.resolve(undefined),
  ]);
  return officeOf(int(tot.office), int(tot.couriers), Math.min(OFFICE_MOST, int(mine)), { letters: int(before.office), couriers: int(before.couriers) });
};
export const weekOn = async (kv: Kv, day: number): Promise<Week> => {
  const w = await kv.hGetAll(KEYS.week(weekOf(day)));
  return { letters: int(w.letters), couriers: int(w.couriers) };
};

/**
 * A round finished on its own day reaches the post office. Only the RISE of the player's best of the day is
 * added, so practice never counts twice and nobody adds more than ten letters to a day. Answers with what
 * this round added. Two rounds of one player landing at once can at worst both count up to the ten.
 */
const deliverTo = async (kv: Kv, day: number, u: string, delivered: number): Promise<number> => {
  const week = weekOf(day);
  const fresh = (await kv.hSetNX(KEYS.office(day), u, '0')) === 1;
  if (fresh) {
    await kv.hIncrBy(KEYS.totals(day), 'couriers', 1);
    if ((await kv.hSetNX(KEYS.weekWho(week), u, '1')) === 1) await kv.hIncrBy(KEYS.week(week), 'couriers', 1);
  }
  const had = fresh ? 0 : int(await kv.hGet(KEYS.office(day), u));
  const want = Math.min(OFFICE_MOST, delivered) - had;
  if (want <= 0) return 0;
  const now = await kv.hIncrBy(KEYS.office(day), u, want);
  const over = Math.max(0, now - OFFICE_MOST);
  if (over > 0) await kv.hIncrBy(KEYS.office(day), u, -over);
  const gained = want - over;
  if (gained <= 0) return 0;
  await Promise.all([kv.hIncrBy(KEYS.totals(day), 'office', gained), kv.hIncrBy(KEYS.week(week), 'letters', gained)]);
  return gained;
};

/** the best-placed line written on a day's letters, with its writer */
export const topLine = async (kv: Kv, day: number): Promise<TopLine | null> => {
  if (day < 0) return null;
  const top = await kv.zRange(KEYS.board(day), 0, 9, { reverse: true, by: 'rank' });
  if (!top.length) return null;
  const ids = top.map((m) => m.member);
  const [lines, names] = await Promise.all([kv.hMGet(KEYS.lines(day), ids), kv.hMGet(KEYS.names, ids)]);
  for (let i = 0; i < top.length; i++) {
    const says = shown(lines[i]);
    if (says) return { who: names[i] ?? 'a courier', says, points: Math.floor((top[i]?.score ?? 0) / 1e7) };
  }
  return null;
};

export const todayFor = async (deps: Deps): Promise<TodayWire> => {
  const day = dayOf(deps.now());
  const kv = deps.kv;
  const postId = deps.postId();
  const [me, postRaw, f] = await Promise.all([deps.player(), postId ? kv.get(KEYS.post(postId)) : Promise.resolve(undefined), frozenDay(kv, day)]);
  const postDay = postRaw === undefined ? -1 : Math.min(day, int(postRaw));
  const u = me ? me.id : null;
  const cal = f ?? calendarOf(day);
  const [profile, crowd, yesterday, office, postOffice, week] = await Promise.all([
    me ? profileOf(kv, me.id, day) : Promise.resolve<Profile>({ streak: 0, longest: 0, days: {}, maps: {} }),
    crowdOf(kv, day, u),
    topLine(kv, day - 1),
    officeOn(kv, day, u),
    // an archive post shows its own day as it ended, not today's bar
    postDay >= 0 && postDay < day ? officeOn(kv, postDay, u) : Promise.resolve(null),
    weekOn(kv, day),
  ]);
  return {
    day,
    world: cal.world,
    nextWorld: worldOfDay(day + 1),
    opensNext: START + (day + 1) * DAY_MS,
    seed: cal.seed,
    postDay,
    name: me ? me.name : '',
    signedIn: !!me,
    profile,
    crowd,
    yesterday,
    office,
    postOffice,
    question: questionOf(cal.world),
    week,
  };
};

export const boardFor = async (deps: Deps, day: number): Promise<BoardWire | null> => {
  if (!Number.isInteger(day) || day < 0 || day > dayOf(deps.now())) return null;
  const kv = deps.kv;
  const me = await deps.player();
  const top = await kv.zRange(KEYS.board(day), 0, BOARD_ROWS - 1, { reverse: true, by: 'rank' });
  const ids = top.map((m) => m.member);
  // the caller's own row is always there, however far down
  if (me && !ids.includes(me.id) && (await kv.zRank(KEYS.board(day), me.id)) !== undefined) ids.push(me.id);
  const rows: RowWire[] = [];
  if (ids.length) {
    const [rounds, outs, lines, names] = await Promise.all([kv.hMGet(KEYS.rounds(day), ids), kv.hMGet(KEYS.outs(day), ids), kv.hMGet(KEYS.lines(day), ids), kv.hMGet(KEYS.names, ids)]);
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i] ?? '';
      const r = await rowFrom(kv, day, id, rounds[i], outs[i]);
      if (!r) continue;
      const mine = !!me && id === me.id;
      // nobody is sent another player's taps: the board shows how a round went, never how it was done
      rows.push({ id: mine ? 'me' : `row${i}`, who: names[i] ?? 'a courier', mine, says: shown(lines[i]), taps: mine ? r.taps : [], t: r.t });
    }
  }
  rows.sort((a, b) => rank(a.t, b.t));
  const f = await frozenDay(kv, day);
  return { day, world: f ? f.world : worldOfDay(day), rows, crowd: await crowdOf(kv, day, me ? me.id : null) };
};

/* ---------- writing ---------- */

// the page prints these after "NOT KEPT: " on the postcard, where sixteen characters fit
const refused = (why: string, profile: Profile, crowd: Presence): RoundWire => ({ ok: false, why, newBest: false, firstStamp: false, profile, counted: false, crowd });
const NO_PROFILE: Profile = { streak: 0, longest: 0, days: {}, maps: {} };
const NO_CROWD: Presence = { real: true, players: 0, rounds: 0, letters: 0, rank: 0, firsts: 0, firstIn: [] };

/** how a refusal is answered: the HTTP status goes with the reason */
export type Answer<T> = { status: 200 | 400 | 401 | 413 | 429; body: T };

/**
 * A finished round. `raw` is the parsed body: pack(round), nothing else.
 * One row per player per day on the board: their best round of that day (more points, then more perfects,
 * then the earlier taps). Every other round is practice: it is counted in the day's totals and in the
 * player's album, and changes nothing on the board. Only a round on the day's own letters, finished on that
 * day, counts for the streak.
 */
export const saveRound = async (deps: Deps, raw: unknown): Promise<Answer<RoundWire>> => {
  const kv = deps.kv;
  const now = deps.now();
  const me = await deps.player();
  if (!me) return { status: 401, body: refused('sign in first', NO_PROFILE, NO_CROWD) };
  if (!(await allow(kv, 'round', me.id, now)) || !(await allow(kv, 'roundDay', me.id, now))) return { status: 429, body: refused('too fast, wait', NO_PROFILE, NO_CROWD) };
  const sent = unpack(raw);
  if (!sent) return { status: 400, body: refused('not a round', NO_PROFILE, NO_CROWD) };
  const round: DayRound = { ...sent, says: '' };
  const today = dayOf(now);
  const d = round.day;
  if (!Number.isInteger(d) || d < 0) return { status: 400, body: refused('no such day', NO_PROFILE, NO_CROWD) };
  if (d > today) return { status: 400, body: refused('day not here yet', NO_PROFILE, NO_CROWD) };
  // the day's map and seed are the ones it was first served with, whatever the calendar says now
  const f = await frozenDay(kv, d);
  if (!f) return { status: 400, body: refused('that map is closed', NO_PROFILE, NO_CROWD) };
  // THE REFEREE: the day's ten letters are flown again from the day's seed with these ten taps
  const t = replayAs(round, f);
  if (!t.legal) return { status: 400, body: refused(t.why || 'not a round', NO_PROFILE, NO_CROWD) };
  const mark = markOfScore(t);

  // the board: the first round of the day makes the row, a better one replaces it, any other is practice
  const old = await rowOf(kv, d, me.id);
  const first = !old;
  const counted = !old || rank(t, old.t) < 0;
  if (counted) {
    // the outcome goes in beside the round: a board is read from it, so new rules cannot empty an old board
    await kv.hSet(KEYS.rounds(d), { [me.id]: pack(round) });
    await kv.hSet(KEYS.outs(d), { [me.id]: packOut(t) });
    await kv.zAdd(KEYS.board(d), { member: me.id, score: boardScore(t) });
  }
  await kv.hSet(KEYS.names, { [me.id]: me.name });

  // the day's totals: every round and every letter delivered; and, from each player's FIRST round, which letters went in
  await kv.hIncrBy(KEYS.totals(d), 'rounds', 1);
  if (mark.delivered > 0) await kv.hIncrBy(KEYS.totals(d), 'letters', mark.delivered);
  if (first) {
    const went = t.marks.flatMap((m, n) => (m === 'miss' ? [] : [n]));
    await Promise.all([kv.hIncrBy(KEYS.totals(d), 'firsts', 1), ...went.map((n) => kv.hIncrBy(KEYS.totals(d), `in${n}`, 1))]);
  }

  // the album: the best on this map over all its days, and the day its stamp was first earned
  const wasRaw = json(await kv.hGet(KEYS.maps(me.id), round.world));
  const wasMark = markOf(wasRaw);
  const was: MapMark | undefined = wasMark && isRecord(wasRaw) ? { ...wasMark, day: typeof wasRaw.day === 'number' ? wasRaw.day : -1, rounds: typeof wasRaw.rounds === 'number' ? wasRaw.rounds : 1 } : undefined;
  const newBest = mark.points > 0 && mark.points > (was?.points ?? 0);
  const firstStamp = mark.postmarks >= 1 && (was?.postmarks ?? 0) < 1;
  const map: MapMark = { ...better(mark, was), day: was && was.day >= 0 ? was.day : mark.postmarks >= 1 ? d : -1, rounds: (was?.rounds ?? 0) + 1 };
  await kv.hSet(KEYS.maps(me.id), { [round.world]: JSON.stringify(map) });

  // the calendar, the streak and the post office: only a round finished on its own day
  let gained = 0;
  if (d === today) {
    const had = markOf(json(await kv.hGet(KEYS.days(me.id), `${d}`)));
    await kv.hSet(KEYS.days(me.id), { [`${d}`]: JSON.stringify(better(mark, had ?? undefined)) });
    gained = await deliverTo(kv, d, me.id, mark.delivered);
  }
  const [profile, crowd, office] = await Promise.all([profileOf(kv, me.id, today), crowdOf(kv, d, me.id), officeOn(kv, d, me.id)]);
  return { status: 200, body: { ok: true, why: '', newBest, firstStamp, profile, counted, crowd, office: { ...office, gained } } };
};

/** The line on the player's letter of a day. `raw` is `{ day, says }`. An empty line takes it off. */
export const writeLine = async (deps: Deps, raw: unknown): Promise<Answer<LineWire>> => {
  const kv = deps.kv;
  const me = await deps.player();
  if (!me) return { status: 401, body: { ok: false, why: 'sign in to write', says: '' } };
  if (!(await allow(kv, 'line', me.id, deps.now()))) return { status: 429, body: { ok: false, why: 'too many lines, wait a moment', says: '' } };
  if (!isRecord(raw) || typeof raw.day !== 'number' || typeof raw.says !== 'string') return { status: 400, body: { ok: false, why: 'not a line', says: '' } };
  const day = raw.day;
  if (!Number.isInteger(day) || day < 0 || day > dayOf(deps.now())) return { status: 400, body: { ok: false, why: 'no such day', says: '' } };
  if (raw.says.length > SAYS_MAX * 4) return { status: 413, body: { ok: false, why: 'too long', says: '' } };
  // a line belongs to a letter: no round on that day, no line
  if ((await kv.hGet(KEYS.rounds(day), me.id)) === undefined) return { status: 400, body: { ok: false, why: 'finish the ten letters first', says: '' } };
  // a line a moderator took off stays off for that day
  if ((await kv.hGet(KEYS.linesOff(day), me.id)) !== undefined) return { status: 400, body: { ok: false, why: 'removed by a moderator', says: '' } };
  const says = cleanLine(raw.says);
  if (!fitWords(says)) return { status: 400, body: { ok: false, why: 'try other words', says: '' } };
  if (says) await kv.hSet(KEYS.lines(day), { [me.id]: says });
  else await kv.hDel(KEYS.lines(day), [me.id]);
  return { status: 200, body: { ok: true, why: '', says } };
};

/**
 * A MODERATOR takes a player's line of a day off the board and the cover (routes/menu.ts and routes/forms.ts
 * are its only callers). `who` is a user name as the board prints it, with or without "u/". The player's
 * round, score and place stay exactly as they were; only the words go, and they cannot write another line
 * on that day.
 */
export const removeLine = async (kv: Kv, day: number, who: string): Promise<{ ok: boolean; why: string }> => {
  const name = who.trim().replace(/^\/?u\//i, '').toLowerCase();
  if (!name) return { ok: false, why: 'no user name given' };
  if (!Number.isInteger(day) || day < 0) return { ok: false, why: 'no such day' };
  const ids = Object.keys(await kv.hGetAll(KEYS.lines(day)));
  const names = ids.length ? await kv.hMGet(KEYS.names, ids) : [];
  const hit = ids.filter((_, i) => (names[i] ?? '').toLowerCase() === name);
  if (!hit.length) return { ok: false, why: `no line by u/${name} on day ${day + 1}` };
  await kv.hDel(KEYS.lines(day), hit);
  await kv.hSet(KEYS.linesOff(day), Object.fromEntries(hit.map((id) => [id, '1'])));
  return { ok: true, why: '' };
};

/**
 * The player's row of a day as a comment under that day's post, in the player's own name. `raw` is `{ day }`:
 * the client only ASKS; the text is written here from the stored outcome (shareCard in
 * src/game/rescueCommunity.ts: a title and a line chosen by how the letters were lost), so a comment can
 * never say anything the referee did not see. Once per player per day.
 */
export const postComment = async (deps: Deps, raw: unknown): Promise<Answer<CommentWire>> => {
  const kv = deps.kv;
  const now = deps.now();
  const me = await deps.player();
  if (!me) return { status: 401, body: { state: 'failed', why: 'sign in to comment' } };
  if (!(await allow(kv, 'comment', me.id, now))) return { status: 429, body: { state: 'failed', why: 'wait a moment' } };
  if (!isRecord(raw) || typeof raw.day !== 'number' || !Number.isInteger(raw.day) || raw.day < 0 || raw.day > dayOf(now)) return { status: 400, body: { state: 'failed', why: 'no such day' } };
  const day = raw.day;
  const mine = await rowOf(kv, day, me.id);
  if (!mine) return { status: 400, body: { state: 'failed', why: 'finish the ten letters first' } };
  const [dayPost, pin, f] = await Promise.all([kv.get(KEYS.day(day)), kv.get(KEYS.question(day)), frozenDay(kv, day)]);
  const postId = dayPost ?? deps.postId();
  if (!postId) return { status: 400, body: { state: 'failed', why: 'no post to comment on' } };
  const flag = KEYS.commented(me.id, day);
  if ((await kv.incrBy(flag, 1)) !== 1) return { status: 200, body: { state: 'already', why: '' } };
  const [line, profile] = await Promise.all([kv.hGet(KEYS.lines(day), me.id), profileOf(kv, me.id, dayOf(now))]);
  const text = shareCard({ day, world: f ? f.world : worldOfDay(day), says: shown(line) }, profile.streak, mine.t);
  try {
    // a result goes under the app's pinned question when the day has one; if that comment is gone, under the post
    if (pin) await deps.commentAs(pin, text).catch(() => deps.commentAs(postId, text));
    else await deps.commentAs(postId, text);
  } catch (error) {
    await kv.del(flag); // nothing was posted, so the player may try again
    console.error('pp comment failed:', error);
    return { status: 200, body: { state: 'failed', why: 'Reddit did not take the comment' } };
  }
  return { status: 200, body: { state: 'posted', why: '' } };
};

/* ---------- flair: the best stamp beside the player's name in the comments, only when they ask ---------- */

/** the flair of each map's stamp */
export const FLAIRS: Record<WorldId, string> = { earth: 'Tang Courier', sea: 'Lagoon Courier', moon: 'Moon Courier', orbit: 'Star Ring Courier', atlantis: 'Atlantis Courier', steam: 'Steam City Courier', beat: 'Beat City Courier' };
/**
 * The flair a record has earned: the map with the best stamp (a gold seal first, then postmarks, then points; a tie
 * goes to the map further up the ladder), or '' when no stamp is earned yet. A gold seal is named.
 */
export const flairOf = (profile: Profile): string => {
  let best: { id: WorldId; mark: MapMark } | null = null;
  for (const id of BUILT) {
    const mark = profile.maps[id];
    if (!mark || mark.postmarks < 1) continue;
    const was = best ? best.mark : null;
    if (!was || Number(mark.gold) - Number(was.gold) > 0 || (mark.gold === was.gold && (mark.postmarks > was.postmarks || (mark.postmarks === was.postmarks && mark.points >= was.points)))) best = { id, mark };
  }
  return best ? `${FLAIRS[best.id]}${best.mark.gold ? ' · Gold Seal' : ''}` : '';
};

/**
 * Sets the caller's user flair in this subreddit from their best stamp. OPT-IN ONLY: the one caller is the key
 * WEAR IT IN THE COMMENTS in the album; no round, visit or timer ever calls it, because it replaces whatever
 * flair the player had here. When Reddit refuses (no flair rights, flair turned off) the answer is a plain
 * `ok: false` with status 200: the game shows nothing and plays on.
 */
export const wearFlair = async (deps: Deps): Promise<Answer<FlairWire>> => {
  const kv = deps.kv;
  const now = deps.now();
  const me = await deps.player();
  if (!me) return { status: 401, body: { ok: false, why: 'sign in to wear a flair', text: '' } };
  if (!(await allow(kv, 'flair', me.id, now))) return { status: 429, body: { ok: false, why: 'wait a moment', text: '' } };
  const text = flairOf(await profileOf(kv, me.id, dayOf(now)));
  if (!text) return { status: 400, body: { ok: false, why: 'earn a stamp first', text: '' } };
  try {
    await deps.flairAs(me.name, text);
  } catch (error) {
    console.error('pp flair failed:', error);
    return { status: 200, body: { ok: false, why: 'Reddit did not set the flair', text: '' } };
  }
  await kv.set(KEYS.flair(me.id), text);
  return { status: 200, body: { ok: true, why: '', text } };
};
