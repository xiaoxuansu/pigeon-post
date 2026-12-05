// Pigeon Post, the rescue game: the pigeon throws by itself, and ONE tap rescues the letter in
// the air with the physics of the place. A post tower of five pigeonholes fills up and shuts
// hole by hole. Every map has its own force of nature and its own behaviour at the tower:
//   Chang'an  a parachute in the wind; gusts come and go; hot air stands over the brazier; late on, shutters close in turn
//   Lagoon    a bubble in the tide, which turns; a grouper patrols the water and swallows mail; late on, a moray at the windows
//   Moon      a jet kick and no air; the hatches are docking rings that narrow after the third letter, magnetised in turn
//   Orbit     nothing falls; the courier drifts; the tap switches on the capsule's magnet and the
//             wheel's field swings it round with the turning ring of hatches while it draws it in
//   Atlantis  a lantern jellyfish carries the bottle out over the sea bed; the tap makes it let go, and the
//             bottle dives onto a file of five scallops swimming the other way: the drop must LEAD them
//   Steam     the whole scene is one machine that never stands still, and a running mailbox has its lid down; the
//             letter falls plumb down one column of it, IN FRONT of every shut box, untouched by the tap: the tap
//             SNAPS every lid open for one blink, and the letter goes into the box whose mouth it is crossing then
//   Beat      a yard seen from above: three speakers pass the record sleeve between themselves ON THE BEAT (every
//             slide takes a whole number of beats); the tap is the bass kick, and the speaker that last had the
//             sleeve fires it straight off in that speaker's OWN FIXED DIRECTION, into one of five instruments
// THREE KINDS OF TARGET: a rack of five holes in a tower (RACK, mouthOf), the Star Ring's turning ring of
// hatches (RING), and FREE TARGETS (Field): five mouths anywhere on the stage, each a function of (letter,
// step), each entered from a stated side. Atlantis is the first map on free targets, Steam City the second, Beat City the third; see
// "free targets" below for what a new map on them has to provide.
// Rules only; no browser here. Time is counted in whole steps everywhere: the page and the
// referee run the same steps, and slow motion is only a matter of how fast steps are shown.

export const STEP = 1 / 120;
export const VW = 360;
export const VH = 640;
export const GROUND = 520;

export type WorldId = 'earth' | 'sea' | 'moon' | 'orbit' | 'atlantis' | 'steam' | 'beat';
export type Launch = { vx: number; vy: number };
export type World = {
  id: WorldId;
  name: string;
  /** the age and country of the map, for the slip */
  age: string;
  tapWord: string;
  how: string;
  /** one line that names the place's own force, shown before the first throw */
  force: string;
  /** what the tap does to the speed at that instant */
  kick: { vx: number; vy: number };
  /** the ten throws of the level, easy first: where the map has a lesson (see LESSON) the third and fourth are the first and second again; the sixth is the roomy one (see BREATHER) */
  throws: Launch[];
  /** other throws the pigeon knows: used when the level's own throw could not fairly reach what is still open */
  spares: Launch[];
  /** steps between a letter ending and the next throw: before and after the tower first reopens */
  gap: [number, number];
};

export const WORLDS: Record<WorldId, World> = {
  earth: {
    id: 'earth', name: "CHANG'AN", age: 'TANG CHINA 750', tapWord: 'UMBRELLA!', how: 'TAP: OPEN THE UMBRELLA', force: 'GUSTS PUSH. HOT AIR LIFTS.',
    kick: { vx: 0, vy: 0 },
    throws: [{ vx: 100, vy: -380 }, { vx: 80, vy: -380 }, { vx: 80, vy: -450 }, { vx: 100, vy: -480 }, { vx: 100, vy: -490 }, { vx: 120, vy: -460 }, { vx: 100, vy: -395 }, { vx: 80, vy: -410 }, { vx: 120, vy: -395 }, { vx: 100, vy: -400 }],
    spares: [{ vx: 60, vy: -505 }, { vx: 60, vy: -435 }, { vx: 120, vy: -455 }, { vx: 70, vy: -485 }],
    gap: [58, 44],
  },
  sea: {
    id: 'sea', name: 'THE LAGOON', age: 'VENICE 1500', tapWord: 'BUBBLE!', how: 'TAP: BLOW THE BUBBLE', force: 'TIDE TURNS. MIND THE FISH.',
    kick: { vx: 0, vy: 0 },
    throws: [{ vx: 240, vy: -240 }, { vx: 240, vy: -200 }, { vx: 240, vy: -240 }, { vx: 240, vy: -200 }, { vx: 340, vy: -200 }, { vx: 340, vy: -280 }, { vx: 340, vy: -360 }, { vx: 290, vy: -200 }, { vx: 290, vy: -160 }, { vx: 315, vy: -160 }],
    spares: [{ vx: 340, vy: -360 }, { vx: 315, vy: -360 }, { vx: 290, vy: -360 }, { vx: 340, vy: -200 }, { vx: 240, vy: -320 }, { vx: 315, vy: -200 }, { vx: 230, vy: -380 }, { vx: 260, vy: -380 }],
    gap: [54, 40],
  },
  moon: {
    id: 'moon', name: 'THE MOON', age: 'TRANQUILLITY 2069', tapWord: 'JET!', how: 'TAP: FIRE THE JET', force: 'NO AIR. A LIT RING PULLS.',
    kick: { vx: 26, vy: -130 },
    throws: [{ vx: 80, vy: -120 }, { vx: 84, vy: -110 }, { vx: 64, vy: -185 }, { vx: 76, vy: -140 }, { vx: 70, vy: -125 }, { vx: 76, vy: -170 }, { vx: 72, vy: -140 }, { vx: 84, vy: -130 }, { vx: 76, vy: -110 }, { vx: 64, vy: -170 }],
    spares: [{ vx: 64, vy: -185 }, { vx: 82, vy: -160 }],
    gap: [52, 38],
  },
  orbit: {
    id: 'orbit', name: 'THE STAR RING', age: 'ORBIT 2150', tapWord: 'MAGNET!', how: 'TAP: MAGNET ON', force: 'TAP WITH A HATCH ON YOUR LINE',
    kick: { vx: 0, vy: 0 },
    throws: [{ vx: 100, vy: -57 }, { vx: 100, vy: -57 }, { vx: 99, vy: 59 }, { vx: 94, vy: 67 }, { vx: 99, vy: 59 }, { vx: 94, vy: 67 }, { vx: 94, vy: 67 }, { vx: 94, vy: 67 }, { vx: 94, vy: 67 }, { vx: 94, vy: 67 }],
    spares: [{ vx: 56, vy: -42 }, { vx: 69, vy: -49 }, { vx: 56, vy: 42 }, { vx: 69, vy: 49 }],
    gap: [50, 36],
  },
  atlantis: {
    id: 'atlantis', name: 'ATLANTIS', age: 'THE AGE OF MYTH', tapWord: 'DROP!', how: 'TAP: LET GO', force: 'THE SCALLOPS SWIM. DROP AHEAD.',
    kick: { vx: 0, vy: 0 },
    // the pigeon throws DOWN from the diving bell, which sinks a notch with every letter: the jellyfish catches the
    // bottle and levels out over the file (vy = JELLY.k x the drop from the bell to the depth it levels at: 384
    // for letters 1 to 4 and 6, then 386, 392, 398, 406, 412). So letters 3 and 4 fly the level path of letters
    // 1 and 2 again, from a bell two notches lower; and late on, when the file swims fast, the drop is shorter,
    // which keeps the lead inside one spacing of the file (see FILE_SWIM).
    throws: [{ vx: 280, vy: 756 }, { vx: 280, vy: 728 }, { vx: 280, vy: 700 }, { vx: 280, vy: 672 }, { vx: 280, vy: 651 }, { vx: 280, vy: 616 }, { vx: 280, vy: 616 }, { vx: 280, vy: 609 }, { vx: 280, vy: 609 }, { vx: 280, vy: 602 }],
    spares: [{ vx: 200, vy: 640 }, { vx: 380, vy: 640 }, { vx: 120, vy: 560 }],
    gap: [52, 38],
  },
  steam: {
    id: 'steam', name: 'STEAM CITY', age: 'AD 1850', tapWord: 'SNAP!', how: 'TAP: EVERY LID BLINKS OPEN', force: 'SNAP AS IT MEETS A MOUTH.',
    kick: { vx: 0, vy: 0 },
    // three flings from the train (see "Steam City" below): R goes up over the upper belt and comes down the right-hand
    // column (the upper belt's box, the arm's box at the right end of its swing, the lower belt's box); M drops onto the
    // piston; L into the pit. A fling loses its sideways speed, so `vx / AIR.k` is how far it carries. Letters 3 and 4
    // are 1 and 2 again (the lesson); 5 and 7 are the two letters that offer one box only.
    throws: [{ vx: 400, vy: -330 }, { vx: 400, vy: -330 }, { vx: 400, vy: -330 }, { vx: 400, vy: -330 }, { vx: 192, vy: -120 }, { vx: 400, vy: -330 }, { vx: -76, vy: -90 }, { vx: 400, vy: -330 }, { vx: 400, vy: -330 }, { vx: 400, vy: -330 }],
    // the same three again, and A down the arm's own column: for whatever hand the train gives (x 84 to 110)
    spares: [{ vx: 400, vy: -330 }, { vx: 310, vy: -120 }, { vx: 168, vy: -120 }, { vx: 144, vy: -120 }, { vx: -60, vy: -90 }, { vx: -80, vy: -90 }, { vx: 360, vy: -330 }, { vx: 270, vy: -120 }],
    gap: [52, 38],
  },
  beat: {
    id: 'beat', name: 'BEAT CITY', age: 'THE YARD 1989', tapWord: 'BLAST!', how: 'TAP: THE SPEAKER FIRES', force: 'EACH SPEAKER FIRES ITS OWN WAY.',
    kick: { vx: 0, vy: 0 },
    // A THROW HERE IS NOT A SPEED BUT A RALLY (see "Beat City" below, and `rally`): vx names the two speakers
    // (3 x the first + the second; top 0, left 1, right 2) and vy the count-in in half beats. As written: top-left,
    // top-right, the same two again (the lesson), top-right with the loose record rolling (the one new thing of
    // letter 5), top-left (the breather), then the rallies that start on a side speaker: right-top, left-top,
    // left-right, left-top. Right-left is a spare: the pigeon plays it when the snare is what is left.
    throws: [{ vx: 1, vy: 1 }, { vx: 2, vy: 1 }, { vx: 1, vy: 1 }, { vx: 2, vy: 1 }, { vx: 2, vy: 1 }, { vx: 1, vy: 1 }, { vx: 6, vy: 1 }, { vx: 3, vy: 1 }, { vx: 5, vy: 1 }, { vx: 3, vy: 1 }],
    // the six rallies: whatever is still open, one of them passes it
    spares: [{ vx: 1, vy: 1 }, { vx: 2, vy: 1 }, { vx: 7, vy: 1 }, { vx: 5, vy: 1 }, { vx: 6, vy: 1 }, { vx: 3, vy: 1 }],
    gap: [52, 38],
  },
};
/** the ladder of places, easiest first: the calendar goes round these (see worldOfDay in ./rescueRecord) */
export const ORDER: WorldId[] = ['earth', 'sea', 'moon', 'orbit'];
/** every map that can be played, easiest first. One that is here and not in ORDER has no day of its own yet: it is practice only. */
export const BUILT: WorldId[] = ['earth', 'sea', 'atlantis', 'steam', 'beat', 'moon', 'orbit'];

