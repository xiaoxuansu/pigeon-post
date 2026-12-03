#!/usr/bin/env node
// Bundles the "one throw, one tap" feel test (src/proto/tap.ts) into one HTML page.
//   node tools/build-tap.mjs <out.html>
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = process.argv[2];
if (!out) {
  console.error('usage: node tools/build-tap.mjs <out.html>');
  process.exit(2);
}
const js = execFileSync(join(ROOT, 'node_modules/.bin/esbuild'), ['src/proto/tap.ts', '--bundle', '--format=iife', '--minify', '--target=es2020'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
const html = `<title>Par Avion Tap Test</title>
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
</style>
<div class="wrap">
  <div class="top"><h1>Par Avion: tap test</h1><button id="t-mute" type="button">Sound on</button></div>
  <canvas id="tap" width="360" height="640" aria-label="Playable test"></canvas>
  <p>Pull back anywhere and let go. While the mail flies, tap once. A miss costs nothing: throw again from where it lands.</p>
</div>
<script>${js}</script>
`;
writeFileSync(resolve(out), html);
console.log(`wrote ${out} (${(html.length / 1024).toFixed(0)} KB)`);
