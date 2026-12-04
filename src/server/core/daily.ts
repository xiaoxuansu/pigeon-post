// The daily post: one per day of the route, however many times it is asked for (the scheduler at 00:05 UTC,
// the moderators' menu item, the install trigger), and under it one comment by the app that asks the day's
// postcard question. No Devvit import here; ./post.ts hands in the real calls.
import { WORLDS } from '../../game/rescue';
import type { WorldId } from '../../game/rescue';
import { dayOf, worldOfDay } from '../../game/rescueRecord';
import { calendarOf, questionComment } from '../../game/rescueCommunity';
import type { Kv } from './kv';
import { KEYS, frozenDay } from './pp';

export const titleOf = (day: number, world: WorldId = worldOfDay(day)): string => `Pigeon Post · Day ${day + 1} · ${WORLDS[world].name}: ten letters, one tap each`;

const lockKey = (day: number) => `pp:daylock:${day}`;
const askLockKey = (day: number) => `pp:qlock:${day}`;
/** seconds a half-made post keeps others out before somebody may try again */
export const LOCK_SECONDS = 120;

export type Daily = {
  /** the post's id; '' when another call is making it at this very moment */
  id: string;
  day: number;
  /** true when THIS call made the post */
  made: boolean;
};
/** puts the question under the post as the app, pins it if it may, and answers with the comment's id */
export type Ask = (postId: string, text: string) => Promise<string>;

/**
 * The app's one question comment under a day's post, unless it is there. It never throws: a post without its
 * question is still the day's post. If asking fails, the next call (the menu item, tomorrow's job) may try again.
 */
export const ensureQuestion = async (kv: Kv, day: number, postId: string, world: WorldId, ask: Ask): Promise<void> => {
  try {
    if (await kv.get(KEYS.question(day))) return;
    const turn = await kv.incrBy(askLockKey(day), 1);
    if (turn === 1) await kv.expire(askLockKey(day), LOCK_SECONDS);
    if (turn !== 1) return;
    try {
      const id = await ask(postId, questionComment(world));
      if (id) await kv.set(KEYS.question(day), id);
      else await kv.del(askLockKey(day));
    } catch (error) {
      await kv.del(askLockKey(day));
      console.error(`pp question for day ${day + 1} failed:`, error);
    }
  } catch (error) {
    console.error(`pp question for day ${day + 1} failed:`, error);
  }
};

/**
 * Makes today's post unless it exists. `submit` creates the post and answers with its id; `ask`, when given,
 * puts the day's question under it.
 * The day's map and seed are frozen here if they were not already (see frozenDay): the title names the map
 * the day is played on.
 * Two calls at once: the first to raise the day's counter makes the post; the other finds the counter raised
 * and makes nothing. If making it fails the counter is put back, so the next call can try again.
 */
export const ensureDailyPost = async (kv: Kv, now: number, submit: (title: string, day: number) => Promise<string>, ask?: Ask): Promise<Daily> => {
  const day = dayOf(now);
  const world = ((await frozenDay(kv, day)) ?? calendarOf(day)).world;
  const had = await kv.get(KEYS.day(day));
  if (had) {
    if (ask) await ensureQuestion(kv, day, had, world, ask);
    return { id: had, day, made: false };
  }
  const turn = await kv.incrBy(lockKey(day), 1);
  if (turn === 1) await kv.expire(lockKey(day), LOCK_SECONDS);
  if (turn !== 1) return { id: (await kv.get(KEYS.day(day))) ?? '', day, made: false };
  const id = await (async () => {
    try {
      const made = await submit(titleOf(day, world), day);
      await kv.set(KEYS.post(made), `${day}`);
      await kv.set(KEYS.day(day), made);
      return made;
    } catch (error) {
      await kv.del(lockKey(day));
      throw error;
    }
  })();
  if (ask) await ensureQuestion(kv, day, id, world, ask);
  return { id, day, made: true };
};
