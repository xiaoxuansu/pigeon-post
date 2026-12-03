// Par Avion, playable: one tall screen, one gesture. Pull back anywhere and let
// go; the mail flies by the physics of the place, lies where it lands, and the
// courier goes to it for the next throw. All rules live in ../game/golf.ts;
// every sound is made in ./par/sound.ts.
import { ENGINE, H, HOLES, PLACES, PULL, W, armOf, cell, fly, hand, judge, mouths, offered, search, solve } from '../game/golf';
import type { Carrier, Found, Hole, Outcome, Round, Spot, Stroke, Trail } from '../game/golf';
import { shareText } from '../game/record';
import { HD, PAL, R, hash, unitContext } from './art/base';
import type { Ctx } from './art/base';
import { paintJar, paintKite, paintLetter, paintPigeon } from './art/cast';
import { brackets, roof } from './art/world';
import { audioState, isMuted, setMuted, sfx, soundCount, unlock } from './par/sound';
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
  c: Carrier;
  /** stamps this flight takes, and the point of the trail where it touches each */
  marks: { n: number; i: number }[];
  /** points of the trail where it bounces off something */
  hops: number[];
  near: boolean;
};
/** The courier's trip to where the mail lies: he follows the way the mail went. */
type Trip = { pts: Trail; t0: number; dur: number; wing: boolean; from: { x: number; y: number }; hang0: boolean };

let hole: Hole = HOLES[0] ?? { id: '', place: 'tang', name: '', rows: [], zones: [], start: { x: 1, y: 1 }, twist: '', ask: '', nudge: '', story: '', best: 0, par: 0 };
let par = 0;
let at: Spot = { x: 0, y: 0, hang: false };
let seen = { x: 0, y: 0, off: 0 }; // where the courier is drawn (he travels to the mail); off: how far his feet hang below
let trip: Trip | null = null;
let strokes: Stroke[] = [];
let lost = 0;
let carrier = 0;
let won = false;
let time = 0;
let flight: Flight | null = null;
let trails: { t: Trail; end: Outcome['end'] }[] = []; // the last two flights, newest first
let wonAt = 0;
let left: Record<string, number> | null = null; // what is still in the bag, when the hole rations it
let stamps = new Set<number>();
let stampAt = -9; // when the last stamp was taken (the slot on the slip pops)
let stampMiss = -9; // when a flight last passed close to a stamp without taking it (the stamp winks)
let empty = false; // the bag is empty and the letter is not delivered
let dead = false; // what is left in the bag cannot reach the jar from here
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
const empties: Record<string, number> = {};
const tries: Record<string, number> = {}; // throws made on each hole since the page opened, across retries
const has = (id: string) => !left || (left[id] ?? 0) > 0;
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
/** Looking ahead a slice at a time: can what is left in the bag still reach the jar from here? */
let watch: { run: Generator<number, Found | null, void>; n: number; id: string } | null = null;

const place = () => PLACES[hole.place] ?? PLACES.tang;
const pid = (): PlaceId => (hole.place === 'sea' ? 'sea' : hole.place === 'moon' ? 'moon' : 'tang');
const arm = (): number => {
  const p = place();
  return p ? armOf(p) : 40;
};
const carriers = (): Carrier[] => offered(hole);
const noteEl = document.getElementById('g-note');
let noteUntil = 0;
const say = (t: string, s = 3.5) => {
  noteUntil = time + s;
  if (noteEl) {
    noteEl.textContent = t;
    noteEl.hidden = !t;
  }
};
/** What each carrier does, in three words: shown by the bag before one is spent. */
const TRAIT: Record<string, string> = { letter: 'FLIES AND FALLS', kite: 'RIDES THE AIR', bottle: 'FLOATS UP', stone: 'SINKS FAST', capsule: 'BOUNCES ON ROCK' };
const traitOf = (k: Carrier): string => (k.id === 'letter' && hole.place === 'moon' ? 'STOPS DEAD' : (TRAIT[k.id] ?? ''));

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
const TAG: Record<string, string> = { tang: 'AIR YOU CAN LEAN ON. HEAT RISES.', sea: 'WATER DRAGS. BOTTLES FALL UPWARD.', moon: 'ONE SIXTH THE PULL. NO AIR AT ALL.' };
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
let demo: { c: Carrier; trail: Trail }[] = []; // the cover's silent loop: one plain throw of each carrier, to show how things fly here
const keepBest = () => {
  const old = bests[hole.id];
  newBest = !old || strokes.length < old.n;
  bests[hole.id] = { n: Math.min(strokes.length, old?.n ?? 99), stamps: Math.max(stamps.size, old?.stamps ?? 0) };
};

