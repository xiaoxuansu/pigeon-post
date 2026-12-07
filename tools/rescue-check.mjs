#!/usr/bin/env node
// The rescue game's fairness and referee check.
//   node tools/run-ts.mjs tools/rescue-check.mjs            (everything)
//   node tools/run-ts.mjs tools/rescue-check.mjs --replay <rounds.json>   (also replays rounds recorded from the page)
// 1. FAIR: for every map, every letter and EVERY set of open pigeonholes (31 of them), the throw the pigeon
//    makes must miss if nobody taps, and must offer at least 0.25 s of delivering tap time after the first
//    0.30 s, with at least 0.15 s of it unbroken. Everything that acts on the mail (gusts, brazier, tide,
//    moray, the grouper, shutters, magnets, the turning ring) is inside the flight, so it is covered here.
// 2. LADDER: inside a level the letters get tighter, and the sixth letter of the level is a breather: roomier than
//    the letters beside it, never the hardest. THE BREATHER FOLLOWS THE REOPENING (slotOf in the rules): whichever
//    letter of a round is thrown right after a full tower reopens is flown as that roomy letter, and every thumb
//    below plays whole rounds that way. A map with a LESSON (lessonOf: the Lagoon, Atlantis, Steam City, Beat City) flies its two taught
//    throws once more as letters 3 and 4, with no hazard yet. Every BUILT map is measured; the rungs are held
//    between the maps of the rotation (ORDER); a trial map (Atlantis, Steam City, Beat City) is judged by eye. From map to map
//    FIVE kinds of simulated thumb, playing the level as written and the map's first three days, each deliver less: one that reacts (0.20 s after a delivering stretch begins,
//    +-0.06 s), three that aim by eye at the roomiest stretch from letter 3 (timing noise 0.06, 0.10 and 0.15 s;
//    the gold line is theirs on letters 1 and 2 only), and one that taps at any moment a letter is on screen.
//    Chang'an stays welcoming: a first-day player by eye (+-0.22 s) lands about 7 of 10.
//    RARITY, measured with the same thumbs: PERFECT on about one letter in five at most for a practised thumb,
//    LUCKY under 0.5 a round on every map for every thumb, the gold seal for well under one first-day round in
//    ten and within reach of a practised one.
// 3. REFEREE: rounds played step by step the way the page plays them (tap applied before the step with that
//    number) must score exactly what judge() scores from the tap steps alone, field by field.
// 4. HAZARDS: the first two letters of every map meet none of them; each one is seen before it acts (the
//    shutter and the moray are announced, the grouper is in the water from the throw and swallows nothing
//    before a player can react); each one really changes some flight under test, so section 1 covers it;
//    and how many delivering stretches are slivers (under 0.10 s) is counted per map.
// 5. TODAY: the day's ten letters come from a seed (the day; the map is the day's place on the ladder). For
//    a run of days: every letter x set of open holes passes test 1; the two taught letters (under the gold line)
//    are the map's own lesson every day; the first five letters are never tighter
//    (nor the breather, letter 6) and the others never more generous than the level's own (so a day runs easy to
//    hard like the level);
//    days differ from the level and from each other; the referee replays a round from (day, taps) alone;
//    the record refuses what the rules could not have produced; the board's order is points, perfects, earlier
//    taps; SAMPLE rounds are played by scripted thumbs and accepted by the referee; the comment never changes
//    with the timing of a tap.
// 6. THE STAR RING: a summit that can be learned. A tap at the instant of the throw never delivers (counted over
//    every letter x set of open hatches, on the level and on the first days); a thumb that taps on a count instead
//    of looking gets nowhere; a thumb that taps blind lands clearly fewer than a first-day player; ONE rule (tap when
//    an open hatch stands on your line to the hub), tuned on the two taught letters only, still works on letters
//    3 to 10; the rail's grip (a hair's breadth) really scoops (LUCKY) and never opens a shut hatch; the iris closes through the level.
// 7. ATLANTIS, the first map on FREE TARGETS (five mouths anywhere, each a function of letter and step): a tap in the
//    first tenth of a second never delivers; the first window opens after the reaction time and within 2 s on every
//    letter and day (on the taught letters nothing delivers before it, and it is roomy); nothing goes into a fed
//    scallop and a bottle still carried touches nothing; the lead a drop needs grows straight after the lesson, is
//    not one number (no single lead lands more than three quarters of the late letters) and stays under one spacing
//    of the file; THE RIP (a band of fast water that carries a falling bottle) never runs in the lesson or on the
//    breather, lies under the jellyfish's road, runs both ways in a level and sets the file's pace; by eye the map
//    sits in the middle half of the band between the Moon and Chang'an, and the thumb that fires at the first chance
//    stays under Chang'an's; the same tap step on every letter delivers 3 of 10 at most; a blind thumb is
//    well under a first-day one. Section 5 also flies it under the seeds of the first days (a trial map is practised
//    with the letters of whatever day it is).
// 8. STEAM CITY, the second map on free targets, where the tap acts on the place and not on the mail (THE SHUTTER: the
//    machine never stops; one tap springs every lid that still takes mail for one blink): a tap in the first tenth of
//    a second never delivers; untapped, no lid ever opens and the letter falls past every box onto the cobbles; a
//    letter goes in only by crossing a hopper while the lids are up, and never into a full box (nothing touches one);
//    the taught letters offer roomy windows, after the reaction time, and letters 3 and 4 are 1 and 2 again; the blink
//    is quick with four or five boxes to spring and slow with three or fewer, never under what fairness asks; a snap
//    made too early (the lids drop before the mouth) really loses on every letter; THE SNAP IS A CHOICE (on most
//    letters the letter passes two or more boxes it could be caught by); it is no lead (the letter goes in within
//    one blink of the tap); THE THUMB THAT FIRES AT THE FIRST CHANCE DOES NOT BEAT CHANG'AN'S; the level cannot be
//    counted off; a blind thumb is well under a first-day one.
// 9. BEAT CITY, the third map on free targets, where a throw is a SCRIPT and not a speed (FLIP ON THE BEAT): the
//    sleeve bounces on 2 to 5 bumpers, one every half beat, comes down on a skateboard and is on the middle of one
//    pad of it on every half beat (closed form: nothing is summed up); a day never changes the tempo, only the script;
//    a flip that finds no sleeve on a board is spent and never delivers; a sleeve goes in only when FLIPPED over the pad
//    of that instrument (dead centre at the middle of the pad), into one that still takes mail and that the mixer has
//    not cut; untapped it always goes down the drain; THE MIXER CUT comes only after the lesson and never on the
//    breather, takes the first open instrument down the board and never the last, blinks before it is dark, and
//    really turns sleeves away; the tightest case of the level and of eight days keeps a margin over the fairness rule;
//    THE FLIP IS A CHOICE (every letter reaches two instruments or more with all open) and the days differ from the
//    level; the thumb that flips at the first chance does not beat Chang'an's, and the thumb that takes the first lit
//    pad does worse than the one that picks the roomiest; the level cannot be counted off; a blind thumb is well under
//    a first-day one; a round lasts about 32 s played and 40 s untouched at most.
import { readFileSync } from 'node:fs';
import { RULES, boardScore, dayOf, lastDayOf, pack, rank, replay, seedOf, shareText, squares, unpack, worldOfDay, START, DAY_MS } from '../src/game/rescueRecord.ts';
import { THUMBS, playSample } from '../src/game/rescueSamples.ts';
import { flyAs } from '../src/game/rescueCommunity.ts';
import { ROTATION, TURN, lessonOf, BEAT_STEPS, BUMPERS, CUT, DRAIN, INSTRUMENTS, PADS, PAD_STEPS, PIPE, cutOf, fanAt, flipOf, flipThrow, mixAt, onBoard, padStep, scriptOf, sleeveAt, BOX_GAPE, MACHINE_PHASE, SNAP, blinkOf, lidsUp, BREATHER, BUILT, FILE, FILE_GAPE, FILE_SWIM, FILE_Y, RIP, RIP_RUN, LESSON, scallopAt, slotOf, FAIR, FAIR_RUN, FISH, TAUGHT, GOLD_PERFECTS, HOLES, LETTERS, ORDER, RACK, REACT, RING, SHUTTER_BEAT, SHUTTER_FROM, SHUTTER_WARN, STEP, WORLDS, dailyThrow, hatchAngle, ringHalf, ringRate, emptyScore, endsOf, fishAt, flight, gustAt, isFair, judge, mailOf, morayAt, offerOf, shutterAt, step, tally, tap, throwFor, tideAt } from '../src/game/rescue.ts';
// the calendar the ladder was measured on: the old ladder of four going round. The thumbs' seeds stay on it, so the rungs
// do not move when the calendar does (the real days of every map are tested in section 5).
const oldWorld = (d) => ORDER[d % ORDER.length];

let bad = 0;
const fail = (msg) => { bad++; console.log('  FAIL ' + msg); };
const all = Array.from({ length: HOLES }, () => true);
const sec = (steps) => (steps * STEP).toFixed(2);
// One throw flown as the page flies it, once untapped and once for every `every`-th tap step: `visit(t, mail, end, px, py,
// clung)` is told how each flight ended (t = -1: no tap; px, py: where the mail was before its last step; clung: the
// longest it held the Star Ring's rail). The untapped letter is flown ONCE and each tapped flight starts from a copy of
// it at its tap step: a step depends on nothing but the letter, the mail and the open set, so this is the same flight.
const eachFlight = (w, n, launch, open, steps, every, visit) => {
  const u = mailOf(w.id, n, launch);
  let end = null, held = 0, ux = u.x, uy = u.y;
  for (let t = 0; t < steps; t++) {
    if (t % every === 0) {
      const m = { ...u };
      tap(w, m);
      let e = null, px = m.x, py = m.y, clung = held;
      while (!e) {
        px = m.x; py = m.y;
        e = step(w, n, m, open);
        if (m.grip > 0) clung = Math.max(clung, m.grip);
      }
      visit(t, m, e, px, py, clung);
    }
    ux = u.x; uy = u.y;
    end = step(w, n, u, open);
    if (u.grip > 0) held = Math.max(held, u.grip);
  }
  visit(-1, u, end, ux, uy, held);
};

