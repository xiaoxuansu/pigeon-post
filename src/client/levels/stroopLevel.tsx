import { useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { LevelDef, StageProps } from './types';

type ChipId = 'blue' | 'yellow' | 'red';

type Chip = {
  id: ChipId;
  label: string;
  bg: string;
  fg: string;
  x: number;
  y: number;
  dx: number;
  dy: number;
  hidden: boolean;
};

type Merged = {
  kind: 'green' | 'orange' | 'purple';
  x: number;
  y: number;
  dx: number;
  dy: number;
};

const START: Omit<Chip, 'dx' | 'dy' | 'hidden'>[] = [
  { id: 'blue', label: 'BLUE', bg: '#4a90d9', fg: '#fff', x: 30, y: 28 },
  { id: 'yellow', label: 'YELLOW', bg: '#ffd235', fg: '#5b2d00', x: 70, y: 28 },
  { id: 'red', label: 'RED', bg: '#e4573d', fg: '#fff', x: 50, y: 64 },
];

const TAP_FAILS: Record<ChipId, string> = {
  blue: 'That is blue. Famously not green.',
  yellow: 'Yellow. Reading is believing.',
  red: 'Red. Not even close.',
};

const MIX: Record<string, Merged['kind']> = {
  'blue+yellow': 'green',
  'red+yellow': 'orange',
  'blue+red': 'purple',
};

const MIX_STYLE: Record<Merged['kind'], { label: string; bg: string; fg: string }> = {
  green: { label: 'GREEN', bg: '#1e8a4c', fg: '#fff' },
  orange: { label: 'ORANGE', bg: '#f08a24', fg: '#fff' },
  purple: { label: 'PURPLE', bg: '#8d77c4', fg: '#fff' },
};

const MIX_FAILS: Record<'orange' | 'purple', string> = {
  orange: 'Orange. Fashionable. Useless.',
  purple: 'Purple. Majestic. Useless.',
};

const MixStage = ({ ctx }: StageProps) => {
  const [chips, setChips] = useState<Chip[]>(() =>
    START.map((c) => ({ ...c, dx: 0, dy: 0, hidden: false }))
  );
  const [merged, setMerged] = useState<Merged | null>(null);
  const splitTimer = useRef<number | undefined>(undefined);

  const chipCenter = (c: Chip): { cx: number; cy: number } | null => {
    const r = ctx.stageRef.current?.getBoundingClientRect();
    if (!r || r.width === 0) return null;
    return {
      cx: r.left + (c.x / 100) * r.width + c.dx,
      cy: r.top + (c.y / 100) * r.height + c.dy,
    };
  };

  const onChipDown = (id: ChipId) => (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (ctx.solved || merged?.kind === 'green') return;
    e.preventDefault();
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const sx = e.clientX;
    const sy = e.clientY;
    let dragging = false;

    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - sx;
      const dy = ev.clientY - sy;
      if (!dragging && Math.hypot(dx, dy) > 10) dragging = true;
      if (dragging) {
        setChips((prev) => prev.map((c) => (c.id === id ? { ...c, dx, dy } : c)));
      }
    };
    const up = (ev: PointerEvent) => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      if (!dragging) {
        ctx.onFail(TAP_FAILS[id]);
        return;
      }
      setChips((prev) => {
        const me = prev.find((c) => c.id === id);
        const other = prev.find((c) => {
          if (c.id === id || c.hidden) return false;
          const p = chipCenter(c);
          return !!p && Math.hypot(ev.clientX - p.cx, ev.clientY - p.cy) < 56;
        });
        if (!me || !other) {
          return prev.map((c) => (c.id === id ? { ...c, dx: 0, dy: 0 } : c));
        }
        const kind = MIX[[id, other.id].sort().join('+')];
        if (!kind) return prev;
        setMerged({ kind, x: other.x, y: other.y, dx: other.dx, dy: other.dy });
        if (kind === 'green') {
          ctx.notify('Chemistry.');
        } else {
          window.clearTimeout(splitTimer.current);
          splitTimer.current = window.setTimeout(() => {
            setMerged(null);
            setChips((p) =>
              p.map((c) =>
                c.id === id || c.id === other.id
                  ? { ...c, dx: 0, dy: 0, hidden: false }
                  : c
              )
            );
            ctx.onFail(MIX_FAILS[kind]);
          }, 750);
        }
        return prev.map((c) =>
          c.id === id || c.id === other.id ? { ...c, hidden: true } : c
        );
      });
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };

  const mixedStyle = merged ? MIX_STYLE[merged.kind] : null;

  return (
    <>
      {chips.map((c) =>
        c.hidden ? null : (
          <button
            key={c.id}
            className="mix-chip"
            style={{
              left: `${c.x}%`,
              top: `${c.y}%`,
              background: c.bg,
              color: c.fg,
              transform: `translate(-50%, -50%) translate(${c.dx}px, ${c.dy}px)`,
            }}
            onPointerDown={onChipDown(c.id)}
          >
            {c.label}
          </button>
        )
      )}
      {merged && mixedStyle && (
        <button
          className={`mix-chip merged ${merged.kind}`}
          style={{
            left: `${merged.x}%`,
            top: `${merged.y}%`,
            background: mixedStyle.bg,
            color: mixedStyle.fg,
            transform: `translate(-50%, -50%) translate(${merged.dx}px, ${merged.dy}px)`,
          }}
          onPointerDown={(e) => {
            e.preventDefault();
            if (merged.kind === 'green' && !ctx.solved) ctx.onSolve();
          }}
        >
          {mixedStyle.label}
        </button>
      )}
      <p className="stage-caption floor">Three buttons. Zero green. Typical.</p>
    </>
  );
};

export const stroopLevel: LevelDef = {
  id: 'stroop',
  family: 'Brain trap',
  hintAfter: 6,
  hint: 'No green on this screen? Then make some.',
  hint2: 'Kindergarten art class: drag YELLOW onto BLUE.',
  par: 4,
  instruction: () => 'Press the green button',
  Stage: MixStage,
};
