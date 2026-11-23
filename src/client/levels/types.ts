import type { ReactNode, RefObject } from 'react';
import type { LevelId } from '../../shared/levels';

export type LevelCtx = {
  fails: number;
  solved: boolean;
  onFail: (msg: string) => void;
  onSolve: () => void;
  stageRef: RefObject<HTMLDivElement | null>;
};

export type StageProps = { ctx: LevelCtx };

export type LevelDef = {
  id: LevelId;
  family: string;
  hintAfter: number;
  hint: string;
  instruction: (ctx: LevelCtx) => ReactNode;
  Stage: (props: StageProps) => ReactNode;
};
