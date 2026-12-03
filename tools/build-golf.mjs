#!/usr/bin/env node
// Bundles the portrait sample (src/proto/golf.ts) into one HTML page.
//   node tools/build-golf.mjs <out.html>
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = process.argv[2];
if (!out) {
  console.error('usage: node tools/build-golf.mjs <out.html>');
  process.exit(2);
}
const js = execFileSync(join(ROOT, 'node_modules/.bin/esbuild'), ['src/proto/golf.ts', '--bundle', '--format=iife', '--minify', '--target=es2020'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
const chev = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const DAYS = [['Chang\'an', 'Day 1'], ['Chang\'an', 'Day 2'], ['The lagoon', 'Day 3'], ['The Moon', 'Day 4'], ['The wreck', 'Day 5']];
const html = `<title>Par Avion</title>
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
.days { display: flex; gap: 6px; flex-wrap: wrap }
.days button { height: auto; padding: 6px 10px; text-align: left; line-height: 1.25; text-transform: none; letter-spacing: 0; font-size: 12px }
.days button small { display: block; color: var(--dim); font-weight: 400 }
.days button.sel small { color: #ffe2a8 }
.wide { width: 100%; text-transform: none; letter-spacing: 0; font-size: 13px }
.story { font-family: Georgia, serif; font-size: 14.5px; line-height: 1.55; color: var(--ink) }
.ref { font: 12px var(--mono); color: #7fe08f }
</style>
<div class="wrap">
  <h1>Par Avion <small>One letter, one place, as few throws as you can</small></h1>
  <div class="days">${DAYS.map(([p, d], i) => `<button id="g-day-${i}" class="quiet" type="button">${d}<small>${p}</small></button>`).join('')}</div>
  <canvas id="golf" width="360" height="640" aria-label="Playable hole"></canvas>
  <button id="g-carrier" class="wide" type="button">Sending: Letter</button>
  <input id="g-msg" class="msg" type="text" maxlength="60" placeholder="What does the letter say? (optional)" aria-label="What the letter says">
  <div class="row"><p>Pull back anywhere on the picture and let go.</p><button id="g-reset" class="quiet" type="button">Start again</button></div>
  <div id="g-share" class="share" hidden>
    <pre id="g-share-text"></pre>
    <p id="g-story" class="story"></p>
    <p id="g-referee" class="ref"></p>
    <div class="grp"><button id="g-copy" class="quiet" type="button">Copy result</button></div>
    <label class="code">Record of this round — every throw, replayable<span><input id="g-code" type="text" readonly></span></label>
  </div>
  <p><b>How it works.</b> The mail lies where it lands and the courier throws again from there. Each place has its own physics: in Chang'an the air carries a kite; under the sea a corked bottle rises and a stone sinks; on the Moon there is no air and one sixth the pull. The number to beat is par, found by a solver that has tried every throw.</p>
  <p><b>Keys.</b> <kbd>C</kbd> change what you send · <kbd>R</kbd> start again.</p>
</div>
<script>${js}</script>
`;
writeFileSync(resolve(out), html);
console.log(`wrote ${out} (${(html.length / 1024).toFixed(0)} KB)`);
