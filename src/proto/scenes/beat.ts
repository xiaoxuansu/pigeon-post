// The rescue screen in Beat City, the present day, drawn in code to match refs/locked/scene_beat.png. The yard is baked
// once (beatBack.ts); this file paints THE TABLE over it, and the table is one instrument: the page hands it the rules'
// own numbers every frame (where each instrument's lip is and what its light does, which bumper was struck, how far the
// boards have flipped, which pad the sleeve is on, how far through the half beat the letter's own steps are) and
// nothing here keeps a clock of its own except the flicker of a blinking light. An instrument is painted with the
// middle of its lip exactly at (x, y) and its light exactly as wide as the mouth that takes mail.
import { R } from '../art/base';
import type { Ctx } from '../art/base';
import { BOARDS, BUMPERS, INSTRUMENTS, PADS } from '../../game/rescue';
import type { Scene } from './types';
import { VH, VW } from './types';
import { wakerOf } from './wake';
import { wake } from './beatWake';
import { H, bake, blob, disc, poly, put, seg } from './moonKit';
import type { Sprite } from './moonKit';
import { BEAT_BAR, LAMPS, RIDE, SIGN, paintYard, rideAt } from './beatBack';
import { paintRider } from './beatCourier';
import { CHROME, CREAM, CREAM_D, CREAM_L, INK, INSTRUMENT_COL, NEON, NIGHT, mix, picture, ringPx, shadeOf, tiltDisc } from './beatKit';
import type { Picture, Shade } from './beatKit';

/** open: its light is on and it takes mail. blink: the mixer is about to cut it. dark: cut. full: it has its record, and plays. */
export type InstState = 'open' | 'blink' | 'dark' | 'full';
/** One instrument as the rules have it this frame: the middle of its lip, how wide its mouth is, its light, seconds since it last filled or reopened, a sideways jolt when a sleeve has struck it. */
export type InstLook = { x: number; y: number; gape: number; state: InstState; since: number; jolt: number };
/**
 * The table this frame. `bump` is how lately each bumper was struck (1 = this instant, 0 = at rest), `turn` the
 * record's angle, `flip` how far the boards are kicked up (1 = right up), `pad` the pad the sleeve is on, `reach`
 * half the length of a pad along its board; `half` counts the half beats of the letter's own steps and `through` is
 * how far the one under way has run (0 to 1).
 */
export type TableLook = { inst: InstLook[]; bump: number[]; turn: number; flip: number; pad: { side: number; f: number } | null; reach: number; half: number; through: number; t: number };

const TAU = Math.PI * 2;
const PURPLE = { d: '#4a2470', m: '#7a3fa8', l: '#a66bff' };
const BODY = { k: '#1c1e2a', d: '#2a2f40', m: '#3b4154', l: '#565d74', h: '#7c86a0' };

/* ---------- the five instruments: stills baked as they are first needed (how it is lit, and the frame of its part) ---------- */

type Box = { w: number; h: number; ox: number; oy: number };
const BOXES: Box[] = [
  { w: 96, h: 112, ox: 48, oy: 58 },
  { w: 96, h: 112, ox: 48, oy: 58 },
  { w: 96, h: 112, ox: 48, oy: 58 },
  { w: 96, h: 112, ox: 48, oy: 58 },
  { w: 96, h: 84, ox: 84, oy: 42 },
];
/** the kick drum faces the table: the middle of its head is this far behind its lip, and ITS LIGHT IS A RING ON THAT HEAD, as tall as the mouth */
const KICK_HEAD = 31;
/** how thick a light is: the bar across a lip, and the ring on the kick drum's head */
const BAR = 5;
const RING_W = 4.5;
const SOCKET = '#161722';
/** the red of a light the mixer has cut: the whole light, dull red, with darker bars across it */
const CUT_RED = '#b0202e';
const CUT_DEEP = '#5a0e18';
/** the dark socket a light sits in, as wide as the mouth: a bar across the lip, or (the kick drum) a ring round its head */
const socket = (c: Ctx, g: number, upright: boolean, col: string) => {
  if (upright) {
    ringPx(c, -KICK_HEAD, 0, g + 1, g - RING_W - 1, INK);
    ringPx(c, -KICK_HEAD, 0, g, g - RING_W, col);
  } else {
    R(c, -g - 1.5, -4, g * 2 + 3, 8, INK);
    R(c, -g, -2.5, g * 2, BAR, col);
  }
};
/** CUT BY THE MIXER: the whole light is dull red and barred, never to be read as a full one's dark socket */
const cutLight = (c: Ctx, g: number, upright: boolean) => {
  socket(c, g, upright, CUT_RED);
  if (upright) {
    for (let k = 0; k < 8; k++) {
      const a = (k + 0.5) * (TAU / 8);
      const r = g - RING_W / 2;
      R(c, -KICK_HEAD + Math.cos(a) * r - 1.5, Math.sin(a) * r - 1.5, 3, 3, CUT_DEEP);
    }
    // the red slash across its port
    seg(c, -KICK_HEAD - 6, -6, -KICK_HEAD + 6, 6, 3, INK);
    seg(c, -KICK_HEAD - 6, -6, -KICK_HEAD + 6, 6, 2, CUT_RED);
  } else {
    for (let x = -g + 4; x < g - 3; x += 8) R(c, x, -2.5, 3, BAR, CUT_DEEP);
    R(c, -g, -2.5, g * 2, 1, '#e0485a');
  }
};
/** the record sleeve a full instrument has taken, standing in its mouth (the kick drum's: in the port of its head) */
const lodged = (c: Ctx, upright: boolean) => {
  if (upright) {
    c.translate(-KICK_HEAD, 0);
    R(c, -5, -10.5, 10, 21, INK);
    R(c, -4.5, -10, 9, 20, CREAM);
    R(c, -4.5, -10, 1.5, 20, CREAM_L);
    R(c, 1, -6, 2.5, 12, '#1a1a24');
    R(c, 1.5, -1, 1.5, 2, NEON.mag);
    c.translate(KICK_HEAD, 0);
  } else {
    R(c, -9.5, -4.5, 19, 9, INK);
    R(c, -9, -4, 18, 8, CREAM);
    R(c, -9, -4, 18, 1.5, CREAM_L);
    R(c, -5, 1.5, 10, 2.5, '#1a1a24');
    R(c, -1, 2, 2, 1.5, NEON.mag);
  }
};

