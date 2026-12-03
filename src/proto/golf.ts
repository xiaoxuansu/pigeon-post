// Par Avion, playable: one tall screen, one gesture. Pull back anywhere and let
// go; the mail flies by the physics of the place, lies where it lands, and the
// courier goes to it for the next throw. All rules live in ../game/golf.ts.
import { ENGINE, H, HOLES, PLACES, W, armOf, cell, fly, hand, judge, mouths, offered, solve } from '../game/golf';
import type { Carrier, Hole, Outcome, Spot, Stroke, Trail } from '../game/golf';
import { HD, PAL, R, hash, text, textWidth, unitContext } from './art/base';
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

let hole: Hole = HOLES[0] ?? { id: '', place: 'tang', name: '', rows: [], zones: [], start: { x: 1, y: 1 }, twist: '', ask: '', nudge: '', story: '', best: 0, par: 0 };
let par = 0;
let at: Spot = { x: 0, y: 0, hang: false };
let seen = { x: 0, y: 0 }; // where the courier is drawn (he travels to the mail)
let strokes: Stroke[] = [];
let lost = 0;
let carrier = 0;
let won = false;
let time = 0;
let flight: { trail: Trail; i: number; out: Outcome; c: Carrier } | null = null;
let trails: { t: Trail; end: Outcome['end'] }[] = []; // the last two flights, newest first
let wonAt = 0;
let left: Record<string, number> | null = null; // what is still in the bag, when the hole rations it
let stamps = new Set<number>();
let empty = false; // the bag is empty and the letter is not delivered
let dead = false; // what is left in the bag cannot reach the jar from here
let loadedAt = 0;
let lastActed = 0;
let ghostFrom = 0; // the finger that shows the gesture starts its loop here
let ghostUntil = 0;
let skipTold = 0;
let lie: { c: Carrier; x: number; y: number } | null = null; // the mail on the ground, until the courier gets to it
let newBest = false;
const empties: Record<string, number> = {};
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

const place = () => PLACES[hole.place] ?? PLACES.tang;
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

/* ---------- what is remembered between rounds (this browser only, and the game works without it) ---------- */

type Best = { n: number; stamps: number };
const KEY = `par-avion.best.v${ENGINE}`;
const readBest = (): Record<string, Best> => {
  const out: Record<string, Best> = {};
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    if (raw && typeof raw === 'object') for (const [k, v] of Object.entries(raw)) {
      if (v && typeof v === 'object' && 'n' in v && typeof v.n === 'number' && 'stamps' in v && typeof v.stamps === 'number') out[k] = { n: v.n, stamps: v.stamps };
    }
  } catch {
    // no storage here: nothing is remembered, and nothing breaks
  }
  return out;
};
const bests = readBest();
const keepBest = () => {
  const old = bests[hole.id];
  newBest = !old || strokes.length < old.n;
  bests[hole.id] = { n: Math.min(strokes.length, old?.n ?? 99), stamps: Math.max(stamps.size, old?.stamps ?? 0) };
  try {
    localStorage.setItem(KEY, JSON.stringify(bests));
  } catch {
    // see readBest
  }
};

const load = (i: number) => {
  hole = HOLES[i] ?? hole;
  par = hole.par;
  left = hole.hand ? { ...hole.hand } : null;
  stamps = new Set();
  empty = false;
  dead = false;
  at = { x: hole.start.x, y: hole.start.y, hang: false };
  seen = { x: at.x, y: at.y };
  strokes = [];
  lost = 0;
  carrier = 0;
  won = false;
  flight = null;
  gag = null;
  lie = null;
  trails = [];
  bits = [];
  loadedAt = time;
  lastActed = time;
  ghostFrom = time + 0.6;
  ghostUntil = i === 0 ? Infinity : 0;
  bake();
  const share = document.getElementById('g-share');
  if (share) share.hidden = true;
  say(`Day ${HOLES.indexOf(hole) + 1} · ${hole.name}. ${hole.ask}`, 7);
  refresh();
};

