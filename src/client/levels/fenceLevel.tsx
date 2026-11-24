import { useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { LevelDef, StageProps } from './types';
import { PixelSprite } from '../pixel/PixelSprite';
import { PAL } from '../pixel/palette';
import { HAMMER } from '../pixel/props';

type Pct = { x: number; y: number };

/** Slat layout: five positions, #1 and #3 are missing. */
const GAP_SLOTS = [1, 3];

const GAP_FAILS = [
  'Nothing to patch it with.',
  'Wishing is not carpentry.',
  'The hole remains hole-shaped.',
];

const FenceStage = ({ ctx }: StageProps) => {
  const [digitUsed, setDigitUsed] = useState<[boolean, boolean]>([false, false]);
  const [filled, setFilled] = useState<[boolean, boolean]>([false, false]);
  const [dragging, setDragging] = useState<{ digit: number; pos: Pct } | null>(
    null
  );
  const gapRefs = useRef<(HTMLDivElement | null)[]>([null, null]);
  const gapIdx = useRef(0);
  const solveSent = useRef(false);

  const toPct = (cx: number, cy: number): Pct | null => {
    const r = ctx.stageRef.current?.getBoundingClientRect();
    if (!r || r.width === 0) return null;
    return {
      x: Math.min(96, Math.max(4, ((cx - r.left) / r.width) * 100)),
      y: Math.min(96, Math.max(4, ((cy - r.top) / r.height) * 100)),
    };
  };

  const onDigitDown =
    (digit: number) => (e: ReactPointerEvent<HTMLButtonElement>) => {
      if (digitUsed[digit] || ctx.solved) return;
      e.preventDefault();
      const el = e.currentTarget;
      el.setPointerCapture(e.pointerId);

      const move = (ev: PointerEvent) => {
        const p = toPct(ev.clientX, ev.clientY);
        if (p) setDragging({ digit, pos: p });
      };
      const up = (ev: PointerEvent) => {
        el.removeEventListener('pointermove', move);
        el.removeEventListener('pointerup', up);
        el.removeEventListener('pointercancel', up);
        setDragging(null);
        for (let g = 0; g < 2; g++) {
          if (filled[g]) continue;
          const rect = gapRefs.current[g]?.getBoundingClientRect();
          if (
            rect &&
            ev.clientX > rect.left - 14 &&
            ev.clientX < rect.right + 14 &&
            ev.clientY > rect.top - 14 &&
            ev.clientY < rect.bottom + 14
          ) {
            const nextFilled: [boolean, boolean] = [...filled];
            nextFilled[g] = true;
            setFilled(nextFilled);
            setDigitUsed((prev) => {
              const next: [boolean, boolean] = [...prev];
              next[digit] = true;
              return next;
            });
            if (nextFilled.every(Boolean) && !solveSent.current) {
              solveSent.current = true;
              ctx.notify('Good as new. The sign now just says LEVEL.');
              window.setTimeout(() => ctx.onSolve(), 900);
            }
            return;
          }
        }
      };
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
    };

  let gapCursor = 0;

  return (
    <>
      <div className="plaque">
        <span>LEVEL</span>
        {[0, 1].map((d) =>
          digitUsed[d] ? (
            <span key={d} className="plaque-digit used">
              &nbsp;
            </span>
          ) : (
            <button
              key={d}
              className="plaque-digit"
              onPointerDown={onDigitDown(d)}
            >
              1
            </button>
          )
        )}
      </div>

      <div className="fence">
        {[0, 1, 2, 3, 4].map((s) => {
          if (GAP_SLOTS.includes(s)) {
            const g = gapCursor++;
            return filled[g] ? (
              <div key={s} className="slat patched" />
            ) : (
              <div
                key={s}
                className="slat-gap"
                ref={(el) => {
                  gapRefs.current[g] = el;
                }}
                onPointerDown={(e) => {
                  e.preventDefault();
                  ctx.onFail(GAP_FAILS[gapIdx.current++ % GAP_FAILS.length] ?? '');
                }}
              />
            );
          }
          return <div key={s} className="slat" />;
        })}
        <div className="fence-rail" />
      </div>

      <button
        className="hammer"
        aria-label="Hammer"
        onPointerDown={(e) => {
          e.preventDefault();
          ctx.onFail('Nails, yes. Wood, no.');
        }}
      >
        <PixelSprite art={HAMMER} palette={PAL} />
      </button>

      {dragging && (
        <div
          className="digit-slat"
          style={{ left: `${dragging.pos.x}%`, top: `${dragging.pos.y}%` }}
        >
          1
        </div>
      )}
    </>
  );
};

export const fenceLevel: LevelDef = {
  id: 'fence',
  family: 'Meta twist',
  hintAfter: 6,
  hint: 'You need two straight planks. Look up.',
  hint2: 'The two 1s in LEVEL 11 are exactly slat-shaped.',
  par: 4,
  instruction: () => 'Fix the fence',
  Stage: FenceStage,
};
