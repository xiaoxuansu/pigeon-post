#!/usr/bin/env node
// Runs a script that imports the game's TypeScript modules: bundles it with esbuild, then executes it.
//   node tools/run-ts.mjs tools/delivery-check.mjs [args...]
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const [script, ...args] = process.argv.slice(2);
const js = execFileSync(join(ROOT, 'node_modules/.bin/esbuild'), [script, '--bundle', '--platform=node', '--format=esm', '--log-level=warning'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
mkdirSync(join(ROOT, '.artcheck'), { recursive: true });
// one file per run: two runs at the same time used to overwrite each other's bundle and print each other's numbers
const out = join(ROOT, '.artcheck', `run-ts-${process.pid}.mjs`);
writeFileSync(out, js);
const status = spawnSync('node', [out, ...args], { stdio: 'inherit' }).status ?? 1;
rmSync(out, { force: true });
process.exit(status);
