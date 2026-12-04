// Pigeon Post on Reddit: the post office. Everything a player's round becomes on the server is decided here,
// and nothing here trusts a number a client sent: a round arrives as ten tap steps, the REFEREE
// (replay() in src/game/rescueRecord.ts, the same flight code judge() uses) flies the day's ten letters with
// them, and only what the referee worked out is stored or shown to anyone.
// No Devvit import in this file: it talks to a `Kv` (./kv.ts), so the tests run it against a fake one.
// The routes that call it are ../routes/pp.ts; the plan it follows is docs/design/SERVER-RESCUE.md.
import { LETTERS } from '../../game/rescue';
import type { WorldId } from '../../game/rescue';
import { DAY_MS, SAYS_MAX, START, boardScore, dayOf, pack, rank, replay, seedOf, shareText, unpack, worldOfDay } from '../../game/rescueRecord';
import type { DayRound, Replayed } from '../../game/rescueRecord';
import { better, isRecord, isWorld, markOf, streakOf } from '../../proto/rescue/store';
import type { BoardWire, CommentWire, DayMark, LineWire, MapMark, Presence, Profile, RoundWire, RowWire, TodayWire, TopLine } from '../../proto/rescue/store';
import type { Kv } from './kv';

/** the signed-in player: Reddit's id (t2_...) and user name */
export type Player = { id: string; name: string };
export type Deps = {
  kv: Kv;
  now: () => number;
  /** who is asking, or null when signed out */
  player: () => Promise<Player | null>;
  /** the post the page was opened in */
  postId: () => string | undefined;
  /** puts `text` under post `postId` AS THE PLAYER who is asking; throws when Reddit refuses */
  commentAs: (postId: string, text: string) => Promise<void>;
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
  /** hash: counters of the day (rounds, letters, firsts, in0..in9) */
  totals: (d: number) => `pp:tot:${d}`,
  /** hash: player -> user name */
  names: 'pp:names',
  days: (u: string) => `pp:u:${u}:days`,
  maps: (u: string) => `pp:u:${u}:maps`,
  commented: (u: string, d: number) => `pp:u:${u}:commented:${d}`,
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

/** replays cost ten flights each; a board asks for the same fifty again and again, so the last few hundred are kept */
const replays = new Map<string, Replayed>();
const replayed = (packed: string): { round: DayRound; t: Replayed } | null => {
  const round = unpack(json(packed));
  if (!round) return null;
  const had = replays.get(packed);
  if (had) return { round, t: had };
  const t = replay(round);
  if (!t.legal) return null;
  if (replays.size >= 400) replays.clear();
  replays.set(packed, t);
  return { round, t };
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

/** the best-placed line written on a day's letters, with its writer */
export const topLine = async (kv: Kv, day: number): Promise<TopLine | null> => {
  if (day < 0) return null;
  const top = await kv.zRange(KEYS.board(day), 0, 9, { reverse: true, by: 'rank' });
  if (!top.length) return null;
  const ids = top.map((m) => m.member);
  const [lines, names] = await Promise.all([kv.hMGet(KEYS.lines(day), ids), kv.hMGet(KEYS.names, ids)]);
  for (let i = 0; i < top.length; i++) {
    const says = cleanLine(lines[i] ?? '');
    if (says) return { who: names[i] ?? 'a courier', says, points: Math.floor((top[i]?.score ?? 0) / 1e7) };
  }
  return null;
};

export const todayFor = async (deps: Deps): Promise<TodayWire> => {
  const day = dayOf(deps.now());
  const postId = deps.postId();
  const [me, postRaw] = await Promise.all([deps.player(), postId ? deps.kv.get(KEYS.post(postId)) : Promise.resolve(undefined)]);
  const postDay = postRaw === undefined ? -1 : Math.min(day, int(postRaw));
  const [profile, crowd, yesterday] = await Promise.all([
    me ? profileOf(deps.kv, me.id, day) : Promise.resolve<Profile>({ streak: 0, longest: 0, days: {}, maps: {} }),
    crowdOf(deps.kv, day, me ? me.id : null),
    topLine(deps.kv, day - 1),
  ]);
  return {
    day,
    world: worldOfDay(day),
    nextWorld: worldOfDay(day + 1),
    opensNext: START + (day + 1) * DAY_MS,
    seed: seedOf(day),
    postDay,
    name: me ? me.name : '',
    signedIn: !!me,
    profile,
    crowd,
    yesterday,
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
    const [rounds, lines, names] = await Promise.all([kv.hMGet(KEYS.rounds(day), ids), kv.hMGet(KEYS.lines(day), ids), kv.hMGet(KEYS.names, ids)]);
    ids.forEach((id, i) => {
      const r = replayed(rounds[i] ?? '');
      if (!r || r.round.day !== day) return;
      const mine = !!me && id === me.id;
      // nobody is sent another player's taps: the board shows how a round went, never how it was done
      rows.push({ id: mine ? 'me' : `row${i}`, who: names[i] ?? 'a courier', mine, says: cleanLine(lines[i] ?? ''), taps: mine ? r.round.taps : [], t: r.t });
    });
  }
  rows.sort((a, b) => rank(a.t, b.t));
  return { day, world: worldOfDay(day), rows, crowd: await crowdOf(kv, day, me ? me.id : null) };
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
  // THE REFEREE: the day's ten letters are flown again from the day's seed with these ten taps
  const t = replay(round);
  if (!t.legal) return { status: 400, body: refused(t.why || 'not a round', NO_PROFILE, NO_CROWD) };
  if (round.day > today) return { status: 400, body: refused('day not here yet', NO_PROFILE, NO_CROWD) };
  const d = round.day;
  const mark = markOfScore(t);

  // the board: the first round of the day makes the row, a better one replaces it, any other is practice
  const old = replayed((await kv.hGet(KEYS.rounds(d), me.id)) ?? '');
  const first = !old;
  const counted = !old || rank(t, old.t) < 0;
  if (counted) {
    await kv.hSet(KEYS.rounds(d), { [me.id]: pack(round) });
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

  // the calendar and the streak: only a round finished on its own day
  if (d === today) {
    const had = markOf(json(await kv.hGet(KEYS.days(me.id), `${d}`)));
    await kv.hSet(KEYS.days(me.id), { [`${d}`]: JSON.stringify(better(mark, had ?? undefined)) });
  }
  const [profile, crowd] = await Promise.all([profileOf(kv, me.id, today), crowdOf(kv, d, me.id)]);
  return { status: 200, body: { ok: true, why: '', newBest, firstStamp, profile, counted, crowd } };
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
  const says = cleanLine(raw.says);
  if (says) await kv.hSet(KEYS.lines(day), { [me.id]: says });
  else await kv.hDel(KEYS.lines(day), [me.id]);
  return { status: 200, body: { ok: true, why: '', says } };
};

/**
 * The player's row of a day as a comment under that day's post, in the player's own name. `raw` is `{ day }`:
 * the client only ASKS; the text is written here from the stored round (shareText), so a comment can never
 * say anything the referee did not see. Once per player per day.
 */
export const postComment = async (deps: Deps, raw: unknown): Promise<Answer<CommentWire>> => {
  const kv = deps.kv;
  const now = deps.now();
  const me = await deps.player();
  if (!me) return { status: 401, body: { state: 'failed', why: 'sign in to comment' } };
  if (!(await allow(kv, 'comment', me.id, now))) return { status: 429, body: { state: 'failed', why: 'wait a moment' } };
  if (!isRecord(raw) || typeof raw.day !== 'number' || !Number.isInteger(raw.day) || raw.day < 0 || raw.day > dayOf(now)) return { status: 400, body: { state: 'failed', why: 'no such day' } };
  const day = raw.day;
  const mine = replayed((await kv.hGet(KEYS.rounds(day), me.id)) ?? '');
  if (!mine) return { status: 400, body: { state: 'failed', why: 'finish the ten letters first' } };
  const postId = (await kv.get(KEYS.day(day))) ?? deps.postId();
  if (!postId) return { status: 400, body: { state: 'failed', why: 'no post to comment on' } };
  const flag = KEYS.commented(me.id, day);
  if ((await kv.incrBy(flag, 1)) !== 1) return { status: 200, body: { state: 'already', why: '' } };
  const [line, profile] = await Promise.all([kv.hGet(KEYS.lines(day), me.id), profileOf(kv, me.id, dayOf(now))]);
  const text = shareText({ ...mine.round, says: cleanLine(line ?? '') }, profile.streak, mine.t);
  try {
    await deps.commentAs(postId, text);
  } catch (error) {
    await kv.del(flag); // nothing was posted, so the player may try again
    console.error('pp comment failed:', error);
    return { status: 200, body: { state: 'failed', why: 'Reddit did not take the comment' } };
  }
  return { status: 200, body: { state: 'posted', why: '' } };
};