/* ---------- the post tower ---------- */

export const HOLES = 5;
export const RACK = { x: 296, top: 168, holes: HOLES, pitch: 46, gap: 6, w: 52 };
export const holeTop = (i: number): number => RACK.top + i * RACK.pitch + RACK.gap / 2;
export const holeMid = (i: number): number => holeTop(i) + (RACK.pitch - RACK.gap) / 2;
const OPENING = RACK.pitch - RACK.gap;
const rackBottom = RACK.top + RACK.holes * RACK.pitch;

/** The part of each opening that takes mail, as offsets from the opening's top: holes are unequal on purpose. */
const MOUTHS: Record<WorldId, [number, number][]> = {
  // a blind hangs over the top window; the others are a little narrower than the frame
  earth: [[13, OPENING], [3, OPENING - 1], [2, OPENING - 1], [2, OPENING], [3, OPENING]],
  // each arch takes mail a little inside its frame (a stone sill above and below): by eye the Lagoon now sits between Chang'an and the Moon
  sea: [[2, OPENING - 2], [2, OPENING - 2], [2, OPENING - 2], [2, OPENING - 2], [2, OPENING - 2]],
  // docking rings: wide at the start of the level; they close in two stages (see TIGHTEN), the two end ones a little narrower
  moon: [[5, 35], [5, 35], [5, 35], [5, 35], [7, 33]],
  // not used: the Star Ring's hatches ride a ring, and their opening is ringHalf(n)
  orbit: [[0, OPENING], [0, OPENING], [0, OPENING], [0, OPENING], [0, OPENING]],
  // not used: Atlantis has free targets (see FIELDS)
  atlantis: [[0, OPENING], [0, OPENING], [0, OPENING], [0, OPENING], [0, OPENING]],
  steam: [[0, OPENING], [0, OPENING], [0, OPENING], [0, OPENING], [0, OPENING]],
  beat: [[0, OPENING], [0, OPENING], [0, OPENING], [0, OPENING], [0, OPENING]],
};
/**
 * OWNER'S RULE: later letters may have narrower holes. The share of its full height a mouth still has on letter n:
 * three stages of a level (letters 1-3, 4-6, 7-10). Only the Moon's docking rings do it (the Star Ring's hatches
 * have their own iris, ringHalf); the page draws the rings exactly this wide, and says when they narrow.
 */
const TIGHTEN: Record<WorldId, [number, number, number]> = { earth: [1, 1, 1], sea: [1, 1, 1], moon: [1, 0.66, 0.66], orbit: [1, 1, 1], atlantis: [1, 1, 1], steam: [1, 1, 1], beat: [1, 1, 1] };
/** the letters flown under the gold line: the map's own lesson, the same every day */
export const TAUGHT = 2;
/**
 * THE LESSON: the first four letters of a level. Letters 1 and 2 are flown under the gold line (TAUGHT); letters 3
 * and 4 are the same two throws once more without it, so what was taught is used before anything new arrives.
 * On a map with a lesson no hazard acts before the fifth letter, and a day's seed leaves all four alone.
 * NOT EVERY MAP HAS ONE (measured 2026-12-04, tools/rescue-check.mjs). Where the two taught throws can only reach
 * two or three of the five mouths (Chang'an's reach windows 4 and 5, the Star Ring's three hatches), the same
 * throws a second time find those mouths shut and the pigeon has to throw a spare instead: there letters 3 and 4
 * stay the level's own. On the Moon the repeat works but breaks the ladder either way it is set (rings still
 * narrowing at letter 4: the first five letters come out tighter than the last five; rings wide through letter 4:
 * a practised thumb then finds the Moon as easy as the Lagoon), so the Moon keeps its own letters 3 and 4 too
 * until its throws are retuned for it.
 */
export const LESSON = 4;
const REPEATS: Record<WorldId, boolean> = { earth: false, sea: true, atlantis: true, steam: true, beat: true, moon: false, orbit: false };
/** how many letters at the start of this map's level are its lesson: fixed every day, and free of its hazards */
export const lessonOf = (id: WorldId): number => (REPEATS[id] ? LESSON : TAUGHT);
/** the stage of the level letter n is in. The sixth letter of the level is the breather (see slotOf): it finds everything wide open again. */
export const stageOf = (n: number): 0 | 1 | 2 => (n < 3 || n === 5 ? 0 : n < 5 ? 1 : 2);
/** top and bottom (in screen units) of the part of pigeonhole i that takes mail on letter n */
export const mouthOf = (id: WorldId, i: number, n = 0): [number, number] => {
  const m = MOUTHS[id][i] ?? [0, OPENING];
  const mid = holeTop(i) + (m[0] + m[1]) / 2;
  const half = ((m[1] - m[0]) / 2) * TIGHTEN[id][stageOf(n)];
  return [mid - half, mid + half];
};

/* ---------- each place's own force: all of it a function of the letter and its step ---------- */

const TAU = Math.PI * 2;

/** Chang'an: how much stronger than the steady wind the gust blows right now (0 = steady). The first letters fly in steady air. */
export const GUST_PERIOD = 264;
export const gustAt = (n: number, s: number): number => {
  if (n < 3) return 0;
  const p = (((s + n * 83) % GUST_PERIOD) + GUST_PERIOD) % GUST_PERIOD / GUST_PERIOD;
  const bump = p < 0.4 ? Math.sin((p / 0.4) * Math.PI) : 0;
  return (n < 6 ? 0.45 : 0.7) * bump * bump;
};
const WIND = 150;
/** Chang'an: the brazier's column of hot air; an open parachute rises in it */
export const BRAZIER = { x0: 206, x1: 268, top: 372, lift: 260 };
const inBrazier = (x: number, y: number): boolean => x >= BRAZIER.x0 && x <= BRAZIER.x1 && y >= BRAZIER.top;

/**
 * Chang'an: in the last letters a servant goes round the tower closing one shutter at a time, on the beat of
 * the street drum. Only windows that still take mail are visited, top to bottom; a shut one knocks mail back.
 * `at` is the window shut right now (-1 = none); `soon` the one the servant is at, about to shut.
 */
export const SHUTTER_FROM = 6;
export const SHUTTER_BEAT = 108;
/** the share of a beat the servant takes to swing the shutter to (the warning); it stays shut for the rest */
export const SHUTTER_WARN = 0.65;
export const shutterAt = (n: number, s: number, open: boolean[]): { at: number; soon: number } => {
  if (n < SHUTTER_FROM) return { at: -1, soon: -1 };
  let count = 0;
  for (let i = 0; i < HOLES; i++) if (open[i]) count++;
  if (!count) return { at: -1, soon: -1 };
  const beat = Math.floor(s / SHUTTER_BEAT);
  const within = (s % SHUTTER_BEAT) / SHUTTER_BEAT;
  let k = (beat + n) % count;
  let which = -1;
  for (let i = 0; i < HOLES && which < 0; i++) {
    if (!open[i]) continue;
    if (k === 0) which = i;
    k--;
  }
  // every letter starts with all shutters open: first the warning, then the short shut
  return within < SHUTTER_WARN ? { at: -1, soon: which } : { at: which, soon: which };
};

