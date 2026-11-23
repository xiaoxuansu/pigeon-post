import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { LevelDef, StageProps } from './types';

const SPOTS: CSSProperties[] = [
  { top: 8, right: 8, left: 'auto', bottom: 'auto' },
  { top: 8, left: 8, right: 'auto', bottom: 'auto' },
  { bottom: 8, right: 8, top: 'auto', left: 'auto' },
  { bottom: 8, left: 8, top: 'auto', right: 'auto' },
  { top: '45%', right: -14, left: 'auto', bottom: 'auto' },
];

const DODGES = [
  'The ✕ says: can’t touch this',
  'It dodged. Again.',
  'It runs on determination. Yours.',
  'So close. Forever close.',
];

const CLAIMS = [
  'You are the 1,000,001st person to tap CLAIM',
  'Your prize: another ad',
  'Claim failed — stock is at -3',
];

const AdStage = ({ ctx }: StageProps) => {
  const [spot, setSpot] = useState(0);
  const [skipVisible, setSkipVisible] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(99);
  const dodgeIdx = useRef(0);
  const claimIdx = useRef(0);

  useEffect(() => {
    const skipTimer = window.setTimeout(() => setSkipVisible(true), 6000);
    const tick = window.setInterval(
      () =>
        setSecondsLeft((s) =>
          // Ads being ads: the countdown occasionally goes back up.
          Math.random() < 0.12 ? Math.min(99, s + 3) : Math.max(1, s - 1)
        ),
      1000
    );
    return () => {
      window.clearTimeout(skipTimer);
      window.clearInterval(tick);
    };
  }, []);

  const dodge = () => {
    setSpot((s) => {
      let n = s;
      while (n === s) n = Math.floor(Math.random() * SPOTS.length);
      return n;
    });
  };

  return (
    <>
      <div className="ad">
        <span className="ad-badge">AD</span>
        <h4>
          🎉 Congrats! You are today’s
          <br />
          1,000,000th player
        </h4>
        <p>Claim your amazing prize (totally real)</p>
        <button
          className="ad-claim"
          onPointerDown={(e) => {
            e.preventDefault();
            ctx.onFail(CLAIMS[claimIdx.current++ % CLAIMS.length] ?? '');
          }}
        >
          CLAIM PRIZE 🎁
        </button>
        <button
          className="ad-x"
          style={SPOTS[spot] ?? {}}
          aria-label="Close ad"
          onPointerDown={(e) => {
            e.preventDefault();
            dodge();
            ctx.onFail(DODGES[dodgeIdx.current++ % DODGES.length] ?? '');
          }}
          onPointerEnter={(e) => {
            if (e.pointerType === 'mouse') dodge();
          }}
        >
          ✕
        </button>
      </div>
      <span className="ad-timer">Ad ends in {secondsLeft}s</span>
      <button
        className={skipVisible ? 'ad-skip show' : 'ad-skip'}
        onClick={() => {
          if (skipVisible) ctx.onSolve();
        }}
      >
        Skip ad ›
      </button>
    </>
  );
};

export const adLevel: LevelDef = {
  id: 'ad',
  family: 'The UI lies',
  hintAfter: 4,
  hint: 'That ✕ is unclickable. Ads always have another way out… give it a moment.',
  hint2: 'Wait a few seconds — a “Skip ad” appears in the bottom corner.',
  instruction: () => 'Close this ad',
  Stage: AdStage,
};
