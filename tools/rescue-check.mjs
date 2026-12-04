#!/usr/bin/env node
// The rescue game's fairness and referee check.
//   node tools/run-ts.mjs tools/rescue-check.mjs            (everything)
//   node tools/run-ts.mjs tools/rescue-check.mjs --replay <rounds.json>   (also replays rounds recorded from the page)
// 1. FAIR: for every map, every letter and EVERY set of open pigeonholes (31 of them), the throw the pigeon
//    makes must miss if nobody taps, and must offer at least 0.25 s of delivering tap time after the first
//    0.30 s, with at least 0.15 s of it unbroken. Everything that acts on the mail (gusts, brazier, tide,
//    moray, the grouper, shutters, magnets, the turning ring) is inside the flight, so it is covered here.
// 2. LADDER: inside a level the letters get tighter; from map to map a simulated player who watches the
//    gold path and reacts delivers less. The Star Ring is compared the way it is really played (the gold line
//    on letters 1 and 2 only, by eye from letter 3): there it must stay the hardest map, first day and practised.
// 3. REFEREE: rounds played step by step the way the page plays them (tap applied before the step with that
//    number) must score exactly what judge() scores from the tap steps alone, field by field.
// 4. HAZARDS: the first two letters of every map meet none of them; each one is seen before it acts (the
//    shutter and the moray are announced, the grouper is in the water from the throw and swallows nothing
//    before a player can react); each one really changes some flight under test, so section 1 covers it;
//    and how many delivering stretches are slivers (under 0.10 s) is counted per map.
// 5. TODAY: the day's ten letters come from a seed (the day; the map is the day's place on the ladder). For
//    a run of days: every letter x set of open holes passes test 1; the first five letters are never tighter
//    and the last five never more generous than the level's own (so a day runs easy to hard like the level);
//    days differ from the level and from each other; the referee replays a round from (day, taps) alone;
//    the record refuses what the rules could not have produced; the board's order is points, perfects, earlier
//    taps; SAMPLE rounds are played by scripted thumbs and accepted by the referee; the comment never changes
//    with the timing of a tap.
// 6. THE STAR RING: a summit that can be learned. A tap at the instant of the throw never delivers (counted over
//    every letter x set of open hatches, on the level and on the first days); a thumb that taps on a count instead
//    of looking gets nowhere; a thumb that taps blind lands clearly fewer than a first-day player; ONE rule (tap when
//    an open hatch stands on your line to the hub), tuned on the two taught letters only, still works on letters
//    3 to 10; the rail's grip really scoops (LUCKY) and never opens a shut hatch; the iris closes through the level.
import { readFileSync } from 'node:fs';
import { RULES, boardScore, dayOf, lastDayOf, pack, rank, replay, seedOf, shareText, squares, unpack, worldOfDay, START, DAY_MS } from '../src/game/rescueRecord.ts';
import { THUMBS, playSample } from '../src/game/rescueSamples.ts';
import { FAIR, FAIR_RUN, FISH, HOLES, LETTERS, ORDER, RACK, REACT, RING, SHUTTER_BEAT, SHUTTER_FROM, SHUTTER_WARN, STEP, WORLDS, dailyThrow, hatchAngle, ringHalf, ringRate, emptyScore, fishAt, flight, gustAt, isFair, judge, mailOf, morayAt, offerOf, shutterAt, step, tally, tap, throwFor, tideAt } from '../src/game/rescue.ts';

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
// OWNER'S RULE: the gold line is shown for letters 1 and 2 only. From letter 3 a player has no light to react
// to: he aims by eye at the middle of the roomiest stretch he has learned, and his timing is looser.
const byEye = (id, sdEye, rounds) => {
  const w = WORLDS[id];
  const r = rng(4321);
  const gauss = () => { let a = 0; for (let i = 0; i < 6; i++) a += r(); return (a - 3) / Math.sqrt(0.5); };
  let delivered = 0, flawless = 0, cleared = 0;
  for (let k = 0; k < rounds; k++) {
    let open = all.slice();
    const s = emptyScore();
    let combo = 0;
    for (let n = 0; n < LETTERS; n++) {
      const v = lookAt(w, n, open);
      let at;
      if (n < 2) at = Math.max(0, Math.round(Math.max(v.start + 0.16 / STEP, REACT) + (gauss() * 0.05) / STEP));
      else {
        let best = -1, len = 0, run = 0;
        for (let t = REACT; t <= v.ends.length; t++) {
          if (t < v.ends.length && v.ends[t].kind === 'in') run++;
          else { if (run > len) { len = run; best = t - run; } run = 0; }
        }
        at = best < 0 ? -1 : Math.max(0, Math.round(best + len / 2 + (gauss() * sdEye) / STEP));
      }
      const t = tally(s, combo, open, at < 0 ? v.none : (v.ends[at] ?? v.none));
      combo = t.combo; open = t.open;
    }
    delivered += s.delivered;
    if (s.delivered === LETTERS) flawless++;
    if (s.postmarks >= 1) cleared++;
  }
  return { delivered: delivered / rounds, flawless: flawless / rounds, cleared: cleared / rounds };
};
let prev = 99;
const eye = {};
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
  const e1 = byEye(id, 0.22, 400);
  const e2 = byEye(id, 0.12, 400);
  console.log(`         with the gold line on letters 1-2 only, aiming by eye from letter 3: a first-day player (+-0.22 s) ${e1.delivered.toFixed(1)} of 10; a practised one (+-0.12 s) ${e2.delivered.toFixed(1)} of 10, flawless ${(e2.flawless * 100).toFixed(0)}%`);
  if (id !== 'orbit' && late > early) fail(`${id}: the last five letters are more generous than the first five`);
  eye[id] = { first: e1, practised: e2 };
  if (id === 'orbit') {
    // the summit is judged as it is played: by eye from letter 3, against every map below it
    for (const below of ORDER) {
      if (below === 'orbit') continue;
      if (e1.delivered > eye[below].first.delivered - 0.05) fail(`orbit: by eye on the first day, not harder than ${below} (${e1.delivered.toFixed(2)} against ${eye[below].first.delivered.toFixed(2)})`);
      if (e2.delivered > eye[below].practised.delivered - 0.05) fail(`orbit: by eye with practice, not harder than ${below} (${e2.delivered.toFixed(2)} against ${eye[below].practised.delivered.toFixed(2)})`);
    }
  } else if (a.delivered > prev + 0.05) fail(`${id}: easier for a first-day player than the map before it (${a.delivered.toFixed(2)} > ${prev.toFixed(2)})`);
  prev = a.delivered;
}

