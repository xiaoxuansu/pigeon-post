// Pigeon Post, the rescue game: the day, the record of a round, and what can be read out of one.
// No browser here. A round is only (day, map, ten tap steps, the line on the letter); the letters of the
// day come from the day's seed, and everything shown about a round (points, postmarks, the ten squares,
// the comment, the place on the board) is worked out again by flying it. The page and a server use this
// same file, so neither can be told a number the rules did not produce.
import { HOLES, LETTERS, ORDER, ROTATION, TURN, WORLDS, emptyScore, flight, slotOf, tally, throwFor } from './rescue';
import type { Miss, Score, WorldId } from './rescue';

/** the rules these records were made under: a record with another number is not replayed */
export const RULES = 6;

/* ---------- the calendar ---------- */

/** Day 1 of the route: midnight UTC. Until day TURN, day d (from 0) played the old ladder of four round and round; from TURN on the
 * six maps of ROTATION go round, starting on Chang'an. A day that has been played keeps its map for good (the server freezes it). */
export const START = Date.UTC(2026, 11, 1);
export const DAY_MS = 86400000;
export const dayOf = (now: number): number => Math.max(0, Math.floor((now - START) / DAY_MS));
export const worldOfDay = (day: number): WorldId =>
  (day < TURN ? ORDER[((day % ORDER.length) + ORDER.length) % ORDER.length] : ROTATION[(day - TURN + 1) % ROTATION.length]) ?? 'earth';
