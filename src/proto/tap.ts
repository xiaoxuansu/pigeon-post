// A feel test for "one throw, one tap": pull back, let go, tap once in flight.
// Standalone on purpose (its own tiny physics) so it can be played while the
// main page is being worked on. Nothing here is the rules of record.
import { PAL, R, hash, text, unitContext } from './art/base';
import type { Ctx } from './art/base';
import { paintJar, paintKite, paintLetter, paintPigeon } from './art/cast';

const VW = 360;
const VH = 640;
const STEP = 1 / 120;

type Rect = { x: number; y: number; w: number; h: number };
type PlaceId = 'tang' | 'sea' | 'moon';
type Place = { id: PlaceId; name: string; tapWord: string; vmax: number; sky: string[]; rock: string; rockTop: string; ink: string; how: string };
type Hole = { place: Place; solids: Rect[]; jar: { x: number; y: number; down: boolean }; start: { x: number; y: number }; thermal?: Rect; wind?: Rect; current?: Rect };
type Mail = { x: number; y: number; vx: number; vy: number; tapped: boolean; t: number; stuck: number };
type Bit = { x: number; y: number; vx: number; vy: number; life: number; max: number; col: string; size: number; g: number };

const PLACES: Record<PlaceId, Place> = {
  tang: { id: 'tang', name: "CHANG'AN", tapWord: 'KITE!', vmax: 760, sky: ['#de7468', '#e68268', '#ee9368', '#f4a56a', '#f8b86e', '#fbca78', '#fddc8c', '#feeaa8'], rock: PAL.stone, rockTop: PAL.stoneLight, ink: PAL.line, how: 'TAP: THE KITE OPENS AND RIDES THE HOT AIR' },
  sea: { id: 'sea', name: 'THE LAGOON', tapWord: 'CUT!', vmax: 820, sky: ['#2f7f95', '#2a7088', '#25617a', '#20536c', '#1b465f', '#173a52', '#132f45', '#0f2538'], rock: '#3d5560', rockTop: '#5f7f86', ink: '#eaf6fa', how: 'TAP: CUT THE STONE AND THE BOTTLE RISES' },
  moon: { id: 'moon', name: 'THE MOON', tapWord: 'BRAKE!', vmax: 330, sky: ['#07080f', '#090a13', '#0b0d17', '#0d0f1a', '#0f111d', '#111420', '#131623', '#151926'], rock: '#7c7f88', rockTop: '#a9acb4', ink: '#eaf0fa', how: 'TAP: BRAKE AND DROP STRAIGHT DOWN' },
};
const ORDER: PlaceId[] = ['tang', 'sea', 'moon'];

/** hole n: the same three stages, nudged a little each time so the hand cannot memorise them */
const holeOf = (n: number): Hole => {
  const id = ORDER[n % 3] ?? 'tang';
  const place = PLACES[id];
  const d = Math.round((hash(n, 7) - 0.5) * 36);
  const e = Math.round((hash(n, 9) - 0.5) * 30);
  if (id === 'tang') {
    const tx = 246 + d;
    const top = 262 + e;
    return { place, solids: [{ x: 0, y: 576, w: VW, h: 64 }, { x: tx, y: top, w: 84, h: 576 - top }], jar: { x: tx + 34, y: top - 16, down: false }, start: { x: 46, y: 576 }, thermal: { x: 126, y: top - 120, w: 70, h: 576 - top + 120 }, wind: { x: 110, y: top - 140, w: tx + 10 - 110, h: 90 } };
  }
  if (id === 'sea') {
    const lx = 190 + d;
    const ly = 250 + e;
    return { place, solids: [{ x: 0, y: 576, w: VW, h: 64 }, { x: lx, y: ly, w: 150, h: 20 }, { x: lx, y: ly + 20, w: 14, h: 70 }], jar: { x: lx + 74, y: ly + 20, down: true }, start: { x: 46, y: 576 }, current: { x: 0, y: 400, w: VW, h: 70 } };
  }
  const rim = 236 + d;
  const top = 500 + e;
  return { place, solids: [{ x: 0, y: 576, w: 112, h: 64 }, { x: rim, y: top, w: VW - rim, h: VH - top }], jar: { x: rim + 50, y: top - 16, down: false }, start: { x: 46, y: 576 } };
};

