// Grey-box playtest of one room. Purpose: judge FEEL and DIFFICULTY by hand.
// It uses the same physics contract as tools/roomcheck.mjs; the look is
// placeholder (the lit pixel engine comes after the references are locked).

import roomText from '../game/rooms/tang_huaqing_1.room';
import {
  KITE,
  LAUNCH,
  LETTER,
  MOVE,
  RIDE,
  STEP,
  THROW,
  dropsIn,
  stepMail,
} from '../game/physics';
import type { Carrier, Mail } from '../game/physics';
import {
  bakeBackdrop,
  bakeScenery,
  bakeTiles,
  paintAim,
  paintBackdrop,
  paintFlow,
  paintForeground,
  paintHorse,
  paintHud,
  paintJar,
  paintKite,
  paintLetter,
  paintLight,
  paintMark,
  paintPigeon,
  paintToast,
  paintWater,
  paintWin,
} from './art';
import type { Light, RoomView } from './art';
import { HD, unitContext } from './art/base';
import { paintSpecimen } from './specimen';

/* ---------- room ---------- */

const [head = '', body = ''] = roomText.split('\n---\n');
const flows: Record<string, { x: number; y: number }> = {};
let gravity = 30;
let roomName = 'Room';
for (const line of head.split('\n')) {
  const m = line.match(/^([^:]+):\s*(.*)$/);
  if (!m) continue;
  const key = (m[1] ?? '').trim();
  const val = (m[2] ?? '').trim();
  if (key.startsWith('flow ')) {
    const [fx = 0, fy = 0] = val.split(/\s+/).map(Number);
    flows[key.slice(5).trim()] = { x: fx, y: fy };
  } else if (key === 'gravity') gravity = Number(val);
  else if (key === 'name') roomName = val;
}
const rows = body.split('\n').filter((r) => r.length > 0);
const H = rows.length;
const W = rows[0]?.length ?? 0;
const at = (x: number, y: number): string =>
  y < 0 || x < 0 || x >= W ? '.' : y >= H ? '#' : (rows[y]?.[x] ?? '.');

const fed = new Set<string>();
const isBox = (c: string) => c >= 'a' && c <= 'd';
const isDoor = (c: string) => c >= 'A' && c <= 'D';
const isBridge = (c: string) => c >= '1' && c <= '9';
const bridgeBox = (c: string) => String.fromCharCode(96 + Number(c));
const solid = (x: number, y: number): boolean => {
  const c = at(x, y);
  return c === '#' || (isDoor(c) && !fed.has(c.toLowerCase()));
};
const platform = (x: number, y: number): boolean => {
  const c = at(x, y);
  return c === '=' || (isBridge(c) && fed.has(bridgeBox(c)));
};
const hazard = (x: number, y: number): boolean => at(x, y) === '^';

type Pt = { x: number; y: number };
const boxes: Record<string, Pt> = {};
let startAt: Pt = { x: 2, y: 19 };
let horseAt: Pt | null = null;
let kiteAt: Pt | null = null;
let exitAt: Pt | null = null;
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const c = at(x, y);
    if (isBox(c)) boxes[c] = { x, y };
    if (c === 'P') startAt = { x, y };
    if (c === 'H') horseAt = { x, y };
    if (c === 'K') kiteAt = { x, y };
    if (c === 'E') exitAt = { x, y };
  }
}

/* ---------- state ---------- */

let time = 0;
const geyserOn = () => time % 3.6 < 2.4;
const place = {
  gravity,
  flow: (x: number, y: number) => {
    const c = at(Math.floor(x), Math.floor(y));
    const f = flows[c];
    if (!f) return { x: 0, y: 0 };
    if (c === 'u') return geyserOn() ? f : { x: 0, y: 0 };
    // wind breathes: it is never quite the same twice
    const gust = 0.78 + 0.22 * Math.sin(time * 1.7 + x * 0.3);
    return { x: f.x * gust, y: f.y * gust };
  },
};

const player = {
  x: startAt.x + 0.5,
  y: startAt.y + 1, // feet
  vx: 0,
  vy: 0,
  onGround: false,
  onLadder: false,
  coyote: 0,
  canCut: false,
  dropTimer: 0,
  ladderRegrab: 0,
  facing: 1,
  mounted: false,
  squash: 0, // animation only: >0 stretched tall, <0 squashed flat
  squashV: 0,
  lean: 0, // -1..1, sprung
  leanV: 0,
  runPhase: 0, // 0..1, advanced by distance covered, not by time
  stepHalf: 0,
  runIdle: 99,
};
const horse = { x: (horseAt?.x ?? -99) + 0.5, y: (horseAt?.y ?? 0) + 1, present: horseAt !== null };
let safe = { x: player.x, y: player.y };

type Flying = { m: Mail; carrier: Carrier; trail: Pt[]; spin: number };
let flying: Flying | null = null;
type Mark = { x: number; y: number; text: string; born: number };
const marks: Mark[] = [];
let throws = 0;
let soaked = 0;
let useKite = false;
let hasKite = false;
let won = false;
let wonAt = 0;
const chomp: Record<string, number> = {};
const TOUCH = window.matchMedia('(pointer: coarse)').matches;
let toast = {
  text: TOUCH
    ? 'Hold on the scene to wind up, point, let go to throw'
    : '← → move · Z / Space jump · hold X to wind up, ↑ ↓ to aim, release to throw · E horse · R restart',
  until: 10,
};

/* ---------- input: the reference game's model ----------
   Actions, not keys; a fixed 60 Hz step; a press is latched so a quick tap
   is never lost, and remembered for a short buffer so it can be early. */

