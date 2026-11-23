import type { LevelId } from '../../shared/levels';
import type { LevelDef } from './types';
import { adLevel } from './adLevel';
import { bulbsLevel } from './bulbsLevel';
import { buttonLevel } from './buttonLevel';
import { differenceLevel } from './differenceLevel';
import { stroopLevel } from './stroopLevel';

export const LEVELS: Record<LevelId, LevelDef> = {
  ad: adLevel,
  difference: differenceLevel,
  bulbs: bulbsLevel,
  stroop: stroopLevel,
  button: buttonLevel,
};
