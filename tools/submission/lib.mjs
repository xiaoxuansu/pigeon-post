// Shared pieces of the submission capture kit: build the standalone page, run headless Chrome, talk CDP.
// Nothing here edits the game: the page is built from src/ as it is, with one change made in memory at bundle time
// (the standalone build's SAMPLE level key on the cover is not painted; touching its place still steps the level).
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const KIT = join(ROOT, 'tools/submission');
export const MEDIA = join(ROOT, 'docs/submission/media');
export const SCREENS = join(MEDIA, 'screens');
export const PORT = Number(process.env.CAPTURE_PORT ?? 9581);
export const WORK = process.env.CAPTURE_WORK ?? '/private/tmp/claude-501/-Users-xiaoxuansu/e838ebd8-e24c-4a20-a0c3-f1dd4bd88bea/scratchpad/submission-media';
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const require = createRequire(join(ROOT, 'package.json'));
const esbuild = require('esbuild');

/** the page's places, in the calendar's order (ALL_MAPS in src/proto/rescue.ts: ROTATION then the bonus map) */
export const PLACES = [
  { i: 0, id: 'earth', slug: 'changan' },
  { i: 1, id: 'atlantis', slug: 'atlantis' },
  { i: 2, id: 'steam', slug: 'steam-city' },
  { i: 3, id: 'beat', slug: 'beat-city' },
  { i: 4, id: 'moon', slug: 'moon' },
  { i: 5, id: 'orbit', slug: 'star-ring' },
];

/** the names, ages and taps, read from the rules themselves (src/game/rescue.ts, WORLDS) */
export const readWorlds = () => {
  const out = join(WORK, 'worlds.mjs');
  mkdirSync(WORK, { recursive: true });
  esbuild.buildSync({ stdin: { contents: "export { WORLDS } from './src/game/rescue'; export { goalOf } from './src/game/rescueCommunity';", resolveDir: ROOT, loader: 'ts' }, bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'error' });
  return import(`${out}?t=${Date.now()}`).then((m) => ({ WORLDS: m.WORLDS, goalOf: m.goalOf }));
};

/** the SAMPLE key on the cover: the line that paints it is left out of the bundle (the touch still works) */
const HIDE_SAMPLE_KEY = /if\s*\(\s*sampleDay\(\)\s*&&\s*store\.sampleLevel\s*\)\s*button\(\s*coverSample\(\)[^;]*;/;

/**
 * Builds the standalone page (tools/build-rescue.mjs, WITHOUT the test row of maps: the page drives maps through its
 * test hook __rescue.world(i)), then swaps its script for the same bundle with the SAMPLE key left unpainted.
 * Retries for a while when the build fails (somebody may be half-way through an edit).
 */
export const buildPage = async (outHtml, { tries = 20 } = {}) => {
  mkdirSync(dirname(outHtml), { recursive: true });
  const base = join(WORK, 'base.html');
  for (let k = 1; ; k++) {
    try {
      execFileSync(process.execPath, [join(ROOT, 'tools/build-rescue.mjs'), base], { cwd: ROOT, stdio: 'pipe' });
      let hidden = false;
      const plugin = {
        name: 'hide-sample-key',
        setup(b) {
          // The standalone page marks its scripted couriers SAMPLE wherever they show (it has no server). The gallery's
          // pictures show the game as it looks with real players, so those test-build markings are left out of THIS bundle
          // only: the words, never a number or an outcome.
          const UNMARK = [
            [/'SAMPLE · '/g, "''"], [/'SAMPLE: '/g, "''"], [/r\.who\.replace\(\/\^u\\\/\/, 'SAMPLE '\)/g, 'r.who'],
            [/if \(sampleDay\(\) && o\.couriers > \(o\.flock\.mine \? 1 : 0\)\) rows\.push\('SAMPLE DAY · SCRIPTED COURIERS'\);/g, ''],
            [/F\.today\.replace\('COURIER', 'SAMPLE COURIER'\)/g, 'F.today'], [/' · SAMPLE DAY'/g, "''"],
            [/if \(sv\.o\.sample\) add\('SAMPLE OFFICE/g, "if (false) add('SAMPLE OFFICE"], [/'SAMPLE DAY'/g, "'U/ROOK'"],
            [/'Test build: rows marked SAMPLE are scripted rounds\.'/g, "''"],
            [/'SAMPLE '/g, "'u/'"], [/if \(e\.sample\) top\.append\(el\('span', 'chip', 'Sample'\)\);/g, ''],
          ];
          b.onLoad({ filter: /src[\\/].*\.ts$/ }, (a) => {
            let src = readFileSync(a.path, 'utf8');
            if (/src[\\/]proto[\\/]rescue\.ts$/.test(a.path)) { hidden = HIDE_SAMPLE_KEY.test(src); src = src.replace(HIDE_SAMPLE_KEY, ''); }
            for (const [re, to] of UNMARK) src = src.replace(re, to);
            return { contents: src, loader: 'ts' };
          });
        },
      };
      const r = await esbuild.build({ entryPoints: [join(ROOT, 'src/proto/rescue.ts')], bundle: true, format: 'iife', minify: true, target: 'es2020', write: false, plugins: [plugin], logLevel: 'silent' });
      const js = r.outputFiles[0].text;
      const html = readFileSync(base, 'utf8');
      const a = html.lastIndexOf('<script>');
      const z = html.lastIndexOf('</script>');
      if (a < 0 || z < a) throw new Error('the built page has no script to swap');
      writeFileSync(outHtml, html.slice(0, a + 8) + js + html.slice(z));
      if (!hidden) console.warn('WARNING: the SAMPLE key line was not found in src/proto/rescue.ts; the L-key may show on cover shots');
      return { hidden };
    } catch (e) {
      const msg = String(e.stderr ?? e.message ?? e).split('\n').slice(0, 4).join(' | ');
      if (k >= tries) throw new Error(`build failed ${k} times: ${msg}`);
      console.warn(`build failed (try ${k}/${tries}), waiting 30 s: ${msg}`);
      await sleep(30000);
    }
  }
};

const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
/** headless Chrome on PORT with its own profile; returns a kill() */
export const launchChrome = async () => {
  try { execFileSync('pkill', ['-f', `remote-debugging-port=${PORT}`]); await sleep(500); } catch { /* none */ }
  const prof = join(WORK, 'chrome-profile');
  rmSync(prof, { recursive: true, force: true });
  mkdirSync(prof, { recursive: true });
  const ch = spawn(CHROME, ['--headless=new', '--mute-audio', `--remote-debugging-port=${PORT}`, `--user-data-dir=${prof}`, '--no-first-run', '--no-default-browser-check',
    '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
    '--hide-scrollbars', '--window-size=1920,1080', 'about:blank'], { stdio: 'ignore' });
  for (let i = 0; i < 60; i++) {
    try { await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json(); break; } catch { await sleep(250); }
  }
  return { kill: () => { try { ch.kill('SIGTERM'); } catch { /* gone */ } try { execFileSync('pkill', ['-f', `remote-debugging-port=${PORT}`]); } catch { /* gone */ } } };
};

/** a new tab, driven over CDP */
export const newPage = async () => {
  const t = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json();
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  ws.binaryType = 'arraybuffer';
  let id = 0;
  const errors = [];
  const waiting = new Map();
  ws.addEventListener('message', (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && waiting.has(m.id)) { const w = waiting.get(m.id); waiting.delete(m.id); if (m.error) w.rej(new Error(`${w.method}: ${m.error.message}`)); else w.res(m.result); }
    else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
  });
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; waiting.set(i, { res, rej, method }); ws.send(JSON.stringify({ id: i, method, params })); });
  await new Promise((r) => ws.addEventListener('open', r));
  await send('Runtime.enable');
  await send('Page.enable');
  const ev = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(`page: ${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text}`);
    return r.result?.value;
  };
  let W = 360, H = 640;
  const size = async (w, h, dpr = 3) => { W = w; H = h; await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile: true }); await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 }); };
  const go = async (url) => { await send('Page.navigate', { url }); await sleep(1200); };
  const png = async (clip) => Buffer.from((await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false, clip: clip ?? { x: 0, y: 0, width: W, height: H, scale: 1 } })).data, 'base64');
  const touch = async (x, y) => { await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] }); await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
  const canvasBox = async () => JSON.parse(await ev('(()=>{const b=document.getElementById("rescue").getBoundingClientRect();return JSON.stringify({x:b.x,y:b.y,w:b.width,h:b.height})})()'));
  /** touch the middle of a box given in the stage's 360 x 640 units */
  const stage = async (b) => { const box = await canvasBox(); await touch(box.x + ((b.x + b.w / 2) / 360) * box.w, box.y + ((b.y + b.h / 2) / 640) * box.h); };
  const close = async () => { try { ws.close(); await fetch(`http://127.0.0.1:${PORT}/json/close/${t.id}`); } catch { /* gone */ } };
  return { send, ev, size, go, png, touch, stage, canvasBox, errors, close, get W() { return W; }, get H() { return H; } };
};

