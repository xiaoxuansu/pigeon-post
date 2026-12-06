// The page's API. Only Pigeon Post's routes are served (./pp.ts); the routes of the earlier game that
// lived here (/api/today, /api/solve, /api/levels...) are gone: the Pigeon Post client never called them.
import { Hono } from 'hono';
import { context, reddit, redis } from '@devvit/web/server';
import type { Deps } from '../core/pp';
import { ppRoutes } from './pp';

const isPost = (id: string): id is `t3_${string}` => id.startsWith('t3_');
const isComment = (id: string): id is `t1_${string}` => id.startsWith('t1_');

const deps: Deps = {
  kv: redis,
  now: () => Date.now(),
  player: async () => {
    const id = context.userId;
    if (!id) return null;
    let name = context.username;
    if (!name) {
      try {
        name = await reddit.getCurrentUsername();
      } catch {
        name = undefined;
      }
    }
    return { id, name: name ?? 'a courier' };
  },
  postId: () => context.postId,
  // in the player's own name: needs `permissions.reddit.asUser: ["SUBMIT_COMMENT"]` in devvit.json
  commentAs: async (parentId, text) => {
    if (!isPost(parentId) && !isComment(parentId)) throw new Error('not a post or a comment id');
    await reddit.submitComment({ id: parentId, text, runAs: 'USER' });
  },
  // the app rewrites its own pinned comment (the question, then the day's chronicle)
  editComment: async (commentId, text) => {
    if (!isComment(commentId)) throw new Error('not a comment id');
    const comment = await reddit.getCommentById(commentId);
    await comment.edit({ text });
  },
  // by the app's account, in the subreddit the post is in: needs the app to hold flair rights there
  flairAs: async (username, text) => {
    const subredditName = context.subredditName;
    if (!subredditName) throw new Error('no subreddit to set a flair in');
    await reddit.setUserFlair({ subredditName, username, text });
  },
};

export const api = new Hono();
api.route('/pp', ppRoutes(deps));
