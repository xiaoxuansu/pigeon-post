# Level backlog & design rules

Harvested from Brain Out / Brain Test (1–150) / Tricky Test 2 / Stump Me /
I'm Not a Robot (neal.fun) / There Is No Game postmortem, filtered for touch +
mouse web (no tilt/shake/mic), high physical manipulation, observe→manipulate→aha.

## Shipped

| # | Level | Family | Verb |
| --- | --- | --- | --- |
| 1 | Close this ad (dodging ✕, wait for Skip) | UI lies | tap/wait |
| 2 | Spot the "difference" (tap the word) | Prompt is a prop | tap-text |
| 3 | Light all 5 bulbs (drag one off-screen) | Physics betrayal | drag-offscreen |
| 4 | Press the green button (Stroop, reshuffles) | Brain trap | tap |
| 5 | Just press the button (plug it in first) | Meta twist | drag-connect |

## Top candidates (build next)

1. **Prompt-banner bridge** — "Help them cross the river"; logs don't reach;
   tear the instruction banner down and lay it across as a plank. (tear 5)
2. **Hint button is the key** — "Open the lock", no key anywhere; the hint
   button's icon IS a key; drag the hint button onto the lock. (drag-UI 5)
3. **Hint-icon flashlight** — "Find the cat in the dark"; drag the glowing ?
   icon around as a lantern (CSS radial mask). (drag-UI 5)
4. **Pinch the elephant** — "Put the elephant in the fridge"; pinch it tiny.
   Mouse fallback: corner resize handle. (pinch 5, genre crown jewel)
5. **Tear the cookie** — "Share it fairly"; two fingers pull it apart.
   Mouse fallback: grab a half, fast drag apart. (tear 5)
6. **Shell game, lift the cups** — stop tracking the shuffle; the cups were
   draggable all along. (drag 4)
7. **Mix buttons to make green** — only blue + yellow buttons exist; drag one
   onto the other, they smear green. Pairs as a Stroop sequel. (combine 4)
8. **Level-number digits are parts** — "Level 11: fix the fence" (two slats
   missing); drag the two 1s from the title in. Perfect for a numbered daily. (drag-text 4)
9. **Retry-crank rewind** — "Undo the explosion"; the retry ↺ icon is a crank,
   drag it counter-clockwise. (drag-rotate-UI 5, original)
10. **Stretch the timer** — countdown panic; pinch/drag the time bar longer.
    The anti-patience level. (pinch/drag 4)

Reserve: daily-gift chest (streak milestone day), rotate-the-whole-stage handle,
drag the finish line, drag the sun away to wake the owl, two-finger wire bridge.

## Design rules (theory distilled)

- **Fair in hindsight**: the solution must be explainable in one sentence that
  makes players blame themselves, not us. Everything needed is on screen; no
  outside trivia, no invisible triggers.
- **Reward fiddling**: every object reacts to touch (jiggle/tilt); dead props
  read as background. Wobble amount is a difficulty dial.
- **Failure is the clue**: the obvious approach must fail *visibly* (the 5th
  bulb knocking one out is the textbook case). Silent no-ops are the anti-pattern.
- **No patience levels**: waiting inverts the genre contract ("everything is
  touchable; touching is how you learn"). Validated by our own playtest.
- **Prime the fourth wall early**: sequence a prompt-prop level (our #2) before
  UI-lie and meta levels so the frame reads as fair game.
- **Escalate the lie weekly**: scene objects → the prompt → the level title →
  the frame itself. A daily cadence can run this as an arc.
- **One interaction grammar**: drag/pinch/tear behave identically across levels.
- **Aha is shareable**: insight solutions are remembered ~2× better — that's the
  screenshot-and-argue-in-comments engine.

Multi-touch note: pinch/tear need Pointer Events with a single-pointer mouse
fallback, and testing inside Reddit's webview (host may consume some gestures).
