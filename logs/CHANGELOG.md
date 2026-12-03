# CHANGELOG

One entry per change: who (which agent/role), what, why.

## 2026-12-02

- [lead] Froze Second Guess at tag `v1-second-guess`; opened branch
  `v2-par-avion` for the new game.
- [lead] Captured study material into `refs/study/` (git-ignored): original
  prompt gist, stylized-animation prompt gist, full subtitle track, contact
  sheets of the How-It's-Made video and the gameplay clip.
- [lead] Wrote `docs/research/shikhar-workflow.md` — the workflow as actually
  practised (models, file names, passes, critics, tools).
- [lead] Wrote `prompt.md` — his prompt, paragraph for paragraph, for a
  mail-delivery physics game.
- [research] `docs/research/RESEARCH.md` round 1: genre, real physics
  constants and models, rendering approach.
- [design] `docs/design/WORLD.md` v0: premise, cast, 5 routes, 25 addresses,
  daily ritual, visual canon, design rules. Not locked.
- [design] `refs/REFERENCE_PLAN.md`: stages 0–5 with prompts, naming and lock
  rules.
- [tools] `tools/clipsheet/`: video → contact sheet via headless Chrome.
  Fixed twice before trusting it: (1) frames were identical because the
  frame was drawn before decode → wait on requestVideoFrameCallback;
  (2) still identical because python http.server cannot serve Range
  requests → load the file as a blob.
- [tools] `tools/fal/gen.mjs`: fal queue client (submit, poll, download, log).
  Key lives in `.env.local` (git-ignored).
- [reference] Stage 0: five main-reference candidates generated with
  `google/nano-banana-2.1` at 16:9 / 1K from `refs/prompts/main_a.txt`
  (abyss ×3) and `refs/prompts/main_b.txt` (harbour ×2). Not locked — the
  main reference is the user's choice.
- [design] WORLD.md v1: time is the map. Routes became eras in chronological
  order — 1300 BCE Dune Circuit, 1840 Home Round, 1965 Abyssal Route, 2069
  Lunar Round, 2150 Orbit Line. Herring is now a lineage (ear, eyes and sock
  never change; dress does). Stamps and manifests carry the year. Requested
  by the user ("从古代到现代到未来") before any reference was locked.
- [design] REFERENCE_PLAN stage 1 and cast sheets updated to match; prompt.md
  gains the era sentence.
- [design] WORLD.md v1.1: every era has its own launcher — shepherd's sling
  (1300 BCE), the arm (1852), Hawaiian sling (1965), coil thrower (2069),
  tether sling (2150). Home Round moved from 1840 to 1852 (first pillar
  boxes) so the mailbox is not an anachronism. Backgrounds show how the rest
  of the mail moved in each age. Requested by the user.
- [reference] Stage 0: two more main-reference candidates from
  `refs/prompts/main_c.txt` (1965 abyss with the Hawaiian sling, riveted
  habitat, supply submersible): `main_c1`, `main_c2`.
- [design] **Direction change (user):** the single-screen throw game was too
  small and too simple, the timeline did not read, and the courier need not
  be the orange cat. New form, at the user's suggestion: a side-scrolling
  exploration platformer like the reference game. `docs/design/GAMEPLAY.md`
  v3 (basic controls from the reference form; the throw as the central verb
  with honest physics; era tools as abilities; delivery opens doors) and
  `docs/design/WORLD.md` v2 "The Long Delivery" (one letter carried from the
  Stone Age to 2150; 8 ages/regions, ~45 rooms, gates; courier re-dressed by
  every age; living letterboxes).
- [reference] Exploration candidates (not locked): `explore_stoneage_a1`,
  `explore_1870_a1`, `explore_orbit_a1` (large levels, small courier), and
  three courier line-ups in eight era outfits: `char_a1` human child,
  `char_b1` carrier pigeon, `char_c1` orange cat. The seven earlier `main_*`
  candidates are superseded.
