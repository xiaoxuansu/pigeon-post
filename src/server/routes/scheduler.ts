import { Hono } from 'hono';
import { createDailyPost } from '../core/post';

export const scheduler = new Hono();

scheduler.post('/daily-post', async (c) => {
  try {
    const post = await createDailyPost();
    console.log(`Daily post created: ${post.id}`);
    return c.json({ status: 'ok' }, 200);
  } catch (error) {
    console.error('Scheduler daily-post error:', error);
    return c.json({ status: 'error' }, 500);
  }
});
