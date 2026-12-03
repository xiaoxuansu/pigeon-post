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
let exitAt: Pt | null = null;
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const c = at(x, y);
    if (isBox(c)) boxes[c] = { x, y };
    if (c === 'P') startAt = { x, y };
    if (c === 'H') horseAt = { x, y };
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
  buffer: 0,
  facing: 1,
  mounted: false,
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
let won = false;
let wonAt = 0;
const chomp: Record<string, number> = {};
let toast = { text: 'A/D move · Space jump · E mount · hold mouse to wind up, release to throw · Q kite', until: 9 };

const keys = new Set<string>();
const press = { jump: false, mount: false, kite: false, jumpHeld: false };
const aim = { x: 0, y: 0, charging: false, since: 0 };

/* ---------- input ---------- */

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

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
  if (!keys.has(k)) {
    if (k === ' ') press.jump = true;
    if (k === 'e') press.mount = true;
    if (k === 'q') press.kite = true;
  }
  keys.add(k);
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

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
  if (!flying && !won) {
    aim.charging = true;
    aim.since = time;
  }
});
canvas.addEventListener('pointermove', (e) => {
  const p = toWorld(e.clientX, e.clientY);
  aim.x = p.x;
  aim.y = p.y;
});
const releaseThrow = () => {
  if (!aim.charging) return;
  aim.charging = false;
  const charge = Math.min(1, (time - aim.since) / THROW.windUp);
  const power = THROW.minPower + (1 - THROW.minPower) * charge;
  const hand = handPos();
  const dx = aim.x - hand.x;
  const dy = aim.y - hand.y;
  const len = Math.hypot(dx, dy) || 1;
  const speed = LAUNCH.arm * power;
  // the mail keeps the courier's own velocity: the whole point of the game
  flying = {
    m: {
      x: hand.x,
      y: hand.y,
      vx: (dx / len) * speed + player.vx,
      vy: (dy / len) * speed + player.vy,
    },
    carrier: useKite ? KITE : LETTER,
    trail: [],
    spin: 0,
  };
  throws++;
  player.facing = dx >= 0 ? 1 : -1;
};
canvas.addEventListener('pointerup', releaseThrow);
canvas.addEventListener('pointercancel', () => {
  aim.charging = false;
});

const bind = (id: string, down: () => void, up?: () => void) => {
  const el = document.getElementById(id);
  if (!el) return;
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    down();
  });
  if (up) {
    el.addEventListener('pointerup', up);
    el.addEventListener('pointerleave', up);
    el.addEventListener('pointercancel', up);
  }
};
bind('b-left', () => keys.add('a'), () => keys.delete('a'));
bind('b-right', () => keys.add('d'), () => keys.delete('d'));
bind('b-up', () => keys.add('w'), () => keys.delete('w'));
bind('b-down', () => keys.add('s'), () => keys.delete('s'));
bind('b-jump', () => { press.jump = true; keys.add(' '); }, () => keys.delete(' '));
bind('b-mount', () => { press.mount = true; });
bind('b-kite', () => { press.kite = true; });
bind('b-reset', () => resetRoom());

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
  if (horseAt) {
    horse.x = horseAt.x + 0.5;
    horse.y = horseAt.y + 1;
  }
  safe = { x: player.x, y: player.y };
};

const stepPlayer = (dt: number) => {
  const P = player.mounted ? RIDE : MOVE;
  const tall = player.mounted ? 2.4 : 1.5;
  const half = player.mounted ? 0.75 : 0.3;
  const left = keys.has('a') || keys.has('arrowleft');
  const right = keys.has('d') || keys.has('arrowright');
  const up = keys.has('w') || keys.has('arrowup');
  const down = keys.has('s') || keys.has('arrowdown');
  const dir = (right ? 1 : 0) - (left ? 1 : 0);
  if (dir !== 0) player.facing = dir;

  if (press.kite) useKite = !useKite;
  if (press.mount && horse.present) {
    if (player.mounted) {
      player.mounted = false;
      horse.x = player.x;
      horse.y = player.y;
    } else if (Math.abs(horse.x - player.x) < 1.6 && Math.abs(horse.y - player.y) < 1 && player.onGround) {
      player.mounted = true;
      player.x = horse.x;
    }
  }

  // ladders (on foot only)
  const onLadderCell = at(Math.floor(player.x), Math.floor(player.y - 0.5)) === 'l';
  if (!player.mounted && onLadderCell && (up || down)) player.onLadder = true;
  if (!onLadderCell) player.onLadder = false;

  if (player.onLadder) {
    player.vx = dir * 2.2;
    player.vy = ((down ? 1 : 0) - (up ? 1 : 0)) * MOVE.climb;
    if (press.jump) {
      player.onLadder = false;
      player.vy = -MOVE.jumpSpeed * 0.8;
    }
  } else {
    const accel = player.onGround ? P.accelGround : P.accelAir;
    if (dir !== 0) {
      player.vx += dir * accel * dt;
      if (Math.abs(player.vx) > P.run) player.vx = Math.sign(player.vx) * P.run;
    } else if (player.onGround) {
      const f = P.friction * dt;
      player.vx = Math.abs(player.vx) <= f ? 0 : player.vx - Math.sign(player.vx) * f;
    }
    player.vy = Math.min(P.maxFall, player.vy + gravity * dt);
    player.coyote = player.onGround ? P.coyote : Math.max(0, player.coyote - dt);
    if (press.jump) player.buffer = P.jumpBuffer;
    else player.buffer = Math.max(0, player.buffer - dt);
    if (player.buffer > 0 && player.coyote > 0) {
      player.vy = -P.jumpSpeed;
      player.buffer = 0;
      player.coyote = 0;
      player.onGround = false;
    }
    if (!keys.has(' ') && player.vy < 0 && !player.onGround) {
      // let go early: a shorter hop
      player.vy = Math.max(player.vy, -P.jumpSpeed * P.jumpCut);
    }
  }

  // horizontal
  const nx = player.x + player.vx * dt;
  if (bodyHits(nx, player.y - 0.02, tall, half) || nx < half || nx > W - half) player.vx = 0;
  else player.x = nx;

  // vertical
  const ny = player.y + player.vy * dt;
  player.onGround = false;
  if (player.vy >= 0) {
    const row = Math.floor(ny);
    const wasAbove = player.y <= row + 0.001;
    let floor = false;
    for (const ox of [-half * 0.9, half * 0.9]) {
      const cx = Math.floor(player.x + ox);
      if (solid(cx, row)) floor = true;
      else if (platform(cx, row) && wasAbove && !(down && !player.mounted)) floor = true;
    }
    if (floor && (wasAbove || solid(Math.floor(player.x), row))) {
      player.y = row;
      player.vy = 0;
      player.onGround = true;
    } else player.y = ny;
  } else if (bodyHits(player.x, ny, tall, half * 0.9)) {
    player.vy = 0;
  } else player.y = ny;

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
  press.jump = false;
  press.mount = false;
  press.kite = false;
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
      flying = null;
      return;
    }
    return endFlight('HIT THE RIM');
  }
  if (cx < -2 || cx > W + 2 || cy < -40) return endFlight('LOST');
  if (hazard(cx, cy)) return endFlight('SANK');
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

