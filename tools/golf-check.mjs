#!/usr/bin/env node
// Proves every hole: the fewest throws by search, the referee's replay of that answer, the stated
// par held against a thumb that knows the way but shakes, at least two different ways within par + 1
// on a hole with a bag, the stamp obtainable WITHIN par by a line a thumb can repeat, no hole in one
// on a hole that is meant to be a plan, and a first hole that a beginner's first pull can win.
// Then the sample rounds the board is seeded with: each must be a legal round under this ENGINE, the
// delivered ones accepted by the referee, and no result text may give a route away.
//   node tools/run-ts.mjs tools/golf-check.mjs [hole id]
import { ENGINE, HOLES, PLACES, PULL, armOf, fly, hand, judge, offered, solve } from '../src/game/golf.ts';
import { pack, retrace, shareText, tiles, unpack } from '../src/game/record.ts';
import { SAMPLES } from '../src/game/samples.ts';

const show = (p, way) => way.map((k) => `${k.c} ${Math.round((Math.atan2(-k.vy, k.vx) * 180) / Math.PI)}deg ${Math.round((Math.hypot(k.vx, k.vy) / armOf(p)) * 100)}%`).join(' -> ');
const rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const gauss = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
const SD_DEG = 3, SD_POW = 0.04; // the thumb: how far a throw lands from the one that was meant
const stroke = (c, arm, deg, pw) => { const a = (deg * Math.PI) / 180; return { c: c.id, vx: Math.cos(a) * arm * pw, vy: -Math.sin(a) * arm * pw }; };

/**
 * A known line, moved throw by throw to the widest throw that reaches the same places (and takes the
 * same stamps, when `stamps` is set), and how often a shaking thumb repeats each throw.
 */
const steady = (h, s, stamps = false) => {
  const p = PLACES[h.place]; const arm = armOf(p);
  let at = { x: h.start.x, y: h.start.y, hang: false };
  const rates = []; const way = []; const sizes = [];
  for (let i = 0; i < s.way.length; i++) {
    const c = offered(h).find((k) => k.id === s.way[i].c); const goal = s.spots[i]; const o = hand(at);
    const o0 = hand(i === 0 ? { x: h.start.x, y: h.start.y, hang: false } : s.spots[i - 1]); // the stamps this throw took on the line as it was found
    const need = stamps ? fly(h, c, { x: o0.x, y: o0.y, vx: s.way[i].vx, vy: s.way[i].vy }, null).got : [];
    const good = (deg, pw) => {
      if (pw <= 0.02 || pw > 1) return null;
      const a = (deg * Math.PI) / 180;
      const out = fly(h, c, { x: o.x, y: o.y, vx: Math.cos(a) * arm * pw, vy: -Math.sin(a) * arm * pw }, null);
      if (need.some((n) => !out.got.includes(n))) return null;
      if (!goal) return out.end === 'in' ? out : null;
      return out.end === 'rest' && out.hang === goal.hang && Math.abs(out.x - goal.x) < 1.5 && Math.abs(out.y - goal.y) < 0.6 ? out : null;
    };
    const cands = []; let size = 0;
    for (let deg = 0; deg < 360; deg += 3) for (let pw = 0.1; pw <= 1.001; pw += 0.03) {
      if (!good(deg, pw)) continue;
      size++;
      let n = 0;
      for (const [dd, dp] of [[-3, 0], [3, 0], [0, -0.04], [0, 0.04], [-3, -0.04], [3, 0.04], [-3, 0.04], [3, -0.04]]) if (good(deg + dd, Math.min(1, pw + dp))) n++;
      cands.push({ deg, pw, n });
    }
    sizes.push(size);
    cands.sort((a, b) => b.n - a.n);
    let best = null;
    for (const k of cands.slice(0, 4)) {
      const r = rng(7 + i); let hit = 0;
      // a pull past the end of the band is still a full throw, so power is capped, not thrown away
      for (let j = 0; j < 150; j++) if (good(k.deg + gauss(r) * SD_DEG, Math.min(1, k.pw + gauss(r) * SD_POW))) hit++;
      if (!best || hit > best.hit) best = { ...k, hit };
    }
    if (!best) { rates.push(0); way.push(s.way[i]); if (goal) at = goal; continue; }
    way.push(stroke(c, arm, best.deg, best.pw));
    rates.push(best.hit / 150);
    const out = good(best.deg, best.pw);
    if (goal && out) at = { x: out.x, y: out.y, hang: out.hang };
  }
  return { way, rates, sizes, thumb: rates.reduce((t, r) => t + 1 / Math.max(0.05, r), 0) };
};