/** Everything a hole needs to start clean. `load` is this plus the words; a replay and a look back at a finished round use it bare. */
const setup = (i: number) => {
  hole = HOLES[i] ?? hole;
  par = hole.par;
  left = hole.hand ? { ...hole.hand } : null;
  stamps = new Set();
  stampAt = -9;
  stampMiss = -9;
  empty = false;
  dead = false;
  watch = null;
  at = { x: hole.start.x, y: hole.start.y, hang: false };
  seen = { x: at.x, y: at.y, off: 0 };
  trip = null;
  strokes = [];
  lost = 0;
  carrier = 0;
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
  say(`Day ${dayOf(i) + 1} · ${hole.name}. ${hole.ask}`, cover ? 600 : 7);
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
/** The day-one mistake: dragging towards the jar throws the letter away from it, or into the floor. Until the first delivery such a pull is not thrown. */
const wrongWay = (vx: number, vy: number): boolean => {
  if (HOLES.indexOf(hole) !== 0 || bests[hole.id]) return false;
  const jar = mouths(hole)[0];
  if (!jar) return false;
  const toward = Math.sign(jar.x - at.x) || 1;
  return vx * toward < 0 || (vy > 0 && Math.abs(vx) < vy);
};
/** A throw is kept to a thousandth of a cell a second, so the record of it is exactly what was flown. */
const q3 = (v: number): number => Math.round(v * 1000) / 1000;
const throwMail = (vx0: number, vy0: number) => {
  const vx = q3(vx0);
  const vy = q3(vy0);
  const cr = carriers()[carrier];
  if (!cr || won || empty || flight || !has(cr.id)) return;
  if (left) left[cr.id] = (left[cr.id] ?? 0) - 1;
  const from = hand(at);
  const trail: Trail = [];
  const out = fly(hole, cr, { x: from.x, y: from.y, vx, vy }, trail);
  strokes.push({ c: cr.id, vx, vy });
  if (!replay) tries[hole.id] = (tries[hole.id] ?? 0) + 1;
  const marks = out.got.filter((n) => !stamps.has(n)).map((n) => {
    const q = hole.stamps?.[n];
    let best = 0;
    let near = Infinity;
    if (q) trail.forEach((p, i) => {
      const d = Math.hypot(p.x - q.x, p.y - q.y);
      if (d < near) {
        near = d;
        best = i;
      }
    });
    return { n, i: best };
  });
  flight = { trail, i: 0, out, c: cr, marks, hops: hopsOf(trail), near: false };
  lie = null;
  watch = null;
  ghostUntil = 0;
  lastActed = time;
  sfx.release(Math.hypot(vx, vy) / arm(), pid(), trail.length / 40);
  refresh();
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
  trails = [{ t: f.trail, end: f.out.end }, ...trails].slice(0, 2);
  f.out.got.forEach(takeStamp);
  lastActed = time;
  if (f.out.end === 'in') {
    won = true;
    wonAt = time;
    const perfect = strokes.length <= par && stamps.size >= (hole.stamps?.length ?? 0);
    const px = X(f.out.x);
    const py = Y(f.out.y);
    const cols = hole.place === 'sea' ? ['#dff6ff', '#7fd0d4', PAL.gold] : hole.place === 'moon' ? ['#ffffff', '#9fb0d0', PAL.gold] : [PAL.paper, PAL.gold, PAL.redLight];
    cols.forEach((col, i) => puff(px, py, 22, col, 150 + i * 30, 170, 190, 1));
    if (perfect) for (let i = 0; i < 46; i++) bits.push({ x: hash(i, 71) * VW, y: -6 - hash(i, 72) * 80, vx: (hash(i, 73) - 0.5) * 30, vy: 60 + hash(i, 74) * 70, t0: time + hash(i, 75) * 0.5, life: 2.2, col: [PAL.gold, PAL.paper, PAL.redLight][i % 3] ?? PAL.gold, s: 3, g: 30 });
    shake(3);
    sfx.win(pid(), perfect);
    if (replay) return;
    keepBest();
    finish();
    return;
  }
  if (f.out.end === 'rest') {
    const before = { x: seen.x, y: seen.y };
    const hang0 = at.hang;
    at = { x: f.out.x, y: f.out.y, hang: f.out.hang };
    lie = { c: f.c, x: f.out.x, y: f.out.y + (f.out.hang ? 0.4 : -0.3), t0: time, up: f.out.hang };
    const ground = groundAt(f.out.x, f.out.y, f.out.hang);
    const col = hole.place === 'sea' && f.out.hang ? '#dff6ff' : (SURFACE[hole.place] ?? '#ffffff');
    const moon = hole.place === 'moon';
    // a low ring of dust that spreads along the ground, and a few grains thrown up
    puff(X(f.out.x), Y(f.out.y), ground === 'rock' ? 8 : 14, col, f.out.hang ? -8 : 10, moon ? 6 : f.out.hang ? -20 : 40, moon ? 120 : 150, 0.5);
    puff(X(f.out.x), Y(f.out.y), 7, col, f.out.hang ? -24 : 40, moon ? 12 : f.out.hang ? -30 : 90);
    if (ground === 'rock' || f.c.id === 'stone' || f.c.id === 'capsule') shake(f.c.id === 'stone' ? 2 : 1.2);
    sfx.land(ground, pid(), f.c.id === 'stone' ? 1 : 0.4);
    const far = Math.hypot(at.x - before.x, at.y - before.y);
    if (far > 0.25) {
      const wing = far > 2.6 || Math.abs(at.y - before.y) > 0.8 || hang0 !== at.hang;
      trip = { pts: f.trail, t0: time + 0.12, dur: Math.max(0.3, Math.min(0.95, wing ? 0.25 + far * 0.035 : far * 0.22)), wing, from: before, hang0 };
    }
  } else {
    lost++;
    const pit = cell(hole, Math.floor(f.out.x), Math.floor(f.out.y)) === 'x' || f.out.y > H;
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
  if (left && !carriers().some((k) => has(k.id))) {
    // a round that ran out of mail is still a round: where it came down is kept with everyone's
    void store.saveRound(dayOf(ix()), { v: ENGINE, hole: hole.id, strokes: strokes.map((k) => ({ ...k })), says: '' });
    empty = true;
    wonAt = time;
    empties[hole.id] = (empties[hole.id] ?? 0) + 1;
    hints[hole.id] = Math.max(hinted(), 1);
    say(`The bag is empty. ${hole.nudge}`, 60);
    sfx.out();
    return;
  }
  if (!has(carriers()[carrier]?.id ?? '')) carrier = Math.max(0, carriers().findIndex((k) => has(k.id)));
  refresh();
  // struggling? first where to look. What to do is only ever given when asked for (the TRICK button)
  const day1 = HOLES.indexOf(hole) === 0;
  const jar = mouths(hole)[0];
  if (day1 && jar && f.out.end === 'rest' && strokes.length >= 1 && !bests[hole.id] && Math.abs(jar.x - f.out.x) > 2.2) {
    say('Short. Pull further back before you let go.', 5);
    ghostFrom = time + 0.8;
    ghostUntil = time + 6;
  } else if (strokes.length === par + 2 && hinted() < 1) {
    hints[hole.id] = 1;
    say(hole.nudge, 7);
  }
  seeIfDead();
};
/** After every throw from a rationed bag, look ahead (a slice a frame): if nothing left can reach the jar, say so at once. */
const seeIfDead = () => {
  const bag = left;
  if (!bag || won || empty) return;
  const items = Object.values(bag).reduce((n, v) => n + v, 0);
  if (items < 1) return;
  watch = { run: search(hole, Math.min(items, 3), false, { at, left: { ...bag }, got: [] }, 10, 24), n: strokes.length, id: hole.id };
};
const lookAhead = () => {
  const w = watch;
  if (!w) return;
  if (w.n !== strokes.length || w.id !== hole.id || won || empty) {
    watch = null;
    return;
  }
  if (flight || trip) return; // let the landing be seen first
  const until = performance.now() + 4;
  for (;;) {
    const r = w.run.next();
    if (r.done) {
      watch = null;
      if (!r.value) {
        dead = true;
        say('No way to the jar from here with what is left in the bag. Tap RETRY.', 60);
        sfx.out();
      }
      return;
    }
    if (r.value > 90000) {
      watch = null; // too wide a search to be sure of: say nothing
      return;
    }
    if (performance.now() > until) return;
  }
};

const msgEl = document.getElementById('g-msg');
const letterText = (): string => (msgEl instanceof HTMLInputElement ? msgEl.value.trim().slice(0, 60) : '');
const scoreWord = (n: number): string => (n === 1 ? 'in one!' : n < par ? `${par - n} under par` : n === par ? 'par' : `${n - par} over par`);
const spare = (): { k: Carrier; n: number }[] => (left ? carriers().map((k) => ({ k, n: left?.[k.id] ?? 0 })).filter((q) => q.n > 0) : []);
/** The result as a comment: made from the round itself, so it can only say what happened. */
const shareLine = (): string => (mine ? shareText({ ...mine, says: letterText() }, dayOf(ix()), isToday() ? profile.streak : 0) : '');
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
    const cr = carriers().find((q) => q.id === k.c);
    if (!cr) break;
    if (left) left[cr.id] = (left[cr.id] ?? 0) - 1;
    const from = hand(at);
    const trail: Trail = [];
    const out = fly(hole, cr, { x: from.x, y: from.y, vx: k.vx, vy: k.vy }, trail);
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
    r.nextAt = time + 0.7; // the pause before the next throw runs from when this one has landed and the courier has got to it
    return;
  }
  if (time < r.nextAt) return;
  const k = r.e.round.strokes[r.i];
  if (!k || won) {
    r.done = true;
    r.doneAt = time;
    return;
  }
  const n = carriers().findIndex((q) => q.id === k.c);
  if (n >= 0) carrier = n;
  r.i++;
  throwMail(k.vx, k.vy);
};

