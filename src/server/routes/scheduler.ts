import { Hono } from 'hono';
import type { TaskResponse } from '@devvit/web/server';
import { dayOf } from '../../shared/game';
import { ensureDayPost } from '../core/post';

export const scheduler = new Hono();

scheduler.post('/daily-post', async (c) => {
  try {
    await ensureDayPost(dayOf(new Date()));
  } catch (error) {
    console.error(`daily post failed: ${error}`);
  }
  return c.json<TaskResponse>({ status: 'ok' }, 200);
});
