#!/usr/bin/env node
// The rescue game's fairness and referee check.
//   node tools/run-ts.mjs tools/rescue-check.mjs            (everything)
//   node tools/run-ts.mjs tools/rescue-check.mjs --replay <rounds.json>   (also replays rounds recorded from the page)
// 1. FAIR: for every map, every letter and EVERY set of open pigeonholes (31 of them), the throw the pigeon
//    makes must miss if nobody taps, and must offer at least 0.25 s of delivering tap time after the first
//    0.30 s, with at least 0.15 s of it unbroken. Everything that acts on the mail (gusts, brazier, tide,
//    moray, magnets, the turning ring) is inside the flight, so it is covered here.
// 2. LADDER: inside a level the letters get tighter; from map to map a simulated player who watches the
//    gold path and reacts delivers less.
// 3. REFEREE: rounds played step by step the way the page plays them (tap applied before the step with that
//    number) must score exactly what judge() scores from the tap steps alone, field by field.
import { readFileSync } from 'node:fs';
import { FAIR, FAIR_RUN, HOLES, LETTERS, ORDER, REACT, STEP, WORLDS, emptyScore, flight, isFair, judge, mailOf, step, tally, tap, throwFor } from '../src/game/rescue.ts';

let bad = 0;
const fail = (msg) => { bad++; console.log('  FAIL ' + msg); };
const all = Array.from({ length: HOLES }, () => true);
const sec = (steps) => (steps * STEP).toFixed(2);

console.log(`1. FAIR: every map x letter x set of open holes; needs >= ${sec(FAIR)} s of delivering taps after ${sec(REACT)} s, >= ${sec(FAIR_RUN)} s unbroken`);
const openFair = {};
for (const id of ORDER) {
  const w = WORLDS[id];
  let cases = 0, worst = 9999, worstRun = 9999, swaps = 0, where = '';
  openFair[id] = [];
  for (let n = 0; n < LETTERS; n++) {
    for (let mask = 1; mask < 1 << HOLES; mask++) {
      const open = all.map((_, i) => !!(mask & (1 << i)));
      const { launch, offer } = throwFor(w, n, open);
      cases++;
      if (launch !== w.throws[n]) swaps++;
      const tag = `${id} letter ${n + 1} open ${open.map((o) => (o ? 1 : 0)).join('')}`;
      if (offer.untapped.kind !== 'miss') fail(`${tag}: goes in with no tap`);
      if (!isFair(offer)) fail(`${tag}: only ${sec(offer.fair)} s of delivering taps (longest stretch ${sec(offer.run)} s)`);
      if (offer.fair < worst) { worst = offer.fair; where = tag; }
      worstRun = Math.min(worstRun, offer.run);
      if (mask === (1 << HOLES) - 1) openFair[id].push(offer);
    }
  }
  console.log(`  ${id.padEnd(6)} ${cases} cases; tightest ${sec(worst)} s (${where}); shortest unbroken stretch ${sec(worstRun)} s; pigeon changed its throw in ${swaps} cases`);
}

