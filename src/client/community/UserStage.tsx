import { useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react';
import type { PropKind, UserLevel } from '../../shared/userLevels';
import { PixelSprite } from '../pixel/PixelSprite';
import type { PixelArt } from '../pixel/PixelSprite';
import { PAL } from '../pixel/palette';
import { LOCK_PAL, PLANT, SOCK } from '../pixel/lockSprites';
import { BALL, BULB_OFF, CUP, GIFT, HAMMER, LOG } from '../pixel/props';

export const PROP_ART: Record<PropKind, { art: PixelArt; w: number }> = {
  plant: { art: PLANT, w: 56 },
  sock: { art: SOCK, w: 40 },
  hammer: { art: HAMMER, w: 50 },
  cup: { art: CUP, w: 58 },
  bulb: { art: BULB_OFF, w: 48 },
  log: { art: LOG, w: 66 },
  gift: { art: GIFT, w: 52 },
  ball: { art: BALL, w: 36 },
};

type Pos = { dx: number; dy: number };

/**
 * Generic interpreter for community levels: renders the props,
 * runs the taps/drags, and checks the author's secret rule.
 */
export const UserStage = ({
  level,
  stageRef,
  solved,
  onFail,
  onSolve,
}: {
  level: UserLevel;
  stageRef: RefObject<HTMLDivElement | null>;
  solved: boolean;
  onFail: (msg: string) => void;
  onSolve: () => void;
}) => {
  const [offs, setOffs] = useState<Pos[]>(() => level.props.map(() => ({ dx: 0, dy: 0 })));
  const [gone, setGone] = useState<boolean[]>(() => level.props.map(() => false));
  const tapCounts = useRef<number[]>(level.props.map(() => 0));
  const solveSent = useRef(false);

  const solve = () => {
    if (!solveSent.current) {
      solveSent.current = true;
      onSolve();
    }
  };

  const propCenter = (i: number): { cx: number; cy: number } | null => {
    const r = stageRef.current?.getBoundingClientRect();
    const p = level.props[i];
    if (!r || !p || r.width === 0) return null;
    const o = offs[i] ?? { dx: 0, dy: 0 };
    return {
      cx: r.left + (p.x / 100) * r.width + o.dx,
      cy: r.top + (p.y / 100) * r.height + o.dy,
    };
  };

  const outsideStage = (cx: number, cy: number): boolean => {
    const r = stageRef.current?.getBoundingClientRect();
    return (
      !!r &&
      (cx < r.left + 6 || cx > r.right - 6 || cy < r.top + 6 || cy > r.bottom - 6)
    );
  };

  const onPropDown = (i: number) => (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (solved || gone[i]) return;
    e.preventDefault();
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const sx = e.clientX;
    const sy = e.clientY;
    let dragging = false;

    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - sx;
      const dy = ev.clientY - sy;
      if (!dragging && Math.hypot(dx, dy) > 12) dragging = true;
      if (dragging) {
        setOffs((prev) => prev.map((o, k) => (k === i ? { dx, dy } : o)));
      }
    };
    const up = (ev: PointerEvent) => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      const s = level.solution;
      if (!dragging) {
        if (s.type === 'tapTimes' && s.target === i) {
          tapCounts.current[i] = (tapCounts.current[i] ?? 0) + 1;
          if ((tapCounts.current[i] ?? 0) >= s.times) {
            solve();
            return;
          }
        }
        onFail(level.props[i]?.failMsg ?? 'Nope.');
        return;
      }
      if (s.type === 'dragOut' && s.from === i && outsideStage(ev.clientX, ev.clientY)) {
        setGone((prev) => prev.map((g, k) => (k === i ? true : g)));
        solve();
        return;
      }
      if (s.type === 'dragOnto' && s.from === i) {
        const target = propCenter(s.to);
        if (target && Math.hypot(ev.clientX - target.cx, ev.clientY - target.cy) < 60) {
          solve();
          return;
        }
      }
      setOffs((prev) => prev.map((o, k) => (k === i ? { dx: 0, dy: 0 } : o)));
      onFail('That goes nowhere. Interesting instinct though.');
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };

  return (
    <>
      {level.props.map((p, i) =>
        gone[i] ? null : (
          <button
            key={i}
            className="uprop"
            style={{
              left: `${p.x}%`,
              top: `${p.y}%`,
              width: `${PROP_ART[p.kind].w}px`,
              transform: `translate(-50%, -50%) translate(${offs[i]?.dx ?? 0}px, ${offs[i]?.dy ?? 0}px)`,
            }}
            aria-label={p.kind}
            onPointerDown={onPropDown(i)}
          >
            <PixelSprite
              art={PROP_ART[p.kind].art}
              palette={p.kind === 'plant' || p.kind === 'sock' ? LOCK_PAL : PAL}
            />
          </button>
        )
      )}
    </>
  );
};

/** Instruction line where (secretly) one word may be the answer. */
export const UserInstruction = ({
  level,
  solved,
  onSolve,
}: {
  level: UserLevel;
  solved: boolean;
  onSolve: () => void;
}) => {
  const s = level.solution;
  if (s.type !== 'tapWord') return <>{level.title}</>;
  const parts = level.title.split(/(\s+)/);
  return (
    <>
      {parts.map((part, i) => {
        const clean = part.replace(/[^\w']/g, '');
        if (clean && clean === s.word) {
          return (
            <span
              key={i}
              className="plain-word"
              onPointerDown={(e) => {
                e.preventDefault();
                if (!solved) onSolve();
              }}
            >
              {part}
            </span>
          );
        }
        return <span key={i}>{part}</span>;
      })}
    </>
  );
};