/* ---------- the throw ---------- */

const FULL = 140; // units of pull for a full throw
const DEAD = 6;
/** The pull is eased: the first half of the finger's travel covers only the gentlest third of the arm. */
const pull = (): { vx: number; vy: number; power: number } | null => {
  const dx = drag.sx - drag.x;
  const dy = drag.sy - drag.y;
  const len = Math.hypot(dx, dy);
  if (len < DEAD) return null;
  const power = Math.min(1, len / FULL) ** 1.5;
  return { vx: (dx / len) * arm() * power, vy: (dy / len) * arm() * power, power };
};
const puff = (x: number, y: number, n: number, col: string, up: number, g = 60) => {
  for (let i = 0; i < n; i++) bits.push({ x, y, vx: (hash(i, bits.length + strokes.length) - 0.5) * 70, vy: -up * (0.4 + hash(i + 9, bits.length)), t0: time, life: 0.45 + hash(i, 3) * 0.35, col, s: 1.5 + (i % 3) * 0.5, g });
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
  lie = null;
  ghostUntil = 0;
  lastActed = time;
  refresh();
};
const SURFACE: Record<string, string> = { tang: '#e6dcc2', sea: '#d9c79a', moon: '#c4c7ce' };
const land = (f: NonNullable<typeof flight>) => {
  trails = [{ t: f.trail, end: f.out.end }, ...trails].slice(0, 2);
  const before = stamps.size;
  f.out.got.forEach((n) => stamps.add(n));
  lastActed = time;
  if (f.out.end === 'in') {
    won = true;
    wonAt = time;
    puff(X(f.out.x), Y(f.out.y), 14, PAL.paper, 90, 160);
    puff(X(f.out.x), Y(f.out.y), 10, PAL.gold, 120, 160);
    keepBest();
    finish();
    return;
  }
  if (f.out.end === 'rest') {
    at = { x: f.out.x, y: f.out.y, hang: f.out.hang };
    lie = { c: f.c, x: f.out.x, y: f.out.y + (f.out.hang ? 0.4 : -0.3) };
    puff(X(f.out.x), Y(f.out.y), 6, hole.place === 'sea' && f.out.hang ? '#dff6ff' : (SURFACE[hole.place] ?? '#ffffff'), f.out.hang ? -20 : 34, hole.place === 'moon' ? 12 : f.out.hang ? -30 : 90);
  } else {
    lost++;
    const pit = cell(hole, Math.floor(f.out.x), Math.floor(f.out.y)) === 'x' || f.out.y > H;
    const kind = pit ? 'pit' : hole.place === 'sea' ? 'fish' : hole.place === 'moon' ? 'star' : 'goose';
    gag = { kind, x: Math.max(2.5, Math.min(W - 2.5, f.out.x)), y: Math.max(8, Math.min(H - 2.5, f.out.y)), t0: time };
    const lines = GAG_LINES[kind] ?? [];
    say(`${lines[(lost - 1) % Math.max(1, lines.length)] ?? 'Lost.'} It still counts as a throw.`, 3.2);
  }
  if (stamps.size > before) {
    const q = hole.stamps?.[f.out.got[0] ?? 0];
    if (q) puff(X(q.x), Y(q.y), 10, PAL.gold, 70, 120);
    say('A stamp for the album.', 2.5);
  }
  if (left && !carriers().some((k) => has(k.id))) {
    empty = true;
    wonAt = time;
    empties[hole.id] = (empties[hole.id] ?? 0) + 1;
    say((empties[hole.id] ?? 0) >= 2 ? hole.twist : `The bag is empty. ${hole.nudge}`, 60);
    return;
  }
  if (!has(carriers()[carrier]?.id ?? '')) carrier = Math.max(0, carriers().findIndex((k) => has(k.id)));
  refresh();
  // struggling? first where to look, and only much later what to do
  if (strokes.length === par + 2) say(hole.nudge, 7);
  if (strokes.length === par + 5) say(hole.twist, 10);
  seeIfDead();
};
/** With one or two things left in the bag, look ahead: if nothing left can reach the jar, say so at once. */
const seeIfDead = () => {
  const bag = left;
  if (!bag) return;
  const items = Object.values(bag).reduce((n, v) => n + v, 0);
  if (items < 1 || items > 2) return;
  const n = strokes.length;
  const id = hole.id;
  setTimeout(() => {
    if (strokes.length !== n || hole.id !== id || won || empty) return;
    if (solve(hole, items, false, { at, left: { ...bag }, got: [] }, 12)) return;
    dead = true;
    say('No way to the jar with what is left in the bag. Tap RETRY.', 60);
  }, 60);
};

