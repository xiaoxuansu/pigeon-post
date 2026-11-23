import { useRef } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { LevelDef, StageProps } from './types';

const MSGS = [
  'They are identical. Truly.',
  'Stop looking. Same pixels.',
  'Even the whiskers match.',
  'More taps on two innocent pictures',
  'The pictures: “we are clones”',
];

const Scene = () => (
  <>
    <span>🐱</span>
    <span>🌼</span>
    <span>🧦</span>
    <span>🪴</span>
  </>
);

const DifferenceStage = ({ ctx }: StageProps) => {
  const msgIdx = useRef(0);
  const failTap = (e: ReactPointerEvent) => {
    e.preventDefault();
    const el = e.currentTarget;
    el.classList.remove('wobble');
    if (el instanceof HTMLElement) void el.offsetWidth;
    el.classList.add('wobble');
    ctx.onFail(MSGS[msgIdx.current++ % MSGS.length] ?? '');
  };
  return (
    <>
      <div className="pair">
        <div className="pic" onPointerDown={failTap}>
          <Scene />
        </div>
        <div className="pic" onPointerDown={failTap}>
          <Scene />
        </div>
      </div>
      <p className="stage-caption">
        Picture A · Picture B (pixel-identical, honestly)
      </p>
    </>
  );
};

export const differenceLevel: LevelDef = {
  id: 'difference',
  family: 'The prompt is a prop',
  hintAfter: 4,
  hint: 'The pictures are innocent. Re-read the prompt. Word by word.',
  hint2: 'The answer is hiding inside the question. Literally tap it.',
  instruction: (ctx) => (
    <>
      Spot the{' '}
      <span
        className="trick-word"
        onPointerDown={(e) => {
          e.preventDefault();
          ctx.onSolve();
        }}
      >
        difference
      </span>{' '}
      between the two pictures
    </>
  ),
  Stage: DifferenceStage,
};