const speakerCone = (c: Ctx, p: Shade, x: number, y: number, r: number, out: boolean) => {
  disc(c, x, y, r + 0.5, r + 0.5, INK);
  disc(c, x, y, r, r, p('#14151e'));
  disc(c, x, y, r - 2, r - 2, p('#4b5266'));
  disc(c, x - H, y - H, r - 3.5, r - 3.5, p('#5b6480'));
  disc(c, x, y, r - 5.5, r - 5.5, p('#2b3040'));
  disc(c, x, y, out ? 3.5 : 2.5, out ? 3.5 : 2.5, p(out ? '#c4cce0' : '#7c86a0'));
};
/** the boombox: a handle, two cones, a tape deck, a row of meters (lit only while it plays) */
const boombox = (c: Ctx, p: Shade, frame: number) => {
  R(c, -22.5, -49.5, 45, 4, INK);
  R(c, -22, -49, 44, 2.5, p(BODY.l));
  R(c, -22, -49, 44, 1, p(BODY.h));
  R(c, -23, -48, 4, 9, INK);
  R(c, 19, -48, 4, 9, INK);
  R(c, -36.5, -42.5, 73, 38.5, INK);
  R(c, -36, -42, 72, 37.5, p(BODY.m));
  R(c, -36, -42, 72, 3, p(BODY.h));
  R(c, -36, -39, 72, 1, p(NEON.mag));
  R(c, -36, -8.5, 72, 4, p(BODY.d));
  R(c, -36, -42, 2, 37.5, p(BODY.l));
  speakerCone(c, p, -23.5, -21.5, 11.5, frame % 2 === 1);
  speakerCone(c, p, 23.5, -21.5, 11.5, frame % 2 === 1);
  // the meters over the deck: six bars, dancing while it plays
  R(c, -10, -37, 20, 9.5, INK);
  R(c, -9.5, -36.5, 19, 8.5, p('#12131c'));
  for (let k = 0; k < 6; k++) {
    const tall = frame === 0 ? 1.5 : 2 + (((k * 5 + frame * 3) % 7) / 6) * 5.5;
    const col = k < 2 ? NEON.cyan : k < 4 ? NEON.green : NEON.mag;
    R(c, -8.5 + k * 3, -28.5 - tall, 2, tall, frame === 0 ? p('#3a4a66') : col);
  }
  // the tape deck and its keys
  R(c, -10, -26, 20, 13, INK);
  R(c, -9.5, -25.5, 19, 12, p('#23283a'));
  R(c, -9.5, -25.5, 19, 1, p('#4a5270'));
  disc(c, -4.5, -19.5, 2.5, 2.5, p(CHROME.l));
  disc(c, 4.5, -19.5, 2.5, 2.5, p(CHROME.l));
  R(c, -5, -20, 1, 1, INK);
  R(c, 4, -20, 1, 1, INK);
  for (let k = 0; k < 4; k++) R(c, -9 + k * 4.75, -11.5, 4, 2.5, p(k === 3 ? NEON.orange : CHROME.m));
  // its feet
  R(c, -32, -4.5, 6, 2, INK);
  R(c, 26, -4.5, 6, 2, INK);
};
/** the cymbal on its stand; frames 1 and 2 are the two ends of its shake */
const cymbal = (c: Ctx, p: Shade, frame: number) => {
  const slope = frame === 1 ? 0.16 : frame === 2 ? -0.16 : 0;
  // the stand: a pole, a clamp, three legs
  R(c, -1.5, -12, 3, 58, INK);
  R(c, -1, -12, 2, 57.5, p(CHROME.m));
  R(c, -1, -12, 1, 57.5, p(CHROME.l));
  R(c, -3, 16, 6, 3.5, INK);
  R(c, -2.5, 16.5, 5, 2.5, p(CHROME.d));
  seg(c, 0, 36, -12, 47, 2, INK);
  seg(c, 0, 36, 12, 47, 2, INK);
  seg(c, 0, 36, -12, 47, 1, p(CHROME.m));
  seg(c, 0, 36, 12, 47, 1, p(CHROME.m));
  R(c, -14.5, 46.5, 5, 2, INK);
  R(c, 9.5, 46.5, 5, 2, INK);
  // the plate, its bell, the wing nut
  tiltDisc(c, 0, -10.5, 27, 7, slope, INK);
  tiltDisc(c, 0, -10.5, 26.5, 6.5, slope, p('#c98a1e'));
  tiltDisc(c, 0, -11.5, 25, 5, slope, p('#e8ae34'));
  tiltDisc(c, -2, -12.5, 19, 3, slope, p('#f6cc55'));
  tiltDisc(c, 0, -14, 7.5, 3.5, slope, INK);
  tiltDisc(c, 0, -14.5, 7, 3, slope, p('#f9dd7a'));
  tiltDisc(c, -1, -15.5, 4, 1.5, slope, p('#fff3c4'));
  R(c, -1.5, -20.5, 3, 4.5, INK);
  R(c, -1, -20, 2, 3.5, p(CHROME.l));
  if (frame > 0) {
    // it rings: ticks of light off its two rims
    const s = frame === 1 ? 1 : -1;
    R(c, -31, -12 - s * 5, 2.5, 1, p('#fff3c4'));
    R(c, 28.5, -12 + s * 5, 2.5, 1, p('#fff3c4'));
    R(c, -29, -17 - s * 4, 1.5, 1, p('#fff3c4'));
    R(c, 27.5, -17 + s * 4, 1.5, 1, p('#fff3c4'));
  }
};
/** the snare drum, seen a little from above; frame 1 = its skin struck */
const snare = (c: Ctx, p: Shade, frame: number) => {
  R(c, -27.5, -24, 55, 22.5, INK);
  R(c, -27, -24, 54, 21.5, p(PURPLE.m));
  R(c, -27, -24, 7, 21.5, p(PURPLE.d));
  R(c, 13, -24, 6, 21.5, p(PURPLE.l));
  for (let k = 0; k < 5; k++) {
    R(c, -22.5 + k * 11 - H, -15.5, 3, 9, INK);
    R(c, -22.5 + k * 11, -15, 2, 8, p(CHROME.l));
  }
  R(c, -28, -5.5, 56, 4, INK);
  R(c, -27.5, -5, 55, 2.5, p(CHROME.m));
  R(c, -27.5, -5, 55, 1, p(CHROME.h));
  // the batter head and its hoop
  tiltDisc(c, 0, -25, 28, 8.5, 0, INK);
  tiltDisc(c, 0, -25, 27.5, 8, 0, p(CHROME.l));
  tiltDisc(c, 0, -25, 25.5, 6.5, 0, p(CREAM));
  tiltDisc(c, -5, -26.5, 15, 3, 0, p(CREAM_L));
  if (frame === 1) {
    tiltDisc(c, 0, -24.5, 13, 3.5, 0, p(CREAM_D));
    tiltDisc(c, 0, -24, 7, 2, 0, p('#a89a78'));
    R(c, -19, -37, 2, 1, p(CREAM_L));
    R(c, 17, -37, 2, 1, p(CREAM_L));
    R(c, -1, -39, 2, 1.5, p(CREAM_L));
  }
};
/** the drum pad: a teal slab with six pads; frames 1 to 3 light them two at a time */
const drumPad = (c: Ctx, p: Shade, frame: number) => {
  R(c, -29.5, -46, 59, 41.5, INK);
  R(c, -29, -45.5, 58, 40.5, p('#17525e'));
  R(c, -29, -45.5, 58, 35, p('#22808c'));
  R(c, -29, -45.5, 58, 1.5, p(NEON.cyan));
  R(c, -29, -45.5, 1.5, 35, p(NEON.cyan));
  R(c, 27.5, -45.5, 1.5, 35, p('#1aa8b8'));
  R(c, -29, -12, 58, 1.5, p('#1aa8b8'));
  for (let k = 0; k < 6; k++) {
    const px = -25 + (k % 3) * 17.5;
    const py = -42 + Math.floor(k / 3) * 14.5;
    const on = frame > 0 && (k + frame) % 3 === 0;
    R(c, px - H, py - H, 16, 13, INK);
    R(c, px, py, 15, 12, on ? NEON.green : p(PURPLE.m));
    R(c, px, py, 15, 2, on ? '#ffffff' : p(PURPLE.l));
    R(c, px, py + 10, 15, 2, on ? p(NEON.green) : p(PURPLE.d));
  }
  for (let k = 0; k < 4; k++) R(c, -24 + k * 6, -9.5, 3, 2.5, p(k === 0 ? NEON.mag : CHROME.d));
  R(c, 14, -9.5, 11, 2.5, p('#0f3a44'));
};
/** the kick drum at the left, its head turned to the table: its lip is the right-hand edge of that head; frame 1 = its skin struck */
const kick = (c: Ctx, p: Shade, frame: number) => {
  const hx = -KICK_HEAD;
  // legs, the shell behind, the hoop and the head
  seg(c, -46, 22, -53, 34, 2.5, INK);
  seg(c, -46, 22, -53, 34, 1.5, p(CHROME.m));
  seg(c, -16, 24, -11, 34, 2.5, INK);
  seg(c, -16, 24, -11, 34, 1.5, p(CHROME.m));
  disc(c, -40, 0, 31, 31, INK);
  disc(c, -40, 0, 30.5, 30.5, p(PURPLE.m));
  disc(c, -44, 0, 26, 28, p(PURPLE.d));
  R(c, -69, -8, 6, 16, p(PURPLE.l));
  disc(c, hx, 0, 30.5, 30.5, INK);
  disc(c, hx, 0, 30, 30, p(CHROME.l));
  disc(c, hx, 0, 22, 22, p(CREAM));
  blob(c, hx, 0, 22, 22, (nx, ny) => (nx + ny < -0.75 && nx * nx + ny * ny > 0.4 ? p(CREAM_L) : nx + ny > 0.9 ? p(CREAM_D) : null));
  for (let k = 0; k < 8; k++) {
    const a = k * (TAU / 8);
    R(c, hx + Math.cos(a) * 29 - 0.75, Math.sin(a) * 29 - 0.75, 1.5, 1.5, p(CHROME.d));
  }
  // the port at the middle of the head
  const dip = frame === 1;
  if (dip) ringPx(c, hx, 0, 16, 14.5, p(CREAM_D));
  disc(c, hx, 0, dip ? 11 : 10, dip ? 11 : 10, INK);
  disc(c, hx, 0, dip ? 10.5 : 9.5, dip ? 10.5 : 9.5, p('#3a2a4a'));
  disc(c, hx, 0, dip ? 7 : 6, dip ? 7 : 6, p('#1c1424'));
  if (dip) {
    R(c, hx - 1, -35, 2, 1.5, p(CREAM_L));
    R(c, hx - 24, -28, 2, 1.5, p(CREAM_L));
    R(c, hx + 22, -28, 2, 1.5, p(CREAM_L));
  }
};
const PAINTERS = [boombox, cymbal, snare, drumPad, kick];
/**
 * How each state is lit. open: as it is. full: sunk a little toward the night (it plays, but takes no more). dim: its
 * light is off for an instant (the dark half of a blink). cut: THE MIXER HAS IT, all its colour gone to grey.
 */
