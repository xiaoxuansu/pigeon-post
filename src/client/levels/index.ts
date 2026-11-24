import type { LevelId } from '../../shared/levels';
import type { LevelDef } from './types';
import { adLevel } from './adLevel';
import { bannerLevel } from './bannerLevel';
import { bulbsLevel } from './bulbsLevel';
import { colorLevel } from './colorLevel';
import { buttonLevel } from './buttonLevel';
import { cupsLevel } from './cupsLevel';
import { differenceLevel } from './differenceLevel';
import { droneLevel } from './droneLevel';
import { elephantLevel } from './elephantLevel';
import { fenceLevel } from './fenceLevel';
import { lockLevel } from './lockLevel';
import { stroopLevel } from './stroopLevel';

export const LEVELS: Record<LevelId, LevelDef> = {
  ad: adLevel,
  difference: differenceLevel,
  bulbs: bulbsLevel,
  stroop: stroopLevel,
  button: buttonLevel,
  banner: bannerLevel,
  lock: lockLevel,
  elephant: elephantLevel,
  cups: cupsLevel,
  fence: fenceLevel,
  color: colorLevel,
  drone: droneLevel,
};
