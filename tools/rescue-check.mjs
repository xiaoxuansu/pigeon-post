#!/usr/bin/env node
// Prototype B: for every world and launch, which pigeonhole a tap at each moment reaches.
//   node tools/run-ts.mjs tools/rescue-check.mjs
import { ORDER, RACK, WORLDS, flight } from '../src/game/rescue.ts';
const all = Array.from({ length: RACK.holes }, () => true);
let bad = 0;
for (const id of ORDER) {
  const w = WORLDS[id];
  w.launches.forEach((_, n) => {
    const none = flight(w, n, -1, all);
    let line = '';
    const win = Array.from({ length: RACK.holes }, () => 0);
    let total = 0;
    for (let t = 0; t <= 4.0001; t += 0.05) {
      const e = flight(w, n, t, all);
      line += e.kind === 'in' ? String(e.hole + 1) : e.where === 'ground' ? '_' : e.where === 'over' ? '^' : '.';
      if (e.kind === 'in') { win[e.hole] += 0.05; total += 0.05; }
    }
    const ok = none.kind === 'miss' && total >= 0.6 && win.filter((x) => x >= 0.1).length >= 3;
    if (!ok) bad++;
    console.log(`${id.padEnd(6)} throw ${n + 1}  no tap: ${none.kind === 'in' ? 'IN hole ' + (none.hole + 1) : none.where}  tap 0..4s: ${line}  open window ${total.toFixed(2)}s  per hole ${win.map((x) => x.toFixed(2)).join(' ')} ${ok ? '' : ' <-- TOO TIGHT'}`);
  });
}
console.log(bad ? `${bad} throws need tuning` : 'all throws fair');
process.exit(bad ? 1 : 0);