type Tone = 'open' | 'full' | 'dim' | 'cut';
const greys = new Map<string, string>();
const greyOf: Shade = (col) => {
  let out = greys.get(col);
  if (!out) {
    const v = parseInt(col.slice(1), 16);
    const l = Math.round(((v >> 16) & 255) * 0.3 + ((v >> 8) & 255) * 0.59 + (v & 255) * 0.11);
    out = mix(`#${l.toString(16).padStart(2, '0').repeat(3)}`, '#1a1c26', 0.62);
    greys.set(col, out);
  }
  return out;
};
const SHADES: Record<Tone, Shade> = { open: shadeOf(0), full: shadeOf(0.42), dim: shadeOf(0.6), cut: greyOf };
const stills = new Map<string, Sprite>();
const stillOf = (i: number, tone: Tone, frame: number): Sprite | undefined => {
  const key = `${i}:${tone}:${frame}`;
  let s = stills.get(key);
  const box = BOXES[i];
  const painter = PAINTERS[i];
  if (!s && box && painter) {
    const g = (INSTRUMENTS[i]?.gape ?? 44) / 2;
    const upright = i === 4;
    s = bake(box.w, box.h, (c) => {
      c.translate(box.ox, box.oy);
      painter(c, SHADES[tone], frame);
      if (tone === 'cut') cutLight(c, g, upright);
      else socket(c, g, upright, SOCKET);
      if (tone === 'full') lodged(c, upright);
    });
    stills.set(key, s);
  }
  return s;
};
/** the glow a lit mouth throws round itself: baked once for each instrument */
const halos = new Map<number, Sprite>();
const haloOf = (i: number): Sprite => {
  let s = halos.get(i);
  if (!s) {
    const g = (INSTRUMENTS[i]?.gape ?? 44) / 2;
    // (two flat tones, never a checker: at phone size a checker reads as an editor's transparency grid)
    const far = mix(INSTRUMENT_COL[i] ?? '#ffffff', NIGHT, 0.74);
    const near = mix(INSTRUMENT_COL[i] ?? '#ffffff', NIGHT, 0.56);
    s =
      i === 4
        ? bake(g * 2 + 14, g * 2 + 14, (c) => {
            disc(c, g + 7, g + 7, g + 7, g + 7, far);
            disc(c, g + 7, g + 7, g + 4.5, g + 4.5, near);
          })
        : bake(g * 2 + 4, 17, (c) => {
            R(c, 0, 0, g * 2 + 4, 17, far);
            R(c, 0, 2.5, g * 2 + 4, 12, near);
          });
    halos.set(i, s);
  }
  return s;
};
const WHITE = INSTRUMENT_COL.map((col) => mix(col, '#ffffff', 0.6));
const DEEP = INSTRUMENT_COL.map((col) => mix(col, INK, 0.35));
const FADE = INSTRUMENT_COL.map((col) => [0.8, 0.55, 0.3, 0].map((k) => mix(col, NIGHT, k)));