const inside = (r: Rect | undefined, x: number, y: number) => !!r && x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
/** where the jar takes mail: the middle of its mouth, and which way it must be travelling */
const mouth = (h: Hole) => ({ x: h.jar.x + 8, y: h.jar.down ? h.jar.y + 15 : h.jar.y + 3, half: 18 });

/** one fixed step of the mail under this place's rules */
const stepMail = (h: Hole, m: Mail) => {
  const id = h.place.id;
  let ax = 0;
  let ay = 0;
  if (id === 'tang') {
    if (!m.tapped) {
      ax = -0.35 * m.vx;
      ay = 900 - 0.35 * m.vy;
    } else {
      const ux = inside(h.wind, m.x, m.y) ? 170 : 0;
      const uy = inside(h.thermal, m.x, m.y) ? -250 : 0;
      ax = 5 * (ux - m.vx);
      ay = 350 + 5 * (uy - m.vy);
    }
  } else if (id === 'sea') {
    const ux = inside(h.current, m.x, m.y) ? -70 : 0;
    ax = 2 * (ux - m.vx);
    ay = (m.tapped ? -340 : 250) - 2 * m.vy;
  } else {
    ay = 150;
  }
  m.vx += ax * STEP;
  m.vy += ay * STEP;
  m.x += m.vx * STEP;
  m.y += m.vy * STEP;
  m.t += STEP;
};

type End = 'in' | 'rest' | 'lost' | 'stuck' | null;
/** what the last step ran into, if anything; a rest gives the top it rests on */
const meet = (h: Hole, m: Mail, px: number, py: number): { end: End; top?: number } => {
  const q = mouth(h);
  if (Math.abs(m.x - q.x) <= q.half) {
    if (!h.jar.down && py <= q.y && m.y > q.y && m.vy > 0) return { end: 'in' };
    if (h.jar.down && py >= q.y && m.y < q.y && m.vy < 0) return { end: 'in' };
  }
  for (const s of h.solids) {
    if (m.x < s.x || m.x > s.x + s.w || m.y < s.y || m.y > s.y + s.h) continue;
    if (py <= s.y) return { end: 'rest', top: s.y };
    if (py >= s.y + s.h) {
      // came up under something
      m.y = s.y + s.h + 0.5;
      m.vy = 0;
      return { end: h.place.id === 'sea' && m.tapped ? 'stuck' : null };
    }
    m.x = px;
    m.vx = -m.vx * 0.25;
    return { end: null };
  }
  if (m.y > VH + 30 || m.x < -40 || m.x > VW + 40 || m.y < -500) return { end: 'lost' };
  return { end: null };
};

/* ---------- sound: all made here, no files ---------- */

