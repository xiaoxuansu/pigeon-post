# Devpost text description (check every claim against the uploaded build before submitting)

## Pigeon Post

**Ten letters. One tap each. A different place, with different physics, every day.**

### Inspiration

A letter is the smallest thing that can cross the largest distance. Somebody writes it, and then it is out of their hands: it depends on wind, on water, on strangers.

Pigeon Post started from that moment, the second when a letter is in the air and about to miss. I wanted a game that is only that second. One tap, and a letter that was lost gets home.

The places came from asking where letters have always been waited for. A lantern night in Chang'an, with a family letter still on the road. A sunken city where someone is still waiting for news from land. An engine house, a street with its music turned up, a base on the Moon where a letter from Earth is the most precious thing on the shelf. The post changes its clothes in every age; the waiting is the same.

And a post office is never one person. That is why the game ends up being about other people: a stranger can pick up the letter you dropped and deliver it for you, and every letter anyone delivers lights one more lamp in the same city. On Reddit, a daily game is a place people come back to together. I wanted that place to get a little brighter each time someone did.

### What it is

Pigeon Post is a one-minute daily arcade game that lives in a Reddit post. A carrier pigeon throws ten letters. Every letter is about to miss. You get exactly one tap per letter to save it, and what that tap does depends on where the post office is today.

The post office travels: through ages, across the world and off it. Every place it stops at is a different game played with the same single tap. These are the places open in the current build, and the route keeps growing:

- **Chang'an, 750. Physics: wind.** Gusts push the letter sideways and a brazier's hot air lifts it. The tap opens an oil-paper umbrella, and from then on the letter goes where the air goes.
- **Atlantis. Physics: water.** Everything sinks slowly, the targets swim, and a rip current carries anything that falls through it. The pigeon rides a diving bell and a jellyfish holds the bottle; the tap lets go, so you drop ahead of a scallop and allow for the rip.
- **Steam City, 1850. Physics: a machine that never stops.** Plain gravity, but every mailbox rides a belt, a gear arm or a piston, with its lid shut. The tap snaps all the lids open for a blink; the letter is caught only if it meets a mouth in that blink.
- **Beat City, 1989. Physics: the beat.** A street built as a pinball table. The record sleeve bounces off the speakers on every half beat and rolls down a skateboard flipper. The tap flips the boards, and the pad the sleeve is on chooses the instrument.
- **The Moon, 2069. Physics: low gravity and no air.** A letter falls at a quarter of the speed it does in Chang'an; nothing slows it down and nothing blows it back. The tap fires one jet.
- **The Star Ring, 2150. Physics: no gravity at all.** A letter keeps the speed and direction it was thrown with. The tap switches on a magnet, and a turning wheel swings the letter in.

The limits always come from the place itself: what the air, the water, the machine or the lack of gravity allows there. You cannot do on the Moon what you did in Chang'an, and that is the point.

Each new place is a new set of physics, a new painted scene and a new judgement to learn, built on one shared set of rules, so the route can keep adding stops.

Targets shut as they fill, so the aim keeps changing through a round. The first two letters show a gold preview. After that there is no prediction of any kind: it is your eye and your timing.

### Daily content

- The place changes every day at 00:00 UTC. The route runs from the gentlest place to the hardest and round again, and a new place joins the route as it is finished.
- The day's ten throws come from the date, so they are the same for every player and different on each visit to a place.
- Every place has its own painted scene, its own courier in the dress of that age, its own stamp and its own story to earn.
- A stamp album, postmarks and a streak give a reason to come back for each place. The Lagoon of Venice is already waiting in the album as a bonus stop.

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

### What was hard

- **One tap, a different game in every place.** Each place had to ask a judgement none of the others ask, and several first versions were thrown away because the tap removed the judgement or the game did not play the way its picture looked.
- **Fair without a forecast.** After the second letter nothing is predicted, so every letter has to be provably deliverable. The fairness check became part of the design: a place is not finished until it passes.
- **A community feature that works with five players.** A shared goal that needs a thousand people is an empty bar on a new subreddit. The Living Postcard starts with the very first letter of the day.

### What is next

More places. The rules were built so that a new place is one new piece of physics plugged into the same game, and the list of places letters have been waited for is long. Next on the route is the Wormhole Post Office, where a letter leaves one corner of the picture and arrives at another. After that, places chosen for what their physics would do to a letter: a desert caravan post where a sandstorm crosses the route, a polar station where everything slides, a lighthouse in a gale, and wherever the community asks the pigeon to fly.

### Links

- App: https://developers.reddit.com/apps/pigeon-post
- Demo subreddit: https://www.reddit.com/r/pigeon_post_dev
- Demo post (always today's place): TO FILL IN once the pinned post is made
- Repository: https://github.com/xiaoxuansu/pigeon-post
