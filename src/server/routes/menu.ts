import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { context, redis, reddit } from '@devvit/web/server';
import { dayOf } from '../../shared/game';
import { ensureDayPost } from '../core/post';

export const menu = new Hono();

menu.post('/post-create', async (c) => {
  try {
    const { id, created } = await ensureDayPost(dayOf(new Date()));
    const url = `https://reddit.com/r/${context.subredditName}/comments/${id.replace('t3_', '')}`;
    return c.json<UiResponse>(
      created ? { navigateTo: url } : { showToast: "Today's Cistern is already posted." },
      200
    );
  } catch (error) {
    console.error(`Error creating post: ${error}`);
    return c.json<UiResponse>({ showToast: 'Failed to create post' }, 400);
  }
});

// Moderator-only test helper: wipe the caller's own record for today so the flow can be replayed.
menu.post('/reset-me', async (c) => {
  const user = await reddit.getCurrentUsername();
  if (!user) return c.json<UiResponse>({ showToast: 'Not logged in' }, 400);
  const day = dayOf(new Date());
  await redis.del(`play:${day}:${user}`, `stats:${user}`, `commented:${day}:${user}`, `hist:${day}`);
  await redis.zRem(`lb:${day}`, [user]);
  return c.json<UiResponse>({ showToast: 'Your plays for today were reset' }, 200);
});
