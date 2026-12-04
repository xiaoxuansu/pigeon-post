import { reddit, redis } from '@devvit/web/server';
import { ensureDailyPost } from './daily';
import type { Daily } from './daily';

const isPost = (id: string): id is `t3_${string}` => id.startsWith('t3_');

/**
 * Makes today's post unless it is already there, and puts the day's postcard question under it as ONE comment
 * by the app, pinned (see ./daily.ts). Called by the scheduler, the menu item and the install trigger.
 * Pinning needs the app's account to be a moderator here; when Reddit refuses, the comment stays, unpinned.
 */
export const createDailyPost = async (nowMs: number = Date.now()): Promise<Daily> =>
  ensureDailyPost(
    redis,
    nowMs,
    async (title) => {
      const post = await reddit.submitCustomPost({ title });
      return post.id;
    },
    async (postId, text) => {
      if (!isPost(postId)) throw new Error('not a post id');
      const comment = await reddit.submitComment({ id: postId, text, runAs: 'APP' });
      try {
        await comment.distinguish(true);
      } catch (error) {
        console.error('pp question could not be pinned:', error);
      }
      return comment.id;
    }
  );
