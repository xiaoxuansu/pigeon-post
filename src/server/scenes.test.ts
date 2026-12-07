// THE LIVING POSTCARD in the scenes, under test: what the levels add to each place stays out of the letter's way.
//   npm run test:unit
// No browser here: a stand-in canvas records every mark a painter makes, in units.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

registerHooks({
  resolve: (specifier, context, nextResolve) => {
    try {
      return nextResolve(specifier, context);
    } catch (error) {
      if (specifier.startsWith('.')) return nextResolve(`${specifier}.ts`, context);
      throw error;
    }
  },
});

/* ---------- a stand-in for the canvas ---------- */

type Mark = { x: number; y: number; w: number; h: number };
type Fake = { marks: Mark[]; images: { img: unknown; x: number; y: number; w: number; h: number }[] };
const fakes = new Map<object, Fake>();
const fakeCanvas = () => {
  const log: Fake = { marks: [], images: [] };
  const ctx = {
    fillStyle: '',
    strokeStyle: '',
    globalAlpha: 1,
    imageSmoothingEnabled: false,
    scale: () => undefined,
    fillRect: (x: number, y: number, w: number, h: number) => {
      log.marks.push({ x, y, w, h });
    },
    drawImage: (img: unknown, x: number, y: number, w = 0, h = 0) => {
      log.images.push({ img, x, y, w, h });
    },
  };
  const cv = { width: 0, height: 0, getContext: () => ctx };
  fakes.set(cv, log);
  fakes.set(ctx, log);
  return cv;
};
Object.assign(globalThis, { document: { createElement: fakeCanvas } });

const { canvasOf } = await import('../proto/art/base');
const { WORLDS, HOLES, LETTERS, VW, VH, RACK, RING, FILE, FILE_Y, BELL_PERCH, INSTRUMENTS, INSTRUMENT, mailOf, step, tap, throwFor } = await import('../game/rescue');
const { CORRIDOR, CORRIDOR_CELL, inCorridor } = await import('../proto/scenes/corridor');
const { LEVELS, levelOf, lightsOf, stepOf, wakerOf } = await import('../proto/scenes/wake');
const { WAKES } = await import('../proto/scenes/wakes');

const logOf = (o: object): Fake => {
  const f = fakes.get(o);
  if (!f) throw new Error('not a stand-in canvas');
  return f;
};
const MAPS: ('earth' | 'sea' | 'moon' | 'orbit' | 'steam' | 'atlantis' | 'beat')[] = ['earth', 'sea', 'moon', 'orbit', 'steam', 'atlantis', 'beat'];
const LAYERS: ('far' | 'mid' | 'near')[] = ['far', 'mid', 'near'];

await test('the corridor is the rules\' own flights: every place a letter of the level can be lies inside it', () => {
  const open = Array.from({ length: HOLES }, () => true);
  for (const id of MAPS) {
    const w = WORLDS[id];
    assert.ok(CORRIDOR[id], `${id} has a corridor`);
    assert.equal(CORRIDOR[id]?.length, VH / CORRIDOR_CELL);
    let seen = 0;
    const inside = (x: number, y: number) => {
      if (x < 0 || x >= VW || y < 0 || y >= VH) return;
      seen++;
      assert.ok(inCorridor(id, x, y, 0.01, 0.01), `${id}: a letter at ${x.toFixed(1)}, ${y.toFixed(1)} is outside the corridor`);
    };
    for (let n = 0; n < LETTERS; n++) {
      const l = throwFor(w, n, open, 0).launch;
      const u = mailOf(w.id, n, l);
      for (;;) {
        if (u.s % 9 === 0) {
          const m = { ...u };
          tap(w, m);
          let e = step(w, n, m, open);
          inside(m.x, m.y);
          while (!e) {
            e = step(w, n, m, open);
            inside(m.x, m.y);
          }
        }
        const end = step(w, n, u, open);
        inside(u.x, u.y);
        if (end) break;
      }
    }
    assert.ok(seen > 1000, `${id}: flights were flown`);
  }
});

