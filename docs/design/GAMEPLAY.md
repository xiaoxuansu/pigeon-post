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

Not yet measured: the exact feel numbers (run speed, jump height in tiles,
gravity, coyote time). They will be read off the reference clip frame by
frame in the engine research round, then tuned in play — our rooms use the
same tile scale so the reference room sizes transfer directly.

Room blockouts use the same character format as the reference: `#` solid,
`.` empty, `=` platform, `-` thin platform, `^` hazard, `l` ladder, letters
for things; one character is 2 × 2 tiles.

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
| England 1720 | **diving bell helmet** | walk and swim under water | drowned passages; bottle-mail that floats upward |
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
