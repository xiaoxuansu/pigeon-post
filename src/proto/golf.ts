// Par Avion, playable: one tall screen, one gesture. Pull back anywhere and let
// go; the mail flies by the physics of the place, lies where it lands, and the
// courier goes to it for the next throw. All rules live in ../game/golf.ts.
import { ARM, ENGINE, H, HOLES, PLACES, W, cell, fly, hand, judge, solve } from '../game/golf';
import type { Carrier, Hole, Outcome, Stroke, Trail } from '../game/golf';
import { HD, PAL, R, hash, text, unitContext } from './art/base';
import type { Ctx } from './art/base';
import { paintJar, paintKite, paintLetter, paintPigeon } from './art/cast';
import { brackets, column, roof } from './art/world';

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

let hole: Hole = HOLES[0] ?? { id: '', place: 'tang', name: '', rows: [], zones: [], start: { x: 1, y: 1 }, twist: '', story: '' };
let par = 0;
let at = { x: 0, y: 0, hang: false };
let seen = { x: 0, y: 0 }; // where the courier is drawn (he travels to the mail)
let strokes: Stroke[] = [];
let lost = 0;
let carrier = 0;
let won = false;
let time = 0;
let note = { text: '', until: 0 };
let flight: { trail: Trail; i: number; out: Outcome; c: Carrier } | null = null;
let lastTrail: Trail = [];
let wonAt = 0;
let left: Record<string, number> | null = null; // what is still in the bag, when the hole rations it
let stamps = new Set<number>();
let empty = false; // the bag is empty and the letter is not delivered
const has = (id: string) => !left || (left[id] ?? 0) > 0;
// a lost letter gets a short scene of its own: losing should be worth watching
let gag: { kind: 'goose' | 'fish' | 'star' | 'pit'; x: number; y: number; t0: number } | null = null;
const GAG = 1.5;
const GAG_LINES: Record<string, string[]> = {
  goose: ['A goose took it. Geese cannot read.', 'Over the wall. Somebody is wrapping dumplings in it now.'],
  fish: ['A fish ate it. It did not reply.', 'Swallowed. The fish looks better informed.'],
  star: ['It left the Moon. Nothing up here ever stops.', 'A new star. It will not be coming back down.'],
  pit: ['Down the rille. It is still falling, slowly.', 'Into the dark. The dark kept it.'],
};
const drag = { on: false, sx: 0, sy: 0, x: 0, y: 0 };

const place = () => PLACES[hole.place] ?? PLACES.tang;
const carriers = (): Carrier[] => place()?.carriers ?? [];
const say = (t: string, s = 3.5) => {
  note = { text: t, until: time + s };
};

const load = (i: number) => {
  hole = HOLES[i] ?? hole;
  par = hole.par ?? solve(hole, 4)?.par ?? 0;
  left = hole.hand ? { ...hole.hand } : null;
  stamps = new Set();
  empty = false;
  at = { x: hole.start.x, y: hole.start.y, hang: false };
  seen = { x: at.x, y: at.y };
  strokes = [];
  lost = 0;
  carrier = 0;
  won = false;
  flight = null;
  gag = null;
  lastTrail = [];
  bake();
  const share = document.getElementById('g-share');
  if (share) share.hidden = true;
  say(place()?.blurb ?? '', 9);
  refresh();
};

/* ---------- the throw ---------- */