const letterText = (): string => {
  const el = document.getElementById('g-msg');
  return el instanceof HTMLInputElement ? el.value.trim().slice(0, 60) : '';
};
const scoreWord = (n: number): string => (n === 1 ? 'in one!' : n < par ? `${par - n} under par` : n === par ? 'par' : `${n - par} over par`);
const finish = () => {
  const round = { v: ENGINE, hole: hole.id, strokes, says: letterText() };
  const verdict = judge(round);
  const says = letterText();
  const line = `${says ? `“${says}”\n` : ''}Par Avion · ${place()?.name ?? ''} · ${hole.name}\n${'✉️'.repeat(Math.min(strokes.length, 10))} ${strokes.length}/${par} — ${scoreWord(strokes.length)}${hole.stamps?.length ? `\n${stamps.size >= hole.stamps.length ? '🟥 stamp taken' : '⬜ stamp missed'}` : ''}`;
  const set = (id: string, t: string) => {
    const el = document.getElementById(id);
    if (el) el.textContent = t;
  };
  set('g-share-text', line);
  set('g-referee', verdict.ok ? `Referee re-flew all ${verdict.throws} throws: confirmed.` : `Referee: ${verdict.why}`);
  const code = document.getElementById('g-code');
  if (code instanceof HTMLInputElement) code.value = btoa(unescape(encodeURIComponent(JSON.stringify(round))));
  const share = document.getElementById('g-share');
  if (share) share.hidden = false;
  say(hole.story, 600);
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
const press = (id: string) => {
  const i = HOLES.indexOf(hole);
  if (id === 'again') load(i);
  else if (id === 'next') load((i + 1) % HOLES.length);
  else if (id.startsWith('c')) pick(Number(id.slice(1)));
};
canvas.addEventListener('pointerdown', (e) => {
  const q = toUnits(e);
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
  if (empty) {
    if (time - wonAt > 0.7) load(HOLES.indexOf(hole));
    return;
  }
  if (won) return; // the result stays until a button is pressed
  e.preventDefault();
  canvas.setPointerCapture(e.pointerId);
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
  else {
    // a tap, not a pull: show the gesture again
    ghostFrom = time;
    ghostUntil = Math.max(ghostUntil, time + 5.2);
  }
};
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', () => {
  drag.on = false;
});
const tap = (id: string, fn: () => void) => document.getElementById(id)?.addEventListener('click', fn);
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
function refresh() {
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
/** A light dot with a dark rim: it reads on a pale sky, in deep water and on the black of the Moon alike. */
const dot = (px: number, py: number, r: number, col: string) => {
  R(c, px - r - 1, py - r - 1, r * 2 + 2, r * 2 + 2, 'rgba(20,16,28,0.75)');
  R(c, px - r, py - r, r * 2, r * 2, col);
};
const label = (s: string, x: number, y: number, col: string, scale = 2, align: 'left' | 'center' | 'right' = 'left', shade = 'rgba(20,16,28,0.8)') => {
  text(c, s, x + scale / 2, y + scale / 2, shade, scale, align);
  text(c, s, x, y, col, scale, align);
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
    disc(b, 250, 120, 26, '#3f7fb3');
    disc(b, 242, 114, 10, '#5fa36a');
    disc(b, 260, 130, 7, '#e6eef2');
    R(b, 224, 120, 52, 30, 'rgba(7,8,15,0.55)'); // night side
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
    for (let i = 0; i < 9; i++) {
      c.globalAlpha = (1 - k) * 0.85;
      R(c, px + (hash(i, 4) - 0.5) * 44 * (0.4 + k), py - k * (14 + hash(i, 8) * 44), 4 + (i % 3), 4 + (i % 3), hole.place === 'moon' ? '#c4c7ce' : '#dff6ff');
    }
    c.globalAlpha = 1;
    word = k > 0.3 ? '. . .' : '';
  }
  if (word) label(word, Math.max(40, Math.min(VW - 40, px)), py - 34 - k * 6, '#ffffff', 3, 'center');
};

