# Pigeon Post (the rescue game) on Reddit: the server, as a mechanical step

Written 2026-12-03. Nothing here has been run on Reddit: no upload, no request to Reddit or Redis.
The Devvit CLI is logged in (u/xiaoxuansu1104) and a test subreddit exists (r/pigeonpost_dev), but
`devvit.json`, `src/client` and `src/server` are still the old game. What exists and is proven is
the page, the rules, the record, and a LOCAL store behind the same interface the server will fill.
This file says what each call becomes. (The older `SERVER.md` describes the same step for the
golf-style build; this one replaces it for the rescue game.)

## 1. What is already in place

| Piece | File | Runs where |
| --- | --- | --- |
| Rules, the day's throws from a seed (`dailyThrow`, `throwFor(w, n, open, seed)`), the referee `judge` | `src/game/rescue.ts` | browser and server (no DOM in it) |
| The calendar, the record of a round, `replay`, `rank`, `boardScore`, `pack`/`unpack`, ranks, stamps and their lines, `squares`, `promptOf`, `shareText` | `src/game/rescueRecord.ts` | browser and server |
| Sample rounds played by scripted thumbs | `src/game/rescueSamples.ts` | local store only |
| The `Store` type and `localStore()` | `src/proto/rescue/store.ts` | browser |
| Board and comment sheets (DOM) | `src/proto/rescue/sheets.ts` | browser |
| Stamps drawn in code | `src/proto/rescue/stamps.ts` | browser |
| The page: cover, play, postcard, album | `src/proto/rescue.ts` | browser |
| The check (sections 1 to 5) | `tools/rescue-check.mjs` | node |

The page never touches `localStorage`, the calendar or the clipboard except through `store`.
Swapping the store is the whole client change:

```ts
// src/proto/rescue.ts
const store: Store = localStore(forcedDay);   // today
const store: Store = redditStore();           // on Reddit: same type, fetch inside
```

## 2. The day

- `START = Date.UTC(2026, 11, 1)`. Day `d` (from 0, shown as `d + 1`) plays map `ORDER[d % 4]`:
  Chang'an, the Lagoon (Venice), the Moon, the Orbit Line, and round again. `worldOfDay(d)`. When
  Atlantis joins the ladder as its own map (owner, 2026-12-03) it is one more entry in `ORDER` and
  one more stamp in `STAMPS`; nothing else here changes, but days after that point map differently,
  so add it before the first public post or bump `START`.
- The day's ten letters: `seedOf(d) = d + 1`. Letter `n` is `dailyThrow(world, n, seed)`: the
  level's own throw varied by the seed, kept only if it passes `isFair` with the tower open and
  keeps the level's shape (first five never tighter than the level's own, last five never more
  generous). When pigeonholes are shut, `throwFor` falls back to the level's own throw and then to
  the spares, exactly as before, so every reachable state stays fair. Everybody with the same day
  gets the same ten letters; the next time the map comes round (four days on) they are new.
- A round is `DayRound = { v: RULES, day, world, taps[10], says }`. `taps[n]` is the whole step at
  which letter `n` was tapped, or -1. That is the only thing a client ever sends.

## 3. The Store interface (as built)

```ts
export type Store = {
  kind: 'local' | 'reddit';
  today(): Promise<Today>;                        // { day, world, nextWorld, opensNext }
  profile(): Promise<Profile>;                    // { streak, longest, days, maps }
  saveRound(round: DayRound): Promise<Saved>;     // { ok, why, newBest, firstStamp, profile }
  writeLine(day: number, says: string): Promise<void>;
  board(day: number): Promise<Entry[]>;           // best round per player, best first
  post(text: string): Promise<'posted' | 'copied' | 'failed'>;
};
```

`Profile.days[d]` is the best round finished ON day `d` (it feeds the streak); `Profile.maps[world]`
is the best over all of that map's days plus the day its stamp was first earned (it feeds the
album). `Entry` is `{ id, who, sample, mine, round, t }` where `t = replay(round)`.

## 4. Each call on Devvit