let ac: AudioContext | null = null;
let muted = false;
const wake = () => {
  // a test browser with no window must stay silent: it would play through the owner's speakers
  if (ac || typeof AudioContext === 'undefined' || /HeadlessChrome/.test(navigator.userAgent)) return;
  try {
    ac = new AudioContext();
  } catch {
    ac = null;
  }
};
const tone = (f: number, dur: number, type: OscillatorType = 'triangle', vol = 0.18, slide = 0, delay = 0) => {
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
const hiss = (dur: number, vol = 0.12, low = 900) => {
  if (!ac || muted) return;
  const n = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, n, ac.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = ac.createBufferSource();
  s.buffer = buf;
  const f = ac.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = low;
  const g = ac.createGain();
  g.gain.value = vol;
  s.connect(f).connect(g).connect(ac.destination);
  s.start();
};
const buzz = (ms: number | number[]) => {
  try {
    if (!muted && 'vibrate' in navigator) navigator.vibrate(ms);
  } catch {
    // no haptics here
  }
};
const SFX = {
  release: (p: number) => { hiss(0.16 + p * 0.1, 0.1 + p * 0.1, 1400); tone(180 + p * 160, 0.12, 'sine', 0.12, 220); },
  tap: (id: PlaceId) => {
    if (id === 'tang') { hiss(0.12, 0.16, 3000); tone(620, 0.16, 'triangle', 0.16, 500); }
    else if (id === 'sea') { tone(240, 0.09, 'square', 0.1, -120); tone(520, 0.3, 'sine', 0.14, 700, 0.05); }
    else { hiss(0.22, 0.2, 700); tone(110, 0.2, 'sawtooth', 0.1, -50); }
    buzz(12);
  },
  land: () => { tone(110, 0.12, 'sine', 0.22, -60); hiss(0.07, 0.1, 500); },
  lost: () => { tone(330, 0.16, 'triangle', 0.14, -120); tone(220, 0.26, 'triangle', 0.14, -110, 0.14); },
  win: (ace: boolean, combo: number) => {
    const base = 523 * Math.pow(1.06, Math.min(8, combo));
    [0, 4, 7, 12].forEach((s, i) => tone(base * Math.pow(2, s / 12), 0.22, 'triangle', 0.17, 0, i * 0.07));
    if (ace) [16, 19, 24].forEach((s, i) => tone(base * Math.pow(2, s / 12), 0.3, 'sine', 0.14, 0, 0.3 + i * 0.07));
    buzz(ace ? [20, 40, 30] : 25);
  },
};

/* ---------- state ---------- */

const canvas = document.getElementById('tap');
if (!(canvas instanceof HTMLCanvasElement)) throw new Error('no canvas');
const c: Ctx = unitContext(canvas, VW, VH);

let n = 0;
let hole = holeOf(0);
let at = { ...hole.start };
let seen = { ...hole.start };
let mail: Mail | null = null;
let trail: { x: number; y: number; tapped: boolean }[] = [];
let bits: Bit[] = [];
let time = 0;
let throwsHere = 0;
let delivered = 0;
let throwsAll = 0;
let combo = 0;
let bestCombo = 0;
let shake = 0;
let flash = 0;
let freeze = 0;
let wonAt = -1;
let owed = 0; // simulated time not yet stepped: keeps the flight at true speed on any screen
let aceNow = false;
let word = { text: '', x: 0, y: 0, t0: -9, col: '#fff' };
let played = { thrown: false, tapped: false };
const drag = { on: false, sx: 0, sy: 0, x: 0, y: 0 };

const hand = () => ({ x: at.x + 6, y: at.y - 22 });
const burst = (x: number, y: number, count: number, cols: string[], speed: number, g = 300, life = 0.7) => {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = speed * (0.3 + Math.random() * 0.7);
    bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - speed * 0.3, life, max: life, col: cols[i % cols.length] ?? '#fff', size: 1.5 + Math.random() * 2.5, g });
  }
};
const shout = (t: string, x: number, y: number, col = '#ffffff') => {
  word = { text: t, x: Math.max(40, Math.min(VW - 40, x)), y: Math.max(60, y), t0: time, col };
};
const next = () => {
  n++;
  hole = holeOf(n);
  at = { ...hole.start };
  seen = { ...hole.start };
  mail = null;
  trail = [];
  throwsHere = 0;
  wonAt = -1;
};

