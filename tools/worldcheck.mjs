#!/usr/bin/env node
// World-level check, the map counterpart of a room checker.
//   node tools/worldcheck.mjs            -> validates docs/design/world.json
//   node tools/worldcheck.mjs --svg      -> also writes docs/design/map.svg
// Proves: no rooms overlap, every door joins rooms that share a wall, and the
// whole map can be walked from the start when tools are picked up in order.

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const world = JSON.parse(readFileSync(join(ROOT, 'docs/design/world.json'), 'utf8'));
const rooms = new Map(world.rooms.map((r) => [r.id, r]));
const problems = [];

// 1. overlaps
for (let i = 0; i < world.rooms.length; i++) {
  for (let j = i + 1; j < world.rooms.length; j++) {
    const a = world.rooms[i];
    const b = world.rooms[j];
    if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) {
      problems.push(`overlap: ${a.id} and ${b.id}`);
    }
  }
}

// 2. doors must join rooms that share a wall segment
const shared = (a, b) => {
  const overlapY = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  const overlapX = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  if ((a.x + a.w === b.x || b.x + b.w === a.x) && overlapY > 0) {
    const x = a.x + a.w === b.x ? b.x : a.x;
    const y = Math.max(a.y, b.y) + overlapY / 2;
    return { x, y, vertical: true };
  }
  if ((a.y + a.h === b.y || b.y + b.h === a.y) && overlapX > 0) {
    const y = a.y + a.h === b.y ? b.y : a.y;
    const x = Math.max(a.x, b.x) + overlapX / 2;
    return { x, y, vertical: false };
  }
  return null;
};
const doors = [];
for (const [from, to, needs] of world.doors) {
  const a = rooms.get(from);
  const b = rooms.get(to);
  if (!a || !b) {
    problems.push(`door names an unknown room: ${from} - ${to}`);
    continue;
  }
  const at = shared(a, b);
  if (!at) problems.push(`door ${from} - ${to}: rooms do not share a wall`);
  if (needs && !world.abilities.includes(needs)) problems.push(`door ${from} - ${to}: unknown tool ${needs}`);
  doors.push({ from, to, needs: needs ?? null, at });
}

// 3. reachability with tools picked up along the way
const have = new Set();
const seen = new Set([world.start]);
const order = [];
let grew = true;
while (grew) {
  grew = false;
  for (const id of seen) {
    const g = rooms.get(id).gives;
    if (g && !have.has(g)) {
      have.add(g);
      order.push(`${g} (in ${rooms.get(id).name})`);
      grew = true;
    }
  }
  for (const d of doors) {
    if (d.needs && !have.has(d.needs)) continue;
    if (seen.has(d.from) && !seen.has(d.to)) {
      seen.add(d.to);
      grew = true;
    } else if (seen.has(d.to) && !seen.has(d.from)) {
      seen.add(d.from);
      grew = true;
    }
  }
}
for (const r of world.rooms) if (!seen.has(r.id)) problems.push(`unreachable: ${r.id} ${r.name}`);
for (const a of world.abilities) if (!have.has(a)) problems.push(`tool never obtained: ${a}`);
for (const ret of world.returns ?? []) {
  if (!rooms.has(ret.room)) problems.push(`return names an unknown room: ${ret.room}`);
}

// report
const area = world.rooms.reduce((s, r) => s + r.w * r.h, 0);
const byRegion = {};
for (const r of world.rooms) byRegion[r.region] = (byRegion[r.region] ?? 0) + 1;
console.log(`rooms: ${world.rooms.length}   regions: ${Object.keys(world.regions).length - 1} + hub   area: ${area} screens`);
console.log(`doors: ${doors.length} (${doors.filter((d) => d.needs).length} gated)   return routes: ${(world.returns ?? []).length}`);
console.log(`rooms per region: ${Object.entries(byRegion).map(([k, v]) => `${k} ${v}`).join(', ')}`);
console.log(`tool order: ${order.join(' → ')}`);
if (problems.length) {
  console.log(`\nPROBLEMS (${problems.length}):`);
  for (const p of problems) console.log(` - ${p}`);
} else {
  console.log('\nOK: no overlaps, every door sits on a shared wall, all rooms reachable.');
}