Routes go in `src/server/routes/api.ts` (Hono, like the existing routes). `u` is `context.userId`,
`d` the day number, `p` the post id.

| Store call | Route | Redis | Notes |
| --- | --- | --- | --- |
| `today()` | `GET /api/pp/today` | `GET pp:post:{p}` -> `d` | The day comes from the POST the webview is in, not the clock: an old post stays its own day, so the archive is simply the older posts. `world = worldOfDay(d)`, `nextWorld = worldOfDay(latest + 1)`, `opensNext` the next 00:05 UTC. |
| `profile()` | `GET /api/pp/me` | `HGETALL pp:u:{u}:days`, `HGETALL pp:u:{u}:maps` | The streak is counted on the server from `days` exactly as `streakOf` in `store.ts` does, with "today" = the latest posted day. |
| `saveRound(round)` | `POST /api/pp/round` | see below | Body is `pack(round)`. Refused unless `replay(round).legal`. |
| `writeLine(d, says)` | `POST /api/pp/line` | `HSET pp:lines:{d} {u} says` | 60 characters, trimmed; only if the player has a round on day `d`; through the subreddit's text filter before anyone else sees it. |
| `board(d)` | `GET /api/pp/board/{d}` | `ZREVRANGE pp:board:{d} 0 49`, then `HMGET pp:rounds:{d}`, `HMGET pp:lines:{d}`, `HMGET pp:names` | The server replays each stored round (or stores the `Replayed` beside it) and returns `Entry[]` with `sample: false`. The player's own row is added if it is outside the top 50. No gate: the board shows scores and squares, never taps, so it spoils nothing. |
| `post(text)` | `POST /api/pp/comment` | `SET pp:u:{u}:commented:{d} 1` (once a day) | The server builds the text itself: `shareText({ ...bestRound, says: line }, streak)`. The body the client sends is only a request. `reddit.submitComment({ id: p, text, runAs: 'USER' })`; without the user-actions permission, post as the app and name the user. |

### `POST /api/pp/round`, step by step

1. `round = unpack(body)`; reject if null. `t = replay(round)`; reject if `!t.legal` (other rules
   version, a day that does not exist, a map that is not that day's, not ten taps, a tap that is not
   a whole step). Also reject `round.day` later than the latest posted day. THIS IS THE REFEREE ON
   THE SERVER: it flies the day's ten letters from `seedOf(round.day)` with the taps given, so points,
   postmarks, perfects and squares are the server's own. Cost: ten flights of at most 780 steps
   each plus the day's throws (`dailyThrow` and `throwFor` cost about 30 ms per letter the first
   time in Node, then they are cached per map and seed for the life of the process; the daily job
   can warm them).
2. `HSET pp:rounds:{d} {u} pack(round)` only if `rank(t, replay(stored)) < 0` (more points, then
   more perfects, then the earlier taps).
3. `ZADD pp:board:{d} boardScore(t) {u}` (same condition). `boardScore` packs the three keys into
   one number so a plain descending range is the board; `tools/rescue-check.mjs` asserts it agrees
   with `rank`.
4. `HSET pp:u:{u}:maps {world} {points, delivered, postmarks, gold, day, rounds}` (best of old and
   new; `day` is set the first time `postmarks >= 1`: that is the stamp).
5. If `d` is the latest posted day: `HSET pp:u:{u}:days {d} {points, delivered, postmarks, gold}`
   (best of old and new). A round on an older post never touches the streak.
6. `HSET pp:names {u} username` on first save. Answer `{ ok, why, newBest, firstStamp, profile }`.

### Keys

```
pp:post:{postId}         -> day number of that post
pp:day:{d}               -> postId of that day's post
pp:latest                -> the latest posted day
pp:rounds:{d}            hash  userId -> packed best round of the day
pp:board:{d}             zset  userId by boardScore
pp:lines:{d}             hash  userId -> the line on the letter
pp:names                 hash  userId -> username
pp:u:{u}:days            hash  day -> {points, delivered, postmarks, gold}
pp:u:{u}:maps            hash  world -> {points, delivered, postmarks, gold, day, rounds}
pp:u:{u}:commented:{d}   flag
```

