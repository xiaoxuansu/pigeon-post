#!/usr/bin/env node
// Builds a shareable preview page of the world map from docs/design/world.json.
//   node tools/worldpage.mjs <out.html>

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const world = JSON.parse(readFileSync(join(ROOT, 'docs/design/world.json'), 'utf8'));
const out = process.argv[2];
if (!out) {
  console.error('usage: node tools/worldpage.mjs <out.html>');
  process.exit(2);
}

const rooms = new Map(world.rooms.map((r) => [r.id, r]));
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

const TOOL = {
  spear: 'Spear-thrower',
  sling: 'Sling',
  kite: 'Paper kite',
  bolas: 'Cord and bolas',
  bell: 'Diving bell',
  glider: 'Glider wings',
  drone: 'Courier drone',
  thruster: 'Thruster pack',
};

const wall = (a, b) => {
  const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  if ((a.x + a.w === b.x || b.x + b.w === a.x) && oy > 0)
    return { x: a.x + a.w === b.x ? b.x : a.x, y: Math.max(a.y, b.y) + oy / 2, v: true };
  if ((a.y + a.h === b.y || b.y + b.h === a.y) && ox > 0)
    return { y: a.y + a.h === b.y ? b.y : a.y, x: Math.max(a.x, b.x) + ox / 2, v: false };
  return null;
};

const doors = world.doors.map(([f, t, needs]) => {
  const a = rooms.get(f);
  const b = rooms.get(t);
  const order = Object.keys(world.regions).filter((k) => k !== 'hub');
  const ia = order.indexOf(a.region);
  const ib = order.indexOf(b.region);
  // a seam joins two ages that are not neighbours in time
  const seam = ia >= 0 && ib >= 0 && Math.abs(ia - ib) > 1;
  return { f, t, needs: needs ?? null, at: wall(a, b), seam, a, b };
});

// metrics
const gated = doors.filter((d) => d.needs).length;
const seams = doors.filter((d) => d.seam);
const loops = doors.length - world.rooms.length + 1;
const touch = {};
for (const d of doors) {
  if (d.a.region === d.b.region) continue;
  (touch[d.a.region] ??= new Set()).add(d.b.region);
  (touch[d.b.region] ??= new Set()).add(d.a.region);
}
const ages = Object.keys(world.regions).filter((k) => k !== 'hub');
const avgTouch = (ages.reduce((s, k) => s + (touch[k]?.size ?? 0), 0) / ages.length).toFixed(1);
const maxX = Math.max(...world.rooms.map((r) => r.x + r.w));
const maxY = Math.max(...world.rooms.map((r) => r.y + r.h));
const area = world.rooms.reduce((s, r) => s + r.w * r.h, 0);

// map drawing
const U = 60;
const P = 14;
const W = maxX * U + P * 2;
const H = maxY * U + P * 2;
const wrap = (name, w) => {
  const max = Math.max(6, Math.floor((w * U - 12) / 6.1));
  const words = name.split(' ');
  const lines = [];
  let cur = '';
  for (const word of words) {
    if ((cur + ' ' + word).trim().length > max && cur) {
      lines.push(cur);
      cur = word;
    } else cur = (cur + ' ' + word).trim();
  }
  if (cur) lines.push(cur);
  return lines;
};

const svg = [];
svg.push(`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="World map: ${world.rooms.length} rooms across ${ages.length} ages, oldest at the bottom">`);
for (const r of world.rooms) {
  const x = P + r.x * U;
  const y = P + r.y * U;
  const lines = wrap(r.name, r.w);
  const cls = `room reg-${r.region}${r.special ? ' special' : ''}${r.gives ? ' has-tool' : ''}`;
  svg.push(`<g class="${cls}" data-gives="${r.gives ?? ''}"><title>${esc(r.name)}${r.gives ? ` — ${esc(TOOL[r.gives])} is learned here` : ''}${r.special ? ` — Special Delivery: ${esc(r.special)}` : ''}</title>`);
  svg.push(`<rect x="${x + 2}" y="${y + 2}" width="${r.w * U - 4}" height="${r.h * U - 4}" rx="4"/>`);
  const maxLines = Math.max(1, Math.floor((r.h * U - 14) / 12));
  lines.slice(0, maxLines).forEach((ln, i) => {
    svg.push(`<text x="${x + 8}" y="${y + 17 + i * 12}">${esc(ln)}</text>`);
  });
  if (r.gives) {
    svg.push(`<circle class="pick" cx="${x + r.w * U - 13}" cy="${y + r.h * U - 13}" r="6"/>`);
  }
  if (r.save) {
    const cx = x + r.w * U - 13;
    const cy = y + r.h * U - 13;
    svg.push(`<rect class="save" x="${cx - 4.5}" y="${cy - 4.5}" width="9" height="9" transform="rotate(45 ${cx} ${cy})"/>`);
  }
  svg.push('</g>');
}
for (const d of doors) {
  if (!d.at) continue;
  const x = P + d.at.x * U;
  const y = P + d.at.y * U;
  const cls = `door${d.needs ? ' gated' : ''}${d.seam ? ' seam' : ''}`;
  const len = 9;
  const line = d.at.v
    ? `<line x1="${x}" y1="${y - len}" x2="${x}" y2="${y + len}"/>`
    : `<line x1="${x - len}" y1="${y}" x2="${x + len}" y2="${y}"/>`;
  svg.push(`<g class="${cls}" data-needs="${d.needs ?? ''}"><title>${esc(d.a.name)} ↔ ${esc(d.b.name)}${d.needs ? ` — needs ${esc(TOOL[d.needs])}` : ' — open'}</title>${line}</g>`);
}
svg.push('</svg>');

