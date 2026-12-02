import './index.css';

import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { requestExpandedMode } from '@devvit/web/client';
import type { InitResponse } from '../shared/api';
import { Board } from './Board';
import { Basin, Flame } from './icons';
import { call, fmtDay } from './net';

const Splash = () => {
  const [init, setInit] = useState<InitResponse | null>(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    call<InitResponse>('/api/init')
      .then(setInit)
      .catch((e: unknown) => setErr(e instanceof Error ? e.message : 'Could not load.'));
  }, []);

  const p = init?.puzzle;
  const done = init?.done && init.result;

  return (
    <div className="splash">
      <div className="brand">
        <Basin /> Cistern
      </div>
      <div className="date">{p ? `Daily rain puzzle · #${p.num} · ${fmtDay(p.day)}` : 'Daily rain puzzle'}</div>
      {p ? (
        <Board
          heights={p.heights}
          rows={p.rows - 2}
          placement={[]}
          levels={null}
          raining={!done}
          disabled
        />
      ) : null}
      <div className="line">
        {done && init?.result ? (
          <>
            Today you caught <b>{init.result.water}</b> of {init.result.par}
            {init.stats.streak > 0 ? <> · <Flame /> {init.stats.streak}-day streak</> : null}
          </>
        ) : p ? (
          <>
            Place <b>{p.blocks} blocks</b>. Release the rain. Catch the most water.
          </>
        ) : (
          err || 'Gathering clouds…'
        )}
      </div>
      <button
        className="btn primary"
        disabled={!p}
        onClick={(e) => requestExpandedMode(e.nativeEvent, 'game')}
      >
        {done ? 'See your result' : 'Play today’s puzzle'}
      </button>
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);
