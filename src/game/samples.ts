// Par Avion: sample rounds, for the board until there is a server with real players behind it.
// Every one of these was PLAYED, not written: tools/golf-samples.mjs had scripted thumbs
// (tools/golf-thumbs.mjs) throw them under the rules in ./golf.ts. Three of the players know the roomy line and shake on it; two aim like a
// first-timer but have learned the tap; two tap whenever they feel like it, and one of those (Rook) gives
// up after five throws. tools/golf-check.mjs re-flies them all and fails if one is not a legal round
// under the current ENGINE.
// They are SAMPLES. The page says so wherever one is shown; they are never passed off as people.
import type { Round } from './golf';

export type Sample = { who: string; round: Round };
export const SAMPLES: Sample[] = [
  { who: 'Heron', round: { v: 6, hole: 'tang-1', says: "Arrived before the tea went cold.", strokes: [{ c: 'letter', vx: 36.594, vy: -6.236 }] } },
  { who: 'Magpie', round: { v: 6, hole: 'tang-1', says: "The banner did most of the work.", strokes: [{ c: 'letter', vx: 39.042, vy: -5.673 }] } },
  { who: 'Wren', round: { v: 6, hole: 'tang-1', says: "Postage due: one bun.", strokes: [{ c: 'letter', vx: 35.035, vy: -6.277 }] } },
  { who: 'Crane', round: { v: 6, hole: 'tang-1', says: "Tell the goose I said hello.", strokes: [{ c: 'letter', vx: 12.106, vy: -8.529 }, { c: 'letter', vx: 20.026, vy: -1.752 }] } },
  { who: 'Plover', round: { v: 6, hole: 'tang-1', says: "", strokes: [{ c: 'letter', vx: 24.196, vy: -5.033 }] } },
  { who: 'Swift', round: { v: 6, hole: 'tang-1', says: "I aimed. Honest.", strokes: [{ c: 'letter', vx: 12.623, vy: -5.496 }, { c: 'letter', vx: 19.357, vy: -3.721 }] } },
  { who: 'Rook', round: { v: 6, hole: 'tang-1', says: "Is the jar meant to look at me like that", strokes: [{ c: 'letter', vx: 14.763, vy: -12.955 }] } },
  { who: 'Heron', round: { v: 6, hole: 'tang-2', says: "The kite knows the way better than I do.", strokes: [{ c: 'letter', vx: 17.31, vy: -32.448, tap: 259 }] } },
  { who: 'Magpie', round: { v: 6, hole: 'tang-2', says: "Hot air: finally useful.", strokes: [{ c: 'letter', vx: 10.464, vy: -33.133, tap: 250 }] } },
  { who: 'Wren', round: { v: 6, hole: 'tang-2', says: "Went in by the chimney like a burglar.", strokes: [{ c: 'letter', vx: 16.027, vy: -31.639, tap: 280 }] } },
  { who: 'Crane', round: { v: 6, hole: 'tang-2', says: "Send a taller courier.", strokes: [{ c: 'letter', vx: 1.396, vy: -39.976 }, { c: 'letter', vx: 1.396, vy: -39.976 }, { c: 'letter', vx: 1.396, vy: -39.976 }, { c: 'letter', vx: 17.409, vy: -36.013, tap: 172 }] } },
  { who: 'Plover', round: { v: 6, hole: 'tang-2', says: "Do not ask how many it took.", strokes: [{ c: 'letter', vx: 15.105, vy: -37.039, tap: 326 }] } },
  { who: 'Swift', round: { v: 6, hole: 'tang-2', says: "", strokes: [{ c: 'letter', vx: 26.362, vy: -25.669, tap: 155 }] } },
  { who: 'Rook', round: { v: 6, hole: 'tang-2', says: "The tower won this one.", strokes: [{ c: 'letter', vx: 18.809, vy: -35.302, tap: 226 }] } },
  { who: 'Heron', round: { v: 6, hole: 'sea-1', says: "Wish you were down here.", strokes: [{ c: 'anchor', vx: 21.131, vy: -32.011, tap: 183 }] } },
  { who: 'Magpie', round: { v: 6, hole: 'sea-1', says: "Bottles fall up. Nobody warned me.", strokes: [{ c: 'anchor', vx: 19.628, vy: -33.439, tap: 136 }] } },
  { who: 'Wren', round: { v: 6, hole: 'sea-1', says: "Cut the stone, kept the string.", strokes: [{ c: 'anchor', vx: 23.401, vy: -31.075, tap: 215 }] } },
  { who: 'Crane', round: { v: 6, hole: 'sea-1', says: "Slightly damp, sorry.", strokes: [{ c: 'anchor', vx: 15.093, vy: -37.043 }, { c: 'anchor', vx: 1.341, vy: -38.406, tap: 232 }] } },
  { who: 'Plover', round: { v: 6, hole: 'sea-1', says: "", strokes: [{ c: 'anchor', vx: 7.248, vy: -36.976 }, { c: 'anchor', vx: 8.187, vy: -34.155, tap: 170 }] } },
  { who: 'Swift', round: { v: 6, hole: 'sea-1', says: "The fish read it first.", strokes: [{ c: 'anchor', vx: 19.112, vy: -35.139 }, { c: 'anchor', vx: 1.396, vy: -39.976, tap: 163 }] } },
  { who: 'Rook', round: { v: 6, hole: 'sea-1', says: "Sent from the ceiling, somehow", strokes: [{ c: 'anchor', vx: 19.295, vy: -35.039, tap: 104 }] } },
  { who: 'Heron', round: { v: 6, hole: 'moon-1', says: "Miles and miles.", strokes: [{ c: 'capsule', vx: 5.194, vy: -12.329, tap: 490 }, { c: 'capsule', vx: 8.515, vy: -0.745, tap: 36 }] } },
  { who: 'Magpie', round: { v: 6, hole: 'moon-1', says: "Braked. On purpose.", strokes: [{ c: 'capsule', vx: 6.773, vy: -10.859, tap: 567 }, { c: 'capsule', vx: 3.346, vy: -0.293 }] } },
  { who: 'Wren', round: { v: 6, hole: 'moon-1', says: "Took the long way round the dark.", strokes: [{ c: 'capsule', vx: 7.093, vy: -12.627, tap: 518 }, { c: 'capsule', vx: 4.304, vy: -0.377 }] } },
  { who: 'Crane', round: { v: 6, hole: 'moon-1', says: "Nothing floats here. I checked twice.", strokes: [{ c: 'capsule', vx: 11.391, vy: -0.997 }] } },
  { who: 'Plover', round: { v: 6, hole: 'moon-1', says: "One small tap for a pigeon.", strokes: [{ c: 'capsule', vx: 7.359, vy: -3.443, tap: 467 }] } },
  { who: 'Swift', round: { v: 6, hole: 'moon-1', says: "", strokes: [{ c: 'capsule', vx: 8.391, vy: -0.734 }, { c: 'capsule', vx: 4.081, vy: -0.886, tap: 104 }] } },
  { who: 'Rook', round: { v: 6, hole: 'moon-1', says: "The crater has my letters. All of them.", strokes: [{ c: 'capsule', vx: 7.804, vy: -0.683, tap: 265 }, { c: 'capsule', vx: 3.593, vy: -0.314, tap: 188 }, { c: 'capsule', vx: 5.246, vy: -0.459, tap: 66 }] } },
  { who: 'Heron', round: { v: 6, hole: 'tang-3', says: "Mind the curtain.", strokes: [{ c: 'letter', vx: 22.628, vy: -18.851, tap: 152 }] } },
  { who: 'Magpie', round: { v: 6, hole: 'tang-3', says: "Two winds, one opinion each.", strokes: [{ c: 'letter', vx: 21.633, vy: -15.878, tap: 187 }] } },
  { who: 'Wren', round: { v: 6, hole: 'tang-3', says: "Opened it late. Like everything else.", strokes: [{ c: 'letter', vx: 24.577, vy: -21.154, tap: 143 }] } },
  { who: 'Crane', round: { v: 6, hole: 'tang-3', says: "Swept in with the dust.", strokes: [{ c: 'letter', vx: 24.721, vy: -10.253 }, { c: 'letter', vx: 13.296, vy: -4.584 }] } },
  { who: 'Plover', round: { v: 6, hole: 'tang-3', says: "", strokes: [{ c: 'letter', vx: 28.478, vy: -7.666 }, { c: 'letter', vx: 20.753, vy: -7.713 }] } },
  { who: 'Swift', round: { v: 6, hole: 'tang-3', says: "The high wind sent it back unread.", strokes: [{ c: 'letter', vx: 18.509, vy: -19.385, tap: 162 }] } },
  { who: 'Rook', round: { v: 6, hole: 'tang-3', says: "Is this the right arcade", strokes: [{ c: 'letter', vx: 22.37, vy: -13.632, tap: 245 }] } },
  { who: 'Heron', round: { v: 6, hole: 'sea-2', says: "Found the wreck. The wreck found me.", strokes: [{ c: 'bottle', vx: 21.279, vy: -27.462, tap: 398 }] } },
  { who: 'Magpie', round: { v: 6, hole: 'sea-2', says: "Up, over, glug.", strokes: [{ c: 'bottle', vx: 16.917, vy: -32.131, tap: 361 }] } },
  { who: 'Wren', round: { v: 6, hole: 'sea-2', says: "Pulled the cork like bad news.", strokes: [{ c: 'bottle', vx: 20.523, vy: -31.765, tap: 324 }] } },
  { who: 'Crane', round: { v: 6, hole: 'sea-2', says: "If found, please write back.", strokes: [{ c: 'bottle', vx: 29.379, vy: -27.146, tap: 395 }, { c: 'bottle', vx: 39.848, vy: -3.486, tap: 327 }] } },
  { who: 'Plover', round: { v: 6, hole: 'sea-2', says: "The tide and I are not speaking.", strokes: [{ c: 'bottle', vx: 34.267, vy: -20.634, tap: 344 }] } },
  { who: 'Swift', round: { v: 6, hole: 'sea-2', says: "", strokes: [{ c: 'bottle', vx: 39.848, vy: -3.486 }, { c: 'bottle', vx: 33.922, vy: -2.968 }, { c: 'bottle', vx: 5.628, vy: -0.492, tap: 9 }] } },
  { who: 'Rook', round: { v: 6, hole: 'sea-2', says: "Still down here. Send bottles.", strokes: [{ c: 'bottle', vx: 32.381, vy: -21.859 }, { c: 'bottle', vx: 27.34, vy: -2.392, tap: 86 }] } },
  { who: 'Heron', round: { v: 6, hole: 'moon-2', says: "Off the wall, as planned. Mostly.", strokes: [{ c: 'capsule', vx: -9.37, vy: -1.022, tap: 628 }] } },
  { who: 'Magpie', round: { v: 6, hole: 'moon-2', says: "The rock gave it back.", strokes: [{ c: 'capsule', vx: -9.672, vy: -1.868, tap: 599 }] } },
  { who: 'Wren', round: { v: 6, hole: 'moon-2', says: "Delivered to my own cellar.", strokes: [{ c: 'capsule', vx: -10.64, vy: -2.209, tap: 634 }] } },
  { who: 'Crane', round: { v: 6, hole: 'moon-2', says: "I live upstairs from the jar, it turns out.", strokes: [{ c: 'capsule', vx: -8.536, vy: -0.747, tap: 103 }, { c: 'capsule', vx: -10.837, vy: -0.948, tap: 556 }] } },
  { who: 'Plover', round: { v: 6, hole: 'moon-2', says: "", strokes: [{ c: 'capsule', vx: 3.685, vy: -0.322 }, { c: 'capsule', vx: -6.341, vy: -0.72 }, { c: 'capsule', vx: -2.944, vy: -1.033 }] } },
  { who: 'Swift', round: { v: 6, hole: 'moon-2', says: "Bounced it. Meant to.", strokes: [{ c: 'capsule', vx: -7.809, vy: -0.683, tap: 776 }, { c: 'capsule', vx: -2.127, vy: -0.186, tap: 41 }] } },
  { who: 'Rook', round: { v: 6, hole: 'moon-2', says: "It went the other way first", strokes: [{ c: 'capsule', vx: 8.202, vy: -0.718, tap: 304 }, { c: 'capsule', vx: -6.584, vy: -2.429 }] } },
];
