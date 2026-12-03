#!/usr/bin/env node
// Reference generator: submits to fal's queue, polls, downloads, logs.
//
//   node tools/fal/gen.mjs \
//     --model google/nano-banana-2.1 \
//     --prompt-file refs/prompts/main_a.txt \
//     --out refs/candidates --names main_a1,main_a2 \
//     [--aspect 16:9] [--resolution 1K] [--image refs/locked/x.png ...]
//
// One request per name (so every candidate is an independent roll).
// With --image the files are sent as data URIs in `image_urls` (edit models).
// The key is read from .env.local (FAL_KEY=...) and never printed.

import { readFileSync, writeFileSync, appendFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

const args = process.argv.slice(2);
const opt = { image: [] };
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (!a.startsWith('--')) continue;
  const k = a.slice(2);
  const v = args[i + 1];
  if (k === 'image') opt.image.push(v);
  else opt[k] = v;
  i++;
}

const need = (k) => {
  if (!opt[k]) {
    console.error(`missing --${k}`);
    process.exit(2);
  }
  return opt[k];
};

const model = need('model');
const names = need('names').split(',').map((s) => s.trim()).filter(Boolean);
const outDir = resolve(ROOT, need('out'));
const prompt = opt['prompt-file']
  ? readFileSync(resolve(ROOT, opt['prompt-file']), 'utf8').trim()
  : need('prompt');

const envPath = join(ROOT, '.env.local');
const keyLine = existsSync(envPath)
  ? readFileSync(envPath, 'utf8').split('\n').find((l) => l.startsWith('FAL_KEY='))
  : undefined;
const KEY = process.env.FAL_KEY ?? keyLine?.slice('FAL_KEY='.length).trim();
if (!KEY) {
  console.error('no FAL_KEY (put FAL_KEY=... in .env.local)');
  process.exit(2);
}
const headers = { Authorization: `Key ${KEY}`, 'Content-Type': 'application/json' };

const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };
const toDataUri = (p) => {
  const abs = resolve(ROOT, p);
  const mime = MIME[extname(abs).toLowerCase()] ?? 'image/png';
  return `data:${mime};base64,${readFileSync(abs).toString('base64')}`;
};

const input = { prompt, output_format: opt.format ?? 'png' };
if (opt.aspect) input.aspect_ratio = opt.aspect;
if (opt.resolution) input.resolution = opt.resolution;
if (opt.image.length) input.image_urls = opt.image.map(toDataUri);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const runOne = async (name) => {
  const t0 = Date.now();
  const sub = await fetch(`https://queue.fal.run/${model}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(input),
  });
  if (!sub.ok) throw new Error(`${name}: submit ${sub.status} ${await sub.text()}`);
  const { status_url, response_url } = await sub.json();
  for (;;) {
    await sleep(2500);
    const st = await (await fetch(status_url, { headers })).json();
    if (st.status === 'COMPLETED') break;
    if (st.status === 'FAILED' || st.error) throw new Error(`${name}: ${JSON.stringify(st)}`);
    if (Date.now() - t0 > 6 * 60_000) throw new Error(`${name}: timed out`);
  }
  const res = await (await fetch(response_url, { headers })).json();
  const url = res.images?.[0]?.url ?? res.image?.url ?? res.video?.url ?? res.audio?.url;
  if (!url) throw new Error(`${name}: no media in response ${JSON.stringify(res).slice(0, 300)}`);
  const ext = extname(new URL(url).pathname) || '.png';
  const file = join(outDir, `${name}${ext}`);
  mkdirSync(outDir, { recursive: true });
  writeFileSync(file, Buffer.from(await (await fetch(url)).arrayBuffer()));
  const secs = ((Date.now() - t0) / 1000).toFixed(1);
  mkdirSync(join(ROOT, 'logs'), { recursive: true });
  appendFileSync(
    join(ROOT, 'logs/fal-generations.jsonl'),
    JSON.stringify({
      at: new Date().toISOString(),
      model,
      name,
      file: file.replace(`${ROOT}/`, ''),
      inputs: opt.image,
      promptFile: opt['prompt-file'] ?? null,
      seconds: Number(secs),
    }) + '\n'
  );
  console.log(`ok ${name} -> ${file.replace(`${ROOT}/`, '')} (${secs}s)`);
};

const results = await Promise.allSettled(names.map(runOne));
let failed = 0;
for (const r of results) {
  if (r.status === 'rejected') {
    failed++;
    console.error(String(r.reason?.message ?? r.reason).slice(0, 500));
  }
}
process.exit(failed ? 1 : 0);