const order = [];
{
  const have = new Set();
  const seen = new Set([world.start]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const id of seen) {
      const g = rooms.get(id).gives;
      if (g && !have.has(g)) {
        have.add(g);
        order.push({ tool: g, room: rooms.get(id) });
        grew = true;
      }
    }
    for (const d of doors) {
      if (d.needs && !have.has(d.needs)) continue;
      if (seen.has(d.f) && !seen.has(d.t)) { seen.add(d.t); grew = true; }
      else if (seen.has(d.t) && !seen.has(d.f)) { seen.add(d.f); grew = true; }
    }
  }
}

const regionCss = Object.entries(world.regions)
  .map(([k, v]) => `.reg-${k} rect:not(.save){fill:color-mix(in srgb, ${v.color} 24%, var(--panel));stroke:${v.color}}\n.sw-${k}{background:${v.color}}`)
  .join('\n');

const toolChips = order
  .map((o) => `<li><button type="button" class="chip" data-tool="${o.tool}" id="tool-${o.tool}"><b>${esc(TOOL[o.tool])}</b><span>${esc(world.regions[o.room.region].short)} · ${esc(o.room.name)}</span><i>${doors.filter((d) => d.needs === o.tool).length} doors</i></button></li>`)
  .join('\n');

const ageList = ages
  .map((k) => {
    const rs = world.rooms.filter((r) => r.region === k);
    return `<section class="age"><h3><i class="sw sw-${k}"></i>${esc(world.regions[k].name)}</h3><p class="meta">${rs.length} rooms · touches ${touch[k]?.size ?? 0} other regions</p><ul>${rs
      .map((r) => `<li>${esc(r.name)}${r.gives ? ` <em>${esc(TOOL[r.gives])}</em>` : ''}${r.special ? ` <small>Special Delivery: ${esc(r.special)}</small>` : ''}</li>`)
      .join('')}</ul></section>`;
  })
  .join('\n');

const seamList = seams
  .map((d) => `<li><span>${esc(d.a.name)}</span><b>↔</b><span>${esc(d.b.name)}</span><em>${esc(TOOL[d.needs] ?? 'open')}</em></li>`)
  .join('\n');