/** Lagoon: the current, as a share of its full strength toward the tower; below zero it runs back out. Early letters see a steady flood. */
export const TIDE_PERIOD = 312;
export const tideAt = (n: number, s: number): number => {
  if (n < LESSON) return 1;
  const p = (((s + n * 71) % TIDE_PERIOD) + TIDE_PERIOD) % TIDE_PERIOD / TIDE_PERIOD;
  const ebb = n < 6 ? -0.2 : -0.45;
  if (p < 0.56) return 1;
  if (p < 0.66) return 1 + ((p - 0.56) / 0.1) * (ebb - 1);
  if (p < 0.9) return ebb;
  return ebb + ((p - 0.9) / 0.1) * (1 - ebb);
};
/** Lagoon: which window the moray's head is out of right now (-1 = none); it knocks mail back. `soon` is the window it is moving to. */
const MORAY_BEAT = 108;
const MORAY_ROUND = [2, 0, 3, 1, 4];
export const morayAt = (n: number, s: number): { at: number; soon: number } => {
  if (n < 7) return { at: -1, soon: -1 };
  const q = s + n * 47;
  const beat = Math.floor(q / MORAY_BEAT);
  const within = (q % MORAY_BEAT) / MORAY_BEAT;
  const here = MORAY_ROUND[beat % MORAY_ROUND.length] ?? 0;
  const next = MORAY_ROUND[(beat + 1) % MORAY_ROUND.length] ?? 0;
  return within < 0.55 ? { at: here, soon: here } : { at: -1, soon: next };
};

/**
 * Lagoon: the grouper. From the fifth letter it patrols one line of open water, there and back, and swallows
 * whatever meets it: a sinking bottle or a rising bubble alike. Low windows are reached underneath it.
 */
export const FISH = { rx: 19, ry: 10, mid: 208, reach: 56 };
/** where on its round the grouper is when each letter is thrown (steps) */
export const FISH_PHASE = [0, 0, 0, 35, 524, 655, 29, 440, 176, 200];
export type Fish = { x: number; y: number; dir: 1 | -1 };
export const fishAt = (n: number, s: number): Fish | null => {
  if (n < LESSON) return null;
  const period = n < 6 ? 560 : n < 9 ? 470 : 400;
  const a = (TAU * (s + (FISH_PHASE[n] ?? 0))) / period;
  return { x: FISH.mid + FISH.reach * Math.sin(a), y: n < 6 ? 286 : 318, dir: Math.cos(a) >= 0 ? 1 : -1 };
};
const eaten = (f: Fish, x: number, y: number): boolean => {
  const dx = (x - f.x) / FISH.rx;
  const dy = (y - f.y) / FISH.ry;
  return dx * dx + dy * dy <= 1;
};

/** Moon: which docking ring's magnet is on right now: the open hatches take turns, top to bottom (-1 = none left). */
export const MAGNET = { reach: 56, pull: 430, after: 0.35 };
export const magnetAt = (n: number, s: number, open: boolean[]): number => {
  let count = 0;
  for (let i = 0; i < HOLES; i++) if (open[i]) count++;
  if (!count) return -1;
  const dwell = n < 4 ? 156 : n < 7 ? 126 : 102;
  let k = Math.floor((s + n * 53) / dwell) % count;
  for (let i = 0; i < HOLES; i++) {
    if (!open[i]) continue;
    if (k === 0) return i;
    k--;
  }
  return -1;
};

/**
 * Orbit: the hub and its ring of five hatches, which really turns. Once tapped, the capsule is swung round the hub
 * at `carry` of the ring's own turning rate while it is drawn in at `draw` units a second: so it lands on what
 * stood on its line to the hub when the magnet came on (one rule for all ten letters: tap when an open hatch
 * stands on your line to the wheel). `r` is the docking rail the hatches ride round. A capsule that lands on
 * the rail between hatches clings there for `grip` steps while the ring turns on under it; an open hatch that
 * sweeps under it in that time takes it (LUCKY: a hair's breadth, so it stays rare). A shut hatch stays shut.
 */
export const RING = { x: 236, y: 292, r: 58, draw: 100, carry: 1, grip: 2, rate: 1.85, gain: 0.05 };
/** the hatches are irises that close through the level: half the opening, in radians, for letter n */
export const RING_IRIS = [0.29, 0.24, 0.19];
export const ringHalf = (n: number): number => RING_IRIS[n < 3 ? 0 : n < 6 ? 1 : 2] ?? 0.19;
/** how fast the ring turns for letter n (radians a second): a little faster with every letter */
export const ringRate = (n: number): number => RING.rate + RING.gain * n;
/**
 * Where the ring stands when each letter is thrown (radians). Hatch 1 has always just left the courier's line to the
 * hub, by a margin that differs from letter to letter: so a tap at the instant of the throw never delivers, and the
 * same hatch comes round first every time, which is no use to a thumb that taps on a count instead of looking
 * (tools/rescue-check.mjs counts both).
 */
export const RING_PHASE = [3.563, 3.606, 3.752, 3.88, 3.571, 3.54, 3.897, 3.661, 3.713, 3.726];
export const ringAt = (n: number, s: number): number => (RING_PHASE[n] ?? 0) + ringRate(n) * s * STEP;
/** the angle of hatch i on the ring right now */
export const hatchAngle = (n: number, s: number, i: number): number => ringAt(n, s) + (i * TAU) / HOLES;
const turn = (a: number): number => {
  let d = a % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
};

/* ---------- free targets: five mouths anywhere on the stage ---------- */

/** the side a mouth is entered from: mail goes in only by crossing its lip, coming from that side */
export type Side = 'above' | 'below' | 'left' | 'right';
/**
 * One mouth at one instant. (x, y) is the middle of its lip; `shell` is its whole width along the lip and `gape`
 * the part of that which takes mail; `deep` is how far its body reaches behind the lip. `live` is false while it
 * is out of play (passing behind scenery): then nothing can touch it.
 */
export type Mouth = { x: number; y: number; side: Side; shell: number; gape: number; deep: number; live: boolean };
/**
 * A MAP ON FREE TARGETS. To add one: its WorldId, its entry in WORLDS (throws, spares, words), and a Field in
 * FIELDS. Nothing else in the rules asks which map it is: target i is pigeonhole i, so the open set, tally, the
 * referee (judge, replay), the fairness test (offerOf, isFair, throwFor) and the day's throw (dailyThrow) are the
 * ones every map uses. Everything in a Field is a pure function of (letter, whole step, the mail), with nothing
 * carried from one letter to the next: that is what lets the referee replay a letter from its tap step alone.
 */
export type Field = {
  /** where the courier's hand is for letter n */
  start: (n: number) => { x: number; y: number };
  /**
   * mouth i (0 to HOLES - 1: an identity, never a place on screen) at step s of letter n. The mail is handed in for
   * a map whose mouths answer to the tap (Steam City: the lids spring open for a blink from the step after the snap,
   * `m.t0`, and how long the blink is depends on how many boxes still take mail: `open`); without them the mouths are
   * as they stand for a letter not yet tapped.
   */
  mouth: (n: number, s: number, i: number, m?: Mail, open?: boolean[]) => Mouth;
  /** what the tap does to the mail, in place of the world's `kick` */
  tap: (m: Mail) => void;
  /** one step of the place's own physics: it changes the mail's speed and moves it (the step count is not its business) */
  move: (n: number, m: Mail) => void;
  /** true where a carrier holds the mail clear of every mouth until the tap: only tapped mail can touch one */
  held: boolean;
  /** PERFECT: across the lip within this many units of the middle of the mouth */
  perfect: number;
  /**
   * PERFECT judged the map's own way, in place of `perfect`, for mail that has just gone into a mouth (Steam City:
   * where a letter crosses a mouth does not depend on the tap there, only WHEN the lids were sprung does).
   */
  sharp?: (n: number, m: Mail, open: boolean[]) => boolean;
  /** how a letter that no mouth has stopped is lost, or null while it is still under way */
  lost: (n: number, m: Mail) => Miss | null;
  /**
   * true where a mouth that has had its letter is taken out of the way (Steam City: a full box is tipped back off its
   * mover) and nothing can touch it until all five reopen. Without it a full mouth turns away whatever touches it.
   */
  clears?: boolean;
  /**
   * The throws a day may draw for letter n, where a throw is not a speed that can be scaled (Beat City: a rally).
   * dailyThrow draws from these by the day's seed and keeps one only if it passes the same tests as a scaled throw.
   */
  days?: (n: number) => Launch[];
};
/** how mail meets a mouth: `in` through the gape, `rim` on the lip beside it, `side` into the body from beside it; `off` is how far from the middle */
export type Touch = { kind: 'in' | 'rim' | 'side'; off: number };
/** Mail went from (px, py) to (x, y) in one step: does it meet mouth q, and how? null = it does not touch it. */
export const touch = (q: Mouth, px: number, py: number, x: number, y: number): Touch | null => {
  // the mouth's own frame: `d` runs inward from the lip, `a` along it
  const nx = q.side === 'left' ? 1 : q.side === 'right' ? -1 : 0;
  const ny = q.side === 'above' ? 1 : q.side === 'below' ? -1 : 0;
  const d1 = (x - q.x) * nx + (y - q.y) * ny;
  const a1 = (x - q.x) * ny - (y - q.y) * nx;
  if (d1 < 0 || d1 > q.deep || Math.abs(a1) > q.shell / 2) return null;
  const d0 = (px - q.x) * nx + (py - q.y) * ny;
  if (d0 >= 0) return { kind: 'side', off: a1 };
  const a0 = (px - q.x) * ny - (py - q.y) * nx;
  const off = a0 + ((a1 - a0) * -d0) / Math.max(1e-9, d1 - d0);
  // a mouth that gapes nothing (a lid that is down) takes nothing
  return { kind: q.gape <= 0 || Math.abs(off) > q.gape / 2 ? 'rim' : 'in', off };
};

/* ---------- Atlantis: the diving bell, the lantern jellyfish, the file of scallops ---------- */

/** the courier's perch: a diving bell high at the left, which sinks a little with every letter */
export const BELL_PERCH = { x: 44, top: 168, sink: 8 };
/**
 * The lane the file swims, from x1 leftward to x0; it is as long as the file (five gaps), so as one scallop leaves
 * at the left another arrives at the right. `shell` is a scallop's whole width, `deep` the height of its body.
 */