- [design] WORLD.md v2.1 (user: "年代可以涉及到很多国家 比如中国"): the
  eight ages now cross the world — Ice Age Eurasia, Persia, Tang China (the
  Lychee Road: relay stations, plank roads, beacon tower; tool = paper kite),
  the Inca Andes (rope bridges; tool = cord and bolas), England 1720,
  the 1929 airmail line (France → Sahara → Andes), Shenzhen 2035 (courier
  drone), orbit. Medieval Europe and Paris 1870 moved to the backlog with
  Edo Japan, the Mongol Yam, talking drums, the Pony Express. GAMEPLAY.md
  ability table updated to match.
- [reference] Exploration candidates: `explore_tang_a1`, `explore_inca_a1`,
  `explore_shenzhen_a1`.
- [research] TODO round 2: verify every historical claim in WORLD.md against
  sources before lock (station count, the 781 kite, Halley's bell dates,
  airmail routes, period dress).
- [design] Map at the reference game's complexity (user request): 46 rooms as
  data in `docs/design/world.json`; `tools/worldcheck.mjs` validates
  overlaps, shared walls for every door, and tool-ordered reachability, and
  draws `docs/design/map.svg`. First layout was a 70-screen strip — rejected
  by the lead as too linear next to the reference; folded into two layers
  with a seam door from the Last Address up into Long Road II.
- [design] GAMEPLAY.md: movement section — 2D movement copied from the
  reference form (user request); feel numbers still to be measured.
- [tools] `tools/clipsheet/frame.html` + `frames.mjs`: single full-resolution
  frames from a clip (used to read the reference world map and blockout).
- [design] **Courier locked: a carrier pigeon** (user). Candidate `char_b1`
  is the input picture for character consistency from now on.
- [design] Map rebuilt to really match the reference's complexity (user asked
  for a preview "that matches his"): time as strata, oldest at the bottom;
  16 x 16 screens, 46 rooms, 69 doors (33 gated), 8 seams, 24 loops, each age
  touching 3.5 others on average. `tools/worldpage.mjs` builds the preview
  page; published at https://claude.ai/artifact/WHRyddjyzG6G5Rn5LZGUmL.
- [design] Visual canon: lavish — each age at the height of its splendour
  (user: "画面华丽一些 比如唐朝 体现出盛唐代宫殿的特点"). Tang region's
  Special Delivery moved to Huaqing Palace on Mount Li; High Tang palace
  features written into the canon.
- [reference] First image-to-image generations (`google/nano-banana-2.1/edit`,
  input `char_b1`, 2K): `tang_palace_a1/a2` (Huaqing Palace at dusk),
  `tang_palace_b1/b2` (Hanyuan Hall, Lantern Festival night). Style block
  `refs/prompts/_style3.txt`.
- [design] Golden ages, East and West in turn (user: "不同时期辉煌的东西方文化"):
  England 1720 replaced by Renaissance Venice 1500 (the Drowned Lagoon; rooms
  renamed), Inca moved to 1450, Persia anchored on Persepolis, the airmail
  age on Art Deco Paris. Backlog gains Rome, Abbasid Baghdad, Song Kaifeng,
  Mughal Agra.
- [design] **Hard rule: strictly flat 2D, no perspective** (user, twice:
  "我不要有透视的", "都是没有透视扁平的 只有不同层次远近的深度"). Written into
  the visual canon and the critics' rules. Style block
  `refs/prompts/_style4.txt`.
- [reference] REJECTED for perspective (three-quarter view): `tang_palace_a1/a2/b1/b2`,
  `gold_persepolis_a1`, `gold_venice_a1`, `gold_inca_a1`, and all earlier
  `explore_*`. Kept as content ideas only.
- [reference] Flat candidates (image-to-image from `char_b1`, 2K):
  `flat_tang_a1`, `flat_persepolis_a1`, `flat_venice_a1`, `flat_inca_a1`.
