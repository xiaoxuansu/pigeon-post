// Prototype B, playable: the pigeon throws by itself; one tap rescues the letter in the air.
// Ten letters a round, five pigeonholes that shut as they fill. All rules live in ../game/rescue.ts.
import { GROUND, LETTERS, ORDER, RACK, START, STEP, VH, VW, WORLDS, holeTop, judge, launchOf, step, tap } from '../game/rescue';
import type { End, Mail, World, WorldId } from '../game/rescue';
import { PAL, R, hash, unitContext } from './art/base';
import type { Ctx } from './art/base';
import { paintLetter, paintPigeon } from './art/cast';
import { text7, text7Edged } from './art/font7';

const canvas = document.getElementById('rescue');
if (!(canvas instanceof HTMLCanvasElement)) throw new Error('no canvas');
const c: Ctx = unitContext(canvas, VW, VH);

const SKIN: Record<WorldId, { sky: string[]; ground: string; top: string; ink: string; wood: string; woodDark: string; streak: string }> = {
  earth: { sky: ['#de7468', '#e68268', '#ee9368', '#f4a56a', '#f8b86e', '#fbca78', '#fddc8c', '#feeaa8'], ground: PAL.stone, top: PAL.stoneLight, ink: PAL.line, wood: '#a8452c', woodDark: '#6e2616', streak: '#fff6e0' },
  sea: { sky: ['#2f7f95', '#2a7088', '#25617a', '#20536c', '#1b465f', '#173a52', '#132f45', '#0f2538'], ground: '#b9a67c', top: '#d9c79a', ink: '#eaf6fa', wood: '#4f6f78', woodDark: '#2a3d47', streak: '#bfeef2' },
  moon: { sky: ['#07080f', '#090a13', '#0b0d17', '#0d0f1a', '#0f111d', '#111420', '#131623', '#151926'], ground: '#8d9099', top: '#c4c7ce', ink: '#eaf0fa', wood: '#7c7f88', woodDark: '#4a4d56', streak: '#9fb0d0' },
};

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
const note = (semis: number) => 392 * Math.pow(2, semis / 12);
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const SFX = {
  throwIt: () => { hiss(0.14, 0.09, 1500); tone(200, 0.1, 'sine', 0.1, 160); },
  tap: (id: WorldId) => {
    if (id === 'earth') { hiss(0.16, 0.2, 2600); tone(540, 0.14, 'triangle', 0.14, 360); }
    else if (id === 'sea') { tone(300, 0.08, 'sine', 0.14, 500); tone(700, 0.22, 'sine', 0.12, 500, 0.06); }
    else { hiss(0.25, 0.22, 800); tone(120, 0.22, 'sawtooth', 0.1, 80); }
    buzz(12);
  },
  knock: () => { tone(170, 0.08, 'square', 0.12, -60); hiss(0.05, 0.1, 600); buzz(8); },
  inHole: (combo: number, perfect: boolean) => {
    const k = SCALE[Math.min(SCALE.length - 1, combo - 1)] ?? 0;
    tone(note(k), 0.2, 'triangle', 0.18);
    tone(note(k + 7), 0.26, 'triangle', 0.13, 0, 0.06);
    if (perfect) tone(note(k + 12), 0.34, 'sine', 0.14, 0, 0.12);
    tone(90, 0.1, 'sine', 0.2, -40);
    buzz(perfect ? [15, 30, 15] : 18);
  },
  miss: () => { tone(260, 0.14, 'triangle', 0.13, -90); tone(180, 0.24, 'triangle', 0.13, -80, 0.12); },
  flush: () => [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => tone(note(s), 0.2, 'triangle', 0.15, 0, i * 0.055)),
  stamp: (i: number) => { tone(110, 0.12, 'sine', 0.24, -50, i * 0.28); hiss(0.06, 0.14, 700); },
};

/* ---------- state ---------- */

