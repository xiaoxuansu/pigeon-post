// The daily post: one per day of the route, however many times it is asked for (the scheduler at 00:05 UTC,
// the moderators' menu item, the install trigger), and under it one comment by the app that asks the day's
// postcard question. No Devvit import here; ./post.ts hands in the real calls.
import { WORLDS } from '../../game/rescue';
import type { WorldId } from '../../game/rescue';
import { dayOf, worldOfDay } from '../../game/rescueRecord';
import { EVERGREEN_TITLE, calendarOf, evergreenComment, questionComment } from '../../game/rescueCommunity';
import type { Kv } from './kv';
import { KEYS, chronicleOn, frozenDay } from './pp';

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

/* ---------- THE EVERGREEN POST ---------- */
// One post that ALWAYS plays today's letter: the link to hand to somebody who will open it on another day. A daily
// post is an archive by then (it plays its own frozen day, and a round there adds nothing to today's post office).
// The evergreen post stores NO DAY: there is no `pp:post:<id>` for it, so the page it serves reads postDay -1 and
// plays today, on every day. Its id is kept under KEYS.evergreen only. It is made once; the daily job (above) never
// reads or writes anything of it.

const everLockKey = 'pp:evergreen:lock';
export type Evergreen = {
  /** the post's id; '' when another call is making it at this very moment */
  id: string;
  /** true when THIS call made the post; false when it was already there */
  made: boolean;
};

/**
 * Makes the evergreen post unless it exists. `submit` creates the post (and pins it if it may) and answers with its
 * id; `ask`, when given, puts the app's one comment under it (which day it plays right now, the day's question and
 * chronicle). `gone`, when given, is asked whether a post made earlier has been removed: only then is another made.
 * Two calls at once: one makes it, the other makes nothing (the same lock as the daily post's).
 */
export const ensureEvergreen = async (kv: Kv, now: number, submit: (title: string) => Promise<string>, ask?: Ask, gone?: (id: string) => Promise<boolean>): Promise<Evergreen> => {
  const had = await kv.get(KEYS.evergreen);
  if (had && !(gone && (await gone(had).catch(() => false)))) return { id: had, made: false };
  const turn = await kv.incrBy(everLockKey, 1);
  if (turn === 1) await kv.expire(everLockKey, LOCK_SECONDS);
  if (turn !== 1) return { id: '', made: false };
  const id = await (async () => {
    try {
      const made = await submit(EVERGREEN_TITLE);
      // (no KEYS.post for it, on purpose: a post with no day plays today)
      await kv.set(KEYS.evergreen, made);
      await kv.del(KEYS.evergreenNote);
      return made;
    } finally {
      // made or not, the next call may look again: a made post is found by its key, a failed one may be tried again
      await kv.del(everLockKey);
    }
  })();
  if (ask) {
    try {
      const day = dayOf(now);
      const world = ((await frozenDay(kv, day)) ?? calendarOf(day)).world;
      const note = await ask(id, evergreenComment(day, world, await chronicleOn(kv, day, null)));
      if (note) await kv.set(KEYS.evergreenNote, note);
    } catch (error) {
      console.error('pp evergreen comment failed:', error);
    }
  }
  return { id, made: true };
};

/** rewrites a comment the app wrote (the evergreen post's note) */
export type Rewrite = (commentId: string, text: string) => Promise<void>;
/**
 * THE EVERGREEN POST'S NOTE FOLLOWS THE DAY. Its comment says "Right now: Day N, <place>" with that day's question
 * and chronicle, and a round rewrites it only when it crosses a level: so at the turn of the day it would name
 * yesterday until somebody delivered a letter. The daily job calls this after it has made the new day's post: the
 * note is written again for today (a new day has an empty chronicle). Called again on the same day it writes the
 * same text. It never throws, and it does nothing when there is no evergreen post or no note under it.
 */
export const refreshEvergreen = async (kv: Kv, now: number, rewrite: Rewrite): Promise<boolean> => {
  try {
    const note = await kv.get(KEYS.evergreenNote);
    if (!note) return false;
    const day = dayOf(now);
    const world = ((await frozenDay(kv, day)) ?? calendarOf(day)).world;
    await rewrite(note, evergreenComment(day, world, await chronicleOn(kv, day, null)));
    return true;
  } catch (error) {
    console.error('pp evergreen comment could not follow the day:', error);
    return false;
  }
};
