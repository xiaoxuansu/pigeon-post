#!/usr/bin/env node
// Bundles the owner's prototype B (the pigeon throws, one tap rescues) (src/proto/rescue.ts) into one HTML page.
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
<meta name="claude:viewport-fit-sides" content="cover">
<style>
:root { --bg: #14161a; --ink: #ece8de; --dim: #9aa1ab; --rule: #313842; --hot: #f2c14e; color-scheme: dark; --mono: ui-monospace, 'SF Mono', Menlo, Consolas, monospace }
:root:not([data-theme="light"]) { --bg: #14161a }
:root[data-theme="dark"] { --bg: #14161a }
* { box-sizing: border-box }
body { background: var(--bg); color: var(--ink); font: 14px/1.5 system-ui, -apple-system, 'Segoe UI', sans-serif; margin: 0; padding: 8px 15px 24px }
.wrap { width: 100%; max-width: 360px; margin: 0 auto; display: flex; flex-direction: column; gap: 8px }
.top { display: flex; align-items: center; justify-content: space-between; height: 30px }
h1 { font: 600 13px var(--mono); letter-spacing: 0.08em; text-transform: uppercase; margin: 0 }
canvas { width: 100%; max-width: 100%; min-width: 0; height: auto; display: block; image-rendering: pixelated; border-radius: 6px; touch-action: none; cursor: crosshair }
button { font: 600 11px var(--mono); letter-spacing: 0.05em; text-transform: uppercase; color: var(--dim); background: transparent; border: 1px solid var(--rule); border-radius: 8px; height: 30px; padding: 0 10px; cursor: pointer }
button:focus-visible { outline: 2px solid var(--hot); outline-offset: 2px }
p { margin: 0; color: var(--dim); font-size: 13px }
.worlds { display: flex; gap: 4px }
.worlds button { padding: 0 7px }
.worlds button.sel { background: #c8371b; border-color: var(--hot); color: #ffe2a8 }
</style>
<div class="wrap">
  <div class="top"><h1>Pigeon Post</h1><div class="worlds"><button id="r-world-0" type="button">Chang\'an</button><button id="r-world-1" type="button">Lagoon</button><button id="r-world-2" type="button">Moon</button><button id="r-mute" type="button">Sound on</button></div></div>
  <canvas id="rescue" width="360" height="640" aria-label="Playable test"></canvas>
  <p>The pigeon throws by itself. Every letter is about to miss: tap once to save it. Ten letters, five pigeonholes that shut as they fill.</p>
</div>
<script>${js}</script>
`;
writeFileSync(resolve(out), html);
console.log(`wrote ${out} (${(html.length / 1024).toFixed(0)} KB)`);
