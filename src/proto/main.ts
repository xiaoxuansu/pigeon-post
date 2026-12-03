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
    resetRoom();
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
const ctx = canvas.getContext('2d');
if (!ctx) throw new Error('no 2d context');
const VIEW_W = 40;
const VIEW_H = 22;
const PX = 16;
canvas.width = VIEW_W * PX;
canvas.height = VIEW_H * PX;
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
bindHold('b-swap', 'swap');
document.getElementById('b-reset')?.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  resetRoom();
});
document.getElementById('b-skip')?.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  skipToKite();
});
const elRide = document.getElementById('b-ride');
const elClimb = document.getElementById('climb');
const elSwap = document.getElementById('b-swap');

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
        ? 'A paper kite. Mail tied to it rides the wind. Tap Kite to switch back to a plain letter.'
        : 'A paper kite. Mail tied to it rides the wind. C switches between kite and plain letter.',
      until: time + 7,
    };
  }
  if (pressed('swap') && hasKite) useKite = !useKite;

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
  if (pressed('interact') && horse.present) {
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
    elRide.hidden = !(player.mounted || byHorse);
    elRide.textContent = player.mounted ? 'Dismount' : 'Mount';
  }
  if (elClimb) elClimb.hidden = ladderX === null;
  if (elSwap) {
    elSwap.hidden = !hasKite;
    elSwap.textContent = useKite ? 'Kite' : 'Letter';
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

const px = (x: number) => Math.round((x - camX) * PX + cam.sx);
const py = (y: number) => Math.round(y * PX + cam.sy + cam.kickY);
const rect = (x: number, y: number, w: number, h: number, color: string) => {
  ctx.fillStyle = color;
  ctx.fillRect(px(x), py(y), Math.round(w * PX), Math.round(h * PX));
};

const draw = () => {
  // flat layers, no perspective
  ctx.fillStyle = '#e9a06a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#f0c27a';
  ctx.fillRect(0, 5 * PX, canvas.width, 5 * PX);
  ctx.fillStyle = '#f6d99a';
  ctx.fillRect(0, 9 * PX, canvas.width, 4 * PX);
  for (let i = 0; i < 9; i++) {
    const bx = i * 26 - ((camX * 0.25) % 26);
    ctx.fillStyle = '#7fa7a8';
    ctx.beginPath();
    ctx.moveTo((bx - 14) * PX, 14 * PX);
    ctx.lineTo(bx * PX, (7 + (i % 3)) * PX);
    ctx.lineTo((bx + 14) * PX, 14 * PX);
    ctx.fill();
  }
  for (let i = 0; i < 12; i++) {
    const bx = i * 17 - ((camX * 0.5) % 17);
    ctx.fillStyle = '#c9b9a4';
    ctx.fillRect(Math.round(bx * PX), 13 * PX, 11 * PX, 7 * PX);
    ctx.fillStyle = '#8f8a86';
    ctx.fillRect(Math.round((bx - 1) * PX), 12 * PX, 13 * PX, PX);
  }

  const x0 = Math.floor(camX) - 1;
  for (let y = 0; y < H; y++) {
    for (let x = x0; x < x0 + VIEW_W + 3; x++) {
      const c = at(x, y);
      if (c === '#') {
        rect(x, y, 1, 1, '#d9cdbb');
        if (at(x, y - 1) !== '#') rect(x, y, 1, 0.18, '#f6efe2');
      } else if (c === '=') rect(x, y, 1, 0.3, '#7a4a2a');
      else if (c === 'l') {
        rect(x + 0.15, y, 0.12, 1, '#8a5a34');
        rect(x + 0.73, y, 0.12, 1, '#8a5a34');
        rect(x + 0.15, y + 0.45, 0.7, 0.12, '#8a5a34');
      } else if (c === '^') {
        rect(x, y, 1, 1, '#3aa7b8');
        if (at(x, y - 1) !== '^') rect(x, y + 0.1 + 0.08 * Math.sin(time * 3 + x), 1, 0.12, '#bfeef2');
      } else if (isDoor(c)) {
        if (!fed.has(c.toLowerCase())) {
          rect(x, y, 1, 1, '#c8371b');
          rect(x + 0.4, y + 0.4, 0.2, 0.2, '#ffd45e');
        }
      } else if (isBridge(c) && fed.has(bridgeBox(c))) rect(x, y, 1, 0.3, '#c8371b');
      else if (c === 'L') rect(x + 0.25, y + 0.45, 0.5, 0.35, '#fffdf5');
      else if (c === 'K' && !hasKite) {
        const bob = Math.sin(time * 2.4) * 0.12;
        for (let i = 0; i < 5; i++) {
          const w = 0.2 + (i < 3 ? i : 4 - i) * 0.3;
          rect(x + 0.5 - w / 2, y - 0.5 + bob + i * 0.2, w, 0.2, i % 2 ? '#e8b23a' : '#c8371b');
        }
        for (let i = 0; i < 3; i++) rect(x + 0.44 + Math.sin(time * 4 + i) * 0.1, y + 0.55 + bob + i * 0.16, 0.12, 0.1, '#2f2318');
      }
      else if (c === 'E') {
        rect(x - 0.3, y - 2, 1.6, 3, '#ffd45e');
        rect(x - 0.1, y - 1.7, 1.2, 2.7, '#fff3c4');
      }
      if (flows[c]) {
        const f = flows[c];
        const live = c !== 'u' || geyserOn();
        if (live && f) {
          const t = (time * 0.9 + ((x * 7 + y * 13) % 10) / 10) % 1;
          ctx.fillStyle = c === 'u' ? 'rgba(255,255,255,0.75)' : 'rgba(255,255,255,0.5)';
          ctx.fillRect(px(x + 0.5 + Math.sign(f.x) * (t - 0.5)), py(y + 0.5 + Math.sign(f.y) * (t - 0.5)), 2, c === 'u' ? 4 : 2);
        }
      }
    }
  }

  for (const [id, p] of Object.entries(boxes)) {
    const isFed = fed.has(id);
    const chew = isFed && time - (chomp[id] ?? -9) < 1.2 ? Math.sin(time * 22) * 0.06 : 0;
    rect(p.x + 0.05, p.y + 0.15 + chew, 0.9, 0.85 - chew, isFed ? '#8a9a3c' : '#a8693c');
    rect(p.x + 0.2, p.y + chew, 0.6, 0.2, '#2f2318');
    if (!isFed) {
      const bob = Math.sin(time * 3 + p.x) * 0.08;
      rect(p.x + 0.2, p.y - 0.75 + bob, 0.6, 0.4, '#fff8e6');
      rect(p.x + 0.2, p.y - 0.75 + bob, 0.6, 0.06, '#c8371b');
      rect(p.x + 0.44, p.y - 0.3 + bob, 0.12, 0.12, '#2f2318');
    }
    const blink = (time + p.x) % 4.2 < 0.15;
    if (!blink) {
      rect(p.x + 0.25, p.y + 0.45, 0.14, isFed ? 0.06 : 0.14, '#2f2318');
      rect(p.x + 0.6, p.y + 0.45, 0.14, isFed ? 0.06 : 0.14, '#2f2318');
    }
  }

  for (const q of particles) {
    const k = q.age / q.life;
    ctx.globalAlpha = q.fx.alpha * (1 - k);
    ctx.fillStyle = q.color;
    const sz = Math.max(1, Math.round((q.fx.size + (1 - q.fx.size) * k) * 2));
    ctx.fillRect(px(q.x), py(q.y) - sz, sz, sz);
  }
  ctx.globalAlpha = 1;
  if (horse.present && !player.mounted) drawHorse(horse.x, horse.y, 0);
  if (player.mounted) drawHorse(player.x, player.y, Math.abs(player.vx));
  drawPigeon();

  for (const m of marks) {
    const age = time - m.born;
    if (age > 6) continue;
    ctx.globalAlpha = Math.max(0, 1 - age / 6);
    rect(m.x - 0.2, m.y - 0.2, 0.4, 0.4, '#2f2318');
    ctx.fillStyle = '#b3261e';
    ctx.font = 'bold 10px ui-monospace, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(m.text, px(m.x), py(m.y - 0.8 - Math.min(1, age)));
    ctx.globalAlpha = 1;
  }

  if (flying) {
    ctx.fillStyle = 'rgba(47,35,24,0.35)';
    for (let i = 0; i < flying.trail.length; i += 6) {
      const t = flying.trail[i];
      if (t) ctx.fillRect(px(t.x), py(t.y), 2, 2);
    }
    const m = flying.m;
    ctx.save();
    ctx.translate(px(m.x), py(m.y));
    ctx.rotate(flying.spin);
    if (flying.carrier === KITE) {
      ctx.fillStyle = '#fffdf5';
      ctx.beginPath();
      ctx.moveTo(0, -9);
      ctx.lineTo(7, 0);
      ctx.lineTo(0, 9);
      ctx.lineTo(-7, 0);
      ctx.fill();
      ctx.fillStyle = '#c8371b';
      ctx.fillRect(-1, -9, 2, 18);
    } else {
      ctx.fillStyle = '#fffdf5';
      ctx.fillRect(-5, -3, 10, 6);
      ctx.fillStyle = '#c8371b';
      ctx.fillRect(-1, -1, 2, 2);
    }
    ctx.restore();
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
    ctx.fillStyle = '#2f2318';
    for (let i = 1; i <= 4; i++) {
      ctx.fillRect(px(h.x + dx * i * 0.55 * (0.5 + charge)), py(h.y + dy * i * 0.55 * (0.5 + charge)), 3, 3);
    }
    rect(player.x - 0.7, player.y - (player.mounted ? 3.1 : 2.1), 1.4, 0.16, '#2f2318');
    rect(player.x - 0.7, player.y - (player.mounted ? 3.1 : 2.1), 1.4 * charge, 0.16, charge >= 1 ? '#c8371b' : '#ffd45e');
  }

  ctx.fillStyle = 'rgba(20,22,26,0.82)';
  ctx.fillRect(0, 0, canvas.width, 18);
  ctx.fillStyle = '#f6efe2';
  ctx.font = '11px ui-monospace, Menlo, monospace';
  ctx.textAlign = 'left';
  const total = Object.keys(boxes).length;
  ctx.fillText(`THROWS ${throws}   FED ${fed.size}/${total}   SOAKED ${soaked}   ${time.toFixed(0)}s   MAIL: ${useKite ? 'KITE' : 'LETTER'}${geyserOn() ? '' : '   (steam resting)'}`, 6, 13);
  if (time < toast.until) {
    ctx.fillStyle = 'rgba(20,22,26,0.82)';
    ctx.fillRect(0, canvas.height - 20, canvas.width, 20);
    ctx.fillStyle = '#ffd45e';
    ctx.textAlign = 'center';
    ctx.fillText(toast.text, canvas.width / 2, canvas.height - 6);
  }
  if (won) {
    ctx.fillStyle = 'rgba(20,22,26,0.86)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#ffd45e';
    ctx.textAlign = 'center';
    ctx.font = 'bold 22px ui-monospace, Menlo, monospace';
    ctx.fillText('DELIVERED', canvas.width / 2, 130);
    ctx.fillStyle = '#f6efe2';
    ctx.font = '13px ui-monospace, Menlo, monospace';
    ctx.fillText(`${roomName}`, canvas.width / 2, 160);
    ctx.fillText(`throws ${throws} · soaked ${soaked} · ${wonAt.toFixed(1)} s`, canvas.width / 2, 184);
    ctx.fillText('Reset to try for fewer throws.', canvas.width / 2, 214);
  }
};

const drawHorse = (x: number, y: number, speed: number) => {
  const gait = player.runPhase * Math.PI * 2;
  const moving = speed > 1 && player.onGround;
  const bob = moving ? Math.sin(gait * 2) * 0.08 : speed > 1 ? -0.06 : 0;
  rect(x - 0.9, y - 1.5 + bob, 1.8, 0.8, '#8a5a34');
  rect(x + 0.55, y - 2.2 + bob, 0.45, 0.9, '#8a5a34');
  rect(x + 0.6, y - 2.45 + bob, 0.7, 0.4, '#8a5a34');
  const swing = moving ? Math.sin(gait) * 0.32 : speed > 1 ? 0.28 : 0;
  rect(x - 0.75 + swing, y - 0.75, 0.22, 0.75, '#6d4320');
  rect(x + 0.5 - swing, y - 0.75, 0.22, 0.75, '#6d4320');
  rect(x - 1.15, y - 1.45 + bob, 0.3, 0.6, '#4a2c14');
};

const drawPigeon = () => {
  const base = player.y - (player.mounted ? 1.5 : 0);
  const sy = 1 + player.squash; // taller when stretched
  const sx = 1 - player.squash * 0.7; // and thinner
  const lean = (aim.charging ? -player.facing * 0.12 : 0) + player.lean * (player.mounted ? 0.08 : 0.2);
  const bx = (o: number) => player.x + o * sx + lean;
  const by = (o: number) => base - o * sy;
  rect(bx(-0.32), by(1.15), 0.64 * sx, 0.95 * sy, '#7f8ea3');
  rect(bx(-0.26) + lean * 0.6, by(1.55), 0.52 * sx, 0.5 * sy, '#93a2b6');
  rect(bx(player.facing * 0.26 - 0.08) + lean * 0.6, by(1.36), 0.22, 0.12, '#e8883a');
  rect(bx(player.facing * 0.1 - 0.04) + lean * 0.6, by(1.42), 0.08, 0.08, '#14161a');
  rect(bx(-0.34), by(0.95), 0.68 * sx, 0.1, '#c8371b');
  if (!player.mounted) {
    const step = player.onGround && Math.abs(player.vx) > 0.5 ? Math.sin(player.runPhase * Math.PI * 2) * 0.16 : 0;
    const tuck = player.onGround ? 0 : 0.08;
    rect(player.x - 0.18 + step, base - 0.22 + tuck, 0.1, 0.22 - tuck, '#e8883a');
    rect(player.x + 0.08 - step, base - 0.22 + tuck, 0.1, 0.22 - tuck, '#e8883a');
  }
};

/* ---------- loop ---------- */

const tick = () => {
  pollInput();
  if (hitstop > 0) {
    hitstop--; // a held beat on impact: the world freezes, the camera does not
    stepCamera(STEP);
    return;
  }
  if (!won) {
    time += STEP;
    stepPlayer(STEP);
    stepMailFlight(STEP / 2);
    stepMailFlight(STEP / 2);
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
  soaked: () => soaked,
  lastMark: () => marks[marks.length - 1]?.text ?? '',
  /** hold exactly these actions for n steps */
  step: (actions: Action[], n: number) => {
    for (const a of ACTIONS) held[a] = actions.includes(a) ? 1 : 0;
    for (let i = 0; i < n; i++) tick();
  },
};
Object.assign(window, { __ld: bench });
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