export const FILE = { x0: 72, x1: 302, gap: 46, shell: 34, deep: 16 };
/** the depth of each scallop's lip, by identity: the file snakes over the bed at three depths (two high, two mid, one low) */
export const FILE_Y = [452, 472, 492, 472, 452];
/** how wide a scallop gapes for letter n */
export const FILE_GAPE = [32, 31, 32, 31, 30, 32, 28, 27, 25, 24];
/**
 * How fast the file swims for letter n (units a second, leftward): so the drop must lead it further and further
 * through the level, from about 12 units to about 30 (measured in tools/rescue-check.mjs, section 7). The lead
 * stays under one spacing less half a gape: a drop made with a scallop right under the bottle must never land in
 * the one behind it.
 */
export const FILE_SWIM = [16, 22, 16, 22, 36, 30, 52, 64, 74, 84];
/**
 * Where the file stands when letter n is thrown (units along the lane); no two letters alike. Chosen by search
 * (2026-12-04) under three rules. ON THE FOUR LETTERS OF THE LESSON nothing delivers before 0.42 s and the first
 * window then opens at once and is the level's roomiest (0.33 to 0.37 s): the gold of letters 1 and 2 never
 * comes on and goes out inside a player's reaction time. Letters 3 and 4 stand ONE scallop further round than
 * letters 1 and 2: the same level path and the same timing, met by the next scallop, so the lesson is used again
 * although the scallop it was learned on has been fed. And ACROSS THE LEVEL the same tap step on every letter of
 * a round delivers at most 4 of 10 (tools/rescue-check.mjs, section 7): the file cannot be counted off.
 */
export const FILE_PHASE = [168, 126, 122, 80, 208, 106, 8, 182, 30, 24];
/** the lantern jellyfish: it takes up the thrown bottle, levels out within about half a second and drifts toward the tower with it */
export const JELLY = { k: 3.5, drift: 46 };
/** let go, the bottle keeps `keep` of its speed and dives */
export const DIVE = { keep: 0.2, k: 5, sink: 380 };
/** the weed at the tower's foot: a bottle the jellyfish carries this far is lost in it */
export const WEED = 280;
/** scallop i at step s of letter n */
export const scallopAt = (n: number, s: number, i: number): Mouth => {
  const span = FILE.x1 - FILE.x0;
  const d = i * FILE.gap + (FILE_PHASE[n] ?? 0) - (FILE_SWIM[n] ?? 50) * s * STEP;
  const x = FILE.x0 + (((d % span) + span) % span);
  // in play only while its whole shell is on the lane (not while it turns behind the tower's foot or the old column)
  return { x, y: FILE_Y[i] ?? 472, side: 'above', shell: FILE.shell, gape: FILE_GAPE[n] ?? 26, deep: FILE.deep, live: x - FILE.shell / 2 >= FILE.x0 && x + FILE.shell / 2 <= FILE.x1 };
};
const ATLANTIS: Field = {
  start: (n) => ({ x: BELL_PERCH.x, y: BELL_PERCH.top + BELL_PERCH.sink * n }),
  mouth: scallopAt,
  tap: (m) => {
    m.vx *= DIVE.keep;
    m.vy *= DIVE.keep;
  },
  move: (_n, m) => {
    const k = m.tapped ? DIVE.k : JELLY.k;
    m.vx += k * ((m.tapped ? 0 : JELLY.drift) - m.vx) * STEP;
    m.vy += k * ((m.tapped ? DIVE.sink : 0) - m.vy) * STEP;
    m.x += m.vx * STEP;
    m.y += m.vy * STEP;
  },
  held: true,
  perfect: 1.2,
  lost: (_n, m) => (m.y >= GROUND ? 'ground' : m.x >= WEED || m.s > MAX_STEPS ? 'away' : null),
};

/* ---------- Steam City: the train, the falling letter, the machine that never stops, the shutter ---------- */

/** the courier's hand, on the train on the viaduct: the train stands at a different place for every letter */
export const TRAIN = { y: 112, x: [96, 104, 96, 104, 84, 88, 104, 100, 110, 92] };
/** paper in air: it is slowed at `k` a second and falls at `sink` in the end, so a fling ends as a plumb fall. The tap does not touch it. */
export const AIR = { k: 2, sink: 210 };
/** the cobbles: a letter no box has caught is lost on them */
export const COBBLES = 596;
/** a mailbox: `shell` wide, with a hopper on top; its body reaches `deep` below the lip */
export const BOX = { shell: 36, deep: 16 };
/** box 1 rides the upper belt (top right), lip at `y`, shuttling `reach` either side of `mid`; `period` is one cycle in seconds at the machine's own speed */
export const BELT_UP = { y: 84, mid: 294, reach: 32, period: 3.0 };
/** box 2 hangs on the gear arm: `len` long from the small gear at (px, py), swinging `swing` radians either side of `rest`; the box's lip is `lip` above the arm's end. It keeps to the open dark band (x 234 to 287). */
export const ARM = { px: 320, py: 220, len: 109, rest: 2.176, swing: 0.3, lip: 21, period: 3.4 };
/** box 3 rides the lower belt */
export const BELT_LOW = { y: 424, mid: 298, reach: 32, period: 2.9 };
/** box 4 stands on the piston at `x`: its lip is pumped between `top` (out) and `bottom` (down in the cylinder), and it takes mail only while the lip is above `clear` */
export const PISTON = { x: 180, top: 430, bottom: 490, clear: 450, period: 1.4 };
/** box 5 is in the pit under the viaduct's foot: a grate (`shell` wide) with one hole slides to and fro over it; the hole is the mouth */
export const GRATE = { y: 487, mid: 66, reach: 24, period: 2.2, shell: 80, deep: 8 };
/** how fast the machine runs for letter n (1 = the periods above) */
export const MACHINE_RUN = [1, 1.08, 1, 1.08, 1.25, 1.12, 1.4, 1.5, 1.6, 1.68];
/** how wide a hopper gapes for letter n */
export const BOX_GAPE = [30, 30, 30, 30, 29, 30, 28, 28, 27, 27];
/**
 * THE SHUTTER. The machine never stops. Untapped, every lid is down, and a box whose lid is down is no target: the
 * letter falls past it, in front of it. ONE TAP: from the next step the lid of every box that still takes mail is
 * sprung open for a BLINK, then drops. The letter goes in if it crosses an open hopper during the blink.
 * THE BLINK DEPENDS ON THE BOILER'S LOAD: springing four or five lids at once leaves each one only the QUICK blink
 * (`quick`, steps for letter n); with three or fewer boxes left to spring, each gets the SLOW one (`slow`). On the
 * four letters of the lesson and on the breather the two are the same. (Fairness sets the split at three: with three
 * boxes left there are sets no single fling passes two of, and one quick blink is under the 0.25 s every letter owes.)
 * THE QUICK BLINK IS WHAT HOLDS THE THUMB THAT FIRES AT THE FIRST CHANCE UNDER CHANG'AN'S (tools/rescue-check.mjs,
 * section 8, fails if it is beaten). The tables were swept on 2026-12-04 (scratchpad steam-shutter/sweep.txt): one step
 * more on letters 7 and 8 and that thumb passes Chang'an's; these leave it 0.28 of a letter under.
 */
export const SNAP = {
  few: 3,
  // PERFECT: the letter crosses the mouth at the top of the blink, within this many steps of its middle (the machine
  // never stops, so WHERE it crosses is the level's doing; WHEN the lids were sprung is the player's). Three steps
  // of the blink in all: two and the gold seal is all but out of a practised thumb's reach, four and it is common.
  sharp: 1,
  quick: [54, 52, 54, 52, 22, 48, 20, 20, 19, 19],
  slow: [54, 52, 54, 52, 40, 48, 34, 32, 31, 30],
};
/** how long the lids stay up for letter n when `taking` boxes still take mail, in steps */
export const blinkOf = (n: number, taking: number): number => (taking > SNAP.few ? SNAP.quick[n] : SNAP.slow[n]) ?? 30;
const takingOf = (open: boolean[]): number => open.reduce((a, b) => a + (b ? 1 : 0), 0);
/** true while the lids are up at step s of a letter snapped at step t0 (below zero: never), with `taking` boxes still taking mail */
export const lidsUp = (n: number, s: number, t0: number, taking: number): boolean => t0 >= 0 && s > t0 && s <= t0 + blinkOf(n, taking);
/**
 * Where each mover stands when letter n is thrown, as a share of its cycle (boxes 1 to 5). Chosen by search
 * (2026-12-04, scratchpad steamfix-judge-difference/tune2.ts) so that every set of open boxes is fair, nothing delivers in the first
 * tenth of a second, the first box a late letter passes with four or five open is a quick chance and a roomier one
 * comes lower down, and letters 3 and 4 are 1 and 2 again.
 */
export const MACHINE_PHASE: number[][] = [[0.5833, 0.1458, 0.0208, 0.125, 0.375], [0.2708, 0.1458, 0.4792, 0.7917, 0.8542], [0.5833, 0.1458, 0.0208, 0.125, 0.375], [0.2708, 0.1458, 0.4792, 0.7917, 0.8542], [0.3542, 0.875, 0.6042, 0.6875, 0.5208], [0.2917, 0.0625, 0.8542, 0.7917, 0.1875], [0.2708, 0.8958, 0.7083, 0.3542, 0.5833], [0.125, 0.7917, 0.5, 0.375, 0.8542], [0.3542, 0.8333, 0.4583, 0.0417, 0.2292], [0.3125, 0.7292, 1, 0.0417, 0.7917]];
const machineWave = (n: number, s: number, i: number, period: number): number => Math.sin(TAU * ((s * STEP * (MACHINE_RUN[n] ?? 1)) / period + (MACHINE_PHASE[n]?.[i] ?? 0)));
/**
 * Box i at step s of letter n, as it would stand WITH ITS LID OPEN. The piston's box gapes nothing while it is down
 * in its cylinder. `live` here says only that the box is there: STEAM.mouth takes it out of play while its lid is down.
 */