/** how far back or ahead a map's day is looked for: two rounds of the rotation */
const REACH = ROTATION.length * 2;
/** the seed of a day's ten letters: the day itself, kept above zero (zero is the level as written) */
export const seedOf = (day: number): number => day + 1;
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
/** the date of a day of the route, as a postmark would print it: 3 DEC 2026 */
export const dateOf = (day: number, year = true): string => {
  const d = new Date(START + day * DAY_MS);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()] ?? ''}${year ? ` ${d.getUTCFullYear()}` : ''}`;
};
/** the most recent day up to `today` on which this map was the day's map, or -1 if its day has not come yet */
export const lastDayOf = (id: WorldId, today: number): number => {
  for (let d = today; d >= 0 && d > today - REACH; d--) if (worldOfDay(d) === id) return d;
  return -1;
};
/** how many days until this map is the day's map again (0 = today) */
export const daysUntil = (id: WorldId, today: number): number => {
  for (let k = 0; k < REACH; k++) if (worldOfDay(today + k) === id) return k;
  return 0;
};

/* ---------- the record ---------- */

/** One finished round. `taps[n]` is the whole step at which letter n was tapped, or -1. This is all a client sends. */
export type DayRound = { v: number; day: number; world: WorldId; taps: number[]; says: string };
/** how each of the ten letters went */
export type Mark = 'in' | 'perfect' | 'lucky' | 'miss';
export type Replayed = {
  /** true when the round is one the rules could have produced: these rules, a real day, that day's map, ten taps that are whole steps */
  legal: boolean;
  why: string;
  score: Score;
  marks: Mark[];
  /** for each missed letter how it was lost, '' for one that went in */
  lost: (Miss | '')[];
  /** the tap steps of the delivered letters, added up: the last tie-break (an earlier rescue is the bolder one) */
  tapSum: number;
};
export const SAYS_MAX = 60;
/** any map the rules know: one that has no day of its own yet (a practice map) is a world all the same */
const isWorld = (s: unknown): s is WorldId => typeof s === 'string' && Object.hasOwn(WORLDS, s);

/** The referee, with the story of each letter kept: flies the day's ten letters with these taps. */
export const replay = (r: DayRound): Replayed => {
  const none: Replayed = { legal: false, why: '', score: emptyScore(), marks: [], lost: [], tapSum: 0 };
  if (r.v !== RULES) return { ...none, why: 'made under other rules' };
  if (!Number.isInteger(r.day) || r.day < 0 || r.day > 100000) return { ...none, why: 'no such day' };
  if (r.world !== worldOfDay(r.day)) return { ...none, why: 'not the map of that day' };
  if (r.taps.length !== LETTERS) return { ...none, why: 'a round is ten letters' };
  for (const t of r.taps) if (!Number.isInteger(t) || t < -1 || t > 2000) return { ...none, why: 'a tap that is not a whole step' };
  const w = WORLDS[r.world];
  const seed = seedOf(r.day);
  let open = Array.from({ length: HOLES }, () => true);
  const score = emptyScore();
  const marks: Mark[] = [];
  const lost: (Miss | '')[] = [];
  let combo = 0;
  let tapSum = 0;
  let fresh = false;
  for (let n = 0; n < LETTERS; n++) {
    const at = r.taps[n] ?? -1;
    const k = slotOf(n, fresh);
    const e = flight(w, k, throwFor(w, k, open, seed).launch, at, open).end;
    const t = tally(score, combo, open, e);
    combo = t.combo;
    open = t.open;
    fresh = t.flushed;
    if (e.kind === 'in') {
      marks.push(e.perfect ? 'perfect' : e.lucky ? 'lucky' : 'in');
      lost.push('');
      tapSum += Math.max(0, at);
    } else {
      marks.push('miss');
      lost.push(e.where);
    }
  }
  return { legal: true, why: '', score, marks, lost, tapSum };
};

/** How two rounds on the same day are ranked: more points, then more perfects, then the earlier taps. */
export const rank = (a: Replayed, b: Replayed): number => b.score.points - a.score.points || b.score.perfect - a.score.perfect || a.tapSum - b.tapSum;
/** One number that sorts the same way (bigger is better), for a sorted set on a server. Points stay under a million and tap sums under 100,000. */
export const boardScore = (t: Replayed): number => t.score.points * 1e7 + Math.min(99, t.score.perfect) * 1e5 + (99999 - Math.min(99999, t.tapSum));

/** A round as a short string, and back. */
export const pack = (r: DayRound): string => JSON.stringify([r.v, r.day, r.world, r.taps, r.says]);
export const unpack = (raw: unknown): DayRound | null => {
  if (!Array.isArray(raw)) return null;
  const [v, day, world, list, says]: unknown[] = raw;
  if (typeof v !== 'number' || typeof day !== 'number' || !isWorld(world) || !Array.isArray(list)) return null;
  const taps: number[] = [];
  for (const t of list) {
    if (typeof t !== 'number') return null;
    taps.push(t);
  }
  return { v, day, world, taps, says: typeof says === 'string' ? says.trim().slice(0, SAYS_MAX) : '' };
};

/* ---------- ranks, stamps and their stories ---------- */

/** Three ranks, one per postmark, in the spirit of the owner's 送达 / 精准邮差 / 有本事再送一次; and the rare gold seal above them. */
export const rankName = (s: Score): string => (s.gold ? 'GOLD SEAL!' : s.postmarks === 3 ? 'DO THAT AGAIN!' : s.postmarks === 2 ? 'SHARP COURIER' : s.postmarks === 1 ? 'DELIVERED' : 'RETURN TO SENDER');

/**
 * Each map's stamp. `story` is the one short line shown when the stamp is earned (the page breaks it into two
 * or three rows of type); `note` is the album's line about the place. `claim` says what kind of sentence the
 * note is, so nothing invented is ever dressed as history: 'said' = a tradition reported as one, 'true' = a
 * checkable fact (anything made up beside it is called made up), 'fiction' = the map is made up and says so.
 * The stories themselves are the game's own. Atlantis, when it joins the ladder as its own map, takes the
 * owner's stamp 深海回音 (DEEP SEA ECHO); the Lagoon is Venice and keeps a Venetian one.
 */
export type Stamp = { name: string; place: string; story: string; note: string; claim: 'said' | 'true' | 'fiction' };
export const STAMPS: Record<WorldId, Stamp> = {
  earth: {
    name: 'LAMP NIGHT', place: "CHANG'AN",
    story: 'A SOLDIER IN THE FAR WEST WRITES HOME TO HIS MOTHER.',
    note: "IT IS SAID A TANG MINISTER'S PIGEONS CARRIED HIS LETTERS.",
    claim: 'said',
  },
  sea: {
    name: 'HIGH WATER', place: 'THE LAGOON',
    story: 'A LETTER FOR THE BELL RINGER, FROM A SHIP LONG OVERDUE.',
    note: 'VENICE FLOODS AT HIGH TIDE: ACQUA ALTA. THE DROWNED TOWER IS MADE UP.',
    claim: 'true',
  },
  moon: {
    name: 'BLUE HOME', place: 'THE MOON',
    story: "A CHILD'S BIRTHDAY CARD FOR AN ASTRONAUT.",
    note: 'IN 1971 APOLLO 15 POSTMARKED A LETTER ON THE MOON.',
    claim: 'true',
  },
  orbit: {
    name: 'RING ARCHIVE', place: 'THE STAR RING',
    story: 'EVERY LETTER EVER DELIVERED IS KEPT HERE, WHERE NOTHING FALLS.',
    note: 'MADE UP: A STATION THAT KEEPS THE LETTERS OF EVERY AGE.',
    claim: 'fiction',
  },
  atlantis: {
    name: 'DEEP SEA ECHO', place: 'ATLANTIS',
    story: 'A LETTER FOR A CITY THAT SANK BEFORE IT COULD BE ANSWERED.',
    note: 'PLATO WROTE OF ATLANTIS ABOUT 360 BC. THE SCALLOP POST IS MADE UP.',
    claim: 'true',
  },
  steam: {
    name: 'FULL STEAM', place: 'STEAM CITY',
    story: 'PLANS THAT WILL CHANGE THE AGE, CARRIED TO AN INVENTOR.',
    note: 'MADE UP: A SORTING HALL THAT IS ONE GREAT MACHINE.',
    claim: 'fiction',
  },
  beat: {
    name: 'ON THE BEAT', place: 'BEAT CITY',
    story: 'A DEMO RECORD FOR A BAND THAT IS NOT FAMOUS YET.',
    note: 'MADE UP: A YARD THAT IS ONE GREAT PINBALL TABLE.',
    claim: 'fiction',
  },
};
/** a stamp is earned with the map's first postmark (four letters in) */
export const stampEarned = (s: { postmarks: number }): boolean => s.postmarks >= 1;

/* ---------- the result as text ---------- */

const SQUARE: Record<Mark, string> = { in: '🟩', perfect: '🟨', lucky: '🟦', miss: '⬛' };
/** Ten squares for ten letters: green in, gold dead centre, blue in off a lucky bounce, black lost. How it went, never when the taps came. */
export const squares = (marks: Mark[]): string => marks.map((m) => SQUARE[m]).join('');
const title = (s: string): string => s.toLowerCase().replace(/(^|[\s'])([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase()).replace(/'An\b/, "'an");

/** One line that asks for an answer, chosen by how the round went: a comment somebody can reply to. */
export const promptOf = (t: Replayed, world: WorldId): string => {
  const first = t.marks.indexOf('miss') + 1;
  const eaten = t.lost.filter((l) => l === 'eaten').length;
  if (t.score.gold) return 'Gold seal. Has anyone else got one today?';
  if (t.score.delivered === LETTERS) return 'Ten of ten, and still no gold seal. How many perfects did you get?';
  if (eaten >= 2) return `The grouper ate ${eaten} of mine. How many did he get from you?`;
  if (t.marks[LETTERS - 1] === 'miss' && t.score.delivered >= 7) return 'The last letter got away. Did anyone land letter 10?';
  if (t.score.lucky >= 2) return `${t.score.lucky} went in off a bounce. Luck or skill?`;
  if (t.score.delivered === 0) return `Nothing delivered in ${title(WORLDS[world].name)}. Tell me it is not just me.`;
  if (first > 0) return `Letter ${first} was the first to get away. Which one beat you?`;
  return 'Which letter gave you the most trouble?';
};

/**
 * The result as a comment: the day, the place, ten squares, postmarks, points, best combo, the stamp,
 * the streak, the line on the letter, and a question. It shows how the round went, never how it was done:
 * no tap times, no pigeonholes.
 */
export const shareText = (r: DayRound, streak: number, t: Replayed = replay(r)): string => {
  if (!t.legal) return '';
  const s = t.score;
  const st = STAMPS[r.world];
  const bits: string[] = [];
  bits.push(s.gold ? '🏅 gold seal' : s.postmarks ? `${'📮'.repeat(s.postmarks)} ${title(rankName(s)).replace('!', '')}` : 'no postmark yet');
  bits.push(`${s.points} points`);
  if (s.bestCombo >= 2) bits.push(`best combo ×${s.bestCombo}`);
  if (streak > 1) bits.push(`🔥 ${streak} days`);
  // the line on the letter goes in as plain words: one row, and nothing in it is read as markdown
  const says = r.says.replace(/\s+/g, ' ').trim().replace(/([\\`*_~[\]()#>|])/g, '\\$1');
  return [
    `Pigeon Post #${r.day + 1} · ${title(st.place)} · ${title(dateOf(r.day, false))}`,
    `${squares(t.marks)}  ${s.delivered}/${LETTERS}`,
    bits.join(' · '),
    stampEarned(s) ? `Stamp: ${title(st.name)}` : '',
    says ? `“${says}”` : '',
    promptOf(t, r.world),
  ].filter((x) => x).join('  \n'); // two spaces before each break: Reddit's markdown keeps the lines apart
};
