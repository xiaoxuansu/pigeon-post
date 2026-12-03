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
| World in writing | v0 drafted, **awaiting user lock** — `docs/design/WORLD.md` (5 routes, 25 addresses) |
| Main reference | **blocked** — `main-ref/PARAVION.jpg` does not exist yet |
| Reference generation | **blocked on fal MCP** — plan and prompts ready in `refs/REFERENCE_PLAN.md` |
| Engine & tools | not started (by design: references come first) |
| Build rounds | not started |

## Locked references

None yet. `refs/locked/` is empty.

## Blocked / user-side

1. Connect fal MCP (image, video, sound models).
2. Approve or correct the world bible.
3. Pick the main reference from the candidates once generated.
4. Confirm multi-agent build rounds are OK to run (cost).
5. Say whether this ships to the Reddit hackathon (deadline Dec 8, 6 pm PT);
   if yes: `devvit login`, Devpost registration, demo subreddit.

## Tools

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
