#!/usr/bin/env node
// Plays a room with the game's own physics (src/game/physics.ts) and proves
// it can be finished: where the courier can stand, which letterbox can be fed
// from where and how, in what order doors and bridges open, and whether the
// exit is reached.
//
//   node tools/roomcheck.mjs src/game/rooms/<name>.room [--svg]
//
// Room characters:
//   #  solid          =  platform (stand on it)     l  ladder
//   .  empty          ^  hazard                     u w e  cells with a flow (see header)
//   P  start          E  exit                       L  outgoing mail to collect
//   H  a relay horse waits here (rooms whose header lists the tool `horse`)
//   a b c  letterboxes
//   A B C  doors: solid until the letterbox of the same letter is fed
//   1 2 3  bridges: empty until letterbox a/b/c is fed, then a platform

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MOVE, RIDE, LETTER, KITE, LAUNCH, simulateThrow } from '../src/game/physics.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const file = process.argv[2];
if (!file) {
  console.error('usage: node tools/roomcheck.mjs <room file> [--svg]');
  process.exit(2);
}
const raw = readFileSync(resolve(file), 'utf8');
const [head, body] = raw.split('\n---\n');
const meta = {};
const flows = {};
for (const line of head.split('\n')) {
  const m = line.match(/^([^:]+):\s*(.*)$/);
  if (!m) continue;
  const key = m[1].trim();
  if (key.startsWith('flow ')) {
    const [fx, fy] = m[2].trim().split(/\s+/).map(Number);
    flows[key.slice(5).trim()] = { x: fx, y: fy };
  } else meta[key] = m[2].trim();
}
const rows = body.split('\n').filter((r) => r.length > 0);
const H = rows.length;
const W = rows[0].length;
for (const r of rows) if (r.length !== W) throw new Error(`ragged row: ${r.length} != ${W}`);
const at = (x, y) => (y < 0 || y >= H || x < 0 || x >= W ? (y >= H ? '#' : '.') : rows[y][x]);

const gravity = Number(meta.gravity ?? 30);
const tools = (meta.tools ?? '').split(/[,\s]+/).filter(Boolean);
const place = {
  gravity,
  flow: (x, y) => flows[at(Math.floor(x), Math.floor(y))] ?? { x: 0, y: 0 },
};

const boxes = {};
let start = null;
let exit = null;
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const c = rows[y][x];
    if (c >= 'a' && c <= 'd') boxes[c] = { x, y };
    if (c === 'P') start = { x, y };
    if (c === 'E') exit = { x, y };
  }
}
if (!start) throw new Error('room has no start (P)');

const fed = new Set();
const isDoor = (c) => c >= 'A' && c <= 'D';
const isBridge = (c) => c >= '1' && c <= '9';
const bridgeBox = (c) => String.fromCharCode(96 + Number(c));
const solid = (x, y) => {
  const c = at(x, y);
  if (c === '#') return true;
  if (isDoor(c)) return !fed.has(c.toLowerCase());
  return false;
};
const support = (x, y) => {
  const c = at(x, y);
  return solid(x, y) || c === '=' || (isBridge(c) && fed.has(bridgeBox(c)));
};
const hazard = (x, y) => at(x, y) === '^';
const standable = (x, y) =>
  x >= 0 && x < W && y >= 1 && y < H && !solid(x, y) && !solid(x, y - 1) && !hazard(x, y) && support(x, y + 1);
const ladder = (x, y) => at(x, y) === 'l';
const key = (x, y) => `${x},${y}`;

/** Where a jump or a fall started at (x, y) with horizontal speed vx can land. */
const arcLanding = (x, y, vx, jump, jumpSpeed = MOVE.jumpSpeed, tall = 1.5) => {
  const dt = 1 / 60;
  let px = x + 0.5;
  let py = y + 1; // feet
  let vy = jump ? -jumpSpeed : 0;
  for (let i = 0; i < 60 * 4; i++) {
    vy = Math.min(MOVE.maxFall, vy + gravity * dt);
    const nx = px + vx * dt;
    const ny = py + vy * dt;
    const cx = Math.floor(nx);
    if (cx < 0 || cx >= W) return null;
    if (solid(cx, Math.floor(ny - 0.6)) || solid(cx, Math.floor(ny - tall))) {
      if (vy < 0 && !solid(Math.floor(px), Math.floor(ny - tall))) {
        // bumped a wall while rising: keep rising straight
        py = ny;
        continue;
      }
      if (vy < 0) vy = 0; // bonk
      else if (!solid(Math.floor(px), Math.floor(ny - 0.01)) ) { py = ny; continue; }
    }
    if (hazard(cx, Math.floor(ny - 0.01))) return null;
    if (vy > 0) {
      const footCellBefore = Math.floor(py - 0.0001);
      const footCellAfter = Math.floor(ny - 0.0001);
      if (footCellAfter > footCellBefore || (footCellAfter === footCellBefore && false)) {
        // crossed into a new row: is it a floor?
        if (support(cx, footCellAfter) && standable(cx, footCellAfter - 1)) {
          return { x: cx, y: footCellAfter - 1 };
        }
        if (solid(cx, footCellAfter)) return null;
      }
    }
    px = nx;
    py = ny;
    if (py > H + 2) return null;
  }
  return null;
};

