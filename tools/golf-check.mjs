#!/usr/bin/env node
// Finds par for every hole by search and has the referee replay the answer.
//   node tools/run-ts.mjs tools/golf-check.mjs
import { ARM, ENGINE, HOLES, PLACES, fly, hand, judge, solve } from '../src/game/golf.ts';
let bad = 0;
for (const h of HOLES) {
  const t0 = Date.now();
  if (!h.twist) { console.log(`${h.id.padEnd(8)} HAS NO TWIST: every hole needs one thing that goes against instinct`); bad++; }
  const s = solve(h, 4);
  if (!s) { console.log(`${h.id.padEnd(8)} NO SOLUTION within 4 throws`); bad++; continue; }
  const v = judge({ v: ENGINE, hole: h.id, strokes: s.way, says: '' });
  const way = s.way.map((k) => `${k.c} ${Math.round((Math.atan2(-k.vy, k.vx) * 180) / Math.PI)}deg ${Math.round((Math.hypot(k.vx, k.vy) / ARM) * 100)}%`).join(' -> ');
  // how forgiving is the first throw: share of single throws that go straight in, per carrier
  const p = PLACES[h.place]; const from = hand({ x: h.start.x, y: h.start.y, hang: false }); const direct = {};
  for (const c of p.carriers) { let n = 0, hit = 0; for (let deg = 0; deg < 360; deg += 3) for (let pw = 0.1; pw <= 1.001; pw += 0.05) { n++; const a = deg * Math.PI / 180; if (fly(h, c, { x: from.x, y: from.y, vx: Math.cos(a) * ARM * pw, vy: -Math.sin(a) * ARM * pw }, null).end === 'in') hit++; } direct[c.id] = (100 * hit / n).toFixed(1) + '%'; }
  console.log(`${h.id.padEnd(8)} par ${s.par}  (${way})  referee: ${v.ok ? 'accepts' : 'REJECTS ' + v.why}  hole-in-one share: ${JSON.stringify(direct)}  [${s.tried} throws searched, ${Date.now() - t0} ms]`);
  if (!v.ok) bad++;
  if (h.par !== undefined && h.par !== s.par) { console.log(`${h.id.padEnd(8)} par written in the hole (${h.par}) is not what the solver finds (${s.par})`); bad++; }
  if (h.stamps?.length) { const w = solve(h, 5, true); console.log(`${h.id.padEnd(8)} with every stamp: ${w ? w.par + ' throws (' + w.way.map((k) => `${k.c} ${Math.round((Math.atan2(-k.vy, k.vx) * 180) / Math.PI)}deg ${Math.round((Math.hypot(k.vx, k.vy) / ARM) * 100)}%`).join(' -> ') + ')' : 'NOT POSSIBLE'}`); if (!w) bad++; }
}
process.exit(bad ? 1 : 0);
