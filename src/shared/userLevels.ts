/**
 * Community level model: a trick level is pure data.
 * Authors pick props, write the lies, and choose one secret rule.
 */

export const PROP_KINDS = [
  'plant',
  'sock',
  'hammer',
  'cup',
  'bulb',
  'log',
  'gift',
  'ball',
] as const;

export type PropKind = (typeof PROP_KINDS)[number];

export const isPropKind = (v: string): v is PropKind =>
  (PROP_KINDS as readonly string[]).includes(v);

export type UProp = {
  kind: PropKind;
  /** percent coords inside the stage */
  x: number;
  y: number;
  /** what the prop says when tapped (the lie) */
  failMsg: string;
};

export type USolution =
  | { type: 'dragOnto'; from: number; to: number }
  | { type: 'dragOut'; from: number }
  | { type: 'tapWord'; word: string }
  | { type: 'tapTimes'; target: number; times: number };

export type UserLevel = {
  id: string;
  author: string;
  /** instruction line shown to players */
  title: string;
  hint: string;
  props: UProp[];
  solution: USolution;
  createdAt: number;
};

export type UserLevelStats = {
  plays: number;
  solves: number;
  /** players fooled at least once */
  fooled: number;
};

export type UserLevelSummary = {
  id: string;
  author: string;
  title: string;
  plays: number;
  fooledPct: number;
};

const clampPct = (n: number): number => Math.max(4, Math.min(96, n));

/** Returns an error message, or null when the level is valid. */
export const validateUserLevel = (
  lv: Omit<UserLevel, 'id' | 'author' | 'createdAt'>
): string | null => {
  if (!lv.title || lv.title.trim().length < 4) return 'Instruction is too short.';
  if (lv.title.length > 80) return 'Instruction is too long.';
  if (lv.hint.length > 120) return 'Hint is too long.';
  if (!Array.isArray(lv.props) || lv.props.length < 2 || lv.props.length > 6)
    return 'Pick between 2 and 6 props.';
  for (const p of lv.props) {
    if (!isPropKind(p.kind)) return 'Unknown prop.';
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) return 'Bad prop position.';
    if (p.failMsg.length > 80) return 'A trap line is too long.';
  }
  const s = lv.solution;
  if (!s) return 'Pick a secret rule.';
  if (s.type === 'dragOnto') {
    if (s.from === s.to || !lv.props[s.from] || !lv.props[s.to])
      return 'Pick two different props for the drag rule.';
  } else if (s.type === 'dragOut') {
    if (!lv.props[s.from]) return 'Pick a prop to toss.';
  } else if (s.type === 'tapWord') {
    const words = lv.title.split(/\s+/).map((w) => w.replace(/[^\w']/g, ''));
    if (!s.word || !words.includes(s.word)) return 'The secret word must be in the instruction.';
  } else if (s.type === 'tapTimes') {
    if (!lv.props[s.target]) return 'Pick a prop to tap.';
    if (s.times < 2 || s.times > 7) return 'Taps must be between 2 and 7.';
  } else {
    return 'Pick a secret rule.';
  }
  return null;
};

/** Cast-free structural parse; validates shape before trusting it. */
export const parseUserLevel = (raw: string): UserLevel | null => {
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof v !== 'object' || v === null) return null;
  if (
    !('id' in v) ||
    !('author' in v) ||
    !('title' in v) ||
    !('hint' in v) ||
    !('props' in v) ||
    !('solution' in v) ||
    !('createdAt' in v)
  ) {
    return null;
  }
  const { id, author, title, hint, props, solution, createdAt } = v;
  if (
    typeof id !== 'string' ||
    typeof author !== 'string' ||
    typeof title !== 'string' ||
    typeof hint !== 'string' ||
    typeof createdAt !== 'number' ||
    !Array.isArray(props) ||
    typeof solution !== 'object' ||
    solution === null ||
    !('type' in solution)
  ) {
    return null;
  }
  const out: UProp[] = [];
  for (const p of props) {
    if (typeof p !== 'object' || p === null) return null;
    if (!('kind' in p) || !('x' in p) || !('y' in p) || !('failMsg' in p)) return null;
    const { kind, x, y, failMsg } = p;
    if (
      typeof kind !== 'string' ||
      !isPropKind(kind) ||
      typeof x !== 'number' ||
      typeof y !== 'number' ||
      typeof failMsg !== 'string'
    ) {
      return null;
    }
    out.push({ kind, x, y, failMsg });
  }
  const t = solution.type;
  let sol: USolution | null = null;
  if (t === 'dragOnto' && 'from' in solution && 'to' in solution) {
    const { from, to } = solution;
    if (typeof from === 'number' && typeof to === 'number') sol = { type: t, from, to };
  } else if (t === 'dragOut' && 'from' in solution) {
    const { from } = solution;
    if (typeof from === 'number') sol = { type: t, from };
  } else if (t === 'tapWord' && 'word' in solution) {
    const { word } = solution;
    if (typeof word === 'string') sol = { type: t, word };
  } else if (t === 'tapTimes' && 'target' in solution && 'times' in solution) {
    const { target, times } = solution;
    if (typeof target === 'number' && typeof times === 'number')
      sol = { type: t, target, times };
  }
  if (!sol) return null;
  return { id, author, title, hint, props: out, solution: sol, createdAt };
};

/** Normalizes author-provided prop coords into the stage. */
export const normalizeProps = (props: UProp[]): UProp[] =>
  props.map((p) => ({
    ...p,
    x: clampPct(p.x),
    y: clampPct(p.y),
    failMsg: p.failMsg.trim() || 'Nope.',
  }));
