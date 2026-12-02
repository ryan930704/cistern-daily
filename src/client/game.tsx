import './index.css';

import { StrictMode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { context, navigateTo, showToast } from '@devvit/web/client';
import { MAX_PER_COLUMN, ratingFor, sum, waterLevels } from '../shared/game';
import type { Attempt, InitResponse, RainResponse, ResultData, Stats } from '../shared/api';
import { Board } from './Board';
import { Basin, Drop, Flame } from './icons';
import { call, copyText, fmtCountdown, fmtDay, store } from './net';

type Phase = 'place' | 'raining' | 'rained' | 'done';

const useCountUp = (target: number, run: boolean) => {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!run) return;
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / 700);
      setV(Math.round(target * p));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, run]);
  return run ? v : 0;
};

const HowTo = ({ blocks, onClose }: { blocks: number; onClose: () => void }) => (
  <div className="overlay" role="dialog" aria-modal="true" aria-label="How to play" onClick={onClose}>
    <div className="sheet" onClick={(e) => e.stopPropagation()}>
      <h2>How Cistern works</h2>
      <ol>
        <li>
          Tap a column to stack a block on it. You have <b>{blocks}</b>, and a column takes at most {MAX_PER_COLUMN}. Tap a
          block to take it back.
        </li>
        <li>Release the rain. Water collects between walls and spills off both edges.</li>
        <li>
          You get <b>3 rains</b>. Adjust and rain again, or lock in your best. Everyone gets the same land today.
        </li>
      </ol>
      <button className="btn primary" style={{ width: '100%' }} onClick={onClose}>
        Got it
      </button>
    </div>
  </div>
);

const Histogram = ({ r }: { r: ResultData }) => {
  const max = Math.max(1, ...r.histogram.map((h) => h.count));
  return (
    <div className="section">
      <h3>
        <span>How everyone did</span>
        <span>
          rank {r.rank} of {r.players}
        </span>
      </h3>
      <div className="hist" role="img" aria-label={`Distribution of water caught. You caught ${r.water} of ${r.par}.`}>
        {r.histogram.map((h) => (
          <div
            key={h.water}
            className={`bar${h.water === r.water ? ' me' : ''}${h.water === r.par ? ' par' : ''}`}
            style={{ height: `${Math.max(5, (h.count / max) * 100)}%` }}
            title={`${h.water} water: ${h.count}`}
          />
        ))}
      </div>
      <div className="hist-x">
        <span>0</span>
        <span>par {r.par}</span>
      </div>
    </div>
  );
};

