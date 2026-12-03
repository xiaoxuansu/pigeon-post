#!/usr/bin/env node
// Plays the board's sample rounds and writes them to src/game/samples.ts. Every round is PLAYED by a
// scripted thumb (tools/golf-thumbs.mjs) under the rules; run it again whenever ENGINE or a hole changes,
// then tools/golf-check.mjs, which re-flies them all.
//   node tools/run-ts.mjs tools/golf-samples.mjs
import { writeFileSync } from 'node:fs';
import { ENGINE, HOLES, HZ, fly, hand } from '../src/game/golf.ts';
import { TEE, aceBox, aceMap, ballOf, gauss, naiveAim, naiveThrow, rng, timedThrow } from './golf-thumbs.mjs';
const LINES = {
  'tang-1': ['Arrived before the tea went cold.', 'The banner did most of the work.', 'Postage due: one bun.', 'Tell the goose I said hello.', '', 'I aimed. Honest.', 'Is the jar meant to look at me like that'],
  'tang-2': ['The kite knows the way better than I do.', 'Hot air: finally useful.', 'Went in by the chimney like a burglar.', 'Send a taller courier.', 'Do not ask how many it took.', '', 'The tower won this one.'],
  'sea-1': ['Wish you were down here.', 'Bottles fall up. Nobody warned me.', 'Cut the stone, kept the string.', 'Slightly damp, sorry.', '', 'The fish read it first.', 'Sent from the ceiling, somehow'],
  'moon-1': ['Miles and miles.', 'Braked. On purpose.', 'Took the long way round the dark.', 'Nothing floats here. I checked twice.', 'One small tap for a pigeon.', '', 'The crater has my letters. All of them.'],
  'tang-3': ['Mind the curtain.', 'Two winds, one opinion each.', 'Opened it late. Like everything else.', 'Swept in with the dust.', '', 'The high wind sent it back unread.', 'Is this the right arcade'],
  'sea-2': ['Found the wreck. The wreck found me.', 'Up, over, glug.', 'Pulled the cork like bad news.', 'If found, please write back.', 'The tide and I are not speaking.', '', 'Still down here. Send bottles.'],
  'moon-2': ['Off the wall, as planned. Mostly.', 'The rock gave it back.', 'Delivered to my own cellar.', 'I live upstairs from the jar, it turns out.', '', 'Bounced it. Meant to.', 'It went the other way first'],
};
const WHO = ['Heron', 'Magpie', 'Wren', 'Crane', 'Plover', 'Swift', 'Rook'];
const q3 = (v) => Math.round(v * 1000) / 1000;
const out = [];
for (const h of HOLES) {
  const map = aceMap(h); const box = aceBox(h, map, h.tap ? 0.25 * HZ : 1);
  WHO.forEach((who, wi) => {
    const r = rng(1000 + HOLES.indexOf(h) * 37 + wi * 101);
    let at = TEE(h); const strokes = [];
    const cap = who === 'Rook' ? 5 : 9;
    for (let k = 0; k < cap; k++) {
      let q;
      if (k === 0 && box && (who === 'Heron' || who === 'Magpie' || who === 'Wren')) {
        // knows the roomy line, and shakes on it
        const deg = box.deg + gauss(r) * (who === 'Heron' ? 2 : 4); const pw = Math.min(1, Math.max(0.1, box.pw + gauss(r) * (who === 'Heron' ? 0.025 : 0.05)));
        const ball = ballOf(h, at, deg, pw); const mid = box.span ? (box.span[0] + box.span[1]) / 2 : 0;
        q = { ball, tap: h.tap ? Math.max(1, Math.round(mid + gauss(r) * (who === 'Heron' ? 0.05 : 0.12) * HZ)) : 0 };
      } else if (who === 'Rook' || who === 'Swift' || (who === 'Crane' && k === 0)) q = naiveThrow(h, at, r);
      else q = timedThrow(h, at, r);
      const o = hand(at); const vx = q3(q.ball.vx); const vy = q3(q.ball.vy);
      const res = fly(h, { x: o.x, y: o.y, vx, vy }, null, q.tap);
      strokes.push(res.tapped ? { c: h.mail, vx, vy, tap: q.tap } : { c: h.mail, vx, vy });
      if (res.end === 'in') break;
      if (res.end === 'rest') at = { x: res.x, y: res.y, hang: res.hang };
    }
    out.push({ who, round: { v: ENGINE, hole: h.id, says: LINES[h.id][wi], strokes } });
  });
}
const lit = (s) => `{ c: '${s.c}', vx: ${s.vx}, vy: ${s.vy}${s.tap ? `, tap: ${s.tap}` : ''} }`;
const body = out.map((k) => `  { who: '${k.who}', round: { v: ${k.round.v}, hole: '${k.round.hole}', says: ${JSON.stringify(k.round.says)}, strokes: [${k.round.strokes.map(lit).join(', ')}] } },`).join('\n');
writeFileSync(new URL('../src/game/samples.ts', import.meta.url), `// Par Avion: sample rounds, for the board until there is a server with real players behind it.
// Every one of these was PLAYED, not written: tools/golf-samples.mjs had scripted thumbs
// (tools/golf-thumbs.mjs) throw them under the rules in ./golf.ts. Three of the players know the roomy line and shake on it; two aim like a
// first-timer but have learned the tap; two tap whenever they feel like it, and one of those (Rook) gives
// up after five throws. tools/golf-check.mjs re-flies them all and fails if one is not a legal round
// under the current ENGINE.
// They are SAMPLES. The page says so wherever one is shown; they are never passed off as people.
import type { Round } from './golf';

export type Sample = { who: string; round: Round };
export const SAMPLES: Sample[] = [
${body}
];
`);
console.log('wrote', out.length, 'rounds');
