import { useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { LevelDef, StageProps } from './types';
import { PixelSprite } from '../pixel/PixelSprite';
import { PAL } from '../pixel/palette';
import { CAT, FISH, LOG } from '../pixel/props';

type Pct = { x: number; y: number };

/** River band, in % of stage height. */
const RIVER_TOP = 50;
const RIVER_BOTTOM = 74;

const WATER_FAILS = [
  'That is water. The cat disagrees with it.',
  'Splash. Still a river.',
  'The fish says hi.',
];

const BannerStage = ({ ctx }: StageProps) => {
  const [banner, setBanner] = useState<'hung' | 'dragging' | 'bridge'>('hung');
  const [plank, setPlank] = useState<Pct>({ x: 50, y: 10 });
  const [catCrossing, setCatCrossing] = useState(false);
  const [logSunk, setLogSunk] = useState(false);
  const [logPos, setLogPos] = useState<Pct>({ x: 14, y: 88 });
  const waterIdx = useRef(0);
  const solveSent = useRef(false);

  const toPct = (cx: number, cy: number): Pct | null => {
    const r = ctx.stageRef.current?.getBoundingClientRect();
    if (!r || r.width === 0) return null;
    return {
      x: Math.min(96, Math.max(4, ((cx - r.left) / r.width) * 100)),
      y: Math.min(96, Math.max(4, ((cy - r.top) / r.height) * 100)),
    };
  };

  const dragTo =
    (
      setPos: (p: Pct) => void,
      onDrop: (p: Pct) => void
    ) =>
    (e: ReactPointerEvent<HTMLElement>) => {
      if (ctx.solved) return;
      e.preventDefault();
      // Listen on window: the sign button unmounts mid-drag (it turns into
      // the floating plank), which would kill element-bound listeners.
      const id = e.pointerId;
      const move = (ev: PointerEvent) => {
        if (ev.pointerId !== id) return;
        const p = toPct(ev.clientX, ev.clientY);
        if (p) setPos(p);
      };
      const up = (ev: PointerEvent) => {
        if (ev.pointerId !== id) return;
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);
        const p = toPct(ev.clientX, ev.clientY);
        if (p) onDrop(p);
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', up);
    };

  const onBannerDown = (e: ReactPointerEvent<HTMLElement>) => {
    if (banner === 'bridge' || ctx.solved) return;
    setBanner('dragging');
    dragTo(setPlank, (p) => {
      if (p.y > RIVER_TOP && p.y < RIVER_BOTTOM) {
        setBanner('bridge');
        setCatCrossing(true);
        ctx.notify('A sign of progress.');
        window.setTimeout(() => {
          if (!solveSent.current) {
            solveSent.current = true;
            ctx.onSolve();
          }
        }, 1500);
      } else {
        setBanner('hung');
        setPlank({ x: 50, y: 10 });
      }
    })(e);
  };

  const onLogDown = (e: ReactPointerEvent<HTMLElement>) => {
    if (logSunk || ctx.solved) return;
    dragTo(setLogPos, (p) => {
      if (p.y > RIVER_TOP && p.y < RIVER_BOTTOM) {
        setLogSunk(true);
        ctx.onFail('Too short. The river ate it.');
      } else {
        setLogPos({ x: 14, y: 88 });
      }
    })(e);
  };

  const failWater = (e: ReactPointerEvent) => {
    e.preventDefault();
    ctx.onFail(WATER_FAILS[waterIdx.current++ % WATER_FAILS.length] ?? '');
  };

  return (
    <>
      <div className="bank bank-left" />
      <div className="bank bank-right" />
      <div className="river" onPointerDown={failWater} />
      <PixelSprite art={FISH} palette={PAL} className="fish" />

      {banner === 'hung' && (
        <button className="prompt-sign" onPointerDown={onBannerDown}>
          Help the cat cross the river
        </button>
      )}
      {banner === 'dragging' && (
        <div
          className="prompt-plank floating"
          style={{ left: `${plank.x}%`, top: `${plank.y}%` }}
        >
          Help the cat cross the river
        </div>
      )}
      {banner === 'bridge' && (
        <div className="prompt-plank bridge">Help the cat cross the river</div>
      )}

      <button
        className={catCrossing ? 'cat crossing' : 'cat'}
        aria-label="Cat"
        onPointerDown={(e) => {
          e.preventDefault();
          if (!catCrossing) ctx.onFail('The cat judges you silently.');
        }}
      >
        <PixelSprite art={CAT} palette={PAL} />
      </button>

      {!logSunk && (
        <button
          className="log"
          style={{ left: `${logPos.x}%`, top: `${logPos.y}%` }}
          aria-label="Log"
          onPointerDown={onLogDown}
        >
          <PixelSprite art={LOG} palette={PAL} />
        </button>
      )}
      {banner === 'hung' && (
        <p className="stage-caption floor">The sign looks… load-bearing.</p>
      )}
    </>
  );
};

export const bannerLevel: LevelDef = {
  id: 'banner',
  family: 'The prompt is a prop',
  hintAfter: 6,
  hint: 'You need something long and flat. Anything on this screen counts.',
  hint2: 'The instruction sign is about the right length. Tear it down.',
  par: 4,
  instruction: () => null,
  Stage: BannerStage,
};
