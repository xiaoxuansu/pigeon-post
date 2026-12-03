// Sample of the portrait format: one tall screen, a jar that a plain throw
// cannot reach, and a courier who carries tools. He walks and climbs, sets a
// brazier (rising heat) and bellows (a directed wind) where he stands, then
// throws. A solution is only "where the tools are + how the letter left the
// hand", so it can be replayed, ranked and shared.
import { KITE, LAUNCH, LETTER, MOVE, STEP, THROW, dropsIn, stepMail } from '../game/physics';
import type { Carrier, Mail } from '../game/physics';
import { HD, PAL, R, text, unitContext } from './art/base';
import type { Ctx } from './art/base';
import { paintJar, paintKite, paintLetter, paintPigeon } from './art/cast';
import { brackets, column, lantern, roof } from './art/world';

const U = 16;
const W = 22; // cells across: a phone held upright
const H = 40;
const VW = W * U + 8;
const VH = H * U;
const OX = 4;
const GRAVITY = 56.25;

/* ---------- the level, built from a few numbers so it can be tuned ---------- */

const LEVEL = { ground: 38, scaffold: [31, 24, 17, 11], scaffoldTo: 6, screen: { x: 10, from: 6, to: 10 }, ladderX: 2, towerX: 14, towerTop: 12, jar: { x: 17, y: 11 }, eaveY: 5, eaveFrom: 12, start: { x: 9, y: 37 } };
const rows: string[] = [];
for (let y = 0; y < H; y++) {
  let r = '';
  for (let x = 0; x < W; x++) {
    let ch = '.';
    if (y >= LEVEL.ground) ch = '#';
    else if (x >= LEVEL.towerX && x <= 20 && y >= LEVEL.towerTop) ch = '#';
    else if (y === LEVEL.eaveY && x >= LEVEL.eaveFrom) ch = '#';
    else if (x === LEVEL.screen.x && y >= LEVEL.screen.from && y <= LEVEL.screen.to) ch = '#';
    else if (LEVEL.scaffold.includes(y) && x >= 1 && x <= LEVEL.scaffoldTo) ch = '=';
    else if (x === LEVEL.ladderX && y > (LEVEL.scaffold[LEVEL.scaffold.length - 1] ?? 0) && y < LEVEL.ground) ch = 'l';
    if (x === LEVEL.jar.x && y === LEVEL.jar.y) ch = 'a';
    r += ch;
  }
  rows.push(r);
}
// the ladder passes through the scaffold decks
for (const y of LEVEL.scaffold) rows[y] = (rows[y] ?? '').slice(0, LEVEL.ladderX) + 'L' + (rows[y] ?? '').slice(LEVEL.ladderX + 1);

const at = (x: number, y: number): string => (x < 0 || x >= W || y < 0 ? '.' : y >= H ? '#' : (rows[y]?.[x] ?? '.'));
const solid = (x: number, y: number) => at(x, y) === '#';
const deck = (x: number, y: number) => at(x, y) === '=' || at(x, y) === 'L';
const ladder = (x: number, y: number) => at(x, y) === 'l' || at(x, y) === 'L';
const standable = (x: number, y: number) => !solid(x, y) && at(x, y) !== 'a' && (solid(x, y + 1) || deck(x, y + 1));

/* ---------- tools ---------- */

type Tool = { kind: 'brazier' | 'bellows' | 'drum'; x: number; y: number; dir: number };
const MAX_TOOLS = 8; // as many as you like, within reason: the fun is in the contraption
const BRAZIER = { reach: 29, half: 1, lift: -32.9 };
const BELLOWS = { reach: 12, tall: 4, push: 16 };
let tools: Tool[] = [];

const flowAt = (ts: Tool[], x: number, y: number): { x: number; y: number } => {
  let fx = 0;
  let fy = 0;
  const cx = Math.floor(x);
  const cy = Math.floor(y);
  for (const t of ts) {
    if (t.kind === 'brazier') {
      if (Math.abs(cx - t.x) <= BRAZIER.half && cy <= t.y && cy > t.y - BRAZIER.reach) fy += BRAZIER.lift;
    } else {
      const d = (cx - t.x) * t.dir;
      if (d >= 1 && d <= BELLOWS.reach && cy <= t.y && cy > t.y - BELLOWS.tall) fx += BELLOWS.push * t.dir;
    }
  }
  return { x: fx, y: fy };
};

/** Flies one piece of mail through a set of tools. The game and the solver both use this. */
const fly = (ts: Tool[], m: Mail, carrier: Carrier, trail: { x: number; y: number }[] | null): 'in' | 'miss' => {
  const place = { gravity: GRAVITY, flow: (x: number, y: number) => flowAt(ts, x, y) };
  for (let i = 0; i < 120 * 12; i++) {
    const prevY = m.y;
    stepMail(m, place, carrier, 1 / 120);
    if (trail && i % 3 === 0) trail.push({ x: m.x, y: m.y });
    const cx = Math.floor(m.x);
    const cy = Math.floor(m.y);
    if (at(cx, cy) === 'a') return dropsIn(prevY, m, cy) ? 'in' : 'miss';
    if (m.vy > 0 && prevY < cy + 0.45 && ts.some((t) => t.kind === 'drum' && t.x === cx && t.y === cy)) {
      m.vy = -Math.abs(m.vy) * 0.92; // a drum skin throws it back up
      m.y = cy - 0.01;
      continue;
    }
    if (cx < 0 || cx >= W || cy >= H || cy < -6) return 'miss';
    if (cy >= 0 && (solid(cx, cy) || deck(cx, cy))) return 'miss';
  }
  return 'miss';
};