/* ---------- input ---------- */

const toUnits = (e: PointerEvent) => {
  const r = canvas.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * VW, y: ((e.clientY - r.top) / r.height) * VH };
};
const pick = (i: number) => {
  const k = carriers()[i];
  if (!k || !has(k.id) || won || flight) return;
  carrier = i;
  lastActed = time;
  refresh();
};
/** From the cover into the game: a first-timer gets the easy first hole before today's. */
const enter = () => {
  cover = false;
  demo = [];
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
  } else if (id.startsWith('c')) pick(Number(id.slice(1)));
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
  if (flight) {
    // a touch during a flight skips to where it lands, and the same touch can start the next pull
    const f = flight;
    flight = null;
    land(f);
  }
  const hit = btns.find((k) => q.x >= k.x && q.x < k.x + k.w && q.y >= k.y && q.y < k.y + k.h);
  if (hit) {
    press(hit.id);
    return;
  }
  if (empty || won || replay) return; // the card stays until one of its buttons is pressed; a replay is only watched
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
});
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
  if (e.code === 'KeyC') {
    for (let i = 1; i <= carriers().length; i++) {
      const n = (carrier + i) % Math.max(1, carriers().length);
      if (has(carriers()[n]?.id ?? '')) {
        pick(n);
        break;
      }
    }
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
  setText('g-streak', `Streak ${profile.streak}`);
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
    if (ch === '#' || ch === 'i') {
      R(b, px, py, U, U, k.rock);
      R(b, px + ((y % 2) * 8), py, 1, U, k.rockDark);
      R(b, px, py + U - 1, U, 1, k.rockDark);
      if (hash(x, y) > 0.7) R(b, px + 4, py + 6, 5, 1, k.rockDark);
      if (open(0, -1)) R(b, px, py, U, 3, ch === 'i' ? '#dff6ff' : k.rockTop);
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

const drawMail = (px: number, py: number, cr: Carrier, spin: number) => {
  if (cr.id === 'kite') paintKite(c, px, py, time, true);
  else if (cr.id === 'bottle') {
    R(c, px - 3.5, py - 5, 7, 10, 'rgba(20,16,28,0.6)');
    R(c, px - 2.5, py - 4, 5, 8, 'rgba(190,240,225,0.92)');
    R(c, px - 1.5, py - 6, 3, 2, '#8a5a34');
    R(c, px - 1.5, py - 2, 3, 4, PAL.paper);
    R(c, px - 2.5, py - 4, 1, 8, '#ffffff');
  } else if (cr.id === 'stone') {
    R(c, px - 5, py - 3, 10, 7, 'rgba(20,16,28,0.6)');
    R(c, px - 4, py - 2, 8, 5, '#7c828c');
    R(c, px - 3, py - 3, 6, 1, '#9aa0aa');
    R(c, px - 3, py - 5, 6, 3, PAL.paper);
    R(c, px - 0.5, py - 5, 1, 8, PAL.red);
  } else if (cr.id === 'capsule') {
    disc(c, px, py, 5, PAL.ink);
    disc(c, px, py, 4, '#d9dde4');
    R(c, px - 4, py - 0.5, 8, 1, PAL.red);
    R(c, px - 1, py - 3, 1.5, 1.5, '#ffffff');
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

/** How much of a flight the dots show before it is thrown: enough to see what THIS carrier does HERE. */
const foresee = (cr: Carrier): { cells: number; seconds: number; toHit: boolean } => {
  if (hole.place === 'moon') return { cells: 70, seconds: 8, toHit: true }; // no air: the whole arc is honest, up to the first thing it hits
  if (hole.place === 'sea') return { cells: 15, seconds: 1.5, toHit: false }; // long enough to see a bottle turn upward and a stone turn down
  if (cr.id === 'kite') return { cells: 11, seconds: 1.3, toHit: false };
  return { cells: 7.5, seconds: 1.2, toHit: false };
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
  fly(hole, cr, { x: from.x, y: from.y, vx: p.vx, vy: p.vy }, preview);
  const see = foresee(cr);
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
  c.globalAlpha = alpha;
  label(`${Math.round(p.power * 100)}%`, hx - (p.vx / sp) * 4, hy - 40, full ? '#ffb4a0' : '#fff6dc', 2, 'center');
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
  const cr = carriers()[carrier];
  if (!cr || drag.on || flight || won || empty || cover || replay || time > ghostUntil || time < ghostFrom) return;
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
/** A small picture of what a carrier does, drawn in a bag tile: up, down, sideways on the air, a bounce, an arc. */
const traitArt = (id: string, x: number, y: number, col: string) => {
  const k = (time * 1.1) % 1;
  if (id === 'bottle' || id === 'stone') {
    const up = id === 'bottle';
    const oy = up ? 4 - k * 5 : -4 + k * 5;
    R(c, x + 2, y + oy - 4, 2, 9, col);
    for (let i = 0; i < 3; i++) {
      R(c, x + 2 - i, y + oy + (up ? -4 + i : 4 - i), 1, 1, col);
      R(c, x + 3 + i, y + oy + (up ? -4 + i : 4 - i), 1, 1, col);
    }
  } else if (id === 'kite') {
    for (let i = 0; i < 9; i++) R(c, x - 2 + i, y + Math.round(Math.sin(i * 0.9 + time * 6) * 2), 1.5, 1.5, col);
    R(c, x + 6, y - 2, 1, 1, col);
    R(c, x + 6, y + 2, 1, 1, col);
  } else if (id === 'capsule') {
    const by = Math.abs(Math.sin(time * 5)) * 7;
    R(c, x - 1, y + 5, 9, 1.5, col);
    R(c, x + 2, y + 2 - by, 3, 3, col);
  } else {
    for (let i = 0; i < 7; i++) R(c, x - 2 + i * 1.5, y + 3 - Math.sin((i / 6) * Math.PI) * 6, 1.5, 1.5, col);
  }
};

/** The bag: one tile per carrier, drawn as the thing itself, large, with what it does and how many are left. Tap one to send it. */
const TILE_W = 60;
const TILE_H = 30;
const drawBag = () => {
  const cs = carriers();
  if (cs.length < 2 && !left) return;
  const fresh = strokes.length === 0 && !won;
  const pulse = time - loadedAt < 3.2 && Math.sin((time - loadedAt) * 9) > 0;
  // it sits in the ground of a bottom corner: the left one, unless that corner is not one plain piece of ground
  const plain = (x0: number) => {
    const first = cell(hole, x0, H - 2);
    for (let y = H - 2; y < H; y++) for (let x = x0; x < x0 + 8; x++) if (cell(hole, x, y) !== first || cell(hole, x, y - 1) === 'a') return false;
    return first === '#' || first === 's';
  };
  const onLeft = plain(0) || !plain(W - 8);
  const x00 = onLeft ? 5 : VW - 5 - cs.length * (TILE_W + 4) + 4;
  const y = VH - TILE_H - 1;
  cs.forEach((k, i) => {
    const x = x00 + i * (TILE_W + 4);
    const sel = i === carrier;
    const n = left ? (left[k.id] ?? 0) : -1;
    R(c, x - 1.5, y - 1.5, TILE_W + 3, TILE_H + 3, sel ? PAL.gold : pulse ? PAL.paper : PAL.ink);
    R(c, x, y, TILE_W, TILE_H, n === 0 ? '#8f8674' : sel ? PAL.paper : PAL.paperShade);
    if (sel) R(c, x, y + TILE_H - 3, TILE_W, 3, PAL.red);
    c.save();
    c.beginPath();
    c.rect(x, y, 30, TILE_H - (sel ? 3 : 0));
    c.clip();
    c.globalAlpha = n === 0 ? 0.35 : 1;
    if (k.id === 'kite') drawMailScaled(x + 14, y + 12, k, 1.3, 1.3);
    else drawMailScaled(x + 15, y + 15, k, 2, 2);
    c.restore();
    c.globalAlpha = n === 0 ? 0.4 : 1;
    if (n >= 0) ink(c, `x${n}`, x + TILE_W - 4, y + 3, n === 0 ? '#5d5548' : PAL.line, 2, 'right');
    traitArt(k.id, x + TILE_W - 16, y + 21, n === 0 ? '#5d5548' : PAL.redDark);
    c.globalAlpha = 1;
    btns.push({ id: `c${i}`, x: x - 2, y: y - 10, w: TILE_W + 4, h: TILE_H + 12 });
  });
  // what the chosen one does, in words, before it is spent
  const cr = cs[carrier];
  if (cr && !won && !empty) {
    // the words go where there is ground to write on: above the tiles when that is solid, otherwise beside them, so they never cover the courier
    const col0 = onLeft ? 0 : W - 8;
    let above = true;
    for (let x = col0; x < col0 + 8; x++) if (!solid(cell(hole, x, H - 3))) above = false;
    const hint = fresh && !cover && !replay && cs.length > 1 && time - loadedAt > 0.6 && time - loadedAt < 4.5;
    const line = hint ? 'TAP A TILE TO CHOOSE' : `${cr.name.toUpperCase()} · ${traitOf(cr)}`;
    const span = cs.length * (TILE_W + 4) + 4;
    const tx = above ? (onLeft ? 6 : VW - 6) : onLeft ? 5 + span : VW - 5 - span;
    const ty = above ? y - 15 : y + 10;
    const al: Align = onLeft ? 'left' : 'right';
    const lw = inkWidth(line, 2);
    R(c, (onLeft ? tx : tx - lw) - 3, ty - 2, lw + 6, 14, hint ? PAL.red : 'rgba(20,16,28,0.72)');
    ink(c, line, tx, ty, hint ? '#ffe9a0' : '#fff6dc', 2, al);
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
    c.save();
    c.translate(X(x) + U / 2, Y(y) + U / 2);
    c.scale(bulge, ch === 'v' ? -bulge : bulge);
    paintJar(c, -U / 2, -U / 2, won, chew, (time + x) % 4.2 < 0.15, time);
    c.restore();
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
  const cr = carriers()[carrier];
  const idle = time - lastActed;
  const moon = hole.place === 'moon';
  // idle life: a slow float on the Moon, a small hop now and then, a glance over the shoulder
  const bob = !moving && !drag.on && !won ? (moon ? Math.abs(Math.sin(time * 1.3)) * 3 : hole.place === 'sea' ? Math.sin(time * 1.7) * 1 : 0) : 0;
  const hop = won && since < 1.5 ? Math.abs(Math.sin(since * 9)) * 9 * (1 - since / 1.5) : !moving && !drag.on && idle > 3 && idle % 3.4 < 0.18 ? 2.5 : 0;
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
  paintPigeon(c, { x: px, y: py, facing, squash: 0, lean, phase: time, moving: go.walk, grounded: !go.air && !at.hang && !(won && since < 1.5) && seen.off < 0.2, mounted: false, charging: drag.on && !!pull(), kite: cr?.id === 'kite' && !flight && !won && !moving, climbing: false });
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
  } else if (won && since < 1.5) {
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
  if (cr && !flight && !won && !empty && !moving && !drag.on && cr.id !== 'kite' && has(cr.id)) {
    const toss = idle > 2.5 ? Math.max(0, Math.sin(time * 5)) * 4 : 0;
    drawMail(px + facing * 9, py - 12 - toss, cr, toss * 0.2);
  }
  if (gag && !won) label('?!', px + 14, py - 44 - sad * 5, '#ff8a70', 2, 'center');
  if (flight) {
    const q = flight.trail[Math.min(flight.trail.length - 1, Math.floor(flight.i))];
    if (q) drawMail(X(q.x), Y(q.y), flight.c, flight.i * 0.5);
    if (flight.trail.length > 44 && flight.i > 8) {
      c.globalAlpha = 0.85;
      label('TAP TO SKIP', VW / 2, VH - 76, '#ffffff', 2, 'center');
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
  // delivered: the score is said at the jar the moment it happens, before the card
  if (won && since < 1.1 && jar) {
    const e = Math.min(1, since / 0.18);
    c.globalAlpha = since > 0.85 ? Math.max(0, (1.1 - since) / 0.25) : 1;
    const word = scoreWord(strokes.length).toUpperCase();
    const wx = Math.max(inkWidth(word, 3) / 2 + 6, Math.min(VW - inkWidth(word, 3) / 2 - 6, X(jar.x)));
    label(word, wx, Y(jar.y) + (jar.up ? -52 : 30) - since * 14, strokes.length <= par ? '#ffe9a0' : '#ffffff', e < 1 ? 2 : 3, 'center');
    c.globalAlpha = 1;
  }
  // the pull: where the finger went down, how far a full pull is, the band the mail is held back on, the way it would go
  const p = drag.on ? pull() : null;
  if (drag.on) {
    c.globalAlpha = 0.5;
    ring(drag.sx, drag.sy, PULL.full, p && p.power >= 0.999 ? '#ffb4a0' : '#fff6dc', 56, 2);
    c.globalAlpha = 1;
    for (let i = 1; i < 10; i++) R(c, drag.sx + ((drag.x - drag.sx) * i) / 10 - 0.75, drag.sy + ((drag.y - drag.sy) * i) / 10 - 0.75, 1.5, 1.5, 'rgba(255,246,220,0.55)');
    disc(c, drag.sx, drag.sy, 4, 'rgba(20,16,28,0.6)');
    disc(c, drag.sx, drag.sy, 3, 'rgba(255,246,220,0.9)');
  }
  if (p && cr) drawAim(p, cr, 1);
  drawGhost();
  const after = won && !replay && since > 0.9; // the round is over and it is the player's own
  if (cover) drawDemo();
  c.restore();
  if (!after) drawBag();
  if (cover) drawCover();
  else drawSlip();
  if (after && view === 'spots') drawDots();
  if (after && view === 'card') drawCard(since - 0.9);
  if (after) drawTabs();
  placeDom(after);
  if (empty && time - wonAt > 0.4) {
    const y = 250;
    R(c, 30, y, VW - 60, 80, PAL.paper);
    R(c, 30, y, VW - 60, 2, PAL.red);
    R(c, 30, y + 78, VW - 60, 2, PAL.red);
    ink(c, 'THE BAG IS EMPTY', VW / 2, y + 12, PAL.red, 3, 'center');
    const ask = hinted() < 2;
    button('again', 'START AGAIN', ask ? 44 : VW / 2 - 70, y + 42, 140, 24, true, 9);
    if (ask) button('trick', 'THE TRICK?', VW - 44 - 104, y + 42, 104, 24, false, 9);
  }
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
  if (strokes.length > 0 && !won && !empty) button('again', 'RETRY', VW - 88, 3, 56, 21, dead && Math.sin(time * 8) > 0, 12);
  // the trick is never pushed at the player: after a struggle it can be asked for
  if (!won && !empty && hinted() === 1 && ((tries[hole.id] ?? 0) >= par + 4 || (empties[hole.id] ?? 0) >= 1)) button('trick', 'TRICK?', VW - 144, 3, 52, 21, false, 12);
};

/** The result, on the picture and out of the way of the jar: throws against par, the stamp, what is left in the bag, the best, and the ways on. */
const cardH = (): number => (left ? 182 : 160) + (isToday() ? 16 : 0);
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
  const perfect = strokes.length <= par && stamps.size >= all;
  c.globalAlpha = Math.min(1, t / 0.2);
  R(c, x + 3, y + 3, w, CARD_H, 'rgba(20,16,28,0.45)');
  R(c, x, y, w, CARD_H, PAL.paper);
  R(c, x, y, w, 3, PAL.red);
  R(c, x, y + CARD_H - 3, w, 3, PAL.red);
  if (perfect) {
    R(c, x, y + 3, w, 30, '#fbe7a8');
    for (let i = 0; i < 2; i++) {
      const sx = i ? x + w - 22 : x + 22;
      const tw = Math.sin(time * 6 + i) > 0 ? 1 : 0;
      R(c, sx - 6 - tw, y + 17, 12 + tw * 2, 2, PAL.goldDark);
      R(c, sx - 1, y + 12 - tw, 2, 12 + tw * 2, PAL.goldDark);
      R(c, sx - 3, y + 15, 6, 6, PAL.gold);
    }
  }
  ink(c, perfect ? 'PERFECT' : 'DELIVERED', VW / 2, y + 9, PAL.red, 4, 'center');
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
  ink(c, `${n} THROW${n === 1 ? '' : 'S'} · ${scoreWord(n)}`, VW / 2, y + 53, PAL.line, 2, 'center');
  const got = all ? (stamps.size >= all ? 'STAMP TAKEN' : 'STAMP MISSED') : '';
  const best = bests[hole.id];
  const bestLine = newBest ? 'NEW BEST' : best ? `BEST ${best.n}` : '';
  const line = [got, bestLine].filter((s) => s).join(' · ');
  if (all) stampArt(VW / 2 - inkWidth(line, 2) / 2 - 12, y + 68, stamps.size >= all);
  ink(c, line, VW / 2 + (all ? 8 : 0), y + 71, stamps.size >= all ? PAL.redDark : '#5d5140', 2, 'center');
  // what came home in the bag: thrift is part of the score
  const rest = spare();
  if (rest.length) {
    const count = rest.reduce((a, q) => a + q.n, 0);
    const words = 'LEFT IN THE BAG';
    const total = inkWidth(words, 2) + 8 + count * 16;
    let bx = VW / 2 - total / 2;
    ink(c, words, bx, y + 93, '#5d5140', 2);
    bx += inkWidth(words, 2) + 14;
    for (const q of rest) for (let i = 0; i < q.n; i++) {
      if (q.k.id === 'kite') {
        c.save();
        c.beginPath();
        c.rect(bx - 8, y + 86, 16, 20);
        c.clip();
        drawMail(bx, y + 97, q.k, 0);
        c.restore();
      } else drawMail(bx, y + 98, q.k, 0);
      bx += 16;
    }
  } else if (left) ink(c, 'THE BAG CAME HOME EMPTY', VW / 2, y + 93, '#8a7a60', 2, 'center');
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
  const from = hand(at);
  const jar = mouths(hole)[0];
  const side = jar && jar.x < at.x ? -1 : 1;
  demo = carriers().map((k) => {
    // one plain throw of each thing: up and towards the jar, half an arm. Not an answer, only how it flies here
    for (const pw of [0.5, 0.4, 0.62, 0.3]) {
      const trail: Trail = [];
      const out = fly(hole, k, { x: from.x, y: from.y, vx: side * Math.cos(1.08) * arm() * pw, vy: -Math.sin(1.08) * arm() * pw }, trail);
      if (out.end === 'rest') return { c: k, trail };
    }
    return { c: k, trail: [] };
  }).filter((d) => d.trail.length > 4);
};
const DEMO_GAP = 0.9;
const demoSpan = (d: { trail: Trail }): number => Math.min(3, d.trail.length / 40) + DEMO_GAP;
/** The cover's loop: each carrier of the day thrown once, in turn, so the place is seen at work before a finger touches it. */
const drawDemo = () => {
  const total = demo.reduce((n, d) => n + demoSpan(d), 0);
  if (total <= 0) return;
  let t = time % total;
  for (let n = 0; n < demo.length; n++) {
    const d = demo[n];
    if (!d) continue;
    const span = demoSpan(d);
    if (t >= span) {
      t -= span;
      continue;
    }
    carrier = Math.max(0, carriers().indexOf(d.c));
    const fly1 = span - DEMO_GAP;
    const k = Math.min(1, t / fly1);
    const upTo = Math.floor(k * (d.trail.length - 1));
    c.globalAlpha = t > fly1 ? Math.max(0, 1 - (t - fly1) / DEMO_GAP) : 1;
    for (let i = 2; i <= upTo; i += 3) {
      const q = d.trail[i];
      if (q) dot(X(q.x), Y(q.y), 1, '#fff6dc');
    }
    const q = d.trail[upTo];
    if (q) drawMail(X(q.x), Y(q.y), d.c, k < 1 ? upTo * 0.5 : 0);
    c.globalAlpha = 1;
    return;
  }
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
  ink(c, 'ONE THROW. NEW PHYSICS EVERY DAY.', VW / 2, y + 44, PAL.line, 2, 'center');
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
  const foot = fresh ? (todayIx() !== 0 ? 'NEW HERE? ONE WARM-UP THROW FIRST' : 'PULL BACK, LET GO, FEED THE JAR') : `${profile.streak > 0 ? `STREAK ${profile.streak} · ` : ''}${done ? 'DELIVERED TODAY' : 'NOT DELIVERED YET TODAY'}`;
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

const tick = (dt: number) => {
  time += dt;
  const f = flight;
  if (f) {
    // the trail holds 40 points a second: real time for the first half second or so, then faster and faster
    // through open space, easing back to real time for the last stretch so the landing is watched.
    // A flight that is going in slows right down at the jar: the moment before is the best part.
    const remain = f.trail.length - f.i;
    let rate = Math.min(1 + Math.max(0, f.i / 40 - 0.5) * 5, 1 + Math.max(0, remain - 24) / 9);
    if (f.out.end === 'in' && remain < 11) {
      rate = 0.42;
      if (!f.near) {
        f.near = true;
        sfx.near();
      }
    }
    f.i += 40 * dt * rate;
    // things that happen on the way are shown and heard when they happen, not at the landing
    for (const m of f.marks) if (f.i >= m.i) takeStamp(m.n);
    while (f.hops.length && f.i >= (f.hops[0] ?? 0)) {
      const q = f.trail[f.hops[0] ?? 0];
      f.hops.shift();
      if (!q || f.hops.length > 6) continue;
      const cloth = [-1, 1].some((d) => cell(hole, Math.floor(q.x + d * 0.7), Math.floor(q.y)) === 'c');
      if (cloth) {
        sfx.land('cloth', pid(), 0.6);
        puff(X(q.x), Y(q.y), 6, PAL.redLight, 20, 60, 30);
      } else {
        sfx.bounce(f.c.bounce > 1, pid());
        puff(X(q.x), Y(q.y), f.c.bounce > 1 ? 7 : 3, f.c.bounce > 1 ? '#ffffff' : (SURFACE[hole.place] ?? '#ffffff'), 30, hole.place === 'moon' ? 12 : 80, 60);
        if (f.c.bounce > 1) shake(1);
      }
    }
    if (f.i >= f.trail.length && flight === f) {
      flight = null;
      land(f);
    }
  }
  lookAhead();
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

const fire = (vx: number, vy: number) => {
  throwMail(vx, vy);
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
      hole: hole.id, par, best: hole.best, throws: strokes.length, lost, won, out: empty, dead, left, carrier: carriers()[carrier]?.id, stamps: stamps.size, flying: !!flight, arm: arm(),
      note: noteEl && !noteEl.hidden ? noteEl.textContent : '', noteLow: !!noteEl?.classList.contains('low'),
      at: { x: +at.x.toFixed(2), y: +at.y.toFixed(2), hang: at.hang }, seen: { x: +seen.x.toFixed(2), y: +(seen.y + seen.off).toFixed(2) }, walking: !!trip,
      looking: !!watch, hinted: hinted(), card: won ? { y: cardY(), h: cardH() } : null,
      sound: { muted: isMuted(), state: audioState(), played: soundCount() },
      btns: btns.map((k) => ({ ...k })),
    }),
    /** throw at an angle (degrees, 0 = right, 90 = up) and strength (0..1 of this place's arm) with a carrier, then let it land */
    throwAt: (deg: number, power: number, carrierId: string) => {
      const i = carriers().findIndex((k) => k.id === carrierId);
      if (i >= 0) carrier = i;
      const a = (deg * Math.PI) / 180;
      fire(Math.cos(a) * arm() * power, -Math.sin(a) * arm() * power);
    },
    /** throw exactly a recorded stroke, and let it land */
    play: (s: Stroke) => {
      const i = carriers().findIndex((k) => k.id === s.c);
      if (i >= 0) carrier = i;
      fire(s.vx, s.vy);
    },
    answer: () => solve(hole, 4),
  },
});
