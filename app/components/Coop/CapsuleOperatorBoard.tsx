'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeftRight,
  Check,
  CheckCircle2,
  Clock,
  Crown,
  Radar,
  Scissors,
  ShieldAlert,
  Zap,
} from 'lucide-react';
import { useLocale } from '../../i18n/LocaleProvider';
import type { OperatorCapsuleView } from '../../../lib/coop/types';

function formatCountdown(sec: number): string {
  const clamped = Math.max(0, Math.floor(sec));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const WIRE_STYLES: Record<string, string> = {
  teal: 'from-teal-500 to-emerald-500',
  amber: 'from-amber-400 to-orange-500',
  rose: 'from-rose-500 to-pink-600',
  indigo: 'from-indigo-500 to-violet-600',
};

const BADGE_STYLES: Record<'blue' | 'red' | 'green', string> = {
  blue: 'bg-blue-600 text-white',
  red: 'bg-rose-600 text-white',
  green: 'bg-emerald-600 text-white',
};

const COL_LABELS = ['A', 'B', 'C', 'D'];

function isBlindQueenInConflict(queens: Array<number | null>, row: number, col: number): boolean {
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

export default function CapsuleOperatorBoard({
  game,
  busy,
  onAction,
}: {
  game: OperatorCapsuleView;
  busy: boolean;
  onAction: (payload: Record<string, unknown>) => Promise<void>;
}) {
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
  const badgeText =
    sorting.colorBadge === 'red'
      ? t('coop.capsule.badge_red')
      : sorting.colorBadge === 'green'
        ? t('coop.capsule.badge_green')
        : t('coop.capsule.badge_blue');

  const isLowTime = remainingSec < 45;

  return (
    <div className="space-y-6">
      {/* Top Capsule HUD: Role, Countdown, 3 Fuses */}
      <div className="rounded-2xl p-5 bg-[#0f172a] text-white border border-teal-500/30 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest px-2.5 py-1 rounded-full bg-teal-500/20 text-teal-300 border border-teal-400/30">
            <Zap className="w-3.5 h-3.5" />
            {t('coop.capsule.role_operator')}
          </span>
          <p className="text-sm text-slate-300 mt-1.5">{t('coop.capsule.operator_desc')}</p>
        </div>

        <div className="flex items-center gap-4 shrink-0">
          {/* Countdown */}
          <div
            className={`px-4 py-2 rounded-xl font-mono text-2xl font-bold flex items-center gap-2 border ${
              isLowTime
                ? 'bg-rose-500/20 border-rose-500 text-rose-300 animate-pulse'
                : 'bg-slate-900 border-teal-500/40 text-teal-300'
            }`}
          >
            <Clock className="w-5 h-5" />
            {formatCountdown(remainingSec)}
          </div>

          {/* 3 Fuses / Strikes */}
          <div className="flex flex-col items-center">
            <span className="text-[10px] uppercase tracking-wider text-slate-400 mb-1">
              {t('coop.strikes_label')}
            </span>
            <div className="flex items-center gap-1.5">
              {Array.from({ length: game.maxStrikes }).map((_, i) => {
                const blown = i < game.strikes;
                return (
                  <div
                    key={`fuse-${i}`}
                    className={`w-7 h-7 rounded-lg flex items-center justify-center border ${
                      blown
                        ? 'bg-rose-600/30 border-rose-500 text-rose-400'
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

      {/* Live event feedback */}
      {game.lastFeedback && (
        <div
          className={`rounded-xl px-4 py-2.5 text-sm font-bold border flex items-center gap-2 ${
            game.lastFeedback.type === 'error'
              ? 'bg-rose-50 dark:bg-rose-500/15 border-rose-300 dark:border-rose-500/40 text-rose-700 dark:text-rose-300'
              : game.lastFeedback.type === 'ok'
                ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-300 dark:border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                : 'bg-teal-50 dark:bg-teal-500/15 border-teal-300 dark:border-teal-500/40 text-teal-700 dark:text-teal-300'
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

      {/* Modules Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* MODULE 1: BLIND SORT */}
        <div
          className={`rounded-2xl p-6 border-2 transition-all ${
            sorting.solved
              ? 'bg-emerald-50/70 dark:bg-emerald-500/10 border-emerald-500'
              : 'bg-white dark:bg-[#141414] border-gray-200 dark:border-white/15'
          }`}
        >
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="font-bold text-base">{t('coop.capsule.mod_sorting')}</h3>
            <div className="flex items-center gap-2">
              <span
                className={`text-xs font-extrabold px-2.5 py-1 rounded-lg ${BADGE_STYLES[sorting.colorBadge]}`}
              >
                {t('coop.capsule.color_badge', { color: badgeText })}
              </span>
              <span
                className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                  sorting.solved
                    ? 'bg-emerald-500 text-white'
                    : 'bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300'
                }`}
              >
                {sorting.solved ? t('coop.capsule.module_stable') : t('coop.capsule.module_active')}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-center gap-2.5 sm:gap-3 py-5">
            {sorting.array.map((val, idx) => {
              const isPair =
                !sorting.solved &&
                sorting.currentPair !== null &&
                (sorting.currentPair[0] === idx || sorting.currentPair[1] === idx);
              return (
                <motion.div
                  key={`csort-${idx}-${val}`}
                  layout
                  className={`w-14 h-14 sm:w-16 sm:h-16 rounded-2xl font-montserrat font-bold text-xl flex items-center justify-center border-2 ${
                    sorting.solved
                      ? 'border-emerald-400 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : isPair
                        ? 'border-[#269984] bg-[#269984] text-white shadow-lg scale-105'
                        : 'border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-white/5'
                  }`}
                >
                  {val}
                </motion.div>
              );
            })}
          </div>

          {!sorting.solved && (
            <div className="flex items-center justify-center gap-3 mt-3">
              <button
                type="button"
                disabled={busy}
                onClick={() => onAction({ type: 'sorting_decide', choice: 'swap' })}
                className="flex-1 py-2.5 px-4 rounded-xl bg-[#269984] hover:bg-[#1f7d6b] disabled:opacity-50 text-white font-bold text-sm flex items-center justify-center gap-1.5"
              >
                <ArrowLeftRight className="w-4 h-4" />
                {t('coop.dance.swap_btn')}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => onAction({ type: 'sorting_decide', choice: 'keep' })}
                className="flex-1 py-2.5 px-4 rounded-xl bg-gray-900 dark:bg-white text-white dark:text-black hover:opacity-90 disabled:opacity-50 font-bold text-sm flex items-center justify-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                {t('coop.dance.keep_btn')}
              </button>
            </div>
          )}
        </div>

        {/* MODULE 2: BLIND BINARY SEARCH */}
        <div
          className={`rounded-2xl p-6 border-2 transition-all ${
            binarySearch.solved
              ? 'bg-emerald-50/70 dark:bg-emerald-500/10 border-emerald-500'
              : 'bg-white dark:bg-[#141414] border-gray-200 dark:border-white/15'
          }`}
        >
          <div className="flex items-center justify-between gap-2 mb-3">
            <h3 className="font-bold text-base flex items-center gap-2">
              <Radar className="w-4 h-4 text-[#269984]" />
              {t('coop.capsule.mod_binary')}
            </h3>
            <span
              className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                binarySearch.solved
                  ? 'bg-emerald-500 text-white'
                  : 'bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300'
              }`}
            >
              {binarySearch.solved
                ? t('coop.capsule.module_stable')
                : t('coop.capsule.scans_left', {
                    left: binarySearch.scansLeft,
                    max: binarySearch.maxScans,
                  })}
            </span>
          </div>

          <div className="grid grid-cols-4 sm:grid-cols-8 gap-2 mt-4">
            {Array.from({ length: binarySearch.cellCount }).map((_, idx) => {
              const revealedVal = binarySearch.revealed[String(idx)];
              const isOpened = revealedVal !== undefined;
              const isFound = binarySearch.foundIndex === idx;
              return (
                <button
                  key={`bcell-${idx}`}
                  type="button"
                  disabled={busy || binarySearch.solved || isOpened}
                  onClick={() => onAction({ type: 'binary_scan', cellIndex: idx })}
                  className={`h-14 rounded-xl border-2 flex flex-col items-center justify-center font-mono transition-all ${
                    isFound
                      ? 'border-emerald-500 bg-emerald-500 text-white font-bold shadow-md'
                      : isOpened
                        ? 'border-[#269984]/50 bg-[#269984]/10 text-[#269984] font-bold'
                        : 'border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-white/5 hover:border-[#269984] cursor-pointer'
                  }`}
                >
                  <span className="text-[10px] opacity-60">#{idx + 1}</span>
                  <span className="text-base font-bold">{isOpened ? revealedVal : '?'}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* MODULE 3: BIG-O WIRES */}
        <div
          className={`rounded-2xl p-6 border-2 transition-all ${
            bigOWires.solved
              ? 'bg-emerald-50/70 dark:bg-emerald-500/10 border-emerald-500'
              : 'bg-white dark:bg-[#141414] border-gray-200 dark:border-white/15'
          }`}
        >
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="font-bold text-base flex items-center gap-2">
              <Scissors className="w-4 h-4 text-[#269984]" />
              {t('coop.capsule.mod_bigo')}
            </h3>
            <span
              className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                bigOWires.solved
                  ? 'bg-emerald-500 text-white'
                  : 'bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300'
              }`}
            >
              {bigOWires.solved ? t('coop.capsule.module_stable') : t('coop.capsule.module_active')}
            </span>
          </div>

          <div className="space-y-3">
            {bigOWires.wires.map((wire) => (
              <div
                key={wire.id}
                className="flex items-center gap-3 p-2.5 rounded-xl bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10"
              >
                <div
                  className={`h-3 flex-1 rounded-full bg-gradient-to-r ${WIRE_STYLES[wire.color]} ${
                    wire.cut ? 'opacity-25 line-through' : 'shadow-sm'
                  }`}
                />
                <span className="font-bold text-sm min-w-[115px] text-center">{wire.label}</span>
                <button
                  type="button"
                  disabled={busy || bigOWires.solved || wire.cut}
                  onClick={() => onAction({ type: 'cut_wire', wireId: wire.id })}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    wire.cut
                      ? 'bg-gray-200 dark:bg-white/10 text-gray-400 cursor-default'
                      : 'bg-rose-600 hover:bg-rose-700 text-white cursor-pointer'
                  }`}
                >
                  {wire.cut ? t('coop.capsule.wire_cut') : t('coop.capsule.cut_wire_btn')}
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* MODULE 4: BLIND QUEENS (Medium / Hard) */}
        {blindQueens && (
          <div
            className={`rounded-2xl p-6 border-2 transition-all ${
              blindQueens.solved
                ? 'bg-emerald-50/70 dark:bg-emerald-500/10 border-emerald-500'
                : 'bg-white dark:bg-[#141414] border-gray-200 dark:border-white/15'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-4">
              <h3 className="font-bold text-base flex items-center gap-2">
                <Crown className="w-4 h-4 text-[#269984]" />
                {t('coop.capsule.mod_queens')}
              </h3>
              <span
                className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                  blindQueens.solved
                    ? 'bg-emerald-500 text-white'
                    : 'bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300'
                }`}
              >
                {blindQueens.solved
                  ? t('coop.capsule.module_stable')
                  : t('coop.capsule.module_active')}
              </span>
            </div>

            <div className="max-w-[260px] mx-auto">
              <div className="grid grid-cols-5 gap-1.5 mb-1 text-center text-xs font-mono text-gray-400">
                <span />
                {COL_LABELS.map((l) => (
                  <span key={l}>{l}</span>
                ))}
              </div>
              {Array.from({ length: 4 }).map((_, r) => (
                <div key={`qr-${r}`} className="grid grid-cols-5 gap-1.5 mb-1.5 items-center">
                  <span className="text-xs font-mono text-gray-400 text-center">{r + 1}</span>
                  {Array.from({ length: 4 }).map((__, c) => {
                    const hasQ = blindQueens.queens[r] === c;
                    const conflict = hasQ && isBlindQueenInConflict(blindQueens.queens, r, c);
                    return (
                      <button
                        key={`qc-${r}-${c}`}
                        type="button"
                        disabled={busy || blindQueens.solved}
                        onClick={() => onAction({ type: 'queens_toggle', row: r, col: c })}
                        className={`aspect-square rounded-lg flex items-center justify-center border transition-all ${
                          conflict
                            ? 'bg-rose-500 border-rose-500 text-white animate-pulse shadow-md'
                            : hasQ
                              ? 'bg-[#269984] border-[#269984] text-white shadow'
                              : (r + c) % 2 === 1
                                ? 'bg-gray-200 dark:bg-white/15 border-transparent hover:border-[#269984]'
                                : 'bg-gray-100 dark:bg-white/5 border-transparent hover:border-[#269984]'
                        }`}
                      >
                        {hasQ && <Crown className="w-5 h-5" />}
                      </button>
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
