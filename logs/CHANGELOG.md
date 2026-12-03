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