export const boxAt = (n: number, s: number, i: number): Mouth => {
  const gape = BOX_GAPE[n] ?? 28;
  if (i === 0) return { x: BELT_UP.mid + BELT_UP.reach * machineWave(n, s, 0, BELT_UP.period), y: BELT_UP.y, side: 'above', shell: BOX.shell, gape, deep: BOX.deep, live: true };
  if (i === 1) {
    const a = ARM.rest + ARM.swing * machineWave(n, s, 1, ARM.period);
    return { x: ARM.px + ARM.len * Math.cos(a), y: ARM.py + ARM.len * Math.sin(a) - ARM.lip, side: 'above', shell: BOX.shell, gape, deep: BOX.deep, live: true };
  }
  if (i === 2) return { x: BELT_LOW.mid + BELT_LOW.reach * machineWave(n, s, 2, BELT_LOW.period), y: BELT_LOW.y, side: 'above', shell: BOX.shell, gape, deep: BOX.deep, live: true };
  if (i === 3) {
    const y = (PISTON.top + PISTON.bottom) / 2 + ((PISTON.bottom - PISTON.top) / 2) * machineWave(n, s, 3, PISTON.period);
    return { x: PISTON.x, y, side: 'above', shell: BOX.shell, gape: y <= PISTON.clear ? gape : 0, deep: BOX.deep, live: true };
  }
  return { x: GRATE.mid + GRATE.reach * machineWave(n, s, 4, GRATE.period), y: GRATE.y, side: 'above', shell: GRATE.shell, gape, deep: GRATE.deep, live: true };
};
const STEAM: Field = {
  start: (n) => ({ x: TRAIN.x[n] ?? 96, y: TRAIN.y }),
  // A BOX WHOSE LID IS DOWN IS NOT IN PLAY: the letter falls past it. Only during the blink can anything meet a box.
  mouth: (n, s, i, m, open) => {
    const q = boxAt(n, s, i);
    const t0 = m ? m.t0 : -1;
    // (the slow blink is the longest: outside it no lid is up, however many boxes take mail)
    if (t0 < 0 || s <= t0 || s > t0 + blinkOf(n, 0)) q.live = false;
    else if (!lidsUp(n, s, t0, open ? takingOf(open) : HOLES)) q.live = false;
    return q;
  },
  // the snap is the machine's business: the letter is not touched (tap() has noted the step in m.t0)
  tap: () => undefined,
  move: (_n, m) => {
    m.vx += -AIR.k * m.vx * STEP;
    m.vy += AIR.k * (AIR.sink - m.vy) * STEP;
    m.x += m.vx * STEP;
    m.y += m.vy * STEP;
  },
  held: false,
  perfect: 0,
  sharp: (n, m, open) => Math.abs(m.s - m.t0 - Math.ceil(blinkOf(n, takingOf(open)) / 2)) <= SNAP.sharp,
  lost: (_n, m) => (m.y >= COBBLES ? 'ground' : m.s > MAX_STEPS ? 'away' : null),
  // A FULL BOX IS OUT OF THE COLUMN: its lid never springs, and nothing touches it
  clears: true,
};
/* ---------- Beat City: the half-pipe, the rally on the beat, the bass kick ---------- */

/** the yard is a table seen from above: nothing falls on it. A fired sleeve that leaves it is lost. */
export const TABLE = { x0: 6, x1: 354, y0: 100, y1: 624 };
/** the courier's hand: he rolls to and fro along the ledge of the half-pipe, a different place for every letter */
export const LEDGE = { x: 112, sway: 30, y: 214 };
/** a speaker: where it stands, and THE ONE WAY IT FIRES (a unit vector). That way never changes. */
export type Speaker = { x: number; y: number; fx: number; fy: number };
/** top (fires up and a little right), left (fires down and left), right (fires right and a little up) */
export const SPEAKERS: Speaker[] = [
  { x: 180, y: 334, fx: 5 / 13, fy: -12 / 13 },
  { x: 93, y: 389, fx: -0.6, fy: 0.8 },
  { x: 266, y: 389, fx: 0.8, fy: -0.6 },
];
/** the drain between the two boards at the foot of the table: where a sleeve nobody fired ends */
export const DRAIN = { x: 180, y: 606 };
/** how fast a fired sleeve flies (units a second), straight: it is in the air, over the speakers */
export const BLAST = 420;
/**
 * The five instruments, pigeonholes 1 to 5: the middle of each lip, the side it is entered from and its widest
 * mouth. The top speaker's line finds the boombox and the cymbal, the right speaker's the snare and the drum pad
 * (and, from low on the table, the cymbal), the left speaker's the kick drum.
 */
export const INSTRUMENTS: { name: string; x: number; y: number; side: Side; gape: number }[] = [
  { name: 'boombox', x: 213, y: 200, side: 'below', gape: 40 },
  { name: 'cymbal', x: 300, y: 216, side: 'below', gape: 46 },
  { name: 'snare', x: 300, y: 330, side: 'left', gape: 38 },
  { name: 'drum pad', x: 304, y: 424, side: 'left', gape: 46 },
  { name: 'kick drum', x: 75, y: 474, side: 'above', gape: 58 },
];
/** an instrument's shell is its mouth and `rim` more; its body reaches `deep` behind the lip */
export const INSTRUMENT = { rim: 10, deep: 14 };
/** THE TEMPO: whole steps in a beat for letter n (96 = 75 beats a minute, 72 = 100). Always even: the count-in is half a beat. */
export const BEAT_STEPS = [96, 96, 96, 96, 88, 92, 84, 80, 76, 72];
/** the share of its widest mouth each instrument takes mail on, for letter n */
export const BEAT_GAPE = [1, 1, 1, 1, 0.92, 1, 0.92, 1, 0.88, 0.86];
/** the beats a slide takes: between the top speaker and a side one, between the two side ones, from a speaker down to the drain */
export const SLIDE = { short: 1, long: 2, drain: 2 };
/**
 * THE HAZARD, from the fifth letter: a loose record rolls round the groove of the giant record the table stands on
 * and knocks away a FIRED sleeve that meets it (a sleeve still on the table slides under it). `rev` is the steps one
 * round takes for letter n (0 = it lies still, out of play: the lesson and the breather), `phase` where it is at the throw.
 * Chosen by search (2026-12-04, scratchpad beat-build/climb.py and sweep.py, scored by the check's own thumbs) so that
 * every set of open instruments keeps at least 0.28 s of delivering taps, and so that the record crosses the line of
 * the FIRST chance of a letter: firing at the first moment an instrument comes into line is what it punishes, and a
 * thumb that does only that delivers no more than it does in Chang'an (tools/rescue-check.mjs, section 9).
 */
export const LOOSE = { x: 180, y: 404, orbit: 108, r: 11, rev: [0, 0, 0, 0, 420, 0, 420, 380, 420, 400], phase: [0, 0, 0, 0, 4.053, 0, 4.341, 0.626, 0.995, 1.57] };
export const looseAt = (n: number, s: number): { x: number; y: number } | null => {
  const rev = LOOSE.rev[n] ?? 0;
  if (!rev) return null;
  const a = (LOOSE.phase[n] ?? 0) + (TAU * s) / rev;
  return { x: LOOSE.x + LOOSE.orbit * Math.cos(a), y: LOOSE.y + LOOSE.orbit * Math.sin(a) };
};
/** instrument i for letter n: they stand still; only their mouths narrow through the level */
export const instrumentAt = (n: number, i: number): Mouth => {
  const t = INSTRUMENTS[i] ?? { x: 0, y: 0, side: 'above', gape: 0 };
  const gape = t.gape * (BEAT_GAPE[n] ?? 0.78);
  // (`live` is written first on purpose. These mouths have fractional widths where the scallops' and the mailboxes' are
  // whole numbers; written in the same order as theirs they would share one hidden layout with them, and the engine
  // would re-specialise the other two maps' flights for it: measured 2026-12-04, Steam City's ran four times slower.)
  return { live: true, x: t.x, y: t.y, side: t.side, shell: gape + INSTRUMENT.rim, gape, deep: INSTRUMENT.deep };
};
/**
 * A THROW IN BEAT CITY IS A RALLY, written in a Launch's two numbers: the pigeon slides the sleeve onto speaker
 * `first`, which passes it to speaker `second`, which sends it down the drain. `count` is the count-in: how many
 * half beats the first slide takes (1 as the level is written; a day may make it 2).
 */
export const rally = (first: number, second: number, count = 1): Launch => ({ vx: first * 3 + second, vy: count });
/** one slide of a rally: from a to b, beginning at step `s0` and `len` steps long; `has` is the speaker that last had the sleeve (-1 = none yet) */
export type Slide = { ax: number; ay: number; bx: number; by: number; s0: number; len: number; has: number };
const slides = new Map<number, Slide[]>();
/**
 * The three slides of rally l for letter n: every one of them a whole number of half beats, so every bump is on the
 * beat. (Worked out once for each letter and rally and remembered: every step of every flight asks.)
 */
