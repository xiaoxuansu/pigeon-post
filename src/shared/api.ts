export type LevelStats = {
  /** players who solved today's level */
  players: number;
  /** average plot twists (failed attempts) per solver */
  avgTwists: number;
  /** % of solvers who hit at least one twist */
  trapPct: number;
};

export type TodayResponse = {
  type: 'today';
  dayKey: string;
  dayNumber: number;
  levelId: string;
  username: string;
  streak: number;
  stats: LevelStats;
};

export type SolveRequest = {
  twists: number;
  firstWasTrap: boolean;
};

export type SolveResponse = {
  type: 'solve';
  stats: LevelStats;
  streak: number;
};

export type ErrorResponse = {
  status: 'error';
  message: string;
};
