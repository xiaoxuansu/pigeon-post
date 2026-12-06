// The rescue screen in Steam City, about 1850, drawn in code to match refs/locked/scene_steam.png. The hall is baked
// once (steamBack.ts); this file paints THE MACHINE over it, and the machine is one machine: the page hands it the
// rules' own numbers every frame (where each box's mouth is, whether its lid is up, how far the machine's clock has
// run, where the piston is in its stroke) and nothing here keeps a clock of its own. A box is painted with the
// middle of its lip exactly at (x, y) and its lid exactly as wide as the hopper that takes mail.
import { R } from '../art/base';
import type { Ctx } from '../art/base';
import { text7 } from '../art/font7';
import { ARM, BELT_LOW, BELT_UP, BOX, COBBLES, GRATE, HOLES, PISTON, TRAIN, boxAt } from '../../game/rescue';
import { VH, VW } from './types';
import type { Scene } from './types';
import { wakerOf } from './wake';
import { wake } from './steamWake';
import { H, bake, disc, put, seg } from './moonKit';
import type { Sprite } from './moonKit';
import { BED, BIG_GEAR, CYL, DECK, FURNACE, LAMPS, ROLLERS, VENTS, bedOf, paintFront, paintHall } from './steamBack';
import { paintSteamCourier } from './steamCourier';
import { BODY, BRASS, INK, IRON, RED, RED_D, RED_L, bakeGear, puff } from './steamKit';
import type { Gear, Tones } from './steamKit';

export type BoxState = 'shut' | 'open' | 'full';
/**
 * One mailbox as the rules have it this frame: the middle of its lip, how wide its hopper gapes, its lid, whether
 * that hopper takes mail right now (the piston's box takes none while it is down), how long ago a letter slid past
 * it (seconds; large = never), and a sideways jolt when a letter has struck it.
 */
export type BoxLook = { x: number; y: number; state: BoxState; mouth: boolean; pass: number; jolt: number };
/**
 * The machine this frame. `spin` is the machine's own clock in seconds (the rules' step count at the letter's
 * speed), `beat` where the piston is in its stroke (0 = right out at the top, 0.5 = right down), `snap` seconds
 * since the lids were sprung, `hurry` true on the frames the last of the blink is flashed.
 */
export type MachineLook = { boxes: BoxLook[]; gape: number; spin: number; beat: number; snap: number; hurry: boolean; t: number };
/** The gauge of the blink: `share` is how long the blink is against the longest there is, `left` how much of it remains while the lids are up. */
export type GaugeLook = { x: number; y: number; taking: number; few: number; quick: boolean; share: number; left: number; up: boolean; moved: boolean };

const TAU = Math.PI * 2;
const BRONZE: Tones = { k: '#2e1a10', d: '#6a3c1c', m: '#955626', l: '#b87434', h: '#d99a4c' };
const BIG: Gear = { r: 38, root: 33, rim: 25, hub: 10, teeth: 12, spokes: 6, spoke: 6, tones: BRONZE };
const SMALL: Gear = { r: 24, root: 20, rim: 13, hub: 8, teeth: 10, spokes: 5, spoke: 5, tones: BRONZE };
const FRAMES = 24;

/* ---------- the wheels: stills baked as they are first needed, at most two in a frame ---------- */

const stills = new Map<string, Sprite>();
const latest = new Map<string, Sprite>();
let budget = 0;
const gearAt = (name: string, g: Gear, sym: number, angle: number): Sprite | undefined => {
  const k = Math.floor(((((angle % sym) + sym) % sym) / sym) * FRAMES) % FRAMES;
  const key = `${name}:${k}`;
  let s = stills.get(key);
  if (!s && budget > 0) {
    budget--;
    s = bakeGear(g, (k * sym) / FRAMES);
    stills.set(key, s);
  }
  if (s) latest.set(name, s);
  return s ?? latest.get(name);
};

/* ---------- a mailbox ---------- */

