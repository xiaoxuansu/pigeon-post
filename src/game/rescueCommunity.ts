// Pigeon Post, the rescue game: what the players of a day share. No browser and no server here: the page
// and the post office (src/server/core/pp.ts) both read this file, so they print the same words.
//   1. the referee for a FROZEN day (a day keeps the map and seed it was first served with)
//   2. the Global Post Office: staged goals, the shared goal of each map, the lines that say how far it is
//   3. the share card: a title and one line chosen from HOW the round was lost (never from when the taps came)
//   4. the daily postcard question of each map
//   5. the week a day belongs to
//   6. the Lost Letter Office (RESCUE MY LETTER): what a lost letter is, how it is found in a round, how a save is flown
import { HOLES, LETTERS, WORLDS, emptyScore, flight, slotOf, tally, throwFor } from './rescue';
import type { End, Miss, WorldId } from './rescue';
import { DAY_MS, RULES, STAMPS, START, dateOf, rankName, replay, seedOf, squares, stampEarned, worldOfDay } from './rescueRecord';
import type { DayRound, Mark, Replayed } from './rescueRecord';

/* ---------- 1. the referee for a frozen day ---------- */

/** what a day was first served with: it never changes afterwards, whatever the calendar in the code says later */
export type Frozen = { world: WorldId; seed: number };
/** the calendar as the code has it today: what a day is frozen WITH, the first time it is served */
export const calendarOf = (day: number): Frozen => ({ world: worldOfDay(day), seed: seedOf(day) });

/**
 * The same flight of ten letters as replay() in ./rescueRecord, with the map and seed handed in.
 * It exists because replay() reads both from the calendar; keep the two loops alike (a test holds them
 * to the same answers on every map).
 */
