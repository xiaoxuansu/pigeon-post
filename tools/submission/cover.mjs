// The cover (Devpost thumbnail) from a painted illustration: the picture full-bleed, the name and the tagline set over
// its open sky in the game's own pixel alphabet.   node tools/submission/cover.mjs <picture.png> [out-name]
import { writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { newPage, sleep, MEDIA, launchChrome, ensureDirs } from './lib.mjs';
import { composePage } from './gallery.mjs';

const src = resolve(process.argv[2]);
const name = process.argv[3] ?? 'cover';
const W = 2400, H = 1600, INK = '#2a1a22', PAPER = '#fff6dc', GOLD = '#ffd977';
const cx = Number(process.argv[4] ?? 1500), ty = Number(process.argv[5] ?? 96);
const edged = (s, x, y, col, scale, d) => [
  ...[[-d, 0], [d, 0], [0, -d], [0, d], [d, d * 2]].map(([dx, dy]) => ({ type: 'text', s, x: x + dx, y: y + dy, col: INK, scale, align: 'center' })),
  { type: 'text', s, x, y, col, scale, align: 'center' },
];
const items = [
  { type: 'image', src: `file://${src}`, x: 0, y: 0, w: W, h: H },
  ...edged('PIGEON POST', cx, ty, PAPER, 17, 8),
  ...edged('TEN LETTERS. ONE TAP EACH.', cx, ty + 17 * 7 + 44, GOLD, 6, 4),
];
ensureDirs();
const chrome = await launchChrome();
const page = await newPage();
await page.size(W, H, 1);
await page.go(`file://${composePage()}`);
for (const [n, w, h] of [[name, W, H], [`${name}-small`, 300, 200]]) {
  await page.ev(`compose(${JSON.stringify({ w: W, h: H, bg: '#14161a', items })})`);
  await sleep(300);
  if (w !== W) await page.ev(`(() => { const a = document.getElementById('out'); const b = document.createElement('canvas'); b.width = ${w}; b.height = ${h}; const c = b.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(a, 0, 0, ${w}, ${h}); a.width = ${w}; a.height = ${h}; a.style.width = '${w}px'; a.style.height = '${h}px'; a.getContext('2d').drawImage(b, 0, 0); })()`);
  writeFileSync(join(MEDIA, `${n}.png`), await page.png({ x: 0, y: 0, width: w, height: h, scale: 1 }));
  console.log(`${n}.png`);
}
chrome.kill();
process.exit(0);