const BOX_TONES: Record<BoxState, Tones> = {
  shut: { k: '#4f3312', d: '#7d5520', m: '#aa7a2c', l: '#cc9a3e', h: '#e6bc5e' },
  open: { k: '#7a5220', d: '#b98632', m: '#e6b850', l: '#f8dc8a', h: '#fff3c4' },
  full: { k: '#221d1c', d: '#342d2a', m: '#4a4038', l: '#5e5246', h: '#72665a' },
};
/** the pit's hatch: flat iron with a brass rim */
const HATCH: Tones = { k: IRON.k, d: IRON.d, m: IRON.m, l: IRON.l, h: BRASS.l };
const BX = 26;
const BY = 16;
const paintBody = (c: Ctx, state: BoxState) => {
  const t = BOX_TONES[state];
  const w = BOX.shell;
  const x = -w / 2;
  R(c, x - H, -H, w + 1, BODY + H, INK);
  R(c, x, 0, w, BODY, t.m);
  R(c, x, 0, w, 1.5, t.l);
  R(c, x, 0, 2.5, BODY, t.l);
  R(c, x, 0, 1, BODY, t.h);
  R(c, x + w - 4, 1.5, 4, BODY, t.d);
  // the letter plate: a bright strip with its dark slot
  R(c, x + 5.5, 5.5, w - 11, 7.5, t.k);
  R(c, x + 6, 6, w - 12, 6.5, state === 'full' ? t.l : t.h);
  R(c, x + 6, 11.5, w - 12, 1, t.l);
  R(c, x + 8.5, 8, w - 17, 2.5, '#1c120c');
  // the sunk panel under it
  R(c, x + 6.5, 16, w - 13, 9.5, t.k);
  R(c, x + 7, 16.5, w - 14, 8.5, t.d);
  R(c, x + 8, 17.5, w - 16, 6.5, t.m);
  R(c, x + 8, 17.5, w - 16, 1, t.l);
  R(c, x + 11, 20, w - 22, 1, t.d);
  R(c, x + 11, 22, w - 26, 1, t.d);
  // rivets, and the foot it stands on
  for (const rx of [x + 3.5, x + w - 6]) for (const ry of [3, BODY - 8]) R(c, rx, ry, 1.5, 1.5, t.k);
  R(c, x - 2, BODY - 4.5, w + 4, 5, INK);
  R(c, x - 1.5, BODY - 4, w + 3, 4, t.d);
  R(c, x - 1.5, BODY - 4, w + 3, 1.5, t.l);
  if (state === 'full') {
    // a full box: the letter in its slot under a red seal, and the red flag up at its side
    R(c, x + 9, 3.5, w - 18, 8, INK);
    R(c, x + 9.5, 4, w - 19, 7, '#fff6e0');
    R(c, x + 9.5, 4, w - 19, 1.5, '#ffffff');
    R(c, -2, 6, 4, 4, RED);
    R(c, -1, 7, 2, 1, RED_L);
    R(c, w / 2 + 0.5, -13, 3, 22, INK);
    R(c, w / 2 + 1, -12.5, 2, 21, IRON.h);
    R(c, w / 2 - 6.5, -13.5, 9, 8, INK);
    R(c, w / 2 - 6, -13, 8, 7, RED);
    R(c, w / 2 - 6, -13, 8, 2, RED_L);
  }
};
const bodies = new Map<BoxState, Sprite>();
const bodyOf = (state: BoxState): Sprite => {
  let s = bodies.get(state);
  if (!s) {
    s = bake(BX * 2, BODY + BY + 4, (c) => {
      c.translate(BX, BY);
      paintBody(c, state);
    });
    bodies.set(state, s);
  }
  return s;
};

/**
 * A lid stood open: a plate tipped back about 70 degrees on its hinge at the right-hand end of the hopper, as long
 * as the hopper is wide. Its pale underside faces the mouth; its domed top (a box's lid has one, the pit's flat hatch
 * has none) is seen edge-on at its back.
 */
