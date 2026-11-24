import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { LevelDef, StageProps } from './types';
import { PixelSprite } from '../pixel/PixelSprite';
import { PAL } from '../pixel/palette';
import {
  DRONE_A,
  DRONE_B,
  MAILBOX,
  MAILBOX_CHOMP,
  MAILBOX_PEEK,
  PACKAGE,
  PACKAGE_CRACK1,
  PACKAGE_CRACK2,
} from '../pixel/props';

type Pct = { x: number; y: number };

const PKG_START: Pct = { x: 24, y: 34 };
const FLOOR_Y = 80;

const DROP_FAILS = [
  'It dropped. Straight down. Physics.',
  'Crack. It said FRAGILE. In red.',
  'Packages do not glide. Who knew.',
  'The box is starting to take it personally.',
];

const MAILBOX_TAPS = [
  'It is a mailbox.',
  'It blinked. You saw nothing.',
  'It is DEFINITELY just a mailbox.',
];

const DroneStage = ({ ctx }: StageProps) => {
  const [pkg, setPkg] = useState<Pct>(PKG_START);
  const [carrying, setCarrying] = useState(false);
  const [falling, setFalling] = useState(false);
  const [cracks, setCracks] = useState(0);
  const [delivered, setDelivered] = useState(false);
  const [rotor, setRotor] = useState(false);
  const [peek, setPeek] = useState(false);
  const [chomp, setChomp] = useState(false);
  const mailboxRef = useRef<HTMLButtonElement | null>(null);
  const dropIdx = useRef(0);
  const boxTapIdx = useRef(0);
  const solveSent = useRef(false);

  // Rotor spin + the mailbox occasionally... looks around.
  useEffect(() => {
    const spin = window.setInterval(() => setRotor((r) => !r), 110);
    const peeker = window.setInterval(() => {
      setPeek(true);
      window.setTimeout(() => setPeek(false), 340);
    }, 4200);
    return () => {
      window.clearInterval(spin);
      window.clearInterval(peeker);
    };
  }, []);

  const toPct = (cx: number, cy: number): Pct | null => {
    const r = ctx.stageRef.current?.getBoundingClientRect();
    if (!r || r.width === 0) return null;
    return {
      x: Math.min(95, Math.max(5, ((cx - r.left) / r.width) * 100)),
      y: Math.min(92, Math.max(8, ((cy - r.top) / r.height) * 100)),
    };
  };

  const nearMailbox = (cx: number, cy: number): boolean => {
    const m = mailboxRef.current?.getBoundingClientRect();
    if (!m) return false;
    const mx = m.left + m.width / 2;
    const my = m.top + m.height / 2;
    return Math.hypot(cx - mx, cy - my) < 76;
  };

  const deliver = () => {
    setDelivered(true);
    setChomp(true);
    ctx.notify('Nom. Delivered.');
    window.setTimeout(() => setChomp(false), 900);
    window.setTimeout(() => {
      if (!solveSent.current) {
        solveSent.current = true;
        ctx.onSolve();
      }
    }, 1000);
  };

  const onPkgDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (delivered || falling || ctx.solved) return;
    e.preventDefault();
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    setCarrying(true);

    const move = (ev: PointerEvent) => {
      const p = toPct(ev.clientX, ev.clientY);
      if (p) setPkg(p);
    };
    const up = (ev: PointerEvent) => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      setCarrying(false);
      if (nearMailbox(ev.clientX, ev.clientY)) {
        deliver();
        return;
      }
      // No toss physics. Fragile things go straight down.
      const p = toPct(ev.clientX, ev.clientY);
      if (p && p.y < FLOOR_Y - 3) {
        setFalling(true);
        setPkg({ x: p.x, y: FLOOR_Y });
        window.setTimeout(() => {
          setFalling(false);
          setCracks((c) => Math.min(2, c + 1));
          ctx.onFail(DROP_FAILS[dropIdx.current++ % DROP_FAILS.length] ?? '');
        }, 480);
      }
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };

  const pkgArt = cracks === 0 ? PACKAGE : cracks === 1 ? PACKAGE_CRACK1 : PACKAGE_CRACK2;
  const mailboxArt = chomp ? MAILBOX_CHOMP : peek ? MAILBOX_PEEK : MAILBOX;

  return (
    <>
      <button
        className="drone"
        aria-label="Delivery drone"
        onPointerDown={(e) => {
          e.preventDefault();
          if (!delivered && !ctx.solved)
            ctx.onFail('The drone is paid hourly. It does not care.');
        }}
      >
        <PixelSprite art={rotor ? DRONE_A : DRONE_B} palette={PAL} />
      </button>

      {!delivered && (
        <button
          className={
            'package' + (carrying ? ' carrying' : '') + (falling ? ' falling' : '')
          }
          style={{ left: `${pkg.x}%`, top: `${pkg.y}%` }}
          aria-label="Fragile package"
          onPointerDown={onPkgDown}
        >
          <PixelSprite art={pkgArt} palette={PAL} />
        </button>
      )}

      <button
        className="mailbox"
        ref={mailboxRef}
        aria-label="Mailbox"
        onPointerDown={(e) => {
          e.preventDefault();
          if (delivered || ctx.solved) return;
          ctx.onFail(
            MAILBOX_TAPS[Math.min(boxTapIdx.current++, MAILBOX_TAPS.length - 1)] ?? ''
          );
        }}
      >
        <PixelSprite art={mailboxArt} palette={PAL} />
      </button>

      <p className="stage-caption floor">
        {delivered ? 'Signed for. Sort of.' : 'Same-day delivery. Allegedly.'}
      </p>
    </>
  );
};

export const droneLevel: LevelDef = {
  id: 'drone',
  family: 'Physics betrayal',
  hintAfter: 5,
  hint: 'Read the box.',
  hint2: 'No throwing. Carry it all the way there by hand. The mailbox handles the rest.',
  par: 3,
  instruction: () => 'Deliver the package',
  Stage: DroneStage,
};
