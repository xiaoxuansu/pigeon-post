import { useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { LevelDef, StageProps } from './types';
import { PixelSprite } from '../pixel/PixelSprite';
import { PAL } from '../pixel/palette';
import { PLUG, SOCKET_OFF, SOCKET_ON } from '../pixel/props';

const PRESS_FAILS = [
  'Click. Nothing happened.',
  'It is doing its best.',
  'Is this thing even on?',
  'The button is fine. Something else isn’t.',
];

const PLUGGED_FAILS = [
  'Plugged in. Still nothing. Hm.',
  'It is SO close to being a button.',
  'Electricity is complicated.',
];

/** Positions are percentages of the stage, so no measuring is needed. */
type PctPoint = { x: number; y: number };

const ANCHOR: PctPoint = { x: 50, y: 51 };
const PLUG_START: PctPoint = { x: 22, y: 82 };

const PlugStage = ({ ctx }: StageProps) => {
  const [connected, setConnected] = useState(false);
  const [switchOn, setSwitchOn] = useState(false);
  const [plug, setPlug] = useState<PctPoint>(PLUG_START);
  const socketRef = useRef<HTMLButtonElement | null>(null);
  const msgIdx = useRef(0);
  const pluggedIdx = useRef(0);

  const toPct = (clientX: number, clientY: number): PctPoint | null => {
    const rect = ctx.stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return null;
    return {
      x: Math.min(97, Math.max(3, ((clientX - rect.left) / rect.width) * 100)),
      y: Math.min(95, Math.max(5, ((clientY - rect.top) / rect.height) * 100)),
    };
  };

  const onPlugPointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (connected || ctx.solved) return;
    e.preventDefault();
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);

    const move = (ev: PointerEvent) => {
      const p = toPct(ev.clientX, ev.clientY);
      if (p) setPlug(p);
    };

    const up = (ev: PointerEvent) => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      const socket = socketRef.current?.getBoundingClientRect();
      if (!socket) return;
      const cx = socket.left + socket.width / 2;
      const cy = socket.top + socket.height / 2;
      if (Math.hypot(ev.clientX - cx, ev.clientY - cy) < 56) {
        const snapped = toPct(cx - 14, cy);
        if (snapped) setPlug(snapped);
        setConnected(true);
      }
    };

    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };

  const press = (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (ctx.solved) return;
    if (connected && switchOn) {
      ctx.onSolve();
    } else if (connected) {
      ctx.onFail(PLUGGED_FAILS[pluggedIdx.current++ % PLUGGED_FAILS.length] ?? '');
    } else {
      ctx.onFail(PRESS_FAILS[msgIdx.current++ % PRESS_FAILS.length] ?? '');
    }
  };

  const onSocket = (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (ctx.solved || switchOn) return;
    if (connected) {
      setSwitchOn(true);
      ctx.notify('Click. A real one, this time.');
    } else {
      ctx.onFail('Switch on what, exactly?');
    }
  };

  const sagY = Math.max(ANCHOR.y, plug.y) + 14;

  return (
    <>
      <svg
        className="cable-svg"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        width="100%"
        height="100%"
      >
        <path
          className={connected && switchOn ? 'cable powered' : 'cable'}
          vectorEffect="non-scaling-stroke"
          d={`M ${ANCHOR.x} ${ANCHOR.y} Q ${(ANCHOR.x + plug.x) / 2} ${sagY} ${plug.x} ${plug.y}`}
        />
      </svg>
      <button
        className={connected && switchOn ? 'power-btn powered' : 'power-btn'}
        onPointerDown={press}
      >
        PRESS
      </button>
      <button
        className="socket"
        ref={socketRef}
        aria-label="Wall socket"
        onPointerDown={onSocket}
      >
        <PixelSprite art={switchOn ? SOCKET_ON : SOCKET_OFF} palette={PAL} />
      </button>
      <button
        className={connected && switchOn ? 'plug in' : 'plug'}
        style={{ left: `${plug.x}%`, top: `${plug.y}%` }}
        aria-label="Power plug"
        disabled={connected}
        onPointerDown={onPlugPointerDown}
      >
        <PixelSprite art={PLUG} palette={PAL} />
      </button>
      <p className="stage-caption floor">
        {connected && switchOn
          ? 'Hm. Now it looks important.'
          : connected
            ? 'Something, somewhere, is still off.'
            : 'No tricks. Promise.'}
      </p>
    </>
  );
};

export const buttonLevel: LevelDef = {
  id: 'button',
  family: 'Meta twist',
  hintAfter: 6,
  hint: 'Follow the cable.',
  hint2: 'Plug it in. Then the tiny switch on the socket. Then press.',
  par: 3,
  instruction: () => 'Just press the button. No tricks today.',
  Stage: PlugStage,
};