## 5. The daily post job

`devvit.json` already has `scheduler.tasks.daily-post` at `5 0 * * *` hitting
`/internal/scheduler/daily-post`, and `src/server/core/post.ts` already calls
`reddit.submitCustomPost`. Change it to:

1. `d = dayOf(Date.now())`; `world = worldOfDay(d)`; skip if `pp:day:{d}` exists.
2. Title: `Pigeon Post #${d + 1} · ${STAMPS[world].place} · ${dateOf(d)}`, then one line that asks
   for something: yesterday's best line on a letter if there is one (the line under the top-scored
   row of `pp:board:{d-1}`), otherwise the place's cue (`WORLDS[world].force`).
3. `submitCustomPost`, then `SET pp:post:{id} d`, `SET pp:day:{d} id`, `SET pp:latest d`.
4. Warm the day: call `dailyThrow(WORLDS[world], n, seedOf(d))` for n = 0..9.
5. The moderator menu item ("Create today's Pigeon Post") calls the same function.

`devvit.json`: rename the app (the owner has not confirmed the name), point the `game` entry at the
built rescue page, keep `inline: true` on the splash entry.

## 6. The comment on finish

The postcard's COPY button is the local stand-in. On Reddit it becomes POST: one tap, once a day
per player, text built by the server with `shareText`. The text is, for example:

```
Pigeon Post #2 · The Lagoon · 2 Dec
🟩🟩🟩🟩🟩⬛🟩🟩🟩🟩  9/10
📮📮 Sharp Courier · 3000 points · best combo ×5 · 🔥 2 days
Stamp: High Water
“the line on the letter”
Letter 6 was the first to get away. Which one beat you?
```

It carries the day, the place, ten squares (green in, gold dead centre, blue off a lucky bounce,
black lost), postmarks and rank, points, best combo, the stamp, the streak, the player's line, and
a closing question chosen by how the round went (`promptOf`). It never carries a tap time or a
pigeonhole; the check proves the text does not change when a tap step is shifted without changing
the outcome. The line on the letter is flattened to one row and its markdown characters escaped.
Whether a comment may carry an image is unverified; the text needs none.

## 7. The two entry points

- **Feed (inline splash).** The cover is the game already moving: today's first letter is thrown,
  misses, and is thrown again (the attract loop), the slip says the map and `TODAY · DAY n`, the
  gold line shows where a tap would send it and the cue blinks TAP NOW. No title card. On Reddit
  this is `splash.html`; the first tap calls `requestExpandedMode` to open the `game` entry. Locally
  the same tap simply starts the round in place.
- **Game (expanded).** The same page and state; ALBUM is one tap from the cover and from the
  postcard.

## 8. What changes in the page for Reddit, and nothing else

1. `redditStore()` in a new `src/proto/rescue/reddit.ts`: six `fetch` calls with the shapes above.
2. `store.kind === 'reddit'` removes the "no server yet" notice and every SAMPLE chip
   (`sheets.ts`); `src/game/rescueSamples.ts` is then not imported.
3. COPY becomes POST: `store.post` returns `'posted'`, and the sheet says so.
4. `?day=` (a local aid for trying days out) is ignored: the post decides the day. The album's
   "PLAY DAY n" then navigates to that day's post (`navigateTo`, with the id from `pp:day:{d}`)
   instead of starting it in place.
5. No inline script (the bundle becomes a file); `navigator.clipboard` stays only as the fallback.

## 9. Not done, and not knowable from here

- No request has been made to Reddit or Redis; key names and limits above are a plan.
- Whether `runAs: 'USER'` comments are approved for this app is Reddit's decision.
- Moderation of the 60-character line (filter, report, remove) is not designed beyond "filter it".
- The top-50 cap on the board is one constant; real numbers may want another.
- The streak here counts a day on which the day's ten letters were played to the end, whatever the
  score. Whether it should need a postmark is the owner's call (the Orbit Line gives a first-day
  player a postmark about half the time).
- Time zone: days turn at 00:00 UTC (the post goes up at 00:05). A player in California sees the
  new day at 4 pm.