- [engine] `src/game/physics.ts`: the physics contract in cells and seconds
  (movement numbers, gravity, flow fields, drag per carrier, launcher speeds,
  `simulateThrow`). Shared by the game and the tools.
- [tools] `tools/roomcheck.mjs`: plays a `.room` blockout with that physics —
  reachability by walking, stepping, jumping, falling and ladders; throw
  search over positions, angles, standing vs run-up, letter vs kite; doors
  and bridges open as letterboxes are fed; draws blockout and proof SVGs.
- [rooms] `src/game/rooms/tang_huaqing_1.room` (80 x 22 cells). Checker
  result: a standing throw 47.5°, b run-up throw 30° (standing cannot reach),
  c kite 5° into the updraft (a plain letter cannot rise). Exit reached.
- [reference] Paint-overs of the tested blockout (inputs: courier sheet,
  grey-box, `flat_tang_a1`): `room_tang_huaqing_1_a1`, `_a2`. Critic notes:
  a2 is richer and keeps pool, boxes b and c, terrace, ladder, steam, eave,
  gate C and exit in place; the first gate reads as a column rather than a
  gate and balcony a sits higher than the blockout. a1 drew a bridge that
  should not exist yet and left literal "E" letters.
- [reference] `pigeon_poses_a1`: twelve key poses, one per control (idle,
  run, jump, fall, climb, deliver, wind-up, release, running throw, kite,
  sling, lychee box).
- [design] GAMEPLAY.md: "How a room is made" — beats → blockout → roomcheck →
  paint-over (user: tie the pictures to the controls, as the reference does).
- [design] User decisions this round: difficulty must be validated and
  **every beat must grade hard**; feel must be real; Tang is delivered **on
  horseback**; a story unlocks every day; the hackathon's requirements hold.
  Written into GAMEPLAY.md (mounts, difficulty bar), WORLD.md (daily story)
  and the new `docs/design/HACKATHON.md`.
- [engine] physics.ts: feel parameters (acceleration, friction, coyote time,
  jump buffer and cut), `THROW` wind-up, `RIDE` (the relay horse), a shared
  `stepMail`, and `dropsIn` — a jar only accepts mail from above.
- [tools] roomcheck: horse layer (mounted reachability, throws from the
  saddle), power as a second dimension, and a difficulty grade per letterbox.
  It caught two bypasses: the horse jumping the hot spring (fixed with a
  courier-height gateway) and a lobbed letter replacing the kite (being
  tuned by a parameter sweep).
- [rooms] tang_huaqing_1 is now 4 screens: post road with a ford too wide on
  foot, a milestone, the gatekeeper's jar fed from the saddle; then the
  palace beats.
- [proto] `src/proto/main.ts` + `tools/build-proto.mjs`: a grey-box playtest
  of the room in one HTML page, same physics as the checker, keyboard, mouse
  and touch. Smoke-tested by simulated keys: no errors.
- [rooms] Kite beat fixed by sweep (240 layouts, 11 solvable, all kite-only):
  beam raised to leave a narrow slot under the eave, cross-wind to x=148,
  jar at (149,9). Jar d now: kite only, 2.5% → hard, 4 of 145 cells. A lobbed
  letter can no longer replace the kite. All four jars hard, none bypassable.
- [feel] Controls and feel now copy the reference game's own controller
  (values read from its demo source, px → cells): `physics.ts` MOVE/RIDE
  rewritten, fixed 60 Hz step, latched + buffered action input, apex
  half-gravity, coyote, jump cut, corner nudge, drop-through, ladder snap,
  squash/stretch spring. Keys: arrows/WASD, Z/Space jump, hold X to throw
  (↑↓ aim), E interact, C era tool. Mail and flow constants rescaled so the
  tuned trajectories are unchanged.