/* ---------- the courier ---------- */

const p = { x: LEVEL.start.x + 0.5, y: LEVEL.start.y + 1, vx: 0, vy: 0, ground: false, ladder: false, facing: 1, coyote: 0, squash: 0, squashV: 0, lean: 0, phase: 0 };
let time = 0;
let throws = 0;
let useKite = false;
let won = false;
let message = { text: '', until: 0 };
let flight: { m: Mail; carrier: Carrier; trail: { x: number; y: number }[]; i: number; result: 'in' | 'miss' } | null = null;
let lastTrail: { x: number; y: number }[] = [];
let fedAt = -9;
const aim = { on: false, x: 0, y: 0, since: 0 };

const held = new Set<string>();
const tapped = new Set<string>();
const press = (k: string) => {
  if (!held.has(k)) tapped.add(k);
  held.add(k);
};
const KEYS: Record<string, string> = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', Space: 'jump', KeyZ: 'jump' };
window.addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement) return; // he is writing the letter
  const k = KEYS[e.code];
  if (k) {
    e.preventDefault();
    press(k);
  } else if (e.code === 'Digit1') place('brazier');
  else if (e.code === 'Digit2') place('bellows');
  else if (e.code === 'Digit3') place('drum');
  else if (e.code === 'KeyC') toggleKite();
  else if (e.code === 'KeyU') undo();
  else if (e.code === 'KeyR') reset();
});
window.addEventListener('keyup', (e) => {
  const k = KEYS[e.code];
  if (k) held.delete(k);
});

const hits = (x: number, y: number) => {
  for (const h of [0.1, 0.75, 1.4]) for (const ox of [-0.3, 0.3]) if (solid(Math.floor(x + ox), Math.floor(y - h))) return true;
  return false;
};
const approach = (v: number, t: number, s: number) => (v < t ? Math.min(t, v + s) : Math.max(t, v - s));

const stepCourier = (dt: number) => {
  const mx = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
  if (mx) p.facing = mx;
  const cx = Math.floor(p.x);
  const onLadderCell = ladder(cx, Math.floor(p.y - 0.5)) || ladder(cx, Math.floor(p.y - 1.2)) || (held.has('down') && ladder(cx, Math.floor(p.y + 0.1)));
  if (!p.ladder && onLadderCell && (held.has('up') || (held.has('down') && !solid(cx, Math.floor(p.y + 0.1))))) {
    p.ladder = true;
    if (held.has('down') && p.ground) p.y += 0.06; // step down through the deck onto the rungs
  }
  if (p.ladder && !onLadderCell && !ladder(cx, Math.floor(p.y))) p.ladder = false;
  if (p.ladder) {
    p.x = approach(p.x, cx + 0.5, 7.5 * dt);
    p.vx = 0;
    p.vy = held.has('up') ? -MOVE.ladderUp : held.has('down') ? MOVE.ladderDown : 0;
    if (tapped.has('jump')) {
      p.ladder = false;
      p.vy = -MOVE.jumpSpeed * 0.7;
      p.vx = mx * MOVE.run;
    }
  } else {
    const mult = p.ground ? 1 : MOVE.airMult;
    p.vx = mx === 0 ? approach(p.vx, 0, MOVE.decel * mult * dt) : approach(p.vx, mx * MOVE.run, (Math.sign(p.vx) === -mx ? MOVE.turn : MOVE.accel) * mult * dt);
    p.vy = Math.min(MOVE.maxFall, p.vy + GRAVITY * (held.has('jump') && Math.abs(p.vy) < MOVE.halfGravBelow ? 0.5 : 1) * dt);
    p.coyote = p.ground ? MOVE.coyote : Math.max(0, p.coyote - dt);
    if (tapped.has('jump') && p.coyote > 0) {
      p.vy = -MOVE.jumpSpeed;
      p.coyote = 0;
      p.squash = 0.22;
    }
    if (!held.has('jump') && p.vy < -6) p.vy *= 0.9;
  }
  const nx = p.x + p.vx * dt;
  if (nx > 0.35 && nx < W - 0.35 && !hits(nx, p.y - 0.02)) p.x = nx;
  else p.vx = 0;
  const ny = p.y + p.vy * dt;
  const was = p.ground;
  p.ground = false;
  if (p.vy >= 0) {
    const row = Math.floor(ny);
    const above = p.y <= row + 0.001;
    let floor = false;
    for (const ox of [-0.29, 0, 0.29]) {
      const fx = Math.floor(p.x + ox);
      if (solid(fx, row) || (deck(fx, row) && above && !(p.ladder && held.has('down')))) floor = true;
    }
    if (floor && above) {
      if (!was && p.vy > 6) p.squash = -0.25;
      p.y = row;
      p.vy = 0;
      p.ground = true;
      if (!held.has('down')) p.ladder = false;
    } else p.y = ny;
  } else if (hits(p.x, ny)) p.vy = 0;
  else p.y = ny;
  const w = Math.PI * 14;
  p.squashV += (-w * w * p.squash - 2 * 0.35 * w * p.squashV) * dt;
  p.squash += p.squashV * dt;
  p.lean = approach(p.lean, p.vx / MOVE.run, 6 * dt);
  if (p.ground && Math.abs(p.vx) > 0.5) p.phase = (p.phase + (Math.abs(p.vx) * dt) / 5) % 1;
  tapped.clear();
};

