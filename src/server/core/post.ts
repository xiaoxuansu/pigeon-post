import { reddit, redis } from '@devvit/web/server';
import { EVERGREEN_FALLBACK } from '../../game/rescueCommunity';
import { ensureDailyPost, ensureEvergreen, refreshEvergreen } from './daily';
import type { Ask, Daily, Evergreen } from './daily';

const isPost = (id: string): id is `t3_${string}` => id.startsWith('t3_');
const isComment = (id: string): id is `t1_${string}` => id.startsWith('t1_');

/**
 * Makes today's post unless it is already there, and puts the day's postcard question under it as ONE comment
 * by the app, pinned (see ./daily.ts). Called by the scheduler, the menu item and the install trigger.
 * Pinning needs the app's account to be a moderator here; when Reddit refuses, the comment stays, unpinned.
 */
export const createDailyPost = async (nowMs: number = Date.now()): Promise<Daily> => {
  const daily = await ensureDailyPost(
    redis,
    nowMs,
    async (title) => {
      const post = await reddit.submitCustomPost({ title });
      return post.id;
    },
    pinned
  );
  // the evergreen post's own comment names the day it plays: it follows the day here, not only when a level is crossed
  await refreshEvergreen(redis, nowMs, async (commentId, text) => {
    if (!isComment(commentId)) throw new Error('not a comment id');
    const comment = await reddit.getCommentById(commentId);
    await comment.edit({ text });
  });
  return daily;
};

/** one comment by the app under a post, pinned if the app may (it must be a moderator here; when Reddit refuses, the comment stays, unpinned) */
const pinned: Ask = async (postId, text) => {
  if (!isPost(postId)) throw new Error('not a post id');
  const comment = await reddit.submitComment({ id: postId, text, runAs: 'APP' });
  try {
    await comment.distinguish(true);
  } catch (error) {
    console.error('pp comment could not be pinned:', error);
  }
  return comment.id;
};

/**
 * THE EVERGREEN POST (see ./daily.ts): the one post that always plays today's letter. Made once, by the moderators'
 * menu item; pinned to the top of the subreddit when the app may (when Reddit refuses, a moderator pins it by hand).
 */
export const createEvergreenPost = async (nowMs: number = Date.now()): Promise<Evergreen> =>
  ensureEvergreen(
    redis,
    nowMs,
    async (title) => {
      const post = await reddit.submitCustomPost({ title, textFallback: { text: EVERGREEN_FALLBACK } });
      try {
        await post.sticky(1);
      } catch (error) {
        console.error('pp evergreen post could not be pinned:', error);
      }
      return post.id;
    },
    pinned,
    // only a post Reddit says is removed is replaced; when Reddit cannot be asked, the one on record stands
    async (id) => (isPost(id) ? (await reddit.getPostById(id)).isRemoved() : false)
  );