/**
 * Every way in, up to `depth` throws, gathered into routes: the same carriers in the same order by way
 * of the same resting places (to within a few cells). The widest routes come first.
 */
const routes = (h, depth) => {
  const p = PLACES[h.place]; const arm = armOf(p); const cs = offered(h);
  const PW = [0.1, 0.18, 0.26, 0.34, 0.42, 0.5, 0.6, 0.7, 0.8, 0.9, 1];
  const sig = (at) => `${Math.round(at.x / 3)}:${Math.round(at.y / 2)}${at.hang ? 'h' : ''}`;
  const want = h.stamps?.length ?? 0;
  let frontier = [{ at: { x: h.start.x, y: h.start.y, hang: false }, way: [], spots: [], left: h.hand ? { ...h.hand } : null, sigs: [], got: [] }];
  const groups = new Map();
  for (let d = 1; d <= depth; d++) {
    const next = new Map();
    for (const n of frontier) {
      const o = hand(n.at);
      for (const c of cs) if (!n.left || (n.left[c.id] ?? 0) > 0) for (let deg = 0; deg < 360; deg += 5) for (const pw of PW) {
        const s = stroke(c, arm, deg, pw);
        const out = fly(h, c, { x: o.x, y: o.y, vx: s.vx, vy: s.vy }, null);
        const way = [...n.way, s];
        const got = [...new Set([...n.got, ...out.got])].sort();
        if (out.end === 'in') {
          const stamped = want > 0 && got.length >= want;
          const key = `${way.map((k) => k.c).join('>')} via ${n.sigs.join(' | ') || 'nothing'}${stamped ? ' +stamp' : ''}`;
          const g = groups.get(key) ?? { key, n: 0, d, stamped, order: way.map((k) => k.c).join('>'), lines: [] };
          g.n++; g.lines.push({ way, spots: n.spots });
          groups.set(key, g);
          continue;
        }
        if (out.end !== 'rest') continue;
        const at = { x: out.x, y: out.y, hang: out.hang };
        const key = `${way.map((k) => k.c).join('>')}|${[...n.sigs, sig(at)].join('|')}|${got.join('')}`;
        if (next.has(key)) continue;
        next.set(key, { at, way, got, spots: [...n.spots, at], left: n.left ? { ...n.left, [c.id]: n.left[c.id] - 1 } : null, sigs: [...n.sigs, sig(at)] });
      }
    }
    frontier = [...next.values()].slice(0, 400);
  }
  return [...groups.values()].sort((a, b) => a.d - b.d || b.n - a.n);
};

