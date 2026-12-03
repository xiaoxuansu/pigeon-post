// Par Avion, playable: one tall screen, one gesture, one tap. Pull back anywhere
// and let go; the mail flies by the physics of the place; one tap while it is in
// the air turns it into the other thing it can be here (a kite, a loose bottle, a
// braking capsule), and the place takes hold of it. It lies where it lands, and
// the courier goes to it for the next throw. All rules live in ../game/golf.ts;
// every sound is made in ./par/sound.ts.
import { ENGINE, H, HOLES, HZ, PLACES, PULL, W, armOf, cell, fly, flyStroke, hand, judge, mailOf, mouths, solve, tapSpans, tappedOf } from '../game/golf';
import type { Carrier, Hole, Outcome, Round, Spot, Stroke, Trail } from '../game/golf';
import { airTime, retrace, shareText } from '../game/record';
import { HD, PAL, R, hash, unitContext } from './art/base';
import type { Ctx } from './art/base';
import { paintJar, paintKite, paintLetter, paintPigeon } from './art/cast';
import { brackets, roof } from './art/world';
import { audioState, isMuted, setAmbient, setMuted, sfx, soundCount, unlock } from './par/sound';
import type { Ground, PlaceId } from './par/sound';
import { localStore } from './par/store';
import { albumSheet, boardSheet, shareSheet } from './par/sheets';
import type { Slot } from './par/sheets';
import type { Dot, Entry, Profile, Store, Today } from './par/store';
import { ink, inkWidth } from './par/type';
import type { Align } from './par/type';

const U = 16;
const OX = 4;
const VW = W * U + 8;
const VH = H * U;

const canvas = document.getElementById('golf');
if (!(canvas instanceof HTMLCanvasElement)) throw new Error('no canvas');
const c: Ctx = unitContext(canvas, VW, VH);
const bgCanvas = document.createElement('canvas');
const b: Ctx = unitContext(bgCanvas, VW, VH);

/* ---------- state ---------- */

type Flight = {
  trail: Trail;
  i: number;
  out: Outcome;
  /** the throw itself, kept so the flight can be flown again from the tap on */
  ball: { x: number; y: number; vx: number; vy: number };
  /** the step of the rules the tap came on, or 0 while there has been none */
  tap: number;
  /** the tap has been shown (a replayed tap is known before it is seen) */
  shown: boolean;
  /** when the tap was shown, on the game clock */
  tapAt: number;
  /** spans of steps at which a tap would deliver, when this throw has any */
  spans: [number, number][];
  /** stamps this flight takes, and the point of the trail where it touches each */
  marks: { n: number; i: number }[];
  /** points of the trail where it bounces off something */
  hops: number[];
  near: boolean;
  /** the point of the trail where it passes closest to the jar without going in, when that is close; -1 otherwise */
  missAt: number;
  missed: boolean;
  /** seconds this flight has been held slow for the lesson */
  taught: number;
  t0: number;
};
/** The courier's trip to where the mail lies: he follows the way the mail went. */
type Trip = { pts: Trail; t0: number; dur: number; wing: boolean; from: { x: number; y: number }; hang0: boolean };

let hole: Hole = HOLES[0] ?? { id: '', place: 'tang', name: '', rows: [], zones: [], start: { x: 1, y: 1 }, mail: 'letter', how: '', twist: '', ask: '', nudge: '', story: '', par: 0 };
let par = 0;
let at: Spot = { x: 0, y: 0, hang: false };
let seen = { x: 0, y: 0, off: 0 }; // where the courier is drawn (he travels to the mail); off: how far his feet hang below
let trip: Trip | null = null;
let strokes: Stroke[] = [];
let lost = 0;
let won = false;
let time = 0;
let flight: Flight | null = null;
let trails: { t: Trail; end: Outcome['end'] }[] = []; // the last two flights, newest first
let wonAt = 0;
let stamps = new Set<number>();
let stampAt = -9; // when the last stamp was taken (the slot on the slip pops)
let stampMiss = -9; // when a flight last passed close to a stamp without taking it (the stamp winks)
let loadedAt = 0;
let lastActed = 0;
let ghostFrom = 0; // the finger that shows the gesture starts its loop here
let ghostUntil = 0;
let lie: { c: Carrier; x: number; y: number; t0: number; up: boolean } | null = null; // the mail on the ground, until the courier gets to it
let newBest = false;
let shakeAt = -9;
let shakeBy = 0;
let notch = 0; // the last notch of the band the pull passed (for the ticks)
let copied = -9;
const hints: Record<string, number> = {}; // per hole: 0 nothing yet, 1 the nudge was given, 2 the trick was asked for
const hinted = (): number => hints[hole.id] ?? 0;
let lastFlap = 0;
const tries: Record<string, number> = {}; // throws made on each hole since the page opened, across retries
let freeze = 0; // seconds for which everything holds still: the beat a tap gets
let holding = false; // a finger held down during a flight hurries it along
let flashAt = -9; // when the picture last flashed white (an ace)
let missAt = -9; // when the mail last went past the jar's mouth
let shout: { s: string; x: number; y: number; t0: number; col: string; big: number } | null = null; // a word thrown up on the picture
let ringAt: { x: number; y: number; t0: number; col: string } | null = null; // the ring a tap sends out
let dropped: { x: number; y: number; vx: number; t0: number; kind: string } | null = null; // what the mail lets go of at the tap (a stone, a cork)
let untapped = 0; // throws in a row on this hole that had a tap to give and never gave it
// a lost letter gets a short scene of its own: losing should be worth watching
let gag: { kind: 'goose' | 'fish' | 'star' | 'pit'; x: number; y: number; t0: number } | null = null;
const GAG = 1.6;
const GAG_LINES: Record<string, string[]> = {
  goose: ['Off the edge. A goose took it, and geese cannot read.', 'Over the wall. Somebody is wrapping dumplings in it now.'],
  fish: ['Out to sea. A fish ate it and did not reply.', 'Swept away. The fish looks better informed.'],
  star: ['Off the Moon. Nothing up here ever stops.', 'Gone for good: a new star, and it is not coming back.'],
  pit: ['Down the rille. It is still falling, slowly.', 'Into the dark. The dark kept it.'],
};
const drag = { on: false, sx: 0, sy: 0, x: 0, y: 0 };
type Bit = { x: number; y: number; vx: number; vy: number; t0: number; life: number; col: string; s: number; g: number };
let bits: Bit[] = [];
type Btn = { id: string; x: number; y: number; w: number; h: number };
let btns: Btn[] = [];

const place = () => PLACES[hole.place] ?? PLACES.tang;
const pid = (): PlaceId => (hole.place === 'sea' ? 'sea' : hole.place === 'moon' ? 'moon' : 'tang');
const arm = (): number => {
  const p = place();
  return p ? armOf(p) : 40;
};
/** What is thrown here, and what one tap turns it into. */
const mail = (): Carrier => mailOf(hole);
const mailAt = (f: Flight): Carrier => (f.tap > 0 && f.shown ? (tappedOf(hole) ?? mail()) : mail());
const noteEl = document.getElementById('g-note');
let noteUntil = 0;
const say = (t: string, s = 3.5) => {
  noteUntil = time + s;
  if (noteEl) {
    noteEl.textContent = t;
    noteEl.hidden = !t;
  }
};
/* ---------- the day, and what is remembered and shared: all of it through the Store (./par/store.ts) ---------- */