const ACTIONS = ['left', 'right', 'up', 'down', 'jump', 'throw', 'swap', 'interact'] as const;
type Action = (typeof ACTIONS)[number];
const KEYMAP: Record<string, Action[]> = {
  ArrowLeft: ['left'], KeyA: ['left'],
  ArrowRight: ['right'], KeyD: ['right'],
  ArrowUp: ['up'], KeyW: ['up'],
  ArrowDown: ['down'], KeyS: ['down'],
  KeyZ: ['jump'], Space: ['jump'],
  KeyX: ['throw'],
  KeyC: ['swap'],
  KeyE: ['interact'], Enter: ['interact'],
};
const held: Record<Action, number> = { left: 0, right: 0, up: 0, down: 0, jump: 0, throw: 0, swap: 0, interact: 0 };
const latch = new Set<Action>();
const cur = new Set<Action>();
const prev = new Set<Action>();
const age: Record<Action, number> = { left: 1e9, right: 1e9, up: 1e9, down: 1e9, jump: 1e9, throw: 1e9, swap: 1e9, interact: 1e9 };
const heldCodes = new Set<string>();

const actionDown = (a: Action) => { held[a]++; latch.add(a); };
const actionUp = (a: Action) => { held[a] = Math.max(0, held[a] - 1); };
const down = (a: Action) => cur.has(a);
const pressed = (a: Action) => cur.has(a) && !prev.has(a);
const released = (a: Action) => !cur.has(a) && prev.has(a);
const buffered = (a: Action, seconds: number) => age[a] < seconds / STEP - 1e-6;
const consume = (a: Action) => { age[a] = 1e9; };
const pollInput = () => {
  prev.clear();
  for (const a of cur) prev.add(a);
  cur.clear();
  for (const a of ACTIONS) if (held[a] > 0 || latch.has(a)) cur.add(a);
  if (hole.on && player.mounted && !won && hole.retryAt === 0) {
    cur.add('right'); // the relay horse knows the road: it runs, you jump and throw
    cur.delete('left');
  }
  latch.clear();
  for (const a of ACTIONS) age[a] = pressed(a) ? 0 : Math.min(1e9, age[a] + 1);
};

window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'KeyK' && !e.repeat) {
    skipToKite();
    return;
  }
  if (e.code === 'KeyR' && !e.repeat) {
    if (hole.on) startHole(true);
    else resetRoom();
    return;
  }
  const list = KEYMAP[e.code];
  if (!list) return;
  e.preventDefault();
  if (heldCodes.has(e.code)) return; // ignore auto-repeat
  heldCodes.add(e.code);
  for (const a of list) actionDown(a);
});
window.addEventListener('keyup', (e) => {
  const list = KEYMAP[e.code];
  if (!list || !heldCodes.delete(e.code)) return;
  for (const a of list) actionUp(a);
});
window.addEventListener('blur', () => {
  heldCodes.clear();
  for (const a of ACTIONS) held[a] = 0;
});

// aiming: keys set an angle; a finger or the mouse may point instead
const aim = { angle: Math.PI / 4, pointer: false, x: 0, y: 0, charging: false, since: 0 };

const canvas = document.getElementById('game');
if (!(canvas instanceof HTMLCanvasElement)) throw new Error('no canvas');
const VIEW_W = 40;
const VIEW_H = 22;
const PX = 16; // units per cell; one unit is HD real pixels (see art/base.ts)
const ctx = unitContext(canvas, VIEW_W * PX, VIEW_H * PX);
let camX = 0;

const toWorld = (clientX: number, clientY: number): Pt => {
  const r = canvas.getBoundingClientRect();
  return {
    x: camX + ((clientX - r.left) / r.width) * VIEW_W,
    y: ((clientY - r.top) / r.height) * VIEW_H,
  };
};
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  canvas.setPointerCapture(e.pointerId);
  const p = toWorld(e.clientX, e.clientY);
  aim.x = p.x;
  aim.y = p.y;
  aim.pointer = true;
  actionDown('throw');
});
canvas.addEventListener('pointermove', (e) => {
  const p = toWorld(e.clientX, e.clientY);
  aim.x = p.x;
  aim.y = p.y;
});
const pointerEnd = () => {
  if (aim.pointer) actionUp('throw');
};
canvas.addEventListener('pointerup', pointerEnd);
canvas.addEventListener('pointercancel', pointerEnd);

const bindHold = (id: string, a: Action) => {
  const el = document.getElementById(id);
  if (!el) return;
  let on = false;
  const off = () => {
    if (on) actionUp(a);
    on = false;
    el.classList.remove('on');
  };
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (!on) actionDown(a);
    on = true;
    el.classList.add('on');
  });
  el.addEventListener('pointerup', off);
  el.addEventListener('pointerleave', off);
  el.addEventListener('pointercancel', off);
};
bindHold('b-left', 'left');
bindHold('b-right', 'right');
bindHold('b-up', 'up');
bindHold('b-down', 'down');
bindHold('b-jump', 'jump');
bindHold('b-ride', 'interact');
// letter or kite: two choices side by side, the one in use lit — tapping a
// choice selects it (a single button that showed the current mode was read
// as "tap to use the kite" and did the opposite)
for (const [id, kite] of [['b-letter', false], ['b-kite', true]] as const) {
  document.getElementById(id)?.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (!hasKite) return;
    useKite = kite;
    toast = { text: kite ? 'Kite: the next throw rides the wind.' : 'Plain letter: the next throw flies straight.', until: time + 2.5 };
  });
}
document.getElementById('b-reset')?.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (hole.on) startHole(true);
  else resetRoom();
});
document.getElementById('b-skip')?.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  skipToKite();
});
const elRide = document.getElementById('b-ride');
const elClimb = document.getElementById('climb');
const elSwap = document.getElementById('mail');
const elLetter = document.getElementById('b-letter');
const elKite = document.getElementById('b-kite');

/* ---------- effects: the reference game's dust, camera and impact ----------
   Definitions and numbers follow its particle and camera tuning (px -> cells). */

