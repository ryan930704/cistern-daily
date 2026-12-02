import type { CSSProperties } from 'react';
import { Arrow } from './icons';

type Props = {
  heights: number[];
  rows: number;
  placement: number[];
  levels: number[] | null;
  raining?: boolean;
  mini?: boolean;
  disabled?: boolean;
  onColumn?: (col: number, remove: boolean) => void;
};

type Kind = 'soil' | 'brick' | 'water' | 'air';

const DROPS = Array.from({ length: 26 }, (_, i) => ({
  left: (i * 37 + 11) % 100,
  delay: ((i * 53) % 55) / 100,
  dur: 0.45 + ((i * 17) % 30) / 100,
}));

export const Board = ({ heights, rows, placement, levels, raining, mini, disabled, onColumn }: Props) => {
  const n = heights.length;
  const added = new Array<number>(n).fill(0);
  for (const c of placement) added[c] = (added[c] ?? 0) + 1;
  const style = { '--w': n, '--rows': rows } as CSSProperties;

  return (
    <div className={`board${mini ? ' mini' : ''}`} style={style}>
      <div className="edge l"><Arrow /></div>
      <div className="edge r"><Arrow /></div>
      <div className="cols" role="group" aria-label="Terrain. Tap a column to add a block.">
        {heights.map((h, c) => {
          const k = added[c] ?? 0;
          const wl = levels ? (levels[c] ?? 0) : 0;
          const cells: { kind: Kind; r: number }[] = [];
          for (let r = rows - 1; r >= 0; r--) {
            let kind: Kind = 'air';
            if (r < h) kind = 'soil';
            else if (r < h + k) kind = 'brick';
            else if (r < h + k + wl) kind = 'water';
            cells.push({ kind, r });
          }
          return (
            <button
              key={c}
              type="button"
              className="col"
              disabled={disabled || !onColumn}
              aria-label={`Column ${c + 1}, height ${h}${k ? `, ${k} block${k > 1 ? 's' : ''} placed` : ''}${wl ? `, ${wl} water` : ''}`}
              onClick={(e) => {
                const t = e.target as HTMLElement;
                onColumn?.(c, t.dataset.kind === 'brick');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Backspace' || e.key === 'Delete') {
                  e.preventDefault();
                  onColumn?.(c, true);
                }
              }}
            >
              {cells.map(({ kind, r }) => {
                const top = kind === 'soil' && r === h - 1;
                const surface = kind === 'water' && r === h + k + wl - 1;
                const s = kind === 'water' ? ({ '--d': r - (h + k), '--cd': c } as CSSProperties) : undefined;
                return (
                  <div
                    key={r}
                    data-kind={kind}
                    className={`cell ${kind}${top ? ' top' : ''}${surface ? ' surface' : ''}`}
                    style={s}
                  />
                );
              })}
            </button>
          );
        })}
      </div>
      {raining && !mini && (
        <div className="rain" aria-hidden="true">
          {DROPS.map((d, i) => (
            <i key={i} style={{ left: `${d.left}%`, animationDelay: `${d.delay}s`, animationDuration: `${d.dur}s` }} />
          ))}
        </div>
      )}
    </div>
  );
};