type Best = { n: number; stamps: number };
/** ?day=4 pins the calendar to day 4, to try the days out without waiting for them. */
const forcedDay = ((): number | null => {
  try {
    const m = /[?&]day=(\d+)/.exec(window.location.search);
    return m ? Math.max(0, Number(m[1]) - 1) : null;
  } catch {
    return null;
  }
})();
const store: Store = localStore(forcedDay);
const N = HOLES.length;
let today: Today = { day: 0, hole: HOLES[0]?.id ?? '', nextHole: HOLES[1 % N]?.id ?? '', opensNext: 0 };
let profile: Profile = { streak: 0, longest: 0, days: {}, holes: {} };
let bests: Record<string, Best> = {};
const todayIx = (): number => today.day % N;
/** The day a hole is (or was last) the day's own: the latest one up to today, or its first day still to come. */
const dayOf = (i: number): number => {
  const d = today.day - ((((today.day - i) % N) + N) % N);
  return d >= 0 ? d : i;
};
const locked = (i: number): boolean => dayOf(i) > today.day;
const ix = (): number => HOLES.indexOf(hole);
const isToday = (): boolean => ix() === todayIx();
const SHORT: Record<string, string> = { tang: 'CHANG\'AN', sea: 'THE LAGOON', moon: 'THE MOON' };
const TAG: Record<string, string> = { tang: 'AIR YOU CAN LEAN ON.', sea: 'WATER HOLDS EVERYTHING BACK.', moon: 'ONE SIXTH THE PULL. NO AIR AT ALL.' };
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const dateOf = (day: number): string => {
  const d = new Date(Date.UTC(2026, 11, 1) + day * 86400000);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()] ?? ''}`;
};
const untilNext = (): string => {
  const ms = Math.max(0, today.opensNext - Date.now());
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  return h > 0 ? `${h}H ${m}M` : `${m}M`;
};

/** The first picture: today's hole, alive, under a title. One touch and it is the game. (On Reddit this is the post in the feed.) */
let cover = true;
let warm = false; // a first-timer is given the easy first hole before today's
type View = 'card' | 'spots';
let view: View = 'card';
type Sheet = '' | 'board' | 'album' | 'share';
let sheet: Sheet = '';
let board: Entry[] = [];
let dots: Dot[] = [];
/** A round being shown again: a sample's, or the player's own. Nothing in it counts. */
let replay: { e: Entry; i: number; nextAt: number; done: boolean; doneAt: number } | null = null;
/** The player's finished round on this hole: what the result, the comment and the way back from a replay are made of. */
let mine: Round | null = null;
let demo: { trail: Trail; tapI: number } | null = null; // the cover's silent loop: one throw and one tap, to show the form (not the answer)
const keepBest = () => {
  const old = bests[hole.id];
  newBest = !old || strokes.length < old.n;
  bests[hole.id] = { n: Math.min(strokes.length, old?.n ?? 99), stamps: Math.max(stamps.size, old?.stamps ?? 0) };
};
/** Days in a row, up to today, on which the day's own hole was delivered with one throw. */
const aceStreak = (): number => {
  let d = profile.days[`${today.day}`]?.n === 1 ? today.day : today.day - 1;
  let n = 0;
  while (d >= 0 && profile.days[`${d}`]?.n === 1) {
    n++;
    d--;
  }
  return n;
};
/** How many holes with a tap this player has ever delivered: the lessons stop when it is no longer new. */
const tapsKnown = (): number => HOLES.filter((h) => h.tap && bests[h.id]).length;
/** This hole has never been delivered by this player: the game shows where a tap helps. */
const learning = (): boolean => !bests[hole.id] && !replay;

/** Everything a hole needs to start clean. `load` is this plus the words; a replay and a look back at a finished round use it bare. */
const setup = (i: number) => {
  hole = HOLES[i] ?? hole;
  par = hole.par;
  stamps = new Set();
  stampAt = -9;
  stampMiss = -9;
  freeze = 0;
  holding = false;
  shout = null;
  ringAt = null;
  dropped = null;
  untapped = 0;
  aimKey = '';
  at = { x: hole.start.x, y: hole.start.y, hang: false };
  seen = { x: at.x, y: at.y, off: 0 };
  trip = null;
  strokes = [];
  lost = 0;
  won = false;
  flight = null;
  gag = null;
  lie = null;
  trails = [];
  bits = [];
  copied = -9;
  newBest = false;
  drag.on = false;
  loadedAt = time;
  lastActed = time;
  ghostFrom = time + 0.6;
  ghostUntil = 0;
  setAmbient(pid());
  bake();
};
const load = (i: number) => {
  setup(i);
  replay = null;
  mine = null;
  view = 'card';
  board = [];
  dots = [];
  openSheet('');
  // the finger shows the gesture until the first delivery anywhere
  ghostUntil = i === 0 && !bests[hole.id] && !cover ? Infinity : 0;
  say(`Day ${dayOf(i) + 1} · ${hole.name}. ${hole.ask}`, cover ? 600 : 6);
  refresh();
};

/* ---------- the throw ---------- */

const DEAD = 6;
/** The pull is eased a little, so the gentlest throws have room under the finger. A pull past the end is simply a full throw. */
const pull = (): { vx: number; vy: number; power: number; len: number } | null => {
  const dx = drag.sx - drag.x;
  const dy = drag.sy - drag.y;
  const len = Math.hypot(dx, dy);
  if (len < DEAD) return null;
  const power = Math.min(1, len / PULL.full) ** PULL.ease;
  return { vx: (dx / len) * arm() * power, vy: (dy / len) * arm() * power, power, len };
};
const puff = (x: number, y: number, n: number, col: string, up: number, g = 60, wide = 70, big = 0) => {
  for (let i = 0; i < n; i++) bits.push({ x, y, vx: (hash(i, bits.length + strokes.length) - 0.5) * wide, vy: -up * (0.4 + hash(i + 9, bits.length)), t0: time, life: 0.45 + hash(i, 3) * 0.35, col, s: 1.5 + (i % 3) * 0.5 + big, g });
};
const shake = (by: number) => {
  shakeAt = time;
  shakeBy = by;
};
/** Where a trail bounces: its direction turns round between one point and the next. */
const hopsOf = (t: Trail): number[] => {
  const out: number[] = [];
  for (let i = 1; i + 1 < t.length; i++) {
    const p = t[i - 1];
    const q = t[i];
    const r = t[i + 1];
    if (!p || !q || !r) continue;
    const dx1 = q.x - p.x;
    const dy1 = q.y - p.y;
    const dx2 = r.x - q.x;
    const dy2 = r.y - q.y;
    if ((Math.abs(dy1) > 0.03 && dy1 * dy2 < 0 && Math.abs(dy2 - dy1) > 0.06) || (Math.abs(dx1) > 0.05 && dx1 * dx2 <= 0 && Math.abs(dx2 - dx1) > 0.06)) {
      if (out.length === 0 || i - (out[out.length - 1] ?? 0) > 3) out.push(i);
    }
  }
  return out;
};
/**
 * The beginner's mistake: dragging towards the jar throws the mail away from it (or, on day one, into the floor).
 * Until a hole has been delivered once, such a pull is not thrown and does not count, and the game says why.
 */
const wrongWay = (vx: number, vy: number): boolean => {
  if (bests[hole.id]) return false;
  const jar = mouths(hole)[0];
  if (!jar || Math.abs(jar.x - at.x) <= 2) return false;
  const toward = Math.sign(jar.x - at.x) || 1;
  if (vx * toward < 0) return true;
  return HOLES.indexOf(hole) === 0 && vy > 0 && Math.abs(vx) < vy;
};
/** A throw is kept to a thousandth of a cell a second, so the record of it is exactly what was flown. */
const q3 = (v: number): number => Math.round(v * 1000) / 1000;
/** Where a flight touches the stamps it takes, where it bounces, and where it goes past the jar: worked out again whenever the flight changes. */
const readFlight = (f: Flight) => {
  f.marks = f.out.got.filter((n) => !stamps.has(n)).map((n) => {
    const q = hole.stamps?.[n];
    let best = 0;
    let near = Infinity;
    if (q) f.trail.forEach((p, i) => {
      const d = Math.hypot(p.x - q.x, p.y - q.y);
      if (d < near) {
        near = d;
        best = i;
      }
    });
    return { n, i: best };
  });
  f.hops = hopsOf(f.trail).filter((i) => i > f.i);
  f.missAt = -1;
  if (f.out.end !== 'in' && f.out.near < 1.7) {
    let near = Infinity;
    for (const m of mouths(hole)) f.trail.forEach((p, i) => {
      const d = Math.hypot(p.x - m.x, p.y - m.y);
      if (d < near) {
        near = d;
        f.missAt = i;
      }
    });
    if (f.missAt <= f.i) f.missAt = -1;
  }
};
/** `tap` is only given for a throw that is already known whole: a replay, a test. A player's tap comes later, by finger. */
const throwMail = (vx0: number, vy0: number, tap = 0) => {
  const vx = q3(vx0);
  const vy = q3(vy0);
  if (won || flight) return;
  const from = hand(at);
  const ball = { x: from.x, y: from.y, vx, vy };
  const trail: Trail = [];
  const out = fly(hole, ball, trail, tap);
  const known = tap > 0 && out.tapped ? tap : 0;
  strokes.push(known ? { c: hole.mail, vx, vy, tap: known } : { c: hole.mail, vx, vy });
  if (!replay) tries[hole.id] = (tries[hole.id] ?? 0) + 1;
  // where a tap would deliver on this throw: shown while the hole is being learned
  const spans = hole.tap && !known && learning() ? tapSpans(hole, ball, 6).spans : [];
  const f: Flight = { trail, i: 0, out, ball, tap: known, shown: false, tapAt: -9, spans, marks: [], hops: [], near: false, missAt: -1, missed: false, taught: 0, t0: time };
  readFlight(f);
  flight = f;
  lie = null;
  ghostUntil = 0;
  lastActed = time;
  holding = false;
  sfx.release(Math.hypot(vx, vy) / arm(), pid(), Math.min(trail.length / 40, 1.2));
  refresh();
};
const TAP_COL: Record<string, string[]> = { tang: ['#fff6e0', PAL.red, PAL.gold], sea: ['#dff6ff', '#bfeef2', '#ffffff'], moon: ['#ffffff', '#ffd27a', '#ff8a3c'] };
/** The tap, seen and heard: the biggest thing on the picture. Time stops for a beat, the mail becomes the other thing, a word, a ring, a burst, a buzz. */
const showTap = (f: Flight) => {
  f.shown = true;
  f.tapAt = time;
  const q = f.trail[Math.min(f.trail.length - 1, Math.floor(f.i))] ?? f.ball;
  const px = X(q.x);
  const py = Y(q.y);
  freeze = 0.11;
  shake(3);
  ringAt = { x: px, y: py, t0: time, col: hole.place === 'tang' ? PAL.red : '#ffffff' };
  const cols = TAP_COL[hole.place] ?? ['#ffffff'];
  cols.forEach((col, i) => puff(px, py, 9, col, 70 + i * 20, hole.place === 'moon' ? 0 : hole.place === 'sea' ? -40 : 60, 150, 1));
  if (hole.place === 'sea') dropped = { x: q.x, y: q.y, vx: 0, t0: time, kind: hole.mail === 'anchor' ? 'stone' : 'cork' };
  shout = { s: hole.tap?.word ?? 'TAP!', x: Math.max(52, Math.min(VW - 52, px)), y: Math.max(64, py - 30), t0: time, col: hole.place === 'tang' ? '#ffe9a0' : '#ffffff', big: 4 };
  sfx.tapMail(pid());
};
/** A finger came down while the mail was in the air: the one tap of this flight. The rest of the flight is flown again from that step. */
const tapNow = (): boolean => {
  const f = flight;
  if (!f || !hole.tap || f.tap > 0 || replay) return false;
  const step = Math.max(1, Math.round(f.i * 6));
  const trail: Trail = [];
  const out = fly(hole, f.ball, trail, step);
  if (!out.tapped) return false; // it had already come down
  f.trail = trail;
  f.out = out;
  f.tap = step;
  f.spans = [];
  f.near = false;
  readFlight(f);
  const last = strokes[strokes.length - 1];
  if (last) strokes[strokes.length - 1] = { ...last, tap: step };
  showTap(f);
  return true;
};
const takeStamp = (n: number) => {
  if (stamps.has(n)) return;
  stamps.add(n);
  stampAt = time;
  const q = hole.stamps?.[n];
  if (q) {
    puff(X(q.x), Y(q.y), 16, PAL.gold, 80, 110, 90, 0.5);
    puff(X(q.x), Y(q.y), 8, '#fffaf0', 60, 90, 60);
  }
  sfx.stamp();
};
const SURFACE: Record<string, string> = { tang: '#e6dcc2', sea: '#d9c79a', moon: '#c4c7ce' };
const groundAt = (x: number, y: number, hang: boolean): Ground => {
  const ch = cell(hole, Math.floor(x), Math.round(y) - (hang ? 1 : 0));
  return hang ? 'under' : ch === 's' ? 'soft' : ch === 'c' ? 'cloth' : 'rock';
};
const land = (f: Flight) => {
  if (f.tap > 0) f.shown = true;
  holding = false;
  trails = [{ t: f.trail, end: f.out.end }, ...trails].slice(0, 2);
  f.out.got.forEach(takeStamp);
  lastActed = time;
  if (f.out.end === 'in') {
    won = true;
    wonAt = time;
    const ace = strokes.length === 1;
    const px = X(f.out.x);
    const py = Y(f.out.y);
    const cols = hole.place === 'sea' ? ['#dff6ff', '#7fd0d4', PAL.gold] : hole.place === 'moon' ? ['#ffffff', '#9fb0d0', PAL.gold] : [PAL.paper, PAL.gold, PAL.redLight];
    cols.forEach((col, i) => puff(px, py, ace ? 30 : 22, col, 150 + i * 30, 170, 190, 1));
    if (ace) for (let i = 0; i < 60; i++) bits.push({ x: hash(i, 71) * VW, y: -6 - hash(i, 72) * 80, vx: (hash(i, 73) - 0.5) * 30, vy: 60 + hash(i, 74) * 70, t0: time + hash(i, 75) * 0.6, life: 2.4, col: [PAL.gold, PAL.paper, PAL.redLight][i % 3] ?? PAL.gold, s: 3, g: 30 });
    shake(ace ? 5 : 3);
    freeze = ace ? 0.12 : 0.07;
    if (ace) flashAt = time;
    sfx.win(pid(), ace);
    if (replay) return;
    keepBest();
    finish();
    return;
  }
  if (f.out.end === 'rest') {
    const before = { x: seen.x, y: seen.y };
    const hang0 = at.hang;
    at = { x: f.out.x, y: f.out.y, hang: f.out.hang };
    const lc = mailAt(f);
    lie = { c: lc, x: f.out.x, y: f.out.y + (f.out.hang ? 0.4 : -0.3), t0: time, up: f.out.hang };
    const ground = groundAt(f.out.x, f.out.y, f.out.hang);
    const col = hole.place === 'sea' && f.out.hang ? '#dff6ff' : (SURFACE[hole.place] ?? '#ffffff');
    const moon = hole.place === 'moon';
    // a low ring of dust that spreads along the ground, and a few grains thrown up (on the Moon a slow wide fan)
    puff(X(f.out.x), Y(f.out.y), ground === 'rock' ? 10 : 20, col, f.out.hang ? -8 : 10, moon ? 6 : f.out.hang ? -20 : 40, moon ? 150 : 170, 1.5);
    puff(X(f.out.x), Y(f.out.y), 10, col, f.out.hang ? -24 : 40, moon ? 12 : f.out.hang ? -30 : 90, 70, 0.5);
    const heavy = lc.id === 'anchor' || lc.id === 'flooded';
    if (ground === 'rock' || heavy || hole.place === 'moon') shake(heavy ? 2 : 1.2);
    sfx.land(ground, pid(), heavy ? 1 : 0.4);
    const far = Math.hypot(at.x - before.x, at.y - before.y);
    if (far > 0.25) {
      const wing = far > 2.6 || Math.abs(at.y - before.y) > 0.8 || hang0 !== at.hang;
      trip = { pts: f.trail, t0: time + 0.12, dur: Math.max(0.3, Math.min(0.95, wing ? 0.25 + far * 0.035 : far * 0.22)), wing, from: before, hang0 };
    }
  } else {
    lost++;
    const pit = hole.place === 'moon' && (cell(hole, Math.floor(f.out.x), Math.floor(f.out.y)) === 'x' || f.out.y > H);
    const kind = pit ? 'pit' : hole.place === 'sea' ? 'fish' : hole.place === 'moon' ? 'star' : 'goose';
    gag = { kind, x: Math.max(2.5, Math.min(W - 2.5, f.out.x)), y: Math.max(8, Math.min(H - 2.5, f.out.y)), t0: time };
    const lines = GAG_LINES[kind] ?? [];
    if (!replay) say(`${lines[(lost - 1) % Math.max(1, lines.length)] ?? 'Lost.'} It still counts as a throw.`, 3.2);
    sfx.lose(kind);
  }
  // it went by a stamp without taking it: the stamp winks, so it is seen to be a thing to fly through
  hole.stamps?.forEach((q, n) => {
    if (!stamps.has(n) && f.trail.some((p) => Math.hypot(p.x - q.x, p.y - q.y) < 2.4)) stampMiss = time;
  });
  if (replay) return; // a round shown again: nothing in it counts, and nothing is said about it
  refresh();
  // struggling? first what the tap is, then where to look. What to do is only ever given when asked for (the TRICK button)
  const day1 = HOLES.indexOf(hole) === 0;
  const jar = mouths(hole)[0];
  untapped = hole.tap && f.tap === 0 ? untapped + 1 : 0;
  if (day1 && jar && f.out.end === 'rest' && strokes.length >= 1 && !bests[hole.id] && Math.abs(jar.x - f.out.x) > 2.2) {
    say('Short. Pull further back before you let go.', 5);
    ghostFrom = time + 0.8;
    ghostUntil = time + 6;
  } else if (hole.tap && untapped >= 2 && !bests[hole.id]) {
    untapped = 0;
    say(`${hole.how} Touch the picture anywhere while the mail is in the air.`, 7);
  } else if (strokes.length === par + 2 && hinted() < 1) {
    hints[hole.id] = 1;
    say(hole.nudge, 7);
  } else if (f.out.end === 'rest' && !gag && strokes.length >= 1 && strokes.length < par + 2 && time > noteUntil) {
    say(LIE_LINES[(strokes.length + ix()) % LIE_LINES.length] ?? '', 2.6);
  }
};
/** A miss costs a throw and nothing else: the game says so, lightly. */
const LIE_LINES = ['It lies where it landed. Throw from there.', 'Closer. Again from where it lies.', 'No harm done. Next throw from there.'];

const msgEl = document.getElementById('g-msg');
const letterText = (): string => (msgEl instanceof HTMLInputElement ? msgEl.value.trim().slice(0, 60) : '');
const scoreWord = (n: number): string => (n === 1 ? 'ace!' : n < par ? `${par - n} under par` : n === par ? 'par' : `${n - par} over par`);
/** The result as a comment: made from the round itself, so it can only say what happened. */
const shareLine = (): string => (mine ? shareText({ ...mine, says: letterText() }, dayOf(ix()), isToday() ? profile.streak : 0, undefined, isToday() ? aceStreak() : 0) : '');
const gather = () => {
  const id = hole.id;
  void Promise.all([store.board(id), store.spots(id)]).then(([b0, d0]) => {
    if (hole.id !== id) return;
    board = b0;
    dots = d0;
    // a line already written on this hole's letter is put back in the field
    const me = b0.find((e) => e.mine);
    if (me && me.round.says && msgEl instanceof HTMLInputElement && msgEl.value === '' && document.activeElement !== msgEl) {
      msgEl.value = me.round.says;
      if (mine) mine = { ...mine, says: me.round.says };
    }
    if (sheet === 'board') openSheet('board');
  });
};
const finish = () => {
  if (msgEl instanceof HTMLInputElement) msgEl.value = '';
  const round: Round = { v: ENGINE, hole: hole.id, strokes: strokes.map((k) => ({ ...k })), says: '' };
  mine = round;
  view = 'card';
  void store.saveRound(dayOf(ix()), round).then((saved) => {
    profile = saved.profile;
    refresh();
    gather();
  });
  say(hole.story, 600);
};
const copyLine = () => {
  void store.post(shareLine()).then((how) => {
    copied = how === 'failed' ? -9 : time;
    openSheet('share');
  });
};
/** The player's finished round put back on the picture, at once and in silence: after a replay, or from the album. */
const showDone = (round: Round) => {
  const i = HOLES.findIndex((h) => h.id === round.hole);
  if (i < 0) return;
  setup(i);
  replay = null;
  for (const k of round.strokes) {
    const trail: Trail = [];
    const out = flyStroke(hole, at, k, trail);
    strokes.push({ ...k });
    out.got.forEach((n) => stamps.add(n));
    trails = [{ t: trail, end: out.end }, ...trails].slice(0, 2);
    if (out.end === 'in') won = true;
    else if (out.end === 'lost') lost++;
    else at = { x: out.x, y: out.y, hang: out.hang };
  }
  seen = { x: at.x, y: at.y, off: at.hang ? 1.9 : 0 };
  wonAt = time - 5;
  mine = round;
  view = 'card';
  if (msgEl instanceof HTMLInputElement) msgEl.value = round.says;
  say(hole.story, 600);
  gather();
  refresh();
};
/** Shows a round again from the first throw: a sample's or the player's own. */
const startReplay = (e: Entry) => {
  const i = HOLES.findIndex((h) => h.id === e.round.hole);
  if (i < 0) return;
  openSheet('');
  setup(i);
  replay = { e, i: 0, nextAt: time + 0.8, done: false, doneAt: 0 };
  const how = e.t.delivered ? `${e.t.throws} throw${e.t.throws === 1 ? '' : 's'}` : 'did not deliver';
  say(`Replay · ${e.mine ? 'your round' : e.sample ? `${e.who}, a sample player` : e.who} · ${how}`, 600);
  refresh();
};
const stopReplay = () => {
  const back = mine;
  replay = null;
  if (back) {
    showDone(back);
    openSheet('board');
  } else load(ix());
};
const runReplay = () => {
  const r = replay;
  if (!r || r.done) return;
  if (flight || trip) {
    r.nextAt = time + 0.35; // the pause before the next throw runs from when this one has landed and the courier has got to it
    return;
  }
  if (time < r.nextAt) return;
  const k = r.e.round.strokes[r.i];
  if (!k || won) {
    r.done = true;
    r.doneAt = time;
    return;
  }
  r.i++;
  throwMail(k.vx, k.vy, k.tap ?? 0);
};

/* ---------- input ---------- */

const toUnits = (e: PointerEvent) => {
  const r = canvas.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * VW, y: ((e.clientY - r.top) / r.height) * VH };
};
/** From the cover into the game: a first-timer gets the easy first hole before today's. */
const enter = () => {
  cover = false;
  demo = null;
  warm = Object.keys(bests).length === 0 && todayIx() !== 0;
  load(warm ? 0 : todayIx());
  if (warm) say('A warm-up before today\'s hole. Pull back, let go. Feed the jar.', 7);
};
const goToday = () => {
  warm = false;
  load(todayIx());
};
const press = (id: string) => {
  const i = HOLES.indexOf(hole);
  sfx.tap();
  if (id === 'again') {
    if (replay) startReplay(replay.e);
    else load(i);
  } else if (id === 'next') goToday();
  else if (id === 'back') stopReplay();
  else if (id === 'album') openSheet('album');
  else if (id === 'tab-card') {
    view = 'card';
    say(hole.story, 600);
  } else if (id === 'tab-spots') {
    view = 'spots';
    const n = board.filter((e) => e.sample).length;
    say(`Where everyone's mail came down. ${store.kind === 'local' ? `${n} sample players (no server yet) and you.` : ''}`, 600);
  } else if (id === 'tab-board') openSheet('board');
  else if (id === 'mute') setMuted(!isMuted());
  else if (id === 'copy') copyLine();
  else if (id === 'trick') {
    hints[hole.id] = 2;
    say(hole.twist, 14);
  }
};
canvas.addEventListener('pointerdown', (e) => {
  unlock();
  if (msgEl instanceof HTMLInputElement && document.activeElement === msgEl) msgEl.blur(); // a touch on the picture puts the keyboard away
  const q = toUnits(e);
  if (cover) {
    sfx.tap();
    enter();
    return;
  }
  const hit = btns.find((k) => q.x >= k.x && q.x < k.x + k.w && q.y >= k.y && q.y < k.y + k.h);
  if (hit) {
    press(hit.id);
    return;
  }
  if (flight) {
    // a touch while the mail is in the air is the tap. Once the tap is spent (or there is none to give), a finger HELD down hurries the flight along
    e.preventDefault();
    if (!tapNow()) {
      holding = true;
      canvas.setPointerCapture(e.pointerId);
    }
    return;
  }
  if (won || replay) return; // the card stays until one of its buttons is pressed; a replay is only watched
  e.preventDefault();
  canvas.setPointerCapture(e.pointerId);
  drag.on = true;
  drag.sx = q.x;
  drag.sy = q.y;
  drag.x = q.x;
  drag.y = q.y;
  notch = 0;
});
canvas.addEventListener('pointermove', (e) => {
  if (!drag.on) return;
  const q = toUnits(e);
  drag.x = q.x;
  drag.y = q.y;
  const p = pull();
  const n = p ? Math.floor(p.power * 10) : 0;
  if (n !== notch) {
    if (n > notch && p) sfx.stretch(p.power);
    notch = n;
  }
});
const showGesture = (why: string) => {
  ghostFrom = time;
  ghostUntil = Math.max(ghostUntil, time + 5.2);
  if (why) say(why, 5);
};
const release = () => {
  holding = false;
  if (!drag.on) return;
  drag.on = false;
  const p = pull();
  if (!p) {
    showGesture(''); // a tap, not a pull: show the gesture again
    return;
  }
  if (wrongWay(p.vx, p.vy)) {
    // not thrown, not counted: the first lesson should not cost a throw
    sfx.nope();
    showGesture('Other way round. Pull BACK, away from the jar, like a catapult. That one did not count.');
    return;
  }
  throwMail(p.vx, p.vy);
};
canvas.addEventListener('pointerup', release);
// some phones only let sound start from the end of a touch, so it is asked for there too
window.addEventListener('pointerup', unlock);
window.addEventListener('touchend', unlock);
canvas.addEventListener('pointercancel', () => {
  drag.on = false;
  holding = false;
});
// an iPhone only lets sound start from inside a touch: ask at the very start of every one
window.addEventListener('touchstart', unlock, { passive: true });
const tap = (id: string, fn: () => void) => document.getElementById(id)?.addEventListener('click', fn);
tap('g-album', () => {
  unlock();
  sfx.tap();
  openSheet(sheet === 'album' ? '' : 'album');
});
if (msgEl instanceof HTMLInputElement) msgEl.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') msgEl.blur();
});
if (msgEl instanceof HTMLInputElement) msgEl.addEventListener('input', () => {
  const says = letterText();
  if (mine) mine = { ...mine, says };
  void store.writeLine(hole.id, says).then(gather);
});
window.addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement) return;
  if (cover || sheet || replay) return;
  if (e.code === 'KeyR') load(HOLES.indexOf(hole));
  if (e.code === 'KeyM') setMuted(!isMuted());
  if (e.code === 'Space' && flight) {
    e.preventDefault();
    tapNow();
  }
});
const setText = (id: string, t: string) => {
  const el = document.getElementById(id);
  if (el) el.textContent = t;
};
/** The strip above the picture: which day this is, and the streak. */
function refresh() {
  const d = dayOf(ix());
  setText('g-day', cover || isToday() ? `Today · Day ${today.day + 1}` : warm ? 'Warm-up' : `Day ${d + 1} · archive`);
  const aces = aceStreak();
  // a run of aces says more than a run of days, and there is room for one of them
  setText('g-streak', aces > 1 ? `${aces} aces in a row` : `Streak ${profile.streak}`);
  document.getElementById('g-streak')?.classList.toggle('on', profile.streak > 0);
}

