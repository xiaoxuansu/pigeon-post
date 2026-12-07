# Devpost text description, short version (about 800 words; the full one is DEVPOST_DESCRIPTION.md)

## Pigeon Post

**Ten letters. One tap each. A different place, with different physics, every day.**

### Inspiration

A letter is the smallest thing that can cross the largest distance. Somebody writes it, and then it is out of their hands: it depends on wind, on water, on strangers.

Pigeon Post is the second when a letter is in the air and about to miss. One tap, and a letter that was lost gets home. The places came from asking where letters have always been waited for; the community part came from the fact that a post office is never one person.

### What it does

A carrier pigeon throws ten letters by itself, and every throw is a miss. You get one tap per letter to rescue it. There is no aiming, no second tap, no drag: the whole game is deciding when. Five targets shut as they fill, so each delivery changes where the next letter can go. The first two letters show a gold preview; after that nothing is predicted. A round takes about a minute.

What the tap does depends on where the post office is today. Each place is one small story, one kind of physics, and one limit that physics puts on you:

- **Chang'an, 750. Wind.** A soldier's letter home on lantern night. The tap opens an oil-paper umbrella, and then the letter goes where the air goes. You cannot steer; you choose the moment you hand it to the wind.
- **Atlantis. Water.** A letter for a city that sank before it could be answered. The tap drops a bottle onto swimming scallops, so you drop ahead of them, and a rip current carries it sideways.
- **Steam City, 1850. A machine that never stops.** Plans for an inventor. The mailboxes ride belts, gears and a piston with their lids shut. The tap snaps every lid open for one blink.
- **Beat City, 1989. The beat.** A demo record for a band nobody knows yet. The street is a pinball table; the sleeve bounces on every half beat, and the tap flips two skateboards. The pad it is on chooses the instrument.
- **The Moon, 2069. Low gravity, no air.** A child's birthday card for an astronaut. The tap fires one jet, and after it the letter only coasts.
- **The Star Ring, 2150. No gravity.** The archive where every delivered letter is kept. The tap switches on a magnet, and a turning wheel swings the letter in.

These are the places open in the current build. The route is made to grow: a new place is one new piece of physics plugged into the same rules.

### Daily content

- The place changes every day at 00:00 UTC, from the gentlest to the hardest and round again.
- The day's ten throws come from the date: the same for every player, different on every visit.
- Each day has a question in the place's own voice ("If you could write to someone a thousand years ago, what would you say?"), pinned under the post.
- One stamp per place, each with its story; postmarks, a gold seal, a streak.

### Reddity

- **The Living Postcard.** Every letter anyone delivers today wakes the day's painting through five shared levels, at 1, 4, 10, 20 and 35 letters. In Chang'an the gates open, the street sings, the lamp trees and the great lamp wheel light up. The first letter of the day is already a level, so five players can wake a whole place. Your own letters light lamps of your own, the player who crosses a level is named, and the chronicle is kept in the app's pinned comment.
- **Rescue My Letter: a stranger delivers what you dropped.** A lost letter is not the end of it. The letters you lose are filed at a Lost Letter Office, and after their own round another player is asked: "u/someone lost letter 7 in Chang'an. Save it?" They get the very same throw, in the same place, with the same targets open, and your failed path drawn in grey as a warning. One tap, three tries, no preview. The server replays the save before it counts, and the first save wins. Next time you open the game there is a slip waiting: DELIVERED BY A STRANGER, with their name, and a blue postmark in your album. Your own score never changes; what changes is that somebody you have never met finished your delivery. Three rescues make a player a LETTER GUARDIAN.
- **A board nobody can fake.** The client sends only the ten tap moments; the server replays them with the same rules and stores the score it computes.
- **Something to say.** A title for the way you lost your letters (Certified Fish Feeder, Gravity Victim), a line to write on your letter, a one-tap result comment, user flair from your best stamp.
- **One post a day, and a pinned one that is always today.**

### How it was built

Devvit Web, TypeScript, a Hono server, Redis, the scheduler. The rules are one deterministic module shared by browser and server. All art is drawn in code on a canvas: there are no image files in the game. A fairness check proves that every letter of every day can be delivered, for every set of open targets.

A project by Xiaoxuan Su and Crystal Wang. Code and code-drawn art written with Claude Code under the team's direction.

### What is next

More places, chosen for what their physics would do to a letter: a wormhole post office, a desert caravan post in a sandstorm, a polar station where everything slides.

### Links

- App: https://developers.reddit.com/apps/pigeon-post
- Demo subreddit: https://www.reddit.com/r/pigeon_post_dev
- Demo post (always today's place): https://www.reddit.com/r/pigeon_post_dev/comments/1yeumom/pigeon_post_always_todays_letter_a_new_place/
- Repository: https://github.com/xiaoxuansu/pigeon-post