const px = (x: number) => Math.round((x - camX) * PX);
const py = (y: number) => Math.round(y * PX);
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
    const blink = (time + p.x) % 4.2 < 0.15;
    if (!blink) {
      rect(p.x + 0.25, p.y + 0.45, 0.14, isFed ? 0.06 : 0.14, '#2f2318');
      rect(p.x + 0.6, p.y + 0.45, 0.14, isFed ? 0.06 : 0.14, '#2f2318');
    }
  }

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
    const dx = aim.x - h.x;
    const dy = aim.y - h.y;
    const len = Math.hypot(dx, dy) || 1;
    // only a short stub of direction — no trajectory preview
    ctx.fillStyle = '#2f2318';
    for (let i = 1; i <= 4; i++) {
      ctx.fillRect(px(h.x + (dx / len) * i * 0.55 * (0.5 + charge)), py(h.y + (dy / len) * i * 0.55 * (0.5 + charge)), 3, 3);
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
  const bob = speed > 1 ? Math.sin(time * 18) * 0.08 : 0;
  rect(x - 0.9, y - 1.5 + bob, 1.8, 0.8, '#8a5a34');
  rect(x + 0.55, y - 2.2 + bob, 0.45, 0.9, '#8a5a34');
  rect(x + 0.6, y - 2.45 + bob, 0.7, 0.4, '#8a5a34');
  const swing = speed > 1 ? Math.sin(time * 18) * 0.3 : 0;
  rect(x - 0.75 + swing, y - 0.75, 0.22, 0.75, '#6d4320');
  rect(x + 0.5 - swing, y - 0.75, 0.22, 0.75, '#6d4320');
  rect(x - 1.15, y - 1.45 + bob, 0.3, 0.6, '#4a2c14');
};

const drawPigeon = () => {
  const base = player.y - (player.mounted ? 1.5 : 0);
  const lean = aim.charging ? -player.facing * 0.12 : 0;
  rect(player.x - 0.32 + lean, base - 1.15, 0.64, 0.95, '#7f8ea3');
  rect(player.x - 0.26 + lean, base - 1.55, 0.52, 0.5, '#93a2b6');
  rect(player.x + player.facing * 0.26 + lean - 0.08, base - 1.36, 0.22, 0.12, '#e8883a');
  rect(player.x + player.facing * 0.1 + lean - 0.04, base - 1.42, 0.08, 0.08, '#14161a');
  rect(player.x - 0.34 + lean, base - 0.95, 0.68, 0.1, '#c8371b');
  if (!player.mounted) {
    const step = player.onGround && Math.abs(player.vx) > 0.5 ? Math.sin(time * 22) * 0.12 : 0;
    rect(player.x - 0.18 + step, base - 0.22, 0.1, 0.22, '#e8883a');
    rect(player.x + 0.08 - step, base - 0.22, 0.1, 0.22, '#e8883a');
  }
};

/* ---------- loop ---------- */

let last = performance.now();
let acc = 0;
const STEP = 1 / 120;
const frame = (now: number) => {
  acc += Math.min(0.05, (now - last) / 1000);
  last = now;
  while (acc >= STEP) {
    if (!won) {
      time += STEP;
      stepPlayer(STEP);
      stepMailFlight(STEP);
    }
    acc -= STEP;
  }
  const target = Math.max(0, Math.min(W - VIEW_W, player.x - VIEW_W / 2 + player.facing * 5));
  camX += (target - camX) * 0.08;
  draw();
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);
