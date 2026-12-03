#!/usr/bin/env node
// Bundles the portrait sample (src/proto/tower.ts) into one HTML page.
//   node tools/build-tower.mjs <out.html>
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = process.argv[2];
if (!out) {
  console.error('usage: node tools/build-tower.mjs <out.html>');
  process.exit(2);
}
const js = execFileSync(join(ROOT, 'node_modules/.bin/esbuild'), ['src/proto/tower.ts', '--bundle', '--format=iife', '--minify', '--target=es2020'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
const chev = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const html = `<title>Long Delivery Tower</title>
<meta name="claude:viewport-fit-sides" content="cover">
<style>
/* Portrait first: the tall scene, then the tool belt, then the movement keys under the thumbs. */
:root { --bg: #14161a; --panel: #1c2026; --ink: #ece8de; --dim: #9aa1ab; --rule: #313842; --hot: #f2c14e; --red: #c8371b; color-scheme: dark;
  --mono: ui-monospace, 'SF Mono', Menlo, Consolas, monospace; --body: system-ui, -apple-system, 'Segoe UI', sans-serif }
* { box-sizing: border-box }
body { background: var(--bg); color: var(--ink); font-family: var(--body); font-size: 15px; line-height: 1.5; margin: 0; padding: 12px 16px 40px }
.wrap { max-width: 440px; margin: 0 auto; display: flex; flex-direction: column; gap: 10px }
h1 { font: 600 14px var(--mono); letter-spacing: 0.08em; text-transform: uppercase; margin: 0 }
h1 small { display: block; color: var(--dim); font-weight: 400; text-transform: none; letter-spacing: 0 }
canvas { width: 100%; height: auto; display: block; image-rendering: pixelated; border: 1px solid var(--rule); border-radius: 6px; touch-action: none; cursor: crosshair }
.row { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; justify-content: space-between }
.row .grp { display: flex; gap: 6px }
button { font: 600 11.5px var(--mono); letter-spacing: 0.05em; text-transform: uppercase; color: #f6ecd4; background: #5a3a24; border: 2px solid #b98420; border-bottom: 4px solid #2f1c10; border-radius: 9px; height: 40px; padding: 0 10px; touch-action: none; user-select: none; -webkit-user-select: none; cursor: pointer }
button svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 4; stroke-linecap: square; pointer-events: none; display: block }
button.key { background: #b5301a; color: var(--hot); border-color: var(--hot); border-bottom-color: #7a1c0e; width: 52px; height: 48px; padding: 0; display: grid; place-items: center }
button.jump { width: 84px }
button.quiet { background: transparent; border-color: var(--rule); border-bottom-width: 2px; color: var(--dim) }
button.sel { background: #c8371b; border-color: #f2c14e; color: #ffe2a8; box-shadow: 0 0 0 2px #f2c14e }
button.on, button:active { transform: translateY(2px); border-bottom-width: 2px }
button:focus-visible { outline: 2px solid var(--hot); outline-offset: 2px }
[hidden] { display: none !important }
.share { display: flex; flex-direction: column; gap: 10px; align-items: stretch; border: 1px solid var(--rule); border-radius: 8px; padding: 10px 12px; background: var(--panel) }
.share pre { margin: 0; font: 13px/1.5 var(--mono); white-space: pre-wrap }
p { margin: 0; color: var(--dim) }
p b { color: var(--ink); font-weight: 600 }
kbd { font: 12px var(--mono); border: 1px solid var(--rule); border-radius: 4px; padding: 1px 5px; color: var(--ink) }
/* a canvas with a large bitmap must not push the page wider than the screen */
canvas { min-width: 0; max-width: 100% }
.wrap > *, .stage > * { min-width: 0 }
.wrap { width: 100% }
input { font: 13px var(--mono); color: var(--ink); background: var(--panel); border: 1px solid var(--rule); border-radius: 8px; padding: 9px 10px; min-width: 0; width: 100% }
input:focus-visible { outline: 2px solid var(--hot); outline-offset: 1px }
.msg { font-family: Georgia, serif; font-style: italic; font-size: 15px }
.code { display: flex; flex-direction: column; gap: 5px; font-size: 12.5px; color: var(--dim) }
.code span { display: flex; gap: 6px }
</style>
<div class="wrap">
  <h1>The Long Delivery · portrait sample <small>Day 1 — The Wild Goose Tower</small></h1>
  <canvas id="tower" width="360" height="640" aria-label="Playable tower"></canvas>
  <input id="t-msg" class="msg" type="text" maxlength="60" placeholder="What does the letter say? (optional)" aria-label="What the letter says">
  <div class="row">
    <div class="grp"><button id="t-brazier" type="button">Brazier</button><button id="t-bellows" type="button">Bellows</button><button id="t-drum" type="button">Drum</button><button id="t-kite" type="button">Mail: letter</button></div>
    <div class="grp"><button id="t-undo" class="quiet" type="button">Undo</button><button id="t-reset" class="quiet" type="button">Reset</button></div>
  </div>
  <div class="row">
    <div class="grp"><button id="t-left" class="key" type="button" aria-label="Left">${chev('M15 4 7 12l8 8')}</button><button id="t-right" class="key" type="button" aria-label="Right">${chev('M9 4l8 8-8 8')}</button><button id="t-up" class="key" type="button" aria-label="Climb up">${chev('M4 15l8-8 8 8')}</button><button id="t-down" class="key" type="button" aria-label="Climb down">${chev('M4 9l8 8 8-8')}</button></div>
    <button id="t-jump" class="key jump" type="button">Jump</button>
  </div>
  <div id="t-share" class="share" hidden>
    <pre id="t-share-text"></pre>
    <div class="grp"><button id="t-again" class="quiet" type="button">Watch again</button><button id="t-copy" class="quiet" type="button">Copy result</button></div>
    <label class="code">Delivery code — anyone who loads it sees this exact flight<span><input id="t-code" type="text" readonly><button id="t-copycode" class="quiet" type="button">Copy</button></span></label>
  </div>
  <label class="code">Watch someone else's delivery<span><input id="t-paste" type="text" placeholder="paste a delivery code"><button id="t-load" class="quiet" type="button">Play</button></span></label>
  <p><b>The idea.</b> The jar sits under the eave at the top of the tower, and no plain throw reaches it. Tap a tool, then tap where it should stand: the courier walks and climbs there and sets it down. A brazier sends hot air up, bellows blow sideways (tap them to turn them round), a drum bounces whatever lands on it. Then press on the scene, point, and let go to throw. A kite rides the air; a plain letter mostly ignores it. Use as many tools as you like: the most roundabout delivery is as welcome as the leanest.</p>
  <p><b>Keys.</b> <kbd>←</kbd> <kbd>→</kbd> move · <kbd>↑</kbd> <kbd>↓</kbd> ladder · <kbd>Space</kbd> jump · <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> set a brazier, bellows or drum at your feet · <kbd>C</kbd> letter or kite · <kbd>U</kbd> pick the last tool up · <kbd>R</kbd> start again. Throw with the mouse.</p>
</div>
<script>${js}</script>
`;
writeFileSync(resolve(out), html);
console.log(`wrote ${out} (${(html.length / 1024).toFixed(0)} KB)`);