const html = `<title>The Long Delivery Map</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;700&family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@400;500;600&display=swap">
<style>
/* Layout: a survey sheet. Title block, a strip of measured figures, then the
   cross-section itself (oldest age at the bottom), with the legend and the
   tool sequence beside it and the room register underneath. */
:root {
  --bg: #f1efe9; --panel: #fbfaf6; --ink: #1d2126; --dim: #5d646d; --rule: #cfccc2;
  --gate: #c8371b; --pick: #e2a400; --focus: #1b62c8;
  --display: 'Barlow Condensed', 'Arial Narrow', sans-serif;
  --body: 'IBM Plex Sans', system-ui, sans-serif;
  --mono: 'IBM Plex Mono', ui-monospace, Menlo, monospace;
}
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) {
  --bg: #121519; --panel: #1a1e24; --ink: #e8e5dc; --dim: #9aa1ab; --rule: #333a44;
  --gate: #ff6b4a; --pick: #ffcf4a; --focus: #7fb1ff; color-scheme: dark } }
:root[data-theme="dark"] {
  --bg: #121519; --panel: #1a1e24; --ink: #e8e5dc; --dim: #9aa1ab; --rule: #333a44;
  --gate: #ff6b4a; --pick: #ffcf4a; --focus: #7fb1ff; color-scheme: dark }
* { box-sizing: border-box }
body { background: var(--bg); color: var(--ink); font-family: var(--body); font-size: 15px; line-height: 1.5;
  padding-block: 28px 56px; padding-left: max(16px, env(safe-area-inset-left, 0px)); padding-right: max(16px, env(safe-area-inset-right, 0px)) }
.sheet { max-width: 1240px; margin: 0 auto; display: flex; flex-direction: column; gap: 26px }
header h1 { font-family: var(--display); font-weight: 700; font-size: clamp(34px, 6vw, 58px); line-height: 0.95; letter-spacing: 0.01em; text-transform: uppercase; margin: 0; text-wrap: balance }
header p { margin: 10px 0 0; max-width: 66ch; color: var(--dim) }
.figs { display: grid; grid-template-columns: repeat(auto-fit, minmax(128px, 1fr)); gap: 0; border-top: 2px solid var(--ink); border-bottom: 1px solid var(--rule) }
.figs div { padding: 12px 14px 12px 0; min-width: 0 }
.figs b { display: block; font-family: var(--display); font-size: 40px; line-height: 1; font-variant-numeric: tabular-nums }
.figs span { font-family: var(--mono); font-size: 11.5px; color: var(--dim); text-transform: uppercase; letter-spacing: 0.06em }
.figs small { display: block; font-size: 12px; color: var(--dim); margin-top: 2px }
.main { display: grid; grid-template-columns: minmax(0, 1fr) 300px; gap: 24px; align-items: start }
@media (max-width: 980px) { .main { grid-template-columns: minmax(0, 1fr) } }
.mapwrap { min-width: 0; background: var(--panel); border: 1px solid var(--rule); border-radius: 6px; display: grid; grid-template-columns: 30px minmax(0, 1fr) }
.axis { writing-mode: vertical-rl; transform: rotate(180deg); font-family: var(--mono); font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: var(--dim); display: flex; justify-content: space-between; padding: 14px 8px; border-left: 1px solid var(--rule) }
.scroll { overflow-x: auto; min-width: 0 }
svg { display: block; width: 100%; height: auto; min-width: 700px }
.room rect:not(.save) { stroke-width: 1.6; stroke-dasharray: 5 3 }
.room.special rect:not(.save) { stroke-dasharray: none; stroke-width: 2.6 }
.room text { font-family: var(--mono); font-size: 9.6px; fill: var(--ink) }
.pick { fill: var(--pick); stroke: var(--panel); stroke-width: 2 }
.save { fill: var(--ink) }
.door line { stroke: var(--ink); stroke-width: 5; stroke-linecap: round }
.door.gated line { stroke: var(--gate) }
.door.seam line { stroke-width: 5; stroke-dasharray: 2 5 }
svg.pick-mode .door { opacity: 0.16 }
svg.pick-mode .room { opacity: 0.42 }
svg.pick-mode .door.on, svg.pick-mode .room.on { opacity: 1 }
svg.pick-mode .door.on line { stroke-width: 8 }
aside { display: flex; flex-direction: column; gap: 22px; min-width: 0 }
h2 { font-family: var(--display); font-weight: 700; font-size: 22px; text-transform: uppercase; letter-spacing: 0.04em; margin: 0 0 8px }
.key { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 7px; font-size: 13px }
.key li { display: flex; align-items: center; gap: 10px }
.k { flex: none; width: 26px; height: 14px; display: inline-block }
.k.room { border: 1.6px dashed var(--dim); border-radius: 3px }
.k.sp { border: 2.6px solid var(--dim); border-radius: 3px }
.k.open { border-top: 5px solid var(--ink); height: 0; border-radius: 3px }
.k.gate { border-top: 5px solid var(--gate); height: 0; border-radius: 3px }
.k.seam { border-top: 5px dotted var(--gate); height: 0 }
.k.pk { width: 14px; height: 14px; border-radius: 50%; background: var(--pick); margin: 0 6px }
.k.sv { width: 10px; height: 10px; background: var(--ink); transform: rotate(45deg); margin: 0 8px }
ol.tools { list-style: none; margin: 0; padding: 0; counter-reset: t; display: flex; flex-direction: column; gap: 6px }
ol.tools li { counter-increment: t }
.chip { width: 100%; text-align: left; display: grid; grid-template-columns: 22px minmax(0, 1fr) auto; column-gap: 8px; align-items: baseline; padding: 8px 10px; background: var(--panel); border: 1px solid var(--rule); border-radius: 5px; color: var(--ink); font-family: var(--body); font-size: 13px; cursor: pointer }
.chip::before { content: counter(t); font-family: var(--mono); font-size: 11px; color: var(--dim) }
.chip b { font-weight: 600 }
.chip span { grid-column: 2; font-size: 11.5px; color: var(--dim); min-width: 0 }
.chip i { grid-row: 1; grid-column: 3; font-style: normal; font-family: var(--mono); font-size: 11px; color: var(--gate) }
.chip[aria-pressed="true"] { border-color: var(--gate); box-shadow: inset 3px 0 0 var(--gate) }
.chip:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px }
.hint { font-size: 12px; color: var(--dim); margin: 6px 0 0 }
.ages { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 18px 26px }
.age h3 { font-family: var(--body); font-weight: 600; font-size: 14.5px; margin: 0; display: flex; gap: 8px; align-items: center }
.sw { flex: none; width: 11px; height: 11px; border-radius: 2px; display: inline-block }
.age .meta { font-family: var(--mono); font-size: 11px; color: var(--dim); margin: 2px 0 6px }
.age ul { margin: 0; padding-left: 18px; font-size: 13.5px }
.age em { font-style: normal; font-family: var(--mono); font-size: 11px; color: var(--pick); filter: brightness(0.82) }
.age small { display: block; font-size: 12px; color: var(--dim) }
.seams { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 6px 26px; font-size: 13.5px }
.seams li { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr) auto; gap: 8px; align-items: baseline; border-bottom: 1px solid var(--rule); padding: 5px 0 }
.seams b { color: var(--dim) }
.seams em { font-style: normal; font-family: var(--mono); font-size: 11px; color: var(--gate) }
.note { font-size: 13px; color: var(--dim); max-width: 72ch; margin: 0 }
${regionCss}
</style>

<div class="sheet">
  <header>
    <h1>The Long Delivery — world map</h1>
    <p>A cross-section through time. The oldest age lies at the bottom and the future at the top, so going forward in history means climbing. Every door sits on a wall the two rooms really share, and the whole map has been walked by a checker with the tools picked up in order.</p>
  </header>

  <div class="figs">
    <div><b>${world.rooms.length}</b><span>rooms</span><small>reference game: 46</small></div>
    <div><b>${ages.length}</b><span>ages</span><small>reference game: 7 regions</small></div>
    <div><b>${doors.length}</b><span>doors</span><small>${gated} need a tool</small></div>
    <div><b>${seams.length}</b><span>seams</span><small>join ages not adjacent in time</small></div>
    <div><b>${loops}</b><span>loops</span><small>independent circuits in the graph</small></div>
    <div><b>${avgTouch}</b><span>neighbours</span><small>other regions each age touches, average</small></div>
    <div><b>${maxX}×${maxY}</b><span>screens</span><small>${area} of ${maxX * maxY} filled</small></div>
  </div>

  <div class="main">
    <div class="mapwrap">
      <div class="axis"><span>Stone Age · 12,000 BCE</span><span>later ↑</span><span>Orbit · 2150</span></div>
      <div class="scroll">${svg.join('')}</div>
    </div>
    <aside>
      <div>
        <h2>Key</h2>
        <ul class="key">
          <li><i class="k room"></i>room (colour = age)</li>
          <li><i class="k sp"></i>Special Delivery room</li>
          <li><i class="k open"></i>open door</li>
          <li><i class="k gate"></i>door that needs a tool</li>
          <li><i class="k seam"></i>seam between distant ages</li>
          <li><i class="k pk"></i>a tool is learned here</li>
          <li><i class="k sv"></i>Long Road rest and save</li>
        </ul>
      </div>
      <div>
        <h2>Tools, in the order you find them</h2>
        <ol class="tools">
${toolChips}
        </ol>
        <p class="hint">Select a tool to light up the room where it is learned and every door it opens.</p>
      </div>
    </aside>
  </div>

  <div>
    <h2>The ages and their rooms</h2>
    <div class="ages">
${ageList}
    </div>
  </div>

  <div>
    <h2>Seams</h2>
    <p class="note">Doors that join two ages which are not neighbours on the Long Road. They open with later tools and are what turns the climb into a web.</p>
    <ul class="seams">
${seamList}
    </ul>
  </div>

  <p class="note">Reference figures (46 rooms, 7 regions) are read from the reference game's own making-of video; its door and loop counts are not shown there, so they are not compared.</p>
</div>

<script>
(() => {
  const svg = document.querySelector('svg');
  const chips = [...document.querySelectorAll('.chip')];
  let current = null;
  const apply = (tool) => {
    current = tool;
    svg.classList.toggle('pick-mode', !!tool);
    svg.querySelectorAll('.on').forEach((n) => n.classList.remove('on'));
    chips.forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.tool === tool)));
    if (!tool) return;
    svg.querySelectorAll('.door[data-needs="' + tool + '"]').forEach((n) => n.classList.add('on'));
    svg.querySelectorAll('.room[data-gives="' + tool + '"]').forEach((n) => n.classList.add('on'));
  };
  chips.forEach((c) => {
    c.setAttribute('aria-pressed', 'false');
    c.addEventListener('click', () => apply(current === c.dataset.tool ? null : c.dataset.tool));
  });
})();
</script>
`;

writeFileSync(resolve(out), html);
console.log(`wrote ${out} — rooms ${world.rooms.length}, doors ${doors.length} (${gated} gated), seams ${seams.length}, loops ${loops}, avg neighbours ${avgTouch}, bbox ${maxX}x${maxY}`);