const reachable = () => {
  const seen = new Map(); // key -> {x, y, kind}
  const queue = [];
  const add = (x, y, kind) => {
    const k = key(x, y);
    if (seen.has(k)) return;
    seen.set(k, { x, y, kind });
    queue.push({ x, y, kind });
  };
  add(start.x, start.y, 'stand');
  const riding = new Map();
  const rq = [];
  const ride = (x, y) => {
    const k = key(x, y);
    if (riding.has(k)) return;
    riding.set(k, { x, y, kind: 'ride' });
    rq.push({ x, y });
  };
  const horseFits = (x, y) => standable(x, y) && !solid(x, y - 2);
  const drain = () => {
    while (rq.length) {
      const { x, y } = rq.shift();
      add(x, y, 'stand'); // dismount anywhere
      for (const dx of [-1, 1]) {
        if (horseFits(x + dx, y)) ride(x + dx, y);
        else if (horseFits(x + dx, y - 1) && !solid(x, y - 3)) ride(x + dx, y - 1);
        else if (!solid(x + dx, y) && !solid(x + dx, y - 1)) {
          const land = arcLanding(x, y, dx * 4, false, 0, 2.4) ?? arcLanding(x, y, dx * RIDE.run, false, 0, 2.4);
          if (land && horseFits(land.x, land.y)) ride(land.x, land.y);
        }
      }
      for (const vx of [-RIDE.run, -11, -7, -3, 0, 3, 7, 11, RIDE.run]) {
        const land = arcLanding(x, y, vx, true, RIDE.jumpSpeed, 2.4);
        if (land && horseFits(land.x, land.y)) ride(land.x, land.y);
      }
    }
  };
  while (queue.length || rq.length) {
    if (!queue.length) { drain(); continue; }
    const n = queue.shift();
    const { x, y } = n;
    if (tools.includes('horse') && n.kind === 'stand' && (at(x, y) === 'H' || riding.has(key(x, y)))) ride(x, y);
    for (const dx of [-1, 1]) {
      if (standable(x + dx, y)) add(x + dx, y, 'stand');
      else if (standable(x + dx, y - 1) && !solid(x, y - 2)) add(x + dx, y - 1, 'stand'); // step up
      else if (!solid(x + dx, y) && !solid(x + dx, y - 1)) {
        const land = arcLanding(x, y, dx * 3, false) ?? arcLanding(x, y, dx * MOVE.run, false);
        if (land) add(land.x, land.y, 'stand');
      }
      if (ladder(x + dx, y)) add(x + dx, y, 'ladder');
    }
    if (ladder(x, y) || n.kind === 'ladder') {
      if (ladder(x, y - 1)) add(x, y - 1, 'ladder');
      if (ladder(x, y + 1)) add(x, y + 1, 'ladder');
      if (!ladder(x, y - 1) && !solid(x, y - 1) && !solid(x, y - 2)) {
        for (const dx of [-1, 1]) if (standable(x + dx, y - 1)) add(x + dx, y - 1, 'stand');
      }
    }
    if (ladder(x, y - 1)) add(x, y - 1, 'ladder');
    if (n.kind === 'stand') {
      for (const vx of [-MOVE.run, -4.5, -2, 0, 2, 4.5, MOVE.run]) {
        const land = arcLanding(x, y, vx, true);
        if (land) add(land.x, land.y, 'stand');
      }
    }
  }
  drain();
  seen.riding = riding;
  return seen;
};

const runway = (x, y, dir, cells = 3) => {
  // flat ground behind the thrower, to build up speed
  for (let i = 1; i <= cells; i++) if (!standable(x - dir * i, y)) return false;
  return true;
};

const POWERS = [0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0];
const ANGLES = Math.round((87.5 - 5) / 2.5) + 1;