const LID_LEAN = 0.364;
const LID_RISE = 0.94;
const paintLidUp = (c: Ctx, hx: number, y: number, gape: number, t: Tones, fresh: boolean, dome: boolean) => {
  const tall = Math.round(gape * LID_RISE);
  const under = fresh ? '#ffffff' : t.h;
  for (let h = 0; h < tall; h += H) {
    // along the lid from its hinge: the same three steps as the clasped lid has (the plate, the dome, the dome's crown)
    const along = (h + H / 2) / LID_RISE;
    const step = !dome ? 0 : along > 7.5 && along < gape - 7.5 ? 2 : along > 2.5 && along < gape - 2.5 ? 1 : 0;
    const x = Math.round((hx - 2 + h * LID_LEAN) * 2) / 2;
    const yy = y - h - H;
    R(c, x - H, yy, 5 + (step > 0 ? 3 : 0) + (step > 1 ? 2 : 0), H, INK);
    if (h < H || h >= tall - H) continue;
    R(c, x, yy, 1.5, H, under);
    R(c, x + 1.5, yy, 2.5, H, fresh ? t.h : t.m);
    if (step > 0) R(c, x + 4, yy, 3, H, t.d);
    if (step > 1) R(c, x + 7, yy, 1.5, H, t.k);
  }
  R(c, hx - 3, y - 2.5, 5, 4, INK);
  R(c, hx - 2.5, y - 2, 4, 3, t.m);
  R(c, hx - 2.5, y - 2, 4, 1, t.h);
};
const LIDS_UP = new Map<string, Sprite>();
const LID_X = 6;
const LID_Y = 36;
/** the open lid as a still, by the tones' name, the width of the hopper, and whether this is the frame of the snap */
const lidUp = (c: Ctx, hx: number, y: number, gape: number, name: 'box' | 'hatch', fresh: boolean) => {
  const key = `${name}:${gape}:${fresh}`;
  let s = LIDS_UP.get(key);
  if (!s) {
    s = bake(34, LID_Y + 4, (g) => paintLidUp(g, LID_X, LID_Y, gape, name === 'box' ? BOX_TONES.open : HATCH, fresh, name === 'box'));
    LIDS_UP.set(key, s);
  }
  put(c, s, hx - LID_X, y - LID_Y);
};
/** The clasped lid of a hopper `gape` wide whose middle is at x and whose lip is at y; it lifts and flashes as a letter slides past. */
const paintLid = (c: Ctx, x: number, y: number, gape: number, t: Tones, pass: number) => {
  const g = gape / 2;
  const tick = pass < 0.18;
  const lift = tick ? 2 + Math.round(Math.sin(pass * 90)) : 0;
  const yy = y - lift;
  if (lift > 0) R(c, x - g, yy + H, gape, lift, '#120c0a');
  R(c, x - g - H, yy - 3.5, gape + 1, 4.5, INK);
  R(c, x - g + 2.5, yy - 6.5, gape - 5, 3.5, INK);
  R(c, x - g + 7.5, yy - 8, gape - 15, 2, INK);
  R(c, x - g, yy - 3, gape, 3.5, tick ? '#ffffff' : t.m);
  R(c, x - g, yy - 3, gape, 1, tick ? '#ffffff' : t.l);
  R(c, x - g + 3, yy - 6, gape - 6, 3, tick ? '#ffffff' : t.l);
  R(c, x - g + 3, yy - 6, gape - 6, 1, tick ? '#ffffff' : t.h);
  R(c, x - g + 8, yy - 7.5, gape - 16, 1.5, tick ? '#ffffff' : t.h);
  R(c, x - g, yy, gape, H, t.k);
  // the clasp that holds it down
  R(c, x - 2.5, yy - 1.5, 5, 5, INK);
  R(c, x - 2, yy - 1, 4, 4, t.h);
  R(c, x - H, yy + H, 1, 1.5, INK);
};
/** An open hopper: warm inside while it takes mail (dark while it does not), and the pale bar on its lip is exactly what takes mail. */
const paintMouth = (c: Ctx, x: number, y: number, gape: number, takes: boolean, m: MachineLook) => {
  const g = gape / 2;
  R(c, x - g, y, gape, 7, '#120c0a');
  R(c, x - g + 1, y + 4.5, gape - 2, 2.5, '#5a2c12');
  if (!takes) return;
  R(c, x - g, y, gape, 7, '#3a1206');
  R(c, x - g + 1, y + 2, gape - 2, 5, '#a8461a');
  R(c, x - g + 2, y + 3.5, gape - 4, 3.5, '#f08a2c');
  R(c, x - g + 5, y + 5, gape - 10, 2, '#ffd27a');
  R(c, x - g, y - 2.5, gape, 3, m.hurry ? '#ff7a6a' : m.snap < 0.25 ? '#ffffff' : '#fff3c4');
  R(c, x - g, y - 2.5, 1.5, 4.5, '#ffffff');
  R(c, x + g - 1.5, y - 2.5, 1.5, 4.5, '#ffffff');
};
/** a box at rest (lid clasped down, or full): body and lid in one still, by the width of its hopper */
const rests = new Map<string, Sprite>();
const restOf = (state: BoxState, gape: number): Sprite => {
  const key = `${state}:${gape}`;
  let s = rests.get(key);
  if (!s) {
    s = bake(BX * 2, BODY + BY + 4, (c) => {
      c.translate(BX, BY);
      paintBody(c, state);
      paintLid(c, 0, 0, gape, BOX_TONES[state], 9);
    });
    rests.set(key, s);
  }
  return s;
};
const paintBox = (c: Ctx, b: BoxLook, m: MachineLook) => {
  const x = b.x + b.jolt;
  if (b.state === 'full' || (b.state === 'shut' && b.pass >= 0.18)) {
    put(c, restOf(b.state, m.gape), x - BX, b.y - BY);
    return;
  }
  put(c, bodyOf(b.state), x - BX, b.y - BY);
  if (b.state === 'open') {
    paintMouth(c, x, b.y, m.gape, b.mouth, m);
    lidUp(c, x + m.gape / 2, b.y, m.gape, 'box', m.snap < 0.1);
  } else paintLid(c, x, b.y, m.gape, BOX_TONES[b.state], b.pass);
};

/* ---------- the movers ---------- */

