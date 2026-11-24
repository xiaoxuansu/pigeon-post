import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react';
import type { LevelDef, StageProps } from './types';
import { PixelSprite } from '../pixel/PixelSprite';
import { PAL } from '../pixel/palette';
import { GIFT } from '../pixel/props';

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

const HEADLINES = [
  '🎉 Congrats! You are today’s 1,000,000th player',
  'WAIT! Don’t go! Your prize is RIGHT here',
  'FINAL OFFER!!! 400% off nothing',
  'ok fine. there is no prize. stay anyway?',
];

const SKIP_FAILS = [
  'Skipping ads is a premium feature.',
  'The Skip button is part of the ad.',
  'It really is.',
  'Skip is just an ad that says Skip.',
];

/** Pixels of horizontal drag per second of ad time (multiple swipes stack). */
const SCRUB_PX = 4;

const AdStage = ({ ctx }: StageProps) => {
  const [spot, setSpot] = useState(0);
  const [spot2, setSpot2] = useState(1);
  const [dodges, setDodges] = useState(0);
  const [claiming, setClaiming] = useState(false);
  const [headline, setHeadline] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(99);
  const [skipIn, setSkipIn] = useState(6);
  const [scrubbing, setScrubbing] = useState(false);
  const [ended, setEnded] = useState(false);
  const dodgeIdx = useRef(0);
  const claimIdx = useRef(0);
  const skipTaps = useRef(0);
  const scrubRef = useRef(false);
  const rewoundRef = useRef(false);
  const solveSent = useRef(false);
  const claimTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    const tick = window.setInterval(
      () =>
        setSecondsLeft((s) => {
          // The counter is a lie: it ticks, creeps back up, never reaches 0…
          if (scrubRef.current || solveSent.current) return s;
          return Math.random() < 0.12 ? Math.min(99, s + 3) : Math.max(1, s - 1);
        }),
      1000
    );
    const skipTick = window.setInterval(
      () => setSkipIn((s) => Math.max(0, s - 1)),
      1000
    );
    return () => {
      window.clearInterval(tick);
      window.clearInterval(skipTick);
      window.clearTimeout(claimTimer.current);
    };
  }, []);

  const dodge = (which: 1 | 2) => {
    const setter = which === 1 ? setSpot : setSpot2;
    setter((s) => {
      let n = s;
      while (n === s) n = Math.floor(Math.random() * SPOTS.length);
      return n;
    });
    setDodges((d) => d + 1);
  };

  const onX = (which: 1 | 2) => (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    dodge(which);
    const msg =
      which === 2
        ? 'Yes. There are two now.'
        : (DODGES[dodgeIdx.current++ % DODGES.length] ?? '');
    ctx.onFail(msg);
  };

  const onClaim = (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (claiming || ctx.solved) return;
    setClaiming(true);
    claimTimer.current = window.setTimeout(() => {
      setClaiming(false);
      setHeadline((h) => Math.min(h + 1, HEADLINES.length - 1));
      ctx.onFail(CLAIMS[claimIdx.current++ % CLAIMS.length] ?? '');
    }, 700);
  };

  const onSkip = (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (ctx.solved || ended) return;
    const tap = skipTaps.current++;
    ctx.onFail(SKIP_FAILS[Math.min(tap, SKIP_FAILS.length - 1)] ?? '');
  };

  /** …but the counter is also a scrubber. Fast-forward the ad. */
  const onTimerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (ctx.solved || ended) return;
    e.preventDefault();
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const sx = e.clientX;
    const start = secondsLeft;
    scrubRef.current = true;
    setScrubbing(true);

    const move = (ev: PointerEvent) => {
      if (solveSent.current) return;
      const next = Math.min(
        99,
        Math.max(0, start - Math.round((ev.clientX - sx) / SCRUB_PX))
      );
      setSecondsLeft(next);
      if (next === 99 && !rewoundRef.current) {
        rewoundRef.current = true;
        ctx.notify('You are rewinding an ad. Why.');
      }
      if (next === 0) {
        solveSent.current = true;
        setEnded(true);
        setScrubbing(false);
        ctx.notify('Ad ended. Legally.');
        window.setTimeout(() => ctx.onSolve(), 600);
      }
    };
    const up = () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      scrubRef.current = false;
      setScrubbing(false);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };

  return (
    <>
      <div className={ended ? 'ad ended' : 'ad'}>
        <span className="ad-badge">AD</span>
        <h4>{HEADLINES[headline]}</h4>
        <p>Claim your amazing prize (totally real)</p>
        <PixelSprite art={GIFT} palette={PAL} className="ad-gift" />
        <button className="ad-claim" onPointerDown={onClaim}>
          {claiming ? 'CLAIMING…' : 'CLAIM PRIZE'}
        </button>
        <button
          className="ad-x"
          style={SPOTS[spot] ?? {}}
          aria-label="Close ad"
          onPointerDown={onX(1)}
          onPointerEnter={(e) => {
            if (e.pointerType === 'mouse') dodge(1);
          }}
        >
          {dodges >= 4 ? '✕💦' : '✕'}
        </button>
        {dodges >= 3 && (
          <button
            className="ad-x"
            style={SPOTS[spot2] ?? {}}
            aria-label="Also not the close button"
            onPointerDown={onX(2)}
            onPointerEnter={(e) => {
              if (e.pointerType === 'mouse') dodge(2);
            }}
          >
            ✕
          </button>
        )}
      </div>

      <button
        className={
          'ad-timer' +
          (scrubbing ? ' scrubbing' : '') +
          (!ended && !scrubbing && ctx.fails >= 6 ? ' nudge' : '')
        }
        onPointerDown={onTimerDown}
      >
        {ended ? 'Ad ended ✓' : `Ad ends in ${secondsLeft}s`}
      </button>
      {skipIn > 0 ? (
        <span className="ad-skip show countdown">Skip in {skipIn}</span>
      ) : (
        <button className="ad-skip show" onPointerDown={onSkip}>
          Skip ad ›
        </button>
      )}
    </>
  );
};

export const adLevel: LevelDef = {
  id: 'ad',
  family: 'The UI lies',
  hintAfter: 6,
  hint: 'You can’t close an ad. Nobody said you can’t fast-forward one.',
  hint2: 'That “Ad ends in …s” counter is draggable. Drag it to zero.',
  par: 4,
  instruction: () => 'Close this ad',
  Stage: AdStage,
};