const tryBox = (letter, nodes, riding) => {
  const box = boxes[letter];
  const isTarget = (cx, cy) => cx === box.x && cy === box.y;
  const mailSolid = (cx, cy) => solid(cx, cy) || at(cx, cy) === '=' || (isBridge(at(cx, cy)) && fed.has(bridgeBox(at(cx, cy))));
  const carriers = [LETTER, ...(tools.includes('kite') ? [KITE] : [])];
  const launchers = [['arm', LAUNCH.arm], ...(tools.includes('spear') ? [['spear', LAUNCH.spear]] : [])];
  let best = null;
  const wins = [];
  const rank = { stand: 0, run: 1, gallop: 2 };
  for (const n of nodes) {
    if (n.kind !== 'stand') continue;
    const dir = box.x >= n.x ? 1 : -1;
    for (const mode of ['stand', 'run', 'gallop']) {
      if (mode === 'run' && !runway(n.x, n.y, dir)) continue;
      // the horse keeps its speed through a jump, so a short flat stretch is enough
      if (mode === 'gallop' && !(riding.has(key(n.x, n.y)) && runway(n.x, n.y, dir, 3))) continue;
      const carry = mode === 'run' ? MOVE.run : mode === 'gallop' ? RIDE.run : 0;
      const hand = mode === 'gallop' ? RIDE.hand : 0.3;
      for (const carrier of carriers) {
        for (const [lname, speed] of launchers) {
          for (const power of POWERS) {
            for (let deg = 5; deg <= 87.5; deg += 2.5) {
              const a = (deg * Math.PI) / 180;
              const v = {
                x: dir * (Math.cos(a) * speed * power + carry),
                y: -Math.sin(a) * speed * power,
              };
              const res = simulateThrow({ x: n.x + 0.5, y: n.y + 1 - 1 - hand + 0.0 }, v, place, carrier, mailSolid, isTarget, { cols: W, rows: H });
              if (res.hit !== 'target') continue;
              const cand = { from: n, mode, carrier: carrier.name, launcher: lname, deg, power, path: res.path,
                score: rank[mode] * 10 + (carrier.name === 'letter' ? 0 : 3) + (lname === 'arm' ? 0 : 1) };
              wins.push({ x: n.x, y: n.y, mode, carrier: carrier.name, launcher: lname, deg, power, score: cand.score });
              if (!best || cand.score < best.score || (cand.score === best.score && power > best.power)) best = cand;
            }
          }
        }
      }
    }
  }
  if (best) {
    // difficulty: how forgiving is the easiest technique that works?
    const same = wins.filter((w) => w.score === best.score);
    const spots = new Map();
    for (const w of same) {
      const k = `${w.x},${w.y}`;
      (spots.get(k) ?? spots.set(k, []).get(k)).push(w.deg);
    }
    let most = 0;
    for (const hits of spots.values()) most = Math.max(most, hits.length);
    best.window = {
      spots: spots.size,
      tried: nodes.filter((n) => n.kind === 'stand').length,
      // share of all angle x power combinations that go in, at the kindest cell
      share: most / (ANGLES * POWERS.length),
    };
  }
  return best;
};

// play
const steps = [];
let nodes = reachable();
let progressed = true;
while (progressed) {
  progressed = false;
  for (const letter of Object.keys(boxes).sort()) {
    if (fed.has(letter)) continue;
    const sol = tryBox(letter, [...nodes.values()], nodes.riding);
    if (sol) {
      fed.add(letter);
      steps.push({ letter, ...sol });
      nodes = reachable();
      progressed = true;
    }
  }
}
const exitReached = exit ? nodes.has(key(exit.x, exit.y)) : null;
const unfed = Object.keys(boxes).filter((l) => !fed.has(l));

console.log(`${meta.name ?? basename(file)}  —  ${W} x ${H} cells (${(W / 40).toFixed(1)} x ${(H / 22).toFixed(1)} screens)`);
if (meta.teaches) console.log(`teaches: ${meta.teaches}`);
for (const s of steps) {
  const how = `${s.mode === 'gallop' ? 'throw from the saddle at full gallop' : s.mode === 'run' ? 'run-up throw' : 'standing throw'}, ${s.carrier}${s.launcher !== 'arm' ? ` with ${s.launcher}` : ''}, ${s.deg}°`;
  const w = s.window;
  const pct = (w.share * 100).toFixed(1);
  const grade = w.share < 0.03 ? 'hard' : w.share < 0.09 ? 'medium' : 'easy';
  s.grade = grade;
  console.log(`  letterbox ${s.letter}: fed from (${s.from.x},${s.from.y}) — ${how}, power ${Math.round(s.power * 100)}%`);
  console.log(`      difficulty: works from ${w.spots} of ${w.tried} standing cells; at the kindest cell ${pct}% of angle×power throws go in  → ${grade}`);
}
console.log(`  standable cells reached: ${[...nodes.values()].filter((n) => n.kind === 'stand').length}`);
const problems = [];
for (const l of unfed) problems.push(`letterbox ${l} cannot be fed`);
if (exit && !exitReached) problems.push('exit is not reachable');
console.log(problems.length ? `PROBLEMS:\n${problems.map((p) => ` - ${p}`).join('\n')}` : 'OK: every letterbox can be fed and the exit is reached.');