/* ---------- actions ---------- */

const say = (t: string, s = 3) => {
  message = { text: t, until: time + s };
};
const NAMES = { brazier: 'Brazier lit: hot air rises above it.', bellows: 'Bellows set. Tap them to turn them round.', drum: 'Drum set: whatever lands on it bounces.' };
const setDown = (kind: Tool['kind'], x: number, y: number, dir: number) => {
  if (tools.length >= MAX_TOOLS) return say('The satchel is empty: pick something back up first.');
  if (tools.some((t) => t.x === x && t.y === y)) return say('Something is already standing here.');
  tools.push({ kind, x, y, dir });
  say(NAMES[kind]);
  refreshBar();
};
function place(kind: Tool['kind']) {
  if (won || flight) return;
  const x = Math.floor(p.x);
  const y = Math.floor(p.y - 0.5);
  if (!p.ground || !standable(x, y)) return say('Stand on firm ground to set it down.');
  setDown(kind, x, y, kind === 'bellows' ? p.facing : 1);
}

// "go there and set it down": the courier still does the work, the player only points
let armed: Tool['kind'] | null = null;
let errand: { kind: Tool['kind']; x: number; y: number; dir: number; since: number } | null = null;
const reachable = (x: number, y: number) => standable(x, y) && (y === LEVEL.ground - 1 ? x < LEVEL.towerX : x >= 1 && x <= LEVEL.scaffoldTo && LEVEL.scaffold.includes(y + 1));
const arm = (kind: Tool['kind']) => {
  if (won || flight) return;
  armed = armed === kind ? null : kind;
  if (armed) say('Now tap where it should stand.', 4);
  refreshBar();
};
const runErrand = () => {
  if (!errand) return;
  held.clear();
  if (time - errand.since > 14) {
    errand = null;
    return say('He could not get there.');
  }
  const row = Math.floor(p.y - 0.5);
  const lx = LEVEL.ladderX + 0.5;
  if (p.ladder || row !== errand.y) {
    if (!p.ladder && Math.abs(p.x - lx) > 0.12) press(p.x < lx ? 'right' : 'left');
    else if (p.ladder && Math.abs(p.y - (errand.y + 1)) < 0.12) {
      // level with the deck he wants: step off toward the spot
      p.ladder = false;
      p.y = errand.y + 1;
      p.vy = 0;
    } else press(errand.y < row || p.y > errand.y + 1 ? 'up' : 'down');
  } else if (Math.abs(p.x - (errand.x + 0.5)) > 0.12) press(p.x < errand.x + 0.5 ? 'right' : 'left');
  else if (p.ground) {
    p.vx = 0;
    p.facing = errand.dir;
    setDown(errand.kind, errand.x, errand.y, errand.dir);
    errand = null;
  }
};
function undo() {
  if (won || flight || tools.length === 0) return;
  tools.pop();
  say('Picked the last tool back up.');
  refreshBar();
}
function toggleKite() {
  if (won) return;
  useKite = !useKite;
  say(useKite ? 'Kite: the air carries it.' : 'Plain letter: it flies true.');
  refreshBar();
}
function reset() {
  tools = [];
  armed = null;
  errand = null;
  throws = 0;
  won = false;
  flight = null;
  lastTrail = [];
  p.x = LEVEL.start.x + 0.5;
  p.y = LEVEL.start.y + 1;
  p.vx = 0;
  p.vy = 0;
  p.ladder = false;
  fedAt = -9;
  const s = document.getElementById('t-share');
  if (s) s.hidden = true;
  say('Feed the jar under the eave. A plain throw will not reach: set your tools, then throw.', 8);
  refreshBar();
}
const hand = () => ({ x: p.x + p.facing * 0.3, y: p.y - 1.3 });

/* A delivery is a small record, not a recording: where the tools stand, how the mail left the
   hand, what the letter says, and which version of the flight rules it was thrown under. Anyone
   with the record sees exactly the same flight. If the rules ever change, ENGINE goes up and old
   records keep replaying under the rules they were made with. */
