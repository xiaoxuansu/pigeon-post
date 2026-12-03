#!/usr/bin/env node
// Renders the playtest and photographs it, so drawn things can be judged
// against the locked reference pictures in refs/locked/.
//   node tools/artcheck.mjs --out docs/reviews/art/<name> [--port 9301]
// Writes: specimen.png (every drawn thing on plain ground, 3x), s1..s4.png
// (the four screens of the room, 2x), ui.png, win.png.
// Give every concurrent run its own --port.
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const port = Number(arg('port', '9301'));
const out = resolve(arg('out', 'docs/reviews/art/latest'));
mkdirSync(out, { recursive: true });
const tmp = join(ROOT, '.artcheck');
mkdirSync(tmp, { recursive: true });
const page = join(tmp, `page-${port}.html`);
execFileSync('node', ['tools/build-proto.mjs', page], { cwd: ROOT, stdio: ['ignore', 'ignore', 'inherit'] });
writeFileSync(page, '<!doctype html><meta charset="utf-8">' + readFileSync(page, 'utf8'));

const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${join(tmp, 'chrome-' + port)}`, '--window-size=1920,1056', 'file://' + page], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  let list;
  for (let i = 0; i < 40; i++) { try { list = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); break; } catch { await sleep(300); } }
  const ws = new WebSocket(list.find((x) => x.type === 'page').webSocketDebuggerUrl);
  let id = 0; const errors = [];
  ws.addEventListener('message', (ev) => { const m = JSON.parse(ev.data); if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text); });
  const send = (m, p = {}) => new Promise((res) => { const i = ++id; const h = (ev) => { const x = JSON.parse(ev.data); if (x.id === i) { ws.removeEventListener('message', h); res(x.result); } }; ws.addEventListener('message', h); ws.send(JSON.stringify({ id: i, method: m, params: p })); });
  await new Promise((r) => ws.addEventListener('open', r));
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1056, deviceScaleFactor: 1, mobile: false });
  await sleep(800);
  const ev = async (e) => (await send('Runtime.evaluate', { expression: e, returnByValue: true })).result.value;
  const show = (w, h) => ev(`(()=>{const c=document.getElementById('game');if(c.parentNode!==document.body){document.body.innerHTML='';document.body.appendChild(c);}document.body.style.cssText='margin:0;padding:0;background:#000';c.style.cssText='width:${w}px;height:${h}px;image-rendering:pixelated;border:0;display:block';})()`);
  const shot = async (name, w, h, wait = 200) => { await sleep(wait); const s = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: w, height: h, scale: 1 } }); writeFileSync(join(out, name), Buffer.from(s.data, 'base64')); };
  const run = (js) => ev(`(()=>{const L=__ld;L.manual=true;${js}})()`);
  await ev('__ld.mode(false)');
  await show(1280, 704);
  await run('L.specimen(true); L.step([],1);');
  await sleep(200);
  { const sp = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: 1280, height: 704, scale: 1 } }); writeFileSync(join(out, 'specimen.png'), Buffer.from(sp.data, 'base64')); }
  await run('L.specimen(false);');
  await show(1280, 704);
  const scenes = [
    ['s1.png', "L.reset(); L.step([],140);"],
    ['s2.png', "L.reset(); L.player.x=52; L.step(['right'],40); L.step([],100);"],
    ['s3.png', "L.reset(); L.feed('a'); L.player.x=92; L.step(['right'],30); L.step([],100);"],
    ['s4.png', "L.skip(); L.step(['right'],60); L.step([],100);"],
    ['ui.png', "L.reset(); L.feed('a'); L.feed('b'); L.player.x=96; L.step(['right'],10); L.toast('A paper kite. Mail tied to it rides the wind.'); L.setAim(50); L.step(['throw'],22);"],
  ];
  for (const [name, js] of scenes) { await run(js); await shot(name, 1280, 704); }
  // motion strips: consecutive moments of each action, cropped around the courier, 3x
  const strip = (name, setup, keys, frames, every) => ev(`(()=>{const L=__ld;L.manual=true;${setup};const cv=document.getElementById('game');let s=document.getElementById('strip');if(!s){s=document.createElement('canvas');s.id='strip';document.body.appendChild(s);}const CW=112,CH=96;s.width=CW*${frames}*2;s.height=CH*2;s.style.cssText='position:absolute;left:0;top:0;width:'+(CW*${frames}*2)+'px;height:'+(CH*2)+'px;image-rendering:pixelated;z-index:9';const x=s.getContext('2d');x.imageSmoothingEnabled=false;for(let i=0;i<${frames};i++){L.step(${JSON.stringify(keys)},${every});L.redraw();x.drawImage(cv,2*Math.max(0,Math.min(640-CW,Math.round(L.screenX()-CW/2))),2*Math.max(0,Math.min(352-CH,Math.round(L.player.y*16-CH+20))),CW*2,CH*2,i*CW*2,0,CW*2,CH*2);}})()`);
  const motions = [
    ['m-run.png', "L.reset(); L.player.x=40; L.step(['right'],30)", ['right'], 10, 3],
    ['m-jump.png', "L.reset(); L.player.x=40; L.step(['right'],30); L.step(['right','jump'],1)", ['right', 'jump'], 10, 4],
    ['m-throw.png', "L.reset(); L.player.x=40; L.step([],20); L.setAim(45)", ['throw'], 10, 3],
    ['m-gallop.png', "L.reset(); let g=0; while(L.player.x<6.6&&g++<400)L.step(['right'],1); L.step([],12); L.step(['interact'],1); L.player.x=36; L.step(['right'],70)", ['right'], 10, 2],
    ['m-horsejump.png', "L.reset(); let g2=0; while(L.player.x<6.6&&g2++<400)L.step(['right'],1); L.step([],12); L.step(['interact'],1); L.player.x=36; L.step(['right'],70); L.step(['right','jump'],1)", ['right', 'jump'], 10, 5],
    ['m-climb.png', "L.skip(); let g3=0; while(L.player.x>133.6&&g3++<300)L.step(['left'],1); L.step(['down'],30)", ['up'], 10, 4],
  ];
  for (const [name, setup, keys, frames, every] of motions) {
    await strip(name, setup, keys, frames, every);
    await sleep(80);
    const sh = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: 112 * frames * 2 > 1920 ? 1920 : 112 * frames * 2, height: 192, scale: 1 } });
    writeFileSync(join(out, name), Buffer.from(sh.data, 'base64'));
  }
  await ev("document.getElementById('strip')?.remove()");
  // cost of one full redraw of a busy screen, averaged
  const perf = await ev("(()=>{const L=__ld;L.manual=true;L.skip();L.step(['right'],30);const t=performance.now();for(let i=0;i<200;i++)L.redraw();return ((performance.now()-t)/200).toFixed(2)})()");
  writeFileSync(join(out, 'perf.txt'), `one full redraw of the last screen: ${perf} ms on this machine (budget: 16.7 ms per frame on a phone several times slower)\n`);
  await run("L.skip(); L.feed('d'); L.player.x=156; L.step(['right'],60); L.manual=false;");
  await shot('win.png', 1280, 704, 1700);
  console.log(`artcheck: wrote specimen.png s1-s4.png ui.png win.png m-*.png perf.txt (redraw ${perf} ms) to ${out}; page errors: ${errors.length ? errors.join(' | ') : 'none'}`);
} finally {
  chrome.kill('SIGKILL');
}
process.exit(0);
