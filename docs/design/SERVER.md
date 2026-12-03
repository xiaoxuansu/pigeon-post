# Par Avion on Reddit: the server, as a mechanical step

Written 2026-12-03. Nothing here has been run on Reddit: the app is blocked on `devvit login` and a
test subreddit. What exists and is proven is the page, the rules, and a LOCAL store behind the same
interface the server will fill. This file says what each call becomes.

## 1. What is already in place

| Piece | File | Runs where |
| --- | --- | --- |
| Rules, holes, referee `judge`, solver | `src/game/golf.ts` | browser and server (no DOM in it) |
| Reading a round: `retrace`, `tiles`, `shareText`, `rank`, `pack`/`unpack` | `src/game/record.ts` | browser and server |
| Sample rounds for an empty board | `src/game/samples.ts` | local store only |
| The `Store` type and `localStore()` | `src/proto/par/store.ts` | browser |
| The page | `src/proto/golf.ts`, sheets in `src/proto/par/sheets.ts` | browser |

The page never touches `localStorage`, the clock or the clipboard for shared things except through
`store`. Swapping the store is the whole client change:

```ts
// src/proto/golf.ts
const store: Store = localStore(forcedDay);   // today
const store: Store = redditStore();           // on Reddit: same type, fetch inside
```

## 2. The Store interface (as built)

```ts
export type Store = {
  kind: 'local' | 'reddit';
  today(): Promise<Today>;                       // { day, hole, nextHole, opensNext }
  profile(): Promise<Profile>;                   // { streak, longest, days, holes }
  saveRound(day: number, round: Round): Promise<Saved>;   // { ok, why, newBest, profile }
  writeLine(hole: string, says: string): Promise<void>;
  board(hole: string): Promise<Entry[]>;         // best round per player, best first
  spots(hole: string): Promise<Dot[]>;           // every throw of every round: rest or lost
  letters(hole: string): Promise<Letter[]>;
  post(text: string): Promise<'posted' | 'copied' | 'failed'>;
};
```

`Round` is `{ v: ENGINE, hole, strokes: {c, vx, vy}[], says }`. It is the only thing a client sends.
Throws, stamps, lost mail, the landing spots and the comment text are all worked out from it by
`retrace`, on the server, so a client cannot claim a score.

## 3. Each call on Devvit

All routes go in `src/server/routes/api.ts` (Hono, like the existing Second Guess routes). `u` is
`context.userId`, `d` is the day number (days since `START`, UTC), `h` the hole id.