/* ---------- drawing ---------- */

const X = (x: number) => Math.round((OX + x * U) * HD) / HD;
const Y = (y: number) => Math.round(y * U * HD) / HD;
const disc = (g: Ctx, cx: number, cy: number, r: number, col: string) => {
  for (let dy = -r; dy <= r; dy++) {
    const w = Math.round(Math.sqrt(r * r - dy * dy));
    R(g, cx - w, cy + dy, w * 2, 1, col);
  }
};
const ring = (cx: number, cy: number, r: number, col: string, n = 28, s = 2) => {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    R(c, cx + Math.cos(a) * r - s / 2, cy + Math.sin(a) * r - s / 2, s, s, col);
  }
};
/** A light dot with a dark rim: it reads on a pale sky, in deep water and on the black of the Moon alike. */
const dot = (px: number, py: number, r: number, col: string) => {
  R(c, px - r - 1, py - r - 1, r * 2 + 2, r * 2 + 2, 'rgba(20,16,28,0.75)');
  R(c, px - r, py - r, r * 2, r * 2, col);
};
const label = (s: string, x: number, y: number, col: string, scale = 2, align: Align = 'left', shade = 'rgba(20,16,28,0.8)') => {
  ink(c, s, x + scale / 2, y + scale / 2, shade, scale, align);
  ink(c, s, x, y, col, scale, align);
};

const SKIN: Record<string, { sky: string[]; rock: string; rockTop: string; rockDark: string; sand: string; sandTop: string; gone: string }> = {
  tang: { sky: ['#de7468', '#e68268', '#ee9368', '#f4a56a', '#f8b86e', '#fbca78', '#fddc8c', '#feeaa8'], rock: PAL.stone, rockTop: PAL.stoneLight, rockDark: PAL.stoneShade, sand: PAL.earth, sandTop: PAL.earthLight, gone: '#3d93a0' },
  sea: { sky: ['#2f7f95', '#2a7088', '#25617a', '#20536c', '#1b465f', '#173a52', '#132f45', '#0f2538'], rock: '#3d5560', rockTop: '#5f7f86', rockDark: '#2a3d47', sand: '#b9a67c', sandTop: '#d9c79a', gone: '#081622' },
  // on the Moon bare rock is dark basalt with a bright edge, so it cannot be mistaken for the pale dust
  moon: { sky: ['#07080f', '#090a13', '#0b0d17', '#0d0f1a', '#0f111d', '#111420', '#131623', '#151926'], rock: '#3f4654', rockTop: '#e9edf5', rockDark: '#2a2f3a', sand: '#8d9099', sandTop: '#c4c7ce', gone: '#020308' },
};

const brazier = (g: Ctx, px: number, py: number) => {
  R(g, px - 8, py - 3, 2, 3, PAL.ink);
  R(g, px + 6, py - 3, 2, 3, PAL.ink);
  R(g, px - 11, py - 9, 22, 6, '#6e4a1f');
  R(g, px - 11, py - 9, 22, 1.5, PAL.gold);
  R(g, px - 9, py - 4.5, 18, 1.5, PAL.goldDark);
  R(g, px - 8, py - 11, 16, 2, '#3a2416');
};
const solid = (ch: string) => ch === '#' || ch === 's' || ch === 'i' || ch === 'c';

const bake = () => {
  const k = SKIN[hole.place] ?? SKIN.tang;
  if (!k) return;
  k.sky.forEach((col, i) => R(b, 0, (i * VH) / k.sky.length, VW, VH, col));
  if (hole.place === 'tang') {
    disc(b, VW * 0.3, VH * 0.2, 22, '#fff3c4');
    for (let x = 0; x < VW; x += 2) {
      const a = (x / VW) * Math.PI * 2;
      R(b, x, VH * 0.62 - 56 * (0.5 + 0.5 * Math.sin(a * 1.5 + 1)) - 18 * Math.sin(a * 4), 2, VH, '#6fb0ae');
      R(b, x, VH * 0.72 - 40 * (0.5 + 0.5 * Math.sin(a * 2 + 4)) - 12 * Math.sin(a * 7), 2, VH, '#3f8a8c');
    }
    // far birds, so the sky is not empty
    for (let i = 0; i < 5; i++) {
      const bx = 40 + hash(i, 31) * 150;
      const by = 150 + hash(i, 32) * 90;
      R(b, bx, by, 3, 1, '#a8584e');
      R(b, bx + 3, by - 1, 2, 1, '#a8584e');
      R(b, bx - 2, by - 1, 2, 1, '#a8584e');
    }
  } else if (hole.place === 'sea') {
    for (let i = 0; i < 5; i++) {
      b.globalAlpha = 0.07;
      for (let y = 0; y < VH; y += 4) R(b, 40 + i * 70 - y * 0.25, y, 26, 4, '#dff6ff');
      b.globalAlpha = 1;
    }
    // kelp only: nothing in the far water is drawn that could be taken for a wall
    for (let i = 0; i < 9; i++) {
      const kx = hash(i, 5) * VW;
      b.globalAlpha = 0.55;
      for (let j = 0; j < 10 + hash(i, 2) * 12; j++) R(b, kx + Math.sin(j * 0.7 + i) * 3, 38 * U - j * 5, 3, 5, j % 2 ? '#2f7a5a' : '#256648');
      b.globalAlpha = 1;
    }
  } else {
    for (let i = 0; i < 90; i++) R(b, hash(i, 1) * VW, hash(i, 2) * VH * 0.8, hash(i, 3) > 0.85 ? 1.5 : 1, hash(i, 3) > 0.85 ? 1.5 : 1, hash(i, 4) > 0.5 ? '#ffffff' : '#9fb0d0');
    disc(b, 250, 120, 26, '#3f7fb3');
    disc(b, 242, 114, 10, '#5fa36a');
    disc(b, 260, 130, 7, '#e6eef2');
    R(b, 224, 120, 52, 30, 'rgba(7,8,15,0.55)'); // night side
  }
  // a chasm is drawn as a thing to fear: the dark deepens down it, its lips are lit, and its floor is marked in the red of a lost throw
  for (let x = 0; x < W; x++) {
    let deep = -1;
    for (let y = 0; y < H; y++) if (cell(hole, x, y) === 'x') deep = y;
    if (deep < 0) continue;
    let top = deep;
    while (top > 0 && cell(hole, x, top - 1) === '.' && deep - top < 7) top--;
    for (let y = top; y <= deep; y++) {
      b.globalAlpha = 0.25 + (0.7 * (y - top + 1)) / (deep - top + 1);
      R(b, OX + x * U, y * U, U, U, k.gone);
    }
    b.globalAlpha = 1;
    R(b, OX + x * U, deep * U + 6, U, 10, k.gone);
    R(b, OX + x * U + 3, deep * U + 1, 10, 2, PAL.red);
    R(b, OX + x * U + 5, deep * U + 3, 6, 2, PAL.red);
    R(b, OX + x * U + 7, deep * U + 5, 2, 2, PAL.redLight);
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const ch = cell(hole, x, y);
    const px = OX + x * U;
    const py = y * U;
    const open = (dx: number, dy: number) => !solid(cell(hole, x + dx, y + dy));
    const pit = (dx: number) => {
      for (let j = y; j < H; j++) if (cell(hole, x + dx, j) === 'x') return true;
      return false;
    };
    if (ch === 'i') {
      // ice, or glass on the Moon: one smooth pale slab with a shine along each face, so it reads as slick and not as masonry
      const moonGlass = hole.place === 'moon';
      R(b, px, py, U, U, moonGlass ? '#31405f' : '#8fcbd6');
      R(b, px, py + 5, U, 2, moonGlass ? '#3d5078' : '#a9dde6');
      if (hash(x, y) > 0.5) R(b, px + 3, py + 9, 7, 1, moonGlass ? '#5a73a8' : '#d6f4f8');
      if (open(0, -1)) R(b, px, py, U, 2.5, moonGlass ? '#b9d2ff' : '#f2fdff');
      if (open(0, 1)) R(b, px, py + U - 2.5, U, 2.5, moonGlass ? '#b9d2ff' : '#f2fdff');
      if (open(-1, 0)) R(b, px, py, 1.5, U, moonGlass ? '#b9d2ff' : '#f2fdff');
      if (open(1, 0)) R(b, px + U - 1.5, py, 1.5, U, moonGlass ? '#b9d2ff' : '#f2fdff');
    } else if (ch === '#') {
      R(b, px, py, U, U, k.rock);
      R(b, px + ((y % 2) * 8), py, 1, U, k.rockDark);
      R(b, px, py + U - 1, U, 1, k.rockDark);
      if (hash(x, y) > 0.7) R(b, px + 4, py + 6, 5, 1, k.rockDark);
      if (open(0, -1)) R(b, px, py, U, 3, k.rockTop);
      if (open(-1, 0)) R(b, px, py, 1.5, U, k.rockTop);
      if (open(1, 0)) R(b, px + U - 1.5, py, 1.5, U, pit(1) ? k.rockTop : k.rockDark);
      if (open(0, 1)) R(b, px, py + U - 3, U, 3, k.rockDark);
    } else if (ch === 's') {
      R(b, px, py, U, U, k.sand);
      for (let i = 0; i < 4; i++) R(b, px + hash(x * 7 + i, y) * 14, py + 4 + hash(x, y * 5 + i) * 10, 1.5, 1, 'rgba(0,0,0,0.18)');
      if (open(0, -1)) {
        R(b, px, py, U, 2.5, k.sandTop);
        if (hole.place === 'moon' && hash(x, 9) > 0.7) R(b, px + 3, py + 1, 9, 1.5, 'rgba(0,0,0,0.25)');
      }
      // the lip of a chasm is lit, so the drop beside it is seen
      if (open(-1, 0) && pit(-1)) R(b, px, py, 2, U, '#ffffff');
      if (open(1, 0) && pit(1)) R(b, px + U - 2, py, 2, U, '#ffffff');
    } else if (ch === 'c') {
      // hanging silk: it stops whatever hits it
      R(b, px + 2, py, 12, U, PAL.red);
      R(b, px + 2, py, 2, U, PAL.redLight);
      R(b, px + 12, py, 2, U, PAL.redDark);
      R(b, px + 7, py + (y % 2 ? 2 : 9), 2, 5, PAL.gold);
      if (y % 3 === 0) R(b, px + 5, py + 6, 6, 1, PAL.goldDark);
      if (open(0, -1)) {
        R(b, px - 2, py, 20, 2.5, PAL.goldDark);
        R(b, px - 2, py, 20, 1, PAL.gold);
      }
      if (open(0, 1)) for (let i = 0; i < 4; i++) R(b, px + 2 + i * 3, py + U - 3, 2, 3 + (i % 2) * 2, PAL.gold);
    }
  }
  if (hole.place === 'tang') {
    // dress the built masses as Tang buildings: a tiled eave over anything wide and overhead (but not inside a window)
    for (let y = 0; y < H; y++) {
      let x = 0;
      while (x < W) {
        if (cell(hole, x, y) === '#' && cell(hole, x, y - 1) !== '#') {
          let w = 0;
          while (cell(hole, x + w, y) === '#') w++;
          let under = false; // something built close above it: this is the sill of a window, not a roof
          for (let i = 0; i < w; i++) if (cell(hole, x + i, y - 3) === '#') under = true;
          if (w >= 5 && y < 36 && !under) {
            roof(b, OX + x * U - 8, y * U - 10, w * U + 16, 10);
            brackets(b, OX + x * U, y * U + 1, w * U);
          }
          x += Math.max(1, w);
        } else x++;
      }
    }
    // what makes the air rise is on the ground under it
    for (const z of hole.zones) if (z.fy < 0) brazier(b, OX + (z.x + z.w / 2) * U, (z.y + z.h) * U);
  }
};

