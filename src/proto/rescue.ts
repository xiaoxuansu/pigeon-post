// Pigeon Post, the rescue game, playable: the pigeon throws by itself; one tap rescues the letter in the air.
// Ten letters a level, five pigeonholes that shut as they fill, one level per map. All rules live in
// ../game/rescue.ts and time is counted in whole steps there; this page only decides how fast steps are shown.
import { BRAZIER, GOLD_PERFECTS, GROUND, HOLES, LETTERS, MAGNET, ORDER, RACK, RING, STEP, VH, VW, WORLDS, emptyScore, gustAt, hatchAngle, holeTop, judge, magnetAt, mailOf, morayAt, mouthOf, ringAt, startOf, step, tally, tap, throwFor, tideAt } from '../game/rescue';
import type { End, Mail, Score, World, WorldId } from '../game/rescue';
import { PAL, R, hash, unitContext } from './art/base';
import type { Ctx } from './art/base';
import { paintLetter, paintPigeon } from './art/cast';
import { text7, text7Edged, width7 } from './art/font7';
import { scene as changanScene } from './scenes/changan';
import { scene as lagoonScene } from './scenes/lagoon';
import { scene as moonScene } from './scenes/moon';
import type { Pose, Scene } from './scenes/types';

// the painted place behind the play: a post tower of the place, its ground, its far layers, and the courier in its dress
const SCENES: Partial<Record<WorldId, Scene>> = { earth: changanScene, sea: lagoonScene, moon: moonScene };
const art = (): Scene | undefined => SCENES[world.id];

const canvas = document.getElementById('rescue');
if (!(canvas instanceof HTMLCanvasElement)) throw new Error('no canvas');
const c: Ctx = unitContext(canvas, VW, VH);

type Skin = { sky: string[]; ground: string; top: string; wood: string; woodDark: string; streak: string; path: string };
const SKIN: Record<WorldId, Skin> = {
  earth: { sky: ['#de7468', '#e68268', '#ee9368', '#f4a56a', '#f8b86e', '#fbca78', '#fddc8c', '#feeaa8'], ground: PAL.stone, top: PAL.stoneLight, wood: '#a8452c', woodDark: '#6e2616', streak: '#fff6e0', path: '#3a2a3a' },
  sea: { sky: ['#2f7f95', '#2a7088', '#25617a', '#20536c', '#1b465f', '#173a52', '#132f45', '#0f2538'], ground: '#b9a67c', top: '#d9c79a', wood: '#4f6f78', woodDark: '#2a3d47', streak: '#bfeef2', path: '#d5e6ee' },
  moon: { sky: ['#07080f', '#090a13', '#0b0d17', '#0d0f1a', '#0f111d', '#111420', '#131623', '#151926'], ground: '#8d9099', top: '#c4c7ce', wood: '#7c7f88', woodDark: '#4a4d56', streak: '#9fb0d0', path: '#c9d2e4' },
  orbit: { sky: ['#05060c', '#06070f', '#080912', '#0a0b16', '#0b0d19', '#0d0f1d', '#0e1120', '#101324'], ground: '#101324', top: '#2a3350', wood: '#8a8fa0', woodDark: '#4a4f62', streak: '#9fb0d0', path: '#c9d2e4' },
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
    else if (id === 'sea') { tone(300, 0.08, 'sine', 0.14, 500); tone(700, 0.22, 'sine', 0.12, 500, 0.06); }
    else if (id === 'moon') { hiss(0.25, 0.22, 800); tone(120, 0.22, 'sawtooth', 0.1, 80); }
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
  bye: () => { tone(880, 0.6, 'sine', 0.08, -620); },
  poof: () => { hiss(0.3, 0.14, 500); tone(80, 0.2, 'sine', 0.14, -30); },
  // the tower is full: the postmaster's bell, then one rising note for every door that swings open
  towerFull: () => { tone(1568, 0.7, 'sine', 0.12); tone(2093, 0.7, 'sine', 0.08, 0, 0.01); tone(196, 0.4, 'triangle', 0.2, -60); buzz([30, 40, 30, 40, 60]); },
  doorOpen: (i: number) => { tone(note([0, 4, 7, 12, 16][i] ?? 0), 0.22, 'triangle', 0.16); hiss(0.05, 0.08, 1800); },
  fanfare: () => [12, 16, 19, 24].forEach((s, i) => tone(note(s), i === 3 ? 0.6 : 0.16, 'triangle', 0.15, 0, i * 0.09)),
  stamp: (i: number) => { tone(110, 0.12, 'sine', 0.24, -50, i * 0.28); hiss(0.06, 0.14, 700, i * 0.28); },
  seal: () => [24, 28, 31, 36].forEach((s, i) => tone(note(s), 0.5, 'sine', 0.1, 0, 0.9 + i * 0.07)),
  best: () => [7, 12, 16, 19, 24].forEach((s, i) => tone(note(s), 0.18, 'square', 0.06, 0, 1.3 + i * 0.07)),
  pick: () => tone(660, 0.08, 'triangle', 0.1, 200),
  no: () => tone(140, 0.16, 'square', 0.08, -40),
};

/* ---------- what the browser remembers: best score per map (the page works without it) ---------- */