// 4. optional drawing
if (process.argv.includes('--svg')) {
  const U = 26;
  const pad = 40;
  const maxX = Math.max(...world.rooms.map((r) => r.x + r.w));
  const maxY = Math.max(...world.rooms.map((r) => r.y + r.h));
  const W = maxX * U + pad * 2;
  const H = maxY * U + pad * 2 + 150;
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const out = [];
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" font-family="ui-monospace, Menlo, monospace">`);
  out.push(`<rect width="${W}" height="${H}" fill="#14161a"/>`);
  out.push(`<text x="${pad}" y="26" fill="#e9e6df" font-size="17" font-weight="700">${world.rooms.length} rooms · ${Object.keys(world.regions).length - 1} ages</text>`);
  for (const r of world.rooms) {
    const c = world.regions[r.region].color;
    const x = pad + r.x * U;
    const y = pad + r.y * U;
    out.push(`<rect x="${x + 1.5}" y="${y + 1.5}" width="${r.w * U - 3}" height="${r.h * U - 3}" rx="3" fill="${c}" fill-opacity="${r.special ? 0.42 : 0.2}" stroke="${c}" stroke-width="1.6" stroke-dasharray="4 2"><title>${esc(r.name)}</title></rect>`);
    if (r.gives) out.push(`<circle cx="${x + (r.w * U) / 2}" cy="${y + (r.h * U) / 2}" r="5" fill="#ffd45e" stroke="#14161a" stroke-width="1.5"><title>${esc(r.gives)}</title></circle>`);
    if (r.save) out.push(`<rect x="${x + (r.w * U) / 2 - 4}" y="${y + (r.h * U) / 2 - 4}" width="8" height="8" fill="#e9e6df" transform="rotate(45 ${x + (r.w * U) / 2} ${y + (r.h * U) / 2})"><title>save</title></rect>`);
  }
  for (const d of doors) {
    if (!d.at) continue;
    const x = pad + d.at.x * U;
    const y = pad + d.at.y * U;
    const col = d.needs ? '#ff6a4d' : '#e9e6df';
    out.push(d.at.vertical
      ? `<line x1="${x}" y1="${y - 6}" x2="${x}" y2="${y + 6}" stroke="${col}" stroke-width="3.5"><title>${d.needs ?? 'open'}</title></line>`
      : `<line x1="${x - 6}" y1="${y}" x2="${x + 6}" y2="${y}" stroke="${col}" stroke-width="3.5"><title>${d.needs ?? 'open'}</title></line>`);
  }
  let lx = pad;
  let ly = maxY * U + pad + 28;
  for (const [key, reg] of Object.entries(world.regions)) {
    out.push(`<rect x="${lx}" y="${ly - 10}" width="11" height="11" fill="${reg.color}"/>`);
    out.push(`<text x="${lx + 17}" y="${ly}" fill="#e9e6df" font-size="11.5">${esc(reg.name)} (${byRegion[key] ?? 0})</text>`);
    lx += 330;
    if (lx > W - 330) {
      lx = pad;
      ly += 20;
    }
  }
  ly += 26;
  out.push(`<circle cx="${pad + 5}" cy="${ly - 4}" r="5" fill="#ffd45e"/><text x="${pad + 17}" y="${ly}" fill="#e9e6df" font-size="11.5">tool learned here</text>`);
  out.push(`<line x1="${pad + 170}" y1="${ly - 4}" x2="${pad + 184}" y2="${ly - 4}" stroke="#ff6a4d" stroke-width="3.5"/><text x="${pad + 192}" y="${ly}" fill="#e9e6df" font-size="11.5">door that needs a tool</text>`);
  out.push(`<line x1="${pad + 390}" y1="${ly - 4}" x2="${pad + 404}" y2="${ly - 4}" stroke="#e9e6df" stroke-width="3.5"/><text x="${pad + 412}" y="${ly}" fill="#e9e6df" font-size="11.5">open door</text>`);
  out.push(`<text x="${pad + 520}" y="${ly}" fill="#e9e6df" font-size="11.5">filled room = Special Delivery · ◆ = save</text>`);
  out.push('</svg>');
  writeFileSync(join(ROOT, 'docs/design/map.svg'), out.join('\n'));
  console.log('wrote docs/design/map.svg');
}

process.exit(problems.length ? 1 : 0);