/** Moving air and water: a faint body, and chevrons that travel the way it pushes. */
const drawZones = () => {
  for (const z of hole.zones) {
    const sea = hole.place === 'sea';
    const col = sea ? '#bfeef2' : z.fy ? '#fff1c9' : '#ffffff';
    c.globalAlpha = sea ? 0.1 : 0.13;
    R(c, X(z.x), Y(z.y), z.w * U, z.h * U, col);
    const sp = Math.hypot(z.fx, z.fy);
    const ux = z.fx / sp;
    const uy = z.fy / sp;
    const along = z.fx ? z.w : z.h;
    const across = z.fx ? z.h : z.w;
    const lanes = Math.max(1, Math.round(across / 1.5));
    const gap = 3;
    for (let l = 0; l < lanes; l++) for (let j = 0; j < along / gap + 1; j++) {
      const s = (j * gap + time * sp * 0.12 + hash(l, z.x) * gap) % along;
      const a = (l + 0.5) * (across / lanes);
      const bx = z.fx ? (ux > 0 ? z.x + s : z.x + z.w - s) : z.x + a;
      const by = z.fy ? (uy > 0 ? z.y + s : z.y + z.h - s) : z.y + a;
      c.globalAlpha = 0.75 * Math.sin((s / along) * Math.PI);
      for (let i = 0; i < 4; i++) {
        // a chevron: two short strokes meeting at the leading point
        const back = i * 1.5;
        R(c, X(bx) - ux * back - uy * back - 1, Y(by) - uy * back - ux * back - 1, 2, 2, col);
        R(c, X(bx) - ux * back + uy * back - 1, Y(by) - uy * back + ux * back - 1, 2, 2, col);
      }
    }
    c.globalAlpha = 1;
    if (z.fy < 0 && !sea) {
      // the fire under the rising air
      const fx = X(z.x + z.w / 2);
      const fy = Y(z.y + z.h) - 11;
      for (let i = 0; i < 6; i++) {
        const k = (time * 1.8 + hash(i, 5)) % 1;
        R(c, fx - 6 + hash(i, 2) * 12 - 1.5, fy - k * 14, 3 - k * 2, 4 - k * 2, k < 0.4 ? '#ffe9a0' : k < 0.7 ? PAL.gold : PAL.redLight);
      }
    }
  }
  c.globalAlpha = 1;
};

const bottleArt = (px: number, py: number, corked: boolean) => {
  R(c, px - 3.5, py - 5, 7, 10, 'rgba(20,16,28,0.6)');
  R(c, px - 2.5, py - 4, 5, 8, corked ? 'rgba(190,240,225,0.92)' : 'rgba(120,170,175,0.95)');
  if (corked) R(c, px - 1.5, py - 6, 3, 2, '#8a5a34');
  else R(c, px - 2.5, py - 5.5, 5, 1.5, 'rgba(20,16,28,0.7)');
  R(c, px - 1.5, py - 2, 3, 4, PAL.paper);
  R(c, px - 2.5, py - 4, 1, 8, '#ffffff');
};
const stoneArt = (px: number, py: number) => {
  R(c, px - 5, py - 3, 10, 7, 'rgba(20,16,28,0.6)');
  R(c, px - 4, py - 2, 8, 5, '#7c828c');
  R(c, px - 3, py - 3, 6, 1, '#9aa0aa');
};
const drawMail = (px: number, py: number, cr: Carrier, spin: number) => {
  if (cr.id === 'kite') {
    // the open kite is the big thing in the sky: full size, with its tail streaming
    paintKite(c, px, py, time, false);
    for (let i = 1; i <= 5; i++) R(c, px - 1 + Math.sin(time * 9 + i * 0.9) * (1 + i * 0.5), py + 9 + i * 3.5, 2, 2, i % 2 ? PAL.red : PAL.gold);
  } else if (cr.id === 'bottle') {
    bottleArt(px, py, true);
    // a string of bubbles above it: it is on its way up
    for (let i = 0; i < 2; i++) {
      const k = (time * 2 + i * 0.5) % 1;
      c.globalAlpha = 0.8 * (1 - k);
      R(c, px - 1 + Math.sin(time * 5 + i * 2) * 2, py - 9 - k * 10, 2, 2, '#dff6ff');
    }
    c.globalAlpha = 1;
  } else if (cr.id === 'anchor') {
    // a corked bottle tied to a stone: the stone hangs under it on its string
    bottleArt(px, py - 4, true);
    R(c, px - 0.5, py + 1, 1, 4, '#d9c79a');
    stoneArt(px, py + 7);
  } else if (cr.id === 'flooded') {
    bottleArt(px, py, false);
    for (let i = 0; i < 3; i++) {
      const k = (time * 2.4 + i * 0.33) % 1;
      c.globalAlpha = 0.9 * (1 - k);
      R(c, px - 2 + i * 2, py - 7 - k * 14, 2, 2, '#dff6ff');
    }
    c.globalAlpha = 1;
  } else if (cr.id === 'capsule' || cr.id === 'retro') {
    disc(c, px, py, 6, PAL.ink);
    disc(c, px, py, 5, '#d9dde4');
    R(c, px - 5, py - 0.5, 10, 1.5, PAL.red);
    R(c, px - 1.5, py - 4, 2, 2, '#ffffff');
    if (cr.id === 'retro') {
      // the jet still glowing after the burn
      const k = Math.sin(time * 40) > 0 ? 1 : 0;
      R(c, px + 5, py - 1.5, 4 + k * 2, 3, '#ffb347');
      R(c, px + 5, py - 0.5, 2 + k, 1, '#ffffff');
    }
  } else paintLetter(c, px, py, spin);
};
/** The mail drawn larger or flattened about its own middle (the bag tiles, a landing). */
const drawMailScaled = (px: number, py: number, cr: Carrier, sx: number, sy: number) => {
  c.save();
  c.translate(px, py);
  c.scale(sx, sy);
  drawMail(0, 0, cr, 0);
  c.restore();
};

const drawGag = (g: NonNullable<typeof gag>) => {
  const k = (time - g.t0) / GAG;
  if (k >= 1) {
    gag = null;
    return;
  }
  const dir = g.x > W / 2 ? -1 : 1;
  const flap = Math.sin(time * 26) > 0;
  let px = X(g.x);
  let py = Y(g.y);
  let word = '';
  if (g.kind === 'goose' || g.kind === 'fish') {
    // the thief crosses the whole screen, large enough to be seen
    px = dir > 0 ? -30 + k * (VW + 60) : VW + 30 - k * (VW + 60);
    py += g.kind === 'goose' ? -k * 60 + Math.sin(k * 12) * 4 : Math.sin(k * 10) * 6;
    c.save();
    c.translate(px, py);
    c.scale(1.8, 1.8);
    if (g.kind === 'goose') {
      R(c, -7, -3, 14, 6, '#fbf6ea');
      R(c, -7 * dir - (dir > 0 ? 3 : 0), -2, 3, 3, '#e8e0cf');
      R(c, 6 * dir - (dir > 0 ? 0 : 3), -8, 3, 7, '#fbf6ea');
      R(c, 6 * dir - (dir > 0 ? 0 : 4), -10, 4, 3, '#fbf6ea');
      R(c, 9 * dir - (dir > 0 ? 0 : 3), -9, 3, 1.5, '#e98a2b');
      R(c, 7 * dir, -9.5, 1, 1, PAL.ink);
      R(c, -4, flap ? -9 : 2, 9, 6, '#e8e0cf');
      R(c, 11 * dir - (dir > 0 ? 0 : 5), -8, 5, 4, PAL.paper);
      R(c, 13 * dir - (dir > 0 ? 0 : 1), -7, 1, 1, PAL.red);
      word = 'HONK';
    } else {
      R(c, -9, -5, 18, 10, '#e9a23b');
      R(c, -6, -7, 12, 2, '#e9a23b');
      R(c, -6, 5, 12, 2, '#c97f22');
      R(c, -13 * dir - (dir > 0 ? 0 : -9), -6 + (flap ? 1 : 0), 4, 12, '#c97f22');
      R(c, 4 * dir - 1, -3, 2.5, 2.5, '#ffffff');
      R(c, 4 * dir, -2, 1.5, 1.5, PAL.ink);
      R(c, -2, -5, 2, 10, '#fbf6ea');
      word = 'GULP';
    }
    c.restore();
    if (g.kind === 'fish') for (let i = 0; i < 5; i++) {
      c.globalAlpha = 1 - k;
      R(c, px - dir * (10 + i * 9) + Math.sin(i * 2.1 + time * 3) * 4, py - k * (20 + i * 10), 2 + (i % 2), 2 + (i % 2), '#dff6ff');
    }
    c.globalAlpha = 1;
  } else if (g.kind === 'star') {
    // it keeps going: a streak up the sky, then a twinkle where it will stay
    py = Y(g.y) * (1 - Math.min(1, k * 2.2)) + 70 * Math.min(1, k * 2.2);
    if (k < 0.45) R(c, px - 1, py, 2, 40 * (1 - k * 2.2), 'rgba(255,255,255,0.6)');
    const r = (k < 0.45 ? 3 : 4 + 7 * Math.abs(Math.sin(k * 14))) * (flap ? 1 : 0.7);
    R(c, px - r, py - 1, r * 2, 2, '#ffffff');
    R(c, px - 1, py - r, 2, r * 2, '#ffffff');
    R(c, px - 2, py - 2, 4, 4, '#fff3c4');
    word = k > 0.45 ? 'BYE' : '';
  } else {
    // down the rille: the letter itself is seen going, turning, smaller and smaller, with the dust it knocked loose
    const fall = k * k;
    c.globalAlpha = Math.max(0, 1 - k * 1.1);
    c.save();
    c.translate(px, Math.min(VH - 10, py + fall * 26));
    c.scale(1 - k * 0.6, 1 - k * 0.6);
    paintLetter(c, 0, 0, k * 14);
    c.restore();
    for (let i = 0; i < 12; i++) {
      c.globalAlpha = (1 - k) * 0.85;
      R(c, px + (hash(i, 4) - 0.5) * 60 * (0.4 + k), py - 10 - k * (10 + hash(i, 8) * 50) + fall * 20, 3 + (i % 3), 3 + (i % 3), hole.place === 'moon' ? '#c4c7ce' : '#dff6ff');
    }
    c.globalAlpha = 1;
    py -= 30;
    word = k > 0.25 ? 'GONE' : '';
  }
  if (word) label(word, Math.max(40, Math.min(VW - 40, px)), Math.max(40, py - 34 - k * 6), '#ffffff', 3, 'center');
};

/** How much of a flight the dots show before it is thrown: enough to see what THIS mail does HERE. */
const foresee = (): { cells: number; seconds: number; toHit: boolean } => {
  if (hole.place === 'moon') return { cells: 70, seconds: 8, toHit: true }; // no air: the whole arc is honest, up to the first thing it hits
  if (hole.place === 'sea') return { cells: 15, seconds: 1.5, toHit: false }; // long enough to see a bottle turn upward and a stone turn down
  return { cells: 7.5, seconds: 1.2, toHit: false };
};
/** Where a tap would deliver on the pull being held: worked out once per pull, while the hole is still being learned and one throw has already missed. */
let aimKey = '';
let aimSpans: [number, number][] = [];
const spansFor = (vx: number, vy: number): [number, number][] => {
  if (!hole.tap || !learning() || strokes.length < 1) return [];
  const key = `${hole.id}|${strokes.length}|${Math.round(vx * 4)}|${Math.round(vy * 4)}`;
  if (key !== aimKey) {
    aimKey = key;
    const from = hand(at);
    aimSpans = tapSpans(hole, { x: from.x, y: from.y, vx, vy }, 12).spans;
  }
  return aimSpans;
};
/** The band the mail is held back on, and the first breath of where it would go. */
const drawAim = (p: { vx: number; vy: number; power: number; len: number }, cr: Carrier, alpha: number) => {
  const from = hand(at);
  const hx = X(from.x);
  const hy = Y(from.y);
  const sp = Math.hypot(p.vx, p.vy) || 1;
  const full = p.power >= 0.999;
  // the band stretches with the finger, about half as far, and trembles when it can go no further
  const back = 8 + 62 * Math.min(1, p.len / PULL.full) + (full ? Math.sin(time * 70) * 1.2 : 0);
  const mx = hx - (p.vx / sp) * back;
  const my = hy - (p.vy / sp) * back;
  c.globalAlpha = alpha;
  // the band: thicker and hotter the harder the pull
  const col = full ? PAL.red : p.power > 0.66 ? PAL.redLight : PAL.gold;
  const n = Math.max(10, Math.round(back / 2.5));
  const w = 2 + p.power * 2;
  for (let i = 0; i <= n; i++) R(c, hx + ((mx - hx) * i) / n - w / 2 - 0.5, hy + ((my - hy) * i) / n - w / 2 - 0.5, w + 1, w + 1, PAL.ink);
  for (let i = 0; i <= n; i++) R(c, hx + ((mx - hx) * i) / n - w / 2, hy + ((my - hy) * i) / n - w / 2, w, w, col);
  drawMail(mx, my, cr, 0);
  // where it would go
  const preview: Trail = [];
  const fate = fly(hole, { x: from.x, y: from.y, vx: p.vx, vy: p.vy }, preview);
  const see = foresee();
  // after a miss on a hole still being learned: the stretch of the flight where a tap would deliver, in gold
  const spans = alpha >= 1 ? spansFor(p.vx, p.vy) : [];
  for (const [a, z] of spans) for (let i = Math.floor(a / 6); i <= Math.ceil(z / 6) && i < preview.length; i += 2) {
    const q = preview[i];
    if (!q) continue;
    c.globalAlpha = 0.55 + 0.35 * Math.sin(time * 9 + i * 0.4);
    dot(X(q.x), Y(q.y), 2, PAL.gold);
  }
  const first = spans[0];
  const firstQ = first ? preview[Math.min(preview.length - 1, Math.floor((first[0] + first[1]) / 12))] : undefined;
  if (firstQ) {
    c.globalAlpha = 1;
    label('TAP HERE', Math.max(40, Math.min(VW - 40, X(firstQ.x))), Math.max(30, Y(firstQ.y) - 16), '#ffe9a0', 2, 'center');
  }
  const stop = see.toHit ? (hopsOf(preview)[0] ?? preview.length) : preview.length;
  let gone = 0;
  let next = 1.3;
  let prev = from;
  let lastX = hx;
  let lastY = hy;
  let dirX = p.vx / sp;
  let dirY = p.vy / sp;
  const endAt = Math.min(preview.length, stop + 1, Math.round(see.seconds * 40));
  for (let i = 0; i < endAt; i++) {
    const q = preview[i];
    if (!q) break;
    const step = Math.hypot(q.x - prev.x, q.y - prev.y);
    gone += step;
    if (step > 0.0001) {
      dirX = (q.x - prev.x) / step;
      dirY = (q.y - prev.y) / step;
    }
    prev = q;
    if (gone > see.cells) break;
    if (gone < next) continue;
    next += 0.7;
    c.globalAlpha = alpha * (1 - (gone / see.cells) * 0.35);
    lastX = X(q.x);
    lastY = Y(q.y);
    dot(lastX, lastY, 2, '#fff6dc');
  }
  // an arrowhead on the last dot: which way it is heading when the dots run out
  if (gone > 2) {
    c.globalAlpha = alpha;
    for (let i = 1; i <= 3; i++) {
      dot(lastX + dirX * 6 - dirX * i * 2.5 - dirY * i * 2.5, lastY + dirY * 6 - dirY * i * 2.5 + dirX * i * 2.5, 1, '#fff6dc');
      dot(lastX + dirX * 6 - dirX * i * 2.5 + dirY * i * 2.5, lastY + dirY * 6 - dirY * i * 2.5 - dirX * i * 2.5, 1, '#fff6dc');
    }
    dot(lastX + dirX * 6, lastY + dirY * 6, 1.5, '#ffffff');
  }
  // a throw that would leave the picture for good says so before it is thrown
  const exit = preview[preview.length - 1];
  if (fate.end === 'lost' && alpha >= 1 && exit) {
    // said where it would leave the picture, with a cross on the spot
    const gx = Math.max(30, Math.min(VW - 30, X(exit.x)));
    const gy = Math.max(40, Math.min(VH - 30, Y(exit.y)));
    c.globalAlpha = 0.75 + 0.25 * Math.sin(time * 12);
    for (let i = -4; i <= 4; i++) {
      R(c, gx + i - 1, gy + i - 1, 2, 2, PAL.red);
      R(c, gx + i - 1, gy - i - 1, 2, 2, PAL.red);
    }
    label('LOST THIS WAY', Math.max(60, Math.min(VW - 60, gx)), gy - 22, '#ff8a70', 2, 'center');
  }
  c.globalAlpha = alpha;
  // strength as a bar that fills: it reads at a glance, where a number had to be read
  const bx = hx - (p.vx / sp) * 4 - 16;
  const by = hy - 38;
  R(c, bx - 1, by - 1, 34, 7, 'rgba(20,16,28,0.8)');
  R(c, bx, by, 32, 5, '#5a4a3a');
  R(c, bx, by, 32 * p.power, 5, full ? PAL.red : p.power > 0.66 ? PAL.redLight : PAL.gold);
  if (full) label('MAX', bx + 16, by - 13, '#ffb4a0', 2, 'center');
  c.globalAlpha = 1;
};

