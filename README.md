# Pigeon Post

A daily one-tap arcade game for Reddit, built on Devvit Web.

Every day the post office opens in a different place, and every place has its own physics. A carrier pigeon throws ten letters. Each one is about to miss. You get one tap per letter to save it.

- App: https://developers.reddit.com/apps/pigeon-post
- Play it (this post always plays today's place): https://www.reddit.com/r/pigeon_post_dev/comments/1yeumom/pigeon_post_always_todays_letter_a_new_place/
- Demo subreddit: https://www.reddit.com/r/pigeon_post_dev

## How to play

1. Open the day's post and tap it. The pigeon throws the first letter by itself.
2. Tap once while the letter is in the air. What the tap does depends on the place (see below).
3. The letter has to land in an open target (a pigeonhole, a scallop, a mailbox, an instrument: it depends on the place). A target shuts when it is filled; when all five are full they reopen.
4. Ten letters make a round, about a minute. Deliveries in a row build a combo. A round earns up to three postmarks, and a gold seal for ten out of ten.

On the first two letters of a round a gold line shows where a tap would send the letter. After that nothing is predicted: you are on your own.

## The places

| Place | What one tap does | What gets in the way |
|---|---|---|
| Chang'an, Tang China, 750 | Opens an oil-paper umbrella; the wind carries the letter | Gusts, shutters that close, a brazier's hot air |
| Atlantis | Lets go of the bottle a jellyfish is carrying | The scallops swim, so you drop ahead of them; a rip current carries the bottle sideways |
| Steam City, 1850 | Snaps every mailbox lid open for a blink | The machine never stops; the blink is shorter while more boxes are empty |
| Beat City, 1989 | Flips two skateboard flippers on a pinball table | The pad under the sleeve chooses the instrument; the DJ cuts one instrument's light |
| The Moon, 2069 | Fires a jet | Low gravity, no air, a magnet ring |
| The Star Ring, 2150 | Switches on a magnet; the turning wheel swings the letter in | Nothing falls, the hatches narrow |

These are the places open in the current build; the route is made to grow, and more places are on the way. The place changes every day at 00:00 UTC, along the route from the gentlest to the hardest and round again. The ten throws of a day come from the date and are the same for every player, so a day's board is a fair comparison. A first-time player starts with a warm-up round in Chang'an. Any place can be practised from MAPS; only today's place counts for the board. The Lagoon (Venice, 1500: a bubble on the tide) is a bonus map there.

## What makes it a Reddit game

- **One post a day, and one that is always today.** A scheduled job makes the day's post; the post's card shows that day's place in motion. A moderator can make one pinned post that always plays today's place.
- **A board the server referees.** The client sends only the ten tap moments. The server replays them with the same rules and stores what it computes, so a score cannot be invented.
- **The Living Postcard.** Every letter delivered today counts toward five shared levels (1, 4, 10, 20 and 35 letters), and each level wakes more of the day's painted scene. A chronicle names the players whose letters crossed each level, on the page and in the app's pinned comment.
- **Rescue My Letter.** Lost letters are filed at a Lost Letter Office. After their own round another player is offered one: one throw, the same open targets, the owner's failed path in grey. The server referees the save; the owner gets a "Delivered by a stranger" postmark.
- **Something to say.** A result card with a title earned by how you lost your letters, a line you can write on your letter, a one-tap comment with your result, and a daily question pinned under the post. Players can report a line; moderators can remove one.
- **A stamp album.** One stamp per place, postmarks, a streak, and your best stamp as user flair if you ask for it.

## How it is built

- `src/game/rescue.ts`: the rules. Deterministic, fixed time step, no randomness at play time. The same file runs in the browser and on the server.
- `src/game/rescueRecord.ts`, `src/game/rescueCommunity.ts`: the calendar, the referee's replay, share text, community goals and questions.
- `src/proto/rescue.ts`: the page. Canvas 2D; every picture is drawn in code, there are no image files.
- `src/proto/scenes/`: one painted scene per place, and what each community level adds to it.
- `src/server/`: Hono routes on Devvit, Redis for boards, rounds and counts, a scheduler job for the daily post.
- `src/client/pigeon.ts`: fits the page to a Reddit post.
- `tools/rescue-check.mjs`: the fairness check. For every place, every letter and every set of open targets it proves there is a window of tap times that delivers (310 cases per place, and every day of the calendar's first nineteen), and that the server's replay agrees with the page.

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

A project by Xiaoxuan Su and Crystal Wang. The code and the code-drawn art were written with Claude Code (Anthropic) working as builder and critic agents under the team's direction: every idea went to judge agents before it was built, and the team's own playtests had the last word. Reference pictures for the scenes were generated with an image model and used only as painting references; nothing from them ships in the game. The working log is `STATUS.md`.

## Licence

BSD-3-Clause, see `LICENSE`.
