import { Hono } from 'hono';
import type { TriggerResponse } from '@devvit/web/shared';
import { dayOf } from '../../shared/game';
import { ensureDayPost } from '../core/post';

export const triggers = new Hono();

triggers.post('/on-app-install', async (c) => {
  try {
    const { id } = await ensureDayPost(dayOf(new Date()));
    return c.json<TriggerResponse>({ status: 'success', message: `Post ${id} ready` }, 200);
  } catch (error) {
    console.error(`Error creating post: ${error}`);
    return c.json<TriggerResponse>({ status: 'error', message: 'Failed to create post' }, 400);
  }
});