const pull = () => {
  const dx = drag.sx - drag.x;
  const dy = drag.sy - drag.y;
  const len = Math.hypot(dx, dy);
  if (len < 8) return null;
  const p = Math.min(1, len / 150);
  return { vx: (dx / len) * hole.place.vmax * p, vy: (dy / len) * hole.place.vmax * p, p };
};
const launch = (vx: number, vy: number, p: number) => {
  if (mail || wonAt >= 0) return;
  const h = hand();
  mail = { x: h.x, y: h.y, vx, vy, tapped: false, t: 0, stuck: 0 };
  owed = 0;
  trail = [];
  throwsHere++;
  throwsAll++;
  played.thrown = true;
  SFX.release(p);
};
const tapMail = () => {
  if (!mail || mail.tapped) return;
  mail.tapped = true;
  played.tapped = true;
  const id = hole.place.id;
  if (id === 'moon') {
    mail.vx = 0;
    mail.vy = Math.max(0, mail.vy) * 0.3;
    burst(mail.x, mail.y, 14, ['#ffffff', '#ffd27a', '#ff8a3c'], 150, 0, 0.35);
  } else if (id === 'sea') {
    bits.push({ x: mail.x, y: mail.y + 4, vx: mail.vx * 0.4, vy: 60, life: 2, max: 2, col: '#6c727c', size: 6, g: 220 });
    burst(mail.x, mail.y, 10, ['#dff6ff', '#bfeef2'], 70, -120, 0.8);
  } else burst(mail.x, mail.y, 10, ['#fff6e0', PAL.red, PAL.gold], 110, 60, 0.5);
  SFX.tap(id);
  shout(hole.place.tapWord, mail.x, mail.y - 22, id === 'tang' ? PAL.red : '#ffffff');
  freeze = 0.05;
};

const settle = (end: End, top?: number) => {
  const m = mail;
  if (!m) return;
  if (end === 'in') {
    aceNow = throwsHere === 1;
    combo = aceNow ? combo + 1 : 0;
    bestCombo = Math.max(bestCombo, combo);
    delivered++;
    wonAt = time;
    const q = mouth(hole);
    burst(q.x, q.y, aceNow ? 46 : 26, [PAL.gold, PAL.paper, PAL.red, '#ffffff'], aceNow ? 260 : 190, 420, 1);
    shake = aceNow ? 9 : 5;
    flash = aceNow ? 0.5 : 0.28;
    freeze = 0.09;
    SFX.win(aceNow, combo);
    shout(aceNow ? (combo > 1 ? `ACE x${combo}!` : 'ACE!') : 'DELIVERED', q.x, q.y - 40, hole.place.id === 'tang' ? PAL.red : PAL.gold);
    mail = null;
    return;
  }
  if (end === 'rest' && top !== undefined) {
    at = { x: Math.max(14, Math.min(VW - 14, m.x)), y: top };
    burst(m.x, top, 8, [hole.place.rockTop, '#ffffff'], 60, 200, 0.4);
    SFX.land();
    shake = 2;
    mail = null;
    return;
  }
  SFX.lost();
  shout(end === 'stuck' ? 'STUCK' : hole.place.id === 'tang' ? 'HONK' : hole.place.id === 'sea' ? 'GULP' : 'BYE', m.x, Math.min(VH - 80, Math.max(80, m.y)), hole.place.id === 'tang' ? PAL.line : '#ffffff');
  mail = null;
};

/* ---------- input ---------- */

const toUnits = (e: PointerEvent) => {
  const r = canvas.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * VW, y: ((e.clientY - r.top) / r.height) * VH };
};
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  wake();
  if (mail) {
    tapMail();
    return;
  }
  if (wonAt >= 0) return;
  canvas.setPointerCapture(e.pointerId);
  const q = toUnits(e);
  Object.assign(drag, { on: true, sx: q.x, sy: q.y, x: q.x, y: q.y });
});
canvas.addEventListener('pointermove', (e) => {
  if (!drag.on) return;
  const q = toUnits(e);
  drag.x = q.x;
  drag.y = q.y;
});
canvas.addEventListener('pointerup', () => {
  if (!drag.on) return;
  drag.on = false;
  const p = pull();
  if (p) launch(p.vx, p.vy, p.p);
});
canvas.addEventListener('pointercancel', () => {
  drag.on = false;
});
document.getElementById('t-mute')?.addEventListener('click', (e) => {
  muted = !muted;
  if (e.currentTarget instanceof HTMLElement) e.currentTarget.textContent = muted ? 'Sound off' : 'Sound on';
});

/* ---------- loop ---------- */

