# STATUS — The Long Delivery (was Par Avion)

Global status file. Read at the start of every round and after every
compaction; write at the end of every round. History of individual changes:
`logs/CHANGELOG.md`. Critic reports: `docs/reviews/`.

Branch `v2-par-avion`. The previous game (Second Guess) is frozen at tag
`v1-second-guess`; its client code is still in the tree only until the new
client replaces it.

## The workflow we are replicating

`docs/research/shikhar-workflow.md` (field notes from his prompt, subtitles
and video frames). Our prompt: `prompt.md`. Order is strict:
research → world in writing → references generated and locked → engine and
tools → builder/critic rounds.

## Phase state

| Phase | State |
|---|---|
| Prompt | done — `prompt.md` |
| Research | round 1 done — `docs/research/RESEARCH.md` |
| World in writing | v3: `docs/design/WORLD.md`, `GAMEPLAY.md` v3, map data `world.json` (validated). Courier = carrier pigeon (locked by user). Visual canon = lavish. **Still to do before lock: verify historical claims** |
| Main reference | not chosen yet. Only the flat candidates qualify: `flat_tang_a1`, `flat_venice_a1`, `flat_persepolis_a1`, `flat_inca_a1` (style block `_style4.txt`). Everything earlier is rejected for perspective |
| Reference generation | unblocked — fal reached through its REST queue with `tools/fal/gen.mjs` (key in git-ignored `.env.local`); stage 1 starts once the main reference is locked |
| Engine & tools | not started (by design: references come first) |
| Build rounds | not started |

## Locked references

None yet. `refs/locked/` is empty.

## Blocked / user-side

1. ~~Connect fal~~ done via API key (MCP entry also added, unauthenticated; not needed).
2. Approve or correct the world bible.
3. Pick the main reference from the candidates once generated.
4. Confirm multi-agent build rounds are OK to run (cost).
5. Say whether this ships to the Reddit hackathon (deadline Dec 8, 6 pm PT);
   if yes: `devvit login`, Devpost registration, demo subreddit.

## Tools

- `tools/build-proto.mjs <out.html>` — bundles the grey-box playtest (`src/proto/main.ts`) into one page; published at https://claude.ai/artifact (see round log).

- `tools/roomcheck.mjs <room> [--svg]` — plays a room blockout with `src/game/physics.ts`; proves letterboxes can be fed and the exit reached; draws `docs/design/rooms/*.svg`.

- `tools/worldcheck.mjs [--svg]` — validates `docs/design/world.json` (overlaps, doors on shared walls, reachability in tool order) and draws `docs/design/map.svg`.

- `tools/fal/gen.mjs` — submit/poll/download for any fal model, one request per candidate name, optional picture inputs; every call logged to `logs/fal-generations.jsonl`.
- `tools/clipsheet/` — contact sheets from any mp4 via headless Chrome (no
  ffmpeg needed): used to study reference clips frame by frame. Notes: the
  video must be loaded as a blob (simple HTTP servers cannot seek), and each
  frame must be awaited with `requestVideoFrameCallback`.

## Round log

- 2026-12-02 — Pivot: Second Guess frozen; new game Par Avion started under
  the replicated workflow. Captured the original prompt (gist), full subtitle
  track and frames of the How-It's-Made video. Wrote prompt, research round 1,
  world bible v0, reference plan. Stopped at the reference gate: no image
  model available in this session.
- 2026-12-02 (later) — fal reachable. Built `tools/fal/gen.mjs`; smoke-tested with one image, then generated five main-reference candidates with `google/nano-banana-2.1`. Lead's read: a1 has the richest light (teal pool + amber pool) and clear courier→gap→mailbox staging; a3 has the most game-like scale; b2 is the most level-like harbour and can seed the Home Round picture. Waiting for the user's pick.
- 2026-12-02 (evening) — User rejected v1 (scene too small, controls too simple, timeline weak, not necessarily a cat) and suggested the reference game's form. Rewrote gameplay (v3) and world (v2). Generated six exploration candidates. REFERENCE_PLAN.md is now stale (still describes the 5-route throw game) and must be rewritten once the direction is locked.
- 2026-12-02 (night) — Ages re-mapped across countries at the user's request (China twice: Tang Lychee Road, Shenzhen 2035; Inca Andes added). Three more exploration candidates. Historical claims still need a verification pass (research round 2) before the world is locked.
- 2026-12-02 (late) — Map designed at the reference's complexity: 46 rooms, 51 doors (21 gated), folded two-layer layout, validated by worldcheck. Movement fixed to the reference's 2D form. Still awaiting the user on direction, courier and main reference.
- 2026-12-02 (night, later) — Pigeon locked as courier. Strata map validated and published as a preview page. Lavish canon adopted; four High Tang palace candidates generated image-to-image from the pigeon sheet. Awaiting the user's pick of the main reference.
- 2026-12-02 (night, last) — Golden-age remap (Venice 1500 replaces England 1720). User rejected the palace pictures for perspective; flat-2D-only became a hard rule and four flat candidates were generated. Map preview republished. Awaiting the main-reference pick; then: verify history, rewrite REFERENCE_PLAN.md for 8 ages, generate the region set.
- 2026-12-02 (night, final) — Room pipeline proven end to end on one room (beats → blockout → roomcheck → paint-over). Pose sheet generated. Next: user picks/locks the style picture and courier sheets; verify history; then run the pipeline for all 46 rooms.
- 2026-12-02 (very late) — User: validate difficulty (all beats hard), real feel, Tang on horseback, a story a day, keep to the hackathon rules. Done: feel parameters + relay horse in physics.ts; roomcheck grades difficulty and models the horse; room extended to 4 screens; `docs/design/HACKATHON.md`; grey-box playtest built and published. Kite beat (jar d) resolved by the sweep: kite only, hard. Playtest: https://claude.ai/artifact/FikRH3ALM6kCxUHQmo8TAz. NEXT: user plays the build and reports on feel; then engine + Tang week of rooms.
- 2026-12-02 (after midnight) — User: "copy his controls exactly". Decoded the reference demo's controller and input modules (scratchpad only, never in git) and ported the feel model and key map into physics.ts and the playtest; room retuned, still all hard; touch controls redesigned; playtest v3 published and smoke-tested. See GAMEPLAY.md "Controls and feel". NEXT: user plays and reports on feel; then the code-drawn renderer, locking references, and the Tang week of rooms. Deadline 12-08 6pm PT.
- 2026-12-03 — Lesson: roomcheck alone is not proof. The user's question exposed that the published room could not be finished (jar c impossible, jar a ~impossible). New rule, in tools/playbench/README.md: a room is accepted only when every jar is also fed in the real build by a scripted player, intended technique, timing window ≥ 6 frames. Room and controller fixed accordingly; playtest v7 published. TODO: make roomcheck use the real controller code instead of its own model.
- 2026-12-03 (art) — User: "build the final UI, I want to see it", then "follow his workflow exactly, every step, he generates many images". Did the reference round for this room (15 candidates, 10 locked, refs/locked/LOCKED.md), then the first code-drawn art pass (src/proto/art.ts) with two critique rounds; playtest v10 shows the game and the locked pictures on one page. Gameplay tests still pass. NEXT: user vetoes/approves locks; critic round 3 (compare screen by screen with the locked room pictures); motion references for gallop and throw; sound; verify history; Devvit shell. Open risk: landscape inside the Reddit app.
- 2026-12-03 (art round 1) — Workflow run: 3 builders → 3 style critics (5.5 / 7 / 6.5, all fail) → 3 fix passes; playtest v11 published. NEXT options: round 2 with all four critic kinds looping until pass (user to decide); check foreground gate silhouettes do not hide play; then daily shell + Devvit.

