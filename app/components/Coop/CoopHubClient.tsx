'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Crown,
  Layers,
  Music2,
  Plus,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { useLocale } from '../../i18n/LocaleProvider';
import {
  GAME_PLAYER_LIMITS,
  type CoopDifficulty,
  type CoopGameType,
  type DanceSortAlgorithm,
} from '../../../lib/coop/types';

const GAMES: Array<{
  id: CoopGameType;
  key: 'capsule' | 'mergeSort' | 'danceSort' | 'nQueens';
  icon: typeof ShieldAlert;
  accent: string;
}> = [
  {
    id: 'capsule',
    key: 'capsule',
    icon: ShieldAlert,
    accent: 'from-teal-500 to-indigo-600',
  },
  {
    id: 'merge-sort',
    key: 'mergeSort',
    icon: Layers,
    accent: 'from-emerald-500 to-teal-600',
  },
  {
    id: 'dance-sort',
    key: 'danceSort',
    icon: Music2,
    accent: 'from-amber-500 to-orange-600',
  },
  {
    id: 'n-queens',
    key: 'nQueens',
    icon: Crown,
    accent: 'from-indigo-500 to-purple-600',
  },
];

export default function CoopHubClient() {
  const router = useRouter();
  const { t } = useLocale();

  const [selectedGame, setSelectedGame] = useState<CoopGameType>('capsule');
  const [difficulty, setDifficulty] = useState<CoopDifficulty>('easy');
  const [danceAlgorithm, setDanceAlgorithm] = useState<DanceSortAlgorithm>('bubble');
  const [joinCode, setJoinCode] = useState('');
  const [creating, setCreating] = useState(false);
  const [joining, setJoining] = useState(false);

  const handleCreate = async () => {
    if (creating) return;
    setCreating(true);
    try {
      const res = await fetch('/api/coop/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ gameType: selectedGame, difficulty, danceAlgorithm }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Error');
        return;
      }
      router.push(`/coop/${data.code}`);
    } catch {
      toast.error('Network error');
    } finally {
      setCreating(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = joinCode.trim().toUpperCase();
    if (!cleaned || joining) return;
    setJoining(true);
    try {
      const res = await fetch(`/api/coop/rooms/${encodeURIComponent(cleaned)}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'join' }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 404) toast.error(t('coop.room_not_found'));
        else if (data.error === 'Room is full') toast.error(t('coop.room_full'));
        else if (data.error === 'Game already in progress') toast.error(t('coop.game_in_progress'));
        else toast.error(data.error || 'Error');
        return;
      }
      router.push(`/coop/${data.code}`);
    } catch {
      toast.error('Network error');
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      {/* Hero + Quick Join */}
      <div className="rounded-3xl p-7 sm:p-10 bg-gradient-to-br from-[#269984]/15 via-emerald-500/10 to-indigo-500/10 border border-[#269984]/25 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#269984]/15 text-[#269984] text-xs font-bold uppercase tracking-wider mb-3">
            <Users className="w-3.5 h-3.5" />
            Co-op Multiplayer
          </div>
          <h1 className="font-montserrat text-3xl sm:text-4xl font-extrabold text-gray-900 dark:text-white">
            {t('coop.title')}
          </h1>
          <p className="text-gray-600 dark:text-gray-300 mt-3 text-base leading-relaxed">
            {t('coop.subtitle')}
          </p>
        </div>

        {/* Join by code card */}
        <form
          onSubmit={handleJoin}
          className="w-full lg:w-80 shrink-0 rounded-2xl p-5 bg-white dark:bg-[#141414] border border-gray-200 dark:border-white/10 shadow-sm space-y-3"
        >
          <label className="block text-sm font-bold text-gray-800 dark:text-gray-200">
            {t('coop.join_room')}
          </label>
          <input
            type="text"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            placeholder={t('coop.room_code_placeholder')}
            maxLength={12}
            className="w-full px-4 py-2.5 rounded-xl border border-gray-300 dark:border-white/15 bg-gray-50 dark:bg-white/5 font-mono font-bold tracking-wider uppercase focus:outline-none focus:ring-2 focus:ring-[#269984]"
          />
          <button
            type="submit"
            disabled={!joinCode.trim() || joining}
            className="w-full py-2.5 px-4 rounded-xl bg-gray-900 dark:bg-white text-white dark:text-black font-bold text-sm flex items-center justify-center gap-2 hover:opacity-90 disabled:opacity-50 transition-opacity"
          >
            {joining ? t('coop.joining') : t('coop.join_button')}
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>

      {/* 4 Cooperative Game Cards */}
      <div className="space-y-4">
        <h2 className="font-montserrat text-xl font-bold text-gray-900 dark:text-white">
          {t('coop.select_game')}
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {GAMES.map((g) => {
            const Icon = g.icon;
            const isSelected = selectedGame === g.id;
            const limits = GAME_PLAYER_LIMITS[g.id];
            const playerText =
              limits.min === limits.max
                ? t('coop.players_exact', { min: limits.min })
                : t('coop.players_count', { min: limits.min, max: limits.max });

            return (
              <button
                key={g.id}
                type="button"
                onClick={() => setSelectedGame(g.id)}
                className={`text-left rounded-2xl p-6 border-2 transition-all flex flex-col justify-between gap-4 ${
                  isSelected
                    ? 'border-[#269984] bg-[#269984]/5 dark:bg-[#269984]/10 shadow-lg shadow-[#269984]/10'
                    : 'border-gray-200 dark:border-white/10 bg-white dark:bg-[#141414] hover:border-[#269984]/50'
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div
                    className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${g.accent} text-white flex items-center justify-center shrink-0 shadow-md`}
                  >
                    <Icon className="w-6 h-6" />
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-gray-100 dark:bg-white/10 text-gray-700 dark:text-gray-200">
                      {t(`coop.games.${g.key}.badge`)}
                    </span>
                    <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[#269984]/15 text-[#269984]">
                      {playerText}
                    </span>
                  </div>
                </div>

                <div>
                  <h3 className="font-montserrat text-lg font-bold text-gray-900 dark:text-white">
                    {t(`coop.games.${g.key}.title`)}
                  </h3>
                  <p className="text-sm text-gray-600 dark:text-gray-300 mt-1.5 leading-relaxed">
                    {t(`coop.games.${g.key}.desc`)}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Options + Create Room Bar */}
      <div className="rounded-2xl p-6 bg-white dark:bg-[#141414] border border-gray-200 dark:border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex flex-wrap items-center gap-6">
          {/* Difficulty */}
          <div>
            <span className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
              {t('coop.difficulty')}
            </span>
            <div className="inline-flex rounded-xl bg-gray-100 dark:bg-white/10 p-1 gap-1">
              {(['easy', 'medium', 'hard'] as CoopDifficulty[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDifficulty(d)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    difficulty === d
                      ? 'bg-[#269984] text-white shadow'
                      : 'text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white'
                  }`}
                >
                  {t(`coop.diff_${d}`)}
                </button>
              ))}
            </div>
          </div>

          {/* Dance Sort algorithm picker */}
          {selectedGame === 'dance-sort' && (
            <div>
              <span className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
                {t('coop.dance.algorithm_label')}
              </span>
              <div className="inline-flex rounded-xl bg-gray-100 dark:bg-white/10 p-1 gap-1">
                {(['bubble', 'selection', 'insertion'] as DanceSortAlgorithm[]).map((alg) => (
                  <button
                    key={alg}
                    type="button"
                    onClick={() => setDanceAlgorithm(alg)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      danceAlgorithm === alg
                        ? 'bg-[#269984] text-white shadow'
                        : 'text-gray-600 dark:text-gray-300'
                    }`}
                  >
                    {t(`coop.dance.algo_${alg}`)}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          disabled={creating}
          onClick={handleCreate}
          className="px-7 py-3.5 rounded-2xl bg-[#269984] hover:bg-[#1f7d6b] disabled:opacity-50 text-white font-bold text-base flex items-center justify-center gap-2 shadow-lg shadow-[#269984]/25 transition-all active:scale-95 shrink-0"
        >
          <Plus className="w-5 h-5" />
          {creating ? t('coop.creating') : t('coop.create_room')}
        </button>
      </div>
    </div>
  );
}
