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
import { FLOCK_NAMES, GUARDIAN_AT, LADDER_NOW, LADDER_OLD, LEVEL_MOST, LOST_MAPS, LOST_MOST, LOST_OFFICE, LOST_TRIES, NO_LOST, OFFICE_MOST, calendarOf, crossedBy, evergreenComment, flyAs, isLadder, lostLegal, lostOf, officeOf, pinnedComment, questionOf, replayAs, saveFlight, shareCard, weekOf } from '../../game/rescueCommunity';
import type { Flock, Frozen, LostLetter, LostOffer, LostWire, Milestone, Office, RescueWire, Stranger } from '../../game/rescueCommunity';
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
  /**
   * rewrites a comment the APP wrote (its pinned question, to append the day's chronicle); throws when Reddit refuses.
   * Left out: nothing is rewritten, and the chronicle is on the page only.
   */
  editComment?: (commentId: string, text: string) => Promise<void>;
  /** the Lost Letter Office on or off; left out, it is the shared switch LOST_OFFICE (the tests turn it off here) */
  lostOffice?: boolean;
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
  /** hash: day -> "world:seed:ladder", what the day was first served with (a day frozen before ladders has "world:seed") */
  cal: 'pp:cal',
  /**
   * hash: level (1 to 5) -> "player|ms|couriers": who crossed that community level of the day, set once (hSetNX)
   * by the round whose own atomic addition covered the level's goal
   */
  mile: (d: number) => `pp:mile:${d}`,
  /** hash: players a moderator took off the day's chronicle (the level stays crossed; it names A COURIER) */
  mileOff: (d: number) => `pp:mile:${d}:off`,
  /** THE EVERGREEN POST: the one post that always plays today. Its id is kept here and NOWHERE under `post`: it has no day. */
  evergreen: 'pp:evergreen',
  /** the app's pinned comment under the evergreen post */
  evergreenNote: 'pp:evergreen:q',
  /** hash: "player" -> how many players reported their line of the day; "player|reporter" -> 1 (one report each) */
  reports: (d: number) => `pp:lines:${d}:rep`,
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
  /* the Lost Letter Office (RESCUE MY LETTER) */
  /** hash: ticket -> a lost letter of the day as it stood when it was thrown, and its owner */
  lost: (d: number) => `pp:lost:${d}`,
  /** sorted set: the tickets still waiting, by when they were filed or last tried (the longest untouched first) */
  lostOpen: (d: number) => `pp:lost:${d}:open`,
  /** hash: player -> 1, once their first round of the day has been looked through for lost letters */
  lostBy: (d: number) => `pp:lost:${d}:by`,
  /** hash: ticket -> the rescuer, set once (hSetNX): the first verified save closes the letter */
  lostSaved: (d: number) => `pp:lost:${d}:saved`,
  /** hash: "ticket:rescuer" -> tries used */
  lostTries: (d: number) => `pp:lost:${d}:try`,
  /** hash: "day:letter" -> who delivered that letter of the player's, and whether they have been shown it */
  strangers: (u: string) => `pp:u:${u}:strangers`,
  /** hash: saved -> letters the player has saved for others */
  honours: (u: string) => `pp:u:${u}:honours`,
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
  report: [60, 4],
  comment: [60, 3],
  flair: [60, 3],
  lost: [60, 30],
  rescue: [10, 6],
  rescueDay: [86400, 90],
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
/** a record with no ladder was frozen before ladders were written down: it keeps the first one for good */
const frozenOf = (raw: string | undefined): Frozen | null => {
  const [world, seedRaw, ladderRaw] = (raw ?? '').split(':');
  const seed = Number(seedRaw);
  const ladder = ladderRaw === undefined ? LADDER_OLD : isLadder(ladderRaw) ? ladderRaw : LADDER_NOW;
  return world && knownWorld(world) && Number.isInteger(seed) ? { world, seed, ladder } : null;
};
/** a frozen day never changes, so it is read from Redis once per server and per store */
const frozen = new WeakMap<Kv, Map<number, Frozen>>();

