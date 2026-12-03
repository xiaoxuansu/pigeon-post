# Hackathon fit — Reddit's Game of the Day

Deadline: **Dec 8, 2026, 6:00 pm PT** (Devpost). This game is the entry.

## What the hackathon requires, and how the game meets it

| Requirement | How The Long Delivery meets it |
|---|---|
| A **daily game**: new content every day | **One room opens each day**, for everyone at once. The 46-room world map is the season calendar: 46 days of content already designed, more ages in the backlog. |
| Built on **Devvit Web**, runs inside a Reddit post | Client is plain browser code (WebGL, no libraries) in the Devvit webview; server is the existing Hono + Redis app; a cron job posts the day's room. |
| No external requests at runtime | Nothing is fetched: art is drawn by code, fonts and sounds are bundled. Reference pictures never ship. |
| Works where Reddit is used — **phones** | Touch controls are first-class: on-screen move / jump / mount buttons, drag on the scene to aim and wind up a throw. Keyboard and mouse also work. |
| Submission: app link, README, demo post in a public subreddit of < 200 members, description (optional: < 1 min video, repo) | Tracked in `STATUS.md` under user-side blockers: `devvit login`, Devpost registration, demo subreddit. |

## The four judging criteria

1. **Delightful UX** — a living pixel world lit by the engine; a courier with
   weight; throws that feel earned. Verified by playing, not by reading:
   every room passes `roomcheck` and the playtest build.
2. **Polish** — one consistent flat-2D look checked against locked
   references; difficulty measured per room; real history, checked.
3. **Reddit-y community feel** — the whole subreddit carries the same letter.
   - **The daily room is shared**: same room, same day, for everyone.
   - **Stats that start arguments**: share of players who delivered, median
     throws, the hardest letterbox of the day ("only 9% fed the jar under the
     eave").
   - **A result worth posting**: throws, time, and the day's postmark, as a
     spoiler-safe line for the comments.
   - **A collective journey**: the pebble's position on the world map is the
     community's position; the map fills in room by room in public.
4. **Fresh content every day** — see below.

## One room and one story a day

Every day unlocks two things:

- **The day's room** — one delivery, built around one idea about the
  controls and the physics of that age.
- **The day's story** — a short true story from that age and culture,
  unlocked when you deliver: how the Tang court's lychees were raced to the
  palace; the besieged commander who sent a kite for help; the Persian riders
  behind "neither snow nor rain"; the Inca runner and his knotted cords;
  Leonardo's diving apparatus in Venice. It is written on the stamp you
  receive, and kept in an album that reads as a timeline of the world.

A story is locked behind play, not behind time: miss a day and the room and
its story stay open in the archive. Streaks reward coming back daily.

## What can honestly be done by the deadline

Six days remain and the reference workflow puts references and engine before
rooms. The plan is a **vertical slice that is a complete daily game**, not
all 46 rooms:

- the daily shell (today's room, archive, stats, streak, stamp and story)
- the engine (code-drawn pixel world, lighting, the physics contract)
- **the first week of rooms** — the Tang age, which is the furthest along —
  each through beats → blockout → roomcheck → reference → build
- the remaining ages ship as daily unlocks after the deadline; their rooms
  are data, so adding them does not need a new release of the engine

Nearest neighbour to differentiate from in the submission text: **Rigged**
(daily physics *prediction*). Here you play the physics yourself — you run,
ride and throw — and the world is real history.
