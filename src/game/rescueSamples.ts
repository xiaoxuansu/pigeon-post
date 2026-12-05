// Pigeon Post, the rescue game: SAMPLE rounds, for a board that would otherwise be empty until there
// is a server with real players behind it.
// The day's letters change every day, so sample rounds cannot be written down ahead: each one is PLAYED,
// on the spot, by a scripted thumb under the rules in ./rescue.ts. A thumb sees only what a player sees on
// the first two letters (whether a tap right now would deliver) and presses a reaction time after that
// turns true, with its own unsteadiness; one of them (Rook) presses whenever it feels like it. The taps it
// made are then handed to the referee (replay in ./rescueRecord.ts), and only the referee's score is shown.
// They are SAMPLES. The page says so on every row; they are never passed off as people.
import { HOLES, LETTERS, REACT, STEP, WORLDS, emptyScore, flight, rngOf, slotOf, tally, throwFor } from './rescue';
import { RULES, replay, seedOf, worldOfDay } from './rescueRecord';
import type { DayRound, Replayed } from './rescueRecord';

/** `react` and `shake` are seconds; `wild` is the share of letters pressed at any old moment; `sleepy` the share never pressed */
export type Thumb = { who: string; react: number; shake: number; wild: number; sleepy: number; says: string[] };
export const THUMBS: Thumb[] = [
  { who: 'Heron', react: 0.11, shake: 0.03, wild: 0, sleepy: 0, says: ['Arrived before the tea went cold.', 'Steady hands, borrowed wind.', ''] },
  { who: 'Magpie', react: 0.15, shake: 0.05, wild: 0.05, sleepy: 0, says: ['The tower blinked first.', '', 'Postage due: one bun.'] },
  { who: 'Wren', react: 0.2, shake: 0.06, wild: 0.08, sleepy: 0, says: ['Went in off the door. Meant it.', 'Tell the goose I said hello.', ''] },
  { who: 'Plover', react: 0.24, shake: 0.08, wild: 0.12, sleepy: 0.04, says: ['', 'Do not ask about letter six.', 'Slightly damp, sorry.'] },
  { who: 'Rook', react: 0.3, shake: 0.12, wild: 0.45, sleepy: 0.1, says: ['Is the tower meant to look at me like that', 'I aimed. Honest.', ''] },
];

export type SampleRound = { who: string; round: DayRound; t: Replayed };

/** One thumb plays one day: ten letters, each pressed the way this thumb presses. Then the referee has the last word. */
export const playSample = (day: number, k: number): SampleRound | null => {
  const th = THUMBS[k];
  if (!th) return null;
  const id = worldOfDay(day);
  const w = WORLDS[id];
  const seed = seedOf(day);
  const r = rngOf(seed * 9973 + (k + 1) * 6151);
  const gauss = () => {
    let a = 0;
    for (let i = 0; i < 6; i++) a += r();
    return (a - 3) / Math.sqrt(0.5);
  };
  let open = Array.from({ length: HOLES }, () => true);
  const s = emptyScore();
  let combo = 0;
  const taps: number[] = [];
  let fresh = false;
  for (let i = 0; i < LETTERS; i++) {
    // the letter of the level this letter of the round is flown as (the breather follows the reopening)
    const n = slotOf(i, fresh);
    const { launch, offer } = throwFor(w, n, open, seed);
    let at = -1;
    const mood = r();
    if (mood < th.sleepy) at = -1;
    else if (mood < th.sleepy + th.wild) at = Math.floor(r() * Math.max(REACT, offer.steps));
    else {
      // watch the letter: the first moment from which a tap would deliver and still would a blink later
      let seen = -1;
      const blink = Math.round(th.react / STEP);
      for (let t = Math.max(0, REACT - blink); t < offer.steps && seen < 0; t++) {
        if (flight(w, n, launch, t, open).end.kind === 'in' && flight(w, n, launch, t + blink, open).end.kind === 'in') seen = t;
      }
      if (seen >= 0) at = Math.max(0, Math.round(seen + (th.react + gauss() * th.shake) / STEP));
    }
    taps.push(at);
    const t = tally(s, combo, open, flight(w, n, launch, at, open).end);
    combo = t.combo;
    open = t.open;
    fresh = t.flushed;
  }
  const says = th.says[(day + k) % th.says.length] ?? '';
  const round: DayRound = { v: RULES, day, world: id, taps, says };
  const t = replay(round);
  // a sample the referee would not accept, or scores differently from how it was played, is not shown at all
  if (!t.legal || t.score.points !== s.points || t.score.delivered !== s.delivered) return null;
  return { who: th.who, round, t };
};
