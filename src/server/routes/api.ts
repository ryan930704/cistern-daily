import { Hono } from 'hono';
import { context, redis, reddit } from '@devvit/web/server';
import {
  MAX_PER_COLUMN,
  MAX_RAINS,
  addDays,
  applyPlacement,
  dayOf,
  waterLevels,
  sum,
} from '../../shared/game';
import type { ErrorResponse, InitResponse, RainResponse } from '../../shared/api';
import {
  buildResult,
  finalize,
  liveStreak,
  loadPlay,
  loadStats,
  puzzleFor,
  savePlay,
} from '../core/store';

export const api = new Hono();

type Ctx = { day: string; user: string; today: string; subreddit: string };

const getCtx = async (): Promise<Ctx | null> => {
  const user = await reddit.getCurrentUsername();
  if (!user) return null;
  const today = dayOf(new Date());
  const day = context.postId ? ((await redis.get(`post:${context.postId}`)) ?? today) : today;
  return { day, user, today, subreddit: context.subredditName ?? '' };
};

const fail = (message: string): ErrorResponse => ({ status: 'error', message });

const statsWithStreak = async (user: string) => {
  const stats = await loadStats(user);
  stats.streak = await liveStreak(user);
  return stats;
};

api.get('/init', async (c) => {
  try {
    const ctx = await getCtx();
    if (!ctx) return c.json(fail('Log in to Reddit to play Cistern.'), 401);
    const puzzle = puzzleFor(ctx.day);
    const play = await loadPlay(ctx.day, ctx.user);
    const stats = await statsWithStreak(ctx.user);
    const result = play.done
      ? await buildResult(ctx.day, ctx.user, play, ctx.subreddit, stats.streak)
      : null;
    const body: InitResponse = {
      puzzle,
      user: ctx.user,
      isToday: ctx.day === ctx.today,
      maxRains: MAX_RAINS,
      attempts: play.attempts,
      done: play.done,
      stats,
      result,
      nextAt: Date.parse(addDays(ctx.today, 1)),
      subreddit: ctx.subreddit,
    };
    return c.json(body);
  } catch (error) {
    console.error('init failed', error);
    return c.json(fail('Could not load today’s puzzle.'), 500);
  }
});

const respond = async (ctx: Ctx, attempt: RainResponse['attempt']) => {
  const play = await loadPlay(ctx.day, ctx.user);
  const stats = await statsWithStreak(ctx.user);
  const body: RainResponse = {
    attempt,
    attempts: play.attempts,
    done: play.done,
    stats,
    result: play.done
      ? await buildResult(ctx.day, ctx.user, play, ctx.subreddit, stats.streak)
      : null,
  };
  return body;
};

api.post('/rain', async (c) => {
  try {
    const ctx = await getCtx();
    if (!ctx) return c.json(fail('Log in to Reddit to play Cistern.'), 401);
    const { placement } = await c.req.json<{ placement: unknown }>();
    const puzzle = puzzleFor(ctx.day);
    const w = puzzle.heights.length;
    if (
      !Array.isArray(placement) ||
      placement.length > puzzle.blocks ||
      placement.some((x) => !Number.isInteger(x) || x < 0 || x >= w)
    )
      return c.json(fail('That placement is not valid.'), 400);
    const p = (placement as number[]).slice().sort((a, b) => a - b);
    for (let i = 0; i + MAX_PER_COLUMN < p.length; i++)
      if (p[i] === p[i + MAX_PER_COLUMN]) return c.json(fail('At most 2 blocks per column.'), 400);
    const play = await loadPlay(ctx.day, ctx.user);
    if (play.done || play.attempts.length >= MAX_RAINS)
      return c.json(fail('Today’s rain is over.'), 409);
    const levels = waterLevels(applyPlacement(puzzle.heights, p));
    const attempt = { p, levels, w: sum(levels) };
    play.attempts.push(attempt);
    if (attempt.w > play.best || play.attempts.length === 1) {
      play.best = attempt.w;
      play.bestP = p;
    }
    if (play.attempts.length >= MAX_RAINS) await finalize(ctx.day, ctx.user, play);
    else await savePlay(ctx.day, ctx.user, play);
    return c.json(await respond(ctx, attempt));
  } catch (error) {
    console.error('rain failed', error);
    return c.json(fail('The rain got lost. Try again.'), 500);
  }
});

api.post('/lock', async (c) => {
  try {
    const ctx = await getCtx();
    if (!ctx) return c.json(fail('Log in to Reddit to play Cistern.'), 401);
    const play = await loadPlay(ctx.day, ctx.user);
    if (play.attempts.length === 0) return c.json(fail('Release the rain first.'), 400);
    if (!play.done) await finalize(ctx.day, ctx.user, play);
    const last = play.attempts[play.attempts.length - 1]!;
    return c.json(await respond(ctx, last));
  } catch (error) {
    console.error('lock failed', error);
    return c.json(fail('Could not lock in.'), 500);
  }
});

api.post('/comment', async (c) => {
  try {
    const ctx = await getCtx();
    if (!ctx || !context.postId) return c.json(fail('Log in to Reddit first.'), 401);
    const play = await loadPlay(ctx.day, ctx.user);
    if (!play.done) return c.json(fail('Finish today’s puzzle first.'), 400);
    const key = `commented:${ctx.day}:${ctx.user}`;
    if ((await redis.get(key)) === '1') return c.json({ status: 'ok' });
    const stats = await statsWithStreak(ctx.user);
    const result = await buildResult(ctx.day, ctx.user, play, ctx.subreddit, stats.streak);
    const sticky = await redis.get(`sticky:${context.postId}`);
    await reddit.submitComment({
      id: (sticky ?? context.postId) as `t1_${string}` | `t3_${string}`,
      text: result.shareText,
      runAs: 'USER',
    });
    await redis.set(key, '1');
    return c.json({ status: 'ok' });
  } catch (error) {
    console.error('comment failed', error);
    return c.json(fail('Could not post your comment.'), 500);
  }
});

api.post('/subscribe', async (c) => {
  try {
    await reddit.subscribeToCurrentSubreddit();
    return c.json({ status: 'ok' });
  } catch (error) {
    console.error('subscribe failed', error);
    return c.json(fail('Could not subscribe.'), 500);
  }
});