const ResultCard = ({
  data,
  puzzle,
  stats,
  isToday,
  nextAt,
}: {
  data: ResultData;
  puzzle: InitResponse['puzzle'];
  stats: Stats;
  isToday: boolean;
  nextAt: number;
}) => {
  const { pct, title, drops } = ratingFor(data.water, data.par);
  const [showPar, setShowPar] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [commented, setCommented] = useState(data.commented);
  const [busy, setBusy] = useState<'' | 'comment' | 'sub'>('');
  const [subbed, setSubbed] = useState(store.get('cistern-sub') === '1');
  const [msg, setMsg] = useState('');
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const shown = showPar ? data.parPlacement : data.bestPlacement;
  const levels = useMemo(() => {
    if (!showPar) return data.levels;
    const h = puzzle.heights.slice();
    for (const c of data.parPlacement) h[c] = (h[c] ?? 0) + 1;
    return waterLevels(h);
  }, [showPar, data, puzzle]);
  const score = useCountUp(data.water, true);

  const postComment = async () => {
    setBusy('comment');
    setMsg('');
    try {
      await call('/api/comment', {});
      setCommented(true);
      showToast('Posted to the thread');
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Could not post.');
    }
    setBusy('');
  };
  const openThread = () => {
    if (context.postId) navigateTo(`https://www.reddit.com/comments/${context.postId.replace('t3_', '')}`);
  };
  const copy = async () => {
    const ok = await copyText(data.shareText);
    showToast(ok ? 'Result copied' : 'Could not copy');
  };
  const subscribe = async () => {
    setBusy('sub');
    try {
      await call('/api/subscribe', {});
      store.set('cistern-sub', '1');
      setSubbed(true);
      showToast(`Joined r/${data.subreddit}`);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Could not subscribe.');
    }
    setBusy('');
  };

  return (
    <>
    <div className="card">
      <div className="score-row">
        <div className="big">
          <div className="num">
            {score}
            <span> / {data.par}</span>
          </div>
          <div className="title">{title}</div>
          <div className="drops" aria-label={`${drops} of 3 drops`}>
            {[0, 1, 2].map((i) => (
              <span key={i} className={i < drops ? '' : 'off'}>
                <Drop />
              </span>
            ))}
          </div>
          <div className="small">
            {pct}% of par · {data.rains} {data.rains === 1 ? 'rain' : 'rains'}
            {isToday && stats.streak > 0 ? ` · ${stats.streak}-day streak` : ''}
          </div>
        </div>
        <div className="mini-wrap">
          <Board
            heights={puzzle.heights}
            rows={puzzle.rows}
            placement={shown}
            levels={levels}
            mini
            disabled
          />
          <button className="toggle" onClick={() => setShowPar((s) => !s)}>
            {showPar ? 'Show mine' : 'Peek at par'}
          </button>
        </div>
      </div>
      <Histogram r={data} />
      {data.top.length > 0 && (
        <div className="section">
          <h3>
            <span>Top catchers today</span>
          </h3>
          <div className="top">
            {data.top.slice(0, 3).map((t) => (
              <span key={t.name}>
                u/{t.name}
                <b>{t.water}</b>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
      <div className="actions-col">
        {commented ? (
          <button className="btn primary" onClick={openThread}>
            See the thread
          </button>
        ) : (
          <button className="btn primary" disabled={busy === 'comment'} onClick={postComment}>
            {busy === 'comment' ? 'Posting…' : 'Comment my result'}
          </button>
        )}
        <div className="actions-row">
          <button className="btn ghost" onClick={copy}>
            Copy result
          </button>
          <button className="btn ghost" disabled={subbed || busy === 'sub'} onClick={subscribe}>
            {subbed ? 'Joined' : `Join r/${data.subreddit}`}
          </button>
        </div>
        <div className="toast-line" role="status">
          {msg}
        </div>
      </div>
      <div className="next">
        {isToday ? (
          <>
            Next land in <b>{fmtCountdown(nextAt - now)}</b>
          </>
        ) : (
          'Archive puzzle. Streaks count on today’s land.'
        )}
      </div>
    </>
  );
};

const Game = () => {
  const [init, setInit] = useState<InitResponse | null>(null);
  const [err, setErr] = useState('');
  const [placement, setPlacement] = useState<number[]>([]);
  const [levels, setLevels] = useState<number[] | null>(null);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [phase, setPhase] = useState<Phase>('place');
  const [result, setResult] = useState<ResultData | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [help, setHelp] = useState(false);
  const [note, setNote] = useState('');
  const busy = useRef(false);

  useEffect(() => {
    call<InitResponse>('/api/init')
      .then((d) => {
        setInit(d);
        setStats(d.stats);
        setAttempts(d.attempts);
        if (d.done && d.result) {
          setResult(d.result);
          setPhase('done');
        } else if (d.attempts.length > 0) {
          setPlacement(d.attempts[d.attempts.length - 1]?.p ?? []);
        } else if (store.get('cistern-seen') !== '1') {
          setHelp(true);
        }
      })
      .catch((e: unknown) => setErr(e instanceof Error ? e.message : 'Could not load.'));
  }, []);

  const closeHelp = () => {
    store.set('cistern-seen', '1');
    setHelp(false);
  };

  const puzzle = init?.puzzle;
  const left = puzzle ? puzzle.blocks - placement.length : 0;
  const best = attempts.reduce((m, a) => Math.max(m, a.w), 0);
  const rainsLeft = init ? init.maxRains - attempts.length : 0;
  const counted = useCountUp(levels ? sum(levels) : 0, phase === 'rained' || phase === 'done');

  const onColumn = useCallback(
    (col: number, remove: boolean) => {
      if (!puzzle || phase === 'raining' || phase === 'done') return;
      setNote('');
      setPlacement((p) => {
        const inCol = p.filter((x) => x === col).length;
        if (remove && inCol > 0) {
          const i = p.lastIndexOf(col);
          return p.filter((_, j) => j !== i);
        }
        if (remove) return p;
        if (p.length >= puzzle.blocks) {
          setNote('All blocks placed. Tap a block to take it back.');
          return p;
        }
        if (inCol >= MAX_PER_COLUMN) {
          setNote(`A column holds ${MAX_PER_COLUMN} blocks at most.`);
          return p;
        }
        return [...p, col];
      });
      setLevels(null);
      if (phase === 'rained') setPhase('place');
    },
    [puzzle, phase]
  );

  const finish = (r: RainResponse) => {
    setStats(r.stats);
    setAttempts(r.attempts);
    if (r.done && r.result) {
      setResult(r.result);
      setPhase('done');
    }
  };

  const release = async () => {
    if (busy.current || !puzzle) return;
    busy.current = true;
    setNote('');
    setPhase('raining');
    setLevels(null);
    try {
      const [r] = await Promise.all([
        call<RainResponse>('/api/rain', { placement }),
        new Promise((res) => setTimeout(res, 1100)),
      ]);
      setLevels(r.attempt.levels);
      setAttempts(r.attempts);
      setStats(r.stats);
      setPhase('rained');
      if (r.done && r.result) {
        const res = r.result;
        setTimeout(() => {
          setResult(res);
          setPhase('done');
        }, 2400);
      }
    } catch (e) {
      setPhase('place');
      setNote(e instanceof Error ? e.message : 'The rain got lost. Try again.');
    }
    busy.current = false;
  };

  const lock = async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      finish(await call<RainResponse>('/api/lock', {}));
    } catch (e) {
      setNote(e instanceof Error ? e.message : 'Could not lock in.');
    }
    busy.current = false;
  };

  if (err)
    return (
      <div className="game">
        <div className="hint">{err}</div>
      </div>
    );
  if (!init || !puzzle)
    return (
      <div className="game skeleton">
        <div className="hint">Gathering clouds…</div>
      </div>
    );

  const hint =
    phase === 'raining' ? (
      <>Here it comes…</>
    ) : phase === 'rained' ? (
      rainsLeft > 0 ? (
        <>
          Caught <b>{levels ? sum(levels) : 0}</b>. Lock it in, or move blocks and try again.
        </>
      ) : (
        <>That was your last rain.</>
      )
    ) : left > 0 ? (
      <>
        Tap a column to stack a block. <b>{left}</b> left.
      </>
    ) : (
      <>Ready. Release the rain, or tap a block to move it.</>
    );

  return (
    <main className="game">
      <header className="head">
        <div>
          <div className="brand">
            <Basin /> Cistern
          </div>
          <div className="sub">
            #{puzzle.num} · {fmtDay(puzzle.day)}
            {!init.isToday ? ' · archive' : ''}
          </div>
        </div>
        <div className="meta">
          {stats && init.isToday && (
            <span className="chip" title="Daily streak">
              <Flame />
              {stats.streak}
            </span>
          )}
          <button className="icon-btn" aria-label="How to play" onClick={() => setHelp(true)}>
            ?
          </button>
        </div>
      </header>

      {phase === 'done' && result ? (
        <ResultCard data={result} puzzle={puzzle} stats={stats ?? init.stats} isToday={init.isToday} nextAt={init.nextAt} />
      ) : (
        <>
          <div className="hint" aria-live="polite">
            <span>{hint}</span>
          </div>
          <div className="stage">
            <div className="hud">
              <div className="tray" aria-label={`${left} blocks left`}>
                {Array.from({ length: puzzle.blocks }, (_, i) => (
                  <i key={i} className={i < left ? '' : 'used'} />
                ))}
              </div>
              <div className="caught" aria-live="polite">
                {phase === 'rained' ? counted : best > 0 ? best : '·'}
                <small>{phase === 'rained' ? 'caught' : best > 0 ? 'best' : 'caught'}</small>
              </div>
              <div>
                Rain {Math.min(attempts.length + (phase === 'raining' || phase === 'rained' ? 0 : 1), init.maxRains)}/
                {init.maxRains}
              </div>
            </div>
            <Board
              heights={puzzle.heights}
              rows={puzzle.rows}
              placement={placement}
              levels={levels}
              raining={phase === 'raining'}
              disabled={phase === 'raining'}
              onColumn={onColumn}
            />
            <div className="toast-line" role="status">
              {note}
            </div>
            <div className={`actions${phase === 'rained' && rainsLeft > 0 ? ' two' : ''}`}>
              {phase === 'rained' && rainsLeft > 0 ? (
                <>
                  <button className="btn ghost" style={{ minHeight: 48 }} onClick={() => setPhase('place')}>
                    Adjust ({rainsLeft} left)
                  </button>
                  <button className="btn primary" onClick={lock}>
                    Lock it in
                  </button>
                </>
              ) : phase === 'rained' ? null : (
                <button className="btn primary" disabled={phase === 'raining' || placement.length === 0} onClick={release}>
                  {phase === 'raining' ? 'Raining…' : 'Release the rain'}
                </button>
              )}
            </div>
          </div>
        </>
      )}
      {help && <HowTo blocks={puzzle.blocks} onClose={closeHelp} />}
    </main>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Game />
  </StrictMode>
);