type Fx = { burst: number; angle: number; spread: number; speed: [number, number]; life: [number, number]; gravity: number; drag: number; size: number; colors: string[]; alpha: number };
const FX: Record<string, Fx> = {
  stepDust: { burst: 2, angle: -90, spread: 100, speed: [0.375, 1.375], life: [0.18, 0.35], gravity: 2.5, drag: 4, size: 1.6, colors: ['#a08a5c', '#6f5f3e'], alpha: 0.8 },
  jumpDust: { burst: 5, angle: -90, spread: 150, speed: [0.875, 2.5], life: [0.2, 0.4], gravity: 3.75, drag: 4, size: 2, colors: ['#a8915f', '#77633f'], alpha: 0.85 },
  landDust: { burst: 8, angle: -90, spread: 170, speed: [1.25, 3.75], life: [0.25, 0.5], gravity: 5, drag: 5, size: 2.4, colors: ['#b39a66', '#8a7448', '#5c4d30'], alpha: 0.9 },
  // the relay horse raises the red dust of the post road
  redDust: { burst: 4, angle: -110, spread: 110, speed: [0.8, 3], life: [0.3, 0.6], gravity: 3, drag: 4, size: 2.6, colors: ['#c9744a', '#a85a36', '#d99a6c'], alpha: 0.85 },
  splash: { burst: 10, angle: -90, spread: 80, speed: [3.1, 9.4], life: [0.3, 0.6], gravity: 32.5, drag: 0, size: 2, colors: ['#cfe8dc', '#8fb8a8'], alpha: 0.9 },
  spark: { burst: 14, angle: -90, spread: 200, speed: [1.1, 4.4], life: [0.35, 0.9], gravity: -1.9, drag: 2.5, size: 1.6, colors: ['#fff3c4', '#ffd27a', '#d98a3a'], alpha: 1 },
};
type Particle = { x: number; y: number; vx: number; vy: number; age: number; life: number; fx: Fx; color: string };
const particles: Particle[] = [];
let seed = 12345;
const rnd = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};
const burst = (fx: Fx | undefined, x: number, y: number, count?: number) => {
  if (!fx) return;
  for (let i = 0; i < (count ?? fx.burst); i++) {
    const ang = ((fx.angle + (rnd() - 0.5) * fx.spread) * Math.PI) / 180;
    const sp = fx.speed[0] + rnd() * (fx.speed[1] - fx.speed[0]);
    particles.push({
      x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, age: 0,
      life: fx.life[0] + rnd() * (fx.life[1] - fx.life[0]), fx,
      color: fx.colors[Math.floor(rnd() * fx.colors.length)] ?? '#fff',
    });
  }
  if (particles.length > 400) particles.splice(0, particles.length - 400);
};
const stepParticles = (dt: number) => {
  for (let i = particles.length - 1; i >= 0; i--) {
    const q = particles[i];
    if (!q) continue;
    q.age += dt;
    if (q.age >= q.life) {
      particles.splice(i, 1);
      continue;
    }
    const k = Math.max(0, 1 - q.fx.drag * dt);
    q.vx *= k;
    q.vy = q.vy * k + q.fx.gravity * dt;
    q.x += q.vx * dt;
    q.y += q.vy * dt;
  }
};

// camera: looks ahead of the run, flips sides only after a committed turn,
// takes a small downward kick on a hard landing and rattles when hurt
const cam = { lookX: 0, side: 1, runT: 0, runD: 0, kickY: 0, trauma: 0, t: 0, sx: 0, sy: 0 };
let hitstop = 0;
const stepCamera = (dt: number) => {
  const lead = player.mounted ? 6 : 2.5;
  const dir = Math.abs(player.vx) >= 3.75 ? Math.sign(player.vx) : 0;
  if (dir !== 0 && dir !== cam.side) {
    cam.runT += dt;
    cam.runD += Math.abs(player.vx) * dt;
    if (cam.runD >= 1.5 || cam.runT >= 0.3) {
      cam.side = dir;
      cam.runT = 0;
      cam.runD = 0;
    }
  } else {
    cam.runT = 0;
    cam.runD = 0;
  }
  const goal = cam.side * lead;
  const rest = Math.abs(goal - cam.lookX);
  const full = (player.mounted ? 16 : 6.9) * dt;
  cam.lookX = approach(cam.lookX, goal, rest >= 0.625 ? full : Math.max(full * 0.12, (full * rest) / 0.625));
  const target = Math.max(0, Math.min(W - VIEW_W, player.x - VIEW_W / 2 + cam.lookX));
  camX += (target - camX) * (1 - Math.exp(-24 * dt));
  cam.kickY -= cam.kickY * Math.min(1, 14 * dt);
  cam.t += dt;
  cam.sx = 6 * cam.trauma * Math.sin(cam.t * 157);
  cam.sy = 4 * cam.trauma * Math.sin(cam.t * 131 + 1.7);
  cam.trauma = Math.max(0, cam.trauma - 2 * dt);
};

/* ---------- simulation ---------- */

const handPos = (): Pt => ({
  x: player.x + player.facing * 0.3,
  y: player.y - (player.mounted ? RIDE.hand : 1.3),
});

const bodyHits = (x: number, y: number, tall: number, half: number): boolean => {
  for (const h of [0.1, tall * 0.5, tall - 0.1]) {
    if (solid(Math.floor(x - half), Math.floor(y - h))) return true;
    if (solid(Math.floor(x + half), Math.floor(y - h))) return true;
  }
  return false;
};

const respawn = (why: string) => {
  burst(FX.splash, player.x, player.y - 0.4, 14);
  cam.trauma = Math.min(1, cam.trauma + 0.5);
  hitstop = 8;
  player.x = safe.x;
  player.y = safe.y;
  player.vx = 0;
  player.vy = 0;
  soaked++;
  toast = { text: why, until: time + 2.2 };
};

const resetRoom = () => {
  fed.clear();
  marks.length = 0;
  flying = null;
  throws = 0;
  soaked = 0;
  won = false;
  time = 0;
  player.x = startAt.x + 0.5;
  player.y = startAt.y + 1;
  player.vx = 0;
  player.vy = 0;
  player.mounted = false;
  player.onLadder = false;
  player.onGround = false;
  player.facing = 1;
  aim.charging = false;
  aim.pointer = false;
  useKite = false;
  hasKite = false;
  camX = 0;
  cam.lookX = 0;
  cam.side = 1;
  cam.trauma = 0;
  cam.kickY = 0;
  particles.length = 0;
  toast = { text: 'Back to the start of the road.', until: 2 };
  if (horseAt) {
    horse.x = horseAt.x + 0.5;
    horse.y = horseAt.y + 1;
  }
  safe = { x: player.x, y: player.y };
};