type Bit = { x: number; y: number; vx: number; vy: number; life: number; max: number; col: string; size: number; g: number };
type Phase = 'attract' | 'play' | 'done';
let world: World = WORLDS.earth;
let phase: Phase = 'attract';
let open: boolean[] = [];
let mail: Mail | null = null;
let n = 0; // which letter of the round is in the hand or in the air
let taps: number[] = [];
let marks: ('in' | 'miss')[] = [];
let combo = 0;
let bestCombo = 0;
let points = 0;
let waitThrow = 0.6;
let time = 0;
let owed = 0;
let freeze = 0;
let shake = 0;
let flash = 0;
let doneAt = 0;
let flushAt = -9;
let shutAt: number[] = [];
let trail: { x: number; y: number; tapped: boolean }[] = [];
let bits: Bit[] = [];
let word = { text: '', x: 0, y: 0, t0: -9, col: '#fff', big: false };
let tappedEver = false;
let tapClock = -9; // when the last tap happened, for the jet's flame
let lastScore = { delivered: 0, perfect: 0, lucky: 0, bestCombo: 0, flushes: 0, postmarks: 0, points: 0 };
let agree = true;

const skin = () => SKIN[world.id];
const burst = (x: number, y: number, count: number, cols: string[], speed: number, g = 300, life = 0.7) => {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = speed * (0.3 + Math.random() * 0.7);
    bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - speed * 0.3, life, max: life, col: cols[i % cols.length] ?? '#fff', size: 2 + Math.random() * 2.5, g });
  }
};
const shout = (t: string, x: number, y: number, col: string, big = false) => {
  word = { text: t, x: Math.max(60, Math.min(VW - 60, x)), y: Math.max(70, y), t0: time, col, big };
};

const begin = (id: WorldId, keepPlaying = false) => {
  world = WORLDS[id];
  phase = keepPlaying || tappedEver ? 'play' : 'attract';
  open = Array.from({ length: RACK.holes }, () => true);
  shutAt = Array.from({ length: RACK.holes }, () => -9);
  mail = null;
  n = 0;
  taps = [];
  marks = [];
  combo = 0;
  bestCombo = 0;
  points = 0;
  waitThrow = 0.7;
  trail = [];
  ORDER.forEach((w, i) => document.getElementById(`r-world-${i}`)?.classList.toggle('sel', w === id));
};

const throwNext = () => {
  mail = launchOf(world, n);
  trail = [];
  owed = 0;
  SFX.throwIt();
};
const doTap = () => {
  const m = mail;
  if (!m || m.tapped) return;
  taps[n] = Math.round(m.t / STEP);
  tap(world, m);
  tappedEver = true;
  tapClock = time;
  if (phase === 'attract') phase = 'play';
  SFX.tap(world.id);
  freeze = 0.07;
  shake = 3;
  const cols = world.id === 'earth' ? ['#fff6e0', PAL.red, PAL.gold] : world.id === 'sea' ? ['#dff6ff', '#bfeef2', '#ffffff'] : ['#ffffff', '#ffd27a', '#ff8a3c'];
  burst(m.x, m.y, 14, cols, 130, world.id === 'sea' ? -80 : 80, 0.45);
  shout(world.tapWord, m.x, m.y - 26, world.id === 'earth' ? PAL.red : '#ffffff');
};