const finger = (px: number, py: number, down: boolean, alpha: number) => {
  c.globalAlpha = alpha * 0.9;
  disc(c, px, py, down ? 9 : 11, 'rgba(20,16,28,0.85)');
  disc(c, px, py, down ? 7 : 9, '#fff6dc');
  disc(c, px, py, down ? 4 : 6, down ? PAL.gold : '#ffffff');
  c.globalAlpha = 1;
};
/** A finger that shows the one gesture: touch, pull back, let go. It loops until the first real throw. */
const drawGhost = () => {
  const cr = mail();
  if (drag.on || flight || won || cover || replay || time > ghostUntil || time < ghostFrom) return;
  const k = ((time - ghostFrom) % 2.6) / 2.6;
  // in the middle of the picture, and always pulling away from the jar
  const jar = mouths(hole)[0];
  const side = jar && jar.x < at.x ? -1 : 1;
  const a = { x: VW / 2 + side * 20, y: 330 };
  const z = { x: a.x - side * 78, y: a.y + 78 };
  const m = k < 0.12 ? 0 : k < 0.55 ? (k - 0.12) / 0.43 : 1;
  const e = m * m * (3 - 2 * m);
  const fx = a.x + (z.x - a.x) * e;
  const fy = a.y + (z.y - a.y) * e;
  const fade = k < 0.08 ? k / 0.08 : k > 0.86 ? Math.max(0, (1 - k) / 0.14) : 1;
  if (k < 0.72) {
    const len = Math.hypot(a.x - fx, a.y - fy);
    for (let i = 0; i < 12; i++) R(c, a.x + ((fx - a.x) * i) / 12 - 1, a.y + ((fy - a.y) * i) / 12 - 1, 2, 2, 'rgba(255,246,220,0.7)');
    disc(c, a.x, a.y, 3, 'rgba(255,246,220,0.8)');
    if (len >= DEAD) {
      const power = Math.min(1, len / PULL.full) ** PULL.ease;
      drawAim({ vx: ((a.x - fx) / len) * arm() * power, vy: ((a.y - fy) / len) * arm() * power, power, len }, cr, fade);
    }
    finger(fx, fy, k > 0.1, fade);
  } else finger(fx, fy, false, fade * 0.6);
  label(k < 0.72 ? 'PULL BACK' : 'LET GO', VW / 2, 250, '#ffffff', 3, 'center');
};

const button = (id: string, s: string, x: number, y: number, w: number, h: number, hot: boolean, reach = 5) => {
  R(c, x, y + 2, w, h, PAL.ink);
  R(c, x, y, w, h - 1, hot ? PAL.red : '#5a3a24');
  R(c, x, y, w, 1.5, hot ? PAL.redLight : '#7a5236');
  R(c, x + 1, y + h - 3, w - 2, 2, hot ? PAL.redDark : '#3a2416');
  ink(c, s, x + w / 2, y + (h - 1) / 2 - 5, hot ? '#ffe9a0' : PAL.paper, 2, 'center');
  btns.push({ id, x: x - 4, y: y - reach, w: w + 8, h: h + reach * 2 });
};
/** A stamp: the thing in the world, and the same thing (or its empty place, perforated and greyed) on the slip. */
const stampArt = (px: number, py: number, have: boolean, s = 1) => {
  const w = 12 * s;
  const h = 14 * s;
  if (have) {
    for (let i = 0; i < 4; i++) {
      R(c, px - s + i * 4 * s, py - s, 2 * s, h + 2 * s, '#fbf6ea');
      R(c, px - s, py - s + i * 4.4 * s, w + 2 * s, 2 * s, '#fbf6ea');
    }
    R(c, px, py, w, h, '#fbf6ea');
    R(c, px + s, py + s, w - 2 * s, h - 2 * s, PAL.red);
    R(c, px + 3 * s, py + 3 * s, w - 6 * s, 5 * s, PAL.gold);
    R(c, px + 3 * s, py + 10 * s, w - 6 * s, s, '#fbf6ea');
  } else {
    // an empty place for it: dashes round the same shape, and the same picture in grey
    for (let i = 0; i < w; i += 3) {
      R(c, px + i, py, 2, 1, '#8a7a60');
      R(c, px + i, py + h - 1, 2, 1, '#8a7a60');
    }
    for (let i = 0; i < h; i += 3) {
      R(c, px, py + i, 1, 2, '#8a7a60');
      R(c, px + w - 1, py + i, 1, 2, '#8a7a60');
    }
    R(c, px + 3 * s, py + 3 * s, w - 6 * s, 5 * s, '#d2c4a2');
    R(c, px + 3 * s, py + 10 * s, w - 6 * s, s, '#d2c4a2');
  }
};
/** Where the courier is on his way to the mail. He follows the way the mail went, so he never passes through a wall. */
const whereCourier = (): { air: boolean; walk: boolean; k: number } => {
  const t = trip;
  const want = at.hang ? 1.9 : 0;
  if (!t || time < t.t0) {
    if (!t) {
      seen.x = at.x;
      seen.y = at.y;
      seen.off = want;
    }
    return { air: false, walk: false, k: 0 };
  }
  const k = Math.min(1, (time - t.t0) / t.dur);
  if (k >= 1) {
    trip = null;
    seen.x = at.x;
    seen.y = at.y;
    seen.off = want;
    return { air: false, walk: false, k: 1 };
  }
  const e = k * k * (3 - 2 * k);
  const off0 = t.hang0 ? 1.9 : 0;
  seen.off = off0 + (want - off0) * e;
  if (!t.wing) {
    seen.x = t.from.x + (at.x - t.from.x) * e;
    seen.y = t.from.y + (at.y - t.from.y) * e;
    return { air: false, walk: true, k };
  }
  const q = t.pts[Math.min(t.pts.length - 1, Math.floor(e * (t.pts.length - 1)))] ?? at;
  const a = Math.min(1, k / 0.18);
  const z = Math.max(0, (k - 0.78) / 0.22);
  const mx = t.from.x + (q.x - t.from.x) * a;
  const my = t.from.y + (q.y - t.from.y) * a;
  seen.x = mx + (at.x - mx) * z;
  seen.y = my + (at.y - my) * z;
  return { air: true, walk: false, k };
};