/** The band the mail is held back on, and the first few cells of where it would go. */
const drawAim = (p: { vx: number; vy: number; power: number }, cr: Carrier, alpha: number) => {
  const from = hand(at);
  const hx = X(from.x);
  const hy = Y(from.y);
  const sp = Math.hypot(p.vx, p.vy) || 1;
  const back = 8 + 20 * p.power;
  const mx = hx - (p.vx / sp) * back;
  const my = hy - (p.vy / sp) * back;
  c.globalAlpha = alpha;
  // the band: thicker and hotter the harder the pull
  const col = p.power >= 0.999 ? PAL.red : p.power > 0.66 ? PAL.redLight : PAL.gold;
  for (let i = 0; i <= 10; i++) {
    const k = i / 10;
    const w = 2 + p.power * 2;
    R(c, hx + (mx - hx) * k - w / 2 - 0.5, hy + (my - hy) * k - w / 2 - 0.5, w + 1, w + 1, PAL.ink);
  }
  for (let i = 0; i <= 10; i++) {
    const k = i / 10;
    const w = 2 + p.power * 2;
    R(c, hx + (mx - hx) * k - w / 2, hy + (my - hy) * k - w / 2, w, w, col);
  }
  drawMail(mx, my, cr, 0);
  // the first breath of the flight, measured in distance so a slow throw still shows its way
  const preview: Trail = [];
  fly(hole, cr, { x: from.x, y: from.y, vx: p.vx, vy: p.vy }, preview);
  let gone = 0;
  let next = 1.3;
  let prev = from;
  for (const q of preview) {
    gone += Math.hypot(q.x - prev.x, q.y - prev.y);
    prev = q;
    if (gone > 6.2) break;
    if (gone < next) continue;
    next += 0.7;
    c.globalAlpha = alpha * (1 - (gone / 6.2) * 0.3);
    dot(X(q.x), Y(q.y), 2, '#fff6dc');
  }
  c.globalAlpha = alpha;
  label(`${Math.round(p.power * 100)}`, hx - (p.vx / sp) * 4, hy - 34, p.power >= 0.999 ? '#ffb4a0' : '#fff6dc', 2, 'center');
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
  if (!cr || drag.on || flight || won || empty || time > ghostUntil || time < ghostFrom) return;
  const k = ((time - ghostFrom) % 2.6) / 2.6;
  const a = { x: 250, y: 300 };
  const z = { x: a.x - 78, y: a.y + 78 };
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
      const power = Math.min(1, len / FULL) ** 1.5;
      drawAim({ vx: ((a.x - fx) / len) * arm() * power, vy: ((a.y - fy) / len) * arm() * power, power }, cr, fade);
    }
    finger(fx, fy, k > 0.1, fade);
  } else finger(fx, fy, false, fade * 0.6);
  label(k < 0.72 ? 'PULL BACK' : 'LET GO', VW / 2, 226, '#ffffff', 3, 'center');
};