const advance = (dt: number) => {
  time += dt;
  shake = Math.max(0, shake - dt * 30);
  flash = Math.max(0, flash - dt * 1.6);
  for (const b of bits) {
    b.vy += b.g * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
  }
  bits = bits.filter((b) => b.life > 0);
  seen.x += (at.x - seen.x) * Math.min(1, dt * 9);
  seen.y += (at.y - seen.y) * Math.min(1, dt * 9);
  if (wonAt >= 0 && time - wonAt > 1.15) next();
  if (freeze > 0) {
    freeze -= dt;
    return;
  }
  const m0 = mail;
  if (!m0) return;
  // the last stretch to the jar plays slow: the moment is worth watching
  const q = mouth(hole);
  const near = Math.hypot(m0.x - q.x, m0.y - q.y) < 46;
  owed += dt * (near ? 0.4 : 1);
  while (owed >= STEP && mail) {
    const m = mail;
    const px = m.x;
    const py = m.y;
    stepMail(hole, m);
    owed -= STEP;
    const r = meet(hole, m, px, py);
    if (r.end === 'stuck' && m.stuck === 0) m.stuck = STEP;
    else if (r.end && r.end !== 'stuck') settle(r.end, r.top);
    if (mail && m.stuck > 0) {
      // once it has bumped its head it gets a third of a second, then the throw is over
      m.stuck += STEP;
      if (m.stuck > 0.33) settle('stuck');
    }
    if (mail && Math.round(m.t / STEP) % 3 === 0) trail.push({ x: m.x, y: m.y, tapped: m.tapped });
    if (mail && m.t > 14) settle('lost');
  }
};

/* ---------- drawing ---------- */

const drawMail = (x: number, y: number, tapped: boolean, spin: number) => {
  const id = hole.place.id;
  if (id === 'tang') {
    if (tapped) paintKite(c, x, y, time, true);
    else paintLetter(c, x, y, spin);
  } else if (id === 'sea') {
    R(c, x - 2.5, y - 6, 5, 8, 'rgba(190,240,225,0.9)');
    R(c, x - 1.5, y - 8, 3, 2, '#8a5a34');
    R(c, x - 1.5, y - 4, 3, 4, PAL.paper);
    R(c, x - 2.5, y - 6, 1, 8, '#ffffff');
    if (!tapped) {
      R(c, x - 0.5, y + 2, 1, 3, '#d9c79a');
      R(c, x - 4, y + 5, 8, 5, '#6c727c');
      R(c, x - 3, y + 4, 6, 1, '#8a909a');
    }
  } else {
    for (let dy = -4; dy <= 4; dy++) {
      const w = Math.round(Math.sqrt(16 - dy * dy));
      R(c, x - w, y + dy, w * 2, 1, '#d9dde4');
    }
    R(c, x - 4, y - 0.5, 8, 1, PAL.red);
    if (tapped) R(c, x - 1.5, y - 9 - Math.random() * 3, 3, 5, '#ffb347');
  }
};

const zone = (r: Rect | undefined, fx: number, fy: number, col: string) => {
  if (!r) return;
  c.globalAlpha = 0.1;
  R(c, r.x, r.y, r.w, r.h, col);
  const count = Math.round((r.w * r.h) / 900);
  for (let i = 0; i < count; i++) {
    const k = (time * 0.6 + hash(i, r.x)) % 1;
    const x = r.x + ((hash(i, 3) * r.w + (fx ? k * r.w * Math.sign(fx) : 0)) % r.w + r.w) % r.w;
    const y = r.y + ((hash(i, 5) * r.h + (fy ? k * r.h * Math.sign(fy) : 0)) % r.h + r.h) % r.h;
    c.globalAlpha = 0.55 * Math.sin(k * Math.PI);
    R(c, x, y, fx ? 10 : 2, fx ? 2 : 10, col);
  }
  c.globalAlpha = 1;
};

