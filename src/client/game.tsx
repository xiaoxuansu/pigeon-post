import './index.css';

import { StrictMode, useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { LevelStats, SolveResponse, TodayResponse } from '../shared/api';
import {
  dayNumberFor,
  isLevelId,
  LEVEL_ORDER,
  levelForDay,
} from '../shared/levels';
import type { LevelId } from '../shared/levels';
import { LEVELS } from './levels';
import { Workshop } from './community/Workshop';

/** Dev-only level switcher; turn off before submission. */
const DEV_TABS = true;

type ToastState = { msg: string; key: number };

const buzz = (pattern: number | number[]) => {
  try {
    if ('vibrate' in navigator) navigator.vibrate(pattern);
  } catch {
    // haptics unsupported — fine
  }
};

const CONFETTI_COLORS = ['#D93A00', '#FFC83D', '#1E8A4C', '#7B2FF7', '#F72F8E'];

const Confetti = () => {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const host = ref.current;
    if (!host || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return undefined;
    }
    const parts: HTMLElement[] = [];
    for (let i = 0; i < 22; i++) {
      const p = document.createElement('i');
      p.style.left = `${Math.random() * 100}%`;
      p.style.background = CONFETTI_COLORS[i % CONFETTI_COLORS.length] ?? '';
      host.appendChild(p);
      parts.push(p);
      p.animate(
        [
          { transform: 'translateY(0) rotate(0)', opacity: 1 },
          {
            transform: `translateY(${120 + Math.random() * 140}px) rotate(${
              Math.random() * 720 - 360
            }deg)`,
            opacity: 0,
          },
        ],
        {
          duration: 900 + Math.random() * 700,
          delay: Math.random() * 250,
          easing: 'cubic-bezier(.2,.7,.3,1)',
          fill: 'forwards',
        }
      );
    }
    return () => parts.forEach((p) => p.remove());
  }, []);
  return <div className="confetti-host" ref={ref} aria-hidden="true" />;
};