export const slidesOf = (n: number, l: Launch): Slide[] => {
  const whole = Number.isInteger(n) && Number.isInteger(l.vx) && Number.isInteger(l.vy) && n >= 0 && l.vx >= 0 && l.vx < 16 && l.vy >= 0 && l.vy < 8;
  const key = (n * 16 + l.vx) * 8 + l.vy;
  const had = whole ? slides.get(key) : undefined;
  if (had) return had;
  const beat = BEAT_STEPS[n] ?? 72;
  const first = Math.max(0, Math.min(2, Math.floor(l.vx / 3)));
  const second = Math.max(0, Math.min(2, Math.round(l.vx) % 3));
  const a = SPEAKERS[first] ?? { x: 0, y: 0 };
  const b = SPEAKERS[second] ?? { x: 0, y: 0 };
  const hx = LEDGE.x + LEDGE.sway * Math.sin(n * 1.9);
  const t0 = (Math.max(1, Math.round(l.vy)) * beat) / 2;
  const mid = (first === 0 || second === 0 ? SLIDE.short : SLIDE.long) * beat;
  const out = [
    { ax: hx, ay: LEDGE.y, bx: a.x, by: a.y, s0: 0, len: t0, has: -1 },
    { ax: a.x, ay: a.y, bx: b.x, by: b.y, s0: t0, len: mid, has: first },
    { ax: b.x, ay: b.y, bx: DRAIN.x, by: DRAIN.y, s0: t0 + mid, len: SLIDE.drain * beat, has: second },
  ];
  if (whole) slides.set(key, out);
  return out;
};
/** the step at which each bump of rally l falls (the two speakers), and the step it reaches the drain */
export const bumpsOf = (n: number, l: Launch): [number, number, number] => {
  const g = slidesOf(n, l);
  return [g[1]?.s0 ?? 0, g[2]?.s0 ?? 0, (g[2]?.s0 ?? 0) + (g[2]?.len ?? 0)];
};
/** the slide the sleeve is on at step s (the last one still, once it has reached the drain) */
const slideAt = (g: Slide[], s: number): Slide | undefined => {
  for (const q of g) if (s < q.s0 + q.len) return q;
  return g[g.length - 1];
};
/** where the sleeve of rally l is at step s while nobody has fired it, and the speaker that last had it (-1 = none yet) */
export const rallyAt = (n: number, l: Launch, s: number): { x: number; y: number; has: number } => {
  const q = slideAt(slidesOf(n, l), s);
  if (!q) return { x: DRAIN.x, y: DRAIN.y, has: -1 };
  if (s >= q.s0 + q.len) return { x: DRAIN.x, y: DRAIN.y, has: q.has };
  const f = Math.max(0, s - q.s0) / q.len;
  return { x: q.ax + (q.bx - q.ax) * f, y: q.ay + (q.by - q.ay) * f, has: q.has };
};
/** the speaker that fired this sleeve, or -1 while nobody has (not tapped, or tapped before any speaker had it: that tap is spent) */
export const firedBy = (n: number, m: Mail): number => (m.tapped ? (slideAt(slidesOf(n, m), m.t0)?.has ?? -1) : -1);
const RALLIES: Launch[] = [rally(0, 1), rally(0, 2), rally(2, 1), rally(1, 2), rally(2, 0), rally(1, 0)];
/** what a day may draw: any of the six rallies, with the count-in as written or a whole beat. THE TEMPO IS NEVER A DAY'S TO CHANGE. */
const BEAT_DAYS: Launch[] = [...RALLIES, ...RALLIES.map((l) => ({ vx: l.vx, vy: 2 }))];
/** one step of a sleeve: fired, it flies straight in its speaker's own direction from where it was; on the table it is a closed form of the step, nothing summed up */
const sleeveMove = (n: number, m: Mail): void => {
  const sp = SPEAKERS[firedBy(n, m)];
  if (sp) {
    m.x += sp.fx * BLAST * STEP;
    m.y += sp.fy * BLAST * STEP;
    return;
  }
  const s = m.s + 1;
  const q = slideAt(slidesOf(n, m), s);
  if (!q || s >= q.s0 + q.len) {
    m.x = DRAIN.x;
    m.y = DRAIN.y;
    return;
  }
  const f = Math.max(0, s - q.s0) / q.len;
  m.x = q.ax + (q.bx - q.ax) * f;
  m.y = q.ay + (q.by - q.ay) * f;
};
/** how a sleeve no instrument has stopped is lost: down the drain if nobody fired it; fired, to the loose record or off the table */
const sleeveLost = (n: number, m: Mail): Miss | null => {
  if (firedBy(n, m) < 0) {
    const last = slidesOf(n, m)[2];
    return !last || m.s >= last.s0 + last.len ? 'ground' : null;
  }
  const h = looseAt(n, m.s);
  if (h && (m.x - h.x) ** 2 + (m.y - h.y) ** 2 <= LOOSE.r * LOOSE.r) return 'eaten';
  return m.x < TABLE.x0 || m.x > TABLE.x1 || m.y < TABLE.y0 || m.y > TABLE.y1 ? 'over' : null;
};
const BEAT: Field = {
  start: (n) => ({ x: LEDGE.x + LEDGE.sway * Math.sin(n * 1.9), y: LEDGE.y }),
  mouth: (n, _s, i) => instrumentAt(n, i),
  // the kick is the speaker's business (tap() has noted the step in m.t0; the mail's vx and vy stay the rally's two numbers)
  tap: () => undefined,
  move: sleeveMove,
  // only a tapped sleeve can meet an instrument; one on the table slides clear of them all
  held: true,
  perfect: 1.6,
  lost: sleeveLost,
  days: () => BEAT_DAYS,
};
/** the maps on free targets */
export const FIELDS: Partial<Record<WorldId, Field>> = { atlantis: ATLANTIS, steam: STEAM, beat: BEAT };

/* ---------- one letter ---------- */

/**
 * `s` is whole steps since the throw. `knock` is the pigeonhole (or shelf) it last hit; `mag` the ring now pulling it;
 * `grip` the steps it has clung to the Star Ring's rail (0 = it is not on the rail); `t0` the step it was tapped at
 * (-1 = not yet): what a place needs whose tap acts on the place and not on the mail.
 */
export type Mail = { x: number; y: number; vx: number; vy: number; tapped: boolean; s: number; bounces: number; knock: number; mag: number; grip: number; t0: number };
/** `hull`: on the Star Ring's rail between hatches (and no open hatch came by in time), or on the shell of a free target beside its mouth */
export type Miss = 'ground' | 'over' | 'away' | 'shut' | 'eaten' | 'hull';
export type End = { kind: 'in'; hole: number; perfect: boolean; lucky: boolean } | { kind: 'miss'; where: Miss };
export const START = { x: 62, y: 452 };
/** where the courier's hand is for letter n: fixed on his perch, except in orbit, where he floats */
export const startOf = (id: WorldId, n: number): { x: number; y: number } =>
  FIELDS[id]?.start(n) ?? (id === 'orbit' ? { x: 46 + 12 * Math.sin(n * 2.1), y: 292 + 26 * Math.sin(n * 1.7 + 0.5) } : START);

export const mailOf = (id: WorldId, n: number, l: Launch): Mail => {
  const p = startOf(id, n);
  return { x: p.x, y: p.y, vx: l.vx, vy: l.vy, tapped: false, s: 0, bounces: 0, knock: -1, mag: -1, grip: 0, t0: -1 };
};
export const tap = (w: World, m: Mail): void => {
  if (m.tapped) return;
  m.tapped = true;
  m.t0 = m.s;
  const f = FIELDS[w.id];
  if (f) {
    f.tap(m);
    return;
  }
  m.vx += w.kick.vx;
  m.vy += w.kick.vy;
};

export const LETTERS = 10;
/** the level's roomy letter, its sixth (counted from 0): the breather, never its hardest. WHEN it is thrown is slotOf's business. */
export const BREATHER = 5;
/**
 * A LEVEL is ten letters written down (throws, hazards, mouths: all functions of the letter's number in the level);
 * a ROUND flies ten letters, and which letter of the level each one is depends on the tower. THE BREATHER FOLLOWS
 * THE REOPENING: the letter thrown right after a full tower reopens (`fresh`) is the level's roomy one, whichever
 * letter of the round it is. Every other letter of the round is the level's letter with the same number: so the
 * sixth is roomy too, as written (a round whose first five all go in is the level exactly as written, and a round
 * that never fills the tower still gets its one easy letter in the middle), and a round that fills the tower later
 * gets the roomy letter a second time, in place of the one written for that place. Everywhere in the rules `n` is
 * the letter of the LEVEL; only the loops that fly a whole round (judge, replay, the page) know the difference,
 * and they all ask this function.
 */
export const slotOf = (n: number, fresh: boolean): number => (fresh ? BREATHER : n);
const MAX_STEPS = 780;
/**
 * PERFECT is rare: dead centre of the mouth, within this share of its half-height, and never off a knock.
 * LUCKY is rarer: a letter that has been knocked back once is tumbling, and goes in only if it comes back to the
 * very middle of an open mouth (within `second` of its half-height); anything else is its second knock.
 */
export const PERFECT_SHARE: Record<WorldId, number> = { earth: 0.14, sea: 0.12, moon: 0.1, orbit: 0, atlantis: 0, steam: 0, beat: 0 };
export const SECOND_SHARE: Record<WorldId, number> = { earth: 0.6, sea: 0.35, moon: 0.5, orbit: 0, atlantis: 0, steam: 0, beat: 0 };

/** a shut door, a shelf edge, the moray: the mail is knocked back once; a second knock and it drops */
const knockBack = (m: Mail, hole: number): End | null => {
  m.bounces++;
  m.knock = hole;
  if (m.bounces >= 2) return { kind: 'miss', where: 'shut' };
  m.x = RACK.x - 1;
  m.vx = -Math.max(70, Math.abs(m.vx) * 0.5);
  m.vy *= 0.55;
  return null;
};