type Best = { points: number; postmarks: number; gold: boolean; delivered: number };
const KEY = 'pigeon-post-rescue-v2';
const isWorldId = (s: string): s is WorldId => s === 'earth' || s === 'sea' || s === 'moon' || s === 'orbit';
const best: Partial<Record<WorldId, Best>> = {};
const loadBest = () => {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return;
    const j: unknown = JSON.parse(raw);
    if (typeof j !== 'object' || j === null) return;
    for (const [id, v] of Object.entries(j)) {
      if (!isWorldId(id) || typeof v !== 'object' || v === null) continue;
      const points: unknown = Reflect.get(v, 'points');
      const postmarks: unknown = Reflect.get(v, 'postmarks');
      const delivered: unknown = Reflect.get(v, 'delivered');
      if (typeof points === 'number' && typeof postmarks === 'number' && typeof delivered === 'number') best[id] = { points, postmarks, delivered, gold: Reflect.get(v, 'gold') === true };
    }
  } catch {
    // no storage here: every visit starts fresh
  }
};
const saveBest = () => {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(best));
  } catch {
    // no storage here
  }
};
loadBest();
let allOpen = false; // a test switch: every map unlocked
/** a map opens when the one before it has earned a postmark */
const unlocked = (i: number): boolean => {
  if (i <= 0 || allOpen) return true;
  const before = ORDER[i - 1];
  return !!before && (best[before]?.postmarks ?? 0) >= 1;
};

/* ---------- state ---------- */

type Bit = { x: number; y: number; vx: number; vy: number; life: number; max: number; col: string; size: number; g: number };
type Phase = 'attract' | 'play' | 'done';
type Sight = { pts: number[]; end: End; x: number; y: number };
type Gag = { kind: 'goose' | 'fish' | 'poof' | 'bye' | 'drop'; x: number; y: number; t0: number };
type Mood = 'idle' | 'cheer' | 'dismay' | 'flinch' | 'dance';
type Record1 = { world: WorldId; taps: number[]; score: Score };

let world: World = WORLDS.earth;
let phase: Phase = 'attract';
let open: boolean[] = [];
let mail: Mail | null = null;
let n = 0; // which letter of the round is in the hand or in the air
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
let trail: { x: number; y: number; tapped: boolean }[] = [];
let bits: Bit[] = [];
let word = { text: '', sub: '', x: 0, y: 0, t0: -9, col: '#fff', big: false };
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
let ringFrom = 0; // orbit: where the ring stood when the last letter ended, to turn on smoothly from
let ringShown = 0;
let courier = { x: 0, y: 0 };
let courierFrom = { x: 0, y: 0 };
let gapFull = 70;
let rate = 1; // how fast steps are being shown right now (for the test hook)
const rounds: Record1[] = [];

const skin = () => SKIN[world.id];
const burst = (x: number, y: number, count: number, cols: string[], speed: number, g = 300, life = 0.7) => {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = speed * (0.3 + Math.random() * 0.7);
    bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - speed * 0.3, life, max: life, col: cols[i % cols.length] ?? '#fff', size: 2 + Math.random() * 2.5, g });
  }
};
const shout = (t: string, x: number, y: number, col: string, big = false, sub = '') => {
  const half = Math.max(width7(t, big ? 3 : 2), width7(sub, 2)) / 2 + 6;
  word = { text: t, sub, x: Math.max(half, Math.min(VW - half, x)), y: Math.max(64, Math.min(GROUND - 40, y)), t0: time, col, big };
};
const feel = (m: Mood) => {
  mood = m;
  moodAt = time;
};
/** where the mouth of pigeonhole i is on screen right now */
const mouthAt = (i: number): { x: number; y: number } => {
  if (world.id !== 'orbit') return { x: RACK.x, y: holeTop(i) + 20 };
  const a = hatchAngle(n, mail ? mail.s : 0, i);
  return { x: RING.x + Math.cos(a) * RING.r, y: RING.y + Math.sin(a) * RING.r };
};

const begin = (id: WorldId, menu: boolean) => {
  world = WORLDS[id];
  phase = menu ? 'attract' : 'play';
  open = Array.from({ length: HOLES }, () => true);
  doorShut = open.map(() => false);
  doorAt = open.map(() => -9);
  reopenAt = open.map(() => -1);
  knockAt = open.map(() => -9);
  mail = null;
  n = 0;
  taps = [];
  marks = [];
  combo = 0;
  score = emptyScore();
  gapLeft = gapFull = 84;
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
  throwFor(world, 0, open); // looked up now, so the throw itself costs nothing
};

const throwNext = () => {
  const plan = throwFor(world, n, open);
  mail = mailOf(world.id, n, plan.launch);
  lastSave = plan.offer.last;
  fate = null;
  trail = [];
  owed = 0;
  thrownAt = time;
  SFX.throwIt();
};
const doTap = () => {
  const m = mail;
  if (!m || m.tapped) return;
  taps[n] = m.s; // a whole step: the referee taps before the step with this number, exactly as here
  tap(world, m);
  fate = foresee(m, false).end;
  tappedEver = true;
  tapClock = time;
  if (phase === 'attract') phase = 'play';
  SFX.tap(world.id);
  freeze = 0.07;
  shake = 3;
  const cols = world.id === 'earth' ? ['#fff6e0', PAL.red, GOLD] : world.id === 'sea' ? ['#dff6ff', '#bfeef2', '#ffffff'] : world.id === 'moon' ? ['#ffffff', '#ffd27a', '#ff8a3c'] : ['#9fe8ff', '#ffffff', '#5fb8ff'];
  burst(m.x, m.y, 14, cols, 130, world.id === 'sea' ? -80 : 80, 0.45);
  shout(world.tapWord, m.x, m.y - 34, '#ffffff');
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
  const next = s.delivered < 4 ? 4 : 7;
  const need = next - s.delivered;
  return need === 1 ? 'ONE MORE FOR A POSTMARK' : `${need} MORE FOR A POSTMARK`;
};

