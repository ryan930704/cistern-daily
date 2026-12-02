import { redis } from '@devvit/web/server';
import {
  MAX_RAINS,
  dayOf,
  addDays,
  makePuzzle,
  solve,
  shareText,
  type Puzzle,
} from '../../shared/game';
import type { Attempt, ResultData, Stats } from '../../shared/api';

export type Play = { attempts: Attempt[]; done: boolean; best: number; bestP: number[] };

export const emptyPlay = (): Play => ({ attempts: [], done: false, best: 0, bestP: [] });

export const playKey = (day: string, user: string) => `play:${day}:${user}`;

export const loadPlay = async (day: string, user: string): Promise<Play> => {
  const raw = await redis.get(playKey(day, user));
  if (!raw) return emptyPlay();
  try {
    return JSON.parse(raw) as Play;
  } catch {
    return emptyPlay();
  }
};

export const savePlay = async (day: string, user: string, play: Play) => {
  await redis.set(playKey(day, user), JSON.stringify(play));
};

export const loadStats = async (user: string): Promise<Stats> => {
  const h = await redis.hGetAll(`stats:${user}`);
  return {
    streak: Number(h.streak ?? 0),
    bestStreak: Number(h.bestStreak ?? 0),
    played: Number(h.played ?? 0),
    flawless: Number(h.flawless ?? 0),
  };
};

/** The streak shown to the player: lapses to 0 if they missed a whole day. */
export const liveStreak = async (user: string): Promise<number> => {
  const h = await redis.hGetAll(`stats:${user}`);
  const last = h.lastDay;
  const today = dayOf(new Date());
  if (!last) return 0;
  if (last === today || last === addDays(today, -1)) return Number(h.streak ?? 0);
  return 0;
};

export const puzzleFor = (day: string): Puzzle => makePuzzle(day);

export const finalize = async (day: string, user: string, play: Play): Promise<void> => {
  const puzzle = puzzleFor(day);
  const par = solve(puzzle.heights, puzzle.blocks).best;
  const rains = play.attempts.length;
  play.done = true;
  await savePlay(day, user, play);
  await redis.zAdd(`lb:${day}`, { member: user, score: play.best * 10 + (MAX_RAINS + 1 - rains) });
  await redis.hIncrBy(`hist:${day}`, String(play.best), 1);
  const h = await redis.hGetAll(`stats:${user}`);
  const today = dayOf(new Date());
  let streak = Number(h.streak ?? 0);
  const next: Record<string, string> = {
    played: String(Number(h.played ?? 0) + 1),
    flawless: String(Number(h.flawless ?? 0) + (play.best >= par ? 1 : 0)),
  };
  if (day === today) {
    if (h.lastDay === addDays(today, -1)) streak += 1;
    else if (h.lastDay !== today) streak = 1;
    next.streak = String(streak);
    next.lastDay = today;
    next.bestStreak = String(Math.max(Number(h.bestStreak ?? 0), streak));
  }
  await redis.hSet(`stats:${user}`, next);
};

export const buildResult = async (
  day: string,
  user: string,
  play: Play,
  subreddit: string,
  streak: number
): Promise<ResultData> => {
  const puzzle = puzzleFor(day);
  const solved = solve(puzzle.heights, puzzle.blocks);
  const lbKey = `lb:${day}`;
  const [players, rankAsc, topRaw, histRaw, commented] = await Promise.all([
    redis.zCard(lbKey),
    redis.zRank(lbKey, user),
    redis.zRange(lbKey, 0, 4, { by: 'rank', reverse: true }),
    redis.hGetAll(`hist:${day}`),
    redis.get(`commented:${day}:${user}`),
  ]);
  const histogram: { water: number; count: number }[] = [];
  for (let w = 0; w <= solved.best; w++)
    histogram.push({ water: w, count: Number(histRaw[String(w)] ?? 0) });
  const bestAttempt =
    play.attempts.find((a) => a.p.join() === play.bestP.join()) ?? play.attempts[0];
  return {
    water: play.best,
    par: solved.best,
    parPlacement: solved.placement,
    bestPlacement: play.bestP,
    levels: bestAttempt?.levels ?? [],
    rains: play.attempts.length,
    rank: players - (rankAsc ?? 0),
    players,
    histogram,
    top: topRaw.map((t) => ({ name: t.member, water: Math.floor(t.score / 10) })),
    shareText: shareText(puzzle, play.best, solved.best, play.attempts.length, streak, play.bestP),
    commented: commented === '1',
    subreddit,
  };
};
