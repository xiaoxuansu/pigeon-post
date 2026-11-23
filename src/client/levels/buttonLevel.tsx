import { useEffect, useRef, useState } from 'react';
import type { LevelDef, StageProps } from './types';

const MSGS = [
  'You pressed it. Timer reset.',
  'This level is honest. First time for everything.',
  'Free will: test failed',
  'Your hand was faster than your brain',
];

const ButtonStage = ({ ctx }: StageProps) => {
  const [remain, setRemain] = useState(10.0);
  const [resetKey, setResetKey] = useState(0);
  const msgIdx = useRef(0);
  const solveSent = useRef(false);

  useEffect(() => {
    const iv = window.setInterval(() => {
      setRemain((r) => Math.max(0, Math.round((r - 0.1) * 10) / 10));
    }, 100);
    return () => window.clearInterval(iv);
  }, [resetKey]);

  useEffect(() => {
    if (remain <= 0 && !solveSent.current) {
      solveSent.current = true;
      ctx.onSolve();
    }
  }, [remain, ctx]);

  return (
    <>
      <p className="holdout">
        Hold out for <b>{remain.toFixed(1)}</b>s
      </p>
      <button
        className="big-red"
        onPointerDown={(e) => {
          e.preventDefault();
          if (ctx.solved || solveSent.current) return;
          setRemain(10.0);
          setResetKey((k) => k + 1);
          ctx.onFail(MSGS[msgIdx.current++ % MSGS.length] ?? '');
        }}
      >
        just one tap
      </button>
      <span
        className={remain <= 6.9 ? 'tempt show' : 'tempt'}
        style={{ left: '8%', top: '62%' }}
      >
        pressing it feels amazing
      </span>
      <span
        className={remain <= 3.5 ? 'tempt show' : 'tempt'}
        style={{ right: '6%', top: '72%' }}
      >
        everyone else pressed it
      </span>
    </>
  );
};

export const buttonLevel: LevelDef = {
  id: 'button',
  family: 'Meta twist',
  hintAfter: 3,
  hint: 'This one time, the rules are telling the truth.',
  instruction: () => 'Do NOT press that button',
  Stage: ButtonStage,
};
