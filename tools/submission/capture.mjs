#!/usr/bin/env node
// THE SUBMISSION CAPTURE KIT: the Devpost gallery (ten 2400 x 1600 PNGs) and the video (a WebM under a minute),
// made from the game as it is in src/ right now, by real touches in headless Chrome. One command, rerun on the final build:
//   export PATH="/opt/homebrew/opt/node@24/bin:$PATH"; node tools/submission/capture.mjs [--skip-video] [--only-video] [--only-compose]
// Output: docs/submission/media/ (01..10 *.png, pigeon-post.webm) and docs/submission/media/screens/ (every phone screen used).
// Scratch (the built page, the Chrome profile, the compose page): $CAPTURE_WORK, see tools/submission/lib.mjs.
// Nothing under src/ is edited. The page is built by tools/build-rescue.mjs WITHOUT the test row of maps, and the
// standalone build's SAMPLE level key is left unpainted (lib.mjs, buildPage); everything else the page draws is as built,
// including its honest SAMPLE labels on the scripted sample couriers and the sample Lost Letter Office.
import { writeFileSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { buildPage, launchChrome, gamePage, drive, sleep, ensureDirs, readWorlds, PLACES, SCREENS, WORK } from './lib.mjs';
import { composeGallery } from './gallery.mjs';
import { recordVideo } from './video.mjs';

const args = process.argv.slice(2);
const onlyVideo = args.includes('--only-video');
const onlyCompose = args.includes('--only-compose');
const skipVideo = args.includes('--skip-video');
const T0 = Date.now();
const log = (...a) => console.log(`[${((Date.now() - T0) / 1000).toFixed(0).padStart(4)}s]`, ...a);

ensureDirs();
const PAGE = join(WORK, 'page.html');
const URL0 = `file://${PAGE}`;
// THE CALENDAR the kit pins with ?day= (1-based): from day 8 on the rotation runs Chang'an, Atlantis, Steam City,
// Beat City, the Moon, the Star Ring (TURN = 7 in src/game/rescue.ts). Day 8 is the warm-up, days 14..19 are the
// six places as "today", day 20 (Chang'an again, nobody's letters yet) is the video's.
const WARM_DAY = 8;
const PLACE_DAY = (i) => 14 + i;
const POSTCARD_DAY = 14; // shot before Chang'an's round of day 14 is played
const VIDEO_DAY = 20;

// the page plays at 1 x (a thumb at 3 x falls behind: Chrome paints slower) and is shot at 3 x (1080 x 1920): the
// switch is made while the harness holds the frame, so the shot is exactly the frame the rule saw
const shotTo = async (p, name) => {
  await p.size(360, 640, 3);
  await sleep(250);
  const buf = await p.png();
  await p.size(360, 640, 1);
  writeFileSync(join(SCREENS, `${name}.png`), buf);
  log('  screen', name);
  return buf;
};
const st = async (p) => JSON.parse(await p.ev('JSON.stringify(__rescue.state())'));
const lost = async (p) => JSON.parse(await p.ev('JSON.stringify(__rescue.lost())'));
const boxes = async (p) => JSON.parse(await p.ev('JSON.stringify(__rescue.boxes())'));
const open = async (p, query) => {
  await p.go(`${URL0}?${query}`);
  for (let i = 0; i < 40; i++) {
    try { if (await p.ev('!!(window.__rescue && __rescue.state().phase)')) break; } catch { /* loading */ }
    await sleep(150);
  }
  await sleep(900);
};

// THE THUMB: touches while a touch would deliver into an open target, a little after that window opens
const THUMB = (late = 0.14, skip = -1) => `(s, c) => s.n !== ${skip} && c.litSince >= 0 && s.time - c.litSince >= ${late}`;

const gallery = async (p) => {
  // the screens are all this kit's own: last run's are cleared, so a state not reached this time is missing, not stale
  for (const f of readdirSync(SCREENS)) if (f.endsWith('.png')) rmSync(join(SCREENS, f));
  // 0. the warm-up round a first visit plays (so that every later cover is an ordinary day, not a FIRST DELIVERY)
  log('warm-up round (Chang\'an, day 8), not shot');
  await open(p, `day=${WARM_DAY}`);
  await drive(p, { tap: THUMB(0.06), until: (s) => s.phase === 'done' && s.card });

  // 1. THE LIVING POSTCARD: Chang'an's cover at levels 0..5 of the scripted sample day, nobody's own letters in it yet
  for (const lv of [0, 1, 2, 3, 4, 5]) {
    await open(p, `day=${POSTCARD_DAY}&level=${lv}`);
    await sleep(1200);
    // hold on a frame where the cover's own letter is not in the middle of the picture (it is the cover, moving)
    await drive(p, { rules: [{ name: 'cover', test: '(s) => s.phase === "attract" && s.flying && !s.tapped && s.gold >= 0 && !s.word', delay: 0.15 }], onHold: async () => shotTo(p, `postcard-level-${lv}`), until: (s, k) => k.hits.length >= 1 && !k.hold, timeout: 10000 });
  }

  // 2. THE SIX PLACES: the throw with the gold preview, the instant of the tap, the delivery, and a letter mid-flight; then the round to its end
  for (const pl of PLACES) {
    log(`place ${pl.slug} (day ${PLACE_DAY(pl.i)})`);
    await open(p, `day=${PLACE_DAY(pl.i)}`);
    // an owner's slip from an earlier day's lost letter is read first (THANKS), so the throw is shot on a clear cover
    const L0 = await lost(p);
    if (L0.slip) { await p.stage(L0.slip.ok); await sleep(500); }
    const s0 = await st(p);
    if (s0.world !== pl.id) throw new Error(`day ${PLACE_DAY(pl.i)} opened ${s0.world}, not ${pl.id}: the calendar has changed`);
    const last = pl.id === 'orbit';
    await drive(p, {
      // the Star Ring's round loses its ninth letter on purpose: the scripted stranger then delivers it (the slip)
      tap: THUMB(0.06, last ? 8 : -1),
      rules: [
        { name: 'throw', test: '(s) => s.phase === "attract" && s.flying && !s.tapped && s.gold >= 0', delay: 0.04 },
        { name: 'tap', test: '(s) => s.n === 0 && s.tapped && s.flying', delay: 0.12 },
        { name: 'delivery', test: '(s) => s.marks.split(",").includes("in")', delay: 0.1 },
        { name: 'flight2', test: '(s) => s.phase === "play" && s.n === 1 && s.flying && !s.tapped && s.gold >= 0', delay: 0.02 },
        { name: 'flight3', test: '(s) => s.phase === "play" && s.n === 2 && s.flying && s.tapped', delay: 0.25 },
      ],
      onHold: async (name) => shotTo(p, `${pl.slug}-${name}`),
      until: (s) => s.phase === 'done' && s.card,
    });
    await sleep(600);
    const s1 = await st(p);
    log(`  round: ${s1.marks} · ${s1.score.points} points`);
    await shotTo(p, `${pl.slug}-card`);
    if (pl.id === 'earth') {
      // THE RESULT: the card, then the board (a sheet of paper over the picture)
      await shotTo(p, 'result-card');
      const acts = s1.acts;
      const b = await boxes(p);
      await p.stage(b.acts[acts.indexOf('BOARD')]);
      await sleep(1600);
      await shotTo(p, 'result-board');
    }
    if (last) {
      // THE LOST LETTER OFFICE: the offer on the card, the one-letter rescue with the owner's grey path, the save
      const L = await lost(p);
      if (L.cardKeys && L.cardOffer) {
        await shotTo(p, 'rescue-offer');
        await p.stage(L.cardKeys.yes);
        await sleep(300);
        await drive(p, {
          tap: THUMB(0.12),
          rules: [
            { name: 'rescue-flight', test: '(s) => s.flying && !s.tapped && s.t > 0.35', delay: 0 },
            { name: 'rescue-saved', test: '(s) => s.phase === "done" && s.card', delay: 0.5 },
          ],
          onHold: async (name) => shotTo(p, name),
          until: (s, k) => k.hits.includes('rescue-saved') && !k.hold,
          timeout: 30000,
        });
      } else log('  NO OFFER on the card: the rescue phones are left out');
      // THE OWNER'S SLIP: open the day again; the scripted stranger has delivered the letter this round lost
      await open(p, `day=${PLACE_DAY(pl.i)}`);
      await sleep(600);
      const L2 = await lost(p);
      if (L2.slip) await shotTo(p, 'rescue-stranger');
      else log('  NO STRANGER SLIP on the cover');
      // THE ALBUM: MAPS on the cover, six stamps' mounts
      const b = await boxes(p);
      await p.stage(b.coverMaps);
      await sleep(900);
      await shotTo(p, 'result-album');
    }
  }
};

const main = async () => {
  log('building the page');
  const built = await buildPage(PAGE);
  log(built.hidden ? 'built (SAMPLE key unpainted)' : 'built (WARNING: SAMPLE key could not be unpainted)');
  const worlds = await readWorlds();
  const chrome = await launchChrome();
  try {
    if (!onlyVideo && !onlyCompose) {
      const p = await gamePage(360, 640, 1);
      await gallery(p);
      if (p.errors.length) log('PAGE ERRORS', p.errors);
      await p.close();
    }
    if (!onlyVideo) {
      log('composing the gallery');
      await composeGallery(worlds, log);
    }
    if (!skipVideo && !onlyCompose) {
      log('recording the video');
      await recordVideo({ page: URL0, day: VIDEO_DAY, placeDay: PLACE_DAY, worlds, log });
    }
  } finally {
    chrome.kill();
  }
  log('done');
};
main().catch((e) => { console.error(e); process.exit(1); });
