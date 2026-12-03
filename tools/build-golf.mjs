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
const DAYS = ['Chang\'an', 'Chang\'an', 'The lagoon', 'The Moon', 'The wreck'];
const html = `<title>Par Avion</title>
<meta name="claude:viewport-fit-sides" content="cover">
<style>
/* Portrait first: one short strip of chrome, then the tall scene owns the screen. Everything needed to play is on the picture. */
:root { --bg: #14161a; --panel: #1c2026; --ink: #ece8de; --dim: #9aa1ab; --rule: #313842; --hot: #f2c14e; --red: #c8371b; color-scheme: dark;
  --mono: ui-monospace, 'SF Mono', Menlo, Consolas, monospace; --body: system-ui, -apple-system, 'Segoe UI', sans-serif }
* { box-sizing: border-box }
body { background: var(--bg); color: var(--ink); font-family: var(--body); font-size: 15px; line-height: 1.5; margin: 0; padding: 8px 15px 40px }
.wrap { width: 100%; max-width: 360px; margin: 0 auto; display: flex; flex-direction: column; gap: 8px }
.wrap > * { min-width: 0 }
.top { display: flex; align-items: center; justify-content: space-between; gap: 8px; height: 30px }
h1 { font: 600 13px var(--mono); letter-spacing: 0.08em; text-transform: uppercase; margin: 0; white-space: nowrap }
.days { display: flex; gap: 4px }
.days button { width: 30px; height: 30px; padding: 0; font: 600 12px var(--mono); color: var(--dim); background: transparent; border: 1px solid var(--rule); border-radius: 7px; cursor: pointer }
.days button.sel { background: var(--red); border-color: var(--hot); color: #ffe2a8 }
.stage { position: relative; line-height: 0 }
/* the bitmap is 360 units wide: at 360 css px every unit is exactly one px, so the pixel letters stay whole */
canvas { width: 100%; max-width: 100%; min-width: 0; height: auto; display: block; image-rendering: pixelated; border-radius: 6px; touch-action: none; cursor: crosshair }
/* what the game says: real type over the top of the picture, never in the way of a touch */
.note { position: absolute; left: 8px; right: 8px; top: 30px; padding: 7px 10px 8px; background: #f6ecd4; color: #2b2030; border-top: 2px solid var(--red); border-radius: 0 0 5px 5px; font: 14px/1.35 Georgia, 'Times New Roman', serif; pointer-events: none; box-shadow: 0 2px 0 rgba(20, 16, 28, 0.35) }
button { font: 600 11.5px var(--mono); letter-spacing: 0.05em; text-transform: uppercase; color: var(--dim); background: transparent; border: 1px solid var(--rule); border-radius: 9px; height: 40px; padding: 0 12px; cursor: pointer }
button:focus-visible { outline: 2px solid var(--hot); outline-offset: 2px }
[hidden] { display: none !important }
.share { display: flex; flex-direction: column; gap: 10px; align-items: stretch; border: 1px solid var(--rule); border-radius: 8px; padding: 10px 12px; background: var(--panel) }
.share pre { margin: 0; font: 13px/1.5 var(--mono); white-space: pre-wrap }
p { margin: 0; color: var(--dim); font-size: 13px }
input { font: 13px var(--mono); color: var(--ink); background: var(--panel); border: 1px solid var(--rule); border-radius: 8px; padding: 9px 10px; min-width: 0; width: 100% }
input:focus-visible { outline: 2px solid var(--hot); outline-offset: 1px }
.msg { font-family: Georgia, serif; font-style: italic; font-size: 15px }
details { font-size: 12.5px; color: var(--dim) }
summary { cursor: pointer }
.ref { font: 12px var(--mono); color: #7fe08f }
</style>
<div class="wrap">
  <div class="top"><h1>Par Avion</h1><div class="days" aria-label="Day">${DAYS.map((p, i) => `<button id="g-day-${i}" type="button" aria-label="Day ${i + 1}, ${p}">${i + 1}</button>`).join('')}</div></div>
  <div class="stage"><canvas id="golf" width="360" height="640" aria-label="Playable hole"></canvas><div id="g-note" class="note" role="status" hidden></div></div>
  <input id="g-msg" class="msg" type="text" maxlength="60" placeholder="What does the letter say? (optional)" aria-label="What the letter says">
  <div id="g-share" class="share" hidden>
    <pre id="g-share-text"></pre>
    <p id="g-referee" class="ref"></p>
    <button id="g-copy" type="button">Copy result</button>
    <details><summary>Record of this round: every throw, replayable</summary><input id="g-code" type="text" readonly></details>
  </div>
  <p>Pull back anywhere on the picture and let go. The mail lies where it lands and the courier throws again from there.</p>
</div>
<script>${js}</script>
`;
writeFileSync(resolve(out), html);
console.log(`wrote ${out} (${(html.length / 1024).toFixed(0)} KB)`);