| Store call | Route | Redis | Notes |
| --- | --- | --- | --- |
| `today()` | `GET /api/par/today` | `GET par:post:{postId}` -> `d` | The day comes from the POST the webview is in, not the clock: an old post stays its own day (the archive is simply older posts). `hole = HOLES[d % HOLES.length]`. `opensNext` is the next 00:05 UTC. |
| `profile()` | `GET /api/par/me` | `HGETALL par:u:{u}:days`, `HGETALL par:u:{u}:holes` | Streak is counted on the server from `days` exactly as `streakOf` in `store.ts` does. |
| `saveRound(d, round)` | `POST /api/par/round` | see below | Body is `pack(round)`. Refused unless `retrace(round).legal`. |
| `writeLine(h, says)` | `POST /api/par/line` | `HSET par:lines:{h} {u} says` | 60 characters, trimmed; run through the subreddit's text filter before it is shown to others. |
| `board(h)` | `GET /api/par/board/:h` | `ZRANGE par:board:{h} 0 49`, then `HMGET par:rounds:{h}`, `HMGET par:lines:{h}`, `HMGET par:names` | Only answered if `HEXISTS par:u:{u}:holes h` (or the player's round on it ran out of mail): the board must not spoil the hole. |
| `spots(h)` | `GET /api/par/spots/:h` | `LRANGE par:spots:{h} 0 399` | Same gate as the board. |
| `letters(h)` | from the board response | none extra | The page already reads lines off `Entry.round.says`. |
| `post(text)` | `POST /api/par/comment` | `SET par:u:{u}:commented:{d} 1` (once a day) | The server builds the text itself with `shareText(bestRound, d, streak)`; the body the client sends is ignored except as a request. `reddit.submitComment({ id: postId, text, runAs: 'USER' })` (needs the user-actions permission in `devvit.json`; without it, post as the app and name the user). |

### `POST /api/par/round`, step by step

1. `round = unpack(body)`; reject if null. `t = retrace(round)`; reject if `!t.legal` (other
   engine, unknown hole, carrier not offered, throw harder than the arm, more mail than the bag held).
   This is the referee on the server. It costs at most a few flights of 7,200 steps each: well under
   a millisecond per throw in Node.
2. `HSET par:rounds:{h} {u} pack(round)` only if this round ranks better than the stored one
   (`rank` in `record.ts`: delivered, fewer throws, more stamps, fewer lost).
3. `ZADD par:board:{h} score u` with `score = (delivered ? 0 : 1000) + throws * 10 - stamps` so a
   plain ascending range is the board.
4. `RPUSH par:spots:{h}` one small JSON per throw (`x, y, end, hang`), then `LTRIM ... -400 -1`.
   Rounds that ran out of mail are stored here too: a loss is still where mail came down.
5. If delivered: `HSET par:u:{u}:holes h {n, stamps, day}` (best of old and new). If `d` is the
   post's own day and the post is today's: `HSET par:u:{u}:days d {n, stamps}`.
6. Answer `{ ok, why, newBest, profile }`.

### Keys

```
par:post:{postId}        -> day number of that post
par:day:{d}              -> postId of that day's post
par:rounds:{h}           hash  userId -> packed best round
par:board:{h}            zset  userId by score
par:spots:{h}            list  capped at 400
par:lines:{h}            hash  userId -> line on the letter
par:names                hash  userId -> username (set on first save)
par:u:{u}:days           hash  day -> {n, stamps}
par:u:{u}:holes          hash  hole -> {n, stamps, day}
par:u:{u}:commented:{d}  flag
```

## 4. The daily post job

`devvit.json` already has `scheduler.tasks.daily-post` at `5 0 * * *` hitting
`/internal/scheduler/daily-post`, and `src/server/core/post.ts` already calls
`reddit.submitCustomPost`. Change it to:

1. `d = floor((now - START) / 86400000)`; `hole = HOLES[d % HOLES.length]`.
2. Title: `Par Avion #${d + 1} · ${place.name} · ${hole.name}`. When yesterday's post has lines,
   append the one whose comment has the most upvotes (the Miirps trick); otherwise `hole.ask`.
3. `submitCustomPost`, then `SET par:post:{id} d` and `SET par:day:{d} id`.
4. The moderator menu item ("Create today's post") calls the same function.

`devvit.json`: rename the app, point the `game` entry at the built Par Avion page, keep `inline: true`
on the splash entry.

## 5. The two entry points

The page has one state for both, so they cannot drift apart.

- **Feed (inline splash).** The cover: today's hole alive (zones moving, the day's carriers each
  thrown once in a silent loop), place name, the day's question, TAP TO PLAY. On Reddit this is
  `splash.html`; the tap calls `requestExpandedMode` to open the `game` entry. Locally the same tap
  drops the cover in place.
- **Game (expanded).** A first-timer (empty `profile.holes`) gets the first hole as a warm-up before
  the post's own hole; everyone else goes straight in.

## 6. What changes in the page for Reddit, and nothing else

1. `redditStore()` in a new `src/proto/par/reddit.ts`: eight `fetch` calls with the shapes above.
2. `kind === 'reddit'` already removes every "sample" label and the "no server yet" notice
   (`sheets.ts`, `drawDots`, the EVERYONE note). `src/game/samples.ts` is then not imported.
3. COPY COMMENT becomes POST COMMENT: `store.post` returns `'posted'`, and the sheet says so.
4. `?day=` (a local aid for trying days out) is ignored: the post decides the day.
5. Navigation uses `navigateTo` from `@devvit/web/client`, no `window.location`; no inline script
   (the bundle becomes a file); `navigator.clipboard` stays only as the fallback.

## 7. Not done, and not knowable from here

- No request has been made to Reddit or Redis; key names and limits above are a plan.
- Whether `runAs: 'USER'` comments are approved for this app is Reddit's decision.
- Moderation of the 60-character line (filter, report, remove) is not designed beyond "filter it".
- Real players may make the 400-spot cap or the top-50 board wrong numbers; both are one constant.
