#!/usr/bin/env node
// Proves every hole of Par Avion under the gentle rules: one throw, one tap, unlimited throws.
// For each hole:
//   - the ace: the solver finds a one-throw delivery and the referee accepts it;
//   - the first-timer: a thumb that aims roughly at the jar and taps at a random moment (or not at all)
//     delivers within 4 throws in at least 80% of rounds, and in under 30 seconds of play;
//   - no flight runs out the clock, and none lasts longer than a player will watch;
//   - no dead end: from every place such a player's mail came to rest, the jar can still be reached;
//   - the ace has room: a throw whose neighbours 4 degrees and 5 points of strength either way all
//     deliver too, each with a tap window of at least a quarter of a second;
//   - a pull dragged toward the jar (so thrown away from it) loses no mail, and the ace is never such a throw;
//   - the stamp is on a one-throw line, can be repeated, and is not on the plain ace;
//   - par lies between what the first-timer makes and what a thumb that has learned the tap makes,
//     and the first-timer does not ace a tap hole more than 6 times in 10.
// Then the sample rounds the board is seeded with: each must be a legal round under this ENGINE, the
// delivered ones accepted by the referee, and no result text may give a route away.
//   node tools/run-ts.mjs tools/golf-check.mjs [hole id]
import { ENGINE, HOLES, HZ, MAX_STEPS, PLACES, armOf, fly, judge, mouths, solve } from '../src/game/golf.ts';
import { pack, retrace, shareText, tiles, unpack } from '../src/game/record.ts';
import { SAMPLES } from '../src/game/samples.ts';
import { TEE, aceBox, aceMap, ballOf, naiveThrow, rng, timedThrow } from './golf-thumbs.mjs';

const NEED = { in4: 0.8, seconds: 30, window: 0.25 * HZ, longest: 9 };
const AIM_SECONDS = 2.5; // what a pull takes: look, drag, let go
const show = (p, k) => `${Math.round((Math.atan2(-k.vy, k.vx) * 180) / Math.PI)}deg ${Math.round((Math.hypot(k.vx, k.vy) / armOf(p)) * 100)}%${k.tap ? ` tap ${(k.tap / HZ).toFixed(2)}s` : ''}`;
const pct = (r) => Math.round(r * 100) + '%';