/** the cleats of a belt, travelling with the box that rides it, and the pins of its rollers */
const paintBelt = (c: Ctx, b: { y: number; mid: number; reach: number }, at: number) => {
  const { x, y } = bedOf(b);
  const span = 12;
  const off = (((at - b.mid) % span) + span) % span;
  for (let cx = x + off - span; cx < VW; cx += span) {
    if (cx >= x - 1) R(c, cx, y, 3.5, 2.5, IRON.h);
    const back = x + VW - cx - span;
    if (back >= x - 1 && back < VW) R(c, back, y + BED - 2.5, 3.5, 2.5, IRON.m);
  }
  const a = (at - b.mid) / 4;
  for (const dx of ROLLERS) R(c, x + dx + Math.cos(a) * 2.5 - 0.75, y + BED / 2 + Math.sin(a) * 2.5 - 0.75, 1.5, 1.5, BRASS.h);
};
/** a riveted brass beam from one point to another */
const paintBeam = (c: Ctx, x0: number, y0: number, x1: number, y1: number) => {
  const len = Math.hypot(x1 - x0, y1 - y0);
  const n = Math.max(1, Math.ceil(len / 3));
  const dab = (w: number, ox: number, oy: number, col: string, every = 1) => {
    c.fillStyle = col;
    for (let i = 0; i <= n; i += every) {
      const k = i / n;
      c.fillRect(Math.round((x0 + (x1 - x0) * k - w / 2 + ox) * 2) / 2, Math.round((y0 + (y1 - y0) * k - w / 2 + oy) * 2) / 2, w, w);
    }
  };
  dab(12, 0, 0, INK);
  dab(11, 0, 0, BRONZE.d);
  dab(8, -1, -0.5, BRONZE.m);
  dab(3, -3.5, -2, BRONZE.h);
  dab(2, 0, 0, BRONZE.k, 4);
  dab(1, -0.5, -0.5, BRONZE.h, 4);
};

