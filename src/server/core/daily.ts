// The daily post: one per day of the route, however many times it is asked for (the scheduler at 00:05 UTC,
// the moderators' menu item, the install trigger). No Devvit import here; ./post.ts hands in the real calls.
import { WORLDS } from '../../game/rescue';
import { dayOf, worldOfDay } from '../../game/rescueRecord';
import type { Kv } from './kv';
import { KEYS } from './pp';

export const titleOf = (day: number): string => `Pigeon Post · Day ${day + 1} · ${WORLDS[worldOfDay(day)].name}: ten letters, one tap each`;

const lockKey = (day: number) => `pp:daylock:${day}`;
/** seconds a half-made post keeps others out before somebody may try again */
export const LOCK_SECONDS = 120;

export type Daily = {
  /** the post's id; '' when another call is making it at this very moment */
  id: string;
  day: number;
  /** true when THIS call made the post */
  made: boolean;
};

/**
 * Makes today's post unless it exists. `submit` creates the post and answers with its id.
 * Two calls at once: the first to raise the day's counter makes the post; the other finds the counter raised
 * and makes nothing. If making it fails the counter is put back, so the next call can try again.
 */
export const ensureDailyPost = async (kv: Kv, now: number, submit: (title: string, day: number) => Promise<string>): Promise<Daily> => {
  const day = dayOf(now);
  const had = await kv.get(KEYS.day(day));
  if (had) return { id: had, day, made: false };
  const turn = await kv.incrBy(lockKey(day), 1);
  if (turn === 1) await kv.expire(lockKey(day), LOCK_SECONDS);
  if (turn !== 1) return { id: (await kv.get(KEYS.day(day))) ?? '', day, made: false };
  try {
    const id = await submit(titleOf(day), day);
    await kv.set(KEYS.post(id), `${day}`);
    await kv.set(KEYS.day(day), id);
    return { id, day, made: true };
  } catch (error) {
    await kv.del(lockKey(day));
    throw error;
  }
};