await test('every map of the calendar and the bonus map paints the levels, and says where', () => {
  for (const id of MAPS) {
    const w = WAKES[id];
    assert.ok(w, `${id} has a wake`);
    if (!w) continue;
    assert.equal(w.world, id);
    for (let level = 1; level <= LEVELS; level++) {
      if (id === 'earth' || level % 2 === 1) assert.ok(w.zones.some((z) => z.from === level && !z.far), `${id}: level ${level} adds something with a body`);
    }
    assert.ok(w.zones.some((z) => z.from === 1 && /own/.test(z.what)), `${id}: the player's own lights have a place from level 1`);
  }
});

await test('nothing a level adds stands in the letter\'s corridor, on a target, or off the picture', () => {
  for (const id of MAPS) {
    const w = WAKES[id];
    if (!w) continue;
    for (const z of w.zones) {
      const name = `${id} level ${z.from}: ${z.what}`;
      assert.ok(z.x >= 0 && z.y >= 0 && z.x + z.w <= VW && z.y + z.h <= VH, `${name} is on the picture`);
      // what lies behind the corridor is far, still and dim: it never moves
      if (z.far) assert.ok(!z.moves, `${name}: a far mark never moves`);
      else assert.ok(!inCorridor(id, z.x, z.y, z.w, z.h), `${name} stands clear of the corridor`);
      // the targets: the tower's five openings and its storeys, or the wheel
      const hits = (x: number, y: number, bw: number, bh: number) => z.x < x + bw && z.x + z.w > x && z.y < y + bh && z.y + z.h > y;
      if (id === 'earth' || id === 'sea' || id === 'moon') assert.ok(!hits(RACK.x - 16, RACK.top - 8, VW - RACK.x + 16, RACK.holes * RACK.pitch + 20), `${name} is nowhere near the tower's openings`);
      // (the wheel, its rim and its halo: 14 units beyond the circle the hatches lie on)
      if (id === 'orbit') assert.ok(!hits(RING.x - RING.r - 14, RING.y - RING.r - 14, (RING.r + 14) * 2, (RING.r + 14) * 2), `${name} does not touch the wheel`);
      // Atlantis: the file of scallops (its whole lane, every depth, a shell's width beyond each end and 12 units round
      // it) and the diving bell's way down the left (the courier's perch sinks a little with every letter)
      if (id === 'atlantis') {
        const top = Math.min(...FILE_Y) - 12 - 12;
        const foot = Math.max(...FILE_Y) + FILE.deep + 12;
        assert.ok(!hits(FILE.x0 - FILE.shell - 12, top, FILE.x1 - FILE.x0 + FILE.shell * 2 + 24, foot - top), `${name} is nowhere near the file of scallops`);
        assert.ok(!hits(BELL_PERCH.x - 30, BELL_PERCH.top - 40, 60, BELL_PERCH.sink * LETTERS + 70) || z.x + z.w <= 13, `${name} is clear of the diving bell's way down`);
      }
      // Beat City: the five instruments, each its mouth, its rim, its body behind the lip, and 12 units round all that
      // (the four that take mail from below stand over their lip; the kick drum takes it from the right, its body to the left)
      if (id === 'beat') {
        const m = 12;
        for (const q of INSTRUMENTS) {
          const half = q.gape / 2 + INSTRUMENT.rim + m;
          const back = INSTRUMENT.deep + INSTRUMENT.rim + m;
          const front = INSTRUMENT.rim + m;
          const box = q.side === 'right' ? { x: q.x - back, y: q.y - half, w: back + front, h: half * 2 } : { x: q.x - half, y: q.y - back, w: half * 2, h: back + front };
          assert.ok(!hits(box.x, box.y, box.w, box.h), `${name} is nowhere near the ${q.name}`);
        }
      }
    }
  }
});

