# Second Guess

A tiny daily puzzle that plays fair… mostly. Every day, one level. The rules
may lie, the UI may lie, and your first instinct definitely will.

Built on Reddit's Developer Platform (Devvit Web) for **Reddit's Game of the
Day Hackathon 2026**.

## How to play

Open today's Second Guess post and do what the instruction says. Or rather:
figure out what it *actually* wants. Every level hides one counter-intuitive
twist:

- The ✕ on that ad is never going to let you tap it.
- The two pictures really are identical — the prompt itself is the puzzle.
- Lighting the fifth bulb always knocks out another one. Bulbs, however, are
  portable.
- The green button is not the one that says GREEN.
- And sometimes — rarely — the rules tell the truth. That's the cruelest
  trick of all.

After you solve a level you see the global damage report: how many players hit
a twist today, the average number of twists, and your daily streak.

## Trick families

Levels rotate through five families so you can never settle into one kind of
suspicion:

| Family | The lie |
| --- | --- |
| The UI lies | Buttons, ads and loading bars are props |
| The prompt is a prop | The instruction text is part of the level |
| Physics betrayal | Objects obey rules nobody agreed to |
| Brain trap | Classic cognitive traps (Stroop and friends) |
| Meta twist | When you expect a lie, the truth is the trap |

## Architecture

- `src/client` — React 19 webview. Each level is a self-contained module
  implementing a shared `LevelDef` contract (`instruction`, `Stage`, hint
  rules). The engine (`game.tsx`) owns twists, toasts, hints, results.
- `src/server` — Serverless Hono endpoints: `/api/today` (level calendar,
  streak, stats) and `/api/solve` (global counters via Redis).
- Scheduler — a daily cron (`/internal/scheduler/daily-post`) creates the
  day's post automatically and pins the level calendar in Redis.

## Development

```sh
npm install
npm run dev        # devvit playtest (requires devvit login)
npm run test:types # typecheck
npm run lint
npm run build
```

Requires Node 24+.
