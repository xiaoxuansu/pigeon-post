# STATUS — Second Guess

Global build-state file (Shikhar-workflow). Every work round reads this first
and appends its outcome. Deadline: **Dec 8, 2026, 6:00 pm PT** (Devpost).

## Locked references (do not drift)

- World bible & master prompt: `docs/PROMPT.md`
- Palette/outline: `src/client/pixel/palette.ts`, outline `#2f2318`
- Mascot canon: Red Herring (folded ear, lidded eyes, lavender sock, cameos)
- Voice: dry self-deprecating "we"; fail lines must be quotable
- Design rules: fair-in-hindsight, failure-is-the-clue, one physical grammar

## Shipped (as of 2026-12-02)

- 12 levels: ad (scrubber), difference (bait flower), bulbs, mix-green,
  plug+switch, banner bridge, lock (face), elephant (door two-beat), cups,
  fence, color (Herring's eyes), drone (carry the fragile box)
- Par system; two-stage hints (delayed); global stats + streak (Redis)
- Pixel system: PixelSprite, props library, Cameo component
- Tooling: width validator, screenshot loop, CDP solve driver
- Artifact demo v18 (shared, anyone with link); repo pushed through drone level

## In progress — Round: community level editor (MVP)

- [x] `src/shared/userLevels.ts` — data model + validation + cast-free parser
- [x] shared API types (publish/list/result)
- [x] server routes: POST/GET /api/levels, POST /api/levels/:id/result
- [x] client `UserStage` interpreter (props + 4 secret rules)
- [x] client editor panel (props → arrange → lies → rule → playtest gate →
      publish; offline mode disables publish)
- [x] game.tsx integration (workshop view + entry button) + CSS
- [x] build, screenshot round, CDP gate-flow round (verified), artifact v19

## Blocked / user-side

- `devvit login` + real-post playtest (needs user's Reddit account)
- Devpost registration; demo subreddit creation
- <1 min video (plan: AI-assisted per Shikhar workflow)

## Round log

- 2026-12-02: adopted Shikhar workflow (PROMPT.md + this file). Editor round
  started: shared model written.
- 2026-12-02 (round end): editor MVP complete. Critic rounds: screenshots of
  list/edit views; CDP flow proved the playtest→verified→publish gate.
  Remaining for editor: server-side smoke on real Devvit (needs login),
  seed levels, surface community levels in daily flow.
