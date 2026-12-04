#!/usr/bin/env node
// Bundles the rescue game (the pigeon throws, one tap rescues) (src/proto/rescue.ts) into one HTML page.
// The picture fits the window (no scroll) and a touch anywhere on the page counts.
//   node tools/build-rescue.mjs <out.html>
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = process.argv[2];
if (!out) {
  console.error('usage: node tools/build-rescue.mjs <out.html>');
  process.exit(2);
}
const js = execFileSync(join(ROOT, 'node_modules/.bin/esbuild'), ['src/proto/rescue.ts', '--bundle', '--format=iife', '--minify', '--target=es2020'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
const html = `<title>Pigeon Post Rescue</title>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<meta name="claude:viewport-fit-sides" content="cover">
<style>
:root { --bg: #14161a; --ink: #ece8de; --dim: #9aa1ab; --rule: #313842; --hot: #f2c14e; color-scheme: dark; --mono: ui-monospace, 'SF Mono', Menlo, Consolas, monospace }
:root:not([data-theme="light"]) { --bg: #14161a }
:root[data-theme="dark"] { --bg: #14161a }
* { box-sizing: border-box }
html, body { height: 100%; overflow: hidden; overscroll-behavior: none }
body { background: var(--bg); color: var(--ink); font: 14px/1.5 system-ui, -apple-system, 'Segoe UI', sans-serif; margin: 0; padding: 4px 6px; touch-action: none; user-select: none; -webkit-user-select: none }
.wrap { width: 100%; height: 100%; display: flex; flex-direction: column; align-items: center; gap: 4px; position: relative }
.top { display: flex; align-items: center; justify-content: space-between; height: 26px; width: 100%; max-width: 360px; flex: none }
h1 { font: 600 12px var(--mono); letter-spacing: 0.08em; text-transform: uppercase; margin: 0 }
canvas { display: block; image-rendering: pixelated; border-radius: 6px; touch-action: none; flex: none }
button { font: 600 11px var(--mono); letter-spacing: 0.05em; text-transform: uppercase; color: var(--dim); background: transparent; border: 1px solid var(--rule); border-radius: 8px; height: 26px; padding: 0 10px; cursor: pointer }
button:focus-visible { outline: 2px solid var(--hot); outline-offset: 2px }
/* the sheets of paper over the picture: the board and the comment */
#r-sheet { position: absolute; top: 34px; bottom: 6px; left: 50%; transform: translateX(-50%); width: min(100%, 372px); background: #f6ecd4; color: #2b2030; border-radius: 8px; border-top: 5px solid #c8371b; padding: 10px 12px 16px; overflow-y: auto; touch-action: pan-y; -webkit-overflow-scrolling: touch; box-shadow: 0 8px 30px rgba(0,0,0,0.55); font: 14px/1.45 var(--mono) }
#r-sheet[hidden] { display: none }
#r-sheet button { color: #2b2030; border-color: #a8987a; background: #e2d3b0; height: 36px; font-size: 12px }
#r-sheet .sh-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 8px }
#r-sheet h2 { font: 700 14px var(--mono); letter-spacing: 0.04em; text-transform: uppercase; margin: 0 }
#r-sheet .sh-warn { background: #fff3c4; border: 1px solid #b98420; border-radius: 6px; padding: 7px 9px; margin: 0 0 8px; font-size: 13px }
#r-sheet .sh-key, #r-sheet .sh-dim { color: #6a5c48; font-size: 13px; margin: 6px 0 }
#r-sheet .sh-ok { color: #1f6f43; font-weight: 700; margin: 6px 0 }
#r-sheet .sq { display: inline-flex; gap: 2px; vertical-align: middle }
#r-sheet .sq span { width: 13px; height: 13px; display: inline-block; border-radius: 2px }
#r-sheet .sq-in { background: #2f8f5a } #r-sheet .sq-perfect { background: #e0a52a } #r-sheet .sq-lucky { background: #3f7fc4 } #r-sheet .sq-miss { background: #3a3340 }
#r-sheet .sh-rows { list-style: none; margin: 0; padding: 0 }
#r-sheet .row { border-top: 1px solid #d9ccae; padding: 7px 4px }
#r-sheet .row.mine { background: #fff3c4; border-left: 4px solid #c8371b; padding-left: 8px }
#r-sheet .row-top { display: flex; align-items: center; gap: 7px }
#r-sheet .row-n { width: 18px; font-weight: 700; color: #6a5c48 }
#r-sheet .row-who { font-weight: 700 }
#r-sheet .row-score { margin-left: auto; font-weight: 700; font-size: 16px }
#r-sheet .row-mid { display: flex; align-items: center; gap: 8px; margin: 3px 0 0 25px; flex-wrap: wrap }
#r-sheet .row-bits { color: #6a5c48; font-size: 13px }
#r-sheet .row-says { margin: 3px 0 0 25px; font-style: italic; overflow-wrap: anywhere }
#r-sheet .chip { font-size: 11px; letter-spacing: 0.06em; text-transform: uppercase; border: 1px solid #6a5c48; color: #6a5c48; border-radius: 4px; padding: 0 5px }
#r-sheet .chip.you { border-color: #c8371b; color: #c8371b }
#r-sheet .sh-line { margin-top: 10px; border-top: 2px solid #c8371b; padding-top: 8px }
#r-sheet .sh-line label { display: block; font-weight: 700; margin-bottom: 4px }
#r-sheet .sh-line-row, #r-sheet .sh-acts { display: flex; gap: 8px }
#r-sheet input { flex: 1; min-width: 0; height: 36px; font: 16px var(--mono); padding: 0 8px; border: 1px solid #a8987a; border-radius: 8px; background: #fffaf0; color: #2b2030; user-select: text; -webkit-user-select: text }
#r-sheet .sh-btn.wide { width: 100%; margin-top: 10px; background: #c8371b; color: #fff3c4; border-color: #8f2414 }
#r-sheet .sh-pre { white-space: pre-wrap; overflow-wrap: anywhere; background: #fffaf0; border: 1px solid #d9ccae; border-radius: 6px; padding: 9px; margin: 0; font: 14px/1.5 system-ui, sans-serif; user-select: text; -webkit-user-select: text }
.maps { display: flex; gap: 4px }
.maps button { flex: 1; height: 30px; padding: 0 4px; font: 600 11px ui-monospace, Menlo, monospace; letter-spacing: 0.03em; text-transform: uppercase; color: #cfd3da; background: #1c2026; border: 1px solid #313842; border-radius: 7px; cursor: pointer }
.maps button.sel { background: #c8371b; border-color: #f2c14e; color: #ffe2a8 }
</style>
<div class="wrap">
  <div class="top" id="r-top"><h1>Pigeon Post</h1><button id="r-mute" type="button">Sound on</button></div>
  <div class="maps" id="r-maps" aria-label="Maps (for testing)"><button type="button" data-map="0">1 Chang\'an</button><button type="button" data-map="1">2 Lagoon</button><button type="button" data-map="2">3 Moon</button><button type="button" data-map="3">4 Star Ring</button></div>
  <canvas id="rescue" width="360" height="640" aria-label="Pigeon Post: tap anywhere to rescue the letter"></canvas>
  <div id="r-sheet" role="dialog" aria-label="Board and comment" hidden></div>
</div>
<script>${js}</script>
`;
writeFileSync(resolve(out), html);
console.log(`wrote ${out} (${(html.length / 1024).toFixed(0)} KB)`);
