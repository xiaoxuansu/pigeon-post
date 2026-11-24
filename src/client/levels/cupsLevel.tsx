import { useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { LevelDef, StageProps } from './types';
import { PixelSprite } from '../pixel/PixelSprite';
import { Cameo } from '../pixel/Cameo';
import { PAL } from '../pixel/palette';
import { BALL, CUP } from '../pixel/props';

/** Which cup hides the ball — fixed per page load. */
const BALL_CUP = Math.floor(Math.random() * 3);

const SLOTS = [22, 50, 78];

const TAP_FAILS = [
  'Somehow… empty.',
  'The dealer grins.',
  'It was JUST there. Wasn’t it?',
  'House always wins. When you play.',
];

type CupState = { dx: number; dy: number; lifted: boolean };

const CupsStage = ({ ctx }: StageProps) => {
  const [cups, setCups] = useState<CupState[]>(() =>
    Array.from({ length: 3 }, () => ({ dx: 0, dy: 0, lifted: false }))
  );
  const [revealed, setRevealed] = useState(false);
  const tapIdx = useRef(0);
  const solveSent = useRef(false);

  const liftTap = (i: number) => {
    setCups((prev) =>
      prev.map((c, k) => (k === i ? { ...c, lifted: true } : c))
    );
    window.setTimeout(() => {
      setCups((prev) =>
        prev.map((c, k) => (k === i ? { ...c, lifted: false } : c))
      );
    }, 550);
    ctx.onFail(TAP_FAILS[tapIdx.current++ % TAP_FAILS.length] ?? '');
  };

  const onCupDown = (i: number) => (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (revealed || ctx.solved) return;
    e.preventDefault();
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const sx = e.clientX;
    const sy = e.clientY;
    const start = cups[i] ?? { dx: 0, dy: 0, lifted: false };
    let dragging = false;

    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - sx;
      const dy = ev.clientY - sy;
      if (!dragging && Math.hypot(dx, dy) > 14) dragging = true;
      if (dragging) {
        setCups((prev) =>
          prev.map((c, k) =>
            k === i ? { ...c, dx: start.dx + dx, dy: start.dy + dy } : c
          )
        );
      }
    };
    const up = () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      if (!dragging) {
        liftTap(i);
        return;
      }
      // Reveal when the ball cup ends up well away from its slot.
      setCups((prev) => {
        const me = prev[i];
        if (
          i === BALL_CUP &&
          me &&
          Math.hypot(me.dx, me.dy) > 60 &&
          !solveSent.current
        ) {
          setRevealed(true);
          ctx.notify('You stopped playing his game.');
          solveSent.current = true;
          window.setTimeout(() => ctx.onSolve(), 800);
        }
        return prev;
      });
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };

  return (
    <>
      <div className="felt" />
      {revealed && (
        <PixelSprite
          art={BALL}
          palette={PAL}
          className="ball"
          style={{ left: `${SLOTS[BALL_CUP] ?? 50}%` }}
        />
      )}
      {cups.map((c, i) => (
        <button
          key={i}
          className={c.lifted ? 'cup lifted' : 'cup'}
          style={{
            left: `${SLOTS[i] ?? 50}%`,
            transform: `translate(-50%, 0) translate(${c.dx}px, ${c.dy}px)`,
          }}
          aria-label={`Cup ${i + 1}`}
          onPointerDown={onCupDown(i)}
        >
          <PixelSprite art={CUP} palette={PAL} />
        </button>
      ))}
      <p className="stage-caption floor">
        He already shuffled them. Obviously.
      </p>
      <Cameo
        x={5}
        y={92}
        quip="Herring knows which cup. He will never tell."
        notify={ctx.notify}
      />
    </>
  );
};

export const cupsLevel: LevelDef = {
  id: 'cups',
  family: 'Brain trap',
  hintAfter: 6,
  hint: 'The dealer cheats every time you guess.',
  hint2: 'So stop guessing. Pick the cups up yourself — drag them aside.',
  par: 4,
  instruction: () => 'Find the ball',
  Stage: CupsStage,
};
