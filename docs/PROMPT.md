# Second Guess — Master Prompt

_Structure adapted from Shikhar's (@xikhar) pixel-metroidvania workflow prompt:
research → locked references → tool-building → builder/critic rounds → status
tracking. Rewritten for a daily trick-puzzle game on Reddit._

---

Build a high quality complete daily counter-intuitive trick-puzzle game on
Reddit's developer platform. Every day the whole subreddit falls into the same
trap together, then argues about it in the comments.

**Platform and constraints:** It must run as a Devvit Web interactive post
(React webview client + serverless Hono server + Redis). The webview blocks all
external requests: no CDNs, no runtime image generation — every font and asset
ships in the bundle. No game engine, no sprite files: all art is procedural
pixel data (character grids rendered as SVG rects, crispEdges). Server requests
cap at 30s / 4MB; daily content rotates via a cron scheduler. You need to
invent all the code to make and run the game great.

**First part: Research.** It is a trick-puzzle daily, so research what makes
tricks fair and what makes dailies social. Study Brain Out and its family for
trick taxonomy, Wordle for daily ritual mechanics, The Impossible Quiz for
stakes, viral one-mechanic games (Dialed, Poly Bridge, What the Golf) as
parody material. Research every prior Reddit hackathon winner and verify the
niche is empty before building anything; never duplicate an existing entry.
Rules that must come out of research and stay true: fair-in-hindsight (the
clue was always visible), failure-is-the-clue (every fail message teaches),
reward fiddling (everything touchable reacts), escalate the lie, one physical
interaction grammar across all levels.

**Second part: Reference & Design.** Lock a small world bible first and treat
it as the source of truth; every new level is generated against it and
verified against it:

- **Stage:** warm paper diorama, dot-grid floor line, per-level ambience tint.
- **Pixels:** shared toybox palette in `src/client/pixel/palette.ts`; single
  darkest outline `#2f2318`; top-left light; no pillow shading; props get
  faces and contact shadows. Display face: Pixelify Sans, self-hosted.
- **Mascot:** Red Herring — an orange cat (the name is also lying). Folded
  left ear, half-shut unimpressed eyes, one lavender sock that matches the
  sock under the lock level's mat. He cameos in every level and never helps.
- **Voice:** one dry self-deprecating narrator ("we all fell for it"); every
  fail line must be quotable as a comment; never mock the player personally.
- **Trick families (pick one per level):** The UI lies / The prompt is a prop /
  Physics betrayal / Brain trap / Meta twist. New levels prefer the empty
  fourth-wall lane: fake Reddit chrome inside our own webview only.

Design each level as data before code: the lie, the visible-in-hindsight clue,
the decoys with their lines, the secret rule, par, and the two-stage hints.

**ENGINE:** Naive procedural pixel system, lightweight and extendable —
`PixelSprite` (grid → merged SVG rects), `LevelDef` contract
(instruction/Stage/hints/par), levels-as-data for the community editor. Build
tools to make the process easier and upgrade them when they underperform:
the grid-width validator, the headless-Chrome screenshot loop (500px min-width
gotcha, `frame400.html` for true mobile width, `game.html#<id>` deep links,
`--force-dark-mode`), and the CDP pointer driver that replays full solves
(drag, carry, tap) end to end.

**Building phase:** Fan out builder work and critic review in repeated
build → review rounds. Builders produce levels/sprites/UI; critics verify
strictly against the locked references across metrics: style (palette, outline,
silhouette), fairness (clue visible before the aha), feel (drag physics,
spring-back, juice), difficulty (par reachable, hints gated, no zero-fail
stalls), and copy (quotable, on-voice). Diagnose after each round, fix in the
next, revert any change that makes things worse. Maintain `docs/STATUS.md` as
the global status file along with git history so the entire change history
survives context compaction; read and write it at every round boundary. Go
back to research if builders are stuck or references are lacking.

**Ship phase (daily game specific):** The game is only alive on Reddit:
`devvit login` → playtest on a real post → demo subreddit (<200 members) →
early community seeding for judge-visible traction → <1 min video → Devpost
submission that differentiates explicitly from nearest neighbors. The content
flywheel is the community editor: constrained primitives, author must solve
their own level before publishing, and every community level earns a public
"fooled X%" score.