## DIRECTION LOCKED 2026-12-03 (user: "这些都可以") — read this first

After three changes of form in a day and a study of eleven past winners (docs/research/RESEARCH.md), the user went back to the ORIGINAL idea — delivery by throwing under real physics, to absurd and varied places, along a timeline — with seven agreed adjustments:
1. No platforming. The pigeon stands and throws.
2. Portrait, one screen per hole, golf scoring: the mail lies where it lands, next throw from there, fewest throws wins (the first name, Par Avion).
3. The star of each day is a place with DIFFERENT PHYSICS (deep sea: buoyancy, drag, currents; Moon: one-sixth gravity, no air; orbit; desert; ice; Tang palace: wind, heat, kite). The puzzle is understanding how things fly here. The user wants "figure it out" puzzles, with physics.
4. One gesture: pull back and let go.
5. Each place offers the transport of its age as an optional carrier.
6. Timeline and a true story per day stay.
7. Community the way winners do it: same hole for all, everyone's landing spots, replayable record, a line written on the letter, result as a comment.
Fixed by research: the Reddit webview is locked to portrait; thirty seconds to first success; do not look like AI slop; do not chase feature count (see Hookline).
Kept and reused: code-drawn art kit (src/proto/art/), mail physics, deterministic records + referee idea (src/game/delivery.ts), solver idea.
Shelved, not deleted: the landscape Huaqing room (src/proto/main.ts), the tower tool-placing sample (src/proto/tower.ts).
Blocked on the user: `devvit login`, a test subreddit.

### 2026-12-03 — three lessons from the top browser games, built into Par Avion
- Retry without a button: a tap during a flight skips to the landing; long flights speed up after 3 s; after delivery one tap plays the hole again.
- Losing is a scene: goose (Tang), fish (sea), new star (Moon), dust down the rille; a line per loss; the courier reacts.
- RULE: every hole has a `twist` (one thing against instinct). `tools/golf-check.mjs` fails a hole without one. It is shown as the hint at par + 2 throws.
- Played by script at phone width: all four loss scenes, skip, hint, win and tap-to-replay; no page errors. Not yet played by a person.

### 2026-12-03 — thicker holes (user: "每一关好像太单薄了")
- ENGINE 2. A hole may ration the bag (`hand`), carry `stamps` (optional pick-ups on the flight path) and state its `par` (golf-check proves it against the solver, and proves every stamp can be had).
- New hole `sea-2` "The wreck": par 3, bottle up -> stone across -> bottle into the jar; 2 bottles + 2 stones; one stamp on the harder line across. Empty bag = tap to start again.
- Played by script in the page (par line with stamp, empty bag, the four older holes). Not yet played by a person.

### 2026-12-03 — review rounds 1 and 2 (builder/critic loop; bar: 7 on every lens, no blocker)
- Reports: docs/reviews/play/round1.json, round1-builder.json, round2.json.
- Round 1: hackathon 3.5, clarity 4, feel 4.5, fun 4.5. Builder rebuilt days 2-4 to the "wreck" standard (ENGINE 3), funnel jars, per-place arm, eased pull, best/par split, ask/nudge hints, ghost-finger tutorial, bag on the picture, visible zones, delivery celebration, local best scores.
- Round 2 (fresh critics): hackathon 4.5, clarity 5.8, fun 5.5, feel 5.5. Not passed. Round 3 adds sound and the daily/community layer behind a local store.
- Note: the project tsconfig does not cover src/proto or src/game; check those files directly.