const button = (id: string, s: string, x: number, y: number, w: number, h: number, hot: boolean) => {
  R(c, x, y + 2, w, h, PAL.ink);
  R(c, x, y, w, h - 1, hot ? PAL.red : '#5a3a24');
  R(c, x, y, w, 1.5, hot ? PAL.redLight : '#7a5236');
  R(c, x + 1, y + h - 3, w - 2, 2, hot ? PAL.redDark : '#3a2416');
  text(c, s, x + w / 2, y + (h - 1) / 2 - 5, hot ? '#ffe9a0' : PAL.paper, 2, 'center');
  btns.push({ id, x: x - 4, y: y - 5, w: w + 8, h: h + 10 });
};
const stampIcon = (px: number, py: number, have: boolean) => {
  R(c, px - 1, py - 1, 12, 14, have ? '#fbf6ea' : 'rgba(43,32,48,0.35)');
  if (have) {
    R(c, px, py, 10, 12, PAL.red);
    R(c, px + 2, py + 2, 6, 5, PAL.gold);
    R(c, px + 2, py + 9, 6, 1, '#fbf6ea');
  } else R(c, px, py, 10, 12, PAL.paper);
};

/** The bag: one tile per carrier, drawn as the thing itself with how many are left. Tap one to send it. */
const drawBag = () => {
  const cs = carriers();
  if (cs.length < 2 && !left) return;
  const pulse = time - loadedAt < 2.4 && Math.sin((time - loadedAt) * 9) > 0;
  // it sits in the ground of a bottom corner: the left one, unless that corner is not one plain piece of ground
  const plain = (x0: number) => {
    const first = cell(hole, x0, H - 2);
    for (let y = H - 2; y < H; y++) for (let x = x0; x < x0 + 7; x++) if (cell(hole, x, y) !== first || cell(hole, x, y - 1) === 'a') return false;
    return first === '#' || first === 's';
  };
  const x00 = plain(0) || !plain(W - 7) ? 6 : VW - 6 - cs.length * 54 + 4;
  cs.forEach((k, i) => {
    const x = x00 + i * 54;
    const y = VH - 30;
    const sel = i === carrier;
    const n = left ? (left[k.id] ?? 0) : -1;
    R(c, x - 1, y - 1, 50, 28, sel ? PAL.gold : pulse ? PAL.paper : PAL.ink);
    R(c, x + 1, y + 1, 46, 24, n === 0 ? '#8f8674' : sel ? PAL.paper : PAL.paperShade);
    if (sel) R(c, x + 1, y + 23, 46, 2, PAL.red);
    c.globalAlpha = n === 0 ? 0.35 : 1;
    if (k.id === 'kite') {
      c.save();
      c.beginPath();
      c.rect(x + 1, y + 1, 24, 24);
      c.clip();
      drawMail(x + 14, y + 11, k, 0);
      c.restore();
    } else drawMail(x + 13, y + 14, k, 0);
    c.globalAlpha = 1;
    text(c, n < 0 ? '' : `x${n}`, x + 44, y + 8, n === 0 ? '#5d5548' : PAL.line, 2, 'right');
    btns.push({ id: `c${i}`, x: x - 3, y: y - 6, w: 54, h: 38 });
  });
};

