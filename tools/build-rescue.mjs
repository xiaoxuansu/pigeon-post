#!/usr/bin/env node
// Bundles the rescue game (the pigeon throws, one tap rescues) (src/proto/rescue.ts) into one HTML page.
// The picture fits the window (no scroll) and a touch anywhere on the page counts.
//   node tools/build-rescue.mjs <out.html> [--maps]
// --maps adds a row of map buttons above the game, for testing: the six maps of the calendar in their order (ROTATION: 0 Chang'an,
// 1 Atlantis, 2 Steam City, 3 Beat City, 4 the Moon, 5 the Star Ring), then the bonus map (6: the Lagoon, practice only). The page
// reads the number (ALL_MAPS in src/proto/rescue.ts). Without it the page is the one a
// player gets: nothing but the game. The Reddit post's page is made from this same template, never with
// --maps, by tools/sync-devvit-client.mjs.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith('--'));
const maps = args.includes('--maps');
if (!out) {
  console.error('usage: node tools/build-rescue.mjs <out.html> [--maps]');
  process.exit(2);
}
const js = execFileSync(join(ROOT, 'node_modules/.bin/esbuild'), ['src/proto/rescue.ts', '--bundle', '--format=iife', '--minify', '--target=es2020'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
// the row of map buttons is a testing aid: only with --maps, and never in the Reddit post
const mapRow = maps ? `
  <div class="maps" id="r-maps" aria-label="Maps (for testing)"><button type="button" data-map="0">Chang'an</button><button type="button" data-map="1">Atlantis</button><button type="button" data-map="2">Steam</button><button type="button" data-map="3">Beat</button><button type="button" data-map="4">Moon</button><button type="button" data-map="5">Ring</button><button type="button" data-map="6">Lagoon</button></div>` : '';
// this page stands by itself (a test build); the Reddit post's page has this mark taken off
const standalone = ' data-standalone';
const html = `<title>Pigeon Post Rescue</title>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<meta name="claude:viewport-fit-sides" content="cover">
<style>
:root { --bg: #14161a; --ink: #ece8de; --dim: #9aa1ab; --rule: #313842; --hot: #f2c14e; color-scheme: dark; --mono: ui-monospace, 'SF Mono', Menlo, Consolas, monospace }
:root:not([data-theme="light"]) { --bg: #14161a }
:root[data-theme="dark"] { --bg: #14161a }
* { box-sizing: border-box }
html, body { height: 100%; overflow: hidden; overscroll-behavior: none }
body { background: var(--bg); color: var(--ink); font: 14px/1.5 system-ui, -apple-system, 'Segoe UI', sans-serif; margin: 0; touch-action: none; user-select: none; -webkit-user-select: none }
/* the stage (360 x 640) is scaled to fit the window both ways and centred: see fit() in src/proto/rescue.ts */
.wrap { width: 100%; height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; position: relative; overflow: hidden }
canvas { display: block; touch-action: none; flex: none }
#rescue { image-rendering: pixelated; border-radius: 6px; position: relative }
/* the place itself, out of focus, fills what the stage leaves at its sides: on the feed card and all through play (fit() in src/proto/rescue.ts shows it when there are sides) */
#r-back { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: 0.55; filter: blur(8px); transform: scale(1.08); display: none }
button { font: 600 12px var(--mono); letter-spacing: 0.05em; text-transform: uppercase; color: var(--dim); background: transparent; border: 1px solid var(--rule); border-radius: 8px; height: 30px; padding: 0 10px; cursor: pointer }
button:focus-visible { outline: 2px solid var(--hot); outline-offset: 2px }
/* sound on or off: a small key on the slip of paper at the top of the picture, put there by fit() */
#r-mute { position: absolute; left: 0; top: 0; width: 44px; height: 44px; padding: 0; border: 0; background: transparent; display: flex; align-items: flex-end; justify-content: center }
#r-mute span { display: flex; align-items: center; justify-content: center; width: 86%; height: 46%; background: #e2d3b0; border: 1px solid #a8987a; border-radius: 4px; color: #2b2030 }
#r-mute svg { height: 78%; width: auto; display: block }
#r-mute .wave { display: block } #r-mute .cut { display: none }
#r-mute.off .wave { display: none } #r-mute.off .cut { display: block }
#r-mute.dim span { opacity: 0.5 }
.in-feed #r-mute, .in-feed #r-maps, .in-feed #r-sheet { display: none }
.in-feed, .in-feed body { cursor: pointer }
/* inline in the feed (the feed card, or a round played in the small window): a swipe or a wheel goes to Reddit's feed, a tap still plays (developers.reddit.com/docs/guides/best-practices/scroll-traps) */
.in-feed, .in-feed body, .in-feed .wrap, .in-feed canvas, .inline-play, .inline-play body, .inline-play .wrap, .inline-play canvas { touch-action: pan-y; overscroll-behavior: auto }
.inline-play #r-sheet .sh-rows, .inline-play #r-sheet .sh-pre { overflow: hidden; touch-action: pan-y; overscroll-behavior: auto }
/* the sheets of paper over the picture: the board and the comment */
#r-sheet { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); max-height: calc(100% - 12px); width: min(100% - 12px, 372px); background: #f6ecd4; color: #2b2030; border-radius: 8px; border-top: 5px solid #c8371b; padding: 10px 12px 12px; display: flex; flex-direction: column; overflow: hidden; box-shadow: 0 8px 30px rgba(0,0,0,0.55); font: 14px/1.45 var(--mono) }
#r-sheet[hidden] { display: none }
#r-sheet > * { flex: none }
/* only the list of rows (or a long comment) moves under the thumb; the head and the foot of a sheet stay put */
#r-sheet .sh-rows, #r-sheet .sh-pre { flex: 0 1 auto; min-height: 60px; overflow-y: auto; touch-action: pan-y; -webkit-overflow-scrolling: touch; overscroll-behavior: contain }
#r-sheet button { color: #2b2030; border-color: #a8987a; background: #e2d3b0; height: 36px; font-size: 12px }
#r-sheet .sh-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 8px }
#r-sheet h2 { font: 700 14px var(--mono); letter-spacing: 0.04em; text-transform: uppercase; margin: 0 }
#r-sheet .sh-note { color: #6a5c48; font-size: 11px; margin: 4px 0 0; text-align: center }
#r-sheet .sh-key, #r-sheet .sh-dim { color: #6a5c48; font-size: 13px; margin: 5px 0 }
#r-sheet .sh-ok { color: #1f6f43; font-weight: 700; margin: 6px 0 }
#r-sheet .sq { display: inline-flex; gap: 2px; vertical-align: middle }
#r-sheet .sq span { width: 13px; height: 13px; display: inline-block; border-radius: 2px }
#r-sheet .row .sq { margin-left: auto; gap: 1px; flex: none } #r-sheet .row .sq span { width: 9px; height: 11px }
@media (min-width: 440px) { #r-sheet .row .sq span { width: 11px } }
#r-sheet .sq-in { background: #2f8f5a } #r-sheet .sq-perfect { background: #e0a52a } #r-sheet .sq-lucky { background: #3f7fc4 } #r-sheet .sq-miss { background: #3a3340 }
#r-sheet .sh-rows { list-style: none; margin: 0; padding: 0 }
#r-sheet .row { border-top: 1px solid #d9ccae; padding: 5px 4px }
#r-sheet .row.mine { background: #fff3c4; border-left: 4px solid #c8371b; padding-left: 8px }
#r-sheet .row-top { display: flex; align-items: center; gap: 7px }
#r-sheet .row-n { width: 18px; font-weight: 700; color: #6a5c48 }
/* the name takes what the row has: the squares give way before a name is cut */
#r-sheet .row-who { font-weight: 700; flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap }
#r-sheet .row-score { font-weight: 700; font-size: 16px; min-width: 42px; text-align: right }
#r-sheet .row-says { margin: 1px 0 0 25px; font-size: 13px; font-style: italic; overflow-wrap: anywhere }
/* a line somebody else wrote can be reported: a small key at its end */
#r-sheet .row-rep { height: 20px; font-size: 10px; font-style: normal; padding: 0 6px; border-radius: 4px; background: transparent; color: #6a5c48; vertical-align: middle }
#r-sheet .row-rep[disabled] { opacity: 0.6; border-style: dashed }
/* THE LIVING POSTCARD above the board: the day's chronicle */
#r-sheet .sh-post { border: 1px solid #a8987a; border-left: 4px solid #2f5f9a; background: #fbf4e2; border-radius: 4px; padding: 6px 8px; margin: 0 0 8px }
#r-sheet .sh-post p { margin: 0 }
#r-sheet .sh-post-head { font-weight: 700; font-size: 13px; letter-spacing: 0.04em; text-transform: uppercase; color: #2f5f9a }
#r-sheet .sh-post-title { font-weight: 700; font-size: 11px; letter-spacing: 0.06em; text-transform: uppercase; color: #6a5c48; margin-top: 5px !important }
#r-sheet .sh-post-rows { margin: 2px 0 0; padding: 0 0 0 22px; font-size: 13px; color: #8a7c66 }
#r-sheet .sh-post-rows li.done { color: #2b2030; font-weight: 700 }
#r-sheet .chip { font-size: 11px; letter-spacing: 0.06em; text-transform: uppercase; border: 1px solid #6a5c48; color: #6a5c48; border-radius: 4px; padding: 0 5px }
#r-sheet .chip { flex: none }
#r-sheet .chip.you { border-color: #c8371b; color: #c8371b }
#r-sheet .row-score.gold { background: #f2c14e; border-radius: 4px; padding: 0 3px }
@media (max-width: 350px) { #r-sheet .row .sq span { width: 7px; height: 9px } #r-sheet .row-n { width: 12px } #r-sheet .row-top { gap: 5px } #r-sheet .chip { font-size: 10px; padding: 0 3px; letter-spacing: 0 } }
#r-sheet .sh-line { margin-top: 6px; border-top: 2px solid #c8371b; padding-top: 6px }
#r-sheet .sh-line label { display: block; font-weight: 700; margin-bottom: 4px; font-size: 13px; line-height: 1.3 }
#r-sheet .sh-acts { display: flex; gap: 8px; margin-top: 8px }
#r-sheet .sh-acts button { flex: 1 1 0; min-width: 0; padding: 0 6px }
#r-sheet .sh-btn.hot { background: #c8371b; color: #fff3c4; border-color: #8f2414 }
#r-sheet .sh-warn { color: #a12a14; font-weight: 700; font-size: 13px; margin: 4px 0 0 }
/* the day's question stands in the empty line, whole: small enough to fit the narrowest sheet */
#r-sheet input::placeholder { font-size: 12px; letter-spacing: 0; color: #8a7a5c }
@media (max-width: 350px) { #r-sheet input::placeholder { font-size: 11px } }
#r-sheet input { display: block; width: 100%; min-width: 0; height: 36px; font: 16px var(--mono); padding: 0 8px; border: 1px solid #a8987a; border-radius: 8px; background: #fffaf0; color: #2b2030; user-select: text; -webkit-user-select: text }
#r-sheet .sh-btn.wide { width: 100%; margin-top: 10px; background: #c8371b; color: #fff3c4; border-color: #8f2414 }
#r-sheet .sh-pre { white-space: pre-wrap; overflow-wrap: anywhere; background: #fffaf0; border: 1px solid #d9ccae; border-radius: 6px; padding: 9px; margin: 0; font: 14px/1.5 system-ui, sans-serif; user-select: text; -webkit-user-select: text }
.maps { display: flex; gap: 3px; width: 100%; max-width: 360px; padding: 0 4px; flex: none; position: relative }
/* seven buttons in 360: each as wide as its word needs, and free to shrink */
.maps button { flex: 1 1 auto; min-width: 0; height: 30px; padding: 0 2px; font: 600 10px ui-monospace, Menlo, monospace; letter-spacing: 0; text-transform: uppercase; color: #cfd3da; background: #1c2026; border: 1px solid #313842; border-radius: 7px; cursor: pointer }
.maps button.sel { background: #c8371b; border-color: #f2c14e; color: #ffe2a8 }
</style>
<div class="wrap"${standalone}>
  <canvas id="r-back" width="90" height="160" aria-hidden="true"></canvas>${mapRow}
  <canvas id="rescue" width="360" height="640" aria-label="Pigeon Post: tap anywhere to rescue the letter"></canvas>
  <button id="r-mute" type="button" aria-label="Sound" aria-pressed="true"><span><svg viewBox="0 0 22 14" aria-hidden="true"><path d="M1 5h3l4-4v12l-4-4H1z" fill="currentColor"/><path class="wave" d="M11 4q2.5 3 0 6M14 2q4.5 5 0 10" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path class="cut" d="M12 4l6 6M18 4l-6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></span></button>
  <div id="r-sheet" role="dialog" aria-label="Board and comment" hidden></div>
</div>
<script>${js}</script>
`;
writeFileSync(resolve(out), html);
console.log(`wrote ${out}${maps ? ' with the test row of maps' : ''} (${(html.length / 1024).toFixed(0)} KB)`);
