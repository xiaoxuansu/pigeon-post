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
.wrap { width: 100%; height: 100%; display: flex; flex-direction: column; align-items: center; gap: 4px }
.top { display: flex; align-items: center; justify-content: space-between; height: 26px; width: 100%; max-width: 360px; flex: none }
h1 { font: 600 12px var(--mono); letter-spacing: 0.08em; text-transform: uppercase; margin: 0 }
canvas { display: block; image-rendering: pixelated; border-radius: 6px; touch-action: none; flex: none }
button { font: 600 11px var(--mono); letter-spacing: 0.05em; text-transform: uppercase; color: var(--dim); background: transparent; border: 1px solid var(--rule); border-radius: 8px; height: 26px; padding: 0 10px; cursor: pointer }
button:focus-visible { outline: 2px solid var(--hot); outline-offset: 2px }
</style>
<div class="wrap">
  <div class="top" id="r-top"><h1>Pigeon Post</h1><button id="r-mute" type="button">Sound on</button></div>
  <canvas id="rescue" width="360" height="640" aria-label="Pigeon Post: tap anywhere to rescue the letter"></canvas>
</div>
<script>${js}</script>
`;
writeFileSync(resolve(out), html);
console.log(`wrote ${out} (${(html.length / 1024).toFixed(0)} KB)`);
