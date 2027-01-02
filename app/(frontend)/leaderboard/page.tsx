'use client';

import { useState, useEffect } from 'react';
import axios from 'axios';
import Image from 'next/image';
import { Trophy, Medal, Award, User, Flame } from 'lucide-react';
import { useLocale } from '../../i18n/LocaleProvider';
import { getUserBadges, UserStats } from '../../../lib/badges';
import { useSession } from 'next-auth/react';
import { BaseUser } from '../../../lib/types/auth';
import LeaderboardSkeleton from '../../components/LeaderboardSkeleton';
import { useRouter } from 'next/navigation';

interface LeaderboardUser {
  id: string;
  firstName: string;
  lastName: string;
  imageUrl: string | null;
  stats: UserStats;
}

export default function LeaderboardPage() {
  const { t } = useLocale();
  const { data: session, status } = useSession();
  const router = useRouter();
  const [users, setUsers] = useState<LeaderboardUser[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/login?reason=login_required&callbackUrl=%2Fleaderboard');
    }
  }, [status, router]);

  useEffect(() => {
    if (status !== 'authenticated') return;
    const fetchLeaderboard = async () => {
      try {
        const response = await axios.get('/api/leaderboard');
        setUsers(response.data.users);
      } catch (error) {
        console.error('Failed to load leaderboard', error);
      } finally {
        setLoading(false);
      }
    };
    fetchLeaderboard();
  }, [status]);

  if (loading || status !== 'authenticated') {
    return <LeaderboardSkeleton />;
  }

  return (
    <div className="w-full min-h-screen bg-[#f8f9fa] dark:bg-[#0a0a0a] py-12 px-4 sm:px-8">
      <div className="max-w-5xl mx-auto">
        {/* Header section */}
        <div className="flex flex-col items-center text-center mb-12">
          <div className="w-20 h-20 bg-gradient-to-br from-amber-400 to-orange-500 rounded-3xl flex items-center justify-center mb-6 shadow-xl shadow-orange-500/20 transform rotate-3">
            <Trophy className="w-10 h-10 text-white" />
          </div>
          <h1 className="font-montserrat font-black text-4xl md:text-5xl text-gray-900 dark:text-white tracking-tight mb-4">
            {t('leaderboard.title')}
          </h1>
          <p className="font-montserrat text-lg text-gray-600 dark:text-gray-400 max-w-xl">
            {t('leaderboard.subtitle')}
          </p>
        </div>

        {/* Leaderboard Table/List */}
        <div className="bg-white dark:bg-[#111] rounded-[2.5rem] border border-gray-100 dark:border-neutral-800 shadow-2xl shadow-gray-200/50 dark:shadow-none overflow-hidden relative">
          <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-[#269984] to-transparent opacity-50"></div>

          {users.length === 0 ? (
            <div className="p-12 text-center text-gray-500 font-montserrat">
              {t('leaderboard.empty')}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full table-fixed sm:table-auto text-left font-montserrat">
                <thead className="bg-gray-50 dark:bg-neutral-900/50 text-gray-500 dark:text-gray-400 text-[10px] sm:text-xs uppercase tracking-wider sm:tracking-widest border-b border-gray-100 dark:border-neutral-800">
                  <tr>
                    <th className="px-2 sm:px-6 py-4 sm:py-5 font-bold text-center w-14 sm:w-24">
                      <span className="sm:hidden">#</span>
                      <span className="hidden sm:inline">{t('leaderboard.rank')}</span>
                    </th>
                    <th className="px-2 sm:px-6 py-4 sm:py-5 font-bold">{t('leaderboard.user')}</th>
                    <th className="hidden sm:table-cell px-6 py-5 font-bold">
                      {t('leaderboard.badges')}
                    </th>
                    <th className="px-2 sm:px-6 py-4 sm:py-5 font-bold text-right w-24 sm:w-auto">
                      <span className="sm:hidden">XP</span>
                      <span className="hidden sm:inline">{t('leaderboard.xp')}</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-neutral-800">
                  {users.map((user, index) => {
                    const rank = index + 1;
                    const isTop3 = rank <= 3;
                    const badges = getUserBadges(user.stats);
                    const isCurrentUser =
                      session?.user && (session.user as BaseUser).id === user.id;

                    return (
                      <tr
                        key={user.id}
                        className={`group transition-colors ${
                          isCurrentUser
                            ? 'bg-[#269984]/5 dark:bg-[#269984]/10 border-l-4 border-l-[#269984]'
                            : 'hover:bg-gray-50/50 dark:hover:bg-neutral-900/30'
                        }`}
                      >
                        {/* Rank */}
                        <td className="px-2 sm:px-6 py-3.5 sm:py-5 text-center">
                          <div
                            className={`inline-flex items-center justify-center w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl font-black text-sm sm:text-lg ${
                              rank === 1
                                ? 'bg-amber-100 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400 shadow-lg shadow-amber-500/20'
                                : rank === 2
                                  ? 'bg-gray-200 text-gray-600 dark:bg-gray-700 dark:text-gray-300 shadow-md'
                                  : rank === 3
                                    ? 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400 shadow-md'
                                    : 'text-gray-400 dark:text-gray-600'
                            }`}
                          >
                            {rank === 1 ? (
                              <Medal size={16} className="sm:w-5 sm:h-5" />
                            ) : rank === 2 ? (
                              <Medal size={16} className="sm:w-5 sm:h-5" />
                            ) : rank === 3 ? (
                              <Medal size={16} className="sm:w-5 sm:h-5" />
                            ) : (
                              rank
                            )}
                          </div>
                        </td>

                        {/* User */}
                        <td className="px-2 sm:px-6 py-3.5 sm:py-5">
                          <div className="flex items-center gap-2 sm:gap-4 min-w-0">
                            <div
                              className={`w-9 h-9 sm:w-12 sm:h-12 shrink-0 rounded-xl sm:rounded-2xl overflow-hidden flex items-center justify-center bg-gray-100 dark:bg-neutral-800 border-2 ${isTop3 ? 'border-[#269984] shadow-md shadow-[#269984]/20' : 'border-transparent'}`}
                            >
                              {user.imageUrl ? (
                                <Image
                                  src={user.imageUrl}
                                  alt={user.firstName}
                                  width={48}
                                  height={48}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <User className="w-4 h-4 sm:w-6 sm:h-6 text-gray-400" />
                              )}
                            </div>
                            <div className="flex flex-col min-w-0">
                              <span
                                className={`font-bold text-sm sm:text-base truncate ${isCurrentUser ? 'text-[#269984]' : 'text-gray-900 dark:text-white'}`}
                              >
                                {user.firstName} {user.lastName}
                              </span>
                              {(user.stats.longestStreak ?? 0) > 0 && (
                                <span className="text-[11px] sm:text-xs font-bold text-orange-500 flex items-center gap-1 mt-0.5 truncate">
                                  <Flame size={12} className="shrink-0" />{' '}
                                  {user.stats.longestStreak} {t('profile.public.streak')}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Badges */}
                        <td className="hidden sm:table-cell px-6 py-5">
                          <div className="flex flex-wrap gap-2">
                            {badges.map((badge) => (
                              <div
                                key={badge.id}
                                className={`flex items-center justify-center w-8 h-8 rounded-full border ${badge.color} cursor-help group/badge relative`}
                                title={t(badge.translationKey)}
                              >
                                <span className="text-sm">{badge.icon}</span>
                                {/* Tooltip */}
                                <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-1.5 bg-gray-900 text-white text-xs font-bold rounded-lg opacity-0 invisible group-hover/badge:opacity-100 group-hover/badge:visible transition-all whitespace-nowrap z-10 shadow-xl pointer-events-none">
                                  {t(badge.translationKey)}
                                  <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-gray-900"></div>
                                </div>
                              </div>
                            ))}
                            {badges.length === 0 && (
                              <span className="text-xs text-gray-400 italic">—</span>
                            )}
                          </div>
                        </td>

                        {/* XP */}
                        <td className="px-2 sm:px-6 py-3.5 sm:py-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1 sm:gap-2 bg-[#269984]/10 dark:bg-[#269984]/20 px-2 sm:px-4 py-1.5 sm:py-2 rounded-xl">
                            <Award className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#269984] shrink-0" />
                            <span className="font-black text-[#269984] text-sm sm:text-lg">
                              {user.stats.totalPoints || 0}
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