const resolve = (e: End) => {
  const m = mail;
  if (!m) return;
  mail = null;
  if (phase === 'attract') {
    // nothing counts until the player has tapped once: the first letter just flies again
    waitThrow = 0.5;
    return;
  }
  if (taps[n] === undefined) taps[n] = -1;
  if (e.kind === 'in') {
    combo++;
    bestCombo = Math.max(bestCombo, combo);
    points += 100 * combo + (e.perfect ? 150 : 0) + (e.lucky ? 100 : 0);
    marks.push('in');
    open[e.hole] = false;
    shutAt[e.hole] = time;
    const hy = holeTop(e.hole) + 20;
    burst(RACK.x + 8, hy, e.perfect ? 30 : 18, [PAL.gold, PAL.paper, PAL.red, '#ffffff'], e.perfect ? 230 : 170, 420, 0.9);
    shake = e.perfect ? 7 : 4;
    flash = e.perfect ? 0.35 : 0.16;
    freeze = 0.06;
    SFX.inHole(combo, e.perfect);
    const label = e.lucky ? 'LUCKY!' : e.perfect ? 'PERFECT!' : combo >= 3 ? `COMBO ×${combo}` : 'IN!';
    shout(label, RACK.x - 40, hy - 26, e.lucky || e.perfect ? PAL.gold : world.id === 'earth' ? PAL.red : '#ffffff', e.perfect || e.lucky);
    if (open.every((o) => !o)) {
      // the rack is full: the postmaster empties it and every door swings open again
      open = open.map(() => true);
      flushAt = time;
      points += 500;
      SFX.flush();
      flash = 0.5;
    }
  } else {
    combo = 0;
    marks.push('miss');
    SFX.miss();
    const w = e.where === 'ground' ? (m.bounces > 0 ? 'SO CLOSE' : world.id === 'sea' ? 'SUNK' : world.id === 'moon' ? 'DUST' : 'SPLAT') : world.id === 'earth' ? 'HONK' : world.id === 'sea' ? 'GULP' : 'BYE';
    shout(w, m.x, Math.min(GROUND - 30, Math.max(90, m.y - 20)), world.id === 'earth' ? PAL.line : '#ffffff');
    if (e.where === 'ground') burst(m.x, GROUND, 8, [skin().top, '#ffffff'], 70, 240, 0.4);
  }
  n++;
  if (n >= LETTERS) {
    phase = 'done';
    doneAt = time;
    lastScore = judge({ world: world.id, taps });
    agree = lastScore.delivered === marks.filter((x) => x === 'in').length;
    for (let i = 0; i < lastScore.postmarks; i++) SFX.stamp(i);
  } else waitThrow = 0.42;
};

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  wake();
  if (phase === 'done') {
    if (time - doneAt > 0.9) begin(world.id, true);
    return;
  }
  doTap();
});
ORDER.forEach((id, i) => document.getElementById(`r-world-${i}`)?.addEventListener('click', () => {
  wake();
  begin(id, tappedEver);
}));
document.getElementById('r-mute')?.addEventListener('click', (e) => {
  muted = !muted;
  if (e.currentTarget instanceof HTMLElement) e.currentTarget.textContent = muted ? 'Sound off' : 'Sound on';
});

/* ---------- loop ---------- */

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
  if (phase === 'done') return;
  if (freeze > 0) {
    freeze -= dt;
    return;
  }
  if (!mail) {
    waitThrow -= dt;
    if (waitThrow <= 0) throwNext();
    return;
  }
  // the last stretch before the rack plays slow: that is where the round is won or lost
  const near = mail.vx > 0 && RACK.x - mail.x < 34 && RACK.x - mail.x > 0;
  owed += dt * (near ? 0.45 : 1);
  while (owed >= STEP && mail) {
    owed -= STEP;
    const m = mail;
    const before = m.bounces;
    const e = step(world, m, open);
    if (m.bounces > before) {
      SFX.knock();
      shake = 4;
      burst(m.x, m.y, 6, ['#ffffff', skin().top], 80, 200, 0.3);
    }
    if (Math.round(m.t / STEP) % 3 === 0) trail.push({ x: m.x, y: m.y, tapped: m.tapped });
    if (e) resolve(e);
  }
};

/* ---------- drawing ---------- */

const disc = (cx: number, cy: number, r: number, col: string) => {
  for (let dy = -r; dy <= r; dy++) {
    const w = Math.round(Math.sqrt(r * r - dy * dy));
    R(c, cx - w, cy + dy, w * 2, 1, col);
  }
};
const drawMail = (m: { x: number; y: number; tapped: boolean; t: number; vx: number }) => {
  const { x, y } = m;
  if (world.id === 'earth') {
    if (m.tapped) {
      // a paper parachute: canopy, three lines
      for (let i = -9; i <= 9; i++) R(c, x + i, y - 26 + Math.round((i * i) / 14), 1, 7 - Math.round((i * i) / 20), i % 6 < 3 ? PAL.red : PAL.paper);
      c.strokeStyle = PAL.line;
      c.lineWidth = 0.6;
      c.beginPath();
      for (const dx of [-9, 0, 9]) {
        c.moveTo(x + dx, y - 19);
        c.lineTo(x, y - 5);
      }
      c.stroke();
    }
    paintLetter(c, x, y, m.tapped ? Math.sin(time * 3) * 0.2 : m.t * 12);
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
    disc(x, y, 5, '#d9dde4');
    R(c, x - 5, y - 0.5, 10, 1.5, PAL.red);
    R(c, x - 2, y - 4, 2, 2, '#ffffff');
    if (m.tapped) {
      const f = Math.max(0, 0.45 - (time - tapClock));
      if (f > 0) for (let i = 0; i < 3; i++) R(c, x - 3 + i * 2 - 4, y + 5 + i * 2, 3, 4 + Math.random() * 8 * f * 2, i % 2 ? '#ffd27a' : '#ff8a3c');
    }
  }
};

