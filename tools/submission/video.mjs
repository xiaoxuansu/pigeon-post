// THE VIDEO: one page of the game, played by real touches in real time, recorded by video-comp.ts (MediaRecorder on a
// 1920 x 1080 canvas at 30 fps), pulled out over CDP, given its duration (WebM from MediaRecorder has none), checked.
// Storyboard (silent, captions carry it): title on Chang'an's cover; Chang'an, two letters saved and one lost; about
// six seconds each of the other five places, the tap and a delivery; the Living Postcard waking level by level; the
// result card and the album; the end card.
import { writeFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { gamePage, newPage, drive, finger, sleep, MEDIA, SCREENS, WORK, KIT, ROOT, PLACES } from './lib.mjs';
import { fixWebmDuration } from './webm.mjs';

const require = createRequire(join(ROOT, 'package.json'));
const esbuild = require('esbuild');
const PAPER = '#f6ecd4';
const GOLD = '#f2c14e';
const DIM = '#9aa1ab';
const WHITE = '#ffffff';
/** the sample level key on the cover (COVER_SAMPLE in src/proto/rescue.ts): left unpainted in this build, still touchable */
/** the day of the off-air round for the result card: Chang'an (ROTATION from TURN 7: day index 25), unplayed */
const RESULT_DAY = 26;
const SAMPLE_KEY = { x: 302, y: 29, w: 46, h: 19 };

export const OUT = join(MEDIA, 'pigeon-post.webm');

export const recordVideo = async ({ page: url, day, placeDay, worlds: { WORLDS, goalOf }, log = console.log }) => {
  const comp = esbuild.buildSync({ entryPoints: [join(KIT, 'video-comp.ts')], bundle: true, format: 'iife', write: false, target: 'es2020', logLevel: 'error' }).outputFiles[0].text;
  const p = await gamePage(360, 640, 1);
  await p.go(`${url}?day=${day}&level=0`);
  for (let i = 0; i < 40 && !(await p.ev('!!(window.__rescue && __rescue.state().phase)')); i++) await sleep(150);
  await p.ev(comp);
  const st = async () => JSON.parse(await p.ev('JSON.stringify(__rescue.state())'));
  const look = (l, cut = true) => p.ev(`__rec.set(${JSON.stringify(l)}, ${cut})`);
  const line = (s, scale, col) => ({ s, scale, col });
  const placeLook = (id, extra = []) => {
    const w = WORLDS[id];
    return {
      mode: 'live',
      left: [line(w.name, w.name.length > 10 ? 5 : 6, PAPER), line(w.age, 3, DIM)],
      right: [line('ONE TAP:', 3, DIM), line(w.how.replace(/^TAP: /, ''), w.how.length > 22 ? 3 : 4, GOLD), ...extra],
    };
  };
  const THUMB = (late, skipFrom = 99) => `(s, c) => s.n < ${skipFrom} && c.litSince >= 0 && s.time - c.litSince >= ${late}`;
  const goDay = async (d) => { await p.ev(`__rescue.day(${d - 1})`); await sleep(80); };

  // OFF AIR, in a tab of its own: a round of Chang'an on a day of its own (day 26, which nobody has played), as
  // today's round; its result card is handed to the recorder as a still
  log('  off air: a round for the result card');
  const q = await gamePage(360, 640, 1);
  await q.go(`${url}?day=${RESULT_DAY}`);
  for (let i = 0; i < 40 && !(await q.ev('!!(window.__rescue && __rescue.state().phase)')); i++) await sleep(150);
  await sleep(800);
  await drive(q, { tap: THUMB(0.05), until: (s) => s.phase === 'done' && s.card });
  await sleep(1400);
  const result = JSON.parse(await q.ev('JSON.stringify(__rescue.state().score)'));
  const still = await q.ev('document.getElementById("rescue").toDataURL("image/png")');
  await q.close();
  log(`  off air: ${result.delivered} of 10, ${result.postmarks} postmarks`);
  await p.ev(`__rec.setStill(${JSON.stringify(still)})`);
  await sleep(500);

  const mime = await p.ev('__rec.start(9000000)');
  log(`  recording (${mime})`);
  const t = async () => p.ev('__rec.elapsed()');
  const until = async (secs) => { while ((await t()) < secs) await sleep(10); };
  /** plays on (touching when the thumb asks) until `secs` on the recording's clock, or `done(state)` */
  const playTo = async (secs, tap, done = null) => {
    await p.ev(`(() => { __cap.reset(); __cap.tap = ${tap ?? 'null'}; })()`);
    for (;;) {
      const k = await p.ev('(() => { const k = __cap.peek(); k.now = __rec.elapsed(); return k; })()');
      if (k.wantTap >= 0) {
        await finger(p);
        await p.ev('(() => { __cap.wantTap = -1; if (__cap.tapHold) { __cap.tapHold = false; __cap.hold = false; } })()');
        continue;
      }
      if (k.now >= secs || (done && k.s && done(k.s))) break;
      await sleep(4);
    }
    await p.ev('__cap.reset()');
  };
  const marks = [];

  // 0-4 s: THE TITLE on Chang'an's cover (the cover's own letter flies, nobody touches)
  await look({ mode: 'live', left: [line('PIGEON', 8, PAPER), line('POST', 8, PAPER), line('A DAILY GAME ON REDDIT', 3, DIM)], right: [line('TEN LETTERS.', 4, PAPER), line('ONE TAP EACH.', 4, PAPER), line('A DIFFERENT PLACE', 4, GOLD), line('EVERY DAY.', 4, GOLD)] }, false);
  await until(4);
  marks.push(['title', 0]);

  // 4-14 s: CHANG'AN, two letters saved with the umbrella, the third left to fall
  await goDay(placeDay(0));
  await look(placeLook('earth', [line('', 2, DIM), line('TWO SAVED, ONE LOST', 3, WHITE)]));
  marks.push(['changan', await t()]);
  await playTo(14.5, THUMB(0.06, 2), (s) => s.world === 'earth' && s.marks.split(',').filter(Boolean).length >= 3);
  await until(14.5);

  // about 6 s each: the other five places, the tap and a delivery
  for (const pl of PLACES.slice(1)) {
    const start = await t();
    await goDay(placeDay(pl.i));
    await look(placeLook(pl.id));
    marks.push([pl.slug, start]);
    let got = -1;
    await playTo(start + 8.5, THUMB(0.06), (s) => {
      if (got < 0 && s.world === pl.id && s.marks.includes('in')) got = Date.now();
      return got > 0 && Date.now() - got > 900;
    });
    await until(start + 5.6);
  }

  // THE LIVING POSTCARD: Chang'an's cover on the video's own day, the level stepping up 0 to 5
  const pcStart = await t();
  await goDay(day);
  const g = goalOf('earth');
  await look({ mode: 'live', left: [line('THE LIVING', 5, PAPER), line('POSTCARD', 5, PAPER), line('', 2, DIM), line('EVERY LETTER ANYONE', 3, DIM), line('DELIVERS WAKES', 3, DIM), line('THE PLACE', 3, DIM)], right: [line('LEVEL 0', 4, GOLD), line('NOBODY YET', 3, DIM)] });
  marks.push(['postcard', pcStart]);
  await sleep(700);
  for (let lv = 1; lv <= 5; lv++) {
    await p.stage(SAMPLE_KEY);
    await look({ mode: 'live', left: [line('THE LIVING', 5, PAPER), line('POSTCARD', 5, PAPER), line('', 2, DIM), line('EVERY LETTER ANYONE', 3, DIM), line('DELIVERS WAKES', 3, DIM), line('THE PLACE', 3, DIM)], right: [line(`LEVEL ${lv}`, 4, GOLD), line(g.levels[lv - 1] ?? '', 3, PAPER)] }, false);
    await until(pcStart + 0.7 + lv * 1.0);
  }
  const lvl = JSON.parse(await p.ev('JSON.stringify(__rescue.says().sampleLevel)'));
  if (lvl !== 5) log(`  WARNING: the postcard ended at level ${lvl}, not 5`);

  // THE RESULT CARD (the still of the round played off air), then the album, live
  const rStart = await t();
  await look({ mode: 'still', left: [line('A CARD', 5, PAPER), line('WITH A TITLE', 5, PAPER), line('', 2, DIM), line('A BOARD THE', 3, DIM), line('SERVER REFEREES', 3, DIM)], right: [line(`${result.delivered} OF 10 IN`, 4, GOLD), line(`${result.postmarks} POSTMARK${result.postmarks === 1 ? '' : 'S'}`, 3, PAPER), line(result.gold ? 'A GOLD SEAL' : '', 3, PAPER)] });
  marks.push(['result', rStart]);
  // meanwhile the page behind goes to the album: MAPS on the cover
  const b = JSON.parse(await p.ev('JSON.stringify(__rescue.boxes())'));
  await until(rStart + 2.4);
  await p.stage(b.coverMaps);
  await sleep(250);
  await look({ mode: 'live', left: [line('A STAMP', 5, PAPER), line('FOR EVERY', 5, PAPER), line('PLACE', 5, PAPER)], right: [line('SIX PLACES', 4, GOLD), line('ONE A DAY', 3, PAPER), line('AND ROUND AGAIN', 3, PAPER)] });
  marks.push(['album', await t()]);
  await until(rStart + 5.2);

  // THE END CARD
  await look({ mode: 'end', end: [line('PIGEON POST', 12, PAPER), line('A NEW PLACE EVERY DAY', 5, GOLD), line('R/PIGEON_POST_DEV', 4, DIM)] });
  marks.push(['end', await t()]);
  await until(rStart + 5.2 + 2.2);
  const r = await p.ev('__rec.stop()');
  log(`  recorded ${r.secs.toFixed(1)} s, ${r.frames} frames drawn, ${(r.size / 1e6).toFixed(1)} MB, ${r.mime}`);
  // pull the bytes out in slices
  const parts = [];
  for (let at = 0; at < r.size; at += 4 << 20) parts.push(Buffer.from(await p.ev(`__rec.read(${at}, ${4 << 20})`), 'base64'));
  const raw = Buffer.concat(parts);
  const fixed = fixWebmDuration(raw, r.secs * 1000);
  writeFileSync(OUT, fixed.buf);
  log(`  wrote ${OUT} (${(fixed.buf.length / 1e6).toFixed(1)} MB${fixed.ok ? ', duration written' : ', DURATION NOT WRITTEN'})`);
  log(`  segments: ${marks.map(([n, s]) => `${n}@${s.toFixed(1)}`).join(' ')}`);
  if (p.errors.length) log('  PAGE ERRORS', p.errors);
  await p.close();
  return checkVideo(OUT, r.secs, log);
};

/** loads the file in a page: its duration, and a few decoded frames saved as PNGs (media/screens/video-frame-*.png) */
export const checkVideo = async (file, secs, log = console.log) => {
  const p = await newPage();
  await p.size(1920, 1080, 1);
  const html = join(WORK, 'check-video.html');
  writeFileSync(html, `<!doctype html><style>html,body{margin:0;background:#000}video{display:block;width:1920px;height:1080px}</style><video id="v" muted playsinline preload="auto" src="file://${file}"></video>`);
  await p.go(`file://${html}`);
  const meta = await p.ev(`new Promise((res) => { const v = document.getElementById('v'); const go = () => res({ d: v.duration, w: v.videoWidth, h: v.videoHeight }); if (v.readyState >= 1) go(); else { v.onloadedmetadata = go; v.onerror = () => res({ err: String(v.error && v.error.message) }); } })`);
  log(`  check: duration ${meta.d} s, ${meta.w} x ${meta.h}${meta.err ? ` ERROR ${meta.err}` : ''}`);
  const frames = [];
  const at = [1, 6, 9, 13, 17, 23, 28, 34, 39, 42, 45, 47, 50, 53, 55];
  for (const s of at) {
    if (!(s < (Number.isFinite(meta.d) ? meta.d : secs))) continue;
    const ok = await p.ev(`new Promise((res) => { const v = document.getElementById('v'); const t = setTimeout(() => res(false), 8000); v.onseeked = () => { clearTimeout(t); requestAnimationFrame(() => requestAnimationFrame(() => res(true))); }; v.currentTime = ${s}; })`);
    const name = `video-frame-${String(s).replace('.', '_')}s`;
    writeFileSync(join(SCREENS, `${name}.png`), await p.png({ x: 0, y: 0, width: 1920, height: 1080, scale: 0.5 }));
    frames.push({ s, ok });
  }
  log(`  check: frames ${frames.map((f) => `${f.s}${f.ok ? '' : '(no seek)'}`).join(' ')}`);
  await p.close();
  return { duration: meta.d, size: statSync(file).size, frames };
};
