# Devpost text description (check every claim against the uploaded build before submitting)

## Pigeon Post

**Ten letters. One tap each. A different place, with different physics, every day.**

### What it is

Pigeon Post is a one-minute daily arcade game that lives in a Reddit post. A carrier pigeon throws ten letters. Every letter is about to miss. You get exactly one tap per letter to save it, and what that tap does depends on where the post office is today.

There are six places, one a day, and each is a different game with the same single tap:

- **Chang'an, 750:** the tap opens an oil-paper umbrella and the wind carries the letter to the tower.
- **Atlantis:** the pigeon rides a diving bell and a jellyfish carries the bottle. The tap lets it go, and you have to lead the swimming scallops and read the rip current.
- **Steam City, 1850:** the mailboxes ride a running machine with their lids shut. The tap snaps every lid open for a blink, so you snap as the letter meets a mouth.
- **Beat City, 1989:** a pinball table made of a street. The record sleeve bounces on the speakers on the beat, and the tap flips two skateboards. The pad it is on chooses the instrument.
- **The Moon, 2069:** the tap fires a jet. No air, slow fall.
- **The Star Ring, 2150:** nothing falls. The tap switches on a magnet and a turning wheel swings the letter in.

Targets shut as they fill, so the aim keeps changing through a round. The first two letters show a gold preview. After that there is no prediction of any kind: it is your eye and your timing.

### Daily content

- The place changes every day at 00:00 UTC, on a six-day rotation that goes from the gentlest place to the hardest.
- The day's ten throws come from the date, so they are the same for every player and different on each visit to a place.
- Every place has its own painted scene, its own courier in the dress of that age, its own stamp and its own story to earn.
- A stamp album, postmarks and a streak give a reason to come back for each place. A seventh place, the Lagoon of Venice, is a bonus map in the album.

### Reddity

- **One post a day, and one that is always today.** A scheduled job makes the day's post. A pinned post always plays today's place, so there is one link to share.
- **A board nobody can fake.** The client sends only the ten tap moments. The server replays them with the same deterministic rules and stores the score it computes itself.
- **The Living Postcard.** Every letter anyone delivers today counts toward five shared levels, and each level wakes more of the day's painting: in Chang'an the gates open, the street fills, the lamp trees and the great lamp wheel light up. The first letter of the day is already a level, so a handful of players can wake the whole place. A chronicle names the players whose letters crossed each level, and the app keeps it in the pinned comment.
- **Rescue My Letter.** Letters you lose are filed at a Lost Letter Office. Another player is offered one after their own round: one throw, the same open targets, your failed path drawn in grey. If they deliver it, you find a "Delivered by a stranger" postmark next time, and they are on the way to the title Letter Guardian.
- **Something to say.** The result card gives a title by how you lost your letters, you can write one line on your letter for the board, the result posts as a comment in one tap, and each day's question is pinned under the post.
- **Flair.** A player can wear their best stamp as user flair.

### Polish

- All art is drawn in code on a canvas. There are no image files in the game.
- Every scene moves with the rules' own clock: belts, gears, tides and speakers are where the referee says they are.
- The game plays inside the post in the feed and full screen, on phone and desktop, with or without sound.

### How it was built

Devvit Web, TypeScript, a Hono server, Redis, the scheduler. The rules are one deterministic module shared by the browser and the server, at a fixed time step. A fairness check proves, for every place, every letter and every set of open targets, that there is a window of tap times that delivers: 310 cases per place, and every day of the first nineteen days of the calendar.

Designed and directed by Xiaoxuan Su. The code and the code-drawn art were written with Claude Code under the owner's direction.

### Links

- App: https://developers.reddit.com/apps/pigeon-post
- Demo subreddit: https://www.reddit.com/r/pigeon_post_dev
- Demo post (always today's place): TO FILL IN once the pinned post is made
- Repository: https://github.com/xiaoxuansu/pigeon-post
