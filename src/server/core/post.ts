import { reddit, redis } from '@devvit/web/server';
import { ensureDailyPost } from './daily';
import type { Daily } from './daily';

/** Makes today's post unless it is already there (see ./daily.ts). Called by the scheduler, the menu item and the install trigger. */
export const createDailyPost = async (nowMs: number = Date.now()): Promise<Daily> =>
  ensureDailyPost(redis, nowMs, async (title) => {
    const post = await reddit.submitCustomPost({ title });
    return post.id;
  });