// playtest shortcut: the first three jars count as fed, and the courier
// stands on the palace terrace beside the kite
const skipToKite = () => {
  if (!kiteAt) return;
  resetRoom();
  for (const id of ['a', 'b', 'c']) if (boxes[id]) fed.add(id);
  player.x = kiteAt.x + 2.5;
  player.y = kiteAt.y + 1;
  player.facing = -1;
  safe = { x: player.x, y: player.y };
  camX = Math.max(0, Math.min(W - VIEW_W, player.x - VIEW_W / 2));
  toast = { text: 'Skipped ahead: the kite is just to your left.', until: 5 };
};

/* ---------- the daily hole ----------
   One short piece of the room played like a golf hole: a run, a jump, one
   throw. Miss and you are back at the start at once; the score is how many
   letters it took, against a par. Thirty seconds, one thumb. */

const hole = { on: false, jar: 'a', par: 3, startX: 17.5, retryAt: 0, wonAt: 0, lastSoaked: 0, holdUntil: 0 };
const holeScore = (n: number): string => {
  const d = n - hole.par;
  if (n === 1) return 'first throw!';
  if (d <= -1) return `${n} throws, one under par`;
  if (d === 0) return `${n} throws, par`;
  return `${n} throws, ${d} over par`;
};
const shareLine = (): string => {
  const marks = '✉️'.repeat(Math.min(throws, 8)) + (throws > 8 ? '…' : '');
  return `The Long Delivery · Day 1 · The saddle throw\n${marks} ${throws}/${hole.par} — ${holeScore(throws)} · ${Math.floor(wonAt / 60)}:${String(Math.floor(wonAt % 60)).padStart(2, '0')}`;
};
const elShare = document.getElementById('share');
const elShareText = document.getElementById('share-text');
const startHole = (fresh: boolean) => {
  const keep = { throws, soaked, time };
  resetRoom();
  if (!fresh) {
    throws = keep.throws;
    soaked = keep.soaked;
    time = keep.time;
  }
  hole.retryAt = 0;
  hole.wonAt = 0;
  hole.lastSoaked = soaked;
  hole.holdUntil = time + (fresh ? 1.6 : 0.7); // a breath before each run, so the start can be read
  player.x = hole.startX;
  player.y = startAt.y + 1;
  player.mounted = horse.present;
  player.vx = RIDE.run; // he arrives at a gallop
  player.facing = 1;
  horse.x = player.x;
  horse.y = player.y;
  safe = { x: player.x, y: player.y };
  camX = Math.max(0, Math.min(W - VIEW_W, player.x - VIEW_W / 2 + 6));
  cam.lookX = 6;
  if (elShare) elShare.hidden = true;
  toast = fresh
    ? { text: TOUCH ? 'The horse runs by itself. Jump the river, then press on the scene, aim, and let go.' : 'The horse runs by itself. Space: jump the river. Hold X, aim with ↑ ↓, let go to throw.', until: time + 7 }
    : { text: '', until: 0 };
};
const stepHole = () => {
  if (!hole.on || won) return;
  if (soaked !== hole.lastSoaked) return startHole(false);
  if (hole.wonAt && time >= hole.wonAt) {
    won = true;
    wonAt = time;
    if (elShareText) elShareText.textContent = shareLine();
    if (elShare) elShare.hidden = false;
    return;
  }
  // rode past without a letter in the air: that run is spent
  if (!hole.retryAt && !hole.wonAt && !flying && !aim.charging && player.x > 67.5) hole.retryAt = time + 0.5;
  if (hole.retryAt && !hole.wonAt && time >= hole.retryAt) startHole(false);
};
// the hole uses its own, kinder place for the jar; the full room keeps the hard one
const setCell = (x: number, y: number, ch: string) => {
  const r = rows[y];
  if (r) rows[y] = r.slice(0, x) + ch + r.slice(x + 1);
};
const placeJar = (id: string, x: number, y: number) => {
  const p = boxes[id];
  if (!p || (p.x === x && p.y === y)) return;
  setCell(p.x, p.y, '.');
  for (const dx of [-1, 0, 1]) setCell(p.x + dx, p.y + 1, '.');
  setCell(x, y, id);
  for (const dx of [-1, 0, 1]) setCell(x + dx, y + 1, '=');
  boxes[id] = { x, y };
  tilesKey = '?';
};
const ROOM_JAR = { x: boxes[hole.jar]?.x ?? 64, y: boxes[hole.jar]?.y ?? 14 };
const HOLE_JAR = { x: 66, y: 17 };
const setMode = (on: boolean) => {
  hole.on = on;
  placeJar(hole.jar, on ? HOLE_JAR.x : ROOM_JAR.x, on ? HOLE_JAR.y : ROOM_JAR.y);
  document.getElementById('m-hole')?.classList.toggle('sel', on);
  document.getElementById('m-room')?.classList.toggle('sel', !on);
  const skip = document.getElementById('b-skip');
  if (skip) skip.hidden = on;
  for (const id of ['b-left', 'b-right']) {
    const b = document.getElementById(id);
    if (b) b.hidden = on; // in the hole the horse runs by itself: one button, one finger on the scene
  }
  if (elShare) elShare.hidden = true;
  if (on) startHole(true);
  else resetRoom();
};
document.getElementById('m-hole')?.addEventListener('click', () => setMode(true));
document.getElementById('m-room')?.addEventListener('click', () => setMode(false));
document.getElementById('share-copy')?.addEventListener('click', () => {
  const text = shareLine();
  const done = () => {
    const b = document.getElementById('share-copy');
    if (b) b.textContent = 'Copied';
  };
  try {
    navigator.clipboard.writeText(text).then(done, () => undefined);
  } catch {
    // clipboard not available here: the text is on screen to copy by hand
  }
});

