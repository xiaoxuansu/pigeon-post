import { reddit, redis } from '@devvit/web/server';
import { WORLDS } from '../../game/rescue';
import { dayOf, worldOfDay } from '../../game/rescueRecord';
import {
  dayKeyFor,
  dayNumberFor,
  LEVEL_META,
  levelForDay,
} from '../../shared/levels';

/** Creates the daily post and pins today's level into the calendar. */
export const createDailyPost = async (nowMs: number = Date.now()) => {
  const dayKey = dayKeyFor(nowMs);
  const dayNumber = dayNumberFor(nowMs);
  const levelId = levelForDay(dayNumber);
  await redis.set(`calendar:${dayKey}`, levelId);

  const meta = LEVEL_META[levelId];
  return await reddit.submitCustomPost({
    title: `Pigeon Post · Day ${dayOf(nowMs) + 1} · ${WORLDS[worldOfDay(dayOf(nowMs))].name}: ten letters, one tap each`,
  });
};
