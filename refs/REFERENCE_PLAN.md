# Reference plan — Par Avion

Replicates the reference pipeline in `docs/research/shikhar-workflow.md`.
Models (all through fal MCP): images `google/nano-banana-2.1/edit` (always
with picture input once the main reference exists), clips
`alibaba/wan-3.0-prime/image-to-video`, sound via the ElevenLabs models.

**Rules**

- Candidates go to `refs/candidates/` named `<subject>_<variant><n>.png`
  (`herring_sheet_a1.png`, `herring_sheet_a2.png`, `herring_sheet_b1.png` —
  letter = a different idea, number = a re-roll of the same idea).
- For every subject make several candidates, keep the one that fits
  `docs/design/WORLD.md`, move it to `refs/locked/` under its final name, and
  log the decision (and why the others lost) in `logs/CHANGELOG.md`.
- After stage 0, **every** generation takes locked pictures as input, so the
  style compounds instead of drifting.
- Nothing in `refs/` ever ships. References are for looking at; the game is
  drawn by code.

## Shared style block (prepend to every image prompt)

> Pixel-art game screenshot, 640×360, crisp hard pixels, no anti-aliasing, no
> smooth gradients — banded and dithered shading only. Side-on 2D view.
> Limited painterly palette with one darkest warm-brown outline colour.
> Strong computed-looking lighting: a clear key light, real cast shadows,
> glow from every light source, dark silhouette foreground framing the scene.
> Cozy, quiet, slightly melancholy storybook mood. No text, no UI, no
> watermark, no borders.

## Stage 0 — the one picture: `main-ref/PARAVION.jpg`

The single source of truth (made once, by hand-prompting, like his).

> [style block] The deep-sea floor at four thousand metres. Bottom-left, on a
> rock ledge, a small orange cat courier stands mid-wind-up, about to throw a
> corked glass bottle with a rolled letter inside; he wears a glass fishbowl
> helmet, a blue postal cap and a leather satchel, has a folded left ear,
> half-closed unimpressed eyes and one lavender sock. To the right, across a
> dark gap, a round-windowed research habitat on stilts with one warmly lit
> porthole; bolted beside its airlock is a barnacle-crusted mailbox with two
> sleepy eyes. Between them drift two jellyfish giving off teal light that
> pools on the sand and catches rising bubbles; kelp sways; far behind, the
> faint silhouette of a shipwreck. Deep navy and black-blue water, teal
> bioluminescence, one warm amber window as the only warm light.

## Stage 1 — the routes (regions first, from the main reference)

Input: `main-ref/PARAVION.jpg`. One establishing picture per route, same
composition rule (courier bottom-left, living mailbox to the right, one clear
obstacle between). Final names in `refs/locked/`:

| File | Prompt core (after the style block, "same world, same cat, same pixel style as the input") |
|---|---|
| `r1_dune_circuit_1300bce.png` | 1300 BCE, the edge of the Nile valley at late afternoon: a tall dune crest, a half-built pyramid under wooden scaffolding in the distance, a scribe's reed stall by an oasis palm; the mailbox is a big clay jar with two sleepy eyes. The cat wears a linen headcloth and a broad collar and whirls a leather shepherd's sling loaded with a clay scroll tube; no helmet. Behind him a pigeon loft, a runner on the dune and river boats on the Nile. White-gold sun, violet shadows, heat shimmer, torches not yet lit. |
| `r2_home_round_1852.png` | 1852, dawn on a small harbour village: cobbled quay, a striped lighthouse with a turning beam, an old oak, bunting moving in a sea breeze; the mailbox is a red pillar box with sleepy eyes on the harbour master's wall. The cat wears a blue postal cap and a leather satchel and throws overarm. A mail coach waits on the quay and a packet steamer smokes in the harbour mouth. Warm low sun, long shadows, gulls. |
| `r3_abyssal_route_1965.png` | 1965, the sea floor at four thousand metres: a riveted steel habitat on stilts with one amber porthole, a kelp farm, a hydrothermal vent pluming, a rock overhang with a barnacled mailbox bolted upside-down beneath it, a shipwreck behind. The cat wears a glass diving dome on a brass collar and draws back a Hawaiian sling (a hand-held rubber-band launcher) loaded with a corked bottle. A small supply submersible is docked at the habitat. Jellyfish and anglerfish light only. |
| `r4_lunar_round_2069.png` | 2069, Mare Tranquillitatis: grey regolith, a crater rim, a small pressurised outpost with a foil-wrapped mailbox by the door, black sky, Earth low on the horizon, one hard white sun casting razor-edged black shadows. The cat wears the glass fishbowl dome and a slim suit, still one lavender sock over the boot, aiming a compact hand-held coil launcher loaded with a sealed tin. A cargo lander stands beyond the outpost. |
| `r5_orbit_line_2150.png` | 2150, low orbit of a small moon: the cat tethered to an asteroid depot at left, whirling a canister on a long tether sling, a cratered moonlet in the middle with a bright day side and a black night side, a spindly station at right whose hatch mailbox has little solar panels. Stars, no ground. |

