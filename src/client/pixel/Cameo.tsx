import type { PointerEvent as ReactPointerEvent } from 'react';
import { PixelSprite } from './PixelSprite';
import { PAL } from './palette';
import { CAT } from './props';

/**
 * Red Herring's daily cameo. He hides (badly) in every level.
 * Tapping him never counts as a twist — he is merely unhelpful.
 */
export const Cameo = ({
  x,
  y,
  flip,
  quip,
  notify,
}: {
  x: number;
  y: number;
  flip?: boolean;
  quip: string;
  notify: (msg: string) => void;
}) => (
  <button
    className="cameo"
    style={{
      left: `${x}%`,
      top: `${y}%`,
      transform: `translate(-50%, -50%)${flip ? ' scaleX(-1)' : ''}`,
    }}
    aria-label="A suspicious cat"
    onPointerDown={(e: ReactPointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      notify(quip);
    }}
  >
    <PixelSprite art={CAT} palette={PAL} />
  </button>
);
