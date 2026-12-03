# STATUS — Par Avion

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
| World in writing | v1.1 (eras + era launchers), **awaiting user lock** — `docs/design/WORLD.md` (5 postmarks 1300 BCE→2150, 25 addresses) |
| Main reference | 7 candidates in `refs/candidates/` (`main_a1..a3` abyss hand-throw, `main_b1..b2` harbour, `main_c1..c2` abyss with era launcher) — **awaiting user pick**; lead recommends `main_c2` |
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
