import type { Puzzle } from './game';

export type Attempt = { p: number[]; levels: number[]; w: number };

export type Stats = {
  streak: number;
  bestStreak: number;
  played: number;
  flawless: number;
};

export type ResultData = {
  water: number;
  par: number;
  parPlacement: number[];
  bestPlacement: number[];
  levels: number[];
  rains: number;
  rank: number;
  players: number;
  histogram: { water: number; count: number }[];
  top: { name: string; water: number }[];
  shareText: string;
  commented: boolean;
  subreddit: string;
};

export type InitResponse = {
  puzzle: Puzzle;
  user: string;
  isToday: boolean;
  maxRains: number;
  attempts: Attempt[];
  done: boolean;
  stats: Stats;
  result: ResultData | null;
  nextAt: number;
  subreddit: string;
};

export type RainResponse = {
  attempt: Attempt;
  attempts: Attempt[];
  done: boolean;
  stats: Stats;
  result: ResultData | null;
};

export type ErrorResponse = { status: 'error'; message: string };
