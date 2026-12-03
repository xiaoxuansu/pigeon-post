#!/usr/bin/env node
// Bundles the portrait sample (src/proto/golf.ts) into one HTML page.
//   node tools/build-golf.mjs <out.html>
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = process.argv[2];
if (!out) {
  console.error('usage: node tools/build-golf.mjs <out.html>');
  process.exit(2);
}
const js = execFileSync(join(ROOT, 'node_modules/.bin/esbuild'), ['src/proto/golf.ts', '--bundle', '--format=iife', '--minify', '--target=es2020'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
const html = `<meta charset="utf-8">
<title>Par Avion</title>
<meta name="claude:viewport-fit-sides" content="cover">
<style>
/* Portrait first: one short strip of chrome, then the tall scene owns the screen. Everything needed to play is on the picture, and nothing is below it. */
:root { --bg: #14161a; --panel: #1c2026; --ink: #ece8de; --dim: #9aa1ab; --rule: #313842; --hot: #f2c14e; --red: #c8371b; --paper: #f6ecd4; --line: #2b2030; color-scheme: dark;
  --mono: ui-monospace, 'SF Mono', Menlo, Consolas, monospace; --serif: Georgia, 'Times New Roman', serif }
* { box-sizing: border-box }
html, body { height: 100%; overflow: hidden }
body { background: var(--bg); color: var(--ink); font-family: var(--mono); font-size: 13px; line-height: 1.5; margin: 0; padding: 6px 15px 0 }
.wrap { width: 100%; max-width: 360px; margin: 0 auto; display: flex; flex-direction: column; gap: 6px }
.wrap > * { min-width: 0 }
.top { display: flex; align-items: center; gap: 8px; height: 30px; font: 600 11.5px var(--mono); letter-spacing: 0.06em; text-transform: uppercase; white-space: nowrap }
h1 { font: inherit; letter-spacing: 0.1em; margin: 0; color: var(--hot) }
.day { color: var(--ink); overflow: hidden; text-overflow: ellipsis; flex: 1 }
.streak { color: var(--dim) }
.streak.on { color: var(--hot) }
.top button { height: 30px; padding: 0 10px; font: inherit; color: #ffe2a8; background: var(--red); border: 1px solid var(--hot); border-radius: 7px; cursor: pointer }
.stage { position: relative; line-height: 0; width: min(100%, calc((100dvh - 48px) * 0.5625)); margin: 0 auto }
/* the bitmap is 360 units wide: at 360 css px every unit is exactly one px, so the pixel letters stay whole */
/* and on a shorter screen the whole picture shrinks to fit its height: nothing is ever below the fold */
canvas { width: 100%; max-width: 100%; min-width: 0; height: auto; aspect-ratio: 9 / 16; display: block; image-rendering: pixelated; border-radius: 6px; touch-action: none; cursor: crosshair; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none }
@media (max-resolution: 1.9dppx) { canvas { image-rendering: auto } }
/* what the game says: real type over the top of the picture, never in the way of a touch */
.note { position: absolute; left: 8px; right: 8px; top: 30px; padding: 7px 10px 8px; background: var(--paper); color: var(--line); border-top: 2px solid var(--red); border-radius: 0 0 5px 5px; font: 14px/1.35 var(--serif); pointer-events: none; box-shadow: 0 2px 0 rgba(20, 16, 28, 0.35) }
/* when the courier or the jar is at the top of the picture, the game speaks from lower down, clear of the bag */
.note.low { top: auto; bottom: 12%; border-top: 0; border-bottom: 2px solid var(--red); border-radius: 5px 5px 0 0 }
@media (max-height: 700px) { .note { font-size: 13px; padding: 5px 8px 6px } }
button:focus-visible, input:focus-visible { outline: 2px solid var(--hot); outline-offset: 1px }
[hidden] { display: none !important }
/* the line on the letter: asked for on the delivery card, in real type so a phone's keyboard can write it */
.msg { position: absolute; left: 10.5%; width: 79%; margin: 0; padding: 0 8px; border: 0; border-radius: 0; background: transparent; color: var(--line); font: italic 16px/1 var(--serif); min-width: 0 }
.msg::placeholder { color: #8a7a60; opacity: 1 }
/* what the jar has just read */
.says { position: absolute; transform: translate(-50%, -100%); max-width: 62%; width: max-content; padding: 5px 9px 6px; background: #fffaf0; color: var(--line); border: 2px solid var(--line); border-radius: 9px; font: italic 13px/1.3 var(--serif); pointer-events: none; text-align: center; box-shadow: 0 2px 0 rgba(20, 16, 28, 0.35) }
.says.under { transform: translate(-50%, 0) }
/* a sheet of paper over the picture: the board, the album, the comment */
.sheet { position: absolute; inset: 0; overflow-y: auto; -webkit-overflow-scrolling: touch; background: var(--paper); color: var(--line); border-radius: 6px; border-top: 3px solid var(--red); padding: 10px 12px 16px; font: 12px/1.45 var(--mono); line-height: 1.45 }
.sheet.tabs { bottom: 5.4% }
.sh-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 8px }
.sheet h2 { margin: 0; font: 700 14px var(--mono); letter-spacing: 0.08em; text-transform: uppercase; color: var(--red) }
.sheet h3 { margin: 12px 0 6px; font: 700 11px var(--mono); letter-spacing: 0.1em; text-transform: uppercase; color: #6d5f4a; border-bottom: 1px solid #d8c9a6; padding-bottom: 3px }
.sheet p { margin: 0 0 8px }
.sheet button { font: 700 11px var(--mono); letter-spacing: 0.06em; text-transform: uppercase; color: var(--paper); background: #5a3a24; border: 0; border-bottom: 2px solid #3a2416; border-radius: 3px; min-height: 30px; padding: 0 10px; cursor: pointer }
.sheet .sh-x { background: var(--red); border-bottom-color: #8f2414; min-height: 32px }
.sh-warn { background: #fbe7a8; border-left: 3px solid #b98420; padding: 6px 8px; font-size: 11.5px }
.sh-dim { color: #6d5f4a; font-size: 11.5px }
.sh-ok { color: #2a5738; font-weight: 700 }
.sh-key { font-size: 10.5px; color: #6d5f4a; white-space: pre-wrap }
.sh-pre { margin: 0 0 8px; padding: 10px; background: #fffaf0; border: 1px dashed #b9a67c; font: 13px/1.6 var(--mono); white-space: pre-wrap; -webkit-user-select: text; user-select: text }
.sh-btn { width: 100%; min-height: 38px !important; margin-bottom: 8px }
.sh-teaser { margin-top: 12px !important; padding: 8px; background: var(--line); color: #ffe9a0; text-align: center; font-weight: 700; letter-spacing: 0.04em }
.sh-rows { list-style: none; margin: 0; padding: 0 }
.row { padding: 6px 0 5px; border-bottom: 1px solid #d8c9a6 }
.row.mine { background: #fbe7a8; margin: 0 -6px; padding-left: 6px; padding-right: 6px }
.row-top { display: flex; align-items: center; gap: 6px }
.row-n { width: 14px; font-weight: 700; color: #6d5f4a }
.row-who { font-weight: 700 }
.chip { font-size: 9px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; padding: 1px 4px; border: 1px solid #6d5f4a; color: #6d5f4a; border-radius: 2px }
.chip.you { border-color: var(--red); color: var(--red) }
.sq { display: inline-flex; gap: 2px; margin-left: auto }
.sh-key .sq { margin-left: 0; vertical-align: -1px }
.sq span { width: 9px; height: 9px; display: block; background: #1a1420 }
.sq .sq-in { background: #3f8a4a } .sq .sq-near { background: #e8b923 } .sq .sq-far { background: #e8742c }
.row-score { min-width: 62px; text-align: right; font-weight: 700; white-space: nowrap }
.stamp { width: 10px; height: 12px; border: 1px dashed #8a7a60 }
.stamp.got { border: 1px solid #fffaf0; background: var(--red); box-shadow: 0 0 0 1px var(--red), inset 0 0 0 2px var(--red), inset 0 0 0 5px var(--hot) }
.row-play { min-height: 28px !important; padding: 0 7px !important }
.row-says { margin: 3px 0 0 20px !important; font: italic 13px/1.3 var(--serif); color: #4a3c30 }
.al-sum { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin-bottom: 4px }
.al-n { display: flex; flex-direction: column; align-items: center; padding: 6px 2px; background: #fffaf0; border: 1px solid #d8c9a6; font-size: 9.5px; text-transform: uppercase; letter-spacing: 0.04em; text-align: center; line-height: 1.2 }
.al-n .big { font: 700 20px var(--mono); color: var(--red) }
.al-grid { display: flex; flex-direction: column; gap: 6px }
.al-slot { display: flex; align-items: center; gap: 10px; padding: 6px; background: #fffaf0; border: 1px solid #d8c9a6 }
.al-slot.today { border: 2px solid var(--red) }
.al-slot.locked { opacity: 0.62 }
.al-stamp { flex: none; width: 38px; height: 46px; display: flex; align-items: center; justify-content: center; font: 700 16px var(--mono); color: #8a7a60; border: 2px dashed #b9a67c }
.al-stamp.plain { border: 2px solid #8a7a60; color: #4a3c30; background: var(--paper) }
.al-stamp.got { border: 3px dotted #fffaf0; color: #fffaf0; outline: 1px solid #b9a67c }
.al-stamp.got.tang { background: var(--red); box-shadow: inset 0 0 0 4px var(--red), inset 0 0 0 6px var(--hot) }
.al-stamp.got.sea { background: #25617a; box-shadow: inset 0 0 0 4px #25617a, inset 0 0 0 6px #7fd0d4 }
.al-stamp.got.moon { background: #2a2f3a; box-shadow: inset 0 0 0 4px #2a2f3a, inset 0 0 0 6px #c4c7ce }
.al-txt { display: flex; flex-direction: column; flex: 1; min-width: 0 }
.al-day { font-size: 9.5px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: var(--red) }
.al-name { font: 700 15px/1.2 var(--serif) }
.al-score { font-size: 10.5px; color: #6d5f4a }
.al-acts { display: flex; flex-direction: column; gap: 4px }
.al-acts button { min-width: 58px }
</style>
<div class="wrap">
  <div class="top"><h1>Par Avion</h1><span id="g-day" class="day"></span><span id="g-streak" class="streak"></span><button id="g-album" type="button" aria-label="Stamp album, every day and your streak">Album</button></div>
  <div class="stage"><canvas id="golf" width="360" height="640" aria-label="Playable hole"></canvas><div id="g-note" class="note" role="status" hidden></div><div id="g-says" class="says" hidden></div><input id="g-msg" class="msg" type="text" maxlength="60" placeholder="Write a line on the letter…" aria-label="What the letter says" autocomplete="off" enterkeyhint="done" hidden><div id="g-sheet" class="sheet" hidden></div></div>
</div>
<script>${js}</script>
`;
writeFileSync(resolve(out), html);
console.log(`wrote ${out} (${(html.length / 1024).toFixed(0)} KB)`);