console.log('2. LADDER');
// A player who watches the gold path: he taps a reaction time after a delivering stretch begins, with a timing
// error, and takes the first stretch he sees after 0.30 s. Short stretches beat him; long ones do not.
const rng = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const seen = new Map();
const lookAt = (w, n, open) => {
  const key = w.id + n + open.join('');
  let v = seen.get(key);
  if (!v) {
    const { launch, offer } = throwFor(w, n, open);
    const ends = [];
    for (let t = 0; t < offer.steps + 80; t++) ends.push(flight(w, n, launch, t, open).end);
    let start = -1;
    // the first stretch that is still delivering once a reaction time has passed since the throw
    for (let t = 0; t < offer.steps; t++) {
      if (ends[t].kind !== 'in' || (t > 0 && ends[t - 1].kind === 'in')) continue;
      let end = t;
      while (end < offer.steps && ends[end].kind === 'in') end++;
      if (end > REACT) { start = t; break; }
    }
    v = { ends, start, none: offer.untapped };
    seen.set(key, v);
  }
  return v;
};
const watcher = (id, react, sd, rounds) => {
  const w = WORLDS[id];
  const r = rng(12345);
  const gauss = () => { let a = 0; for (let i = 0; i < 6; i++) a += r(); return (a - 3) / Math.sqrt(0.5); };
  let delivered = 0, flawless = 0, perfect = 0, cleared = 0;
  for (let k = 0; k < rounds; k++) {
    let open = all.slice();
    const s = emptyScore();
    let combo = 0;
    for (let n = 0; n < LETTERS; n++) {
      const v = lookAt(w, n, open);
      const at = Math.max(0, Math.round(Math.max(v.start + react / STEP, REACT) + (gauss() * sd) / STEP));
      const t = tally(s, combo, open, v.start < 0 ? v.none : (v.ends[at] ?? v.none));
      combo = t.combo; open = t.open;
    }
    delivered += s.delivered; perfect += s.perfect;
    if (s.delivered === LETTERS) flawless++;
    if (s.postmarks >= 1) cleared++;
  }
  return { delivered: delivered / rounds, flawless: flawless / rounds, perfect: perfect / rounds, cleared: cleared / rounds };
};
let prev = 99;
for (const id of ORDER) {
  const fairs = openFair[id].map((o) => o.fair);
  const early = fairs.slice(0, 5).reduce((a, b) => a + b, 0) / 5;
  const late = fairs.slice(5).reduce((a, b) => a + b, 0) / 5;
  const share = openFair[id].map((o) => o.fair / Math.max(1, o.steps - REACT));
  const shareAll = share.reduce((a, b) => a + b, 0) / share.length;
  const a = watcher(id, 0.2, 0.06, 400);
  const b = watcher(id, 0.12, 0.04, 400);
  console.log(`  ${id.padEnd(6)} delivering time with all holes open, letter 1..10 (s): ${fairs.map(sec).join(' ')}`);
  console.log(`         first five ${sec(early)} s, last five ${sec(late)} s; share of the flight that delivers ${(shareAll * 100).toFixed(0)}%`);
  console.log(`         a first-day player (reacts in 0.20 s, +-0.06): ${a.delivered.toFixed(1)} of 10, one postmark or more ${(a.cleared * 100).toFixed(0)}%, flawless ${(a.flawless * 100).toFixed(0)}%; a practised one (0.12 s, +-0.04): ${b.delivered.toFixed(1)} of 10, flawless ${(b.flawless * 100).toFixed(0)}%, perfects ${b.perfect.toFixed(1)}`);
  if (id !== 'orbit' && late > early) fail(`${id}: the last five letters are more generous than the first five`);
  if (a.delivered > prev + 0.05) fail(`${id}: easier for a first-day player than the map before it (${a.delivered.toFixed(2)} > ${prev.toFixed(2)})`);
  prev = a.delivered;
}

console.log('3. REFEREE: played step by step like the page, then judged from tap steps alone');
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const playLikePage = (id, taps) => {
  const w = WORLDS[id];
  let open = all.slice();
  const s = emptyScore();
  let combo = 0;
  for (let n = 0; n < LETTERS; n++) {
    const m = mailOf(id, n, throwFor(w, n, open).launch);
    let e = null;
    while (!e) {
      if (!m.tapped && m.s === taps[n]) tap(w, m); // the finger lands between two steps
      e = step(w, n, m, open);
    }
    const t = tally(s, combo, open, e);
    combo = t.combo; open = t.open;
  }
  return s;
};
let rounds = 0, differ = 0;
for (const id of ORDER) {
  const r = rng(777 + id.length);
  for (let k = 0; k < 400; k++) {
    const taps = Array.from({ length: LETTERS }, () => (r() < 0.06 ? -1 : Math.floor(r() * 330)));
    const a = playLikePage(id, taps);
    const b = judge({ world: id, taps });
    rounds++;
    if (!same(a, b)) { differ++; if (differ < 4) fail(`${id} taps ${taps.join(',')}: page ${JSON.stringify(a)} referee ${JSON.stringify(b)}`); }
  }
}
console.log(`  ${rounds} random rounds, ${differ} differences`);

const ri = process.argv.indexOf('--replay');
if (ri > 0 && process.argv[ri + 1]) {
  const list = JSON.parse(readFileSync(process.argv[ri + 1], 'utf8'));
  let d = 0;
  for (const rec of list) {
    const b = judge({ world: rec.world, taps: rec.taps });
    if (!same(rec.score, b)) { d++; fail(`recorded ${rec.world} taps ${rec.taps.join(',')}: page ${JSON.stringify(rec.score)} referee ${JSON.stringify(b)}`); }
  }
  console.log(`  ${list.length} rounds recorded from the page replayed, ${d} differences (every field compared)`);
}

console.log(bad ? `${bad} FAILURES` : 'all fair; ladder holds; referee agrees');
process.exit(bad ? 1 : 0);