- [rooms] tang_huaqing_1 retuned for the new run speed: headwind −11, jar c
  at (128,19). Roomcheck: a 1.3%, b 2.9%, c 1.3%, d 2.1% — all hard, no bypass.
- [proto] Touch controls redesigned (chevron direction keys, large Jump,
  contextual Mount and ladder buttons, pressed state); phone width verified.
  Playtest republished (v3).
- [proto] Bug from the user's first play: the horse could land with its body
  a hair inside the milestone and then be blocked in both directions. Floor,
  ceiling and wall checks now use the same body width, a blocked step stops
  flush against the wall, and a body found inside a block is pushed out.
  Test: 80 drops around the stone, horse and foot — 0 stuck (was 3).
  Restart: R key, Reset acts on press and clears every transient.
  Unfed letterboxes show a floating envelope so they read as targets.
- [rooms][proto] The kite is now found, not given: `K` on the palace terrace
  (the only way forward, so it cannot be missed). Picking it up shows what it
  does and how to switch; the Letter/Kite button and C stay hidden/inactive
  until then. Roomcheck unchanged: all four jars hard.
- [proto] Playtest shortcut: "Skip to kite" button / K key feeds jars a–c and puts the courier on the palace terrace. Playtest only; not for the shipped game.
- [test] The user asked whether the build had been played. It had not, end to
  end. Added a step-by-step test bench to the playtest (`window.__ld`) and
  `tools/playbench/`, which plays the real build through the keyboard's own
  input path. Findings before fixes: jar a 0.06% and only with a frame-exact
  short hop; jar c impossible (0 of 9,180); b 1.8%; d kite 0.27%, letter 0.
  Roomcheck had called all four "hard" — its model was wrong in three ways:
  the horse had to be on the ground at full gallop right after a jump; a
  wind-up halved the run speed, killing run-up throws; the aim reset to 45°
  on every throw so a steep angle forced a long wind-up.
- [feel] Wind-up no longer slows the run; the aim angle persists between
  throws.
- [rooms] Milestone moved ahead of the ford (x=16); jar a to (64,14).
  Played results now: a from the saddle — 36 angle/power settings work, best
  timing window 10 frames; b 0.5% of all position×angle×power trials, 11
  spots; c standing 0, run-up 1.0%; d kite 0.18%, plain letter 0. A full
  run from the start with real inputs feeds a and b with no teleport.
  Known: jar a can also be fed standing after dismounting (checker: 1.3%).
- [proto] Phone landscape layout (user: must be played sideways): the scene
  fills the screen, controls sit on top of it at the screen edges, Reset and
  Skip in the top-right; portrait shows a "turn your phone" notice. Verified
  at 844×390 and 667×375 with emulated touch (hold right + jump together).
  OPEN RISK for HACKATHON.md: whether the Reddit app lets a Devvit web view
  rotate to landscape has not been checked.