/** The whole machine, each piece where the rules have it. */
export const paintMachine = (c: Ctx, m: MachineLook) => {
  const [b0, b1, b2, b3, b4] = m.boxes;
  if (!b0 || !b1 || !b2 || !b3 || !b4) return;
  budget = 2;
  // the great wheel, and the wheel the arm hangs from
  const big = gearAt('big', BIG, TAU / 6, m.spin * 1.3);
  if (big) put(c, big, BIG_GEAR.x - big.w / 2, BIG_GEAR.y - big.h / 2);
  const small = gearAt('small', SMALL, TAU / 5, -m.spin * 2.06);
  if (small) put(c, small, ARM.px - small.w / 2, ARM.py - small.h / 2);
  paintBelt(c, BELT_UP, b0.x);
  paintBelt(c, BELT_LOW, b2.x);
  // the arm, from its wheel to the pin its box hangs on (the rules' own length)
  paintBeam(c, ARM.px, ARM.py, b1.x, b1.y + ARM.lip);
  disc(c, ARM.px, ARM.py, 7, 7, INK);
  disc(c, ARM.px, ARM.py, 6, 6, BRONZE.l);
  disc(c, ARM.px, ARM.py, 4, 4, BRASS.l);
  disc(c, ARM.px, ARM.py, 1.5, 1.5, BRASS.k);

  // the piston: its rod and table, then (over its box) the sleeve's shade, posts and rim
  const px = PISTON.x;
  const table = b3.y + BODY;
  R(c, px - 4, table + 4, 8, Math.max(0, CYL - table - 4), INK);
  R(c, px - 3.5, table + 4, 7, Math.max(0, CYL - table - 4), IRON.h);
  R(c, px + 1, table + 4, 2.5, Math.max(0, CYL - table - 4), IRON.l);
  R(c, px - 22.5, table - H, 45, 5, INK);
  R(c, px - 22, table, 44, 4, IRON.l);
  R(c, px - 22, table, 44, 1.5, IRON.h);
  paintBox(c, b3, m);
  const rim = PISTON.clear;
  for (const dx of [-27, 23]) {
    R(c, px + dx - H, rim, 5, CYL - rim, INK);
    R(c, px + dx, rim, 4, CYL - rim, IRON.m);
    R(c, px + dx, rim, 1.5, CYL - rim, IRON.h);
  }
  R(c, px - 28.5, rim - H, 57, 4.5, INK);
  R(c, px - 28, rim, 56, 3.5, BRASS.m);
  R(c, px - 28, rim, 56, 1, BRASS.h);
  R(c, px - 28, rim + 2.5, 56, 1, BRASS.d);
  // (its lid, when it is sprung, stands in front of the rim: the blink is seen however deep the box has sunk)
  if (b3.state === 'open') lidUp(c, b3.x + b3.jolt + m.gape / 2, b3.y, m.gape, 'box', m.snap < 0.1);

  // the pit: the box at the bottom of it, the grate that slides over it, and the one hole in the grate with its own lid
  const pit: BoxLook = { x: GRATE.mid, y: COBBLES - 5 - BODY, state: b4.state, mouth: false, pass: 9, jolt: 0 };
  paintBox(c, pit, m);
  const gx = b4.x + b4.jolt;
  const g0 = gx - GRATE.shell / 2;
  R(c, g0 - H, GRATE.y - H, GRATE.shell + 1, GRATE.deep + 1, INK);
  R(c, g0, GRATE.y, GRATE.shell, GRATE.deep, IRON.m);
  R(c, g0, GRATE.y, GRATE.shell, 1.5, IRON.h);
  R(c, g0, GRATE.y + GRATE.deep - 2, GRATE.shell, 2, IRON.d);
  for (let x = g0 + 3; x < g0 + GRATE.shell - 2; x += 6) R(c, x, GRATE.y + 2, 2.5, GRATE.deep - 4, IRON.k);
  const hx = gx - m.gape / 2;
  if (b4.state === 'full') {
    R(c, hx, GRATE.y, m.gape, GRATE.deep, IRON.k);
    R(c, hx, GRATE.y, m.gape, 1.5, IRON.d);
    R(c, gx - 2, GRATE.y + 2, 4, 4, RED);
  } else if (b4.state === 'open') {
    R(c, hx, GRATE.y - H, m.gape, GRATE.deep + 1, '#0a090d');
    R(c, hx, GRATE.y - 3, m.gape, 3, m.hurry ? '#ff7a6a' : m.snap < 0.25 ? '#ffffff' : '#fff3c4');
    R(c, hx, GRATE.y - 3, 1.5, 4.5, '#ffffff');
    R(c, hx + m.gape - 1.5, GRATE.y - 3, 1.5, 4.5, '#ffffff');
    R(c, hx + 1, GRATE.y + GRATE.deep - 3, m.gape - 2, 3.5, '#a8461a');
    R(c, hx + 3, GRATE.y + GRATE.deep - 1.5, m.gape - 6, 2, '#f08a2c');
    lidUp(c, gx + m.gape / 2, GRATE.y, m.gape, 'hatch', m.snap < 0.1);
  } else {
    // shut: a flat iron hatch let into the grate, a brass rim round it and a ring to lift it by (it ticks like a lid)
    const tick = b4.pass < 0.18;
    const lift = tick ? 1.5 : 0;
    R(c, hx - H, GRATE.y - 1 - lift, m.gape + 1, GRATE.deep + 1.5, INK);
    R(c, hx, GRATE.y - H - lift, m.gape, GRATE.deep + H, tick ? '#ffffff' : BRASS.m);
    R(c, hx, GRATE.y - H - lift, m.gape, 1, tick ? '#ffffff' : BRASS.h);
    R(c, hx + 1.5, GRATE.y + 1 - lift, m.gape - 3, GRATE.deep - 2.5, tick ? '#ffffff' : IRON.l);
    R(c, hx + 1.5, GRATE.y + 1 - lift, m.gape - 3, 1, tick ? '#ffffff' : IRON.h);
    R(c, hx + 1.5, GRATE.y + GRATE.deep - 3 - lift, m.gape - 3, 1.5, IRON.m);
    R(c, gx - 3.5, GRATE.y + 2 - lift, 7, 3, INK);
    R(c, gx - 3, GRATE.y + 2.5 - lift, 6, 2, BRASS.d);
    R(c, gx - 1.5, GRATE.y + 3 - lift, 3, 1, IRON.k);
  }

  // the three boxes on the belts and the arm (the arm's box swings on a pin through its panel)
  paintBox(c, b0, m);
  paintBox(c, b2, m);
  paintBox(c, b1, m);
  disc(c, Math.round(b1.x + b1.jolt), Math.round(b1.y + ARM.lip), 3, 3, INK);
  disc(c, Math.round(b1.x + b1.jolt), Math.round(b1.y + ARM.lip), 2, 2, b1.state === 'full' ? IRON.h : BRASS.h);

  // steam on the piston's beat: the vent on the long pipe as it comes out, the copper pot as it goes down
  puff(c, VENTS.pipe.x, VENTS.pipe.y, m.beat / 0.85, 1.15, -0.12);
  puff(c, VENTS.pot.x, VENTS.pot.y, ((m.beat + 0.5) % 1) / 0.85, 0.9, 0.1);
  // the furnace: its fire leaps on the same beat
  const f = FURNACE;
  const heat = 0.5 + 0.5 * Math.cos(TAU * m.beat);
  const flick = Math.floor(m.spin * 11);
  R(c, f.x, f.y + f.h - 8, f.w, 8, '#c8371b');
  for (let i = 0; i < 6; i++) {
    const k = ((flick * 7 + i * 5) % 9) / 9;
    const tall = Math.round((6 + 9 * k + 10 * heat) * 2) / 2;
    R(c, f.x + 1 + i * 4, f.y + f.h - tall, 4, tall, i % 2 ? '#ff8a3c' : '#f2a03c');
    R(c, f.x + 2 + i * 4, f.y + f.h - tall * 0.6, 2, tall * 0.6, '#ffd27a');
  }
  R(c, f.x + 6, f.y + f.h - 4 - heat * 3, f.w - 12, 4 + heat * 3, '#fff3c4');
  for (let i = 1; i < 4; i++) R(c, f.x + (i * f.w) / 4 - 0.75, f.y, 1.5, f.h, INK);
  c.globalAlpha = 0.1 + 0.12 * heat;
  R(c, f.x - 8, f.y - 12, f.w + 16, f.h + 14, '#ff9a3c');
  c.globalAlpha = 1;
  // the lamps' flames
  for (const lx of LAMPS) R(c, lx - 1, COBBLES - 62 + (Math.floor(m.t * 7 + lx) % 2), 2, 5, '#ffffff');
};