await test('every mark a painter makes lies inside a zone it has declared for that level', () => {
  for (const id of MAPS) {
    const w = WAKES[id];
    if (!w) continue;
    for (let level = 1; level <= LEVELS; level++) {
      const [cv, c] = canvasOf(VW, VH);
      for (const layer of LAYERS) if (layer === 'near' || id === 'earth') w.paint(c, level, layer);
      for (const moving of [true, false]) for (const t of [0.3, 1.7, 2.9, 4.4]) w.live(c, t, level, 10, moving);
      const log = logOf(cv);
      const zones = w.zones.filter((z) => z.from <= level);
      const within = (x: number, y: number) => zones.some((z) => x >= z.x - 0.01 && x <= z.x + z.w + 0.01 && y >= z.y - 0.01 && y <= z.y + z.h + 0.01);
      const check = (m: Mark, what: string) => {
        // (marks cut off by the picture's edge are judged by the part that shows)
        const x0 = Math.max(0, m.x), y0 = Math.max(0, m.y), x1 = Math.min(VW, m.x + m.w), y1 = Math.min(VH, m.y + m.h);
        if (x1 <= x0 || y1 <= y0) return;
        assert.ok(within(x0, y0) && within(x1, y1) && within(x0, y1) && within(x1, y0), `${id} level ${level}: ${what} at ${m.x}, ${m.y} (${m.w} x ${m.h}) is outside every declared zone`);
      };
      assert.ok(log.marks.length > 10, `${id} level ${level} paints`);
      for (const m of log.marks) check(m, 'a mark');
      for (const i of log.images) check(i, 'a sprite');
    }
  }
});

await test('levels only add: what a level declares, every higher level still has', () => {
  for (const id of MAPS) {
    const w = WAKES[id];
    if (!w) continue;
    let before = 0;
    for (let level = 1; level <= LEVELS; level++) {
      const [cv, c] = canvasOf(VW, VH);
      for (const layer of LAYERS) if (layer === 'near' || id === 'earth') w.paint(c, level, layer);
      const n = logOf(cv).marks.length;
      assert.ok(n >= before, `${id}: level ${level} paints no less than level ${level - 1}`);
      before = n;
    }
  }
});

await test('the helper: level 0 is the scene\'s own back and nothing else; a level is baked once; in play nothing moves', () => {
  assert.equal(levelOf(undefined), 0);
  assert.equal(levelOf({ level: 9, lights: 0 }), 5);
  assert.equal(levelOf({ level: -2, lights: 0 }), 0);
  assert.equal(levelOf({ level: Number.NaN, lights: 0 }), 0);
  assert.equal(lightsOf({ level: 0, lights: 14.5 }), 10);
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(stepOf), [0, 1, 1, 2, 2, 3]);
  let paints = 0;
  const lives: boolean[] = [];
  const waker = wakerOf({ world: 'earth', zones: [], paint: () => void paints++, live: (_c, _t, _level, _lights, moving) => void lives.push(moving) });
  const [base] = canvasOf(VW, VH);
  const [screen, c] = canvasOf(VW, VH);
  const shown = logOf(screen).images;
  waker.back(c, base, undefined, 1);
  waker.live(c, undefined, 1);
  waker.back(c, base, { level: 0, lights: 0 }, 1.1);
  waker.live(c, { level: 0, lights: 0 }, 1.1);
  assert.equal(shown.length, 2);
  assert.ok(shown.every((i) => i.img === base), 'level 0 draws the very canvas the scene baked');
  assert.equal(paints, 0);
  assert.equal(lives.length, 0, 'and nothing is drawn over it');
  // a level: baked once, drawn from then on in place of the bare back (one image a frame once the fade is over)
  for (let f = 0; f < 5; f++) waker.back(c, base, { level: 3, lights: 2 }, 2 + f);
  assert.equal(paints, 1, 'the level is painted once, not every frame');
  const last = shown[shown.length - 1];
  assert.ok(last && last.img !== base);
  assert.equal(shown.length, 2 + 5 + 1, 'one image a frame, and the old picture once more while it fades');
  // the player's own lights alone are shown too; in play (still) what moves stands
  waker.live(c, { level: 3, lights: 2 }, 9);
  waker.live(c, { level: 3, lights: 2, still: true }, 9);
  assert.deepEqual(lives, [true, false]);
});

