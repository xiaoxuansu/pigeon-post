# Devpost text description (draft; check every claim against the uploaded build before submitting)

## Pigeon Post

**Ten letters. One tap each. A different place, with different physics, every day.**

### What it is

Pigeon Post is a one-minute daily arcade game that lives in a Reddit post. A carrier pigeon throws ten letters toward a post tower. Every letter is about to miss. You get exactly one tap per letter to save it, and what that tap does depends on where the post office is today:

- **Chang'an, 750:** the tap opens an umbrella and the wind carries the letter.
- **The Lagoon, Venice 1500:** the tap blows a bubble that rises, and the tide carries it.
- **The Moon:** the tap fires a jet. No air, slow fall.
- **The Star Ring:** nothing falls. The tap switches on a magnet and a turning wheel swings the letter in.

Pigeonholes shut as they fill, so the target keeps changing. The first two letters show a gold preview line; after that it is your eye and your timing.

### Daily content

The place changes with the date, and each place has its own painted scene, its own dressed courier and its own stamp. The day's ten throws are the same for everyone. A stamp album and a streak give a reason to collect every place.

### Reddity

- A scheduled job makes one post a day; the post's card shows that day's place in motion.
- The board is refereed by the server: the client sends ten tap moments, the server replays them with the same deterministic rules.
- A shared post office counts every courier's best round toward staged community goals.
- The result card gives a title by how you lost your letters ("Certified Fish Feeder"), and the day's question is pinned under the post so results and answers gather in one thread.

### How it was built

Devvit Web, TypeScript, a Hono server, Redis. The rules are one deterministic module shared by browser and server. All art is drawn in code on a canvas: there are no image files in the game. A fairness check proves, for every place, letter and set of open pigeonholes, that a delivering tap exists.

Designed and directed by Xiaoxuan Su; code and code-drawn art written with Claude Code under the owner's direction.

### Links

- App: https://developers.reddit.com/apps/pigeon-post
- Demo subreddit and post: https://www.reddit.com/r/pigeon_post_dev
- Repository: https://github.com/xiaoxuansu/pigeon-post