const pull = (): { vx: number; vy: number; power: number } | null => {
  const dx = drag.sx - drag.x;
  const dy = drag.sy - drag.y;
  const len = Math.hypot(dx, dy);
  if (len < 6) return null;
  const power = Math.min(1, len / 130);
  return { vx: (dx / len) * ARM * power, vy: (dy / len) * ARM * power, power };
};
const throwMail = (vx: number, vy: number) => {
  const cr = carriers()[carrier];
  if (!cr || won || empty || flight || !has(cr.id)) return;
  if (left) left[cr.id] = (left[cr.id] ?? 0) - 1;
  const from = hand(at);
  const trail: Trail = [];
  const out = fly(hole, cr, { x: from.x, y: from.y, vx, vy }, trail);
  strokes.push({ c: cr.id, vx, vy });
  flight = { trail, i: 0, out, c: cr };
  refresh();
};
const land = (f: NonNullable<typeof flight>) => {
  lastTrail = f.trail;
  const before = stamps.size;
  f.out.got.forEach((n) => stamps.add(n));
  if (f.out.end === 'in') {
    won = true;
    wonAt = time;
    finish();
    return;
  }
  if (f.out.end === 'rest') at = { x: f.out.x, y: f.out.y, hang: f.out.hang };
  else {
    lost++;
    const pit = cell(hole, Math.floor(f.out.x), Math.floor(f.out.y)) === 'x' || f.out.y > H;
    const kind = pit ? 'pit' : hole.place === 'sea' ? 'fish' : hole.place === 'moon' ? 'star' : 'goose';
    gag = { kind, x: Math.max(1.5, Math.min(W - 1.5, f.out.x)), y: Math.max(4, Math.min(H - 1.5, f.out.y)), t0: time };
    const lines = GAG_LINES[kind] ?? [];
    say(`${lines[(lost - 1) % Math.max(1, lines.length)] ?? 'Lost.'} That counts as a throw.`);
  }
  if (stamps.size > before) say('A stamp for the album.', 2.5);
  if (left && !carriers().some((k) => has(k.id))) {
    empty = true;
    wonAt = time;
    say(`The bag is empty. ${hole.twist} Tap to start again.`, 60);
    return;
  }
  if (!has(carriers()[carrier]?.id ?? '')) carrier = Math.max(0, carriers().findIndex((k) => has(k.id)));
  refresh();
  // struggling? the hole gives up its one secret
  if (par && strokes.length === par + 2 && hole.twist) say(`Hint: ${hole.twist}`, 8);
};

const letterText = (): string => {
  const el = document.getElementById('g-msg');
  return el instanceof HTMLInputElement ? el.value.trim().slice(0, 60) : '';
};
const scoreWord = (n: number): string => (n === 1 ? 'in one!' : par && n < par ? `${par - n} under par` : par && n === par ? 'par' : par ? `${n - par} over par` : '');
const finish = () => {
  const round = { v: ENGINE, hole: hole.id, strokes, says: letterText() };
  const verdict = judge(round);
  const says = letterText();
  const line = `${says ? `“${says}”\n` : ''}Par Avion · ${place()?.name ?? ''} · ${hole.name}\n${'✉️'.repeat(Math.min(strokes.length, 10))} ${strokes.length}${par ? '/' + par : ''} — ${scoreWord(strokes.length)}${hole.stamps?.length ? `\nStamps ${stamps.size}/${hole.stamps.length}` : ''}`;
  const set = (id: string, t: string) => {
    const el = document.getElementById(id);
    if (el) el.textContent = t;
  };
  set('g-share-text', line);
  set('g-story', hole.story);
  set('g-referee', verdict.ok ? `Referee re-flew all ${verdict.throws} throws: confirmed.` : `Referee: ${verdict.why}`);
  const code = document.getElementById('g-code');
  if (code instanceof HTMLInputElement) code.value = btoa(unescape(encodeURIComponent(JSON.stringify(round))));
  const share = document.getElementById('g-share');
  if (share) share.hidden = false;
};

/* ---------- input ---------- */