const draw = () => {
  btns = [];
  const since = time - wonAt;
  const sk = time - shakeAt < 0.22 ? shakeBy * (1 - (time - shakeAt) / 0.22) : 0;
  c.save();
  if (sk > 0) c.translate(Math.round(Math.sin(time * 90) * sk), Math.round(Math.cos(time * 70) * sk));
  c.drawImage(bgCanvas, 0, 0);
  drawZones();
  if (hole.place === 'sea') {
    for (let i = 0; i < 22; i++) {
      const k = (time * 0.12 + hash(i, 1)) % 1;
      c.globalAlpha = 0.35;
      R(c, hash(i, 2) * VW + Math.sin(time + i) * 3, VH * (1 - k), 2, 2, '#dff6ff');
    }
    c.globalAlpha = 1;
  }
  // dust still falling into a chasm: the eye is drawn to where the mail must not go
  for (let x = 0; x < W; x++) if (cell(hole, x, H - 1) === 'x') for (let i = 0; i < 2; i++) {
    const k = (time * 0.22 + hash(x, i + 3)) % 1;
    c.globalAlpha = 0.6 * (1 - k);
    R(c, X(x) + 2 + hash(x, i) * 11, Y(H - 6) + k * 5 * U, 1.5, 2.5, '#c4c7ce');
  }
  c.globalAlpha = 1;
  // jars: the mouth is ringed while the mail is about to go in; fed, they swell and chew
  const chew = won && since < 1.1 ? (Math.sin(since * 22) > 0 ? 0.1 : 0.02) : 0;
  const bulge = won && since < 0.3 ? 1 + 0.22 * Math.sin((since / 0.3) * Math.PI) : 1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const ch = cell(hole, x, y);
    if (ch !== 'a' && ch !== 'v') continue;
    // a jar that has just been missed flinches
    const flinch = time - missAt < 0.5 ? Math.sin(((time - missAt) / 0.5) * Math.PI) : 0;
    c.save();
    c.translate(X(x) + U / 2 + Math.sin(time * 60) * flinch * 1.5, Y(y) + U / 2);
    c.scale(bulge * (1 - flinch * 0.12), (ch === 'v' ? -bulge : bulge) * (1 + flinch * 0.08));
    paintJar(c, -U / 2, -U / 2, won, chew, flinch > 0 || (time + x) % 4.2 < 0.15, time);
    c.restore();
    if (ch === 'v') {
      // a jar that hangs mouth down: its chain above, its dark mouth below, and arrows that say the way in is up
      R(c, X(x) + 7, Y(y) - 5, 2, 6, PAL.goldDark);
      R(c, X(x) + 6, Y(y) - 2, 4, 2, PAL.gold);
      R(c, X(x) + 3, Y(y + 1) - 1, 10, 3, 'rgba(8,10,18,0.9)');
      if (!won) for (let i = 0; i < 2; i++) {
        const k = (time * 1.2 + i * 0.5) % 1;
        c.globalAlpha = 0.9 * (1 - k);
        const ay = Y(y + 1) + 16 - k * 10;
        for (let j = 0; j < 4; j++) {
          R(c, X(x) + 8 - j - 1, ay + j, 2, 2, '#fff6dc');
          R(c, X(x) + 8 + j - 1, ay + j, 2, 2, '#fff6dc');
        }
      }
      c.globalAlpha = 1;
    }
  }
  if (flight?.near) for (const m of mouths(hole)) {
    const k = (time * 3) % 1;
    c.globalAlpha = 1 - k;
    ring(X(m.x), Y(m.y), 22 - k * 14, '#ffe9a0', 18, 2);
    c.globalAlpha = 1;
  }
  if (won && since < 0.55) for (const m of mouths(hole)) {
    c.globalAlpha = 1 - since / 0.55;
    ring(X(m.x), Y(m.y), 8 + since * 150, '#ffe9a0', 34, 3);
    ring(X(m.x), Y(m.y), 4 + since * 90, '#ffffff', 22, 2);
    c.globalAlpha = 1;
  }
  // stamps still to be picked up: a thing to fly the mail through, and it says so until the first throw
  hole.stamps?.forEach((q, n) => {
    if (stamps.has(n)) return;
    const wink = time - stampMiss < 0.6 ? 1 + 0.35 * Math.sin(((time - stampMiss) / 0.6) * Math.PI) : 1;
    const sx = X(q.x);
    const sy = Y(q.y) + Math.sin(time * 2 + n) * 1.5;
    c.globalAlpha = 0.25 + 0.2 * Math.sin(time * 3);
    ring(sx, sy, 15, '#ffe9a0', 16, 2);
    c.globalAlpha = 1;
    c.save();
    c.translate(sx, sy);
    c.scale(wink, wink);
    stampArt(-7, -8, true, 1.2);
    c.restore();
    if ((time * 0.7 + n) % 1 < 0.12) R(c, sx + 3, sy - 7, 2, 5, '#ffffff');
    if (strokes.length === 0 && !won) label('BONUS', sx, sy + 14, '#ffe9a0', 2, 'center');
    // once, when the hole opens: a spark from the stamp to its empty place on the slip
    const t = time - loadedAt - 0.8;
    if (t > 0 && t < 1.1) {
      const k = t / 1.1;
      const e = k * k * (3 - 2 * k);
      const tx = slot.x + 6;
      const ty = slot.y + 7;
      for (let i = 0; i < 5; i++) {
        const kk = Math.max(0, e - i * 0.04);
        c.globalAlpha = 1 - i * 0.18;
        R(c, sx + (tx - sx) * kk - 2, sy + (ty - sy) * kk - 40 * Math.sin(kk * Math.PI) - 2, 4 - i * 0.5, 4 - i * 0.5, i ? PAL.gold : '#ffffff');
      }
      c.globalAlpha = 1;
    }
  });
  // the last two flights stay as dotted lines: how it got there, readable on any sky
  for (let n = trails.length - 1; n >= 0; n--) {
    const tr = trails[n];
    if (!tr) continue;
    c.globalAlpha = n === 0 ? 0.9 : 0.4;
    for (let i = 2; i < tr.t.length; i += 3) {
      const q = tr.t[i];
      if (q) dot(X(q.x), Y(q.y), 1, n === 0 ? '#fff6dc' : '#d8d2c0');
    }
    const z = tr.t[tr.t.length - 1];
    if (z && tr.end !== 'in') {
      const zx = Math.max(6, Math.min(VW - 6, X(z.x)));
      const zy = Math.max(28, Math.min(VH - 6, Y(z.y)));
      for (let i = -3; i <= 3; i++) {
        R(c, zx + i - 1, zy + i - 1, 2, 2, tr.end === 'lost' ? PAL.red : '#fff6dc');
        R(c, zx + i - 1, zy - i - 1, 2, 2, tr.end === 'lost' ? PAL.red : '#fff6dc');
      }
    }
  }
  c.globalAlpha = 1;
  // the courier goes to where the mail lies, the way the mail went
  const go = whereCourier();
  const moving = go.air || go.walk || (trip !== null && time < trip.t0);
  // the mail lies where it landed until he gets to it: flattened for an instant by the landing
  if (lie && moving) {
    const k = (time - lie.t0) / 0.16;
    const sq = k < 1 ? 1 - 0.45 * Math.sin(k * Math.PI) : 1;
    drawMailScaled(X(lie.x), Y(lie.y) + (lie.up ? -1 : 1) * (1 - sq) * 5, lie.c, 2 - sq, sq);
  } else if (!moving) lie = null;
  const cr = mail();
  const idle = time - lastActed;
  const moon = hole.place === 'moon';
  // idle life: a slow float on the Moon, a small hop now and then, a glance over the shoulder
  const bob = !moving && !drag.on && !won ? (moon ? Math.abs(Math.sin(time * 1.3)) * 3 : hole.place === 'sea' ? Math.sin(time * 1.7) * 1 : 0) : 0;
  // the courier joins in: a run of hops on a delivery (higher and slower on the Moon, a slow float in the sea), bigger for an ace
  const joy = strokes.length === 1 ? 1.5 : 1;
  const cheer = won && since < 2 ? Math.abs(Math.sin(since * (moon ? 4.5 : hole.place === 'sea' ? 5.5 : 9))) * (moon ? 16 : 10) * joy * (1 - since / 2) : 0;
  const hop = cheer > 0 ? cheer : !moving && !drag.on && idle > 3 && idle % 3.4 < 0.18 ? 2.5 : 0;
  const arc = go.air ? 0 : go.walk ? Math.abs(Math.sin(go.k * Math.PI * 3)) * 2 : 0;
  const footY = seen.y + seen.off;
  const jar = mouths(hole)[0];
  const glance = !moving && !drag.on && !won && idle > 5 && idle % 6.2 < 0.7;
  const toJar = jar && jar.x < seen.x - 0.5 ? -1 : 1;
  const facing = drag.on ? (drag.x > drag.sx ? -1 : 1) : go.air || go.walk ? (at.x < seen.x - 0.05 ? -1 : 1) : glance ? -toJar : toJar;
  const sad = gag && !won ? Math.sin(((time - gag.t0) / GAG) * Math.PI) : 0;
  const py = Y(footY) - hop - bob - arc + sad * 1.5;
  const px = X(seen.x);
  const lean = drag.on ? 0 : go.air ? facing * 0.25 : !moving && !won ? Math.sin(time * 0.9) * 0.04 : 0;
  paintPigeon(c, { x: px, y: py, facing: won && since < 2 ? (Math.sin(since * 7) > 0 ? 1 : -1) : facing, squash: 0, lean, phase: time, moving: go.walk, grounded: !go.air && !at.hang && !(won && since < 2) && seen.off < 0.2, mounted: false, charging: drag.on && !!pull(), kite: false, climbing: false });
  if (go.air) {
    // wings out, beating, while he flies to it
    const beat = Math.sin(time * 34) > 0;
    R(c, px - 13, py - 16 + (beat ? -6 : 3), 8, 3, '#8f97a3');
    R(c, px + 5, py - 16 + (beat ? -6 : 3), 8, 3, '#8f97a3');
    R(c, px - 15, py - 15 + (beat ? -8 : 5), 4, 2, '#c9cfd8');
    R(c, px + 11, py - 15 + (beat ? -8 : 5), 4, 2, '#c9cfd8');
    if (time - lastFlap > 0.16) {
      lastFlap = time;
      sfx.flap(pid());
    }
  } else if (won && since < 2) {
    // wings up for the delivery
    R(c, px - 13, py - 24, 3, 9, '#8f97a3');
    R(c, px + 10, py - 24, 3, 9, '#8f97a3');
    R(c, px - 15, py - 28, 3, 6, '#c9cfd8');
    R(c, px + 12, py - 28, 3, 6, '#c9cfd8');
  }
  if (hole.place !== 'tang') {
    // a glass helmet for places with nothing to breathe
    const hx = px;
    const hy = py - 21;
    c.globalAlpha = 0.28;
    disc(c, hx + 1, hy, 9, '#dff6ff');
    c.globalAlpha = 0.8;
    R(c, hx - 5 + Math.sin(time * 0.8) * 1.5, hy - 8, 4, 1.5, '#ffffff');
    c.globalAlpha = 1;
    if (hole.place === 'sea') for (let i = 0; i < 2; i++) {
      const k = (time * 0.5 + i * 0.5) % 1;
      c.globalAlpha = 0.7 * (1 - k);
      R(c, hx + 8 + Math.sin(k * 9 + i) * 2, hy - 8 - k * 26, 2, 2, '#dff6ff');
    }
    c.globalAlpha = 1;
  }
  // what he is about to send is in his hand (tossed a little when he has been kept waiting), so each carrier is seen before it is thrown
  if (!flight && !won && !moving && !drag.on && !cover) {
    const toss = idle > 2.5 ? Math.max(0, Math.sin(time * 5)) * 4 : 0;
    drawMail(px + facing * 9, py - 12 - toss, cr, toss * 0.2);
  }
  if (gag && !won) label('?!', px + 14, py - 44 - sad * 5, '#ff8a70', 2, 'center');
  if (flight) drawFlight(flight);
  drawMiss();
  if (dropped) {
    // what the mail let go of at the tap: the stone goes down, the cork goes up
    const t = time - dropped.t0;
    if (t > 1.6) dropped = null;
    else if (dropped.kind === 'stone') {
      c.globalAlpha = Math.max(0, 1 - t / 1.6);
      stoneArt(X(dropped.x), Y(dropped.y) + 8 + t * 60 + t * t * 40);
      c.globalAlpha = 1;
    } else {
      c.globalAlpha = Math.max(0, 1 - t / 1.2);
      R(c, X(dropped.x) - 1.5 + Math.sin(t * 9) * 3, Y(dropped.y) - 8 - t * 70, 3, 3, '#8a5a34');
      c.globalAlpha = 1;
    }
  }
  if (gag) drawGag(gag);
  for (const k of bits) {
    const t = time - k.t0;
    if (t < 0 || t > k.life) continue;
    c.globalAlpha = 1 - t / k.life;
    R(c, k.x + k.vx * t, k.y + k.vy * t + 0.5 * k.g * t * t, k.s, k.s, k.col);
  }
  c.globalAlpha = 1;
  bits = bits.filter((k) => time - k.t0 <= k.life);
  // the ring a tap sends out, and the word it shouts
  if (ringAt) {
    const k = (time - ringAt.t0) / 0.45;
    if (k >= 1) ringAt = null;
    else {
      c.globalAlpha = 1 - k;
      ring(ringAt.x, ringAt.y, 10 + k * 70, ringAt.col, 40, 3);
      ring(ringAt.x, ringAt.y, 6 + k * 40, '#ffffff', 28, 2);
      c.globalAlpha = 1;
    }
  }
  if (shout) {
    const k = (time - shout.t0) / 0.9;
    if (k >= 1) shout = null;
    else {
      const sc = k < 0.1 ? shout.big + 1 : shout.big;
      c.globalAlpha = k > 0.7 ? Math.max(0, (1 - k) / 0.3) : 1;
      const half = inkWidth(shout.s, sc) / 2 + 4;
      label(shout.s, Math.max(half, Math.min(VW - half, shout.x)), shout.y - k * 16, shout.col, sc, 'center');
      c.globalAlpha = 1;
    }
  }
  // delivered: the score is said at the jar the moment it happens, before the card
  if (won && since < 1.6 && jar) {
    const e = Math.min(1, since / 0.18);
    const ace = strokes.length === 1;
    c.globalAlpha = since > 1.3 ? Math.max(0, (1.6 - since) / 0.3) : 1;
    const word = scoreWord(strokes.length).toUpperCase();
    const sc = (ace ? 5 : 3) - (e < 1 ? 1 : 0);
    const wx = Math.max(inkWidth(word, sc) / 2 + 6, Math.min(VW - inkWidth(word, sc) / 2 - 6, X(jar.x)));
    const wy = Math.max(34, Math.min(VH - 60, Y(jar.y) + (jar.up ? -56 : 34) - since * 10));
    label(word, wx, wy, strokes.length <= par ? '#ffe9a0' : '#ffffff', sc, 'center');
    c.globalAlpha = 1;
  }
  // the pull: where the finger went down, how far a full pull is, the band the mail is held back on, the way it would go
  const p = drag.on ? pull() : null;
  if (drag.on) {
    // how far a full pull is: a short arc ahead of the finger, not a ring that could be taken for a flight
    const far = Math.atan2(drag.y - drag.sy, drag.x - drag.sx);
    if (p) for (let i = -5; i <= 5; i++) {
      c.globalAlpha = 0.7 - Math.abs(i) * 0.1;
      R(c, drag.sx + Math.cos(far + i * 0.045) * PULL.full - 1, drag.sy + Math.sin(far + i * 0.045) * PULL.full - 1, 2, 2, p.power >= 0.999 ? '#ffb4a0' : '#fff6dc');
    }
    c.globalAlpha = 1;
    for (let i = 1; i < 10; i++) R(c, drag.sx + ((drag.x - drag.sx) * i) / 10 - 0.75, drag.sy + ((drag.y - drag.sy) * i) / 10 - 0.75, 1.5, 1.5, 'rgba(255,246,220,0.55)');
    disc(c, drag.sx, drag.sy, 4, 'rgba(20,16,28,0.6)');
    disc(c, drag.sx, drag.sy, 3, 'rgba(255,246,220,0.9)');
  }
  if (p) drawAim(p, cr, 1);
  drawGhost();
  const after = won && !replay && since > CARD_AT; // the round is over and it is the player's own
  if (cover) drawDemo();
  c.restore();
  drawEdges();
  if (time - flashAt < 0.35) {
    c.globalAlpha = 0.55 * (1 - (time - flashAt) / 0.35);
    R(c, 0, 0, VW, VH, '#fff6d8');
    c.globalAlpha = 1;
  }
  if (cover) drawCover();
  else drawSlip();
  if (after && view === 'spots') drawDots();
  if (after && view === 'card') drawCard(since - CARD_AT);
  if (after) drawTabs();
  placeDom(after);
};
/** The celebration has the picture to itself for this long before the card comes up. */
const CARD_AT = 1.6;
/** An edge of the picture with nothing on it lets mail out for good: it is marked in the red of a lost throw. */
const drawEdges = () => {
  const tick = (x: number, y: number, w: number, h: number, n: number) => {
    c.globalAlpha = 0.5 + 0.25 * Math.sin(time * 3 + n * 0.7);
    R(c, x, y, w, h, n % 2 ? PAL.red : PAL.redLight);
  };
  for (let y = 0; y < H; y++) {
    if (cell(hole, 0, y) === '.') tick(0, y * U + 3, 3, U - 6, y);
    if (cell(hole, W - 1, y) === '.') tick(VW - 3, y * U + 3, 3, U - 6, y);
  }
  c.globalAlpha = 1;
};
/** The mail in the air: the thing itself, the ring that asks for the tap, and (while the hole is being learned) the stretch where a tap delivers. */
const drawFlight = (f: Flight) => {
  const q = f.trail[Math.min(f.trail.length - 1, Math.floor(f.i))];
  if (!q) return;
  const px = X(q.x);
  const py = Y(q.y);
  const step = f.i * 6;
  const canTap = !!hole.tap && f.tap === 0 && !replay;
  if (canTap) {
    // the stretch ahead where a tap delivers
    for (const [a, z] of f.spans) for (let i = Math.max(Math.floor(a / 6), Math.floor(f.i) + 1); i <= Math.ceil(z / 6) && i < f.trail.length; i += 2) {
      const g = f.trail[i];
      if (!g) continue;
      c.globalAlpha = 0.6 + 0.3 * Math.sin(time * 10 + i * 0.5);
      dot(X(g.x), Y(g.y), 2, PAL.gold);
    }
    c.globalAlpha = 1;
  }
  // after the tap the trail it leaves is drawn in gold, so the two halves of the flight read apart
  if (f.tap > 0 && f.shown) for (let i = Math.floor(f.tap / 6); i < f.i; i += 2) {
    const g = f.trail[i];
    if (g) dot(X(g.x), Y(g.y), 1, PAL.gold);
  }
  const pop = f.shown && time - f.tapAt < 0.25 ? 1 + 0.6 * Math.sin(((time - f.tapAt) / 0.25) * Math.PI) : 1;
  c.save();
  c.translate(px, py);
  c.scale(pop, pop);
  drawMail(0, 0, mailAt(f), f.shown ? 0 : f.i * 0.5);
  c.restore();
  if (canTap) {
    const hot = f.spans.some(([a, z]) => step >= a - 3 && step <= z + 3);
    const col = hot ? PAL.gold : hole.place === 'tang' ? '#fff6dc' : '#ffffff';
    const r = (hot ? 15 : 13) + Math.sin(time * (hot ? 22 : 12)) * (hot ? 3 : 2);
    ring(px, py, r + 1, 'rgba(20,16,28,0.7)', 22, 3);
    ring(px, py, r, col, 22, 2);
    // the ring carries the word while the tap is still new to this player
    if (tapsKnown() < 3) label(hot ? 'TAP!' : 'TAP', px, py - r - 15, hot ? '#ffe9a0' : '#ffffff', hot ? 3 : 2, 'center');
  } else if (f.trail.length - f.i > 50 && (f.tap > 0 ? time - f.tapAt > 1.1 : time - f.t0 > 1.6)) {
    c.globalAlpha = 0.85;
    label(holding ? 'FASTER >>' : 'HOLD TO HURRY', VW / 2, VH - 76, '#ffffff', 2, 'center');
    c.globalAlpha = 1;
  }
};
/** A flight that went past the mouth without going in gets its own small moment. */
const drawMiss = () => {
  if (time - missAt >= 0.9 || won) return;
  const jar = mouths(hole)[0];
  if (!jar) return;
  c.globalAlpha = Math.min(1, (0.9 - (time - missAt)) / 0.3);
  label('SO CLOSE', Math.max(50, Math.min(VW - 50, X(jar.x))), Math.max(34, Y(jar.y) + (jar.up ? -40 : 30) - (time - missAt) * 12), '#ffb4a0', 3, 'center');
  c.globalAlpha = 1;
};

