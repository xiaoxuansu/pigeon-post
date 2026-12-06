import { Hono } from 'hono';
import type { MenuItemRequest, UiResponse } from '@devvit/web/shared';
import { context, redis } from '@devvit/web/server';
import { dayOf } from '../../game/rescueRecord';
import { createDailyPost, createEvergreenPost } from '../core/post';
import { KEYS, reportedOn } from '../core/pp';

/** the form a moderator fills in to take a player's line off a day's board; its answer goes to ./forms.ts */
export const LINE_REMOVE_FORM = 'lineRemove';

export const menu = new Hono();

menu.post('/post-create', async (c) => {
  try {
    const post = await createDailyPost();
    // already there (or being made this second by the daily job): go to it, never make a second one
    if (!post.id) return c.json<UiResponse>({ showToast: "Today's Pigeon Post is being made. Try again in a moment." }, 200);

    return c.json<UiResponse>(
      {
        navigateTo: `https://reddit.com/r/${context.subredditName}/comments/${post.id}`,
      },
      200
    );
  } catch (error) {
    console.error(`Error creating post: ${error}`);
    return c.json<UiResponse>(
      {
        showToast: 'Failed to create post',
      },
      400
    );
  }
});

/**
 * Moderators only (devvit.json): "Pigeon Post: create the always-today post". THE EVERGREEN POST is the one post
 * that plays today's letter on every day (it stores no day): the link to give to somebody who will open it later.
 * It is made once. A second use makes nothing: it says the post is there and goes to it.
 */
menu.post('/evergreen-create', async (c) => {
  try {
    const post = await createEvergreenPost();
    if (!post.id) return c.json<UiResponse>({ showToast: 'The always-today post is being made. Try again in a moment.' }, 200);
    const url = `https://reddit.com/r/${context.subredditName}/comments/${post.id}`;
    return c.json<UiResponse>(
      post.made
        ? { showToast: { text: "Made: this post always plays today's letter. Pin it if it is not pinned.", appearance: 'success' }, navigateTo: url }
        : { showToast: `The always-today post is already there (made once): ${url}`, navigateTo: url },
      200
    );
  } catch (error) {
    console.error(`Error creating the evergreen post: ${error}`);
    return c.json<UiResponse>({ showToast: 'Failed to create the always-today post' }, 400);
  }
});

/**
 * Moderators only (devvit.json): "Pigeon Post: remove a player's line". Asked from a daily post it offers that
 * post's day, anywhere else today's. It only shows the form; ./forms.ts does the removing.
 */
menu.post('/line-remove', async (c) => {
  const today = dayOf(Date.now());
  let day = today;
  try {
    const input = await c.req.json<MenuItemRequest>();
    const raw = input.location === 'post' ? await redis.get(KEYS.post(input.targetId)) : undefined;
    const n = Number(raw ?? `${today}`);
    if (Number.isInteger(n) && n >= 0 && n <= today) day = n;
  } catch (error) {
    console.error('pp line-remove menu:', error);
  }
  const reported = await reportedOn(redis, day).catch(() => '');
  return c.json<UiResponse>(
    {
      showForm: {
        name: LINE_REMOVE_FORM,
        form: {
          title: "Remove a player's line",
          description: `Takes the line a player wrote on their letter off the board and the cover. Their score and place stay; they cannot write another line that day. ${reported}`,
          acceptLabel: 'Remove',
          fields: [
            { type: 'string', name: 'username', label: 'User name (as the board shows it)', required: true },
            { type: 'number', name: 'day', label: 'Day number (as in the post title)', required: true, defaultValue: day + 1 },
            { type: 'boolean', name: 'chronicle', label: "Also take their name off that day's chronicle (it then says: a courier)", defaultValue: false },
          ],
        },
        data: { day: day + 1 },
      },
    },
    200
  );
});