const drawRack = () => {
  const k = skin();
  const bottom = RACK.top + RACK.holes * RACK.pitch;
  R(c, RACK.x, bottom, RACK.w, GROUND - bottom, k.woodDark); // the stone foot
  R(c, RACK.x, bottom, RACK.w, 3, k.wood);
  R(c, RACK.x - 3, RACK.top - 8, RACK.w + 6, 8, k.woodDark); // the cap
  R(c, RACK.x - 5, RACK.top - 11, RACK.w + 10, 4, k.wood);
  R(c, RACK.x, RACK.top, RACK.w, bottom - RACK.top, k.wood);
  const flushing = time - flushAt < 0.5;
  for (let i = 0; i < RACK.holes; i++) {
    const y = holeTop(i);
    const h = RACK.pitch - RACK.gap;
    R(c, RACK.x, y, RACK.w - 5, h, '#17121c');
    R(c, RACK.x, y + h - 3, RACK.w - 5, 3, 'rgba(255,255,255,0.08)');
    if (!open[i]) {
      // the door swings shut over the letter, with a postmark on it
      const s = Math.min(1, (time - (shutAt[i] ?? -9)) / 0.16);
      const dw = Math.round((RACK.w - 5) * s);
      R(c, RACK.x, y, dw, h, PAL.paper);
      R(c, RACK.x, y, dw, 2, '#ffffff');
      R(c, RACK.x, y + h - 2, dw, 2, '#c9b78f');
      if (s >= 1) {
        disc(RACK.x + 22, y + h / 2, 9, PAL.red);
        disc(RACK.x + 22, y + h / 2, 6, PAL.paper);
        R(c, RACK.x + 17, y + h / 2 - 1, 10, 2, PAL.red);
      }
    } else {
      // an open hole breathes a little, so the eye finds it
      const a = 0.35 + 0.25 * Math.sin(time * 5 + i);
      c.globalAlpha = flushing ? 1 : a;
      R(c, RACK.x - 2, y + 3, 2, h - 6, flushing ? '#ffffff' : PAL.gold);
      c.globalAlpha = 1;
    }
  }
};