const ENGINE = 1;
type Delivery = { v: number; t: [string, number, number, number][]; m: [number, number, number, number, number, number, number]; s: string };
let lastThrow: Delivery['m'] | null = null;
let replaying = false;
const letterText = (): string => {
  const el = document.getElementById('t-msg');
  return el instanceof HTMLInputElement ? el.value.trim().slice(0, 60) : '';
};
const encode = (d: Delivery): string => btoa(unescape(encodeURIComponent(JSON.stringify(d))));
const decode = (code: string): Delivery | null => {
  try {
    const d: unknown = JSON.parse(decodeURIComponent(escape(atob(code.trim()))));
    if (typeof d !== 'object' || d === null || !('v' in d) || !('t' in d) || !('m' in d)) return null;
    const { v, t, m } = d;
    const said = 's' in d && typeof d.s === 'string' ? d.s : '';
    if (typeof v !== 'number' || !Array.isArray(t) || !Array.isArray(m) || m.length !== 7 || t.length > MAX_TOOLS) return null;
    const ts: Delivery['t'] = [];
    for (const row of t) {
      if (!Array.isArray(row)) return null;
      const [k, x, y, dir] = row;
      if ((k !== 'brazier' && k !== 'bellows' && k !== 'drum') || typeof x !== 'number' || typeof y !== 'number' || typeof dir !== 'number') return null;
      ts.push([k, x, y, dir]);
    }
    const nums: number[] = [];
    for (const n of m) {
      if (typeof n !== 'number' || !Number.isFinite(n)) return null;
      nums.push(n);
    }
    const [a = 0, b = 0, c2 = 0, d2 = 0, e2 = 0, f2 = 0, g2 = 0] = nums;
    return { v, t: ts, m: [a, b, c2, d2, e2, f2, g2], s: said.slice(0, 60) };
  } catch {
    return null;
  }
};
const currentDelivery = (): Delivery | null =>
  lastThrow ? { v: ENGINE, t: tools.map((t) => [t.kind, t.x, t.y, t.dir]), m: lastThrow, s: letterText() } : null;
const play = (d: Delivery) => {
  if (d.v !== ENGINE) return say('That delivery was made under older flight rules.');
  tools = d.t.map(([kind, x, y, dir]) => ({ kind: kind === 'brazier' ? 'brazier' : kind === 'drum' ? 'drum' : 'bellows', x, y, dir }));
  const [hx, hy, vx, vy, kite, px, py] = d.m;
  useKite = kite === 1;
  p.x = px;
  p.y = py;
  p.vx = 0;
  p.vy = 0;
  p.ladder = false;
  p.facing = vx >= 0 ? 1 : -1;
  won = false;
  errand = null;
  armed = null;
  const trail: { x: number; y: number }[] = [];
  const carrier = useKite ? KITE : LETTER;
  const result = fly(tools, { x: hx, y: hy, vx, vy }, carrier, trail);
  flight = { m: { x: hx, y: hy, vx, vy }, carrier, trail, i: 0, result };
  replaying = true;
  shownText = d.s;
  refreshBar();
};
let shownText = '';
const throwNow = () => {
  const charge = Math.min(1, (time - aim.since) / THROW.windUp);
  const power = THROW.minPower + (1 - THROW.minPower) * charge;
  const h = hand();
  let dx = aim.x - h.x;
  let dy = aim.y - h.y;
  const len = Math.hypot(dx, dy) || 1;
  dx /= len;
  dy /= len;
  p.facing = dx >= 0 ? 1 : -1;
  const m: Mail = { x: h.x, y: h.y, vx: dx * LAUNCH.arm * power + p.vx, vy: dy * LAUNCH.arm * power + p.vy };
  lastThrow = [m.x, m.y, m.vx, m.vy, useKite ? 1 : 0, p.x, p.y];
  replaying = false;
  shownText = letterText();
  const trail: { x: number; y: number }[] = [];
  const carrier = useKite ? KITE : LETTER;
  const result = fly(tools, { ...m }, carrier, trail);
  flight = { m, carrier, trail, i: 0, result };
  throws++;
  refreshBar();
};

/* ---------- canvas, input on the scene ---------- */

const canvas = document.getElementById('tower');
if (!(canvas instanceof HTMLCanvasElement)) throw new Error('no canvas');
const c: Ctx = unitContext(canvas, VW, VH);
const toCell = (clientX: number, clientY: number) => {
  const r = canvas.getBoundingClientRect();
  return { x: (((clientX - r.left) / r.width) * VW - OX) / U, y: (((clientY - r.top) / r.height) * VH) / U };
};
canvas.addEventListener('pointerdown', (e) => {
  if (won || flight) return;
  e.preventDefault();
  const q = toCell(e.clientX, e.clientY);
  const tx = Math.floor(q.x);
  if (armed) {
    // the nearest place to stand in that column, at or below the finger
    let ty = -1;
    for (let y = Math.max(0, Math.floor(q.y) - 1); y < H; y++) if (reachable(tx, y)) {
      ty = y;
      break;
    }
    if (ty < 0) return say('He cannot stand there. Try the ground or the scaffold.');
    errand = { kind: armed, x: tx, y: ty, dir: armed === 'bellows' ? (LEVEL.jar.x >= tx ? 1 : -1) : 1, since: time };
    armed = null;
    refreshBar();
    return;
  }
  const hit = tools.find((t) => t.x === tx && Math.abs(t.y + 0.5 - q.y) < 1.2);
  if (hit && hit.kind === 'bellows') {
    hit.dir = -hit.dir;
    return say(`Bellows now blow ${hit.dir > 0 ? 'right' : 'left'}.`);
  }
  if (errand) return;
  canvas.setPointerCapture(e.pointerId);
  aim.on = true;
  aim.x = q.x;
  aim.y = q.y;
  aim.since = time;
});
canvas.addEventListener('pointermove', (e) => {
  const q = toCell(e.clientX, e.clientY);
  aim.x = q.x;
  aim.y = q.y;
});
const endAim = () => {
  if (!aim.on) return;
  aim.on = false;
  throwNow();
};
canvas.addEventListener('pointerup', endAim);
canvas.addEventListener('pointercancel', () => {
  aim.on = false;
});

