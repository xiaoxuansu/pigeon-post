# Shikhar's workflow — field notes

Sources (raw copies in `refs/study/`, git-ignored): the prompt gist, the
3m40s "How It's Made" video (full English subtitle track + contact sheets of
frames every 5 s), the 45 s gameplay clip. Everything below is what he
actually did, in order. We replicate it step for step.

## 0. Starting kit

- `prompt.md` — one prompt (objective → constraints → research → reference &
  design → engine → building phase).
- `main-ref/PIXELGAME.jpg` — **one** reference image, 640×360, which he made
  himself with Nano Banana 2.1 on fal. "This prompt and a single reference
  image is how it started."

## 1. Research ("the most important phase")

Agent researches the common elements of the genre and studies existing games.

## 2. Reference & design ("your output will only be as good as the references")

1. **The world is put in writing first** — `docs/design/WORLD.md`: seven named
   regions, 46 rooms, and which ability opens which door.
2. **References are generated through fal MCP** — pictures, clips and sound.
   - Images: `google/nano-banana-2.1/edit`, always with pictures as input.
   - Order: the **regions first**, generated from the one main reference
     ("the one picture · input") — seven images, one per region, named
     `r1_mosswake_shaft.png`, `r2_rootway.png`, `r3_cistern.png`,
     `r4_foundry.png`, `r5_archive.png`, `r6_canopy.png`, `r7_core.png`, all
     stored in `refs/locked/`. The world map on screen reads "46 rooms ·
     7 regions" with ability gates (e.g. "Ember Dash") between regions.
   - Character work comes as **sheets**: a design sheet with palette swatches
     (`wick_sheet.png`) and a key-pose sheet (`wick_poses.png`).
   - "One subject, several candidates": files named like `wick_sheet_a1.png`,
     `wick_sheet_a2.png`, `wick_sheet_b1.png`; rejected ones are crossed out,
     one is circled and **locked**.
   - Then player, creatures and rooms, "made from locked pictures, so the
     style stays the same everywhere": `wick_sheet.png`, `wick_poses.png`,
     `enemy_mossback.png`, …
   - Result: **88 files locked** in `refs/locked/`. Everything afterwards is
     checked against them.

## 3. Engine — "nothing in the game is a drawn sprite"

- The agent looks at a reference and **writes a function that draws it out of
  simple shapes**. Example on screen: the lamp — crop of the main reference +
  a generated close-up reference → `src/game/props/gameplay.js · drawFlame()`
  made of `b.style(...)` / `b.rect(x, y, w, h, ...)` calls. Every frame the
  code puts the pixels down one rectangle at a time.
- Rooms are **baked into layers: colour, depth, surface, glow**. The engine
  lights those layers every frame — "the light is calculated, not painted".
  Project rule shown on screen: _Lighting is computed by the engine._
- The renderer shown has **11 passes** in four groups: surfaces (2), light (3
  — sun and cast shadows, bounce light, light shafts), composition (3),
  finish (3). Debug views exist per group (`view: light`).
- Rooms start as a concept picture, then a **blockout in hashes and dots**
  (ASCII; 1 character = 2×2 tiles), and code turns the marked tiles into
  pixels with depth and light.

## 4. Motion — clips are reference only

- Locked stills go to `alibaba/wan-3.0-prime/image-to-video`; clips land in
  `refs/anim/<character>/<move>.mp4` (cropped, 30 fps).
- "The clips never ship." The agent studies them frame by frame and rebuilds
  the motion **as a rig in code, with the same timing**.
- Physics is code too: ropes, vines and the cloak are simulated, not animated.

## 5. Building in rounds

- **Builders** work in parallel, "all at once, each owns its files": light
  (`src/engine/gfx/passes/`), palette (`src/game/palettes.js`), controller
  (`src/game/player/controller.js`), rig (`src/game/player/rig/`), creatures
  (`src/game/enemies/`), levels (`src/game/rooms/`).
- **Critics** each check the build against `refs/locked`:
  - STYLE — frames vs the locked pictures
  - MOTION — the rig vs the reference clips
  - PERFORMANCE — frame time on a budget (60 fps)
  - PLAY — plays through every room
- Findings → next round. Builders fix, critics check again.
- Shared files so every agent knows what changed and why: `STATUS.md`,
  `logs/CHANGELOG.md`, `docs/reviews/`.

## 6. Tools

- `tools/roomcheck.mjs` imports the game's **own player code**
  (`createPlayer` from the controller) and plays each room to prove it can be
  played — it draws where the player can reach.

## 7. Sound

- ElevenLabs models on fal: **299 generated sound files**, music included.
  "Every file was measured."

## What this means for us

| His | Ours (Par Avion) |
|---|---|
| `main-ref/PIXELGAME.jpg` | `main-ref/PARAVION.jpg` (to generate) |
| 7 regions, 46 rooms, ability gates | 5 routes, 25 addresses, one physics idea each |
| player "Wick", creatures | Herring the courier, the living mailboxes, Postmaster Pell |
| draw functions from rects | same — replaces our old character-grid sprites |
| layers colour/depth/surface/glow + computed light | same; light matters even more underwater and in orbit |
| Wan clips → rig in code | throw wind-up, letter flutter, bottle bob, mailbox chomp |
| `roomcheck` plays rooms with the real controller | `routecheck` solves each address with the real physics integrator and reports the launch window |
| critics: style / motion / performance / play | same four, plus PHYSICS (constants and ratios are real) |