/* ---------- the critic's repairs (2026-12-05, late) ---------- */

await test("where the cover shows it: Chang'an hangs no string across the sky; the Star Ring and the Moon put their top steps under the cover's plate and above its panel", async () => {
  const { wake: changan } = await import('../proto/scenes/changanWake');
  const { wake: ring } = await import('../proto/scenes/starringWake');
  const { wake: moon } = await import('../proto/scenes/moonWake');
  // the cover's slip and plate hide everything above y 92; its lower panel everything under y 520
  const PLATE = 92, PANEL = 520;
  // Chang'an: above y 440 only the mast of the player's own lanterns, the wheel and its stand: lantern strings hang low, never across the sky
  for (const z of changan.zones.filter((k) => !k.far && k.y < 440)) assert.ok(/mast of the player|wheel/.test(z.what), `Chang'an: "${z.what}" stands in the sky`);
  assert.ok(!changan.zones.some((z) => /string/.test(z.what) && z.y < 440));
  // the Star Ring: each of levels 3, 4 and 5 adds something with a body that is wholly in view on the cover
  for (const level of [3, 4, 5]) assert.ok(ring.zones.some((z) => z.from === level && !z.far && z.y + z.h > PLATE + 8 && z.y + z.h <= PANEL && z.w * (z.y + z.h - Math.max(z.y, PLATE)) >= 150), `the Star Ring's level ${level} shows on the cover`);
  // the Moon: FULL CONTACT adds four things above the cover's panel besides the Earth's glow
  const contact = moon.zones.filter((z) => z.from === 5 && !z.moves && z.y >= PLATE && z.y + z.h <= PANEL);
  assert.ok(contact.length >= 4, `the Moon's level 5 shows on the cover (${contact.map((z) => z.what).join('; ')})`);
  assert.ok(contact.some((z) => /feed lamp/.test(z.what)) && contact.some((z) => /landing lights/.test(z.what)) && contact.some((z) => /relay/.test(z.what)));
});

await test('the flock is drawn large enough to read as birds: a bird is 22 units wide, and five of them and "+N" fit beside the name', async () => {
  const { BIRD_W, paintFlock } = await import('../proto/rescue/postcard');
  const { POSTCARD, officeOf } = await import('../game/rescueCommunity');
  const { width7 } = await import('../proto/art/font7');
  assert.equal(BIRD_W, 22);
  const room = 360 - 24 - width7(POSTCARD, 2);
  assert.ok(Math.floor(room / BIRD_W) >= 5, `room for five birds (${room} units)`);
  // every mark of the flock stays inside the room it is given, to the left of `right` and above the line it stands on
  // (the dark edge round the "+N" is two units wide: that much may stand right of it)
  const [cv, pen] = canvasOf(VW, VH);
  const o = officeOf(40, 9, 3, { letters: 12, couriers: 4 }, true, { flock: { top: ['ann', 'bob', 'cat'], you: 1, mine: true } });
  paintFlock(pen, 352, 71, room, o, 0);
  const marks = logOf(cv).marks;
  assert.ok(marks.length > 0);
  for (const m of marks) assert.ok(m.x >= 352 - room - 2 && m.x + m.w <= 352 + 2.5 && m.y >= 71 - 22 && m.y + m.h <= 71 + 0.5, `a mark at ${m.x}, ${m.y} (${m.w} x ${m.h}) leaves the flock's room`);
});
