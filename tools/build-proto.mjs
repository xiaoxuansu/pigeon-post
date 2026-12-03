#!/usr/bin/env node
// Bundles the grey-box playtest into one self-contained HTML page.
//   node tools/build-proto.mjs <out.html>
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = process.argv[2];
if (!out) {
  console.error('usage: node tools/build-proto.mjs <out.html>');
  process.exit(2);
}
const js = execFileSync(
  join(ROOT, 'node_modules/.bin/esbuild'),
  ['src/proto/main.ts', '--bundle', '--format=iife', '--minify', '--loader:.room=text', '--target=es2020'],
  { cwd: ROOT, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 }
);
let report = '';
try {
  report = execFileSync('node', ['tools/roomcheck.mjs', 'src/game/rooms/tang_huaqing_1.room'], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
} catch (e) {
  report = String(e.stdout ?? '');
}
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const rowsHtml = [...report.matchAll(/letterbox (\w): fed from \((\d+),(\d+)\) — ([^\n]+)\n\s+difficulty: works from (\d+) of (\d+) standing cells; at the kindest cell ([\d.]+)% of angle×power throws go in\s+→ (\w+)/g)]
  .map((m) => `<tr><td>${m[1]}</td><td>${esc(m[4])}</td><td>${m[5]} of ${m[6]}</td><td>${m[7]}%</td><td class="g-${m[8]}">${m[8]}</td></tr>`)
  .join('');

const REFS = [
  ['style_tang', 'Style — approved earlier'],
  ['room_huaqing_s1', 'Room, screen 1 — the post road'],
  ['room_huaqing_s2', 'Room, screen 2 — the palace gate'],
  ['room_huaqing_s3', 'Room, screen 3 — the first court'],
  ['room_huaqing_s4', 'Room, screen 4 — steam vent and high eave'],
  ['courier_tang_poses', 'The courier in Tang dress'],
  ['horse', 'The relay horse'],
  ['props', 'Letterbox moods and props'],
  ['props_structures', 'Structures (bottom row)'],
  ['ui', 'Interface'],
];
const refsHtml = REFS.map(([f, label]) => {
  try {
    const b64 = readFileSync(join(ROOT, 'refs/locked/thumbs', f + '.jpg')).toString('base64');
    return `<figure><img alt="${label}" src="data:image/jpeg;base64,${b64}"><figcaption>${label}</figcaption></figure>`;
  } catch {
    return '';
  }
}).join('');

const html = `<title>Long Delivery Playtest</title>
<meta name="claude:viewport-fit-sides" content="cover">
<style>
/* Layout: the play field first and as large as it can be, controls directly
   under the thumbs, then the measured difficulty of what you just played. */
:root { --bg: #14161a; --panel: #1c2026; --ink: #ece8de; --dim: #9aa1ab; --rule: #313842; --hot: #ffcf4a; --red: #ff6b4a; --ok: #7fe08f; color-scheme: dark;
  --mono: ui-monospace, 'SF Mono', Menlo, Consolas, monospace; --body: system-ui, -apple-system, 'Segoe UI', sans-serif }
* { box-sizing: border-box }
body { background: var(--bg); color: var(--ink); font-family: var(--body); font-size: 15px; line-height: 1.5;
  padding-block: 14px 40px; padding-left: max(16px, env(safe-area-inset-left, 0px)); padding-right: max(16px, env(safe-area-inset-right, 0px)) }
.wrap { max-width: 980px; margin: 0 auto; display: flex; flex-direction: column; gap: 14px }
h1 { font-family: var(--mono); font-size: 15px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; margin: 0 }
h1 small { color: var(--dim); font-weight: 400; text-transform: none; letter-spacing: 0 }
canvas { width: 100%; height: auto; display: block; image-rendering: pixelated; border: 1px solid var(--rule); border-radius: 6px; touch-action: none; cursor: crosshair; background: #000 }
.pad { display: flex; gap: 12px; justify-content: space-between; align-items: flex-end }
.pad .grp { display: flex; gap: 8px; align-items: flex-end }
[hidden] { display: none !important }
.pad button { position: relative; display: grid; place-items: center; background: var(--panel); color: var(--ink); border: 1px solid var(--rule); border-bottom-width: 4px; border-radius: 12px;
  font: 600 12px var(--mono); letter-spacing: 0.06em; text-transform: uppercase; touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; cursor: pointer; transition: transform 40ms, border-bottom-width 40ms }
.pad button svg { width: 26px; height: 26px; fill: none; stroke: currentColor; stroke-width: 4; stroke-linecap: square; stroke-linejoin: miter; pointer-events: none }
.pad .dir { width: 64px; height: 64px }
.pad .sm { width: 46px; height: 29px; border-radius: 9px }
.pad .sm svg { width: 18px; height: 18px }
.pad .act { min-width: 76px; height: 29px; padding: 0 10px; border-radius: 9px; font-size: 11px }
.pad .jump { width: 84px; height: 64px; background: #3a2c12; border-color: #7a5a1c; color: var(--hot); font-size: 13px }
.head { display: flex; justify-content: space-between; align-items: baseline; gap: 12px }
.reset { background: none; border: 1px solid var(--rule); border-radius: 8px; color: var(--dim); font: 600 11px var(--mono); letter-spacing: 0.06em; text-transform: uppercase; padding: 5px 10px; cursor: pointer }
.reset:hover { color: var(--ink) }
.tools { display: flex; gap: 8px; flex: none }
.reset { white-space: nowrap }
.pad button.on, .pad button:active { transform: translateY(3px); border-bottom-width: 1px; background: var(--rule) }
.pad .jump.on, .pad .jump:active { background: #5a4216 }
.pad button:focus-visible { outline: 2px solid var(--hot); outline-offset: 2px }
.pad .col { display: flex; flex-direction: column; gap: 6px }
.keys { display: none }
@media (hover: hover) and (pointer: fine) { .keys { display: block } }
p { margin: 0; max-width: 68ch; color: var(--dim) }
p b { color: var(--ink); font-weight: 600 }
h2 { font-family: var(--mono); font-size: 13px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; margin: 10px 0 0 }
.tbl { overflow-x: auto }
table { border-collapse: collapse; font-size: 13.5px; min-width: 560px; width: 100% }
th, td { text-align: left; padding: 7px 10px 7px 0; border-bottom: 1px solid var(--rule); vertical-align: top }
th { font: 600 11px var(--mono); letter-spacing: 0.06em; text-transform: uppercase; color: var(--dim) }
td:first-child { font-family: var(--mono); color: var(--hot) }
.g-hard { color: var(--red); font-weight: 600 } .g-medium { color: var(--hot) } .g-easy { color: var(--ok) }
kbd { font: 12px var(--mono); border: 1px solid var(--rule); border-radius: 4px; padding: 1px 5px; color: var(--ink) }

.stage { position: relative; display: flex; flex-direction: column; gap: 14px }
.notes { display: flex; flex-direction: column; gap: 14px }
.rotate { display: none; border: 1px solid var(--hot); color: var(--hot); border-radius: 8px; padding: 8px 12px; font: 600 13px var(--mono) }
@media (orientation: portrait) and (pointer: coarse) { .rotate { display: block } }
/* Phone held sideways: the scene fills the screen and the controls sit on
   top of it, in the corners where the thumbs already are. */
@media (orientation: landscape) and (max-height: 540px) {
  body { padding: 0; margin: 0 }
  .wrap { max-width: none; gap: 0 }
  .head { position: absolute; z-index: 3; top: 4px; right: max(8px, env(safe-area-inset-right, 0px)); }
  .head h1 { display: none }
  .reset { background: rgba(20,22,26,0.6); padding: 4px 8px; font-size: 10px }
  .stage { gap: 0; align-items: center; background: #000 }
  .stage canvas { width: min(100vw, calc(100dvh * 640 / 352)); border: 0; border-radius: 0 }
  .pad { position: absolute; left: 0; right: 0; bottom: 30px; padding: 0 max(10px, env(safe-area-inset-right, 0px)) 0 max(10px, env(safe-area-inset-left, 0px)); pointer-events: none }
  .pad button { pointer-events: auto; opacity: 0.82 }
  .pad .dir { width: 68px; height: 60px }
  .pad .jump { width: 78px; height: 78px }
  .notes { padding: 16px max(16px, env(safe-area-inset-right, 0px)) 32px max(16px, env(safe-area-inset-left, 0px)) }
}

/* touch buttons as carved vermilion seals (locked reference: ui) */
.pad button { background: #b5301a; color: #f2c14e; border: 2px solid #f2c14e; border-bottom: 5px solid #7a1c0e; box-shadow: inset 0 0 0 2px #8f2414; border-radius: 10px }
.pad .jump { background: #c8371b; border-radius: 50%; width: 76px; height: 76px; font-size: 12px; color: #ffe2a8 }
.pad .act { background: #5a3a24; border-color: #b98420; border-bottom-color: #2f1c10; box-shadow: none; color: #f6ecd4 }
.pad button.on, .pad button:active { background: #8f2414; border-bottom-width: 2px }
.pad .jump.on, .pad .jump:active { background: #8f2414 }
.refs { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 12px }
.refs figure { margin: 0 }
.refs img { width: 100%; height: auto; display: block; border-radius: 6px; border: 1px solid var(--rule) }
.refs figcaption { font-size: 12.5px; color: var(--dim); padding-top: 4px }
.pad .seg { display: flex; gap: 4px }
.pad .seg .act { min-width: 58px; opacity: 0.6 }
.pad .seg .act.sel { opacity: 1; background: #c8371b; border-color: #f2c14e; color: #ffe2a8; box-shadow: 0 0 0 2px #f2c14e }
.mode { display: inline-flex; gap: 0 }
.mode .reset { border-radius: 0 }
.mode .reset:first-child { border-radius: 8px 0 0 8px }
.mode .reset:last-child { border-radius: 0 8px 8px 0; border-left: 0 }
.reset.sel { background: #c8371b; border-color: #f2c14e; color: #ffe2a8 }
.share { display: flex; gap: 12px; align-items: center; justify-content: space-between; border: 1px solid var(--rule); border-radius: 8px; padding: 10px 12px; background: var(--panel) }
.share pre { margin: 0; font: 13px/1.5 var(--mono); color: var(--ink); white-space: pre-wrap }
@media (orientation: landscape) and (max-height: 540px) { .share { margin: 8px 12px } }
/* a canvas with a large bitmap must not push the page wider than the screen */
canvas { min-width: 0; max-width: 100% }
.wrap > *, .stage > * { min-width: 0 }
.wrap { width: 100% }
</style>
<div class="wrap">
  <div class="head"><h1>The Long Delivery · playtest <small>— Huaqing Palace, first art pass</small></h1><span class="tools"><span class="mode" role="group" aria-label="What to play"><button id="m-hole" class="reset sel" type="button">Daily hole</button><button id="m-room" class="reset" type="button">Full room</button></span><button id="b-skip" class="reset" type="button" hidden>Skip to kite</button><button id="b-reset" class="reset" type="button">Reset</button></span></div>
  <p class="rotate">Turn your phone sideways: this is played in landscape.</p>
  <div class="stage">
  <canvas id="game" width="640" height="352" aria-label="Playable room"></canvas>
  <div class="pad">
    <div class="grp">
      <button id="b-left" class="dir" type="button" aria-label="Move left"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4 7 12l8 8"/></svg></button>
      <button id="b-right" class="dir" type="button" aria-label="Move right"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4l8 8-8 8"/></svg></button>
      <div id="climb" class="col" hidden><button id="b-up" class="sm" type="button" aria-label="Up"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 15l8-8 8 8"/></svg></button><button id="b-down" class="sm" type="button" aria-label="Down"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9l8 8 8-8"/></svg></button></div>
    </div>
    <div class="grp">
      <div class="col"><button id="b-ride" class="act" type="button" hidden>Mount</button><div id="mail" class="seg" role="group" aria-label="What to throw" hidden><button id="b-letter" class="act" type="button">Letter</button><button id="b-kite" class="act" type="button">Kite</button></div></div>
      <button id="b-jump" class="jump" type="button">Jump</button>
    </div>
  </div>
  </div>
  <div id="share" class="share" hidden><pre id="share-text"></pre><button id="share-copy" class="reset" type="button">Copy result</button></div>
  <div class="notes">
  <p><b>Throw:</b> press and hold on the scene to wind up, point where you want it to go, release. There is no trajectory preview. The letter keeps your own speed, so a throw from a galloping horse flies far ahead of where you let go. Jars only take mail that drops in from above.</p>
  <p class="keys"><b>Keys:</b> <kbd>←</kbd> <kbd>→</kbd> or <kbd>A</kbd> <kbd>D</kbd> move · <kbd>Z</kbd> or <kbd>Space</kbd> jump (let go early for a short hop; <kbd>↓</kbd> + jump drops through a platform) · <kbd>↑</kbd> <kbd>↓</kbd> ladder · hold <kbd>X</kbd> to wind up, <kbd>↑</kbd> <kbd>↓</kbd> to aim (the angle stays where you leave it), release to throw · <kbd>E</kbd> mount or dismount · <kbd>C</kbd> switch letter and kite (once you have found the kite) · <kbd>R</kbd> start the room again · <kbd>K</kbd> skip to the kite.</p>
  <p><b>The little brown pots with eyes</b> are the letterboxes: each one waits for a letter (an envelope floats over it until it is fed), and feeding one opens the gate or bridge ahead.</p>
  <p>The horse cannot pass the palace gate, and the steam vent rests every few seconds.</p>
  <p>Everything on screen is drawn in code, rectangle by rectangle, against locked reference pictures. This is the first art pass of one room.</p>
  <h2>Locked reference pictures</h2>
  <p>Generated first, several candidates per subject, one locked each. The game above is drawn in code against these. They are my provisional picks — tell me which to swap.</p>
  <div class="refs">${refsHtml}</div>
  <h2>Measured difficulty of this room</h2>
  <div class="tbl"><table><thead><tr><th>Jar</th><th>Easiest way that works</th><th>Standing cells it works from</th><th>Throws that go in</th><th>Grade</th></tr></thead><tbody>${rowsHtml}</tbody></table></div>
  <p>"Throws that go in" comes from a checker that searches the room with the game's physics. It is a simplified model, so each jar is also played in this exact build by a script using the real controls: all four can be fed, the saddle throw has a timing window of about a sixth of a second, and the last jar only takes the kite.</p>
</div>
</div>
<script>${js}</script>
`;
writeFileSync(resolve(out), html);
console.log(`wrote ${out} (${(html.length / 1024).toFixed(0)} KB), difficulty rows: ${(rowsHtml.match(/<tr>/g) ?? []).length}`);