/* ---------- the gauge of the blink: a round brass dial on the long pipe ---------- */

/** how much of the dial's sweep a blink must reach to count as a slow one (the quick ones all fall short of it) */
const QUICK_ZONE = 0.48;
const sweep = (v: number): number => Math.PI * (1.1 + 0.8 * v);
/**
 * The dial at g.x, g.y: its needle stands in the red arc for a QUICK blink and in the brass arc for a SLOW one, and
 * falls back to nothing while the lids are up. Under it, one small lamp for every lid the boiler still has to
 * spring, and the word on a brass plate.
 */
const paintDial = (c: Ctx, g: GaugeLook) => {
  const x = g.x;
  const y = g.y - 8;
  disc(c, x, y, 19.5, 19.5, INK);
  disc(c, x, y, 18.5, 18.5, BRASS.d);
  disc(c, x - H, y - H, 17.5, 17.5, BRASS.l);
  disc(c, x, y, 16.5, 16.5, BRASS.m);
  disc(c, x, y, 15.5, 15.5, INK);
  disc(c, x, y, 15, 15, g.moved ? '#ffffff' : '#efe2c2');
  // the scale: a red arc for the quick blink, a brass one for the slow, a tick where they meet and at each end
  const py = y + 3;
  for (let k = 0; k <= 40; k++) {
    const v = k / 40;
    const a = sweep(v);
    R(c, Math.round((x + Math.cos(a) * 12) * 2) / 2 - 1, Math.round((py + Math.sin(a) * 12) * 2) / 2 - 1, 2, 2, v < QUICK_ZONE ? RED : BRASS.d);
  }
  for (const v of [0, QUICK_ZONE, 1]) {
    const a = sweep(v);
    seg(c, x + Math.cos(a) * 9.5, py + Math.sin(a) * 9.5, x + Math.cos(a) * 13.5, py + Math.sin(a) * 13.5, 1, INK);
  }
  const a = sweep(Math.max(0, Math.min(1, g.share * (g.up ? Math.max(0, g.left) : 1))));
  seg(c, x, py, x + Math.cos(a) * 11, py + Math.sin(a) * 11, 1.5, INK);
  disc(c, x, py, 2.5, 2.5, INK);
  disc(c, x, py, 1.5, 1.5, BRASS.l);
  // five lamps: one for every lid still to spring (the fourth and fifth stand apart: with either lit the blink is the quick one)
  for (let i = 0; i < HOLES; i++) {
    const lx = x - 15.5 + i * 6 + (i > g.few - 1 ? 2 : 0);
    R(c, lx, g.y + 12.5, 5, 4.5, INK);
    R(c, lx + H, g.y + 13, 4, 3.5, i >= g.taking ? '#3a2c26' : g.quick ? '#ff7a6a' : '#f8dc8a');
  }
  // the word, on its plate
  R(c, x - 18.5, g.y + 18, 37, 12, INK);
  R(c, x - 18, g.y + 18.5, 36, 11, BRASS.d);
  R(c, x - 18, g.y + 18.5, 36, 1, BRASS.l);
  R(c, x - 16.5, g.y + 20, 33, 8.5, '#1c1418');
  text7(c, g.quick ? 'QUICK' : 'SLOW', x, g.y + 21, g.moved ? '#ffffff' : g.quick ? '#ff7a6a' : '#fff3c4', 1, 'center');
};

let gaugeStill: Sprite | null = null;
let gaugeKey = '';
/** The gauge at g.x, g.y. It is painted afresh only when what it shows has changed. */
export const paintGauge = (c: Ctx, g: GaugeLook) => {
  // (while it drains, every frame differs: then it is painted straight onto the picture)
  if (g.up) {
    paintDial(c, g);
    return;
  }
  const key = `${g.taking}:${g.few}:${g.quick}:${Math.round(g.share * 100)}:${g.moved}`;
  if (!gaugeStill || key !== gaugeKey) {
    gaugeKey = key;
    gaugeStill = bake(GW, GH, (k) => paintDial(k, { ...g, x: GW / 2, y: GY }));
  }
  put(c, gaugeStill, g.x - GW / 2, g.y - GY);
};
const GW = 44;
const GH = 62;
const GY = 30;

/* ---------- the locomotive the courier drives ---------- */
// Measured from his feet (0, 0) on the footplate of its cab; the rail is RAIL below them. It is 106 long, close on a
// third of the picture: cab at the back, boiler, steam dome, the funnel on the smokebox at the front, the cowcatcher.