/** the hatch nearest to angle `a` on the ring at step `s` of letter n, and how far off its centre (radians) */
export const hatchNear = (n: number, s: number, a: number): { hole: number; off: number } => {
  let hole = 0;
  let off = 9;
  for (let i = 0; i < HOLES; i++) {
    const o = Math.abs(turn(a - hatchAngle(n, s, i)));
    if (o < off) {
      off = o;
      hole = i;
    }
  }
  return { hole, off };
};
const PERFECT_ARC = 0.03;

const stepOrbit = (n: number, m: Mail, open: boolean[]): End | null => {
  const dx0 = m.x - RING.x;
  const dy0 = m.y - RING.y;
  const d0 = Math.hypot(dx0, dy0);
  const half = ringHalf(n);
  if (m.grip > 0) {
    // on the rail: it stays where it landed, and the ring turns on under it
    m.s++;
    const at = hatchNear(n, m.s, Math.atan2(dy0, dx0));
    if (at.off <= half) {
      m.knock = at.hole;
      // the first hatch to come by settles it: an open one scoops the capsule up, a shut one does not
      if (open[at.hole]) return { kind: 'in', hole: at.hole, perfect: false, lucky: true };
      return { kind: 'miss', where: 'shut' };
    }
    if (++m.grip > RING.grip) return { kind: 'miss', where: 'hull' };
    return null;
  }
  if (m.tapped && d0 > RING.r) {
    // the magnet is on: swung round the hub with the ring, and drawn in steadily
    const a = Math.atan2(dy0, dx0) + RING.carry * ringRate(n) * STEP;
    const d = Math.max(RING.r, d0 - RING.draw * STEP);
    const x = RING.x + Math.cos(a) * d;
    const y = RING.y + Math.sin(a) * d;
    m.vx = (x - m.x) / STEP;
    m.vy = (y - m.y) / STEP;
    m.x = x;
    m.y = y;
  } else {
    m.x += m.vx * STEP;
    m.y += m.vy * STEP;
  }
  m.s++;
  const dx = m.x - RING.x;
  const dy = m.y - RING.y;
  const d = Math.hypot(dx, dy);
  if (d0 > RING.r && d <= RING.r) {
    const at = hatchNear(n, m.s, Math.atan2(dy, dx));
    m.knock = at.hole;
    if (at.off <= half) {
      if (open[at.hole]) return { kind: 'in', hole: at.hole, perfect: at.off < PERFECT_ARC, lucky: false };
      // a shut hatch stays shut: out here nothing gives that one back
      m.bounces++;
      return { kind: 'miss', where: 'shut' };
    }
    if (RING.grip <= 0) return { kind: 'miss', where: 'hull' };
    // between hatches: it clings to the rail for a moment
    m.x = RING.x + (dx / d) * RING.r;
    m.y = RING.y + (dy / d) * RING.r;
    m.vx = 0;
    m.vy = 0;
    m.grip = 1;
    return null;
  }
  if (m.x > VW + 30 || m.x < -30 || m.y < -30 || m.y > VH + 30) return { kind: 'miss', where: 'over' };
  if (m.s > MAX_STEPS) return { kind: 'miss', where: 'away' };
  return null;
};

/** One step on a map of free targets: the place moves the mail, then any live mouth it has met settles it. */
const stepFree = (f: Field, n: number, m: Mail, open: boolean[]): End | null => {
  const px = m.x;
  const py = m.y;
  f.move(n, m);
  m.s++;
  if (m.tapped || !f.held) {
    for (let i = 0; i < HOLES; i++) {
      if (f.clears && !open[i]) continue;
      const q = f.mouth(n, m.s, i, m, open);
      if (!q.live) continue;
      const t = touch(q, px, py, m.x, m.y);
      if (!t) continue;
      m.knock = i;
      // one that has had its letter is shut: whatever touches it is turned away
      if (!open[i]) return { kind: 'miss', where: 'shut' };
      if (t.kind !== 'in') return { kind: 'miss', where: 'hull' };
      return { kind: 'in', hole: i, perfect: f.sharp ? f.sharp(n, m, open) : Math.abs(t.off) < f.perfect, lucky: false };
    }
  }
  const lost = f.lost(n, m);
  return lost ? { kind: 'miss', where: lost } : null;
};

/** One fixed step of letter n. `open[i]` says which pigeonholes still take mail. Returns how it ended, if it did. */
export const step = (w: World, n: number, m: Mail, open: boolean[]): End | null => {
  if (w.id === 'orbit') return stepOrbit(n, m, open);
  const free = FIELDS[w.id];
  if (free) return stepFree(free, n, m, open);
  let k = 0;
  let ux = 0;
  let uy = 0;
  let g = 0;
  if (w.id === 'earth') {
    if (m.tapped) {
      k = 5;
      ux = WIND * (1 + gustAt(n, m.s));
      uy = inBrazier(m.x, m.y) ? -BRAZIER.lift : 60;
    } else g = 420;
  } else if (w.id === 'sea') {
    if (m.tapped) {
      k = 1.8;
      ux = 85 * tideAt(n, m.s);
      uy = -175;
    } else {
      k = 1.5;
      uy = 130;
    }
  } else g = 110;
  m.vx += k * (ux - m.vx) * STEP;
  m.vy += (g + k * (uy - m.vy)) * STEP;
  m.mag = -1;
  if (w.id === 'moon') {
    const p = magnetAt(n, m.s, open);
    if (p >= 0) {
      const dx = RACK.x + 4 - m.x;
      const dy = holeMid(p) - m.y;
      const d = Math.hypot(dx, dy);
      if (d < MAGNET.reach && d > 0.5) {
        // a capsule that has been knocked has a bent catch plate: the ring holds it far less
        const a = (MAGNET.pull * (1 - d / MAGNET.reach) + 120) * (m.bounces > 0 ? MAGNET.after : 1);
        m.vx += (a * dx * STEP) / d;
        m.vy += (a * dy * STEP) / d;
        m.mag = p;
      }
    }
  }
  const px = m.x;
  m.x += m.vx * STEP;
  m.y += m.vy * STEP;
  m.s++;
  if (w.id === 'sea') {
    const f = fishAt(n, m.s);
    if (f && eaten(f, m.x, m.y)) return { kind: 'miss', where: 'eaten' };
  }
  if (px < RACK.x && m.x >= RACK.x) {
    if (m.y >= RACK.top && m.y <= rackBottom) {
      const i = Math.min(HOLES - 1, Math.floor((m.y - RACK.top) / RACK.pitch));
      const [lo, hi] = mouthOf(w.id, i, n);
      const guarded = (w.id === 'sea' && morayAt(n, m.s).at === i) || (w.id === 'earth' && shutterAt(n, m.s, open).at === i);
      if (m.y >= lo && m.y <= hi && open[i] && !guarded) {
        const off = Math.abs(m.y - (lo + hi) / 2) / ((hi - lo) / 2);
        if (m.bounces === 0) return { kind: 'in', hole: i, perfect: off < PERFECT_SHARE[w.id], lucky: false };
        if (off <= SECOND_SHARE[w.id]) return { kind: 'in', hole: i, perfect: false, lucky: true };
      }
      const e = knockBack(m, i);
      if (e) return e;
    } else if (m.y > rackBottom) {
      // under the tower stands its stone foot: nothing slips past below
      const e = knockBack(m, HOLES);
      if (e) return e;
    }
  }
  if (m.y >= GROUND) return { kind: 'miss', where: 'ground' };
  if (m.x > VW + 30 || m.y < (w.id === 'sea' ? 64 : -200)) return { kind: 'miss', where: 'over' };
  if (m.x < -30 || m.s > MAX_STEPS) return { kind: 'miss', where: 'away' };
  return null;
};

/** Flies letter n, thrown as `l`, with the tap at a whole step (or a negative number for none). */
export const flight = (w: World, n: number, l: Launch, tapStep: number, open: boolean[]): { end: End; steps: number } => {
  const m = mailOf(w.id, n, l);
  for (;;) {
    if (!m.tapped && tapStep >= 0 && m.s >= tapStep) tap(w, m);
    const e = step(w, n, m, open);
    if (e) return { end: e, steps: m.s };
  }
};

/* ---------- fairness: what a throw offers ---------- */

/** a tap in the first 0.30 s after the throw is not asked of anybody */
export const REACT = 36;
/** every letter must offer at least this many delivering tap steps after REACT (0.25 s) */
export const FAIR = 30;
/** `fair` counts the delivering tap steps from REACT on; `run` is the longest unbroken stretch of them */
export type Offer = { untapped: End; steps: number; first: number; last: number; fair: number; run: number; perHole: number[] };
/** and at least this many of them in one unbroken stretch (0.15 s) */
export const FAIR_RUN = 18;

const maskOf = (open: boolean[]): number => open.reduce((a, b, i) => a + (b ? 1 << i : 0), 0);
/** every ending there is, once: the tables below hold a great many, and equal ones are one object */
const endings = new Map<string, End>();
const oneEnd = (e: End): End => {
  const key = e.kind === 'in' ? `i${e.hole}${e.perfect ? 'p' : ''}${e.lucky ? 'l' : ''}` : e.where;
  const had = endings.get(key);
  if (had) return had;
  endings.set(key, e);
  return e;
};
export type Ends = { untapped: End; steps: number; ends: End[] };
const flown = new Map<string, Ends>();
/**
 * One throw flown with every tap step at once: `ends[t]` is how it ends with the tap at step t (t below `steps`, the
 * length of the untapped flight; a later tap never happens). The untapped letter is flown ONCE, and at each step a copy
 * of it is tapped and flown on: a step depends on nothing but (letter, mail, open), so this is flight() for every t
 * without flying the same beginning again each time. Remembered by (map, letter, throw, open set): the fairness test,
 * the day's throw and the check all ask for the same throws again and again, and the answer can only be the same.
 * Nobody may change what it returns.
 */
