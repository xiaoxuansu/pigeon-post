import type { ReactNode, RefObject } from 'react';
import type { LevelId } from '../../shared/levels';

export type LevelCtx = {
  fails: number;
  solved: boolean;
  onFail: (msg: string) => void;
  onSolve: () => void;
  /** Neutral toast that does not count as a twist. */
  notify: (msg: string) => void;
  stageRef: RefObject<HTMLDivElement | null>;
};

export type StageProps = { ctx: LevelCtx };

export type LevelDef = {
  id: LevelId;
  family: string;
  hintAfter: number;
  hint: string;
  /** Stronger hint shown after 2× hintAfter twists. */
  hint2?: string;
  /** Expected twists for a sharp player — shown as "par" for bragging rights. */
  par?: number;
  instruction: (ctx: LevelCtx) => ReactNode;
  Stage: (props: StageProps) => ReactNode;
};