const RAIL = 22;
const LX = 28;
const LY = 63;
const DRIVERS = [24, 41, 58];
const DRIVER = { y: 14.5, r: 7.5, crank: 4 };
const FUNNEL = { x: 67.5, y: -48 };
const paintLoco = (c: Ctx) => {
  const K = '#26232b';
  // the cab: a roof on posts, a glazed weatherboard at its front, waist-high sheets lined in red, the footplate
  for (const px of [-22, 10]) {
    R(c, px - H, -56, 4, 42, INK);
    R(c, px, -56, 3, 42, IRON.m);
    R(c, px, -56, 1, 42, IRON.h);
  }
  R(c, 5.5, -56, 8, 23, INK);
  R(c, 6, -56, 7, 22.5, K);
  R(c, 6, -56, 1.5, 22.5, IRON.m);
  R(c, 7, -50, 5, 11, INK);
  R(c, 7.5, -49.5, 4, 10, '#f3c08c');
  R(c, 7.5, -49.5, 4, 4, '#f8d8a8');
  R(c, -20.5, -62, 33, 2.5, INK);
  R(c, -20, -61.5, 32, 2, IRON.m);
  R(c, -20, -61.5, 32, H, IRON.h);
  R(c, -27.5, -60, 46, 5, INK);
  R(c, -27, -59.5, 45, 4, IRON.m);
  R(c, -27, -59.5, 45, 1, IRON.h);
  R(c, -27, -57, 45, 1.5, IRON.k);
  R(c, -22.5, -15.5, 37, 16, INK);
  R(c, -22, -15, 36, 15, K);
  R(c, -20, -12.5, 32, 1, RED);
  R(c, -20, -3.5, 32, 1, RED);
  R(c, -20, -12.5, 1, 10, RED);
  R(c, 11, -12.5, 1, 10, RED);
  R(c, -22, -15, 36, 1.5, BRASS.m);
  R(c, -22, -15, 36, H, BRASS.h);
  R(c, -22.5, -H, 37, 6, INK);
  R(c, -22, 0, 36, 5, IRON.m);
  R(c, -22, 0, 36, 1, IRON.h);
  // the firebox, the boiler with its brass bands, the smokebox
  R(c, 13.5, -19.5, 8, 25, INK);
  R(c, 14, -19, 7, 24, IRON.d);
  R(c, 14, -19, 7, 1.5, IRON.l);
  R(c, 14, -19, 1.5, 24, IRON.l);
  R(c, 20.5, -16.5, 43, 22, INK);
  R(c, 21, -16, 42, 21, K);
  R(c, 21, -14, 42, 2.5, IRON.m);
  R(c, 21, -14, 32, H, IRON.h);
  R(c, 21, 0.5, 42, 4.5, IRON.k);
  for (const bx of [27, 46]) {
    R(c, bx, -16, 2.5, 21, BRASS.m);
    R(c, bx, -16, 2.5, 3, BRASS.h);
    R(c, bx, 0.5, 2.5, 4.5, BRASS.d);
  }
  R(c, 61.5, -18.5, 13, 25, INK);
  R(c, 62, -18, 12, 24, IRON.d);
  R(c, 62, -18, 12, 1.5, IRON.l);
  R(c, 71.5, -12, 1.5, 12, IRON.k);
  R(c, 71.5, -7, 1.5, 2, BRASS.m);
  // the steam dome, the safety valve, the funnel with its flared top
  R(c, 31.5, -25.5, 13, 10, INK);
  R(c, 32, -23, 12, 7, BRASS.m);
  R(c, 33, -25, 10, 2, BRASS.l);
  R(c, 33, -23, 2.5, 5.5, BRASS.h);
  R(c, 41, -23, 3, 7, BRASS.d);
  R(c, 51.5, -22.5, 4, 6.5, INK);
  R(c, 52, -22, 3, 6, BRASS.m);
  R(c, 52, -22, 3, 1, BRASS.h);
  R(c, 63.5, -41, 8, 23, INK);
  R(c, 64, -41, 7, 23, K);
  R(c, 65, -41, 2, 23, IRON.m);
  R(c, 64, -24, 7, 2, BRASS.m);
  R(c, 61.5, -45.5, 12, 5, INK);
  R(c, 62, -45, 11, 4, IRON.d);
  R(c, 60, -48, 15, 3.5, INK);
  R(c, 60.5, -47.5, 14, 2.5, IRON.m);
  R(c, 60.5, -47.5, 14, 1, IRON.h);
  // the headlamp on its bracket
  R(c, 73.5, -15, 3, 2.5, INK);
  R(c, 74.5, -24.5, 7, 9.5, INK);
  R(c, 75, -24, 6, 8.5, IRON.m);
  R(c, 76, -23, 4.5, 6, '#ffd98a');
  R(c, 77, -22, 3, 3.5, '#ffffff');
  // the frame in red, the cylinder, the buffer beam, the cowcatcher
  R(c, -22.5, 5, 97, 5.5, INK);
  R(c, -22, 5.5, 96, 4.5, RED);
  R(c, -22, 5.5, 96, 1, RED_L);
  R(c, -22, 9, 96, 1, RED_D);
  R(c, 63.5, 9.5, 11, 7.5, INK);
  R(c, 64, 10, 10, 6.5, IRON.m);
  R(c, 64, 10, 10, 1.5, IRON.h);
  R(c, 64, 14.5, 10, 2, IRON.d);
  R(c, 73.5, 2.5, 4, 12, INK);
  R(c, 74, 3, 3, 11, RED_D);
  R(c, 74, 3, 1, 11, RED);
  for (let k = 0; k < 7; k++) {
    R(c, 76 + k * 1.25, 9 + k * 1.75, 3, RAIL - 9 - k * 1.75, INK);
    R(c, 76.5 + k * 1.25, 9.5 + k * 1.75, 1.5, RAIL - 9.5 - k * 1.75, k % 2 ? RED_D : RED);
  }
  // the wheels: red, with dark tyres; three coupled, a small one under the cab and one under the smokebox
  const wheel = (wx: number, wy: number, r: number) => {
    disc(c, wx, wy, r, r, INK);
    disc(c, wx, wy, r - 1, r - 1, RED);
    disc(c, wx, wy, r - 2.5, r - 2.5, RED_D);
    R(c, wx - r + 1, wy - H, r * 2 - 2, 1, RED);
    R(c, wx - H, wy - r + 1, 1, r * 2 - 2, RED);
    if (r > 6) {
      seg(c, wx - r * 0.6, wy - r * 0.6, wx + r * 0.6, wy + r * 0.6, 1, RED);
      seg(c, wx - r * 0.6, wy + r * 0.6, wx + r * 0.6, wy - r * 0.6, 1, RED);
    }
    disc(c, wx, wy, 2, 2, INK);
    disc(c, wx, wy, 1.5, 1.5, IRON.h);
  };
  for (const wx of DRIVERS) wheel(wx, DRIVER.y, DRIVER.r);
  wheel(-9, RAIL - 4.5, 4.5);
  wheel(8, RAIL - 4.5, 4.5);
};
let loco: Sprite | null = null;
/** The locomotive with the courier's feet at x, y: its wheels turn as it rolls, and it chuffs twice to the piston's stroke. */
export const paintTrain = (c: Ctx, x: number, y: number, beat: number) => {
  put(c, (loco ??= bake(118, LY + RAIL + 2, (g) => {
    g.translate(LX, LY);
    paintLoco(g);
  })), x - LX, y - LY);
  // the coupling rod on the three cranks, and the rod from the cylinder to the last of them
  const a = x / DRIVER.r;
  const px = Math.round(Math.cos(a) * DRIVER.crank * 2) / 2;
  const py = Math.round(Math.sin(a) * DRIVER.crank * 2) / 2;
  const first = DRIVERS[0] ?? 0;
  const last = DRIVERS[DRIVERS.length - 1] ?? 0;
  seg(c, x + last + px, y + DRIVER.y + py, x + 66, y + 13, 1.5, IRON.l);
  R(c, x + first + px - 1.5, y + DRIVER.y + py - 1.5, last - first + 3, 3, INK);
  R(c, x + first + px - 1, y + DRIVER.y + py - 1, last - first + 2, 2, IRON.h);
  R(c, x + first + px - 1, y + DRIVER.y + py, last - first + 2, 1, IRON.l);
  for (const wx of DRIVERS) R(c, x + wx + px - 1, y + DRIVER.y + py - 1, 2, 2, BRASS.h);
  puff(c, x + FUNNEL.x, y + FUNNEL.y, ((beat * 2) % 1) / 0.85, 1.1, 0.25);
};