const hold = (id: string, k: string) => {
  const el = document.getElementById(id);
  if (!el) return;
  const off = () => {
    held.delete(k);
    el.classList.remove('on');
  };
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    press(k);
    el.classList.add('on');
  });
  el.addEventListener('pointerup', off);
  el.addEventListener('pointerleave', off);
  el.addEventListener('pointercancel', off);
};
hold('t-left', 'left');
hold('t-right', 'right');
hold('t-up', 'up');
hold('t-down', 'down');
hold('t-jump', 'jump');
const tap = (id: string, fn: () => void) =>
  document.getElementById(id)?.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    fn();
  });
tap('t-brazier', () => arm('brazier'));
tap('t-bellows', () => arm('bellows'));
tap('t-drum', () => arm('drum'));
tap('t-kite', toggleKite);
tap('t-undo', undo);
tap('t-reset', reset);
const shareLine = () => `${shownText ? `\u201c${shownText}\u201d\n` : ''}The Long Delivery · Day 1 · The Wild Goose Tower\n🧰 ${tools.map((t) => ({ brazier: '🔥', bellows: '💨', drum: '🥁' })[t.kind]).join('') || 'no tools'} · ✉️ ${throws} throw${throws === 1 ? '' : 's'}${useKite ? ' · kite' : ''}`;
tap('t-again', () => {
  const code = document.getElementById('t-code');
  const d = code instanceof HTMLInputElement ? decode(code.value) : null;
  if (d) play(d);
});
tap('t-load', () => {
  const box = document.getElementById('t-paste');
  const d = box instanceof HTMLInputElement ? decode(box.value) : null;
  if (!d) return say('That is not a delivery code.');
  throws = 0;
  play(d);
});
tap('t-copycode', () => {
  const code = document.getElementById('t-code');
  if (!(code instanceof HTMLInputElement)) return;
  try {
    void navigator.clipboard.writeText(code.value);
    const b = document.getElementById('t-copycode');
    if (b) b.textContent = 'Copied';
  } catch {
    code.select();
  }
});
tap('t-copy', () => {
  try {
    void navigator.clipboard.writeText(shareLine());
    const b = document.getElementById('t-copy');
    if (b) b.textContent = 'Copied';
  } catch {
    // no clipboard here: the line is on screen to copy by hand
  }
});
function refreshBar() {
  const set = (id: string, t: string) => {
    const el = document.getElementById(id);
    if (el) el.textContent = t;
  };
  set('t-kite', useKite ? 'Mail: kite' : 'Mail: letter');
  for (const k of ['brazier', 'bellows', 'drum']) document.getElementById('t-' + k)?.classList.toggle('sel', armed === k);
}

/* ---------- drawing ---------- */

