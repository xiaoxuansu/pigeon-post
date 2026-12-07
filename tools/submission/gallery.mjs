// Lays the phone screens (docs/submission/media/screens/) out as the ten gallery pictures, 2400 x 1600, in a headless
// page that draws with the game's own pixel alphabet (compose.ts). Called by capture.mjs; can be rerun alone with
//   node tools/submission/capture.mjs --only-compose
import { writeFileSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { newPage, sleep, MEDIA, SCREENS, WORK, KIT, ROOT, PLACES } from './lib.mjs';

const require = createRequire(join(ROOT, 'package.json'));
const esbuild = require('esbuild');
const W = 2400;
const H = 1600;
export const BG = '#14161a'; // the page's own dark (tools/build-rescue.mjs --bg)
export const PAPER = '#f6ecd4';
export const GOLD = '#f2c14e';
export const DIM = '#9aa1ab';
export const RED = '#e8582c';

/** the compose page: compose.ts bundled, one canvas */
export const composePage = () => {
  const js = esbuild.buildSync({ entryPoints: [join(KIT, 'compose.ts')], bundle: true, format: 'iife', write: false, target: 'es2020', logLevel: 'error' }).outputFiles[0].text;
  const file = join(WORK, 'compose.html');
  writeFileSync(file, `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:${BG}}canvas{display:block}</style><canvas id="out"></canvas><script>${js}</script>`);
  return file;
};

/** a row of phones, centred, with captions above and labels under each */
const row = ({ title, sub, phones, pw, gap, labels = [], sublabels = [], subCol = DIM, titleScale = 7, subScale = 4 }) => {
  const ph = Math.round((pw * 16) / 9);
  const items = [];
  const titleH = titleScale * 7;
  const subH = sub ? subScale * 7 : 0;
  const labH = labels.length ? 3 * 7 + 22 : 0;
  const slabH = sublabels.length ? 2 * 7 + 14 : 0;
  const total = titleH + (sub ? 34 + subH : 0) + 90 + ph + (labH ? 40 + labH : 0) + slabH;
  let y = Math.round((H - total) / 2);
  items.push({ type: 'text', s: title, x: W / 2, y, col: PAPER, scale: titleScale, align: 'center' });
  y += titleH;
  if (sub) { y += 34; items.push({ type: 'text', s: sub, x: W / 2, y, col: GOLD, scale: subScale, align: 'center' }); y += subH; }
  y += 90;
  const rowW = phones.length * pw + (phones.length - 1) * gap;
  let x = Math.round((W - rowW) / 2);
  phones.forEach((src, i) => {
    items.push({ type: 'phone', src: `file://${src}`, x, y, w: pw, h: ph });
    if (labels[i]) items.push({ type: 'text', s: labels[i], x: x + pw / 2, y: y + ph + 40, col: PAPER, scale: 3, align: 'center' });
    if (sublabels[i]) items.push({ type: 'text', s: sublabels[i], x: x + pw / 2, y: y + ph + 40 + labH, col: subCol, scale: 2, align: 'center' });
    x += pw + gap;
  });
  return items;
};

const screen = (name) => join(SCREENS, `${name}.png`);

export const composeGallery = async ({ WORLDS, goalOf }, log = console.log) => {
  const page = await newPage();
  await page.size(W, H, 1);
  await page.go(`file://${composePage()}`);
  const made = [];
  const put = async (name, items) => {
    const missing = items.filter((it) => it.type === 'phone' && !existsSync(it.src.replace('file://', '')));
    if (missing.length) log(`  ${name}: MISSING ${missing.map((m) => m.src.split('/').pop()).join(', ')}`);
    const shown = items.filter((it) => !missing.includes(it));
    await page.ev(`compose(${JSON.stringify({ w: W, h: H, bg: BG, items: shown })})`);
    await sleep(150);
    const buf = await page.png({ x: 0, y: 0, width: W, height: H, scale: 1 });
    const out = join(MEDIA, `${name}.png`);
    writeFileSync(out, buf);
    const mb = statSync(out).size / 1e6;
    log(`  ${name}.png ${mb.toFixed(2)} MB${mb > 5 ? '  OVER 5 MB' : ''}`);
    made.push(out);
  };
  const w = (pl) => WORLDS[pl.id];

  // 01 THE HERO: the six places side by side, each with a letter in the air and its gold line
  // (letter 2 with its gold line; where the gold did not come on for letter 2, letter 3 just after its tap)
  const hero = PLACES.map((pl) => [`${pl.slug}-flight2`, `${pl.slug}-flight3`, `${pl.slug}-throw`].map(screen).find((f) => existsSync(f)) ?? screen(`${pl.slug}-throw`));
  await put('01-hero', row({
    title: 'TEN LETTERS. ONE TAP EACH.',
    sub: 'A DIFFERENT PLACE EVERY DAY.',
    titleScale: 9,
    subScale: 6,
    phones: hero,
    pw: 360,
    gap: 28,
    labels: PLACES.map((pl) => w(pl).name),
    sublabels: PLACES.map((pl) => w(pl).how),
    subCol: GOLD,
  }));

  // 00 THE THUMBNAIL: shown very small in the hackathon's list, so the name is huge and there are only three phones
  {
    const pw = 490;
    const ph = Math.round((pw * 16) / 9);
    const gap = 36;
    const x0 = W - 60 - (3 * pw + 2 * gap);
    const y0 = Math.round((H - ph) / 2);
    const pick = [hero[0], hero[3], hero[4]]; // Chang'an, Beat City, the Moon: three pictures nobody could take for the same place
    const items = pick.map((src, i) => ({ type: 'phone', src: `file://${src}`, x: x0 + i * (pw + gap), y: y0 + (i === 1 ? 60 : 0), w: pw, h: ph }));
    const tx = 90;
    items.push({ type: 'text', s: 'PIGEON', x: tx, y: 430, col: PAPER, scale: 20, align: 'left' });
    items.push({ type: 'text', s: 'POST', x: tx, y: 430 + 20 * 7 + 50, col: PAPER, scale: 20, align: 'left' });
    items.push({ type: 'rect', x: tx, y: 430 + 2 * 20 * 7 + 110, w: 520, h: 10, col: RED });
    items.push({ type: 'text', s: 'TEN LETTERS.', x: tx, y: 900, col: GOLD, scale: 8, align: 'left' });
    items.push({ type: 'text', s: 'ONE TAP EACH.', x: tx, y: 900 + 8 * 7 + 30, col: GOLD, scale: 8, align: 'left' });
    items.push({ type: 'text', s: 'A NEW PLACE EVERY DAY', x: tx, y: 900 + 2 * (8 * 7 + 30) + 20, col: DIM, scale: 5, align: 'left' });
    await put('00-thumbnail', items);
  }

  // 02..07 ONE PER PLACE: the throw with the gold preview, the instant of the tap, the delivery
  for (const [k, pl] of PLACES.entries()) {
    const wd = w(pl);
    await put(`0${k + 2}-${pl.slug}`, row({
      title: wd.name,
      sub: `${wd.age} · ${wd.how}`,
      phones: [screen(`${pl.slug}-throw`), screen(`${pl.slug}-tap`), screen(`${pl.slug}-delivery`)],
      pw: 630,
      gap: 96,
      labels: ['1  THE THROW', '2  THE TAP', '3  DELIVERED'],
      sublabels: ['GOLD: WHERE A TAP NOW SENDS IT', wd.tapWord, ''],
    }));
  }

  // 08 THE LIVING POSTCARD: Chang'an's cover at levels 0, 1, 3, 5
  const g = goalOf('earth');
  await put('08-living-postcard', row({
    title: 'THE LIVING POSTCARD',
    sub: 'EVERY LETTER ANYONE DELIVERS WAKES THE PLACE',
    phones: [0, 1, 3, 5].map((lv) => screen(`postcard-level-${lv}`)),
    pw: 504,
    gap: 64,
    labels: ['LEVEL 0', 'LEVEL 1', 'LEVEL 3', 'LEVEL 5'],
    sublabels: ['NOBODY YET TODAY', g.levels[0], g.levels[2], g.levels[4]],
  }));

  // 09 THE RESULT: the card after a good round, the board, the MAPS album
  await put('09-result', row({
    title: 'ONE MINUTE A DAY',
    sub: 'A CARD WITH A TITLE · A BOARD THE SERVER REFEREES · A STAMP FOR EVERY PLACE',
    phones: [screen('result-card'), screen('result-board'), screen('result-album')],
    pw: 630,
    gap: 96,
    labels: ['THE RESULT CARD', "TODAY'S BOARD", 'THE STAMP ALBUM'],
  }));

  // 10 RESCUE MY LETTER
  await put('10-rescue', row({
    title: 'RESCUE MY LETTER',
    sub: 'A STRANGER CAN DELIVER THE LETTER YOU LOST',
    phones: [screen('rescue-offer'), screen('rescue-flight'), screen('rescue-stranger')],
    pw: 630,
    gap: 96,
    labels: ['A LOST LETTER ON OFFER', 'ONE THROW · THEIR PATH IN GREY', 'DELIVERED BY A STRANGER'],
  }));
  await page.close();
  return made;
};