const resolve = (e: End) => {
  const m = mail;
  if (!m) return;
  mail = null;
  ringFrom = ringAt(n, m.s);
  courierFrom = { ...courier };
  const missWord = () => {
    const near = m.tapped && (m.bounces > 0 || (world.id !== 'orbit' && m.x > RACK.x - 46));
    if (e.kind !== 'miss') return;
    if (e.where === 'shut') {
      gag = { kind: 'drop', x: m.x, y: m.y, t0: time };
      SFX.drop();
      shout('BONK!', m.x - 30, m.y - 30, '#ffffff', false, near ? 'SO CLOSE' : '');
    } else if (e.where === 'ground' && world.id === 'earth') {
      gag = { kind: 'goose', x: m.x, y: GROUND, t0: time };
      SFX.honk();
      shout(near ? 'SO CLOSE!' : 'SPLAT!', m.x, GROUND - 46, '#ffffff', false, 'HONK');
    } else if (e.where === 'ground' && world.id === 'sea') {
      gag = { kind: 'fish', x: m.x, y: GROUND - 8, t0: time };
      SFX.gulp();
      shout(near ? 'SO CLOSE!' : 'SUNK!', m.x, GROUND - 46, '#ffffff', false, 'GULP');
    } else if (e.where === 'ground') {
      gag = { kind: 'poof', x: m.x, y: GROUND, t0: time };
      SFX.poof();
      burst(m.x, GROUND, 16, [skin().top, '#ffffff', skin().ground], 90, 60, 0.9);
      shout(near ? 'SO CLOSE!' : 'POOF!', m.x, GROUND - 46, '#ffffff');
    } else {
      gag = { kind: 'bye', x: Math.max(20, Math.min(VW - 20, m.x)), y: Math.max(70, Math.min(VH - 80, m.y)), t0: time };
      SFX.bye();
      shout(world.id === 'sea' ? 'POP!' : 'BYE!', Math.max(40, Math.min(VW - 40, m.x)), Math.max(90, m.y + 30), '#ffffff', false, world.id === 'sea' ? 'UP AND AWAY' : world.id === 'earth' ? '' : 'LOST IN SPACE');
    }
  };
  if (phase === 'attract') {
    // nothing counts until the player has tapped once: the letter misses for all to see, then flies again
    missWord();
    gapLeft = gapFull = 78;
    return;
  }
  if (taps[n] === undefined) taps[n] = -1;
  const t = tally(score, combo, open, e);
  combo = t.combo;
  open = t.open;
  let wait = (flushed ? world.gap[1] : world.gap[0]) + Math.max(0, 6 - n) * 2;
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
    const label = e.perfect && e.lucky ? 'LUCKY PERFECT!' : e.perfect ? 'PERFECT!' : e.lucky ? 'LUCKY!' : 'IN!';
    shout(label, at.x - 50, at.y - 44, e.perfect || e.lucky ? GOLD : '#ffffff', e.perfect, `+${t.gained - (t.flushed ? 500 : 0)}`);
    feel('cheer');
    if (t.flushed) {
      // the tower is full: the biggest moment of a round. The fifth door shuts, a beat, then every door swings open in turn.
      fullAt = time;
      flushed = true;
      for (let i = 0; i < HOLES; i++) reopenAt[i] = time + 0.5 + i * 0.12;
      banner = { text: 'TOWER FULL!', sub: '+500', t0: time + 0.12 };
      SFX.towerFull();
      feel('dance');
      wait += 132;
    }
  } else {
    marks.push('miss');
    SFX.miss();
    missWord();
    feel(m.tapped ? 'flinch' : 'dismay');
  }
  n++;
  if (n >= LETTERS) {
    phase = 'done';
    doneAt = time;
    cardAt = time + (t.flushed ? 2.0 : 1.15); // the last letter keeps its moment
    judged = judge({ world: world.id, taps });
    agree = JSON.stringify(judged) === JSON.stringify(score); // every field, not only the count
    rounds.push({ world: world.id, taps: taps.slice(), score: { ...score, holes: score.holes.slice() } });
    const old = best[world.id];
    hadBest = old?.points ?? 0;
    newBest = score.points > hadBest && score.points > 0;
    best[world.id] = { points: Math.max(hadBest, score.points), postmarks: Math.max(old?.postmarks ?? 0, score.postmarks), delivered: Math.max(old?.delivered ?? 0, score.delivered), gold: (old?.gold ?? false) || score.gold };
    saveBest();
  } else {
    gapLeft = gapFull = wait;
    throwFor(world, n, open); // worked out during the pause, so the throw itself costs nothing
  }
};

/* ---------- touch: anywhere on the page counts ---------- */

const CARD = { x: 20, y: 92, w: VW - 40, h: 432 };
const tileAt = (i: number, y: number) => ({ x: 34 + i * 76, y, w: 64, h: 44 });
const againBox = () => ({ x: CARD.x + 12, y: CARD.y + 318, w: 132, h: 40 });
const nextBox = () => ({ x: CARD.x + CARD.w - 144, y: CARD.y + 318, w: 132, h: 40 });
const inside = (b: { x: number; y: number; w: number; h: number }, x: number, y: number) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
const pickMap = (i: number): boolean => {
  const id = ORDER[i];
  if (!id) return false;
  if (!unlocked(i)) {
    const before = ORDER[i - 1];
    SFX.no();
    banner = { text: 'LOCKED', sub: before ? `DELIVER 4 IN ${WORLDS[before].name}` : '', t0: time };
    return true;
  }
  SFX.pick();
  begin(id, true);
  return true;
};
const press = (clientX: number, clientY: number) => {
  wake();
  const r = canvas.getBoundingClientRect();
  const x = ((clientX - r.left) / Math.max(1, r.width)) * VW;
  const y = ((clientY - r.top) / Math.max(1, r.height)) * VH;
  if (phase === 'done') {
    if (time < cardAt + 0.45) return;
    for (let i = 0; i < ORDER.length; i++) if (inside(tileAt(i, CARD.y + 376), x, y)) { pickMap(i); return; }
    const ni = ORDER.indexOf(world.id) + 1;
    const next = ORDER[ni];
    if (next && inside(nextBox(), x, y)) { pickMap(ni); return; }
    begin(world.id, false);
    return;
  }
  if (phase === 'attract' && !mail?.tapped) {
    for (let i = 0; i < ORDER.length; i++) if (inside(tileAt(i, 584), x, y) && ORDER[i] !== world.id) { pickMap(i); return; }
  }
  doTap();
};
window.addEventListener('pointerdown', (e) => {
  if (e.target instanceof HTMLButtonElement) return;
  e.preventDefault();
  press(e.clientX, e.clientY);
}, { passive: false });
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' || e.code === 'Enter') {
    e.preventDefault();
    if (!e.repeat) press(-1, -1);
  }
});
document.getElementById('r-mute')?.addEventListener('click', (e) => {
  muted = !muted;
  if (e.currentTarget instanceof HTMLElement) e.currentTarget.textContent = muted ? 'Sound off' : 'Sound on';
});