const [bg, b] = (() => {
  const cv = document.createElement('canvas');
  return [cv, unitContext(cv, VW, VH)] as const;
})();
const bake = () => {
  const bands = ['#de7468', '#e68268', '#ee9368', '#f4a56a', '#f8b86e', '#fbca78', '#fddc8c', '#feeaa8'];
  bands.forEach((col, i) => R(b, 0, (i * VH * 0.62) / bands.length, VW, VH, col));
  R(b, VW * 0.5, VH * 0.4, 46, 46, '#fff3c4');
  for (let x = 0; x < VW; x += 2) {
    const a = (x / VW) * Math.PI * 2;
    const y1 = VH * 0.62 - 60 * (0.5 + 0.5 * Math.sin(a * 1.5 + 1)) - 20 * Math.sin(a * 4);
    R(b, x, y1, 2, VH, '#6fb0ae');
    const y2 = VH * 0.7 - 40 * (0.5 + 0.5 * Math.sin(a * 2 + 4)) - 12 * Math.sin(a * 7);
    R(b, x, y2, 2, VH, '#3f8a8c');
  }
  // the tower: a pagoda in section, storey by storey
  const tx = OX + LEVEL.towerX * U;
  const tw = 7 * U;
  for (let y = LEVEL.towerTop; y < LEVEL.ground; y++) {
    R(b, tx, y * U, tw, U, PAL.wall);
    R(b, tx, y * U, 3, U, PAL.red);
    R(b, tx + 3, y * U, 1, U, PAL.redDark);
    if ((y - LEVEL.towerTop) % 6 === 5) {
      roof(b, tx - 22, y * U + 2, tw + 30, 10);
      brackets(b, tx - 4, y * U + 13, tw + 8);
    } else if ((y - LEVEL.towerTop) % 6 === 2) {
      R(b, tx + 30, y * U - 6, 26, 26, PAL.redDark);
      R(b, tx + 32, y * U - 4, 22, 22, '#f6c666');
      for (let i = 0; i < 22; i += 4) R(b, tx + 32 + i, y * U - 4, 1, 22, '#b2501e');
      for (let i = 0; i < 22; i += 5) R(b, tx + 32, y * U - 4 + i, 22, 1, '#b2501e');
    }
  }
  R(b, tx - 6, LEVEL.towerTop * U - 3, tw + 6, 5, PAL.stoneLight);
  R(b, tx - 6, LEVEL.towerTop * U + 2, tw + 6, 1, PAL.stoneDark);
  // the top eave the jar hides under
  const ex = OX + LEVEL.eaveFrom * U;
  roof(b, ex - 14, LEVEL.eaveY * U - 20, VW - ex + 20, 22);
  R(b, ex, LEVEL.eaveY * U, VW - ex, U, PAL.redDark);
  brackets(b, ex, LEVEL.eaveY * U + 6, VW - ex);
  column(b, OX + 20 * U, (LEVEL.eaveY + 1) * U, (LEVEL.towerTop - LEVEL.eaveY - 1) * U, 5);
  lantern(b, ex + 10, (LEVEL.eaveY + 1) * U + 8, null, 8);
  // the hanging screen: a heavy silk banner on a beam, in the way of any straight throw
  const sx = OX + LEVEL.screen.x * U;
  R(b, sx - 10, LEVEL.screen.from * U - 4, U + 20, 4, PAL.woodDark);
  R(b, sx - 10, LEVEL.screen.from * U - 4, U + 20, 1, PAL.goldDark);
  R(b, sx + 2, LEVEL.screen.from * U, U - 4, (LEVEL.screen.to - LEVEL.screen.from + 1) * U, PAL.red);
  R(b, sx + 2, LEVEL.screen.from * U, 2, (LEVEL.screen.to - LEVEL.screen.from + 1) * U, PAL.redLight);
  R(b, sx + U - 4, LEVEL.screen.from * U, 2, (LEVEL.screen.to - LEVEL.screen.from + 1) * U, PAL.redDark);
  for (let y = LEVEL.screen.from; y <= LEVEL.screen.to; y++) R(b, sx + 6, y * U + 5, 4, 4, PAL.gold);
  R(b, sx + 2, (LEVEL.screen.to + 1) * U, U - 4, 2, PAL.goldDark);
  // scaffold: bamboo poles and plank decks
  for (const px of [OX + U - 2, OX + (LEVEL.scaffoldTo + 1) * U - 2]) R(b, px, (LEVEL.scaffold[3] ?? 11) * U - 22, 3, VH, PAL.woodDark);
  for (const y of LEVEL.scaffold) {
    R(b, OX + U - 4, y * U, LEVEL.scaffoldTo * U + 8, 4, PAL.wood);
    R(b, OX + U - 4, y * U, LEVEL.scaffoldTo * U + 8, 1, '#a06a3e');
    R(b, OX + U - 4, y * U + 4, LEVEL.scaffoldTo * U + 8, 1, PAL.woodDark);
  }
  for (let y = (LEVEL.scaffold[3] ?? 11) - 1; y < LEVEL.ground; y++) {
    const lx = OX + LEVEL.ladderX * U;
    R(b, lx + 3, y * U, 2, U, PAL.woodDark);
    R(b, lx + 11, y * U, 2, U, PAL.woodDark);
    R(b, lx + 3, y * U + 3, 10, 2, PAL.wood);
    R(b, lx + 3, y * U + 11, 10, 2, PAL.wood);
  }
  // paved ground
  for (let y = LEVEL.ground; y < H; y++) for (let x = -1; x < W + 1; x++) {
    R(b, OX + x * U, y * U, U, U, PAL.stone);
    R(b, OX + x * U + ((y % 2) * 8), y * U, 1, U, PAL.stoneShade);
    R(b, OX + x * U, y * U + U - 1, U, 1, PAL.stoneShade);
    if (y === LEVEL.ground) R(b, OX + x * U, y * U, U, 3, PAL.stoneLight);
  }
};
bake();

const X = (x: number) => Math.round((OX + x * U) * HD) / HD;
const Y = (y: number) => Math.round(y * U * HD) / HD;

const drawTool = (t: Tool) => {
  const bx = X(t.x);
  const by = Y(t.y + 1);
  if (t.kind === 'drum') {
    R(c, bx + 2, by - 9, 12, 9, PAL.red);
    R(c, bx + 2, by - 9, 2, 9, PAL.redLight);
    R(c, bx + 12, by - 9, 2, 9, PAL.redDark);
    R(c, bx + 1, by - 11, 14, 2, '#f6ecd4');
    R(c, bx + 1, by - 9, 14, 1, PAL.goldDark);
    R(c, bx + 1, by - 2, 14, 1, PAL.goldDark);
    for (const dx of [4, 8, 11]) R(c, bx + dx, by - 6, 1, 1, PAL.gold);
    return;
  }
  if (t.kind === 'brazier') {
    R(c, bx + 2, by - 9, 12, 6, '#5a4a40');
    R(c, bx + 1, by - 10, 14, 2, PAL.goldDark);
    R(c, bx + 4, by - 3, 2, 3, '#3a2c28');
    R(c, bx + 10, by - 3, 2, 3, '#3a2c28');
    for (let i = 0; i < 3; i++) R(c, bx + 4 + i * 3, by - 13 - Math.abs(Math.sin(time * 9 + i * 2)) * 4, 2, 4, i % 2 ? '#ffd27a' : '#ff7a3a');
    for (let i = 0; i < 14; i++) {
      const k = (time * 0.6 + i / 14) % 1;
      c.globalAlpha = 0.45 * Math.sin(k * Math.PI);
      R(c, bx + 8 + Math.sin(i * 2.3 + time * 2) * (10 + k * 10) - 2, by - 12 - k * BRAZIER.reach * U, 3 + k * 3, 3, '#fff6e0');
    }
    c.globalAlpha = 1;
  } else {
    const d = t.dir;
    R(c, bx + (d > 0 ? 1 : 5), by - 11, 10, 9, '#8a5a34');
    R(c, bx + (d > 0 ? 1 : 5), by - 11, 10, 2, '#a06a3e');
    R(c, bx + (d > 0 ? 11 : 0), by - 8, 5, 3, PAL.goldDark);
    R(c, bx + (d > 0 ? 3 : 7), by - 14, 6, 3, PAL.woodDark);
    R(c, bx + 3, by - 2, 10, 2, PAL.woodDark);
    for (let i = 0; i < 10; i++) {
      const k = (time * 1.1 + i / 10) % 1;
      c.globalAlpha = 0.55 * Math.sin(k * Math.PI);
      R(c, bx + 8 + d * (14 + k * BELLOWS.reach * U * 0.95), by - 6 - ((i * 7) % (BELLOWS.tall * U - 8)), 8, 1, '#fff6e0');
    }
    c.globalAlpha = 1;
  }
};