let bad = 0;
const fail = (h, msg) => { console.log(`${h.id.padEnd(8)} FAIL: ${msg}`); bad++; };
const pad = ''.padEnd(8);
const pct = (r) => Math.round(r * 100) + '%';
const only = process.argv[2];
for (const h of HOLES) {
  if (only && h.id !== only) continue;
  const t0 = Date.now();
  const p = PLACES[h.place];
  if (!h.twist) fail(h, 'no twist: every hole needs one thing that goes against instinct');
  if (!h.ask || !h.nudge) fail(h, 'no opening question or no first hint');
  const s = solve(h, 4);
  if (!s) { fail(h, 'no solution within 4 throws'); continue; }
  const v = judge({ v: ENGINE, hole: h.id, strokes: s.way, says: '' });
  if (!v.ok) fail(h, `the referee rejects the solver's answer: ${v.why}`);
  if (h.best !== s.par) fail(h, `the fewest throws written in the hole (${h.best}) is not what the solver finds (${s.par})`);
  const ms = Date.now() - t0;
  console.log(`${h.id.padEnd(8)} fewest ${s.par}  (${show(p, s.way)})  referee: ${v.ok ? 'accepts' : 'REJECTS'}  [${s.tried} throws searched, ${ms} ms]`);

  // how forgiving is the first throw: share of single throws that go straight in or are lost, per carrier (fine grid)
  const from = hand({ x: h.start.x, y: h.start.y, hang: false }); const direct = {}; const gone = {}; let aces = 0;
  for (const c of offered(h)) { let n = 0, hit = 0, lost = 0; for (let deg = 0; deg < 360; deg += 2) for (let pw = 0.06; pw <= 1.001; pw += 0.02) { n++; const k = stroke(c, armOf(p), deg, pw); const e = fly(h, c, { x: from.x, y: from.y, vx: k.vx, vy: k.vy }, null).end; if (e === 'in') hit++; if (e === 'lost') lost++; } direct[c.id] = ((100 * hit) / n).toFixed(1) + '%'; gone[c.id] = ((100 * lost) / n).toFixed(1) + '%'; aces += hit; }
  console.log(`${pad} first throw: goes straight in ${JSON.stringify(direct)}, is lost ${JSON.stringify(gone)}`);
  if (h.hand && aces > 0) fail(h, 'a hole with a rationed bag is meant to be a plan, but a single throw from the start can go in');
  if (aces > 0 && h.best !== 1) fail(h, 'a single throw goes in on the fine grid, but the solver did not find it');

  // the ways in: par is held against the steadiest of them, and a hole with a bag needs two that differ
  const all = routes(h, Math.min(4, h.par + 1));
  const within = all.filter((g) => g.d <= h.par);
  let st = null; let stOf = null;
  for (const g of within.slice().sort((a, b) => b.n - a.n).slice(0, 8)) {
    const k = steady(h, g.lines[Math.floor(g.lines.length / 2)]);
    if (!st || k.thumb < st.thumb) { st = k; stOf = g; }
  }
  if (!st) { fail(h, 'no line within par on the coarse grid'); continue; }
  const sv = judge({ v: ENGINE, hole: h.id, strokes: st.way, says: '' });
  if (!sv.ok) fail(h, `the referee rejects the steady line: ${sv.why}`);
  console.log(`${pad} steady line: ${show(p, st.way)}  a shaking thumb repeats each throw ${st.rates.map(pct).join(', ')}  -> about ${st.thumb.toFixed(1)} throws; stated par ${h.par}`);
  if (h.par > h.best) {
    // under par exists: how risky is it? (it may be thin, that is what makes it a birdie)
    let low = null;
    for (const g of all.filter((k) => k.d === h.best).sort((a, b) => b.n - a.n).slice(0, 6)) { const k = steady(h, g.lines[Math.floor(g.lines.length / 2)]); if (!low || k.thumb < low.thumb) low = k; }
    if (low) console.log(`${pad} under par: ${show(p, low.way)}  thumb ${low.rates.map(pct).join(', ')}  -> about ${low.thumb.toFixed(1)} throws`);
    if (low && Math.round(low.thumb) <= h.best) fail(h, `a thumb makes ${h.best} as a matter of course: par ${h.par} is too soft`);
  }
  if (h.par < h.best) fail(h, `par ${h.par} is below the fewest throws there are (${h.best})`);
  if (Math.round(st.thumb) > h.par) fail(h, `par ${h.par} is below what a good thumb makes (about ${st.thumb.toFixed(1)})`);
  if (h.par > h.best + 1) fail(h, `par ${h.par} is more than one above the fewest (${h.best})`);
  if (h.hand && Object.keys(h.hand).length < 2) fail(h, 'a rationed bag needs two kinds of carrier');
  // two routes differ when the carriers differ, or the first resting place is somewhere else altogether
  const kinds = new Map();
  for (const g of all) { const first = g.key.replace(' +stamp', '').split(' via ')[1].split(' | ')[0]; const k = `${g.order} by ${first}`; if (!kinds.has(k)) kinds.set(k, g); }
  const orders = [...new Set(all.map((g) => `${g.order} (${g.d})`))];
  const ordersInPar = new Set(within.map((g) => g.order));
  console.log(`${pad} ways in within par + 1: ${orders.join(', ')}; different carrier orders within par: ${ordersInPar.size}`);
  if (h.hand && new Set(all.map((g) => g.order)).size < 2) fail(h, 'only one order of carriers gets there within par + 1: a hole with a bag needs a second real route');
  // the second-widest route within par + 1 that does not use the same carriers in the same order: is it playable?
  if (h.hand) {
    let k = null;
    for (const g of all.filter((x) => x.order !== stOf.order).sort((a, b) => a.d - b.d || b.n - a.n).slice(0, 6)) { const t = steady(h, g.lines[Math.floor(g.lines.length / 2)]); if (!k || t.thumb < k.thumb) k = t; }
    if (k) {
      console.log(`${pad} second route: ${show(p, k.way)}  thumb ${k.rates.map(pct).join(', ')}  -> about ${k.thumb.toFixed(1)} throws`);
      if (Math.round(k.thumb) > h.par + 1) fail(h, 'the second route is too thin for a thumb to hold within par + 1');
    }
  }

  if (h.stamps?.length) {
    const t1 = Date.now();
    const w = solve(h, h.par, true) ?? solve(h, Math.min(5, h.par + 1), true, undefined, 10);
    if (!w) { fail(h, 'a stamp cannot be had within par + 1'); continue; }
    const wv = judge({ v: ENGINE, hole: h.id, strokes: w.way, says: '' });
    if (!wv.ok || wv.stamps < h.stamps.length) fail(h, 'the referee does not confirm the stamp line');
    // the steadiest of the lines that take it: the solver's own, or the widest few the route search found
    let k = steady(h, w, true);
    for (const g of all.filter((x) => x.stamped && x.d <= w.par).sort((a, b) => b.n - a.n).slice(0, 8)) { const t = steady(h, g.lines[Math.floor(g.lines.length / 2)], true); if (Math.min(...t.rates) > Math.min(...k.rates)) k = t; }
    const kv = judge({ v: ENGINE, hole: h.id, strokes: k.way, says: '' });
    console.log(`${pad} with every stamp: ${w.par} throws (${show(p, k.way)})  thumb ${k.rates.map(pct).join(', ')}; smallest window ${Math.min(...k.sizes)} points of the 3deg x 3% grid  [${Date.now() - t1} ms]`);
    if (w.par > h.par) fail(h, `the stamp costs a throw over par (${w.par} against par ${h.par}): it must be a cleverer line, not a tax`);
    if (!kv.ok || kv.stamps < h.stamps.length) fail(h, 'the referee does not confirm the steady stamp line');
    if (Math.min(...k.rates) < 0.5) fail(h, 'the stamp line has a throw a thumb repeats less than half the time');
    // and it must not be free: the plainest line within par should miss it
    const plain = judge({ v: ENGINE, hole: h.id, strokes: st.way, says: '' });
    console.log(`${pad} the steady line takes ${plain.ok ? plain.stamps : '?'} of ${h.stamps.length} stamps${plain.ok && plain.stamps >= h.stamps.length ? ' (the stamp is on the plain line)' : ''}`);
  }

  if (h === HOLES[0]) {
    // the first hole: what a beginner does. The demo finger pulls 110 px at 45 degrees; PULL says how a pull becomes a throw.
    const c = offered(h)[0]; const arm = armOf(p);
    const tryIt = (deg, px, sdDeg, sdPx, seed) => { const r = rng(seed); let hit = 0; for (let j = 0; j < 400; j++) { const pull = Math.max(8, px + gauss(r) * sdPx); const k = stroke(c, arm, deg + gauss(r) * sdDeg, Math.min(1, pull / PULL.full) ** PULL.ease); if (fly(h, c, { x: from.x, y: from.y, vx: k.vx, vy: k.vy }, null).end === 'in') hit++; } return hit / 400; };
    const copy = tryIt(45, 110, 10, 20, 3); const timid = tryIt(45, 70, 10, 12, 4); const yank = tryIt(40, 170, 12, 20, 5); const flat = tryIt(15, 110, 8, 20, 6);
    console.log(`${pad} a beginner's first pull: copies the demo ${pct(copy)}, timid half pull ${pct(timid)}, full yank ${pct(yank)}, aims flat at the jar ${pct(flat)}`);
    if (copy < 0.7) fail(h, 'copying the demo finger wins less than 70% of the time');
    if (yank < 0.7) fail(h, 'a full yank wins less than 70% of the time');
  }
}