const approach = (v: number, target: number, step: number) =>
  v < target ? Math.min(target, v + step) : Math.max(target, v - step);

const nearLadder = (): number | null => {
  // the nearest ladder column within reach of the courier's body
  for (const ox of [0, -0.38, 0.38]) {
    const cx = Math.floor(player.x + ox);
    if (at(cx, Math.floor(player.y - 0.5)) === 'l' || at(cx, Math.floor(player.y - 1.2)) === 'l') return cx + 0.5;
  }
  return null;
};

const throwNow = () => {
  const charge = Math.min(1, (time - aim.since) / THROW.windUp);
  const power = THROW.minPower + (1 - THROW.minPower) * charge;
  const hand = handPos();
  let dx: number;
  let dy: number;
  if (aim.pointer) {
    dx = aim.x - hand.x;
    dy = aim.y - hand.y;
    const len = Math.hypot(dx, dy) || 1;
    dx /= len;
    dy /= len;
    player.facing = dx >= 0 ? 1 : -1;
  } else {
    dx = Math.cos(aim.angle) * player.facing;
    dy = -Math.sin(aim.angle);
  }
  const speed = LAUNCH.arm * power;
  // the mail keeps the courier's own velocity: the whole point of the game
  flying = {
    m: { x: hand.x, y: hand.y, vx: dx * speed + player.vx, vy: dy * speed + player.vy },
    carrier: useKite ? KITE : LETTER,
    trail: [],
    spin: 0,
  };
  throws++;
};

