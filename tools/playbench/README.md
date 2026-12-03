# playbench

Plays the room in the real playtest build, step by step, through the same
input path the keyboard uses (`window.__ld` in `src/proto/main.ts`). The room
checker proves a throw exists in a simplified model; this proves the player
can actually make it, and measures how wide the window is.

- `drive.mjs <script.js>` — runs a script inside the page over CDP (port 9225)
- `all-jars.js` — every jar: positions × aim angle × how long throw is held
- `saddle-window.js` — jar a: for each angle and hold, how many consecutive
  release frames succeed from a galloping horse
- `run.sh` — rebuilds the page, starts headless Chrome, runs `all-jars.js`
  (paths point at a scratch directory; adjust before use)

Rule: a room is not accepted on roomcheck alone. Every jar must also be fed
here, by its intended technique, with a timing window of at least 6 frames.
