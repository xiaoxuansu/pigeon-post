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

import type { UserLevel, UserLevelSummary } from './userLevels';

export type PublishLevelRequest = {
  title: string;
  hint: string;
  props: UserLevel['props'];
  solution: UserLevel['solution'];
};

export type PublishLevelResponse = {
  type: 'published';
  id: string;
};

export type UserLevelListResponse = {
  type: 'levels';
  levels: UserLevelSummary[];
};

export type UserLevelResponse = {
  type: 'level';
  level: UserLevel;
  fooledPct: number;
  plays: number;
};

export type UserLevelResultRequest = {
  solved: boolean;
  fooled: boolean;
};