const stepPlayer = (dt: number) => {
  const P = player.mounted ? RIDE : MOVE;
  const prevVx = player.vx;
  const prevX = player.x;
  let justLanded = false;
  const tall = player.mounted ? 2.4 : 1.5;
  const half = player.mounted ? 0.75 : 0.3;
  const charging = aim.charging;
  const mx = (down('right') ? 1 : 0) - (down('left') ? 1 : 0);
  if (mx !== 0 && !(charging && aim.pointer)) player.facing = mx;

  if (kiteAt && !hasKite && Math.abs(player.x - kiteAt.x - 0.5) < 0.9 && Math.abs(player.y - kiteAt.y - 1) < 1.6) {
    hasKite = true;
    useKite = true;
    toast = {
      text: TOUCH
        ? 'A paper kite, now in use: mail tied to it rides the wind. Choose Letter or Kite at the lower right.'
        : 'A paper kite, now in use: mail tied to it rides the wind. C switches between kite and plain letter.',
      until: time + 7,
    };
  }
  if (pressed('swap') && hasKite) {
    useKite = !useKite;
    toast = { text: useKite ? 'Kite: the next throw rides the wind.' : 'Plain letter: the next throw flies straight.', until: time + 2.5 };
  }

  // throw: hold to wind up, release to let go (the reference game's charged action)
  if (pressed('throw') && !flying && !won) {
    aim.charging = true;
    aim.since = time;
  }
  if (aim.charging && !aim.pointer) {
    aim.angle += ((down('up') ? 1 : 0) - (down('down') ? 1 : 0)) * 1.7 * dt;
    aim.angle = Math.max(0.05, Math.min(1.52, aim.angle));
  }
  if (aim.charging && released('throw')) {
    aim.charging = false;
    throwNow();
    aim.pointer = false;
  }
  if (!down('throw')) aim.pointer = aim.charging ? aim.pointer : false;

  // the horse: interact beside it to mount, interact again to dismount
  const byHorse = horse.present && !player.mounted && Math.abs(horse.x - player.x) < 1.6 && Math.abs(horse.y - player.y) < 1;
  if (pressed('interact') && horse.present && !hole.on) {
    if (player.mounted) {
      player.mounted = false;
      horse.x = player.x;
      horse.y = player.y;
    } else if (byHorse && player.onGround) {
      player.mounted = true;
      player.x = horse.x;
    }
  }

  // ladders (on foot only): press up or down beside one to take hold
  player.ladderRegrab = Math.max(0, player.ladderRegrab - dt);
  const ladderX = player.mounted ? null : nearLadder();
  if (!player.onLadder && ladderX !== null && player.ladderRegrab === 0 && !charging && (down('up') || (down('down') && !player.onGround))) {
    player.onLadder = true;
    player.vx = 0;
  }
  if (player.onLadder && ladderX === null) player.onLadder = false;

  if (player.onLadder && ladderX !== null) {
    player.x = approach(player.x, ladderX, 7.5 * dt);
    player.vx = 0;
    player.vy = charging ? 0 : down('up') ? -MOVE.ladderUp : down('down') ? MOVE.ladderDown : 0;
    if (buffered('jump', MOVE.jumpBuffer)) {
      consume('jump');
      player.onLadder = false;
      player.ladderRegrab = 0.2;
      player.vy = down('down') ? 0 : -MOVE.jumpSpeed;
      player.vx = mx * MOVE.run;
      player.canCut = true;
    }
  } else {
    // run: instant to answer, quicker still to turn
    const mult = player.onGround ? 1 : P.airMult;
    const want = mx * P.run;
    if (mx === 0) player.vx = approach(player.vx, 0, P.decel * mult * dt);
    else if (player.vx !== 0 && Math.sign(player.vx) !== mx) {
      player.vx = approach(player.vx, want, (player.onGround ? P.turn : P.accel * mult) * dt);
    } else player.vx = approach(player.vx, want, P.accel * mult * dt);

    // gravity, with a held jump hanging a moment at the apex
    let grav = gravity;
    if (down('jump') && Math.abs(player.vy) < P.halfGravBelow) grav *= 0.5;
    player.vy = Math.min(P.maxFall, player.vy + grav * dt);

    player.coyote = player.onGround ? P.coyote : Math.max(0, player.coyote - dt);
    if (buffered('jump', P.jumpBuffer) && player.coyote > 0) {
      consume('jump');
      if (down('down') && !player.mounted && platformUnder()) {
        player.dropTimer = 0.15; // down + jump: drop through a platform
        burst(FX.stepDust, player.x, player.y, 2);
      } else {
        player.vy = -P.jumpSpeed;
        player.canCut = true;
        kick(P.stretchJump);
        burst(FX.jumpDust, player.x, player.y, player.mounted ? 9 : undefined);
      }
      player.coyote = 0;
      player.onGround = false;
    }
    if (player.canCut && !down('jump') && player.vy < 0) {
      player.vy *= P.jumpCut; // let go early: a shorter hop
      player.canCut = false;
    }
    if (player.vy >= 0) player.canCut = false;
  }
  player.dropTimer = Math.max(0, player.dropTimer - dt);

  // horizontal
  const nx = player.x + player.vx * dt;
  if (nx < half || nx > W - half) player.vx = 0;
  else if (!bodyHits(nx, player.y - 0.02, tall, half)) player.x = nx;
  else if (bodyHits(player.x, player.y - 0.02, tall, half)) {
    // already inside something: never trap the courier, push him out
    for (let d = 0.05; d <= 1.6; d += 0.05) {
      const dir = [1, -1].find((sg) => !bodyHits(player.x + sg * d, player.y - 0.02, tall, half));
      if (dir) {
        player.x += dir * d;
        break;
      }
    }
    player.vx = 0;
  } else {
    // stop flush against the wall instead of a step short of it
    let lo = player.x;
    let hi = nx;
    for (let i = 0; i < 6; i++) {
      const mid = (lo + hi) / 2;
      if (bodyHits(mid, player.y - 0.02, tall, half)) hi = mid;
      else lo = mid;
    }
    player.x = lo;
    player.vx = 0;
  }

  // vertical
  const ny = player.y + player.vy * dt;
  const wasGround = player.onGround;
  const fallSpeed = player.vy;
  player.onGround = false;
  if (player.vy >= 0) {
    const row = Math.floor(ny);
    const wasAbove = player.y <= row + 0.001;
    let floor = false;
    for (const ox of [-(half - 0.01), 0, half - 0.01]) {
      const cx = Math.floor(player.x + ox);
      if (solid(cx, row)) floor = true;
      else if (platform(cx, row) && wasAbove && player.dropTimer === 0 && !player.onLadder) floor = true;
    }
    if (floor && wasAbove) {
      player.y = row;
      player.vy = 0;
      player.onGround = true;
      player.onLadder = false;
      if (!wasGround && fallSpeed > 4) {
        kick(-(0.08 + (P.squashLand - 0.08) * Math.min(1, fallSpeed / P.maxFall)));
        burst(FX.landDust, player.x, player.y, Math.round((3 + (fallSpeed * 16) / 50) * (player.mounted ? 1.6 : 1)));
        const hard = (fallSpeed - 0.8 * P.maxFall) / (0.2 * P.maxFall);
        if (player.mounted) cam.kickY += 3;
        else if (hard >= 0) cam.kickY += 2 + 2 * Math.min(1, hard);
        justLanded = true;
      }
    } else player.y = ny;
  } else if (bodyHits(player.x, ny, tall, half - 0.01)) {
    // bonked: slip past a corner if only the edge of the head caught it
    let slipped = false;
    if (P.cornerNudge > 0) {
      for (const n of [0.0625, 0.125, 0.1875, 0.25]) {
        for (const sgn of [1, -1]) {
          if (!slipped && !bodyHits(player.x + sgn * n, ny, tall, half - 0.01)) {
            player.x += sgn * n;
            player.y = ny;
            slipped = true;
          }
        }
      }
    }
    if (!slipped) player.vy = 0;
  } else player.y = ny;

  // weight lives in the animation, on damped springs: stretch on the way up
  // and down, squash on landing, a lean into speed and into acceleration
  const airborne = !player.onGround && !player.onLadder;
  const w = Math.PI * 2 * 7;
  const squashTarget = airborne ? 0.1 * Math.min(1, Math.abs(player.vy) / P.maxFall) : 0;
  player.squashV += (w * w * (squashTarget - player.squash) - 2 * 0.35 * w * player.squashV) * dt;
  player.squash += player.squashV * dt;
  const accelN = Math.max(-1, Math.min(1, (player.vx - prevVx) / dt / P.accel));
  const leanTarget = 0.6 * Math.max(-1.5, Math.min(1.5, player.vx / P.run)) + 0.4 * accelN;
  const wl = Math.PI * 2 * 5;
  player.leanV += (wl * wl * (leanTarget - player.lean) - 2 * 0.9 * wl * player.leanV) * dt;
  player.lean += player.leanV * dt;

  // the run cycle is driven by ground covered; each half-cycle is a footfall
  if (player.onGround && !player.onLadder) {
    const moved = player.x - prevX;
    if (justLanded) {
      player.runPhase = 0;
      player.stepHalf = 0;
      player.runIdle = 0;
    }
    if (moved !== 0) {
      if (player.runIdle >= 6) {
        player.runPhase = 0.28; // from rest: start on a push-off
        player.stepHalf = 0;
      }
      player.runIdle = 0;
      player.runPhase = (player.runPhase + Math.abs(moved) / (player.mounted ? 6 : 5)) % 1;
      const halfNow = player.runPhase < 0.5 ? 0 : 1;
      if (halfNow !== player.stepHalf) {
        player.stepHalf = halfNow;
        burst(player.mounted ? FX.redDust : FX.stepDust, player.x - player.facing * (player.mounted ? 0.7 : 0.1), player.y);
      }
    } else if (player.runIdle < 99) player.runIdle++;
  } else player.runIdle = 99;

  if (player.onGround && solid(Math.floor(player.x), Math.floor(player.y))) {
    safe = { x: player.x, y: player.y };
  }
  if (hazard(Math.floor(player.x), Math.floor(player.y - 0.2)) || player.y > H + 3) {
    respawn(player.mounted ? 'The horse refuses to discuss it.' : 'Soaked. The mail is dry; the courier is not.');
  }
  if (exitAt && Math.floor(player.x) === exitAt.x && Math.abs(player.y - 1 - exitAt.y) < 1.2 && !won) {
    won = true;
    wonAt = time;
  }

  // touch controls show only what applies right now
  if (elRide) {
    elRide.hidden = hole.on || !(player.mounted || byHorse);
    elRide.textContent = player.mounted ? 'Dismount' : 'Mount';
  }
  if (elClimb) elClimb.hidden = ladderX === null;
  if (elSwap) {
    elSwap.hidden = !hasKite;
    elLetter?.classList.toggle('sel', !useKite);
    elKite?.classList.toggle('sel', useKite);
  }
};