const App = () => {
  const [loading, setLoading] = useState(true);
  const [workshop, setWorkshop] = useState(false);
  const [levelId, setLevelId] = useState<LevelId>('ad');
  const [dayNumber, setDayNumber] = useState(0);
  const [streak, setStreak] = useState(0);
  const [fails, setFails] = useState(0);
  const [solved, setSolved] = useState(false);
  const [stats, setStats] = useState<LevelStats | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [resetKey, setResetKey] = useState(0);
  const [copied, setCopied] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;
    const init = async () => {
      try {
        const res = await fetch('/api/today');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data: TodayResponse = await res.json();
        if (cancelled || data.type !== 'today') return;
        if (isLevelId(data.levelId)) setLevelId(data.levelId);
        setDayNumber(data.dayNumber);
        setStreak(data.streak);
      } catch {
        // Local/offline fallback: still playable without the server.
        if (!cancelled) {
          const n = dayNumberFor(Date.now());
          setDayNumber(n);
          setLevelId(levelForDay(n));
        }
      } finally {
        // Dev/testing: a level id in the hash overrides today's level.
        const hashLv = window.location.hash.replace('#', '');
        if (!cancelled && isLevelId(hashLv)) setLevelId(hashLv);
        if (!cancelled) setLoading(false);
      }
    };
    void init();
    return () => {
      cancelled = true;
    };
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast({ msg, key: Date.now() });
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 1900);
  }, []);

  const onFail = useCallback(
    (msg: string) => {
      if (solved) return;
      setFails((f) => f + 1);
      showToast(msg);
      buzz(40);
      const stage = stageRef.current;
      if (stage && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        stage.classList.remove('shaking');
        void stage.offsetWidth;
        stage.classList.add('shaking');
      }
    },
    [solved, showToast]
  );

  const onSolve = useCallback(() => {
    setSolved(true);
    setToast(null);
    buzz([10, 40, 10]);
    const report = async () => {
      try {
        const res = await fetch('/api/solve', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ twists: fails, firstWasTrap: fails > 0 }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data: SolveResponse = await res.json();
        if (data.type === 'solve') {
          setStats(data.stats);
          setStreak(data.streak);
        }
      } catch {
        // Offline: result card falls back to local-only numbers.
      }
    };
    void report();
  }, [fails]);

  const reset = useCallback((nextLevel?: LevelId) => {
    if (nextLevel) setLevelId(nextLevel);
    setFails(0);
    setSolved(false);
    setStats(null);
    setToast(null);
    setCopied(false);
    setResetKey((k) => k + 1);
  }, []);

  const lv = LEVELS[levelId];
  const ctx = { fails, solved, onFail, onSolve, notify: showToast, stageRef };

  if (loading) {
    return (
      <div className="shell">
        <div className="loading">
          <span className="brand">
            SECOND GUESS<em>.</em>
          </span>
        </div>
      </div>
    );
  }

  if (workshop) {
    return (
      <div className="shell">
        <header className="topbar">
          <div className="brand">
            SECOND GUESS<em>.</em>
          </div>
          <div className="day-tag">Workshop</div>
        </header>
        <Workshop onBack={() => setWorkshop(false)} />
      </div>
    );
  }

  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand">
          SECOND GUESS<em>.</em>
        </div>
        <div className="day-tag">Daily #{dayNumber + 1}</div>
      </header>

      {DEV_TABS && (
        <div className="tabs" role="tablist" aria-label="Dev level switcher">
          {LEVEL_ORDER.map((id, i) => (
            <button
              key={id}
              role="tab"
              aria-selected={id === levelId}
              onClick={() => reset(id)}
            >
              {i + 1}
            </button>
          ))}
          <button className="locked" disabled>
            Tomorrow 🔒
          </button>
        </div>
      )}

      <button className="workshop-entry" onClick={() => setWorkshop(true)}>
        🛠 Community tricks — play &amp; build your own
      </button>

      <div className="game-card">
        <div className="inst">
          <span className="fam">{lv.family}</span>
          {lv.instruction(ctx)}
        </div>

        <div
          className={`stage stage-${levelId}`}
          ref={stageRef}
          key={`${levelId}-${resetKey}`}
        >
          <lv.Stage ctx={ctx} />

          {toast && (
            <div className="toast" key={toast.key}>
              {toast.msg}
            </div>
          )}

          {solved && (
            <div className="result">
              <div className="result-card">
                <Confetti />
                <h3>Solved ✓</h3>
                <p className="fcount">
                  Plot twists on this level: <b>{fails}</b> · par {lv.par ?? 4}
                </p>
                {stats ? (
                  <>
                    <div className="statline">
                      {stats.trapPct}% of {stats.players}{' '}
                      {stats.players === 1 ? 'player' : 'players'} hit at least
                      one twist today
                      <div className="bar">
                        <i style={{ width: `${stats.trapPct}%` }} />
                      </div>
                    </div>
                    <div className="statline">
                      Average twists today: {stats.avgTwists}
                      <div className="bar">
                        <i
                          style={{
                            width: `${Math.min(100, stats.avgTwists * 20)}%`,
                          }}
                        />
                      </div>
                    </div>
                  </>
                ) : (
                  <p className="mock">
                    Live global stats appear when playing on Reddit.
                  </p>
                )}
                <p className="streak-line">🔥 Streak: {streak}</p>
                <button
                  className="share-btn"
                  onClick={() => {
                    const text =
                      `Second Guess #${dayNumber + 1} — ${lv.family}\n` +
                      `🌀 twists: ${fails} (par ${lv.par ?? 4}) · 🔥 streak: ${streak}` +
                      (stats
                        ? `\n${stats.trapPct}% of players got twisted today`
                        : '');
                    void (async () => {
                      try {
                        await navigator.clipboard.writeText(text);
                        setCopied(true);
                        window.setTimeout(() => setCopied(false), 1600);
                      } catch {
                        showToast('Copy failed — screenshot works too');
                      }
                    })();
                  }}
                >
                  {copied ? 'Copied ✓ — paste it in the comments' : 'Share your twists'}
                </button>
                <div className="row">
                  <button onClick={() => reset()}>One more time</button>
                  {DEV_TABS && (
                    <button
                      className="primary"
                      onClick={() => {
                        const i = LEVEL_ORDER.indexOf(levelId);
                        const next = LEVEL_ORDER[(i + 1) % LEVEL_ORDER.length];
                        if (next) reset(next);
                      }}
                    >
                      Next level →
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="statusbar">
          <span className="fails-label">
            Plot twists hit: <b>{fails}</b> · par {lv.par ?? 4}
          </span>
          <span>🔥 streak {streak}</span>
        </div>
      </div>

      <p className="hint">
        {fails >= lv.hintAfter && !solved ? (
          <>
            Hint:{' '}
            <span>
              {lv.hint2 && fails >= lv.hintAfter * 2 ? lv.hint2 : lv.hint}
            </span>
          </>
        ) : null}
      </p>
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
