#!/usr/bin/env node
// Writes the Reddit post's page (src/client/pigeon.html and pigeon.css) from the same template the
// standalone build uses (tools/build-rescue.mjs), so the two never drift. Devvit forbids inline scripts,
// so the game is loaded as a module (src/client/pigeon.ts) instead of being pasted into the page.
//   node tools/sync-devvit-client.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const tmp = join(mkdtempSync(join(tmpdir(), 'pp-')), 'page.html');
execFileSync(process.execPath, [join(ROOT, 'tools/build-rescue.mjs'), tmp], { cwd: ROOT, stdio: 'ignore' });
const page = readFileSync(tmp, 'utf8');
const css = page.match(/<style>([\s\S]*?)<\/style>/)?.[1];
const built = page.match(/<\/style>([\s\S]*?)<script>/)?.[1];
if (!css || !built) throw new Error('could not find the style and the markup in the built page');
// the post is not a test page: the mark of the standalone build comes off, and the test row of maps must not be there
const body = built.replace(' data-standalone', '');
if (body.includes('data-standalone') || body.includes('r-maps') || body.includes('data-map')) throw new Error('the Reddit page must not carry the test row of maps or the standalone mark');
writeFileSync(join(ROOT, 'src/client/pigeon.css'), `/* written by tools/sync-devvit-client.mjs from tools/build-rescue.mjs: edit the template there */\n${css.trim()}\n`);
writeFileSync(join(ROOT, 'src/client/pigeon.html'), `<!doctype html>
<!-- written by tools/sync-devvit-client.mjs from tools/build-rescue.mjs: edit the template there -->
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
    <title>Pigeon Post</title>
  </head>
  <body>
${body.trim()}
    <script type="module" src="pigeon.ts"></script>
  </body>
</html>
`);
console.log('wrote src/client/pigeon.html and src/client/pigeon.css');