/** which frame of its part a full instrument is at: the boombox's meters, the cymbal's shake, the two drum skins, the pad's lamps */
const partOf = (i: number, half: number, through: number): number => {
  const h4 = ((half % 4) + 4) % 4;
  if (i === 0) return 1 + h4;
  if (i === 1) return through < 0.22 ? 1 : through < 0.44 ? 2 : through < 0.6 ? 1 : 0;
  if (i === 2) return h4 === 2 && through < 0.4 ? 1 : 0;
  if (i === 3) return 1 + (((half % 3) + 3) % 3);
  return h4 % 2 === 0 && through < 0.4 ? 1 : 0;
};

const paintInstrument = (c: Ctx, i: number, q: InstLook, look: TableLook) => {
  const box = BOXES[i];
  if (!box) return;
  const upright = i === 4;
  const g = q.gape / 2;
  const x = q.x + q.jolt;
  const col = INSTRUMENT_COL[i] ?? '#ffffff';
  const flick = Math.floor(look.t * 9) % 2 === 0;
  const lit = q.state === 'open' || (q.state === 'blink' && !flick);
  const tone: Tone = q.state === 'full' ? 'full' : q.state === 'dark' ? 'cut' : q.state === 'blink' && flick ? 'dim' : 'open';
  const frame = q.state === 'full' ? partOf(i, look.half, look.through) : 0;
  if (lit) {
    const halo = haloOf(i);
    if (upright) put(c, halo, x - KICK_HEAD - halo.w / 2, q.y - halo.h / 2);
    else put(c, halo, x - halo.w / 2, q.y - halo.h / 2);
  }
  const s = stillOf(i, tone, frame);
  if (s) put(c, s, x - box.ox, q.y - box.oy);
  if (lit) {
    // ITS LIGHT, exactly as wide as the mouth that takes mail: white for a moment when it has just come back on
    const fresh = q.since < 0.5;
    if (upright) {
      // (the kick drum: a ring of light round its head, as tall as its mouth, and its port aglow)
      const hx = x - KICK_HEAD;
      ringPx(c, hx, q.y, g, g - RING_W, fresh ? '#ffffff' : col);
      ringPx(c, hx, q.y, g, g - 1, fresh ? '#ffffff' : (WHITE[i] ?? col));
      ringPx(c, hx, q.y, g - RING_W + 1, g - RING_W, DEEP[i] ?? col);
      disc(c, hx, q.y, 9.5, 9.5, DEEP[i] ?? col);
      disc(c, hx, q.y, 6, 6, fresh ? '#ffffff' : col);
      disc(c, hx - 1.5, q.y - 1.5, 2.5, 2.5, WHITE[i] ?? col);
    } else {
      R(c, x - g, q.y - 2.5, g * 2, BAR, fresh ? '#ffffff' : col);
      R(c, x - g, q.y - 2.5, g * 2, 1.5, fresh ? '#ffffff' : (WHITE[i] ?? col));
      R(c, x - g, q.y + 1.5, g * 2, 1, DEEP[i] ?? col);
    }
  } else if (q.state === 'full') {
    // full: it plays. A lamp in its own colour beats on the half beat, and a note of its colour rises off it
    const level = Math.max(0, Math.min(3, Math.floor((1 - look.through) * 4)));
    const lamp = FADE[i]?.[level] ?? col;
    const rise = look.through * 9;
    if (upright) {
      R(c, x - KICK_HEAD - 2, q.y - g + 0.5, 4, 3.5, lamp);
      R(c, x - KICK_HEAD - 2, q.y + g - 4, 4, 3.5, lamp);
      if (look.through < 0.7) R(c, x - 46 - (look.half % 2 ? 8 : 0), q.y - 36 - rise, 3, 3, col);
    } else {
      R(c, x - g + 2, q.y - 2, 4, 4, lamp);
      R(c, x + g - 6, q.y - 2, 4, 4, lamp);
      if (look.through < 0.7) R(c, x + (look.half % 2 ? 12 : -14), q.y - (i === 0 ? 56 : i === 3 ? 52 : 38) - rise, 3, 3, col);
    }
  }
  // (cut by the mixer: its red, barred light is part of the still; the dark half of a blink is an empty socket)
};