let bad = 0;
const fail = (h, msg) => { console.log(`${h.id.padEnd(8)} FAIL: ${msg}`); bad++; };
const pad = ''.padEnd(8);
const only = process.argv[2];
for (const h of HOLES) {
  if (only && h.id !== only) continue;
  const t0 = Date.now();
  const p = PLACES[h.place];
  const jar = mouths(h)[0];
  if (!h.twist || !h.ask || !h.nudge || !h.how || !h.story) fail(h, 'a hole needs its question, its hint, its trick, its tap sentence and its story');
  if (!jar) { fail(h, 'no jar'); continue; }
  if (HOLES.indexOf(h) === 0 && h.tap) fail(h, 'the first hole must be a plain throw: the tap is met on the second');
  if (HOLES.indexOf(h) > 0 && !h.tap) fail(h, 'every hole after the first has a tap');

  // the ace exists, and the referee agrees
  const s = solve(h, 1);
  if (!s) { fail(h, 'no one-throw delivery: every hole must have an ace'); continue; }
  const v = judge({ v: ENGINE, hole: h.id, strokes: s.way, says: '' });
  if (!v.ok) fail(h, `the referee rejects the solver's ace: ${v.why}`);
  console.log(`${h.id.padEnd(8)} ace by search: ${show(p, s.way[0])}  referee: ${v.ok ? 'accepts' : 'REJECTS'}  [${s.tried} throws searched]`);

  // the first-timer
  const N = 500; const r = rng(11); const hist = [0, 0, 0, 0, 0, 0, 0]; let seconds = 0; let slowest = 0; let lostN = 0; let longest = 0; let timeouts = 0; const lies = new Map();
  for (let n = 0; n < N; n++) {
    let at = TEE(h); let t = 0; let done = 0;
    for (let k = 1; k <= 6; k++) {
      const q = naiveThrow(h, at, r);
      t += AIM_SECONDS + q.out.steps / HZ; longest = Math.max(longest, q.out.steps);
      if (q.out.steps >= MAX_STEPS) timeouts++;
      if (q.out.end === 'in') { done = k; break; }
      if (q.out.end === 'lost') lostN++;
      else { at = { x: q.out.x, y: q.out.y, hang: q.out.hang }; const key = `${Math.round(at.x * 2) / 2},${Math.round(at.y * 2) / 2},${at.hang ? 1 : 0}`; if (!lies.has(key)) lies.set(key, at); }
    }
    hist[done ? done - 1 : 6]++;
    if (done && done <= 4) { seconds += t; slowest = Math.max(slowest, t); }
  }
  const in4 = (hist[0] + hist[1] + hist[2] + hist[3]) / N;
  const mean4 = seconds / Math.max(1, in4 * N);
  console.log(`${pad} first-timer (${N} rounds): in one ${pct(hist[0] / N)}, within two ${pct((hist[0] + hist[1]) / N)}, within four ${pct(in4)}; ${mean4.toFixed(1)} s of play on average, ${slowest.toFixed(1)} s at the slowest; ${lostN} throws lost; longest flight ${(longest / HZ).toFixed(1)} s`);
  if (in4 < NEED.in4) fail(h, `a first-timer delivers within four throws only ${pct(in4)} of the time (needs ${pct(NEED.in4)})`);
  if (mean4 > NEED.seconds) fail(h, `a first-timer's delivery takes ${mean4.toFixed(1)} s on average (needs under ${NEED.seconds})`);
  if (timeouts) fail(h, `${timeouts} flights never ended (something hovers or bounces for ever)`);
  if (longest / HZ > NEED.longest) fail(h, `a flight lasts ${(longest / HZ).toFixed(1)} s: nobody watches that long`);
  if (HOLES.indexOf(h) === 0 && hist[0] / N < 0.5) fail(h, 'on the first hole a first-timer should deliver with the first throw at least half the time');

  // no dead end: from wherever such a player's mail came to rest, one more throw (or two) can deliver
  let dead = 0; let two = 0;
  const spots = [...lies.values()].slice(0, 80);
  for (const at of spots) {
    const one = solve(h, 1, false, { at, got: [] }, 10);
    if (one) continue;
    two++;
    if (!solve(h, 2, false, { at, got: [] }, 15)) { dead++; if (dead <= 3) console.log(`${pad} dead end at ${at.x.toFixed(1)},${at.y.toFixed(1)}${at.hang ? ' (hanging)' : ''}`); }
  }
  console.log(`${pad} resting places seen: ${lies.size}; checked ${spots.length}: all but ${two} deliver with one more throw, ${dead} cannot deliver at all`);
  if (dead) fail(h, 'there is a resting place from which nothing can deliver');

  // the ace has room
  const map = aceMap(h);
  const box = aceBox(h, map, h.tap ? NEED.window : 1);
  const plainAces = [...map.values()].filter((k) => k.plain).length; const tapAces = [...map.values()].filter((k) => k.width > 0).length;
  if (!box) fail(h, `no ace with room: no throw whose neighbours (4 degrees, 5 points) all deliver${h.tap ? ' with a tap window of a quarter second' : ''}`);
  else console.log(`${pad} the ace with most room: ${box.deg}deg ${Math.round(box.pw * 100)}%${h.tap ? `, tap between ${(box.span[0] / HZ).toFixed(2)} and ${(box.span[1] / HZ).toFixed(2)} s; narrowest window among its neighbours ${(box.least / HZ).toFixed(2)} s` : ' (no tap)'}; grid throws that deliver: ${plainAces} untouched, ${tapAces} with a tap, of ${map.size}`);

  // dragged toward the jar: thrown away from it. Nothing may be lost that way, and the ace is never that way
  const toward = Math.sign(jar.x - h.start.x) || 1;
  if (Math.abs(jar.x - h.start.x) > 2) {
    let gone = 0; let n = 0;
    for (let deg = 0; deg < 360; deg += 10) for (const pw of [0.3, 0.6, 1]) {
      const ball = ballOf(h, TEE(h), deg, pw);
      if (ball.vx * toward >= 0) continue;
      n++;
      if (fly(h, ball, null, 0).end === 'lost') gone++;
    }
    console.log(`${pad} thrown away from the jar from the tee: ${gone} of ${n} lost`);
    if (gone) fail(h, 'a throw away from the jar can be lost: close that edge');
    if (box && Math.cos((box.deg * Math.PI) / 180) * toward <= 0) fail(h, 'the roomy ace is thrown away from the jar');
  }

  // the stamp: on a one-throw line, repeatable, and not on the plain ace
  if (h.stamps?.length) {
    let lines = 0; let bestLine = null;
    for (let deg = 0; deg <= 180; deg += 4) for (let pi = 2; pi <= 20; pi++) {
      const ball = ballOf(h, TEE(h), deg, pi * 0.05);
      const plain = fly(h, ball, null, 0);
      let w = 0;
      if (plain.end === 'in' && plain.got.length >= h.stamps.length) w = 9999;
      else if (h.tap) for (let t = 6; t < plain.steps; t += 6) { const o = fly(h, ball, null, t); if (o.end === 'in' && o.got.length >= h.stamps.length) w += 6; }
      if (w > 0) { lines++; if (!bestLine || w > bestLine.w) bestLine = { deg, pw: pi * 0.05, w }; }
    }
    const onAce = box ? (() => { const ball = ballOf(h, TEE(h), box.deg, box.pw); const o = fly(h, ball, null, h.tap && box.span ? Math.round((box.span[0] + box.span[1]) / 2) : 0); return o.got.length >= h.stamps.length; })() : false;
    console.log(`${pad} stamp: ${lines} grid throws take it and deliver in one${bestLine ? `; the roomiest ${bestLine.deg}deg ${Math.round(bestLine.pw * 100)}%${bestLine.w < 9999 ? ` with ${(bestLine.w / HZ).toFixed(2)} s of tap` : ' untouched'}` : ''}; on the roomy ace: ${onAce ? 'YES' : 'no'}`);
    if (lines < 3) fail(h, 'the stamp cannot be had on a one-throw delivery a thumb could repeat (fewer than 3 grid throws)');
    if (bestLine && bestLine.w < 0.1 * HZ) fail(h, 'the stamp line has less than a tenth of a second of tap');
    if (onAce) fail(h, 'the stamp is on the roomy ace: it must ask for a cleverer line or another tap');
    if (lines > 0.5 * Math.max(1, plainAces + tapAces)) fail(h, 'more than half of all one-throw deliveries take the stamp: it is free');
  }

  // par: between the first-timer and a thumb that has learned the tap (it aims no better, but when a throw
  // has a moment at which a tap delivers, its tap comes near the middle of it)
  {
    const r2 = rng(23); const M = 300; let total = 0; let aces = 0;
    for (let n = 0; n < M; n++) {
      let at = TEE(h); let k = 0;
      for (k = 1; k <= 8; k++) { const q = timedThrow(h, at, r2); if (q.out.end === 'in') break; if (q.out.end === 'rest') at = { x: q.out.x, y: q.out.y, hang: q.out.hang }; }
      total += k; if (k === 1) aces++;
    }
    const learned = total / M;
    const fresh = hist.reduce((t, c, i) => t + c * (i + 1), 0) / N;
    const mid = (learned + fresh) / 2;
    console.log(`${pad} throws on average: first-timer ${fresh.toFixed(2)}, a thumb that has learned the tap ${learned.toFixed(2)} (aces ${pct(aces / M)}); between them ${mid.toFixed(2)}; stated par ${h.par}  [${Date.now() - t0} ms]`);
    if (h.par < 2) fail(h, 'par is at least 2: one throw is the ace');
    if (Math.abs(mid - h.par) > 0.6) fail(h, `par ${h.par} is not what a decent thumb makes (${mid.toFixed(2)})`);
    if (h.tap && hist[0] / N > 0.6) fail(h, `a first-timer aces it ${pct(hist[0] / N)} of the time: the ace is no brag here`);
  }
}