const draw = () => {
  const p = hole.place;
  const sx = shake ? (Math.random() - 0.5) * shake : 0;
  const sy = shake ? (Math.random() - 0.5) * shake : 0;
  c.save();
  c.translate(sx, sy);
  p.sky.forEach((col, i) => R(c, -10, (i * VH) / p.sky.length - 10, VW + 20, VH + 20, col));
  if (p.id === 'moon') {
    for (let i = 0; i < 70; i++) R(c, hash(i, 1) * VW, hash(i, 2) * VH * 0.8, 1.5, 1.5, hash(i, 4) > 0.5 ? '#ffffff' : '#9fb0d0');
    R(c, 112, 600, hole.solids[1] ? hole.solids[1].x - 112 : 100, 40, '#020308');
  }
  if (p.id === 'sea') for (let i = 0; i < 18; i++) {
    const k = (time * 0.1 + hash(i, 1)) % 1;
    c.globalAlpha = 0.3;
    R(c, hash(i, 2) * VW + Math.sin(time + i) * 3, VH * (1 - k), 2, 2, '#dff6ff');
    c.globalAlpha = 1;
  }
  zone(hole.thermal, 0, -1, '#fff0c8');
  zone(hole.wind, 1, 0, '#ffffff');
  zone(hole.current, -1, 0, '#bfeef2');
  if (hole.thermal) {
    const bx = hole.thermal.x + hole.thermal.w / 2;
    R(c, bx - 12, 566, 24, 10, '#5a3a22');
    R(c, bx - 14, 564, 28, 3, '#8a5a34');
    for (let i = 0; i < 5; i++) R(c, bx - 8 + i * 4, 564 - 6 - Math.abs(Math.sin(time * 9 + i)) * 9, 3, 8, i % 2 ? '#ff8a3c' : '#ffd27a');
  }
  for (const s of hole.solids) {
    R(c, s.x, s.y, s.w, s.h, p.rock);
    R(c, s.x, s.y, s.w, 4, p.rockTop);
    for (let y = s.y + 16; y < s.y + s.h && y < VH; y += 16) R(c, s.x, y, s.w, 1, 'rgba(0,0,0,0.14)');
  }
  const fed = wonAt >= 0;
  if (hole.jar.down) {
    c.save();
    c.translate(0, 2 * hole.jar.y + 16);
    c.scale(1, -1);
    paintJar(c, hole.jar.x, hole.jar.y, fed, fed ? time - wonAt : 0, false, time);
    c.restore();
  } else paintJar(c, hole.jar.x, hole.jar.y, fed, fed ? time - wonAt : 0, false, time);

  for (let i = 0; i < trail.length; i += 2) {
    const q = trail[i];
    if (q) R(c, q.x - 1, q.y - 1, 2, 2, q.tapped ? PAL.gold : 'rgba(255,246,220,0.7)');
  }
  const hop = wonAt >= 0 ? Math.abs(Math.sin((time - wonAt) * 12)) * 10 : 0;
  paintPigeon(c, { x: seen.x, y: seen.y - hop, facing: drag.on && drag.x > drag.sx ? -1 : 1, squash: 0, lean: 0, phase: 0, moving: false, grounded: hop < 1, mounted: false, charging: drag.on, kite: false, climbing: false });

  if (mail) {
    drawMail(mail.x, mail.y, mail.tapped, mail.t * 14);
    if (!mail.tapped) {
      // the mail asks to be tapped
      const r = 11 + Math.sin(time * 14) * 2.5;
      c.strokeStyle = p.id === 'tang' ? 'rgba(200,55,27,0.9)' : 'rgba(255,255,255,0.9)';
      c.lineWidth = 1.5;
      c.beginPath();
      c.arc(mail.x, mail.y, r, 0, Math.PI * 2);
      c.stroke();
    }
  }
  const pl = drag.on ? pull() : null;
  if (pl) {
    const h = hand();
    const ghost: Mail = { x: h.x, y: h.y, vx: pl.vx, vy: pl.vy, tapped: false, t: 0, stuck: 0 };
    for (let i = 0; i < 150; i++) {
      const px = ghost.x;
      const py = ghost.y;
      stepMail(hole, ghost);
      if (meet(hole, ghost, px, py).end) break;
      if (i % 6 === 5) R(c, ghost.x - 1.5, ghost.y - 1.5, 3, 3, (i / 6) % 2 ? PAL.gold : p.id === 'tang' ? PAL.ink : '#ffffff');
    }
    c.strokeStyle = pl.p >= 1 ? PAL.red : PAL.gold;
    c.lineWidth = 2 + pl.p * 3;
    c.beginPath();
    c.moveTo(h.x, h.y);
    c.lineTo(h.x - (pl.vx / p.vmax) * 46, h.y - (pl.vy / p.vmax) * 46);
    c.stroke();
    drawMail(h.x - (pl.vx / p.vmax) * 46, h.y - (pl.vy / p.vmax) * 46, false, 0);
  }
  for (const b of bits) {
    c.globalAlpha = Math.max(0, b.life / b.max);
    R(c, b.x - b.size / 2, b.y - b.size / 2, b.size, b.size, b.col);
  }
  c.globalAlpha = 1;
  if (time - word.t0 < 0.9) {
    const k = (time - word.t0) / 0.9;
    const s = k < 0.12 ? 2 + (k / 0.12) * 2 : 4 - Math.min(1, (k - 0.12) * 3);
    c.globalAlpha = 1 - Math.max(0, k - 0.6) / 0.4;
    text(c, word.text, word.x + 1, word.y - k * 22 + 1, 'rgba(20,16,28,0.6)', Math.round(s), 'center');
    text(c, word.text, word.x, word.y - k * 22, word.col, Math.round(s), 'center');
    c.globalAlpha = 1;
  }
  c.restore();
  if (flash > 0) {
    c.globalAlpha = flash;
    R(c, 0, 0, VW, VH, '#fff6d8');
    c.globalAlpha = 1;
  }
  // the slip: where we are and how it is going
  R(c, 6, 6, VW - 12, 26, PAL.paper);
  R(c, 6, 6, 3, 26, PAL.red);
  text(c, p.name, 14, 10, PAL.line, 2);
  text(c, `DELIVERED ${delivered}`, VW - 12, 10, PAL.line, 2, 'right');
  text(c, `THROWS HERE ${throwsHere}`, 14, 23, '#8a7a60', 1);
  text(c, combo > 1 ? `ACE STREAK ${combo}` : `BEST STREAK ${bestCombo}`, VW - 12, 23, combo > 1 ? PAL.red : '#8a7a60', 1, 'right');
  // teach by the first thing that has not been done yet
  const tip = !played.thrown ? 'PULL BACK ANYWHERE, LET GO' : !played.tapped || throwsHere === 0 ? p.how : '';
  if (tip && wonAt < 0) {
    R(c, 0, VH - 30, VW, 30, 'rgba(20,16,28,0.72)');
    text(c, tip, VW / 2, VH - 21, '#fff3c4', tip.length * 8 > VW - 10 ? 1 : 2, 'center');
  }
};