/* ---------- the bumpers: three speakers and the record ---------- */

const SPEAKER_R = 26;
const speakers = new Map<number, Sprite>();
const speakerOf = (push: number): Sprite => {
  let s = speakers.get(push);
  if (!s) {
    s = bake(SPEAKER_R * 2 + 4, SPEAKER_R * 2 + 4, (c) => {
      const m = SPEAKER_R + 2;
      disc(c, m, m, SPEAKER_R + 1, SPEAKER_R + 1, INK);
      disc(c, m, m, SPEAKER_R, SPEAKER_R, '#2a2e42');
      ringPx(c, m - H, m - H, SPEAKER_R - 0.5, SPEAKER_R - 2, '#4a5270');
      disc(c, m, m, SPEAKER_R - 2.5, SPEAKER_R - 2.5, '#12131c');
      disc(c, m, m, 19, 19, INK);
      // the cone: its rubber surround, the paper in three bands, the dust cap that comes forward with the note
      disc(c, m, m, 18.5, 18.5, push > 1 ? '#343a4e' : '#1e2130');
      disc(c, m, m, 16 + push * 0.5, 16 + push * 0.5, push > 2 ? '#6a7490' : '#353b50');
      disc(c, m - 1, m - 1, 13 + push * 0.5, 13 + push * 0.5, push > 2 ? '#8a94b0' : '#424a62');
      disc(c, m + 0.5, m + 0.5, 10.5 + push * 0.5, 10.5 + push * 0.5, push > 2 ? '#4b5266' : '#2a2f42');
      disc(c, m, m, 6.5 + push, 6.5 + push, INK);
      disc(c, m, m, 6 + push, 6 + push, push > 2 ? '#f2f6ff' : push > 0 ? '#a6b0c8' : '#4f566c');
      disc(c, m - 1.5, m - 1.5, 2.5 + push * 0.5, 2.5 + push * 0.5, push > 2 ? '#ffffff' : push > 0 ? '#c4cce0' : '#7c86a0');
    });
    speakers.set(push, s);
  }
  return s;
};
const RING_LAMPS = 16;
const LAMP_AT = Array.from({ length: RING_LAMPS }, (_, k) => ({ x: Math.cos((k * TAU) / RING_LAMPS) * 22.25, y: Math.sin((k * TAU) / RING_LAMPS) * 22.25 }));
const LAMP_ON = [NEON.yel, NEON.mag];
const LAMP_OFF = ['#5a5226', '#5e1e44'];

let recordStill: Sprite | null = null;
const RECORD_R = 33;
const labels = new Map<number, Sprite>();
const LABEL_STILLS = 32;
let lastLabel: Sprite | null = null;
let budget = 0;
const labelOf = (turn: number): Sprite | null => {
  const k = Math.floor(((((turn % TAU) + TAU) % TAU) / TAU) * LABEL_STILLS) % LABEL_STILLS;
  let s = labels.get(k);
  if (!s && budget > 0) {
    budget--;
    const a = (k * TAU) / LABEL_STILLS;
    s = bake(22, 22, (c) => {
      blob(c, 11, 11, 10.5, 10.5, (nx, ny) => {
        const r = Math.hypot(nx, ny);
        if (r > 0.94) return INK;
        const side = nx * Math.cos(a) + ny * Math.sin(a);
        const along = -nx * Math.sin(a) + ny * Math.cos(a);
        if (Math.abs(side) < 0.1 && Math.abs(along) > 0.3) return '#12131c';
        if (r > 0.62 && r < 0.72 && side > 0) return CREAM;
        return side > 0 ? NEON.cyan : NEON.mag;
      });
      disc(c, 11, 11, 2.5, 2.5, INK);
      disc(c, 11, 11, 1.5, 1.5, CHROME.l);
    });
    labels.set(k, s);
  }
  if (s) lastLabel = s;
  return s ?? lastLabel;
};