- [rooms] Ladder added on the right side of the palace terrace (x=139): the user jumped down and could not get back. Checked in the real build: climb back works; jar d still kite-only.
- [feel] Action effects ported from the reference (user: "imitate his action
  effects too"): its particle definitions for footfall, jump, landing and
  splash dust (px → cells); run cycle driven by ground covered with a
  footfall every half cycle; squash spring with an air-stretch target; lean
  on a second spring (speed + acceleration); camera look-ahead that flips
  only after a committed turn; landing kick; trauma shake and hit-stop on a
  soak; a short hit-stop and sparks on delivery. Ours: red dust under the
  relay horse. Not ported: his rig (cloak, IK), lighting, sound.
- [refs] Reference round for room tang_huaqing_1, following the reference
  workflow (several candidates per subject, always with picture input, then
  lock): 15 candidates via fal — four room screens ×2 painted over the
  tested blockout, horse ×2, props ×2, interface ×2, courier poses +1.
  Ten locked in `refs/locked/` with reasons in LOCKED.md (provisional: lead's
  pick, user may veto). Rejected: s2_a1 (perspective), s4_a1 (layout drift).
- [art] `src/proto/art.ts`: the room drawn in code, rectangles only, flat
  layers (sky, mountains + pagoda, misty halls, scenery, play layer, dark
  foreground), baked tile and scenery layers, dusk overlay with lantern and
  window light. Courier, horse, jar, kite, letter redrawn to the locked
  sheets. Interface: paper slip with seal slots, scroll banner, gold gauge,
  stamped delivery card with the day's story, seal-style touch buttons.
  Two self-critique rounds against the locked pictures (round 1 failures:
  blocky trees, red-only gate walls, cross-shaped foreground, wrong robe
  colour, square jar).
  Not yet like the reference: lighting is one overlay, not his eleven
  passes; no motion-reference clips; no sound; no separate critic agents.
- [art] Round 1 with builders and critics (user authorised a workflow): the
  renderer was split by subject (`src/proto/art/{base,world,backdrop,cast,
  ui}.ts`), `tools/artcheck.mjs` + a specimen sheet photograph every drawn
  thing; three builders redrew cast, world, and backdrop/light/interface
  against refs/locked/; three fresh critics scored from screenshots — cast
  5.5, world 7, frame 6.5, all "fail" — and the builders fixed the listed
  issues. Drawing code went from ~1,000 to ~4,800 lines. Reviews in
  docs/reviews/art/round1/REVIEW.md. Verified after: type-check clean, play
  test from the start still feeds jars a and b, no page errors, 60 fps at
  4x CPU throttle in headless Chrome. Fixes not yet re-reviewed; only a
  STYLE critic ran (no MOTION, PERFORMANCE or PLAY critic).
- [play] Lead played the art build start to finish by script with a
  screenshot at every stage (user: "there are bugs, go and play it"). Found:
  the foreground gate silhouettes hid the horse at the moment of the saddle
  throw and the courier in the first court — removed all but the one at the
  start. Sweep of every half cell, on foot and mounted: no stuck spots, route
  to the exit intact. Jar d measured as a player meets it: 64 settings work,
  the best in 7 of 12 moments of the steam cycle (hard, fair).
- [tools] artcheck now also writes motion strips (run, jump, throw, gallop,
  horse jump, climb) and the cost of one full redraw (0.28 ms here).
- [proto] Bug from the user's play: the single Letter/Kite button showed the mode in use, so tapping "Kite" switched back to a plain letter and the kite "disappeared". Now two choices side by side, the one in use lit; a short banner confirms each switch. Tested with emulated touch.
- [art] Round 2 critics (style x3, motion, play, performance): 5, 4, 6.5, 7,
  6 (all fail) and 8.5 (performance, pass). Reviews in
  docs/reviews/art/round2/REVIEW.md. The fix pass was cut off by the usage
  limit part-way; what it left compiles, plays and is kept. Foreground gates
  the fix pass re-added over throw spots were removed again, with a rule in
  the code.
- [engine] Internal resolution doubled (user: "reach the reference's
  precision"): drawing code still works in units (640 x 352, 16 per tile)
  but one unit is now 2 real pixels, so marks can be half a unit. Done in
  art/base.ts (`HD`, `unitContext`, `canvasOf`, `R`); no drawing code had to
  change. Layout, physics and feel are untouched; play tests pass; redraw
  0.27 ms.
- [design] Re-evaluated against last hackathon's winners (700+ entries, 14
  prizes; four of the five described winners had player-to-player features,
  all had a daily hook, "thirty seconds is the unit of design"). Sample of a
  new daily format built for the user to judge: the DAILY HOLE — one short
  piece of the room played like a golf hole. The relay horse runs by itself;
  the player jumps the river and throws from the saddle; a miss puts him back
  at the start at once; score is throws against par 3; the result can be
  copied as a line for the comments. Kinder jar place in this mode (66,17).
  Played by script: jump window x 21-26; 6.7% of angle x hold x timing
  throws go in, every angle from 35 to 60 degrees has a timing that works.
  Full room still available behind a switch; its play test still passes.
- [art] Workflow stopped by the user (2026-12-03) to change direction. State
  kept: fix pass 1 at double resolution complete (cast, world, frame), then
  five critics scored 7, 5, 6.5, 6, 6 (all fail; appended to
  docs/reviews/art/round2/REVIEW.md); fix pass 2 was cut off part-way. What
  it left compiles, the play test passes, redraw 0.40 ms. Photographs in
  docs/reviews/art/round3/. The cast now carries real-pixel detail (face,
  robe folds, tack, glaze, jar moods).
- [design] Portrait sample (user: portrait map, tools to design a hard
  delivery, the pigeon stays the one who does it): `src/proto/tower.ts` +
  `tools/build-tower.mjs`. One tall screen (22 x 40 cells); the jar is under
  an eave where no plain throw reaches; the courier carries one brazier and
  two bellows, walks and climbs a scaffold, sets them where he stands and
  throws. The flight is computed once when it leaves the hand, so a solution
  is "tool places + throw" and can be replayed. Built-in solver tries every
  reachable layout and throw (22.7 million throws): no solution with 0 or 1
  tool, 31 layouts with 2 tools (570 throws) — par 2. Played through with
  real controls on a phone-sized screen (climb, place, throw until in).
  Also fixed: a canvas with a large bitmap could push pages wider than a
  phone screen (both pages).
- [research] Six past winners recorded in docs/research/RESEARCH.md from
  Devpost pages the user pasted. Settles the orientation question: a winner
  states the Reddit webview is locked to portrait.
- [tower] Tools are now unlimited (up to 8) and include a drum that bounces
  mail; tap a tool then tap a place and the courier walks, climbs and sets it
  down himself; tap bellows to turn them; ladders can be taken downward from
  a deck. Tested by script: four errands up and down the scaffold, then a
  delivery with five tools on the scene.
- [tower] A delivery is now a record: tool places + how the mail left the
  hand + the letter's words + ENGINE version, encoded as a short code. Win
  shows the code; "Watch again" replays it; pasting a code on a fresh page
  replays the same flight (tested: solved with 3 tools in one page, loaded in
  a new page, arrives; malformed and unknown-tool codes rejected). Players
  can write what the letter says; it heads the result and the win card.
- [engine] `src/game/delivery.ts`: level, tools, flight and the delivery
  record moved out of the page into a module with no browser in it, plus a
  REFEREE (`verify`) that re-runs a record and rejects anything that could
  not have been played. `tools/delivery-check.mjs` (run with
  `node tools/run-ts.mjs tools/delivery-check.mjs`): 17 checks pass —
  round trip, same verdict twice, and eight kinds of forged record rejected.
  Found on the way: the drum had been acting as bellows in the wind field;
  fixed.
- [par-avion] First prototype of the locked direction. `src/game/golf.ts`
  (rules, no browser): places with their own physics — Tang air (drag, kite),
  the sea (buoyancy: a bottle rises, a stone sinks; currents), the Moon (one
  sixth gravity, no air) — surfaces (stone, sand, ice), jars with the mouth up
  or hanging mouth down, a deterministic flight, a referee that replays a
  round, and a breadth-first solver that finds par. `src/proto/golf.ts` +
  `tools/build-golf.mjs`: portrait page, pull back and let go, the courier
  goes to where the mail lies, throws against par, a line on the letter, the
  day's story on delivery, round record. `tools/golf-check.mjs`: four holes
  solved (par 1, 1, 2, 2) and each answer accepted by the referee; in the
  page, a simulated finger throw works and the solver's answers deliver on
  all four holes. Arm strength raised to 40 cells/s so a throw can cross the
  screen. Story facts are from memory and NOT yet verified.
