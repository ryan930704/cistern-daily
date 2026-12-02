import { context, redis, reddit } from '@devvit/web/server';
import { dayNumber } from '../../shared/game';

const LABEL = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

const STICKY_TEXT =
  'Post your result here. Tap **Comment my result** in the game and it lands in this thread, spoiler-tagged so nobody gets the solution by accident.\n\nCompare strategies below. Where did you put your blocks?';

export const createPost = async (day: string) => {
  const title = `Cistern #${dayNumber(day)} · ${LABEL.format(new Date(Date.parse(day)))} · catch the rain`;
  const post = await reddit.submitCustomPost({ title, entry: 'default' });
  await redis.set(`post:${post.id}`, day);
  await redis.set(`dayPost:${day}`, post.id);
  try {
    const sticky = await reddit.submitComment({ id: post.id, text: STICKY_TEXT });
    await sticky.distinguish(true);
    await redis.set(`sticky:${post.id}`, sticky.id);
  } catch (error) {
    console.error(`sticky comment failed: ${error}`);
  }
  return post;
};

export const ensureDayPost = async (day: string) => {
  const existing = await redis.get(`dayPost:${day}`);
  if (existing) return { id: existing, created: false };
  const post = await createPost(day);
  return { id: post.id, created: true };
};

export const subredditName = (): string => context.subredditName ?? '';
