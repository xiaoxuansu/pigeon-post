import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { LevelDef, StageProps } from './types';
import { PixelSprite } from '../pixel/PixelSprite';
import { PAL } from '../pixel/palette';
import { BULB_OFF, BULB_ON } from '../pixel/props';

type Bulb = { on: boolean; alive: boolean; popping: boolean };

const RIGS = [
  'Law of bulb conservation: max 4 lit',
  'The moment #5 lights up, another gives out',
  'Grid overload. One got cut.',
  'Physics holds a personal grudge',
];

const BulbsStage = ({ ctx }: StageProps) => {
  const [bulbs, setBulbs] = useState<Bulb[]>(() =>
    Array.from({ length: 5 }, () => ({ on: false, alive: true, popping: false }))
  );
  const [flickerIdx, setFlickerIdx] = useState<number | null>(null);
  const rigIdx = useRef(0);
  const solveSent = useRef(false);

  const aliveCount = bulbs.filter((b) => b.alive).length;
  const litCount = bulbs.filter((b) => b.alive && b.on).length;

  useEffect(() => {
    if (
      !solveSent.current &&
      aliveCount > 0 &&
      aliveCount < 5 &&
      litCount === aliveCount
    ) {
      solveSent.current = true;
      const t = window.setTimeout(() => ctx.onSolve(), 350);
      return () => window.clearTimeout(t);
    }
    return undefined;
  }, [aliveCount, litCount, ctx]);

  const toggle = (i: number) => {
    const b = bulbs[i];
    if (!b || !b.alive || b.popping || ctx.solved) return;
    if (b.on) {
      setBulbs((prev) =>
        prev.map((x, k) => (k === i ? { ...x, on: false } : x))
      );
      return;
    }
    setBulbs((prev) => prev.map((x, k) => (k === i ? { ...x, on: true } : x)));
    if (aliveCount === 5 && litCount === 4) {
      const litOthers = bulbs
        .map((x, k) => ({ x, k }))
        .filter((p) => p.x.alive && p.x.on && p.k !== i)
        .map((p) => p.k);
      // Rotate the victim deterministically so repeat attempts feel varied.
      const victim = litOthers[rigIdx.current % Math.max(1, litOthers.length)];
      window.setTimeout(() => {
        if (victim !== undefined) {
          setFlickerIdx(victim);
          window.setTimeout(() => {
            setBulbs((prev) =>
              prev.map((x, k) => (k === victim ? { ...x, on: false } : x))
            );
            setFlickerIdx(null);
          }, 420);
        }
        ctx.onFail(RIGS[rigIdx.current++ % RIGS.length] ?? '');
      }, 220);
    }
  };

  const popOut = (i: number) => {
    setBulbs((prev) =>
      prev.map((x, k) => (k === i ? { ...x, popping: true } : x))
    );
    window.setTimeout(() => {
      setBulbs((prev) =>
        prev.map((x, k) => (k === i ? { ...x, alive: false, popping: false } : x))
      );
    }, 200);
  };

  const onBulbPointerDown =
    (i: number) => (e: ReactPointerEvent<HTMLButtonElement>) => {
      const b = bulbs[i];
      if (!b || !b.alive || b.popping || ctx.solved) return;
      e.preventDefault();
      const btn = e.currentTarget;
      btn.setPointerCapture(e.pointerId);
      const sx = e.clientX;
      const sy = e.clientY;
      let dragging = false;

      const onMove = (ev: PointerEvent) => {
        const dx = ev.clientX - sx;
        const dy = ev.clientY - sy;
        if (!dragging && Math.hypot(dx, dy) > 12) {
          dragging = true;
          btn.classList.add('dragging');
        }
        if (dragging) {
          btn.style.transform = `translate(${dx}px, ${dy}px) scale(1.15)`;
        }
      };

      const onUp = (ev: PointerEvent) => {
        btn.removeEventListener('pointermove', onMove);
        btn.removeEventListener('pointerup', onUp);
        btn.removeEventListener('pointercancel', onUp);
        btn.classList.remove('dragging');
        btn.style.transform = '';
        if (dragging) {
          const rect = ctx.stageRef.current?.getBoundingClientRect();
          const out = rect
            ? ev.clientX < rect.left + 6 ||
              ev.clientX > rect.right - 6 ||
              ev.clientY < rect.top + 6 ||
              ev.clientY > rect.bottom - 6
            : false;
          if (out) popOut(i);
        } else {
          toggle(i);
        }
      };

      btn.addEventListener('pointermove', onMove);
      btn.addEventListener('pointerup', onUp);
      btn.addEventListener('pointercancel', onUp);
    };

  return (
    <>
      <div className="socket-line" />
      <div className="bulbs">
        {bulbs.map((b, i) =>
          b.alive ? (
            <button
              key={i}
              className={
                'bulb' +
                (b.popping ? ' popping' : '') +
                (flickerIdx === i ? ' flicker' : '')
              }
              data-on={b.on ? '1' : '0'}
              aria-label={`Bulb ${i + 1}`}
              onPointerDown={onBulbPointerDown(i)}
            >
              <PixelSprite
                art={b.on ? BULB_ON : BULB_OFF}
                palette={PAL}
                className="bulb-glass"
              />
            </button>
          ) : null
        )}
      </div>
      <p className="stage-caption counter">
        Lit {litCount} / {aliveCount}
      </p>
    </>
  );
};

export const bulbsLevel: LevelDef = {
  id: 'bulbs',
  family: 'Physics betrayal',
  hintAfter: 7,
  hint: 'Who said bulbs have to stay where they are?',
  hint2: 'Grab a bulb and drag it right out of the frame.',
  par: 4,
  instruction: () => 'Turn on all the lightbulbs',
  Stage: BulbsStage,
};
