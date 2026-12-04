# Pigeon Post: eight community mechanics (owner's proposal, 2026-12-04)

Transcribed from the owner's pasted note (its section 1 was not in the paste; numbers in its mock-ups are invented demo data).

## The eight

1. GLOBAL POST OFFICE (the owner's first wish). Every player's ten letters add to the day's community post office. As everyone delivers, the scene changes. Mock-up: "THE WORLD IS WAITING · Light Up Chang'an · 6,842 / 10,000 letters · 68 % · your share: 8 letters · 1,024 couriers". A goal per world: Atlantis wake the sleeping sea civilisation; Chang'an light the whole city's lanterns; Steam City start the great clock tower; Beat City finish one piece of music together; Moon open the link between Earth and Moon; Galactic City open the star festival; Wormhole Post Office open the gate to next week. "Not everyone scores well, but everyone adds to the world." Community progress changes only the shared scenery and celebration rewards; it never changes the day's physics and never locks anyone out.
2. THE COMMUNITY DECIDES TOMORROW. After the round, a vote on tomorrow's special event (e.g. for Chang'an: night of great wind = gust challenge; ten thousand lamps = hot-air challenge; dragon festival = moving obstacle). The seven ages stay in fixed order; the vote picks the variation inside one. In-game vote, not Reddit upvotes.
3. RESCUE MY LETTER. A failed letter can be shared to the day's post as a challenge; others try it with exactly the same start and physics. If someone saves it, the original player gets a co-op postmark "Delivered by a Stranger". The original score stays as it was. The owner thinks this the most original: it uses the deterministic rules, needs no live multiplayer, and turns strangers' kindness into story.
4. GHOST PATHS. Share the record of a round; others watch the path and try to match or beat it.
5. THE DAILY POSTCARD QUESTION, in the comments of the daily post (no chat system in the game): Atlantis "if a lost civilisation left one sentence, what would it be?"; Chang'an "if you could write to someone a thousand years ago, what would you say?"; Steam City "which invention would you take back to the industrial age?"; Beat City "which song is your youth?"; Moon "what do you miss most after leaving Earth?"; Galactic City "what gift from Earth would you give an alien?"; Wormhole "what would you write to your past self?". With the author's permission and moderation, good answers may later become letters in the game.
6. A FUNNIER SHARE CARD: not a cold 8/10. "PIGEON POST · DAILY #028 · FRI · LUNAR DELIVERY · 9 / 10 · Intergalactic Intern · ✓✓✓✓✓✓✓×✓✓ · One letter accidentally went to Mars." Titles by the way you failed: Intergalactic Intern, Gravity Victim, Certified Fish Feeder, Professional Wrong Address, Pigeon of the Century. A perfect round is worth sharing; so is a failure.
7. A COURIER IDENTITY: dress and titles earned per map; optional subreddit user flair (Tang courier, deep-sea courier, street courier, star courier); honours such as Letter Guardian for rescuing ten letters of others.
8. SUNDAY, THE WHOLE COMMUNITY'S EVENT: the six earlier days' contributions decide how many lanterns, buildings, shoals, machines and aliens appear in Sunday's wormhole world. Everyone passes through together, earns the week's stamp, and the week begins again.

## The daily loop, restated

Discover today's world (the post's card changes) → ten letters (30 to 60 s) → your letters push the shared world → rescue, paths, the question → vote on tomorrow → come back to see what the community did. Three reasons to return: the personal challenge, the culture, the shared progress.

## The owner's notes on feasibility and platform rules (from the owner's reading of Devvit docs; not re-verified here)

Daily post: scheduler + custom post (low). Community total: Redis (low). Scenery by progress: low to medium. Vote: Redis + scheduler (low to medium). Score comment: Reddit API (low to medium). Flair: user flair API (medium). Rescue: seed + taps + replay (medium). Ghosts: deterministic replay (medium). Level editor: high, postponed.
Rules: sharing a score must be confirmed by the player, never automatic; ordinary score shares reply under a pinned comment; never require upvotes, comments or joining to continue; no copied characters, logos or music; user content needs moderation, report and removal. Commenting as the player is limited before app review, so keep "copy the result and comment by hand" as the fallback.

## The owner's priorities for the four days (the owner's suggestion, not measured)

P0: daily challenge made automatically; community delivery progress; share card with funny titles; progress drives the building's motion. P1: Rescue My Letter; vote on tomorrow; daily question. P2: flair; ghosts; weekly festival. Postponed: player-made maps. If only three: Global Post Office, Rescue My Letter, Tomorrow's World. "Do not let new features harm the playable submitted build"; the submission needs a post that runs on Reddit, the app listing link, a detailed README and a video of under a minute.
