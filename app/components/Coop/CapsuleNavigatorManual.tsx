'use client';

import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Clock,
  Crown,
  Radar,
  Scissors,
  ShieldAlert,
  Zap,
} from 'lucide-react';
import { useLocale } from '../../i18n/LocaleProvider';
import type { NavigatorCapsuleView } from '../../../lib/coop/types';

function formatCountdown(sec: number): string {
  const clamped = Math.max(0, Math.floor(sec));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const COL_LABELS = ['A', 'B', 'C', 'D'];

const BIG_O_REFERENCE = [
  { name: 'Binary Search', complexity: 'O(log n)' },
  { name: 'Linear Search', complexity: 'O(n)' },
  { name: 'Merge Sort', complexity: 'O(n log n)' },
  { name: 'Bubble Sort', complexity: 'O(n²)' },
  { name: 'N-Queens', complexity: 'O(n!)' },
];

export default function CapsuleNavigatorManual({ game }: { game: NavigatorCapsuleView }) {
  const { t } = useLocale();
  const [remainingSec, setRemainingSec] = useState<number>(() =>
    Math.max(0, game.timeLimitSec - (Date.now() - game.startedAt) / 1000),
  );

  useEffect(() => {
    const id = setInterval(() => {
      setRemainingSec(Math.max(0, game.timeLimitSec - (Date.now() - game.startedAt) / 1000));
    }, 500);
    return () => clearInterval(id);
  }, [game.startedAt, game.timeLimitSec]);

  const { sorting, binarySearch, bigOWires, blindQueens } = game.modules;
  const isLowTime = remainingSec < 45;

  const bigORuleText =
    bigOWires.ruleKey === 'cut_fastest'
      ? t('coop.capsule.rule_cut_fastest')
      : bigOWires.ruleKey === 'cut_slowest'
        ? t('coop.capsule.rule_cut_slowest')
        : t('coop.capsule.rule_cut_exact', { complexity: bigOWires.targetComplexity });

  return (
    <div className="space-y-6">
      {/* Top Manual HUD */}
      <div className="rounded-2xl p-5 bg-[#1e1b4b] text-white border border-indigo-400/30 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest px-2.5 py-1 rounded-full bg-indigo-500/30 text-indigo-200 border border-indigo-400/30">
            <BookOpen className="w-3.5 h-3.5" />
            {t('coop.capsule.role_navigator')}
          </span>
          <p className="text-sm text-indigo-100/80 mt-1.5">{t('coop.capsule.navigator_desc')}</p>
        </div>

        <div className="flex items-center gap-4 shrink-0">
          <div
            className={`px-4 py-2 rounded-xl font-mono text-2xl font-bold flex items-center gap-2 border ${
              isLowTime
                ? 'bg-rose-500/20 border-rose-500 text-rose-300 animate-pulse'
                : 'bg-indigo-950 border-indigo-400/40 text-indigo-200'
            }`}
          >
            <Clock className="w-5 h-5" />
            {formatCountdown(remainingSec)}
          </div>

          <div className="flex flex-col items-center">
            <span className="text-[10px] uppercase tracking-wider text-indigo-300 mb-1">
              {t('coop.strikes_label')}
            </span>
            <div className="flex items-center gap-1.5">
              {Array.from({ length: game.maxStrikes }).map((_, i) => {
                const blown = i < game.strikes;
                return (
                  <div
                    key={`nfuse-${i}`}
                    className={`w-7 h-7 rounded-lg flex items-center justify-center border ${
                      blown
                        ? 'bg-rose-600/30 border-rose-500 text-rose-300'
                        : 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                    }`}
                  >
                    {blown ? <ShieldAlert className="w-4 h-4" /> : <Zap className="w-3.5 h-3.5" />}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Live event feedback from Operator actions */}
      {game.lastFeedback && (
        <div
          className={`rounded-xl px-4 py-2.5 text-sm font-bold border flex items-center gap-2 ${
            game.lastFeedback.type === 'error'
              ? 'bg-rose-50 dark:bg-rose-500/15 border-rose-300 dark:border-rose-500/40 text-rose-700 dark:text-rose-300'
              : game.lastFeedback.type === 'ok'
                ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-300 dark:border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                : 'bg-indigo-50 dark:bg-indigo-500/15 border-indigo-300 dark:border-indigo-500/40 text-indigo-700 dark:text-indigo-200'
          }`}
        >
          {game.lastFeedback.type === 'error' ? (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          )}
          {t(game.lastFeedback.messageKey, { name: game.lastFeedback.actorName || '' })}
        </div>
      )}

      {/* Secret Manual Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* MANUAL 1: SORTING RULES */}
        <div
          className={`rounded-2xl p-6 border-2 ${
            sorting.solved
              ? 'bg-emerald-50/70 dark:bg-emerald-500/10 border-emerald-500'
              : 'bg-white dark:bg-[#141414] border-indigo-200 dark:border-indigo-500/30'
          }`}
        >
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-bold text-base">{t('coop.capsule.mod_sorting')}</h3>
            {sorting.solved && (
              <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-500 text-white flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {t('coop.capsule.module_stable')}
              </span>
            )}
          </div>
          <p className="text-sm text-gray-600 dark:text-gray-300 mb-4">
            {t('coop.capsule.manual_sort_intro')}
          </p>
          <ul className="space-y-2.5 text-sm">
            <li className="p-3 rounded-xl bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/30 text-blue-900 dark:text-blue-200 font-medium">
              {t('coop.capsule.manual_sort_blue')}
            </li>
            <li className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-rose-900 dark:text-rose-200 font-medium">
              {t('coop.capsule.manual_sort_red')}
            </li>
            <li className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 text-emerald-900 dark:text-emerald-200 font-medium">
              {t('coop.capsule.manual_sort_green')}
            </li>
          </ul>
        </div>

        {/* MANUAL 2: BINARY SEARCH TARGET */}
        <div
          className={`rounded-2xl p-6 border-2 ${
            binarySearch.solved
              ? 'bg-emerald-50/70 dark:bg-emerald-500/10 border-emerald-500'
              : 'bg-white dark:bg-[#141414] border-indigo-200 dark:border-indigo-500/30'
          }`}
        >
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-bold text-base flex items-center gap-2">
              <Radar className="w-4 h-4 text-indigo-500" />
              {t('coop.capsule.mod_binary')}
            </h3>
            {binarySearch.solved && (
              <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-500 text-white">
                {t('coop.capsule.module_stable')}
              </span>
            )}
          </div>
          <p className="text-sm text-gray-600 dark:text-gray-300 mb-4">
            {t('coop.capsule.manual_binary_intro')}
          </p>
          <div className="rounded-2xl p-6 bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-200 dark:border-indigo-500/30 text-center">
            <span className="text-xs uppercase tracking-widest font-bold text-indigo-600 dark:text-indigo-300">
              {t('coop.capsule.target_number')}
            </span>
            <div className="text-5xl font-montserrat font-extrabold text-indigo-700 dark:text-indigo-200 mt-1">
              {binarySearch.target}
            </div>
            <p className="text-xs text-indigo-600/80 dark:text-indigo-300/80 mt-2 font-semibold">
              {t('coop.capsule.scans_left', {
                left: binarySearch.scansLeft,
                max: binarySearch.maxScans,
              })}
            </p>
          </div>
        </div>

        {/* MANUAL 3: BIG-O WIRE RULE */}
        <div
          className={`rounded-2xl p-6 border-2 ${
            bigOWires.solved
              ? 'bg-emerald-50/70 dark:bg-emerald-500/10 border-emerald-500'
              : 'bg-white dark:bg-[#141414] border-indigo-200 dark:border-indigo-500/30'
          }`}
        >
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-bold text-base flex items-center gap-2">
              <Scissors className="w-4 h-4 text-indigo-500" />
              {t('coop.capsule.mod_bigo')}
            </h3>
            {bigOWires.solved && (
              <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-500 text-white">
                {t('coop.capsule.module_stable')}
              </span>
            )}
          </div>
          <p className="text-sm text-gray-600 dark:text-gray-300 mb-3">
            {t('coop.capsule.manual_bigo_intro')}
          </p>
          <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-500/15 border border-amber-300 dark:border-amber-500/30 text-amber-900 dark:text-amber-200 font-bold text-base mb-4">
            {bigORuleText}
          </div>
          <p className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
            {t('coop.capsule.bigo_ref_title')}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
            {BIG_O_REFERENCE.map((item) => (
              <div
                key={item.name}
                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-gray-50 dark:bg-white/5"
              >
                <span className="font-medium">{item.name}</span>
                <span className="font-mono font-bold text-[#269984] whitespace-nowrap">
                  {item.complexity}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* MANUAL 4: BLIND QUEENS BLOCKED CELLS */}
        {blindQueens && (
          <div
            className={`rounded-2xl p-6 border-2 ${
              blindQueens.solved
                ? 'bg-emerald-50/70 dark:bg-emerald-500/10 border-emerald-500'
                : 'bg-white dark:bg-[#141414] border-indigo-200 dark:border-indigo-500/30'
            }`}
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-base flex items-center gap-2">
                <Crown className="w-4 h-4 text-indigo-500" />
                {t('coop.capsule.mod_queens')}
              </h3>
              {blindQueens.solved && (
                <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-500 text-white">
                  {t('coop.capsule.module_stable')}
                </span>
              )}
            </div>
            <p className="text-sm text-gray-600 dark:text-gray-300 mb-4">
              {t('coop.capsule.manual_queens_intro')}
            </p>
            <p className="text-xs font-bold uppercase tracking-wider text-rose-500 mb-2">
              {t('coop.capsule.blocked_cells_label')}
            </p>
            <div className="flex flex-wrap gap-2 mb-4">
              {blindQueens.blockedCells.map(([r, c], idx) => (
                <span
                  key={`blk-${idx}`}
                  className="px-3.5 py-1.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-600 dark:text-rose-300 font-mono font-extrabold text-lg"
                >
                  {COL_LABELS[c]}
                  {r + 1}
                </span>
              ))}
            </div>
            {/* Mini visual map for Navigator */}
            <div className="max-w-[180px] mx-auto">
              {Array.from({ length: 4 }).map((_, r) => (
                <div key={`nr-${r}`} className="grid grid-cols-5 gap-1 mb-1 items-center">
                  <span className="text-[10px] font-mono text-gray-400 text-center">{r + 1}</span>
                  {Array.from({ length: 4 }).map((__, c) => {
                    const isBlocked = blindQueens.blockedCells.some(
                      ([br, bc]) => br === r && bc === c,
                    );
                    return (
                      <div
                        key={`nc-${r}-${c}`}
                        className={`aspect-square rounded flex items-center justify-center text-xs font-bold ${
                          isBlocked
                            ? 'bg-rose-500 text-white'
                            : 'bg-gray-100 dark:bg-white/10 text-gray-400'
                        }`}
                      >
                        {isBlocked ? '✕' : `${COL_LABELS[c]}${r + 1}`}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