const draw = () => {
  c.drawImage(bg, 0, 0);
  for (const t of tools) drawTool(t);
  // the last flight stays on the scene as a dotted line: the solution, readable
  c.fillStyle = 'rgba(255,246,220,0.55)';
  for (let i = 0; i < lastTrail.length; i += 5) {
    const q = lastTrail[i];
    if (q) c.fillRect(X(q.x), Y(q.y), 1.5, 1.5);
  }
  const fed = won;
  paintJar(c, X(LEVEL.jar.x), Y(LEVEL.jar.y), fed, fed && time - fedAt < 1.2 ? Math.abs(Math.sin(time * 22)) * 0.12 : 0, (time + 1) % 4.2 < 0.15, time);
  paintPigeon(c, { x: X(p.x), y: Y(p.y), facing: p.facing, squash: p.squash, lean: p.lean, phase: p.ladder ? p.y : p.phase, moving: Math.abs(p.vx) > 0.5, grounded: p.ground, mounted: false, charging: aim.on, kite: useKite, climbing: p.ladder });
  if (flight) {
    const q = flight.trail[Math.min(flight.trail.length - 1, flight.i)];
    if (q) {
      if (flight.carrier === KITE) paintKite(c, X(q.x), Y(q.y), time, true);
      else paintLetter(c, X(q.x), Y(q.y), time * 9);
    }
  }
  if (aim.on) {
    const h = hand();
    const charge = Math.min(1, (time - aim.since) / THROW.windUp);
    let dx = aim.x - h.x;
    let dy = aim.y - h.y;
    const len = Math.hypot(dx, dy) || 1;
    dx /= len;
    dy /= len;
    for (let i = 1; i <= 5; i++) R(c, X(h.x + dx * i * 0.5 * (0.5 + charge)) - 1, Y(h.y + dy * i * 0.5 * (0.5 + charge)) - 1, 2, 2, charge >= 1 ? PAL.red : PAL.ink);
    R(c, X(p.x) - 13, Y(p.y - 2.3), 26, 4, PAL.ink);
    R(c, X(p.x) - 12, Y(p.y - 2.3) + 1, 24 * charge, 2, charge >= 1 ? PAL.red : PAL.gold);
  }
  // status slip
  R(c, 6, 6, 150, 15, PAL.paper);
  R(c, 6, 6, 2, 15, PAL.red);
  text(c, `TOOLS ${tools.length}   THROWS ${throws}   ${useKite ? 'KITE' : 'LETTER'}`, 12, 11, PAL.line);
  if (time < message.until && !won) {
    const lines = wrap(message.text, 54);
    R(c, 10, 28, VW - 20, lines.length * 8 + 8, PAL.paper);
    R(c, 10, 28, VW - 20, 1, PAL.red);
    lines.forEach((l, i) => text(c, l, VW / 2, 33 + i * 8, PAL.line, 1, 'center'));
  }
  if (won) {
    R(c, 30, 250, VW - 60, 86, PAL.paper);
    R(c, 30, 250, VW - 60, 2, PAL.red);
    R(c, 30, 334, VW - 60, 2, PAL.red);
    text(c, 'DELIVERED', VW / 2, 262, PAL.red, 3, 'center');
    if (shownText) {
      c.fillStyle = PAL.redDark;
      c.font = 'italic 11px Georgia, serif';
      c.textAlign = 'center';
      c.fillText(`\u201c${shownText}\u201d`, VW / 2, 246);
      c.textAlign = 'left';
    }
    text(c, replaying ? `${tools.length} TOOL${tools.length === 1 ? '' : 'S'}  ·  A REPLAY` : `${tools.length} TOOL${tools.length === 1 ? '' : 'S'}  ·  ${throws} THROW${throws === 1 ? '' : 'S'}`, VW / 2, 290, PAL.line, 2, 'center');
    text(c, 'FEWER TOOLS BEATS FEWER THROWS', VW / 2, 310, '#8a7a60', 1, 'center');
    text(c, 'R: TRY ANOTHER WAY', VW / 2, 322, '#8a7a60', 1, 'center');
  }
};
const wrap = (s: string, n: number): string[] => {
  const out: string[] = [];
  let line = '';
  for (const word of s.split(' ')) {
    if ((line + ' ' + word).trim().length > n) {
      out.push(line.trim());
      line = word;
    } else line += ' ' + word;
  }
  if (line.trim()) out.push(line.trim());
  return out;
};

/* ---------- loop ---------- */