const draw = () => {
  btns = [];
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
  // jars: fed, they chew for a moment
  const since = time - wonAt;
  const chew = won && since < 1.1 ? (Math.sin(since * 22) > 0 ? 0.1 : 0.02) : 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const ch = cell(hole, x, y);
    if (ch !== 'a' && ch !== 'v') continue;
    if (ch === 'v') {
      c.save();
      c.translate(0, 2 * Y(y) + U);
      c.scale(1, -1);
      paintJar(c, X(x), Y(y), won, chew, (time + x) % 4.2 < 0.15, time);
      c.restore();
    } else paintJar(c, X(x), Y(y), won, chew, (time + x) % 4.2 < 0.15, time);
  }
  // stamps still to be picked up: large enough to be a thing you want
  hole.stamps?.forEach((q, n) => {
    if (stamps.has(n)) return;
    const sx = X(q.x) - 7;
    const sy = Y(q.y) - 8 + Math.sin(time * 2 + n) * 1.5;
    for (let i = 0; i < 5; i++) {
      R(c, sx - 2 + i * 4, sy - 2, 2, 20, '#fbf6ea');
      R(c, sx - 2, sy - 2 + i * 4.5, 18, 2, '#fbf6ea');
    }
    R(c, sx - 1, sy - 1, 16, 18, '#fbf6ea');
    R(c, sx + 1, sy + 1, 12, 14, PAL.red);
    R(c, sx + 3, sy + 3, 8, 6, PAL.gold);
    R(c, sx + 3, sy + 11, 8, 1.5, '#fbf6ea');
    if ((time * 0.7 + n) % 1 < 0.12) R(c, sx + 10, sy + 1, 2, 5, '#ffffff');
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
  // the mail lies where it landed until the courier gets to it
  const moving = Math.hypot(at.x - seen.x, at.y - seen.y) > 0.05;
  if (lie && moving) drawMail(X(lie.x), Y(lie.y), lie.c, 0);
  else lie = null;
  // the courier goes to where the mail lies
  const cr = carriers()[carrier];
  const idle = time - lastActed;
  const hop = won && since < 1.3 ? Math.abs(Math.sin(since * 9)) * 7 * (1 - since / 1.3) : !moving && !drag.on && idle > 4 && idle % 3.4 < 0.16 ? 1.5 : 0;
  const footY = at.hang ? seen.y + 1.9 : seen.y;
  const jar = mouths(hole)[0];
  const facing = drag.on ? (drag.x > drag.sx ? -1 : 1) : jar && jar.x < seen.x - 0.5 ? -1 : 1;
  const sad = gag && !won ? Math.sin(((time - gag.t0) / GAG) * Math.PI) : 0;
  paintPigeon(c, { x: X(seen.x), y: Y(footY) - hop + sad * 1.5, facing, squash: 0, lean: 0, phase: time, moving: false, grounded: !moving && !at.hang && !(won && since < 1.3), mounted: false, charging: drag.on && !!pull(), kite: cr?.id === 'kite' && !flight && !won, climbing: false });
  if (hole.place !== 'tang') {
    // a glass helmet for places with nothing to breathe
    const hx = X(seen.x);
    const hy = Y(footY) - 21 - hop;
    c.globalAlpha = 0.28;
    disc(c, hx + 1, hy, 9, '#dff6ff');
    c.globalAlpha = 0.8;
    R(c, hx - 5, hy - 8, 4, 1.5, '#ffffff');
    c.globalAlpha = 1;
    if (hole.place === 'sea') for (let i = 0; i < 2; i++) {
      const k = (time * 0.5 + i * 0.5) % 1;
      c.globalAlpha = 0.7 * (1 - k);
      R(c, hx + 8 + Math.sin(k * 9 + i) * 2, hy - 8 - k * 26, 2, 2, '#dff6ff');
    }
    c.globalAlpha = 1;
  }
  // what he is about to send is in his hand, so each carrier is seen before it is thrown
  if (cr && !flight && !won && !empty && !moving && !drag.on && cr.id !== 'kite' && cr.id !== 'letter' && has(cr.id)) drawMail(X(seen.x) + facing * 9, Y(footY) - 12 - hop, cr, 0);
  if (gag && !won) label('?!', X(seen.x) + 14, Y(footY) - 44 - sad * 5, '#ff8a70', 2, 'center');
  if (flight) {
    const q = flight.trail[Math.min(flight.trail.length - 1, Math.floor(flight.i))];
    if (q) drawMail(X(q.x), Y(q.y), flight.c, flight.i * 0.5);
    if (flight.i > 55 && skipTold < 3) label('TAP TO SKIP', VW / 2, VH - 60, '#ffffff', 2, 'center');
  }
  if (gag) drawGag(gag);
  for (const k of bits) {
    const t = time - k.t0;
    if (t > k.life) continue;
    c.globalAlpha = 1 - t / k.life;
    R(c, k.x + k.vx * t, k.y + k.vy * t + 0.5 * k.g * t * t, k.s, k.s, k.col);
  }
  c.globalAlpha = 1;
  bits = bits.filter((k) => time - k.t0 <= k.life);
  // the pull: where the finger went down, the band the mail is held back on, the first breath of the flight
  const p = drag.on ? pull() : null;
  if (drag.on) {
    for (let i = 1; i < 10; i++) R(c, drag.sx + ((drag.x - drag.sx) * i) / 10 - 0.75, drag.sy + ((drag.y - drag.sy) * i) / 10 - 0.75, 1.5, 1.5, 'rgba(255,246,220,0.55)');
    disc(c, drag.sx, drag.sy, 4, 'rgba(20,16,28,0.6)');
    disc(c, drag.sx, drag.sy, 3, 'rgba(255,246,220,0.9)');
  }
  if (p && cr) drawAim(p, cr, 1);
  drawGhost();
  drawBag();
  // slip of paper: throws against par, the stamp, the best so far
  const best = bests[hole.id];
  const slip = `THROWS ${strokes.length} · PAR ${par}`;
  const sw = textWidth(slip, 2) + 14 + (hole.stamps?.length ? 16 : 0) + (best ? textWidth(` BEST ${best.n}`, 2) + 4 : 0);
  R(c, 4, 4, sw, 18, PAL.paper);
  R(c, 4, 4, 2, 18, PAL.red);
  R(c, 4, 21, sw, 1, PAL.paperShade);
  text(c, slip, 11, 8, strokes.length > par ? PAL.redDark : PAL.line, 2);
  let hx = 11 + textWidth(slip, 2) + 6;
  if (hole.stamps?.length) {
    stampIcon(hx, 6.5, stamps.size >= hole.stamps.length);
    hx += 16;
  }
  if (best) text(c, `BEST ${best.n}`, hx + 2, 8, '#8a7a60', 2);
  if (strokes.length > 0 && !won && !empty) button('again', 'RETRY', VW - 58, 4, 54, 18, dead && Math.sin(time * 8) > 0);
  if (won && since > 0.8) drawCard(since - 0.8);
  if (empty && time - wonAt > 0.4) {
    const y = 250;
    R(c, 30, y, VW - 60, 76, PAL.paper);
    R(c, 30, y, VW - 60, 2, PAL.red);
    R(c, 30, y + 74, VW - 60, 2, PAL.red);
    text(c, 'THE BAG IS EMPTY', VW / 2, y + 12, PAL.red, 3, 'center');
    button('again', 'START AGAIN', VW / 2 - 70, y + 40, 140, 24, true);
  }
};
/** The result, on the picture: throws against par, the stamp, the best, and the two ways on. */
const drawCard = (t: number) => {
  const jar = mouths(hole)[0];
  const row = jar ? jar.y : 0;
  const y0 = row > 11 && row < 25 ? 400 : 236;
  const e = Math.min(1, t / 0.35);
  const y = y0 + (1 - e * (2 - e)) * 60;
  const x = 24;
  const w = VW - 48;
  c.globalAlpha = Math.min(1, t / 0.2);
  R(c, x + 3, y + 3, w, 136, 'rgba(20,16,28,0.45)');
  R(c, x, y, w, 136, PAL.paper);
  R(c, x, y, w, 3, PAL.red);
  R(c, x, y + 133, w, 3, PAL.red);
  text(c, 'DELIVERED', VW / 2, y + 12, PAL.red, 4, 'center');
  // one envelope per throw, counted out; throws past par are red
  const n = strokes.length;
  const shown = Math.min(n, Math.floor(t / 0.16) + 1);
  const cols = Math.min(n, 12);
  const ex = VW / 2 - (cols * 16) / 2;
  for (let i = 0; i < Math.min(shown, 12); i++) {
    R(c, ex + i * 16, y + 42, 13, 9, i >= par ? PAL.redDark : PAL.line);
    R(c, ex + i * 16 + 1, y + 43, 11, 7, i >= par ? '#f3c0b0' : '#fffaf0');
    R(c, ex + i * 16 + 5, y + 46, 3, 2, PAL.red);
  }
  text(c, `${n} THROW${n === 1 ? '' : 'S'} · ${scoreWord(n)}`, VW / 2, y + 58, PAL.line, 2, 'center');
  const got = hole.stamps?.length ? (stamps.size >= hole.stamps.length ? 'STAMP TAKEN' : 'STAMP MISSED') : '';
  const best = bests[hole.id];
  const bestLine = newBest ? 'NEW BEST' : best ? `BEST ${best.n}` : '';
  const line = [got, bestLine].filter((s) => s).join(' · ');
  if (hole.stamps?.length) stampIcon(VW / 2 - textWidth(line, 2) / 2 - 16, y + 75, stamps.size >= hole.stamps.length);
  text(c, line, VW / 2 + (hole.stamps?.length ? 4 : 0), y + 78, got === 'STAMP MISSED' ? '#8a7a60' : PAL.redDark, 2, 'center');
  c.globalAlpha = 1;
  if (t > 0.5) {
    button('again', 'AGAIN', x + 12, y + 100, 120, 24, false);
    button('next', 'NEXT DAY →', x + w - 152, y + 100, 140, 24, true);
  }
};

/* ---------- loop ---------- */

const tick = (dt: number) => {
  time += dt;
  if (flight) {
    // the trail holds 40 points a second: real time for the first second or so, then faster and faster
    // through open space, easing back to real time for the last stretch so the landing is watched
    const remain = flight.trail.length - flight.i;
    const rate = Math.min(1 + Math.max(0, flight.i / 40 - 1.2) * 3, 1 + Math.max(0, remain - 24) / 12);
    flight.i += 40 * dt * rate;
    if (flight.i >= flight.trail.length) {
      const f = flight;
      if (f.i > 55) skipTold++;
      flight = null;
      land(f);
    }
  }
  seen.x += (at.x - seen.x) * Math.min(1, dt * 7);
  seen.y += (at.y - seen.y) * Math.min(1, dt * 7);
  if (noteEl && !noteEl.hidden && time > noteUntil) noteEl.hidden = true;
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
    state: () => ({ hole: hole.id, par, best: hole.best, throws: strokes.length, lost, won, out: empty, dead, left, carrier: carriers()[carrier]?.id, stamps: stamps.size, flying: !!flight, arm: arm(), note: noteEl && !noteEl.hidden ? noteEl.textContent : '', at: { x: +at.x.toFixed(2), y: +at.y.toFixed(2), hang: at.hang }, btns: btns.map((k) => ({ ...k })) }),
    /** throw at an angle (degrees, 0 = right, 90 = up) and strength (0..1 of this place's arm) with a carrier, then let it land */
    throwAt: (deg: number, power: number, carrierId: string) => {
      const i = carriers().findIndex((k) => k.id === carrierId);
      if (i >= 0) carrier = i;
      const a = (deg * Math.PI) / 180;
      throwMail(Math.cos(a) * arm() * power, -Math.sin(a) * arm() * power);
      const f = flight;
      if (f) {
        flight = null;
        land(f);
      }
    },
    /** throw exactly a recorded stroke, and let it land */
    play: (s: Stroke) => {
      const i = carriers().findIndex((k) => k.id === s.c);
      if (i >= 0) carrier = i;
      throwMail(s.vx, s.vy);
      const f = flight;
      if (f) {
        flight = null;
        land(f);
      }
    },
    answer: () => solve(hole, 4),
  },
});