const platformUnder = (): boolean => {
  const row = Math.floor(player.y + 0.01);
  return platform(Math.floor(player.x), row) && !solid(Math.floor(player.x), row);
};

const kick = (amount: number) => {
  player.squash = amount;
  player.squashV = 0;
};

const nearestBox = (x: number): { id: string; p: Pt } | null => {
  let best: { id: string; p: Pt } | null = null;
  for (const [id, p] of Object.entries(boxes)) {
    if (fed.has(id)) continue;
    if (!best || Math.abs(p.x - x) < Math.abs(best.p.x - x)) best = { id, p };
  }
  return best;
};

const endFlight = (text: string) => {
  if (!flying) return;
  marks.push({ x: flying.m.x, y: flying.m.y, text, born: time });
  if (marks.length > 6) marks.shift();
  flying = null;
  if (hole.on) hole.retryAt = time + 0.9; // a miss: straight back to the start of the run
};

const stepMailFlight = (dt: number) => {
  const f = flying;
  if (!f) return;
  const prevY = f.m.y;
  const startX = f.trail[0]?.x ?? f.m.x;
  stepMail(f.m, place, f.carrier, dt);
  f.spin += dt * (f.carrier === KITE ? 1.5 : 9);
  f.trail.push({ x: f.m.x, y: f.m.y });
  if (f.trail.length > 160) f.trail.shift();
  const cx = Math.floor(f.m.x);
  const cy = Math.floor(f.m.y);
  const c = at(cx, cy);
  if (isBox(c)) {
    if (fed.has(c)) return endFlight('ALREADY FED');
    if (dropsIn(prevY, f.m, cy)) {
      fed.add(c);
      chomp[c] = time;
      toast = { text: 'DELIVERED — it chews thoughtfully.', until: time + 2.4 };
      burst(FX.spark, cx + 0.5, cy + 0.1);
      hitstop = 4;
      flying = null;
      if (hole.on && c === hole.jar) hole.wonAt = time + 0.9;
      return;
    }
    return endFlight('HIT THE RIM');
  }
  if (cx < -2 || cx > W + 2 || cy < -40) return endFlight('LOST');
  if (hazard(cx, cy)) {
    burst(FX.splash, f.m.x, cy + 0.1, 6);
    return endFlight('SANK');
  }
  if (solid(cx, cy) || platform(cx, cy) || cy >= H) {
    const target = nearestBox(f.m.x);
    if (!target) return endFlight('RETURNED');
    const dir = Math.sign(target.p.x - startX) || 1;
    const short = (target.p.x - f.m.x) * dir > 1.2;
    const long = (f.m.x - target.p.x) * dir > 1.2;
    return endFlight(short ? 'FELL SHORT' : long ? 'OVERSHOT' : 'SO CLOSE');
  }
};

/* ---------- drawing (placeholder look) ---------- */

let camPx = 0;
const snap = (v: number) => Math.round(v * HD) / HD;
const px = (x: number) => snap(x * PX) - camPx + Math.round(cam.sx);
const py = (y: number) => snap(y * PX + cam.sy + cam.kickY);

const view: RoomView = {
  W,
  H,
  at,
  open: (ch) => (isDoor(ch) ? !fed.has(ch.toLowerCase()) : fed.has(bridgeBox(ch))),
  isDoor,
  isBridge,
  isBox,
};
const backdrop = bakeBackdrop();
const lights: Light[] = [];
const scenery = bakeScenery(view, lights);
if (exitAt) lights.push({ x: (exitAt.x + 0.5) * PX, y: exitAt.y * PX - 6, r: 84, col: '255,224,150' });
let tiles = bakeTiles(view);
let tilesKey = '';
let wonWall = 0;