console.log(`1. FAIR: every map x letter x set of open holes; needs >= ${sec(FAIR)} s of delivering taps after ${sec(REACT)} s, >= ${sec(FAIR_RUN)} s unbroken`);
const openFair = {};
for (const id of BUILT) {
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
const lookAt = (w, n, open, seed = 0) => {
  const key = w.id + n + open.join('') + '/' + seed;
  let v = seen.get(key);
  if (!v) {
    const { launch, offer } = throwFor(w, n, open, seed);
    // every tap step at once (endsOf flies the untapped letter once); a tap after the letter has ended never happens
    const ends = endsOf(w, n, launch, open).ends.concat(Array(80).fill(offer.untapped));
    let start = -1;
    // the first stretch that is still delivering once a reaction time has passed since the throw
    for (let t = 0; t < offer.steps; t++) {
      if (ends[t].kind !== 'in' || (t > 0 && ends[t - 1].kind === 'in')) continue;
      let end = t;
      while (end < offer.steps && ends[end].kind === 'in') end++;
      if (end > REACT) { start = t; break; }
    }
    // the roomiest stretch from the reaction time on: where a player who has learned the letter aims
    let best = -1, len = 0, run = 0;
    for (let t = REACT; t <= ends.length; t++) {
      if (t < ends.length && ends[t].kind === 'in') run++;
      else { if (run > len) { len = run; best = t - run; } run = 0; }
    }
    v = { ends, start, none: offer.untapped, best, len, steps: offer.steps, last: offer.last };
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
    let combo = 0, fresh = false;
    for (let i = 0; i < LETTERS; i++) {
      const n = slotOf(i, fresh);
      const v = lookAt(w, n, open);
      const at = Math.max(0, Math.round(Math.max(v.start + react / STEP, REACT) + (gauss() * sd) / STEP));
      const t = tally(s, combo, open, v.start < 0 ? v.none : (v.ends[at] ?? v.none));
      combo = t.combo; open = t.open; fresh = t.flushed;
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
    let combo = 0, fresh = false;
    for (let i = 0; i < LETTERS; i++) {
      const n = slotOf(i, fresh);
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
      combo = t.combo; open = t.open; fresh = t.flushed;
    }
    delivered += s.delivered;
    if (s.delivered === LETTERS) flawless++;
    if (s.postmarks >= 1) cleared++;
  }
  return { delivered: delivered / rounds, flawless: flawless / rounds, cleared: cleared / rounds };
};
// THE FIVE THUMBS of the ladder. Each plays whole rounds of the level as written AND of the map's first three days
// (what is really played is always a day); the tower fills and reopens as it would.
const LADDER_DAYS = 3;
const seedsOf = (id) => { const out = [0]; for (let d = 0; out.length <= LADDER_DAYS; d++) if (!ORDER.includes(id) || oldWorld(d) === id) out.push(seedOf(d)); return out; };
const TAIL = 60; // a letter nothing can save is hurried off the screen in about half a second
const aim = (sd) => (n, v, g) => {
  if (n < 2) return v.start < 0 ? -1 : Math.max(0, Math.round(Math.max(v.start + 0.16 / STEP, REACT) + (g() * 0.05) / STEP));
  return v.best < 0 ? -1 : Math.max(0, Math.round(v.best + v.len / 2 + (g() * sd) / STEP));
};
const THUMBS5 = [
  ['reacts (0.20 s, +-0.06)', (n, v, g) => (v.start < 0 ? -1 : Math.max(0, Math.round(Math.max(v.start + 0.2 / STEP, REACT) + (g() * 0.06) / STEP)))],
  ['by eye +-0.06 s', aim(0.06)],
  ['by eye +-0.10 s', aim(0.1)],
  ['by eye +-0.15 s', aim(0.15)],
  ['any moment', (n, v, g, r) => Math.floor(r() * Math.min(v.steps, Math.max(0, v.last) + TAIL))],
];
const FIRST_DAY = ['by eye +-0.22 s', aim(0.22)];
const thumbRounds = (id, choose, each, rseed) => {
  const w = WORLDS[id];
  const r = rng(rseed);
  const seeds = seedsOf(id);
  const rounds = each * seeds.length;
  const g = () => { let a = 0; for (let i = 0; i < 6; i++) a += r(); return (a - 3) / Math.sqrt(0.5); };
  let delivered = 0, perfect = 0, lucky = 0, gold = 0, flawless = 0;
  // per letter OF THE LEVEL: how often it was thrown, and how often it then went in (the breather is only thrown after a reopening)
  const per = Array(LETTERS).fill(0), thrown = Array(LETTERS).fill(0);
  for (const seed of seeds) for (let k = 0; k < each; k++) {
    let open = all.slice();
    const s = emptyScore();
    let combo = 0, fresh = false;
    for (let i = 0; i < LETTERS; i++) {
      const n = slotOf(i, fresh);
      const v = lookAt(w, n, open, seed);
      const at = choose(n, v, g, r);
      const e = at < 0 ? v.none : (v.ends[at] ?? v.none);
      thrown[n]++;
      if (e.kind === 'in') per[n]++;
      const t = tally(s, combo, open, e);
      combo = t.combo; open = t.open; fresh = t.flushed;
    }
    delivered += s.delivered; perfect += s.perfect; lucky += s.lucky;
    if (s.gold) gold++;
    if (s.delivered === LETTERS) flawless++;
  }
  return { delivered: delivered / rounds, perfect: perfect / rounds, lucky: lucky / rounds, gold: gold / rounds, flawless: flawless / rounds, per: per.map((x, i) => x / Math.max(1, thrown[i])), thrown: thrown.map((x) => x / rounds) };
};
const eye = {};
const ladder = {};
const ROUNDS5 = 300; // for each of the level and its three days
for (const id of BUILT) {
  const fairs = openFair[id].map((o) => o.fair);
  const runs = openFair[id].map((o) => o.run);
  const early = fairs.slice(0, 5).reduce((a, b) => a + b, 0) / 5;
  const late = fairs.slice(5).reduce((a, b) => a + b, 0) / 5;
  const share = openFair[id].map((o) => o.fair / Math.max(1, o.steps - REACT));
  const shareAll = share.reduce((a, b) => a + b, 0) / share.length;
  const a = watcher(id, 0.2, 0.06, 400);
  const b = watcher(id, 0.12, 0.04, 400);
  console.log(`  ${id.padEnd(6)} delivering time with all holes open, letter 1..10 (s): ${fairs.map(sec).join(' ')}`);
  console.log(`         roomiest unbroken stretch, letter 1..10 (s): ${runs.map(sec).join(' ')}`);
  console.log(`         first five ${sec(early)} s, last five ${sec(late)} s; share of the flight that delivers ${(shareAll * 100).toFixed(0)}%`);
  console.log(`         a first-day player (reacts in 0.20 s, +-0.06): ${a.delivered.toFixed(1)} of 10, one postmark or more ${(a.cleared * 100).toFixed(0)}%, flawless ${(a.flawless * 100).toFixed(0)}%; a practised one (0.12 s, +-0.04): ${b.delivered.toFixed(1)} of 10, flawless ${(b.flawless * 100).toFixed(0)}%, perfects ${b.perfect.toFixed(1)}`);
  const e1 = byEye(id, 0.22, 400);
  const e2 = byEye(id, 0.12, 400);
  console.log(`         with the gold line on letters 1-2 only, aiming by eye from letter 3: a first-day player (+-0.22 s) ${e1.delivered.toFixed(1)} of 10; a practised one (+-0.12 s) ${e2.delivered.toFixed(1)} of 10, flawless ${(e2.flawless * 100).toFixed(0)}%`);
  if (id !== 'orbit' && late > early) fail(`${id}: the last five letters are more generous than the first five`);
  eye[id] = { first: e1, practised: e2 };
  // THE BREATHER: with the tower just reopened, letter 6 is roomier than the letters on either side of it
  const B = BREATHER;
  if (runs[B] < runs[B - 1] || runs[B] < runs[B + 1]) fail(`${id}: letter ${B + 1}, the breather, is tighter than a neighbour (roomiest stretch ${sec(runs[B])} s against ${sec(runs[B - 1])} and ${sec(runs[B + 1])} s)`);
  ladder[id] = THUMBS5.map(([, choose], k) => thumbRounds(id, choose, ROUNDS5, 4321 + k * 77));
  ladder[id].first = thumbRounds(id, FIRST_DAY[1], ROUNDS5, 999);
}
console.log(`  THE LADDER OF PLACES: letters delivered of 10 by five kinds of thumb (${ROUNDS5} rounds each on the level as written and on each of the map's first ${LADDER_DAYS} days); each must fall from map to map`);
THUMBS5.forEach(([name], k) => {
  console.log(`    ${name.padEnd(24)} ${BUILT.map((id) => `${id} ${ladder[id][k].delivered.toFixed(2)}`).join('   ')}`);
  for (let i = 1; i < ORDER.length; i++) {
    const up = ladder[ORDER[i - 1]][k].delivered, here = ladder[ORDER[i]][k].delivered;
    if (here > up - 0.05) fail(`ladder: for the thumb that ${name}, ${ORDER[i]} (${here.toFixed(2)}) is not harder than ${ORDER[i - 1]} (${up.toFixed(2)})`);
  }
});
console.log(`    ${FIRST_DAY[0].padEnd(24)} ${BUILT.map((id) => `${id} ${ladder[id].first.delivered.toFixed(2)}`).join('   ')}   (a first-day player by eye)`);
for (let i = 1; i < ORDER.length; i++) if (ladder[ORDER[i]].first.delivered > ladder[ORDER[i - 1]].first.delivered - 0.05) fail(`ladder: for a first-day player by eye, ${ORDER[i]} is not harder than ${ORDER[i - 1]}`);
{
  const f = ladder.earth.first.delivered;
  // measured over the level and its first days (a day's gentle letters are never tighter than the level's, so days run a little above the level's own 7.35)
  if (f < 6.6 || f > 7.9) fail(`earth: a first-day player by eye delivers ${f.toFixed(2)} (Chang'an is to stay welcoming: about 7, never 8)`);
  if (ladder.moon.first.delivered > f - 1) fail('moon: space is not clearly harder than Chang\'an for a first-day player');
}
{
  // ATLANTIS HAS NO DAY OF ITS OWN YET (practice only), and its windows are stripes that come round again: the thumb that
  // reacts to the first stretch cannot be held to a rung there. Like the Star Ring it is JUDGED BY EYE: the three thumbs
  // that aim by eye and the first-day one must place it between Chang'an and the Moon.
  // STEAM CITY is a trial map too: judged by eye in the same way, and its reacting thumb is held to Chang'an's in section 8.
  // BEAT CITY is a trial map too; its reacting thumb is held to Chang'an's in section 9.
  for (const id of BUILT) {
    if (ORDER.includes(id)) continue;
    for (const [name, a, lo, hi] of [['by eye +-0.10 s', ladder[id][2], ladder.moon[2], ladder.earth[2]], ['by eye +-0.15 s', ladder[id][3], ladder.moon[3], ladder.earth[3]], ['a first-day player by eye', ladder[id].first, ladder.moon.first, ladder.earth.first]]) {
      if (a.delivered > hi.delivered - 0.05 || a.delivered < lo.delivered + 0.05) fail(`ladder: for the thumb that is ${name}, ${id} (${a.delivered.toFixed(2)}) is not between the Moon (${lo.delivered.toFixed(2)}) and Chang'an (${hi.delivered.toFixed(2)})`);
    }
    console.log(`    (${id} is not in the rotation yet: judged by eye, between Chang'an and the Moon for the thumbs that aim by eye at +-0.10 s, +-0.15 s and +-0.22 s)`);
  }
}
console.log('  THE BREATHER: how often each letter is delivered by the thumb that aims by eye at +-0.10 s (percent), letter 1..10');
for (const id of BUILT) {
  const per = ladder[id][2].per;
  const rest = per.slice(2).reduce((a, b) => a + b, 0) / (LETTERS - 2);
  const least = Math.min(...per);
  console.log(`    ${id.padEnd(6)} ${per.map((x) => (x * 100).toFixed(0)).join(' ')}   letter ${BREATHER + 1}: ${(per[BREATHER] * 100).toFixed(0)}%, letters 3-10 on average ${(rest * 100).toFixed(0)}%`);
  if (per[BREATHER] <= least + 1e-9) fail(`${id}: letter ${BREATHER + 1}, the breather, is the hardest letter of the level`);
  if (per[BREATHER] < rest + 0.03) fail(`${id}: letter ${BREATHER + 1} is no breather (${(per[BREATHER] * 100).toFixed(0)}% against ${(rest * 100).toFixed(0)}% for letters 3-10)`);
}
console.log(`  RARITY: PERFECT, LUCKY and the gold seal (all ten in and ${GOLD_PERFECTS} of them PERFECT), per round, same thumbs`);
for (const id of BUILT) {
  const L = ladder[id];
  const pr = L[1]; // the practised thumb: by eye at +-0.06 s
  const share = pr.perfect / Math.max(0.01, pr.delivered);
  const luck = Math.max(...L.map((x) => x.lucky), L.first.lucky);
  const firstGold = Math.max(L[0].gold, L[3].gold, L[4].gold, L.first.gold);
  console.log(`    ${id.padEnd(6)} practised (+-0.06 s): PERFECT ${pr.perfect.toFixed(2)} a round (${(share * 100).toFixed(0)}% of letters in), gold seal ${(pr.gold * 100).toFixed(1)}% of rounds, flawless ${(pr.flawless * 100).toFixed(0)}%; first-day thumbs: gold seal at most ${(firstGold * 100).toFixed(1)}%; LUCKY at most ${luck.toFixed(2)} a round over all six thumbs (${L.map((x) => x.lucky.toFixed(2)).join(' ')} ${L.first.lucky.toFixed(2)})`);
  if (share > 0.23) fail(`${id}: PERFECT on ${(share * 100).toFixed(0)}% of a practised thumb's letters (at most about one in five)`);
  if (luck >= 0.5) fail(`${id}: LUCKY ${luck.toFixed(2)} a round (under 0.5)`);
  if (firstGold >= 0.05) fail(`${id}: the gold seal in ${(firstGold * 100).toFixed(1)}% of first-day rounds (well under 10%)`);
  if (pr.gold < 0.01) fail(`${id}: the gold seal is out of a practised player's reach (${(pr.gold * 100).toFixed(1)}% of rounds)`);
  if (pr.gold > 0.15) fail(`${id}: the gold seal in ${(pr.gold * 100).toFixed(0)}% of a practised player's rounds: not rare`);
}

console.log('3. REFEREE: played step by step like the page, then judged from tap steps alone');
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const playLikePage = (id, taps, seed = 0) => {
  const w = WORLDS[id];
  let open = all.slice();
  const s = emptyScore();
  let combo = 0, fresh = false;
  for (let i = 0; i < LETTERS; i++) {
    const n = slotOf(i, fresh); // the letter of the level this letter of the round is flown as
    const m = mailOf(id, n, throwFor(w, n, open, seed).launch);
    let e = null;
    while (!e) {
      if (!m.tapped && m.s === taps[i]) tap(w, m); // the finger lands between two steps
      e = step(w, n, m, open);
    }
    const t = tally(s, combo, open, e);
    combo = t.combo; open = t.open; fresh = t.flushed;
  }
  return s;
};
let rounds = 0, differ = 0;
for (const id of BUILT) {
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
  // the letters of a map's lesson (two where it has no repeat, four where it has) are free of every hazard, at every step
  for (let n = 0; n < LESSON; n++) {
    for (let s = 0; s <= LONG; s++) {
      if (n < lessonOf('earth') && gustAt(n, s) !== 0) { fail(`earth letter ${n + 1}: a gust at step ${s}`); break; }
      if (n < lessonOf('earth') && (shutterAt(n, s, all).at >= 0 || shutterAt(n, s, all).soon >= 0)) { fail(`earth letter ${n + 1}: a shutter at step ${s}`); break; }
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
  if (from(hit.eaten) && from(hit.eaten) <= LESSON) fail('sea: the grouper swallows mail inside the lesson (letters 1 to 4)');
  if (early) fail(`sea: ${early} flights are swallowed inside the first ${sec(REACT)} s`);
  // slivers: with all holes open, delivering stretches of one hole shorter than 0.10 s, from the reaction time on
  for (const id of BUILT) {
    const w = WORLDS[id];
    let slivers = 0, stretches = 0;
    const per = [];
    for (let n = 0; n < LETTERS; n++) {
      const { offer } = throwFor(w, n, all);
      const ends = lookAt(w, n, all).ends;
      let run = 0, was = -1, mine = 0;
      const close = () => { if (run > 0) { stretches++; if (run < 12) { slivers++; mine++; } } run = 0; };
      for (let t = REACT; t <= offer.steps; t++) {
        const e = t < offer.steps ? ends[t] : null;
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
  // every set of open holes is tried on each day up to here: the old days and two whole rounds of the six-map rotation
  const MASK_DAYS = TURN + 2 * ROTATION.length;
  // the calendar: day 0 starts at START, the ladder goes round, and a map's latest day is never in the future
  if (dayOf(START) !== 0 || dayOf(START + DAY_MS - 1) !== 0 || dayOf(START + DAY_MS) !== 1 || dayOf(START - 5) !== 0) fail('calendar: dayOf is off');
  for (let d = 0; d < TURN; d++) if (worldOfDay(d) !== ORDER[d % ORDER.length]) fail(`calendar: day ${d} is not on the old ladder`);
  if (worldOfDay(TURN) !== 'earth') fail('calendar: the six-map rotation does not start on Chang\'an');
  for (let d = TURN; d < TURN + 3 * ROTATION.length; d++) if (worldOfDay(d) !== ROTATION[(d - TURN + 1) % ROTATION.length]) fail(`calendar: day ${d} is not on the rotation`);
  for (const id of ROTATION) { const d = lastDayOf(id, TURN + ROTATION.length); if (d < TURN || worldOfDay(d) !== id) fail(`calendar: latest day of ${id} in the rotation`); }
  if (ROTATION.includes('sea')) fail('calendar: the Lagoon is a bonus map, not a day');
  for (const id of ORDER) { const d = lastDayOf(id, 9); if (d < 0 || d > 9 || worldOfDay(d) !== id) fail(`calendar: latest day of ${id}`); }
  if (lastDayOf('orbit', 1) !== -1) fail('calendar: the Orbit Line has a day before its turn');
  let cases = 0, swaps = 0, worst = 9999, differ = 0, slots = 0, repeat = 0, fell = 0, free = 0;
  for (let day = 0; day < SHAPE; day++) {
    const id = worldOfDay(day), w = WORLDS[id], seed = seedOf(day);
    const fairs = [];
    for (let n = 0; n < LETTERS; n++) {
      const l = dailyThrow(w, n, seed), own = w.throws[n];
      const o = offerOf(w, n, l, all), base = offerOf(w, n, own, all);
      fairs.push(o.fair);
      slots++;
      if (n >= lessonOf(id)) free++;
      if (l.vx !== own.vx || l.vy !== own.vy) differ++; else fell++;
      if (n < lessonOf(id) && l !== own) fail(`day ${day + 1} ${id} letter ${n + 1}: a letter of the lesson is not the map's own`);
      // what is PLAYED is judged: where the day's own throw is not fair for the open set, the pigeon takes another (Steam City's quick blink with all five open)
      if (!isFair(o) && !isFair(throwFor(w, n, all, seed).offer)) fail(`day ${day + 1} ${id} letter ${n + 1}: the day's throw is not fair with the tower open`);
      const gentle = n < 5 || n === BREATHER; // the first five and the breather are never tighter than the level's own; the others never more generous
      if (gentle ? o.fair < base.fair : o.fair > base.fair) fail(`day ${day + 1} ${id} letter ${n + 1}: ${gentle ? 'tighter' : 'more generous'} than the level's own (${sec(o.fair)} against ${sec(base.fair)} s)`);
      if (gentle ? o.run < base.run : o.run > base.run) fail(`day ${day + 1} ${id} letter ${n + 1}: its roomiest stretch is ${gentle ? 'shorter' : 'longer'} than the level's own (${sec(o.run)} against ${sec(base.run)} s)`);
      const before = lastDayOf(id, day - 1); if (before >= 0 && n >= lessonOf(id)) { const b = dailyThrow(w, n, seedOf(before)); if (b.vx === l.vx && b.vy === l.vy) repeat++; }
    }
    const early = fairs.slice(0, 5).reduce((a, b) => a + b, 0), late = fairs.slice(5).reduce((a, b) => a + b, 0);
    if (id !== 'orbit' && late > early) fail(`day ${day + 1} ${id}: the last five letters are more generous than the first five`);
    if (dailyThrow(w, 3, 0) !== w.throws[3]) fail(`${id}: seed 0 is not the level as written`);
    if (day >= MASK_DAYS) continue;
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
  console.log(`  ${SHAPE} days: ${differ} of ${slots} letters differ from the level's own (${fell} are the level's: the letters of the map's lesson always, ${slots - free} of them; the rest fell back to it); ${repeat} of the others repeat the same map's day before; every day runs easy to hard`);
  console.log(`  first ${MASK_DAYS} days, every letter x set of open holes: ${cases} cases, tightest ${sec(worst)} s; the pigeon changed the day's throw in ${swaps}`);
  if (differ < free * 0.68) fail(`today: too few letters differ from the level as written (${differ} of the ${free} outside the lessons; at least about seven in ten must)`);
  if (repeat > free * 0.12) fail('today: days of the same map repeat each other');
  // A TRIAL MAP (built, but with no day of its own yet) is practised with the letters of whatever day it is: the same
  // tests for it under the seeds of the first days, and its referee (flyAs: the map and seed handed in) agrees with the page
  for (const id of BUILT) {
    if (ORDER.includes(id)) continue;
    const w = WORLDS[id];
    let tc = 0, tworst = 9999, tswaps = 0, tdiffer = 0, tfree = 0, tr = 0, td = 0;
    for (let day = 0; day < FULL; day++) {
      const seed = seedOf(day);
      const fairs = [];
      for (let n = 0; n < LETTERS; n++) {
        const l = dailyThrow(w, n, seed), own = w.throws[n];
        const o = offerOf(w, n, l, all), base = offerOf(w, n, own, all);
        fairs.push(o.fair);
        if (n >= lessonOf(id)) { tfree++; if (l.vx !== own.vx || l.vy !== own.vy) tdiffer++; }
        if (n < lessonOf(id) && l !== own) fail(`trial ${id}, seed of day ${day + 1}, letter ${n + 1}: a letter of the lesson is not the map's own`);
        const gentle = n < 5 || n === BREATHER;
        if (gentle ? o.fair < base.fair || o.run < base.run : o.fair > base.fair || o.run > base.run) fail(`trial ${id}, seed of day ${day + 1}, letter ${n + 1}: ${gentle ? 'tighter' : 'more generous'} than the level's own`);
        for (let mask = 1; mask < 1 << HOLES; mask++) {
          const open = all.map((_, i) => !!(mask & (1 << i)));
          const { launch, offer } = throwFor(w, n, open, seed);
          tc++;
          if (launch !== l) tswaps++;
          if (offer.untapped.kind !== 'miss') fail(`trial ${id}, seed of day ${day + 1}, letter ${n + 1} open ${mask}: goes in with no tap`);
          if (!isFair(offer)) fail(`trial ${id}, seed of day ${day + 1}, letter ${n + 1} open ${mask}: only ${sec(offer.fair)} s of delivering taps (longest stretch ${sec(offer.run)} s)`);
          tworst = Math.min(tworst, offer.fair);
        }
      }
      if (fairs.slice(5).reduce((a, b) => a + b, 0) > fairs.slice(0, 5).reduce((a, b) => a + b, 0)) fail(`trial ${id}, seed of day ${day + 1}: the last five letters are more generous than the first five`);
      const r = rng(1234 + day);
      for (let k = 0; k < 40; k++) {
        const taps = Array.from({ length: LETTERS }, () => (r() < 0.06 ? -1 : Math.floor(r() * 400)));
        const a = playLikePage(id, taps, seed), b = judge({ world: id, taps, seed }), c2 = flyAs({ v: RULES, day, world: id, taps, says: '' }, id, seed);
        tr++;
        if (!same(a, b) || !same(a, c2.score) || !c2.legal) { td++; if (td < 4) fail(`trial ${id}, seed of day ${day + 1}, taps ${taps.join(',')}: page, referee and hand-in referee disagree`); }
      }
      if (replay({ v: RULES, day, world: id, taps: Array(LETTERS).fill(60), says: '' }).legal) fail(`trial ${id}: the day's record accepts a round on a map that is not the day's`);
    }
    console.log(`  trial map ${id} under the seeds of the first ${FULL} days: ${tc} cases, tightest ${sec(tworst)} s; the pigeon changed the day's throw in ${tswaps}; ${tdiffer} of ${tfree} letters outside the lesson differ from the level's own; ${tr} random rounds, page and referees differ in ${td}`);
  }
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
  for (let day = 0; day < 8; day++) if (oldWorld(day) === 'orbit') seeds.push(seedOf(day));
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
    const per = Array(LETTERS).fill(0), thrown = Array(LETTERS).fill(0);
    const lost = {};
    for (let k = 0; k < rounds; k++) {
      let open = all.slice();
      const s = emptyScore();
      let combo = 0, fresh = false;
      for (let i = 0; i < LETTERS; i++) {
        const n = slotOf(i, fresh);
        const v = lookAt(w, n, open);
        const at = choose(n, v, open, r, gauss);
        const e = at < 0 ? v.none : (v.ends[at] ?? v.none);
        thrown[n]++;
        if (e.kind === 'in') per[n]++; else lost[e.where] = (lost[e.where] ?? 0) + 1;
        const t = tally(s, combo, open, e);
        combo = t.combo; open = t.open; fresh = t.flushed;
      }
      delivered += s.delivered; lucky += s.lucky; refills += s.flushes;
      if (s.postmarks >= 1) cleared++;
    }
    return { delivered: delivered / rounds, cleared: cleared / rounds, lucky: lucky / rounds, refills: refills / rounds, per: per.map((x, i) => x / Math.max(1, thrown[i])), lost };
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
  if (first.cleared < 0.8) fail(`orbit: only ${(first.cleared * 100).toFixed(0)}% of first-day rounds earn a postmark`);
  if (first.delivered < 4.5 || first.delivered > 5.6) fail(`orbit: a first-day player by eye delivers ${first.delivered.toFixed(2)} (wanted about 5: the summit, below every other map)`);
  if (practised.delivered < 6.3 || practised.delivered > 7.5) fail(`orbit: a practised player by eye delivers ${practised.delivered.toFixed(2)} (wanted about 7)`);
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
  if (mean(rf.per.slice(2)) < 0.75) fail(`orbit: the rule taught on letters 1-2 delivers only ${(mean(rf.per.slice(2)) * 100).toFixed(0)}% on letters 3-10`);
  // (e) the grip: over every flight of the level, how the letters that land on the rail between hatches end
  let scooped = 0, slid = 0, onShut = 0, wrong = 0, flights = 0;
  for (let n = 0; n < LETTERS; n++) for (const open of masks) {
    const { launch, offer } = throwFor(w, n, open);
    eachFlight(w, n, launch, open, offer.steps, 2, (t, m, e, px, py, clung) => {
      if (t < 0) return; // (the untapped letter is not one of these flights)
      flights++;
      if (clung > RING.grip + 1) wrong++; // the count that ends it is one past the grip
      if (e.kind === 'in') { if (!open[e.hole]) wrong++; if (e.lucky !== (clung > 0)) wrong++; if (e.lucky) scooped++; }
      else if (e.where === 'hull') slid++;
      else if (e.where === 'shut') onShut++;
    });
  }
  console.log(`  ${flights} flights: the rail's grip (${(RING.grip * STEP).toFixed(3)} s) scooped ${scooped} into an open hatch as LUCKY, let ${slid} go; ${onShut} met a shut hatch, and none of those went in; ${wrong} broke the rule`);
  if (!scooped || wrong) fail('orbit: the grip does not behave');
  // LUCKY is to stay rare (section 2): the grip is a hair's breadth, long enough to scoop sometimes and no longer
  if (RING.grip * STEP < 0.015 || RING.grip * STEP > 0.05) fail('orbit: the grip is outside 0.015 to 0.05 s');
  // (f) the iris and the ring
  const halves = Array.from({ length: LETTERS }, (_, n) => ringHalf(n));
  for (let n = 1; n < LETTERS; n++) if (halves[n] > halves[n - 1]) fail(`orbit: the iris opens again at letter ${n + 1}`);
  if (!(halves[0] > halves[4] && halves[4] > halves[8])) fail('orbit: the iris does not close in three stages');
  console.log(`  the iris, half the opening in radians, letters 1..10: ${halves.join(' ')}; the ring turns at ${ringRate(0).toFixed(2)} to ${ringRate(LETTERS - 1).toFixed(2)} rad/s, and a tapped letter is carried round at ${(RING.carry * 100).toFixed(0)}% of that`);
}

console.log('7. ATLANTIS (free targets): the instant tap, the first window, fed scallops, the lead that changes, the rip, the middle of the band, the counting thumb');
{
  const w = WORLDS.atlantis;
  const masks = [];
  for (let mask = 1; mask < 1 << HOLES; mask++) masks.push(all.map((_, i) => !!(mask & (1 << i))));
  const seeds = [0, seedOf(0), seedOf(1), seedOf(2)];
  // (a) a tap at the instant of the throw, or inside the first tenth of a second, never delivers
  let instant = 0, quick = 0, cases = 0;
  for (const seed of seeds) for (let n = 0; n < LETTERS; n++) for (const open of masks) {
    const { launch } = throwFor(w, n, open, seed);
    cases++;
    if (flight(w, n, launch, 0, open).end.kind === 'in') instant++;
    for (let t = 0; t < 12; t++) if (flight(w, n, launch, t, open).end.kind === 'in') { quick++; break; }
  }
  console.log(`  a tap at the instant of the throw delivers in ${instant} of ${cases} cases (the level and ${seeds.length - 1} days); some tap inside the first 0.10 s delivers in ${quick}`);
  if (instant || quick) fail(`atlantis: a tap inside the first 0.10 s is a free delivery in ${Math.max(instant, quick)} cases`);
  // (b) the first window a player can use: it opens after the reaction time (none straddles it on the level as written),
  // within 2 s on every letter and every day, and on the two taught letters it is a roomy one
  const firsts = [], straddle = [];
  let latest = 0;
  for (const seed of seeds) for (let n = 0; n < LETTERS; n++) {
    const v = lookAt(w, n, all, seed);
    let t = REACT;
    while (t < v.ends.length && v.ends[t].kind !== 'in') t++;
    let len = 0;
    while (t + len < v.ends.length && v.ends[t + len].kind === 'in') len++;
    latest = Math.max(latest, t);
    if (t * STEP > 2) fail(`atlantis letter ${n + 1} (seed ${seed}): the first delivering moment comes ${sec(t)} s after the throw`);
    if (seed === 0) {
      firsts.push(`${sec(t)}+${sec(len)}`);
      let early = 0;
      for (let q = 18; q < REACT + 12; q++) if (v.ends[q].kind === 'in') early++;
      straddle.push(early);
      if (n < TAUGHT && (len < 30 || early)) fail(`atlantis letter ${n + 1}: the first window of a taught letter is ${sec(len)} s long, with ${early} delivering steps inside the reaction time`);
    }
  }
  console.log(`  the first window after ${sec(REACT)} s, letter 1..10 (opens + lasts, s): ${firsts.join(' ')}; latest on any day ${sec(latest)} s; delivering steps between 0.15 and 0.40 s: ${straddle.join(' ')}`);
  // (c) fed scallops, and the carrier: over every flight of the level, nothing goes into a fed scallop; a bottle the
  // jellyfish still holds touches nothing; every way of losing really happens
  let flights = 0, wrong = 0;
  const lost = {};
  for (let n = 0; n < LETTERS; n++) for (const open of masks) {
    const { launch, offer } = throwFor(w, n, open);
    eachFlight(w, n, launch, open, offer.steps, 2, (t, m, e) => {
      flights++;
      if (e.kind === 'in') { if (!open[e.hole] || !m.tapped || e.lucky) wrong++; }
      else {
        lost[e.where] = (lost[e.where] ?? 0) + 1;
        if (e.where === 'shut' && (m.knock < 0 || open[m.knock])) wrong++;
        if (!m.tapped && e.where !== 'away') wrong++;
      }
    });
  }
  console.log(`  ${flights} flights: lost on a fed scallop ${lost.shut ?? 0}, on a shell beside the mouth ${lost.hull ?? 0}, on the sand ${lost.ground ?? 0}, carried into the weed ${lost.away ?? 0}; ${wrong} broke the rule`);
  if (wrong || !lost.shut || !lost.hull || !lost.ground || !lost.away) fail('atlantis: the scallops do not behave (or a way of losing never happens under test)');
  // (d) THE LEAD GROWS. A thumb that drops when an open scallop stands L units ahead of the bottle (ahead = toward
  // the tower, where the file comes from): each time a scallop comes to that mark after the reaction time is one try.
  const paths = new Map();
  const pathOf = (n) => {
    let p = paths.get(n);
    if (!p) {
      p = [];
      const m = mailOf('atlantis', n, w.throws[n]);
      for (;;) { p.push([m.x, m.y]); if (step(w, n, m, all)) break; }
      paths.set(n, p);
    }
    return p;
  };
  const leadRule = (L) => {
    const per = [];
    for (let n = 0; n < LETTERS; n++) {
      const p = pathOf(n);
      let tries = 0, good = 0;
      for (let s = REACT + 1; s < p.length; s++) for (let i = 0; i < HOLES; i++) {
        const a = scallopAt(n, s - 1, i), b = scallopAt(n, s, i);
        if (!b.live || !a.live) continue;
        const d0 = a.x - p[s - 1][0] - L, d1 = b.x - p[s][0] - L;
        if (!(d0 > 0 && d1 <= 0)) continue;
        tries++;
        if (flight(w, n, w.throws[n], s, all).end.kind === 'in') good++;
      }
      per.push(tries ? good / tries : 0);
    }
    return per;
  };
  // the lead that lands a drop made once the jellyfish has levelled out (1.25 s after the throw), at each of the three
  // depths (a deep scallop is reached later, and further down the rip); `needed` is the mean of the three
  const DEPTHS = [...new Set(FILE_Y)].sort((a, b) => a - b);
  const needed = [], neededBy = [];
  for (let n = 0; n < LETTERS; n++) {
    const p = pathOf(n);
    const by = DEPTHS.map(() => [0, 0]);
    for (let s = 150; s < p.length; s++) {
      const e = flight(w, n, w.throws[n], s, all);
      if (e.end.kind !== 'in') continue;
      const k = DEPTHS.indexOf(FILE_Y[e.end.hole]);
      by[k][0] += scallopAt(n, s, e.end.hole).x - p[s][0];
      by[k][1]++;
    }
    const means = by.map(([sum, count]) => (count ? sum / count : NaN));
    const have = means.filter((x) => !Number.isNaN(x));
    neededBy.push(means);
    needed.push(have.length ? have.reduce((a, x) => a + x, 0) / have.length : 0);
  }
  console.log(`  the file swims at ${FILE_SWIM.join(' ')} units/s; scallops ${FILE.gap} apart, gaping ${FILE_GAPE.join(' ')}. The lead that lands a drop from the level part of the flight, letter 1..10 (units): ${needed.map((x) => x.toFixed(0)).join(' ')}; at the three depths (${DEPTHS.join('/')}): ${neededBy.map((m) => m.map((x) => (Number.isNaN(x) ? '-' : x.toFixed(0))).join('/')).join(' ')}`);
  const LEADS = [0, 6, 12, 18, 24, 30, 36];
  const rules = LEADS.map((L) => leadRule(L));
  // the letters after the lesson, without the breather: where a player has to read the place anew
  const LATE = [4, 6, 7, 8, 9];
  const lateOf = (per) => LATE.reduce((a, n) => a + per[n], 0) / LATE.length;
  LEADS.forEach((L, k) => console.log(`    a thumb that drops with a scallop ${String(L).padStart(2)} units ahead delivers (percent of tries, all open), letter 1..10: ${rules[k].map((x) => (x * 100).toFixed(0)).join(' ')}   letters 5 and 7-10: ${(lateOf(rules[k]) * 100).toFixed(0)}`));
  // THE LEAD GROWS EARLIER AND FURTHER, AND IS NOT ONE NUMBER: the fifth letter already needs far more than the lesson;
  // the letters against the rip need most; and no single lead, however well chosen, carries the late letters
  if (needed[4] < needed[0] + 10) fail(`atlantis: the lead does not grow straight after the lesson (${needed[0].toFixed(0)} units on letter 1, ${needed[4].toFixed(0)} on letter 5)`);
  if (Math.max(...LATE.map((n) => needed[n])) < needed[0] + 12) fail(`atlantis: the lead never grows far (${needed.map((x) => x.toFixed(0)).join(' ')})`);
  if (Math.max(...LATE.map((n) => needed[n])) - Math.min(...LATE.map((n) => needed[n])) < 18) fail('atlantis: the late letters all need about the same lead');
  {
    const best = Math.max(...rules.map(lateOf));
    console.log(`  one lead for the whole level: the best of these lands ${(best * 100).toFixed(0)}% of the tries on letters 5 and 7-10 (before the rip: 93%)`);
    if (best > 0.75) fail(`atlantis: one lead lands ${(best * 100).toFixed(0)}% of the late letters: the lead can be learned once`);
    // against the rip, a drop with a scallop right under the bottle must miss both that one (the lead is needed) and the one behind it (no alias)
    const under = rules[0];
    for (const n of LATE) if (RIP_RUN[n] > 0 && under[n] > 0.15) fail(`atlantis letter ${n + 1}: against the rip a drop with no lead still lands (${(under[n] * 100).toFixed(0)} percent)`);
    for (let n = 0; n < LETTERS; n++) for (const x of neededBy[n]) if (x > FILE.gap - FILE_GAPE[n] / 2 - 1) fail(`atlantis letter ${n + 1}: the lead at one depth (${x.toFixed(0)} units) is nearly a whole spacing of the file (${FILE.gap})`);
  }
  // (f) THE RIP: none in the lesson or on the breather; the jellyfish's road is above it on the level as written; the file's
  // pace goes with it; and it really carries a falling bottle (how far it lands from where it was let go, by depth)
  {
    for (let n = 0; n < LETTERS; n++) {
      if ((n < lessonOf('atlantis') || n === BREATHER) && RIP_RUN[n] !== 0) fail(`atlantis letter ${n + 1}: the rip runs in the lesson or on the breather`);
      const p = pathOf(n);
      const deepest = Math.max(...p.map((q) => q[1]));
      if (deepest >= RIP.y0) fail(`atlantis letter ${n + 1}: the jellyfish's road (down to ${deepest.toFixed(0)}) is in the rip (from ${RIP.y0})`);
      if (RIP_RUN[n] > 0 && FILE_SWIM[n] > 45) fail(`atlantis letter ${n + 1}: the file races against the rip`);
      if (RIP_RUN[n] < 0 && FILE_SWIM[n] < 70) fail(`atlantis letter ${n + 1}: the file dawdles with the rip behind it`);
    }
    const carried = [];
    let acted = 0;
    for (let n = 0; n < LETTERS; n++) {
      const by = new Map();
      const p = pathOf(n);
      for (let s = REACT; s < p.length; s += 3) {
        const m = mailOf('atlantis', n, w.throws[n]);
        let e = null;
        while (!e) { if (!m.tapped && m.s >= s) tap(w, m); e = step(w, n, m, all); }
        if (e.kind !== 'in') continue;
        const y = FILE_Y[e.hole];
        const a = by.get(y) ?? [0, 0];
        a[0] += m.x - p[s][0]; a[1]++;
        by.set(y, a);
        if (RIP_RUN[n] !== 0) acted++;
      }
      carried.push([...new Set(FILE_Y)].sort((a, b) => a - b).map((y) => (by.has(y) ? (by.get(y)[0] / by.get(y)[1]).toFixed(0) : '-')).join('/'));
    }
    console.log(`  the rip (y ${RIP.y0} to ${RIP.y1}) runs at ${RIP_RUN.join(' ')} units/s; how far a delivered bottle lands from where it was let go, at the three depths, letter 1..10 (units, + toward the tower): ${carried.join(' ')}; deliveries through running water under test: ${acted}`);
    if (!acted) fail('atlantis: the rip is never met under test');
    if (!RIP_RUN.some((x) => x > 0) || !RIP_RUN.some((x) => x < 0)) fail('atlantis: the rip only ever runs one way');
  }
  // (g) THE MIDDLE OF THE BAND (owner: Monday is the second-easiest day, not the easiest): the three thumbs that aim by
  // eye sit in the middle half of the band between the Moon and Chang'an, and the thumb that fires at the first chance
  // stays under Chang'an's
  {
    const rows = [['+-0.10 s', ladder.atlantis[2], ladder.moon[2], ladder.earth[2]], ['+-0.15 s', ladder.atlantis[3], ladder.moon[3], ladder.earth[3]], ['+-0.22 s', ladder.atlantis.first, ladder.moon.first, ladder.earth.first]];
    console.log(`  by eye, Chang'an / Atlantis / the Moon: ${rows.map(([name, a, lo, hi]) => `${name} ${hi.delivered.toFixed(2)} / ${a.delivered.toFixed(2)} / ${lo.delivered.toFixed(2)} (${(((a.delivered - lo.delivered) / (hi.delivered - lo.delivered)) * 100).toFixed(0)}% of the way up)`).join('; ')}; the thumb that fires at the first chance (0.20 s, +-0.06): ${ladder.earth[0].delivered.toFixed(2)} / ${ladder.atlantis[0].delivered.toFixed(2)} / ${ladder.moon[0].delivered.toFixed(2)}`);
    for (const [name, a, lo, hi] of rows) {
      const share = (a.delivered - lo.delivered) / (hi.delivered - lo.delivered);
      if (share < 0.25 || share > 0.75) fail(`atlantis: by eye at ${name} it delivers ${a.delivered.toFixed(2)}, not in the middle half between the Moon (${lo.delivered.toFixed(2)}) and Chang'an (${hi.delivered.toFixed(2)})`);
    }
    if (ladder.atlantis[0].delivered >= ladder.earth[0].delivered) fail(`atlantis: the thumb that fires at the first chance delivers ${ladder.atlantis[0].delivered.toFixed(2)}: it beats Chang'an's (${ladder.earth[0].delivered.toFixed(2)})`);
  }
  // (e) the counting thumb and the blind one, on whole rounds
  const roundsOf = (count, rseed, choose) => {
    const r = rng(rseed);
    let delivered = 0;
    for (let k = 0; k < count; k++) {
      let open = all.slice();
      const s = emptyScore();
      let combo = 0, fresh = false;
      for (let i = 0; i < LETTERS; i++) {
        const n = slotOf(i, fresh);
        const v = lookAt(w, n, open);
        const e = v.ends[choose(v, r)] ?? v.none;
        const t = tally(s, combo, open, e);
        combo = t.combo; open = t.open; fresh = t.flushed;
      }
      delivered += s.delivered;
    }
    return delivered / count;
  };
  let fixed = 0, fixedAt = 0;
  for (let t = 0; t < 420; t += 2) { const d = roundsOf(1, 1, () => t); if (d > fixed) { fixed = d; fixedAt = t; } }
  const blind = roundsOf(1500, 99, (v, r) => Math.floor(r() * v.steps));
  console.log(`  the same tap step on all ten letters delivers at most ${fixed} of 10 (at ${sec(fixedAt)} s); a blind tap at any moment of the flight: ${blind.toFixed(1)} of 10; by eye, first day: ${ladder.atlantis.first.delivered.toFixed(1)}; practised (+-0.06 s): ${ladder.atlantis[1].delivered.toFixed(1)}`);
  if (fixed > 3) fail(`atlantis: tapping at ${sec(fixedAt)} s on every letter delivers ${fixed}: the level can be counted off`);
  if (blind > ladder.atlantis.first.delivered - 1) fail('atlantis: a blind tap is within one letter of a first-day player by eye');
}

console.log('8. STEAM CITY (free targets, the tap is the shutter): the instant tap, the first window, lids and full boxes, the blink, the choice of box, no lead, the thumb that fires at the first chance, the counting thumb');
{
  const w = WORLDS.steam;
  const masks = [];
  for (let mask = 1; mask < 1 << HOLES; mask++) masks.push(all.map((_, i) => !!(mask & (1 << i))));
  const seeds = [0, seedOf(0), seedOf(1), seedOf(2)];
  const count = (open) => open.filter(Boolean).length;
  // (a) a tap at the instant of the throw, or inside the first tenth of a second, never delivers
  let instant = 0, quick = 0, cases = 0;
  for (const seed of seeds) for (let n = 0; n < LETTERS; n++) for (const open of masks) {
    const { launch } = throwFor(w, n, open, seed);
    cases++;
    if (flight(w, n, launch, 0, open).end.kind === 'in') instant++;
    for (let t = 0; t < 12; t++) if (flight(w, n, launch, t, open).end.kind === 'in') { quick++; break; }
  }
  console.log(`  a tap at the instant of the throw delivers in ${instant} of ${cases} cases (the level and ${seeds.length - 1} days); some tap inside the first 0.10 s delivers in ${quick}`);
  if (instant || quick) fail(`steam: a tap inside the first 0.10 s is a free delivery in ${Math.max(instant, quick)} cases`);
  // (b) the first window a player can use: within 2 s on every letter and day; on the two taught letters it opens
  // after the reaction time, nothing delivers before it, and it is roomy
  const firsts = [], straddle = [];
  let latest = 0;
  for (const seed of seeds) for (let n = 0; n < LETTERS; n++) {
    const v = lookAt(w, n, all, seed);
    let t = REACT;
    while (t < v.ends.length && v.ends[t].kind !== 'in') t++;
    let len = 0;
    while (t + len < v.ends.length && v.ends[t + len].kind === 'in') len++;
    latest = Math.max(latest, t);
    if (t * STEP > 2) fail(`steam letter ${n + 1} (seed ${seed}): the first delivering moment comes ${sec(t)} s after the throw`);
    if (seed === 0) {
      firsts.push(`${sec(t)}+${sec(len)}`);
      let early = 0;
      for (let q = 18; q < REACT + 12; q++) if (v.ends[q].kind === 'in') early++;
      straddle.push(early);
      if (n < TAUGHT && (len < 30 || early)) fail(`steam letter ${n + 1}: the first window of a taught letter is ${sec(len)} s long, with ${early} delivering steps inside the reaction time`);
    }
  }
  console.log(`  the first window after ${sec(REACT)} s, letter 1..10 (opens + lasts, s): ${firsts.join(' ')}; latest on any day ${sec(latest)} s; delivering steps between 0.15 and 0.40 s: ${straddle.join(' ')}`);
  // (c) THE SHUTTER, over every flight of the level. A letter goes in only snapped, while the lids are up (the step it
  // crosses the lip is inside the blink that the boxes still taking mail allow), into a box that still takes mail;
  // unsnapped it always ends on the cobbles; nothing ever touches a full box; a rim, the side of a box whose lid sprang
  // while the letter was already in front of it, and the piston down in its cylinder are losses only while the lids are
  // up; and on every letter a snap made too early (the lids have dropped before the letter reaches a mouth) is a way of losing
  let flights = 0, wrong = 0;
  const lost = {}, dropped = Array(LETTERS).fill(0), rim = Array(LETTERS).fill(0);
  for (let n = 0; n < LETTERS; n++) for (const open of masks) {
    const { launch, offer } = throwFor(w, n, open);
    const taking = count(open);
    eachFlight(w, n, launch, open, offer.steps, 2, (t, m, e) => {
      flights++;
      const up = lidsUp(n, m.s, m.t0, taking);
      if (e.kind === 'in') { if (!open[e.hole] || !m.tapped || !up || e.lucky) wrong++; }
      else {
        lost[e.where] = (lost[e.where] ?? 0) + 1;
        if (e.where === 'shut' || e.where === 'away') wrong++;
        if (e.where === 'hull' && (m.knock < 0 || !open[m.knock] || !m.tapped || !up)) wrong++;
        if (!m.tapped && e.where !== 'ground') wrong++;
        if (m.tapped && e.where === 'ground' && m.s > m.t0 + blinkOf(n, taking)) dropped[n]++;
        if (e.where === 'hull') rim[n]++;
      }
    });
  }
  console.log(`  ${flights} flights: lost on a rim, a side or a sunk piston ${lost.hull ?? 0}, on the cobbles ${lost.ground ?? 0}, on a full box ${lost.shut ?? 0} (a full box is out of the column); ${wrong} broke the rule`);
  console.log(`  flights lost on the cobbles after the lids had dropped, per letter: ${dropped.join(' ')}; lost at a box with the lids up: ${rim.join(' ')}`);
  if (wrong || !lost.hull || !lost.ground) fail('steam: the lids do not behave (or a way of losing never happens under test)');
  for (let n = 0; n < LETTERS; n++) if (!dropped[n]) fail(`steam letter ${n + 1}: a snap made too early never loses the letter`);
  // (d) THE BLINK. Quick while four or five boxes take mail, slow with three or fewer; the same on the four letters of
  // the lesson and on the breather; a quick blink is never under the unbroken stretch fairness asks, a slow one never
  // under the whole of what it asks (with one box left, one blink is all there is)
  console.log(`  the blink, letter 1..10 (s): quick (more than ${SNAP.few} boxes take mail) ${SNAP.quick.map(sec).join(' ')}; slow ${SNAP.slow.map(sec).join(' ')}`);
  for (let n = 0; n < LETTERS; n++) {
    const q = blinkOf(n, HOLES), sl = blinkOf(n, 1);
    if (q > sl) fail(`steam letter ${n + 1}: the quick blink is longer than the slow one`);
    if (q < FAIR_RUN || sl < FAIR) fail(`steam letter ${n + 1}: a blink of ${sec(q)} / ${sec(sl)} s is under what fairness asks`);
    if ((n < LESSON || n === BREATHER) && q !== sl) fail(`steam letter ${n + 1}: the blink changes with the boxes inside the lesson or on the breather`);
    if (n >= LESSON && n !== BREATHER && q >= sl) fail(`steam letter ${n + 1}: the blink is no quicker with four or five boxes to spring`);
    if (blinkOf(n, SNAP.few) !== sl || blinkOf(n, SNAP.few + 1) !== q) fail(`steam letter ${n + 1}: the blink does not turn at ${SNAP.few} boxes`);
  }
  // letters 3 and 4 are letters 1 and 2 again: the same fling, the same machine
  for (let n = TAUGHT; n < LESSON; n++) {
    const a = w.throws[n], b = w.throws[n - TAUGHT];
    if (a.vx !== b.vx || a.vy !== b.vy || MACHINE_PHASE[n].join() !== MACHINE_PHASE[n - TAUGHT].join() || WORLDS.steam !== w) fail(`steam letter ${n + 1} is not letter ${n - TAUGHT + 1} again`);
    if (lookAt(w, n, all).ends.some((e, t) => e.kind !== lookAt(w, n - TAUGHT, all).ends[t]?.kind)) fail(`steam letter ${n + 1} does not fly as letter ${n - TAUGHT + 1} does`);
  }
  // (e) THE SNAP IS A CHOICE, AND NOT A LEAD. With all five open: how many boxes the letter passes that a snap could
  // catch it in; and how long after a delivering snap the letter goes in (it must be inside one blink: nothing is led)
  const passes = [], lag = [];
  let longest = 0;
  for (let n = 0; n < LETTERS; n++) {
    const { launch, offer } = throwFor(w, n, all);
    passes.push(offer.perHole.filter((x) => x > 0).length);
    let sum = 0, k = 0, most = 0;
    for (let t = REACT; t < offer.steps; t++) {
      const f = flight(w, n, launch, t, all);
      if (f.end.kind !== 'in') continue;
      sum += f.steps - t; k++; most = Math.max(most, f.steps - t);
    }
    lag.push(`${sec(sum / Math.max(1, k))}/${sec(most)}`);
    longest = Math.max(longest, most);
    if (most > blinkOf(n, HOLES)) fail(`steam letter ${n + 1}: a snap delivers ${sec(most)} s later, longer than the blink`);
  }
  let two = 0, many = 0;
  for (let n = 0; n < LETTERS; n++) for (const open of masks) {
    if (count(open) <= SNAP.few) continue;
    many++;
    if (throwFor(w, n, open).offer.perHole.filter((x) => x > 0).length >= 2) two++;
  }
  console.log(`  boxes the letter passes that a snap could catch it in, all open, letter 1..10: ${passes.join(' ')}; with four or five open, two or more in ${two} of ${many} cases`);
  console.log(`  from a delivering snap to the letter going in, all open, letter 1..10 (mean/longest, s): ${lag.join(' ')}`);
  if (passes.filter((x) => x >= 2).length < 6) fail(`steam: the letter passes two boxes it could be caught by on only ${passes.filter((x) => x >= 2).length} letters of ten (the snap is no choice)`);
  if (two < many) fail(`steam: with four or five boxes open the quick blink has only one box to catch in, in ${many - two} cases`);
  // (f) THE THUMB THAT FIRES AT THE FIRST CHANCE (0.20 s after a window opens, +-0.06) MUST NOT BEAT CHANG'AN'S. The
  // margin is thin by design (the quick blink is what holds it), so it is held here: any retune that lets it pass fails.
  // And the thumb that picks no box: it aims by eye at the FIRST box it could be caught by, whatever comes after.
  const firstBox = (sd) => (n, v, g) => {
    if (v.start < 0) return -1;
    let end = v.start;
    while (end < v.ends.length && v.ends[end].kind === 'in') end++;
    return Math.max(0, Math.round((Math.max(v.start, REACT) + end) / 2 + (g() * sd) / STEP));
  };
  const react = ladder.steam[0], shown = watcher('steam', 0.12, 0.04, 400), shownEarth = watcher('earth', 0.12, 0.04, 400);
  const firstEye = [0.06, 0.1, 0.15].map((sd, k) => thumbRounds('steam', firstBox(sd), ROUNDS5, 555 + k).delivered);
  console.log(`  the thumb that fires at the first chance (0.20 s, +-0.06): ${react.delivered.toFixed(2)} of 10 (Chang'an ${ladder.earth[0].delivered.toFixed(2)}, the Moon ${ladder.moon[0].delivered.toFixed(2)}); per letter (percent) ${react.per.map((x) => (x * 100).toFixed(0)).join(' ')}; a practised one shown every window (0.12 s, +-0.04), level only: ${shown.delivered.toFixed(1)} (Chang'an ${shownEarth.delivered.toFixed(1)})`);
  console.log(`  the thumb that takes the first box by eye (+-0.06 / 0.10 / 0.15 s): ${firstEye.map((x) => x.toFixed(2)).join(' / ')}; the one that aims at the roomiest: ${[1, 2, 3].map((k) => ladder.steam[k].delivered.toFixed(2)).join(' / ')}`);
  if (react.delivered >= ladder.earth[0].delivered) fail(`steam: the thumb that fires at the first chance delivers ${react.delivered.toFixed(2)}: it beats Chang'an's (${ladder.earth[0].delivered.toFixed(2)})`);
  // (g) the counting thumb and the blind one, on whole rounds
  const roundsOf = (rounds, rseed, choose) => {
    const r = rng(rseed);
    let delivered = 0;
    for (let k = 0; k < rounds; k++) {
      let open = all.slice();
      const s = emptyScore();
      let combo = 0, fresh = false;
      for (let i = 0; i < LETTERS; i++) {
        const n = slotOf(i, fresh);
        const v = lookAt(w, n, open);
        const e = v.ends[choose(v, r)] ?? v.none;
        const t = tally(s, combo, open, e);
        combo = t.combo; open = t.open; fresh = t.flushed;
      }
      delivered += s.delivered;
    }
    return delivered / rounds;
  };
  let fixed = 0, fixedAt = 0;
  for (let t = 0; t < 420; t++) { const d = roundsOf(1, 1, () => t); if (d > fixed) { fixed = d; fixedAt = t; } }
  const blind = roundsOf(1500, 99, (v, r) => Math.floor(r() * v.steps));
  console.log(`  the same tap step on all ten letters delivers at most ${fixed} of 10 (at ${sec(fixedAt)} s); a blind tap at any moment of the flight: ${blind.toFixed(1)} of 10; by eye, first day: ${ladder.steam.first.delivered.toFixed(1)}; practised (+-0.06 s): ${ladder.steam[1].delivered.toFixed(1)}`);
  console.log(`  hoppers gape ${BOX_GAPE.join(' ')} units, letter 1..10`);
  if (fixed > 3) fail(`steam: tapping at ${sec(fixedAt)} s on every letter delivers ${fixed}: the level can be counted off`);
  if (blind > ladder.steam.first.delivered - 1) fail('steam: a blind tap is within one letter of a first-day player by eye');
}

console.log('9. BEAT CITY (free targets, a throw is a script): on the half beat, the spent flip, the fan and the pads, the mixer cut, the margin, the choice, the days, the thumbs, the round');
{
  const w = WORLDS.beat;
  const masks = [];
  for (let mask = 1; mask < 1 << HOLES; mask++) masks.push(all.map((_, i) => !!(mask & (1 << i))));
  const seeds = [0, seedOf(0), seedOf(1), seedOf(2)];
  const NAMES = INSTRUMENTS.map((t) => t.name);
  const near = (p, q) => Math.hypot(p.x - q.x, p.y - q.y) < 1e-9;
  // (a) ON THE HALF BEAT. Every throw the pigeon can make (the level's, the spares, whatever a day draws over 40 days):
  // it leaves his hand at the drop, bounces on 2 to 5 bumpers, ONE EVERY HALF BEAT and exactly at that bumper, never the
  // same one twice running, comes down on a board a half beat after the last, is on the middle of each pad of that board
  // on a half beat, and ends in the drain; and the tempo is the letter's own whatever the day
  let throws = 0, off = 0, drawn = 0;
  const pool = new Map(), landings = new Set();
  for (let n = 0; n < LETTERS; n++) {
    const beat = BEAT_STEPS[n], half = beat / 2;
    if (!Number.isInteger(half)) fail(`beat letter ${n + 1}: a beat of ${beat} steps cannot be halved`);
    if (PAD_STEPS[n] > half - 4 || PAD_STEPS[n] < FAIR + 3) fail(`beat letter ${n + 1}: ${PAD_STEPS[n]} steps over a pad: two pads would run together, or one alone would be under the fairness rule with its margin`);
    const list = [w.throws[n], ...w.spares];
    for (let day = 0; day < 40; day++) { const l = dailyThrow(w, n, seedOf(day)); if (l !== w.throws[n]) drawn++; list.push(l); }
    for (const l of list) {
      pool.set(l.vx, l);
      throws++;
      const g = scriptOf(n, l);
      landings.add(g.land);
      let bad = g.half !== half || g.via.length < 2 || g.via.length > 5 || g.land !== (g.via.length + 1) * half || l.vy !== 1 || g.side !== Math.floor(l.vx / 10) || g.via.length !== l.vx % 10;
      g.bumps.forEach((s, j) => { if (s !== (j + 1) * half || !near(sleeveAt(n, l, s), BUMPERS[g.via[j]]) || (j && g.via[j] === g.via[j - 1])) bad = true; });
      PADS[g.side].forEach((inst, f) => {
        if (inst < 0) return;
        const s = padStep(g, f);
        if (s % half || s <= g.land || s >= g.tip || !near(sleeveAt(n, l, s), onBoard(g.side, f))) bad = true;
      });
      if (!near(sleeveAt(n, l, 0), PIPE) || !near(sleeveAt(n, l, g.land), onBoard(g.side, g.f0)) || !near(sleeveAt(n, l, g.end), DRAIN) || g.end > 780) bad = true;
      if (bad) off++;
    }
  }
  console.log(`  ${throws} throws (the level's, the spares, the first 40 days'): ${off} with a bump or a pad off the half beat, or off its place; the tempo, letter 1..10 (s a beat): ${BEAT_STEPS.map(sec).join(' ')}; over a pad (s): ${PAD_STEPS.map(sec).join(' ')}; a day drew another script ${drawn} times, never another tempo; scripts seen (board + bumps): ${[...pool.keys()].sort((a, b) => a - b).map((v) => (v >= 10 ? 'R' : 'L') + (v % 10)).join(' ')}; the sleeve lands ${sec(Math.min(...landings))} to ${sec(Math.max(...landings))} s after the drop`);
  if (off) fail(`beat: ${off} throws have a bump or a pad off the half beat`);
  for (let n = LESSON + 1; n < LETTERS; n++) if (n !== BREATHER && n - 1 !== BREATHER && BEAT_STEPS[n] > BEAT_STEPS[n - 1]) fail(`beat letter ${n + 1}: the tempo falls`);
  if (BEAT_STEPS[BREATHER] <= BEAT_STEPS[BREATHER - 1] || BEAT_STEPS[LETTERS - 1] >= BEAT_STEPS[0]) fail('beat: the tempo does not rise through the level, or the breather is no slower than the letter before it');
  // letters 3 and 4 are letters 1 and 2 again: the same script at the same tempo, and no cut on any of the four
  for (let n = TAUGHT; n < LESSON; n++) if (w.throws[n].vx !== w.throws[n - TAUGHT].vx || BEAT_STEPS[n] !== BEAT_STEPS[n - TAUGHT] || PAD_STEPS[n] !== PAD_STEPS[n - TAUGHT]) fail(`beat letter ${n + 1} is not letter ${n - TAUGHT + 1} again`);
  // DEAD CENTRE AT THE MIDDLE OF THE PAD: on every letter and both boards, a flip on the half beat of a pad goes into that
  // pad's instrument and is PERFECT; a flip half way between two pads goes into nothing
  let centre = 0, between = 0, pads = 0;
  for (let n = 0; n < LETTERS; n++) for (const board of [0, 1]) {
    const l = flipThrow(board, 3), g = scriptOf(n, l);
    PADS[board].forEach((inst, f) => {
      if (inst < 0) return;
      pads++;
      const e = flight(w, n, l, padStep(g, f), all).end;
      if (e.kind !== 'in' || e.hole !== inst || !e.perfect) centre++;
      if (flight(w, n, l, padStep(g, f) - g.half / 2, all).end.kind === 'in') between++;
    });
  }
  console.log(`  ${pads} pads (ten letters, both boards): a flip on the pad's half beat misses the dead centre of its instrument on ${centre}; a flip half way to it delivers on ${between}`);
  if (centre || between) fail('beat: the middle of a pad is not the dead centre of its instrument, or a flip between two pads delivers');
  // (b) the spent flip and the first window: a tap before the sleeve is on a board never delivers (so never inside the
  // first 0.10 s); on the two taught letters the first window opens after the reaction time and is roomy
  let early = 0, cases = 0, latest = 0;
  for (const seed of seeds) for (let n = 0; n < LETTERS; n++) for (const open of masks) {
    const { launch } = throwFor(w, n, open, seed);
    const ends = lookAt(w, n, open, seed).ends;
    cases++;
    for (let t = 0; t < scriptOf(n, launch).land; t++) if (ends[t].kind === 'in') { early++; break; }
  }
  const firsts = [];
  for (const seed of seeds) for (let n = 0; n < LETTERS; n++) {
    const v = lookAt(w, n, all, seed);
    let t = 0;
    while (t < v.ends.length && v.ends[t].kind !== 'in') t++;
    let len = 0;
    while (t + len < v.ends.length && v.ends[t + len].kind === 'in') len++;
    latest = Math.max(latest, t);
    if (seed === 0) {
      firsts.push(`${sec(t)}+${sec(len)}`);
      if (n < TAUGHT && (len < 30 || t < REACT)) fail(`beat letter ${n + 1}: the first window of a taught letter opens at ${sec(t)} s and is ${sec(len)} s long`);
    }
  }
  console.log(`  a tap before the sleeve is on a board delivers in ${early} of ${cases} cases (the level and ${seeds.length - 1} days); the first window, all open, letter 1..10 (opens + lasts, s): ${firsts.join(' ')}; latest on any day ${sec(latest)} s`);
  if (early) fail(`beat: a flip before the sleeve is on a board delivers in ${early} cases`);
  if (latest * STEP > 3) fail(`beat: the first window comes ${sec(latest)} s after the drop`);
  // (c) every flight of the level (every second tap step, every set of open instruments): in only when FLIPPED OFF A
  // BOARD, over the pad of that very instrument, into one that takes mail and was not dark at the flip; flipped, it
  // flies straight along the fan; untapped, or the flip spent, it ends in the drain at the script's own step and has
  // touched nothing; a dark instrument turns mail away on its letters and on no other
  let flights = 0, wrong = 0, astray = 0, rim = 0;
  const lost = {}, cut = Array(LETTERS).fill(0), by = [Array(HOLES).fill(0), Array(HOLES).fill(0)];
  for (let n = 0; n < LETTERS; n++) for (const open of masks) {
    const { launch, offer } = throwFor(w, n, open);
    const g = scriptOf(n, launch);
    eachFlight(w, n, launch, open, offer.steps, 2, (t, m, e, px, py) => {
      flights++;
      const fl = flipOf(n, m);
      if (fl) {
        const d = Math.hypot(m.x - px, m.y - py), a = fanAt(n, g.side, fl.f);
        if (Math.abs((m.x - px) / d - Math.cos(a)) > 1e-6 || Math.abs((m.y - py) / d - Math.sin(a)) > 1e-6) astray++;
      }
      const dark = fl ? mixAt(n, launch, m.t0, open).at : -1;
      if (e.kind === 'in') {
        const f = fl ? Math.round(fl.f) : -1;
        if (!fl || !open[e.hole] || e.lucky || PADS[g.side][f] !== e.hole || Math.abs(fl.f - f) * g.half > PAD_STEPS[n] / 2 + 2 || dark === e.hole) wrong++;
        else by[g.side][e.hole]++;
        return;
      }
      lost[e.where] = (lost[e.where] ?? 0) + 1;
      if (!fl && (e.where !== 'ground' || m.s !== g.end || m.knock >= 0)) wrong++;
      if (fl && (e.where === 'ground' || e.where === 'away' || e.where === 'eaten')) wrong++;
      if (e.where === 'shut' && (m.knock < 0 || open[m.knock])) wrong++;
      if (e.where === 'hull') {
        if (m.knock < 0 || !open[m.knock]) wrong++;
        if (dark === m.knock) cut[n]++; else rim++;
      }
    });
  }
  console.log(`  ${flights} flights: delivered off the left board into ${by[0].map((x, i) => (x ? NAMES[i] : '')).filter((x) => x).join(', ')}; off the right board into ${by[1].map((x, i) => (x ? NAMES[i] : '')).filter((x) => x).join(', ')}; lost down the drain ${lost.ground ?? 0}, off the table ${lost.over ?? 0}, on a rim ${rim}, on a full instrument ${lost.shut ?? 0}, on one the mixer had dark ${cut.reduce((a, b) => a + b, 0)} (per letter ${cut.join(' ')}); ${astray} flew another way than the fan's; ${wrong} broke the rule`);
  if (wrong || astray || !lost.ground || !lost.over || !rim || !lost.shut) fail('beat: the boards do not behave (or a way of losing never happens under test)');
  for (let b = 0; b < 2; b++) for (let i = 0; i < HOLES; i++) if ((by[b][i] > 0) !== PADS[b].includes(i)) fail(`beat: the ${b ? 'right' : 'left'} board ${by[b][i] ? 'reaches' : 'never reaches'} the ${NAMES[i]}`);
  // THE MIXER CUT, over the level and eight days, every set of open instruments: only on its letters (never in the
  // lesson, never on the breather); it is the FIRST open instrument down the board, and another open one lies beyond it
  // (never the last one); it blinks from the drop and is never dark before the sleeve is on the middle of its pad; and
  // whatever is open, the roomiest stretch a letter offers is a whole pad
  let cuts = 0, uncut = 0, cutBad = 0, half = 0, warn = 9999;
  for (let day = -1; day < 8; day++) for (let n = 0; n < LETTERS; n++) for (const open of masks) {
    const { launch, offer } = throwFor(w, n, open, day < 0 ? 0 : seedOf(day));
    const g = scriptOf(n, launch), c = cutOf(n, launch, open);
    const reach = PADS[g.side].map((inst, f) => (inst >= 0 && open[inst] ? f : -1)).filter((f) => f >= 0);
    if (offer.run < PAD_STEPS[n]) half++;
    if (!c) {
      uncut++;
      if (CUT.on[n] && reach.length > 1) cutBad++;
      if (mixAt(n, launch, 0, open).soon >= 0 || mixAt(n, launch, g.tip, open).at >= 0) cutBad++;
      continue;
    }
    cuts++;
    warn = Math.min(warn, c.dark);
    if (!CUT.on[n] || n < LESSON || n === BREATHER || !open[c.hole] || reach.length < 2 || PADS[g.side][reach[0]] !== c.hole || c.dark !== padStep(g, reach[0]) + CUT.late) cutBad++;
    const a = mixAt(n, launch, 0, open), b = mixAt(n, launch, c.dark - 1, open), d = mixAt(n, launch, c.dark, open), z = mixAt(n, launch, g.end, open);
    if (a.at >= 0 || a.soon !== c.hole || b.at >= 0 || b.soon !== c.hole || d.at !== c.hole || z.at !== c.hole) cutBad++;
  }
  console.log(`  the mixer cut (the level and 8 days, every set of open instruments): ${cuts} letters with a cut, ${uncut} without (the lesson, the breather, or one instrument left on the board); ${cutBad} break its rule; the blink is seen at least ${sec(warn)} s before the dark; letters whose roomiest stretch is under a whole pad: ${half}`);
  if (cutBad || half) fail('beat: the mixer cut does not behave');
  for (let n = 0; n < LETTERS; n++) if (CUT.on[n] !== cut[n] > 0) fail(`beat letter ${n + 1}: the mixer ${CUT.on[n] ? 'never turns a sleeve away' : 'turns sleeves away'}`);
  // (d) THE MARGIN. The tightest case of the level and of the first eight days, over every letter x set of open instruments
  let tight = 9999, tightRun = 9999, dayTight = 9999, dayRun = 9999;
  for (let n = 0; n < LETTERS; n++) for (const open of masks) {
    const o = throwFor(w, n, open).offer;
    tight = Math.min(tight, o.fair); tightRun = Math.min(tightRun, o.run);
    for (let day = 0; day < 8; day++) { const d = throwFor(w, n, open, seedOf(day)).offer; dayTight = Math.min(dayTight, d.fair); dayRun = Math.min(dayRun, d.run); }
  }
  console.log(`  the margin: the level's tightest case offers ${sec(tight)} s (${tight} steps; the rule asks ${FAIR}), its shortest unbroken stretch ${sec(tightRun)} s (the rule asks ${sec(FAIR_RUN)} s); over eight days ${sec(dayTight)} s (${dayTight} steps) and ${sec(dayRun)} s`);
  if (tight < FAIR + 3 || dayTight < FAIR + 3) fail(`beat: the tightest case has ${Math.min(tight, dayTight)} steps: no margin over the rule (wanted at least ${FAIR + 3})`);
  if (tightRun < FAIR_RUN + 3 || dayRun < FAIR_RUN + 3) fail(`beat: the shortest unbroken stretch is ${Math.min(tightRun, dayRun)} steps: on the floor (${FAIR_RUN})`);
  // (e) THE FLIP IS A CHOICE: the instruments one letter offers a window of 0.15 s or more to. And THE DAYS DIFFER: how
  // many letters outside the lesson a day throws with another script than the level's (about two thirds must)
  const offered = [];
  let two = 0, total = 0;
  for (let n = 0; n < LETTERS; n++) for (const open of masks) {
    const ends = lookAt(w, n, open).ends;
    const per = Array(HOLES).fill(0);
    for (let t = REACT; t < ends.length - 80; t++) if (ends[t].kind === 'in') per[ends[t].hole]++;
    const k = per.filter((x) => x >= FAIR_RUN).length;
    if (open.filter((o) => o).length > 1) { total++; if (k > 1) two++; }
    if (open.every((o) => o)) {
      offered.push(k);
      if (k < 2) fail(`beat letter ${n + 1}: with all open only ${k} instrument is on offer: no choice`);
    }
  }
  let differ = 0, free = 0;
  for (let day = 0; day < 8; day++) for (let n = LESSON; n < LETTERS; n++) { free++; if (dailyThrow(w, n, seedOf(day)).vx !== w.throws[n].vx) differ++; }
  console.log(`  the choice: instruments one letter reaches with all open, letter 1..10: ${offered.join(' ')}; with two or more still open, two or more are on offer in ${two} of ${total} cases; over eight days ${differ} of ${free} letters outside the lesson are thrown with another script than the level's`);
  if (differ < free * 0.66) fail(`beat: only ${differ} of ${free} day letters differ from the level's own (about two thirds must)`);
  // (f) THE THUMBS THAT DO NOT CHOOSE. The one that fires at the first chance (0.20 s after the first window opens)
  // MUST NOT BEAT CHANG'AN'S: what made Steam City easy. And "TAKE THE FIRST LIT PAD" MUST NOT BE THE BEST PLAN: the
  // thumb that aims by eye at the middle of the first window of 0.15 s or more, whatever comes after, against the one
  // that aims at the roomiest (who has picked his instrument), at the same timing noise
  const firstOf = new Map();
  const firstPad = (sd) => (n, v, g) => {
    let at = firstOf.get(v);
    if (at === undefined) {
      at = -1;
      for (let t = REACT; t < v.steps && at < 0; t++) {
        if (v.ends[t].kind !== 'in') continue;
        let e = t;
        while (e < v.steps && v.ends[e].kind === 'in') e++;
        if (e - t >= FAIR_RUN) at = (t + e) / 2;
        t = e;
      }
      firstOf.set(v, at);
    }
    return at < 0 ? -1 : Math.max(0, Math.round(at + (g() * sd) / STEP));
  };
  const react = ladder.beat[0], shown = watcher('beat', 0.12, 0.04, 400), shownEarth = watcher('earth', 0.12, 0.04, 400);
  const NOISE = [0.08, 0.12];
  const firstBeat = NOISE.map((sd, k) => thumbRounds('beat', firstPad(sd), ROUNDS5, 555 + k).delivered);
  const firstEarth = NOISE.map((sd, k) => thumbRounds('earth', firstPad(sd), ROUNDS5, 555 + k).delivered);
  const roomy = NOISE.map((sd, k) => thumbRounds('beat', aim(sd), ROUNDS5, 655 + k).delivered);
  console.log(`  the thumb that fires at the first chance (0.20 s, +-0.06): ${react.delivered.toFixed(2)} of 10 (Chang'an ${ladder.earth[0].delivered.toFixed(2)}, Steam City ${ladder.steam[0].delivered.toFixed(2)}, the Moon ${ladder.moon[0].delivered.toFixed(2)}); per letter (percent) ${react.per.map((x) => (x * 100).toFixed(0)).join(' ')}; one shown every window who is quicker than a person (0.12 s, +-0.04), level only: ${shown.delivered.toFixed(1)} (Chang'an ${shownEarth.delivered.toFixed(1)})`);
  console.log(`  the thumb that takes the first lit pad by eye (+-0.08 / 0.12 s): ${firstBeat.map((x) => x.toFixed(2)).join(' / ')} (the same thumb in Chang'an ${firstEarth.map((x) => x.toFixed(2)).join(' / ')}); the one that picks the roomiest: ${roomy.map((x) => x.toFixed(2)).join(' / ')}`);
  if (react.delivered >= ladder.earth[0].delivered) fail(`beat: flipping at the first chance delivers ${react.delivered.toFixed(2)}: it beats Chang'an's (${ladder.earth[0].delivered.toFixed(2)})`);
  NOISE.forEach((sd, k) => { if (firstBeat[k] > roomy[k] - 0.3) fail(`beat: at +-${sd} s taking the first lit pad delivers ${firstBeat[k].toFixed(2)} against ${roomy[k].toFixed(2)} for the roomiest: the choice of instrument does not matter`); });
  // (g) the counting thumb and the blind one, on whole rounds
  const roundsOf = (count, rseed, choose) => {
    const r = rng(rseed);
    let delivered = 0;
    for (let k = 0; k < count; k++) {
      let open = all.slice();
      const s = emptyScore();
      let combo = 0, fresh = false;
      for (let i = 0; i < LETTERS; i++) {
        const n = slotOf(i, fresh);
        const v = lookAt(w, n, open);
        const e = v.ends[choose(v, r)] ?? v.none;
        const t = tally(s, combo, open, e);
        combo = t.combo; open = t.open; fresh = t.flushed;
      }
      delivered += s.delivered;
    }
    return delivered / count;
  };
  let fixed = 0, fixedAt = 0;
  for (let t = 0; t < 600; t++) { const d = roundsOf(1, 1, () => t); if (d > fixed) { fixed = d; fixedAt = t; } }
  const blind = roundsOf(1500, 99, (v, r) => Math.floor(r() * v.steps));
  console.log(`  the same tap step on all ten letters delivers at most ${fixed} of 10 (at ${sec(fixedAt)} s); a blind tap at any moment of the flight: ${blind.toFixed(1)} of 10; by eye, first day: ${ladder.beat.first.delivered.toFixed(1)}; practised (+-0.06 s): ${ladder.beat[1].delivered.toFixed(1)}`);
  if (fixed > 3) fail(`beat: tapping at ${sec(fixedAt)} s on every letter delivers ${fixed}: the level can be counted off`);
  if (blind > ladder.beat.first.delivered - 1) fail('beat: a blind tap is within one letter of a first-day player by eye');
  // (h) THE ROUND: how long ten letters last, by the rules' own steps (each flight and the pause before the next throw):
  // never tapped, and tapped in the middle of the roomiest window with every letter going in
  let idle = 0, played = 0;
  {
    let open = all.slice(), fresh = false, reopened = false, combo = 0;
    const s = emptyScore();
    for (let i = 0; i < LETTERS; i++) {
      idle += throwFor(w, i, all).offer.steps + (i ? w.gap[0] : 0);
      const n = slotOf(i, fresh), v = lookAt(w, n, open);
      const f = flight(w, n, throwFor(w, n, open).launch, v.best + (v.len >> 1), open);
      played += f.steps + (i ? w.gap[reopened ? 1 : 0] : 0);
      const t = tally(s, combo, open, f.end);
      combo = t.combo; open = t.open; fresh = t.flushed;
      if (t.flushed) reopened = true;
    }
    if (s.delivered !== LETTERS) fail('beat: a tap in the middle of the roomiest window does not deliver');
  }
  console.log(`  a round by the rules' own steps: ${sec(played)} s with every letter flipped in the middle of its roomiest window, ${sec(idle)} s if nobody ever taps`);
  if (played * STEP > 33) fail(`beat: a played round lasts ${sec(played)} s (about 32 at most)`);
  if (idle * STEP > 40.5) fail(`beat: a round nobody taps lasts ${sec(idle)} s (about 40 at most)`);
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
