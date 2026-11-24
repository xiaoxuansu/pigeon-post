import { useEffect, useRef, useState } from 'react';
import type { LevelDef, StageProps } from './types';
import { PixelSprite } from '../pixel/PixelSprite';
import { PAL } from '../pixel/palette';
import { CAT_STARE } from '../pixel/props';

/** Uncommon, hard-to-name colors. One per page load. */
const TARGETS: [number, number, number][] = [
  [94, 143, 116], // weathered sage
  [143, 94, 130], // dusty mauve
  [96, 122, 160], // overcast denim
  [168, 124, 72], // thrift-store caramel
  [116, 104, 150], // bruised lavender
];

/** Same color for the whole world on a given (UTC) day — scores are comparable. */
const TARGET =
  TARGETS[Math.floor(Date.now() / 86_400_000) % TARGETS.length] ?? TARGETS[0]!;

const rgb = (c: [number, number, number]) => `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
const TARGET_CSS = rgb(TARGET);

/** 0–100 closeness score. */
const matchPct = (r: number, g: number, b: number): number => {
  const d = Math.hypot(r - TARGET[0], g - TARGET[1], b - TARGET[2]);
  return Math.max(0, Math.round(100 - (d / 441.673) * 100));
};

const SOLVE_AT = 93;

const CHANNELS = ['R', 'G', 'B'] as const;

const ColorStage = ({ ctx }: StageProps) => {
  const [showLeft, setShowLeft] = useState(3);
  const [vals, setVals] = useState<[number, number, number]>([128, 128, 128]);
  const [touched, setTouched] = useState(false);
  const [best, setBest] = useState<number | null>(null);
  const solveSent = useRef(false);

  useEffect(() => {
    const iv = window.setInterval(() => {
      setShowLeft((s) => {
        if (s <= 1) window.clearInterval(iv);
        return Math.max(0, s - 1);
      });
    }, 1000);
    return () => window.clearInterval(iv);
  }, []);

  const showing = showLeft > 0;

  const lockIn = () => {
    if (ctx.solved || showing) return;
    if (!touched) {
      ctx.onFail('Bold. Wrong, but bold.');
      return;
    }
    const pct = matchPct(vals[0], vals[1], vals[2]);
    setBest((b) => (b === null ? pct : Math.max(b, pct)));
    if (pct >= SOLVE_AT) {
      if (!solveSent.current) {
        solveSent.current = true;
        ctx.notify(`${pct}% match. Herring is mildly impressed.`);
        window.setTimeout(() => ctx.onSolve(), 700);
      }
    } else {
      ctx.onFail(`${pct}% match. Close. Also: no.`);
    }
  };

  return (
    <>
      <div
        className={showing ? 'color-swatch' : 'color-swatch hidden-swatch'}
        style={showing ? { background: TARGET_CSS } : undefined}
      >
        {showing ? <b>{showLeft}</b> : <span>?</span>}
      </div>

      <div className={showing ? 'mixer waiting' : 'mixer'}>
        {CHANNELS.map((ch, i) => (
          <label key={ch} className="rgb-row">
            <span className={`ch ch-${ch.toLowerCase()}`}>{ch}</span>
            <input
              type="range"
              min={0}
              max={255}
              value={vals[i]}
              disabled={showing || ctx.solved}
              onChange={(e) => {
                setTouched(true);
                const v = Number(e.target.value);
                setVals((prev) => {
                  const next: [number, number, number] = [...prev];
                  next[i] = v;
                  return next;
                });
              }}
            />
            <i className="val">{vals[i]}</i>
          </label>
        ))}
        <div className="mix-row">
          <span
            className="your-mix"
            style={{ background: `rgb(${vals[0]}, ${vals[1]}, ${vals[2]})` }}
          />
          <button className="lockin" disabled={showing} onPointerDown={lockIn}>
            LOCK IN
          </button>
        </div>
        {best !== null && !ctx.solved && (
          <p className="best-line">best so far: {best}%</p>
        )}
      </div>

      {/* Herring watched the swatch. He never blinks. */}
      <button
        className="cat-witness"
        aria-label="A cat with suspiciously colorful eyes"
        onPointerDown={(e) => {
          e.preventDefault();
          ctx.notify('Herring saw everything. He always does.');
        }}
      >
        <PixelSprite art={CAT_STARE} palette={{ ...PAL, X: TARGET_CSS }} />
      </button>

      <p className="stage-caption floor">
        {showing ? 'Memorize it. No pressure.' : 'From memory, obviously.'}
      </p>
    </>
  );
};

export const colorLevel: LevelDef = {
  id: 'color',
  family: 'Brain trap',
  hintAfter: 5,
  hint: 'Someone else was looking at it too.',
  hint2: 'Herring never blinks. His eyes are STILL that color. Match them.',
  par: 4,
  instruction: () => 'Remember this color',
  Stage: ColorStage,
};
