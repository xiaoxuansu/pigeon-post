// Pigeon Post, the rescue game, playable: the pigeon throws by itself; one tap rescues the letter in the air.
// Ten letters a level, five pigeonholes that shut as they fill, one level per map. All rules live in
// ../game/rescue.ts and time is counted in whole steps there; this page only decides how fast steps are shown.
import { ARM, BEAT_STEPS, BELT_LOW, BELT_UP, BOARDS, BOX, BOX_GAPE, BRAZIER, BUILT, BUMPERS, COBBLES, CUT, DRAIN, FIELDS, PADS, PAD_STEPS, PIPE, RIP_RUN, FILE_SWIM, TABLE, cutOf, fifthAt, flipOf, instrumentAt, mixAt, onBoard, padStep, scriptOf, FILE, FISH, GRATE, MACHINE_RUN, PISTON, SNAP, blinkOf, boxAt, lidsUp, GOLD_PERFECTS, GROUND, HOLES, LETTERS, MAGNET, RACK, RING, SHUTTER_BEAT, SHUTTER_FROM, SHUTTER_WARN, STEP, TAUGHT, VH, VW, WORLDS, emptyScore, endsOf, fishAt, flight, gustAt, hatchAngle, hatchNear, holeTop, magnetAt, mailOf, morayAt, mouthOf, ringAt, ringHalf, ringRate, shutterAt, slotOf, stageOf, startOf, step, tally, tap, throwFor, tideAt } from '../game/rescue';
import type { End, Field, Fish, Launch, Mail, Miss, Mouth, Score, World, WorldId } from '../game/rescue';
import { PAL, R, hash, unitContext } from './art/base';
import type { Ctx } from './art/base';
import { paintLetter, paintPigeon } from './art/cast';
import { text7, text7Edged, width7 } from './art/font7';
import { scene as atlantisScene } from './scenes/atlantis';
import { paintBottle, paintDivingBell, paintJellyfish, paintLanes, paintRip, paintScallop, paintStillSea } from './scenes/atlantisSea';
import { scene as changanScene } from './scenes/changan';
import { scene as lagoonScene } from './scenes/lagoon';
import { scene as moonScene } from './scenes/moon';
import { scene as starScene } from './scenes/starring';
import { paintGauge, paintMachine, paintStill, paintTrain, scene as steamScene } from './scenes/steam';
import type { BoxLook } from './scenes/steam';
import { BODY } from './scenes/steamKit';
import { paintSleeve, paintStill as paintBeatStill, paintTable, rideAt, scene as beatScene } from './scenes/beat';
import type { InstLook, InstState } from './scenes/beat';
import { paintRider } from './scenes/beatCourier';
import { INSTRUMENT_COL } from './scenes/beatKit';
import { ASLEEP } from './scenes/types';
import type { Community, Pose, Scene } from './scenes/types';
import { ROTATION } from '../game/rescue';
import { RULES, STAMPS, dateOf, daysUntil, lastDayOf, rankName, replay, seedOf, stampEarned, worldOfDay } from '../game/rescueRecord';
import type { DayRound, Mark, Replayed } from '../game/rescueRecord';
import { CHRONICLE, GUARDIAN_AT, LEVEL_MOST, LOST_OFFICE, OFFICE_MOST, POSTCARD, STRANGER_MARK, cardOf, plateWords, chronicleRows, flockLines, flyAs, goalOf, guardianLine, levelGoal, lostThrow, offerLines, officeLines, questionOf, shareCard, strangerLines, levelName } from '../game/rescueCommunity';
import type { ChronicleRow } from '../game/rescueCommunity';
import { BIRD_W, PLATE_COMPACT, PLATE_FULL, WAKE_ALL, paintBigBar, paintFlock, paintMeter, paintPlaceholder, paintPlate, paintWakeBanner, paintWakeSparkles } from './rescue/postcard';
import { WAKES } from './scenes/wakes';
import type { PlateWordsShown } from './rescue/postcard';
import { boardSheet, shareSheet } from './rescue/sheets';
import { STAMP, paintStamp, wrap7 } from './rescue/stamps';
import type { Painter } from './rescue/stamps';
import { lastVisit, localStore, noteSeenLevel, noteVisit, seenLevel } from './rescue/store';
import type { LostOffer, LostWire, Office, OfficeAfter, Profile, RescueWire, Store, Stranger, Today, Visit } from './rescue/store';

// the painted place behind the play: a post tower of the place, its ground, its far layers, and the courier in its dress
const SCENES: Partial<Record<WorldId, Scene>> = { earth: changanScene, sea: lagoonScene, moon: moonScene };
const art = (): Scene | undefined => SCENES[world.id];
/** the map in play has FREE TARGETS (five mouths anywhere on the stage, each a function of the letter and its step), or undefined */
const field = (): Field | undefined => FIELDS[world.id];
/** every map that can be played: the six of the calendar first, then the BONUS maps (no day of their own: practice only; the Lagoon) */
const BONUS: WorldId[] = BUILT.filter((id) => !ROTATION.includes(id));
const ALL_MAPS: WorldId[] = [...ROTATION, ...BONUS];
/** how much larger than painted the courier is shown */
const BIG = 1.5;

const canvas = document.getElementById('rescue');
if (!(canvas instanceof HTMLCanvasElement)) throw new Error('no canvas');
const c: Ctx = unitContext(canvas, VW, VH);

/* ---------- where the page is shown ---------- */

// `?feed=1` shows the page as the small card of a Reddit feed, for trying it out away from Reddit
if (new URL(document.URL).searchParams.get('feed') === '1') document.documentElement.classList.add('in-feed');
/** In a Reddit feed the post is a small card (src/client/pigeon.ts marks it): today's place moving, its name and day, TAP TO PLAY; nothing is played there. */
const inFeed = (): boolean => document.documentElement.classList.contains('in-feed');
/** a page that stands by itself (tools/build-rescue.mjs), not the Reddit post: only such a test build may say that its board is a stand-in */
const STANDALONE = canvas.parentElement?.hasAttribute('data-standalone') ?? false;

type Skin = { sky: string[]; ground: string; top: string; wood: string; woodDark: string; streak: string; path: string };
const SKIN: Record<WorldId, Skin> = {
  earth: { sky: ['#de7468', '#e68268', '#ee9368', '#f4a56a', '#f8b86e', '#fbca78', '#fddc8c', '#feeaa8'], ground: PAL.stone, top: PAL.stoneLight, wood: '#a8452c', woodDark: '#6e2616', streak: '#fff6e0', path: '#3a2a3a' },
  sea: { sky: ['#2f7f95', '#2a7088', '#25617a', '#20536c', '#1b465f', '#173a52', '#132f45', '#0f2538'], ground: '#b9a67c', top: '#d9c79a', wood: '#4f6f78', woodDark: '#2a3d47', streak: '#bfeef2', path: '#d5e6ee' },
  moon: { sky: ['#07080f', '#090a13', '#0b0d17', '#0d0f1a', '#0f111d', '#111420', '#131623', '#151926'], ground: '#8d9099', top: '#c4c7ce', wood: '#7c7f88', woodDark: '#4a4d56', streak: '#9fb0d0', path: '#c9d2e4' },
  orbit: { sky: ['#05060c', '#06070f', '#080912', '#0a0b16', '#0b0d19', '#0d0f1d', '#0e1120', '#101324'], ground: '#101324', top: '#2a3350', wood: '#8a8fa0', woodDark: '#4a4f62', streak: '#9fb0d0', path: '#c9d2e4' },
  atlantis: { sky: ['#1c6f86', '#19667c', '#175c72', '#145268', '#12495e', '#103f54', '#0e364a', '#0c2d40'], ground: '#9fb09a', top: '#c9d6b8', wood: '#5f7f88', woodDark: '#2a4650', streak: '#bfeef2', path: '#d5e6ee' },
  // (the hall is painted by src/proto/scenes/steam.ts; these are the colours of the letter's trail and paths)
  steam: { sky: ['#17151c', '#18161d', '#19171e', '#1a181f', '#1b1920', '#1c1a21', '#1d1b22', '#1e1c23'], ground: '#3a3438', top: '#57504f', wood: '#8a6a3a', woodDark: '#4a3a24', streak: '#f1e6cf', path: '#f1e6cf' },
  // the same for Beat City: a flat night yard
  beat: { sky: ['#12121c', '#13131d', '#14141e', '#15151f', '#161620', '#171721', '#181822', '#191923'], ground: '#2c2c3a', top: '#4a4a5e', wood: '#6a5a8a', woodDark: '#3a3050', streak: '#fff1b8', path: '#fff1b8' },
};
const DARK = 'rgba(20,16,28,0.8)';
const GOLD = PAL.gold;

/* ---------- sound: made here, no files; silent in a test browser ---------- */

let ac: AudioContext | null = null;
let muted = false;
const wake = () => {
  if (typeof AudioContext === 'undefined' || /HeadlessChrome/.test(navigator.userAgent)) return;
  try {
    if (!ac) ac = new AudioContext();
    if (ac.state !== 'running') void ac.resume();
  } catch {
    ac = null;
  }
};
const tone = (f: number, dur: number, type: OscillatorType = 'triangle', vol = 0.17, slide = 0, delay = 0) => {
  if (!ac || muted) return;
  const t0 = ac.currentTime + delay;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
  o.connect(g).connect(ac.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
};
const hiss = (dur: number, vol = 0.12, low = 900, delay = 0) => {
  if (!ac || muted) return;
  const count = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, count, ac.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < count; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / count);
  const s = ac.createBufferSource();
  s.buffer = buf;
  const f = ac.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = low;
  const g = ac.createGain();
  g.gain.value = vol;
  s.connect(f).connect(g).connect(ac.destination);
  s.start(ac.currentTime + delay);
};
const buzz = (ms: number | number[]) => {
  try {
    if (!muted && 'vibrate' in navigator) navigator.vibrate(ms);
  } catch {
    // no haptics here
  }
};
const note = (semis: number) => 392 * Math.pow(2, semis / 12);
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const SFX = {
  throwIt: () => { hiss(0.14, 0.09, 1500); tone(200, 0.1, 'sine', 0.1, 160); },
  tap: (id: WorldId) => {
    if (id === 'earth') { hiss(0.16, 0.2, 2600); tone(540, 0.14, 'triangle', 0.14, 360); }
    else if (id === 'sea' || id === 'atlantis') { tone(300, 0.08, 'sine', 0.14, 500); tone(700, 0.22, 'sine', 0.12, 500, 0.06); }
    else if (id === 'moon') { hiss(0.25, 0.22, 800); tone(120, 0.22, 'sawtooth', 0.1, 80); }
    // the shutter: one dry click, and the spring under it
    else if (id === 'steam') { tone(2300, 0.03, 'square', 0.16, -1500); hiss(0.05, 0.3, 5200); tone(150, 0.07, 'triangle', 0.14, -50, 0.02); }
    // the bass kick
    else if (id === 'beat') { tone(58, 0.24, 'sine', 0.3, -24); tone(116, 0.07, 'triangle', 0.14, -60); hiss(0.04, 0.12, 500); }
    else { tone(90, 0.3, 'sawtooth', 0.09, 60); tone(660, 0.3, 'sine', 0.08, -300); }
    buzz(12);
  },
  // a shut door: one hard wooden knock and a falling answer, unmistakably "no"
  shut: () => { tone(150, 0.11, 'square', 0.16, -70); tone(98, 0.2, 'triangle', 0.16, -30, 0.07); hiss(0.07, 0.16, 500); buzz([10, 30, 10]); },
  drop: () => { tone(330, 0.3, 'sine', 0.1, -230); },
  inHole: (combo: number, perfect: boolean) => {
    const k = SCALE[Math.min(SCALE.length - 1, combo - 1)] ?? 0;
    tone(note(k), 0.2, 'triangle', 0.18);
    tone(note(k + 7), 0.26, 'triangle', 0.13, 0, 0.06);
    if (perfect) { tone(note(k + 12), 0.34, 'sine', 0.14, 0, 0.12); tone(note(k + 16), 0.4, 'sine', 0.1, 0, 0.18); }
    tone(90, 0.1, 'sine', 0.2, -40);
    buzz(perfect ? [15, 30, 15] : 18);
  },
  miss: () => { tone(260, 0.14, 'triangle', 0.13, -90); tone(180, 0.24, 'triangle', 0.13, -80, 0.12); },
  honk: () => { tone(310, 0.12, 'sawtooth', 0.1, -40, 0.25); tone(250, 0.2, 'sawtooth', 0.11, -50, 0.4); },
  gulp: () => { tone(420, 0.1, 'sine', 0.16, -260, 0.22); tone(140, 0.16, 'sine', 0.18, 160, 0.32); },
  // the grouper takes it at once: a snap, a swallow, and a small burp after
  chomp: () => { tone(520, 0.07, 'square', 0.12, -380); tone(150, 0.18, 'sine', 0.2, 130, 0.08); tone(210, 0.12, 'sine', 0.12, -90, 0.55); buzz([14, 40, 22]); },
  // Steam City: the lid of a shut box ticks as the letter slides past it
  tick: () => { tone(1500, 0.025, 'square', 0.05, -500); },
  // a shutter swings to, on the beat of the street drum (and Steam City's lids drop)
  clack: () => { tone(170, 0.07, 'square', 0.07, -70); tone(86, 0.16, 'sine', 0.16, -20); },
  // the tenth letter: two drum strokes and a call
  last: () => { tone(98, 0.16, 'sine', 0.22, -30); tone(98, 0.16, 'sine', 0.22, -30, 0.14); tone(note(12), 0.12, 'triangle', 0.12, 0, 0.28); tone(note(19), 0.3, 'triangle', 0.13, 0, 0.38); },
  bye: () => { tone(880, 0.6, 'sine', 0.08, -620); },
  poof: () => { hiss(0.3, 0.14, 500); tone(80, 0.2, 'sine', 0.14, -30); },
  // the tower is full: the postmaster's bell, then one rising note for every door that swings open
  towerFull: () => { tone(1568, 0.7, 'sine', 0.12); tone(2093, 0.7, 'sine', 0.08, 0, 0.01); tone(196, 0.4, 'triangle', 0.2, -60); buzz([30, 40, 30, 40, 60]); },
  doorOpen: (i: number) => { tone(note([0, 4, 7, 12, 16][i] ?? 0), 0.22, 'triangle', 0.16); hiss(0.05, 0.08, 1800); },
  fanfare: () => [12, 16, 19, 24].forEach((s, i) => tone(note(s), i === 3 ? 0.6 : 0.16, 'triangle', 0.15, 0, i * 0.09)),
  stamp: (i: number) => { tone(110, 0.12, 'sine', 0.24, -50, i * 0.28); hiss(0.06, 0.14, 700, i * 0.28); },
  // the gold seal is struck: a low thud under four bright notes
  seal: () => { tone(82, 0.3, 'sine', 0.24, -30); hiss(0.08, 0.14, 600); [24, 28, 31, 36].forEach((s, i) => tone(note(s), 0.6, 'sine', 0.1, 0, 0.04 + i * 0.07)); },
  best: () => [7, 12, 16, 19, 24].forEach((s, i) => tone(note(s), 0.18, 'square', 0.06, 0, i * 0.07)),
  // the Star Ring: the capsule catches the rail; a fifth of the station lights; the whole archive wakes
  cling: () => { tone(1250, 0.05, 'square', 0.05); tone(180, 0.08, 'sine', 0.1, -40); },
  light: (i: number) => tone(note(12 + ([0, 4, 7, 11, 14][i] ?? 0)), 0.5, 'sine', 0.07, 0, 0.1),
  archive: () => {
    tone(98, 1.4, 'sine', 0.2, 30);
    tone(147, 1.4, 'triangle', 0.08, 20);
    [0, 7, 12, 16, 19, 24, 28, 31, 36].forEach((k, i) => tone(note(k), 0.5, 'sine', 0.1, 0, 0.05 + i * 0.07));
    tone(2093, 1.1, 'sine', 0.07, 0, 0.7);
    tone(3136, 1.1, 'sine', 0.04, 0, 0.74);
    hiss(0.6, 0.06, 5000, 0.05);
    buzz([20, 30, 20, 30, 20, 30, 80]);
  },
  pick: () => tone(660, 0.08, 'triangle', 0.1, 200),
  no: () => tone(140, 0.16, 'square', 0.08, -40),
};

/* ---------- what is remembered and shared: all of it through the Store (./rescue/store.ts) ---------- */

// `?day=3` pins the calendar to Day 3 for trying things out; without it the day comes from the clock
const askedDay = Number(new URL(document.URL).searchParams.get('day') ?? '');
/**
 * THE LOST LETTER OFFICE (RESCUE MY LETTER) is behind one switch, LOST_OFFICE (src/game/rescueCommunity.ts): with it
 * off this page asks for nothing of it and shows nothing of it. (The standalone test build can also be opened with
 * `?lost=0` to see the page as it is with the switch off.) Off Reddit, in the standalone build only, the browser's
 * store plays a small SCRIPTED office, every letter of it marked as a sample.
 */
const LOST_ON = LOST_OFFICE && !(STANDALONE && new URL(document.URL).searchParams.get('lost') === '0');
// (off Reddit, in the standalone build only, the browser's store also plays a SCRIPTED DAY of the Living Postcard:
// sample couriers, a sample chronicle, and a key on the cover that steps the day's level; `?level=3` opens on one)
const store: Store = localStore(Number.isInteger(askedDay) && askedDay >= 1 ? askedDay - 1 : null, STANDALONE && LOST_ON, STANDALONE);
const askedLevel = Number(new URL(document.URL).searchParams.get('level') ?? 'x');
if (Number.isInteger(askedLevel)) store.sampleLevel?.(askedLevel);
/** true on the scripted sample day of the standalone build: everything of other couriers on the page is then marked SAMPLE */
const sampleDay = (): boolean => STANDALONE && store.kind === 'local' && !!store.sampleLevel;
let today: Today = { day: 0, world: 'earth', nextWorld: 'sea', opensNext: 0 };
let profile: Profile = { streak: 0, longest: 0, days: {}, maps: {} };
/** the day whose ten letters are in play: today's, or an earlier day's from the album */
let playDay = 0;
let seed = 0;
/**
 * PRACTICE ON ANOTHER MAP: a map played on today's letters in place of today's own. It is the bonus map (the Lagoon,
 * which has no day of its own), or a map of the calendar whose day has not come yet. It is flown with the letters of
 * today's seed, and nothing of it is kept (no board, no album, no post office).
 */
let trial: WorldId | null = null;
/** the words for practice on another map: on the cover's corner, on the card, at the card's foot */
const practiceWords = (id: WorldId): { cover: string; card: string; foot: string } =>
  BONUS.includes(id) ? { cover: 'BONUS MAP', card: 'BONUS MAP: NOT KEPT.', foot: 'BONUS MAP · PRACTICE' } : { cover: 'PRACTICE', card: 'PRACTICE: NOT KEPT.', foot: 'PRACTICE BEFORE ITS DAY' };
/** THE GLOBAL POST OFFICE of today (and, in an older post, of that post's own day), as the store last told it */
let officeToday: Office | null = null;
let officePost: Office | null = null;
/** the post office after the round just finished, for the postcard: only a round kept on its own day has one */
let officeAfter: { o: OfficeAfter; world: WorldId } | null = null;
let crossedAt = -9; // when this round's letters carried the post office over a level
/**
 * THE LIVING POSTCARD IN THE SCENE: the day's community level and the player's own lights, as every scene painter is
 * handed them. It changes only BETWEEN rounds (on the cover, and once the last letter of a round has landed); while a
 * round is in play it stands as it stood when the round began, so nothing of it moves during a flight.
 */
let town: Community = ASLEEP;
/** the last visit to the map in play, as it stood BEFORE this round (for the cover slip and the card's goal) */
let lastSeen: Visit | null = null;
/** the round just finished was the player's first ever */
let firstEver = false;
/** the warm-up has been played well once (7 in): from then on the card leads to today's map */
let warmSkill = false;

/* ---------- THE LOST LETTER OFFICE: what the store last told, and the one-letter rescue in play ---------- */

/** the ONE letter of somebody else's on offer (null: nothing is offered and nothing is said) */
let lostOffer: LostOffer | null = null;
/** tickets the player said NOT NOW to in this visit: not offered again */
const declined = new Set<string>();
/** letters the player has saved for others */
let lostSaved = 0;
/** the co-operative postmarks on the player's own letters; `news` are the ones not shown to them yet */
let strangers: Stranger[] = [];
let news: Stranger[] = [];
let newsTold = false;
/**
 * A RESCUE in play: one letter of somebody else's, thrown as it was thrown to them. `state`: 'fly' while it can be
 * tapped, 'asking' while the store checks a try, then how it ended. `ghost`: the owner's failed path from their tap
 * on (grey), flown here by the same step code from their stored tap step.
 */
type Rescue = { o: LostOffer; left: number; state: 'fly' | 'asking' | 'saved' | 'missed' | 'taken' | 'closed'; ghost: number[]; ghostTap: { x: number; y: number } | null; ghostEnd: { x: number; y: number }; next: LostOffer | null; tries: number };
let save: Rescue | null = null;
const takeOffer = (o: LostOffer | null | undefined) => {
  lostOffer = LOST_ON && o && !declined.has(o.id) && o.left > 0 ? o : null;
};
const takeLost = (w: LostWire | undefined) => {
  if (!LOST_ON || !w) return;
  lostSaved = w.saved;
  strangers = w.strangers;
  news = w.news;
  takeOffer(w.offer);
};

/* ---------- state ---------- */

type Bit = { x: number; y: number; vx: number; vy: number; life: number; max: number; col: string; size: number; g: number };
type Phase = 'attract' | 'play' | 'done';
/** `knock`: the first thing the letter will be knocked back by on the way (-1 = nothing) */
type Sight = { pts: number[]; end: End; x: number; y: number; s: number; knock: number };
/** what knocked a letter back */
type Knock = 'full' | 'shutter' | 'moray' | 'magnet' | 'rim' | 'foot';
/** the path a letter really flew from the moment of the tap, kept for a moment after it ends: read after the fact, never a forecast */
type Trace = { pts: number[]; t0: number; ok: boolean };
type Gag = { kind: 'goose' | 'fish' | 'poof' | 'bye' | 'drop' | 'fling'; x: number; y: number; t0: number; vx?: number; vy?: number };
type Mood = 'idle' | 'cheer' | 'dismay' | 'flinch' | 'dance';
type Record1 = { world: WorldId; taps: number[]; seed: number; day: number; score: Score };

let world: World = WORLDS.earth;
let phase: Phase = 'attract';
let open: boolean[] = [];
let mail: Mail | null = null;
let n = 0; // which letter of the LEVEL is in the hand or in the air: every rule is asked with this (see slotOf in the rules)
let ix = 0; // which letter of the ROUND it is (0 to 9): the taps, the ten pips, the tempo and the last letter count by this
let nWas = 0; // the letter of the level that was flown before this one
let taps: number[] = [];
let marks: ('in' | 'miss')[] = [];
let combo = 0;
let score: Score = emptyScore();
let gapLeft = 70; // whole steps until the next throw
let lastSave = -1; // the last step at which a tap can still deliver this letter
let fate: End | null = null; // once tapped: how this letter will end
let time = 0;
let owed = 0;
let freeze = 0;
let shake = 0;
let flash = 0;
let doneAt = 0;
let cardAt = 0;
let fullAt = -9;
let flushed = false; // the tower has reopened at least once this round: the rhythm quickens
let doorShut: boolean[] = [];
let doorAt: number[] = [];
let reopenAt: number[] = [];
let knockAt: number[] = [];
let passAt: number[] = []; // Steam City: when the letter last slid past each shut box
let dueNow = -1; // Steam City, the lesson: the box whose mouth the falling letter is about to reach (-1 = none, or not shown)
let trail: { x: number; y: number; tapped: boolean }[] = [];
let bits: Bit[] = [];
let word = { text: '', sub: '', x: 0, y: 0, t0: -9, col: '#fff', big: false, pop: true, life: 0.9, rise: 18 };
let banner = { text: '', sub: '', t0: -9 };
let gag: Gag | null = null;
let mood: Mood = 'idle';
let moodAt = -9;
let thrownAt = -9;
let tapClock = -9;
let tappedEver = false;
let judged: Score = emptyScore();
let agree = true;
let newBest = false;
let hadBest = 0;
let hadStamp = false; // the map's stamp was already in the album before this round
let lastRound: DayRound | null = null;
let replayed: Replayed | null = null;
let savedWhy = '';
let sheet: 'none' | 'board' | 'share' = 'none';
let album: { open: boolean; pick: WorldId; at: number } = { open: false, pick: 'earth', at: -9 };
let ringFrom = 0; // orbit: where the ring stood when the last letter ended, to turn on smoothly from
let ringShown = 0;
let irisShown = ringHalf(0); // orbit: half the opening of a hatch as it is drawn; it closes in step with the rules
let gripAt = -9; // orbit: when the capsule last caught the rail
/** free targets: the letter of the level and the step at which the last letter left the mouths, to move on smoothly from */
let fieldFrom = { n: 0, s: 0 };
let hint = { hatch: -1, t0: -9 }; // orbit: the open hatch a lost letter was nearest to, shown for a moment
let caption = { head: '', text: '', t0: -9 }; // one short line under the slip: what was just archived
let notice = { text: '', t0: -9 }; // and one for the place itself: the hatches narrow
/** Atlantis: the water a letter was just lost in (`run`, 0 when none), and until when the words about it are on screen */
let ripLost = { run: 0, until: -9 };
/** how long a loss's words stay up (the `life` fieldLoss gives them) */
const RIP_WORD = 1.35;
/** A first-ever visit plays Chang'an first, whatever the date: the day of that round while it is still the first, else -1. */
let firstDay = -1;
/** this visit began with nothing on the player's record */
let freshVisit = false;
/** how many warm-up rounds this first visit has finished */
let warmDone = 0;
let courier = { x: 0, y: 0 };
let courierFrom = { x: 0, y: 0 };
let gapFull = 70;
let rate = 1; // how fast steps are being shown right now (for the test hook)
let launchNow: Launch = { vx: 0, vy: 0 }; // the throw in the air
let tapAt = { x: 0, y: 0 }; // where the letter was when it was tapped
let trace: Trace | null = null;
let endStep = 0; // the step at which the letter in the air will end, as far as is known
let tense = false; // this letter is a true near thing: only then is the approach shown slowly
let slowLeft = 0; // seconds of slow motion this letter may still use
let slowUsed = 0; // seconds of slow motion shown this round (for the test hook)
let knockWhy: Knock | '' = ''; // what last knocked the letter in the air
let openFlash = -9; // when the open pigeonholes were last pointed out (after a letter met a full one)
let mouthShown: [number, number][] = []; // each mouth as drawn: it narrows and widens where the player can watch
let sealRung = false;
let stampDue = false; // the stamp's cancellation is still to be struck, as the card settles (the card can come later than first planned)
/**
 * THE WAKING, ANNOUNCED (./rescue/postcard.ts, paintWakeBanner): a banner across the middle of the picture when the
 * day reaches a level, while the new things of that level come alight with a sparkle. `from`: the level the scene
 * holds until the banner begins (-1: none), so the place changes AT the banner. `overCard`: the store answered after
 * the card was up, so the banner plays over the card's picture.
 */
type Woke = { level: number; from: number; head: string; name: string; who: string; t0: number; overCard: boolean };
const NO_WOKE: Woke = { level: 0, from: -1, head: '', name: '', who: '', t0: -9, overCard: false };
let woke: Woke = NO_WOKE;
/** the middle of the picture, where the banner stands */
const WAKE_Y = 292;
const wokeOf = (id: WorldId, level: number, from: number, who: string, t0: number, head = goalOf(id).wakes): Woke => ({ level, from, head, name: fitRow([`LEVEL ${level} · ${levelName(id, level)}`, levelName(id, level)], VW - 16), who, t0, overCard: false });
/** "while you were away" is asked once a visit, when the cover of today's own map first shows today's level */
let awayAsked = false;
/** the level last written down as seen (so the store is not written every frame) */
let seenWritten = -1;
let bestRung = false;
let why = { text: '', sub: '' }; // the last loss, as it was told (for the test hook)
let beatLost: string[] = []; // Beat City: every loss of this round, as it was told (the card sums up these, and nothing else)
// the lagoon's grouper as shown: where the rules put it while a letter flies, and a glide to its next station in between
const FISH_AWAY: Fish = { x: -46, y: 286, dir: 1 };
let fishShown: Fish = FISH_AWAY;
let fishFrom: Fish = FISH_AWAY;
let ateAt = -9;
const rounds: Record1[] = [];

const skin = () => SKIN[world.id];
/** an underwater place: the letter travels in a bottle, and what bursts there rises */
const wet = (): boolean => world.id === 'sea' || world.id === 'atlantis';
const burst = (x: number, y: number, count: number, cols: string[], speed: number, g = 300, life = 0.7) => {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = speed * (0.3 + Math.random() * 0.7);
    bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - speed * 0.3, life, max: life, col: cols[i % cols.length] ?? '#fff', size: 2 + Math.random() * 2.5, g });
  }
};
/** `life`: seconds on screen (a reason for a loss stays long enough to be read) */
const shout = (t: string, x: number, y: number, col: string, big = false, sub = '', life = 0.9) => {
  const base = big ? 3 : 2;
  // it pops one size larger as it appears, if the screen is wide enough for that
  const pop = life <= 0.9 && width7(t, base + 1) <= VW - 12;
  const half = Math.max(width7(t, pop ? base + 1 : base), width7(sub, 2)) / 2 + 6;
  word = { text: t, sub, x: Math.max(half, Math.min(VW - half, x)), y: Math.max(64, Math.min(GROUND - 40, y)), t0: time, col, big, pop, life, rise: 18 };
};
const feel = (m: Mood) => {
  mood = m;
  moodAt = time;
};
/** where the mouth of pigeonhole i is on screen right now */
const mouthAt = (i: number): { x: number; y: number } => {
  const q = field() ? mouthsNow()[i] : undefined;
  if (q) return { x: q.x, y: q.y };
  if (world.id !== 'orbit') return { x: RACK.x, y: holeTop(i) + 20 };
  const a = ringShown + (i * Math.PI * 2) / HOLES; // the ring as it stands on screen: right in flight, between throws and at the moment a letter ends
  return { x: RING.x + Math.cos(a) * RING.r, y: RING.y + Math.sin(a) * RING.r };
};
/** the first round of a first-ever visit, when it is not today's own map: the card then leads on to today */
const warming = (): boolean => firstDay >= 0 && playDay === firstDay && firstDay !== today.day;
const short = (name: string): string => name.replace(/^THE /, '');
/** The warm-up has done its work only on SKILL: two postmarks (7 letters in) on it, once. Until then the card's main button is the same place again, and today's map is the smaller one. */
const warmedUp = (): boolean => warming() && (warmSkill || score.postmarks >= 2);
/** the day being played is an earlier one than today's (from MAPS, or an older post), and not the first visit's warm-up */
const archived = (): boolean => (trial !== null || playDay !== today.day) && !warming();

/* ---------- the Global Post Office, as rows of type ---------- */

type OfficeRows = { name: string; title: string; count: string; level: string; next: string; yours: string; crossed: string; yesterday: string; brief: string };
const some = (k: number, one: string): string => `${k} ${one}${k === 1 ? '' : 'S'}`;
/**
 * The post office in words (officeLines in ../game/rescueCommunity), fitted to this type: the alphabet has no arrow,
 * and `brief` is yesterday short enough for one row. In the browser's own store nobody else exists (`real` is false),
 * so nothing there is worded as a crowd: it is the player's own best of the day. (The standalone build's scripted
 * SAMPLE day has sample couriers in it: it is worded as a day with people, and marked SAMPLE wherever they show.)
 */
const officeRows = (id: WorldId, o: Office, gained = 0, crossed: number[] = []): OfficeRows => {
  const L = officeLines(id, o, gained, crossed);
  const y = o.yesterday;
  if (o.real || sampleDay()) return { ...L, yours: L.yours.replace(' → ', ' TO '), brief: y.couriers > 0 ? `YESTERDAY: ${y.letters} BY ${some(y.couriers, 'COURIER')}` : '' };
  const brief = y.couriers > 0 ? `YESTERDAY: ${some(y.letters, 'LETTER')}` : '';
  if (o.couriers <= 0) return { ...L, title: "TODAY'S LETTERS ARE WAITING", yesterday: brief, brief };
  const before = Math.max(0, o.letters - Math.max(0, gained));
  return { ...L, count: `YOUR BEST TODAY: ${some(o.letters, 'LETTER')}`, yours: gained > 0 ? `YOUR BEST TODAY: ${before} TO ${o.letters}` : '', yesterday: brief, brief };
};
/**
 * The post office the cover of the day in play shows: today's, or in an older post that post's own day as it ended
 * (`past`: only its count is said, and nothing at all if nobody delivered that day). None for other archive days.
 */
const officeNow = (): OfficeNow | null => {
  if (trial) return null; // practice on another map belongs to no day's post office
  if (playDay === today.day || warming()) return officeToday ? { o: officeToday, world: today.world, own: playDay === today.day, past: false } : null;
  if (today.postDay !== undefined && playDay === today.postDay && officePost && officePost.couriers > 0) return { o: officePost, world: world.id, own: true, past: true };
  return null;
};
type OfficeNow = { o: Office; world: WorldId; own: boolean; past: boolean };
/** a first visit's warm-up is played on another place than today's: what today's place is called, short */
const placeToday = (off: OfficeNow): string => short(WORLDS[off.world].name);
/** the flock said short enough to stand on the meter beside the day's letters */
const flockShort = (o: Office): string => {
  const others = o.couriers - 1;
  return !o.flock.mine ? flockLines(o).today : others <= 0 ? 'YOU ARE THE FIRST' : `YOU AND ${others} ${others === 1 ? 'OTHER' : 'OTHERS'}`;
};
/**
 * The rows of words on the meter. ON THE COVER of a day with people in it the row is FIXED and stands right under the
 * flock's birds: the day's letters and who the birds are ("14 LETTERS · YOU AND 4 OTHERS"); only while today has two
 * couriers or fewer does it take turns with yesterday's count, whose birds stand beside it in grey. Everything else
 * (the goal, what comes next, the player's share) turns in the ticker. `feed`: the feed card has no ticker and no
 * birds, so its meter turns through the count, the goal, the level, what comes next and the player's share.
 */