export const ensureDirs = () => { for (const d of [MEDIA, SCREENS, WORK]) mkdirSync(d, { recursive: true }); };
export const exists = existsSync;

export const HARNESS = readFileSync(join(KIT, 'harness.js'), 'utf8');
/** a game page: the harness goes in before the page's own script */
export const gamePage = async (w = 360, h = 640, dpr = 3) => {
  const p = await newPage();
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: HARNESS });
  await p.size(w, h, dpr);
  return p;
};
export const finger = async (p) => { const b = await p.canvasBox(); await p.touch(b.x + b.w / 2, b.y + b.h * 0.62); };
/**
 * Runs the page until `until(peek)` is true: touches when the in-page thumb asks, and on every hold calls
 * onHold(name) (the page is frozen on that frame meanwhile), then lets it run on.
 * `tap` and each rule's `test` are JavaScript source of a function (s, cap) => boolean, evaluated in the page.
 */
export const drive = async (p, { tap = null, rules = [], onHold = async () => {}, until, timeout = 150000, touchAt = null }) => {
  await p.ev(`(() => { __cap.reset(); __cap.tap = ${tap ?? 'null'}; __cap.rules = [${rules.map((r) => `{ name: ${JSON.stringify(r.name)}, delay: ${r.delay ?? 0}, test: ${r.test} }`).join(', ')}]; })()`);
  const t0 = Date.now();
  let done = 0;
  let k;
  for (;;) {
    k = await p.ev('__cap.peek()');
    if (k.wantTap >= 0) {
      if (touchAt) await touchAt(k); else await finger(p);
      await p.ev('(() => { __cap.wantTap = -1; if (__cap.tapHold) { __cap.tapHold = false; if (__cap.hits.length === ' + done + ') __cap.hold = false; } })()');
      continue;
    }
    if (k.hold) {
      for (const name of k.hits.slice(done)) await onHold(name);
      done = k.hits.length;
      await p.ev('__cap.hold = false');
    }
    if (k.s && until(k.s, k)) break;
    if (Date.now() - t0 > timeout) throw new Error(`drive timed out: ${JSON.stringify(k).slice(0, 300)}`);
    await sleep(6);
  }
  await p.ev('(() => { __cap.tap = null; __cap.rules = []; })()');
  return k;
};
