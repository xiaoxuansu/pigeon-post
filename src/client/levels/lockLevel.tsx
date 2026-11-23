import { useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { LevelDef, StageProps } from './types';

type Pct = { x: number; y: number };

const HINT_HOME: Pct = { x: 82, y: 88 };

const LockStage = ({ ctx }: StageProps) => {
  const [unlocked, setUnlocked] = useState(false);
  const [matFlipped, setMatFlipped] = useState(false);
  const [pill, setPill] = useState<Pct>(HINT_HOME);
  const lockRef = useRef<HTMLButtonElement | null>(null);
  const solveSent = useRef(false);

  const toPct = (cx: number, cy: number): Pct | null => {
    const r = ctx.stageRef.current?.getBoundingClientRect();
    if (!r || r.width === 0) return null;
    return {
      x: Math.min(94, Math.max(6, ((cx - r.left) / r.width) * 100)),
      y: Math.min(94, Math.max(6, ((cy - r.top) / r.height) * 100)),
    };
  };

  const onPillDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (unlocked || ctx.solved) return;
    e.preventDefault();
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const sx = e.clientX;
    const sy = e.clientY;
    let dragging = false;

    const move = (ev: PointerEvent) => {
      if (!dragging && Math.hypot(ev.clientX - sx, ev.clientY - sy) > 10) {
        dragging = true;
      }
      if (dragging) {
        const p = toPct(ev.clientX, ev.clientY);
        if (p) setPill(p);
      }
    };
    const up = (ev: PointerEvent) => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      if (!dragging) {
        // A tap gives an honest hint — and it is the whole level.
        ctx.notify('Hint: the key is closer than you think.');
        return;
      }
      const lock = lockRef.current?.getBoundingClientRect();
      if (
        lock &&
        ev.clientX > lock.left - 12 &&
        ev.clientX < lock.right + 12 &&
        ev.clientY > lock.top - 12 &&
        ev.clientY < lock.bottom + 12
      ) {
        setUnlocked(true);
        ctx.notify('It was the hint all along.');
        window.setTimeout(() => {
          if (!solveSent.current) {
            solveSent.current = true;
            ctx.onSolve();
          }
        }, 900);
      } else {
        setPill(HINT_HOME);
      }
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };

  const jiggle = (e: ReactPointerEvent<HTMLElement>, msg: string) => {
    e.preventDefault();
    const el = e.currentTarget;
    el.classList.remove('wobble');
    if (el instanceof HTMLElement) void el.offsetWidth;
    el.classList.add('wobble');
    ctx.onFail(msg);
  };

  return (
    <>
      <div className={unlocked ? 'chest open' : 'chest'}>
        <div className="chest-lid" />
        {unlocked && (
          <span className="chest-glow" aria-hidden="true">
            ✨
          </span>
        )}
        <button
          ref={lockRef}
          className="padlock"
          aria-label="Lock"
          onPointerDown={(e) => {
            if (!unlocked) jiggle(e, 'Locked. Shocking.');
          }}
        >
          {unlocked ? '🔓' : '🔒'}
        </button>
      </div>

      <button
        className={matFlipped ? 'mat flipped' : 'mat'}
        onPointerDown={(e) => {
          e.preventDefault();
          if (unlocked || ctx.solved) return;
          setMatFlipped((f) => !f);
          ctx.onFail('No key under the mat. Classic.');
        }}
      >
        {matFlipped ? '🧦' : 'WELCOME'}
      </button>

      <button
        className="plant"
        aria-label="Plant"
        onPointerDown={(e) => jiggle(e, 'Just dirt. Committed dirt.')}
      >
        🪴
      </button>

      <button
        className="hint-pill"
        style={{ left: `${pill.x}%`, top: `${pill.y}%` }}
        onPointerDown={onPillDown}
      >
        🗝️ HINT
      </button>
    </>
  );
};

export const lockLevel: LevelDef = {
  id: 'lock',
  family: 'The UI lies',
  hintAfter: 3,
  hint: 'The key is closer than you think.',
  hint2: 'That hint button has a key on it. Use it. Literally.',
  instruction: () => 'Open the lock',
  Stage: LockStage,
};
