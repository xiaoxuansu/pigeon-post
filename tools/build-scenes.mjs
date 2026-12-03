#!/usr/bin/env node
// Bundles the scene specimen page (src/proto/scenes/preview.ts) into one HTML page.
//   node tools/build-scenes.mjs <out.html>     then open  <out.html>?place=lagoon&doors=10110&pose=cheer&t=2
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = process.argv[2];
if (!out) { console.error('usage: node tools/build-scenes.mjs <out.html>'); process.exit(2); }
const js = execFileSync(join(ROOT, 'node_modules/.bin/esbuild'), ['src/proto/scenes/preview.ts', '--bundle', '--format=iife', '--target=es2020'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
writeFileSync(resolve(out), `<!doctype html><meta charset="utf-8"><title>Scenes</title><style>html,body{margin:0;background:#14161a}canvas{width:360px;height:640px;display:block;image-rendering:pixelated}</style><canvas id="scene"></canvas><script>${js}</script>`);
console.log(`wrote ${out}`);