/* ---------- the scene ---------- */

let hall: Sprite | null = null;
let front: Sprite | null = null;
const FRONT_H = 92;
/** The machine standing as it does when the first letter of a round is thrown, every lid down: for stamps and cards. */
export const paintStill = (c: Ctx, t: number) => {
  scene.back(c, t);
  const boxes: BoxLook[] = [];
  for (let i = 0; i < HOLES; i++) {
    const q = boxAt(0, 0, i);
    boxes.push({ x: q.x, y: q.y, state: 'shut', mouth: false, pass: 9, jolt: 0 });
  }
  paintMachine(c, { boxes, gape: boxAt(0, 0, 0).gape, spin: 0, beat: 0.3, snap: 9, hurry: false, t });
  paintTrain(c, (TRAIN.x[0] ?? 96) - 8, DECK - RAIL, 0.2);
};
const waker = wakerOf(wake);
export const scene: Scene = {
  id: 'steam',
  // THE LIVING POSTCARD: what the day's shared letters add (./steamWake.ts); at level 0 the hall as it is
  back: (c, t, community) => {
    hall ??= bake(VW, VH, paintHall);
    waker.back(c, hall.cv, community, t);
    waker.live(c, community, t);
  },
  // (the five mailboxes move: the page hands them to paintMachine with the rules' own numbers)
  hole: () => undefined,
  front: (c) => put(c, (front ??= bake(VW, FRONT_H, paintFront)), 0, VH - FRONT_H),
  courier: paintSteamCourier,
};