/**
 * The map, seed and community ladder of a day, as it was FIRST SERVED. The first call for a day writes the calendar's values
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
      if ((await kv.hSetNX(KEYS.cal, `${d}`, `${c.world}:${c.seed}:${c.ladder}`)) === 0) break;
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

/** a stored milestone: who crossed the level, when, and how many couriers the day had by then */
const mileOf = (raw: string | undefined): { id: string; couriers: number } | null => {
  const [id, , n] = (raw ?? '').split('|');
  return id ? { id, couriers: Math.max(1, int(n)) } : null;
};
/**
 * THE CHRONICLE of a day: who crossed each community level, by user name. Only the id is stored; the name is read
 * here from the names the board already shows. A player a moderator took off the chronicle (or whose line of that
 * day a moderator removed), and a name that cannot be read, is '' (the page and the comment say A COURIER).
 */
export const chronicleOn = async (kv: Kv, day: number, u: string | null): Promise<Milestone[]> => {
  const raw = await kv.hGetAll(KEYS.mile(day));
  const rows: { level: number; id: string; couriers: number }[] = [];
  for (let level = 1; level <= LEVEL_MOST; level++) {
    const m = mileOf(raw[`${level}`]);
    if (m) rows.push({ level, ...m });
  }
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const [names, off, linesOff] = await Promise.all([kv.hMGet(KEYS.names, ids), kv.hMGet(KEYS.mileOff(day), ids), kv.hMGet(KEYS.linesOff(day), ids)]);
  return rows.map((r, i) => ({ level: r.level, who: off[i] || linesOff[i] ? '' : (names[i] ?? ''), couriers: r.couriers, you: !!u && r.id === u }));
};
/** the day's couriers as a flock: the names of the board's top rows (public already), and where the caller is among them */
const flockOn = async (kv: Kv, day: number, u: string | null, mine: boolean): Promise<Flock> => {
  const top = await kv.zRange(KEYS.board(day), 0, FLOCK_NAMES - 1, { reverse: true, by: 'rank' });
  const ids = top.map((m) => m.member);
  const names = ids.length ? await kv.hMGet(KEYS.names, ids) : [];
  return { top: ids.map((_, i) => names[i] ?? ''), you: u ? ids.indexOf(u) : -1, mine };
};

/**
 * The Global Post Office of a day (THE LIVING POSTCARD): each courier's best delivered of that day added up
 * (deliverTo), how many couriers, the community level that count has reached ON THE DAY'S OWN FROZEN LADDER, the
 * caller's own letters in it, the day before, the day's chronicle and its flock.
 */
export const officeOn = async (kv: Kv, day: number, u: string | null): Promise<Office> => {
  const [tot, before, mine, f, chronicle] = await Promise.all([
    kv.hGetAll(KEYS.totals(day)),
    day > 0 ? kv.hGetAll(KEYS.totals(day - 1)) : Promise.resolve<Record<string, string>>({}),
    u ? kv.hGet(KEYS.office(day), u) : Promise.resolve(undefined),
    frozenDay(kv, day),
    chronicleOn(kv, day, u),
  ]);
  const flock = await flockOn(kv, day, u, mine !== undefined);
  return officeOf(int(tot.office), int(tot.couriers), Math.min(OFFICE_MOST, int(mine)), { letters: int(before.office), couriers: int(before.couriers) }, true, { ladder: f ? f.ladder : LADDER_NOW, chronicle, flock });
};
export const weekOn = async (kv: Kv, day: number): Promise<Week> => {
  const w = await kv.hGetAll(KEYS.week(weekOf(day)));
  return { letters: int(w.letters), couriers: int(w.couriers) };
};

/**
 * A round finished on its own day reaches the post office. Only the RISE of the player's best of the day is
 * added, so practice never counts twice and nobody adds more than ten letters to a day. Answers with what
 * this round added (`gained`) and the day's total AS THE COUNTER ITSELF ANSWERED THIS ADDITION (`after`): the
 * levels this round crossed are read from that one number (crossedBy), never from reading the total back.
 * Two rounds of one player landing at once can at worst both count up to the ten.
 */
