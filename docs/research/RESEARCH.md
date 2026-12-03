# Research — Par Avion (round 1)

## Genre: throwing / trajectory games

- **Input:** pull-back-and-release (slingshot) is the most widely understood
  touch grammar for ballistics (Angry Birds lineage, artillery games before
  it). One gesture carries both angle and power.
- **Preview:** showing only the first part of the arc keeps skill in the
  game; a full preview turns it into tracing. Golf-style games instead teach
  through the *previous* shot — leave a ghost of the last attempt.
- **Miss feedback** decides whether a retry feels fair: where it ended and
  why (short, long, blown off, sank, escaped).
- **Variety without new verbs:** What the Golf? keeps one action and changes
  the world around it every level — the model for "same throw, new physics".
- **Delivery as theme:** Totally Reliable Delivery Service plays delivery for
  chaos; ours plays it straight and lets real constants be the surprise.
- **Daily ritual:** one shared puzzle per day, a compact score, and an
  artifact worth posting (Wordle's grid; Dialed's shared daily colour). Ours:
  throws vs par, and a collectible postage stamp.
- **Nearest neighbour on Reddit:** Rigged (daily physics *prediction*). We
  differ by agency (you throw, you do not bet) and by real environments.

## Physics we simulate (and the real numbers)

Surface gravity, m/s²: Earth 9.81 · Moon 1.62 (0.165 g) · Mars 3.71 (0.378 g)
· Jupiter cloud tops 24.79 (2.53 g). The simulation keeps these ratios.

- **Drag.** F = ½ρv²C_dA. Air ρ ≈ 1.2 kg/m³; sea water ρ ≈ 1,025 kg/m³ —
  roughly 850× denser, so the same object loses speed about three orders of
  magnitude faster. Moon and orbit: no drag at all; Mars: air ~1% of Earth's,
  drag nearly negligible. Model: acceleration = −k·(v − v_medium)·|v − v_medium|
  plus a small linear term for stability; `v_medium` is the wind/current, so
  wind is just drag against moving air.
- **Buoyancy.** Archimedes: upward force = weight of displaced fluid. A corked
  bottle with air inside is less dense than water, so net acceleration is
  upward: a = g·(ρ_fluid/ρ_object − 1). The bottle rises until something
  stops it.
- **Wind, thermals, currents.** Vector fields v_medium(x, y, t): steady
  breeze, gusts (time-varying), thermals/vents (localised upward columns),
  layered currents (direction changes with depth), katabatic/downdraft
  (downward).
- **Orbits.** a = −μ·r̂/r². No uniform "down". Flybys trade direction and (in
  a moving frame) speed; closed orbits when v < escape velocity √(2μ/r).
  Integrate with a fixed small step (semi-implicit Euler or velocity Verlet)
  so orbits do not spiral.
- **Contact.** Coefficient of restitution e and friction μ per surface: dry
  sand e≈0 (dead stop), rock/metal e≈0.5–0.6, lunar regolith low e but no air
  to bleed speed in flight, ice μ≈0.02–0.05 (near-frictionless sliding).

## Rendering (from the reference workflow)

- Low-resolution scene rendered as pixels by code — draw functions built from
  rectangles, no sprite sheets.
- Scene baked into layers: **colour, depth, surface, glow**; lighting computed
  every frame from those layers (sun + cast shadows, bounce, shafts), then
  composition and finish passes. Light sources are gameplay objects.
- Motion as code rigs timed against reference clips; cloth/rope-like things
  simulated.
- WebGL2 only: fullscreen passes over low-res render targets, nearest
  upscale; CPU or instanced rect submission for the draw functions.

## Open questions for later rounds

- Aim preview length per route (orbit probably needs more than Earth).
- Whether the daily address is one fixed layout or seeded variation.
- How much of the era layer ("Postmarks") belongs in a first release.

## Past winners of Reddit's hackathons — what the user pasted from Devpost (2026-12-03)

Source: project pages of "Games with a Hook" (summer 2026; 3,071 registrants, 700+ games, 14 prizes), pasted by the user; my own fetches of Devpost and Reddit were refused.