/** The slip of paper along the top: throws against par, the stamp or its empty place, the best so far, sound, retry. */
const slot = { x: 0, y: 6 };
const drawSlip = () => {
  const best = bests[hole.id];
  const n = `${strokes.length}`;
  const pn = `${par}`;
  const bw = best ? inkWidth(`BEST ${best.n}`, 2) + 8 : 0;
  const sw = 8 + inkWidth('THROWS', 2) + 5 + inkWidth(n, 3) + 10 + inkWidth('PAR', 2) + 5 + inkWidth(pn, 3) + 6 + (hole.stamps?.length ? 20 : 0) + bw;
  R(c, 4, 3, sw, 22, PAL.paper);
  R(c, 4, 3, 2, 22, PAL.red);
  R(c, 4, 24, sw, 1, PAL.paperShade);
  let x = 11;
  const over = strokes.length > par;
  ink(c, 'THROWS', x, 10, PAL.line, 2);
  x += inkWidth('THROWS', 2) + 5;
  ink(c, n, x, 6, over ? PAL.red : PAL.line, 3);
  x += inkWidth(n, 3) + 10;
  ink(c, 'PAR', x, 10, '#6d5f4a', 2);
  x += inkWidth('PAR', 2) + 5;
  ink(c, pn, x, 6, '#6d5f4a', 3);
  x += inkWidth(pn, 3) + 8;
  if (hole.stamps?.length) {
    slot.x = x;
    const have = stamps.size >= hole.stamps.length;
    const pop = have && time - stampAt < 0.35 ? 1 + 0.5 * Math.sin(((time - stampAt) / 0.35) * Math.PI) : 1;
    c.save();
    c.translate(x + 6, 14);
    c.scale(pop, pop);
    stampArt(-6, -7, have);
    c.restore();
    x += 18;
  }
  if (best) ink(c, `BEST ${best.n}`, x + 2, 10, '#8a7a60', 2);
  // sound on or off: remembered
  const mx = VW - 26;
  R(c, mx, 5, 22, 20, PAL.ink);
  R(c, mx, 3, 22, 20, '#5a3a24');
  R(c, mx, 3, 22, 1.5, '#7a5236');
  R(c, mx + 4, 10, 4, 6, PAL.paper);
  R(c, mx + 8, 8, 2, 10, PAL.paper);
  R(c, mx + 10, 6, 2, 14, PAL.paper);
  if (isMuted()) for (let i = 0; i < 6; i++) {
    R(c, mx + 13 + i, 10 + i, 1.5, 1.5, '#ff8a70');
    R(c, mx + 18 - i, 10 + i, 1.5, 1.5, '#ff8a70');
  } else {
    R(c, mx + 14, 10, 1.5, 6, PAL.gold);
    R(c, mx + 17, 8, 1.5, 10, PAL.gold);
  }
  btns.push({ id: 'mute', x: mx - 4, y: 0, w: 30, h: 44 });
  if (replay) {
    // a replay is only watched: the way back, and (when it is over) the way to see it again
    button('back', 'BACK', VW - 82, 3, 50, 21, replay.done && Math.sin(time * 6) > 0, 12);
    if (replay.done) button('again', 'AGAIN', VW - 142, 3, 54, 21, false, 12);
    return;
  }
  if (strokes.length > 0 && !won && !flight) button('again', 'RETRY', VW - 88, 3, 56, 21, false, 12);
  // the trick is never pushed at the player: after a struggle it can be asked for
  if (!won && !flight && hinted() === 1 && (tries[hole.id] ?? 0) >= par + 4) button('trick', 'TRICK?', VW - 144, 3, 52, 21, false, 12);
};

/** The result, on the picture and out of the way of the jar: throws against par, the stamp, the time in the air, the best, what is still to chase, and the ways on. */
const cardH = (): number => 182 + (isToday() ? 16 : 0);
/** What must stay in view when the game speaks or shows a card: the jar and the courier, in art units down the picture. */
const busy = (): number[] => {
  const jar = mouths(hole)[0];
  return [jar ? jar.y * U : 320, (seen.y + seen.off) * U - 12];
};
/** The note goes to the foot of the picture when the courier (or, at the end, the jar) is at the top of it. */
const noteLow = (): boolean => (won ? busy().some((q) => q < 170) : (seen.y + seen.off) * U < 170);
/** Where the note lies on the picture just now, in art units from the top: [top, bottom], or null when it is not showing. */
const noteBox = (): [number, number] | null => {
  if (!noteEl || noteEl.hidden) return null;
  const st = canvas.getBoundingClientRect();
  const r = noteEl.getBoundingClientRect();
  if (st.height <= 0 || r.height <= 0) return null;
  return [((r.top - st.top) / st.height) * VH, ((r.bottom - st.top) / st.height) * VH];
};
/** The best place down the picture for a plate `h` tall: clear of the note, and as far as can be from the jar and the courier. */
const clearY = (h: number, foot: number): number => {
  const b0 = busy();
  const n = noteBox();
  let best = 236;
  let room = -Infinity;
  for (let y = 30; y <= VH - foot - h; y += 10) {
    const over = n ? Math.max(0, Math.min(y + h, n[1] + 4) - Math.max(y, n[0] - 4)) : 0;
    const d = Math.min(...b0.map((q) => Math.abs(q - (y + h / 2)))) - over * 6;
    if (d > room) {
      room = d;
      best = y;
    }
  }
  return best;
};
const cardY = (): number => clearY(cardH(), 38);
const drawCard = (t: number) => {
  const CARD_H = cardH();
  const y0 = cardY();
  const e = Math.min(1, t / 0.35);
  const y = y0 + (1 - e * (2 - e)) * 60;
  const x = 24;
  const w = VW - 48;
  const all = hole.stamps?.length ?? 0;
  const ace = strokes.length === 1;
  const perfect = ace && stamps.size >= all;
  c.globalAlpha = Math.min(1, t / 0.2);
  R(c, x + 3, y + 3, w, CARD_H, 'rgba(20,16,28,0.45)');
  R(c, x, y, w, CARD_H, PAL.paper);
  R(c, x, y, w, 3, PAL.red);
  R(c, x, y + CARD_H - 3, w, 3, PAL.red);
  if (ace) {
    R(c, x, y + 3, w, 30, '#fbe7a8');
    for (let i = 0; i < 2; i++) {
      const sx = i ? x + w - 22 : x + 22;
      const tw = Math.sin(time * 6 + i) > 0 ? 1 : 0;
      R(c, sx - 6 - tw, y + 17, 12 + tw * 2, 2, PAL.goldDark);
      R(c, sx - 1, y + 12 - tw, 2, 12 + tw * 2, PAL.goldDark);
      R(c, sx - 3, y + 15, 6, 6, PAL.gold);
    }
  }
  ink(c, perfect ? 'PERFECT ACE' : ace ? 'ACE!' : 'DELIVERED', VW / 2, y + 9, PAL.red, perfect ? 3 : 4, 'center');
  // one envelope per throw, counted out; throws past par are red
  const n = strokes.length;
  const shown = Math.min(n, Math.floor(t / 0.16) + 1);
  const cols = Math.min(n, 12);
  const ex = VW / 2 - (cols * 16) / 2;
  for (let i = 0; i < Math.min(shown, 12); i++) {
    R(c, ex + i * 16, y + 38, 13, 9, i >= par ? PAL.redDark : PAL.line);
    R(c, ex + i * 16 + 1, y + 39, 11, 7, i >= par ? '#f3c0b0' : '#fffaf0');
    R(c, ex + i * 16 + 5, y + 42, 3, 2, PAL.red);
  }
  const air = mine ? airTime(retrace(mine).steps) : '';
  ink(c, `${ace ? 'ONE THROW' : `${n} THROWS · ${scoreWord(n)}`} · ${air} S IN THE AIR`, VW / 2, y + 53, PAL.line, 2, 'center');
  const got = all ? (stamps.size >= all ? 'STAMP TAKEN' : 'STAMP MISSED') : '';
  const best = bests[hole.id];
  const bestLine = newBest ? 'NEW BEST' : best ? `BEST ${best.n}` : '';
  const line = [got, bestLine].filter((k) => k).join(' · ');
  if (all) stampArt(VW / 2 - inkWidth(line, 2) / 2 - 12, y + 68, stamps.size >= all);
  ink(c, line, VW / 2 + (all ? 8 : 0), y + 71, stamps.size >= all ? PAL.redDark : '#5d5140', 2, 'center');
  // what is still to chase on this hole, or the run of aces it has kept going
  const aces = isToday() ? aceStreak() : 0;
  const chase = perfect ? (aces > 1 ? `${aces} ACES IN A ROW` : 'NOTHING LEFT TO PROVE HERE') : ace ? 'ACE. NOW WITH THE STAMP?' : best && best.n === 1 ? 'YOU HAVE ACED THIS ONE' : 'ONE THROW, ONE TAP IS AN ACE';
  R(c, x + 10, y + 88, w - 20, 16, perfect || ace ? '#fbe7a8' : PAL.paperShade);
  ink(c, chase, VW / 2, y + 91, PAL.redDark, 2, 'center');
  c.globalAlpha = 1;
  // the line on the letter is asked for here, when the letter has just arrived (the field itself is real type, laid over this row)
  const strip = isToday() ? 16 : 0;
  const by = y + CARD_H - 36 - strip;
  cardRow = e >= 1 ? by - 32 : -1;
  R(c, x + 10, by - 32, w - 20, 26, '#fffaf0');
  R(c, x + 10, by - 32, w - 20, 1, PAL.paperShade);
  R(c, x + 10, by - 7, w - 20, 1, PAL.line);
  button('again', 'AGAIN', x + 10, by, 62, 26, false, 6);
  button('copy', time - copied < 1.6 ? 'COPIED' : 'COPY COMMENT', x + 80, by, 110, 26, isToday(), 6);
  if (isToday()) button('album', 'ALBUM', x + w - 112, by, 102, 26, false, 6);
  else button('next', 'TODAY →', x + w - 112, by, 102, 26, true, 6);
  if (strip) {
    // what comes next, and when: the reason to come back
    const nx = HOLES.find((h) => h.id === today.nextHole);
    R(c, x, y + CARD_H - 19, w, 16, PAL.line);
    ink(c, `TOMORROW: ${SHORT[nx?.place ?? ''] ?? ''} · OPENS IN ${untilNext()}`, VW / 2, y + CARD_H - 16, '#ffe9a0', 2, 'center');
  }
};
let cardRow = -1; // where the letter's line sits on the card, in art units down the picture (or -1 while there is no card)

/** After a delivery: the result, where everyone's mail came down, and the board. */
const drawTabs = () => {
  const y = VH - 30;
  const w = 112;
  const tabs: [string, string, boolean][] = [['tab-card', 'RESULT', view === 'card' && sheet !== 'board'], ['tab-spots', 'EVERYONE', view === 'spots' && sheet !== 'board'], ['tab-board', 'BOARD', sheet === 'board']];
  R(c, 0, y - 4, VW, 34, 'rgba(20,16,28,0.55)');
  tabs.forEach(([id, s, on], i) => button(id, s, 6 + i * (w + 10), y, w, 24, on, 3));
};
/** Where everyone's mail came down on this hole: a dot for each throw that came to rest, a cross for each one lost. Only shown once the hole is done. */
const drawDots = () => {
  for (const d of dots) {
    if (d.end === 'in') continue;
    const px = X(d.x);
    const py = Y(d.y) + (d.hang ? 5 : -4);
    if (d.end === 'lost') {
      for (let i = -2; i <= 2; i++) {
        R(c, px + i - 1, py + i - 1, 2, 2, d.mine ? PAL.gold : PAL.red);
        R(c, px + i - 1, py - i - 1, 2, 2, d.mine ? PAL.gold : PAL.red);
      }
    } else if (d.mine) {
      dot(px, py, 3, PAL.gold);
      R(c, px - 1, py - 1, 2, 2, '#ffffff');
    } else dot(px, py, 3, '#bfe3ff');
  }
  // what the marks mean, where the count of throws usually is
  const y = 9;
  R(c, 4, 3, 258, 22, PAL.line);
  R(c, 4, 3, 2, 22, PAL.red);
  dot(16, y + 5, 2, '#bfe3ff');
  ink(c, store.kind === 'local' ? 'SAMPLE' : 'OTHERS', 24, y, '#fff6dc', 2);
  dot(88, y + 5, 3, PAL.gold);
  ink(c, 'YOU', 96, y, '#fff6dc', 2);
  for (let i = -2; i <= 2; i++) {
    R(c, 136 + i - 1, y + 5 + i - 1, 2, 2, PAL.red);
    R(c, 136 + i - 1, y + 5 - i - 1, 2, 2, PAL.red);
  }
  ink(c, 'LOST', 144, y, '#fff6dc', 2);
  ink(c, `${dots.filter((d) => d.end !== 'in').length} MARKS`, 256, y, '#bfe3ff', 2, 'right');
};

/* ---------- the cover: the first picture ---------- */

const buildDemo = () => {
  demo = null;
  const jar = mouths(hole)[0];
  const side = jar && jar.x < at.x ? -1 : 1;
  const from = hand(at);
  // one throw up and towards the jar, and one tap part of the way along: the form of the game, not the answer to the day
  for (const pw of [0.62, 0.5, 0.75, 0.4]) {
    const ball = { x: from.x, y: from.y, vx: side * Math.cos(1.0) * arm() * pw, vy: -Math.sin(1.0) * arm() * pw };
    const plain = fly(hole, ball, null);
    for (const part of [0.3, 0.45, 0.6, 0.2]) {
      const tap = hole.tap ? Math.max(1, Math.round(plain.steps * part)) : 0;
      const trail: Trail = [];
      const out = fly(hole, ball, trail, tap);
      if (out.end === 'rest' && trail.length > 8 && trail.length < 200) {
        demo = { trail, tapI: out.tapped ? tap / 6 : -1 };
        return;
      }
    }
  }
};
const DEMO_GAP = 1.1;
/** The cover's loop: the day's mail thrown once and tapped once, so the form is seen before a finger touches it. */
const drawDemo = () => {
  const d = demo;
  if (!d) return;
  const fly1 = Math.min(3.2, d.trail.length / 40);
  const t = time % (fly1 + DEMO_GAP);
  const k = Math.min(1, t / fly1);
  const upTo = Math.floor(k * (d.trail.length - 1));
  c.globalAlpha = t > fly1 ? Math.max(0, 1 - (t - fly1) / DEMO_GAP) : 1;
  for (let i = 2; i <= upTo; i += 3) {
    const q = d.trail[i];
    if (q) dot(X(q.x), Y(q.y), 1, d.tapI >= 0 && i >= d.tapI ? PAL.gold : '#fff6dc');
  }
  const q = d.trail[upTo];
  const after = d.tapI >= 0 && upTo >= d.tapI;
  if (q) drawMail(X(q.x), Y(q.y), after ? (tappedOf(hole) ?? mail()) : mail(), k < 1 && !after ? upTo * 0.5 : 0);
  const tq = d.tapI >= 0 ? d.trail[Math.floor(d.tapI)] : undefined;
  if (tq && after && upTo - d.tapI < 26) {
    const kk = (upTo - d.tapI) / 26;
    c.globalAlpha = 1 - kk;
    ring(X(tq.x), Y(tq.y), 8 + kk * 40, '#ffffff', 30, 2);
    label(hole.tap?.word ?? '', Math.max(50, Math.min(VW - 50, X(tq.x))), Math.max(40, Y(tq.y) - 26 - kk * 8), '#ffe9a0', 3, 'center');
  }
  c.globalAlpha = 1;
};
const drawCover = () => {
  const p = place();
  const H0 = 176;
  const y = clearY(H0, 40);
  const x = 30;
  const w = VW - 60;
  R(c, x + 3, y + 3, w, H0, 'rgba(20,16,28,0.45)');
  R(c, x, y, w, H0, PAL.paper);
  R(c, x, y, w, 3, PAL.red);
  R(c, x, y + H0 - 3, w, 3, PAL.red);
  // an airmail edge down each side
  for (let i = 0; i < H0 - 6; i += 12) {
    R(c, x, y + 3 + i, 3, 6, (i / 12) % 2 ? PAL.blue : PAL.red);
    R(c, x + w - 3, y + 3 + i, 3, 6, (i / 12) % 2 ? PAL.red : PAL.blue);
  }
  ink(c, 'PAR AVION', VW / 2, y + 12, PAL.red, 5, 'center');
  ink(c, 'ONE THROW. ONE TAP. A PLACE A DAY.', VW / 2, y + 44, PAL.line, 2, 'center');
  R(c, x + 16, y + 60, w - 32, 1, PAL.paperShade);
  ink(c, `TODAY · DAY ${today.day + 1} · ${dateOf(today.day)}`, VW / 2, y + 68, '#6d5f4a', 2, 'center');
  const name = (p?.name ?? '').toUpperCase();
  const big = inkWidth(name, 3) <= w - 20;
  ink(c, name, VW / 2, y + (big ? 84 : 87), PAL.line, big ? 3 : 2, 'center');
  ink(c, TAG[hole.place] ?? '', VW / 2, y + 106, PAL.redDark, 2, 'center');
  const beat = 0.5 + 0.5 * Math.sin(time * 5);
  R(c, VW / 2 - 76 - beat * 3, y + 122 - beat * 2, 152 + beat * 6, 28 + beat * 4, PAL.gold);
  R(c, VW / 2 - 72, y + 124, 144, 24, PAL.red);
  R(c, VW / 2 - 72, y + 124, 144, 1.5, PAL.redLight);
  R(c, VW / 2 - 71, y + 145, 142, 2, PAL.redDark);
  ink(c, 'TAP TO PLAY', VW / 2, y + 131, '#ffe9a0', 2, 'center');
  const fresh = Object.keys(bests).length === 0;
  const done = !!profile.days[`${today.day}`];
  const aces = aceStreak();
  const foot = fresh ? (todayIx() !== 0 ? 'NEW HERE? ONE WARM-UP THROW FIRST' : 'PULL BACK, LET GO, FEED THE JAR') : `${profile.streak > 0 ? `STREAK ${profile.streak} · ` : ''}${aces > 1 ? `${aces} ACES · ` : ''}${done ? 'DELIVERED TODAY' : 'NOT DELIVERED YET'}`;
  ink(c, foot, VW / 2, y + 158, '#6d5f4a', 2, 'center');
};

