'use client';

import { motion } from 'framer-motion';
import { ArrowLeftRight, Check, Flame, Hand } from 'lucide-react';
import { useLocale } from '../../i18n/LocaleProvider';
import type { CoopPlayer, DanceSortState } from '../../../lib/coop/types';

type ClientDanceSort = Omit<DanceSortState, 'steps'> & {
  totalSteps: number;
  currentPair: [number, number] | null;
};

export default function DanceSortBoard({
  game,
  players,
  myUserId,
  busy,
  onAction,
}: {
  game: ClientDanceSort;
  players: CoopPlayer[];
  myUserId: string;
  busy: boolean;
  onAction: (payload: Record<string, unknown>) => Promise<void>;
}) {
  const { t } = useLocale();
  const activePlayer = players[game.turnPlayerIndex % players.length];
  const isMyTurn = activePlayer?.userId === myUserId;
  const stepsLeftInTurn = Math.max(1, game.stepsPerTurn - game.stepsInTurn);
  const maxVal = Math.max(...game.array, 1);

  const algoName =
    game.algorithm === 'selection'
      ? t('coop.dance.algo_selection')
      : game.algorithm === 'insertion'
        ? t('coop.dance.algo_insertion')
        : t('coop.dance.algo_bubble');

  const isPingFresh = game.ping && Date.now() - game.ping.at < 6000;

  return (
    <div className="space-y-6">
      {/* Turn & stats header */}
      <div className="rounded-2xl p-5 border border-[#269984]/30 bg-gradient-to-r from-[#269984]/15 via-teal-500/10 to-emerald-500/10 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#269984] mb-1">
            <span>{algoName}</span>
            <span>•</span>
            <span>
              {t('coop.dance.progress', { done: game.stepIndex, total: game.totalSteps })}
            </span>
          </div>
          <p className="text-lg font-bold text-gray-900 dark:text-white">
            {isMyTurn
              ? t('coop.dance.your_turn', { left: stepsLeftInTurn })
              : t('coop.dance.other_turn', { name: activePlayer?.name || '' })}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-sm">
          <div className="px-3 py-1.5 rounded-xl bg-white/80 dark:bg-white/10 font-semibold flex items-center gap-1.5">
            <Flame className="w-4 h-4 text-amber-500" />
            {t('coop.streak_label')}:{' '}
            <span className="text-amber-600 dark:text-amber-400">{game.streak}</span>
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-white/80 dark:bg-white/10 font-semibold">
            {t('coop.mistakes_label')}: <span className="text-rose-500">{game.mistakes}</span>
          </div>
        </div>
      </div>

      {/* Feedback / Ping banner */}
      {isPingFresh && game.ping && (
        <div className="rounded-xl px-4 py-2.5 text-sm font-semibold bg-amber-50 dark:bg-amber-500/15 border border-amber-300 dark:border-amber-500/30 text-amber-800 dark:text-amber-200 flex items-center gap-2">
          <Hand className="w-4 h-4" />
          {t('coop.dance.ping_received', { name: game.ping.fromName })} (#{game.ping.index + 1})
        </div>
      )}

      {game.lastFeedback && (
        <div
          className={`rounded-xl px-4 py-2.5 text-sm font-medium border ${
            game.lastFeedback.type === 'error'
              ? 'bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300'
              : 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
          }`}
        >
          {t(game.lastFeedback.messageKey, { name: game.lastFeedback.actorName || '' })}
        </div>
      )}

      {/* Stage with animated bars */}
      <div className="rounded-2xl p-6 sm:p-8 bg-white dark:bg-[#141414] border border-gray-200 dark:border-white/10">
        <div className="flex items-end justify-center gap-3 sm:gap-5 h-56 sm:h-64 pt-6">
          {game.array.map((val, idx) => {
            const isHighlighted =
              game.currentPair !== null &&
              (game.currentPair[0] === idx || game.currentPair[1] === idx);
            const isPinged = isPingFresh && game.ping?.index === idx;
            const heightPct = Math.max(24, Math.round((val / maxVal) * 100));

            return (
              <motion.button
                key={`bar-${idx}-${val}`}
                layout
                type="button"
                disabled={busy}
                onClick={() => {
                  if (!isMyTurn) {
                    void onAction({ type: 'ping', index: idx });
                  }
                }}
                className={`relative flex flex-col items-center justify-end w-12 sm:w-16 h-full group ${
                  !isMyTurn ? 'cursor-pointer' : 'cursor-default'
                }`}
              >
                {isPinged && (
                  <span className="absolute -top-6 text-xs font-bold px-2 py-0.5 rounded-full bg-amber-400 text-black animate-bounce whitespace-nowrap">
                    👆 {game.ping?.fromName}
                  </span>
                )}
                <motion.div
                  layout
                  style={{ height: `${heightPct}%` }}
                  className={`w-full rounded-t-2xl flex items-start justify-center pt-3 font-montserrat font-bold text-lg sm:text-xl transition-colors ${
                    isHighlighted && isPinged
                      ? 'bg-[#269984] text-white shadow-lg shadow-[#269984]/30 ring-4 ring-amber-400'
                      : isPinged
                        ? 'bg-amber-400 text-black ring-4 ring-amber-300/60'
                        : isHighlighted
                          ? 'bg-[#269984] text-white shadow-lg shadow-[#269984]/30 ring-4 ring-[#269984]/30'
                          : 'bg-gray-200 dark:bg-white/15 text-gray-800 dark:text-gray-200 group-hover:bg-gray-300 dark:group-hover:bg-white/25'
                  }`}
                >
                  {val}
                </motion.div>
                <span className="text-xs text-gray-400 mt-1.5 font-mono">#{idx + 1}</span>
              </motion.button>
            );
          })}
        </div>

        {/* Controls */}
        <div className="mt-8 pt-6 border-t border-gray-100 dark:border-white/10">
          {isMyTurn ? (
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <button
                type="button"
                disabled={busy}
                onClick={() => onAction({ type: 'decide', choice: 'swap' })}
                className="w-full sm:w-48 py-3.5 px-6 rounded-2xl bg-[#269984] hover:bg-[#1f7d6b] disabled:opacity-50 text-white font-bold text-base flex items-center justify-center gap-2 shadow-md transition-all active:scale-95"
              >
                <ArrowLeftRight className="w-5 h-5" />
                {t('coop.dance.swap_btn')}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => onAction({ type: 'decide', choice: 'keep' })}
                className="w-full sm:w-48 py-3.5 px-6 rounded-2xl bg-gray-900 dark:bg-white text-white dark:text-black hover:opacity-90 disabled:opacity-50 font-bold text-base flex items-center justify-center gap-2 shadow-md transition-all active:scale-95"
              >
                <Check className="w-5 h-5" />
                {t('coop.dance.keep_btn')}
              </button>
            </div>
          ) : (
            <p className="text-center text-sm text-gray-500 dark:text-gray-400 flex items-center justify-center gap-2">
              <Hand className="w-4 h-4 text-amber-500" />
              {t('coop.dance.ping_hint')}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
