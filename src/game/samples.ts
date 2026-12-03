// Par Avion: sample rounds, for the board until there is a server with real players behind it.
// Every one of these was PLAYED, not written: a scripted thumb (a plan from the solver, then a
// shake of a few degrees and a few per cent on every throw, re-planning from wherever the mail
// came down) threw them under the rules in ./golf.ts. Some are clean, some clumsy, and one player
// (Rook) never plans and usually runs out of mail. tools/golf-check.mjs re-flies them all and
// fails if one is not a legal round under the current ENGINE.
// They are SAMPLES. The page says so wherever one is shown; they are never passed off as people.
import type { Round } from './golf';

export type Sample = { who: string; round: Round };
export const SAMPLES: Sample[] = [
  { who: 'Heron', round: { v: 4, hole: 'tang-1', says: "Arrived before the tea went cold.", strokes: [{ c: 'letter', vx: 13.526, vy: -37.644 }] } },
  { who: 'Magpie', round: { v: 4, hole: 'tang-1', says: "The banner did most of the work.", strokes: [{ c: 'letter', vx: 34.468, vy: -4.457 }] } },
  { who: 'Wren', round: { v: 4, hole: 'tang-1', says: "Postage due: one bun.", strokes: [{ c: 'letter', vx: 33.797, vy: -5.715 }] } },
  { who: 'Crane', round: { v: 4, hole: 'tang-1', says: "Tell the goose I said hello.", strokes: [{ c: 'letter', vx: 14.039, vy: -34.883 }] } },
  { who: 'Plover', round: { v: 4, hole: 'tang-1', says: "", strokes: [{ c: 'letter', vx: 30.274, vy: -5.291 }] } },
  { who: 'Swift', round: { v: 4, hole: 'tang-1', says: "I aimed. Honest.", strokes: [{ c: 'letter', vx: 18.223, vy: -4.099 }, { c: 'letter', vx: 3.2, vy: 0.032 }] } },
  { who: 'Rook', round: { v: 4, hole: 'tang-1', says: "Is the jar meant to look at me like that", strokes: [{ c: 'letter', vx: 20.604, vy: -2.883 }, { c: 'letter', vx: 14.311, vy: -0.747 }] } },
  { who: 'Heron', round: { v: 4, hole: 'tang-2', says: "The kite knows the way better than I do.", strokes: [{ c: 'kite', vx: 12.513, vy: 0.284 }, { c: 'letter', vx: 10.304, vy: -14.405 }] } },
  { who: 'Magpie', round: { v: 4, hole: 'tang-2', says: "Hot air: finally useful.", strokes: [{ c: 'letter', vx: 14.644, vy: -31.882 }, { c: 'letter', vx: 14.681, vy: -0.021 }] } },
  { who: 'Wren', round: { v: 4, hole: 'tang-2', says: "Went in by the window like a burglar.", strokes: [{ c: 'kite', vx: 11.218, vy: 0.985 }, { c: 'letter', vx: 9.947, vy: 0.679 }] } },
  { who: 'Crane', round: { v: 4, hole: 'tang-2', says: "Send a taller courier.", strokes: [{ c: 'kite', vx: 13.764, vy: 1.947 }, { c: 'letter', vx: 7.991, vy: -10.922 }] } },
  { who: 'Plover', round: { v: 4, hole: 'tang-2', says: "Do not ask how many it took.", strokes: [{ c: 'letter', vx: 10.001, vy: -23.303 }, { c: 'kite', vx: -19.624, vy: -32.184 }, { c: 'letter', vx: 8.039, vy: 0.743 }, { c: 'kite', vx: 5.086, vy: -0.573 }] } },
  { who: 'Swift', round: { v: 4, hole: 'tang-2', says: "", strokes: [{ c: 'kite', vx: 28.627, vy: -8.505 }, { c: 'letter', vx: 10.619, vy: 0.07 }] } },
  { who: 'Rook', round: { v: 4, hole: 'tang-2', says: "The tower won this one.", strokes: [{ c: 'kite', vx: 34.006, vy: -3.073 }, { c: 'letter', vx: 29.079, vy: -8.088 }, { c: 'kite', vx: 28.515, vy: -8.776 }, { c: 'letter', vx: 33.818, vy: -7.511 }] } },
  { who: 'Heron', round: { v: 4, hole: 'sea-1', says: "Wish you were down here.", strokes: [{ c: 'bottle', vx: 21.962, vy: 0.052 }, { c: 'bottle', vx: 16.132, vy: 22.691 }] } },
  { who: 'Magpie', round: { v: 4, hole: 'sea-1', says: "Bottles fall up. Nobody warned me.", strokes: [{ c: 'bottle', vx: 20.289, vy: 1.627 }, { c: 'bottle', vx: 15.734, vy: 21.472 }] } },
  { who: 'Wren', round: { v: 4, hole: 'sea-1', says: "Walked there. With a rock.", strokes: [{ c: 'stone', vx: 12.151, vy: -0.166 }, { c: 'bottle', vx: 33.552, vy: -5.958 }] } },
  { who: 'Crane', round: { v: 4, hole: 'sea-1', says: "Slightly damp, sorry.", strokes: [{ c: 'bottle', vx: 19.018, vy: 0.256 }, { c: 'stone', vx: 5.185, vy: -0.274 }, { c: 'bottle', vx: 36.967, vy: -14.568 }] } },
  { who: 'Plover', round: { v: 4, hole: 'sea-1', says: "", strokes: [{ c: 'bottle', vx: 21.713, vy: 1.912 }, { c: 'bottle', vx: 15.579, vy: 18.667 }] } },
  { who: 'Swift', round: { v: 4, hole: 'sea-1', says: "The fish read it first.", strokes: [{ c: 'stone', vx: 7.534, vy: -29.896 }, { c: 'bottle', vx: 34.138, vy: -13.191 }] } },
  { who: 'Rook', round: { v: 4, hole: 'sea-1', says: "Sent from the ceiling, somehow", strokes: [{ c: 'bottle', vx: 6.921, vy: -28.95 }, { c: 'bottle', vx: 16.787, vy: 28.136 }, { c: 'stone', vx: 14.025, vy: 25.618 }, { c: 'stone', vx: -9.53, vy: 28.611 }] } },
  { who: 'Heron', round: { v: 4, hole: 'moon-1', says: "Miles and miles.", strokes: [{ c: 'letter', vx: 6.553, vy: 0.002 }, { c: 'capsule', vx: -2.902, vy: -10.883 }] } },
  { who: 'Magpie', round: { v: 4, hole: 'moon-1', says: "Bounced it. On purpose.", strokes: [{ c: 'letter', vx: 6.82, vy: 0.612 }, { c: 'capsule', vx: -3.77, vy: -7.013 }, { c: 'capsule', vx: -3.668, vy: -7.27 }, { c: 'letter', vx: -3.299, vy: -10.579 }, { c: 'letter', vx: -1.4, vy: -8.467 }] } },
  { who: 'Wren', round: { v: 4, hole: 'moon-1', says: "Took the long way round the dark.", strokes: [{ c: 'capsule', vx: 6.714, vy: 0.399 }, { c: 'capsule', vx: -3.239, vy: -10.605 }] } },
  { who: 'Crane', round: { v: 4, hole: 'moon-1', says: "Nothing floats here. I checked twice.", strokes: [{ c: 'letter', vx: 5.559, vy: -0.543 }, { c: 'letter', vx: 7.345, vy: -0.645 }, { c: 'capsule', vx: -3.74, vy: -10.789 }] } },
  { who: 'Plover', round: { v: 4, hole: 'moon-1', says: "One of these is a star now.", strokes: [{ c: 'letter', vx: 8.426, vy: 0.215 }, { c: 'capsule', vx: -4.01, vy: -12.893 }] } },
  { who: 'Swift', round: { v: 4, hole: 'moon-1', says: "", strokes: [{ c: 'letter', vx: -4.444, vy: 11.151 }, { c: 'letter', vx: 8.663, vy: -0.475 }, { c: 'capsule', vx: -3.924, vy: -12.386 }] } },
  { who: 'Rook', round: { v: 4, hole: 'moon-1', says: "The rille has my letters. All of them.", strokes: [{ c: 'letter', vx: -5.944, vy: 13.058 }, { c: 'capsule', vx: -1.376, vy: 10.078 }, { c: 'letter', vx: -1.187, vy: 12.436 }, { c: 'letter', vx: -4.213, vy: 13.401 }, { c: 'capsule', vx: 2.045, vy: 14.362 }] } },
  { who: 'Heron', round: { v: 4, hole: 'sea-2', says: "Found the wreck. The wreck found me.", strokes: [{ c: 'bottle', vx: 4.382, vy: 0.002 }, { c: 'stone', vx: 12.159, vy: 0.015 }, { c: 'bottle', vx: 28.214, vy: -0.349 }] } },
  { who: 'Magpie', round: { v: 4, hole: 'sea-2', says: "Up, across, in.", strokes: [{ c: 'bottle', vx: 6.492, vy: -0.604 }, { c: 'stone', vx: 7.261, vy: 0.231 }, { c: 'bottle', vx: 30.372, vy: 15.767 }] } },
  { who: 'Wren', round: { v: 4, hole: 'sea-2', says: "Up the chimney like bad news.", strokes: [{ c: 'stone', vx: 15.422, vy: -23.389 }, { c: 'stone', vx: 7.716, vy: -0.267 }, { c: 'bottle', vx: 37.74, vy: 13.255 }] } },
  { who: 'Crane', round: { v: 4, hole: 'sea-2', says: "If found, please write back.", strokes: [{ c: 'bottle', vx: 6.35, vy: -0.419 }, { c: 'stone', vx: 5.823, vy: -0.29 }, { c: 'bottle', vx: 6.868, vy: -0.118 }, { c: 'stone', vx: 5.198, vy: 0.008 }, { c: 'bottle', vx: 28.134, vy: 0.03 }] } },
  { who: 'Plover', round: { v: 4, hole: 'sea-2', says: "The tide and I are not speaking.", strokes: [{ c: 'bottle', vx: 9.068, vy: 0.231 }, { c: 'stone', vx: 4.552, vy: -0.181 }, { c: 'bottle', vx: 31.937, vy: 15.324 }] } },
  { who: 'Swift', round: { v: 4, hole: 'sea-2', says: "", strokes: [{ c: 'bottle', vx: 9.005, vy: -28.628 }, { c: 'stone', vx: 4.484, vy: -0.246 }, { c: 'bottle', vx: 30.026, vy: 12.387 }] } },
  { who: 'Rook', round: { v: 4, hole: 'sea-2', says: "Still down here. Send bottles.", strokes: [{ c: 'bottle', vx: 12.388, vy: -33.66 }, { c: 'stone', vx: 25.424, vy: -0.485 }, { c: 'bottle', vx: 10.625, vy: -29.368 }, { c: 'bottle', vx: 35.051, vy: 2.183 }, { c: 'stone', vx: 36.075, vy: -3.724 }] } },
];