const tick = () => {
  time += STEP;
  runErrand();
  if (!won) stepCourier(STEP);
  if (flight) {
    flight.i += 3; // the flight was computed when it left the hand; this only plays it back
    if (flight.i >= flight.trail.length) {
      lastTrail = flight.trail;
      if (flight.result === 'in') {
        won = true;
        fedAt = time;
        const s = document.getElementById('t-share');
        const st = document.getElementById('t-share-text');
        if (st && !replaying) st.textContent = shareLine();
        if (st && replaying) st.textContent = `${shownText ? `\u201c${shownText}\u201d\n` : ''}A replay of someone's delivery. Reset to make your own.`;
        const code = document.getElementById('t-code');
        const d = currentDelivery();
        if (code instanceof HTMLInputElement && d && !replaying) code.value = encode(d);
        if (s) s.hidden = false;
      } else say(replaying ? 'That delivery does not arrive here.' : 'Not this time. Move a tool, change the throw, or try the kite.', 3);
      flight = null;
    }
  }
};
let last = performance.now();
let acc = 0;
let manual = false;
const frame = (now: number) => {
  acc += Math.min(0.1, (now - last) / 1000);
  last = now;
  while (acc >= STEP) {
    if (!manual) tick();
    acc -= STEP;
  }
  draw();
  requestAnimationFrame(frame);
};
reset();
requestAnimationFrame(frame);

/* ---------- solver: every way the tools can stand, every throw ---------- */

const solve = () => {
  const stand: { x: number; y: number }[] = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (standable(x, y) && (y === LEVEL.ground - 1 ? x < LEVEL.towerX : x >= 1 && x <= LEVEL.scaffoldTo && LEVEL.scaffold.includes(y + 1))) stand.push({ x, y }); // only where the courier can really get to
  const sets: Tool[][] = [[]];
  const brz = stand.map((s) => ({ kind: 'brazier' as const, x: s.x, y: s.y, dir: 1 }));
  const bel = stand.flatMap((s) => [1, -1].map((dir) => ({ kind: 'bellows' as const, x: s.x, y: s.y, dir })));
  for (const t of brz) sets.push([t]);
  for (const t of bel) sets.push([t]);
  for (const a of brz) for (const q of bel) if (a.x !== q.x || a.y !== q.y) sets.push([a, q]);
  const best: Record<string, { n: number; ways: number; example: string }> = {};
  let tried = 0;
  for (const ts of sets) {
    let ways = 0;
    let example = '';
    for (const s of stand) {
      for (const carrier of [LETTER, KITE]) {
        for (let ang = -80; ang <= 80; ang += 10) for (const dir of [1, -1]) for (const pw of [0.4, 0.7, 1]) {
          tried++;
          const a = (ang * Math.PI) / 180;
          const m: Mail = { x: s.x + 0.5 + dir * 0.3, y: s.y + 1 - 1.3, vx: Math.cos(a) * dir * LAUNCH.arm * pw, vy: -Math.sin(a) * LAUNCH.arm * pw };
          if (fly(ts, m, carrier, null) === 'in') {
            ways++;
            if (!example) example = `${ts.map((t) => `${t.kind}@${t.x},${t.y}${t.kind === 'bellows' ? (t.dir > 0 ? '>' : '<') : ''}`).join(' + ') || 'no tools'} | ${carrier.name} from ${s.x},${s.y} ${dir > 0 ? 'right' : 'left'} ${ang}deg power ${pw}`;
          }
        }
      }
    }
    if (ways) {
      const key = `${ts.length} tool(s): ${ts.map((t) => t.kind).join('+') || 'none'}`;
      const cur = best[key];
      if (!cur) best[key] = { n: 1, ways, example };
      else {
        cur.n++;
        cur.ways += ways;
      }
    }
  }
  return { standing: stand.length, layouts: sets.length, throwsTried: tried, solutions: best };
};
Object.assign(window, {
  __tower: {
    solve,
    state: () => ({ x: +p.x.toFixed(2), y: +p.y.toFixed(2), tools: tools.length, throws, won }),
    manual: (on: boolean) => {
      manual = on;
    },
    step: (keys: string[], n: number) => {
      for (let i = 0; i < n; i++) {
        held.clear();
        for (const k of keys) press(k);
        tick();
      }
      held.clear();
    },
    place,
    arm,
    tapCell: (x: number, y: number) => {
      const r = canvas.getBoundingClientRect();
      canvas.dispatchEvent(new PointerEvent('pointerdown', { clientX: r.left + ((OX + (x + 0.5) * U) / VW) * r.width, clientY: r.top + (((y + 0.5) * U) / VH) * r.height, bubbles: true }));
    },
    busy: () => errand !== null,
    put: (x: number, y: number) => {
      p.x = x + 0.5;
      p.y = y + 1;
      p.vx = 0;
      p.vy = 0;
    },
    kite: toggleKite,
    code: () => {
      const d = currentDelivery();
      return d ? encode(d) : '';
    },
    load: (code: string) => {
      const d = decode(code);
      if (d) play(d);
      return d !== null;
    },
    throwAt: (x: number, y: number, holdSteps: number) => {
      aim.on = true;
      aim.x = x;
      aim.y = y;
      aim.since = time - holdSteps * STEP;
      aim.on = false;
      throwNow();
    },
  },
});