const paintBumper = (c: Ctx, k: number, look: TableLook) => {
  const b = BUMPERS[k];
  if (!b) return;
  const hit = Math.max(0, Math.min(1, look.bump[k] ?? 0));
  // on the beat (the even half beats) every cone kicks a little; struck, it kicks right out
  const onBeat = look.half % 2 === 0 ? Math.max(0, 1 - look.through * 2.2) : 0;
  if (k === 3) {
    const r = RECORD_R;
    const still = (recordStill ??= bake(r * 2 + 6, r * 2 + 6, (g) => {
      const m = r + 3;
      disc(g, m, m, r + 2, r + 2, INK);
      disc(g, m, m, r + 1, r + 1, '#2a2e42');
      disc(g, m, m, r, r, '#0c0c13');
      for (const rr of [30.5, 27.5, 24.5, 21.5, 18.5, 15.5]) ringPx(g, m, m, rr, rr - H, '#20222f');
      // two sheens of the street's light, which do not turn with it
      blob(g, m, m, r - 1, r - 1, (nx, ny) => {
        const rad = Math.hypot(nx, ny);
        if (rad < 0.4) return null;
        const a = Math.atan2(ny, nx);
        const off = Math.min(Math.abs(a + 2.2), Math.abs(a - 0.94));
        return off < 0.16 && Math.floor(rad * 22) % 2 === 0 ? '#3a3e58' : off < 0.3 && Math.floor(rad * 22) % 2 === 0 ? '#22253a' : null;
      });
    }));
    put(c, still, b.x - r - 3, b.y - r - 3);
    // it turns: scratches in its grooves and its two-coloured label go round
    for (const [rad, off] of [[29, 0], [23, 2.1], [17.5, 4.2], [26, 3.3]]) {
      const a = look.turn + (off ?? 0);
      R(c, b.x + Math.cos(a) * (rad ?? 0) - 1, b.y + Math.sin(a) * (rad ?? 0) - 1, 2, 2, '#5a5f7c');
      R(c, b.x + Math.cos(a + 0.09) * (rad ?? 0) - H, b.y + Math.sin(a + 0.09) * (rad ?? 0) - H, 1, 1, '#34384e');
    }
    const label = labelOf(look.turn);
    if (label) put(c, label, b.x - 11, b.y - 11);
    if (hit > 0) {
      ringPx(c, b.x, b.y, 12.5, 11, '#ffffff');
      ringPx(c, b.x, b.y, r + 5 + (1 - hit) * 9, r + 3 + (1 - hit) * 9, '#ffffff');
    }
    return;
  }
  const push = hit > 0.5 ? 3 : hit > 0 ? 2 : onBeat > 0.45 ? 1 : 0;
  const s = speakerOf(push);
  put(c, s, b.x - SPEAKER_R - 2, b.y - SPEAKER_R - 2);
  // the ring of lights: every other lamp is lit, and the lit ones change places on every half beat; struck, all go white
  const step = ((look.half % 2) + 2) % 2;
  const flare = look.through < 0.3;
  for (let j = 0; j < RING_LAMPS; j++) {
    const at = LAMP_AT[j];
    if (!at) continue;
    const on = (j + step) % 2 === 0;
    const col = hit > 0 ? '#ffffff' : on ? (flare ? '#ffffff' : (LAMP_ON[j % 4 < 2 ? 0 : 1] ?? '#ffffff')) : (LAMP_OFF[j % 4 < 2 ? 0 : 1] ?? '#444444');
    R(c, b.x + at.x - 1, b.y + at.y - 1, 2, 2, col);
  }
  if (hit > 0) ringPx(c, b.x, b.y, SPEAKER_R + 4 + (1 - hit) * 9, SPEAKER_R + 2 + (1 - hit) * 9, '#ffffff');
};

/* ---------- the two skateboards, THE FLIPPERS ---------- */

const EDGE = [NEON.orange, NEON.mag];
const GRIP = '#2b2d3c';
const DIM = INSTRUMENT_COL.map((col) => mix(col, '#1d1e2b', 0.6));
/** half the side of a lit pad's plate: the sleeve's ring is 13 units out from its middle, and the plate shows 4 more on every side */
const LIT_PAD = 17;
/** how far (radians) a board is kicked up about its hinge on a flip */
const KICK = 0.42;
/**
 * One board, hinge to tip, turned by `turn` about its hinge. Seen from above: four wheels out at its sides, a deck
 * with a line of colour round it, grip tape, the pale rubber bat at its tip; and ITS PADS, each a panel in the colour
 * of the instrument it flips to, dull (`lit` is the pad the sleeve is on, drawn bright).
 */