export const endsOf = (w: World, n: number, l: Launch, open: boolean[]): Ends => {
  const key = `${w.id}/${n}/${l.vx}/${l.vy}/${maskOf(open)}`;
  const had = flown.get(key);
  if (had) return had;
  const u = mailOf(w.id, n, l);
  const ends: End[] = [];
  for (;;) {
    const m = { ...u };
    tap(w, m);
    let e = step(w, n, m, open);
    while (!e) e = step(w, n, m, open);
    ends.push(oneEnd(e));
    const none = step(w, n, u, open);
    if (!none) continue;
    const out = { untapped: oneEnd(none), steps: u.s, ends };
    flown.set(key, out);
    return out;
  }
};
const offers = new Map<string, Offer>();
/**
 * Every tap step of one throw: how many deliver (from REACT on), the first and last that do, and how many reach each hole.
 * Remembered by (map, letter, throw, open set): it is asked again and again for the same throw (the level's own under
 * every day's seed, each spare), and it can only ever be the same answer.
 */
export const offerOf = (w: World, n: number, l: Launch, open: boolean[]): Offer => {
  const key = `${w.id}/${n}/${l.vx}/${l.vy}/${maskOf(open)}`;
  const had = offers.get(key);
  if (had) return had;
  const all = endsOf(w, n, l, open);
  const o: Offer = { untapped: all.untapped, steps: all.steps, first: -1, last: -1, fair: 0, run: 0, perHole: Array.from({ length: HOLES }, () => 0) };
  let run = 0;
  for (let t = 0; t < all.steps; t++) {
    const e = all.ends[t];
    if (!e || e.kind !== 'in') {
      run = 0;
      continue;
    }
    if (t >= REACT) o.run = Math.max(o.run, ++run);
    if (o.first < 0) o.first = t;
    o.last = t;
    if (t >= REACT) {
      o.fair++;
      o.perHole[e.hole] = (o.perHole[e.hole] ?? 0) + 1;
    }
  }
  offers.set(key, o);
  return o;
};

export const isFair = (o: Offer): boolean => o.untapped.kind === 'miss' && o.fair >= FAIR && o.run >= FAIR_RUN;
const chosen = new Map<string, { launch: Launch; offer: Offer }>();

/* ---------- today's ten letters: drawn from a seed, the same for everybody who holds that seed ---------- */

/** a small seeded generator (mulberry32): the same numbers on every machine */
export const rngOf = (seed: number): (() => number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
/** how far a day's throw may stray from the level's own, as a share of its speed, and how many it may try */
const DAILY = { spread: 0.14, tries: 10, band: 0.3 };
const ALL_OPEN = Array.from({ length: HOLES }, () => true);
const daily = new Map<string, Launch>();
/**
 * Letter n of the day with this seed (a whole number above zero; no seed, or zero, is the level as written).
 * The level's own throw for that place in the round is varied by the seed, and a variation is kept only if it
 * passes the same test every throw must pass (isFair, with the tower open) AND keeps the round's shape: one of
 * the first five letters, and the breather after them, may only be as generous as the level's own or more so,
 * one of the others only as tight or tighter, never by more than `band`; and the same holds for its roomiest
 * unbroken stretch, which is what a thumb aiming by eye lives on. So a day's ten letters run easy to hard like the
 * level does, and if no variation passes, the level's own throw is thrown. THE TWO TAUGHT LETTERS (the ones flown
 * under the gold line) are the map's own lesson and are the same every day: a day's variation could leave them
 * fair and still hard to read, and the lesson is what the others are learned from; the same goes for the two
 * letters that repeat them, on a map that has them (lessonOf).
 * Letter n depends on nothing but (map, n, seed).
 */
export const dailyThrow = (w: World, n: number, seed: number): Launch => {
  const own = w.throws[n % w.throws.length] ?? { vx: 100, vy: -300 };
  if (!Number.isInteger(seed) || seed <= 0 || n < lessonOf(w.id)) return own;
  const key = `${w.id}/${n}/${seed}`;
  const had = daily.get(key);
  if (had) return had;
  const level = offerOf(w, n, own, ALL_OPEN);
  const base = level.fair;
  const gentle = n < LETTERS / 2 || n === BREATHER;
  const r = rngOf(seed * 7919 + n * 104729 + w.id.length * 1299709 + w.id.charCodeAt(0));
  // where a throw is not a speed (see Field.days) the day draws from the map's own list of throws instead of scaling one
  const pool = FIELDS[w.id]?.days?.(n);
  let out = own;
  for (let k = 0; k < DAILY.tries; k++) {
    const l = pool ? (pool[Math.floor(r() * pool.length)] ?? own) : { vx: Math.round(own.vx * (1 + DAILY.spread * (r() * 2 - 1))), vy: Math.round(own.vy * (1 + DAILY.spread * (r() * 2 - 1))) };
    if (l.vx === own.vx && l.vy === own.vy) continue;
    const o = offerOf(w, n, l, ALL_OPEN);
    if (!isFair(o)) continue;
    const ok = gentle ? o.fair >= base && o.fair <= base * (1 + DAILY.band) && o.run >= level.run : o.fair <= base && o.fair >= base * (1 - DAILY.band) && o.run <= level.run;
    if (ok) {
      out = l;
      break;
    }
  }
  daily.set(key, out);
  return out;
};

/**
 * The throw for letter n with these holes open: the day's throw (or the level's own, with no seed) if it is
 * fair, otherwise the level's own, otherwise the first spare throw that is (when few holes are left, the pigeon
 * throws something that can reach them).
 */
export const throwFor = (w: World, n: number, open: boolean[], seed = 0): { launch: Launch; offer: Offer } => {
  const key = `${w.id}/${n}/${maskOf(open)}/${seed}`;
  const had = chosen.get(key);
  if (had) return had;
  let best: { launch: Launch; offer: Offer } | null = null;
  const own = w.throws[n % w.throws.length];
  const todays = seed > 0 ? dailyThrow(w, n, seed) : own;
  const list = own ? (todays && todays !== own ? [todays, own, ...w.spares] : [own, ...w.spares]) : w.spares;
  for (const l of list) {
    const offer = offerOf(w, n, l, open);
    if (offer.untapped.kind === 'in') continue;
    if (isFair(offer)) {
      best = { launch: l, offer };
      break;
    }
    if (!best || offer.fair > best.offer.fair) best = { launch: l, offer };
  }
  const out = best ?? { launch: { vx: 100, vy: -300 }, offer: offerOf(w, n, { vx: 100, vy: -300 }, open) };
  chosen.set(key, out);
  return out;
};

/* ---------- a round ---------- */

/** `seed` picks the day's ten letters (see dailyThrow); without it the round is the level as written */
export type Round = { world: WorldId; taps: number[]; seed?: number };
export type Score = {
  delivered: number;
  perfect: number;
  lucky: number;
  bestCombo: number;
  flushes: number;
  postmarks: 0 | 1 | 2 | 3;
  /** the rare fourth mark: all ten in, and at least GOLD_PERFECTS of them dead centre */
  gold: boolean;
  points: number;
  /** per letter: the pigeonhole it went in, or -1 */
  holes: number[];
};
export const GOLD_PERFECTS = 4;
export const emptyScore = (): Score => ({ delivered: 0, perfect: 0, lucky: 0, bestCombo: 0, flushes: 0, postmarks: 0, gold: false, points: 0, holes: [] });

/** What one letter's ending does to the score and the tower. Used by the referee and by the page alike. */
export const tally = (s: Score, combo: number, open: boolean[], e: End): { combo: number; open: boolean[]; flushed: boolean; gained: number } => {
  if (e.kind !== 'in') {
    s.holes.push(-1);
    return { combo: 0, open, flushed: false, gained: 0 };
  }
  const c = combo + 1;
  let gained = 100 * c + (e.perfect ? 150 : 0);
  s.delivered++;
  s.holes.push(e.hole);
  if (e.perfect) s.perfect++;
  if (e.lucky) s.lucky++;
  s.bestCombo = Math.max(s.bestCombo, c);
  let next = open.map((o, i) => (i === e.hole ? false : o));
  const flushed = next.every((o) => !o);
  if (flushed) {
    next = next.map(() => true);
    s.flushes++;
    gained += 500;
  }
  s.points += gained;
  s.postmarks = s.delivered >= LETTERS ? 3 : s.delivered >= 7 ? 2 : s.delivered >= 4 ? 1 : 0;
  s.gold = s.delivered >= LETTERS && s.perfect >= GOLD_PERFECTS;
  return { combo: c, open: next, flushed, gained };
};

/** The referee: replays a round from its tap steps (-1 = no tap) and scores it. */
export const judge = (r: Round): Score => {
  const w = WORLDS[r.world];
  let open = Array.from({ length: HOLES }, () => true);
  const s = emptyScore();
  let combo = 0;
  const seed = r.seed ?? 0;
  let fresh = false;
  for (let n = 0; n < LETTERS; n++) {
    const at = r.taps[n] ?? -1;
    const k = slotOf(n, fresh);
    const e = flight(w, k, throwFor(w, k, open, seed).launch, Number.isInteger(at) ? at : -1, open).end;
    const t = tally(s, combo, open, e);
    combo = t.combo;
    open = t.open;
    fresh = t.flushed;
  }
  return s;
};
