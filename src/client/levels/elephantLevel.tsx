import { useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { LevelDef, StageProps } from './types';
import { PixelSprite } from '../pixel/PixelSprite';
import { PAL } from '../pixel/palette';
import { ELEPHANT, ELEPHANT_MINI, FRIDGE } from '../pixel/props';

type Pct = { x: number; y: number };

const FIT_SCALE = 0.42;
const HOME: Pct = { x: 32, y: 56 };

/** Desktop users cannot pinch — give them a corner resize handle. */
const SHOW_HANDLE =
  typeof matchMedia !== 'undefined' && !matchMedia('(any-pointer: coarse)').matches;

const BIG_FAILS = [
  'It does not fit. It is an elephant.',
  'The fridge made a sad noise.',
  'Physically, no.',
];

const ElephantStage = ({ ctx }: StageProps) => {
  const [pos, setPos] = useState<Pct>(HOME);
  const [scale, setScale] = useState(1);
  const [inFridge, setInFridge] = useState(false);
  const fridgeRef = useRef<HTMLDivElement | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinchBase = useRef<{ dist: number; scale: number } | null>(null);
  const bigIdx = useRef(0);
  const solveSent = useRef(false);

  const toPct = (cx: number, cy: number): Pct | null => {
    const r = ctx.stageRef.current?.getBoundingClientRect();
    if (!r || r.width === 0) return null;
    return {
      x: Math.min(92, Math.max(8, ((cx - r.left) / r.width) * 100)),
      y: Math.min(90, Math.max(10, ((cy - r.top) / r.height) * 100)),
    };
  };

  const insideFridge = (cx: number, cy: number): boolean => {
    const f = fridgeRef.current?.getBoundingClientRect();
    return (
      !!f && cx > f.left - 8 && cx < f.right + 8 && cy > f.top - 8 && cy < f.bottom + 8
    );
  };

  const tryDrop = (cx: number, cy: number) => {
    if (!insideFridge(cx, cy)) return;
    if (scale <= FIT_SCALE) {
      setInFridge(true);
      ctx.notify('Three steps: open, insert, close.');
      window.setTimeout(() => {
        if (!solveSent.current) {
          solveSent.current = true;
          ctx.onSolve();
        }
      }, 900);
    } else {
      setPos(HOME);
      ctx.onFail(BIG_FAILS[bigIdx.current++ % BIG_FAILS.length] ?? '');
    }
  };

  const onElephantDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (inFridge || ctx.solved) return;
    e.preventDefault();
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      if (a && b) {
        pinchBase.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), scale };
      }
    }
  };

  const onElephantMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!pointers.current.has(e.pointerId) || inFridge || ctx.solved) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size >= 2 && pinchBase.current) {
      const [a, b] = [...pointers.current.values()];
      if (a && b) {
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        const next = Math.min(
          1.25,
          Math.max(0.24, (pinchBase.current.scale * dist) / pinchBase.current.dist)
        );
        setScale(next);
      }
    } else if (pointers.current.size === 1) {
      const p = toPct(e.clientX, e.clientY);
      if (p) setPos(p);
    }
  };

  const onElephantUp = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.delete(e.pointerId);
    pinchBase.current = null;
    if (pointers.current.size === 0 && !inFridge && !ctx.solved) {
      tryDrop(e.clientX, e.clientY);
    }
  };

  const onHandleDown = (e: ReactPointerEvent<HTMLSpanElement>) => {
    if (inFridge || ctx.solved) return;
    e.preventDefault();
    e.stopPropagation();
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const startScale = scale;
    const r = ctx.stageRef.current?.getBoundingClientRect();
    if (!r) return;
    const cx = r.left + (pos.x / 100) * r.width;
    const cy = r.top + (pos.y / 100) * r.height;
    const startDist = Math.max(20, Math.hypot(e.clientX - cx, e.clientY - cy));
    const move = (ev: PointerEvent) => {
      const dist = Math.max(10, Math.hypot(ev.clientX - cx, ev.clientY - cy));
      setScale(Math.min(1.25, Math.max(0.24, (startScale * dist) / startDist)));
    };
    const up = () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };

  return (
    <>
      <div
        className={inFridge ? 'fridge closed' : 'fridge'}
        ref={fridgeRef}
        onPointerDown={(e) => {
          e.preventDefault();
          if (!inFridge && !ctx.solved)
            ctx.onFail('Plenty of room. For a sandwich.');
        }}
      >
        <PixelSprite art={FRIDGE} palette={PAL} className="fridge-body" />
        {inFridge && (
          <PixelSprite art={ELEPHANT_MINI} palette={PAL} className="fridge-tenant" />
        )}
      </div>

      {!inFridge && (
        <button
          className="elephant"
          style={{
            left: `${pos.x}%`,
            top: `${pos.y}%`,
            transform: `translate(-50%, -50%) scale(${scale})`,
          }}
          aria-label="Elephant"
          onPointerDown={onElephantDown}
          onPointerMove={onElephantMove}
          onPointerUp={onElephantUp}
          onPointerCancel={onElephantUp}
        >
          <PixelSprite art={ELEPHANT} palette={PAL} />
          {SHOW_HANDLE && (
            <span
              className="resize-handle"
              style={{ transform: `scale(${(1 / scale).toFixed(3)})` }}
              onPointerDown={onHandleDown}
            >
              ⤡
            </span>
          )}
        </button>
      )}
      <p className="stage-caption floor">
        {inFridge ? 'Snug.' : 'The fridge hums, unbothered.'}
      </p>
    </>
  );
};

export const elephantLevel: LevelDef = {
  id: 'elephant',
  family: 'Physics betrayal',
  hintAfter: 4,
  hint: 'Elephants come in sizes.',
  hint2: SHOW_HANDLE
    ? 'Grab the ⤡ corner handle and shrink it until it is fridge-sized.'
    : 'Pinch it with two fingers until it is fridge-sized.',
  instruction: () => 'Put the elephant in the fridge',
  Stage: ElephantStage,
};
