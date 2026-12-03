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
.pad { display: flex; gap: 8px; flex-wrap: wrap; justify-content: space-between }
.pad div { display: flex; gap: 8px }
.pad button { min-width: 54px; height: 50px; padding: 0 12px; background: var(--panel); color: var(--ink); border: 1px solid var(--rule); border-radius: 10px; font: 600 15px var(--mono); touch-action: none; user-select: none; -webkit-user-select: none; cursor: pointer }
.pad button:active { background: var(--rule) }
.pad button:focus-visible { outline: 2px solid var(--hot); outline-offset: 2px }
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
</style>
<div class="wrap">
  <h1>The Long Delivery · playtest <small>— Huaqing Palace, grey-box</small></h1>
  <canvas id="game" width="640" height="352" aria-label="Playable room"></canvas>
  <div class="pad">
    <div><button id="b-left" type="button" aria-label="Move left">◀</button><button id="b-right" type="button" aria-label="Move right">▶</button><button id="b-up" type="button" aria-label="Climb up">▲</button><button id="b-down" type="button" aria-label="Climb down">▼</button></div>
    <div><button id="b-kite" type="button">Kite</button><button id="b-mount" type="button">Horse</button><button id="b-jump" type="button">Jump</button><button id="b-reset" type="button">Reset</button></div>
  </div>
  <p><b>Throw:</b> press and hold on the scene to wind up, point where you want it to go, release. There is no trajectory preview. The letter keeps your own speed, so a throw from a galloping horse flies far ahead of where you let go. Jars only take mail that drops in from above.</p>
  <p><b>Keys:</b> <kbd>A</kbd> <kbd>D</kbd> move · <kbd>Space</kbd> jump (let go early for a short hop) · <kbd>W</kbd> <kbd>S</kbd> ladder · <kbd>E</kbd> mount or dismount · <kbd>Q</kbd> switch letter and kite. The horse cannot pass the palace gate, and the steam vent rests every few seconds.</p>
  <p>This build exists to judge feel and difficulty. The look is a placeholder: the lit pixel world is drawn after the reference pictures are locked.</p>
  <h2>Measured difficulty of this room</h2>
  <div class="tbl"><table><thead><tr><th>Jar</th><th>Easiest way that works</th><th>Standing cells it works from</th><th>Throws that go in</th><th>Grade</th></tr></thead><tbody>${rowsHtml}</tbody></table></div>
  <p>"Throws that go in" is the share of all angle and power combinations that succeed from the kindest cell, found by a checker that plays the room with the game's own physics. Under 3% is graded hard.</p>
</div>
<script>${js}</script>
`;
writeFileSync(resolve(out), html);
console.log(`wrote ${out} (${(html.length / 1024).toFixed(0)} KB), difficulty rows: ${(rowsHtml.match(/<tr>/g) ?? []).length}`);
