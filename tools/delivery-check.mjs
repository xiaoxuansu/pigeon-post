#!/usr/bin/env node
// Tests the referee without a browser: the same module the page and the server use.
//   npm exec esbuild -- tools/delivery-check.mjs --bundle --platform=node --format=esm | node --input-type=module
//   (or: node tools/run-ts.mjs tools/delivery-check.mjs [code])
//   node tools/delivery-check.mjs <code>     judge one delivery code
import { ENGINE, decode, encode, fly, towerLevel, verify } from '../src/game/delivery.ts';
import { KITE, LAUNCH, LETTER, MOVE } from '../src/game/physics.ts';

const L = towerLevel();
const MAX = LAUNCH.arm + MOVE.maxFall;
if (process.argv[2]) {
  const d = decode(process.argv[2]);
  console.log(d ? verify(L, d, MAX) : { ok: false, why: 'not a delivery code' });
  process.exit(0);
}
let failed = 0;
const check = (name, cond, extra = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`); if (!cond) failed++; };

// find one honest delivery: brazier and bellows on the top deck, thrown from beside them
const tools = [['brazier', 4, 10, 1], ['bellows', 5, 10, 1]];
const ts = tools.map(([kind, x, y, dir]) => ({ kind, x, y, dir }));
let good = null;
for (const kite of [0, 1]) for (let ang = 10; ang <= 85 && !good; ang += 1) for (const pw of [1, 0.9, 0.8, 0.7]) {
  const px = 4.5, py = 11, a = (ang * Math.PI) / 180;
  const m = [px + 0.3, py - 1.3, Math.cos(a) * LAUNCH.arm * pw, -Math.sin(a) * LAUNCH.arm * pw, kite, px, py];
  if (fly(L, ts, { x: m[0], y: m[1], vx: m[2], vy: m[3] }, kite ? KITE : LETTER, null) === 'in') { good = { v: ENGINE, t: tools, m, s: 'Sorry about the goose.' }; break; }
}
check('an honest delivery exists for the test', good !== null);
if (good) {
  const code = encode(good);
  const back = decode(code);
  check('a record survives encode and decode', JSON.stringify(back) === JSON.stringify(good), `${code.length} characters`);
  const v = verify(L, back, MAX);
  check('the referee accepts it', v.ok === true, JSON.stringify(v));
  const again = verify(L, decode(encode(good)), MAX);
  check('judging twice gives the same verdict', JSON.stringify(again) === JSON.stringify(v));
  const bad = (name, change, expect) => { const d = JSON.parse(JSON.stringify(good)); change(d); const r = verify(L, d, MAX); check(`rejects: ${name}`, r.ok === false && r.why.includes(expect), r.ok ? 'ACCEPTED' : r.why); };
  bad('a tool floating in mid-air', (d) => { d.t[0][2] = 8; }, 'cannot go');
  bad('a tool on top of the tower', (d) => { d.t[0][1] = 17; d.t[0][2] = 11; }, 'cannot go');
  bad('two tools on one spot', (d) => { d.t[1][1] = d.t[0][1]; }, 'one spot');
  bad('a throw from mid-air', (d) => { d.m[5] = 9.5; d.m[6] = 20; d.m[0] = 9.8; d.m[1] = 18.7; }, 'not standing');
  bad('mail leaving from beside the jar', (d) => { d.m[0] = 16.5; d.m[1] = 9; }, 'hand');
  bad('a superhuman throw', (d) => { d.m[2] *= 4; d.m[3] *= 4; }, 'harder');
  bad('a throw that misses', (d) => { d.m[2] = -d.m[2]; }, 'does not reach');
  bad('old flight rules', (d) => { d.v = 0; }, 'flight rules');
}
for (const junk of ['', 'hello', btoa('{}'), btoa(JSON.stringify({ v: 1, t: [['cannon', 1, 1, 1]], m: [1, 2, 3, 4, 0, 5, 6] })), btoa(JSON.stringify({ v: 1, t: [], m: [1, 2, 'x', 4, 0, 5, 6] }))]) check(`decode refuses junk (${junk.slice(0, 12) || 'empty'})`, decode(junk) === null);
console.log(failed ? `${failed} check(s) failed` : 'all checks passed');
process.exit(failed ? 1 : 0);