const toUnits = (e: PointerEvent) => {
  const r = canvas.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * VW, y: ((e.clientY - r.top) / r.height) * VH };
};
canvas.addEventListener('pointerdown', (e) => {
  if (won || empty) {
    // one tap plays the hole again: no button to find
    if (time - wonAt > 0.7) load(HOLES.indexOf(hole));
    return;
  }
  if (flight) {
    flight.i = flight.trail.length; // a tap during a flight skips to where it lands
    return;
  }
  e.preventDefault();
  canvas.setPointerCapture(e.pointerId);
  const q = toUnits(e);
  drag.on = true;
  drag.sx = q.x;
  drag.sy = q.y;
  drag.x = q.x;
  drag.y = q.y;
});
canvas.addEventListener('pointermove', (e) => {
  if (!drag.on) return;
  const q = toUnits(e);
  drag.x = q.x;
  drag.y = q.y;
});
const release = () => {
  if (!drag.on) return;
  drag.on = false;
  const p = pull();
  if (p) throwMail(p.vx, p.vy);
};
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', () => {
  drag.on = false;
});
const tap = (id: string, fn: () => void) => document.getElementById(id)?.addEventListener('click', fn);
tap('g-reset', () => load(HOLES.indexOf(hole)));
tap('g-carrier', () => {
  if (won || flight) return;
  for (let i = 0; i < carriers().length; i++) {
    carrier = (carrier + 1) % Math.max(1, carriers().length);
    if (has(carriers()[carrier]?.id ?? '')) break;
  }
  refresh();
});
tap('g-copy', () => {
  try {
    void navigator.clipboard.writeText(document.getElementById('g-share-text')?.textContent ?? '');
    const el = document.getElementById('g-copy');
    if (el) el.textContent = 'Copied';
  } catch {
    // no clipboard here: the line is on screen to copy by hand
  }
});
HOLES.forEach((_, i) => tap(`g-day-${i}`, () => load(i)));
window.addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement) return;
  if (e.code === 'KeyR') load(HOLES.indexOf(hole));
  if (e.code === 'KeyC') document.getElementById('g-carrier')?.click();
});
function refresh() {
  const cr = carriers()[carrier];
  const el = document.getElementById('g-carrier');
  const bag = left ? '  ·  bag: ' + carriers().map((k) => `${k.name} ×${left?.[k.id] ?? 0}`).join(', ') : '';
  if (el) el.textContent = `Sending: ${cr?.name ?? ''} — tap to change${bag}`;
  HOLES.forEach((h, i) => document.getElementById(`g-day-${i}`)?.classList.toggle('sel', h === hole));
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

const SKIN: Record<string, { sky: string[]; rock: string; rockTop: string; rockDark: string; sand: string; sandTop: string; gone: string }> = {
  tang: { sky: ['#de7468', '#e68268', '#ee9368', '#f4a56a', '#f8b86e', '#fbca78', '#fddc8c', '#feeaa8'], rock: PAL.stone, rockTop: PAL.stoneLight, rockDark: PAL.stoneShade, sand: PAL.earth, sandTop: PAL.earthLight, gone: '#3d93a0' },
  sea: { sky: ['#2f7f95', '#2a7088', '#25617a', '#20536c', '#1b465f', '#173a52', '#132f45', '#0f2538'], rock: '#3d5560', rockTop: '#5f7f86', rockDark: '#2a3d47', sand: '#b9a67c', sandTop: '#d9c79a', gone: '#081622' },
  moon: { sky: ['#07080f', '#090a13', '#0b0d17', '#0d0f1a', '#0f111d', '#111420', '#131623', '#151926'], rock: '#7c7f88', rockTop: '#a9acb4', rockDark: '#565962', sand: '#8d9099', sandTop: '#c4c7ce', gone: '#020308' },
};

const bake = () => {
  const k = SKIN[hole.place] ?? SKIN.tang;
  if (!k) return;
  k.sky.forEach((col, i) => R(b, 0, (i * VH) / k.sky.length, VW, VH, col));
  if (hole.place === 'tang') {
    disc(b, VW * 0.62, VH * 0.42, 22, '#fff3c4');
    for (let x = 0; x < VW; x += 2) {
      const a = (x / VW) * Math.PI * 2;
      R(b, x, VH * 0.62 - 56 * (0.5 + 0.5 * Math.sin(a * 1.5 + 1)) - 18 * Math.sin(a * 4), 2, VH, '#6fb0ae');
      R(b, x, VH * 0.72 - 40 * (0.5 + 0.5 * Math.sin(a * 2 + 4)) - 12 * Math.sin(a * 7), 2, VH, '#3f8a8c');
    }
  } else if (hole.place === 'sea') {
    for (let i = 0; i < 5; i++) {
      b.globalAlpha = 0.07;
      for (let y = 0; y < VH; y += 4) R(b, 40 + i * 70 - y * 0.25, y, 26, 4, '#dff6ff');
      b.globalAlpha = 1;
    }
    for (let i = 0; i < 9; i++) {
      const kx = hash(i, 5) * VW;
      for (let j = 0; j < 14 + hash(i, 2) * 16; j++) R(b, kx + Math.sin(j * 0.7 + i) * 3, 38 * U - j * 5, 3, 5, j % 2 ? '#2f7a5a' : '#256648');
    }
    column(b, 250, 30 * U, 8 * U, 7, true);
    column(b, 290, 32 * U, 6 * U, 7, true);
  } else {
    for (let i = 0; i < 90; i++) R(b, hash(i, 1) * VW, hash(i, 2) * VH * 0.8, hash(i, 3) > 0.85 ? 1.5 : 1, hash(i, 3) > 0.85 ? 1.5 : 1, hash(i, 4) > 0.5 ? '#ffffff' : '#9fb0d0');
    disc(b, 70, 110, 26, '#3f7fb3');
    disc(b, 62, 104, 10, '#5fa36a');
    disc(b, 80, 120, 7, '#e6eef2');
    R(b, 44, 110, 52, 30, 'rgba(7,8,15,0.55)'); // night side
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const ch = cell(hole, x, y);
    const px = OX + x * U;
    const py = y * U;
    const open = (dx: number, dy: number) => !'#si'.includes(cell(hole, x + dx, y + dy));
    if (ch === '#' || ch === 'i') {
      R(b, px, py, U, U, k.rock);
      R(b, px + ((y % 2) * 8), py, 1, U, k.rockDark);
      R(b, px, py + U - 1, U, 1, k.rockDark);
      if (hash(x, y) > 0.7) R(b, px + 4, py + 6, 5, 1, k.rockDark);
      if (open(0, -1)) R(b, px, py, U, 3, ch === 'i' ? '#dff6ff' : k.rockTop);
      if (open(-1, 0)) R(b, px, py, 1.5, U, k.rockTop);
      if (open(1, 0)) R(b, px + U - 1.5, py, 1.5, U, k.rockDark);
      if (open(0, 1)) R(b, px, py + U - 3, U, 3, k.rockDark);
    } else if (ch === 's') {
      R(b, px, py, U, U, k.sand);
      for (let i = 0; i < 4; i++) R(b, px + hash(x * 7 + i, y) * 14, py + 4 + hash(x, y * 5 + i) * 10, 1.5, 1, 'rgba(0,0,0,0.18)');
      if (open(0, -1)) {
        R(b, px, py, U, 2.5, k.sandTop);
        if (hole.place === 'moon' && hash(x, 9) > 0.7) R(b, px + 3, py + 1, 9, 1.5, 'rgba(0,0,0,0.25)');
      }
    } else if (ch === 'x') R(b, px, py, U, U, k.gone);
  }
  if (hole.place === 'tang') {
    // dress the built masses as Tang buildings: a tiled eave over anything wide and overhead
    for (let y = 0; y < H; y++) {
      let x = 0;
      while (x < W) {
        if (cell(hole, x, y) === '#' && cell(hole, x, y - 1) !== '#') {
          let w = 0;
          while (cell(hole, x + w, y) === '#') w++;
          if (w >= 5 && y < 36) {
            roof(b, OX + x * U - 8, y * U - 10, w * U + 16, 10);
            brackets(b, OX + x * U, y * U + 1, w * U);
          }
          x += Math.max(1, w);
        } else x++;
      }
    }
  }
};

const drawZones = () => {
  for (const z of hole.zones) {
    const n = Math.round((z.w * z.h) / 6);
    for (let i = 0; i < n; i++) {
      const sp = Math.hypot(z.fx, z.fy) / 30;
      const k = (time * sp * 0.9 + hash(i, z.x + z.y)) % 1;
      const bx = z.x + hash(i, 3) * z.w + (z.fx ? (k - 0.5) * Math.sign(z.fx) * 2.4 : 0);
      const by = z.y + hash(i, 7) * z.h + (z.fy ? (k - 0.5) * Math.sign(z.fy) * 2.4 : 0);
      c.globalAlpha = 0.5 * Math.sin(k * Math.PI);
      R(c, X(bx), Y(by), z.fx ? 9 : 1.5, z.fx ? 1 : 7, hole.place === 'sea' ? '#bfeef2' : '#fff6e0');
    }
  }
  c.globalAlpha = 1;
};

const drawMail = (px: number, py: number, cr: Carrier, spin: number) => {
  if (cr.id === 'kite') paintKite(c, px, py, time, true);
  else if (cr.id === 'bottle') {
    R(c, px - 2.5, py - 4, 5, 8, 'rgba(190,240,225,0.85)');
    R(c, px - 1.5, py - 6, 3, 2, '#8a5a34');
    R(c, px - 1.5, py - 2, 3, 4, PAL.paper);
    R(c, px - 2.5, py - 4, 1, 8, '#ffffff');
  } else if (cr.id === 'stone') {
    R(c, px - 4, py - 2, 8, 5, '#6c727c');
    R(c, px - 3, py - 3, 6, 1, '#8a909a');
    R(c, px - 3, py - 5, 6, 3, PAL.paper);
    R(c, px - 0.5, py - 5, 1, 8, PAL.red);
  } else if (cr.id === 'capsule') {
    disc(c, px, py, 4, '#d9dde4');
    R(c, px - 4, py - 0.5, 8, 1, PAL.red);
    R(c, px - 1, py - 3, 1.5, 1.5, '#ffffff');
  } else paintLetter(c, px, py, spin);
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
  if (g.kind === 'goose') {
    px += dir * (k * 150 - 20);
    py -= k * 46 + Math.sin(k * 9) * 3;
    R(c, px - 7, py - 3, 14, 6, '#fbf6ea');
    R(c, px - 7 * dir - (dir > 0 ? 3 : 0), py - 2, 3, 3, '#e8e0cf');
    R(c, px + 6 * dir - (dir > 0 ? 0 : 3), py - 8, 3, 7, '#fbf6ea');
    R(c, px + 6 * dir - (dir > 0 ? 0 : 4), py - 10, 4, 3, '#fbf6ea');
    R(c, px + 9 * dir - (dir > 0 ? 0 : 3), py - 9, 3, 1.5, '#e98a2b');
    R(c, px + 7 * dir, py - 9.5, 1, 1, PAL.ink);
    R(c, px - 4, flap ? py - 9 : py + 2, 9, 6, '#e8e0cf');
    R(c, px + 11 * dir - (dir > 0 ? 0 : 5), py - 8, 5, 4, PAL.paper);
    R(c, px + 13 * dir - (dir > 0 ? 0 : 1), py - 7, 1, 1, PAL.red);
    word = 'HONK';
  } else if (g.kind === 'fish') {
    px += dir * (k * 130 - 30);
    py += Math.sin(k * 8) * 4;
    R(c, px - 9, py - 5, 18, 10, '#e9a23b');
    R(c, px - 6, py - 7, 12, 2, '#e9a23b');
    R(c, px - 6, py + 5, 12, 2, '#c97f22');
    R(c, px - 13 * dir - (dir > 0 ? 0 : -9), py - 6 + (flap ? 1 : 0), 4, 12, '#c97f22');
    R(c, px + 4 * dir - 1, py - 3, 2.5, 2.5, '#ffffff');
    R(c, px + 4 * dir, py - 2, 1.5, 1.5, PAL.ink);
    R(c, px - 2, py - 5, 2, 10, '#fbf6ea');
    for (let i = 0; i < 5; i++) {
      c.globalAlpha = 1 - k;
      R(c, X(g.x) + Math.sin(i * 2.1 + time * 3) * 6, Y(g.y) - k * (40 + i * 14), 2 + (i % 2), 2 + (i % 2), '#dff6ff');
    }
    c.globalAlpha = 1;
    word = 'GULP';
  } else if (g.kind === 'star') {
    px += dir * -k * 10;
    py -= k * 14;
    const r = (1 - k) * 7 * (flap ? 1 : 0.6) + 1;
    R(c, px - r, py - 0.75, r * 2, 1.5, '#ffffff');
    R(c, px - 0.75, py - r, 1.5, r * 2, '#ffffff');
    R(c, px - 1.5, py - 1.5, 3, 3, '#fff3c4');
    word = k > 0.25 ? 'BYE' : '';
  } else {
    for (let i = 0; i < 7; i++) {
      c.globalAlpha = (1 - k) * 0.8;
      R(c, px + (hash(i, 4) - 0.5) * 30 * (0.4 + k), py - k * (10 + hash(i, 8) * 30), 3 + (i % 3), 3 + (i % 3), hole.place === 'moon' ? '#c4c7ce' : '#dff6ff');
    }
    c.globalAlpha = 1;
    word = k > 0.3 ? '. . .' : '';
  }
  if (word) text(c, word, Math.max(24, Math.min(VW - 24, px)), py - 20 - k * 6, hole.place === 'tang' ? PAL.line : '#ffffff', 2, 'center');
  // the courier takes it personally
  text(c, '?!', X(seen.x) + 12, Y(seen.y) - 34 - Math.sin(k * Math.PI) * 4, PAL.red, 2, 'center');
};

const draw = () => {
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
  // jars
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const ch = cell(hole, x, y);
    if (ch !== 'a' && ch !== 'v') continue;
    if (ch === 'v') {
      c.save();
      c.translate(0, 2 * Y(y) + U);
      c.scale(1, -1);
      paintJar(c, X(x), Y(y), won, 0, (time + x) % 4.2 < 0.15, time);
      c.restore();
    } else paintJar(c, X(x), Y(y), won, 0, (time + x) % 4.2 < 0.15, time);
  }
  // stamps still to be picked up
  hole.stamps?.forEach((q, n) => {
    if (stamps.has(n)) return;
    const sx = X(q.x) - 5;
    const sy = Y(q.y) - 6 + Math.sin(time * 2 + n) * 1.5;
    R(c, sx - 1, sy - 1, 12, 14, '#fbf6ea');
    R(c, sx, sy, 10, 12, PAL.red);
    R(c, sx + 2, sy + 2, 6, 5, PAL.gold);
    R(c, sx + 2, sy + 9, 6, 1, '#fbf6ea');
  });
  // the last flight stays as a dotted line: how it got there, readable
  c.fillStyle = 'rgba(255,246,220,0.6)';
  for (let i = 0; i < lastTrail.length; i += 3) {
    const q = lastTrail[i];
    if (q) c.fillRect(X(q.x), Y(q.y), 1.5, 1.5);
  }
  // the courier goes to where the mail lies
  const moving = Math.hypot(at.x - seen.x, at.y - seen.y) > 0.05;
  const footY = at.hang ? seen.y + 1.9 : seen.y;
  paintPigeon(c, { x: X(seen.x), y: Y(footY), facing: drag.on && drag.x > drag.sx ? -1 : 1, squash: 0, lean: 0, phase: 0, moving: false, grounded: !moving && !at.hang, mounted: false, charging: drag.on, kite: carriers()[carrier]?.id === 'kite', climbing: false });
  if (hole.place !== 'tang') {
    // a glass helmet for places with nothing to breathe
    const hx = X(seen.x);
    const hy = Y(footY) - 21;
    c.globalAlpha = 0.28;
    disc(c, hx + 1, hy, 9, '#dff6ff');
    c.globalAlpha = 0.8;
    R(c, hx - 5, hy - 8, 4, 1.5, '#ffffff');
    c.globalAlpha = 1;
  }
  if (flight) {
    const q = flight.trail[Math.min(flight.trail.length - 1, Math.floor(flight.i))];
    if (q) drawMail(X(q.x), Y(q.y), flight.c, flight.i * 0.5);
  }
  if (gag) drawGag(gag);
  // the pull: a band from the hand, and only the first breath of the flight
  const p = drag.on ? pull() : null;
  const cr = carriers()[carrier];
  if (p && cr) {
    const from = hand(at);
    const preview: Trail = [];
    fly(hole, cr, { x: from.x, y: from.y, vx: p.vx, vy: p.vy }, preview);
    for (let i = 1; i < Math.min(preview.length, 9); i++) {
      const q = preview[i];
      if (q) R(c, X(q.x) - 1, Y(q.y) - 1, 2.5, 2.5, i % 2 ? PAL.ink : PAL.gold);
    }
    R(c, 10, VH - 16, VW - 20, 6, 'rgba(26,20,32,0.6)');
    R(c, 11, VH - 15, (VW - 22) * p.power, 4, p.power >= 1 ? PAL.red : PAL.gold);
  }
  // slip of paper: throws against par
  R(c, 6, 6, 216, 15, PAL.paper);
  R(c, 6, 6, 2, 15, PAL.red);
  text(c, `THROWS ${strokes.length}${par ? '  PAR ' + par : ''}${lost ? '  LOST ' + lost : ''}${hole.stamps?.length ? `  STAMPS ${stamps.size}/${hole.stamps.length}` : ''}`, 12, 11, PAL.line);
  text(c, hole.name, VW - 8, 11, hole.place === 'tang' ? PAL.line : '#dfe8f0', 1, 'right');
  if (time < note.until && !won) {
    const lines = wrap(note.text, 56);
    R(c, 10, 28, VW - 20, lines.length * 10 + 8, PAL.paper);
    R(c, 10, 28, VW - 20, 1, PAL.red);
    lines.forEach((l, i) => text(c, l, VW / 2, 34 + i * 10, PAL.line, 1, 'center'));
  }
  if (won) {
    R(c, 30, 250, VW - 60, 70, PAL.paper);
    R(c, 30, 250, VW - 60, 2, PAL.red);
    R(c, 30, 318, VW - 60, 2, PAL.red);
    text(c, 'DELIVERED', VW / 2, 262, PAL.red, 3, 'center');
    text(c, `${strokes.length} THROW${strokes.length === 1 ? '' : 'S'}  ·  ${scoreWord(strokes.length)}`, VW / 2, 290, PAL.line, 2, 'center');
    text(c, 'TAP TO PLAY IT AGAIN', VW / 2, 308, '#8a7a60', 1, 'center');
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

const tick = (dt: number) => {
  time += dt;
  if (flight) {
    // the trail holds 40 points a second: real time for three seconds, then faster and faster
    flight.i += 40 * dt * (1 + Math.max(0, flight.i / 40 - 3) * 0.9);
    if (flight.i >= flight.trail.length) {
      const f = flight;
      flight = null;
      land(f);
    }
  }
  seen.x += (at.x - seen.x) * Math.min(1, dt * 7);
  seen.y += (at.y - seen.y) * Math.min(1, dt * 7);
};
let last = performance.now();
const frame = (now: number) => {
  tick(Math.min(0.05, (now - last) / 1000));
  last = now;
  draw();
  requestAnimationFrame(frame);
};
load(0);
requestAnimationFrame(frame);

Object.assign(window, {
  __golf: {
    load,
    state: () => ({ hole: hole.id, par, throws: strokes.length, lost, won, out: empty, left, stamps: stamps.size, at: { x: +at.x.toFixed(2), y: +at.y.toFixed(2), hang: at.hang } }),
    /** throw at an angle (degrees, 0 = right, 90 = up) and strength (0..1) with a carrier, then let it land */
    throwAt: (deg: number, power: number, carrierId: string) => {
      const i = carriers().findIndex((k) => k.id === carrierId);
      if (i >= 0) carrier = i;
      const a = (deg * Math.PI) / 180;
      throwMail(Math.cos(a) * ARM * power, -Math.sin(a) * ARM * power);
      const f = flight;
      if (f) {
        flight = null;
        land(f);
      }
    },
    answer: () => solve(hole, 4),
  },
});
