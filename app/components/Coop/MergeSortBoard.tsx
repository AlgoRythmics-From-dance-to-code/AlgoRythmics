'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, ArrowDown, Layers, Sparkles } from 'lucide-react';
import { useLocale } from '../../i18n/LocaleProvider';
import type { MergeSortState } from '../../../lib/coop/types';

export default function MergeSortBoard({
  game,
  myUserId,
  busy,
  onAction,
}: {
  game: MergeSortState;
  myUserId: string;
  busy: boolean;
  onAction: (payload: Record<string, unknown>) => Promise<void>;
}) {
  const { t } = useLocale();
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  const mySlice = game.slices.find((s) => s.playerId === myUserId);

  const handleCardClick = async (idx: number) => {
    if (busy || !mySlice || mySlice.sorted || game.phase !== 'divide') return;
    if (selectedIdx === null) {
      setSelectedIdx(idx);
      return;
    }
    if (selectedIdx === idx) {
      setSelectedIdx(null);
      return;
    }
    const a = selectedIdx;
    setSelectedIdx(null);
    await onAction({ type: 'swap_slice', indexA: a, indexB: idx });
  };

  return (
    <div className="space-y-6">
      {/* Phase banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#269984]/15 via-emerald-500/10 to-teal-500/15 border border-[#269984]/30 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-[#269984] font-bold text-sm uppercase tracking-wider mb-1">
            <Layers className="w-4 h-4" />
            {game.phase === 'divide' ? t('coop.merge.phase_divide') : t('coop.merge.phase_merge')}
          </div>
          <p className="text-sm text-gray-700 dark:text-gray-300">
            {game.phase === 'divide' ? t('coop.merge.divide_hint') : t('coop.merge.merge_hint')}
          </p>
        </div>
        <div className="flex items-center gap-4 text-sm shrink-0">
          <div className="px-3 py-1.5 rounded-xl bg-white/80 dark:bg-white/10 font-semibold">
            {t('coop.moves_label')}: <span className="text-[#269984]">{game.moves}</span>
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-white/80 dark:bg-white/10 font-semibold">
            {t('coop.mistakes_label')}: <span className="text-rose-500">{game.mistakes}</span>
          </div>
        </div>
      </div>

      {/* Live feedback toast bar */}
      {game.lastFeedback && (
        <div
          className={`rounded-xl px-4 py-2.5 text-sm font-medium border ${
            game.lastFeedback.type === 'error'
              ? 'bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300'
              : game.lastFeedback.type === 'ok'
                ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                : 'bg-teal-50 dark:bg-teal-500/10 border-teal-200 dark:border-teal-500/30 text-teal-700 dark:text-teal-300'
          }`}
        >
          {t(game.lastFeedback.messageKey, { name: game.lastFeedback.actorName || '' })}
        </div>
      )}

      {/* PHASE 1: DIVIDE (Sort your own slice + see teammates live) */}
      {game.phase === 'divide' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {game.slices.map((slice) => {
            const isMine = slice.playerId === myUserId;
            return (
              <div
                key={slice.playerId}
                className={`rounded-2xl p-6 border transition-all ${
                  isMine
                    ? 'bg-white dark:bg-[#141414] border-[#269984] shadow-lg shadow-[#269984]/10'
                    : 'bg-gray-50/80 dark:bg-[#121212] border-gray-200 dark:border-white/10'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="w-3.5 h-3.5 rounded-full"
                      style={{ backgroundColor: slice.color }}
                    />
                    <span className="font-bold text-gray-900 dark:text-white">
                      {slice.playerName}
                    </span>
                    {isMine && (
                      <span className="text-xs px-2 py-0.5 rounded-full bg-[#269984]/15 text-[#269984] font-semibold">
                        {t('coop.merge.your_slice')}
                      </span>
                    )}
                  </div>
                  <span
                    className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                      slice.sorted
                        ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                        : 'bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    {slice.sorted ? t('coop.merge.sorted_badge') : t('coop.merge.sorting_badge')}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3 py-4">
                  {slice.values.map((val, idx) => {
                    const isSelected = isMine && selectedIdx === idx;
                    return (
                      <motion.button
                        key={`${slice.playerId}-${idx}-${val}`}
                        layout
                        type="button"
                        disabled={!isMine || slice.sorted || busy}
                        onClick={() => handleCardClick(idx)}
                        className={`w-16 h-16 sm:w-20 sm:h-20 rounded-2xl font-montserrat font-bold text-xl sm:text-2xl flex items-center justify-center border-2 transition-all ${
                          isSelected
                            ? 'scale-110 border-[#269984] bg-[#269984] text-white shadow-lg'
                            : slice.sorted
                              ? 'border-emerald-400 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : isMine
                                ? 'border-gray-200 dark:border-white/15 bg-white dark:bg-[#1c1c1c] hover:border-[#269984] hover:-translate-y-0.5 cursor-pointer'
                                : 'border-gray-200 dark:border-white/10 bg-white/70 dark:bg-white/5 opacity-85 cursor-default'
                        }`}
                      >
                        {val}
                      </motion.button>
                    );
                  })}
                </div>

                {isMine && slice.sorted && (
                  <p className="text-center text-sm text-emerald-600 dark:text-emerald-400 font-medium flex items-center justify-center gap-1.5 mt-2">
                    <CheckCircle2 className="w-4 h-4" />
                    {t('coop.merge.waiting_others')}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* PHASE 2: COOPERATIVE MERGE */}
      {game.phase === 'merge' && (
        <div className="space-y-6">
          {/* Each player's sorted queue */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {game.slices.map((slice) => {
              const isMine = slice.playerId === myUserId;
              const remaining = slice.values.slice(slice.cursor);
              const headVal = remaining[0];
              return (
                <div
                  key={slice.playerId}
                  className={`rounded-2xl p-5 border ${
                    isMine
                      ? 'bg-white dark:bg-[#141414] border-[#269984] shadow-md'
                      : 'bg-gray-50/80 dark:bg-[#121212] border-gray-200 dark:border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: slice.color }}
                      />
                      <span className="font-bold text-sm">{slice.playerName}</span>
                    </div>
                    <span className="text-xs text-gray-500">
                      {slice.cursor} / {slice.values.length}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 mb-4 min-h-[56px]">
                    {remaining.length === 0 ? (
                      <span className="text-sm text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4" />
                        {t('coop.merge.slice_done')}
                      </span>
                    ) : (
                      remaining.map((v, idx) => (
                        <div
                          key={`${slice.playerId}-rem-${idx}`}
                          className={`w-12 h-12 rounded-xl font-bold text-lg flex items-center justify-center border-2 ${
                            idx === 0
                              ? 'border-[#269984] bg-[#269984]/15 text-[#269984] scale-105'
                              : 'border-gray-200 dark:border-white/10 bg-gray-100/70 dark:bg-white/5 text-gray-500'
                          }`}
                        >
                          {v}
                        </div>
                      ))
                    )}
                  </div>

                  {isMine && headVal !== undefined && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onAction({ type: 'push_merge' })}
                      className="w-full py-2.5 px-4 rounded-xl bg-[#269984] hover:bg-[#1f7d6b] disabled:opacity-50 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors"
                    >
                      <ArrowDown className="w-4 h-4" />
                      {t('coop.merge.push_head', { value: headVal })}
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Merged output track */}
          <div className="rounded-2xl p-6 bg-white dark:bg-[#141414] border border-gray-200 dark:border-white/10">
            <div className="flex items-center gap-2 font-bold text-sm text-gray-700 dark:text-gray-200 mb-4">
              <Sparkles className="w-4 h-4 text-[#269984]" />
              {t('coop.merge.merged_result')} ({game.merged.length} / {game.originalArray.length})
            </div>
            <div className="flex flex-wrap gap-2.5 min-h-[60px] items-center">
              {game.merged.map((item, i) => (
                <motion.div
                  key={`merged-${i}-${item.value}`}
                  initial={{ scale: 0.6, opacity: 0, y: -12 }}
                  animate={{ scale: 1, opacity: 1, y: 0 }}
                  className="w-13 h-13 sm:w-14 sm:h-14 rounded-xl font-bold text-lg text-white flex items-center justify-center shadow-sm"
                  style={{ backgroundColor: item.color }}
                >
                  {item.value}
                </motion.div>
              ))}
              {Array.from({
                length: Math.max(0, game.originalArray.length - game.merged.length),
              }).map((_, i) => (
                <div
                  key={`slot-${i}`}
                  className="w-13 h-13 sm:w-14 sm:h-14 rounded-xl border-2 border-dashed border-gray-200 dark:border-white/15"
                />
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
