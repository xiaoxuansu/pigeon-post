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

/** Dev-only level switcher; turn off before submission. */
const DEV_TABS = true;

type ToastState = { msg: string; key: number };

const App = () => {
  const [loading, setLoading] = useState(true);
  const [levelId, setLevelId] = useState<LevelId>('ad');
  const [dayNumber, setDayNumber] = useState(0);
  const [streak, setStreak] = useState(0);
  const [fails, setFails] = useState(0);
  const [solved, setSolved] = useState(false);
  const [stats, setStats] = useState<LevelStats | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [resetKey, setResetKey] = useState(0);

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
    setResetKey((k) => k + 1);
  }, []);

  const lv = LEVELS[levelId];
  const ctx = { fails, solved, onFail, onSolve, stageRef };

  if (loading) {
    return (
      <div className="shell">
        <div className="loading">…</div>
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

      <div className="game-card">
        <div className="inst">
          <span className="fam">{lv.family}</span>
          {lv.instruction(ctx)}
        </div>

        <div className="stage" ref={stageRef} key={`${levelId}-${resetKey}`}>
          <lv.Stage ctx={ctx} />

          {toast && (
            <div className="toast" key={toast.key}>
              {toast.msg}
            </div>
          )}

          {solved && (
            <div className="result">
              <div className="result-card">
                <h3>Solved ✓</h3>
                <p className="fcount">
                  Plot twists on this level: <b>{fails}</b>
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
            Plot twists hit: <b>{fails}</b>
          </span>
          <span>🔥 streak {streak}</span>
        </div>
      </div>

      <p className="hint">
        {fails >= lv.hintAfter && !solved ? (
          <>
            Hint: <span>{lv.hint}</span>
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