// The board's sample rounds (src/game/samples.ts): played by a script, and held to the same rules as a player's.
if (!only) {
  const words = [...new Set(Object.values(PLACES).flatMap((p) => p.carriers.flatMap((c) => [c.id, c.name.toLowerCase()])))];
  for (const h of HOLES) {
    const mine = SAMPLES.filter((k) => k.round.hole === h.id);
    let inJar = 0; let out = 0; const scores = new Set(); const pictures = new Set();
    for (const k of mine) {
      const t = retrace(k.round);
      const v = judge(k.round);
      if (!t.legal) { fail(h, `sample round of ${k.who} is not a legal round: ${t.why}`); continue; }
      if (t.delivered !== v.ok) fail(h, `sample round of ${k.who}: the referee and the retrace disagree`);
      if (v.ok && (v.throws !== t.throws || v.stamps !== t.stamps || v.lost !== t.lost)) fail(h, `sample round of ${k.who}: the referee counts it differently`);
      const back = unpack(JSON.parse(pack(k.round)));
      if (!back || JSON.stringify(retrace(back)) !== JSON.stringify(t)) fail(h, `sample round of ${k.who} does not survive being stored and read back`);
      if (k.round.says.length > 60) fail(h, `sample round of ${k.who}: the line on the letter is over 60 characters`);
      const text = shareText({ ...k.round, says: '' }, 0, 3, t).toLowerCase().replace(h.name.toLowerCase(), '').replace(PLACES[h.place].name.toLowerCase(), '');
      for (const w of words) if (new RegExp(`\\b${w}s?\\b`).test(text)) fail(h, `the result text of ${k.who}'s round names a carrier (${w}): it must not give the route away`);
      if (/[←→↑↓↗↘↙↖]|deg|%/.test(text)) fail(h, `the result text of ${k.who}'s round gives a direction or a strength`);
      if (t.delivered) inJar++; else out++;
      scores.add(`${t.delivered ? t.throws : 'out'}/${t.stamps}`); pictures.add(tiles(k.round, t));
    }
    console.log(`${h.id.padEnd(8)} samples: ${mine.length} rounds re-flown, ${inJar} delivered and accepted by the referee, ${out} real losses; ${scores.size} different scores, ${pictures.size} different pictures`);
    if (mine.length < 5) fail(h, 'fewer than five sample rounds for the board');
  }
}
console.log(bad ? `\n${bad} FAILED` : '\nall holes pass');
process.exit(bad ? 1 : 0);