/* ---------- real type laid over the picture: the letter's line, what the jar reads, the sheets ---------- */

const saysEl = document.getElementById('g-says');
let saysShown = '';
const jarSays = (after: boolean): string => {
  if (sheet) return '';
  const r = replay;
  if (r) return r.done && won && r.e.round.says.trim() ? `“${r.e.round.says.trim()}”  ${r.e.mine ? 'you' : r.e.sample ? `${r.e.who}, sample` : r.e.who}` : '';
  if (!after) return '';
  if (view === 'card') return letterText() ? `“${letterText()}”` : '';
  const all = board.filter((e) => e.round.says.trim() && e.t.delivered);
  const e = all[Math.floor(time / 3.2) % Math.max(1, all.length)];
  return e ? `“${e.round.says.trim()}”  ${e.mine ? 'you' : e.sample ? `${e.who}, sample` : e.who}` : '';
};
const placeDom = (after: boolean) => {
  if (msgEl instanceof HTMLInputElement) {
    const on = after && view === 'card' && !sheet && cardRow >= 0;
    if (msgEl.hidden === on) msgEl.hidden = !on;
    if (on) {
      msgEl.style.top = `${((cardRow + 0.5) / VH) * 100}%`;
      msgEl.style.height = `${(25 / VH) * 100}%`;
    }
  }
  if (saysEl) {
    const t = jarSays(after);
    const jar = mouths(hole)[0];
    if (t !== saysShown) {
      saysShown = t;
      saysEl.textContent = t;
      saysEl.hidden = !t;
    }
    if (t && jar) {
      saysEl.style.left = `${Math.max(30, Math.min(70, (X(jar.x) / VW) * 100))}%`;
      saysEl.classList.toggle('under', !jar.up);
      saysEl.style.top = `${((Y(jar.y) + (jar.up ? -30 : 34)) / VH) * 100}%`;
    }
  }
};
let sheetAt = 0;
/** A sheet often opens under the very finger that asked for it: for a moment it takes no taps, so that touch cannot press what has just appeared. */
const awake = (): boolean => performance.now() - sheetAt > 400;
function openSheet(k: Sheet) {
  if (k && !sheet) sheetAt = performance.now();
  sheet = k;
  const root = document.getElementById('g-sheet');
  if (!(root instanceof HTMLElement)) return;
  root.hidden = k === '';
  root.className = `sheet${won && !replay && !cover ? ' tabs' : ''}`;
  const close = () => {
    if (!awake()) return;
    sfx.tap();
    openSheet('');
  };
  if (k === 'board') {
    boardSheet(root, { title: `Day ${dayOf(ix()) + 1} · ${hole.name}`, local: store.kind === 'local', entries: board, par, stampsOnHole: hole.stamps?.length ?? 0, onReplay: (e) => {
      if (!awake()) return;
      sfx.tap();
      startReplay(e);
    }, onClose: close });
  } else if (k === 'album') {
    const slots: Slot[] = HOLES.map((_, i) => {
      const far = dayOf(i) - today.day;
      return { i, day: dayOf(i), state: locked(i) ? 'locked' : i === todayIx() ? 'today' : 'open', opens: far === 1 ? `Opens in ${untilNext().toLowerCase()}` : `Opens in ${far} days` };
    });
    const nx = HOLES.find((h) => h.id === today.nextHole);
    albumSheet(root, { profile, slots, teaser: `Tomorrow: ${PLACES[nx?.place ?? '']?.name ?? 'somewhere else'}. Opens in ${untilNext().toLowerCase()}.`, onPlay: (i) => {
      if (!awake()) return;
      sfx.tap();
      cover = false;
      warm = false;
      load(i);
    }, onBoard: (i) => {
      if (!awake()) return;
      sfx.tap();
      const id = HOLES[i]?.id ?? '';
      void store.board(id).then((entries) => {
        const me = entries.find((e) => e.mine);
        if (!me) return;
        cover = false;
        warm = false;
        showDone(me.round);
        board = entries;
        openSheet('board');
      });
    }, onClose: close });
  } else if (k === 'share') {
    const v = mine ? judge(mine) : null;
    const referee = !v ? '' : v.ok ? `The referee flew ${v.throws === 1 ? 'the throw' : `all ${v.throws} throws`} again: confirmed.` : `Referee: ${v.why}`;
    shareSheet(root, { text: shareLine(), referee, copied: time - copied < 30, local: store.kind === 'local', onCopy: () => {
      if (awake()) copyLine();
    }, onClose: close });
  }
}

/* ---------- loop ---------- */

/** The lesson: on the first two throws of a hole, for a player who has not yet delivered with this place's tap, time nearly stops while a tap would deliver. */
const teaching = (): boolean => learning() && strokes.length <= 2 && !HOLES.some((h) => h.tap && h.place === hole.place && bests[h.id]);
const tick = (dt: number) => {
  // the beat a tap or a delivery gets: everything on the picture holds still, the sparks too
  if (freeze > 0) {
    freeze -= dt;
    return;
  }
  time += dt;
  const f = flight;
  if (f) {
    // The trail holds 40 points a second. While the tap is still to come the flight runs in real time, so the
    // moment for it is honest. After the tap there is a slow beat, then the ride speeds up; a flight with
    // nothing left to decide is hurried on, and a finger held down hurries it more. The last stretch is real
    // time again, and a flight that is going in slows right down at the jar: the moment before is the best part.
    const remain = f.trail.length - f.i;
    const step = f.i * 6;
    const canTap = !!hole.tap && f.tap === 0 && !replay;
    let rate = 1;
    if (canTap) {
      const lastSpan = f.spans[f.spans.length - 1]?.[1] ?? 0;
      if (f.i / 40 > 2.6 && step > lastSpan + 60) rate = 1 + (f.i / 40 - 2.6) * 2.5;
      if (teaching() && f.taught < 3.5 && f.spans.some(([a, z]) => step >= a && step <= z - 6)) {
        rate = 0.1;
        f.taught += dt;
      }
    } else if (f.tap > 0 && f.shown) {
      const since = time - f.tapAt;
      rate = since < 0.3 ? 0.25 + 0.75 * (since / 0.3) : Math.min(3, 1 + Math.max(0, since - 0.9) * 1.4);
    } else rate = Math.min(3, 1 + Math.max(0, f.i / 40 - 1.5) * 2);
    if (holding && !canTap) rate = Math.max(rate, 6);
    rate = Math.min(rate, 1 + Math.max(0, remain - 24) / 9);
    if (f.out.end === 'in' && remain < 11) {
      rate = 0.42;
      if (!f.near) {
        f.near = true;
        sfx.near();
      }
    } else if (f.missAt >= 0 && !f.missed) {
      // going past the mouth without going in: the same held breath, and then it is let out
      const d = f.missAt - f.i;
      if (d < 9) rate = Math.min(rate, 0.5);
      if (d < 9 && !f.near) {
        f.near = true;
        sfx.near();
      }
      if (d <= 0) {
        f.missed = true;
        missAt = time;
        sfx.miss();
      }
    }
    f.i += 40 * dt * rate;
    // a tap that is already known (a round shown again) is seen when the flight gets to it
    if (f.tap > 0 && !f.shown && f.i >= f.tap / 6) showTap(f);
    // things that happen on the way are shown and heard when they happen, not at the landing
    for (const m of f.marks) if (f.i >= m.i) takeStamp(m.n);
    while (f.hops.length && f.i >= (f.hops[0] ?? 0)) {
      const q = f.trail[f.hops[0] ?? 0];
      f.hops.shift();
      if (!q || f.hops.length > 6) continue;
      const cloth = [-1, 1].some((d) => cell(hole, Math.floor(q.x + d * 0.7), Math.floor(q.y)) === 'c');
      const lively = mailAt(f).bounce > 1;
      if (cloth) {
        sfx.land('cloth', pid(), 0.6);
        puff(X(q.x), Y(q.y), 6, PAL.redLight, 20, 60, 30);
      } else {
        sfx.bounce(lively, pid());
        puff(X(q.x), Y(q.y), lively ? 7 : 3, lively ? '#ffffff' : (SURFACE[hole.place] ?? '#ffffff'), 30, hole.place === 'moon' ? 12 : 80, 60);
        if (lively) shake(1);
      }
    }
    if (f.i >= f.trail.length && flight === f) {
      flight = null;
      land(f);
    }
  }
  runReplay();
  if (noteEl) {
    if (!noteEl.hidden && time > noteUntil) noteEl.hidden = true;
    // what the game says never sits on the courier or on the jar it is talking about
    noteEl.classList.toggle('low', noteLow());
  }
};
let last = performance.now();
const frame = (now: number) => {
  tick(Math.min(0.05, (now - last) / 1000));
  last = now;
  draw();
  requestAnimationFrame(frame);
};
const boot = async () => {
  today = await store.today();
  profile = await store.profile();
  bests = {};
  for (const [k, v] of Object.entries(profile.holes)) bests[k] = { n: v.n, stamps: v.stamps };
  load(todayIx());
  buildDemo();
  last = performance.now();
  requestAnimationFrame(frame);
};
void boot();

const fire = (vx: number, vy: number, tap = 0) => {
  throwMail(vx, vy, tap);
  const f = flight;
  if (f) {
    flight = null;
    land(f);
  }
};
Object.assign(window, {
  __golf: {
    /** the test door: any hole, locked or not, straight past the cover */
    load: (i: number) => {
      cover = false;
      warm = false;
      load(i);
    },
    enter,
    replay: (n: number) => {
      const e = board[n];
      if (e) startReplay(e);
    },
    sheet: (k: string) => openSheet(k === 'board' || k === 'album' || k === 'share' ? k : ''),
    state: () => ({
      cover, warm, view, sheet, day: today.day + 1, todayHole: today.hole, nextHole: today.nextHole, streak: profile.streak, delivered: Object.keys(profile.holes), daysDone: Object.keys(profile.days),
      replay: replay ? { who: replay.e.who, i: replay.i, done: replay.done } : null,
      board: board.map((e) => ({ who: e.who, sample: e.sample, mine: e.mine, delivered: e.t.delivered, throws: e.t.throws, stamps: e.t.stamps, says: e.round.says })),
      dots: dots.length, share: shareLine(), says: saysShown, storeKind: store.kind,
      hole: hole.id, par, throws: strokes.length, lost, won, mail: hole.mail, tapWord: hole.tap?.word ?? '', stamps: stamps.size, flying: !!flight, arm: arm(), aces: aceStreak(), tapsKnown: tapsKnown(), learning: learning(), teaching: teaching(), holding,
      strokes: strokes.map((k) => ({ ...k })),
      flight: flight ? { i: flight.i, len: flight.trail.length, tap: flight.tap, shown: flight.shown, spans: flight.spans, end: flight.out.end, taught: flight.taught, missAt: flight.missAt, seconds: time - flight.t0 } : null,
      shout: shout?.s ?? '', missedAgo: time - missAt, time,
      note: noteEl && !noteEl.hidden ? noteEl.textContent : '', noteLow: !!noteEl?.classList.contains('low'),
      at: { x: +at.x.toFixed(2), y: +at.y.toFixed(2), hang: at.hang }, seen: { x: +seen.x.toFixed(2), y: +(seen.y + seen.off).toFixed(2) }, walking: !!trip,
      hinted: hinted(), card: won ? { y: cardY(), h: cardH() } : null,
      sound: { muted: isMuted(), state: audioState(), played: soundCount() },
      btns: btns.map((k) => ({ ...k })),
    }),
    /** throw at an angle (degrees, 0 = right, 90 = up) and strength (0..1 of this place's arm), with a tap after `tapSeconds` of flight (0: none), then let it land. The third argument is kept for old scripts and ignored */
    throwAt: (deg: number, power: number, _mail?: string, tapSeconds = 0) => {
      const a = (deg * Math.PI) / 180;
      fire(Math.cos(a) * arm() * power, -Math.sin(a) * arm() * power, Math.round(tapSeconds * HZ));
    },
    /** the same throw, left in the air: the flight is then played in real time, and a finger (or `tap`) can tap it */
    launch: (deg: number, power: number) => {
      const a = (deg * Math.PI) / 180;
      throwMail(Math.cos(a) * arm() * power, -Math.sin(a) * arm() * power);
    },
    tap: () => tapNow(),
    /** throw exactly a recorded stroke, and let it land */
    play: (k: Stroke) => fire(k.vx, k.vy, k.tap ?? 0),
    /** where a tap would deliver for a throw from where the courier stands: spans of seconds */
    spans: (deg: number, power: number) => {
      const a = (deg * Math.PI) / 180;
      const from = hand(at);
      return tapSpans(hole, { x: from.x, y: from.y, vx: Math.cos(a) * arm() * power, vy: -Math.sin(a) * arm() * power }, 6).spans.map(([p0, p1]) => [p0 / HZ, p1 / HZ]);
    },
    answer: () => solve(hole, 2),
  },
});
