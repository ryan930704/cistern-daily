/** Pure game logic shared by server (authoritative) and client (preview/share). */

export const LAUNCH_DAY = '2026-12-01';
export const MAX_RAINS = 3;
export const MAX_PER_COLUMN = 2;

export type Puzzle = {
  day: string;
  num: number;
  heights: number[];
  blocks: number;
  rows: number;
};

export const dayOf = (d: Date): string => d.toISOString().slice(0, 10);

export const dayNumber = (day: string): number =>
  Math.round((Date.parse(day) - Date.parse(LAUNCH_DAY)) / 86400000) + 1;

export const addDays = (day: string, n: number): string =>
  dayOf(new Date(Date.parse(day) + n * 86400000));

const hash = (s: string): number => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

const mulberry32 = (seed: number) => {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** Water depth held above each column. Both outer edges are open: water spills off. */
export const waterLevels = (h: number[]): number[] => {
  const n = h.length;
  const left: number[] = [];
  const right: number[] = new Array<number>(n).fill(0);
  let m = 0;
  for (let i = 0; i < n; i++) {
    m = Math.max(m, h[i] ?? 0);
    left.push(m);
  }
  m = 0;
  for (let i = n - 1; i >= 0; i--) {
    m = Math.max(m, h[i] ?? 0);
    right[i] = m;
  }
  return h.map((x, i) => Math.max(0, Math.min(left[i] ?? 0, right[i] ?? 0) - x));
};

export const sum = (a: number[]): number => a.reduce((x, y) => x + y, 0);

export const applyPlacement = (heights: number[], placement: number[]): number[] => {
  const out = heights.slice();
  for (const c of placement) out[c] = (out[c] ?? 0) + 1;
  return out;
};

export const waterFor = (heights: number[], placement: number[]): number =>
  sum(waterLevels(applyPlacement(heights, placement)));

/** Brute-force best placement (every multiset of `blocks` columns). */
export const solve = (
  heights: number[],
  blocks: number
): { best: number; placement: number[]; optimalCount: number } => {
  const w = heights.length;
  let best = -1;
  let placement: number[] = [];
  let count = 0;
  const cur: number[] = [];
  const rec = (start: number, left: number) => {
    if (left === 0) {
      const v = waterFor(heights, cur);
      if (v > best) {
        best = v;
        placement = cur.slice();
        count = 1;
      } else if (v === best) count++;
      return;
    }
    for (let c = start; c < w; c++) {
      if (cur.filter((x) => x === c).length >= MAX_PER_COLUMN) continue;
      cur.push(c);
      rec(c, left - 1);
      cur.pop();
    }
  };
  rec(0, blocks);
  return { best, placement, optimalCount: count };
};

/** Obvious strategy: add one block at a time where it adds the most water right now. */
const greedy = (heights: number[], blocks: number): number => {
  const p: number[] = [];
  for (let b = 0; b < blocks; b++) {
    let bc = 0;
    let bv = -1;
    for (let c = 0; c < heights.length; c++) {
      if (p.filter((x) => x === c).length >= MAX_PER_COLUMN) continue;
      const v = waterFor(heights, [...p, c]);
      if (v > bv) {
        bv = v;
        bc = c;
      }
    }
    p.push(bc);
  }
  return waterFor(heights, p);
};

// Mon..Sun difficulty ramp: [columns, blocks]
const SHAPE: Record<number, [number, number]> = {
  1: [7, 3],
  2: [8, 3],
  3: [8, 3],
  4: [8, 4],
  5: [9, 3],
  6: [9, 4],
  0: [9, 4],
};
const MAX_BASE = 5;

export const makePuzzle = (day: string): Puzzle => {
  const dow = new Date(Date.parse(day)).getUTCDay();
  const [w, blocks] = SHAPE[dow] ?? [8, 3];
  let heights: number[] = [];
  for (let attempt = 0; attempt < 800; attempt++) {
    const rnd = mulberry32(hash(`cistern:${day}:${attempt}`));
    const h: number[] = [1 + Math.floor(rnd() * MAX_BASE)];
    for (let i = 1; i < w; i++) {
      const prev = h[i - 1] ?? 1;
      const step = Math.floor(rnd() * 5) - 2;
      h.push(Math.min(MAX_BASE, Math.max(1, prev + step + (rnd() < 0.18 ? 2 : 0))));
    }
    heights = h;
    const s = solve(h, blocks);
    const none = sum(waterLevels(h));
    const ok =
      s.best >= 4 + blocks * 2 &&
      s.best <= 26 &&
      s.optimalCount <= 2 &&
      new Set(s.placement).size >= 2 &&
      s.best - none >= 3 &&
      greedy(h, blocks) < s.best &&
      Math.max(...h) - Math.min(...h) >= 3;
    if (ok) break;
  }
  return { day, num: dayNumber(day), heights, blocks, rows: MAX_BASE + MAX_PER_COLUMN };
};

export const ratingFor = (water: number, par: number): { pct: number; title: string; drops: number } => {
  const pct = par > 0 ? Math.round((100 * water) / par) : 0;
  if (water >= par) return { pct, title: 'Flawless catch', drops: 3 };
  if (pct >= 85) return { pct, title: 'Brimming', drops: 2 };
  if (pct >= 60) return { pct, title: 'Holding steady', drops: 1 };
  return { pct, title: 'A few puddles', drops: 0 };
};

/** Emoji picture of a finished board. Wrapped as a Reddit spoiler by the caller. */
export const boardEmoji = (heights: number[], placement: number[]): string => {
  const after = applyPlacement(heights, placement);
  const lv = waterLevels(after);
  const added = new Array<number>(heights.length).fill(0);
  for (const c of placement) added[c] = (added[c] ?? 0) + 1;
  const top = Math.max(...after.map((x, i) => x + (lv[i] ?? 0)));
  const lines: string[] = [];
  for (let r = top; r >= 1; r--) {
    let line = '';
    for (let c = 0; c < heights.length; c++) {
      const h = after[c] ?? 0;
      const base = (heights[c] ?? 0);
      const wl = lv[c] ?? 0;
      if (r <= base) line += '\u{1F7EB}';
      else if (r <= h && r <= base + (added[c] ?? 0)) line += '\u{1F7E7}';
      else if (r <= h + wl) line += '\u{1F7E6}';
      else line += '\u2B1B';
    }
    lines.push(line);
  }
  return lines.join('\n');
};

export const shareText = (
  puzzle: Puzzle,
  water: number,
  par: number,
  rains: number,
  streak: number,
  placement: number[]
): string => {
  const { pct } = ratingFor(water, par);
  const head = `Cistern #${puzzle.num} \u{1F4A7} ${water}/${par} (${pct}%) \u00B7 ${rains} ${rains === 1 ? 'rain' : 'rains'}${streak > 1 ? ` \u00B7 \u{1F525}${streak}` : ''}`;
  return `${head}\n\n>!${boardEmoji(puzzle.heights, placement).split('\n').join('  \n')}!<`;
};