let specimenOn = false;
const draw = () => {
  if (specimenOn) {
    paintSpecimen(ctx, time);
    return;
  }
  camPx = snap(camX * PX);
  const ox = -camPx + Math.round(cam.sx);
  const oy = Math.round(cam.sy + cam.kickY);
  paintBackdrop(ctx, backdrop, camPx);
  ctx.drawImage(scenery, ox, oy);
  const key = [...fed].sort().join('');
  if (key !== tilesKey) {
    tiles = bakeTiles(view);
    tilesKey = key;
  }
  paintWater(ctx, view, camPx, time, Math.round(cam.sx), oy);
  ctx.drawImage(tiles, ox, oy);

  const x0 = Math.floor(camX) - 1;
  for (let y = 0; y < H; y++) {
    for (let x = x0; x < x0 + VIEW_W + 3; x++) {
      const c = at(x, y);
      const f = flows[c];
      if (f && (c !== 'u' || geyserOn())) paintFlow(ctx, px(x), py(y), f.x, f.y, x * 31 + y * 17, time, c === 'u');
      if (c === 'K' && !hasKite) paintKite(ctx, px(x + 0.5), py(y + 0.2) + Math.round(Math.sin(time * 2.4) * 2), time);
    }
  }

  for (const [id, p] of Object.entries(boxes)) {
    const isFed = fed.has(id);
    const chew = isFed && time - (chomp[id] ?? -9) < 1.2 ? Math.abs(Math.sin(time * 22)) * 0.12 : 0;
    paintJar(ctx, px(p.x), py(p.y), isFed, chew, (time + p.x) % 4.2 < 0.15, time);
  }

  if (horse.present && !player.mounted) paintHorse(ctx, px(horse.x), py(horse.y), 1, 0, 0, true);
  if (player.mounted) paintHorse(ctx, px(player.x), py(player.y), player.facing, player.runPhase, Math.abs(player.vx), player.onGround);
  paintPigeon(ctx, {
    x: px(player.x) + (player.mounted ? -player.facing * 2 : 0),
    y: py(player.y) - (player.mounted ? 21 : 0),
    facing: player.facing,
    squash: player.squash,
    lean: player.lean * (player.mounted ? 0.4 : 1),
    phase: player.onLadder ? player.y : player.runPhase,
    moving: Math.abs(player.vx) > 0.5,
    grounded: player.onGround,
    mounted: player.mounted,
    charging: aim.charging,
    kite: useKite,
    climbing: player.onLadder,
  });

  for (const q of particles) {
    const k = q.age / q.life;
    ctx.globalAlpha = q.fx.alpha * (1 - k);
    ctx.fillStyle = q.color;
    const sz = Math.max(1, Math.round((q.fx.size + (1 - q.fx.size) * k) * 2));
    ctx.fillRect(px(q.x), py(q.y) - sz, sz, sz);
  }
  ctx.globalAlpha = 1;

  if (flying) {
    for (let i = 0; i < flying.trail.length; i += 6) {
      const t = flying.trail[i];
      if (!t) continue;
      ctx.globalAlpha = 0.25 + (0.5 * i) / flying.trail.length;
      ctx.fillStyle = '#fff6dc';
      ctx.fillRect(px(t.x), py(t.y), 2, 2);
    }
    ctx.globalAlpha = 1;
    if (flying.carrier === KITE) paintKite(ctx, px(flying.m.x), py(flying.m.y), time, true);
    else paintLetter(ctx, px(flying.m.x), py(flying.m.y), flying.spin);
  }

  paintLight(ctx, lights, camPx - Math.round(cam.sx), time);
  paintForeground(ctx, backdrop, camPx);

  for (const m of marks) {
    const age = time - m.born;
    if (age > 5) continue;
    paintMark(ctx, px(m.x), py(m.y - 1 - Math.min(1, age * 2)), m.text, Math.max(0, Math.min(1, 5 - age)));
  }

  if (aim.charging) {
    const charge = Math.min(1, (time - aim.since) / THROW.windUp);
    const h = handPos();
    let dx: number;
    let dy: number;
    if (aim.pointer) {
      dx = aim.x - h.x;
      dy = aim.y - h.y;
      const len = Math.hypot(dx, dy) || 1;
      dx /= len;
      dy /= len;
    } else {
      dx = Math.cos(aim.angle) * player.facing;
      dy = -Math.sin(aim.angle);
    }
    // only a short stub of direction — no trajectory preview
    paintAim(ctx, px(h.x), py(h.y), dx, dy, charge, px(player.x), py(player.y - (player.mounted ? 3.6 : 2.3)));
  }

  paintHud(ctx, {
    fed: hole.on ? [fed.has(hole.jar)] : Object.keys(boxes).sort().map((id) => fed.has(id)),
    throws,
    soaked,
    seconds: time,
    kite: useKite,
    hasKite,
    steamOn: geyserOn(),
    title: hole.on ? `DAY 1 · THE SADDLE THROW · PAR ${hole.par}` : 'HUAQING PALACE · TANG, 750',
  });
  if (time < toast.until && !won) paintToast(ctx, toast.text, toast.until - time);
  if (won) {
    if (!wonWall) wonWall = performance.now();
    paintWin(ctx, { title: hole.on ? `The saddle throw — par ${hole.par}: ${holeScore(throws)}` : roomName, throws, soaked, seconds: wonAt, k: (performance.now() - wonWall) / 1000 });
  } else wonWall = 0;
};

/* ---------- loop ---------- */

const tick = () => {
  pollInput();
  if (hitstop > 0) {
    hitstop--; // a held beat on impact: the world freezes, the camera does not
    stepCamera(STEP);
    return;
  }
  if (hole.on && !won && time < hole.holdUntil) {
    time += STEP; // the horse paws the ground; nothing moves yet
    stepParticles(STEP);
    stepCamera(STEP);
    return;
  }
  if (!won) {
    time += STEP;
    stepPlayer(STEP);
    stepMailFlight(STEP / 2);
    stepMailFlight(STEP / 2);
    stepHole();
  }
  stepParticles(STEP);
  stepCamera(STEP);
};
// Test bench: lets a script play the real build step by step, with the same
// input path the keyboard uses, instead of trusting the room checker alone.
const bench = {
  manual: false,
  player,
  horse,
  kite: () => hasKite,
  reset: () => resetRoom(),
  skip: () => skipToKite(),
  feed: (id: string) => fed.add(id),
  fed: () => [...fed].sort().join(''),
  time: () => time,
  setTime: (t: number) => {
    time = t;
  },
  setAim: (deg: number) => {
    aim.angle = (deg * Math.PI) / 180;
  },
  giveKite: (on: boolean) => {
    hasKite = on;
    useKite = on;
  },
  flying: () => flying !== null,
  redraw: () => draw(),
  mode: (on: boolean) => setMode(on),
  throws: () => throws,
  won: () => won,
  screenX: () => px(player.x),
  specimen: (on: boolean) => {
    specimenOn = on;
  },
  toast: (msg: string) => {
    toast = { text: msg, until: time + 99 };
  },
  soaked: () => soaked,
  lastMark: () => marks[marks.length - 1]?.text ?? '',
  /** hold exactly these actions for n steps */
  step: (actions: Action[], n: number) => {
    for (const a of ACTIONS) held[a] = actions.includes(a) ? 1 : 0;
    for (let i = 0; i < n; i++) tick();
  },
};
Object.assign(window, { __ld: bench });
setMode(true);
let last = performance.now();
let acc = 0;
const frame = (now: number) => {
  acc += Math.min(0.1, (now - last) / 1000);
  last = now;
  while (acc >= STEP) {
    if (!bench.manual) tick();
    acc -= STEP;
  }
  draw();
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);