if (process.argv.includes('--svg')) {
  const U = 16;
  const name = basename(file).replace(/\.room$/, '');
  const dir = join(ROOT, 'docs/design/rooms');
  mkdirSync(dir, { recursive: true });
  const cell = (x, y, fill, extra = '') => `<rect x="${x * U}" y="${y * U}" width="${U}" height="${U}" fill="${fill}" ${extra}/>`;
  const base = [];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const c = rows[y][x];
      if (c === '#') base.push(cell(x, y, '#3a3f47'));
      else if (c === '=') base.push(`<rect x="${x * U}" y="${y * U}" width="${U}" height="5" fill="#8a6a3c"/>`);
      else if (c === 'l') base.push(`<rect x="${x * U + 3}" y="${y * U}" width="2" height="${U}" fill="#b08a52"/><rect x="${x * U + 11}" y="${y * U}" width="2" height="${U}" fill="#b08a52"/><rect x="${x * U + 3}" y="${y * U + 7}" width="10" height="2" fill="#b08a52"/>`);
      else if (c === '^') base.push(cell(x, y, '#2f9fb0'));
      else if (c === 'u' || c === 'w' || c === 'e') base.push(cell(x, y, '#ffffff', 'fill-opacity="0.07"'));
      else if (isDoor(c)) base.push(cell(x, y, '#c8371b'));
      else if (isBridge(c)) base.push(`<rect x="${x * U}" y="${y * U}" width="${U}" height="5" fill="#c8371b"/>`);
      else if (c >= 'a' && c <= 'd') base.push(`<rect x="${x * U + 2}" y="${y * U + 2}" width="${U - 4}" height="${U - 4}" rx="2" fill="#ffd45e"/><text x="${x * U + 8}" y="${y * U + 12}" font-size="10" text-anchor="middle" font-family="monospace" fill="#14161a">${c}</text>`);
      else if (c === 'P') base.push(`<rect x="${x * U + 4}" y="${y * U - 8}" width="8" height="24" rx="3" fill="#9aa6b8"/>`);
      else if (c === 'E') base.push(`<text x="${x * U + 8}" y="${y * U + 13}" font-size="13" text-anchor="middle" font-family="monospace" fill="#7fe08f">E</text>`);
      else if (c === 'H') base.push(`<rect x="${x * U - 6}" y="${y * U - 4}" width="26" height="12" rx="3" fill="#8a5a34"/><rect x="${x * U + 16}" y="${y * U - 12}" width="7" height="12" rx="2" fill="#8a5a34"/>`);
      else if (c === 'L') base.push(`<rect x="${x * U + 4}" y="${y * U + 6}" width="8" height="6" fill="#f2f0e8"/>`);
    }
  }
  const frame = (inner, h) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W * U} ${h}" width="${W * U}" height="${h}"><rect width="${W * U}" height="${h}" fill="#1a1d22"/>${inner}</svg>`;
  writeFileSync(join(dir, `${name}.blockout.svg`), frame(base.join(''), H * U));
  const over = [];
  for (const n of nodes.values()) {
    over.push(n.kind === 'stand'
      ? `<rect x="${n.x * U + 2}" y="${n.y * U + U - 3}" width="${U - 4}" height="3" fill="#7fe08f"/>`
      : `<rect x="${n.x * U + 6}" y="${n.y * U + 2}" width="4" height="${U - 4}" fill="#7fe08f"/>`);
  }
  const colors = ['#ffd45e', '#ff8a5c', '#9ad0ff', '#d59aff'];
  steps.forEach((s, i) => {
    const pts = s.path.map((p) => `${(p.x * U).toFixed(1)},${(p.y * U).toFixed(1)}`).join(' ');
    over.push(`<polyline points="${pts}" fill="none" stroke="${colors[i % colors.length]}" stroke-width="2" stroke-dasharray="5 4"/>`);
    over.push(`<circle cx="${(s.from.x + 0.5) * U}" cy="${(s.from.y - (s.mode === 'gallop' ? 2.1 : 0.3)) * U}" r="4" fill="${colors[i % colors.length]}"/>`);
  });
  const legendY = H * U + 18;
  const legend = steps.map((s, i) => `<text x="${10 + i * 330}" y="${legendY}" font-size="12" font-family="monospace" fill="${colors[i % colors.length]}">${s.letter}: ${s.mode === 'gallop' ? 'from the saddle' : s.mode === 'run' ? 'run-up throw' : 'standing throw'} · ${s.carrier} · ${s.deg}° · ${s.grade}</text>`).join('');
  writeFileSync(join(dir, `${name}.check.svg`), frame(base.join('') + over.join('') + legend, H * U + 30));
  console.log(`wrote docs/design/rooms/${name}.blockout.svg and ${name}.check.svg`);
}
process.exit(problems.length ? 1 : 0);
