'use client';

import { Crown, RotateCcw, AlertTriangle } from 'lucide-react';
import { useLocale } from '../../i18n/LocaleProvider';
import type { CoopPlayer, NQueensState } from '../../../lib/coop/types';

function isCellAttacked(queens: Array<number | null>, row: number, col: number): boolean {
  for (let r = 0; r < queens.length; r++) {
    const c = queens[r];
    if (c === null) continue;
    if (r === row && c === col) continue;
    if (r === row || c === col || Math.abs(r - row) === Math.abs(c - col)) {
      return true;
    }
  }
  return false;
}

function isQueenInConflict(queens: Array<number | null>, row: number, col: number): boolean {
  for (let r = 0; r < queens.length; r++) {
    if (r === row) continue;
    const c = queens[r];
    if (c === null) continue;
    if (c === col || Math.abs(r - row) === Math.abs(c - col)) {
      return true;
    }
  }
  return false;
}

export default function NQueensBoard({
  game,
  players,
  myUserId,
  busy,
  onAction,
}: {
  game: NQueensState;
  players: CoopPlayer[];
  myUserId: string;
  busy: boolean;
  onAction: (payload: Record<string, unknown>) => Promise<void>;
}) {
  const { t } = useLocale();
  const placedCount = game.queens.filter((q) => q !== null).length;
  const anyConflict = game.queens.some(
    (col, row) => col !== null && isQueenInConflict(game.queens, row, col),
  );

  const playerMap = new Map(players.map((p) => [p.userId, p]));

  return (
    <div className="space-y-6">
      {/* Header info */}
      <div className="rounded-2xl p-5 border border-[#269984]/30 bg-gradient-to-r from-[#269984]/15 via-indigo-500/10 to-teal-500/10 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-sm text-gray-700 dark:text-gray-300 font-medium">
            {t('coop.queens.your_rows_hint')}
          </p>
          <div className="flex flex-wrap gap-3 mt-2">
            {players.map((p) => (
              <span
                key={p.userId}
                className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full bg-white/80 dark:bg-white/10"
              >
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: p.color }} />
                {p.name}
                {p.userId === myUserId ? ` (${t('coop.you_badge')})` : ''}
              </span>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="px-3 py-1.5 rounded-xl bg-white/80 dark:bg-white/10 text-sm font-bold">
            {t('coop.queens.placed_count', { placed: placedCount, total: game.boardSize })}
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => onAction({ type: 'clear_my_rows' })}
            className="px-3.5 py-2 rounded-xl bg-gray-900 dark:bg-white text-white dark:text-black text-xs font-bold flex items-center gap-1.5 hover:opacity-90 disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {t('coop.queens.clear_my_rows')}
          </button>
        </div>
      </div>

      {anyConflict && (
        <div className="rounded-xl px-4 py-2.5 text-sm font-semibold bg-rose-50 dark:bg-rose-500/15 border border-rose-300 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          {t('coop.queens.conflict_warning')}
        </div>
      )}

      {/* Chessboard */}
      <div className="rounded-2xl p-4 sm:p-6 bg-white dark:bg-[#141414] border border-gray-200 dark:border-white/10 flex flex-col items-center">
        <div className="w-full max-w-[520px] space-y-1">
          {Array.from({ length: game.boardSize }).map((_, row) => {
            const ownerId = game.rowOwners[row];
            const owner = playerMap.get(ownerId);
            const isMyRow = ownerId === myUserId;

            return (
              <div key={`row-${row}`} className="flex items-center gap-2">
                {/* Row ownership indicator */}
                <div
                  className="w-7 sm:w-9 shrink-0 flex flex-col items-center justify-center"
                  title={owner?.name || ''}
                >
                  <span
                    className={`w-3 h-3 rounded-full ${isMyRow ? 'ring-2 ring-offset-2 ring-[#269984] dark:ring-offset-[#141414]' : 'opacity-60'}`}
                    style={{ backgroundColor: owner?.color || '#269984' }}
                  />
                  <span className="text-[10px] font-mono text-gray-400 mt-0.5">{row + 1}</span>
                </div>

                {/* Squares */}
                <div
                  className={`flex-1 grid gap-1 p-1 rounded-xl ${
                    isMyRow
                      ? 'bg-[#269984]/10 ring-1 ring-[#269984]/40'
                      : 'bg-transparent opacity-90'
                  }`}
                  style={{ gridTemplateColumns: `repeat(${game.boardSize}, minmax(0, 1fr))` }}
                >
                  {Array.from({ length: game.boardSize }).map((__, col) => {
                    const hasQueen = game.queens[row] === col;
                    const conflict = hasQueen && isQueenInConflict(game.queens, row, col);
                    const attacked = !hasQueen && isCellAttacked(game.queens, row, col);
                    const isDarkSquare = (row + col) % 2 === 1;

                    return (
                      <button
                        key={`cell-${row}-${col}`}
                        type="button"
                        disabled={!isMyRow || busy}
                        onClick={() => onAction({ type: 'toggle_queen', row, col })}
                        className={`aspect-square rounded-lg flex items-center justify-center transition-all relative ${
                          conflict
                            ? 'bg-rose-500 text-white animate-pulse shadow-md'
                            : hasQueen
                              ? 'text-white shadow-md scale-[1.03]'
                              : attacked
                                ? isDarkSquare
                                  ? 'bg-amber-200/50 dark:bg-amber-500/20'
                                  : 'bg-amber-100/60 dark:bg-amber-500/10'
                                : isDarkSquare
                                  ? 'bg-gray-200 dark:bg-white/15'
                                  : 'bg-gray-100 dark:bg-white/5'
                        } ${isMyRow ? 'hover:ring-2 hover:ring-[#269984] cursor-pointer' : 'cursor-not-allowed'}`}
                        style={
                          hasQueen && !conflict
                            ? { backgroundColor: owner?.color || '#269984' }
                            : undefined
                        }
                      >
                        {hasQueen && <Crown className="w-5 h-5 sm:w-6 sm:h-6" />}
                        {!hasQueen && attacked && (
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-500/60" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