const deliverTo = async (kv: Kv, day: number, u: string, delivered: number): Promise<{ gained: number; after: number }> => {
  const week = weekOf(day);
  const fresh = (await kv.hSetNX(KEYS.office(day), u, '0')) === 1;
  if (fresh) {
    await kv.hIncrBy(KEYS.totals(day), 'couriers', 1);
    if ((await kv.hSetNX(KEYS.weekWho(week), u, '1')) === 1) await kv.hIncrBy(KEYS.week(week), 'couriers', 1);
  }
  const had = fresh ? 0 : int(await kv.hGet(KEYS.office(day), u));
  const want = Math.min(OFFICE_MOST, delivered) - had;
  if (want <= 0) return { gained: 0, after: 0 };
  const now = await kv.hIncrBy(KEYS.office(day), u, want);
  const over = Math.max(0, now - OFFICE_MOST);
  if (over > 0) await kv.hIncrBy(KEYS.office(day), u, -over);
  const gained = want - over;
  if (gained <= 0) return { gained: 0, after: 0 };
  const [after] = await Promise.all([kv.hIncrBy(KEYS.totals(day), 'office', gained), kv.hIncrBy(KEYS.week(week), 'letters', gained)]);
  return { gained, after };
};

/**
 * THE CHRONICLE IS WRITTEN: each level this addition crossed gets the player, once (hSetNX: a retry or a second
 * writer changes nothing). Answers with the levels crossed, lowest first.
 */
const writeChronicle = async (kv: Kv, day: number, f: Frozen, u: string, now: number, gained: number, after: number): Promise<number[]> => {
  const crossed = crossedBy(after, gained, f.ladder);
  if (!crossed.length) return crossed;
  const couriers = int(await kv.hGet(KEYS.totals(day), 'couriers'));
  for (const level of crossed) await kv.hSetNX(KEYS.mile(day), `${level}`, `${u}|${now}|${couriers}`);
  return crossed;
};
/**
 * The day's chronicle goes under the app's own pinned comments: the question under the day's post, and the note
 * under the evergreen post. The whole text is written again from the store each time. IT CONVERGES: two rounds that
 * cross levels at the same moment each read the chronicle before the other has written, and the older text can land
 * last; so after its rewrite each reads the chronicle once more, and writes again if it has grown meanwhile (the
 * one whose text was stale is the one that finds it longer). It never throws: when Reddit refuses, the chronicle is
 * still on the page.
 */
export const pinChronicle = async (deps: Deps, day: number, world: WorldId): Promise<void> => {
  const edit = deps.editComment;
  if (!edit) return;
  try {
    const [pin, note] = await Promise.all([deps.kv.get(KEYS.question(day)), deps.kv.get(KEYS.evergreenNote)]);
    if (!pin && !note) return;
    let lines = await chronicleOn(deps.kv, day, null);
    for (let turn = 0; turn < PIN_TURNS; turn++) {
      if (pin) await edit(pin, pinnedComment(world, lines)).catch((error: unknown) => console.error('pp chronicle comment failed:', error));
      if (note) await edit(note, evergreenComment(day, world, lines)).catch((error: unknown) => console.error('pp evergreen comment failed:', error));
      const now = await chronicleOn(deps.kv, day, null);
      if (now.length <= lines.length) return;
      lines = now;
    }
  } catch (error) {
    console.error('pp chronicle comment failed:', error);
  }
};
/** how many times one round may rewrite the pinned comments before it leaves the rest to the next crossing (a day has five levels) */
const PIN_TURNS = 3;