console.log('3. REFEREE: played step by step like the page, then judged from tap steps alone');
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const playLikePage = (id, taps, seed = 0) => {
  const w = WORLDS[id];
  let open = all.slice();
  const s = emptyScore();
  let combo = 0;
  for (let n = 0; n < LETTERS; n++) {
    const m = mailOf(id, n, throwFor(w, n, open, seed).launch);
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

console.log('4. HAZARDS: none on the first two letters; each seen before it acts; each one exercised');
{
  const LONG = 900;
  // the first two letters are free of every hazard, at every step
  for (let n = 0; n < 2; n++) {
    for (let s = 0; s <= LONG; s++) {
      if (gustAt(n, s) !== 0) { fail(`earth letter ${n + 1}: a gust at step ${s}`); break; }
      if (shutterAt(n, s, all).at >= 0 || shutterAt(n, s, all).soon >= 0) { fail(`earth letter ${n + 1}: a shutter at step ${s}`); break; }
      if (tideAt(n, s) !== 1) { fail(`sea letter ${n + 1}: the tide turns at step ${s}`); break; }
      if (morayAt(n, s).at >= 0 || morayAt(n, s).soon >= 0) { fail(`sea letter ${n + 1}: the moray at step ${s}`); break; }
      if (fishAt(n, s)) { fail(`sea letter ${n + 1}: the grouper at step ${s}`); break; }
    }
  }
  // announced: a shutter is never shut without its full warning; it is open at the throw. The moray shows its eyes first, unless it was already out at the throw.
  const warn = Math.floor(SHUTTER_BEAT * SHUTTER_WARN) - 1;
  let shutterLetters = 0, morayLetters = 0, fishLetters = 0;
  for (let n = 0; n < LETTERS; n++) {
    for (let mask = 1; mask < 1 << HOLES; mask++) {
      const open = all.map((_, i) => !!(mask & (1 << i)));
      if (shutterAt(n, 0, open).at >= 0) fail(`earth letter ${n + 1}: a shutter is shut at the throw`);
      for (let s = 1; s <= LONG; s++) {
        const now = shutterAt(n, s, open);
        if (now.at < 0) continue;
        if (!open[now.at]) fail(`earth letter ${n + 1}: the shutter visits window ${now.at + 1}, which takes no mail`);
        if (shutterAt(n, s - 1, open).at === now.at) continue;
        for (let k = 1; k <= warn; k++) if (shutterAt(n, s - k, open).soon !== now.at || shutterAt(n, s - k, open).at >= 0) { fail(`earth letter ${n + 1} step ${s}: shutter ${now.at + 1} shuts with ${k - 1} steps of warning`); break; }
      }
    }
    if (shutterAt(n, SHUTTER_BEAT - 1, all).at >= 0) shutterLetters++;
    if (n < SHUTTER_FROM && shutterLetters) fail(`earth letter ${n + 1}: shutters before letter ${SHUTTER_FROM + 1}`);
    let moray = false;
    for (let s = 1; s <= LONG; s++) {
      const now = morayAt(n, s);
      if (now.at < 0) continue;
      moray = true;
      if (morayAt(n, s - 1).at === now.at) continue;
      for (let k = 1; k <= 40; k++) if (morayAt(n, s - k).soon !== now.at) { fail(`sea letter ${n + 1} step ${s}: the moray comes out of window ${now.at + 1} with ${k - 1} steps of warning`); break; }
    }
    if (moray) morayLetters++;
    // the grouper: in the water from the throw, inside the picture and clear of the tower, never jumping
    const f0 = fishAt(n, 0);
    if (f0) {
      fishLetters++;
      let was = f0;
      for (let s = 1; s <= LONG; s++) {
        const f = fishAt(n, s);
        if (!f) { fail(`sea letter ${n + 1}: the grouper vanishes at step ${s}`); break; }
        if (f.x - FISH.rx < 70 || f.x + FISH.rx > RACK.x - 8) { fail(`sea letter ${n + 1}: the grouper leaves its water at step ${s} (x ${f.x.toFixed(0)})`); break; }
        if (Math.hypot(f.x - was.x, f.y - was.y) > 1.2) { fail(`sea letter ${n + 1}: the grouper jumps at step ${s}`); break; }
        was = f;
      }
    }
  }
  // exercised: over every letter and every set of open holes, with the throw the pigeon really makes
  const hit = { earth: Array(LETTERS).fill(0), sea: Array(LETTERS).fill(0), eaten: Array(LETTERS).fill(0) };
  let early = 0;
  for (const id of ['earth', 'sea']) {
    const w = WORLDS[id];
    for (let n = 0; n < LETTERS; n++) {
      for (let mask = 1; mask < 1 << HOLES; mask++) {
        const open = all.map((_, i) => !!(mask & (1 << i)));
        const { launch, offer } = throwFor(w, n, open);
        for (let t = -1; t < offer.steps; t += t < 0 ? 1 : 3) {
          const m = mailOf(id, n, launch);
          let e = null;
          while (!e) {
            if (!m.tapped && m.s === t) tap(w, m);
            const before = m.bounces;
            e = step(w, n, m, open);
            if (m.bounces > before && m.knock < HOLES && open[m.knock]) {
              if (id === 'earth' && shutterAt(n, m.s, open).at === m.knock) hit.earth[n]++;
              if (id === 'sea' && morayAt(n, m.s).at === m.knock) hit.sea[n]++;
            }
          }
          if (e.kind === 'miss' && e.where === 'eaten') {
            hit.eaten[n]++;
            if (m.s < REACT) early++;
          }
        }
      }
    }
  }
  const from = (a) => a.findIndex((v) => v > 0) + 1;
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  console.log(`  earth  shutters on ${shutterLetters} letters (from letter ${SHUTTER_FROM + 1}), ${(warn * STEP).toFixed(2)} s of warning; flights knocked back by a shutter: ${sum(hit.earth)} (first on letter ${from(hit.earth)})`);
  console.log(`  sea    the grouper on ${fishLetters} letters; flights swallowed: ${sum(hit.eaten)} (first on letter ${from(hit.eaten)}; per letter ${hit.eaten.join(' ')}), ${early} of them before a player can react`);
  console.log(`         the moray on ${morayLetters} letters; flights it knocked back: ${sum(hit.sea)} (first on letter ${from(hit.sea)})`);
  if (!sum(hit.earth)) fail('earth: no flight under test ever meets a shut shutter');
  if (!sum(hit.eaten)) fail('sea: no flight under test is ever swallowed');
  if (!sum(hit.sea)) fail('sea: no flight under test ever meets the moray');
  if (from(hit.eaten) && from(hit.eaten) < 4) fail('sea: the grouper swallows mail before letter 4');
  if (early) fail(`sea: ${early} flights are swallowed inside the first ${sec(REACT)} s`);
  // slivers: with all holes open, delivering stretches of one hole shorter than 0.10 s, from the reaction time on
  for (const id of ORDER) {
    const w = WORLDS[id];
    let slivers = 0, stretches = 0;
    const per = [];
    for (let n = 0; n < LETTERS; n++) {
      const { launch, offer } = throwFor(w, n, all);
      let run = 0, was = -1, mine = 0;
      const close = () => { if (run > 0) { stretches++; if (run < 12) { slivers++; mine++; } } run = 0; };
      for (let t = REACT; t <= offer.steps; t++) {
        const e = t < offer.steps ? flight(w, n, launch, t, all).end : null;
        const h = e && e.kind === 'in' ? e.hole : -1;
        if (h !== was) close();
        if (h >= 0) run++;
        was = h;
      }
      close();
      per.push(mine);
    }
    console.log(`  ${id.padEnd(6)} slivers with all holes open: ${slivers} of ${stretches} delivering stretches are under 0.10 s (per letter ${per.join(' ')})`);
  }
}

console.log("5. TODAY: the day's ten letters from the seed; the record; the board; sample rounds; the comment");
{
  const FULL = 8, SHAPE = 40;
  // the calendar: day 0 starts at START, the ladder goes round, and a map's latest day is never in the future
  if (dayOf(START) !== 0 || dayOf(START + DAY_MS - 1) !== 0 || dayOf(START + DAY_MS) !== 1 || dayOf(START - 5) !== 0) fail('calendar: dayOf is off');
  for (let d = 0; d < 9; d++) if (worldOfDay(d) !== ORDER[d % ORDER.length]) fail(`calendar: day ${d} is not on the ladder`);
  for (const id of ORDER) { const d = lastDayOf(id, 9); if (d < 0 || d > 9 || worldOfDay(d) !== id) fail(`calendar: latest day of ${id}`); }
  if (lastDayOf('orbit', 1) !== -1) fail('calendar: the Orbit Line has a day before its turn');
  let cases = 0, swaps = 0, worst = 9999, differ = 0, slots = 0, repeat = 0, fell = 0;
  for (let day = 0; day < SHAPE; day++) {
    const id = worldOfDay(day), w = WORLDS[id], seed = seedOf(day);
    const fairs = [];
    for (let n = 0; n < LETTERS; n++) {
      const l = dailyThrow(w, n, seed), own = w.throws[n];
      const o = offerOf(w, n, l, all), base = offerOf(w, n, own, all);
      fairs.push(o.fair);
      slots++;
      if (l.vx !== own.vx || l.vy !== own.vy) differ++; else fell++;
      if (!isFair(o)) fail(`day ${day + 1} ${id} letter ${n + 1}: the day's throw is not fair with the tower open`);
      if (n < 5 ? o.fair < base.fair : o.fair > base.fair) fail(`day ${day + 1} ${id} letter ${n + 1}: ${n < 5 ? 'tighter' : 'more generous'} than the level's own (${sec(o.fair)} against ${sec(base.fair)} s)`);
      if (day >= ORDER.length) { const b = dailyThrow(w, n, seedOf(day - ORDER.length)); if (b.vx === l.vx && b.vy === l.vy) repeat++; }
    }
    const early = fairs.slice(0, 5).reduce((a, b) => a + b, 0), late = fairs.slice(5).reduce((a, b) => a + b, 0);
    if (id !== 'orbit' && late > early) fail(`day ${day + 1} ${id}: the last five letters are more generous than the first five`);
    if (dailyThrow(w, 3, 0) !== w.throws[3]) fail(`${id}: seed 0 is not the level as written`);
    if (day >= FULL) continue;
    for (let n = 0; n < LETTERS; n++) {
      for (let mask = 1; mask < 1 << HOLES; mask++) {
        const open = all.map((_, i) => !!(mask & (1 << i)));
        const { launch, offer } = throwFor(w, n, open, seed);
        cases++;
        if (launch !== dailyThrow(w, n, seed)) swaps++;
        if (offer.untapped.kind !== 'miss') fail(`day ${day + 1} ${id} letter ${n + 1} open ${mask}: goes in with no tap`);
        if (!isFair(offer)) fail(`day ${day + 1} ${id} letter ${n + 1} open ${mask}: only ${sec(offer.fair)} s of delivering taps (longest stretch ${sec(offer.run)} s)`);
        worst = Math.min(worst, offer.fair);
      }
    }
  }
  console.log(`  ${SHAPE} days: ${differ} of ${slots} letters differ from the level's own (${fell} fell back to it); ${repeat} letters repeat the same map's day before; every day runs easy to hard`);
  console.log(`  first ${FULL} days, every letter x set of open holes: ${cases} cases, tightest ${sec(worst)} s; the pigeon changed the day's throw in ${swaps}`);
  if (differ < slots * 0.6) fail('today: fewer than six letters in ten differ from the level as written');
  if (repeat > slots * 0.1) fail('today: days of the same map repeat each other');
  // the referee replays a day from (day, taps) alone, and agrees with a page that plays it step by step
  let rr = 0, rd = 0;
  for (let day = 0; day < FULL; day++) {
    const id = worldOfDay(day), r = rng(99 + day);
    for (let k = 0; k < 60; k++) {
      const taps = Array.from({ length: LETTERS }, () => (r() < 0.06 ? -1 : Math.floor(r() * 330)));
      const a = playLikePage(id, taps, seedOf(day));
      const b = judge({ world: id, taps, seed: seedOf(day) });
      const c = replay({ v: RULES, day, world: id, taps, says: '' });
      rr++;
      if (!same(a, b) || !same(a, c.score) || !c.legal) { rd++; if (rd < 4) fail(`day ${day + 1} ${id} taps ${taps.join(',')}: page, referee and record disagree`); }
      const back = unpack(JSON.parse(pack({ v: RULES, day, world: id, taps, says: 'x' })));
      if (!back || !same(replay(back).score, c.score)) fail(`day ${day + 1}: a packed round does not come back the same`);
      if (c.marks.length !== LETTERS || [...squares(c.marks)].length !== LETTERS) fail(`day ${day + 1}: not ten squares`);
    }
  }
  console.log(`  ${rr} random rounds on ${FULL} days: page, referee and record differ in ${rd}`);
  // what the record refuses
  const good = { v: RULES, day: 2, world: worldOfDay(2), taps: Array(LETTERS).fill(60), says: '' };
  const refuse = [['other rules', { ...good, v: RULES + 1 }], ['the wrong map for the day', { ...good, world: worldOfDay(3) }], ['nine taps', { ...good, taps: good.taps.slice(1) }], ['half a step', { ...good, taps: good.taps.map((t, i) => (i ? t : 60.5)) }], ['a day before the start', { ...good, day: -1 }]];
  if (!replay(good).legal) fail('record: a plain round is refused');
  for (const [what, r] of refuse) if (replay(r).legal) fail(`record: accepts ${what}`);
  console.log(`  the record refuses: ${refuse.map((x) => x[0]).join('; ')}`);
  // SAMPLE rounds: played by scripted thumbs, accepted by the referee; and the board's order
  let shown = 0, per = {};
  for (let day = 0; day < FULL; day++) {
    const id = worldOfDay(day);
    const rows = [];
    for (let k = 0; k < THUMBS.length; k++) {
      const s = playSample(day, k);
      if (!s) { fail(`day ${day + 1}: the sample thumb ${THUMBS[k].who} produced no round the referee accepts`); continue; }
      const again = replay(s.round);
      if (!again.legal || !same(again.score, s.t.score) || !same(judge({ world: id, taps: s.round.taps, seed: seedOf(day) }), s.t.score)) fail(`day ${day + 1}: sample ${s.who} is not what the referee scores`);
      rows.push(s);
      shown++;
      (per[id] ??= []).push(s.t.score.delivered);
    }
    rows.sort((a, b) => rank(a.t, b.t));
    for (let i = 1; i < rows.length; i++) {
      const a = rows[i - 1].t, b = rows[i].t;
      if (a.score.points < b.score.points || (a.score.points === b.score.points && a.score.perfect < b.score.perfect) || (a.score.points === b.score.points && a.score.perfect === b.score.perfect && a.tapSum > b.tapSum)) fail(`day ${day + 1}: the board is out of order at row ${i + 1}`);
      if (boardScore(a) < boardScore(b)) fail(`day ${day + 1}: the server's sort number disagrees with rank at row ${i + 1}`);
    }
  }
  console.log(`  ${shown} sample rounds played by ${THUMBS.length} scripted thumbs on ${FULL} days, all accepted by the referee; delivered of 10 on average: ${ORDER.map((id) => `${id} ${((per[id] ?? []).reduce((a, b) => a + b, 0) / Math.max(1, (per[id] ?? []).length)).toFixed(1)}`).join(', ')}`);
  // ties: more points first; equal points, more perfects first; equal both, the earlier taps first
  const T = (points, perfect, tapSum) => ({ legal: true, why: '', score: { ...emptyScore(), points, perfect }, marks: [], lost: [], tapSum });
  if (!(rank(T(900, 0, 500), T(800, 3, 100)) < 0 && rank(T(800, 2, 500), T(800, 1, 100)) < 0 && rank(T(800, 1, 100), T(800, 1, 500)) < 0 && rank(T(800, 1, 100), T(800, 1, 100)) === 0)) fail('board: ties are not broken by points, then perfects, then earlier taps');
  // the comment shows how the round went, never when the taps came: the same outcome with other tap steps gives the same text
  let moved = 0, texts = 0;
  for (let day = 0; day < 4; day++) {
    const s = playSample(day, 0);
    if (!s) continue;
    const text = shareText(s.round, 2, s.t);
    texts++;
    if (!text.includes(squares(s.t.marks)) || !text.includes(`#${day + 1}`) || !text.includes(`${s.t.score.points} points`) || !/\?$/.test(text)) fail(`day ${day + 1}: the comment lacks its squares, day, points or closing question`);
    for (let n = 0; n < LETTERS; n++) for (const d of [-2, -1, 1, 2]) {
      const taps = s.round.taps.slice();
      if (taps[n] < 2) continue;
      taps[n] += d;
      const other = replay({ ...s.round, taps });
      if (!same(other.score, s.t.score) || !same(other.marks, s.t.marks) || !same(other.lost, s.t.lost)) continue;
      moved++;
      if (shareText({ ...s.round, taps }, 2, other) !== text) fail(`day ${day + 1}: the comment changes when only a tap step changes`);
    }
    if (day === 0) console.log(text.split('\n').map((l) => '    | ' + l.trimEnd()).join('\n'));
  }
  console.log(`  ${texts} comments checked: each unchanged under ${moved} shifts of a tap step that leave the outcome the same`);
  if (!moved) fail('comment: no tap could be shifted under test');
}

console.log('6. THE STAR RING: the instant tap, the counting thumb, the blind thumb, one rule for ten letters, the grip, the iris');
{
  const w = WORLDS.orbit;
  const TAU = Math.PI * 2;
  const turn = (a) => { let d = a % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
  const masks = [];
  for (let mask = 1; mask < 1 << HOLES; mask++) masks.push(all.map((_, i) => !!(mask & (1 << i))));
  // (a) the instant tap: step 0, every letter x every set of open hatches, on the level and on the Star Ring's first days
  let instant = 0, cases = 0, quick = 0;
  const seeds = [0];
  for (let day = 0; day < 8; day++) if (worldOfDay(day) === 'orbit') seeds.push(seedOf(day));
  for (const seed of seeds) for (let n = 0; n < LETTERS; n++) for (const open of masks) {
    const { launch } = throwFor(w, n, open, seed);
    cases++;
    if (flight(w, n, launch, 0, open).end.kind === 'in') instant++;
    for (let t = 0; t < 12; t++) if (flight(w, n, launch, t, open).end.kind === 'in') { quick++; break; }
  }
  console.log(`  a tap at the instant of the throw delivers in ${instant} of ${cases} cases (the level and ${seeds.length - 1} of its days); some tap inside the first 0.10 s delivers in ${quick}`);
  if (instant) fail(`orbit: an instant tap is a free delivery in ${instant} cases`);
  // thumbs that play whole rounds on the level as written
  const play = (rounds, seed, choose) => {
    const r = rng(seed);
    const gauss = () => { let a = 0; for (let i = 0; i < 6; i++) a += r(); return (a - 3) / Math.sqrt(0.5); };
    let delivered = 0, cleared = 0, lucky = 0, refills = 0;
    const per = Array(LETTERS).fill(0);
    const lost = {};
    for (let k = 0; k < rounds; k++) {
      let open = all.slice();
      const s = emptyScore();
      let combo = 0;
      for (let n = 0; n < LETTERS; n++) {
        const v = lookAt(w, n, open);
        const at = choose(n, v, open, r, gauss);
        const e = at < 0 ? v.none : (v.ends[at] ?? v.none);
        if (e.kind === 'in') per[n]++; else lost[e.where] = (lost[e.where] ?? 0) + 1;
        const t = tally(s, combo, open, e);
        combo = t.combo; open = t.open;
      }
      delivered += s.delivered; lucky += s.lucky; refills += s.flushes;
      if (s.postmarks >= 1) cleared++;
    }
    return { delivered: delivered / rounds, cleared: cleared / rounds, lucky: lucky / rounds, refills: refills / rounds, per: per.map((x) => x / rounds), lost };
  };
  // (b) the counting thumb: the same tap step on every letter
  let fixed = 0, fixedAt = 0;
  for (let t = 0; t < 440; t += 2) { const p = play(1, 1, () => t); if (p.delivered > fixed) { fixed = p.delivered; fixedAt = t; } }
  console.log(`  the same tap step on all ten letters delivers at most ${fixed} of 10 (at ${sec(fixedAt)} s)`);
  if (fixed > 4) fail(`orbit: tapping at ${sec(fixedAt)} s on every letter delivers ${fixed}`);
  // (c) the blind thumb: a tap at any moment of the flight, against a first-day player by eye
  const blind = play(1500, 99, (n, v, open, r) => Math.floor(r() * v.ends.length));
  const first = byEye('orbit', 0.22, 1500), practised = byEye('orbit', 0.12, 1500);
  console.log(`  a blind tap at any moment: ${blind.delivered.toFixed(1)} of 10, a postmark in ${(blind.cleared * 100).toFixed(0)}% of rounds; by eye, first day: ${first.delivered.toFixed(1)} of 10, a postmark in ${(first.cleared * 100).toFixed(0)}%; practised: ${practised.delivered.toFixed(1)} of 10, flawless ${(practised.flawless * 100).toFixed(0)}%`);
  if (blind.delivered > first.delivered - 2) fail('orbit: a blind tap is within two letters of a first-day player');
  if (first.cleared < 0.9) fail(`orbit: only ${(first.cleared * 100).toFixed(0)}% of first-day rounds earn a postmark`);
  if (first.delivered < 5.2 || first.delivered > 6.2) fail(`orbit: a first-day player by eye delivers ${first.delivered.toFixed(2)} (wanted about 5.5 to 6)`);
  if (practised.delivered < 7 || practised.delivered > 7.9) fail(`orbit: a practised player by eye delivers ${practised.delivered.toFixed(2)} (wanted about 7.5)`);
  // (d) ONE RULE: tap as an open hatch comes onto your line to the hub. The lead L is tuned on letters 1 and 2 only
  // (the taught ones); what it delivers on letters 3 to 10 is what the lesson carries. Angle judged to +-0.15 rad, timing +-0.04 s.
  const lines = new Map();
  const lineOf = (n, v, open) => {
    const key = n + open.join('');
    let th = lines.get(key);
    if (!th) {
      th = [];
      const m = mailOf('orbit', n, throwFor(w, n, open).launch);
      for (let s = 0; s < v.ends.length - 80; s++) { th.push(Math.atan2(m.y - RING.y, m.x - RING.x)); if (step(w, n, m, open)) break; }
      lines.set(key, th);
    }
    return th;
  };
  const rule = (L, sdA, sdT) => (n, v, open, r, gauss) => {
    const th = lineOf(n, v, open);
    const target = -L + gauss() * sdA, late = Math.round((gauss() * sdT) / STEP);
    for (let s = REACT; s < th.length; s++) for (let i = 0; i < HOLES; i++) {
      if (!open[i]) continue;
      const a = turn(hatchAngle(n, s - 1, i) - th[s - 1] - target), b = turn(hatchAngle(n, s, i) - th[s] - target);
      if (a < 0 && b >= 0 && b - a < 1) return Math.max(0, s + late);
    }
    return -1;
  };
  let L = 0, taught = -1;
  for (let l = -0.3; l < 0.61; l += 0.05) { const p = play(300, 7, rule(l, 0.15, 0.04)); const v = (p.per[0] + p.per[1]) / 2; if (v > taught) { taught = v; L = l; } }
  const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  const rf = play(1500, 7, rule(L, 0.15, 0.04)), loose = play(1500, 7, rule(L, 0.3, 0.06));
  console.log(`  one rule (an open hatch ${L.toFixed(2)} rad short of your line; angle +-0.15 rad, timing +-0.04 s): letters 1-2 ${(mean(rf.per.slice(0, 2)) * 100).toFixed(0)}%, letters 3-10 ${(mean(rf.per.slice(2)) * 100).toFixed(0)}%, ${rf.delivered.toFixed(1)} of 10; judged loosely (+-0.30 rad, +-0.06 s): ${(mean(loose.per.slice(0, 2)) * 100).toFixed(0)}% and ${(mean(loose.per.slice(2)) * 100).toFixed(0)}%, ${loose.delivered.toFixed(1)} of 10, a postmark in ${(loose.cleared * 100).toFixed(0)}%`);
  if (mean(rf.per.slice(2)) < 0.8) fail(`orbit: the rule taught on letters 1-2 delivers only ${(mean(rf.per.slice(2)) * 100).toFixed(0)}% on letters 3-10`);
  // (e) the grip: over every flight of the level, how the letters that land on the rail between hatches end
  let scooped = 0, slid = 0, onShut = 0, wrong = 0, flights = 0;
  for (let n = 0; n < LETTERS; n++) for (const open of masks) {
    const { launch, offer } = throwFor(w, n, open);
    for (let t = 0; t < offer.steps; t += 2) {
      const m = mailOf('orbit', n, launch);
      let e = null, clung = 0;
      while (!e) {
        if (!m.tapped && m.s === t) tap(w, m);
        e = step(w, n, m, open);
        if (m.grip > 0) clung = Math.max(clung, m.grip);
      }
      flights++;
      if (clung > RING.grip + 1) wrong++; // the count that ends it is one past the grip
      if (e.kind === 'in') { if (!open[e.hole]) wrong++; if (e.lucky !== (clung > 0)) wrong++; if (e.lucky) scooped++; }
      else if (e.where === 'hull') slid++;
      else if (e.where === 'shut') onShut++;
    }
  }
  console.log(`  ${flights} flights: the rail's grip (${(RING.grip * STEP).toFixed(3)} s) scooped ${scooped} into an open hatch as LUCKY, let ${slid} go; ${onShut} met a shut hatch, and none of those went in; ${wrong} broke the rule`);
  if (!scooped || wrong) fail('orbit: the grip does not behave');
  if (RING.grip * STEP < 0.07 || RING.grip * STEP > 0.105) fail('orbit: the grip is outside 0.075 to 0.10 s');
  // (f) the iris and the ring
  const halves = Array.from({ length: LETTERS }, (_, n) => ringHalf(n));
  for (let n = 1; n < LETTERS; n++) if (halves[n] > halves[n - 1]) fail(`orbit: the iris opens again at letter ${n + 1}`);
  if (!(halves[0] > halves[4] && halves[4] > halves[8])) fail('orbit: the iris does not close in three stages');
  console.log(`  the iris, half the opening in radians, letters 1..10: ${halves.join(' ')}; the ring turns at ${ringRate(0).toFixed(2)} to ${ringRate(LETTERS - 1).toFixed(2)} rad/s, and a tapped letter is carried round at ${(RING.carry * 100).toFixed(0)}% of that`);
}

const ri = process.argv.indexOf('--replay');
if (ri > 0 && process.argv[ri + 1]) {
  const list = JSON.parse(readFileSync(process.argv[ri + 1], 'utf8'));
  let d = 0;
  for (const rec of list) {
    const b = judge({ world: rec.world, taps: rec.taps, seed: rec.seed ?? 0 });
    if (!same(rec.score, b)) { d++; fail(`recorded ${rec.world} taps ${rec.taps.join(',')}: page ${JSON.stringify(rec.score)} referee ${JSON.stringify(b)}`); }
  }
  console.log(`  ${list.length} rounds recorded from the page replayed, ${d} differences (every field compared)`);
}

console.log(bad ? `${bad} FAILURES` : 'all fair; ladder holds; referee agrees');
process.exit(bad ? 1 : 0);