## Stage 2 — the cast (from locked route pictures)

Input: main reference + the locked route it belongs to.

- `herring_sheet.png` — courier design sheet on a flat dark background:
  front, side and back; palette swatches along the bottom; the three marks
  that never change (folded left ear, lidded eyes, lavender sock).
- `herring_eras.png` — the same cat in each era's dress, side view in a
  row: linen headcloth and collar with a leather sling (1300 BCE), postal cap and satchel (1852),
  glass diving dome on a brass collar with a Hawaiian sling (1965), fishbowl
  dome and slim suit with a coil thrower (2069), tethered orbital rig with a
  tether sling (2150).
- `launchers_sheet.png` — the five launchers as clean cut-outs, each at
  rest, drawn back, and released.
- `herring_poses.png` — key-pose sheet, side view: idle, sniff the wind,
  wind-up (three stages), release, follow-through, watch the flight, small
  fist-pump, slump after a miss, tip of the cap.
- `mailbox_sheet.png` — the five breeds in era order (clay jar, pillar box,
  barnacled steel, foil-wrapped, solar-panelled), each asleep, peeking, mouth open to catch,
  chewing, content.
- `pell_sheet.png` — Postmaster Pell the pelican: at a tiny desk, stamping,
  peering over spectacles, pouch full of envelopes.
- `creatures_sheet.png` — route life that carries light or blocks the way:
  jellyfish, anglerfish, gulls, a lunar rover, a tumbling satellite, a camel.

## Stage 3 — things that fly, and the paper world

- `carriers_sheet.png` — clay scroll tube, sealed envelope with wax seal,
  corked bottle with rolled letter, sealed tin, orbital canister; each drawn at 8 rotation steps
  and in flight with motion lines.
- `props_sheet.png` — per-route obstacles and hazards (oak, bunting line,
  kelp, vent, crater boulder, moonlet, dune crest, palm), each as a clean
  cut-out.
- `stamps_sheet.png` — one postage stamp per route: perforated edge, the
  route scene in miniature, a blank ring for the postmark.
- `ui_sheet.png` — the dispatch card with airmail chevron border, the
  RETURNED TO SENDER rubber stamp, grade seals (First Class, Priority,
  Standard, Surface Mail), the stamp album page.

## Stage 4 — motion references (`refs/anim/…`, never ship)

Input: a locked still. One clip each, ~4 s, fixed side camera, flat dark
background so the motion can be read frame by frame.

| Clip | Shot description |
|---|---|
| `herring/throw.mp4` | [0–1.5 s] weight shifts back, arm draws behind, tail counterbalances, ear flicks. [1.5–2 s] snap forward, release at the top. [2–4 s] follow-through, satchel swings, he watches with half-closed eyes. |
| `herring/miss.mp4` | shoulders drop, ear folds further, slow blink, cap pulled down. |
| `herring/deliver.mp4` | tiny restrained fist-pump, cap tip, back to neutral. |
| `mailbox/chomp.mp4` | asleep → eyes snap open as the letter nears → mouth gapes → snap → three chews → satisfied settle. |
| `carrier/envelope_flight.mp4` | envelope tumbling end over end in air, slowing at the top of its arc, fluttering as it falls. |
| `carrier/bottle_rise.mp4` | bottle thrown through water: fast start, drag kills the speed, it wobbles and floats upward trailing bubbles. |
| `carrier/canister_flyby.mp4` | canister curving around a small moon, speeding up at closest approach. |
| `world/jellyfish.mp4`, `world/kelp.mp4`, `world/bunting.mp4` | ambient loops: pulse, sway, flap. |

## Stage 5 — sound (measured, like his)

Throw whoosh per medium (air, water, vacuum-muffled suit sound), letter
flutter, bottle bubbles, mailbox chomp and chew, RETURNED stamp thunk, grade
seal, route ambiences (harbour, abyss hum, suit breathing, wind over sand),
one short theme per route. Loudness-normalise and trim every file; log the
measurements.

## Lock target

About 60–90 locked files before building starts: 1 main + 5 routes + 5 cast
sheets + 4 object sheets + per-address concept pictures (25) + clips (≈10) +
sound.