const paintBoard = (c: Ctx, side: number, turn: number, reach: number, lit: number, ox = 0, oy = 0) => {
  const b = BOARDS[side];
  if (!b) return;
  const len = Math.hypot(b.tx - b.hx, b.ty - b.hy);
  const th = Math.atan2(b.ty - b.hy, b.tx - b.hx) + turn;
  const ux = Math.cos(th);
  const uy = Math.sin(th);
  const at = (a: number, w: number): [number, number] => [b.hx - ox + ux * a - uy * w, b.hy - oy + uy * a + ux * w];
  const quad = (a0: number, a1: number, w0: number, w1: number, col: string) => poly(c, [at(a0, w0), at(a1, w0), at(a1, w1), at(a0, w1)], col);
  const capsule = (a0: number, a1: number, w: number, col: string) => poly(c, [at(a0 + w * 0.6, -w), at(a1 - w * 0.6, -w), at(a1, -w * 0.4), at(a1, w * 0.4), at(a1 - w * 0.6, w), at(a0 + w * 0.6, w), at(a0, w * 0.4), at(a0, -w * 0.4)], col);
  const edge = EDGE[side] ?? NEON.mag;
  // the wheels, out past the deck on both sides
  for (const a of [13, len - 13]) {
    quad(a - 4.5, a + 4.5, -12.5, 12.5, INK);
    quad(a - 3.5, a + 3.5, -11.5, 11.5, edge);
    quad(a - 3.5, a + 3.5, -11.5, -10, CREAM_L);
    quad(a - 1.5, a + 1.5, -9, 9, CHROME.m);
  }
  // the rubber bat at the tip
  capsule(len - 2, len + 15, 6.5, INK);
  capsule(len - 1, len + 14, 5.5, CREAM);
  quad(len + 1, len + 11, -5.5, -3.5, CREAM_L);
  quad(len - 1, len + 2, -5.5, 5.5, NEON.mag);
  // the deck
  capsule(-13, len + 4, 9.5, INK);
  capsule(-12, len + 3, 8.5, edge);
  capsule(-10.5, len + 1.5, 7, GRIP);
  quad(-6, len - 3, -7, -6, '#3a3d52');
  const fifth = len / 5;
  (PADS[side] ?? []).forEach((inst, f) => {
    if (f < 1 || f > 4) return;
    const x = f * fifth;
    if (inst < 0) {
      // a rest: bare grip tape and the bolts of a truck
      for (const [da, dw] of [[-3, -2.5], [3, -2.5], [-3, 2.5], [3, 2.5]]) quad(x + (da ?? 0) - 0.75, x + (da ?? 0) + 0.75, (dw ?? 0) - 0.75, (dw ?? 0) + 0.75, CHROME.d);
      return;
    }
    const on = lit === f;
    quad(x - reach - 1, x + reach + 1, -7, 7, INK);
    if (on) {
      // THE PAD THE SLEEVE IS ON: a bright plate of its instrument's colour, framed in white, and LARGER THAN THE
      // SLEEVE AND ITS RING on every side (LIT_PAD), so the colour is read round the sleeve that lies on it
      const far = Math.max(reach + 3, LIT_PAD);
      const col = INSTRUMENT_COL[inst] ?? '#ffffff';
      quad(x - far - 1, x + far + 1, -LIT_PAD - 1, LIT_PAD + 1, INK);
      quad(x - far, x + far, -LIT_PAD, LIT_PAD, '#ffffff');
      quad(x - far + 1.5, x + far - 1.5, -LIT_PAD + 1.5, LIT_PAD - 1.5, col);
      quad(x - far + 1.5, x + far - 1.5, -LIT_PAD + 1.5, -LIT_PAD + 3.5, mix(col, '#ffffff', 0.55));
      quad(x - far + 1.5, x + far - 1.5, LIT_PAD - 3.5, LIT_PAD - 1.5, mix(col, INK, 0.3));
    } else {
      quad(x - reach, x + reach, -6, 6, DIM[inst] ?? '#444444');
      quad(x - reach, x + reach, -6, -4.5, mix(INSTRUMENT_COL[inst] ?? '#ffffff', '#1d1e2b', 0.25));
      quad(x - 0.5, x + 0.5, -2.5, 2.5, mix(INSTRUMENT_COL[inst] ?? '#ffffff', '#1d1e2b', 0.1));
    }
  });
  // the hinge
  const [px, py] = at(0, 0);
  disc(c, px, py, 4, 4, INK);
  disc(c, px, py, 3.5, 3.5, CHROME.m);
  disc(c, px - H, py - H, 2, 2, CHROME.h);
};
const BOARD_BOX = { w: 170, h: 100, pad: 26 };
const boards = new Map<string, Sprite>();
const boardCorner = (side: number): { x: number; y: number } => {
  const b = BOARDS[side] ?? { hx: 0, hy: 0, tx: 0, ty: 0 };
  return { x: Math.min(b.hx, b.tx) - BOARD_BOX.pad, y: Math.min(b.hy, b.ty) - BOARD_BOX.pad };
};
const boardAtRest = (side: number, reach: number): Sprite => {
  const key = `${side}:${Math.round(reach * 8)}`;
  let s = boards.get(key);
  if (!s) {
    const o = boardCorner(side);
    s = bake(BOARD_BOX.w, BOARD_BOX.h, (c) => paintBoard(c, side, 0, reach, -1, o.x, o.y));
    boards.set(key, s);
  }
  return s;
};
const paintBoards = (c: Ctx, look: TableLook) => {
  BOARDS.forEach((b, side) => {
    const lit = look.pad && look.pad.side === side ? look.pad.f : -1;
    if (look.flip <= 0 && lit < 0) {
      const o = boardCorner(side);
      put(c, boardAtRest(side, look.reach), o.x, o.y);
      return;
    }
    const turn = (side === 0 ? -KICK : KICK) * look.flip;
    if (look.flip > 0) {
      // the sweep of the kick: a fan of pale marks from where the tip lay to where it is
      const len = Math.hypot(b.tx - b.hx, b.ty - b.hy) + 10;
      const th = Math.atan2(b.ty - b.hy, b.tx - b.hx);
      for (let k = 0; k < 7; k++) {
        const a = th + turn * (k / 7);
        R(c, b.hx + Math.cos(a) * len - 1, b.hy + Math.sin(a) * len - 1, 2.5, 2.5, k % 2 ? '#ffffff' : CHROME.l);
        R(c, b.hx + Math.cos(a) * len * 0.7 - 1, b.hy + Math.sin(a) * len * 0.7 - 1, 1.5, 1.5, CHROME.m);
      }
    }
    paintBoard(c, side, turn, look.reach, lit);
  });
};