/* ---------- loop ---------- */

/** Looks ahead from this moment: the path the letter takes (a point every 8 steps) and how it ends. */
const foresee = (from: Mail, withTap: boolean): Sight => {
  const g: Mail = { ...from };
  if (withTap) tap(world, g);
  const pts: number[] = [];
  for (;;) {
    const e = step(world, n, g, open);
    if (g.s % 8 === 0) pts.push(g.x, g.y);
    if (e) return { pts, end: e, x: g.x, y: g.y };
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
  if (phase === 'done') return;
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
    let target = ringAt(n, 0);
    while (target < ringFrom + 0.6) target += Math.PI * 2;
    ringShown = ringFrom + (target - ringFrom) * k;
    if (gapLeft <= 0) throwNext();
    return;
  }
  // slow near the tower: that is where the round is won or lost. Quick once nothing can save the letter.
  const m0 = mail;
  const dr = Math.hypot(m0.x - RING.x, m0.y - RING.y) - RING.r;
  const near = world.id === 'orbit' ? m0.tapped && dr > 0 && dr < 26 : m0.vx > 0 && RACK.x - m0.x < 34 && RACK.x - m0.x > 0;
  const doomed = m0.tapped ? fate?.kind === 'miss' : m0.s > lastSave;
  rate = doomed ? (m0.tapped && m0.bounces === 0 && near ? 1 : 3.2) : near ? 0.45 : 1;
  owed += (dt * rate) / STEP;
  while (owed >= 1 && mail) {
    owed -= 1;
    const m = mail;
    const before = m.bounces;
    const e = step(world, n, m, open);
    if (m.bounces > before && !e) {
      // knocked back once, with a clear word; a second knock ends it
      const guarded = world.id === 'sea' && morayAt(n, m.s).at === m.knock;
      SFX.shut();
      shake = 5;
      freeze = 0.09;
      if (m.knock >= 0 && m.knock < HOLES) knockAt[m.knock] = time;
      burst(m.x, m.y, 8, ['#ffffff', skin().top], 90, 200, 0.35);
      shout(guarded ? 'CHOMP!' : m.knock < HOLES && doorShut[m.knock] ? 'SHUT!' : 'CLANG!', m.x - 34, m.y - 30, PAL.redLight);
      fate = foresee(m, false).end;
      feel('flinch');
    }
    if (m.s % 3 === 0) trail.push({ x: m.x, y: m.y, tapped: m.tapped });
    if (e) resolve(e);
    if (freeze > 0) break;
  }
  if (mail) ringShown = ringAt(n, mail.s);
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

const drawMail = (m: Mail) => {
  const { x, y } = m;
  const t = m.s * STEP;
  if (world.id === 'earth') {
    if (m.tapped) {
      // a paper parachute: canopy, three lines
      for (let i = -9; i <= 9; i++) R(c, x + i, y - 26 + Math.round((i * i) / 14), 1, 7 - Math.round((i * i) / 20), ((i + 9) % 6) < 3 ? PAL.red : PAL.paper);
      c.strokeStyle = PAL.line;
      c.lineWidth = 0.6;
      c.beginPath();
      for (const dx of [-9, 0, 9]) {
        c.moveTo(x + dx, y - 19);
        c.lineTo(x, y - 5);
      }
      c.stroke();
    }
    paintLetter(c, x, y, m.tapped ? Math.sin(time * 3) * 0.2 : t * 12);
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
    if (world.id === 'moon' && m.mag >= 0) {
      // the ring has it: a line of force from the capsule to the magnet
      c.strokeStyle = 'rgba(120,220,255,0.9)';
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(RACK.x, holeTop(m.mag) + 20);
      c.stroke();
    }
    if (world.id === 'orbit' && m.tapped) {
      c.strokeStyle = 'rgba(120,220,255,0.55)';
      c.lineWidth = 1;
      c.setLineDash([3, 3]);
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(RING.x, RING.y);
      c.stroke();
      c.setLineDash([]);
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
};

/** one pigeonhole of the tower: its door, its blind or ring, and whatever guards it */
const drawHole = (i: number, lit: boolean) => {
  const y = holeTop(i);
  const h = RACK.pitch - RACK.gap;
  const jolt = time - (knockAt[i] ?? -9) < 0.25 ? Math.sin((time - (knockAt[i] ?? 0)) * 70) * 2.5 : 0;
  const x = RACK.x + jolt;
  const since = time - (doorAt[i] ?? -9);
  const [lo, hi] = mouthOf(world.id, i);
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

/** Orbit: the hub and its ring of five hatches, which really turns */
const drawRing = (lit: number) => {
  const a0 = ringShown;
  for (let s = 0; s < 5; s++) {
    const a = a0 + (s * Math.PI * 2) / 5 + Math.PI / 5;
    c.strokeStyle = '#4a4f62';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(RING.x + Math.cos(a) * 12, RING.y + Math.sin(a) * 12);
    c.lineTo(RING.x + Math.cos(a) * (RING.r - 4), RING.y + Math.sin(a) * (RING.r - 4));
    c.stroke();
  }
  ring(RING.x, RING.y, RING.r - 4, '#8a8fa0', 9);
  ring(RING.x, RING.y, RING.r - 9, '#4a4f62', 1.5);
  disc(RING.x, RING.y, 13, '#8a8fa0');
  disc(RING.x, RING.y, 8, mail?.tapped ? '#7fe0ff' : '#4a4f62');
  for (let i = 0; i < HOLES; i++) {
    const a = a0 + (i * Math.PI * 2) / HOLES;
    const arc = (col: string, wide: number, r: number, half: number) => {
      c.strokeStyle = col;
      c.lineWidth = wide;
      c.beginPath();
      c.arc(RING.x, RING.y, r, a - half, a + half);
      c.stroke();
    };
    if (doorShut[i]) {
      arc(PAL.paper, 9, RING.r - 4, RING.half);
      disc(RING.x + Math.cos(a) * (RING.r - 4), RING.y + Math.sin(a) * (RING.r - 4), 3, PAL.red);
    } else {
      arc('#17121c', 10, RING.r - 4, RING.half);
      arc(time - (doorAt[i] ?? -9) < 0.5 ? '#fff3c4' : '#ffb347', 5, RING.r - 5, RING.half * 0.8);
      if (lit === i) {
        arc(Math.floor(time * 12) % 2 ? '#ffffff' : GOLD, 9, RING.r - 4, RING.half);
        arc('#ffffff', 2, RING.r + 4, RING.half);
      }
    }
    if (time - (knockAt[i] ?? -9) < 0.25) arc(PAL.redLight, 3, RING.r + 3, 0.5);
  }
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

const drawBack = () => {
  const k = skin();
  const sc = art();
  if (sc) {
    sc.back(c, time);
    return;
  }
  k.sky.forEach((col, i) => R(c, -10, (i * VH) / k.sky.length - 10, VW + 20, VH + 20, col));
  if (world.id === 'moon' || world.id === 'orbit') {
    for (let i = 0; i < 80; i++) R(c, hash(i, 1) * VW, hash(i, 2) * (world.id === 'orbit' ? VH : GROUND * 0.9), 1.5, 1.5, hash(i, 4) > 0.5 ? '#ffffff' : '#9fb0d0');
    if (world.id === 'moon') {
      disc(70, 110, 24, '#3f7fb3');
      disc(63, 104, 9, '#5fa36a');
    } else {
      disc(60, 560, 70, '#3a3f52');
      disc(48, 548, 12, '#2c3042');
      disc(92, 590, 8, '#2c3042');
    }
  } else if (world.id === 'earth') {
    disc(250, 120, 22, '#fff3c4');
    for (let x = 0; x < VW; x += 2) {
      const a = (x / VW) * Math.PI * 2;
      R(c, x, 420 - 50 * (0.5 + 0.5 * Math.sin(a * 1.5 + 1)) - 16 * Math.sin(a * 4), 2, 200, '#6fb0ae');
    }
  }
  if (world.id === 'orbit') return;
  R(c, -10, GROUND, VW + 20, VH - GROUND + 10, k.ground);
  R(c, -10, GROUND, VW + 20, 4, k.top);
  for (let i = 0; i < 40; i++) R(c, hash(i, 8) * VW, GROUND + 8 + hash(i, 9) * 100, 3, 1.5, 'rgba(0,0,0,0.14)');
  // the perch
  const p = startOf(world.id, 0);
  R(c, p.x - 26, p.y + 22, 40, GROUND - p.y - 22, k.woodDark);
  R(c, p.x - 30, p.y + 18, 48, 6, k.wood);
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
  if (mood === 'dance' || (phase === 'done' && score.postmarks > 0 && time > doneAt + 0.5)) {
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
  } else if (!windup && rel > 14) {
    // idle: a head-bob on the beat, and a look after the letter
    const beat = (time * 1.6) % 1;
    y += beat < 0.14 ? 1 : 0;
    lean = mail ? 0.25 : beat > 0.5 && beat < 0.64 ? 0.3 : 0;
  }
  if (floating) y += Math.sin(time * 1.3) * 3;
  if (floating) {
    // his tether, back to the depot off the edge of the picture
    c.strokeStyle = 'rgba(200,210,230,0.6)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(-4, 292);
    c.quadraticCurveTo(x * 0.5, y + 26 + Math.sin(time) * 4, x - 4, y - 8);
    c.stroke();
  }
  // in orbit he keeps the pressure suit he wore on the Moon, until that map has a picture of its own
  const sc = world.id === 'orbit' ? moonScene : art();
  if (sc && world.id !== 'earth') {
    // this place dresses him itself (diving hood, pressure suit): hand it the mood as a pose
    const dancing = mood === 'dance' || (phase === 'done' && score.postmarks > 0 && time > doneAt + 0.5);
    const pose: Pose = windup ? 'windup' : rel < 14 ? 'release' : dancing || (mood === 'cheer' && since < 0.5) ? 'cheer' : (mood === 'dismay' && since < 0.7) || (mood === 'flinch' && since < 0.45) ? 'dismay' : 'idle';
    sc.courier(c, x, y - hop, pose, time);
    return;
  }
  paintPigeon(c, { x, y: y - hop, facing, squash, lean, phase: 0, moving: false, grounded: !floating && hop < 1, mounted: false, charging: windup, kite: false, climbing: false, charge: windup ? 1 - gapLeft / 34 : 0, release: rel, vy: 0 });
  if (world.id !== 'earth') {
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
    else disc(bx, by, Math.max(1, Math.round(5 * k)), '#d9dde4');
    ring(bx, by, 10 + t * 18, `rgba(255,255,255,${(0.5 * k).toFixed(2)})`, 1);
  } else {
    // knocked twice: it tumbles down the face of the tower
    const fy = Math.min(world.id === 'orbit' ? VH + 20 : GROUND - 4, g.y + 400 * t * t);
    const fx = g.x - 40 * t;
    if (world.id === 'earth') paintLetter(c, fx, fy, t * 14);
    else if (world.id === 'sea') R(c, fx - 2.5, fy - 6, 5, 9, 'rgba(190,240,225,0.95)');
    else disc(fx, fy, 5, '#d9dde4');
  }
};

const postmark = (cx: number, cy: number, got: boolean, r = 20) => {
  disc(cx, cy, r, got ? PAL.red : '#d9ccae');
  disc(cx, cy, r - 5, PAL.paper);
  if (got) {
    disc(cx, cy, r - 10, PAL.red);
    R(c, cx - r + 7, cy - 2, r * 2 - 14, 4, PAL.paper);
    R(c, cx - r + 10, cy - 1, r * 2 - 20, 2, PAL.red);
  }
};
const goldSeal = (cx: number, cy: number, got: boolean) => {
  const col = got ? GOLD : '#d9ccae';
  for (let p = 0; p < 8; p++) {
    const a = (p * Math.PI) / 4 + (got ? time * 0.6 : 0);
    disc(cx + Math.cos(a) * 17, cy + Math.sin(a) * 17, 5, col);
  }
  disc(cx, cy, 17, col);
  disc(cx, cy, 12, got ? '#fff3c4' : PAL.paper);
  if (got) {
    R(c, cx - 2, cy - 8, 4, 16, PAL.goldDark);
    R(c, cx - 8, cy - 2, 16, 4, PAL.goldDark);
  }
};
const button = (b: { x: number; y: number; w: number; h: number }, label: string, hot: boolean) => {
  R(c, b.x, b.y, b.w, b.h, hot ? PAL.red : '#cdbf9f');
  R(c, b.x, b.y, b.w, 3, hot ? PAL.redLight : '#e6dcc2');
  R(c, b.x, b.y + b.h - 3, b.w, 3, hot ? PAL.redDark : '#a8987a');
  text7(c, label, b.x + b.w / 2, b.y + b.h / 2 - 7, hot ? '#fff3c4' : PAL.line, 2, 'center');
};
/** the ladder of maps: one tile each, the next one always in sight */
const drawLadder = (y: number, dark: boolean) => {
  ORDER.forEach((id, i) => {
    const b = tileAt(i, y);
    const can = unlocked(i);
    const here = id === world.id;
    R(c, b.x, b.y, b.w, b.h, here ? PAL.red : can ? (dark ? '#3a3340' : '#e2d3b0') : dark ? '#26222c' : '#cdbf9f');
    R(c, b.x, b.y, b.w, 2.5, here ? GOLD : 'rgba(255,255,255,0.25)');
    const ink = here ? '#fff3c4' : can ? (dark ? '#fff3c4' : PAL.line) : dark ? '#6a6470' : '#a8987a';
    text7(c, String(i + 1), b.x + 6, b.y + 6, ink, 2);
    if (!can) {
      // a padlock
      R(c, b.x + 30, b.y + 20, 16, 13, ink);
      R(c, b.x + 33, b.y + 11, 2.5, 10, ink);
      R(c, b.x + 40.5, b.y + 11, 2.5, 10, ink);
      R(c, b.x + 33, b.y + 9, 10, 2.5, ink);
    } else {
      const got = best[id];
      for (let p = 0; p < 3; p++) disc(b.x + 30 + p * 11, b.y + 13, 4, (got?.postmarks ?? 0) > p ? (got?.gold ? GOLD : here ? '#fff3c4' : PAL.red) : 'rgba(128,128,128,0.35)');
      text7(c, got ? String(got.points) : 'NEW', b.x + b.w / 2, b.y + 25, ink, 2, 'center');
    }
  });
};

const drawCard = () => {
  const t = time - cardAt;
  if (t < 0) return;
  c.globalAlpha = Math.min(0.55, t * 2);
  R(c, 0, 0, VW, VH, '#14101c');
  c.globalAlpha = 1;
  const y0 = CARD.y + Math.max(0, 1 - t / 0.22) * 50;
  const mid = VW / 2;
  R(c, CARD.x, y0, CARD.w, CARD.h, PAL.paper);
  R(c, CARD.x, y0, CARD.w, 4, PAL.red);
  R(c, CARD.x, y0 + CARD.h - 4, CARD.w, 4, PAL.red);
  for (let i = 0; i < 16; i++) R(c, CARD.x + 4 + i * 20, y0 + 6, 10, 2.5, i % 2 ? PAL.red : PAL.blue);
  const s = score;
  const title = s.gold ? 'GOLD SEAL!' : s.postmarks === 3 ? 'FLAWLESS!' : s.postmarks === 2 ? 'FIRST CLASS' : s.postmarks === 1 ? 'DELIVERED' : 'RETURN TO SENDER';
  text7(c, title, mid, y0 + 18, s.gold ? PAL.goldDark : PAL.red, 3, 'center');
  // points are the big number, counted up
  const shown = Math.round(s.points * Math.min(1, t / 0.7));
  text7(c, String(shown), mid, y0 + 50, PAL.line, 6, 'center');
  text7(c, 'POINTS', mid, y0 + 98, '#7d6e58', 2, 'center');
  if (newBest && t > 0.8) {
    const pulse = Math.floor(t * 6) % 2;
    R(c, mid - 70, y0 + 118, 140, 22, pulse ? PAL.red : PAL.redLight);
    text7(c, 'NEW BEST!', mid, y0 + 122, '#fff3c4', 2, 'center');
  } else text7(c, hadBest > 0 ? `BEST ${Math.max(hadBest, newBest ? 0 : s.points)}` : s.points > 0 ? 'FIRST DELIVERY HERE' : 'NO POINTS YET', mid, y0 + 122, '#7d6e58', 2, 'center');
  // three postmarks with their price, and the rare fourth
  const price = ['4 IN', '7 IN', '10 IN'];
  for (let i = 0; i < 3; i++) {
    const got = i < s.postmarks && t > 0.3 + i * 0.28;
    const cx = CARD.x + 48 + i * 70;
    postmark(cx, y0 + 172, got);
    text7(c, price[i] ?? '', cx, y0 + 198, got ? PAL.red : '#a8987a', 2, 'center');
  }
  goldSeal(CARD.x + 48 + 3 * 70 + 8, y0 + 172, s.gold && t > 1.2);
  text7(c, 'GOLD', CARD.x + 48 + 3 * 70 + 8, y0 + 198, s.gold ? PAL.goldDark : '#a8987a', 2, 'center');
  text7(c, `${s.delivered} OF ${LETTERS} IN`, mid, y0 + 224, PAL.line, 3, 'center');
  text7(c, nearest(s), mid, y0 + 254, PAL.red, 2, 'center');
  text7(c, `PERFECT ${s.perfect}   COMBO ×${s.bestCombo}`, mid, y0 + 278, PAL.line, 2, 'center');
  text7(c, agree ? `LUCKY ${s.lucky}   FULL TOWER ${s.flushes}` : 'REFEREE DISAGREES', mid, y0 + 298, agree ? PAL.line : PAL.red, 2, 'center');
  if (t > 0.45) {
    const ni = ORDER.indexOf(world.id) + 1;
    const next = ORDER[ni];
    const again = { ...againBox(), y: y0 + 318 };
    const nb = { ...nextBox(), y: y0 + 318 };
    const canNext = !!next && unlocked(ni);
    button(next ? again : { ...again, x: mid - 66 }, 'AGAIN', !canNext || s.postmarks < 2);
    if (next) {
      button(nb, canNext ? 'NEXT MAP' : 'LOCKED', canNext && s.postmarks >= 2);
      text7(c, canNext ? `NEXT: ${WORLDS[next].name}` : `4 IN OPENS ${WORLDS[next].name}`, mid, y0 + 362, canNext ? PAL.red : '#7d6e58', 2, 'center');
    } else text7(c, 'THE LAST AND HARDEST MAP', mid, y0 + 362, '#7d6e58', 2, 'center');
    drawLadder(y0 + 380, false);
  }
};

let sightNow: Sight | null = null;
let litNow = -1;
const draw = () => {
  const k = skin();
  const sx = shake ? (Math.random() - 0.5) * shake : 0;
  const sy = shake ? (Math.random() - 0.5) * shake : 0;
  c.save();
  c.translate(sx, sy);
  drawBack();
  drawForce();

  // what a tap RIGHT NOW would do (gold, and the pigeonhole it would enter lit), beside where the letter goes untouched (grey, red cross)
  const m = mail;
  const grey = m && !m.tapped ? foresee(m, false) : null;
  const gold = m ? foresee(m, !m.tapped) : null;
  sightNow = gold;
  const canHelp = !!m && !m.tapped && m.s <= lastSave;
  litNow = gold && gold.end.kind === 'in' ? gold.end.hole : -1;
  if (world.id === 'orbit') drawRing(litNow);
  else drawTower(litNow);

  if (grey && m) {
    dots(grey.pts, k.path, 3, 0.6);
    const gx = Math.max(12, Math.min(VW - 12, grey.x));
    const gy = Math.max(60, Math.min(world.id === 'orbit' ? VH - 20 : GROUND - 2, grey.y));
    cross(gx, gy - 4, 6 + Math.sin(time * 9));
  }
  if (gold && m) {
    const good = gold.end.kind === 'in';
    if (good) {
      dots(gold.pts, '#14101c', 5, 0.55);
      dots(gold.pts, GOLD, 3.5, 1);
      if (world.id === 'orbit') {
        // the ring turns while the capsule falls in: this is where the lit hatch will be when it arrives
        ring(gold.x, gold.y, 7 + Math.sin(time * 16) * 1.5, '#ffffff', 2);
        ring(gold.x, gold.y, 3, GOLD, 2);
      }
    } else if (m.tapped) dots(gold.pts, '#ffffff', 3, 0.5);
    else if (canHelp) dots(gold.pts, GOLD, 2, 0.35);
    if (!good && (m.tapped || canHelp) && gold.end.kind === 'miss' && gold.end.where === 'shut') {
      cross(Math.min(VW - 12, gold.x) - 4, gold.y, 4);
    }
  }
  for (let i = 0; i < trail.length; i += 2) {
    const q = trail[i];
    if (q) R(c, q.x - 1, q.y - 1, 2, 2, q.tapped ? GOLD : 'rgba(255,246,220,0.55)');
  }
  drawCourier();
  drawGag();
  if (m) {
    drawMail(m);
    if (!m.tapped) {
      // the ring on the letter: gold and beating while a tap now delivers, white while it would not yet, grey once nothing can help
      const good = litNow >= 0;
      const r = good ? 13 + Math.sin(time * 16) * 3 : 12;
      ring(m.x, m.y, r, good ? GOLD : canHelp ? 'rgba(255,255,255,0.9)' : 'rgba(150,150,150,0.6)', good ? 3 : canHelp ? 2 : 1);
    }
  }
  for (const b of bits) {
    c.globalAlpha = Math.max(0, b.life / b.max);
    R(c, b.x - b.size / 2, b.y - b.size / 2, b.size, b.size, b.col);
  }
  c.globalAlpha = 1;
  // dark things in the bottom corners stand in front of the flight
  art()?.front(c, time);
  if (time - word.t0 < 0.9) {
    const kk = (time - word.t0) / 0.9;
    const s = (word.big ? 3 : 2) + (kk < 0.12 ? 1 : 0);
    c.globalAlpha = 1 - Math.max(0, kk - 0.6) / 0.4;
    text7Edged(c, word.text, word.x, word.y - kk * 18, word.col, DARK, s, 'center');
    if (word.sub) text7Edged(c, word.sub, word.x, word.y - kk * 18 + s * 7 + 6, '#ffffff', DARK, 2, 'center');
    c.globalAlpha = 1;
  }
  c.restore();
  if (flash > 0) {
    c.globalAlpha = flash;
    R(c, 0, 0, VW, VH, '#fff6d8');
    c.globalAlpha = 1;
  }
  // the big word of a round: the tower is full, and reopens
  const bt = time - banner.t0;
  if (bt >= 0 && bt < 1.5 && banner.text) {
    const pop = bt < 0.1 ? 5 : 4;
    c.globalAlpha = 1 - Math.max(0, bt - 1.15) / 0.35;
    const by = 432;
    R(c, 0, by, VW, 58, 'rgba(20,16,28,0.78)');
    R(c, 0, by, VW, 3, GOLD);
    R(c, 0, by + 55, VW, 3, GOLD);
    if (banner.text === 'LOCKED') {
      text7(c, banner.text, VW / 2, by + 7, '#ffffff', 3, 'center');
      text7(c, banner.sub, VW / 2, by + 35, GOLD, 2, 'center');
    } else {
      text7Edged(c, banner.text, VW / 2 - 34, by + 12 - (pop - 4) * 3, GOLD, DARK, pop > 4 ? 4 : 3, 'center');
      text7Edged(c, banner.sub, VW - 14, by + 12, '#ffffff', DARK, 3, 'right');
    }
    c.globalAlpha = 1;
  }

  // the slip: the place, ONE score, ten letters as ten pips, and the run going
  R(c, 6, 6, VW - 12, 46, PAL.paper);
  R(c, 6, 6, 3, 46, PAL.red);
  text7(c, world.name, 14, 11, PAL.line, 2);
  text7(c, String(score.points), VW - 12, 11, PAL.line, 2, 'right');
  for (let i = 0; i < LETTERS; i++) {
    const x = 14 + i * 19;
    const mk = marks[i];
    const now = i === n && phase !== 'done';
    R(c, x, 31, 15, 15, mk === 'in' ? '#2f8f5a' : mk === 'miss' ? PAL.red : now ? GOLD : '#cdbf9f');
    if (!mk) R(c, x + 1.5, 32.5, 12, 12, now ? '#fff3c4' : PAL.paper);
    else if (mk === 'in') { R(c, x + 3, 38, 3, 3, '#ffffff'); R(c, x + 6, 40, 2, 3, '#ffffff'); R(c, x + 8, 35, 3, 7, '#ffffff'); }
    else { R(c, x + 4, 37, 7, 3, '#ffffff'); }
  }
  if (combo >= 2 && phase !== 'done') text7(c, `×${combo}`, VW - 12, 32, PAL.red, 2, 'right');

  if (phase === 'attract') {
    R(c, 0, GROUND + 2, VW, VH - GROUND - 2, 'rgba(20,16,28,0.86)');
    text7(c, world.how, VW / 2, GROUND + 9, GOLD, 2, 'center');
    text7(c, world.force, VW / 2, GROUND + 28, '#ffffff', 2, 'center');
    const lead = canHelp ? (litNow >= 0 ? 'TAP NOW!' : 'WAIT FOR GOLD') : 'TOO LATE';
    text7(c, lead, VW / 2, GROUND + 47, litNow >= 0 && canHelp ? (Math.floor(time * 8) % 2 ? '#ffffff' : GOLD) : '#b8b0c0', 2, 'center');
    drawLadder(584, true);
  } else if (phase === 'play' && m && !m.tapped && n < 3 && canHelp) {
    // said only while a tap can still help, and never on top of the letter
    const good = litNow >= 0;
    text7Edged(c, good ? 'TAP!' : 'WAIT', VW / 2, GROUND + 30, good ? GOLD : '#d8d0e0', DARK, good ? 4 : 3, 'center');
  }
  if (phase === 'done') drawCard();
};

/* the page fits the window: no scroll, at any size */
const fit = () => {
  const bar = document.getElementById('r-top');
  const used = (bar ? bar.getBoundingClientRect().height : 0) + 14;
  const w = Math.max(160, Math.min(window.innerWidth - 12, ((window.innerHeight - used) * VW) / VH));
  canvas.style.width = `${Math.floor(w)}px`;
  canvas.style.height = `${Math.floor((w * VH) / VW)}px`;
};
window.addEventListener('resize', fit);
fit();

let last = performance.now();
const frame = (now: number) => {
  advance(Math.max(0, Math.min(0.05, (now - last) / 1000)));
  last = now;
  draw();
  requestAnimationFrame(frame);
};
begin('earth', true);
requestAnimationFrame(frame);

Object.assign(window, {
  __rescue: {
    state: () => ({
      world: world.id, phase, n, combo, points: score.points, flying: !!mail, tapped: !!mail?.tapped, s: mail ? mail.s : -1, t: mail ? +(mail.s * STEP).toFixed(3) : -1,
      open: open.map((o) => (o ? 1 : 0)).join(''), doors: doorShut.map((o) => (o ? 0 : 1)).join(''), marks: marks.join(','), score, judged, agree,
      lit: litNow, canHelp: !!mail && !mail.tapped && mail.s <= lastSave, lastSave, rate, card: phase === 'done' && time >= cardAt + 0.45, newBest, word: time - word.t0 < 0.9 ? word.text : '', banner: time - banner.t0 < 1.5 && time >= banner.t0 ? banner.text : '',
      sight: sightNow ? sightNow.end : null, best, unlocked: ORDER.map((_, i) => unlocked(i)), gust: gustAt(n, mail ? mail.s : 0), tide: tideAt(n, mail ? mail.s : 0), moray: morayAt(n, mail ? mail.s : 0).at, magnet: magnetAt(n, mail ? mail.s : 0, open), time,
    }),
    tapNow: doTap,
    world: (i: number) => begin(ORDER[i] ?? 'earth', true),
    unlockAll: () => { allOpen = true; },
    rounds: () => rounds,
    forget: () => { for (const id of ORDER) delete best[id]; saveBest(); },
  },
});
