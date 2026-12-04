# Pigeon Post

A daily one-tap arcade game for Reddit, built on Devvit Web.

Every day the post office opens in a different place, and every place has its own physics. A carrier pigeon throws ten letters. Each one is about to miss. You get one tap per letter to save it.

- App: https://developers.reddit.com/apps/pigeon-post
- Demo subreddit: https://www.reddit.com/r/pigeon_post_dev

## How to play

1. Open the day's post and tap it. The pigeon throws the first letter by itself.
2. Tap once while the letter is in the air. What the tap does depends on the place (see below).
3. The letter has to land in an open pigeonhole. A pigeonhole shuts when it is filled; when all five are full they reopen.
4. Ten letters make a round, about a minute. Deliveries in a row build a combo. A round earns up to three postmarks, and a gold seal for ten out of ten.

On the first two letters of a round a gold line shows where a tap would send the letter. After that you are on your own.

## The places

| Place | What one tap does | What gets in the way |
|---|---|---|
| Chang'an, Tang China, 750 | Opens an umbrella; the wind carries the letter | Gusts, shutters that close, a brazier's hot air |
| The Lagoon, Venice, 1500 | Blows a bubble that rises; the tide carries it | A tide that turns, a grouper that eats mail |
| The Moon | Fires a jet | Low gravity, no air, a magnet ring |
| The Star Ring | Switches on a magnet; the turning wheel swings the letter in | Nothing falls, the hatches narrow |

The place changes with the date, and the ten throws of a day are the same for every player, so a day's board is a fair comparison. A first-time player starts with a warm-up round in Chang'an.

## What makes it a Reddit game

- **One post a day.** A scheduled job makes the day's post; the post's card shows that day's place in motion.
- **A board the server referees.** The client sends only the ten tap moments. The server replays them with the same rules and stores what it computes, so a score cannot be invented.
- **A shared post office.** Each player's best round of the day adds to a community count with staged goals.
- **Something to say.** A result card with a title earned by how you lost your letters, a line you can write on your letter, and a daily question pinned under the post.
- **A stamp album.** One stamp per place, postmarks, a streak.

## How it is built

- `src/game/rescue.ts`: the rules. Deterministic, fixed time step, no randomness at play time. The same file runs in the browser and on the server.
- `src/game/rescueRecord.ts`, `src/game/rescueCommunity.ts`: the calendar, the referee's replay, share text, community goals and questions.
- `src/proto/rescue.ts`: the page. Canvas 2D; every picture is drawn in code, there are no image files.
- `src/proto/scenes/`: one painted scene per place.
- `src/server/`: Hono routes on Devvit, Redis for boards, rounds and counts, a scheduler job for the daily post.
- `src/client/pigeon.ts`: fits the page to a Reddit post.
- `tools/rescue-check.mjs`: the fairness check. For every place, every letter and every set of open pigeonholes it proves there is a window of tap times that delivers, and that the server's replay agrees with the page.

## Run it

Node 24 or newer.

```sh
npm install
npm run test:types      # TypeScript
npm run lint
npm run test:unit       # server tests against a fake Redis
node tools/run-ts.mjs tools/rescue-check.mjs   # fairness, difficulty ladder, referee
npm run dev             # devvit playtest in your own test subreddit
```

A standalone page for trying the game outside Reddit: `node tools/build-rescue.mjs out.html --maps`.

## How it was made

Designed and directed by Xiaoxuan Su. The code and the code-drawn art were written with Claude Code (Anthropic) working as builder and critic agents under the owner's direction: every idea went to judge agents before it was built, and the owner's own playtests had the last word. Reference pictures for the scenes were generated with an image model and used only as painting references; nothing from them ships in the game. The working log is `STATUS.md`.

## Licence

BSD-3-Clause, see `LICENSE`.
