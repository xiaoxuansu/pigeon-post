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