### 2026-12-03 — review round 3 build (two builders; not yet seen by critics, not yet played by a person)
Builder A (puzzle depth, clarity, feel, sound):
- ENGINE 4. New tile `c` (hanging cloth: stops mail dead, it drops). `PULL` (full 140 units, ease 1.3) lives in src/game/golf.ts and is shared with golf-check. `search` is the solver as a generator; the page runs the dead-end look-ahead with it in 4 ms slices.
- All five holes relaid. Day 1: tee 6 cells from the jar with a silk banner behind it; a pull the wrong way is not thrown and not counted until the first delivery. tang-2 has a second route (ledge and window). sea-2 has a second route (floor and chimney) and 3 bottles. moon-1 is par 2 (capsule bounce); the cave route is 3. Every stamp is now on a cleverer line WITHIN par.
- golf-check now also fails: a bagged hole with one carrier order within par + 1; a stamp that costs a throw over par or needs a throw a thumb repeats under 50%; a first hole where copying the demo wins under 70%. Optional hole-id argument.
- New src/proto/par/sound.ts (all Web Audio, no files; mute on the picture and key M, remembered) and src/proto/par/type.ts (clear digits).
- Carrier tiles with name, trait and a looping picture; longer aim preview per medium; stamp taken at the point of contact; landing and delivery impact; courier follows the mail's path; TRICK is only given when asked for.
Builder B (daily and community layer, behind one interface, no Reddit):
- `Store` type and `localStore()` in src/proto/par/store.ts: today(), profile(), saveRound(), writeLine(), board(), spots(), letters(), post(). The page reaches storage, the calendar and the clipboard only through it. Works with no localStorage (proved by making it throw). docs/design/SERVER.md maps every call to a Devvit route and Redis keys.
- src/game/record.ts (no DOM): `retrace` (flies any round, delivered or not), `tiles`, `shareText`, `rank`, `pack`/`unpack`. Throws are rounded to 0.001 before they are flown, so a stored round is exactly the round played.
- src/game/samples.ts: 35 SAMPLE rounds (7 per hole), each played by a scripted thumb under the rules, including 4 real losses. golf-check re-flies them and fails on an illegal one, on a referee disagreement, or on a result text that names a carrier or a direction. They are labelled "Sample" on the board, in replays, in the jar's speech and in the legend, with a notice at the top of the board. RULE: never show a sample as a person.
- Today: day number from a fixed start (2026-12-01 UTC; `?day=N` pins it for trying things out). The page opens on a COVER of today's hole (title, place, tagline, the day's question, each carrier thrown once in a loop, TAP TO PLAY). A first-timer gets Day 1 as a warm-up first. Earlier days are the archive (album); later days are locked with the place named and the time to opening. Header: day, streak, ALBUM.
- Delivery card: line on the letter (real text field on the card), COPY COMMENT (text + referee line in a sheet), ALBUM or TODAY, and on today's hole "TOMORROW: <place> · OPENS IN". Tabs after a delivery: RESULT, EVERYONE (dots where all mail came down; the jar reads out everyone's lines), BOARD (ranked rounds with a replay each). Replay of any round, own or sample; nothing in a replay counts.
- Result text is a row of squares per throw (in / nearer / further off / lost), score, stamp, what is left in the bag, streak, the line. No carriers, no directions.
- Nothing is below the picture any more: document height equals the window at 390x844, 390x700 and 360x640 before and after a win.
PROVEN, and how: golf-check ends "all holes pass" (output in the builders' scratchpads). In headless Chrome with touch events: every hole won by finger at three window sizes (15 runs), wrong-way pull, empty bag, TRICK, skip, letter line typed and shown (markup in it stays text), board, replay of a losing sample and of the player's own round, comment text, album, reload remembers, streak 1 -> 2 across `?day=3` and `?day=4` and back to 0 at `?day=7`, no page errors.
NOT PROVEN: no person has played or heard any of it. No request has ever gone to Reddit or Redis; SERVER.md is a plan. Clipboard and sound unlock are untested on a real phone. The look-ahead gives up silently above 90,000 searched throws.
NEXT: critics' round 3; the owner's `devvit login` and a test subreddit; then `redditStore()` as SERVER.md describes.

### 2026-12-03 (late) — OWNER'S ROUND 5 PROPOSAL: "make delivering fun" (supersedes the puzzle framing)
- Source: the owner's PDF "Pigeon Post / Game Design Proposal" (5 pages). Main line = "option two": first letter flies by itself, one-tap play, pigeonholes that shut as they fill. From "solve a physics problem" to "enjoy every tap". Test: with no contest and no prize, would a player play a second time?
- Signature mechanic to verify first: A "rescue your own letter" (the letter is in the air and about to fail; one tap is a physical intervention: parachute on Earth, jet on the Moon, bubble in the sea). Main prototype = B (one-tap rescue + continuous delivery, about 10 letters in 30-60 s). Decide by REAL PLAYTESTS, not written review.
- P0: feel, successes in a row, fast retry, predictable physics, core Reddit integration. P1-P2: three postmarks, dance, live cover, more maps, stamps for outfits.
- Built: prototype B. Rules `src/game/rescue.ts` (worlds, rack of 5 pigeonholes, referee `judge` over tap steps), page `src/proto/rescue.ts`, `tools/build-rescue.mjs`, `tools/rescue-check.mjs` (every throw: untapped misses; each hole has a tap window, 0.15-0.7 s). Played by script with real touch for three full rounds; referee agrees with the page; no errors. NOT yet played by a person.
- Round 4 of the review loop: builder A finished (main build is ENGINE 6: one throw + one tap, unlimited throws, seven holes; golf-check passes). Builder B and all four critics did not run: the 5-hour usage limit was hit (resets 18:00 PT).
- Earlier idea panels (docs/reviews/play/ideas-*.json) and the Douyin "crazy pigeon" study fed this proposal. A pure pin-the-wheel clone was rejected by three judges (originality 3-4).
- New lettering: `src/proto/art/font7.ts` (5 x 7, our own). Outfit reference candidates for lagoon, Moon, Ice Age, Persia are in refs/candidates/outfit_*; the owner has not picked yet.
- Devvit: logged in as u/xiaoxuansu1104. Still needed from the owner: a public test subreddit.

### 2026-12-03 (evening) — form settled; back to the locked-reference workflow for polish, visuals and world
- Owner: "这个玩儿法基本可以确定了", "每一关要逐渐提升难度", "依然要用之前的工作流", backgrounds must meet the earlier reference standard.
- RULE: difficulty rises level by level (and letter by letter inside a round); early levels anyone clears.
- Reference step done for the new portrait screen: candidates `refs/candidates/rescue_{changan,lagoon,moon}_a{1,2}.png` (prompts `refs/prompts/rescue_*.txt`). The rack of five pigeonholes is a building of the place: a five-storey Tang post tower, a drowned Venetian bell tower with five arched windows, a lunar post tower with five hatches. The pigeon wears the place's dress. Waiting for the owner to lock one per place.
- Next, in workflow order: lock references -> art builder draws them in code (flat 2D, no image files) -> style critic judges against the locked pictures from screenshots -> rounds until it passes. Play critics on prototype B are running in parallel.

### 2026-12-03 (evening, cont.) — owner's rules for levels and world
- "每个地图就一个关卡": ONE level per map. Difficulty rises from map to map (and letter by letter inside the level). So the ladder is a ladder of places.
- "比如太空是不是可以更难 宇航员漂浮之类的": space should be among the hardest; idea to send to judges: in orbit the courier himself floats (the throw point drifts), nothing falls, the jet is the only control.
- "不要忘了我的文化元素 世界观": keep the world of docs/design/WORLD.md: every map is a real age and country (East and West alternating along a timeline), its architecture is the post tower, the courier wears its dress, the carrier is of its age, a true story unlocks.
- References locked for the rescue screen (refs/locked/scene_*.png, courier_lagoon_poses.png, courier_moon_poses.png). Scene contract and specimen page: src/proto/scenes/types.ts, preview.ts, tools/build-scenes.mjs. Art workflow running: paint -> style critic -> fix, one builder per place.

### 2026-12-03 (night) — Reddit side
- Owner created the test subreddit: r/pigeonpost_dev (public). Devvit CLI logged in as u/xiaoxuansu1104; the account has no uploaded app yet.
- devvit.json, src/client and src/server are still the old game (Second Guess). Next: walking skeleton (rename app, new post entry that loads the rescue page as a module, menu item and daily job texts), built locally, then ASK THE OWNER before the first upload (creates the app under the owner's account; the name is hard to change). App name not yet confirmed by the owner (Pigeon Post / Pigeon Mail / Par Avion).
- Owner's Round 02 proposal: docs/design/PIGEON_POST_ROUND02.md; four judges' review: docs/reviews/play/round02-proposal-panel.json (6.2 / 5.8 / 5.5 / 5.3; Reddit first, one mechanism per map, drop the assist-ladder boards, map 02 name versus the Venetian art, facts to check for Chang'an).
- Stamp reference candidates: refs/candidates/stamps_a1.png, stamps_a2.png (not locked).

### 2026-12-03 (late night) — rescue round 2, first half done
- Play builder A's work is committed (3571e59): rules count whole steps (referee agrees with the page: 1600 random rounds, 0 differences); `tools/rescue-check.mjs` checks every map x letter x set of open holes (>= 0.25 s of delivering taps after 0.30 s, >= 0.15 s unbroken), the ladder and the referee; live gold preview of "a tap now goes here" with the target hole lit, grey no-tap path with a red cross; four maps in a ladder (`ORDER`): Chang'an (gusts announced by flags, hot air over the brazier, a blind on the top window), the Lagoon (tide that turns, a moray that blocks a window after a warning), the Moon (no air, a lit docking ring pulls), the Orbit Line (the courier floats, the ring of hatches really turns; placeholder drawing); best score per map in the browser; end card with points, best, postmarks, nearest miss, AGAIN / NEXT MAP. The workflow reported failure only because the usage limit cut it at the very end.
- Art is wired in (4cd324d): `src/proto/scenes/{changan,lagoon,moon}.ts` paint the post tower, pigeonholes, far layers, foreground and the courier in the place's dress, against `refs/locked/scene_*.png` (style critics: 7 / 7 / 7 on the first pass, then one fix pass each, not re-scored). The Orbit Line has no painted scene yet; its courier borrows the Moon's pressure suit.
- NOT done yet from round 2: the daily and community layer for this game (today's ten letters by seed, store, board, result worth a comment, cover) and the four critics' second scoring.
- Owner's Round 02 proposal (docs/design/PIGEON_POST_ROUND02.md) and its review (docs/reviews/play/round02-proposal-panel.json): Reddit first; one mechanism per map; no per-assist boards; stamps and a postcard result; facts to check for Chang'an (no fireworks, no "parachute" wording, street drums not a drum tower).
- Reddit: logged in as u/xiaoxuansu1104; test subreddit r/pigeonpost_dev; nothing uploaded; devvit.json and src/client, src/server are still the old game.

### 2026-12-03 (late night) — OWNER'S DECISION ON THE GOLD PREVIEW LINE (a rule; implement it)
- The owner played the build with the painted scenes: "手感很好" (the feel is very good), delivers about 7 of 10 on Chang'an, and decided: "我还是觉得加黄线只前1-2投就可以了" (the yellow line should be there only for the first one or two throws).
- RULE: on EVERY map, the gold "a tap now goes here" line, the lit target pigeonhole and the gold beating state of the ring on the letter are shown ONLY for letters 1 and 2 of the level. From letter 3 on they are gone. The grey no-tap path with its red cross stays for all ten letters, and so do all environmental warnings (flags before a gust, the tide arrow, the lit docking ring, a creature seen coming). After letter 2 the ring on the letter only says "a tap can still help" versus "too late"; it must not become a new "tap when it turns gold" light.
- Whoever next edits src/proto/rescue.ts implements this (it is small), keeps tools/rescue-check.mjs passing, and re-measures with simulated thumbs how many letters land without the line; the target for a practised player on Chang'an is about 6 to 8 of 10, with a perfect round needing real practice. Critics: judge the build with this rule in mind and say whether letters 3 to 10 are still learnable from the two taught ones.
- Stamps: references locked (refs/locked/stamps.png for the single stamp, stamp_album_sheet.png for the album page; see LOCKED.md: the picture inside each stamp is that map's own tower).
- OWNER, also: "后几关可以收小格子" (the later levels may have smaller pigeonholes). RULE: the opening a letter can enter gets smaller as the ladder goes up (Chang'an widest, then the Lagoon, the Moon, the Orbit Line narrowest), and may also tighten for the last letters of a level. The painted towers keep their five windows where they are, so "smaller" means a narrower mouth inside the window (a half-closed shutter, a blind, a docking ring, a hatch iris), using the existing `mouthOf(world, hole)` in src/game/rescue.ts, drawn so the player sees the smaller opening. Keep tools/rescue-check.mjs passing (no slivers: every reachable hole still has at least 0.15 s unbroken), and check with simulated thumbs that delivered letters fall from map to map. If the difficulty builder has not already done this, the next builder to edit the rules does.
- OWNER DECIDED (2026-12-03, late): MAP 02 IS ATLANTIS ("亚特兰蒂斯"), the fictional sunken civilisation of the Round 02 proposal (classical columns, sea-god statues, shell ornament, coral, wrecks, a bell tower that still glows; deep blue, teal, bioluminescence; story "被遗忘的来信": no news from land for centuries, the residents wait for a letter long overdue; stamp "深海回音"). This overrides the culture judge's advice to keep Venice. Names, story lines, stamps and texts for map 02 must say ATLANTIS (not "The Lagoon", not Venice). Atlantis is fiction: do not attach real-history claims to it. The painted scene src/proto/scenes/lagoon.ts still shows the Venetian tower and will be REPAINTED from new references by the art line; do not treat the Venetian picture as final.

### 2026-12-03 (near midnight) — owner on the maps
- Owner looked at Atlantis (reference beside the code-drawn scene): "这个左右的差别可以再缩小" (the gap between the two can be made smaller) and "威尼斯保留吧" (keep Venice). So: THE VENETIAN LAGOON STAYS AS ITS OWN MAP (src/proto/scenes/lagoon.ts, world id `sea`, "THE LAGOON, VENICE 1500"), and ATLANTIS IS AN ADDITIONAL MAP (src/proto/scenes/atlantis.ts), not a rename. The ladder becomes: Chang'an, the Lagoon (Venice), Atlantis, the Moon, the Star Ring. Atlantis needs its own rules entry and its own mechanism (owner's proposal: the bell tolls a visible ripple that pushes mail; current bands a bubble can cross); until a play builder adds it, Atlantis exists only as a painted scene. If any text was already renamed from the Lagoon to Atlantis, put the Lagoon's name back.
- Painted and reviewed (style critics 7 and 7): src/proto/scenes/atlantis.ts and starring.ts, not yet wired into the game page. Art round 3 is closing the gap on Atlantis.
- The pixelcore skill by Shikhar (MIT) is installed at .claude/skills/pixelcore (kept out of git). A trial of the Star Ring on its WebGL2 engine is running outside the repo. Borrowed already: its laws as a rubric for style critics, and its look-round habit (frame beside target with 4x crops).

### 2026-12-03 (late night, cont.) — rescue round 2, second half: difficulty (builder D) and the daily, community and postcard layer (builder B)
- BUILDER D, difficulty (rules `src/game/rescue.ts`, page `src/proto/rescue.ts`, check section 4): the Lagoon gets a grouper that patrols one line of water from letter 4 and swallows mail (`fishAt`, miss kind `eaten`, GULP!); the moray now starts at letter 8 and the ebb is gentler; Chang'an gets shutters closed one at a time on a drum beat from letter 8, each with 0.57 s of warning (`shutterAt`, CLACK!); the Moon's magnet now says DRAGGED! when it pulls a capsule onto a rim (no rule change); the Orbit Line gets arrowheads and wakes on the ring and gas puffs on the drifting courier (no rule change); LAST LETTER! on the tenth throw; the end card no longer says "0 MORE FOR A POSTMARK". Proven by the check (hazards never on letters 1-2, each announced, each exercised) and about 17 scripted touch rounds.
- BUILDER B, today and the community layer. New files: `src/game/rescueRecord.ts` (calendar, record, `replay`, `rank`, ranks, stamps and their lines, `shareText`), `src/game/rescueSamples.ts` (scripted thumbs), `src/proto/rescue/store.ts` (the `Store` type and `localStore`), `src/proto/rescue/sheets.ts` (board and comment, DOM), `src/proto/rescue/stamps.ts` (stamps drawn in code), `docs/design/SERVER-RESCUE.md` (each Store call as a Devvit route and Redis keys, the daily post job, the comment, the referee on the server).
  - TODAY'S TEN LETTERS: `dailyThrow(world, n, seed)` in the rules varies the level's own throw by the day's seed and keeps a variation only if it passes `isFair` with the tower open and keeps the level's shape (first five never tighter than the level's own, last five never more generous); with pigeonholes shut `throwFor(w, n, open, seed)` falls back to the level's throw and the spares, so every state stays fair. `Round` now carries `seed`; the referee replays from it. Day d (from START = 1 Dec 2026 UTC) plays map `ORDER[d % 4]`.
  - THE PAGE opens on today's map with the game already moving (slip: map name and `TODAY · DAY n`; cue TAP NOW; ALBUM button with stamps n/4; streak; `NEXT:` tomorrow's map). The old ladder of locked tiles is gone: earlier days are played from the album (`PLAY DAY n`), maps whose day has not come say `TOMORROW` / `IN n DAYS`. `?day=3` pins the calendar for trying things out.
  - THE RESULT IS A POSTCARD: rank (DELIVERED / SHARP COURIER / DO THAT AGAIN! / GOLD SEAL!), place, day and date, points, the map's stamp struck with a red cancellation mark, ten squares (in / perfect / lucky / lost), postmarks, one line of story when the stamp is earned, AGAIN / BOARD / COPY / ALBUM, streak and tomorrow's map. BOARD: the day's rows ranked by points, then perfects, then earlier taps; five SAMPLE rows, each played by a scripted thumb under the rules, accepted by the referee and labelled SAMPLE with a notice that they are not people; the player's own line on the letter (60 characters, set as text). COPY: the result as a comment (day, place, squares, postmarks, points, best combo, stamp, streak, the line, and a closing question chosen by how the round went); it never changes with tap timing.
  - STAMPS: LAMP NIGHT (Chang'an), HIGH WATER (the Lagoon), BLUE HOME (the Moon), RING ARCHIVE (the Orbit Line); the picture inside each is that map's own painted scene made small (the Orbit Line has a placeholder until its scene is wired in). Album: four mounts, postmarks and gold per map, the story once earned, one line about the place.
  - OWNER'S RULES applied on the way: the gold line, the lit pigeonhole and the gold ring are shown on letters 1 and 2 only (`TAUGHT = 2`); map 02 stays THE LAGOON, VENICE 1500 (the owner's latest word: Venice is kept, Atlantis will be an extra map with its own rules; a rename to Atlantis made earlier in this pass was put back, and the stamp 深海回音 / DEEP SEA ECHO is held for Atlantis); the Chang'an tap is UMBRELLA, not parachute.
  - PROVEN: `tools/rescue-check.mjs` has a section 5 (40 days keep the easy-to-hard shape, 376 of 400 letters differ from the level; first 8 days x every letter x every set of open holes = 2480 cases fair; 480 random rounds: page, referee and record agree; the record refuses wrong rules / wrong map for the day / nine taps / half a step / a day before the start; 40 sample rounds accepted; ties; the comment unchanged under 127 tap shifts) and still ends `all fair; ladder holds; referee agrees`. Scripted real-touch play in headless Chrome: 14 full rounds over the four maps (today, four days in a row with the streak going 1-2-3-4, an archive day, a round with no taps, a round with storage blocked), referee agreed every time, 10 recorded rounds replayed with 0 differences, no page errors; album, board, line and copy all driven by touch and looked at in screenshots.
  - MEASURED, NOT TUNED: with the gold line on letters 1-2 only, a simulated player aiming by eye delivers 7.7 (first day) / 9.3 (practised) of 10 on Chang'an, 7.1 / 8.6 on the Lagoon, 7.0 / 8.5 on the Moon, 4.5 / 6.2 on the Orbit Line. The owner's target for a practised player on Chang'an is 6 to 8, so Chang'an is still too easy by this model; the model is a guess at a thumb, not a thumb.
  - NOT DONE: smaller pigeonholes up the ladder (owner's rule; needs every throw re-tuned); the judges' no-sliver rule as a hard failure; nothing uploaded to Reddit, no server code written.
  - NO PERSON HAS PLAYED any of this: the fish, shutters, the gold line stopping after letter 2, the postcard, board, album, the line on the letter and the comment were all driven by script. Whether the board of sample rows feels honest or hollow, whether the closing question earns a reply, and whether the streak brings anyone back need people and days.
  - FACTS STILL TO CHECK before any write-up claims them: (1) the Zhang Jiuling "flying servants" pigeon story comes from a later (Five Dynasties) anecdote collection; the album says "it is said". (2) Tang state post carried official documents, not private letters (the reason a soldier's letter needs a pigeon); not stated in the game, only implied. (3) Apollo 15, 1971: an astronaut cancelled a stamped cover on the Moon (album line "IN 1971 APOLLO 15 POSTMARKED A LETTER ON THE MOON"). (4) Venice's high tides are called acqua alta (album line; the drowned tower is called made up in the same line). (5) Whether an umbrella is right for Chang'an in 750; the culture judge offered kite or umbrella. (6) "TANG CHINA 750" on the slip; the Lantern night framing (no fireworks, street drums not a drum tower) is respected in text but the stamp is named LAMP NIGHT after the owner's 长安灯夜. (7) Devvit: comment as the user, images in comments, safe areas (see SERVER-RESCUE.md section 9).

### 2026-12-03 (midnight) — state after rescue round 2 builders
- Committed: difficulty pass (grouper on the Lagoon from letter 4, moray from letter 8, Chang'an shutters from letter 8, LAST LETTER finale), daily layer (ten letters by seed, Store in src/proto/rescue/store.ts, board with labelled sample players, postcard result with copy-as-comment, stamps and album in code, cover is the attract loop, docs/design/SERVER-RESCUE.md), gold line on letters 1-2 only (TAUGHT = 2).
- By the lead: the Star Ring's painted scene is wired in (map 04 is now named THE STAR RING; open hatches glow as lamps on the rim and go dark when shut, the one thing taken from the pixelcore trial); every courier is drawn 1.5x; a row of four map buttons under the title for testing (the page otherwise opens on today's map).
- Owner on the pixelcore trial: "取长补短 ... 只学习他做得更好的地方" (take only what it did better): real-looking lamps, a bigger readable courier, seamless motion. Do NOT take its thinner nebula, fewer relics or single-pose courier. The game stays canvas 2D, code-drawn; no engine swap before the deadline.
- NOT done: the four critics' second scoring (usage limit; resets 01:40 PT, 4 Dec); smaller pigeonholes up the ladder; Chang'an still too easy without the gold line (a by-eye practised player lands 9.3 of 10; target 6 to 8); a warm-up for a first-time player who arrives on a hard day; Atlantis as a playable map (painted scene exists, no rules); different target forms (judges: Lagoon as five arches entered from below, Atlantis as clams with tap-to-sink; keep towers on Chang'an and the Moon; grey-box first) — docs/reviews/play/ideas-target-forms.json; Reddit skeleton (nothing uploaded).

### 2026-12-03 (late) — Reddit walking skeleton, built locally, NOT uploaded
- devvit.json: app name `pigeon-post` (3-20 chars, lowercase, digits, hyphens: valid; not yet confirmed free or confirmed by the owner); post entrypoints `default` (pigeon.html, height tall: the feed card shows the opening loop, and a tap asks for expanded mode) and `game` (pigeon.html, expanded); menu item "Create today's Pigeon Post"; daily job and install trigger unchanged.
- Client: src/client/pigeon.html and pigeon.css are WRITTEN by tools/sync-devvit-client.mjs from the template in tools/build-rescue.mjs (run it after changing that template); src/client/pigeon.ts loads the game module (no inline script) and, in the feed, swallows taps and calls requestExpandedMode(e, 'game').
- Server: src/server/core/post.ts titles the post "Pigeon Post · Day N · PLACE: ten letters, one tap each" from the game's own calendar (src/game/rescueRecord.ts). The API routes are still the old game's; the Store is still the local one (docs/design/SERVER-RESCUE.md is the plan).
- `npm run build` passes; the built dist/client/pigeon.html loads and runs in a local browser with no errors. Nothing has been uploaded: the first `devvit upload` creates the app under u/xiaoxuansu1104 and needs the owner's yes.
- Not checked yet: `npm run test:types` and `npm run lint` over the new files (the deploy script runs both); behaviour inside the real Reddit webview (feed height, expanded mode, localStorage, sound unlock, touch).
- Owner chose the name: Pigeon Post, app name `pigeon-post`. First `devvit upload` (2026-12-03 late) stopped before creating anything: the Reddit account u/xiaoxuansu1104 has not finished setting up its DEVELOPER account (https://developers.reddit.com/create-account?cli=true). The owner must complete that page; then run the upload again.

### 2026-12-03 (night) — on Reddit, and a new repository
- UPLOADED: app `pigeon-post` exists under u/xiaoxuansu1104 (https://developers.reddit.com/apps/pigeon-post), version 0.0.1 private to the owner. The CLI created its own playtest subreddit r/pigeon_post_dev and installed the app there (devvit.json `dev.subreddit`); the owner's hand-made r/pigeonpost_dev is unused so far. The install trigger should have made the first post there. NOT yet checked in a real post: feed card height, expanded mode, touch, sound, localStorage. Server routes are still the old game's; the Store is local.
- GitHub: new PRIVATE repository https://github.com/xiaoxuansu/pigeon-post (remote `pigeon`, branch `main` = local `v2-par-avion`). The old remote `origin` (xiaoxuansu/second-guess, private) still gets the same branch. Push to both.
- Star Ring panel (docs/reviews/play/star-ring-panel.json, 5.5 / 5 / 5): the level is unreadable rather than hard (a first-day player lands 4.5 of 10, a random tapper 3.0; what letters 1-2 teach carries at 12 % to letters 3-10; 92-99 % of losses are on the hull). Agreed changes: a first-ever visit starts on Chang'an whatever the date; "swing-in" (after the tap the letter is carried round with the ring while drawn in), an iris of hatches that narrows through the level, a short grip on the hull that can turn a near miss into LUCKY; station lights and ARCHIVE UNLOCKED at a full wheel; one archive line per delivery; a shut hatch must look shut (not a bullseye); every loss says why. No flung slingshot before the deadline (594 placements, none fair).
- Hackathon rules as recorded in docs/design/HACKATHON.md: no minimum number of levels; what counts is fresh content every day.
- GitHub (2026-12-03, late): https://github.com/xiaoxuansu/pigeon-post is PUBLIC (owner's decision), holding a history rewritten so every commit carries the GitHub anonymous address (47190652+xiaoxuansu@users.noreply.github.com); local `v2-par-avion` and private `origin` follow the same rewritten history; repo-level git user.email is the anonymous address. The first copy with the old history was renamed xiaoxuansu/pigeon-post-private-old (private; could not be deleted: the gh token lacks delete_repo); the owner may delete it. CI (types, lint, unit, build) passes on the committed code: the game code now has its own TypeScript project (tools/tsconfig.game.json) and lint block.

### 2026-12-04 (early) — rescue round 3: the Star Ring rebuilt, then four critics on the whole game
- Reports: docs/reviews/play/rescue-round3-builder.json and rescue-round3.json.
- Builder (committed): a first-ever visit opens on Chang'an whatever the date; the Star Ring is "swing-in" (after the tap the letter is carried round with the wheel while drawn in; rule: tap with an open hatch on your line), an iris of hatches 0.38 / 0.27 / 0.19 rad over the ten letters, a 0.075 s grip on the rail that can scoop a near miss (LUCKY), station lights per delivery and ARCHIVE UNLOCKED at a full wheel, shut hatches drawn dark, a docking rail, loss words that say why, one archive line per delivery; the Lagoon narrowed a little. Simulated thumbs by eye (first day / practised): Chang'an 6.7 / 8.3, Lagoon 6.4 / 8.1, Moon 6.2 / 7.8, Star Ring 5.8 / 7.6; blind tap on the Star Ring 2.8; fairness 310 of 310; referee exact.
- Critics, whole game (bar 7, no blocker): first thirty seconds 6.3, fun 6.2, feel 6.3, hackathon 6.0 (round 1 was 5.5 / 5 / 5 / 4.8). Blockers: the bottom 28 px of the game is cut off at 390x700 and 360x640; a newcomer's first card sends them to the hardest map and AGAIN is the second button; the community layer is a local stand-in whose board says it is not real people; the Reddit post shows the test buttons and has no feed-card layout. Majors: after letter 2 nothing replaces the gold line, so "why this hole" is not learned; the ladder does not rise (Chang'an too easy, the Moon easier than the Lagoon for the reactive model); the reopening letter is the hardest on Chang'an and the Moon; PERFECT, LUCKY and the gold seal are too common; slow motion fires on every letter so tempo never rises; the round has no peak at the tenth letter; fresh content runs out on day four; nothing on screen comes from other players.

## 2026-12-04 (midday) — owner: SEVEN LEVELS, one for each day of the week

- Owner's decision (after "最少十关吧" → "那就六关 标准一如既往" → "七关吧 一周七天"): seven maps, one level each, each to the same standard as the first four (locked reference, painted scene, dressed courier, fair rules, judged before building). Supersedes "外星夜市 / 虫洞 only as teasers".
- Order of the week: Chang'an, the Lagoon (Venice), Atlantis, the Moon, the Star Ring, the Alien Night Market, the Wormhole Post Office. Maps six and seven are my reading of the owner's own list (docs/design/PIGEON_POST_ROUND03_MOTION.md); not yet confirmed by name.
- Owner: the Chang'an "parachute" becomes something with more of the theme → an oil-paper umbrella (vermilion canopy, bamboo ribs, a handle), same physics.
- Owner's two proposals judged: living-building motion (docs/reviews/play/motion-panel.json: 8 / 7.5 / 6.5; build the chain celebration, pigeon reactions and Chang'an first; nothing may move a window while a letter flies) and the level opening as a ritual (docs/reviews/play/opening-panel.json: small version, a stamp that opens in under a second, a drawn finger and ghost demo, no gate before the first throw).
- Running: round 4 (shell, server, play builders, then four critics); Atlantis design + judges + art; map six design + judges; map seven design + judges.
- Reddit, seen by the owner on desktop: the post runs; inline box about 936x684; bottom cut off, test buttons visible, no feed card (all in round 4's scope).

## 2026-12-04 (afternoon) — owner's week plan: A Journey Through Time

- Owner's plan: docs/design/PIGEON_POST_WEEK.md. Monday Atlantis, Tuesday Chang'an 750, Wednesday Steam City 1850 (new), Thursday Beat City 2026 (new), Friday Moon Base 2080, Saturday Galactic City 2500 (the Star Ring merged with the alien night market), Sunday the Wormhole Post Office (new). Order by time, not difficulty; a first visit still starts on Chang'an.
- OWNER'S DECISION: the Lagoon (Venice 1500) stays out of the weekly rotation and is kept as an easter egg ("不进一周轮换,留作彩蛋"). Delete nothing of it.
- Running in addition: design + judges for Steam City and Beat City. The gravity-flip market design feeds Saturday's merged map, not a map of its own.

## 2026-12-04 (later) — first play on real Reddit

- Version 0.0.3 installed on r/pigeon_post_dev. Owner: "reddit上可以了" (the post can be played). 0.0.2 could not be tapped: the feed card's request to open full size did nothing for the owner; 0.0.3 adds the way out in src/client/pigeon.ts (an error, or a second tap, plays in the post). Not yet known which of the two paths the owner went through, nor whether the real board shows.
- Atlantis: designer's three variants (docs/reviews/play/atlantis-design.json), judges split (docs/reviews/play/atlantis-judges.json): clarity and cost pick A (clam stair), fun picks C (swimming scallops, the owner's moving targets); B rejected. Plan: grey-box A and C on shared code, the owner plays and picks.
- Tool fault found by a judge: tools/run-ts.mjs writes one shared file (.artcheck/run-ts.mjs); two runs at once give wrong numbers. Fix before the next parallel measuring.
- /usage: read-only panels on Sonnet, lookups on Haiku, at most two workflows at once. ~/.claude/agents/lookup.md proposed, not created (needs the owner's explicit yes).
- OWNER'S DECISION on Atlantis: "扇贝" = variant C, DROP onto the swimming scallops (moving targets). Build it with the fun judge's changes (lead keeps growing: SWIM rising to about 84-92; the letters 1-2 preview drawn as a drop that shows the lead; first window before about 2 s; fed scallops clearly shut), after the play builder is done with src/game/rescue.ts. A (clam stair) is the fallback only.
- tools/run-ts.mjs now writes one bundle per run (by process id): parallel measuring is safe.
- OWNER'S PRIORITY (2026-12-04 afternoon): community functions SECOND, right after the round-4 repairs ("社区功能应该放在第二"). Order now: 1 round 4 (play builder, four critics); 2 community: server half started in parallel (guards, Global Post Office stages, share titles, daily question, weekly counter), then its page wiring with the MAPS entry and board fixes, then Rescue My Letter; 3 Atlantis scallops grey-box; 4 new maps' design; 5 chain celebration, pigeon reactions, opening, umbrella.
- Reddit 0.0.4: first visit after the small card starts on Chang'an; one tap plays in the post when it does not open full size. Owner reported: no visible way to change map (the album is too hidden) → a MAPS entry with one-step play is queued with the community page wiring.
- OFFICIAL RULES in hand (owner pasted the Devpost Rules page): docs/research/OFFICIAL_RULES.md. The four criteria the critics have used are confirmed word for word in substance. New: bonus points for flair, comments, snoovatars, streaks; README.md in the app root is REQUIRED; the demo subreddit must be public or carry devvit-dev-bot (r/pigeon_post_dev is private and has u/devvit-dev-bot as a moderator); judges may judge on text and video alone; 10 honourable mentions of $1,000; a feedback form ($200 x 5). Gallery is not public before the deadline; 4,241 registered.

## 2026-12-04 (afternoon) — rescue round 4 scored

- Builders: shell (fit, first card, feed card), server (referee, board, daily post), play (flown path and loss reasons, ladder, rarity, tempo, peaks; RULES 5), community server half. All committed; checks green; 32 unit tests.
- Four critics (docs/reviews/play/rescue-round4.json), round 3 → round 4: fun 6.2 → 6.6; first thirty seconds 6.3 → 6.8; feel 6.3 → 6.8; hackathon judge 6.0 → 6.5. Bar is 7. All four would play a second round.
- Blockers: the page shows nothing of the crowd the server now knows; the comment button only copies, the tested /comment route is unreachable.
- Majors: the two taught letters do not carry to letter 3 on the harder maps; the breather is tied to letter 6 instead of the reopening; the outcome forecast is still drawn after the tap on all ten letters (kills suspense; against the owner's gold-line rule in spirit); the flown path is nearly invisible on the Moon and Star Ring; the rescue is the smallest thing on screen; the Star Ring is the slowest map; slow motion falls mostly on losses; TODAY is promoted after two weak warm-ups; a first-ever tap can cost a letter; an older post plays today's map, not its own; first card can read RETURN TO SENDER; the collection finishes in one sitting; nothing new on a return day; PERFECT cannot be aimed (suggest one aimable EXPRESS pigeonhole a filling).
- Builder's own concessions: Chang'an first-day bound widened 7.6 → 7.9; daily-difference threshold 60 % → 55 %.
- OWNER (2026-12-04): the double letter (one throw, two letters; judged in docs/reviews/play/double-panel.json, small version 7) is LAST in priority ("这个信优先级最后"). Reference candidates generated for Steam City, Beat City, the Wormhole Post Office: refs/candidates/rescue_{steam,beat,wormhole}_a{1,2}.png (prompts in refs/prompts/).

## 2026-12-04 (evening) — round 5 page landed; new compositions

- Page builder (docs/reviews/play/rescue-round5-page-builder.json): post office on cover, feed card and card; titles by how letters were lost; the comment key really posts; MAPS with one-touch play; archive posts play their own day; no forecast after letter 2; readable flown path; 2x rescue; oil-paper umbrella; warm-up promotes TODAY only at 7 in; a first tap costs nothing; slow motion for good endings; LAST TIME on the slip; opt-in flair. Checks green, 34 unit tests. Uploaded as 0.0.6 to r/pigeon_post_dev (RULES 5: the owner's old test row is gone from the board).
- Owner's critique (docs/design/PIGEON_POST_SPACES.md): the maps differ in age, not in space. Panel (docs/reviews/play/spaces-panel.json): direction 8.5, all seven before the deadline 1.5; do not rebuild Chang'an, the Moon or the Star Ring before the deadline; Atlantis scallops first.
- OWNER: approved the second set of references and wants BEAT CITY and STEAM CITY done first among the new maps ("我觉得可以 优先做潮流时代和蒸汽"). Locked: refs/locked/scene_steam.png, scene_beat.png. The double letter is last in priority.
- Next: mechanism design for Steam (rail switch: the tap flips the next valve) and Beat (snap-bounce pinball: the tap is a bass kick) with judges; Atlantis scallops built on a general free-target structure so the two new maps can reuse it.
- OWNER PLAYED the round-5 build (flown path, new tempo, 2x rescue, umbrella, MAPS) on 2026-12-04 evening: "手感不错". The first human confirmation of the round-4 and round-5 play changes.

## 2026-12-04 (night) — Atlantis playable as a grey box; RULES 6

- Atlantis builder (docs/reviews/play/atlantis-builder.json): world id 'atlantis' as a TRIAL map (in BUILT, not in ORDER: no day plays it; MAPS has a strip NEW: ATLANTIS · TRIAL; trial rounds are refereed but not saved). The pigeon sits high on a sinking diving bell; a jellyfish carries the bottle; ONE TAP drops it onto five scallops swimming at three depths; the lead needed grows 9 → 31 units over the ten letters; gold preview on letters 1-2 shows the lead. 310/310 fair, 2480/2480 over eight days' seeds. By eye it sits on the Lagoon's rung (first day 6.8 of 10; practised 9.7: maybe easy). Nobody has played it by hand yet.
- A GENERAL TARGET STRUCTURE now exists (Field / Mouth / FIELDS in src/game/rescue.ts): five mouths anywhere, moving, entered from a side. A new map plugs in by a Field plus one row in each per-world table; the page then plays it as a grey box at once. Steam City and Beat City build on it.
- RULES 6: the letter after a full tower reopens is the roomy one, on every map. The lesson repeat (letters 3-4 repeat 1-2 without gold) is live ONLY on the Lagoon and Atlantis; on Chang'an, the Moon and the Star Ring it broke the ladder and was left out (needs a retune of each).
- Steam City and Beat City designed and judged (docs/reviews/play/steam-beat-design.json): Steam = BRAKE! (one tap stops the whole machine and springs the lids; unanimous 7). Beat = split: fun judge picks BLAST! (a rally on the beat), clarity and cost pick KICK! (one bass kick out of an arc). Owner to choose.
- Usage limit hit a fourth time today (5:10 pm); read-only panels now run on Opus at the owner's request.
- OWNER (2026-12-04 night): Beat City = variant B, BLAST! (a rally on the beat: speakers pass the sleeve in slides of whole beats; one tap makes the speaker that last had it fire it in its own fixed direction). Steam City grey box is being built now (BRAKE!); Beat City's grey box follows it, on the same files.
- OWNER PLAYED the Atlantis grey box (2026-12-04 night): "感觉有点儿简单". Fix (lead grows earlier, narrower and faster late scallops, an environmental hazard from letter 4-5 such as an octopus arm that clamps a scallop or a fish that eats a falling bottle) is to be done LAST ("扇贝的最后改吧"), after the Steam and Beat grey boxes.
- OWNER on the Atlantis grey box: the pigeon is much larger there than on other maps (fixed: src/proto/scenes/atlantisCourier.ts painted at 0.72 instead of 1.15, now the Lagoon courier's height); the grey scallops "look like toilets" ("扇贝像马桶"): when painted they must read as scallops at a glance: a fan of ribs, a hinge at the back, mouth up, no bowl-and-seat outline.

## 2026-12-04 (late night) — Steam City playable as a grey box; owner finds the brake too easy

- Steam builder (docs/reviews/play/steam-builder.json): world id 'steam', a TRIAL map like Atlantis; "BRAKE!": the machine runs with every lid down; one tap stops the machine's clock and springs the lids; the brake holds 1.5 s falling to 0.6 s; five boxes on two belts, a gear arm, a piston and in a pit. 310/310 fair, 2480/2480 over eight days. RULES still 6 (no other map changed). Checks green, 34 unit tests. By eye it sits between Chang'an and the Moon but close to Chang'an; a reactive thumb scores 9.3 of 10 (above Chang'an).
- OWNER PLAYED IT: "停下反而变简单了" (stopping everything makes it simple; the judgement is not interesting). Proposed to the owner, awaiting the choice: (A) the brake coasts before it stops, (B) the machine never stops and the tap only springs the lids for about half a second (recommended), (C) the tap is a puff of steam that blows the falling letter to another column.
- The fairness check now takes several minutes a run (Steam's section): to be sped up before Beat City is tuned.
- Steam fix panel (docs/reviews/play/steam-fix-panel.json): A coast 3/3/4, B lids-only 4/6/5, puff 7/4/2; picks split three ways (shutter 8, puff 7, snapshot brake 7). Recommended to the owner: THE SHUTTER (the machine never stops; one tap blinks every lid open; a box whose lid is down lets the letter fall past, so each box it passes is a chance; shorter blink while 3+ boxes are open; reactive thumb 7.88 vs Chang'an 7.93; about 7 h). Owner answered "继续": taken as go-ahead for the recommendation. To be built after the Beat City builder releases src/game/rescue.ts.

## 2026-12-04 (late night) — Beat City playable as a grey box; the check is four times faster

- Beat builder (docs/reviews/play/beat-builder.json): world id 'beat', a TRIAL map; "BLAST!": the pigeon on the half-pipe slides the sleeve onto a speaker; speakers pass it in slides of whole beats; ONE TAP makes the speaker that last had it fire in its own direction (wedges in cyan, pink, yellow); from letter 5 a loose record rolls round the groove and knocks shots away; a beat bar shows the tempo with sound off. Level 310/310 fair (tightest 0.28 s), eight days 2480/2480. By eye it sits mid-way between Chang'an and the Moon; a first-chance reactive thumb scores 8.01 (Chang'an 8.03: level, not below). Every letter offers at least two instruments from two speakers.
- The fairness check: 183 s → 47 s with every result line unchanged (endsOf shares the untapped flight; tables remembered per state).
- MAPS shows three trial mounts abreast (Atlantis, Steam, Beat). None of the three is in the calendar yet.
- Next: Steam City's tap rebuilt as THE SHUTTER.
- OWNER on the Beat City grey box (2026-12-04 late night): it is not like the plan ("潮流都市好像跟我的计划不太一样"); the final must match the locked picture ("最终是会贴合这个吧"): a music PINBALL machine (speakers as bumpers the sleeve bounces off, the big record at the centre, a pair of skateboard flippers at the foot, a half-pipe, music made by delivering). The built BLAST! (speakers pass the sleeve on rails, the tap fires a turret) drifted from it. Redesign toward the picture is with a designer and judges; cheap steps agreed in principle: each instrument filled adds a layer to the music; hops drawn as bounces; the pigeon skating to and fro.

## 2026-12-04 (around 10 pm PT) — Steam City rebuilt as the shutter

- Shutter builder (docs/reviews/play/steam-shutter-builder.json): the machine never stops; untapped every box is out of play and the letter falls past; one tap blinks every lid open (quick 0.16-0.18 s with 4-5 boxes open, slow 0.25-0.45 s with 3 or fewer); the letter passes three boxes on most letters. 310/310 fair, 2480/2480 over eight days. Reactive thumb 7.75 (Chang'an 8.03, Moon 6.35); first day 6.1; random 2.2. The check fails if the reactive thumb reaches Chang'an's. RULES still 6.
- Honest limits the builder reports: choosing a later box is free but never rewarded (each catchable box's window is exactly one blink); in a clean round the quick blink bites on one letter only; with 4-5 boxes open the pigeon always throws the same right-hand fling. Nobody has played it by hand.
- COMMUNITY: owner asked whether it is moving. It stalled after the evening (builder slots went to the three new maps). Next slot goes to Rescue My Letter. Still unverified on real Reddit, waiting on the owner: whose name a posted comment carries, the pinned daily question, the flair button, the post office line.
- OWNER (2026-12-04 night): "所有人共同点亮整座城这个需要保留": the Global Post Office must change the SCENE, not only a bar. To build: each calendar map's painted scene takes a community level 0-5 (the office's stage) and lights more of the place at each level (Chang'an: far city windows by district, lantern strings, roof lights, a lamp wheel at the top level; never the tower's own windows, whose light means "open"); changes only between rounds; the meter gets a name and more room on the cover and sits higher on the result card. Owner also could not find the meter: it is too dim and unnamed.
