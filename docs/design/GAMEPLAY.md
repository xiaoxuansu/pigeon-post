# Gameplay — v3 (awaiting lock)

Form: a **pixel side-scrolling exploration platformer** in the mould of the
reference game — large interconnected rooms, a small character in a big lit
world, regions opened by abilities. Our theme and our one new verb: you are a
courier, and **you throw the mail**.

## Basic controls (taken from the reference form)

| Action | What it does |
|---|---|
| Move, run | acceleration and friction depend on the ground (ice, sand, deck, regolith) |
| Jump | variable height, short grace after leaving a ledge; gravity depends on the era's place |
| Climb | ladders, ropes, vines, rigging — ropes are simulated and swing |
| Interact | READ a notice, TALK to a recipient, open, light, pull |
| **Throw** | hold to wind up, aim, release. The mail is a real projectile |
| Era tool | the ability of the current age (see below) |

## Movement — copied from the reference game's 2D form

Decided by the user: move exactly the way the reference side-scroller moves,
because it is easier to design for and easier to pick up. What its footage
shows, and what we take:

- strict side view; left/right run on flat ground and slopes
- a single jump with a readable arc; platforms at one-jump and two-jump
  heights; thin platforms you can drop through
- ladders and hanging ropes you climb; ropes swing
- a contextual interact prompt over things you can READ, TALK to or use
- later movement upgrades arrive as abilities (its "Rootgrip" and "Ember
  Dash"); ours are the era tools

### Controls and feel: copied from the reference game's own controller

Decided by the user (2026-12-02): copy his controls exactly. The values below
were read from the reference demo's player tuning and input modules (kept out
of the repo) and converted from pixels to cells (÷16). They live in
`src/game/physics.ts` (`MOVE`) and nowhere else.

| Key | Action |
|---|---|
| ← → or A D | move |
| Z or Space | jump (release early for a short hop; ↓ + jump drops through a platform) |
| ↑ ↓ or W S | ladders; while winding up a throw, raise or lower the aim |
| X (his attack key) | **throw**: hold to wind up, release to let go |
| E or Enter | interact: mount, dismount, READ, TALK |
| C (his dash key) | era tool: switch letter / kite in the Tang age |

Input model: actions not keys; the simulation always advances in fixed 60 Hz
steps; a press is latched so a quick tap is never lost and remembered for
0.1 s so it can be early.

Feel: run 7.5 cells/s, full speed in 0.1 s, stop in under 0.09 s, turning
faster still; 65% authority in the air; gravity 56.25 cells/s², halved near
the apex while jump is held; jump speed 17.8 (apex just under 3 cells);
releasing keeps 45% of the upward speed; fall capped at 18.75; 0.1 s coyote
time; a head that clips a corner by up to a quarter cell slips past it;
ladders 3.75 up, 5.6 down. The courier answers instantly — weight is shown
only by animation (stretch on take-off, squash on landing, lean), on a damped
spring (7 Hz, damping 0.35).

Touch: the reference has no touch controls, and Reddit is mostly phones, so
these are ours, on the same action model: two large direction buttons under
the left thumb, Jump under the right; Mount/Dismount and the ladder arrows
appear only when they apply; a throw is press-hold-point-release on the scene.

Room blockouts use the same character format as the reference: `#` solid,
`.` empty, `=` platform, `-` thin platform, `^` hazard, `l` ladder, letters
for things; one character is 2 × 2 tiles.

## Mounts: how an age travels

Some ages put the courier on something. A mount is not a tool you keep; it
belongs to its age and changes how the whole room is played.

- **Tang China — the relay horse (驿马).** Mount at a station. The horse is
  more than twice as fast as the courier and far heavier: it takes about nine
  cells to reach a gallop and about seven to stop, and its jump is long and
  flat. It will not climb, and it must be left at a palace gate (the doorway
  is only as tall as a courier). **A throw from the saddle keeps the horse's
  speed**, so the letter lands far ahead of where it was released — you let
  go a dozen cells early, while still galloping. This is "一骑红尘".

## Difficulty is measured, and the bar is "hard"

Decided by the user: every beat must be hard. `roomcheck` grades each
letterbox by the share of all angle × power throws that go in from the
kindest standing cell: under 3% is **hard**, under 9% medium, otherwise easy.
A room is not accepted until every letterbox grades hard **and** its
intended technique cannot be bypassed (the checker reports the easiest way
that works — if that is not the intended one, the room is wrong).

The playtest build adds what the checker does not model, all of it real:
wind-up power, wind that gusts, a steam vent that rests, no trajectory
preview, and jars that only accept mail dropping in from above.

## How a room is made (the reference game's method, bound to the controls)

Pictures do not come first; play does. Every room goes through the same
four steps, and a picture only counts once the room behind it has been
played by the checker.