/* ---------- the light of the street: the sign, the lamps, the row of lamps at the foot ---------- */

const SIGN_COLS = [NEON.mag, NEON.cyan, NEON.yel];
const SIGN_PICS: Picture[] = ['note', 'record', 'bolt'];
const SIGN_DULL = SIGN_COLS.map((col) => mix(col, NIGHT, 0.68));
const BAR_COLS = [NEON.mag, NEON.orange, NEON.yel, NEON.green, NEON.cyan, NEON.violet, NEON.mag, NEON.orange];
const BAR_PAST = BAR_COLS.map((col) => mix(col, NIGHT, 0.3));
const BAR_DARK = BAR_COLS.map((col) => mix(col, NIGHT, 0.6));
const paintStreet = (c: Ctx, look: TableLook) => {
  // the neon sign: a pair of notes, a record, a bolt of lightning. One of them is lit on each half beat, all three on the beat itself
  const h3 = ((look.half % 3) + 3) % 3;
  const beat = look.half % 2 === 0 && look.through < 0.45;
  for (let k = 0; k < 3; k++) {
    const on = beat || k === h3;
    picture(c, SIGN_PICS[k] ?? 'note', SIGN.x + 2.5 + k * 15.5, SIGN.y + 4, 2, on ? (SIGN_COLS[k] ?? '#ffffff') : (SIGN_DULL[k] ?? '#333333'));
  }
  // the street lamps burn a shade brighter on the beat
  if (beat) for (const l of LAMPS) R(c, l.x - 4, l.y - 5, 8, 12, '#fff6d8');
  // THE BEAT BAR: one lamp a half beat, eight to a round (the large ones are the beats); the one under way is white
  const { x, y, pitch, lamps } = BEAT_BAR;
  const now = ((look.half % lamps) + lamps) % lamps;
  for (let k = 0; k < lamps; k++) {
    const r = k % 2 === 0 ? 4 : 3;
    const lx = x + k * pitch;
    disc(c, lx, y, r + 1, r + 1, k === now ? '#ffffff' : INK);
    disc(c, lx, y, r, r, k === now ? (look.through < 0.45 ? '#ffffff' : (BAR_COLS[k] ?? '#ffffff')) : k < now ? (BAR_PAST[k] ?? '#555555') : (BAR_DARK[k] ?? '#222222'));
    if (k === now) R(c, lx - 1.5, y - 1.5, 1.5, 1.5, '#ffffff');
  }
};

/** The whole table over the yard: the street's lights, the five instruments, the four bumpers, the two boards. */
export const paintTable = (c: Ctx, look: TableLook) => {
  budget = 2;
  paintStreet(c, look);
  look.inst.forEach((q, i) => paintInstrument(c, i, q, look));
  for (let k = 0; k < BUMPERS.length; k++) paintBumper(c, k, look);
  paintBoards(c, look);
};

/* ---------- the record sleeve ---------- */

const sleeves = new Map<string, Sprite>();
/** The record sleeve, its middle at (0, 0) of the context: cream card with a border of `col`, the record half out of it. */
export const paintSleeve = (c: Ctx, col: string) => {
  let s = sleeves.get(col);
  if (!s) {
    s = bake(24, 20, (g) => {
      disc(g, 15.5, 10, 7.5, 7.5, INK);
      disc(g, 15.5, 10, 7, 7, '#1a1a24');
      ringPx(g, 15.5, 10, 5, 4.5, '#3a3c52');
      R(g, 2, 2, 16, 16, INK);
      R(g, 3, 3, 14, 14, col);
      R(g, 4.5, 4.5, 11, 11, CREAM);
      R(g, 4.5, 4.5, 11, 1.5, CREAM_L);
      disc(g, 10, 10, 3.5, 3.5, '#1a1a24');
      disc(g, 10, 10, 1.5, 1.5, col);
    });
    sleeves.set(col, s);
  }
  c.drawImage(s.cv, -10, -10, s.w, s.h);
};

/* ---------- the scene ---------- */

let yard: Sprite | null = null;
/** The table at rest, every light on, the skater at the top of his swing: for stamps and cards. */
export const paintStill = (c: Ctx, t: number) => {
  scene.back(c, t);
  const inst: InstLook[] = INSTRUMENTS.map((q) => ({ x: q.x, y: q.y, gape: q.gape, state: 'open', since: 9, jolt: 0 }));
  const b = BOARDS[0] ?? { hx: 0, hy: 0, tx: 1, ty: 0 };
  paintTable(c, { inst, bump: [0, 0, 0, 0], turn: 0.6, flip: 0, pad: null, reach: (Math.hypot(b.tx - b.hx, b.ty - b.hy) / 5) * 0.43, half: 1, through: 0.6, t });
  const f = rideAt(1);
  paintRider(c, f.x, f.y, 'idle', { tilt: f.tilt, beat: 0.3, big: 1.5, t });
};
const waker = wakerOf(wake);
export const scene: Scene = {
  id: 'beat',
  // THE LIVING POSTCARD: what the day's shared letters add (./beatWake.ts); at level 0 the yard as it is
  back: (c, t, community) => {
    yard ??= bake(VW, VH, paintYard);
    waker.back(c, yard.cv, community, t);
    waker.live(c, community, t);
  },
  // (the five instruments answer to the mixer: the page hands them to paintTable with the rules' own numbers)
  hole: () => undefined,
  // (nothing stands in front of the flight here: the sleeve is over everything on the table)
  front: () => undefined,
  courier: (c, x, y, pose, t) => paintRider(c, x, y, pose, { tilt: 0, beat: (t * 1.3) % 1, big: 1, t }),
};
export { RIDE, rideAt };
