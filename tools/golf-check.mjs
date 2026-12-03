#!/usr/bin/env node
// Proves every hole: the fewest throws by search, the referee's replay of that answer, the stated
// par held against a thumb that knows the way but shakes, every stamp obtainable, no hole in one
// on a hole that is meant to be a plan.
//   node tools/run-ts.mjs tools/golf-check.mjs
import { ENGINE, HOLES, PLACES, armOf, fly, hand, judge, offered, solve } from '../src/game/golf.ts';

const show = (p, way) => way.map((k) => `${k.c} ${Math.round((Math.atan2(-k.vy, k.vx) * 180) / Math.PI)}deg ${Math.round((Math.hypot(k.vx, k.vy) / armOf(p)) * 100)}%`).join(' -> ');
const rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const gauss = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
const SD_DEG = 3, SD_POW = 0.04; // the thumb: how far a throw lands from the one that was meant

/** The solver's answer, moved throw by throw to the widest line that reaches the same places, and how often a shaking thumb repeats each throw. */
const steady = (h, s) => {
  const p = PLACES[h.place]; const arm = armOf(p);
  let at = { x: h.start.x, y: h.start.y, hang: false };
  const rates = []; const way = [];
  for (let i = 0; i < s.way.length; i++) {
    const c = offered(h).find((k) => k.id === s.way[i].c); const goal = s.spots[i]; const o = hand(at);
    const good = (deg, pw) => {
      if (pw <= 0.02 || pw > 1) return null;
      const a = (deg * Math.PI) / 180;
      const out = fly(h, c, { x: o.x, y: o.y, vx: Math.cos(a) * arm * pw, vy: -Math.sin(a) * arm * pw }, null);
      if (!goal) return out.end === 'in' ? out : null;
      return out.end === 'rest' && out.hang === goal.hang && Math.abs(out.x - goal.x) < 1.5 && Math.abs(out.y - goal.y) < 0.6 ? out : null;
    };
    const cands = [];
    for (let deg = 0; deg < 360; deg += 3) for (let pw = 0.1; pw <= 1.001; pw += 0.03) {
      if (!good(deg, pw)) continue;
      let n = 0;
      for (const [dd, dp] of [[-3, 0], [3, 0], [0, -0.04], [0, 0.04], [-3, -0.04], [3, 0.04], [-3, 0.04], [3, -0.04]]) if (good(deg + dd, pw + dp)) n++;
      cands.push({ deg, pw, n });
    }
    cands.sort((a, b) => b.n - a.n);
    let best = null;
    for (const k of cands.slice(0, 4)) {
      const r = rng(7 + i); let hit = 0;
      for (let j = 0; j < 150; j++) if (good(k.deg + gauss(r) * SD_DEG, Math.min(1, k.pw + gauss(r) * SD_POW))) hit++;
      if (!best || hit > best.hit) best = { ...k, hit };
    }
    if (!best) { rates.push(0); way.push(s.way[i]); if (goal) at = goal; continue; }
    const a = (best.deg * Math.PI) / 180;
    way.push({ c: c.id, vx: Math.cos(a) * arm * best.pw, vy: -Math.sin(a) * arm * best.pw });
    rates.push(best.hit / 150);
    const out = good(best.deg, best.pw);
    if (goal && out) at = { x: out.x, y: out.y, hang: out.hang };
  }
  return { way, rates, thumb: rates.reduce((t, r) => t + 1 / Math.max(0.05, r), 0) };
};

let bad = 0;
const fail = (h, msg) => { console.log(`${h.id.padEnd(8)} FAIL: ${msg}`); bad++; };
for (const h of HOLES) {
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
  // how forgiving is the first throw: share of single throws that go straight in, per carrier (fine grid)
  const from = hand({ x: h.start.x, y: h.start.y, hang: false }); const direct = {}; let aces = 0;
  for (const c of offered(h)) { let n = 0, hit = 0; for (let deg = 0; deg < 360; deg += 2) for (let pw = 0.06; pw <= 1.001; pw += 0.02) { n++; const a = (deg * Math.PI) / 180; if (fly(h, c, { x: from.x, y: from.y, vx: Math.cos(a) * armOf(p) * pw, vy: -Math.sin(a) * armOf(p) * pw }, null).end === 'in') hit++; } direct[c.id] = ((100 * hit) / n).toFixed(1) + '%'; aces += hit; }
  if (h.hand && aces > 0) fail(h, 'a hole with a rationed bag is meant to be a plan, but a single throw from the start can go in');
  if (aces > 0 && h.best !== 1) fail(h, 'a single throw goes in on the fine grid, but the solver did not find it');
  const st = steady(h, s);
  const sv = judge({ v: ENGINE, hole: h.id, strokes: st.way, says: '' });
  if (!sv.ok) fail(h, `the referee rejects the steady line: ${sv.why}`);
  console.log(`${h.id.padEnd(8)} fewest ${s.par}  (${show(p, s.way)})  referee: ${v.ok ? 'accepts' : 'REJECTS'}  [${s.tried} throws searched, ${ms} ms]`);
  console.log(`${''.padEnd(8)} steady line: ${show(p, st.way)}  a shaking thumb repeats each throw ${st.rates.map((r) => Math.round(r * 100) + '%').join(', ')}  -> about ${st.thumb.toFixed(1)} throws; stated par ${h.par}; one-throw share ${JSON.stringify(direct)}`);
  if (h.par < h.best) fail(h, `par ${h.par} is below the fewest throws there are (${h.best})`);
  if (Math.round(st.thumb) > h.par) fail(h, `par ${h.par} is below what a good thumb makes (about ${st.thumb.toFixed(1)})`);
  if (h.par > h.best + 1) fail(h, `par ${h.par} is more than one above the fewest (${h.best})`);
  const kinds = new Set(s.way.map((k) => k.c));
  if (h.hand && Object.keys(h.hand).length < 2) fail(h, 'a rationed bag needs two kinds of carrier');
  if (h.stamps?.length) {
    const t1 = Date.now();
    const w = ms < 500 ? solve(h, 5, true) : (solve(h, 5, true, undefined, 10) ?? solve(h, 5, true)); // a coarser sweep where the search is slow
    console.log(`${''.padEnd(8)} with every stamp: ${w ? `${w.par} throws (${show(p, w.way)})` : 'NOT POSSIBLE'}; carriers on the fewest line: ${[...kinds].join(', ')}  [${Date.now() - t1} ms]`);
    if (!w) fail(h, 'a stamp cannot be had');
    else { const wv = judge({ v: ENGINE, hole: h.id, strokes: w.way, says: '' }); if (!wv.ok || wv.stamps < h.stamps.length) fail(h, 'the referee does not confirm the stamp line'); }
  }
}
console.log(bad ? `\n${bad} FAILED` : '\nall holes pass');
process.exit(bad ? 1 : 0);
