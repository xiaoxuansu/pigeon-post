import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { LevelDef, StageProps } from './types';
import { PixelSprite } from '../pixel/PixelSprite';
import { Cameo } from '../pixel/Cameo';
import {
  CHEST_BASE,
  CHEST_LID,
  KEY,
  LOCK_PAL,
  MAT_BACK,
  MAT_FRONT,
  PADLOCK,
  PLANT,
  SOCK,
} from '../pixel/lockSprites';

type Pct = { x: number; y: number };

const HINT_HOME: Pct = { x: 52, y: 88 };
const KEY_PAL = { K: 'currentColor' };

const LockStage = ({ ctx }: StageProps) => {
  const [unlocked, setUnlocked] = useState(false);
  const [matFlipped, setMatFlipped] = useState(false);
  const [pill, setPill] = useState<Pct>(HINT_HOME);
  const [mood, setMood] = useState<'idle' | 'taunt' | 'shock'>('idle');
  const [blink, setBlink] = useState(false);
  const lockRef = useRef<HTMLButtonElement | null>(null);
  const solveSent = useRef(false);
  const tauntTimer = useRef<number | undefined>(undefined);

  // Idle blink loop — the lock is alive and unimpressed.
  useEffect(() => {
    const iv = window.setInterval(() => {
      setBlink(true);
      window.setTimeout(() => setBlink(false), 160);
    }, 3200);
    return () => window.clearInterval(iv);
  }, []);

  /** The padlock laughs at you whenever anything in the room fails. */
  const taunt = () => {
    if (unlocked || ctx.solved) return;
    setMood('taunt');
    window.clearTimeout(tauntTimer.current);
    tauntTimer.current = window.setTimeout(() => setMood('idle'), 1200);
  };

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
        setMood('shock');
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
    taunt();
    ctx.onFail(msg);
  };

  const lockArt =
    mood === 'shock'
      ? PADLOCK.shock
      : mood === 'taunt'
        ? PADLOCK.taunt
        : blink
          ? PADLOCK.blink
          : PADLOCK.idle;

  return (
    <>
      <div className={unlocked ? 'px-chest open' : 'px-chest'}>
        <PixelSprite art={CHEST_LID} palette={LOCK_PAL} className="px-lid" />
        <PixelSprite art={CHEST_BASE} palette={LOCK_PAL} className="px-base" />
        {unlocked && (
          <span className="chest-glow" aria-hidden="true">
            ✨
          </span>
        )}
        <button
          ref={lockRef}
          className={mood === 'taunt' ? 'padlock giggling' : 'padlock'}
          aria-label="Lock"
          onPointerDown={(e) => {
            if (!unlocked) jiggle(e, 'Locked. Shocking.');
          }}
        >
          <PixelSprite art={lockArt} palette={LOCK_PAL} />
        </button>
      </div>

      <button
        className={matFlipped ? 'mat flipped' : 'mat'}
        aria-label="Welcome mat"
        onPointerDown={(e) => {
          e.preventDefault();
          if (unlocked || ctx.solved) return;
          setMatFlipped((f) => !f);
          taunt();
          ctx.onFail('No key under the mat. Classic.');
        }}
      >
        <PixelSprite art={matFlipped ? MAT_BACK : MAT_FRONT} palette={LOCK_PAL} />
        {matFlipped && <PixelSprite art={SOCK} palette={LOCK_PAL} className="mat-sock" />}
      </button>

      <button
        className="plant"
        aria-label="Plant"
        onPointerDown={(e) => jiggle(e, 'Just dirt. Committed dirt.')}
      >
        <PixelSprite art={PLANT} palette={LOCK_PAL} />
      </button>

      <button
        className="hint-pill"
        style={{ left: `${pill.x}%`, top: `${pill.y}%` }}
        onPointerDown={onPillDown}
      >
        <PixelSprite art={KEY} palette={KEY_PAL} className="key-icon" /> HINT
      </button>

      <Cameo
        x={101}
        y={62}
        flip
        quip="Herring watched you check the mat. Twice."
        notify={ctx.notify}
      />
    </>
  );
};

export const lockLevel: LevelDef = {
  id: 'lock',
  family: 'The UI lies',
  hintAfter: 5,
  hint: 'The key is closer than you think.',
  hint2: 'That hint button has a key on it. Use it. Literally.',
  par: 5,
  instruction: () => 'Open the lock',
  Stage: LockStage,
};
