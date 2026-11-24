/**
 * Level calendar shared by client and server.
 * Day 0 of the daily rotation; dates are computed in UTC.
 */
export const EPOCH_UTC = Date.UTC(2026, 10, 22);

export const LEVEL_ORDER = [
  'ad',
  'difference',
  'bulbs',
  'stroop',
  'button',
  'banner',
  'lock',
  'elephant',
  'cups',
  'fence',
  'color',
  'drone',
] as const;

export type LevelId = (typeof LEVEL_ORDER)[number];

export type LevelMeta = {
  id: LevelId;
  family: string;
  title: string;
};

export const LEVEL_META: Record<LevelId, LevelMeta> = {
  ad: { id: 'ad', family: 'The UI lies', title: 'Close this ad' },
  difference: {
    id: 'difference',
    family: 'The prompt is a prop',
    title: 'Spot the difference',
  },
  bulbs: {
    id: 'bulbs',
    family: 'Physics betrayal',
    title: 'Turn on all the lightbulbs',
  },
  stroop: {
    id: 'stroop',
    family: 'Brain trap',
    title: 'Press the green button',
  },
  button: {
    id: 'button',
    family: 'Meta twist',
    title: 'Just press the button',
  },
  banner: {
    id: 'banner',
    family: 'The prompt is a prop',
    title: 'Help the cat cross the river',
  },
  lock: {
    id: 'lock',
    family: 'The UI lies',
    title: 'Open the lock',
  },
  elephant: {
    id: 'elephant',
    family: 'Physics betrayal',
    title: 'Put the elephant in the fridge',
  },
  cups: {
    id: 'cups',
    family: 'Brain trap',
    title: 'Find the ball',
  },
  fence: {
    id: 'fence',
    family: 'Meta twist',
    title: 'Fix the fence',
  },
  color: {
    id: 'color',
    family: 'Brain trap',
    title: 'Remember this color',
  },
  drone: {
    id: 'drone',
    family: 'Physics betrayal',
    title: 'Deliver the package',
  },
};

export const isLevelId = (value: string): value is LevelId =>
  (LEVEL_ORDER as readonly string[]).includes(value);

export const dayNumberFor = (nowMs: number): number =>
  Math.max(0, Math.floor((nowMs - EPOCH_UTC) / 86_400_000));

export const dayKeyFor = (nowMs: number): string =>
  new Date(nowMs).toISOString().slice(0, 10);

export const levelForDay = (dayNumber: number): LevelId => {
  const id = LEVEL_ORDER[dayNumber % LEVEL_ORDER.length];
  return id ?? 'ad';
};