- **Overall winner (name not in the paste)** — a poster sets an absurd problem, viewers draw inventions with a marker and built-in stickers, top-voted ones show on a board in the same post. React + Devvit. Lesson: the player leaves a *thing others want to look at*; funny; everything in one post; creation friction driven to zero (10,000 built-in stickers).
- **Reddictionary** — someone proposes a word; definitions and photos are submitted *as Reddit comments* and ranked *by Reddit upvotes*; the winner becomes a permanent searchable entry; installable in any subreddit. Lesson (author's words): "design around Reddit itself instead of treating it like a generic host."
- **TinTen** — user-made rhythm levels, playable inline in the feed with a single tap; safe mode and hard mode; built-in drawing tool keeps one art style. Lesson: lower the creation barrier so ordinary users make something good.
- **Cattack!** (Best Use of Phaser) — cat-collecting card battles, hand-drawn pixel art, daily booster pack, collection book, shop, asynchronous challenges. Solo, one month, pivoted mid-way from a space runner.
- **Gradient Descent** (honourable mention) — write the equation a ship flies along; 30 campaign levels, editor, a daily official level with a streak, per-level leaderboard (stars, time), solution path shared as a GIF in comments. Built with AI coding tools, listed openly.
- **Miirps** (very likely the retention prize) — virtual pets plus asynchronous auto-battles. Every battle is a Reddit post that becomes a replay; the post stores only seed + teams + ENGINE VERSION and the client re-runs the same engine; "Battle of the Day" auto-reposts the most dramatic fight with a funny title built from player-written catchphrases; best houses ranked by real Reddit upvotes; loops silently in the feed like a GIF until first tap; all art drawn in code from the author's own sketches. States plainly: **"Reddit locks the webview to portrait"** — they added a setting that rotates the whole game 90 degrees.

Reddit's own brief for that hackathon (via Phaser's announcement): wants games that "turn the comment section into part of the gameplay, create inside jokes, spark community problem-solving, or generate recurring content"; as close to launch-ready as possible; good mobile experience noticed. Does not want: obvious AI slop; and has seen too many space shooters, Wordle clones, simple platformers, trivia.

What this means for The Long Delivery: portrait is settled (the webview is locked to it). A delivery must be a replayable thing stored as tool places + throw + engine version; solutions posted as comments and ranked by upvotes; a "Delivery of the Day" auto-post; players write the letter's words and those words become titles; players set problems; a personal album of stamps and unlocked parts.

More winners pasted by the user (same hackathon):
- **Left for Loot** — extraction action RPG in Unity/WebGL, 112 items, daily rotating shop, shared hub; almost no shipped community features. Proudest of the first-time experience (intro, tutorial, first boss). Says three times it must not feel like an "AI-slop" game. Lesson: a polished, deep single-player loop with strong onboarding also wins; "AI slop" is the insult of this scene.
- **Echoic** — daily tap-ripple puzzle; every daily secretly has a second, rule-broken version behind a skull icon; roguelike story mode; talking pixel character drawn in code; level builder whose submissions the server re-solves and rejects if unsolvable; all sound synthesized with Web Audio; one seeded engine shared by server and client. "Every level is mathematically solvable ... with a known true par." "One game, two audiences." Its write-up is organised under the prize names: Hook / Retention Mechanic #1.. / User Contribution.
- **Myndrot** (honourable mention) — seeded run bound to a Reddit post so the leaderboard per post is fair; one-click share of the result as a comment with a table; two leaderboards for two ways to play; night-run modifiers. Stance stated in the write-up: AI for code, humans for art, audio and the write-up.
- **Hearthvale** (honourable mention) — one persistent village per subreddit. "The game talks back into the subreddit": milestones post as comments, one-tap share-to-comments, level titles become user flair, a daily auto-post, moderator settings, a shared r/place-style mural. Onboarding rebuilt three times (spotlight tour); cut two finished systems after playtests. "Feed-first design is its own discipline ... every retention hook worked better shown than explained." Built a local mock server so the game runs outside Reddit. Uses CC0 art.
