import { useCallback, useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type {
  PublishLevelResponse,
  UserLevelListResponse,
} from '../../shared/api';
import type {
  PropKind,
  UProp,
  USolution,
  UserLevel,
  UserLevelSummary,
} from '../../shared/userLevels';
import { PROP_KINDS, validateUserLevel } from '../../shared/userLevels';
import { PixelSprite } from '../pixel/PixelSprite';
import { PAL } from '../pixel/palette';
import { LOCK_PAL } from '../pixel/lockSprites';
import { PROP_ART, UserInstruction, UserStage } from './UserStage';

const DEFAULT_SPOTS: { x: number; y: number }[] = [
  { x: 25, y: 35 },
  { x: 70, y: 30 },
  { x: 50, y: 60 },
  { x: 22, y: 75 },
  { x: 76, y: 70 },
  { x: 50, y: 25 },
];

const DEFAULT_FAILS = [
  'Nope.',
  'Nothing in there.',
  'Bold choice. Wrong one.',
  'It declines to help.',
];

type Draft = {
  title: string;
  hint: string;
  props: UProp[];
  solution: USolution;
};

const newDraft = (): Draft => ({
  title: 'Find the hidden key',
  hint: '',
  props: [],
  solution: { type: 'dragOut', from: 0 },
});

const palFor = (kind: PropKind) =>
  kind === 'plant' || kind === 'sock' ? LOCK_PAL : PAL;

export const Workshop = ({ onBack }: { onBack: () => void }) => {
  const [view, setView] = useState<'list' | 'edit' | 'play'>('list');
  const [levels, setLevels] = useState<UserLevelSummary[] | null>(null);
  const [online, setOnline] = useState(true);
  const [draft, setDraft] = useState<Draft>(newDraft);
  const [tested, setTested] = useState(false);
  const [playing, setPlaying] = useState<UserLevel | null>(null);
  const [playingMeta, setPlayingMeta] = useState<{ fooledPct: number } | null>(null);
  const [fails, setFails] = useState(0);
  const [solved, setSolved] = useState(false);
  const [toast, setToast] = useState<{ msg: string; key: number } | null>(null);
  const [playKey, setPlayKey] = useState(0);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);
  const [testRun, setTestRun] = useState(false);
  const resultSent = useRef(false);

  const showToast = useCallback((msg: string) => {
    setToast({ msg, key: Date.now() });
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 1900);
  }, []);

  const loadLevels = useCallback(async () => {
    try {
      const res = await fetch('/api/levels');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: UserLevelListResponse = await res.json();
      if (data.type === 'levels') {
        setLevels(data.levels);
        setOnline(true);
      }
    } catch {
      setOnline(false);
      setLevels([]);
    }
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => void loadLevels(), 0);
    return () => window.clearTimeout(t);
  }, [loadLevels]);

  /* ---------- edit helpers ---------- */

  const addProp = (kind: PropKind) => {
    setDraft((d) => {
      if (d.props.length >= 6) return d;
      const spot = DEFAULT_SPOTS[d.props.length] ?? { x: 50, y: 50 };
      return {
        ...d,
        props: [
          ...d.props,
          {
            kind,
            x: spot.x,
            y: spot.y,
            failMsg: DEFAULT_FAILS[d.props.length % DEFAULT_FAILS.length] ?? 'Nope.',
          },
        ],
      };
    });
    setTested(false);
  };

  const removeProp = (i: number) => {
    setDraft((d) => {
      const props = d.props.filter((_, k) => k !== i);
      let solution = d.solution;
      // keep indices sane after removal
      const fix = (n: number) => (n > i ? n - 1 : n);
      if (solution.type === 'dragOnto') {
        if (solution.from === i || solution.to === i) solution = { type: 'dragOut', from: 0 };
        else solution = { ...solution, from: fix(solution.from), to: fix(solution.to) };
      } else if (solution.type === 'dragOut') {
        solution = solution.from === i ? { type: 'dragOut', from: 0 } : { ...solution, from: fix(solution.from) };
      } else if (solution.type === 'tapTimes') {
        solution = solution.target === i ? { type: 'dragOut', from: 0 } : { ...solution, target: fix(solution.target) };
      }
      return { ...d, props, solution };
    });
    setTested(false);
  };

  const onPreviewDrag = (i: number) => (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    const host = e.currentTarget.parentElement;
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => {
      const r = host?.getBoundingClientRect();
      if (!r || r.width === 0) return;
      const x = Math.min(94, Math.max(6, ((ev.clientX - r.left) / r.width) * 100));
      const y = Math.min(90, Math.max(10, ((ev.clientY - r.top) / r.height) * 100));
      setDraft((d) => ({
        ...d,
        props: d.props.map((p, k) => (k === i ? { ...p, x, y } : p)),
      }));
    };
    const up = () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      setTested(false);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };

  const draftError = validateUserLevel(draft);

  const startPlay = (lv: UserLevel, test: boolean, fooledPct = 0) => {
    setTestRun(test);
    resultSent.current = false;
    setPlaying(lv);
    setPlayingMeta({ fooledPct });
    setFails(0);
    setSolved(false);
    setToast(null);
    setPlayKey((k) => k + 1);
    setView('play');
  };

  const playTest = () => {
    if (draftError) {
      showToast(draftError);
      return;
    }
    startPlay(
      { id: 'draft', author: 'you', createdAt: 0, ...draft },
      true
    );
  };

  const openLevel = async (id: string) => {
    try {
      const res = await fetch(`/api/levels/${id}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (data.type === 'level') {
        startPlay(data.level, false, data.fooledPct);
      }
    } catch {
      showToast('Could not load that level.');
    }
  };

  const publish = async () => {
    try {
      const res = await fetch('/api/levels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draft),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: PublishLevelResponse = await res.json();
      if (data.type === 'published') {
        showToast('Published. Let the fooling begin.');
        setDraft(newDraft());
        setTested(false);
        setView('list');
        void loadLevels();
      }
    } catch {
      showToast(online ? 'Publish failed. Try again.' : 'Publishing needs Reddit.');
    }
  };

  /* ---------- play handlers ---------- */

  const onPlayFail = (msg: string) => {
    if (solved) return;
    setFails((f) => f + 1);
    showToast(msg);
  };

  const onPlaySolve = () => {
    setSolved(true);
    if (testRun) {
      setTested(true);
      showToast('Verified. You may now fool others.');
      return;
    }
    if (playing && !resultSent.current) {
      resultSent.current = true;
      void fetch(`/api/levels/${playing.id}/result`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ solved: true, fooled: fails > 0 }),
      }).catch(() => undefined);
    }
  };

  /* ---------- views ---------- */

  if (view === 'play' && playing) {
    return (
      <div className="workshop">
        <div className="w-top">
          <button
            className="w-back"
            onClick={() => setView(testRun ? 'edit' : 'list')}
          >
            ‹ {testRun ? 'Back to editing' : 'Community'}
          </button>
          {!testRun && (
            <span className="w-meta">
              by u/{playing.author} · fools {playingMeta?.fooledPct ?? 0}%
            </span>
          )}
        </div>
        <div className="game-card">
          <div className="inst">
            <span className="fam">Community trick</span>
            <UserInstruction level={playing} solved={solved} onSolve={onPlaySolve} />
          </div>
          <div className="stage stage-community" ref={stageRef} key={playKey}>
            <UserStage
              level={playing}
              stageRef={stageRef}
              solved={solved}
              onFail={onPlayFail}
              onSolve={onPlaySolve}
            />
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
                    Twists: <b>{fails}</b>
                  </p>
                  {!testRun && (
                    <p className="mock">
                      {fails > 0
                        ? 'You were fooled. Like most people.'
                        : 'Untricked. The author is furious.'}
                    </p>
                  )}
                  <div className="row">
                    <button
                      className="primary"
                      onClick={() => setView(testRun ? 'edit' : 'list')}
                    >
                      {testRun ? 'Back to editing →' : 'More levels →'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
          <div className="statusbar">
            <span className="fails-label">
              Twists: <b>{fails}</b>
            </span>
            {playing.hint && fails >= 4 && !solved && (
              <span className="w-hint">Hint: {playing.hint}</span>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (view === 'edit') {
    return (
      <div className="workshop">
        <div className="w-top">
          <button className="w-back" onClick={() => setView('list')}>
            ‹ Community
          </button>
          <span className="w-meta">Trick workshop</span>
        </div>

        <div className="w-section">
          <h4>1 · Props ({draft.props.length}/6)</h4>
          <div className="w-proplib">
            {PROP_KINDS.map((kind) => (
              <button key={kind} className="w-propbtn" onClick={() => addProp(kind)}>
                <PixelSprite art={PROP_ART[kind].art} palette={palFor(kind)} />
              </button>
            ))}
          </div>
        </div>

        <div className="w-section">
          <h4>2 · Arrange (drag them)</h4>
          <div className="u-preview">
            {draft.props.map((p, i) => (
              <button
                key={i}
                className="uprop"
                style={{
                  left: `${p.x}%`,
                  top: `${p.y}%`,
                  width: `${PROP_ART[p.kind].w * 0.8}px`,
                  transform: 'translate(-50%, -50%)',
                }}
                onPointerDown={onPreviewDrag(i)}
              >
                <PixelSprite art={PROP_ART[p.kind].art} palette={palFor(p.kind)} />
                <i className="w-x" onPointerDown={(e) => { e.stopPropagation(); removeProp(i); }}>
                  ✕
                </i>
              </button>
            ))}
            {draft.props.length === 0 && <span className="w-empty">Add props above</span>}
          </div>
        </div>

        <div className="w-section">
          <h4>3 · The lie</h4>
          <label className="w-field">
            Instruction
            <input
              value={draft.title}
              maxLength={80}
              onChange={(e) => {
                setDraft((d) => ({ ...d, title: e.target.value }));
                setTested(false);
              }}
            />
          </label>
          {draft.props.map((p, i) => (
            <label key={i} className="w-field">
              When they tap the {p.kind}
              <input
                value={p.failMsg}
                maxLength={80}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    props: d.props.map((q, k) =>
                      k === i ? { ...q, failMsg: e.target.value } : q
                    ),
                  }))
                }
              />
            </label>
          ))}
          <label className="w-field">
            Hint (shown after 4 twists)
            <input
              value={draft.hint}
              maxLength={120}
              onChange={(e) => setDraft((d) => ({ ...d, hint: e.target.value }))}
            />
          </label>
        </div>

        <div className="w-section">
          <h4>4 · Secret rule</h4>
          <div className="w-rules">
            {(['dragOut', 'dragOnto', 'tapWord', 'tapTimes'] as const).map((t) => (
              <button
                key={t}
                className={draft.solution.type === t ? 'w-rule on' : 'w-rule'}
                onClick={() => {
                  setTested(false);
                  setDraft((d) => ({
                    ...d,
                    solution:
                      t === 'dragOut'
                        ? { type: t, from: 0 }
                        : t === 'dragOnto'
                          ? { type: t, from: 0, to: Math.min(1, d.props.length - 1) }
                          : t === 'tapWord'
                            ? { type: t, word: d.title.split(/\s+/).at(-1)?.replace(/[^\w']/g, '') ?? '' }
                            : { type: t, target: 0, times: 3 },
                  }));
                }}
              >
                {t === 'dragOut'
                  ? 'Toss a prop off-screen'
                  : t === 'dragOnto'
                    ? 'Drag one prop onto another'
                    : t === 'tapWord'
                      ? 'Tap a word in the instruction'
                      : 'Tap a prop N times'}
              </button>
            ))}
          </div>
          {draft.solution.type === 'dragOut' && (
            <label className="w-field">
              Which prop gets tossed
              <select
                value={draft.solution.from}
                onChange={(e) => {
                  setTested(false);
                  const from = Number(e.target.value);
                  setDraft((d) => ({ ...d, solution: { type: 'dragOut', from } }));
                }}
              >
                {draft.props.map((p, i) => (
                  <option key={i} value={i}>
                    {i + 1} · {p.kind}
                  </option>
                ))}
              </select>
            </label>
          )}
          {draft.solution.type === 'dragOnto' && (
            <div className="w-pair">
              <label className="w-field">
                Drag this
                <select
                  value={draft.solution.from}
                  onChange={(e) => {
                    setTested(false);
                    const from = Number(e.target.value);
                    setDraft((d) =>
                      d.solution.type === 'dragOnto'
                        ? { ...d, solution: { ...d.solution, from } }
                        : d
                    );
                  }}
                >
                  {draft.props.map((p, i) => (
                    <option key={i} value={i}>
                      {i + 1} · {p.kind}
                    </option>
                  ))}
                </select>
              </label>
              <label className="w-field">
                Onto this
                <select
                  value={draft.solution.to}
                  onChange={(e) => {
                    setTested(false);
                    const to = Number(e.target.value);
                    setDraft((d) =>
                      d.solution.type === 'dragOnto'
                        ? { ...d, solution: { ...d.solution, to } }
                        : d
                    );
                  }}
                >
                  {draft.props.map((p, i) => (
                    <option key={i} value={i}>
                      {i + 1} · {p.kind}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}
          {draft.solution.type === 'tapWord' && (
            <label className="w-field">
              The secret word (must be in the instruction)
              <select
                value={draft.solution.word}
                onChange={(e) => {
                  setTested(false);
                  const word = e.target.value;
                  setDraft((d) => ({ ...d, solution: { type: 'tapWord', word } }));
                }}
              >
                {draft.title
                  .split(/\s+/)
                  .map((w) => w.replace(/[^\w']/g, ''))
                  .filter((w) => w.length > 0)
                  .map((w, i) => (
                    <option key={`${w}-${i}`} value={w}>
                      {w}
                    </option>
                  ))}
              </select>
            </label>
          )}
          {draft.solution.type === 'tapTimes' && (
            <div className="w-pair">
              <label className="w-field">
                Which prop
                <select
                  value={draft.solution.target}
                  onChange={(e) => {
                    setTested(false);
                    const target = Number(e.target.value);
                    setDraft((d) =>
                      d.solution.type === 'tapTimes'
                        ? { ...d, solution: { ...d.solution, target } }
                        : d
                    );
                  }}
                >
                  {draft.props.map((p, i) => (
                    <option key={i} value={i}>
                      {i + 1} · {p.kind}
                    </option>
                  ))}
                </select>
              </label>
              <label className="w-field">
                Taps
                <select
                  value={draft.solution.times}
                  onChange={(e) => {
                    setTested(false);
                    const times = Number(e.target.value);
                    setDraft((d) =>
                      d.solution.type === 'tapTimes'
                        ? { ...d, solution: { ...d.solution, times } }
                        : d
                    );
                  }}
                >
                  {[2, 3, 4, 5, 6, 7].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}
        </div>

        <div className="w-actions">
          <button className="w-test" onClick={playTest}>
            {tested ? 'Verified ✓ — test again' : 'Playtest (required)'}
          </button>
          <button
            className="w-publish"
            disabled={!tested || !!draftError || !online}
            onClick={() => void publish()}
          >
            Publish
          </button>
        </div>
        {!online && (
          <p className="w-note">Offline demo: publishing works on Reddit.</p>
        )}
        {toast && (
          <div className="toast w-toast" key={toast.key}>
            {toast.msg}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="workshop">
      <div className="w-top">
        <button className="w-back" onClick={onBack}>
          ‹ Daily
        </button>
        <span className="w-meta">Community tricks</span>
      </div>
      <button className="w-make" onClick={() => setView('edit')}>
        + Build a trick · fool the subreddit
      </button>
      {levels === null ? (
        <p className="w-note">Loading…</p>
      ) : levels.length === 0 ? (
        <p className="w-note">
          {online
            ? 'No community levels yet. Be the first villain.'
            : 'Community levels live on Reddit — the editor still works here.'}
        </p>
      ) : (
        <ul className="w-list">
          {levels.map((l) => (
            <li key={l.id}>
              <button onClick={() => void openLevel(l.id)}>
                <span className="w-title">{l.title}</span>
                <span className="w-sub">
                  u/{l.author} · {l.plays} plays · fools {l.fooledPct}%
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {toast && (
        <div className="toast w-toast" key={toast.key}>
          {toast.msg}
        </div>
      )}
    </div>
  );
};