const meterRows = (off: OfficeNow, feed = false): string[] => {
  const o = off.o;
  const L = officeRows(off.world, o);
  if (off.past) return [`THAT DAY: ${L.count}`, L.count, L.level];
  // A WARM-UP is played on another place: the row NAMES today's place, and no bar is filled against this painting
  if (!off.own) return [fitRow(o.couriers > 0 ? [`TODAY: ${placeToday(off)} · ${some(o.letters, 'LETTER')}`, `TODAY: ${placeToday(off)}`] : [`TODAY: ${placeToday(off)} · NO LETTERS YET`, `TODAY: ${placeToday(off)}`], VW - 24)];
  const F = flockLines(o);
  if (o.couriers <= 0) return feed ? [L.title] : [L.title, F.yesterday];
  if (feed || !(o.real || sampleDay())) return [L.count, L.title, L.level, L.next, L.yours];
  return [fitRow([`${some(o.letters, 'LETTER')} · ${flockShort(o)}`, L.count], VW - 24), F.yesterday];
};
/** a user name of the chronicle as this type prints it; on the scripted sample day a sample courier is marked as one */
const whoRow = (r: ChronicleRow): string => (r.you && !r.who.startsWith('u/') ? 'YOU' : sampleDay() && !r.you ? r.who.replace(/^u\//, 'SAMPLE ') : r.who).toUpperCase();
/** the first of these that fits a row of the picture */
const fitRow = (rows: string[], w = VW - 16): string => rows.find((row) => row && width7(row, 2) <= w) ?? '';
/**
 * One line of the chronicle in one row: THE LEVEL'S NAME ALWAYS, and who crossed it. When both do not fit it is the
 * courier's name that gives way (the word SAMPLE first, then its last letters), never the level's.
 */
const chronicleRow = (r: ChronicleRow, w = VW - 16): string => {
  const who = whoRow(r);
  const bare = who.replace(/^SAMPLE /, '');
  const cuts = Array.from({ length: Math.max(0, bare.length - 4) }, (_, i) => bare.slice(0, bare.length - 1 - i));
  return fitRow([who, bare, ...cuts].map((x) => `${r.name} · ${x}`), w) || r.name;
};
/**
 * THE TICKER under the cover's words (and the last row of the card's block): one row at a time of what the day is
 * for and who is here. The shared goal, what comes next, the player's share, the flock in words, each line of the
 * day's chronicle (the newest first), the names of the board's top rows, yesterday. Only rows that have something
 * true to say and fit. `card`: the card says the player's share itself, so the row leaves it out.
 */
const tickerRows = (off: OfficeNow, w = VW - 16, card = false): string[] => {
  const o = off.o;
  if (off.past) return chronicleRows(off.world, o).filter((r) => r.state === 'done').reverse().map((r) => chronicleRow(r, w));
  const L = officeRows(off.world, o);
  const peopled = o.real || sampleDay();
  const F = flockLines(o);
  // A WARM-UP: this round is not counted, and where a round is. Nothing of today's levels is said over another place's painting.
  if (!off.own) return [fitRow(['WARM-UP ROUND: NOT COUNTED', 'WARM-UP: NOT COUNTED'], w), fitRow([`YOUR LETTERS COUNT ON ${placeToday(off)}`, `PLAY ${placeToday(off)} TO ADD YOURS`, `THEN PLAY ${placeToday(off)}`], w), peopled && F.today ? fitRow([`${placeToday(off)}: ${F.today}`], w) : ''].filter((row) => row);
  const rows: string[] = [];
  // (the goal and what comes next are on the plate itself: the ticker says who is here and what they did)
  if (peopled && o.couriers > 0) rows.push(card ? '' : L.yours);
  if (sampleDay() && o.couriers > (o.flock.mine ? 1 : 0)) rows.push('SAMPLE DAY · SCRIPTED COURIERS');
  if (peopled) rows.push(sampleDay() ? F.today.replace('COURIER', 'SAMPLE COURIER') : F.today);
  for (const r of chronicleRows(off.world, o).filter((x) => x.state === 'done').reverse()) rows.push(chronicleRow(r, w));
  const top = o.flock.top.map((name, i) => (i === o.flock.you ? 'YOU' : name ? (sampleDay() ? name : `u/${name}`) : '')).filter((x) => x);
  if (peopled && top.length > 1) rows.push(fitRow([`TOP: ${top.join(' · ')}`, `TOP: ${top.slice(0, 2).join(' · ')}`], w).toUpperCase());
  rows.push(peopled ? F.yesterday || L.brief : L.brief);
  return rows.filter((row, i) => row && width7(row, 2) <= w && rows.indexOf(row) === i);
};
/**
 * What the scene is handed for the map in play: the community level of the day being played and the player's own
 * letters in it. Nothing (today's painting as it is) in practice on another map, a warm-up, or an archive day with no office.
 * Once the last letter of a round of today has landed, the player's own lights are at least what that round delivered
 * (the store's answer follows a moment later and can only agree or add).
 */
const townWanted = (): Community => {
  const off = officeNow();
  if (!off || !off.own || off.world !== world.id) return ASLEEP;
  const mine = phase === 'done' && !save && !trial && playDay === today.day ? Math.max(off.o.yours, score.delivered) : off.o.yours;
  return { level: Math.max(0, Math.min(LEVEL_MOST, off.o.stage)), lights: Math.max(0, Math.min(OFFICE_MOST, mine)) };
};

/** `map`: a map to practise on today's letters in place of the day's own (the bonus map, or a map whose day has not come); a map is otherwise reached by its day */
const begin = (day: number, menu: boolean, map: WorldId | null = null) => {
  if (day !== firstDay) firstDay = -1;
  playDay = day;
  seed = seedOf(day);
  trial = map && map !== worldOfDay(day) ? map : null;
  world = WORLDS[trial ?? worldOfDay(day)];
  phase = menu ? 'attract' : 'play';
  open = Array.from({ length: HOLES }, () => true);
  doorShut = open.map(() => false);
  doorAt = open.map(() => -9);
  reopenAt = open.map(() => -1);
  knockAt = open.map(() => -9);
  passAt = open.map(() => -9);
  mail = null;
  n = 0;
  ix = 0;
  nWas = 0;
  taps = [];
  marks = [];
  combo = 0;
  score = emptyScore();
  gapLeft = gapFull = 84;
  fieldFrom = { n: 0, s: -84 };
  flushed = false;
  fullAt = -9;
  trail = [];
  gag = null;
  fate = null;
  newBest = false;
  banner = { text: '', sub: '', t0: -9 };
  word.t0 = -9;
  feel('idle');
  courier = { ...startOf(world.id, 0) };
  courierFrom = { ...courier };
  ringFrom = ringShown = ringAt(0, 0);
  irisShown = ringHalf(0);
  gripAt = -9;
  hint = { hatch: -1, t0: -9 };
  caption = { head: '', text: '', t0: -9 };
  notice = { text: '', t0: -9 };
  ripLost = { run: 0, until: -9 };
  fishFrom = fishShown = FISH_AWAY;
  ateAt = -9;
  trace = null;
  tense = false;
  slowUsed = 0;
  knockWhy = '';
  openFlash = -9;
  mouthShown = open.map((_, i) => mouthOf(world.id, i, 0));
  sealRung = bestRung = false;
  stampDue = false;
  woke = NO_WOKE;
  why = { text: '', sub: '' };
  beatLost = [];
  officeAfter = null;
  crossedAt = -9;
  // the last visit to this place: remembered by this browser, or (where it keeps nothing) the best the store knows
  const best = profile.maps[world.id];
  lastSeen = lastVisit(world.id) ?? (best ? { delivered: best.delivered, points: best.points, day: -1 } : null);
  throwFor(world, 0, open, seed); // looked up now, so the throw itself costs nothing
};

const throwNext = () => {
  const plan = throwFor(world, n, open, seed);
  mail = mailOf(world.id, n, plan.launch);
  lastSave = plan.offer.last;
  launchNow = plan.launch;
  endStep = plan.offer.steps;
  fate = null;
  tense = false;
  // slow motion is rationed: half a second a letter at most, a little more for the last one
  slowLeft = ix === LETTERS - 1 ? 0.8 : 0.5;
  knockWhy = '';
  trail = [];
  owed = 0;
  thrownAt = time;
  SFX.throwIt();
  if (ix === LETTERS - 1 && phase === 'play' && !save) {
    // the tenth letter is announced: everything the place has is out for it
    SFX.last();
    shout('LAST LETTER!', VW / 2 - 30, 132, GOLD, true);
  }
};
const doTap = () => {
  const m = mail;
  if (!m || m.tapped) return;
  // A FIRST-EVER TAP COSTS NOTHING: while the cover of a first visit still shows, a tap that cannot deliver is
  // answered with a knock and a word, and the letter flies on untouched. The round starts with the first tap that can.
  if (phase === 'attract' && freshVisit && rounds.length === 0 && foresee(m, true).end.kind !== 'in') {
    const can = m.s <= lastSave;
    SFX.no();
    shake = 2;
    feel('flinch');
    shout(can ? 'NOT YET' : 'TOO LATE', m.x, m.y - 34, '#ffffff', false, can ? 'WAIT FOR GOLD' : 'TRY THE NEXT ONE');
    return;
  }
  trace = null; // the last letter's path has been read: this tap starts a new one
  taps[ix] = m.s; // a whole step: the referee taps before the step with this number, exactly as here
  tap(world, m);
  tapAt = { x: m.x, y: m.y };
  const ahead = foresee(m, false);
  fate = ahead.end;
  endStep = ahead.s;
  tense = nearThing(ahead);
  tappedEver = true;
  tapClock = time;
  if (phase === 'attract') phase = 'play';
  if (world.id === 'beat') flipClock = time; // both boards kick up, whatever is on them
  if (world.id === 'beat' && !flipOf(n, m)) {
    // BEAT CITY: a flip that finds no sleeve on a board moves nothing, and the one tap is spent: a dull thud and a word
    const soon = m.s < scriptOf(n, m).land;
    SFX.no();
    shake = 2;
    feel('flinch');
    // (said where every loss of this place is said: LOSS_WORDS, clear of the instruments)
    shout(soon ? 'TOO EARLY' : 'TOO LATE', VW / 2, LOSS_WORDS, '#ffffff', false, soon ? 'NOT ON A BOARD YET' : 'IT HAD LEFT THE BOARD');
    word.rise = 0;
    return;
  }
  SFX.tap(world.id);
  freeze = 0.07;
  shake = 3;
  const cols = world.id === 'earth' ? ['#fff6e0', PAL.red, GOLD] : wet() ? ['#dff6ff', '#bfeef2', '#ffffff'] : world.id === 'moon' ? ['#ffffff', '#ffd27a', '#ff8a3c'] : ['#9fe8ff', '#ffffff', '#5fb8ff'];
  if (world.id === 'steam') {
    // THE SNAP: every lid that still takes mail springs at once, a puff at each and a flash over the hall; the letter is left alone
    flash = Math.max(flash, 0.14);
    for (let i = 0; i < HOLES; i++) {
      if (!open[i]) continue;
      const q = boxAt(n, m.s + 1, i);
      burst(q.x, q.y - 6, 5, ['#ffffff', '#fff3c4', '#bfc2cc'], 80, -90, 0.3);
    }
  } else if (world.id === 'beat') {
    // THE FLIP: the board under the sleeve kicks it off the table, in the colour of the pad it was on (white between pads)
    const pad = PADS[scriptOf(n, m).side]?.[Math.round(flipOf(n, m)?.f ?? 0)] ?? -1;
    shake = 4;
    burst(m.x, m.y, 14, ['#ffffff', INSTRUMENT_COL[pad] ?? '#ffffff'], 140, 0, 0.4);
  } else burst(m.x, m.y, 14, cols, 130, wet() ? -80 : 80, 0.45);
  // the word stands beside the path, behind the letter: the rescue itself is the big thing on screen now
  // (Beat City: the word stands at the foot of the great record, between the kick drum and the drum pad, never over an instrument)
  shout(world.tapWord, world.id === 'beat' ? VW / 2 : m.x - 64, m.y + 30, '#ffffff');
};

const NEAR = ['ONE LETTER FROM FLAWLESS', 'TWO LETTERS FROM FLAWLESS'];
/** the nearest thing this round just missed, named so there is something to go back for */
const nearest = (s: Score): string => {
  if (s.gold) return 'GOLD SEAL. THE TOP MARK.';
  if (s.delivered === LETTERS) {
    const need = GOLD_PERFECTS - s.perfect;
    return need === 1 ? 'ONE PERFECT FROM GOLD' : `${need} PERFECTS FROM GOLD`;
  }
  const short = LETTERS - s.delivered;
  if (short <= 2) return NEAR[short - 1] ?? '';
  const next = s.delivered < 4 ? 4 : s.delivered < 7 ? 7 : LETTERS;
  const need = next - s.delivered;
  // which postmark: one is struck at 4 letters in, the second at 7, the third at 10
  return `${need === 1 ? 'ONE' : need} MORE FOR POSTMARK ${s.postmarks + 1}`;
};
/** The card's one goal line. On a return to a place it is personal: this round against the last visit there. */
const goalLine = (s: Score): string => {
  if (savedWhy) return `NOT KEPT: ${savedWhy.toUpperCase()}`;
  const was = lastSeen;
  if (!was || s.gold || s.delivered === was.delivered) return nearest(s);
  const than = was.day < 0 ? 'YOUR BEST' : 'LAST TIME';
  const d = Math.abs(s.delivered - was.delivered);
  if (s.delivered > was.delivered) return `${d === 1 ? 'ONE' : d} MORE THAN ${than}`;
  return was.day < 0 ? `YOUR BEST HERE: ${was.delivered} IN` : `LAST TIME ${was.delivered} IN: BEAT IT`;
};

/** The Star Ring: what was archived, one line for each delivery of a round. Fiction; they echo the maps below. */
const ARCHIVED = ["A LETTER FROM CHANG'AN", "A SOLDIER'S LETTER HOME", 'A LANTERN NIGHT', 'A LETTER FROM THE LAGOON', "THE BELL RINGER'S NEWS", 'ONE HIGH TIDE', 'A LETTER FROM THE MOON', "A CHILD'S BIRTHDAY CARD", 'THE BLUE OF HOME', 'THE LAST LETTER'];
const arc = (a: number): number => {
  let d = a % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
};
/** The Star Ring: why this letter was lost, in a few words, and the open hatch it was nearest to. */
const ringLoss = (m: Mail, where: Miss): { text: string; sub: string; hatch: number } => {
  if (where === 'over' || where === 'away') return { text: 'DRIFTED AWAY', sub: m.tapped ? 'TOO FAR OUT' : 'NO TAP', hatch: -1 };
  if (where === 'shut') return { text: 'THAT ONE WAS SHUT', sub: 'PICK A LIT ONE', hatch: -1 };
  // on the rail between hatches: the nearest open one, and whether it was still coming or had gone by
  const a = Math.atan2(m.y - RING.y, m.x - RING.x);
  let hatch = -1;
  let gap = 9;
  let coming = false;
  for (let i = 0; i < HOLES; i++) {
    if (!open[i]) continue;
    const d = arc(hatchAngle(n, m.s, i) - a);
    const edge = Math.abs(d) - ringHalf(n);
    if (edge < gap) {
      gap = edge;
      hatch = i;
      coming = d < 0;
    }
  }
  if (coming) return gap < 0.3 ? { text: 'HATCH JUST BEHIND', sub: 'A HAIR EARLY', hatch } : { text: 'TOO EARLY', sub: 'LET IT COME ROUND', hatch };
  return gap < 0.3 ? { text: 'JUST TOO LATE', sub: 'IT HAD GONE BY', hatch } : { text: 'TOO LATE', sub: 'IT HAD GONE BY', hatch };
};

/** what has just knocked this letter back (its `knock` is the pigeonhole, or HOLES for the tower's foot) */
const knockCause = (m: Mail): Knock => {
  if (m.knock >= HOLES) return 'foot';
  if (m.knock >= 0 && !open[m.knock]) return 'full';
  if (world.id === 'earth' && shutterAt(n, m.s, open).at === m.knock) return 'shutter';
  if (world.id === 'sea' && morayAt(n, m.s).at === m.knock) return 'moray';
  if (world.id === 'moon' && m.mag >= 0) return 'magnet';
  return 'rim';
};
const KNOCK_SAYS: Record<Knock, string> = { full: 'THAT ONE WAS FULL', shutter: 'THE SHUTTER WAS SHUT', moray: 'THE MORAY HAD IT', magnet: 'DRAGGED ONTO THE RIM', rim: 'HIT THE FRAME', foot: 'UNDER THE TOWER' };
/**
 * After a loss, and only after: was the tap too early or too late? The same throw is flown again with the tap a
 * little sooner and a little later until one of them delivers. This is hindsight, told once the letter is gone;
 * nothing of it is shown while a letter can still be tapped.
 */
const hindsight = (): string => {
  const at = taps[ix];
  if (at === undefined || at < 0) return 'TAP TO SAVE IT';
  for (let d = 1; d <= 96; d++) {
    const sooner = at - d >= 0 && flight(world, n, launchNow, at - d, open).end.kind === 'in';
    const later = flight(world, n, launchNow, at + d, open).end.kind === 'in';
    if (!sooner && !later) continue;
    const hair = d <= 12;
    if (sooner && later) return hair ? 'A HAIR OFF' : 'OFF THE BEAT';
    // a sooner tap would have delivered: this one was late
    if (sooner) return hair ? 'A HAIR LATE' : 'TOO LATE';
    return hair ? 'A HAIR EARLY' : 'TOO EARLY';
  }
  return '';
};
/**
 * Is the letter just tapped a true near thing? Only then is its approach shown slowly: it will scrape in by the
 * edge of a mouth or off a knock, it will strike the frame of an open pigeonhole (or a shutter, the moray, a
 * magnet's rim), only one pigeonhole is left open, or it is the last letter of the round.
 */
const nearThing = (ahead: Sight): boolean => {
  // the round's own peaks: the last letter, and the letter for the last open pigeonhole
  if (ix === LETTERS - 1 || open.filter((o) => o).length === 1) return true;
  // otherwise only what ENDS WELL is shown slowly: a loss plays at flying speed, with its knock
  const e = ahead.end;
  if (e.kind !== 'in') return false;
  if (e.lucky || ahead.knock >= 0) return true;
  const f = field();
  if (f) {
    // in by the edge of the gape
    const q = f.mouth(n, ahead.s, e.hole);
    const along = q.side === 'above' || q.side === 'below' ? ahead.x - q.x : ahead.y - q.y;
    return q.gape / 2 - Math.abs(along) < 4;
  }
  if (world.id === 'orbit') return ringHalf(n) - hatchNear(n, ahead.s, Math.atan2(ahead.y - RING.y, ahead.x - RING.x)).off < 0.05;
  const [lo, hi] = mouthOf(world.id, e.hole, n);
  return Math.min(ahead.y - lo, hi - ahead.y) < 4;
};

const resolve = (e: End) => {
  const m = mail;
  if (!m) return;
  mail = null;
  // the path it really flew from the tap, left on the picture for a moment: why this pigeonhole, read after the fact
  if (m.tapped && phase !== 'attract') {
    const pts = [tapAt.x, tapAt.y];
    for (const q of trail) if (q.tapped) pts.push(q.x, q.y);
    pts.push(m.x, m.y);
    trace = { pts, t0: time, ok: e.kind === 'in' };
  } else if (!m.tapped) trace = null;
  ringFrom = ringShown = ringAt(n, m.s);
  fieldFrom = { n, s: m.s };
  courierFrom = { ...courier };
  fishFrom = { ...fishShown };
  const missWord = () => {
    if (e.kind !== 'miss') return;
    if (field()) fieldLoss(m, e.where);
    else if (world.id === 'orbit') {
      // every loss up here says why, and shows the hatch that was nearest
      const lost = ringLoss(m, e.where);
      if (e.where === 'hull' || e.where === 'shut') {
        // the turning hull throws it off: along the rail and outward, with nothing to pull it down
        const a = Math.atan2(m.y - RING.y, m.x - RING.x);
        gag = { kind: 'fling', x: m.x, y: m.y, t0: time, vx: -Math.sin(a) * 90 + Math.cos(a) * 70, vy: Math.cos(a) * 90 + Math.sin(a) * 70 };
        SFX.drop();
        if (e.where === 'shut' && m.knock >= 0 && m.knock < HOLES) knockAt[m.knock] = time;
        burst(m.x, m.y, 8, ['#ffffff', '#9fe8ff'], 90, 0, 0.4);
      } else {
        gag = { kind: 'bye', x: Math.max(20, Math.min(VW - 20, m.x)), y: Math.max(70, Math.min(VH - 80, m.y)), t0: time };
        SFX.bye();
      }
      hint = { hatch: lost.hatch, t0: time };
      const far = e.where === 'over' || e.where === 'away';
      why = { text: lost.text, sub: lost.sub };
      shout(lost.text, far ? Math.max(40, Math.min(VW - 40, m.x)) : m.x - 20, far ? Math.max(90, Math.min(VH - 120, m.y + 30)) : m.y - 34, '#ffffff', false, lost.sub, 1.35);
    } else {
      // every loss says why in one line, and whether the tap was early or late (hindsight: the letter is gone)
      const cause: Knock | '' = e.where === 'shut' ? knockCause(m) : m.bounces > 0 ? knockWhy : '';
      const tip = phase === 'attract' ? '' : hindsight();
      const noTap = !m.tapped;
      const say = (flavour: string, reason: string, x: number, y: number, big = false) => {
        const text = cause ? KNOCK_SAYS[cause] : noTap ? `${flavour} NO TAP` : `${flavour} ${reason}`;
        why = { text, sub: tip };
        shout(text, x, y, '#ffffff', big, tip, 1.35);
      };
      if (cause === 'full') openFlash = time; // the ones that still take mail are pointed out
      if (e.where === 'eaten') {
        // the grouper has it: he chews where he is, and a bubble or two comes up
        gag = null;
        ateAt = time;
        SFX.chomp();
        shake = 5;
        burst(m.x, m.y, 12, ['#dff6ff', '#ffffff', PAL.paper], 80, -140, 0.8);
        say('GULP!', 'FISH FOOD', m.x - 8, m.y - 78);
      } else if (e.where === 'shut') {
        gag = { kind: 'drop', x: m.x, y: m.y, t0: time };
        SFX.drop();
        say('BONK!', '', m.x - 40, m.y - 34);
      } else if (e.where === 'ground' && world.id === 'earth') {
        gag = { kind: 'goose', x: m.x, y: GROUND, t0: time };
        SFX.honk();
        say('SPLAT!', 'FELL SHORT', m.x, GROUND - 52);
      } else if (e.where === 'ground' && world.id === 'sea') {
        gag = { kind: 'fish', x: m.x, y: GROUND - 8, t0: time };
        SFX.gulp();
        say('SUNK!', 'TO THE BOTTOM', m.x, GROUND - 52);
      } else if (e.where === 'ground') {
        gag = { kind: 'poof', x: m.x, y: GROUND, t0: time };
        SFX.poof();
        burst(m.x, GROUND, 16, [skin().top, '#ffffff', skin().ground], 90, 60, 0.9);
        say('POOF!', 'FELL SHORT', m.x, GROUND - 52);
      } else {
        gag = { kind: 'bye', x: Math.max(20, Math.min(VW - 20, m.x)), y: Math.max(70, Math.min(VH - 80, m.y)), t0: time };
        SFX.bye();
        say(world.id === 'sea' ? 'POP!' : 'BYE!', world.id === 'sea' ? 'UP AND AWAY' : world.id === 'earth' ? 'OVER THE ROOF' : 'OVER THE TOP', Math.max(40, Math.min(VW - 40, m.x)), Math.max(90, m.y + 30));
      }
    }
  };
  if (save) {
    // A RESCUE: one letter, nothing tallied. The store judges the try; the page only shows it.
    resolveSave(save, m, e, missWord);
    return;
  }
  if (phase === 'attract') {
    // nothing counts until the player has tapped once: the letter misses for all to see, then flies again
    missWord();
    gapLeft = gapFull = 78;
    return;
  }
  if (taps[ix] === undefined) taps[ix] = -1;
  const t = tally(score, combo, open, e);
  combo = t.combo;
  open = t.open;
  // THE TEMPO RISES: the pause before the next throw shortens with every letter of the round
  const last = ix === LETTERS - 1;
  let wait = Math.round(world.gap[0] + 12 - ((world.gap[0] + 12 - (world.gap[1] - 14)) * ix) / (LETTERS - 1));
  if (e.kind === 'in') {
    marks.push('in');
    doorShut[e.hole] = true;
    doorAt[e.hole] = time;
    const at = mouthAt(e.hole);
    burst(at.x + 4, at.y, e.perfect ? 34 : 18, [GOLD, PAL.paper, PAL.red, '#ffffff'], e.perfect ? 240 : 170, 420, 0.9);
    shake = e.perfect ? 7 : 4;
    flash = e.perfect ? 0.3 : 0.12;
    freeze = e.perfect ? 0.11 : 0.06;
    SFX.inHole(combo, e.perfect);
    if (last) {
      // THE LAST LETTER IS IN: the round's own peak. A held beat, a shower, the fanfare, and its words at the foot of the screen.
      freeze = 0.26;
      flash = 0.36;
      shake = 8;
      burst(at.x + 4, at.y, 40, [GOLD, '#ffffff', PAL.paper, PAL.red], 260, 380, 1.2);
      burst(VW / 2, 120, 26, [GOLD, '#fff3c4', '#ffffff'], 200, 260, 1.3);
      SFX.fanfare();
      banner = { text: score.delivered === LETTERS ? 'ALL TEN IN!' : 'LAST ONE IN!', sub: t.flushed ? '+500' : '', t0: time + 0.1 };
      feel('dance');
    }
    const label = e.perfect && e.lucky ? 'LUCKY PERFECT!' : e.perfect ? 'PERFECT!' : e.lucky ? 'LUCKY!' : 'IN!';
    const ringLucky = world.id === 'orbit' && e.lucky; // the rail held it until a hatch came by
    shout(label, at.x - 50, at.y - 44, e.perfect || e.lucky ? GOLD : '#ffffff', e.perfect, `${ringLucky ? 'SCOOPED ' : ''}+${t.gained - (t.flushed ? 500 : 0)}`);
    if (world.id === 'orbit') {
      // the summit keeps what it is given: one line names it, and that hatch's fifth of the station lights
      caption = { head: 'ARCHIVED', text: ARCHIVED[(score.delivered - 1) % ARCHIVED.length] ?? '', t0: time };
      SFX.light(e.hole);
    }
    feel('cheer');
    if (t.flushed) {
      // the tower is full: the biggest moment of a round. The fifth door shuts, a beat, then every door swings open in turn.
      // Its own beat: the picture holds for a breath before anything moves.
      fullAt = time;
      flushed = true;
      freeze = Math.max(freeze, 0.2);
      for (let i = 0; i < HOLES; i++) reopenAt[i] = time + 0.55 + i * 0.12;
      if (!last) banner = { text: world.id === 'orbit' ? 'ARCHIVE UNLOCKED' : (FIELD_SAYS[world.id]?.full ?? 'TOWER FULL!'), sub: '+500', t0: time + 0.12 };
      if (world.id === 'orbit') SFX.archive();
      else SFX.towerFull();
      feel('dance');
      wait += 120;
    }
  } else {
    marks.push('miss');
    SFX.miss();
    missWord();
    feel(m.tapped ? 'flinch' : 'dismay');
  }
  ix++;
  if (ix >= LETTERS) {
    phase = 'done';
    doneAt = time;
    gapLeft = gapFull = 600; // (free targets stay where the last letter left them)
    if (warming()) warmDone++;
    if (warming() && score.postmarks >= 2) warmSkill = true;
    firstEver = Object.keys(profile.maps).length === 0 && Object.keys(profile.days).length === 0;
    noteVisit(world.id, { delivered: score.delivered, points: score.points, day: playDay });
    // the last letter keeps its moment, and a courier with a postmark to his name dances in the clear before the card comes (a touch brings it at once)
    cardAt = time + (t.flushed ? 2.1 : score.postmarks > 0 ? 1.5 : 1.1);
    // the record of the round is its day and its ten tap steps; the referee replays the day's letters from the seed
    const round: DayRound = { v: RULES, day: playDay, world: world.id, taps: taps.slice(), says: '' };
    const rp = trial ? flyAs(round, trial, seed) : replay(round);
    lastRound = round;
    replayed = rp;
    judged = rp.score;
    agree = rp.legal && JSON.stringify(judged) === JSON.stringify(score); // every field, not only the count
    rounds.push({ world: world.id, taps: taps.slice(), seed, day: playDay, score: { ...score, holes: score.holes.slice() } });
    const old = profile.maps[world.id];
    hadBest = trial ? (lastSeen?.points ?? 0) : (old?.points ?? 0);
    hadStamp = (old?.postmarks ?? 0) >= 1;
    newBest = score.points > hadBest && score.points > 0;
    stampDue = !trial && stampEarned(score); // the cancellation is struck as the card settles (see step: the card may be held back a moment)
    savedWhy = '';
    officeAfter = null;
    // practice on another map: the round is refereed and shown, and nothing of it is kept anywhere
    if (!trial) void store.saveRound(round).then((sv) => {
      profile = sv.profile;
      savedWhy = sv.ok ? '' : sv.why;
      // the Lost Letter Office: after a round of today the store may offer one letter of somebody else's to save
      if (sv.offer !== undefined && lastRound === round && round.day === today.day) takeOffer(sv.offer);
      // (a round on an earlier day changes no post office: whatever the store answers for it is not shown)
      if (!sv.office || lastRound !== round || round.day !== today.day) return;
      // the round was kept on its own day: the post office as it now stands, on the card and from now on the cover
      officeAfter = { o: sv.office, world: round.world };
      officeToday = sv.office;
      if (sv.office.crossed.length) {
        // this round's own letters carried the day over a level (the store's counter says so).
        // THE WAKING IS STAGED: if the card has not come yet it is held back about a second, the scene changes in the
        // clear, and the level's name stands under the slip with whose letters woke it. (A touch still brings the card at once.)
        // THE BANNER: in the clear between the last letter and the card (the card is held back for it); or, when the
        // store answers after the card is up, over the card's picture: never skipped
        const top = Math.max(...sv.office.crossed);
        const from = Math.max(0, Math.min(...sv.office.crossed) - 1);
        if (time < cardAt) {
          woke = wokeOf(round.world, top, from, 'WOKEN BY YOU', Math.max(time, doneAt + 0.45));
          cardAt = Math.max(cardAt, woke.t0 + WAKE_ALL - 0.1);
        } else woke = { ...wokeOf(round.world, top, -1, 'WOKEN BY YOU', time), overCard: true };
        // and it is said once more on the card, as the card shows it
        crossedAt = Math.max(time, cardAt + 0.9, woke.overCard ? woke.t0 + WAKE_ALL : 0);
        SFX.fanfare();
      }
    });
  } else {
    // the place says what changes for the next letter in the pause before it is thrown (on the slip, off the play field)
    // THE BREATHER FOLLOWS THE REOPENING: the letter thrown right after a full tower reopens is the level's roomy one
    nWas = n;
    n = slotOf(ix, t.flushed);
    if (world.id === 'orbit' && ringHalf(n) < ringHalf(nWas)) notice = { text: 'THE HATCHES NARROW', t0: time };
    if (world.id === 'beat' && CUT.on[n] && !CUT.on[nWas]) notice = { text: 'THE DJ CUTS ONE LIGHT', t0: time };
    // Atlantis: the rip is named as it starts, turns and stops (the band itself shows it from then on)
    // (while the words THE RIP CARRIED IT are still up, the slip stays on the water of the letter that was lost: see ripLost; the next water is named when they clear)
    if (world.id === 'atlantis' && Math.sign(RIP_RUN[n] ?? 0) !== Math.sign(RIP_RUN[nWas] ?? 0)) notice = { text: (RIP_RUN[n] ?? 0) > 0 ? 'THE RIP RUNS RIGHT' : (RIP_RUN[n] ?? 0) < 0 ? 'THE RIP RUNS LEFT' : 'STILL WATER', t0: ripLost.run !== 0 ? Math.max(time, ripLost.until) : time };
    if (world.id === 'moon' && stageOf(n) !== stageOf(nWas)) notice = { text: stageOf(n) > stageOf(nWas) ? 'THE RINGS NARROW' : 'THE RINGS OPEN WIDE', t0: time };
    gapLeft = gapFull = wait;
    throwFor(world, n, open, seed); // worked out during the pause, so the throw itself costs nothing
  }
};

/* ---------- THE RESCUE OF ONE LOST LETTER (the Lost Letter Office) ---------- */

/** the owner's failed flight from their tap on, flown by the same step code as every letter (their tap step is all that travelled) */
const ghostOf = (o: LostOffer): Pick<Rescue, 'ghost' | 'ghostTap' | 'ghostEnd'> => {
  const th = lostThrow(o.world, o.seed, o);
  const w = WORLDS[o.world];
  const g = mailOf(o.world, th.k, th.plan.launch);
  const ghost: number[] = [];
  let ghostTap: { x: number; y: number } | null = null;
  for (;;) {
    if (!g.tapped && o.tap >= 0 && g.s >= o.tap) {
      ghostTap = { x: g.x, y: g.y };
      tap(w, g);
      ghost.push(g.x, g.y);
    }
    const e = step(w, th.k, g, th.open);
    // (Beat City's sleeve flies fast after the flip: a dot every step there, or the path is a row of far stars)
    if (g.tapped && (g.s % (o.world === 'beat' ? 1 : 4) === 0 || e)) ghost.push(g.x, g.y);
    if (e) return { ghost, ghostTap, ghostEnd: { x: g.x, y: g.y } };
  }
};
/**
 * ONE LETTER, as its owner had it: the same map and seed, the same letter of the level, the same pigeonholes open,
 * so throwFor gives the very same throw. The round's own loop flies it (throwNext, doTap, advance, the trace and the
 * loss words); only the tally is left out, and a letter that is watched without a tap costs no try.
 */
const startSave = (o: LostOffer) => {
  SFX.pick();
  begin(o.day, false);
  const th = lostThrow(o.world, o.seed, o);
  firstDay = -1;
  trial = null;
  world = WORLDS[o.world];
  seed = o.seed;
  open = th.open.slice();
  doorShut = open.map((isOpen) => !isOpen);
  n = th.k;
  nWas = n;
  ix = o.n;
  courier = { ...startOf(world.id, n) };
  courierFrom = { ...courier };
  ringFrom = ringShown = ringAt(n, 0);
  irisShown = ringHalf(n);
  fieldFrom = { n, s: -84 };
  mouthShown = open.map((_, i) => mouthOf(world.id, i, n));
  lastSeen = null;
  lostOffer = null;
  save = { o, left: o.left, state: 'fly', ...ghostOf(o), next: null, tries: 0 };
  gapLeft = gapFull = 96;
};
/** the rescue is over (or put down): back to today's cover, with the next letter on offer if the store named one */
const endSave = (another: boolean) => {
  const sv = save;
  save = null;
  const next = sv ? sv.next : null;
  if (another && next) {
    startSave(next);
    return;
  }
  SFX.pick();
  begin(today.day, true);
  takeOffer(next);
};
const tries = (k: number): string => `${k} ${k === 1 ? 'TRY' : 'TRIES'} LEFT`;
/** the store's word on a try */
const answerSave = (sv: Rescue, r: RescueWire) => {
  if (save !== sv) return;
  sv.next = r.next && !declined.has(r.next.id) ? r.next : null;
  if (r.state === 'saved') lostSaved = Math.max(lostSaved + 1, r.saved);
  if (r.state === 'missed' && r.left > 0) {
    // NOT THIS TIME: said plainly, with what is left, and the same letter is thrown again
    sv.left = r.left;
    sv.state = 'fly';
    doorShut = open.map((isOpen) => !isOpen);
    banner = { text: 'NOT THIS TIME', sub: tries(r.left), t0: time };
    gapLeft = gapFull = 132;
    return;
  }
  sv.left = 0;
  sv.state = r.state === 'spent' ? 'missed' : r.state;
  phase = 'done';
  doneAt = time;
  cardAt = time + (r.state === 'saved' ? 1.0 : 0.9);
  if (r.state === 'saved') {
    SFX.fanfare();
    banner = { text: 'SAVED!', sub: '', t0: time };
  }
};
/** a rescue letter has ended: untapped it cost nothing and flies again; tapped it is one try, and the store judges it */
const resolveSave = (sv: Rescue, m: Mail, e: End, missWord: () => void) => {
  const at = taps[ix];
  if (!m.tapped || at === undefined) {
    missWord();
    taps = [];
    gapLeft = gapFull = 78;
    return;
  }
  sv.tries++;
  if (e.kind === 'in') {
    doorShut[e.hole] = true;
    doorAt[e.hole] = time;
    const p = mouthAt(e.hole);
    burst(p.x + 4, p.y, e.perfect ? 34 : 22, [GOLD, PAL.paper, PAL.red, '#ffffff'], e.perfect ? 240 : 180, 420, 0.9);
    shake = e.perfect ? 7 : 4;
    flash = e.perfect ? 0.3 : 0.14;
    freeze = 0.08;
    SFX.inHole(1, e.perfect);
    shout(e.perfect ? 'PERFECT!' : e.lucky ? 'LUCKY!' : 'IN!', p.x - 50, p.y - 44, e.perfect || e.lucky ? GOLD : '#ffffff', e.perfect);
    feel('dance');
  } else {
    SFX.miss();
    missWord();
    feel('flinch');
  }
  taps = [];
  sv.state = 'asking';
  gapLeft = gapFull = 1000000; // nothing is thrown until the store has answered
  const ask = store.rescue;
  if (!ask) {
    answerSave(sv, { state: 'closed', why: '', left: 0, saved: lostSaved, next: null });
    return;
  }
  void ask(sv.o.id, at).then((r) => answerSave(sv, r));
};

/** the offer as rows of type no wider than `wide` */
const offerRows = (o: LostOffer, wide: number, ask: boolean): string[] => {
  const plain = wrap7(offerLines(o).join(' '), wide).slice(0, 3);
  const asked = wrap7(`${offerLines(o).join(' ')}. SAVE IT?`, wide);
  // the question is asked in words only where it costs no row: the key beside it says SAVE IT anyway
  return ask && asked.length <= plain.length ? asked : plain;
};
/** ON THE COVER, for a player who has played today: the offer stands in the band under the ground, never on the play field */
const coverStrip = (): { o: LostOffer; rows: string[]; box: Box; yes: Box; no: Box } | null => {
  const o = lostOffer;
  if (!LOST_ON || !o || save || phase !== 'attract' || inFeed() || trial || playDay !== today.day || coverSlip()) return null;
  const rows = offerRows(o, VW - 32, false);
  const y = GROUND + 5;
  const ky = y + 6 + rows.length * 16;
  return { o, rows, box: { x: 8, y, w: VW - 16, h: 77 }, yes: { x: 14, y: ky, w: 204, h: 77 - 6 - rows.length * 16 - 4 }, no: { x: 224, y: ky, w: 122, h: 77 - 6 - rows.length * 16 - 4 } };
};
/** ON THE COVER, the owner's slip: somebody delivered a letter of theirs. Shown until THANKS (or the first throw of a round). */
const coverSlip = (): { s: Stranger; rows: [string, string]; more: number; box: Box; ok: Box; thanks: string } | null => {
  const s = news[0];
  if (!LOST_ON || !s || save || phase !== 'attract' || inFeed()) return null;
  const y = GROUND + 5;
  const rows = strangerLines(s);
  // the key stands at the end of the shorter of the two rows, and is a short OK where THANKS would touch the words
  const at = width7(rows[0], 2) <= width7(rows[1], 2) ? 0 : 1;
  const room = VW - 16 - 20 - 8 - width7(rows[at], 2);
  const thanks = room >= 96 ? 'THANKS' : 'OK';
  const w = thanks === 'OK' ? 48 : 96;
  return { s, rows, more: news.length - 1, box: { x: 8, y, w: VW - 16, h: 77 }, ok: { x: VW - 14 - w, y: y + (at === 0 ? 23 : 45), w, h: at === 0 ? 23 : 26 }, thanks };
};
/** ON THE POSTCARD, after the player's own round today: the same offer as a strip of the card */
const cardOffer = (): LostOffer | null => (LOST_ON && !save && phase === 'done' && !trial && playDay === today.day ? lostOffer : null);
const decline = () => {
  if (lostOffer) declined.add(lostOffer.id);
  lostOffer = null;
  SFX.pick();
};
/** the card that ends a rescue: what happened, said plainly, and the way on */
type SaveCard = { title: string; rows: { text: string; col: string }[]; mark: boolean; keys: string[]; y: number; h: number };
const saveCard = (sv: Rescue): SaveCard => {
  const wide = CARD.w - 24;
  const who = `u/${sv.o.who}`;
  const rows: { text: string; col: string }[] = [];
  const add = (text: string, col: string) => wrap7(text, wide).forEach((row) => rows.push({ text: row, col }));
  let title = 'NOT THIS TIME';
  if (sv.state === 'saved') {
    title = 'SAVED!';
    add(`${who} WILL SEE YOUR POSTMARK`, PAL.line);
    if (sv.o.sample) add('SAMPLE OFFICE: A SCRIPTED PLAYER, NOBODY IS TOLD', '#7d6e58');
    add(guardianLine(lostSaved), lostSaved >= GUARDIAN_AT ? PAL.goldDark : '#7d6e58');
  } else if (sv.state === 'taken') {
    title = 'ALREADY SAVED';
    add(`SOMEBODY DELIVERED ${who}'S LETTER FIRST`, PAL.line);
  } else if (sv.state === 'closed') {
    title = 'OFFICE CLOSED';
    add('THIS LETTER IS NOT WAITING ANY MORE', PAL.line);
  } else {
    add('NO TRIES LEFT ON THIS LETTER', PAL.line);
    add(`${who}'S LETTER ${sv.o.n + 1} WAITS FOR SOMEBODY ELSE`, '#7d6e58');
  }
  const keys = sv.next ? ['SAVE ANOTHER', 'BACK TO TODAY'] : ['BACK TO TODAY'];
  const mark = sv.state === 'saved';
  const h = 16 + 34 + (mark ? 64 : 0) + rows.length * 17 + 10 + keys.length * 40 + 8;
  return { title, rows, mark, keys, y: Math.round((VH - h) / 2), h };
};
const saveKey = (p: SaveCard, i: number): Box => ({ x: CARD.x + 12, y: p.y + p.h - 8 - (p.keys.length - i) * 40, w: CARD.w - 24, h: 34 });
const saveCardNow = (sv: Rescue) => {
  const p = saveCard(sv);
  return { ...p, boxes: p.keys.map((_, i) => saveKey(p, i)) };
};

/* ---------- touch: anywhere on the page counts ---------- */

type Box = { x: number; y: number; w: number; h: number };
const CARD = { x: 14, w: VW - 28 };
const inside = (b: Box, x: number, y: number) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
/** The things to do with a finished round, at the foot of the postcard: the first is the wide main button (and a touch
 *  off the card), the other three a row under it. A first-ever visitor's main button is the SAME place again until the
 *  warm-up has been played well (see warmedUp); only then does it lead on to today's map, which may be the hardest.
 *  A round on an earlier day (from MAPS, or in an older post) always has a button to today's map. */
type Act = 'AGAIN' | 'TODAY' | 'BOARD' | 'COPY' | 'MAPS';
const cardActs = (): Act[] => (warmedUp() ? ['TODAY', 'AGAIN', 'BOARD', 'MAPS'] : warming() || archived() ? ['AGAIN', 'TODAY', 'BOARD', 'MAPS'] : ['AGAIN', 'BOARD', 'COPY', 'MAPS']);
/** what a button says: the main one says in full what it does */
const actLabel = (a: Act, main: boolean): string => {
  if (a === 'COPY') return store.kind === 'reddit' ? 'COMMENT' : 'COPY';
  if (!main) return a;
  if (a === 'TODAY') return `PLAY TODAY: ${short(WORLDS[today.world].name)}`;
  if (a === 'AGAIN') return warming() ? `PLAY ${short(world.name)} AGAIN` : 'PLAY AGAIN';
  return a;
};

/**
 * THE POSTCARD, laid out: what it says and where each row stands, worked out from the round. The card is as tall as
 * what it has to say and stands in the middle of the picture; the drawing and the touch both read this one plan.
 */
type CardPlan = {
  y: number; h: number; title: string[]; titleScale: number; address: number; squares: number; joke: string[]; jokeY: number; marks: number; stats: number; goal: number;
  /** THE LIVING POSTCARD's block, high on the card: its name and flock, the five cells, what this round added, and (`line`) one more row that turns */
  office: { y: number; yours: string; line: boolean } | null; stamp: number; story: string[]; acts: number; foot: number;
  /** a first visit's warm-up round: the Living Postcard's one line, that this round is not counted and where one is (null: not a warm-up) */
  warm: { y: number; rows: string[] } | null;
  /** the Lost Letter Office's strip: one letter of somebody else's to save (null: nothing is offered) */
  offer: { y: number; rows: string[]; h: number } | null;
};
const CARD_TOP = 56;
/** THE LIVING POSTCARD's block on the card without its turning row: the sentence, the big bar, what comes next with the flock, the player's own part */
const CARD_BLOCK = 17 + 34 + 21 + 17;
const CARD_BAR = 30;
/** Beat City's ways of losing a sleeve, as beatLoss tells them: the card's title when it is the commonest, and how the card counts it */
const BEAT_LOSSES: { said: string[]; title: string; long: string; short: string }[] = [
  { said: ['THE MIX CUT IT'], title: 'Cut from the Mix', long: 'CUT BY THE MIX', short: 'MIX CUT' },
  { said: ['NO FLIP'], title: 'Drain Collector', long: 'NOT FLIPPED', short: 'NO FLIP' },
  { said: ['TOO EARLY'], title: 'Ahead of the Beat', long: 'FLIPPED TOO EARLY', short: 'EARLY' },
  { said: ['TOO LATE'], title: 'Behind the Beat', long: 'FLIPPED TOO LATE', short: 'LATE' },
  { said: ['ON THE RIM', 'BETWEEN PADS'], title: 'Between Pads', long: 'FLIPPED BETWEEN PADS', short: 'BETWEEN PADS' },
  { said: ['ALREADY FULL'], title: 'Encore Nobody Asked For', long: 'SENT TO A FULL INSTRUMENT', short: 'FULL' },
];
/**
 * BEAT CITY'S CARD SUMS UP THE LOSSES THAT HAPPENED, each as it was told when it happened (the round's outcome alone
 * cannot tell a light the mixer cut from a rim, or a flip too early from no flip): the title is the commonest, the
 * line counts them all. Any other map, a round with nothing lost, or a round not played here: the card as it was.
 */
const beatCard = (card: { title: string; joke: string }, wide: number): { title: string; joke: string } => {
  if (world.id !== 'beat' || score.gold || !beatLost.length || beatLost.length !== LETTERS - score.delivered) return card;
  const rows = BEAT_LOSSES.map((k) => ({ k, n: beatLost.filter((t) => k.said.includes(t)).length })).filter((r) => r.n > 0);
  if (!rows.length) return card;
  // (the commonest first; a tie keeps the order of the list)
  rows.sort((a, b) => b.n - a.n);
  const long = `LOST: ${rows.map((r) => `${r.n} ${r.k.long}`).join(', ')}.`;
  const joke = wrap7(long, wide).length <= 3 ? long : `LOST: ${rows.map((r) => `${r.n} ${r.k.short}`).join(', ')}.`;
  return { title: rows[0]?.k.title ?? card.title, joke };
};
const cardPlan = (): CardPlan => {
  const s = score;
  const wide = CARD.w - 20;
  // the big line is a TITLE chosen by how the letters were lost (never a scolding; a first-ever round is FIRST DAY ON THE JOB)
  const card = beatCard(replayed ? cardOf(replayed, world.id) : { title: rankName(s), joke: '' }, wide);
  const name = firstEver && !s.gold && s.delivered < LETTERS ? 'FIRST DAY ON THE JOB' : card.title.toUpperCase();
  let titleScale = 3;
  let title = wrap7(name, wide, 3);
  if (title.length > 2 || title.some((row) => width7(row, 3) > wide)) {
    titleScale = 2;
    title = wrap7(name, wide, 2);
  }
  const jokeAll = wrap7(card.joke.toUpperCase(), wide).slice(0, 3);
  const offered = cardOffer();
  const offerText = offered ? offerRows(offered, wide, true) : [];
  const L = officeAfter ? officeRows(officeAfter.world, officeAfter.o, officeAfter.o.gained, officeAfter.o.crossed) : null;
  // A WARM-UP adds nothing to today's Living Postcard: the card says so in one line, and where a round does
  const warmRows = !L && warming() && officeToday ? wrap7(`WARM-UP: NOT COUNTED · PLAY TODAY: ${short(WORLDS[today.world].name)} TO ADD YOUR LETTERS`, wide).slice(0, 3) : [];
  const earned = !trial && stampEarned(s);
  // the stamp's story is told once, when the stamp is new; after that one line says it is in the album
  const told = trial ? [practiceWords(trial).card] : earned && !hadStamp ? wrap7(STAMPS[world.id].story, wide).slice(0, 3) : [earned || hadStamp ? 'IN YOUR ALBUM' : '4 LETTERS IN EARNS IT'];
  /** the rows in order, each standing under the one before; `full` keeps the whole story, else it is one line pointing to MAPS (a sentence is never cut) */
  const lay = (full: boolean, joked = true, goaled = true, line = true): CardPlan => {
    const story = full ? told : ['ITS STORY IS IN MAPS'];
    const joke = joked ? jokeAll : [];
    let y = 15 + title.length * (titleScale * 7 + 3) + 5;
    const address = y;
    y += 108;
    // THE LIVING POSTCARD stands high on the card, right under the address: what everyone did today, and this round's part in it
    let office: CardPlan['office'] = null;
    if (L) {
      office = { y: y + 6, yours: L.yours || L.count || L.title, line };
      y += 6 + CARD_BLOCK + (line ? 16 : 0) + 2;
    }
    let warm: CardPlan['warm'] = null;
    if (warmRows.length) {
      warm = { y: y + 6, rows: warmRows };
      y += 6 + 17 + warmRows.length * 16 + 2;
    }
    const squares = y;
    y += 32;
    const jokeY = y;
    y += joke.length * 16 + (joke.length ? 6 : 0);
    const marks = y;
    y += 31;
    const stats = y;
    y += 17;
    const goal = y;
    y += goaled ? 21 : 0;
    const stamp = y + 6;
    y += 6 + 17 + story.length * 16 + 5;
    // RESCUE MY LETTER: one lost letter of somebody else's, with its own two keys, above the card's buttons
    let offer: CardPlan['offer'] = null;
    if (offerText.length) {
      const oh = 5 + offerText.length * 16 + 26 + 4;
      offer = { y: y + 2, rows: offerText, h: oh };
      y += 2 + oh + 4;
    }
    const acts = y;
    y += 72;
    const foot = y + 2;
    y += 38;
    const h = y + 5;
    return { y: Math.max(CARD_TOP, Math.round((CARD_TOP + VH - 4 - h) / 2)), h, title, titleScale, address, squares, joke, jokeY, marks, stats, goal, office, warm, stamp, story, acts, foot, offer };
  };
  // the card never grows past the picture: first the stamp's story gives way (it is in MAPS), then the one line about
  // the squares, then the round's own goal line, and last the turning row of the Living Postcard (its cells stay)
  const room = VH - 4 - CARD_TOP;
  for (const plan of [lay(true), lay(false), lay(false, false), lay(false, false, false)]) if (plan.h <= room) return plan;
  return lay(false, false, false, false);
};
const cardBox = (): Box => {
  const p = cardPlan();
  return { x: CARD.x, y: p.y, w: CARD.w, h: p.h };
};
/** the buttons of the postcard; `y0` is the top of the card as it is drawn (it slides in and jolts under the gold seal) */
const actBox = (i: number, y0?: number): Box => {
  const p = cardPlan();
  const top = (y0 ?? p.y) + p.acts;
  const w = (CARD.w - 20 - 12) / 3;
  return i === 0 ? { x: CARD.x + 10, y: top, w: CARD.w - 20, h: 36 } : { x: CARD.x + 10 + (i - 1) * (w + 6), y: top + 40, w, h: 30 };
};
/** the two keys of the postcard's offer strip: SAVE IT and NOT NOW */
const offerKeys = (y0?: number): { yes: Box; no: Box } | null => {
  const p = cardPlan();
  if (!p.offer) return null;
  const y = (y0 ?? p.y) + p.offer.y + 5 + p.offer.rows.length * 16;
  return { yes: { x: CARD.x + 14, y, w: 180, h: 26 }, no: { x: CARD.x + 200, y, w: CARD.w - 214, h: 26 } };
};
/** on the cover: MAPS, one tap away, large in the corner; and in an earlier day, the way to today's map beside it (the rest of the cover is for the rescue) */
const COVER_MAPS: Box = { x: 8, y: 604, w: 112, h: 32 };
const COVER_TODAY: Box = { x: 128, y: 604, w: 224, h: 32 };
/**
 * THE MAPS ALBUM: an aged sheet over the picture. The six maps of the calendar stand in a 3 x 2 grid of mounts in the
 * order of their days (ROTATION), each with its name, its stamp (or the empty mount), its postmarks down the side, when
 * its day is, and its own PLAY. Under them the bonus map (the Lagoon) is one strip with its PLAY; under that, the story
 * of the map that is picked.
 */
const SHEET = { x: 10, y: 58, w: VW - 20, h: 574 };
const ALBUM_CLOSE: Box = { x: SHEET.x + SHEET.w - 82, y: SHEET.y + 8, w: 72, h: 30 };
const MOUNT_COLS = 3;
const MOUNT_W = 106;
const MOUNT_H = 164;
const MOUNT_GAP = 3;
const GRID_TOP = SHEET.y + 78;
const mountBox = (i: number): Box => ({ x: SHEET.x + 8 + (i % MOUNT_COLS) * (MOUNT_W + MOUNT_GAP), y: GRID_TOP + Math.floor(i / MOUNT_COLS) * (MOUNT_H + 4), w: MOUNT_W, h: MOUNT_H });
/** the mount's PLAY: its whole width at the foot, 30 units high */
const mountPlay = (i: number): Box => ({ x: mountBox(i).x + 5, y: mountBox(i).y + MOUNT_H - 35, w: MOUNT_W - 10, h: 30 });
/** how small the stamp stands in a mount, and where (the postmarks stand in a column to its right) */
const MOUNT_STAMP = 0.72;
const GRID_BOTTOM = GRID_TOP + Math.ceil(ROTATION.length / MOUNT_COLS) * (MOUNT_H + 4);
/** the bonus map (no day of its own: practice only) has a strip under the grid: its small stamp, its name, BONUS MAP and its PLAY */
const BONUS_H = 40;
const bonusBox = (i: number): Box => ({ x: SHEET.x + 8, y: GRID_BOTTOM + 2 + i * (BONUS_H + 4), w: SHEET.w - 16, h: BONUS_H });
const bonusPlay = (i: number, now: boolean): Box => {
  const b = bonusBox(i);
  const w = now ? 124 : 90;
  return { x: b.x + b.w - 6 - w, y: b.y + 5, w, h: 30 };
};
/** where the story of the picked map begins: under the bonus strips */
const STORY_TOP = GRID_BOTTOM + 2 + BONUS.length * (BONUS_H + 4) + 4;
/** in the album, on Reddit: the one opt-in key that asks for a user flair from the best stamp */
const ALBUM_WEAR: Box = { x: SHEET.x + 12, y: SHEET.y + SHEET.h - 36, w: SHEET.w - 24, h: 28 };

/* ---------- the sheets over the picture: board and comment are DOM (./rescue/sheets.ts), the album is drawn here ---------- */

const sheetRoot = document.getElementById('r-sheet');
// A sheet opens under the very finger that asked for it: the click that follows that touch must not press
// whatever key of the sheet has just appeared there (it once copied the comment when BOARD was touched).
let sheetShownAt = -1e9;
const showSheet = (root: HTMLElement) => {
  if (root.hidden) sheetShownAt = performance.now();
  root.hidden = false;
};
sheetRoot?.addEventListener('click', (e) => {
  if (performance.now() - sheetShownAt > 450) return;
  e.stopPropagation();
  e.preventDefault();
}, { capture: true });
const closeSheet = () => {
  sheet = 'none';
  if (sheetRoot) {
    sheetRoot.hidden = true;
    sheetRoot.replaceChildren();
  }
};
const nice = (t: string): string => t.charAt(0) + t.slice(1).toLowerCase();
/** the day's postcard question: what the store sent for today, else the map's own */
const questionFor = (day: number) => (day === today.day && today.question ? today.question : questionOf(worldOfDay(day)));
/** `tried`: a line just written, to be checked against what the store kept (a server may refuse one) */
const openBoard = (tried?: string) => {
  const root = sheetRoot;
  if (!root) return;
  const day = playDay;
  void store.board(day).then((entries) => {
    const mine = entries.find((e) => e.mine);
    const line = mine ? mine.round.says : '';
    const q = questionFor(day);
    sheet = 'board';
    showSheet(root);
    // THE LIVING POSTCARD of the day on the board: its chronicle in full (who crossed each level), and the flock in words
    const off = officeNow();
    const shown = off && (day === today.day ? !off.past : off.past) ? off : null;
    const L = shown ? officeRows(shown.world, shown.o) : null;
    const report = store.report;
    const tidy = (t: string): string => t.split(' · ').map((x) => (/^(u\/|YOU$)/.test(x) ? x : x.split(' ').map(nice).join(' '))).join(' · ');
    const post = shown && L
      ? {
          head: `${tidy(POSTCARD)} · ${tidy(goalOf(shown.world).title)}${sampleDay() ? ' · SAMPLE DAY' : ''}`,
          // (the couriers are said once: by the flock's own words when there are any, else in the count)
          count: shown.o.couriers > 0 ? `${tidy(shown.o.real || sampleDay() ? some(shown.o.letters, 'LETTER') : L.count)}${shown.o.stage > 0 ? ` · ${tidy(L.level)}` : ''}` : tidy(L.title),
          flock: shown.o.real || sampleDay() ? tidy(flockLines(shown.o).today) : '',
          title: tidy(CHRONICLE),
          rows: chronicleRows(shown.world, shown.o).map((r) => ({
            done: r.state === 'done',
            text: r.state === 'done' ? `${tidy(r.name)} · ${r.you && !r.who.startsWith('u/') ? 'you' : sampleDay() && !r.you ? r.who.replace(/^u\//, 'Sample ') : r.who}` : `${tidy(r.name)} · at ${some(levelGoal(r.level, shown.o.ladder), 'letter').toLowerCase()}`,
          })),
        }
      : null;
    boardSheet(root, {
      title: `${day === today.day ? "Today's" : 'Archive'} board · Day ${day + 1} · ${nice(dateOf(day, false))}`,
      local: STANDALONE && store.kind === 'local',
      reddit: store.kind === 'reddit',
      entries,
      line,
      ask: q.ask,
      prompt: q.prompt,
      note: tried !== undefined && tried.trim() !== '' && line !== tried.trim().slice(0, 60) ? 'That line was not kept. Try other words.' : '',
      played: !!mine,
      ...(post ? { postcard: post } : {}),
      // (only where there are moderators to hear of it: inside a Reddit post)
      ...(store.kind === 'reddit' && report ? { onReport: (who: string) => void report(day, who) } : {}),
      onLine: (says) => void store.writeLine(day, says).then(() => openBoard(says)),
      onShare: () => openShare('show'),
      onClose: closeSheet,
    });
    root.scrollTop = 0;
    // the player's own row is in sight when the board opens
    root.querySelector('.row.mine')?.scrollIntoView({ block: 'nearest' });
  });
};
/**
 * The comment as it would be posted: the title and the line chosen by how the letters were lost, the ten squares,
 * with the line on the letter (shareCard: the very text the server writes). It is built from the player's row on the
 * day's board, which is what a comment carries; before there is a row, from the round the referee just replayed.
 */
const commentNow = async (): Promise<string> => {
  const r = lastRound;
  if (!r || !replayed) return '';
  const mine = (await store.board(r.day)).find((e) => e.mine);
  return shareCard({ day: r.day, world: r.world, says: mine ? mine.round.says : '' }, profile.streak, mine && mine.t.legal ? mine.t : replayed);
};
/**
 * The comment sheet. 'show' only shows the text (on Reddit nothing is sent or copied until a key is pressed);
 * 'copy' puts it on the clipboard; 'post' asks the store to post it under the day's post in the player's own name,
 * and falls back to the clipboard when Reddit does not take it. Never automatic: 'post' is only ever the POST key.
 */
const openShare = (how: 'show' | 'copy' | 'post' = 'show') => {
  const root = sheetRoot;
  const r = lastRound;
  if (!root || !r) return;
  const onReddit = store.kind === 'reddit';
  void commentNow().then(async (text) => {
    if (!text) return;
    let state: 'ready' | 'copied' | 'posted' | 'failed' | 'fellback' | 'unposted' = 'ready';
    if (how === 'post') {
      const posted = await store.comment(r.day);
      if (posted === 'posted') state = 'posted';
      else state = (await store.post(text)) === 'copied' ? 'fellback' : 'unposted';
    } else if (how === 'copy' || !onReddit) state = (await store.post(text)) === 'copied' ? 'copied' : 'failed';
    sheet = 'share';
    showSheet(root);
    shareSheet(root, {
      text,
      state,
      day: r.day + 1,
      reddit: onReddit,
      who: today.name ?? '',
      local: STANDALONE && store.kind === 'local',
      onPost: () => openShare('post'),
      onCopy: () => openShare('copy'),
      onBoard: () => openBoard(),
      onClose: closeSheet,
    });
    root.scrollTop = 0;
  });
};
const openAlbum = (pick: WorldId) => {
  SFX.pick();
  album = { open: true, pick, at: time };
};
/** the flair key of the album: 'idle' until pressed; a refusal is not told, the key only stops asking */
let wear: { state: 'idle' | 'asking' | 'worn' | 'off'; text: string } = { state: 'idle', text: '' };
const canWear = (): boolean => store.kind === 'reddit' && !!store.wear && wear.state !== 'off' && ROTATION.some((id) => (profile.maps[id]?.postmarks ?? 0) >= 1);
const pressWear = () => {
  const ask = store.wear;
  if (!ask || wear.state === 'asking') return;
  SFX.pick();
  wear = { state: 'asking', text: '' };
  void ask().then((text) => {
    wear = text ? { state: 'worn', text: text.toUpperCase() } : { state: 'off', text: '' };
  });
};
/** a touch on the album: close it, PLAY any map (one touch), wear the flair, or pick a mount or the bonus strip to read its story */
const pressAlbum = (x: number, y: number) => {
  if (time < album.at + 0.2) return;
  if (inside(ALBUM_CLOSE, x, y) || !inside(SHEET, x, y)) {
    album.open = false;
    return;
  }
  if (canWear() && inside(ALBUM_WEAR, x, y)) {
    pressWear();
    return;
  }
  for (let i = 0; i < BONUS.length; i++) {
    const id = BONUS[i];
    if (!id || !inside(bonusBox(i), x, y)) continue;
    if (inside(bonusPlay(i, lastDayOf(id, today.day) === today.day), x, y)) {
      // the bonus map: today's letters, for practice only (or, on a day that was its own, that day's round)
      SFX.pick();
      album.open = false;
      firstDay = -1;
      begin(today.day, true, id);
      return;
    }
    if (album.pick !== id) SFX.pick();
    album.pick = id;
    return;
  }
  for (let i = 0; i < ROTATION.length; i++) {
    const id = ROTATION[i];
    if (!id || !inside(mountBox(i), x, y)) continue;
    if (inside(mountPlay(i), x, y)) {
      // one touch plays it: today's map counts for the board; an earlier day's is practice; a map whose day has not
      // come yet is practice on today's letters
      const day = lastDayOf(id, today.day);
      SFX.pick();
      album.open = false;
      firstDay = -1;
      if (day >= 0) begin(day, true);
      else begin(today.day, true, id);
      return;
    }
    if (album.pick !== id) SFX.pick();
    album.pick = id;
    return;
  }
};
const press = (clientX: number, clientY: number) => {
  wake();
  const r = canvas.getBoundingClientRect();
  const x = ((clientX - r.left) / Math.max(1, r.width)) * VW;
  const y = ((clientY - r.top) / Math.max(1, r.height)) * VH;
  if (album.open) {
    pressAlbum(x, y);
    return;
  }
  if (phase === 'done' && save) {
    // the card that ends a rescue: its keys, or a touch anywhere off it (the first key)
    if (time < cardAt + 0.45) return;
    const p = saveCard(save);
    let hit = -1;
    p.keys.forEach((_, i) => {
      if (inside(saveKey(p, i), x, y)) hit = i;
    });
    if (hit < 0 && inside({ x: CARD.x, y: p.y, w: CARD.w, h: p.h }, x, y) && clientX >= 0) return;
    endSave(p.keys[Math.max(0, hit)] === 'SAVE ANOTHER');
    return;
  }
  if (save) {
    // a rescue in flight: every touch is the one tap (while the store is checking a try there is nothing to tap)
    if (save.state === 'fly') doTap();
    return;
  }
  if (phase === 'done') {
    if (time < cardAt) {
      // the dance is not a lock: a touch brings the card now
      if (time > doneAt + 0.5) cardAt = time;
      return;
    }
    if (time < cardAt + 0.45) return;
    const ok = offerKeys();
    const offered = cardOffer();
    if (ok && offered && clientX >= 0) {
      // the Lost Letter Office's strip: one touch accepts, one declines
      if (inside(ok.yes, x, y)) {
        startSave(offered);
        return;
      }
      if (inside(ok.no, x, y)) {
        decline();
        return;
      }
    }
    const acts = cardActs();
    let act: Act | '' = '';
    acts.forEach((label, i) => {
      if (inside(actBox(i), x, y)) act = label;
    });
    // the main button, or a touch anywhere off the postcard: straight on. A touch on the card itself is only reading.
    if (!act && (!inside(cardBox(), x, y) || clientX < 0)) act = acts[0] ?? 'AGAIN';
    if (act === 'BOARD') { SFX.pick(); openBoard(); }
    else if (act === 'COPY') { SFX.pick(); openShare('show'); }
    else if (act === 'MAPS') openAlbum(world.id);
    else if (act === 'TODAY') { SFX.pick(); begin(today.day, true); } // the first delivery is done: on to today's map
    else if (act === 'AGAIN') begin(playDay, false, trial);
    return;
  }
  if (phase === 'attract' && !mail?.tapped && clientX >= 0) {
    // the Lost Letter Office on the cover: the owner's slip (THANKS), or one letter on offer (SAVE IT / NOT NOW)
    const sl = coverSlip();
    if (sl && inside(sl.box, x, y)) {
      if (inside(sl.ok, x, y)) {
        news = [];
        SFX.pick();
      }
      return;
    }
    const st = coverStrip();
    if (st && inside(st.box, x, y)) {
      if (inside(st.yes, x, y)) startSave(st.o);
      else if (inside(st.no, x, y)) decline();
      return;
    }
  }
  if (phase === 'attract' && !mail?.tapped && inside(COVER_MAPS, x, y)) {
    openAlbum(world.id);
    return;
  }
  if (phase === 'attract' && !mail?.tapped && officeNow()) {
    if (sampleDay() && store.sampleLevel && inside(coverSample(), x, y)) {
      // the scripted sample day: the next level, and the office as the store now tells it
      store.sampleLevel((store.sampleLevel() + 1) % (LEVEL_MOST + 1));
      SFX.pick();
      const before = officeToday?.stage ?? 0;
      void store.today().then((td) => {
        officeToday = td.office ?? officeToday;
        // a level gained is announced as on a real day (marked as the sample it is)
        const after = officeToday?.stage ?? 0;
        if (after > before) {
          woke = wokeOf(world.id, after, before, 'SAMPLE DAY', time);
          SFX.fanfare();
        }
      });
      return;
    }
    if (inside(coverPlate(), x, y)) {
      // the Living Postcard's plate: the day's chronicle and board
      SFX.pick();
      openBoard();
      return;
    }
  }
  if (phase === 'attract' && !mail?.tapped && archived() && inside(COVER_TODAY, x, y)) {
    SFX.pick();
    begin(today.day, true);
    return;
  }
  doTap();
};
/** a round played in the feed's small window (src/client/pigeon.ts marks it): Reddit's scrolling must pass through */
const inlinePlay = (): boolean => document.documentElement.classList.contains('inline-play');
window.addEventListener('pointerdown', (e) => {
  if (inFeed()) return; // the feed card is not played: a touch there opens the post (src/client/pigeon.ts)
  if (sheet !== 'none' || (e.target instanceof Element && e.target.closest('button'))) return; // a sheet of paper is open, or a key was pressed: the touch is for it
  if (!inlinePlay()) e.preventDefault(); // inline in the feed the gesture is left to Reddit (scroll traps)
  press(e.clientX, e.clientY);
}, { passive: false });
window.addEventListener('keydown', (e) => {
  if (inFeed()) return;
  if (sheet !== 'none') {
    if (e.code === 'Escape') closeSheet();
    return;
  }
  if (album.open) {
    if (e.code === 'Escape' || (!e.repeat && (e.code === 'Space' || e.code === 'Enter'))) album.open = false;
    return;
  }
  if (e.code === 'Space' || e.code === 'Enter') {
    if (!inlinePlay()) e.preventDefault(); // inline, Space still scrolls the feed (scroll traps)
    if (!e.repeat) press(-1, -1);
  }
});
/** opens a map from outside a round: a map of the calendar on its latest day; the bonus map, or a map whose day has not come, on today's letters for practice */
const openMap = (id: WorldId) => {
  save = null; // (a rescue in play is put down)
  const d = ROTATION.includes(id) ? lastDayOf(id, today.day) : -1;
  if (d >= 0) begin(d, true);
  else begin(today.day, true, id);
};
// a row of map buttons for testing: the maps of the calendar in their order, then the bonus map
document.querySelectorAll('[data-map]').forEach((el) => el.addEventListener('click', () => {
  wake();
  openMap(ALL_MAPS[Number(el.getAttribute('data-map') ?? '0')] ?? 'earth');
  document.querySelectorAll('[data-map]').forEach((b) => b.classList.toggle('sel', b === el));
}));
document.getElementById('r-mute')?.addEventListener('click', (e) => {
  muted = !muted;
  wake();
  if (e.currentTarget instanceof HTMLElement) {
    e.currentTarget.classList.toggle('off', muted);
    e.currentTarget.setAttribute('aria-pressed', muted ? 'false' : 'true');
  }
});

/* ---------- loop ---------- */

/** Looks ahead from this moment: the path the letter takes (a point every 8 steps) and how it ends. */
const foresee = (from: Mail, withTap: boolean): Sight => {
  const g: Mail = { ...from };
  if (withTap) tap(world, g);
  const pts: number[] = [];
  const had = g.bounces;
  let knock = -1;
  for (;;) {
    const e = step(world, n, g, open);
    if (g.s % 8 === 0) pts.push(g.x, g.y);
    if (knock < 0 && g.bounces > had) knock = g.knock;
    if (e) return { pts, end: e, x: g.x, y: g.y, s: g.s, knock };
  }
};

const ease = (k: number) => k * k * (3 - 2 * k);
const advance = (dt: number) => {
  time += dt;
  shake = Math.max(0, shake - dt * 28);
  flash = Math.max(0, flash - dt * 1.7);
  for (const b of bits) {
    b.vy += b.g * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
  }
  bits = bits.filter((b) => b.life > 0);
  for (let i = 0; i < HOLES; i++) {
    const at = reopenAt[i] ?? -1;
    if (at >= 0 && time >= at) {
      reopenAt[i] = -1;
      doorShut[i] = false;
      doorAt[i] = time;
      SFX.doorOpen(i);
      const p = mouthAt(i);
      burst(p.x, p.y, 10, [GOLD, '#ffffff', PAL.paper], 150, 260, 0.6);
      shake = 3;
      if (i === HOLES - 1) flash = 0.18;
    }
  }
  // the mouths close and open to what the letter in hand (or the next one) will find, where the player can watch
  for (let i = 0; i < HOLES; i++) {
    const to = mouthOf(world.id, i, Math.min(n, LETTERS - 1));
    const at = mouthShown[i] ?? to;
    const k = Math.min(1, dt * 8);
    mouthShown[i] = [at[0] + (to[0] - at[0]) * k, at[1] + (to[1] - at[1]) * k];
  }
  if (phase === 'done') {
    // the card's own sounds, when their moment comes: the gold seal struck, a new best
    if (stampDue && !save && time >= cardAt + 0.9) {
      stampDue = false;
      SFX.stamp(0);
    }
    if (score.gold && !sealRung && time >= cardAt + 1.4) {
      sealRung = true;
      SFX.seal();
      buzz([30, 30, 60]);
    }
    if (newBest && !bestRung && time >= cardAt + 0.8) {
      bestRung = true;
      SFX.best();
    }
    return;
  }
  if (freeze > 0) {
    freeze -= dt;
    return;
  }
  if (!mail) {
    // the pause between throws is counted in whole steps too
    owed += dt / STEP;
    while (owed >= 1 && gapLeft > 0) {
      owed -= 1;
      gapLeft--;
    }
    const k = ease(1 - gapLeft / Math.max(1, gapFull));
    const to = startOf(world.id, n);
    courier = { x: courierFrom.x + (to.x - courierFrom.x) * k, y: courierFrom.y + (to.y - courierFrom.y) * k };
    // the ring turns on to where the next letter needs it, always forward
    // the ring keeps its own pace through the pause (a loss is read on a wheel that turns as it did), and from a
    // third of the way through it also turns on to where the next letter needs it, always forward
    const done = gapFull - gapLeft;
    const pace = ringRate(nWas);
    const coast = ringFrom + pace * gapFull * STEP;
    let target = ringAt(n, 0);
    while (target < coast) target += Math.PI * 2;
    ringShown = ringFrom + pace * done * STEP + (target - coast) * ease(Math.max(0, (done / Math.max(1, gapFull) - 0.35) / 0.65));
    // the irises close to what the next letter will find, where the player can watch them do it
    irisShown += (ringHalf(n) - irisShown) * Math.min(1, dt * 7);
    // the grouper swims on to where the next letter will find it (or in from the open lagoon, the first time)
    const ft = (world.id === 'sea' ? fishAt(n, 0) : null) ?? FISH_AWAY;
    const swum = Math.abs(ft.x - fishFrom.x) > 3 && k < 0.97;
    fishShown = { x: fishFrom.x + (ft.x - fishFrom.x) * k, y: fishFrom.y + (ft.y - fishFrom.y) * k, dir: swum ? (ft.x > fishFrom.x ? 1 : -1) : ft.dir };
    if (gapLeft <= 0) throwNext();
    return;
  }
  // TEMPO. Flights quicken a little with every letter. Slow motion is kept for a true near thing (see nearThing),
  // never before the tap, and is rationed (slowLeft). A letter nothing can save is off the screen in about half a second.
  const m0 = mail;
  const dr = Math.hypot(m0.x - RING.x, m0.y - RING.y) - RING.r;
  const near = m0.tapped && (field() ? endStep - m0.s < 26 : world.id === 'orbit' ? dr > 0 && dr < 26 : m0.vx > 0 && RACK.x - m0.x < 34 && RACK.x - m0.x > 0);
  const doomed = m0.tapped ? fate?.kind === 'miss' : m0.s > lastSave;
  const brisk = 1 + Math.min(0.12, 0.014 * ix);
  const hurry = Math.min(9, Math.max(2, ((endStep - m0.s) * STEP) / 0.45));
  const slow = near && tense && slowLeft > 0;
  // a knock that is about to happen is always seen, at the least at flying speed
  if (doomed) rate = m0.tapped && m0.bounces === 0 && near ? (slow ? 0.45 : brisk) : hurry;
  else rate = slow ? 0.45 : brisk;
  // the Star Ring: the swing round the wheel is the show; even a lost one is seen to land, only a little faster
  if (world.id === 'orbit' && m0.tapped) rate = m0.grip > 0 ? 0.3 : doomed ? 1.5 : slow ? 0.45 : brisk;
  // Steam City: a snap that missed is watched to its end (the lids dropping before the mouth, or the rim), only a little faster
  if (world.id === 'steam' && m0.tapped && doomed) rate = Math.min(rate, 1.6);
  if (rate < 0.5 && m0.grip === 0) {
    slowLeft -= dt;
    slowUsed += dt;
  }
  owed += (dt * rate) / STEP;
  while (owed >= 1 && mail) {
    owed -= 1;
    const m = mail;
    const before = m.bounces;
    const clung = m.grip;
    const yWas = m.y;
    const e = step(world, n, m, open);
    if (m.grip > 0 && clung === 0) {
      // it has caught the rail between hatches: a beat of suspense while the ring turns on under it
      gripAt = time;
      SFX.cling();
      burst(m.x, m.y, 6, ['#ffffff', '#9fe8ff'], 60, 0, 0.3);
      owed = Math.min(owed, 1);
    }
    if (m.bounces > before && !e) {
      // knocked back once, with a clear word; a second knock ends it
      knockWhy = knockCause(m);
      SFX.shut();
      shake = 5;
      freeze = 0.09;
      if (m.knock >= 0 && m.knock < HOLES) knockAt[m.knock] = time;
      burst(m.x, m.y, 8, ['#ffffff', skin().top], 90, 200, 0.35);
      // one word, in white (never red on a red tower); if the letter is lost by it, the reason follows in full
      const KNOCK_WORD: Record<Knock, string> = { full: 'FULL!', shutter: 'CLACK!', moray: 'CHOMP!', magnet: 'DRAGGED!', rim: 'CLANG!', foot: 'BONK!' };
      shout(KNOCK_WORD[knockWhy], m.x - 34, m.y - 30, '#ffffff', false, knockWhy === 'shutter' ? 'SHUTTER' : knockWhy === 'magnet' ? 'BY THE MAGNET' : '');
      const ahead = foresee(m, false);
      fate = ahead.end;
      endStep = ahead.s;
      // off a knock and still going in: the rarest thing in the game, and it gets its slow moment
      if (ahead.end.kind === 'in') tense = true;
      feel('flinch');
    }
    if (world.id === 'steam' && !e) {
      const taking = open.filter((o) => o).length;
      // the blink is over: every lid drops with one clack
      if (m.tapped && m.s === m.t0 + blinkOf(n, taking) + 1) SFX.clack();
      // IN FRONT OF A SHUT BOX: the letter slides past its mouth, and that lid ticks (a chance just went by)
      if (!lidsUp(n, m.s, m.t0, taking)) {
        for (let i = 0; i < HOLES; i++) {
          if (!open[i]) continue;
          const q = boxAt(n, m.s, i);
          if (yWas < q.y && m.y >= q.y && Math.abs(m.x - q.x) <= (i === 4 ? q.gape / 2 + 3 : q.shell / 2)) {
            passAt[i] = time;
            SFX.tick();
          }
        }
      }
    }
    // ON THE HALF BEAT: a bump, the landing, the middle of a pad, and the loop of what is filled (the rules' own steps)
    if (world.id === 'beat' && !e) beatStep(m);
    if (m.s % 3 === 0) trail.push({ x: m.x, y: m.y, tapped: m.tapped });
    if (world.id === 'earth' && !e && shutterAt(n, m.s, open).at >= 0 && shutterAt(n, m.s - 1, open).at < 0) SFX.clack();
    if (e) resolve(e);
    if (freeze > 0) break;
  }
  if (mail) {
    ringShown = ringAt(n, mail.s);
    const f = world.id === 'sea' ? fishAt(n, mail.s) : null;
    if (f) fishShown = f;
  }
};

/* ---------- drawing ---------- */

const disc = (cx: number, cy: number, r: number, col: string) => {
  for (let dy = -r; dy <= r; dy++) {
    const w = Math.round(Math.sqrt(r * r - dy * dy));
    R(c, cx - w, cy + dy, w * 2, 1, col);
  }
};
const ring = (cx: number, cy: number, r: number, col: string, wide = 2) => {
  c.strokeStyle = col;
  c.lineWidth = wide;
  c.beginPath();
  c.arc(cx, cy, r, 0, Math.PI * 2);
  c.stroke();
};
/** a red cross with a pale edge: where the letter ends if nothing saves it */
const cross = (x: number, y: number, r: number) => {
  const pass = (col: string, wide: number) => {
    c.strokeStyle = col;
    c.lineWidth = wide;
    c.beginPath();
    c.moveTo(x - r, y - r);
    c.lineTo(x + r, y + r);
    c.moveTo(x + r, y - r);
    c.lineTo(x - r, y + r);
    c.stroke();
  };
  pass('#fff6e0', 6);
  pass(PAL.redLight, 3);
};
const dots = (pts: number[], col: string, size: number, alpha: number) => {
  c.globalAlpha = alpha;
  for (let i = 0; i + 1 < pts.length; i += 2) R(c, (pts[i] ?? 0) - size / 2, (pts[i + 1] ?? 0) - size / 2, size, size, col);
  c.globalAlpha = 1;
};

/** how large a rescued letter and its carrier are drawn: twice life size, popping past that as the tap lands. Picture only: the rules fly a point. */
const rescueScale = (): number => {
  const t = time - tapClock;
  if (t < 0.07) return 1 + 1.7 * (t / 0.07);
  if (t < 0.22) return 2.7 - 0.7 * ease((t - 0.07) / 0.15);
  return 2;
};
/** Chang'an's carrier: an OIL-PAPER UMBRELLA seen from the side. A flat cone of vermilion paper on bamboo ribs, a dark cap, struts and a long bamboo handle the letter hangs from. */
const paintUmbrella = (x: number, y: number) => {
  const top = y - 27;
  const rim = y - 19;
  const half = 14;
  const panels = 6;
  const at = (i: number): number => x - half + (i * 2 * half) / panels;
  // the handle, with its grip at the letter
  R(c, x - 0.75, top, 1.5, 22, '#e2c078');
  R(c, x - 1, y - 7, 2, 3, '#7a4a22');
  // the struts under the paper, from the rim in to the runner on the handle
  c.strokeStyle = '#b8862a';
  c.lineWidth = 0.7;
  c.beginPath();
  for (const i of [0, 1.5, 4.5, 6]) {
    c.moveTo(at(i), rim + 1);
    c.lineTo(x, rim + 7);
  }
  c.stroke();
  R(c, x - 1.5, rim + 6, 3, 2, '#7a4a22');
  // the paper: vermilion panels between the ribs, in two tones
  for (let i = 0; i < panels; i++) {
    c.fillStyle = i % 2 ? '#c8371b' : '#e2502a';
    c.beginPath();
    c.moveTo(x, top);
    c.lineTo(at(i), rim);
    c.lineTo(at(i + 1), rim);
    c.closePath();
    c.fill();
  }
  // the bamboo ribs over it, and the bound edge of the paper
  c.strokeStyle = '#f4dca0';
  c.lineWidth = 0.6;
  c.beginPath();
  for (let i = 0; i <= panels; i++) {
    c.moveTo(x, top);
    c.lineTo(at(i), rim);
  }
  c.stroke();
  R(c, x - half, rim - 0.5, half * 2, 1.5, '#7a1f10');
  for (let i = 0; i <= panels; i++) R(c, at(i) - 0.5, rim, 1, 2, '#f4dca0');
  // the cap at the point
  R(c, x - 1.5, top - 1.5, 3, 2.5, '#3a2218');
  R(c, x - 0.5, top - 3.5, 1, 2, '#3a2218');
};
const drawMail = (m: Mail) => {
  const { x, y } = m;
  const t = m.s * STEP;
  // lines of force first, in the picture's own measure
  if (world.id === 'moon' && m.mag >= 0) {
    // the ring has it: a line of force from the capsule to the magnet
    c.strokeStyle = 'rgba(120,220,255,0.9)';
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(RACK.x, holeTop(m.mag) + 20);
    c.stroke();
  }
  if (world.id === 'orbit' && m.tapped && m.grip === 0) {
    c.strokeStyle = 'rgba(120,220,255,0.55)';
    c.lineWidth = 1;
    c.setLineDash([3, 3]);
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(RING.x, RING.y);
    c.stroke();
    c.setLineDash([]);
  }
  // THE RESCUE IS THE BIG THING ON SCREEN: once tapped, the letter and what carries it are drawn large about the letter itself
  // (Beat City: only a FLIPPED sleeve is in the air; a spent tap leaves it on the table, where it only hops from bumper to bumper)
  const fired = world.id === 'beat' && !!flipOf(n, m);
  // (Atlantis: the falling bottle has to be seen to fit a mouth 22 to 32 units wide, so it grows far less than elsewhere)
  const k = world.id === 'beat' ? (fired ? rescueScale() * 0.8 : beatHop(m)) : m.tapped && world.id !== 'steam' ? (world.id === 'atlantis' ? 1 + (rescueScale() - 1) * 0.35 : rescueScale()) : 1;
  if (fired) {
    // its shadow stays on the table, on the rules' own path: the sleeve is seen to fly over the bumpers
    c.globalAlpha = 0.4;
    R(c, x - 4, y + 5, 14, 12, '#000000');
    c.globalAlpha = 1;
  }
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  c.translate(-x, -y);
  if (world.id === 'steam') {
    // a plain letter with a dark edge, IN FRONT of the whole machine (the snap does not touch it, so it is
    // never drawn large). The depth is shown: its shadow lies on whatever box it is sliding past.
    mouthsNow().forEach((q, i) => {
      const tall = i === 4 ? GRATE.deep : BODY;
      if (x + 12 < q.x - q.shell / 2 || x - 4 > q.x + q.shell / 2 || y + 11 < q.y - 4 || y - 1 > q.y + tall) return;
      c.save();
      c.beginPath();
      c.rect(q.x - q.shell / 2, q.y - 4, q.shell, tall + 4);
      c.clip();
      R(c, x - 4, y - 1, 16, 12, 'rgba(0,0,0,0.55)');
      c.restore();
    });
    R(c, x - 8, y - 6, 16, 12, '#0f0d13');
    R(c, x - 7, y - 5, 14, 10, '#fff6e0');
    R(c, x - 7, y - 5, 14, 1.5, '#ffffff');
    R(c, x - 2, y - 1.5, 4, 3, PAL.red);
  } else if (world.id === 'beat') {
    drawSleeve(m);
  } else if (world.id === 'earth') {
    if (m.tapped) paintUmbrella(x, y);
    paintLetter(c, x, y, m.tapped ? Math.sin(time * 3) * 0.2 : t * 12);
  } else if (world.id === 'atlantis') {
    // the lantern jellyfish holds the bottle until the tap; then the bottle dives alone
    if (!m.tapped) paintJellyfish(c, x, y - 13, 1, time, true);
    // (let go, the bottle tips the way the rip carries it)
    paintBottle(c, x, y, m.tapped ? m.vx / 70 : 0);
  } else if (world.id === 'sea') {
    if (m.tapped) {
      c.globalAlpha = 0.3;
      disc(x, y - 1, 13, '#dff6ff');
      c.globalAlpha = 0.9;
      R(c, x - 7, y - 11, 4, 2, '#ffffff');
      c.globalAlpha = 1;
    }
    R(c, x - 2.5, y - 6, 5, 9, 'rgba(190,240,225,0.95)');
    R(c, x - 1.5, y - 8, 3, 2, '#8a5a34');
    R(c, x - 1.5, y - 4, 3, 5, PAL.paper);
    R(c, x - 2.5, y - 6, 1, 9, '#ffffff');
  } else {
    if (world.id === 'orbit' && m.grip > 0) {
      // holding on to the rail: sparks, and a tight white ring
      ring(x, y, 9 + Math.sin(time * 40) * 1.5, '#ffffff', 2);
      for (let q = 0; q < 4; q++) R(c, x + Math.cos(time * 30 + q * 1.6) * 10 - 1, y + Math.sin(time * 30 + q * 1.6) * 10 - 1, 2, 2, q % 2 ? '#9fe8ff' : '#ffffff');
    } else if (world.id === 'orbit' && m.tapped) {
      // the magnet's halo
      ring(x, y, 8 + ((time * 20) % 5), 'rgba(120,220,255,0.7)', 1);
    }
    disc(x, y, 5, '#d9dde4');
    R(c, x - 5, y - 0.5, 10, 1.5, PAL.red);
    R(c, x - 2, y - 4, 2, 2, '#ffffff');
    if (world.id === 'moon' && m.tapped) {
      const f = Math.max(0, 0.45 - (time - tapClock));
      if (f > 0) for (let i = 0; i < 3; i++) R(c, x - 7 + i * 2, y + 5 + i * 2, 3, 4 + ((i * 3 + Math.floor(time * 30)) % 5) * f * 3, i % 2 ? '#ffd27a' : '#ff8a3c');
    }
  }
  c.restore();
};

/** one pigeonhole of the tower: its door, its blind or ring, and whatever guards it */
const drawHole = (i: number, lit: boolean) => {
  const y = holeTop(i);
  const h = RACK.pitch - RACK.gap;
  const jolt = time - (knockAt[i] ?? -9) < 0.25 ? Math.sin((time - (knockAt[i] ?? 0)) * 70) * 2.5 : 0;
  const x = RACK.x + jolt;
  const since = time - (doorAt[i] ?? -9);
  // the mouth as it stands right now (the Moon's docking rings narrow and widen through the level)
  const [lo, hi] = mouthShown[i] ?? mouthOf(world.id, i, n);
  const sc = art();
  if (sc) {
    // the place paints its own window: lit and inviting when open, its own door with a postmark when shut
    sc.hole(c, i, !doorShut[i], Math.max(0, since), time);
    if (doorShut[i]) return;
  } else {
    R(c, x, y, RACK.w - 5, h, '#17121c');
    R(c, x, y + h - 3, RACK.w - 5, 3, 'rgba(255,255,255,0.08)');
  }
  if (doorShut[i]) {
    // the door swings shut over the letter, with a postmark on it
    const s = Math.min(1, since / 0.16);
    const dw = Math.round((RACK.w - 5) * s);
    R(c, x, y, dw, h, PAL.paper);
    R(c, x, y, dw, 2, '#ffffff');
    R(c, x, y + h - 2, dw, 2, '#c9b78f');
    if (s >= 1) {
      disc(x + 22, y + h / 2, 9, PAL.red);
      disc(x + 22, y + h / 2, 6, PAL.paper);
      R(c, x + 17, y + h / 2 - 1, 10, 2, PAL.red);
    }
    return;
  }
  // an open hole is lit inside, so open against shut is a difference of brightness
  const fresh = since < 0.5;
  c.globalAlpha = sc ? (fresh ? 0.6 * (1 - since / 0.5) : 0) : fresh ? 0.9 : 0.34 + 0.1 * Math.sin(time * 4 + i);
  R(c, x, lo, RACK.w - 5, hi - lo, fresh ? '#fff3c4' : '#ffb347');
  c.globalAlpha = 1;
  if (world.id === 'earth' && lo > y) {
    // the blind over the top window
    for (let s = 0; s < lo - y; s += 4) R(c, x, y + s, RACK.w - 5, 3, s % 8 ? '#8f2414' : '#c8371b');
    R(c, x, lo - 1, RACK.w - 5, 1.5, PAL.line);
  }
  if (world.id === 'earth' && n >= SHUTTER_FROM && phase !== 'done') {
    // the servant's round: his lantern hangs by the window he is at, and its two lattice shutters swing to at a
    // steady pace, so the moment they meet can be read ahead; shut, they knock mail back
    const s = mail ? mail.s : 0;
    const sh = shutterAt(n, s, open);
    if (sh.soon === i) {
      const shut = sh.at === i;
      const p = shut ? 1 : Math.min(1, (s % SHUTTER_BEAT) / SHUTTER_BEAT / SHUTTER_WARN);
      const w = RACK.w - 5;
      const half = Math.round((w / 2) * p);
      for (const left of [true, false]) {
        const px = left ? x : x + w - half;
        R(c, px, y, half, h, '#5a2012');
        for (let b = 2; b < half - 1; b += 5) R(c, px + b, y + 2, 2, h - 4, '#d9a441');
        if (half > 4) {
          R(c, px, y + 12, half, 2, '#d9a441');
          R(c, px, y + h - 14, half, 2, '#d9a441');
        }
        R(c, left ? px + half - 1.5 : px, y, 1.5, h, '#2a0e08');
      }
      R(c, x, y, w, 1.5, '#2a0e08');
      R(c, x, y + h - 1.5, w, 1.5, '#2a0e08');
      if (shut) disc(x + w / 2, y + h / 2, 3, GOLD);
      // the lantern: amber while the shutters swing, red once they are shut
      const lx = x - 9;
      const ly = y + 9 + Math.sin(time * 5 + i) * 1.5;
      R(c, lx + 2, y + 1, 1.5, ly - y - 5, '#2a0e08');
      disc(lx + 3, ly, 5, shut ? '#ff5a3c' : Math.floor(time * 9) % 2 ? '#ffd27a' : '#f2a03c');
      R(c, lx, ly - 6, 6, 2, '#2a0e08');
      R(c, lx, ly + 4, 6, 2, '#2a0e08');
      R(c, lx + 2, ly - 2, 2, 4, '#fff6d8');
    }
  }
  if (world.id === 'moon') {
    // the docking ring: narrow, and a magnet when its lamp is lit
    const on = magnetAt(n, mail ? mail.s : 0, open) === i;
    const soon = !on && magnetAt(n, (mail ? mail.s : 0) + 30, open) === i;
    R(c, x, y, RACK.w - 5, lo - y, '#3a3d46');
    R(c, x, hi, RACK.w - 5, y + h - hi, '#3a3d46');
    R(c, x - 3, lo - 2, 6, 2, on ? '#7fe0ff' : '#aab0bc');
    R(c, x - 3, hi, 6, 2, on ? '#7fe0ff' : '#aab0bc');
    disc(x - 8, y + 4, 3, on ? '#7fe0ff' : soon ? (Math.floor(time * 10) % 2 ? '#ffd27a' : '#6a5a30') : '#3a3d46');
    if (on) {
      // the field, as far as it reaches
      for (let a = 0; a < 3; a++) {
        const rr = 14 + ((time * 26 + a * 21) % MAGNET.reach);
        c.strokeStyle = `rgba(120,220,255,${(0.55 * (1 - rr / MAGNET.reach)).toFixed(2)})`;
        c.lineWidth = 1.5;
        c.beginPath();
        c.arc(RACK.x + 4, y + h / 2, rr, Math.PI * 0.62, Math.PI * 1.38);
        c.stroke();
      }
    }
  }
  if (world.id === 'sea' && (lo > y || hi < y + h)) {
    // the mouth is a little narrower than the arch: a pale stone sill above and below shows exactly what takes mail
    for (const [sy, sh] of [[y, lo - y], [hi, y + h - hi]]) {
      if ((sh ?? 0) <= 0) continue;
      R(c, x, sy ?? y, RACK.w - 5, sh ?? 0, '#e6dcc0');
      R(c, x, (sy ?? y) + (sy === y ? (sh ?? 0) - 0.5 : 0), RACK.w - 5, 0.5, '#6a5c48');
    }
  }
  if (world.id === 'sea') {
    const mo = morayAt(n, mail ? mail.s : 0);
    if (mo.at === i) {
      // the moray's head is out of this window
      const yy = y + h / 2;
      R(c, x - 16, yy - 6, 30, 12, '#5d7a2f');
      R(c, x - 20, yy - 4, 6, 8, '#6f8f3a');
      R(c, x - 16, yy - 6, 30, 2, '#86a84a');
      R(c, x - 14, yy - 4, 3, 3, '#ffe36e');
      R(c, x - 13, yy - 3, 1.5, 1.5, '#14161a');
      R(c, x - 20, yy + 1, 12, 1.5, '#1a2412');
      for (let s = 0; s < 3; s++) R(c, x - 19 + s * 4, yy + 2, 1.5, 2, '#ffffff');
    } else if (mo.soon === i) {
      // two eyes in the dark: it is coming to this window next
      const blink = Math.floor(time * 8) % 2 === 0;
      R(c, x + 10, y + h / 2 - 3, 3, 3, blink ? '#ffe36e' : '#a8922e');
      R(c, x + 18, y + h / 2 - 3, 3, 3, blink ? '#ffe36e' : '#a8922e');
    }
  }
  if (time - openFlash < 0.55 && Math.floor((time - openFlash) * 9) % 2 === 0) {
    // a letter has just met a full pigeonhole: these are the ones that still take mail (told after the loss, in white)
    R(c, x - 4, lo - 2, RACK.w + 3, 2.5, '#ffffff');
    R(c, x - 4, hi, RACK.w + 3, 2.5, '#ffffff');
    R(c, x - 4, lo - 2, 2.5, hi - lo + 4, '#ffffff');
  }
  if (lit) {
    const p = 0.55 + 0.45 * Math.sin(time * 18);
    c.globalAlpha = 0.45 + 0.4 * p;
    R(c, x, lo, RACK.w - 5, hi - lo, GOLD);
    c.globalAlpha = 1;
    R(c, x - 4, lo - 2, RACK.w + 3, 2.5, '#ffffff');
    R(c, x - 4, hi, RACK.w + 3, 2.5, '#ffffff');
    R(c, x - 4, lo - 2, 2.5, hi - lo + 4, '#ffffff');
  }
};

const drawTower = (lit: number) => {
  const k = skin();
  const bottom = RACK.top + RACK.holes * RACK.pitch;
  if (!art()) {
    R(c, RACK.x, bottom, RACK.w, GROUND - bottom, k.woodDark); // the stone foot
    R(c, RACK.x, bottom, RACK.w, 3, k.wood);
    R(c, RACK.x - 3, RACK.top - 8, RACK.w + 6, 8, k.woodDark); // the cap
    R(c, RACK.x - 5, RACK.top - 11, RACK.w + 10, 4, k.wood);
    R(c, RACK.x, RACK.top, RACK.w, bottom - RACK.top, k.wood);
  }
  for (let i = 0; i < HOLES; i++) drawHole(i, lit === i);
};

const FIFTH = (Math.PI * 2) / HOLES;
/** where the painted relics drift round the wheel (src/proto/scenes/starring.ts): they glow when the archive unlocks */
const RELICS: [number, number][] = [[148, 232], [187, 190], [233, 180], [287, 190], [334, 226], [144, 352], [117, 402], [330, 360], [274, 398], [228, 401], [318, 402], [300, 432], [338, 316]];
const sweep = (r: number, from: number, to: number, col: string, wide: number) => {
  c.strokeStyle = col;
  c.lineWidth = wide;
  c.beginPath();
  c.arc(RING.x, RING.y, r, from, to);
  c.stroke();
};
/** Orbit: the hub and its ring of five hatches, which really turns */
const drawRing = (lit: number) => {
  const a0 = ringShown;
  const full = time - fullAt; // seconds since the wheel was last filled
  const waking = full >= 0 && full < 1.7;
  if (waking) {
    // ARCHIVE UNLOCKED: everything the station keeps answers; the relics adrift round it glow
    c.globalCompositeOperation = 'lighter';
    const k = Math.min(1, full / 0.5) * (1 - Math.max(0, full - 1.2) / 0.5);
    RELICS.forEach(([x, y], i) => {
      const pulse = 0.6 + 0.4 * Math.sin(time * 9 + i * 1.9);
      for (const [r, al] of [[15, 0.1], [10, 0.16], [6, 0.24]]) {
        c.globalAlpha = (al ?? 0.1) * k * pulse;
        disc(Math.round(x), Math.round(y), r ?? 8, i % 2 ? '#ffe2a8' : '#9fe8ff');
      }
    });
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
  }
  // the painted wheel, turned to where the rules have it
  starScene.ring(c, a0, time);
  // THE STATION'S LIGHTS: every delivery lights that hatch's fifth of the wheel, a cool archive light on the rim and the inner ring
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < HOLES; i++) {
    const since = time - (doorAt[i] ?? -9);
    // lit while the hatch holds its letter; when the wheel reopens the light lingers a moment and goes out
    const level = doorShut[i] ? Math.min(1, since / 0.22) : fullAt > 0 && (doorAt[i] ?? -9) > fullAt && since < 0.6 ? 1 - since / 0.6 : 0;
    if (level <= 0) continue;
    const a = a0 + i * FIFTH;
    const fresh = doorShut[i] && since < 0.45 ? 1 - since / 0.45 : 0;
    const glow = 0.75 + 0.25 * Math.sin(time * 3 + i);
    sweep(73, a - FIFTH / 2 + 0.03, a + FIFTH / 2 - 0.03, `rgba(90,220,255,${(0.42 * level * glow).toFixed(2)})`, 8);
    sweep(73, a - FIFTH / 2 + 0.03, a + FIFTH / 2 - 0.03, `rgba(200,250,255,${(0.75 * level).toFixed(2)})`, 2);
    sweep(46, a - FIFTH / 2 + 0.05, a + FIFTH / 2 - 0.05, `rgba(90,220,255,${(0.3 * level * glow).toFixed(2)})`, 6);
    if (fresh > 0) sweep(73, a - FIFTH / 2, a + FIFTH / 2, `rgba(255,255,255,${(0.8 * fresh).toFixed(2)})`, 11);
  }
  if (waking) {
    // the full wheel: one light runs right round the rim, and then the whole station burns bright for a breath
    if (full < 0.55) {
      const head = a0 - Math.PI / 2 + (full / 0.55) * Math.PI * 2;
      for (let q = 0; q < 6; q++) sweep(73, head - 0.22 * (q + 1), head - 0.22 * q, `rgba(255,255,255,${(0.95 - q * 0.15).toFixed(2)})`, 11 - q);
    } else {
      const k = (1 - Math.max(0, full - 1.2) / 0.5) * (0.6 + 0.4 * Math.sin(time * 14));
      sweep(73, 0, Math.PI * 2, `rgba(220,250,255,${(0.5 * k).toFixed(2)})`, 9);
      sweep(46, 0, Math.PI * 2, `rgba(255,236,170,${(0.45 * k).toFixed(2)})`, 7);
      c.globalAlpha = 0.16 * k;
      disc(RING.x, RING.y, 30, '#9fe8ff');
      c.globalAlpha = 1;
    }
  }
  c.globalCompositeOperation = 'source-over';
  // THE DOCKING RAIL: the circle the hatches ride round, and the line a capsule is judged on. Nothing is ever lost on a line nobody can see.
  ring(RING.x, RING.y, RING.r, 'rgba(10,8,24,0.55)', 4);
  ring(RING.x, RING.y, RING.r, 'rgba(150,232,255,0.85)', 1.5);
  // which way it turns: arrowheads that ride round with the ring
  for (let i = 0; i < HOLES; i++) {
    const b = a0 + (i + 0.5) * FIFTH;
    const at = (ang: number, r: number): [number, number] => [RING.x + Math.cos(ang) * r, RING.y + Math.sin(ang) * r];
    const tip = at(b + 0.11, RING.r);
    const up = at(b - 0.03, RING.r + 4.5);
    const down = at(b - 0.03, RING.r - 4.5);
    c.strokeStyle = '#eaf8ff';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(up[0], up[1]);
    c.lineTo(tip[0], tip[1]);
    c.lineTo(down[0], down[1]);
    c.stroke();
  }
  const narrowing = Math.abs(irisShown - ringHalf(n)) > 0.004;
  for (let i = 0; i < HOLES; i++) {
    const a = a0 + i * FIFTH;
    const hx = RING.x + Math.cos(a) * RING.r;
    const hy = RING.y + Math.sin(a) * RING.r;
    const since = Math.max(0, time - (doorAt[i] ?? -9));
    if (!doorShut[i]) {
      // an open hatch is the brightest thing on the wheel: a lamp that lights the rim round it and breathes
      const breath = 0.75 + 0.25 * Math.sin(time * 2.2 + i * 1.3);
      c.globalCompositeOperation = 'lighter';
      for (const [r, al] of [[21, 0.08], [15, 0.12], [10, 0.16]]) {
        c.globalAlpha = (al ?? 0.1) * breath;
        disc(Math.round(hx), Math.round(hy), r ?? 10, '#ff9a3c');
      }
      c.globalAlpha = 1;
      c.globalCompositeOperation = 'source-over';
      // THE IRIS: the opening itself, drawn on the rail exactly as wide as the rules take mail, so it can be seen to narrow
      const h = irisShown;
      sweep(RING.r, a - h - 0.03, a + h + 0.03, '#2a1408', 10);
      sweep(RING.r, a - h, a + h, narrowing ? '#ffffff' : '#ffb347', 7);
      sweep(RING.r, a - h + 0.02, a + h - 0.02, '#fff6d8', 2.5);
      for (const e of [a - h, a + h]) {
        // a jaw at each end of the opening
        c.strokeStyle = '#ffffff';
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(RING.x + Math.cos(e) * (RING.r - 7), RING.y + Math.sin(e) * (RING.r - 7));
        c.lineTo(RING.x + Math.cos(e) * (RING.r + 7), RING.y + Math.sin(e) * (RING.r + 7));
        c.stroke();
      }
    }
    starScene.hatch(c, i, hx, hy, a, !doorShut[i], since, time);
    if (doorShut[i] && since >= 0.14) {
      // a filled hatch is shut and dark: a closed iris over the letter, never a target
      const x = Math.round(hx * 2) / 2;
      const y = Math.round(hy * 2) / 2;
      disc(x, y, 8, '#0f0c1a');
      ring(x, y, 7.5, '#3a3552', 1.5);
      c.strokeStyle = '#2c2842';
      c.lineWidth = 1.5;
      c.beginPath();
      for (let q = 0; q < 3; q++) {
        const b = a + 0.5 + (q * Math.PI) / 3;
        c.moveTo(x - Math.cos(b) * 6.5, y - Math.sin(b) * 6.5);
        c.lineTo(x + Math.cos(b) * 6.5, y + Math.sin(b) * 6.5);
      }
      c.stroke();
      R(c, x - 1, y - 1, 2, 2, '#5ad8ff'); // a pilot light: kept
    }
    if (!doorShut[i] && lit === i) {
      ring(hx, hy, 13 + Math.sin(time * 16) * 1.5, Math.floor(time * 12) % 2 ? '#ffffff' : GOLD, 2.5);
    }
    if (time - (knockAt[i] ?? -9) < 0.3) ring(hx, hy, 12, PAL.redLight, 2.5);
    if (hint.hatch === i && !doorShut[i] && time - hint.t0 < 0.9 && Math.floor((time - hint.t0) * 10) % 2 === 0) {
      // the hatch a lost letter was nearest to: this is the one it was about
      sweep(RING.r, a - irisShown, a + irisShown, '#ffffff', 9);
      ring(hx, hy, 15, '#ffffff', 2);
    }
  }
};

/* ---------- FREE TARGETS: five mouths anywhere on the stage (Atlantis is the first map on them) ---------- */
// What a new map on free targets needs from this page: nothing, to be playable as a grey box (its mouths are drawn
// by greyMouth from the rules' own numbers). To be dressed it adds: its words in FIELD_SAYS, a GLIDE if its mouths
// must travel a particular way between two letters, its carrier in drawMail, and its scene in drawBack.

/** how a place's mouths travel between two letters, from where the last one left them (a) to where the next needs them (b); k runs 0 to 1 */
type Glide = (a: Mouth, b: Mouth, k: number) => Mouth;
const straight: Glide = (a, b, k) => ({ ...b, x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, live: k < 0.5 ? a.live : b.live });
const GLIDE: Partial<Record<WorldId, Glide>> = {
  // the file only ever swims on, leftward and round: it hurries on to where the next letter needs it
  atlantis: (a, b, k) => {
    const span = FILE.x1 - FILE.x0;
    const round = (v: number): number => ((v % span) + span) % span;
    const x = FILE.x0 + round(a.x - FILE.x0 - round(a.x - b.x) * k);
    return { ...b, x, live: x - b.shell / 2 >= FILE.x0 && x + b.shell / 2 <= FILE.x1 };
  },
};
/** the five mouths as they stand on screen right now: where the rules have them while a letter flies, and on their way to the next letter's start in between */
const mouthsNow = (): Mouth[] => {
  const f = field();
  if (!f) return [];
  const out: Mouth[] = [];
  const done = gapFull - gapLeft;
  for (let i = 0; i < HOLES; i++) {
    // (the step a tap lands on is held for a beat: the lids are shown already up in it, as they will be from the next step)
    if (mail) out.push(f.mouth(n, mail.tapped && mail.s === mail.t0 ? mail.s + 1 : mail.s, i, mail, open));
    else out.push((GLIDE[world.id] ?? straight)(f.mouth(fieldFrom.n, fieldFrom.s + done, i), f.mouth(n, -gapLeft, i), ease(Math.min(1, done / Math.max(1, gapFull)))));
  }
  return out;
};
/** the words of a map on free targets: how a letter is lost there, and what is called out when all five are filled */
type FieldSays = { shut: string; hull: string; ground: string; away: string; full: string };
const FIELD_SAYS: Partial<Record<WorldId, FieldSays>> = {
  atlantis: { shut: 'THAT ONE WAS FED', hull: 'ON THE SHELL', ground: 'ON THE SAND', away: 'INTO THE WEED', full: 'ALL FED!' },
  // (said more exactly by steamPlace: the lid was down, the lid had dropped, the rim, the piston, the cobbles)
  steam: { shut: 'THAT BOX WAS FULL', hull: 'ON THE RIM', ground: 'ON THE COBBLES', away: 'LOST IN THE WORKS', full: 'ALL FIVE FULL!' },
  // (said more exactly by beatLoss: no flip, a spent flip, between pads, the mixer cut, a rim, a full instrument)
  beat: { shut: 'ALREADY FULL', hull: 'ON THE RIM', ground: 'DOWN THE DRAIN', away: 'OFF THE TABLE', full: 'FULL BAND!' },
};
/**
 * Steam City's hindsight: was the snap too early or too late? Every tap step of this throw is looked up (the rules
 * keep the table), and the delivering one nearest to the snap decides. Where one sooner and one later are as near,
 * the snap fell between two boxes, and the one still ahead is the one that was missed: TOO EARLY.
 */
const snapHindsight = (): string => {
  const at = taps[ix];
  if (at === undefined || at < 0) return 'TAP TO SAVE IT';
  const ends = endsOf(world, n, launchNow, open).ends;
  for (let d = 1; d <= ends.length; d++) {
    const later = ends[at + d]?.kind === 'in';
    const sooner = !later && ends[at - d]?.kind === 'in';
    if (!sooner && !later) continue;
    const hair = d <= 12;
    if (later) return hair ? 'A HAIR EARLY' : 'TOO EARLY';
    return hair ? 'A HAIR LATE' : 'TOO LATE';
  }
  return '';
};
/** Steam City: where and why a letter was lost, in the place's own words (`tip` is the hindsight) */
const steamPlace = (m: Mail, where: Miss, tip: string): string => {
  if (!m.tapped) return 'THE LID WAS DOWN';
  // on the cobbles after a snap: the blink was over before the next mouth (too early), or there was no mouth left below (too late)
  if (where === 'ground') return tip.endsWith('EARLY') ? 'THE LID HAD DROPPED' : 'ON THE COBBLES';
  return m.knock === 3 && boxAt(n, m.s, 3).gape <= 0 ? 'THE PISTON WAS DOWN' : 'ON THE RIM';
};
/** the floor a lost letter ends on: the cobbles in Steam City, the drain in Beat City, the ground line everywhere else */
const floorY = (): number => (world.id === 'steam' ? COBBLES : world.id === 'beat' ? DRAIN.y + 6 : GROUND);
const PLAIN_SAYS: FieldSays = { shut: 'THAT ONE WAS SHUT', hull: 'ON THE RIM', ground: 'ON THE GROUND', away: 'GONE', full: 'ALL FIVE!' };
/**
 * A letter is lost on a map of free targets: one line says why. Where the tap itself was the fault the big word is
 * the hindsight (TOO EARLY, TOO LATE: the same throw flown again a little sooner and later, told only now that the
 * letter is gone) and the line under it is where it ended.
 */
const fieldLoss = (m: Mail, where: Miss) => {
  if (world.id === 'beat') {
    beatLoss(m, where);
    return;
  }
  const says = FIELD_SAYS[world.id] ?? PLAIN_SAYS;
  const tip = phase === 'attract' ? '' : world.id === 'steam' ? snapHindsight() : hindsight();
  let text = says.away;
  let sub = m.tapped ? tip : 'NO TAP';
  if (where === 'shut') {
    text = says.shut;
    sub = tip;
    openFlash = time; // the ones that still take mail are pointed out
    if (m.knock >= 0 && m.knock < HOLES) knockAt[m.knock] = time;
  } else if (where === 'hull' || where === 'ground') {
    // (Atlantis: a bottle let go into running water is told so: the rip is why the lead was wrong)
    const ripped = world.id === 'atlantis' && m.tapped && (RIP_RUN[n] ?? 0) !== 0;
    const place = world.id === 'steam' ? steamPlace(m, where, tip) : ripped ? 'THE RIP CARRIED IT' : where === 'hull' ? says.hull : says.ground;
    text = tip && tip !== 'TAP TO SAVE IT' ? tip : place;
    sub = text === place ? (world.id === 'steam' && !m.tapped ? 'NO SNAP' : '') : place;
    if (ripped) ripLost = { run: RIP_RUN[n] ?? 0, until: time + RIP_WORD };
    if (where === 'hull' && m.knock >= 0 && m.knock < HOLES) knockAt[m.knock] = time;
  }
  if (where === 'ground') {
    gag = { kind: 'poof', x: m.x, y: floorY(), t0: time };
    SFX.poof();
    burst(m.x, floorY(), 14, [skin().top, '#ffffff', skin().ground], 80, wet() ? -30 : 60, 0.9);
  } else if (where === 'shut' || where === 'hull') {
    gag = { kind: 'drop', x: m.x, y: m.y, t0: time };
    SFX.shut();
    shake = 4;
    burst(m.x, m.y, 8, ['#ffffff', skin().top], 90, wet() ? -60 : 200, 0.4);
  } else {
    gag = { kind: 'bye', x: Math.max(20, Math.min(VW - 20, m.x)), y: Math.max(70, Math.min(VH - 80, m.y)), t0: time };
    SFX.bye();
  }
  why = { text, sub };
  const low = where === 'ground';
  shout(text, Math.max(60, Math.min(VW - 60, m.x)), low ? GROUND - 56 : m.y - 44, '#ffffff', false, sub, 1.35);
};

/* ---------- STEAM CITY: the painted machine (src/proto/scenes/steam.ts), handed the rules' own numbers ---------- */
// Everything is painted from the rules' own numbers (boxAt, lidsUp, blinkOf), so what is seen is what is judged:
// a box whose LID IS DOWN wears a clasped brass lid exactly as wide as the hopper under it; the letter slides past it
// IN FRONT, its shadow on the box, and the lid ticks. A SNAPPED box is bright, its lid stood up on its hinge and a
// pale bar on its lip exactly as wide as the hopper. A FULL box is dark, a letter in its slot and its red flag up.

/** the boiler's gauge of the blink: hung on the long brass pipe, in the open band, clear of the columns the letters fall down */
const GAUGE = { x: 121, y: 392 };
/**
 * The machine as it stands on screen: its clock (it never stops), whether the lids are up, how long the blink is
 * for the letter in hand or in the air with the boxes that still take mail (`blink`, steps), and how much of it is
 * left (1 = all of it).
 */
const machineShown = (): { clock: number; up: boolean; k: number; blink: number; quick: boolean; taking: number; left: number } => {
  const taking = open.filter((o) => o).length;
  const at = Math.min(n, LETTERS - 1);
  const blink = blinkOf(at, taking);
  const quick = taking > SNAP.few && blink < blinkOf(at, 0);
  const m = mail;
  if (!m) return { clock: fieldFrom.s + (gapFull - gapLeft), up: false, k: fieldFrom.n, blink, quick, taking, left: 1 };
  const up = lidsUp(n, m.tapped && m.s === m.t0 ? m.s + 1 : m.s, m.t0, taking);
  return { clock: m.s, up, k: n, blink, quick, taking, left: !m.tapped ? 1 : up ? 1 - (m.s - m.t0) / blink : 0 };
};
const bar = (x0: number, y0: number, x1: number, y1: number, col: string, wide: number) => {
  c.strokeStyle = col;
  c.lineWidth = wide;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(x0, y0);
  c.lineTo(x1, y1);
  c.stroke();
  c.lineCap = 'butt';
};
/** where the piston is in its stroke at step s of letter k, from the rules' own box: 0 = right out at the top, 0.5 = right down */
const pistonBeat = (k: number, s: number): number => {
  const y = boxAt(k, s, 3).y;
  const w = Math.max(-1, Math.min(1, (y - (PISTON.top + PISTON.bottom) / 2) / ((PISTON.bottom - PISTON.top) / 2)));
  const th = boxAt(k, s + 1, 3).y >= y ? Math.asin(w) : Math.PI - Math.asin(w);
  return ((((th + Math.PI / 2) / (Math.PI * 2)) % 1) + 1) % 1;
};
/** the locomotive under the pigeon: it stands at a different place on the gantry for every letter (the rules' startOf) */
const drawTrain = () => paintTrain(c, courier.x - 8, courier.y + 18, beatNow);
let beatNow = 0; // the piston's stroke as the machine was last painted
/** a letter (and the ring round it) higher than this is partly under the slip at the top of the picture */
const SLIP_SHADOW = 72;
/** The whole machine, painted where the rules have it, then what the page adds: the flash of the snap, the lesson's rings, the gauge of the blink. */
const drawMachine = (list: Mouth[], lit: number) => {
  const sh = machineShown();
  const spin = sh.clock * STEP * (MACHINE_RUN[sh.k] ?? 1);
  const hurry = sh.up && sh.left < 0.3 && Math.floor(time * 18) % 2 === 0;
  const gape = BOX_GAPE[Math.min(n, LETTERS - 1)] ?? 28;
  const boxes = list.map((q, i): BoxLook => {
    const jolt = time - (knockAt[i] ?? -9) < 0.25 ? Math.sin((time - (knockAt[i] ?? 0)) * 70) * 2 : 0;
    // (the piston's box, down in its cylinder, springs its lid like the others, and its hopper is still out of reach)
    return { x: q.x, y: q.y, state: doorShut[i] ? 'full' : q.live ? 'open' : 'shut', mouth: q.gape > 0, pass: time - (passAt[i] ?? -9), jolt };
  });
  beatNow = pistonBeat(sh.k, sh.clock);
  paintMachine(c, { boxes, gape, spin, beat: beatNow, snap: time - tapClock, hurry, t: time });
  const fresh = time - tapClock < 0.1;
  const blinkCol = Math.floor(time * 12) % 2 ? '#ffffff' : GOLD;
  for (let i = 0; i < HOLES; i++) {
    const q = list[i];
    const b = boxes[i];
    if (!q || !b) continue;
    // the pit's mouth is the hole in its grate; every other box's is its own hopper
    const pit = i === HOLES - 1;
    const w = pit ? gape : q.shell;
    const tall = pit ? GRATE.deep : BODY;
    const x0 = q.x - w / 2 + b.jolt;
    const y0 = q.y;
    const cy = pit ? y0 + 4 : y0 + 8;
    if (b.state === 'open' && fresh) {
      // the snap is seen: for a few frames every sprung box is framed in white
      R(c, x0 - 3, y0 - 5, w + 6, 2, '#ffffff');
      R(c, x0 - 3, y0 + tall + 1, w + 6, 2, '#ffffff');
      if (!pit) R(c, x0 - 3, y0 - 5, 2, tall + 8, '#ffffff');
      if (!pit) R(c, x0 + w + 1, y0 - 5, 2, tall + 8, '#ffffff');
    }
    if (dueNow === i && b.state !== 'full') ring(q.x, cy, (pit ? 24 : 29) + Math.sin(time * 10) * 2, lit === i ? '#ffffff' : GOLD, lit === i ? 3 : 2);
    if (lit === i && b.state !== 'full') {
      R(c, x0 - 5, y0 - 10, w + 10, 2.5, blinkCol);
      R(c, x0 - 5, y0 + tall + 4, w + 10, 2.5, blinkCol);
      if (!pit) R(c, x0 - 5, y0 - 10, 2.5, tall + 16, blinkCol);
      if (!pit) R(c, x0 + w + 2.5, y0 - 10, 2.5, tall + 16, blinkCol);
    }
    if (time - (knockAt[i] ?? -9) < 0.3) ring(q.x, cy, pit ? 22 : 27, PAL.redLight, 2.5);
  }
  // THE GAUGE OF THE BLINK: how long the lids will stay up for a snap made now. The boiler has four or five lids to
  // spring: a QUICK blink; three or fewer: a SLOW one. It moves the moment a box fills, and drains during the blink.
  // This states a rule of the place and forecasts nothing, so it stays for all ten letters.
  const moved = time - gaugeAt < 0.9 && Math.floor(time * 10) % 2 === 0;
  paintGauge(c, { x: GAUGE.x, y: GAUGE.y, taking: sh.taking, few: SNAP.few, quick: sh.quick, share: sh.blink / (SNAP.slow[0] ?? 54), left: sh.left, up: sh.up, moved });
  if (sh.blink !== gaugeWas) {
    if (gaugeWas > 0) gaugeAt = time;
    gaugeWas = sh.blink;
  }
};
let gaugeWas = 0; // the blink the gauge last showed (steps), and when it last moved
let gaugeAt = -9;
/** Steam City: the boxes (still taking mail) whose hoppers the untouched letter's column will cross from here on, in the order it reaches them */
const snapAhead = (from: Mail): number[] => {
  const out: number[] = [];
  const f = field();
  if (!f) return out;
  const g: Mail = { ...from };
  while (g.y < COBBLES && g.s < from.s + 900) {
    const yWas = g.y;
    f.move(n, g);
    g.s++;
    for (let i = 0; i < HOLES; i++) {
      if (!open[i]) continue;
      const q = boxAt(n, g.s, i);
      if (q.gape > 0 && yWas < q.y && g.y >= q.y && Math.abs(g.x - q.x) <= q.gape / 2) out.push(i);
    }
  }
  return out;
};
/**
 * THE LESSON OF THE SNAP (letters 1 and 2 only, with the gold line down the letter's column): the box a snap made
 * NOW would deliver into, its hopper's lip in gold where it stands, and an arrow over it.
 */
const drawSnapLesson = (m: Mail, hole: number) => {
  if (m.tapped) return;
  const q = boxAt(n, m.s, hole);
  const g = BOX_GAPE[n] ?? 28;
  const beat = Math.floor(time * 10) % 2 === 0;
  R(c, q.x - g / 2 - 1, q.y - 6, g + 2, 7, '#14101c');
  R(c, q.x - g / 2, q.y - 5, g, 5, beat ? '#ffffff' : GOLD);
  for (let k = 0; k < 4; k++) R(c, q.x - k - 0.75, q.y - 12 - k * 2, 2 * k + 1.5, 2, GOLD);
};


/** ATLANTIS at rest, for the stamp, the album and the card: the painted sea with the file, the bell and the carrier in it */
const paintAtlantisStill = (q: Ctx, t: number) => {
  atlantisScene.back(q, t);
  paintStillSea(q, t);
};
/** ATLANTIS: the diving bell the courier rides, on its two chains: it sinks a notch with every letter (the courier's place is the rules' startOf) */
const drawBell = () => paintDivingBell(c, courier.x - 8, courier.y + 18, time);
/** how far round to turn the picture so that a mouth entered from above is drawn entered from its own side */
const SIDE_TURN: Record<Mouth['side'], number> = { above: 0, below: Math.PI, left: -Math.PI / 2, right: Math.PI / 2 };
/**
 * GREY BOX: one mouth, drawn from the rules' own numbers so that what is seen is what is judged. Open: a light shell
 * with a dark gape, and a bright bar on the lip exactly as wide as the part that takes mail; its lid stands open at
 * the back. Fed: clamped shut, dark and dim, with a small postmark. Out of play (passing behind scenery): faint.
 */
const greyMouth = (q: Mouth, i: number, isOpen: boolean, lit: boolean) => {
  const sh = q.shell / 2;
  const g = q.gape / 2;
  const since = time - (doorAt[i] ?? -9);
  const jolt = time - (knockAt[i] ?? -9) < 0.25 ? Math.sin((time - (knockAt[i] ?? 0)) * 70) * 2 : 0;
  if (world.id === 'atlantis') {
    // PAINTED (src/proto/scenes/atlantisSea.ts): a scallop, its mouth exactly as wide as the rules' gape on the rules' lip
    paintScallop(c, { x: q.x + jolt, y: q.y, gape: q.gape, i, open: isOpen, live: q.live, since, swim: FILE_SWIM[n] ?? 20 }, time);
    if (isOpen && time - openFlash < 0.55 && Math.floor((time - openFlash) * 9) % 2 === 0) {
      // a letter has just met a fed one: these are the ones that still take mail
      R(c, q.x - sh - 3, q.y - 16, q.shell + 6, 2.5, '#ffffff');
      R(c, q.x - sh - 3, q.y - 16, 2.5, q.deep + 18, '#ffffff');
      R(c, q.x + sh + 0.5, q.y - 16, 2.5, q.deep + 18, '#ffffff');
    }
    if (lit && isOpen) ring(q.x, q.y + 2, sh + 7 + Math.sin(time * 16) * 1.5, Math.floor(time * 12) % 2 ? '#ffffff' : GOLD, 2.5);
    if (time - (knockAt[i] ?? -9) < 0.3) ring(q.x, q.y + 2, sh + 5, PAL.redLight, 2.5);
    return;
  }
  c.save();
  c.translate(q.x + jolt, q.y);
  c.rotate(SIDE_TURN[q.side]);
  c.globalAlpha = q.live ? 1 : 0.28;
  // the lower valve: a bowl
  R(c, -sh - 1, -1, q.shell + 2, q.deep * 0.55 + 1, '#16303e');
  R(c, -sh + 2, q.deep * 0.5, q.shell - 4, q.deep * 0.3 + 1, '#16303e');
  R(c, -sh + 6, q.deep * 0.78, q.shell - 12, q.deep * 0.22 + 1, '#16303e');
  if (isOpen) {
    const breathe = 0.5 + 0.5 * Math.sin(time * 3 + i * 1.3);
    R(c, -sh, 0, q.shell, q.deep * 0.55, '#dfe9ea');
    R(c, -sh + 3, q.deep * 0.5, q.shell - 6, q.deep * 0.3, '#c2d0d3');
    R(c, -sh + 7, q.deep * 0.78, q.shell - 14, q.deep * 0.22, '#a9b9bd');
    for (let r = -sh + 5; r < sh - 3; r += 6) R(c, r, q.deep * 0.3, 1, q.deep * 0.5, '#9fb0b5');
    // the gape: dark inside, and the bright lip is exactly what takes mail
    R(c, -g, 0, q.gape, q.deep * 0.42, '#0e1c26');
    R(c, -g, -2, q.gape, 2.5, since < 0.5 ? '#ffffff' : '#fff3c4');
    R(c, -g, -2, 1.5, 4, '#ffffff');
    R(c, g - 1.5, -2, 1.5, 4, '#ffffff');
    // the lid, standing open at the back of the shell
    const tip = -q.shell * (0.5 + 0.06 * breathe);
    c.fillStyle = '#16303e';
    c.beginPath();
    c.moveTo(sh - 7, -1);
    c.lineTo(sh + 2, -1);
    c.lineTo(sh + 6, tip - 1);
    c.lineTo(sh - 3, tip - 3);
    c.closePath();
    c.fill();
    c.fillStyle = '#c9d6d8';
    c.beginPath();
    c.moveTo(sh - 5, -2);
    c.lineTo(sh + 1, -2);
    c.lineTo(sh + 4.5, tip);
    c.lineTo(sh - 2, tip - 1.5);
    c.closePath();
    c.fill();
    if (time - openFlash < 0.55 && Math.floor((time - openFlash) * 9) % 2 === 0) {
      // a letter has just met a fed one: these are the ones that still take mail
      R(c, -sh - 3, -6, q.shell + 6, 2.5, '#ffffff');
      R(c, -sh - 3, -6, 2.5, q.deep + 8, '#ffffff');
      R(c, sh + 0.5, -6, 2.5, q.deep + 8, '#ffffff');
    }
  } else {
    // fed: both valves clamped, dark and dim
    const shut = Math.min(1, Math.max(0, since / 0.12));
    R(c, -sh - 1, -5 * shut - 1, q.shell + 2, 5 * shut + 2, '#16303e');
    R(c, -sh, -5 * shut, q.shell, 5 * shut, '#46565e');
    R(c, -sh, 0, q.shell, q.deep * 0.55, '#3a4a52');
    R(c, -sh + 3, q.deep * 0.5, q.shell - 6, q.deep * 0.3, '#33434b');
    R(c, -sh + 7, q.deep * 0.78, q.shell - 14, q.deep * 0.22, '#2d3c44');
    R(c, -sh, -0.75, q.shell, 1.5, '#16242c');
    if (shut >= 1) {
      disc(0, Math.round(q.deep * 0.36), 4, PAL.red);
      disc(0, Math.round(q.deep * 0.36), 2, '#46565e');
    }
  }
  c.globalAlpha = 1;
  if (lit && isOpen) ring(0, q.deep * 0.3, sh + 6 + Math.sin(time * 16) * 1.5, Math.floor(time * 12) % 2 ? '#ffffff' : GOLD, 2.5);
  if (time - (knockAt[i] ?? -9) < 0.3) ring(0, q.deep * 0.3, sh + 4, PAL.redLight, 2.5);
  c.restore();
};
/* ---------- BEAT CITY: the painted table (src/proto/scenes/beat.ts), handed the rules' own numbers ---------- */
// A PINBALL TABLE SEEN FROM ABOVE, every piece at the place the locked picture has it (refs/locked/scene_beat.png):
// the half-pipe at the top left, the three speakers and the turning record (the bumpers), the two skateboards (the
// flippers) with the drain between them, the five instruments. Everything is painted from the rules' own numbers
// (BUMPERS, BOARDS, PADS, scriptOf, flipOf, mixAt, instrumentAt), so what is seen is what is judged. A PAD LIGHTS ONLY
// WHILE THE SLEEVE IS ON IT (never the next one); the mixer cut is the instrument's own light, blinking and then dark.
// THE BEAT IS ALWAYS ON SCREEN (the game is played with the sound off): the row of lamps at the foot counts half
// beats, the pigeon rides the half-pipe one swing a beat and stamps it out on his board, every bump kicks its
// speaker's cone and plays one note. The picture's life (cones, rings of lights, the record, each filled instrument's
// part, the sign) runs on the letter's own step count, never on a clock of its own.

/** where the words of a loss stand (their top): under the cymbal's red ring and the half-pipe's ledge, over the snare and the speakers */
const LOSS_WORDS = 250;
const INSTRUMENT_SAYS = ['THE BOOMBOX', 'THE CYMBAL', 'THE SNARE', 'THE DRUM PAD', 'THE KICK DRUM'];
/** when each bumper was last hit (the three speakers, the record), and how often the record has been */
const bumperPulse = [-9, -9, -9, -9];
let recordHits = 0;
/** when the boards last flipped */
let flipClock = -9;
/** one bump: the bumper pulses, sparks fly, and one note sounds (four notes of a pentatonic scale: top, left, right, record) */
const bump = (k: number, x: number, y: number) => {
  bumperPulse[k] = time;
  if (k === 3) recordHits++;
  tone(note([7, 0, 4, -5][k] ?? 0), 0.16, 'triangle', 0.07);
  tone(72, 0.07, 'sine', 0.07, -20);
  burst(x, y, 5, ['#ffffff', '#9fe8ff'], 70, 0, 0.25);
};
/**
 * THE LOOP: every instrument that has had its letter plays its layer, on the letter's own half beats (`h` counts them
 * from the drop): the kick drum four on the floor, the cymbal the hats, the snare the backbeat, the boombox the bass
 * line, the drum pad its chords. An empty table is silent; a full band is the whole groove.
 */
const beatLoop = (h: number) => {
  const on = h % 2 === 0;
  if (doorShut[4] && on) tone(60, 0.16, 'sine', 0.2, -26);
  if (doorShut[1]) hiss(0.03, on ? 0.05 : 0.08, 7000);
  if (doorShut[2] && h % 4 === 2) {
    hiss(0.09, 0.14, 3000);
    tone(190, 0.07, 'triangle', 0.08, -60);
  }
  if (doorShut[0] && on) tone(note([-24, -24, -21, -19][(h / 2) % 4] ?? -24), 0.2, 'triangle', 0.12);
  if (doorShut[3] && (h % 8 === 0 || h % 8 === 3)) for (const k of [0, 4, 7]) tone(note(k), 0.22, 'sine', 0.05);
};
/** the fifth of its board whose pad the sleeve is on right now (-1: on none, or it has been flipped off) */
const padUnder = (m: Mail): number => {
  if (flipOf(n, m)) return -1;
  const g = scriptOf(n, m);
  if (m.s < g.land || m.s >= g.tip) return -1;
  const at = fifthAt(g, m.s);
  const f = Math.round(at);
  if ((PADS[g.side]?.[f] ?? -1) < 0) return -1;
  return Math.abs(at - f) * g.half <= (PAD_STEPS[n] ?? 34) / 2 ? f : -1;
};
/** one step of a letter, heard and seen: a bump is a note, the landing a knock, the middle of a pad a tick, and the loop plays on the half beat */
const beatStep = (m: Mail) => {
  const g = scriptOf(n, m);
  if (m.s % g.half === 0) beatLoop(m.s / g.half);
  if (flipOf(n, m)) return;
  const j = g.bumps.indexOf(m.s);
  if (j >= 0) bump(g.via[j] ?? 0, m.x, m.y);
  else if (m.s === g.land) tone(150, 0.05, 'square', 0.07, -50);
  else if (m.s > g.land && m.s < g.tip && (m.s - g.land) % g.half === 0 && padUnder(m) >= 0) tone(990, 0.03, 'square', 0.035);
};
/** the instrument whose dark light has just turned a sleeve away, and when */
let mixHeld = { at: -1, t0: -9 };
/** the mixer as it is shown: WHAT COUNTS IS THE INSTANT OF THE FLIP, so once the boards have flipped the lights stay as they were then */
const mixNow = (): { at: number; soon: number } => {
  const m = mail;
  // (a sleeve the mixer has just turned away: that light stays out while the loss is read)
  if (!m) return time - mixHeld.t0 < 1.2 ? { at: mixHeld.at, soon: mixHeld.at } : { at: -1, soon: -1 };
  return mixAt(n, m, flipOf(n, m) ? m.t0 : m.s, open);
};
/** his ride as it is shown, and the slip that carries him smoothly from one letter's count to the next */
const ride = { u: 1, slip: 0, slipAt: -9, flying: false };
/**
 * HE RIDES THE HALF-PIPE ON THE BEAT: one swing a beat, counted in the letter's own steps, and he is AT THE TOP OF A
 * SWING AT THE DROP (step 0), so his ride counts the player in. While a letter is under way he rides on in time with it.
 */
const rideNow = (): { x: number; y: number; tilt: number } => {
  const beat = BEAT_STEPS[n] ?? 88;
  const want = phase === 'done' ? -0.5 : Math.cos((Math.PI * 2 * (mail ? mail.s : -gapLeft)) / beat);
  if (ride.flying !== !!mail) {
    // a letter has ended (or been thrown): the count changes, and he glides over to it instead of jumping
    ride.flying = !!mail;
    ride.slip = ride.u - want;
    ride.slipAt = time;
  }
  ride.u = want + ride.slip * Math.max(0, 1 - (time - ride.slipAt) / 0.3);
  return rideAt(ride.u);
};
/** where he is on the pipe this frame (the scene paints him and his board there, in drawCourier), and the slope under his board */
let rideTilt = 0;
const drawSkate = () => {
  const f = rideNow();
  rideTilt = f.tilt;
  courier = { x: f.x + 8, y: f.y - 19 };
};
/** the letter's own step count, counted on through the pause between two letters (so the drop falls on a beat) */
const beatSteps = (): number => (mail ? mail.s : -gapLeft);
/** how far through the beat those steps are (0 = on the beat, 0.5 = the half beat): his feet keep it */
const ridePhase = (): number => {
  const beat = BEAT_STEPS[n] ?? 88;
  return (((beatSteps() % beat) + beat) % beat) / beat;
};
/** the record's angle: once round in two beats of the letter's own steps, and every bump throws it on a little */
const spin = { a: 0, was: 0, flying: false };
const recordTurn = (): number => {
  const s = beatSteps();
  if (spin.flying === !!mail && s > spin.was) spin.a += ((s - spin.was) / (2 * (BEAT_STEPS[n] ?? 88))) * Math.PI * 2;
  spin.flying = !!mail;
  spin.was = s;
  const pulse = Math.max(0, 1 - (time - (bumperPulse[3] ?? -9)) / 0.22);
  return spin.a + (recordHits - pulse) * 1.1;
};
/**
 * The whole table, painted where the rules have it, then what the page adds: the white frames of the ones that still
 * take mail, the lesson's ring, the red ring of a knock.
 * An instrument that takes mail has ITS LIGHT on its lip (in its own colour, exactly as wide as the mouth). THE MIXER
 * CUT IS THAT LIGHT: blinking while the cut is coming, then dark, and the instrument goes dark with it. A full one has
 * its record in its mouth and plays its part on the letter's own half beats. A pad on a board is bright ONLY WHILE THE
 * SLEEVE IS ON IT. On a tap both boards kick up about their hinges.
 */
const drawTable = (list: Mouth[], lit: number) => {
  const m = mail;
  const mixed = mixNow();
  const half = (BEAT_STEPS[n] ?? 88) / 2;
  const s = beatSteps();
  const h = Math.floor(s / half);
  const inst = list.map((q, i): InstLook => {
    const state: InstState = doorShut[i] ? 'full' : mixed.at === i ? 'dark' : mixed.soon === i ? 'blink' : 'open';
    const jolt = time - (knockAt[i] ?? -9) < 0.25 ? Math.sin((time - (knockAt[i] ?? 0)) * 70) * 2 : 0;
    return { x: q.x, y: q.y, gape: instrumentAt(n, i).gape, state, since: time - (doorAt[i] ?? -9), jolt };
  });
  const under = m ? padUnder(m) : -1;
  const b = BOARDS[0] ?? { hx: 0, hy: 0, tx: 1, ty: 0 };
  const fifth = Math.hypot(b.tx - b.hx, b.ty - b.hy) / 5;
  paintTable(c, {
    inst,
    bump: bumperPulse.map((t0) => Math.max(0, 1 - (time - t0) / 0.22)),
    turn: recordTurn(),
    flip: Math.max(0, 1 - (time - flipClock) / 0.18),
    pad: m && under >= 0 ? { side: scriptOf(n, m).side, f: under } : null,
    reach: (((PAD_STEPS[n] ?? 34) / 2) * fifth) / half,
    half: h,
    through: (s - h * half) / half,
    t: time,
  });
  const told = time - openFlash < 0.55 && Math.floor((time - openFlash) * 9) % 2 === 0;
  inst.forEach((q, i) => {
    const upright = list[i]?.side === 'left' || list[i]?.side === 'right';
    const g = q.gape / 2;
    // the middle of its body, behind its lip
    const cx = upright ? q.x - 30 : q.x;
    const cy = upright ? q.y : q.y - 20;
    if (told && (q.state === 'open' || q.state === 'blink')) {
      // a sleeve has just met a full one: these are the ones that still take mail
      // (the kick drum's light is the ring on its head: the frame goes round the whole head)
      const x0 = upright ? q.x - 31 - g - 5 : q.x - g - 5;
      const y0 = upright ? q.y - g - 5 : q.y - 7;
      const w = g * 2 + 10;
      const tall = upright ? g * 2 + 10 : 14;
      R(c, x0, y0, w, 2.5, '#ffffff');
      R(c, x0, y0 + tall - 2.5, w, 2.5, '#ffffff');
      R(c, x0, y0, 2.5, tall, '#ffffff');
      R(c, x0 + w - 2.5, y0, 2.5, tall, '#ffffff');
    }
    if (lit === i && q.state !== 'full') ring(cx, cy, 40 + Math.sin(time * 16) * 1.5, Math.floor(time * 12) % 2 ? '#ffffff' : GOLD, 2.5);
    if (time - (knockAt[i] ?? -9) < 0.3) ring(cx, cy, 37, PAL.redLight, 2.5);
  });
};
/** how large the sleeve is drawn while it hops from bumper to bumper: it leaves the table a little on every hop */
const beatHop = (m: Mail): number => {
  const g = scriptOf(n, m);
  if (m.s >= g.land) return 1;
  return 1 + 0.3 * Math.sin((Math.PI * (m.s % g.half)) / g.half);
};
/** The record sleeve (painted by the scene). On a pad it wears that pad's colour; flipped, it spins in the air (large, over its shadow). */
const drawSleeve = (m: Mail) => {
  const f = padUnder(m);
  const inst = f >= 0 ? (PADS[scriptOf(n, m).side]?.[f] ?? -1) : -1;
  c.save();
  c.translate(m.x, m.y);
  if (flipOf(n, m)) c.rotate((m.s - m.t0) * 0.22);
  paintSleeve(c, inst >= 0 ? (INSTRUMENT_COL[inst] ?? '#ffffff') : '#8a8aa0');
  c.restore();
};
/**
 * THE LESSON OF BEAT CITY (letters 1 and 2 only, with the gold line): THE PAD TO FLIP ON is ringed in gold on its
 * board (the first pad still ahead whose instrument takes mail), and THE FLIGHT FROM IT to its instrument is drawn.
 * While the sleeve is on that pad the ring beats and the word says so. Nothing of this is shown from letter 3.
 */
const drawFlipLesson = (m: Mail) => {
  const g = scriptOf(n, m);
  const pads = PADS[g.side] ?? [];
  const reach = (PAD_STEPS[n] ?? 34) / 2;
  let f = -1;
  for (let k = 1; k <= 4 && f < 0; k++) {
    const i = pads[k] ?? -1;
    if (i >= 0 && open[i] && m.s <= padStep(g, k) + reach) f = k;
  }
  if (f < 0) return;
  const p = onBoard(g.side, f);
  const q = instrumentAt(n, pads[f] ?? 0);
  const on = padUnder(m) === f;
  const flash = Math.floor(time * 10) % 2 === 0;
  const line = (col: string, wide: number) => {
    c.strokeStyle = col;
    c.lineWidth = wide;
    c.beginPath();
    c.moveTo(p.x, p.y);
    c.lineTo(q.x, q.y);
    c.stroke();
  };
  c.globalAlpha = on ? 0.75 : 0.4;
  line('#14101c', 4.5);
  c.globalAlpha = on ? 1 : 0.7;
  c.setLineDash([6, 4]);
  line(on && flash ? '#ffffff' : GOLD, on ? 2.5 : 1.5);
  c.setLineDash([]);
  c.globalAlpha = 1;
  ring(p.x, p.y, 15 + (on ? Math.sin(time * 16) * 1.5 : 0), '#14101c', 5);
  ring(p.x, p.y, 15 + (on ? Math.sin(time * 16) * 1.5 : 0), on && flash ? '#ffffff' : GOLD, 2.5);
  text7Edged(c, on ? 'FLIP NOW!' : 'FLIP HERE', Math.max(52, Math.min(VW - 52, p.x)), p.y - 32, on && flash ? '#ffffff' : GOLD, DARK, 2, 'center');
};
/** Beat City: why a sleeve was lost, in the place's own words */
const beatLoss = (m: Mail, where: Miss) => {
  const fl = flipOf(n, m);
  const g = scriptOf(n, m);
  let text = 'NO FLIP';
  let sub = 'DOWN THE DRAIN';
  if (m.tapped && !fl) {
    // the flip found no sleeve on a board: it was spent
    text = m.t0 < g.land ? 'TOO EARLY' : 'TOO LATE';
    sub = m.t0 < g.land ? 'NOT ON A BOARD YET' : 'IT HAD LEFT THE BOARD';
  } else if (fl) {
    const pads = PADS[g.side] ?? [];
    const first = pads.findIndex((i) => i >= 0);
    const last = pads.reduce((a, i, f) => (i >= 0 ? f : a), 0);
    const reach = (PAD_STEPS[n] ?? 34) / 2;
    if (where === 'shut') {
      text = 'ALREADY FULL';
      sub = `${INSTRUMENT_SAYS[m.knock] ?? 'THAT ONE'} HAS ITS RECORD`;
    } else if (where === 'hull' && mixAt(n, m, m.t0, open).at === m.knock) {
      text = 'THE MIX CUT IT';
      sub = 'ITS LIGHT WAS OUT';
      mixHeld = { at: m.knock, t0: time };
    } else if ((first - fl.f) * g.half > reach) {
      text = 'TOO EARLY';
      sub = 'BEFORE THE FIRST PAD';
    } else if ((fl.f - last) * g.half > reach) {
      text = 'TOO LATE';
      sub = 'PAST THE LAST PAD';
    } else if (where === 'hull') {
      text = 'ON THE RIM';
      sub = 'BETWEEN PADS';
    } else {
      text = 'BETWEEN PADS';
      sub = 'OFF THE TABLE';
    }
  }
  if (where === 'shut') openFlash = time; // the ones that still take mail are pointed out
  if ((where === 'shut' || where === 'hull') && m.knock >= 0 && m.knock < HOLES) knockAt[m.knock] = time;
  if (where === 'ground') {
    gag = { kind: 'poof', x: DRAIN.x, y: DRAIN.y, t0: time };
    SFX.poof();
  } else if (where === 'over') {
    gag = { kind: 'bye', x: Math.max(20, Math.min(VW - 20, m.x)), y: Math.max(110, Math.min(VH - 40, m.y)), t0: time };
    SFX.bye();
  } else {
    gag = { kind: 'drop', x: m.x, y: m.y, t0: time };
    SFX.shut();
    shake = 4;
    burst(m.x, m.y, 8, ['#ffffff', skin().top], 90, 0, 0.4);
  }
  why = { text, sub };
  if (phase === 'play') beatLost.push(text);
  // THE WORDS OF A LOSS STAND IN ONE PLACE, and stand still: the dark street between the half-pipe's ledge and the
  // top of the great record (LOSS_WORDS), clear of all five instruments, their lights and the red ring of a knock
  shout(text, VW / 2, LOSS_WORDS, '#ffffff', false, sub, 1.35);
  word.rise = 0;
};
/** Beat City, for the test hook: the script of the letter in the air, in the rules' own steps */
const beatState = (m: Mail) => {
  const g = scriptOf(n, m);
  const pads = (PADS[g.side] ?? []).map((inst, f) => ({ f, inst, at: padStep(g, f) })).filter((p) => p.inst >= 0);
  return { side: g.side, bumps: g.bumps, via: g.via, land: g.land, tip: g.tip, pads, pad: PAD_STEPS[n] ?? 0, under: padUnder(m), flipped: !!flipOf(n, m), cut: cutOf(n, m, open), mix: mixNow(), ride: +ride.u.toFixed(2), launch: launchNow.vx };
};

/** the five free targets, each where the rules have it; a filled one is shut */
const drawField = (lit: number) => {
  const list = mouthsNow();
  if (world.id === 'atlantis') {
    // the three depths of the file, and the rip over them: running as the rules have it for this letter (still in the lesson and on the breather)
    paintLanes(c);
    paintRip(c, phase === 'play' || phase === 'attract' ? (RIP_RUN[n] ?? 0) : 0, time);
  }
  if (world.id === 'steam') {
    drawMachine(list, lit);
    return;
  }
  if (world.id === 'beat') {
    drawTable(list, lit);
    return;
  }
  list.forEach((q, i) => greyMouth(q, i, !doorShut[i], lit === i));
};
/**
 * THE LESSON OF A MOVING TARGET (letters 1 and 2 only, with the gold line): the drop is drawn to where it will land,
 * a ghost of the bottle stands there, and the mouth it will meet is drawn in gold where it will BE at that moment,
 * with a mark from where it is now: the lead is seen, not worked out.
 */
const drawLead = (m: Mail, hole: number, sight: Sight) => {
  const f = field();
  if (!f || m.tapped) return;
  const now = f.mouth(n, m.s, hole);
  const then = f.mouth(n, sight.s, hole);
  const beat = Math.floor(time * 10) % 2 === 0;
  c.strokeStyle = '#14101c';
  c.lineWidth = 4.5;
  c.beginPath();
  c.moveTo(now.x, now.y - 9);
  c.lineTo(then.x, then.y - 9);
  c.stroke();
  c.strokeStyle = GOLD;
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(now.x, now.y - 9);
  c.lineTo(then.x, then.y - 9);
  c.stroke();
  const dir = Math.sign(then.x - now.x) || -1;
  for (let k = 0; k < 4; k++) R(c, then.x - dir * k - 0.75, then.y - 9 - k - 0.75, 1.5, 2 * k + 1.5, GOLD);
  // where the mouth will be: its lip in gold
  R(c, then.x - then.gape / 2 - 1, then.y - 4, then.gape + 2, 5, '#14101c');
  R(c, then.x - then.gape / 2, then.y - 3, then.gape, 3, beat ? '#ffffff' : GOLD);
  // the ghost of the bottle, landed
  c.globalAlpha = 0.75;
  paintBottle(c, sight.x, sight.y - 4);
  c.globalAlpha = 1;
};

/** the place's own force, drawn so it can be read before it acts */
const drawForce = () => {
  const k = skin();
  const s = mail ? mail.s : 0;
  if (world.id === 'earth') {
    const gust = gustAt(n, s);
    const soon = gustAt(n, s + 40);
    // wind streaks: faster and longer in a gust
    for (let i = 0; i < 22; i++) {
      const kx = (time * (0.5 + gust * 0.9) + hash(i, 3)) % 1;
      c.globalAlpha = 0.5 * Math.sin(kx * Math.PI);
      R(c, kx * (VW + 40) - 20, 60 + hash(i, 5) * 300, 12 + gust * 30, 1.5, k.streak);
    }
    c.globalAlpha = 1;
    // a row of banners: they stream out when the gust is on, and stiffen just before it comes
    for (let b = 0; b < 3; b++) {
      const bx = 108 + b * 62;
      const by = 88 + (b % 2) * 10;
      R(c, bx, by - 4, 2, 34, PAL.line);
      const len = 12 + gust * 26 + (soon > gust ? 3 : 0);
      for (let x = 0; x < len; x += 2) R(c, bx + 2 + x, by + Math.sin(time * (7 + gust * 14) + x * 0.45 + b) * (1 + (x / len) * (2.5 - gust * 2)), 2, 9, gust > 0.12 ? PAL.red : '#e8582c');
      if (soon > gust + 0.03) R(c, bx - 1, by - 8, 4, 4, GOLD); // the tip glints: a gust is coming
    }
    if (gust > 0.1) text7Edged(c, 'GUST!', 58, 86, '#ffffff', DARK, 2, 'center');
    // the brazier and its column of hot air
    const bx = (BRAZIER.x0 + BRAZIER.x1) / 2;
    c.globalAlpha = 0.12;
    R(c, BRAZIER.x0, BRAZIER.top, BRAZIER.x1 - BRAZIER.x0, GROUND - BRAZIER.top, '#ffffff');
    c.globalAlpha = 1;
    for (let i = 0; i < 14; i++) {
      const ky = (time * 0.9 + hash(i, 11)) % 1;
      c.globalAlpha = 0.75 * Math.sin(ky * Math.PI);
      R(c, BRAZIER.x0 + 4 + hash(i, 12) * (BRAZIER.x1 - BRAZIER.x0 - 8) + Math.sin(time * 5 + i) * 2, GROUND - 16 - ky * (GROUND - BRAZIER.top - 16), 2, 7, i % 3 ? '#ffe2a8' : '#ff8a3c');
    }
    c.globalAlpha = 1;
    if (!art()) {
      // the painted scene has its own brazier standing under this column
      R(c, bx - 16, GROUND - 12, 32, 8, '#3d2a22');
      R(c, bx - 12, GROUND - 4, 4, 4, '#3d2a22');
      R(c, bx + 8, GROUND - 4, 4, 4, '#3d2a22');
      for (let i = 0; i < 5; i++) R(c, bx - 13 + i * 6, GROUND - 14 - ((Math.floor(time * 9) + i * 2) % 4) * 2, 4, 6, i % 2 ? '#ffd27a' : '#ff8a3c');
    }
  } else if (world.id === 'sea') {
    const tide = tideAt(n, s);
    const soon = tideAt(n, s + 40);
    // specks in the water drift with the current; the weed on the bed leans with it
    for (let i = 0; i < 26; i++) {
      const drift = (time * 0.05 + hash(i, 3)) % 1;
      const yy = GROUND - drift * (GROUND - 70);
      const base = hash(i, 5) * VW;
      c.globalAlpha = 0.5 * Math.sin(drift * Math.PI);
      R(c, base + Math.sin(time * 0.8 + i) * 4 + tide * 26, yy, 3 + Math.abs(tide) * 9, 2, k.streak);
    }
    c.globalAlpha = 1;
    for (let w = 0; w < 7; w++) {
      const wx = 96 + w * 28;
      for (let seg = 0; seg < 7; seg++) R(c, wx + tide * seg * seg * 0.45 + Math.sin(time * 2 + w + seg * 0.5) * 1.2, GROUND - 6 - seg * 6, 3, 7, seg % 2 ? '#3f7a4a' : '#55a05a');
    }
    // the tide arrow, which flickers before the tide turns
    const turning = Math.sign(soon) !== Math.sign(tide) || Math.abs(soon - tide) > 0.3;
    if (!turning || Math.floor(time * 10) % 2) {
      const ax = 150;
      const dir = tide >= 0 ? 1 : -1;
      const col = tide >= 0 ? '#bfeef2' : '#ff9d7a';
      text7(c, 'TIDE', ax - 30, 71, col, 2, 'right');
      R(c, ax - 22, 76, 44, 4, col);
      for (let q = 0; q < 7; q++) R(c, ax + dir * (22 - q), 78 - q, 2, q * 2 + 1, col);
    }
  } else if (world.id === 'orbit' && mail?.tapped) {
    // the hub's field, drawn in
    for (let a = 0; a < 3; a++) {
      const rr = RING.r + 120 - ((time * 60 + a * 40) % 120);
      ring(RING.x, RING.y, rr, `rgba(120,220,255,${(0.3 * (1 - (rr - RING.r) / 120)).toFixed(2)})`, 1);
    }
  }
};

/**
 * The lagoon's grouper, drawn in code over the painted water: a warm fish with a dark edge so it reads against
 * the teal. Its body is exactly the part that swallows (FISH.rx by FISH.ry around x, y).
 */
const paintFish = (x: number, y: number, dir: 1 | -1, chew: number) => {
  const put = (dx: number, dy: number, w: number, h: number, col: string) => R(c, dir > 0 ? x + dx : x - dx - w, y + dy, w, h, col);
  const wag = Math.sin(time * 7) * 2;
  const chewing = chew >= 0 && chew < 0.9;
  // tail and fins first, then the body over them
  for (let k = 0; k < 11; k++) put(-FISH.rx - k + 2, -2 - k * 0.9 + wag * (k / 11), 1.5, 4 + k * 1.8, k > 8 ? '#3a1e14' : '#b85a2a');
  put(-11, -FISH.ry - 5, 18, 6, '#3a1e14');
  put(-10, -FISH.ry - 4, 16, 5, '#8a3f1e');
  for (let k = 0; k < 4; k++) put(-9 + k * 4, -FISH.ry - 6, 2, 3, '#8a3f1e');
  put(-4, FISH.ry - 2, 8, 5 + Math.sin(time * 6) * 1, '#8a3f1e');
  for (let dy = -FISH.ry - 1; dy <= FISH.ry + 1; dy++) {
    const hw = (FISH.rx + 1) * Math.sqrt(Math.max(0, 1 - (dy / (FISH.ry + 1)) ** 2));
    R(c, x - hw, y + dy, hw * 2, 1, '#3a1e14');
  }
  for (let dy = -FISH.ry; dy <= FISH.ry; dy++) {
    const hw = FISH.rx * Math.sqrt(Math.max(0, 1 - (dy / FISH.ry) ** 2));
    R(c, x - hw, y + dy, hw * 2, 1, dy < -5 ? '#b85a2a' : dy < 3 ? '#e0823c' : '#f6d09a');
  }
  // the grouper's bars and spots
  put(-9, -8, 3, 13, '#b85a2a');
  put(-2, -9, 3, 15, '#b85a2a');
  put(-13, -3, 2, 2, '#f6d09a');
  put(-5, 0, 2, 2, '#f6d09a');
  put(3, -5, 2, 2, '#f6d09a');
  // eye, and the mouth: it gapes as it swims and works hard just after a meal
  put(8, -7, 6, 6, '#3a1e14');
  put(9, -6, 4, 4, '#ffffff');
  put(11, -5, 2, 2.5, '#14161a');
  const gape = chewing ? 1.5 + Math.abs(Math.sin(chew * 20)) * 5 : 3.5 + Math.sin(time * 4) * 1.5;
  put(10, 1, 10, gape, '#3a0c12');
  put(11, 1, 1.5, 1.5, '#ffffff');
  put(14, 1, 1.5, 1.5, '#ffffff');
  put(17, 1, 1.5, 1.5, '#ffffff');
  put(9, 1 + gape, 10, 2, '#f6d09a');
  if (chewing && chew < 0.3) put(17, 0, 5, 3, PAL.paper);
  if (chewing && chew > 0.25) for (let b = 0; b < 3; b++) put(20 + b * 3, -8 - (chew - 0.25) * 70 - b * 8, 3, 3, '#dff6ff');
};
/** where the grouper will be at step `s` of this letter: a pale shape, shown where a path ends in his mouth */
const fishGhost = (s: number) => {
  const f = world.id === 'sea' ? fishAt(n, s) : null;
  if (!f) return;
  c.globalAlpha = 0.3;
  for (let dy = -FISH.ry; dy <= FISH.ry; dy += 1) {
    const hw = FISH.rx * Math.sqrt(Math.max(0, 1 - (dy / FISH.ry) ** 2));
    R(c, f.x - hw, f.y + dy, hw * 2, 1, '#ffd9b0');
  }
  c.globalAlpha = 1;
};
const drawFish = () => {
  if (world.id !== 'sea' || phase === 'attract') return;
  const f = fishShown;
  if (f.x < -FISH.rx - 14) return;
  // his beat: a dotted line of water from one end of the patrol to the other
  const live = fishAt(n, mail ? mail.s : 0);
  if (live) {
    c.globalAlpha = 0.32;
    for (let x = FISH.mid - FISH.reach - FISH.rx; x <= FISH.mid + FISH.reach + FISH.rx; x += 9) R(c, x, live.y - 1, 4, 2, '#dff6ff');
    c.globalAlpha = 1;
  }
  paintFish(f.x, f.y, f.dir, time - ateAt);
};

/** the place itself, behind everything. EVERY scene is handed the day's community level and the player's own lights (`town`). */
const drawScene = () => {
  const k = skin();
  const sc = art();
  if (sc) {
    sc.back(c, time, town);
    return;
  }
  if (world.id === 'orbit') {
    starScene.back(c, time, town);
    return;
  }
  if (world.id === 'atlantis') {
    atlantisScene.back(c, time, town);
    return;
  }
  if (world.id === 'steam') {
    steamScene.back(c, time, town);
    return;
  }
  if (world.id === 'beat') {
    beatScene.back(c, time, town);
    return;
  }
  // a map with no painted scene yet: plain bands, ground and a perch
  k.sky.forEach((col, i) => R(c, -10, (i * VH) / k.sky.length - 10, VW + 20, VH + 20, col));
  R(c, -10, GROUND, VW + 20, VH - GROUND + 10, k.ground);
  R(c, -10, GROUND, VW + 20, 4, k.top);
  for (let i = 0; i < 40; i++) R(c, hash(i, 8) * VW, GROUND + 8 + hash(i, 9) * 100, 3, 1.5, 'rgba(0,0,0,0.14)');
  // the perch
  const p = startOf(world.id, 0);
  R(c, p.x - 26, p.y + 22, 40, GROUND - p.y - 22, k.woodDark);
  R(c, p.x - 30, p.y + 18, 48, 6, k.wood);
};
const drawBack = () => {
  drawScene();
  // THE PLACEHOLDER for what the levels add, until each scene paints its own (./rescue/postcard.ts: the one place to remove it)
  paintPlaceholder(c, world.id, town);
};

/** the courier: alive between throws. Everything here is a function of the clock, never of the frame count. */
const drawCourier = () => {
  const since = time - moodAt;
  const windup = !mail && phase !== 'done' && gapLeft < 34;
  const rel = (time - thrownAt) * 60;
  let x = courier.x - 8;
  let y = courier.y + 18;
  let facing = 1;
  let lean = 0;
  let squash = 0;
  let hop = 0;
  const floating = world.id === 'orbit';
  const dancing = mood === 'dance' || (phase === 'done' && score.postmarks > 0 && time > doneAt + 0.12);
  if (dancing) {
    // the postmark stomp: stamp, stamp, twirl, bow
    const u = ((phase === 'done' ? time - doneAt : since) / 1.15) % 1;
    if (u < 0.18) { x -= 4; squash = 0.4; }
    else if (u < 0.36) { x += 4; squash = 0.4; }
    else if (u < 0.74) { hop = Math.sin(((u - 0.36) / 0.38) * Math.PI) * 11; facing = Math.floor((u - 0.36) / 0.095) % 2 ? -1 : 1; }
    else lean = 1.2 * Math.sin(((u - 0.74) / 0.26) * Math.PI);
    if (mood === 'dance' && since > 1.6 && phase !== 'done') feel('idle');
  } else if (mood === 'cheer' && since < 0.5) {
    hop = Math.abs(Math.sin(since * 13)) * 7 * (1 - since / 0.5);
  } else if (mood === 'flinch' && since < 0.45) {
    hop = since < 0.12 ? 5 : 0;
    lean = -0.9 * (1 - since / 0.45);
  } else if (mood === 'dismay' && since < 0.7) {
    squash = 0.3;
    lean = -0.5;
    x += Math.sin(since * 30) * 1.2 * (1 - since / 0.7);
  } else if (world.id === 'beat') {
    // BEAT CITY: he keeps the beat WITH HIS FEET AND HIS BOARD (never a head-bob): the scene paints it from the letter's own steps (paintRider)
    lean = 0;
  } else if (!windup && rel > 14) {
    // idle: a head-bob on the beat, and a look after the letter
    const beat = (time * 1.6) % 1;
    y += beat < 0.14 ? 1 : 0;
    lean = mail ? 0.25 : beat > 0.5 && beat < 0.64 ? 0.3 : 0;
  }
  if (floating) y += Math.sin(time * 1.3) * 3;
  if (floating) {
    // he drifts to a new station for every letter: while he is under way, his suit puffs gas the other way
    const to = startOf(world.id, n);
    const far = Math.hypot(to.x - courierFrom.x, to.y - courierFrom.y);
    const k = 1 - gapLeft / Math.max(1, gapFull);
    if (!mail && phase !== 'done' && far > 4 && k > 0.03 && k < 0.9) {
      const ux = (to.x - courierFrom.x) / far;
      const uy = (to.y - courierFrom.y) / far;
      for (let q = 0; q < 4; q++) {
        const d = 12 + q * 6 + ((time * 40) % 6);
        c.globalAlpha = 0.7 - q * 0.15;
        R(c, x - ux * d - 1.5, y - 10 - uy * d - 1.5, 3, 3, '#dfe8ff');
      }
      c.globalAlpha = 1;
    }
    // his tether, back to the depot off the edge of the picture
    c.strokeStyle = 'rgba(200,210,230,0.6)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(-4, 292);
    c.quadraticCurveTo(x * 0.5, y + 26 + Math.sin(time) * 4, x - 4, y - 8);
    c.stroke();
  }
  const pose: Pose = windup ? 'windup' : rel < 14 ? 'release' : dancing || (mood === 'cheer' && since < 0.5) ? 'cheer' : (mood === 'dismay' && since < 0.7) || (mood === 'flinch' && since < 0.45) ? 'dismay' : 'idle';
  if (world.id === 'beat') {
    // the skater and his board, on the slope of the pipe where drawSkate has put him
    paintRider(c, x, y + 1 - hop, pose, { tilt: rideTilt, beat: ridePhase(), big: BIG * (dancing ? 1.2 : 1), t: time });
    return;
  }
  // every courier is drawn half as large again, about his feet: at two pixels a unit that is three whole pixels, so it stays crisp
  c.save();
  // while he dances he is drawn a little larger still: it is his moment, and nothing is in front of him
  // (not on Atlantis: there he stands on a bell hardly wider than he is, and stays the size of every other courier)
  const big = BIG * (dancing && world.id !== 'atlantis' ? 1.2 : 1);
  c.translate(x, y - hop);
  c.scale(big, big);
  c.translate(-x, -(y - hop));
  const sc = world.id === 'orbit' ? starScene : world.id === 'atlantis' ? atlantisScene : world.id === 'steam' ? steamScene : art();
  if (sc && world.id !== 'earth') {
    // this place dresses him itself (diving hood, pressure suit): hand it the mood as a pose
    sc.courier(c, x, y - hop, pose, time);
    c.restore();
    return;
  }
  paintPigeon(c, { x, y: y - hop, facing, squash, lean, phase: 0, moving: false, grounded: !floating && hop < 1, mounted: false, charging: windup, kite: false, climbing: false, charge: windup ? 1 - gapLeft / 34 : 0, release: rel, vy: 0 });
  c.restore();
  if (world.id !== 'earth' && world.id !== 'steam') {
    c.globalAlpha = 0.28;
    disc(x + 1, y - 21 - hop, 9, '#dff6ff');
    c.globalAlpha = 0.8;
    R(c, x - 5, y - 29 - hop, 4, 1.5, '#ffffff');
    c.globalAlpha = 1;
  }
};

const drawGag = () => {
  const g = gag;
  if (!g) return;
  const t = time - g.t0;
  if (t > 1.4) {
    gag = null;
    return;
  }
  if (g.kind === 'goose') {
    // a goose waddles in, takes the letter and makes off with it
    const gx = t < 0.35 ? g.x + 70 - (70 * t) / 0.35 : t < 0.6 ? g.x : g.x - (t - 0.6) * 150;
    const bob = Math.floor(t * 12) % 2;
    const gy = g.y - 10 - bob;
    if (t < 0.45) paintLetter(c, g.x - 6, g.y - 5, 0.3);
    R(c, gx - 4, gy, 16, 9, '#ffffff');
    R(c, gx + 10, gy + 2, 4, 5, '#e8e4da');
    R(c, gx - 6, gy - 9, 4, 12, '#ffffff');
    R(c, gx - 8, gy - 12, 7, 5, '#ffffff');
    R(c, gx - 13, gy - 10, 5, 2.5, '#ff8a3c');
    R(c, gx - 6, gy - 11, 1.5, 1.5, PAL.line);
    R(c, gx + 1, gy + 9, 2, 3 - bob, '#ff8a3c');
    R(c, gx + 7, gy + 9, 2, 2 + bob, '#ff8a3c');
    if (t >= 0.45) paintLetter(c, gx - 13, gy - 6, 0.3);
  } else if (g.kind === 'fish') {
    const fx = t < 0.3 ? g.x - 80 + (80 * t) / 0.3 : g.x + (t - 0.3) * 170;
    if (t < 0.3) {
      R(c, g.x - 2.5, g.y - 6, 5, 9, 'rgba(190,240,225,0.95)');
      R(c, g.x - 1.5, g.y - 8, 3, 2, '#8a5a34');
    }
    R(c, fx - 20, g.y - 9, 22, 13, '#e39a3c');
    R(c, fx - 16, g.y - 11, 14, 2, '#f2b85a');
    R(c, fx - 18, g.y + 4, 16, 2, '#b8742a');
    R(c, fx - 28, g.y - 9, 8, 4, '#e39a3c');
    R(c, fx - 28, g.y, 8, 4, '#e39a3c');
    R(c, fx - 4, g.y - 6, 3, 3, '#ffffff');
    R(c, fx - 3, g.y - 5, 1.5, 1.5, PAL.line);
    R(c, fx, g.y - 3, 4, t < 0.3 ? 6 : 1.5, '#14161a');
    if (t > 0.3 && t < 0.9) for (let b = 0; b < 3; b++) R(c, g.x + b * 5, g.y - 14 - (t - 0.3) * 90 - b * 7, 3, 3, '#dff6ff');
  } else if (g.kind === 'poof') {
    // half buried in the dust, and a small flag of surrender
    disc(g.x, g.y + 1, 5, '#d9dde4');
    R(c, g.x - 7, g.y + 1, 14, 6, skin().ground);
    if (t > 0.25) {
      R(c, g.x + 3, g.y - 16, 1.5, 14, '#ffffff');
      R(c, g.x + 4.5, g.y - 16 + Math.sin(time * 9), 8, 5, '#ffffff');
    }
  } else if (g.kind === 'bye') {
    // off it goes, smaller and smaller
    const k = Math.max(0, 1 - t / 1.1);
    const bx = g.x + (g.x > VW / 2 ? -1 : 1) * t * 6;
    const by = g.y - t * 30;
    if (world.id === 'earth') paintLetter(c, bx, by, t * 6);
    else if (world.id === 'atlantis') paintBottle(c, bx, by);
    else disc(bx, by, Math.max(1, Math.round(5 * k)), '#d9dde4');
    ring(bx, by, 10 + t * 18, `rgba(255,255,255,${(0.5 * k).toFixed(2)})`, 1);
  } else if (g.kind === 'fling') {
    // thrown off the turning hull: away along the rail and out, smaller and smaller; nothing falls up here
    const k = Math.max(0, 1 - t / 1.1);
    const fx = g.x + (g.vx ?? 0) * t;
    const fy = g.y + (g.vy ?? 0) * t;
    disc(Math.round(fx), Math.round(fy), Math.max(1, Math.round(5 * k)), '#d9dde4');
    if (k > 0.4) R(c, fx - 5 * k, fy - 0.5, 10 * k, 1.5, PAL.red);
    ring(g.x, g.y, 8 + t * 26, `rgba(255,120,110,${(0.7 * Math.max(0, 1 - t / 0.5)).toFixed(2)})`, 2);
  } else {
    // knocked twice: it tumbles down the face of the tower
    const fy = Math.min(world.id === 'orbit' ? VH + 20 : GROUND - 4, g.y + 400 * t * t);
    const fx = g.x - 40 * t;
    if (world.id === 'earth') paintLetter(c, fx, fy, t * 14);
    else if (world.id === 'sea') R(c, fx - 2.5, fy - 6, 5, 9, 'rgba(190,240,225,0.95)');
    else if (world.id === 'atlantis') paintBottle(c, fx, fy);
    else disc(fx, fy, 5, '#d9dde4');
  }
};

const postmark = (cx: number, cy: number, got: boolean, r = 20) => {
  const k = r / 20;
  disc(cx, cy, r, got ? PAL.red : '#d9ccae');
  disc(cx, cy, Math.round(r - 5 * k), PAL.paper);
  if (got) {
    disc(cx, cy, Math.round(r - 10 * k), PAL.red);
    R(c, cx - r + 7 * k, cy - 2 * k, (r - 7 * k) * 2, 4 * k, PAL.paper);
    R(c, cx - r + 10 * k, cy - k, (r - 10 * k) * 2, 2 * k, PAL.red);
  }
};
const button = (b: { x: number; y: number; w: number; h: number }, label: string, hot: boolean, scale = 2) => {
  R(c, b.x, b.y, b.w, b.h, hot ? PAL.red : '#cdbf9f');
  R(c, b.x, b.y, b.w, 3, hot ? PAL.redLight : '#e6dcc2');
  R(c, b.x, b.y + b.h - 3, b.w, 3, hot ? PAL.redDark : '#a8987a');
  text7(c, label, b.x + b.w / 2, b.y + b.h / 2 - 3.5 * scale, hot ? '#fff3c4' : PAL.line, scale, 'center');
};
/**
 * THE POST OFFICE METER (the Living Postcard's): five cells, one for each community level of the day, with one row of
 * words on them (./rescue/postcard.ts). With nobody in yet there are no cells: the words alone.
 */
const drawMeter = (y: number, label: string, o: Office, bare = false) => {
  if (o.couriers <= 0 || bare) {
    text7Edged(c, label, VW / 2, y + 2, GOLD, DARK, 2, 'center');
    return;
  }
  paintMeter(c, 8, y, VW - 16, o, label);
};
/** the rows of type the meter turns through on the cover or the feed card, one at a time; only rows that fit are shown */
const meterLabel = (rows: string[]): string => {
  const fits = rows.filter((row, i) => row && width7(row, 2) <= VW - 24 && rows.indexOf(row) === i);
  // (a day that is over has one thing to say: the longest way of saying it that fits)
  if (rows[0]?.startsWith('THAT DAY')) return fits[0] ?? '';
  return fits[Math.floor(time / 2.6) % Math.max(1, fits.length)] ?? '';
};
/**
 * THE LIVING POSTCARD on the cover: a postcard of its own (./rescue/postcard.ts, paintPlate) under the slip, saying in
 * plain words what everyone does here today, the big bar with the count against the next level, what comes next, and
 * the day's flock. WHERE it stands is the map's: it never covers a target, the courier or the first of a flight.
 *   Steam City  at the FOOT (compact), over the cobbles: the upper belt's box rides right under the slip
 *   Star Ring, the Lagoon  at the FOOT (compact): the letter's way is nearly the whole sky, and the only free room the levels
 *               have to show themselves in is the top of the sky under the slip
 *   Beat City   under the slip, compact: the skater swings up close under it
 *   the others  under the slip, full (80 units: the tower's first opening is at y 168, the Ring's wheel at 234)
 */
const PLATE_FOOT: WorldId[] = ['steam', 'orbit', 'sea'];
const plateLook = (id: WorldId): { box: Box; compact: boolean } =>
  PLATE_FOOT.includes(id) ? { box: { x: 6, y: 540, w: VW - 12, h: PLATE_COMPACT }, compact: true } : id === 'beat' ? { box: { x: 6, y: 55, w: VW - 12, h: PLATE_COMPACT }, compact: true } : { box: { x: 6, y: 55, w: VW - 12, h: PLATE_FULL }, compact: false };
const coverPlate = (): Box => plateLook(world.id).box;
/** the standalone build's scripted sample day only: the key that steps the day's level, 0 to 5 and round again (on the slip, beside the sound key) */
const COVER_SAMPLE: Box = { x: 302, y: 29, w: 46, h: 19 };
const coverSample = (): Box => COVER_SAMPLE;
/** what the plate says: the sentence, the count on the bar, what comes next; a warm-up says only that it is one */
const plateNow = (off: OfficeNow, compact: boolean): { words: PlateWordsShown; bare?: string[] } => {
  if (!off.own) {
    const rows = tickerRows(off, VW - 24);
    return { words: { sentence: fitRow(['WARM-UP ROUND: NOT COUNTED', 'WARM-UP: NOT COUNTED'], VW - 24), bar: '', next: '', top: false }, bare: [meterRows(off)[0] ?? '', rows[1] ?? ''] };
  }
  const w = plateWords(off.world, WORLDS[off.world].name, off.o);
  const room = compact ? VW - 12 - 12 - BIRD_W * 3 - 8 - 8 : VW - 24;
  const sentence = fitRow([w.sentence, goalOf(off.world).title], VW - 24);
  if (off.past) {
    const L = officeRows(off.world, off.o);
    return { words: { sentence, bar: `THAT DAY: ${some(off.o.letters, 'LETTER')}`, next: fitRow([L.level, L.level.replace(/^LEVEL \d · /, '')], room), top: off.o.stage >= LEVEL_MOST } };
  }
  return { words: { sentence, bar: fitRow([w.bar, w.bar.replace(' LETTERS', '')], room), next: fitRow([w.next, w.next.replace(/^NEXT: /, '')], room), top: w.top } };
};
const drawPlate = (off: OfficeNow) => {
  const look = plateLook(world.id);
  const p = plateNow(off, look.compact);
  paintPlate(c, look.box, p.words, off.o, time, { compact: look.compact, bare: p.bare });
  if (sampleDay() && store.sampleLevel) button(coverSample(), `L${store.sampleLevel()}`, false, 2);
};
/** the row of the ticker that is up now */
const tickerNow = (off: OfficeNow, w = VW - 16): string => {
  const rows = tickerRows(off, w);
  return rows[Math.floor(time / 2.6) % Math.max(1, rows.length)] ?? '';
};
/** the place's painted scene, for the picture inside its stamp (a map with no painting yet gets a plain one) */
const RING_STAMP = 0.32; // how the wheel stands inside its stamp
const ringPainter: Painter = {
  back: (cx, t) => {
    starScene.back(cx, t);
    starScene.ring(cx, RING_STAMP, t);
  },
  hole: (cx, i, isOpen, since, t) => {
    const a = RING_STAMP + (i * Math.PI * 2) / HOLES;
    starScene.hatch(cx, i, RING.x + Math.cos(a) * RING.r, RING.y + Math.sin(a) * RING.r, a, isOpen, since, t);
  },
};
const painterOf = (id: WorldId): Painter | undefined => (id === 'orbit' ? ringPainter : id === 'atlantis' ? { back: paintAtlantisStill, hole: () => undefined } : id === 'steam' ? { back: paintStill, hole: () => undefined } : id === 'beat' ? { back: paintBeatStill, hole: () => undefined } : SCENES[id]);
const SQ: Record<Mark, string> = { in: '#2f8f5a', perfect: '#e0a52a', lucky: '#3f7fc4', miss: '#3a3340' };
/** one of the ten squares of a round: green in, gold dead centre, blue off a lucky bounce, dark lost */
const square = (x: number, y: number, size: number, m: Mark) => {
  R(c, x, y, size, size, SQ[m]);
  R(c, x, y, size, 2, 'rgba(255,255,255,0.28)');
  const u = size / 12;
  if (m === 'miss') R(c, x + 3 * u, y + 5.2 * u, 6 * u, 1.6 * u, '#9a90a4');
  else if (m === 'perfect') {
    // a bullseye
    R(c, x + 3 * u, y + 3 * u, 6 * u, 6 * u, '#fff3c4');
    R(c, x + 4.6 * u, y + 4.6 * u, 2.8 * u, 2.8 * u, PAL.red);
  } else if (m === 'lucky') {
    // a bounce: down, off the sill, and in
    R(c, x + 2.5 * u, y + 3 * u, 2 * u, 2 * u, '#ffffff');
    R(c, x + 4.5 * u, y + 6.5 * u, 2 * u, 2 * u, '#ffffff');
    R(c, x + 7 * u, y + 4 * u, 2.5 * u, 2.5 * u, '#ffffff');
  } else {
    R(c, x + 2.5 * u, y + 6 * u, 2 * u, 2 * u, '#ffffff');
    R(c, x + 4.5 * u, y + 7.5 * u, 2 * u, 2 * u, '#ffffff');
    R(c, x + 6.5 * u, y + 3.5 * u, 2.5 * u, 5 * u, '#ffffff');
  }
};
const streakLine = (): string => (profile.streak > 0 ? `STREAK ${profile.streak} ${profile.streak === 1 ? 'DAY' : 'DAYS'}` : 'NO STREAK YET');

/** The result is a POSTCARD: a title for how it went, the place and the date, the map's stamp, ten squares and one line about them, postmarks, points, the post office, and one line of story. */
const drawCard = () => {
  const t = time - cardAt;
  if (t < 0) return;
  // (the strip at the left edge, beside the card, is where every place hangs the player's own ten lamps: when this
  // round lit some, the dark over the picture leaves that strip clear, so they are seen coming on beside the card)
  const ownLamps = !trial && !save && town.lights > 0 ? CARD.x : 0;
  c.globalAlpha = Math.min(0.55, t * 2);
  R(c, ownLamps, 0, VW - ownLamps, VH, '#14101c');
  c.globalAlpha = 1;
  const p = cardPlan();
  // THE GOLD SEAL lands with weight: it comes down large, the whole card jolts under it, and sparks fly
  const seal = score.gold ? t - 1.2 : -1;
  const HIT = 0.2; // it falls for this long, then strikes
  const jolt = seal >= HIT && seal < HIT + 0.24 ? Math.sin((seal - HIT) * 70) * 6 * (1 - (seal - HIT) / 0.24) : 0;
  const y0 = p.y + Math.max(0, 1 - t / 0.22) * 50 + jolt;
  const mid = VW / 2;
  const left = CARD.x + 12;
  const right = CARD.x + CARD.w - 12;
  const RULE = '#d9ccae';
  R(c, CARD.x, y0, CARD.w, p.h, PAL.paper);
  R(c, CARD.x, y0, CARD.w, 4, PAL.red);
  R(c, CARD.x, y0 + p.h - 4, CARD.w, 4, PAL.red);
  for (let i = 0; i * 20 + 14 <= CARD.w; i++) R(c, CARD.x + 4 + i * 20, y0 + 6, 10, 2.5, i % 2 ? PAL.red : PAL.blue);
  const s = score;
  const st = STAMPS[world.id];
  const earned = !trial && stampEarned(s);
  // the title: by how the letters were lost, in gold for the gold seal
  p.title.forEach((row, i) => text7(c, row, mid, y0 + 15 + i * (p.titleScale * 7 + 3), s.gold ? PAL.goldDark : PAL.red, p.titleScale, 'center'));
  // the address side: place, day and date, and the points as the big number, counted up
  const a = y0 + p.address;
  text7(c, st.place, left, a, PAL.line, 2);
  text7(c, `DAY ${playDay + 1} · ${dateOf(playDay)}`, left, a + 18, '#7d6e58', 2);
  const shown = Math.round(s.points * Math.min(1, t / 0.7));
  text7(c, String(shown), left, a + 39, PAL.line, 5);
  if (newBest && t > 0.8) {
    const pulse = Math.floor(t * 6) % 2;
    R(c, left, a + 79, 118, 20, pulse ? PAL.red : PAL.redLight);
    text7(c, 'NEW BEST!', left + 59, a + 82, '#fff3c4', 2, 'center');
  } else text7(c, hadBest > 0 ? `POINTS · BEST ${Math.max(hadBest, s.points)}` : 'POINTS', left, a + 82, '#7d6e58', 2);
  // the stamp, top right: struck with its cancellation mark as the card settles, if this round earned it
  R(c, right - STAMP.w - 10, a - 3, STAMP.w + 10, STAMP.h + 10, '#e2d3b0');
  paintStamp(c, world.id, painterOf(world.id), right - STAMP.w - 5, a + 2, earned || hadStamp, '#e2d3b0', earned ? (t - 0.9) / 0.16 : hadStamp ? 1 : 0);
  // ten squares for ten letters, and the one line about them
  const marks = replayed ? replayed.marks : [];
  const pitch = (right - left - 26) / (LETTERS - 1);
  for (let i = 0; i < LETTERS; i++) {
    const m = marks[i];
    if (m && t > 0.2 + i * 0.05) square(left + i * pitch, y0 + p.squares, 26, m);
    else R(c, left + i * pitch, y0 + p.squares, 26, 26, '#e2d3b0');
  }
  p.joke.forEach((row, i) => text7(c, row, mid, y0 + p.jokeY + i * 16, PAL.line, 2, 'center'));
  // three postmarks and the rare gold seal, small, beside the count
  const my = y0 + p.marks;
  for (let i = 0; i < 3; i++) postmark(left + 12 + i * 29, my + 13, i < s.postmarks && t > 0.3 + i * 0.28, 12);
  const gx = left + 12 + 3 * 29;
  const gy = my + 13;
  if (seal < 0) {
    disc(gx, gy, 12, '#d9ccae');
    disc(gx, gy, 7, PAL.paper);
  } else {
    // it drops from three times its size onto the card, and stays a little larger than a postmark
    const k = seal < HIT ? 3.6 - (2.6 * seal) / HIT : 1 + 0.18 * Math.max(0, 1 - (seal - HIT) / 0.3);
    const r = Math.round(14 * k);
    disc(gx, gy, r + 2, PAL.goldDark);
    disc(gx, gy, r, GOLD);
    disc(gx, gy, Math.round(r * 0.6), '#fff3c4');
    R(c, gx - 1.5 * k, gy - 6 * k, 3 * k, 12 * k, PAL.goldDark);
    R(c, gx - 6 * k, gy - 1.5 * k, 12 * k, 3 * k, PAL.goldDark);
    if (seal >= HIT && seal < HIT + 0.5) {
      // the blow goes out through the paper as a ring
      const u = (seal - HIT) / 0.5;
      c.globalAlpha = 0.8 * (1 - u);
      ring(gx, gy, 16 + u * 70, GOLD, 5 - 3 * u);
      c.globalAlpha = 1;
    }
    if (seal >= HIT && seal < HIT + 1) {
      const u = (seal - HIT) / 1;
      c.globalAlpha = 1 - u;
      for (let q = 0; q < 14; q++) {
        const ang = (q / 14) * Math.PI * 2 + 0.2;
        const d = 18 + u * (38 + (q % 3) * 14);
        R(c, gx + Math.cos(ang) * d - 2, gy + Math.sin(ang) * d - 2, 4, 4, q % 2 ? GOLD : '#fff3c4');
      }
      c.globalAlpha = 1;
    }
    if (seal >= HIT && seal < HIT + 0.18) {
      c.globalAlpha = 0.55 * (1 - (seal - HIT) / 0.18);
      R(c, CARD.x, y0, CARD.w, p.h, '#fff6d8');
      c.globalAlpha = 1;
    }
  }
  text7(c, `${s.delivered} OF ${LETTERS} IN`, right, my + 3, PAL.line, 3, 'right');
  text7(c, !agree ? 'REFEREE DISAGREES' : s.lucky ? `PERFECT ${s.perfect} · LUCKY ${s.lucky} · ×${s.bestCombo}` : `PERFECT ${s.perfect} · BEST COMBO ×${s.bestCombo}`, mid, y0 + p.stats, agree ? '#7d6e58' : PAL.red, 2, 'center');
  if (p.stamp - p.goal > 6) text7(c, goalLine(s), mid, y0 + p.goal, PAL.red, 2, 'center');
  if (p.office && officeAfter) {
    // THE LIVING POSTCARD after this round: its name with the day's flock, the five cells, what this round added,
    // and one row that turns: first each level this round crossed, then what comes next and who else is here
    const o = officeAfter.o;
    const oy = y0 + p.office.y;
    const crossed = o.crossed;
    const lit = crossed.length > 0 && time >= crossedAt;
    const since = time - crossedAt;
    const EACH = 1.2; // seconds each crossed level is said for
    const telling = lit && since < crossed.length * EACH + 0.8;
    R(c, left, oy - 5, right - left, 1.5, RULE);
    // the same words as the cover's plate: what everyone does here, the big bar with the count, what comes next, the flock
    const pw = plateWords(officeAfter.world, WORLDS[officeAfter.world].name, o);
    const wide0 = right - left;
    text7(c, fitRow([pw.sentence, goalOf(officeAfter.world).title, POSTCARD], wide0), mid, oy, PAL.blue, 2, 'center');
    paintBigBar(c, left, oy + 17, wide0, CARD_BAR, o, time, telling && Math.floor(since * 10) % 2 ? 1 : 0);
    const barText = fitRow([pw.bar, pw.bar.replace(' LETTERS', '')], wide0 - 12);
    const big = width7(barText, 3) <= wide0 - 16 ? 3 : 2;
    text7Edged(c, barText, mid, oy + 17 + (CARD_BAR - 7 * big) / 2, '#ffffff', 'rgba(20,16,28,0.92)', big, 'center');
    const nextRow = fitRow([pw.next, pw.next.replace(/^NEXT: /, '')], wide0 - BIRD_W * 2 - 8);
    text7(c, nextRow, left, oy + 54, pw.top ? PAL.goldDark : PAL.red, 2);
    paintFlock(c, right, oy + 70, wide0 - width7(nextRow, 2) - 8, o, time, true);
    const LL = officeRows(officeAfter.world, o);
    text7(c, p.office.yours, mid, oy + 73, PAL.line, 2, 'center');
    if (p.office.line) {
      const off: OfficeNow = { o, world: officeAfter.world, own: true, past: false };
      const wide = right - left;
      if (telling) {
        // this round's own letters carried the day over a level: each one said in turn, with a flourish
        const k = crossed[Math.min(crossed.length - 1, Math.floor(since / EACH))] ?? 0;
        const row = chronicleRows(officeAfter.world, o).find((r) => r.level === k);
        const said = row ? fitRow([`${row.name} · WOKEN BY ${whoRow(row)}`, chronicleRow(row, wide), row.name], wide) : '';
        text7(c, said, mid, oy + 90, Math.floor(since * 8) % 2 ? PAL.red : PAL.goldDark, 2, 'center');
        const u = (since % EACH) / EACH;
        if (u < 0.7) {
          c.globalAlpha = 1 - u / 0.7;
          for (let q = 0; q < 12; q++) R(c, left + ((q + 0.5) * wide) / 12 - 2, oy + 24 - u * (24 + (q % 3) * 16), 4, 4, q % 2 ? GOLD : '#fff3c4');
          c.globalAlpha = 1;
        }
      } else {
        // (only this row turns: what comes next, who is here, who crossed what)
        const rows = [LL.level, ...tickerRows(off, wide, true)].filter((row, i, all) => row && width7(row, 2) <= wide && all.indexOf(row) === i);
        text7(c, rows[Math.floor(time / 2.6) % Math.max(1, rows.length)] ?? '', mid, oy + 90, '#7d6e58', 2, 'center');
      }
    }
  }
  if (p.warm) {
    // A WARM-UP ROUND: it adds nothing to today's Living Postcard, and the card says so under the postcard's own name
    const wy = y0 + p.warm.y;
    R(c, left, wy - 5, right - left, 1.5, RULE);
    text7(c, POSTCARD, mid, wy, PAL.blue, 2, 'center');
    p.warm.rows.forEach((row, i) => text7(c, row, mid, wy + 17 + i * 16, i === 0 ? PAL.red : PAL.line, 2, 'center'));
  }
  // the stamp: its one short line of story when it is new; otherwise where it stands
  const sy = y0 + p.stamp;
  R(c, left, sy - 5, right - left, 1.5, RULE);
  const fresh = earned && !hadStamp;
  text7(c, `${fresh ? 'NEW STAMP' : 'STAMP'} · ${st.name}`, mid, sy, earned || hadStamp ? PAL.goldDark : '#a8987a', 2, 'center');
  p.story.forEach((row, i) => text7(c, row, mid, sy + 17 + i * 16, fresh ? PAL.line : '#7d6e58', 2, 'center'));
  const ok = t > 0.45 ? offerKeys(y0) : null;
  if (p.offer && ok) {
    // RESCUE MY LETTER: one lost letter of somebody else's, on the card itself, with its own two keys
    const oy = y0 + p.offer.y;
    R(c, left - 4, oy, right - left + 8, p.offer.h, '#e6edf2');
    R(c, left - 4, oy, 3, p.offer.h, PAL.blue);
    p.offer.rows.forEach((row, i) => text7(c, row, mid, oy + 5 + i * 16, PAL.line, 2, 'center'));
    button(ok.yes, 'SAVE IT', true);
    button(ok.no, 'NOT NOW', false);
  }
  if (t > 0.45) {
    cardActs().forEach((act, i) => button(actBox(i, y0), actLabel(act, i === 0), i === 0));
    const fy = y0 + p.foot;
    if (warming()) {
      // a first visit: the same place again until it has been played well (7 in), then on to today's map
      text7(c, warmedUp() ? 'READY FOR TODAY' : 'GOAL: 7 LETTERS IN', mid, fy, PAL.red, 2, 'center');
      text7(c, `TODAY: ${WORLDS[today.world].name}`, mid, fy + 17, PAL.line, 2, 'center');
    } else if (archived()) {
      text7(c, trial ? practiceWords(trial).foot : 'ARCHIVE DAY · PRACTICE', mid, fy, '#7d6e58', 2, 'center');
      text7(c, `TODAY: ${WORLDS[today.world].name}`, mid, fy + 17, PAL.line, 2, 'center');
    } else {
      text7(c, streakLine(), mid, fy, profile.streak > 0 ? PAL.red : '#7d6e58', 2, 'center');
      text7(c, `TOMORROW: ${WORLDS[today.nextWorld].name}`, mid, fy + 17, '#7d6e58', 2, 'center');
    }
  }
};

/** the co-operative postmark, drawn: a blue double ring with a bar, as a postmark is red */
const strangerMark = (cx: number, cy: number, r: number) => {
  disc(cx, cy, r, PAL.blue);
  disc(cx, cy, Math.round(r * 0.74), PAL.paper);
  disc(cx, cy, Math.round(r * 0.5), PAL.blue);
  R(c, cx - r * 0.66, cy - r * 0.12, r * 1.32, r * 0.24, PAL.paper);
};
/** THE END OF A RESCUE, said plainly: SAVED! and who will see the postmark, or NOT THIS TIME; then the way on. */
const drawSaveCard = (sv: Rescue) => {
  const t = time - cardAt;
  if (t < 0) return;
  c.globalAlpha = Math.min(0.55, t * 2);
  R(c, 0, 0, VW, VH, '#14101c');
  c.globalAlpha = 1;
  const p = saveCard(sv);
  const y0 = p.y + Math.max(0, 1 - t / 0.22) * 40;
  const mid = VW / 2;
  R(c, CARD.x, y0, CARD.w, p.h, PAL.paper);
  R(c, CARD.x, y0, CARD.w, 4, sv.state === 'saved' ? PAL.blue : PAL.red);
  R(c, CARD.x, y0 + p.h - 4, CARD.w, 4, sv.state === 'saved' ? PAL.blue : PAL.red);
  text7(c, p.title, mid, y0 + 16, sv.state === 'saved' ? PAL.red : PAL.line, width7(p.title, 4) <= CARD.w - 24 ? 4 : 3, 'center');
  let y = y0 + 16 + 34;
  if (p.mark) {
    // the postmark the owner will find on their letter
    const k = Math.min(1, Math.max(0, (t - 0.3) / 0.16));
    if (k > 0) strangerMark(mid, y + 20, Math.round(18 + (1 - k) * 10));
    text7(c, STRANGER_MARK, mid, y + 44, PAL.blue, 2, 'center');
    y += 64;
  }
  p.rows.forEach((row, i) => text7(c, row.text, mid, y + i * 17, row.col, 2, 'center'));
  if (t > 0.45) p.keys.forEach((label, i) => button({ ...saveKey(p, i), y: saveKey(p, i).y - p.y + y0 }, label, i === 0));
};

/** MAPS: every map with its stamp on an aged sheet, each with its own PLAY, the marks earned on it, and the story of the one picked. One tap from the cover or the postcard. */
const drawAlbum = () => {
  if (!album.open) return;
  const AGED = '#e9d9b4';
  c.globalAlpha = 0.6;
  R(c, 0, 0, VW, VH, '#14101c');
  c.globalAlpha = 1;
  R(c, SHEET.x, SHEET.y, SHEET.w, SHEET.h, AGED);
  R(c, SHEET.x, SHEET.y, SHEET.w, 3, '#f6ecd4');
  R(c, SHEET.x, SHEET.y + SHEET.h - 3, SHEET.w, 3, '#c9b78f');
  for (let i = 0; i < 60; i++) R(c, SHEET.x + 4 + hash(i, 21) * (SHEET.w - 8), SHEET.y + 4 + hash(i, 22) * (SHEET.h - 8), 2, 1, 'rgba(120,90,40,0.12)');
  text7(c, 'MAPS', SHEET.x + 12, SHEET.y + 12, PAL.line, 3);
  button(ALBUM_CLOSE, 'CLOSE', false);
  const got = ROTATION.filter((id) => (profile.maps[id]?.postmarks ?? 0) >= 1).length;
  text7(c, `${got} OF ${ROTATION.length} STAMPS`, SHEET.x + 96, SHEET.y + 16, PAL.red, 2);
  // said plainly: which round counts
  text7(c, "TODAY'S MAP: FOR THE BOARD", SHEET.x + 12, SHEET.y + 42, PAL.line, 2);
  // (a player who has saved letters for others reads their count, or their title LETTER GUARDIAN, in turn with it)
  const guard = LOST_ON ? guardianLine(lostSaved) : '';
  if (guard && Math.floor(time / 2.8) % 2 === 0) text7(c, guard, SHEET.x + 12, SHEET.y + 59, lostSaved >= GUARDIAN_AT ? PAL.goldDark : PAL.blue, 2);
  else text7(c, 'THE OTHERS: FOR PRACTICE', SHEET.x + 12, SHEET.y + 59, '#7d6e58', 2);
  /** a mount or strip, picked or not: lighter paper and a red edge when picked */
  const paper = (b: Box, picked: boolean) => {
    R(c, b.x, b.y, b.w, b.h, picked ? '#f6ecd4' : '#dfcda4');
    if (!picked) return;
    R(c, b.x, b.y, b.w, 2.5, PAL.red);
    R(c, b.x, b.y + b.h - 2.5, b.w, 2.5, PAL.red);
    R(c, b.x, b.y, 2.5, b.h, PAL.red);
    R(c, b.x + b.w - 2.5, b.y, 2.5, b.h, PAL.red);
  };
  /** a stamp drawn smaller than its own size, its top left at x, y */
  const smallStamp = (id: WorldId, x: number, y: number, k: number, earned: boolean, bg: string) => {
    c.save();
    c.translate(x, y);
    c.scale(k, k);
    paintStamp(c, id, painterOf(id), 0, 0, earned, bg);
    c.restore();
  };
  ROTATION.forEach((id, i) => {
    const b = mountBox(i);
    const mark = profile.maps[id];
    const earned = (mark?.postmarks ?? 0) >= 1;
    const picked = album.pick === id;
    const bg = picked ? '#f6ecd4' : '#dfcda4';
    const cx = b.x + b.w / 2;
    const day = lastDayOf(id, today.day);
    const now = day === today.day;
    const wait = daysUntil(id, today.day);
    paper(b, picked);
    // the place first, on one row or two
    const name = wrap7(STAMPS[id].place, b.w - 8).slice(0, 2);
    name.forEach((row, k) => text7(c, row, cx, b.y + (name.length > 1 ? 5 + k * 16 : 13), now ? PAL.red : PAL.line, 2, 'center'));
    // its stamp (or the empty mount), and down its right side the three postmarks and the gold seal earned here
    const sx = b.x + 6;
    const sy = b.y + 38;
    smallStamp(id, sx, sy, MOUNT_STAMP, earned, bg);
    const mx = b.x + b.w - 17;
    for (let q = 0; q < 3; q++) postmark(mx, sy + 8 + q * 17, (mark?.postmarks ?? 0) > q, 7);
    disc(mx, sy + 59, 7, mark?.gold ? GOLD : '#d9ccae');
    disc(mx, sy + 59, 3, mark?.gold ? '#fff3c4' : '#dfcda4');
    // DELIVERED BY A STRANGER: the co-operative postmark, on the map where a stranger delivered one of the player's letters
    if (LOST_ON && strangers.some((x) => x.world === id)) strangerMark(sx + 8, sy + 8, 8);
    // when its day is: TODAY, its latest day, or how long until its first
    const when = now ? 'TODAY' : day >= 0 ? `DAY ${day + 1}` : wait === 1 ? 'TOMORROW' : `IN ${wait} DAYS`;
    text7(c, when, cx, b.y + MOUNT_H - 53, now ? PAL.red : '#7d6e58', 2, 'center');
    // every map can be played at once: its day, or (before its day has come) practice on today's letters
    button(mountPlay(i), 'PLAY', now);
  });
  BONUS.forEach((id, i) => {
    // the bonus map: no day of its own (practice only), one strip with its small stamp and its PLAY
    const b = bonusBox(i);
    const picked = album.pick === id;
    const now = lastDayOf(id, today.day) === today.day;
    paper(b, picked);
    smallStamp(id, b.x + 8, b.y + 3, 0.36, (profile.maps[id]?.postmarks ?? 0) >= 1, picked ? '#f6ecd4' : '#dfcda4');
    text7(c, STAMPS[id].place, b.x + 44, b.y + 5, now ? PAL.red : PAL.line, 2);
    text7(c, now ? 'TODAY' : 'BONUS MAP', b.x + 44, b.y + 22, now ? PAL.red : '#7d6e58', 2);
    button(bonusPlay(i, now), now ? 'PLAY TODAY' : 'PLAY', now);
  });
  // the stamp of the map that is picked: its name and age, its story once earned, and one honest line about the place
  const id = album.pick;
  const st = STAMPS[id];
  const earned = (profile.maps[id]?.postmarks ?? 0) >= 1;
  const y = STORY_TOP;
  const most = Math.floor((SHEET.y + SHEET.h - 4 - y) / 17); // the rows of type that fit under the mounts and the bonus strip
  const wearing = canWear();
  const rows: { text: string; col: string }[] = [];
  for (const row of wrap7(`${st.name} · ${WORLDS[id].age}`, SHEET.w - 24)) rows.push({ text: row, col: PAL.red });
  for (const row of wrap7(BONUS.includes(id) ? 'A BONUS MAP: PRACTICE ONLY.' : earned ? st.story : 'DELIVER 4 LETTERS HERE TO EARN ITS STORY.', SHEET.w - 24)) rows.push({ text: row, col: PAL.line });
  // (the flair key takes the foot of the sheet when it is there: then the note about the place gives way, whole)
  if (!wearing) for (const row of wrap7(st.note, SHEET.w - 24)) rows.push({ text: row, col: '#7d6e58' });
  // the co-operative postmarks kept on this map, with the rescuer's name: said in turn with the map's own story
  const kept = LOST_ON ? strangers.filter((x) => x.world === id) : [];
  const turn = Math.floor(time / 3.2) % (kept.length + 1);
  const mark = turn > 0 ? kept[turn - 1] : undefined;
  if (mark) {
    rows.length = 0;
    rows.push({ text: STRANGER_MARK, col: PAL.blue });
    for (const row of wrap7(`${mark.sample ? 'SAMPLE · ' : ''}u/${mark.by} · LETTER ${mark.n + 1} · DAY ${mark.day + 1}`, SHEET.w - 24)) rows.push({ text: row, col: PAL.line });
  }
  // (where the flair key leaves one row, the postmark's rows are read one after the other)
  const fit = Math.max(1, wearing ? most - 2 : most);
  const from = mark && rows.length > fit ? Math.floor(time / 1.6) % (rows.length - fit + 1) : 0;
  // (the map's own note, when it is longer than the rows left under its name and story, is read a page at a time:
  // the name and the story stand still and the note's rows turn under them every 3.5 seconds)
  const head = rows.findIndex((row) => row.col === '#7d6e58');
  if (!mark && head >= 0 && rows.length > fit && fit > head) {
    const note = rows.slice(head);
    const room = fit - head;
    const page = Math.floor(time / 3.5) % Math.ceil(note.length / room);
    rows.splice(head, note.length, ...note.slice(page * room, page * room + room));
  }
  rows.slice(from, from + fit).forEach((row, i) => text7(c, row.text, SHEET.x + 12, y + i * 17, row.col, 2));
  // on Reddit, and only when asked: the best stamp as a flair beside the player's name in the comments
  if (wearing) button(ALBUM_WEAR, wear.state === 'worn' ? `WORN: ${wear.text}` : wear.state === 'asking' ? 'ASKING...' : 'WEAR IT IN THE COMMENTS', wear.state === 'idle');
};

/**
 * The path the last letter really flew, from the ring where it was tapped to where it ended: cream with a dark edge on
 * every map (it must read on the Moon's black sky as on Chang'an's sunset), a green mark where it was delivered, a red
 * cross only where it was lost. It stays, fainter, until the next tap. Hindsight only: it is drawn after the letter
 * has ended, on every letter of the round, and shows nothing about a letter still in the air.
 */
const TRACE_FOR = 0.9;
const CREAM = '#fff3c4';
const drawTrace = () => {
  const tr = trace;
  if (!tr || phase === 'done') return;
  const t = time - tr.t0;
  // (BEAT CITY: the last sleeve's path and its TAP ring lie on the boards, right where the next sleeve must be read,
  // and beside a pad they look like advice for it. They are gone as soon as the next sleeve has left the half-pipe.)
  // (ATLANTIS the same: the old ring sat where the jellyfish carries the next bottle, and the old path bent with water that has since turned.)
  const gone = (world.id === 'beat' || world.id === 'atlantis') && mail ? Math.max(0, 1 - (time - thrownAt) / 0.2) : 1;
  if (gone <= 0) return;
  const a = (t < TRACE_FOR ? 1 : Math.max(0.45, 1 - (t - TRACE_FOR) / 0.5)) * gone;
  const pass = (stroke: string, wide: number) => {
    c.strokeStyle = stroke;
    c.lineWidth = wide;
    c.lineJoin = 'round';
    c.beginPath();
    for (let i = 0; i + 1 < tr.pts.length; i += 2) {
      if (i === 0) c.moveTo(tr.pts[i] ?? 0, tr.pts[i + 1] ?? 0);
      else c.lineTo(tr.pts[i] ?? 0, tr.pts[i + 1] ?? 0);
    }
    c.stroke();
  };
  c.globalAlpha = a * 0.8;
  pass('#14101c', 6);
  c.globalAlpha = a;
  pass(CREAM, 2.5);
  // where the tap was made
  const tx = tr.pts[0] ?? 0;
  const ty = tr.pts[1] ?? 0;
  const grow = Math.min(TRACE_FOR, t) * 5;
  ring(tx, ty, 8 + grow, '#14101c', 4.5);
  ring(tx, ty, 8 + grow, CREAM, 2.5);
  text7Edged(c, 'TAP', Math.max(24, Math.min(VW - 24, tx)), Math.max(60, ty - 30), CREAM, DARK, 2, 'center');
  // and where it ended
  const ex = Math.max(8, Math.min(VW - 8, tr.pts[tr.pts.length - 2] ?? 0));
  const ey = Math.max(62, Math.min(VH - 8, tr.pts[tr.pts.length - 1] ?? 0));
  if (tr.ok) {
    disc(Math.round(ex), Math.round(ey), 6, '#14101c');
    disc(Math.round(ex), Math.round(ey), 4, '#3fbf73');
  } else cross(ex, ey, 5);
  c.globalAlpha = 1;
};

let sightNow: Sight | null = null;
let litNow = -1;
let goldNow = -1; // the pigeonhole the gold lesson is pointing at right now (-1 = it is not showing)
let lightAt = -9; // when the last of the player's own lights came on
/** the scene's community level and lights follow the store only between rounds; after a round the player's own lights come on one at a time */
const stepTown = () => {
  // in play what the levels added stands still (a wheel, dancers): it moves on the cover and on the card only
  if ((town.still === true) !== (phase === 'play')) town = { level: town.level, lights: town.lights, still: phase === 'play' };
  if (phase === 'play') return;
  const wanted = townWanted();
  const off = officeNow();
  const ownToday = !!off && off.own && !off.past && off.world === world.id && playDay === today.day && !trial;
  // WHILE YOU WERE AWAY: the cover of today's map shows a level higher than this player last saw of today: said once
  if (phase === 'attract' && ownToday && !awayAsked && !inFeed()) {
    awayAsked = true;
    const seen = seenLevel(today.day);
    if (seen >= 0 && wanted.level > seen && officeNow()) {
      const row = off ? chronicleRows(off.world, off.o).find((r) => r.level === wanted.level && r.state === 'done') : undefined;
      woke = wokeOf(world.id, wanted.level, seen, row ? fitRow([`WOKEN BY ${whoRow(row)}`, 'WOKEN BY ANOTHER COURIER'], VW - 16) : '', time + 0.7, 'WHILE YOU WERE AWAY');
    }
  }
  // the place holds the level it had until the banner begins: what the level adds comes alight WITH the banner
  const w = woke.from >= 0 && time < woke.t0 ? { level: Math.min(wanted.level, woke.from), lights: wanted.lights } : wanted;
  if (ownToday && w.level !== seenWritten && phase !== 'done') {
    seenWritten = w.level;
    noteSeenLevel(today.day, w.level);
  }
  const rising = phase === 'done' && w.lights > town.lights;
  const lights = rising ? (time - lightAt >= 0.16 ? town.lights + 1 : town.lights) : w.lights;
  if (lights !== town.lights) lightAt = time;
  if (lights !== town.lights || w.level !== town.level) town = { level: w.level, lights, still: false };
};
const draw = () => {
  stepTown();
  const k = skin();
  const sx = shake ? (Math.random() - 0.5) * shake : 0;
  const sy = shake ? (Math.random() - 0.5) * shake : 0;
  c.save();
  c.translate(sx, sy);
  drawBack();
  drawForce();

  // what a tap RIGHT NOW would do (gold, and the pigeonhole it would enter lit), beside where the letter goes untouched (grey, red cross)
  const m = mail;
  // (a RESCUE is never a taught letter: no gold preview, whichever letter of the level it is)
  const taught = n < TAUGHT && !save;
  // STEAM CITY: where the letter ends untouched depends on where the running machine WILL be, so that grey line is a
  // forecast of the machine: it belongs to the lesson (letters 1 and 2) and is not drawn after it
  // BEAT CITY: where the sleeve goes untouched is its script (which bumpers, which board): never forecast, on any letter
  const grey = m && !m.tapped && world.id !== 'beat' && (world.id !== 'steam' || taught) ? foresee(m, false) : null;
  const gold = m ? foresee(m, !m.tapped) : null;
  sightNow = gold;
  const canHelp = !!m && !m.tapped && m.s <= lastSave;
  litNow = gold && gold.end.kind === 'in' ? gold.end.hole : -1;
  // OWNER'S RULE: the gold "a tap now goes here" line, the lit pigeonhole and the gold beat of the ring on the
  // letter are lessons, shown for letters 1 and 2 of a level only. From letter 3 the player reads the place
  // itself; the grey no-tap path, its red cross and every warning of the place stay for all ten.
  // on the Star Ring the lesson is the plain rule (an open hatch ON your line): the gold does not come on for a tap
  // that would only be saved by the rail's grip, so that stays a stroke of luck and is never taught as the way in
  const direct = !!gold && gold.end.kind === 'in' && !(world.id === 'orbit' && gold.end.lucky && !m?.tapped);
  // BEAT CITY has its own lesson (drawFlipLesson): the pad to flip on and the flight from it, until the boards flip
  const flipLesson = world.id === 'beat' && !!m && !m.tapped;
  const showLit = taught && direct ? litNow : -1;
  goldNow = showLit;
  // STEAM CITY, the lesson: the box whose mouth the letter's column reaches next is ringed
  dueNow = world.id === 'steam' && taught && m && !m.tapped ? (snapAhead(m)[0] ?? -1) : -1;
  if (world.id === 'orbit') drawRing(showLit);
  else if (field()) drawField(showLit);
  else drawTower(showLit);
  drawFish();

  if (grey && m) {
    // (Steam City, the lesson: this is the column the letter falls down, in gold)
    dots(grey.pts, world.id === 'steam' ? GOLD : k.path, 3, world.id === 'steam' ? 0.75 : 0.6);
    const gx = Math.max(12, Math.min(VW - 12, grey.x));
    const gy = Math.max(60, Math.min(world.id === 'orbit' ? VH - 20 : floorY() - 2, grey.y));
    if (grey.end.kind === 'miss' && grey.end.where === 'eaten') fishGhost(grey.s);
    cross(gx, gy - 4, 6 + Math.sin(time * 9));
  }
  // AFTER LETTER 2 NOTHING IS FORECAST: once a later letter is tapped only its trail is drawn behind it, and the
  // path it flew is read afterwards (drawTrace). The approach keeps its doubt.
  if (gold && m && taught) {
    const good = direct;
    if (flipLesson) {
      drawFlipLesson(m);
    } else if (good) {
      dots(gold.pts, '#14101c', 5, 0.55);
      dots(gold.pts, GOLD, 3.5, 1);
      if (world.id === 'orbit') {
        // the ring turns while the capsule falls in: this is where the lit hatch will be when it arrives
        ring(gold.x, gold.y, 7 + Math.sin(time * 16) * 1.5, '#ffffff', 2);
        ring(gold.x, gold.y, 3, GOLD, 2);
      }
      if (gold.end.kind === 'in' && world.id === 'steam') drawSnapLesson(m, gold.end.hole);
      else if (gold.end.kind === 'in' && world.id !== 'beat') drawLead(m, gold.end.hole, gold);
    } else if (m.tapped) dots(gold.pts, '#ffffff', 3, 0.5);
    else if (canHelp) dots(gold.pts, GOLD, 2, 0.35);
    if (!good && (m.tapped || canHelp) && gold.end.kind === 'miss' && gold.end.where === 'shut') {
      cross(Math.min(VW - 12, gold.x) - 4, gold.y, 4);
    }
    if (!good && (m.tapped || canHelp) && gold.end.kind === 'miss' && gold.end.where === 'eaten') {
      // a tap now feeds the fish: here is where he will be when the bubble reaches his line
      fishGhost(gold.s);
      cross(gold.x, gold.y, 5);
    }
  }
  if (save && phase === 'play' && save.o.tap >= 0) {
    // THE OWNER'S FAILED PATH, in grey: where their letter went from their tap (a failure, so it gives nothing away)
    const sv = save;
    dots(sv.ghost, '#14101c', 4.5, 0.4);
    dots(sv.ghost, '#c3c7d0', 2.5, 0.85);
    if (sv.ghostTap) {
      ring(sv.ghostTap.x, sv.ghostTap.y, 8, '#14101c', 4);
      ring(sv.ghostTap.x, sv.ghostTap.y, 8, '#c3c7d0', 2);
      text7Edged(c, 'THEIR TAP', Math.max(44, Math.min(VW - 44, sv.ghostTap.x)), Math.min(floorY() - 18, sv.ghostTap.y + 14), '#c3c7d0', DARK, 2, 'center');
    }
    const ex = Math.max(8, Math.min(VW - 8, sv.ghostEnd.x));
    const ey = Math.max(62, Math.min(floorY() - 4, sv.ghostEnd.y));
    disc(Math.round(ex), Math.round(ey), 6, '#14101c');
    disc(Math.round(ex), Math.round(ey), 4, '#c3c7d0');
  }
  drawTrace();
  for (let i = 0; i < trail.length; i += 2) {
    const q = trail[i];
    if (q) R(c, q.x - 1, q.y - 1, 2, 2, q.tapped ? '#ffffff' : 'rgba(255,246,220,0.55)');
  }
  if (world.id === 'steam') drawTrain();
  if (world.id === 'beat') drawSkate();
  if (world.id === 'atlantis') {
    drawBell();
    // the jellyfish, having let go, drifts up and away from where it was tapped
    const left = time - tapClock;
    if (m?.tapped && left < 0.9) paintJellyfish(c, tapAt.x + left * 8, tapAt.y - 13 - left * 22, 1 - left / 0.9, time, false);
  }
  drawCourier();
  drawGag();
  if (m && world.id === 'orbit' && !m.tapped) {
    // the capsule's line to the hub, and the mark where it meets the rail: the magnet will swing it round WITH the
    // ring, so what stands on this mark when the magnet comes on is what it lands on. Part of the place, on all ten
    // letters; it never changes with whether a tap would deliver.
    const a = Math.atan2(m.y - RING.y, m.x - RING.x);
    const d = Math.hypot(m.x - RING.x, m.y - RING.y);
    if (d > RING.r + 10) {
      c.strokeStyle = 'rgba(150,232,255,0.42)';
      c.lineWidth = 1;
      c.setLineDash([2, 4]);
      c.beginPath();
      c.moveTo(RING.x + Math.cos(a) * (RING.r + 9), RING.y + Math.sin(a) * (RING.r + 9));
      c.lineTo(m.x - Math.cos(a) * 9, m.y - Math.sin(a) * 9);
      c.stroke();
      c.setLineDash([]);
      const px = RING.x + Math.cos(a) * RING.r;
      const py = RING.y + Math.sin(a) * RING.r;
      c.strokeStyle = '#14101c';
      c.lineWidth = 4.5;
      c.beginPath();
      c.moveTo(px - Math.cos(a) * 8, py - Math.sin(a) * 8);
      c.lineTo(px + Math.cos(a) * 9, py + Math.sin(a) * 9);
      c.stroke();
      c.strokeStyle = '#eaf8ff';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(px - Math.cos(a) * 7, py - Math.sin(a) * 7);
      c.lineTo(px + Math.cos(a) * 8, py + Math.sin(a) * 8);
      c.stroke();
    }
  }
  const letterNow = () => {
    if (!m) return;
    drawMail(m);
    if (!m.tapped) {
      // the ring on the letter: gold and beating while a tap now delivers, white while it would not yet, grey once nothing can help
      const good = showLit >= 0;
      const r = good ? 13 + Math.sin(time * 16) * 3 : 12;
      ring(m.x, m.y, r, good ? GOLD : canHelp ? 'rgba(255,255,255,0.9)' : 'rgba(150,150,150,0.6)', good ? 3 : canHelp ? 2 : 1);
    }
  };
  letterNow();
  for (const b of bits) {
    c.globalAlpha = Math.max(0, b.life / b.max);
    R(c, b.x - b.size / 2, b.y - b.size / 2, b.size, b.size, b.col);
  }
  c.globalAlpha = 1;
  // dark things in the bottom corners stand in front of the flight
  if (world.id === 'orbit') starScene.front(c, time);
  else if (world.id === 'atlantis') atlantisScene.front(c, time);
  else if (world.id === 'steam') steamScene.front(c, time);
  else art()?.front(c, time);
  if (time - word.t0 < word.life) {
    const kk = (time - word.t0) / word.life;
    const s = (word.big ? 3 : 2) + (word.pop && time - word.t0 < 0.11 ? 1 : 0);
    c.globalAlpha = 1 - Math.max(0, kk - 0.6) / 0.4;
    text7Edged(c, word.text, word.x, word.y - kk * word.rise, word.col, DARK, s, 'center');
    if (word.sub) text7Edged(c, word.sub, word.x, word.y - kk * word.rise + s * 7 + 6, '#ffffff', DARK, 2, 'center');
    c.globalAlpha = 1;
  }
  c.restore();
  if (flash > 0) {
    c.globalAlpha = flash;
    R(c, 0, 0, VW, VH, '#fff6d8');
    c.globalAlpha = 1;
  }
  if (phase === 'play' && ix === LETTERS - 1 && !save) {
    // THE LAST LETTER: the whole picture is framed in beating gold while it is in the hand and in the air
    const beat = 0.55 + 0.45 * Math.sin(time * 9);
    c.globalAlpha = 0.35 + 0.5 * beat;
    R(c, 0, 54, VW, 4, GOLD);
    R(c, 0, VH - 4, VW, 4, GOLD);
    R(c, 0, 54, 4, VH - 54, GOLD);
    R(c, VW - 4, 54, 4, VH - 54, GOLD);
    c.globalAlpha = 1;
  }
  // the big word of a round: the tower is full, and reopens
  const bt = time - banner.t0;
  if (bt >= 0 && bt < 1.5 && banner.text && !(phase === 'done' && time >= cardAt)) {
    const pop = bt < 0.1 ? 5 : 4;
    c.globalAlpha = 1 - Math.max(0, bt - 1.15) / 0.35;
    // at the foot of the screen, clear of the courier on every map: his dance is never behind it
    const by = 546;
    R(c, 0, by, VW, 58, 'rgba(20,16,28,0.78)');
    R(c, 0, by, VW, 3, GOLD);
    R(c, 0, by + 55, VW, 3, GOLD);
    if (banner.text === 'ARCHIVE UNLOCKED') {
      // the summit's own words: too long for one row with the points beside them
      text7Edged(c, banner.text, VW / 2, by + 6 - (pop - 4) * 2, Math.floor(bt * 10) % 2 ? '#ffffff' : '#9fe8ff', DARK, 3, 'center');
      text7(c, `${banner.sub} · EVERY LIGHT ON`, VW / 2, by + 36, GOLD, 2, 'center');
    } else if (banner.text === 'LOCKED' || (save && banner.sub)) {
      text7(c, banner.text, VW / 2, by + 7, '#ffffff', 3, 'center');
      text7(c, banner.sub, VW / 2, by + 35, GOLD, 2, 'center');
    } else if (!banner.sub) {
      text7Edged(c, banner.text, VW / 2, by + 12 - (pop - 4) * 3, Math.floor(bt * 10) % 2 ? '#ffffff' : GOLD, DARK, pop > 4 ? 4 : 3, 'center');
    } else {
      text7Edged(c, banner.text, VW / 2 - 34, by + 12 - (pop - 4) * 3, GOLD, DARK, pop > 4 ? 4 : 3, 'center');
      text7Edged(c, banner.sub, VW - 14, by + 12, '#ffffff', DARK, 3, 'right');
    }
    c.globalAlpha = 1;
  }

  // THE WAKING, ANNOUNCED: the banner across the middle, and a sparkle on each new thing of the level (in the clear: on the cover, or between the last letter and the card)
  const wu = time - woke.t0;
  if (woke.head && !save && !woke.overCard && wu >= 0 && (phase === 'attract' || (phase === 'done' && time < cardAt))) {
    paintWakeSparkles(c, (WAKES[world.id]?.zones ?? []).filter((z) => z.from > Math.max(0, woke.from) && z.from <= woke.level), wu);
    paintWakeBanner(c, WAKE_Y, wu, woke.head, woke.name, woke.who);
  }

  // the slip: the place, ONE score, ten letters as ten pips, and the run going
  R(c, 6, 6, VW - 12, 46, PAL.paper);
  R(c, 6, 6, 3, 46, PAL.red);
  // the place's own notice (the hatches narrow, the rings open wide) is said here, on the slip, off the play field
  const nt = time - notice.t0;
  const noticing = nt >= 0 && nt < 1.6 && notice.text !== '' && phase === 'play';
  // (Atlantis: while a letter's loss is being put down to the rip, the slip names the water it was lost in)
  const ran = world.id === 'atlantis' && phase === 'play' && ripLost.run !== 0 && time < ripLost.until;
  text7(c, ran ? (ripLost.run > 0 ? 'THE RIP RAN RIGHT' : 'THE RIP RAN LEFT') : noticing ? notice.text : world.name, 14, 11, ran ? PAL.red : noticing ? (nt < 0.6 && Math.floor(nt * 10) % 2 ? PAL.redLight : PAL.red) : PAL.line, 2);
  // on the cover the slip says which day this is; in play it carries the one score
  const warm = firstDay >= 0 && playDay === firstDay;
  if (save) text7(c, 'RESCUE', VW - 12, 11, PAL.red, 2, 'right');
  else if (phase === 'attract') text7(c, trial ? practiceWords(trial).cover : warm ? 'FIRST DELIVERY' : playDay === today.day ? `TODAY · DAY ${playDay + 1}` : `DAY ${playDay + 1}`, VW - 12, 11, PAL.red, 2, 'right');
  else text7(c, String(score.points), VW - 12, 11, PAL.line, 2, 'right');
  // the second row of the cover's slip: an earlier day says that it is from the archive, and a return to a place
  // says how the last visit went; a first look gets the ten pips
  const notes: string[] = [];
  if (phase === 'attract' && !warm && playDay !== today.day) notes.push('FROM THE ARCHIVE');
  if (phase === 'attract' && trial) notes.push('PRACTICE ONLY');
  if (phase === 'attract' && lastSeen) notes.push(`${lastSeen.day < 0 ? 'BEST' : 'LAST TIME'} ${lastSeen.delivered} IN`);
  // a rescue: which letter it is and the tries left, in place of the ten pips
  const slipNote = save ? `LETTER ${save.o.n + 1} · ${save.state === 'asking' ? 'CHECKING' : save.state === 'fly' ? tries(save.left).replace(' LEFT', '') : save.state === 'saved' ? 'SAVED' : 'NOT SAVED'}` : (notes[Math.floor(time / 2.4) % Math.max(1, notes.length)] ?? '');
  if (slipNote) text7(c, slipNote, 14, 32, '#7d6e58', 2);
  for (let i = 0; i < LETTERS && !slipNote; i++) {
    const x = 14 + i * 19;
    const mk = marks[i];
    const now = i === ix && phase !== 'done';
    R(c, x, 31, 15, 15, mk === 'in' ? '#2f8f5a' : mk === 'miss' ? PAL.red : now ? GOLD : '#cdbf9f');
    if (!mk) R(c, x + 1.5, 32.5, 12, 12, now ? '#fff3c4' : PAL.paper);
    else if (mk === 'in') { R(c, x + 3, 38, 3, 3, '#ffffff'); R(c, x + 6, 40, 2, 3, '#ffffff'); R(c, x + 8, 35, 3, 7, '#ffffff'); }
    else { R(c, x + 4, 37, 7, 3, '#ffffff'); }
  }
  if (combo >= 2 && phase !== 'done') text7(c, `×${combo}`, VW - 12, 32, PAL.red, 2, 'right');
  // STEAM CITY: the locomotive stands high, so a letter flung from it rises behind the slip just before it drops
  // on the upper belt's box: there the letter and its ring are painted again, over the slip, and are never lost
  if (m && world.id === 'steam' && m.y < SLIP_SHADOW) letterNow();
  // one short line under the slip: what the Star Ring has just archived; and, when they do, that the hatches narrow
  const ct = time - caption.t0;
  if (ct >= 0 && ct < 1.7 && caption.text && phase !== 'done') {
    c.globalAlpha = Math.min(1, ct / 0.12) * (1 - Math.max(0, ct - 1.3) / 0.4);
    text7Edged(c, caption.head, VW / 2, 60, '#9fe8ff', DARK, 2, 'center');
    text7Edged(c, caption.text, VW / 2, 78, '#ffffff', DARK, 2, 'center');
    c.globalAlpha = 1;
  }

  const off = officeNow();
  if (phase === 'attract' && inFeed()) {
    // THE FEED CARD: today's place is already moving above; here its day and name, the post office as it stands, and the one thing to do
    R(c, 0, GROUND + 2, VW, VH - GROUND - 2, 'rgba(20,16,28,0.9)');
    // (THE EVERGREEN POST says what it is: whatever day it is opened on, it plays that day's letter)
    if (!off) text7(c, today.evergreen && Math.floor(time / 2.6) % 2 === 0 ? "ALWAYS TODAY'S LETTER" : `DAY ${playDay + 1} · ${world.name}`, VW / 2, GROUND + 7, GOLD, 2, 'center');
    const beat = Math.floor(time * 3) % 2;
    if (off) {
      // THE LIVING POSTCARD on the feed card: the same plate as on the cover, full, and the one thing to do under it
      const p = plateNow(off, false);
      const words = today.evergreen && Math.floor(time / 2.6) % 2 === 0 ? { ...p.words, sentence: "ALWAYS TODAY'S LETTER" } : p.words;
      paintPlate(c, { x: 6, y: GROUND + 4, w: VW - 12 }, words, off.o, time, { compact: false, bare: p.bare });
      const b = { x: 20 - beat * 2, y: GROUND + 88 - beat, w: 320 + beat * 4, h: 30 + beat * 2 };
      R(c, b.x, b.y, b.w, b.h, PAL.red);
      R(c, b.x, b.y, b.w, 3, PAL.redLight);
      R(c, b.x, b.y + b.h - 3, b.w, 3, PAL.redDark);
      text7(c, 'TAP TO PLAY', VW / 2, GROUND + 93, '#fff3c4', 3, 'center');
    } else {
      text7(c, 'TEN LETTERS · ONE TAP EACH', VW / 2, GROUND + 31, '#ffffff', 2, 'center');
      const b = { x: 50 - beat * 2, y: GROUND + 56 - beat, w: 260 + beat * 4, h: 46 + beat * 2 };
      R(c, b.x, b.y, b.w, b.h, PAL.red);
      R(c, b.x, b.y, b.w, 3, PAL.redLight);
      R(c, b.x, b.y + b.h - 3, b.w, 3, PAL.redDark);
      text7(c, 'TAP TO PLAY', VW / 2, GROUND + 69, '#fff3c4', 3, 'center');
    }
  } else if (phase === 'attract') {
    // (Beat City: the two boards at the foot ARE the game, so the band covers only the drain under them, and the words stand at the head of the table)
    // (Steam City: the pit's box and the two lamps stand below the ground line, so the band covers only the keys (and
    // the post office's bar, when there is one), and each row of words has a plate of its own, no wider than the row)
    // (with the Living Postcard's plate: on Beat City the words stand under it, on Steam City over it, above the
    // cobbles and under the pit's grate; on both the third row, the lead, gives way: the letter's ring says it)
    // (the Star Ring with the plate at its foot: the words stand over the plate as on Steam City)
    const foot = !!off && PLATE_FOOT.includes(world.id);
    const plated = world.id === 'steam' || world.id === 'beat' || foot;
    const bandTop = world.id === 'beat' ? 600 : plated ? 598 : GROUND + 2;
    const wordsTop = world.id === 'beat' ? (off ? plateLook('beat').box.y + PLATE_COMPACT + 3 : TABLE.y0 + 6) : foot ? 506 : plated ? GROUND + 1 : GROUND + 7;
    const leadShown = !(plated && off);
    R(c, 0, bandTop, VW, VH - bandTop, 'rgba(20,16,28,0.86)');
    const slipNow = coverSlip();
    const stripNow = coverStrip();
    if (slipNow) {
      // THE OWNER'S SLIP: somebody delivered one of their lost letters. In the band under the ground, off the play field.
      const b = slipNow.box;
      R(c, b.x, b.y, b.w, b.h, PAL.paper);
      R(c, b.x, b.y, b.w, 3, PAL.blue);
      R(c, b.x, b.y + b.h - 3, b.w, 3, PAL.blue);
      text7(c, STRANGER_MARK, b.x + 10, b.y + 9, PAL.blue, 2);
      text7(c, slipNow.rows[0], b.x + 10, b.y + 30, PAL.line, 2);
      text7(c, slipNow.rows[1], b.x + 10, b.y + 49, PAL.red, 2);
      if (slipNow.more > 0) text7(c, `+${slipNow.more} MORE`, b.x + b.w - 10, b.y + 9, '#7d6e58', 2, 'right');
      button(slipNow.ok, slipNow.thanks, true);
      if (!newsTold) {
        // shown once: it stays in the album, and is not announced again on the next visit
        newsTold = true;
        void store.sawStrangers?.();
      }
    } else if (stripNow) {
      // ONE LOST LETTER OF SOMEBODY ELSE'S: who lost which letter where, one key to save it and one to decline
      const b = stripNow.box;
      R(c, b.x, b.y, b.w, b.h, PAL.paper);
      R(c, b.x, b.y, 3, b.h, PAL.blue);
      stripNow.rows.forEach((row, i) => text7(c, row, b.x + 10, b.y + 5 + i * 16, PAL.line, 2));
      button(stripNow.yes, 'SAVE IT', true);
      button(stripNow.no, 'NOT NOW', false);
    } else {
      const lead = canHelp ? (showLit >= 0 ? 'TAP NOW!' : 'WAIT FOR GOLD') : 'TOO LATE';
      // (Beat City with the plate: the skater swings up close under the first row, so the second stands at the foot, where the ticker was)
      const beatFoot = world.id === 'beat' && !!off;
      const rows: { text: string; y: number; col: string }[] = [
        { text: world.how, y: wordsTop, col: GOLD },
        { text: world.force, y: beatFoot ? GROUND + 62 : wordsTop + 17, col: '#ffffff' },
        ...(leadShown ? [{ text: lead, y: wordsTop + 34, col: showLit >= 0 && canHelp ? (Math.floor(time * 8) % 2 ? '#ffffff' : GOLD) : '#b8b0c0' }] : []),
      ];
      if (plated) {
        for (const row of rows) {
          const w = Math.min(VW - 44, width7(row.text, 2) + 14);
          R(c, (VW - w) / 2, row.y - 3, w, 17, 'rgba(20,16,28,0.86)');
        }
      }
      for (const row of rows) text7(c, row.text, VW / 2, row.y, row.col, 2, 'center');
      // (Beat City: the words stand on the wall at the head of the table; a sleeve flipped that high is painted over them, never under)
      if (m && world.id === 'beat' && m.y < wordsTop + 58) letterNow();
      // THE TICKER: who is here and what they did, one row at a time (the flock in words, the chronicle, yesterday)
      if (off && !foot && !beatFoot) text7(c, tickerNow(off), VW / 2, GROUND + 62, '#ffe9a8', 2, 'center');
    }
    // THE LIVING POSTCARD, named, under the slip: the day's flock and the meter in five cells
    // where the plate stands at the foot (Steam City, the Star Ring, the Lagoon) it shares its place with the stranger's slip and the
    // lost letter's offer: those have keys to press, so the plate waits until they are gone
    if (off && !(PLATE_FOOT.includes(world.id) && (coverSlip() || coverStrip()))) drawPlate(off);
    // MAPS, large, one tap away; beside it the streak and what comes next, or (on an earlier day) the way to today's map
    button(COVER_MAPS, 'MAPS', false, 3);
    if (archived()) button(COVER_TODAY, `TODAY: ${short(WORLDS[today.world].name)}`, true);
    else {
      // a first visit starts on the gentlest place: what comes next for it is today's map (from the card, or MAPS)
      text7(c, warming() ? 'WARM-UP ROUND' : streakLine(), VW - 10, 605, profile.streak > 0 || warming() ? GOLD : '#b8b0c0', 2, 'right');
      text7(c, `${warming() ? 'TODAY' : 'TOMORROW'}: ${short(WORLDS[warming() ? today.world : today.nextWorld].name)}`, VW - 10, 622, '#ffffff', 2, 'right');
    }
  } else if (phase === 'play' && m && !m.tapped && taught && canHelp && world.id !== 'beat') {
    // said only while a tap can still help, and never on top of the letter (Beat City says it at the pad itself: drawFlipLesson)
    const good = showLit >= 0;
    text7Edged(c, good ? 'TAP!' : 'WAIT', VW / 2, GROUND + 30, good ? GOLD : '#d8d0e0', DARK, good ? 4 : 3, 'center');
  }
  if (save && phase === 'play' && !(bt >= 0 && bt < 1.5 && banner.text)) {
    // A RESCUE, said under the ground (off the play field): whose letter this is, and what the grey line is
    const rows = [...wrap7(`${save.o.sample ? 'SAMPLE: ' : ''}SAVE u/${save.o.who}'S LETTER`, VW - 20).slice(0, 2), save.o.tap >= 0 ? 'GREY: WHERE THEIR TAP SENT IT' : 'THEY NEVER TAPPED IT · ONE TAP'];
    const top = VH - 6 - rows.length * 17;
    R(c, 0, top - 5, VW, VH - top + 5, 'rgba(20,16,28,0.86)');
    R(c, 0, top - 5, VW, 2, PAL.blue);
    rows.forEach((row, i) => text7(c, row, VW / 2, top + i * 17, i === rows.length - 1 ? '#c3c7d0' : '#ffffff', 2, 'center'));
  }
  if (phase === 'done') {
    if (save) drawSaveCard(save);
    else drawCard();
    // the store answered after the card was up: the banner plays over the card's picture
    if (!save && woke.head && woke.overCard && time >= cardAt) {
      const p = cardPlan();
      paintWakeBanner(c, p.y + p.address + 52, time - woke.t0, woke.head, woke.name, woke.who);
    }
  }
  drawAlbum();
};

/* the page fits the window: the 360 x 640 stage is scaled to fit both ways and centred; no scroll, nothing cut off, at any size */
/** the sound key, on the slip beside the ten pips (in stage units) */
const MUTE: Box = { x: 254, y: 6, w: 44, h: 43 };
let sides = false; // the window is wider (or taller) than the stage: there is something beside it to fill
const fit = () => {
  // a test build may carry a row of map buttons above the stage: whatever stands above is measured, not guessed
  const row = document.getElementById('r-maps');
  const above = row ? row.getBoundingClientRect().height + 4 : 0;
  const w = document.documentElement.clientWidth || window.innerWidth;
  const h = (document.documentElement.clientHeight || window.innerHeight) - above;
  const k = Math.max(0.2, Math.min(w / VW, h / VH));
  canvas.style.width = `${Math.floor(VW * k)}px`;
  canvas.style.height = `${Math.floor(VH * k)}px`;
  const r = canvas.getBoundingClientRect();
  const o = canvas.parentElement?.getBoundingClientRect();
  const left = r.left - (o?.left ?? 0);
  const top = r.top - (o?.top ?? 0);
  const u = r.width / VW;
  const key = document.getElementById('r-mute');
  if (key) {
    key.style.left = `${left + MUTE.x * u}px`;
    key.style.top = `${top + MUTE.y * u}px`;
    key.style.width = `${MUTE.w * u}px`;
    key.style.height = `${MUTE.h * u}px`;
  }
  // the sheets of paper lie on the stage, wherever it stands
  if (sheetRoot) {
    // as wide as the stage, and wider where the window has room at its sides (a Reddit post on a desk), so a long
    // user name is not cut; as tall as what is on it and no taller than the stage; in the middle of the stage
    const sw = Math.min(w - 8, Math.max(r.width - 8, 352, Math.min(w - 8, 460)));
    sheetRoot.style.transform = 'translateY(-50%)';
    sheetRoot.style.left = `${left + (r.width - sw) / 2}px`;
    sheetRoot.style.width = `${sw}px`;
    sheetRoot.style.top = `${top + r.height / 2}px`;
    sheetRoot.style.bottom = 'auto';
    sheetRoot.style.height = 'auto';
    sheetRoot.style.maxHeight = `${r.height - 8}px`;
  }
  // what the stage leaves of the window (the sides of a wide post) is filled with the place itself, out of focus:
  // on the feed card and all through play
  sides = w - r.width > 12 || h - r.height > 12;
  const behind = document.getElementById('r-back');
  if (behind) behind.style.display = sides ? 'block' : 'none';
};
window.addEventListener('resize', fit);
fit();

// what the stage leaves at its sides is filled with the place itself, small and out of focus (see fit)
const backEl = document.getElementById('r-back');
const back = backEl instanceof HTMLCanvasElement ? backEl.getContext('2d') : null;
let frames = 0;
// the sound key lies on the slip: when a card or the album darkens the slip, the key goes dim with it
const muteKey = document.getElementById('r-mute');
let keyDim = false;
let last = performance.now();
/** how long the last frames took to draw, in ms (for the test hook: the levels must not slow a frame) */
const drawMs: number[] = Array.from({ length: 120 }, () => 0);
let drawn = 0;
const frame = (now: number) => {
  advance(Math.max(0, Math.min(0.05, (now - last) / 1000)));
  last = now;
  const t0 = performance.now();
  draw();
  drawMs[drawn++ % drawMs.length] = performance.now() - t0;
  if (back && sides && frames++ % 6 === 0) back.drawImage(canvas, 0, 0, back.canvas.width, back.canvas.height);
  const dim = album.open || (phase === 'done' && time >= cardAt);
  if (dim !== keyDim) {
    keyDim = dim;
    muteKey?.classList.toggle('dim', dim);
  }
  requestAnimationFrame(frame);
};
/**
 * Where a visit opens. An OLDER DAILY POST opens on its own day's map (its title names that place), and its slip says
 * it is from the archive. Otherwise somebody who has never finished a round starts on Chang'an, the gentlest map,
 * whatever the date (its latest day, so the round is an archive round: not on today's board, not in the streak), and
 * the card then leads on to today's map. Everybody else opens on today's map. The feed card always shows the post's
 * own place: the warm-up belongs to the opened post.
 */
const openVisit = (feed: boolean) => {
  save = null;
  freshVisit = Object.keys(profile.maps).length === 0 && Object.keys(profile.days).length === 0;
  const old = today.postDay;
  firstDay = old === undefined && freshVisit && !feed ? lastDayOf('earth', today.day) : -1;
  fit();
  begin(old ?? (firstDay >= 0 ? firstDay : today.day), true);
};
// the day comes from the store (the calendar here, the post on Reddit); then the cover is already the game, moving
void Promise.all([store.today(), store.profile()]).then(([td, pf]) => {
  today = td;
  profile = pf;
  officeToday = td.office ?? null;
  officePost = td.postOffice ?? null;
  takeLost(td.lost);
  if (inFeed()) canvas.setAttribute('aria-label', 'Pigeon Post: tap to play');
  openVisit(inFeed());
  last = performance.now();
  requestAnimationFrame(frame);
});

// The small card of a post can turn into the game itself, when Reddit does not open the post full size
// (src/client/pigeon.ts sends this). The card showed the post's place; a first visit still starts on Chang'an.
window.addEventListener('pigeon:play-here', () => openVisit(false));

Object.assign(window, {
  __rescue: {
    state: () => ({
      wake: woke.head ? { head: woke.head, name: woke.name, who: woke.who, u: +(time - woke.t0).toFixed(2), overCard: woke.overCard, level: woke.level } : null, town: town.level,
      world: world.id, phase, n: ix, slot: n, combo, points: score.points, flying: !!mail, tapped: !!mail?.tapped, s: mail ? mail.s : -1, t: mail ? +(mail.s * STEP).toFixed(3) : -1,
      open: open.map((o) => (o ? 1 : 0)).join(''), doors: doorShut.map((o) => (o ? 0 : 1)).join(''), marks: marks.join(','), score, judged, agree,
      lit: litNow, gold: goldNow, canHelp: !!mail && !mail.tapped && mail.s <= lastSave, lastSave, rate, card: phase === 'done' && time >= cardAt + 0.45, newBest, word: time - word.t0 < word.life ? word.text : '', banner: time - banner.t0 < 1.5 && time >= banner.t0 ? banner.text : '',
      sight: sightNow ? sightNow.end : null, day: playDay, today: today.day, seed, next: today.nextWorld, profile, sheet, album: album.open ? album.pick : '', marks10: replayed ? replayed.marks.join(',') : '', savedWhy, gust: gustAt(n, mail ? mail.s : 0), tide: tideAt(n, mail ? mail.s : 0), moray: morayAt(n, mail ? mail.s : 0).at, magnet: magnetAt(n, mail ? mail.s : 0, open), time,
      first: firstDay >= 0 && playDay === firstDay, warming: warming(), warmedUp: warmedUp(), warmDone, feed: inFeed(), standalone: STANDALONE, storeKind: store.kind, acts: cardActs(), labels: cardActs().map((a, i) => actLabel(a, i === 0)), grip: mail ? mail.grip : 0, iris: irisShown, half: ringHalf(n), caption: time - caption.t0 < 1.7 ? caption.text : '', notice: time < ripLost.until && ripLost.run !== 0 ? (ripLost.run > 0 ? 'THE RIP RAN RIGHT' : 'THE RIP RAN LEFT') : time >= notice.t0 && time - notice.t0 < 1.5 ? notice.text : '', sub: time - word.t0 < word.life ? word.sub : '',
      taps: taps.slice(), tense, slowLeft, slowUsed, endStep, trace: trace ? { ok: trace.ok, age: time - trace.t0, points: trace.pts.length / 2 } : null, why, gapLeft, gapFull, cardAt, doneAt, stage: stageOf(Math.min(n, LETTERS - 1)), mouths: mouthShown.map((m) => +(m[1] - m[0]).toFixed(1)), openFlash: time - openFlash < 0.55,
      beat: world.id === 'beat' && mail ? beatState(mail) : null,
      snap: world.id === 'steam' ? { ...machineShown(), due: dueNow, ahead: mail && !mail.tapped ? snapAhead(mail) : [], passed: passAt.map((t) => +(time - t).toFixed(2)) } : null,
      trial: trial ?? '', mouths5: mouthsNow().map((q) => ({ x: +q.x.toFixed(1), y: q.y, live: q.live, gape: q.gape })),
      ring: ringShown, x: mail ? mail.x : -1, y: mail ? mail.y : -1, lit5: doorShut.map((d) => (d ? 1 : 0)).join(''), fullFor: time - fullAt,
      fish: world.id === 'sea' ? fishAt(n, mail ? mail.s : 0) : null, fishShown, ate: time - ateAt < 0.9, shutter: world.id === 'earth' ? shutterAt(n, mail ? mail.s : 0, open) : null, mag: mail ? mail.mag : -1,
    }),
    tapNow: doTap,
    /** the Lost Letter Office, for the checks */
    lost: () => ({
      on: LOST_ON, offer: lostOffer, saved: lostSaved, strangers, news, declined: [...declined],
      strip: coverStrip(), slip: coverSlip(), cardOffer: cardOffer(), cardKeys: phase === 'done' && !save ? offerKeys() : null, cardRows: phase === 'done' && !save ? (cardPlan().offer?.rows ?? []) : [],
      save: save ? { id: save.o.id, who: save.o.who, n: save.o.n, left: save.left, state: save.state, tries: save.tries, ghost: save.ghost.length / 2, ghostTap: save.ghostTap, ownerTap: save.o.tap, next: save.next ? save.next.id : '' } : null,
      card: save && phase === 'done' ? saveCardNow(save) : null,
      guard: guardianLine(lostSaved),
    }),
    startSave: () => (lostOffer ? startSave(lostOffer) : undefined),
    /** a test aid: the latest day of map i, or its next day if its turn has not come yet */
    world: (i: number) => openMap(ALL_MAPS[i] ?? 'earth'),
    day: (d: number) => begin(d, true),
    unlockAll: () => undefined,
    rounds: () => rounds,
    board: () => openBoard(),
    share: () => openShare('show'),
    album: () => openAlbum(world.id),
    comment: commentNow,
    boardRows: async () => (await store.board(playDay)).map((e) => ({ who: e.who, sample: e.sample, mine: e.mine, points: e.t.score.points, perfect: e.t.score.perfect, tapSum: e.t.tapSum, marks: e.t.marks.join(','), says: e.round.says, legal: e.t.legal })),
    // (for the screenshots: plays the waking's banner now, over the card as when the server answers late)
    drawMs: () => drawMs.slice(),
    wakeNow: (level: number, overCard: boolean) => {
      woke = { ...wokeOf(world.id, level, -1, 'WOKEN BY YOU', time), overCard };
    },
    boxes: () => ({ acts: cardActs().map((_, i) => actBox(i)), coverAlbum: COVER_MAPS, coverMaps: COVER_MAPS, coverToday: COVER_TODAY, coverPlate: coverPlate(), coverSample: coverSample(), mute: MUTE, albumClose: ALBUM_CLOSE, albumWear: ALBUM_WEAR, mounts: ROTATION.map((_, i) => mountBox(i)), plays: ROTATION.map((_, i) => mountPlay(i)), bonus: BONUS.map((_, i) => bonusBox(i)), bonusPlays: BONUS.map((id, i) => bonusPlay(i, lastDayOf(id, today.day) === today.day)), card: cardBox() }),
    /** for the checks: what the page is saying right now (the canvas cannot be read as text) */
    says: () => {
      const off = officeNow();
      const p = phase === 'done' ? cardPlan() : null;
      return {
        office: off ? { ...officeRows(off.world, off.o), own: off.own, real: off.o.real, couriers: off.o.couriers, letters: off.o.letters, stage: off.o.stage, ladder: off.o.ladder, flock: off.o.flock } : null,
        after: officeAfter ? { ...officeRows(officeAfter.world, officeAfter.o, officeAfter.o.gained, officeAfter.o.crossed), gained: officeAfter.o.gained, crossedLevels: officeAfter.o.crossed, stage: officeAfter.o.stage } : null,
        // THE LIVING POSTCARD: what the meter and the ticker turn through, the chronicle, the flock in words, and what the scene is handed
        postcard: off ? { meter: meterRows(off).filter((x) => x), ticker: tickerRows(off), chronicle: chronicleRows(off.world, off.o), flock: flockLines(off.o), goal: goalOf(off.world).title, goals: [1, 2, 3, 4, 5].map((k) => levelGoal(k, off.o.ladder)) } : null,
        town, sample: sampleDay(), sampleLevel: store.sampleLevel ? store.sampleLevel() : -1, evergreen: today.evergreen === true,
        title: p ? p.title.join(' ') : '', joke: p ? p.joke.join(' ') : '', goal: phase === 'done' ? goalLine(score) : '', story: p ? p.story : [], cardH: p ? p.h : 0, cardY: p ? p.y : 0,
        lastSeen, firstEver, freshVisit, warmSkill, archived: archived(), postDay: today.postDay ?? -1, wear, canWear: canWear(), sides, scale: mail?.tapped ? rescueScale() : 1,
      };
    },
  },
});
