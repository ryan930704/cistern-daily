# Cistern

A daily rain puzzle for Reddit, built on Devvit Web (Interactive Post). Everyone gets the same piece of land each day. Stack a few blocks, release the rain, and catch as much water as you can.

## How to play

1. Tap a column to stack a block (3-4 blocks depending on the day, at most 2 per column). Tap a placed block to take it back.
2. Release the rain. Water collects between walls and spills off both edges.
3. You get 3 rains. Adjust and rain again, or lock in your best.
4. The result card shows your catch against par (the best possible), how everyone else did, your streak, and lets you comment your result into the post's stickied thread (spoiler-tagged) or join the subreddit.

Difficulty ramps through the week (Monday is a small 7-column board with 3 blocks, weekends are 9 columns with 4 blocks). Every puzzle is generated deterministically from the UTC date and checked server-side: it must have a unique-ish optimum, need more than one column, and beat the obvious greedy strategy.

## Tech

- Devvit Web 0.15, React 19, Vite, Hono server
- Redis (sorted set leaderboard, histogram, per-user play record and streak), scheduler (new post every day at 00:02 UTC), user actions (comment as the user, subscribe)
- All art is procedural CSS/SVG, no external assets
- Water physics and the puzzle generator live in `src/shared/game.ts`; the server is authoritative for scoring

## Develop

```
npm install
npm run build
npx devvit upload
```

## AI use disclosure

Built with Claude (Anthropic) as an AI coding agent under human direction.

## License

MIT