export const flyAs = (r: DayRound, world: WorldId, seed: number): Replayed => {
  const none: Replayed = { legal: false, why: '', score: emptyScore(), marks: [], lost: [], tapSum: 0 };
  if (r.v !== RULES) return { ...none, why: 'made under other rules' };
  if (!Number.isInteger(r.day) || r.day < 0 || r.day > 100000) return { ...none, why: 'no such day' };
  if (r.world !== world) return { ...none, why: 'not the map of that day' };
  if (r.taps.length !== LETTERS) return { ...none, why: 'a round is ten letters' };
  for (const t of r.taps) if (!Number.isInteger(t) || t < -1 || t > 2000) return { ...none, why: 'a tap that is not a whole step' };
  const w = WORLDS[world];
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

/**
 * The referee for a day whose map and seed are frozen. While the frozen values are the calendar's own this
 * IS replay(), the one referee; only a day whose calendar has since moved is flown by flyAs.
 */
export const replayAs = (r: DayRound, f: Frozen): Replayed => (f.world === worldOfDay(r.day) && f.seed === seedOf(r.day) ? replay(r) : flyAs(r, f.world, f.seed));

/* ---------- 2. the Global Post Office ---------- */

/** a player adds at most this many letters to a day: their best round of that day */
export const OFFICE_MOST = LETTERS;
const LADDER = [10, 25, 50, 100, 200, 400];
/** the letters that finish stage k (from 0): 10, 25, 50, 100, 200, 400, then double each time */
export const stageGoal = (k: number): number => {
  const i = Math.max(0, Math.floor(k));
  return LADDER[i] ?? 400 * 2 ** (i - LADDER.length + 1);
};
/** where a count of letters stands: `stage` goals are behind it, and it is between `stageFrom` and `stageTo` */
export const stageOf = (letters: number): { stage: number; stageFrom: number; stageTo: number } => {
  const n = Number.isFinite(letters) ? Math.max(0, Math.floor(letters)) : 0;
  let stage = 0;
  while (stage < 40 && n >= stageGoal(stage)) stage++;
  return { stage, stageFrom: stage ? stageGoal(stage - 1) : 0, stageTo: stageGoal(stage) };
};

/**
 * The post office of one day, as it travels. `letters` is every courier's BEST delivered of that day added
 * up (at most ten each, practice never counts twice); `couriers` is how many people finished a round on that
 * day; `yours` is what the caller has in it (0 to 10). `couriers === 0` is its own state: nobody yet.
 * `real` is false only in the browser's own store, where the caller is the only courier there can be.
 */
export type Office = {
  letters: number;
  couriers: number;
  stage: number;
  stageFrom: number;
  stageTo: number;
  yours: number;
  yesterday: { letters: number; couriers: number };
  real: boolean;
};
export const officeOf = (letters: number, couriers: number, yours: number, yesterday: { letters: number; couriers: number }, real = true): Office => ({
  letters,
  couriers,
  ...stageOf(letters),
  yours,
  yesterday,
  real,
});

/**
 * The shared goal of a map. `title` is what everyone is doing together; `next` finishes "N MORE ..."; `lit`
 * is said once when a round crosses a goal. Scenery and celebration only: nothing here changes a throw.
 */
export type Goal = { title: string; next: string; lit: string };
const GENERIC_GOAL: Goal = { title: 'FILL THE POST OFFICE', next: 'LIGHT THE NEXT WINDOW', lit: 'A NEW WINDOW IS LIT' };
/**
 * By world id. Chang'an, the Moon and the Star Ring are the owner's (docs/design/PIGEON_POST_COMMUNITY.md);
 * the Lagoon is not on the owner's list and has a plain one. The last four are the owner's goals for maps
 * that are not built yet, under the ids they are expected to take: a map with another id gets the generic line.
 */
export const GOALS: Partial<Record<string, Goal>> = {
  earth: { title: "LIGHT UP CHANG'AN", next: 'LIGHT THE NEXT ROW OF LANTERNS', lit: 'A NEW ROW OF LANTERNS IS LIT' },
  sea: { title: 'LIGHT THE LAGOON', next: 'LIGHT THE NEXT ROW OF WINDOWS', lit: 'A NEW ROW OF WINDOWS IS LIT' },
  moon: { title: 'OPEN THE EARTH-MOON LINK', next: 'POWER THE NEXT RELAY', lit: 'A NEW RELAY IS ON' },
  orbit: { title: 'OPEN THE STAR FESTIVAL', next: 'LIGHT THE NEXT RING OF LAMPS', lit: 'A NEW RING OF LAMPS IS LIT' },
  atlantis: { title: 'WAKE THE SLEEPING CITY', next: 'WAKE THE NEXT STREET', lit: 'ANOTHER STREET IS AWAKE' },
  steam: { title: 'START THE GREAT CLOCK', next: 'TURN THE NEXT GEAR', lit: 'ANOTHER GEAR IS TURNING' },
  beat: { title: 'FINISH THE SONG TOGETHER', next: 'ADD THE NEXT BAR', lit: 'ANOTHER BAR IS PLAYING' },
  wormhole: { title: "OPEN THE GATE TO NEXT WEEK", next: 'LIGHT THE NEXT ARC OF THE GATE', lit: 'ANOTHER ARC OF THE GATE IS LIT' },
};
export const goalOf = (world: string): Goal => GOALS[world] ?? GENERIC_GOAL;

const count = (n: number, one: string, many = `${one}S`): string => `${n} ${n === 1 ? one : many}`;
/**
 * The post office as rows of type, ready to print. Every row is '' when it has nothing true to say.
 *   title      the shared goal, or BE THE FIRST COURIER TODAY when nobody has played (then show no bar)
 *   count      "37 LETTERS · 5 COURIERS"
 *   next       "13 MORE LIGHT THE NEXT ROW OF LANTERNS"
 *   yours      "YOUR 8 LETTERS: 37 → 45" after a round that added some (`gained`), else "YOUR SHARE: 8 LETTERS"
 *   crossed    the goal's `lit` line when this round's letters crossed a goal, else ''
 *   yesterday  "YESTERDAY: 61 LETTERS BY 9 COURIERS"
 * `gained` is what the round just finished added (RoundWire.office.gained); leave it out on the cover.
 */
export const officeLines = (world: string, o: Office, gained = 0): { title: string; count: string; next: string; yours: string; crossed: string; yesterday: string } => {
  const g = goalOf(world);
  const yesterday = o.yesterday.couriers > 0 ? `YESTERDAY: ${count(o.yesterday.letters, 'LETTER')} BY ${count(o.yesterday.couriers, 'COURIER')}` : '';
  if (o.couriers <= 0) return { title: 'BE THE FIRST COURIER TODAY', count: '', next: '', yours: '', crossed: '', yesterday };
  const before = Math.max(0, o.letters - Math.max(0, gained));
  return {
    title: g.title,
    count: `${count(o.letters, 'LETTER')} · ${count(o.couriers, 'COURIER')}`,
    next: `${o.stageTo - o.letters} MORE ${g.next}`,
    yours: gained > 0 ? `YOUR ${count(o.yours, 'LETTER')}: ${before} → ${o.letters}` : o.yours > 0 ? `YOUR SHARE: ${count(o.yours, 'LETTER')}` : '',
    crossed: gained > 0 && stageOf(before).stage < o.stage ? g.lit : '',
    yesterday,
  };
};
/** how far the bar inside the current stage is filled, 0 to 1 (the bar never shows a share of some far total) */
export const officeFill = (o: Office): number => (o.stageTo > o.stageFrom ? Math.min(1, Math.max(0, (o.letters - o.stageFrom) / (o.stageTo - o.stageFrom))) : 0);

/* ---------- 3. the share card ---------- */

export type Card = { title: string; joke: string };
/** when two kinds of loss tie, the one further left names the round */
const KINDS: Miss[] = ['eaten', 'shut', 'hull', 'away', 'over', 'ground'];
const SPACE = new Set<string>(['moon', 'orbit']);
const letters = (n: number): string => (n === 1 ? 'One letter' : `${n} letters`);

/**
 * A title and one line for a round, from its OUTCOME alone: the score and how each lost letter was lost.
 * Nothing here reads a tap step (or tapSum), so two rounds that went the same way get the same card. The
 * lines laugh at the letters, the fish and gravity; none of them laughs at the player's score.
 */
export const cardOf = (t: Pick<Replayed, 'score' | 'lost'>, world: string): Card => {
  if (t.score.gold) return { title: 'Pigeon of the Century', joke: 'Ten letters, ten pigeonholes, and a gold seal on top.' };
  let kind: Miss | '' = '';
  let most = 0;
  for (const k of KINDS) {
    const n = t.lost.filter((l) => l === k).length;
    if (n > most) {
      most = n;
      kind = k;
    }
  }
  if (!kind) return { title: 'Suspiciously Good Courier', joke: 'Ten letters, ten pigeonholes. The pigeons are asking questions.' };
  const n = most;
  if (world === 'atlantis') {
    // the sea bed has its own ways of losing a letter: a fed scallop, a shell, the sand, the weed
    if (kind === 'shut') return { title: 'Overfeeder', joke: `${letters(n)} offered to a scallop that had already eaten.` };
    if (kind === 'hull') return { title: 'Shell Polisher', joke: `${letters(n)} bounced off a scallop's shell.` };
    if (kind === 'ground') return { title: 'Sand Collector', joke: `${letters(n)} ${n === 1 ? 'is' : 'are'} resting on the sea bed.` };
    return { title: 'Weed Gardener', joke: `The jellyfish took ${n === 1 ? 'one letter' : `${n} letters`} into the weed.` };
  }
  if (world === 'steam') {
    // the machine has its own ways of losing a letter: a rim (or a box's side, snapped a hair late), and the cobbles under every shut lid
    if (kind === 'hull') return { title: 'Rim Rattler', joke: `${letters(n)} clanged off a rim.` };
    if (kind === 'ground') return { title: 'Cobble Sweeper', joke: `${letters(n)} fell past every lid, onto the cobbles.` };
    return { title: 'Lost in the Works', joke: `The machine kept ${n === 1 ? 'one letter' : `${n} letters`}.` };
  }
  if (world === 'beat') {
    // the yard has its own ways of losing a record: down the drain, off the table, the loose record, a rim, a full instrument
    if (kind === 'ground') return { title: 'Drain Collector', joke: `${letters(n)} slid down the drain between the boards.` };
    if (kind === 'over') return { title: 'Off the Table', joke: `${letters(n)} fired clean off the table.` };
    if (kind === 'eaten') return { title: 'Record Scratcher', joke: `The loose record knocked ${n === 1 ? 'one letter' : `${n} letters`} away.` };
    if (kind === 'hull') return { title: 'Rim Shot', joke: `${letters(n)} hit the rim of an instrument.` };
    return { title: 'Encore Nobody Asked For', joke: `${letters(n)} fired into an instrument that was already full.` };
  }
  if (kind === 'eaten') return { title: 'Certified Fish Feeder', joke: n === 1 ? 'One letter went to feed the grouper.' : `The grouper ate ${n} letters and is asking for seconds.` };
  if (kind === 'shut') return { title: 'Professional Wrong Address', joke: `${letters(n)} knocked on a pigeonhole that was already shut.` };
  if (kind === 'hull') return { title: 'Hull Decorator', joke: `${letters(n)} ${n === 1 ? 'is' : 'are'} now stuck to the outside of the station.` };
  if (kind === 'ground') return { title: 'Gravity Victim', joke: `Gravity collected ${n === 1 ? 'one letter' : `${n} letters`} before the post office could.` };
  if (SPACE.has(world)) return { title: 'Intergalactic Intern', joke: `${letters(n)} accidentally went to Mars.` };
  return { title: 'Long-Distance Courier', joke: `${letters(n)} flew past the tower and ${n === 1 ? 'is' : 'are'} still going.` };
};

const titled = (s: string): string => s.toLowerCase().replace(/(^|[\s'])([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase()).replace(/'An\b/, "'an");
const placeOf = (world: WorldId): string => titled(STAMPS[world].place);

/**
 * The result as text, for COPY and for the comment: the day and place, the title with n/10, ten squares, the
 * one line, postmarks and points, the stamp, the line on the letter. It is written without "I": the comment
 * may be posted by the app's account. It takes the referee's outcome `t` and never reads the taps.
 */
export const shareCard = (r: Pick<DayRound, 'day' | 'world' | 'says'>, streak: number, t: Pick<Replayed, 'legal' | 'score' | 'marks' | 'lost'>): string => {
  if (!t.legal) return '';
  const s = t.score;
  const card = cardOf(t, r.world);
  const bits: string[] = [];
  if (s.gold) bits.push('🏅 gold seal');
  else if (s.postmarks) bits.push(`${'📮'.repeat(s.postmarks)} ${titled(rankName(s)).replace('!', '')}`);
  bits.push(`${s.points} points`);
  if (s.bestCombo >= 2) bits.push(`best combo ×${s.bestCombo}`);
  if (streak > 1) bits.push(`🔥 ${streak} days`);
  // the line on the letter goes in as plain words: one row, and nothing in it is read as markdown
  const says = r.says.replace(/\s+/g, ' ').trim().replace(/([\\`*_~[\]()#>|])/g, '\\$1');
  return [
    `Pigeon Post #${r.day + 1} · ${placeOf(r.world)} · ${titled(dateOf(r.day, false))}`,
    `**${card.title}** · ${s.delivered}/${LETTERS}`,
    squares(t.marks),
    card.joke,
    bits.join(' · '),
    stampEarned(s) ? `Stamp: ${titled(STAMPS[r.world].name)}` : '',
    says ? `“${says}”` : '',
  ].filter((x) => x).join('  \n'); // two spaces before each break: Reddit's markdown keeps the lines apart
};

/* ---------- 4. the daily postcard question ---------- */

/**
 * `ask` is the whole question (the pinned comment under the day's post); `prompt` is the same thought short
 * enough to stand in the empty line on the letter. An invitation, never a gate: nothing waits for an answer.
 */
export type Question = { ask: string; prompt: string };
const GENERIC_QUESTION: Question = { ask: 'If you could send one letter anywhere today, who would get it?', prompt: 'WHO GETS YOUR LETTER TODAY?' };
/** By world id, as GOALS. The Lagoon's is not on the owner's list. */
export const QUESTIONS: Partial<Record<string, Question>> = {
  earth: { ask: 'If you could write to someone a thousand years ago, what would you say?', prompt: 'WRITE TO SOMEONE 1000 YEARS AGO' },
  sea: { ask: 'Who are you still waiting to hear from?', prompt: 'WHO ARE YOU WAITING TO HEAR FROM?' },
  moon: { ask: 'What would you miss most after leaving Earth?', prompt: 'WHAT WOULD YOU MISS ABOUT EARTH?' },
  orbit: { ask: 'What gift from Earth would you give an alien?', prompt: 'A GIFT FROM EARTH FOR AN ALIEN?' },
  atlantis: { ask: 'If a lost civilisation left one sentence, what would it be?', prompt: 'ONE SENTENCE FROM A LOST CITY' },
  steam: { ask: 'Which invention would you take back to the industrial age?', prompt: 'ONE INVENTION TO TAKE BACK' },
  beat: { ask: 'Which song is your youth?', prompt: 'WHICH SONG IS YOUR YOUTH?' },
  wormhole: { ask: 'What would you write to your past self?', prompt: 'WRITE TO YOUR PAST SELF' },
};
export const questionOf = (world: string): Question => QUESTIONS[world] ?? GENERIC_QUESTION;
/** the app's one comment under a day's post */
export const questionComment = (world: string): string =>
  [`**Today's postcard question:** ${questionOf(world).ask}`, 'Answer here if you like, or write it on your letter after your ten throws. Nothing in the game waits for an answer.'].join('\n\n');

/* ---------- 5. the week ---------- */

/** The week a day of the route belongs to, Monday to Sunday (UTC), counted from 1970: it does not move if START or the map order does. */
export const weekOf = (day: number): number => Math.floor((Math.floor(START / DAY_MS) + day + 3) / 7);

/* ---------- 6. the Lost Letter Office: RESCUE MY LETTER ---------- */

/**
 * THE ONE SWITCH. False: no letter is filed, offered or saved, the routes answer "closed", and the page shows nothing
 * of it (no strip, no slip, no postmark, no title). The code stays where it is.
 */
export const LOST_OFFICE = true;
/** the maps whose lost letters go to the office: the four of the calendar. A trial map never does. */
export const LOST_MAPS: WorldId[] = ['earth', 'sea', 'moon', 'orbit'];
/** a player's first round of a day files at most this many of its lost letters (the latest ones) */
export const LOST_MOST = 3;
/** a rescuer may tap at one lost letter this many times */
export const LOST_TRIES = 3;
/** letters saved for others that make a LETTER GUARDIAN */
export const GUARDIAN_AT = 3;
export const GUARDIAN = 'LETTER GUARDIAN';
/** the co-operative postmark on the owner's album */
export const STRANGER_MARK = 'DELIVERED BY A STRANGER';

/**
 * One lost letter as it stood when it was thrown: `n` is the letter of the ROUND (0 to 9), `mask` the pigeonholes
 * open at that moment (bit i = pigeonhole i), `fresh` whether the tower had just reopened (then the letter flown is the
 * level's roomy one: slotOf), `tap` the owner's own tap step (-1 = never tapped) and `how` it was lost.
 */
export type LostLetter = { n: number; mask: number; fresh: boolean; tap: number; how: Miss };
export const lostMask = (open: boolean[]): number => open.reduce((a, b, i) => a + (b ? 1 << i : 0), 0);
export const lostOpen = (mask: number): boolean[] => Array.from({ length: HOLES }, (_, i) => (mask & (1 << i)) !== 0);

/**
 * The lost letters of a round, in the order they were thrown, each with the tower as it stood. The round is flown
 * again exactly as the referee flies it (flyAs: the same loop, the same functions), and what comes out is held to
 * the referee's stored outcome `t`: if the two disagree about which letters were lost (other rules, another map),
 * nothing is returned at all. A letter no tap could have delivered is left out: nobody can save it.
 */
export const lostOf = (r: DayRound, world: WorldId, seed: number, t: Pick<Replayed, 'legal' | 'marks'>): LostLetter[] => {
  if (!t.legal || r.v !== RULES || r.world !== world || r.taps.length !== LETTERS || t.marks.length !== LETTERS) return [];
  const w = WORLDS[world];
  let open = Array.from({ length: HOLES }, () => true);
  const score = emptyScore();
  let combo = 0;
  let fresh = false;
  const out: LostLetter[] = [];
  for (let n = 0; n < LETTERS; n++) {
    const at = r.taps[n] ?? -1;
    const k = slotOf(n, fresh);
    const plan = throwFor(w, k, open, seed);
    const e = flight(w, k, plan.launch, at, open).end;
    if ((e.kind === 'miss') !== (t.marks[n] === 'miss')) return [];
    if (e.kind === 'miss' && plan.offer.last >= 0) out.push({ n, mask: lostMask(open), fresh, tap: at >= 0 ? at : -1, how: e.where });
    const next = tally(score, combo, open, e);
    combo = next.combo;
    open = next.open;
    fresh = next.flushed;
  }
  return out;
};

/** the throw of a lost letter: the very one its owner was given (same map, seed, letter of the level and open pigeonholes) */
export const lostThrow = (world: WorldId, seed: number, l: Pick<LostLetter, 'n' | 'mask' | 'fresh'>) => {
  const k = slotOf(l.n, l.fresh);
  const open = lostOpen(l.mask);
  return { k, open, plan: throwFor(WORLDS[world], k, open, seed) };
};
/** ONE FLIGHT: the lost letter thrown again as it was, tapped at `tap`. This is all a save is judged by, on the server and on the page. */
export const saveFlight = (world: WorldId, seed: number, l: Pick<LostLetter, 'n' | 'mask' | 'fresh'>, tap: number): End => {
  const th = lostThrow(world, seed, l);
  return flight(WORLDS[world], th.k, th.plan.launch, tap, th.open).end;
};
/** true when the numbers of a lost letter are ones the rules could have made */
export const lostLegal = (l: LostLetter): boolean =>
  Number.isInteger(l.n) && l.n >= 0 && l.n < LETTERS && Number.isInteger(l.mask) && l.mask > 0 && l.mask < 1 << HOLES && Number.isInteger(l.tap) && l.tap >= -1 && l.tap <= 2000;

/** an offer as it travels to a rescuer: everything the page needs to throw the same letter, and the owner's failed tap (never a tap that delivered) */
export type LostOffer = LostLetter & {
  /** an opaque ticket: the day and a serial number, never a user id */
  id: string;
  day: number;
  world: WorldId;
  seed: number;
  /** the owner's user name */
  who: string;
  /** tries the caller still has on this letter */
  left: number;
  /** true only for the scripted office of the browser's own store */
  sample: boolean;
};
/** a letter of the caller's that somebody else delivered: the co-operative postmark */
export type Stranger = { day: number; n: number; world: WorldId; by: string; sample: boolean };
/** what the office tells a player: their count of letters saved for others, their postmarks (`news`: not shown to them yet), and one letter to save */
export type LostWire = { saved: number; strangers: Stranger[]; news: Stranger[]; offer: LostOffer | null };
/**
 * The answer to one try. 'saved': the letter is delivered, in the caller's name. 'missed': not this time (`left` tries
 * remain). 'taken': somebody saved it first. 'spent': no tries left. 'closed': the letter is not on offer (other rules,
 * another day, the caller's own, the office switched off). `next` is another letter to save, when there is one.
 */
export type RescueWire = { state: 'saved' | 'missed' | 'taken' | 'spent' | 'closed'; why: string; left: number; saved: number; next: LostOffer | null };
export const NO_LOST: LostWire = { saved: 0, strangers: [], news: [], offer: null };

/** where a letter was lost, with its own little word: "IN CHANG'AN", "IN THE LAGOON", "ON THE MOON", "AT THE STAR RING" */
export const lostPlace = (world: WorldId): string => `${world === 'moon' ? 'ON' : world === 'orbit' ? 'AT' : 'IN'} ${STAMPS[world].place}`;
/** the offer in two rows: who, and what they lost where */
export const offerLines = (o: Pick<LostOffer, 'who' | 'n' | 'world' | 'sample'>): [string, string] => [`${o.sample ? 'SAMPLE · ' : ''}u/${o.who}`, `LOST LETTER ${o.n + 1} ${lostPlace(o.world)}`];
/** the owner's slip: who delivered which letter */
export const strangerLines = (s: Stranger): [string, string] => [`${s.sample ? 'SAMPLE · ' : ''}u/${s.by}`, `DELIVERED YOUR LETTER ${s.n + 1}`];
/** how far the caller is from LETTER GUARDIAN, or that they are one */
export const guardianLine = (saved: number): string =>
  saved >= GUARDIAN_AT ? `${GUARDIAN} · ${saved} SAVED` : saved > 0 ? `SAVED ${saved} OF ${GUARDIAN_AT} FOR GUARDIAN` : '';
