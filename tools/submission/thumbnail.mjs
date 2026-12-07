// THE THUMBNAIL CANDIDATES for the Devpost gallery list (thumb-a, thumb-b, thumb-c): 2400 x 1600 pictures drawn by
// thumbnail.ts with the game's own painters, each also drawn into a 300 x 200 canvas (the size the list shows).
//   node tools/submission/thumbnail.mjs            all of them (a, b, b-plain, c)
//   node tools/submission/thumbnail.mjs a probe    only those
// Headless Chrome on port 9601 with its own profile under the scratch directory; killed when done.
import { writeFileSync, mkdirSync, statSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { spawn, execFileSync } from 'node:child_process';
import { ROOT, KIT, MEDIA, sleep } from './lib.mjs';

const PORT = 9601;
const WORK = process.env.THUMB_WORK ?? '/private/tmp/claude-501/-Users-xiaoxuansu/e838ebd8-e24c-4a20-a0c3-f1dd4bd88bea/scratchpad/thumbnail';
const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const require = createRequire(join(ROOT, 'package.json'));
const esbuild = require('esbuild');
const W = 2400;
const H = 1600;

const want = process.argv.slice(2);
const names = want.length ? want : ['a', 'b', 'b-plain', 'c'];

mkdirSync(WORK, { recursive: true });
const js = esbuild.buildSync({ entryPoints: [join(KIT, 'thumbnail.ts')], bundle: true, format: 'iife', write: false, target: 'es2020', logLevel: 'error' }).outputFiles[0].text;
const page = join(WORK, 'thumbnail.html');
writeFileSync(page, `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:#000}canvas{display:block}</style><canvas id="out"></canvas><canvas id="small"></canvas><script>${js}</script>`);

try { execFileSync('pkill', ['-f', `remote-debugging-port=${PORT}`]); await sleep(400); } catch { /* none running */ }
const prof = join(WORK, 'chrome-profile');
rmSync(prof, { recursive: true, force: true });
mkdirSync(prof, { recursive: true });
const ch = spawn(CHROME, ['--headless=new', '--mute-audio', `--remote-debugging-port=${PORT}`, `--user-data-dir=${prof}`, '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
const kill = () => { try { ch.kill('SIGTERM'); } catch { /* gone */ } try { execFileSync('pkill', ['-f', `remote-debugging-port=${PORT}`]); } catch { /* gone */ } };
process.on('exit', kill);

try {
  for (let i = 0; i < 60; i++) { try { await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json(); break; } catch { await sleep(250); } }
  const t = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json();
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  let id = 0;
  const waiting = new Map();
  const errors = [];
  ws.addEventListener('message', (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && waiting.has(m.id)) { const w = waiting.get(m.id); waiting.delete(m.id); if (m.error) w.rej(new Error(m.error.message)); else w.res(m.result); }
    else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
  });
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; waiting.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
  await new Promise((r) => ws.addEventListener('open', r));
  await send('Runtime.enable');
  await send('Page.enable');
  const ev = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(`page: ${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text}`);
    return r.result?.value;
  };
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H + 200, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: `file://${page}` });
  await sleep(1200);
  if (errors.length) throw new Error(errors.join('\n'));
  const shot = async (clip) => Buffer.from((await send('Page.captureScreenshot', { format: 'png', clip: { ...clip, scale: 1 } })).data, 'base64');
  for (const n of names) {
    await ev(`thumb(${JSON.stringify(n)})`);
    await ev('small()');
    await sleep(100);
    const big = n.startsWith('probe') ? join(WORK, `${n}.png`) : join(MEDIA, `thumb-${n}.png`);
    const sm = n.startsWith('probe') ? join(WORK, `${n}-small.png`) : join(MEDIA, `thumb-${n}-small.png`);
    writeFileSync(big, await shot({ x: 0, y: 0, width: W, height: H }));
    writeFileSync(sm, await shot({ x: 0, y: H, width: 300, height: 200 }));
    const mb = statSync(big).size / 1e6;
    console.log(`${big} ${mb.toFixed(2)} MB${mb > 5 ? '  OVER 5 MB' : ''}\n${sm}`);
  }
  ws.close();
} finally {
  kill();
}
process.exit(0);