1. **Beats.** Decide what the room teaches about the controls, one beat at a
   time (e.g. standing throw → run-up throw → kite on an updraft).
2. **Blockout** in characters, `src/game/rooms/<name>.room` — `#` solid,
   `=` platform, `l` ladder, `^` hazard, `u` a cell with a flow, `P` start,
   `E` exit, `a b c` letterboxes, `A B C` doors opened by the matching
   letterbox, `1 2 3` bridges that appear when letterbox a/b/c is fed.
3. **Roomcheck.** `node tools/roomcheck.mjs <room> --svg` plays the room with
   the game's own physics (`src/game/physics.ts`): where the courier can
   stand, which letterbox can be fed from where and how (standing or run-up,
   plain letter or kite, which launcher), the order doors open, whether the
   exit is reached. It draws the proof to `docs/design/rooms/`.
4. **Paint-over.** The grey-box render of the blockout goes to the image
   model together with the courier sheet and the locked style picture, with
   the instruction to keep the layout exactly. The result is the room's
   reference picture; the engine then draws the room in code against it.

Numbers everything is built on (cells; 1 cell = 16 px, a screen is 40 × 22):
see "Controls and feel" above for the courier; arm throw 27.4 cells/s; relay
horse 20.5 cells/s; a plain letter barely feels the air (drag 0.48), a letter
on a kite is owned by it (drag 5.75).

First room through the pipeline: `tang_huaqing_1` (Huaqing Palace, first two
screens). Proof: letterbox a — standing throw; b — only a run-up throw gets
across the hot spring; c — only the kite rises on the steam.

## The throw is the game's centre

Where the reference game has an attack, we have a throw — and it is honest
physics:

- **It inherits your motion.** Thrown while running, falling or riding
  something, the letter keeps that velocity. A running jump-throw goes
  farther; a throw from a moving cart must be led.
- **The place acts on it.** Gravity of the body you stand on; drag in air,
  none in vacuum, enormous in water; wind and currents; buoyancy.
- **Surfaces answer honestly.** Sand kills the bounce, rock returns half,
  ice lets it slide.

What throwing is for:

- **Delivery is the key.** A recipient who gets their letter does something
  for you: lowers a drawbridge, lights the beacon, opens the sluice, sends
  the lift down. Doors open because mail arrived.
- **Reaching what you cannot reach** — a window across a gorge, a basket on
  a moving balloon, a hatch on the far side of a moonlet.
- **Mail in, mail out.** Each room has outgoing post to collect and carry
  on; some of it is fragile and must arrive gently.

## Abilities: each age hands you its way of sending things

The equivalent of "which ability opens which door". Once learned, a tool
works in every era, so old regions open up when you come back.

| Age | Tool | What it adds | What it opens |
|---|---|---|---|
| Stone Age | **spear-thrower (atlatl)** | a long, flat, fast throw | far recipients; spear-letters stick in wood as footholds |
| Persia | **sling** | a high lob; release timing sets the angle | over walls and into high windows; hitting bells and counterweights |
| Tang China | **paper kite (纸鸢)** | fly it on a line: it climbs on rising wind and carries a letter up; hold on and it lifts you a little | cliff updrafts; messages to places straight above |
| Inca Andes | **cord and bolas** | a thrown weighted line that wraps around a post and holds | rope bridges and ziplines across gaps |
| Venice 1500 | **diving bell helmet** | walk and swim under water | drowned passages; bottle-mail that floats upward |
| Airmail 1929 | **glider wings** | convert height into distance | long crossings; catching mail from hook poles in flight |
| Shenzhen 2035 | **courier drone** | fly a parcel on a tether by remote | drops through gaps you cannot enter; the parcel swings as a pendulum |
| Orbit 2150 | **thruster pack and tether** | free movement without gravity | orbit rooms: throws curve around small moons |

## Rooms and scale

- Seven-plus regions (one per age), about 45 rooms, each room several
  screens wide and often several tall; camera follows with look-ahead and
  pulls back when a throw is in the air.
- Regions meet at the **Long Road**, the one path that runs through every
  age; the Sorting Office is the hub and save point.
- Every region ends in a **Special Delivery** — the equivalent of a boss, but
  nothing is fought: a delivery under pressure (the caravan that will not
  stop, the mail train, the balloon in the storm, the station on the far
  side of its orbit).

## Difficulty

- Platforming that asks for timing; throws that ask for judgement; rooms that
  ask for both at once (throw mid-jump to a moving target in a crosswind).
- Fragile mail: land it hard and it arrives damaged.
- Optional outgoing-mail collections placed off the safe line.
- Every failed throw leaves a mark where it ended, and names its physics.

## Tools we will need (from the reference workflow)

- `roomcheck` — plays every room with the game's own controller and throw
  code, proving each recipient can be reached with the abilities available.
- room blockouts in characters (hashes and dots), then code turns them into
  lit pixels.
