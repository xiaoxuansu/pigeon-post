import { useState } from 'react';
import type { LevelDef, StageProps } from './types';

type StroopButton = {
  label: string;
  ink: string;
  ok: boolean;
  msg: string;
};

const BUTTONS: StroopButton[] = [
  { label: 'RED', ink: 'var(--ok)', ok: true, msg: '' },
  {
    label: 'GREEN',
    ink: 'var(--accent)',
    ok: false,
    msg: 'Those letters are red.',
  },
  {
    label: 'BLUE',
    ink: '#E89B00',
    ok: false,
    msg: 'That is an orange BLUE. Confusing, right?',
  },
];

const shuffle = (arr: StroopButton[]): StroopButton[] =>
  [...arr].sort(() => Math.random() - 0.5);

/** Shuffled once per page load so the trap is not always in the same slot. */
const INITIAL: StroopButton[] = shuffle(BUTTONS);

const StroopStage = ({ ctx }: StageProps) => {
  const [buttons, setButtons] = useState<StroopButton[]>(INITIAL);
  return (
    <div className="stroop">
      {buttons.map((b) => (
        <button
          key={b.label}
          className="stroop-btn"
          style={{ color: b.ink }}
          onPointerDown={(e) => {
            e.preventDefault();
            if (b.ok) {
              ctx.onSolve();
            } else {
              ctx.onFail(b.msg);
              // Every miss reshuffles the row — no memorizing positions.
              setButtons(shuffle(BUTTONS));
            }
          }}
        >
          {b.label}
        </button>
      ))}
      <p className="stage-caption">
        System 1 reads words. System 2 sees colors.
      </p>
    </div>
  );
};

export const stroopLevel: LevelDef = {
  id: 'stroop',
  family: 'Brain trap',
  hintAfter: 3,
  hint: 'It asks for the color, not the word.',
  hint2: 'One button’s letters are painted green. Trust the paint, not the spelling.',
  instruction: () => 'Press the green button',
  Stage: StroopStage,
};
