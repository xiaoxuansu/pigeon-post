# Devvit developer feedback (draft for the hackathon's feedback form)

Draft for the owner to check and paste. Everything below was met while building Pigeon Post on Devvit Web 0.15.4 (`@devvit/web`, `@devvit/cli` 0.15.4) between 3 and 6 December 2026. Where something was not confirmed on Reddit itself, it says so.

## 1. `requestExpandedMode` did nothing on desktop web, with no error (bug report)

- **What we did:** an inline post (`entrypoints.default`, `height: "tall"`) calls `requestExpandedMode(event, 'game')` from a trusted `click` handler; `game` is a second entrypoint in `devvit.json`.
- **What happened:** on desktop web (new Reddit, Chrome on macOS), in the post's own page, the click produced no expanded view and no error in our handler. The post simply stayed as it was.
- **What we expected:** either the expanded view, or a thrown error or a rejected promise we could react to.
- **Why it matters:** an app that shows a cover in the inline view and plays in the expanded view is dead on that surface, and the developer cannot detect it. We had to ship a workaround: wait 900 ms, and if the inline document still has focus, start the game in the inline view.
- **Suggestions:** make `requestExpandedMode` return a promise that resolves when the view opens and rejects when it cannot (the JSDoc already says "returns a promise", but the function returns nothing); document on which clients and surfaces expanded mode is available; offer a capability check such as `canExpand()`.

## 2. `getWebViewMode()` reports `'inline'` for an unset mode (API clarity)

- In `@devvit/client/effects/web-view-mode.js`, `webViewMode()` maps `INLINE_MODE`, `UNRECOGNIZED`, `UNSPECIFIED` and `undefined` all to `'inline'`.
- An app cannot tell "really inline in the feed" from "the host did not say". We also could not tell the feed from the post's own page, which matter differently: a cover is right in the feed, the game itself is right on the post's page.
- **Suggestion:** expose the surface (feed, post page, expanded) or return `'unknown'` when the mode is not set.

## 3. Contradictory guidance on `permissions.reddit.asUser` (documentation)

- The config schema shipped in `@devvit/shared-types/schemas/config-file.v1.json` describes `permissions.reddit.asUser` as not currently in use and says to set `scope` to `"user"` instead.
- The runtime error in `@devvit/reddit` for a user-run call tells the developer to set `permissions.reddit.asUser`.
- We could not work out from the installed package alone which is right, nor whose name a `runAs: 'USER'` comment carries before the app is approved. We wrote our share text without "I" in case it is posted as the app.
- **Suggestion:** one statement in the schema description and the docs: which field to set, and exactly what `runAs: 'USER'` does before and after app review.

## 4. The request body of a menu form is not in the types (documentation)

- A menu action that returns `showForm` posts the form to our endpoint. We did not find the shape of that request body in the installed type definitions, so our handler accepts both `{username, day}` and `{values: {...}}`.
- **Suggestion:** export a type for the form submission request, as there is for menu and trigger requests.

## 5. `devvit upload` builds whatever is on disk; a "clean build" story would help (tooling)

- With several people (or agents) editing one repository, we needed to upload a known commit while other files were mid-edit. We ended up with a second git worktree and a symlinked `node_modules`.
- **Suggestion:** `devvit upload --ref <commit>` or documentation of a recommended CI upload path.

## 6. Small things

- `devvit logs <subreddit> --since 2h` printed only the header for an app whose routes make no `console.log` call. A line saying "no log lines in this period" would save a doubt about whether streaming works.
- The CLI printed "update available from 0.15.4 to 0.15.6" on each command; a pointer to the changelog in that line would help decide whether to update mid-contest.
- Local preview: outside Reddit `getWebViewMode()` throws or reports inline depending on how the page is opened. A documented `?devvit-mock=inline|expanded` switch for local testing would have saved us a hand-made `?feed=1` flag.

## 7. `devvit publish` crashes when its prompt has no terminal (bug report)

- **What we did:** ran `devvit publish` (CLI 0.15.4, Node 24) from a script, with standard input not attached to a terminal.
- **What happened:** the source-upload question ("Stop for now / Continue ... ask me every time / Continue ... don't ask me again") was printed, and the CLI then crashed with `Error [ERR_USE_AFTER_CLOSE]: readline was closed` from inquirer. The version number had already been bumped.
- **What we expected:** a clear message that the question needs a terminal, and a flag to answer it (for example `--source-upload=yes`), so publishing can run in CI.
- **Why it matters:** the step that submits an app for review is the one most worth automating, and it is the one that cannot be.

## What worked well

- Devvit Web with a plain Vite build and a Hono server meant the game's rules could be one TypeScript module shared by the browser and the server, which made a server-side referee cheap.
- `devvit upload` and `devvit install` were fast (under a minute), so five test versions in one afternoon was practical.
- Redis sorted sets and hashes covered boards, counts and locks without any other service.