let last = performance.now();
const frame = (now: number) => {
  advance(Math.min(0.05, (now - last) / 1000));
  last = now;
  draw();
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);

/** bench for scripted checks: fly one throw with a tap at a given time and say how it ends */
const tryThrow = (holeN: number, deg: number, power: number, tapAt: number): End => {
  const h = holeOf(holeN);
  const a = (deg * Math.PI) / 180;
  const m: Mail = { x: h.start.x + 6, y: h.start.y - 22, vx: Math.cos(a) * h.place.vmax * power, vy: -Math.sin(a) * h.place.vmax * power, tapped: false, t: 0, stuck: 0 };
  for (let i = 0; i < 120 * 14; i++) {
    if (!m.tapped && tapAt >= 0 && m.t >= tapAt) {
      m.tapped = true;
      if (h.place.id === 'moon') {
        m.vx = 0;
        m.vy = Math.max(0, m.vy) * 0.3;
      }
    }
    const px = m.x;
    const py = m.y;
    stepMail(h, m);
    const r = meet(h, m, px, py);
    if (r.end === 'stuck') return 'stuck';
    if (r.end) return r.end;
  }
  return 'lost';
};
Object.assign(window, { __tap: { tryThrow, state: () => ({ n, place: hole.place.id, delivered, throwsHere, combo, flying: !!mail }), skip: next } });