const draw = () => {
  const k = skin();
  const sx = shake ? (Math.random() - 0.5) * shake : 0;
  const sy = shake ? (Math.random() - 0.5) * shake : 0;
  c.save();
  c.translate(sx, sy);
  k.sky.forEach((col, i) => R(c, -10, (i * VH) / k.sky.length - 10, VW + 20, VH + 20, col));
  if (world.id === 'moon') {
    for (let i = 0; i < 70; i++) R(c, hash(i, 1) * VW, hash(i, 2) * GROUND * 0.9, 1.5, 1.5, hash(i, 4) > 0.5 ? '#ffffff' : '#9fb0d0');
    disc(70, 110, 24, '#3f7fb3');
    disc(63, 104, 9, '#5fa36a');
  } else if (world.id === 'earth') {
    disc(250, 120, 22, '#fff3c4');
    for (let x = 0; x < VW; x += 2) {
      const a = (x / VW) * Math.PI * 2;
      R(c, x, 420 - 50 * (0.5 + 0.5 * Math.sin(a * 1.5 + 1)) - 16 * Math.sin(a * 4), 2, 200, '#6fb0ae');
    }
  }
  // the air or the water itself moving: what the tap hands the letter to
  const streaks = world.id === 'moon' ? 0 : 26;
  for (let i = 0; i < streaks; i++) {
    const sp = world.id === 'earth' ? 0.5 : 0.28;
    const kx = (time * sp + hash(i, 3)) % 1;
    c.globalAlpha = 0.5 * Math.sin(kx * Math.PI);
    if (world.id === 'earth') R(c, kx * (VW + 40) - 20, 60 + hash(i, 5) * 400, 12, 1.5, k.streak);
    else R(c, hash(i, 5) * VW + kx * 40, GROUND - kx * (GROUND - 40), 2.5, 2.5, k.streak);
  }
  c.globalAlpha = 1;
  R(c, -10, GROUND, VW + 20, VH - GROUND + 10, k.ground);
  R(c, -10, GROUND, VW + 20, 4, k.top);
  for (let i = 0; i < 40; i++) R(c, hash(i, 8) * VW, GROUND + 8 + hash(i, 9) * 100, 3, 1.5, 'rgba(0,0,0,0.14)');
  // the perch
  R(c, START.x - 26, START.y + 22, 40, GROUND - START.y - 22, k.woodDark);
  R(c, START.x - 30, START.y + 18, 48, 6, k.wood);
  drawRack();

  // where this letter is headed if nobody helps: the reason to tap
  if (mail && !mail.tapped) {
    const ghost: Mail = { ...mail };
    for (let i = 0; i < 700; i++) {
      const e = step(world, ghost, open);
      if (i % 10 === 9) {
        c.globalAlpha = 0.45;
        R(c, ghost.x - 1, ghost.y - 1, 2.5, 2.5, world.id === 'earth' ? PAL.ink : '#ffffff');
      }
      if (e) {
        c.globalAlpha = 0.9;
        if (e.kind === 'miss') text7Edged(c, '×', Math.max(8, Math.min(VW - 14, ghost.x - 2)), Math.max(40, Math.min(GROUND - 10, ghost.y - 8)), PAL.red, '#ffffff', 2);
        break;
      }
    }
    c.globalAlpha = 1;
  }
  for (let i = 0; i < trail.length; i += 2) {
    const q = trail[i];
    if (q) R(c, q.x - 1, q.y - 1, 2, 2, q.tapped ? PAL.gold : 'rgba(255,246,220,0.55)');
  }
  const windup = !mail && phase !== 'done' && waitThrow < 0.3;
  const hop = phase === 'done' && lastScore.postmarks > 0 ? Math.abs(Math.sin((time - doneAt) * 9)) * 9 : time - (shutAt.reduce((a, b) => Math.max(a, b), -9)) < 0.3 ? 5 : 0;
  paintPigeon(c, { x: START.x - 8, y: START.y + 18 - hop, facing: 1, squash: 0, lean: 0, phase: 0, moving: false, grounded: hop < 1, mounted: false, charging: windup, kite: false, climbing: false });
  if (world.id !== 'earth') {
    c.globalAlpha = 0.28;
    disc(START.x - 7, START.y - 3 - hop, 9, '#dff6ff');
    c.globalAlpha = 0.8;
    R(c, START.x - 13, START.y - 11 - hop, 4, 1.5, '#ffffff');
    c.globalAlpha = 1;
  }
  if (mail) {
    drawMail(mail);
    if (!mail.tapped) {
      const r = 13 + Math.sin(time * 14) * 3;
      c.strokeStyle = world.id === 'earth' ? 'rgba(200,55,27,0.95)' : 'rgba(255,255,255,0.95)';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(mail.x, mail.y, r, 0, Math.PI * 2);
      c.stroke();
      if (phase === 'attract' || n < 2) text7Edged(c, 'TAP!', mail.x, mail.y - r - 20, '#ffffff', PAL.red, 2, 'center');
    }
  }
  for (const b of bits) {
    c.globalAlpha = Math.max(0, b.life / b.max);
    R(c, b.x - b.size / 2, b.y - b.size / 2, b.size, b.size, b.col);
  }
  c.globalAlpha = 1;
  if (time - word.t0 < 0.9) {
    const kk = (time - word.t0) / 0.9;
    const s = word.big ? (kk < 0.12 ? 4 : 3) : kk < 0.12 ? 3 : 2;
    c.globalAlpha = 1 - Math.max(0, kk - 0.6) / 0.4;
    text7Edged(c, word.text, word.x, word.y - kk * 24, word.col, 'rgba(20,16,28,0.75)', s, 'center');
    c.globalAlpha = 1;
  }
  c.restore();
  if (flash > 0) {
    c.globalAlpha = flash;
    R(c, 0, 0, VW, VH, '#fff6d8');
    c.globalAlpha = 1;
  }

  // the slip: ten letters as ten pips, and the run going
  R(c, 6, 6, VW - 12, 40, PAL.paper);
  R(c, 6, 6, 3, 40, PAL.red);
  text7(c, world.name, 14, 11, PAL.line, 2);
  text7(c, String(points), VW - 12, 11, PAL.line, 2, 'right');
  for (let i = 0; i < LETTERS; i++) {
    const x = 14 + i * 17;
    const m = marks[i];
    R(c, x, 31, 13, 9, m === 'in' ? '#2f8f5a' : m === 'miss' ? PAL.red : i === n && phase !== 'done' ? PAL.gold : '#cdbf9f');
    if (!m) R(c, x + 1, 32, 11, 7, i === n && phase !== 'done' ? '#fff3c4' : PAL.paper);
    else R(c, x + 4, 34, 5, 3, '#ffffff');
  }
  if (combo >= 2 && phase !== 'done') text7(c, `COMBO ×${combo}`, VW - 12, 32, PAL.red, 1, 'right');

  if (phase === 'attract') {
    R(c, 0, VH - 64, VW, 64, 'rgba(20,16,28,0.78)');
    text7(c, world.how, VW / 2, VH - 52, '#fff3c4', 2, 'center');
    text7(c, 'THE LETTER IS ABOUT TO MISS. SAVE IT.', VW / 2, VH - 26, '#ffffff', 1, 'center');
  } else if (phase === 'done') {
    const t = time - doneAt;
    const y0 = 210 + Math.max(0, 1 - t / 0.25) * 40;
    R(c, 24, y0, VW - 48, 214, PAL.paper);
    R(c, 24, y0, VW - 48, 3, PAL.red);
    R(c, 24, y0 + 211, VW - 48, 3, PAL.red);
    const title = lastScore.postmarks === 3 ? 'FLAWLESS!' : lastScore.postmarks === 2 ? 'FIRST CLASS' : lastScore.postmarks === 1 ? 'DELIVERED' : 'RETURN TO SENDER';
    text7(c, title, VW / 2, y0 + 16, PAL.red, 3, 'center');
    for (let i = 0; i < 3; i++) {
      const got = i < lastScore.postmarks && t > 0.3 + i * 0.28;
      const cx = VW / 2 - 62 + i * 62;
      const cy = y0 + 78;
      disc(cx, cy, 22, got ? PAL.red : '#d9ccae');
      disc(cx, cy, 17, PAL.paper);
      if (got) {
        disc(cx, cy, 11, PAL.red);
        R(c, cx - 14, cy - 2, 28, 4, PAL.paper);
        R(c, cx - 10, cy - 1, 20, 2, PAL.red);
      }
    }
    text7(c, `${lastScore.delivered} OF ${LETTERS} IN`, VW / 2, y0 + 116, PAL.line, 2, 'center');
    text7(c, `BEST COMBO ×${lastScore.bestCombo}   PERFECT ${lastScore.perfect}   LUCKY ${lastScore.lucky}`, VW / 2, y0 + 142, PAL.line, 1, 'center');
    text7(c, `${lastScore.points} POINTS${agree ? '' : '  (REFEREE DISAGREES)'}`, VW / 2, y0 + 158, '#8a7a60', 1, 'center');
    if (t > 0.9) text7(c, 'TAP TO GO AGAIN', VW / 2, y0 + 184, PAL.red, 2, 'center');
  }
};

let last = performance.now();
const frame = (now: number) => {
  advance(Math.min(0.05, (now - last) / 1000));
  last = now;
  draw();
  requestAnimationFrame(frame);
};
begin('earth');
requestAnimationFrame(frame);

Object.assign(window, {
  __rescue: {
    state: () => ({ world: world.id, phase, n, combo, points, flying: !!mail, tapped: !!mail?.tapped, t: mail ? +mail.t.toFixed(3) : -1, open: open.map((o) => (o ? 1 : 0)).join(''), marks: marks.join(','), score: lastScore, agree }),
    tapNow: doTap,
    world: (i: number) => begin(ORDER[i] ?? 'earth', tappedEver),
  },
});