/** the best-placed line written on a day's letters, with its writer */
export const topLine = async (kv: Kv, day: number): Promise<TopLine | null> => {
  if (day < 0) return null;
  const top = await kv.zRange(KEYS.board(day), 0, 9, { reverse: true, by: 'rank' });
  if (!top.length) return null;
  const ids = top.map((m) => m.member);
  const [lines, names, reports] = await Promise.all([kv.hMGet(KEYS.lines(day), ids), kv.hMGet(KEYS.names, ids), kv.hMGet(KEYS.reports(day), ids)]);
  for (let i = 0; i < top.length; i++) {
    const says = int(reports[i]) < REPORTS_HIDE ? shown(lines[i]) : '';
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
  const evergreen = !!postId && postRaw === undefined && (await kv.get(KEYS.evergreen)) === postId;
  const u = me ? me.id : null;
  const cal = f ?? calendarOf(day);
  const [profile, crowd, yesterday, office, postOffice, week, lost] = await Promise.all([
    me ? profileOf(kv, me.id, day) : Promise.resolve<Profile>({ streak: 0, longest: 0, days: {}, maps: {} }),
    crowdOf(kv, day, u),
    topLine(kv, day - 1),
    officeOn(kv, day, u),
    // an archive post shows its own day as it ended, not today's bar
    postDay >= 0 && postDay < day ? officeOn(kv, postDay, u) : Promise.resolve(null),
    weekOn(kv, day),
    me && lostOn(deps) ? lostFor(kv, me, day) : Promise.resolve(null),
  ]);
  return {
    day,
    world: cal.world,
    nextWorld: worldOfDay(day + 1),
    opensNext: START + (day + 1) * DAY_MS,
    seed: cal.seed,
    postDay,
    evergreen,
    name: me ? me.name : '',
    signedIn: !!me,
    profile,
    crowd,
    yesterday,
    office,
    postOffice,
    question: questionOf(cal.world),
    week,
    // the Lost Letter Office: not sent at all while it is switched off (the page then shows nothing of it)
    ...(lost ? { lost } : {}),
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
    const [rounds, outs, lines, names, reports] = await Promise.all([kv.hMGet(KEYS.rounds(day), ids), kv.hMGet(KEYS.outs(day), ids), kv.hMGet(KEYS.lines(day), ids), kv.hMGet(KEYS.names, ids), kv.hMGet(KEYS.reports(day), ids)]);
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i] ?? '';
      const r = await rowFrom(kv, day, id, rounds[i], outs[i]);
      if (!r) continue;
      const mine = !!me && id === me.id;
      // nobody is sent another player's taps: the board shows how a round went, never how it was done
      // a line enough players reported is not shown to others until a moderator has looked (its writer still sees it)
      const says = mine || int(reports[i]) < REPORTS_HIDE ? shown(lines[i]) : '';
      rows.push({ id: mine ? 'me' : `row${i}`, who: names[i] ?? 'a courier', mine, says, taps: mine ? r.taps : [], t: r.t });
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
  let crossed: number[] = [];
  if (d === today) {
    const had = markOf(json(await kv.hGet(KEYS.days(me.id), `${d}`)));
    await kv.hSet(KEYS.days(me.id), { [`${d}`]: JSON.stringify(better(mark, had ?? undefined)) });
    const added = await deliverTo(kv, d, me.id, mark.delivered);
    gained = added.gained;
    // THE LIVING POSTCARD: the levels this round's own addition crossed, written into the day's chronicle
    crossed = await writeChronicle(kv, d, f, me.id, now, added.gained, added.after);
    if (crossed.length) await pinChronicle(deps, d, f.world);
  }
  // THE LOST LETTER OFFICE: the lost letters of a player's FIRST round of the day on today's map are filed (from the
  // stored row, never from anything sent), and the answer carries one letter of somebody else's to save
  let offer: LostOffer | null = null;
  if (lostOn(deps) && d === today) {
    if (first) await fileLost(kv, d, f, me.id, now);
    offer = await offerFor(kv, me, today);
  }
  const [profile, crowd, office] = await Promise.all([profileOf(kv, me.id, today), crowdOf(kv, d, me.id), officeOn(kv, d, me.id)]);
  return { status: 200, body: { ok: true, why: '', newBest, firstStamp, profile, counted, crowd, office: { ...office, gained, crossed }, ...(lostOn(deps) && d === today ? { offer } : {}) } };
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

/** distinct players whose report takes a line off the board for everybody else, until a moderator looks */
export const REPORTS_HIDE = 2;
/**
 * A PLAYER REPORTS A LINE written on somebody's letter. `raw` is `{ day, who }`: the user name as the board shows it.
 * One report per reporter per line; nobody reports their own. The count is kept for the moderators (their "remove a
 * player's line" form lists the day's reported names); at REPORTS_HIDE distinct reporters the line is no longer shown
 * to others. Nothing else of the player changes: their round, score and place stay.
 */
export const reportLine = async (deps: Deps, raw: unknown): Promise<Answer<{ ok: boolean; why: string }>> => {
  const kv = deps.kv;
  const me = await deps.player();
  if (!me) return { status: 401, body: { ok: false, why: 'sign in to report' } };
  if (!(await allow(kv, 'report', me.id, deps.now()))) return { status: 429, body: { ok: false, why: 'wait a moment' } };
  if (!isRecord(raw) || typeof raw.day !== 'number' || typeof raw.who !== 'string' || raw.who.length > 60) return { status: 400, body: { ok: false, why: 'not a report' } };
  const day = raw.day;
  if (!Number.isInteger(day) || day < 0 || day > dayOf(deps.now())) return { status: 400, body: { ok: false, why: 'no such day' } };
  const name = raw.who.trim().replace(/^\/?u\//i, '').toLowerCase();
  const ids = Object.keys(await kv.hGetAll(KEYS.lines(day)));
  const names = ids.length ? await kv.hMGet(KEYS.names, ids) : [];
  const hit = ids.filter((id, i) => id !== me.id && (names[i] ?? '').toLowerCase() === name);
  if (!name || !hit.length) return { status: 400, body: { ok: false, why: 'no such line' } };
  for (const id of hit) if ((await kv.hSetNX(KEYS.reports(day), `${id}|${me.id}`, '1')) === 1) await kv.hIncrBy(KEYS.reports(day), id, 1);
  return { status: 200, body: { ok: true, why: '' } };
};
/** the day's reported lines for a moderator, as one sentence: "Reported on day 6: u/ann (2), u/bob (1)." ('' when there are none) */
export const reportedOn = async (kv: Kv, day: number): Promise<string> => {
  const all = Object.entries(await kv.hGetAll(KEYS.reports(day))).filter(([k]) => !k.includes('|'));
  if (!all.length) return '';
  const ids = all.map(([k]) => k);
  const [names, lines] = await Promise.all([kv.hMGet(KEYS.names, ids), kv.hMGet(KEYS.lines(day), ids)]);
  const rows = all.flatMap(([, v], i) => (lines[i] ? [`u/${names[i] ?? '?'} (${int(v)})`] : []));
  return rows.length ? `Reported on day ${day + 1}: ${rows.join(', ')}.` : '';
};

/**
 * A MODERATOR takes a player's NAME off a day's chronicle (the same form as removeLine). The level stays crossed and
 * the day's count is untouched: the line of the chronicle then names A COURIER. Their round, score and place stay.
 */
export const hideFromChronicle = async (kv: Kv, day: number, who: string): Promise<{ ok: boolean; why: string }> => {
  const name = who.trim().replace(/^\/?u\//i, '').toLowerCase();
  if (!name) return { ok: false, why: 'no user name given' };
  if (!Number.isInteger(day) || day < 0) return { ok: false, why: 'no such day' };
  const ids = [...new Set(Object.values(await kv.hGetAll(KEYS.mile(day))).flatMap((v) => mileOf(v)?.id ?? []))];
  const names = ids.length ? await kv.hMGet(KEYS.names, ids) : [];
  const hit = ids.filter((_, i) => (names[i] ?? '').toLowerCase() === name);
  if (!hit.length) return { ok: false, why: `u/${name} is not in the chronicle of day ${day + 1}` };
  await kv.hSet(KEYS.mileOff(day), Object.fromEntries(hit.map((id) => [id, '1'])));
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
  const [dayPost, dayPin, f, ever, everPin] = await Promise.all([kv.get(KEYS.day(day)), kv.get(KEYS.question(day)), frozenDay(kv, day), kv.get(KEYS.evergreen), kv.get(KEYS.evergreenNote)]);
  // asked from the evergreen post (which plays today), today's result goes under THAT post, where the player is
  const here = !!ever && deps.postId() === ever && day === dayOf(now);
  const postId = here ? ever : (dayPost ?? deps.postId());
  const pin = here ? everPin : dayPin;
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

/** the flair table's entry for a LETTER GUARDIAN: worn after the stamp's own flair */
export const GUARDIAN_FLAIR = 'Letter Guardian';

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
  const stamp = flairOf(await profileOf(kv, me.id, dayOf(now)));
  // a LETTER GUARDIAN (three letters saved for others) wears that beside the stamp
  const text = stamp && lostOn(deps) && int(await kv.hGet(KEYS.honours(me.id), 'saved')) >= GUARDIAN_AT ? `${stamp} · ${GUARDIAN_FLAIR}` : stamp;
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

/* ---------- THE LOST LETTER OFFICE: RESCUE MY LETTER ---------- */
// A letter lost in a player's first round of the day waits here for somebody else to deliver it: one throw, one
// tap, the same throw and the same open pigeonholes its owner had. Everything is behind lostOn(); a save changes
// the owner's album (a postmark) and the rescuer's count, and NOTHING else: no score, no board row, no post office.

const lostOn = (deps: Deps): boolean => deps.lostOffice ?? LOST_OFFICE;
const MISS_KINDS: Miss[] = ['ground', 'over', 'away', 'shut', 'eaten', 'hull'];
/** a filed letter: the state the SERVER froze from the owner's stored round, under which rules, and whose it is */
type Filed = LostLetter & { v: number; world: WorldId; seed: number; owner: string };
const filedOf = (raw: unknown): Filed | null => {
  if (!isRecord(raw) || typeof raw.owner !== 'string' || typeof raw.world !== 'string' || !knownWorld(raw.world)) return null;
  const v = whole(raw.v);
  const seed = whole(raw.seed);
  const n = whole(raw.n);
  const mask = whole(raw.mask);
  const tap = whole(raw.tap);
  const how = MISS_KINDS.find((k) => k === raw.how);
  if (v === null || seed === null || n === null || mask === null || tap === null || !how) return null;
  const l: LostLetter = { n, mask, fresh: raw.fresh === true, tap, how };
  return lostLegal(l) ? { ...l, v, world: raw.world, seed, owner: raw.owner } : null;
};
/** a filed letter can still be played: these rules, a map that takes part, and the day still frozen as it was filed */
const stillGood = (e: Filed | null, f: Frozen | null): e is Filed => !!e && !!f && e.v === RULES && LOST_MAPS.includes(e.world) && e.world === f.world && e.seed === f.seed;

/**
 * Files the lost letters of the player's row of day `d`: called once, for their first round of that day. What is
 * filed is read back from the STORE (the round the referee accepted and the outcome written beside it) and flown
 * again here; no client number reaches it. At most LOST_MOST letters, the latest ones.
 */
const fileLost = async (kv: Kv, d: number, f: Frozen, u: string, now: number): Promise<number> => {
  if (!LOST_MAPS.includes(f.world)) return 0;
  // one filing per player per day, whatever else arrives at the same moment
  if ((await kv.hSetNX(KEYS.lostBy(d), u, '1')) !== 1) return 0;
  const [packed, out] = await Promise.all([kv.hGet(KEYS.rounds(d), u), kv.hGet(KEYS.outs(d), u)]);
  const round = unpack(json(packed));
  const t = outOf(json(out));
  if (!round || !t || round.day !== d) return 0;
  const lost = lostOf(round, f.world, f.seed, t).slice(-LOST_MOST);
  for (const l of lost) {
    const id = `${d}.${await kv.hIncrBy(KEYS.totals(d), 'lostSeq', 1)}`;
    const filed: Filed = { ...l, v: RULES, world: f.world, seed: f.seed, owner: u };
    await kv.hSet(KEYS.lost(d), { [id]: JSON.stringify(filed) });
    await kv.zAdd(KEYS.lostOpen(d), { member: id, score: now });
  }
  return lost.length;
};

/** how many waiting tickets one offer looks through */
const OFFER_LOOK = 40;
/**
 * ONE lost letter of somebody else's for this player to save, or null. Only for a player who has a row today.
 * Today's letters first (the longest untouched first), then yesterday's that nobody saved. Never the caller's own,
 * never one already saved, never one the caller has used their tries on. A ticket that can no longer be played
 * (other rules, the day frozen otherwise, saved) is taken off the waiting list quietly.
 */
const offerFor = async (kv: Kv, me: Player, today: number): Promise<LostOffer | null> => {
  if ((await kv.hGet(KEYS.rounds(today), me.id)) === undefined) return null;
  for (const d of [today, today - 1]) {
    if (d < 0) continue;
    const f = await frozenDay(kv, d);
    const ids = (await kv.zRange(KEYS.lostOpen(d), 0, OFFER_LOOK - 1, { by: 'rank' })).map((m) => m.member);
    if (!ids.length) continue;
    const [raws, saved, tries] = await Promise.all([kv.hMGet(KEYS.lost(d), ids), kv.hMGet(KEYS.lostSaved(d), ids), kv.hMGet(KEYS.lostTries(d), ids.map((id) => `${id}:${me.id}`))]);
    const stale: string[] = [];
    let pick: { id: string; e: Filed; used: number } | null = null;
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i] ?? '';
      const e = filedOf(json(raws[i]));
      if (!stillGood(e, f) || saved[i]) {
        stale.push(id);
        continue;
      }
      const used = int(tries[i]);
      if (!pick && e.owner !== me.id && used < LOST_TRIES) pick = { id, e, used };
    }
    if (stale.length) await kv.zRem(KEYS.lostOpen(d), stale);
    if (!pick) continue;
    const who = (await kv.hGet(KEYS.names, pick.e.owner)) ?? 'a courier';
    const { n, mask, fresh, tap, how, world, seed } = pick.e;
    return { id: pick.id, day: d, world, seed, n, mask, fresh, tap, how, who, left: LOST_TRIES - pick.used, sample: false };
  }
  return null;
};

const strangerOf = (key: string, raw: unknown): (Stranger & { seen: boolean }) | null => {
  const [dRaw, nRaw] = key.split(':');
  const day = Number(dRaw);
  const n = Number(nRaw);
  if (!isRecord(raw) || typeof raw.by !== 'string' || typeof raw.world !== 'string' || !knownWorld(raw.world) || !Number.isInteger(day) || !Number.isInteger(n)) return null;
  return { day, n, world: raw.world, by: raw.by, sample: false, seen: raw.seen === true };
};
/** the player's side of the office: letters they saved, the postmarks strangers left on theirs (newest first), and one letter to save */
export const lostFor = async (kv: Kv, me: Player, today: number): Promise<LostWire> => {
  const [saved, raw, offer] = await Promise.all([kv.hGet(KEYS.honours(me.id), 'saved'), kv.hGetAll(KEYS.strangers(me.id)), offerFor(kv, me, today)]);
  const all: (Stranger & { seen: boolean })[] = [];
  for (const [k, v] of Object.entries(raw)) {
    const s = strangerOf(k, json(v));
    if (s) all.push(s);
  }
  all.sort((a, b) => b.day - a.day || b.n - a.n);
  const plain = (s: Stranger & { seen: boolean }): Stranger => ({ day: s.day, n: s.n, world: s.world, by: s.by, sample: false });
  return { saved: int(saved), strangers: all.slice(0, 40).map(plain), news: all.filter((s) => !s.seen).slice(0, 5).map(plain), offer };
};

/** GET /lost: the office as it stands for the caller (nothing at all when it is switched off or nobody is signed in) */
export const lostNow = async (deps: Deps): Promise<Answer<LostWire>> => {
  const me = await deps.player();
  if (!me || !lostOn(deps)) return { status: 200, body: NO_LOST };
  if (!(await allow(deps.kv, 'lost', me.id, deps.now()))) return { status: 429, body: NO_LOST };
  return { status: 200, body: await lostFor(deps.kv, me, dayOf(deps.now())) };
};

/** POST /lost/seen: the owner has been shown their new postmarks; they stay in the album and are not announced again */
export const seeStrangers = async (deps: Deps): Promise<Answer<{ ok: boolean }>> => {
  const me = await deps.player();
  if (!me || !lostOn(deps)) return { status: 200, body: { ok: false } };
  if (!(await allow(deps.kv, 'lost', me.id, deps.now()))) return { status: 429, body: { ok: false } };
  const raw = await deps.kv.hGetAll(KEYS.strangers(me.id));
  const seen: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) {
    const s = strangerOf(k, json(v));
    if (s && !s.seen) seen[k] = JSON.stringify({ world: s.world, by: s.by, seen: true });
  }
  if (Object.keys(seen).length) await deps.kv.hSet(KEYS.strangers(me.id), seen);
  return { status: 200, body: { ok: true } };
};

const TICKET = /^(\d{1,6})\.(\d{1,9})$/;
/**
 * POST /rescue, body `{ id, tap }`: ONE TRY at a lost letter. The ticket names a letter the server filed; the
 * only thing believed from the caller is the tap step, and the letter is flown once from the filed state with it
 * (saveFlight: the owner's throw, the owner's open pigeonholes). The first try that delivers claims the letter
 * with hSetNX, so of two saves at the same moment exactly one is kept. A save writes the owner's postmark and the
 * rescuer's count; it never touches the owner's round, outcome, board score or post office count.
 */
export const rescueLetter = async (deps: Deps, raw: unknown): Promise<Answer<RescueWire>> => {
  const kv = deps.kv;
  const now = deps.now();
  const none = (state: RescueWire['state'], why: string): RescueWire => ({ state, why, left: 0, saved: 0, next: null });
  const me = await deps.player();
  if (!me) return { status: 401, body: none('closed', 'sign in first') };
  if (!lostOn(deps)) return { status: 200, body: none('closed', '') };
  if (!(await allow(kv, 'rescue', me.id, now)) || !(await allow(kv, 'rescueDay', me.id, now))) return { status: 429, body: none('closed', 'too fast, wait') };
  const m = isRecord(raw) && typeof raw.id === 'string' ? TICKET.exec(raw.id) : null;
  const tap = isRecord(raw) ? whole(raw.tap) : null;
  if (!m || !isRecord(raw) || typeof raw.id !== 'string' || tap === null || tap < -1 || tap > 2000) return { status: 400, body: none('closed', 'not a rescue') };
  const id = raw.id;
  const d = Number(m[1]);
  const today = dayOf(now);
  const [mine, had] = await Promise.all([kv.hGet(KEYS.rounds(today), me.id), kv.hGet(KEYS.honours(me.id), 'saved')]);
  const count = int(had);
  const closed = async (state: RescueWire['state'], why = ''): Promise<Answer<RescueWire>> => ({ status: 200, body: { state, why, left: 0, saved: count, next: await offerFor(kv, me, today) } });
  // only today's letters and yesterday's are on offer, and only to somebody who has played today
  if ((d !== today && d !== today - 1) || mine === undefined) return { status: 200, body: { ...none('closed', ''), saved: count } };
  const [e, f] = await Promise.all([kv.hGet(KEYS.lost(d), id).then((x) => filedOf(json(x))), frozenDay(kv, d)]);
  // other rules, or the day frozen otherwise than when it was filed: the offer closes quietly
  if (!stillGood(e, f)) {
    await kv.zRem(KEYS.lostOpen(d), [id]);
    return closed('closed');
  }
  if (e.owner === me.id) return { status: 400, body: { ...none('closed', 'that letter is your own'), saved: count } };
  if ((await kv.hGet(KEYS.lostSaved(d), id)) !== undefined) return closed('taken');
  const used = await kv.hIncrBy(KEYS.lostTries(d), `${id}:${me.id}`, 1);
  if (used > LOST_TRIES) return closed('spent');
  // THE REFEREE OF A RESCUE: one flight, from the filed state, with the tap that was sent
  if (saveFlight(e.world, e.seed, e, tap).kind !== 'in') {
    const left = LOST_TRIES - used;
    // a letter just tried goes to the back of the waiting list, so the next rescuer is shown another first
    if ((await kv.hGet(KEYS.lostSaved(d), id)) === undefined) await kv.zAdd(KEYS.lostOpen(d), { member: id, score: now });
    return { status: 200, body: { state: 'missed', why: '', left, saved: count, next: left > 0 ? null : await offerFor(kv, me, today) } };
  }
  // the claim: set only if nobody has it yet
  if ((await kv.hSetNX(KEYS.lostSaved(d), id, me.id)) !== 1) return closed('taken');
  await kv.zRem(KEYS.lostOpen(d), [id]);
  await kv.hSet(KEYS.names, { [me.id]: me.name });
  const [saved] = await Promise.all([
    kv.hIncrBy(KEYS.honours(me.id), 'saved', 1),
    kv.hSet(KEYS.strangers(e.owner), { [`${d}:${e.n}`]: JSON.stringify({ world: e.world, by: me.name, seen: false }) }),
    kv.hIncrBy(KEYS.totals(d), 'saved', 1),
  ]);
  return { status: 200, body: { state: 'saved', why: '', left: 0, saved, next: await offerFor(kv, me, today) } };
};