// The board's sample rounds (src/game/samples.ts): played by a script, and held to the same rules as a player's.
if (!only) {
  const words = [...new Set(Object.values(PLACES).flatMap((p) => p.carriers.flatMap((c) => [c.id, ...c.name.toLowerCase().split(/[ ,]+/)])))].filter((w) => w.length > 2 && w !== 'on');
  for (const h of HOLES) {
    const mine = SAMPLES.filter((k) => k.round.hole === h.id);
    let inJar = 0; let out = 0; let tapped = 0; const scores = new Set(); const pictures = new Set();
    for (const k of mine) {
      const t = retrace(k.round);
      const v = judge(k.round);
      if (!t.legal) { fail(h, `sample round of ${k.who} is not a legal round: ${t.why}`); continue; }
      if (t.delivered !== v.ok) fail(h, `sample round of ${k.who}: the referee and the retrace disagree`);
      if (v.ok && (v.throws !== t.throws || v.stamps !== t.stamps || v.lost !== t.lost || v.steps !== t.steps || v.taps !== t.taps)) fail(h, `sample round of ${k.who}: the referee counts it differently`);
      const back = unpack(JSON.parse(pack(k.round)));
      if (!back || JSON.stringify(retrace(back)) !== JSON.stringify(t)) fail(h, `sample round of ${k.who} does not survive being stored and read back`);
      if (k.round.says.length > 60) fail(h, `sample round of ${k.who}: the line on the letter is over 60 characters`);
      const text = shareText({ ...k.round, says: '' }, 0, 3, t).toLowerCase().replace(h.name.toLowerCase(), '').replace(PLACES[h.place].name.toLowerCase(), '');
      for (const w of words) if (new RegExp(`\\b${w}s?\\b`).test(text)) fail(h, `the result text of ${k.who}'s round names the mail (${w}): it must not give the route away`);
      if (/[←→↑↓↗↘↙↖]|deg|%/.test(text)) fail(h, `the result text of ${k.who}'s round gives a direction or a strength`);
      if (t.delivered) inJar++; else out++;
      tapped += t.taps;
      scores.add(`${t.delivered ? t.throws : 'out'}/${t.stamps}/${t.steps}`); pictures.add(tiles(k.round, t));
    }
    console.log(`${h.id.padEnd(8)} samples: ${mine.length} rounds re-flown, ${inJar} delivered and accepted by the referee, ${out} given up; ${tapped} taps among them; ${scores.size} different results, ${pictures.size} different pictures`);
    if (mine.length < 5) fail(h, 'fewer than five sample rounds for the board');
    if (scores.size < Math.min(5, mine.length)) fail(h, 'the sample rounds do not differ enough: the board would be a wall of ties');
  }
}
console.log(bad ? `\n${bad} FAILED` : '\nall holes pass');
process.exit(bad ? 1 : 0);
