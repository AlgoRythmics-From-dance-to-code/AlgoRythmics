'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  BookOpen,
  Copy,
  Link2,
  Play,
  RefreshCw,
  ShieldAlert,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import { toast } from 'sonner';
import { useLocale } from '../../i18n/LocaleProvider';
import {
  GAME_PLAYER_LIMITS,
  type CapsuleRole,
  type ClientCoopRoomResponse,
  type CoopDifficulty,
  type DanceSortAlgorithm,
} from '../../../lib/coop/types';
import MergeSortBoard from './MergeSortBoard';
import DanceSortBoard from './DanceSortBoard';
import NQueensBoard from './NQueensBoard';
import CapsuleOperatorBoard from './CapsuleOperatorBoard';
import CapsuleNavigatorManual from './CapsuleNavigatorManual';

const GAME_KEY_MAP = {
  capsule: 'capsule',
  'merge-sort': 'mergeSort',
  'dance-sort': 'danceSort',
  'n-queens': 'nQueens',
} as const;

export default function CoopRoomClient({ code }: { code: string }) {
  const router = useRouter();
  const { t } = useLocale();

  const [room, setRoom] = useState<ClientCoopRoomResponse | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [busy, setBusy] = useState(false);
  const versionRef = useRef(0);
  const autoJoinedRef = useRef(false);

  const fetchRoom = useCallback(
    async (force = false) => {
      try {
        const vParam = force ? '' : `?v=${versionRef.current}`;
        const res = await fetch(`/api/coop/rooms/${encodeURIComponent(code)}${vParam}`, {
          cache: 'no-store',
        });
        if (res.status === 404) {
          setNotFound(true);
          return;
        }
        if (!res.ok) return;
        const data = await res.json();
        if (data.unchanged) return;
        versionRef.current = data.version;
        setRoom(data as ClientCoopRoomResponse);
      } catch {
        // ignore transient network errors during poll
      }
    },
    [code],
  );

  // Initial load + auto-join when arriving via invite link
  useEffect(() => {
    void fetchRoom(true);
  }, [fetchRoom]);

  useEffect(() => {
    if (!room || autoJoinedRef.current) return;
    const isMember = room.players.some((p) => p.userId === room.myUserId);
    if (!isMember && room.status === 'lobby') {
      autoJoinedRef.current = true;
      void (async () => {
        const res = await fetch(`/api/coop/rooms/${encodeURIComponent(code)}/join`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'join' }),
        });
        if (res.ok) {
          const data = (await res.json()) as ClientCoopRoomResponse;
          versionRef.current = data.version;
          setRoom(data);
        }
      })();
    }
  }, [room, code]);

  // 1-second smart polling (only when tab is visible)
  useEffect(() => {
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        void fetchRoom(false);
      }
    }, 1000);
    const onFocus = () => void fetchRoom(false);
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [fetchRoom]);

  const sendJoinUpdate = async (body: Record<string, unknown>) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/coop/rooms/${encodeURIComponent(code)}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Error');
        return;
      }
      versionRef.current = data.version;
      setRoom(data);
    } finally {
      setBusy(false);
    }
  };

  const sendStart = async (body: Record<string, unknown> = {}) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/coop/rooms/${encodeURIComponent(code)}/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Error');
        return;
      }
      versionRef.current = data.version;
      setRoom(data);
    } finally {
      setBusy(false);
    }
  };

  const sendAction = async (payload: Record<string, unknown>) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/coop/rooms/${encodeURIComponent(code)}/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Error');
        return;
      }
      versionRef.current = data.version;
      setRoom(data);
    } finally {
      setBusy(false);
    }
  };

  const copyText = (text: string) => {
    void navigator.clipboard.writeText(text);
    toast.success(t('coop.copied'));
  };

  if (notFound) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-5">
        <h1 className="font-montserrat text-2xl font-bold">{t('coop.room_not_found')}</h1>
        <Link
          href="/coop"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#269984] text-white font-bold"
        >
          <ArrowLeft className="w-4 h-4" />
          {t('coop.back_to_hub')}
        </Link>
      </div>
    );
  }

  if (!room) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center text-gray-500">
        {t('common.loading')}
      </div>
    );
  }

  const isHost = room.hostUserId === room.myUserId;
  const me = room.players.find((p) => p.userId === room.myUserId);
  const limits = GAME_PLAYER_LIMITS[room.gameType];
  const canStart = room.players.length >= limits.min;
  const gameKey = GAME_KEY_MAP[room.gameType];

  const elapsedSec =
    room.startedAt && room.finishedAt
      ? Math.max(1, Math.round((room.finishedAt - room.startedAt) / 1000))
      : null;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Top Room Bar */}
      <div className="rounded-2xl p-4 bg-white dark:bg-[#141414] border border-gray-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/coop"
            className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-white/10 transition-colors"
            title={t('coop.back_to_hub')}
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <div className="text-xs text-gray-500 font-semibold">
              {t(`coop.games.${gameKey}.title`)}
            </div>
            <div className="flex items-center gap-2">
              <span className="font-mono font-extrabold text-lg tracking-wider text-[#269984]">
                {room.code}
              </span>
              <button
                type="button"
                onClick={() => copyText(room.code)}
                className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-white/10 text-gray-500"
                title={t('coop.copy_code')}
              >
                <Copy className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => copyText(window.location.href)}
                className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-white/10 text-gray-500"
                title={t('coop.copy_link')}
              >
                <Link2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Players pills + Leave */}
        <div className="flex flex-wrap items-center gap-2">
          {room.players.map((p) => (
            <span
              key={p.userId}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-gray-100 dark:bg-white/10"
            >
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: p.color }} />
              {p.name}
              {p.role && (
                <span className="opacity-70">({p.role === 'operator' ? '🔧' : '📖'})</span>
              )}
            </span>
          ))}
          <button
            type="button"
            onClick={async () => {
              await sendJoinUpdate({ action: 'leave' });
              router.push('/coop');
            }}
            className="px-3 py-1.5 rounded-xl text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10"
          >
            {t('coop.leave_room')}
          </button>
        </div>
      </div>

      {/* LOBBY VIEW */}
      {room.status === 'lobby' && (
        <div className="rounded-3xl p-6 sm:p-8 bg-white dark:bg-[#141414] border border-gray-200 dark:border-white/10 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h1 className="font-montserrat text-2xl font-extrabold">
                {t(`coop.games.${gameKey}.title`)}
              </h1>
              <p className="text-sm text-gray-600 dark:text-gray-300 mt-1">
                {t(`coop.games.${gameKey}.desc`)}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => copyText(window.location.href)}
                className="px-4 py-2 rounded-xl bg-[#269984]/15 text-[#269984] font-bold text-sm flex items-center gap-2 hover:bg-[#269984]/25"
              >
                <Link2 className="w-4 h-4" />
                {t('coop.copy_link')}
              </button>
            </div>
          </div>

          {/* Players grid */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-gray-700 dark:text-gray-200">
              <Users className="w-4 h-4 text-[#269984]" />
              {room.players.length} / {limits.max}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {room.players.map((p) => (
                <div
                  key={p.userId}
                  className="p-4 rounded-2xl border border-gray-200 dark:border-white/10 bg-gray-50/70 dark:bg-white/5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="w-10 h-10 rounded-full text-white font-bold flex items-center justify-center shrink-0"
                      style={{ backgroundColor: p.color }}
                    >
                      {(() => {
                        const parts = p.name.trim().split(/\s+/).filter(Boolean);
                        return parts.length >= 2
                          ? (parts[0][0] + parts[1][0]).toUpperCase()
                          : p.name.slice(0, 2).toUpperCase();
                      })()}
                    </div>
                    <div>
                      <div className="font-bold text-sm flex items-center gap-1.5">
                        {p.name}
                        {p.userId === room.myUserId && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#269984]/15 text-[#269984]">
                            {t('coop.you_badge')}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-gray-500">
                        {[
                          p.userId === room.hostUserId ? t('coop.host_badge') : null,
                          p.role
                            ? p.role === 'operator'
                              ? t('coop.capsule.role_operator')
                              : t('coop.capsule.role_navigator')
                            : null,
                        ]
                          .filter(Boolean)
                          .join(' • ')}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Capsule role selector */}
          {room.gameType === 'capsule' && me && (
            <div className="p-5 rounded-2xl bg-indigo-50/70 dark:bg-indigo-500/10 border border-indigo-200 dark:border-indigo-500/30 space-y-3">
              <div className="text-sm font-bold">{t('coop.capsule.choose_role')}</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(['operator', 'navigator'] as CapsuleRole[]).map((role) => {
                  const active = me.role === role;
                  return (
                    <button
                      key={role}
                      type="button"
                      disabled={busy}
                      onClick={() => sendJoinUpdate({ action: 'set_role', role })}
                      className={`p-4 rounded-xl border-2 text-left transition-all ${
                        active
                          ? 'border-[#269984] bg-white dark:bg-[#141414] shadow-md'
                          : 'border-transparent bg-white/60 dark:bg-white/5 hover:border-[#269984]/40'
                      }`}
                    >
                      <div className="font-bold text-sm flex items-center gap-2">
                        {role === 'operator' ? (
                          <Zap className="w-4 h-4 text-[#269984]" />
                        ) : (
                          <BookOpen className="w-4 h-4 text-indigo-500" />
                        )}
                        {role === 'operator'
                          ? t('coop.capsule.role_operator')
                          : t('coop.capsule.role_navigator')}
                      </div>
                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                        {role === 'operator'
                          ? t('coop.capsule.operator_desc')
                          : t('coop.capsule.navigator_desc')}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Host options */}
          {isHost && (
            <div className="flex flex-wrap items-center gap-5 pt-2">
              <div className="inline-flex rounded-xl bg-gray-100 dark:bg-white/10 p-1 gap-1">
                {(['easy', 'medium', 'hard'] as CoopDifficulty[]).map((d) => (
                  <button
                    key={d}
                    type="button"
                    disabled={busy}
                    onClick={() => sendJoinUpdate({ action: 'update_options', difficulty: d })}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                      room.difficulty === d
                        ? 'bg-[#269984] text-white'
                        : 'text-gray-600 dark:text-gray-300'
                    }`}
                  >
                    {t(`coop.diff_${d}`)}
                  </button>
                ))}
              </div>

              {room.gameType === 'dance-sort' && (
                <div className="inline-flex rounded-xl bg-gray-100 dark:bg-white/10 p-1 gap-1">
                  {(['bubble', 'selection', 'insertion'] as DanceSortAlgorithm[]).map((alg) => (
                    <button
                      key={alg}
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        sendJoinUpdate({ action: 'update_options', danceAlgorithm: alg })
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                        (room.options.danceAlgorithm || 'bubble') === alg
                          ? 'bg-[#269984] text-white'
                          : 'text-gray-600 dark:text-gray-300'
                      }`}
                    >
                      {t(`coop.dance.algo_${alg}`)}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Start button or waiting banner */}
          <div className="pt-4 border-t border-gray-100 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            {!canStart ? (
              <p className="text-sm font-medium text-amber-600 dark:text-amber-400">
                {t('coop.need_more_players', { min: limits.min })}
              </p>
            ) : !isHost ? (
              <p className="text-sm font-medium text-emerald-600 dark:text-emerald-400">
                {t('coop.waiting_host')}
              </p>
            ) : (
              <div />
            )}

            {isHost && (
              <button
                type="button"
                disabled={!canStart || busy}
                onClick={() => sendStart()}
                className="px-7 py-3 rounded-2xl bg-[#269984] hover:bg-[#1f7d6b] disabled:opacity-40 text-white font-bold flex items-center justify-center gap-2 shadow-lg"
              >
                <Play className="w-5 h-5" />
                {t('coop.start_game')}
              </button>
            )}
          </div>
        </div>
      )}

      {/* VICTORY / DEFEAT BANNER */}
      {(room.status === 'won' || room.status === 'lost') && (
        <div
          className={`rounded-3xl p-8 text-center space-y-5 border-2 ${
            room.status === 'won'
              ? 'bg-gradient-to-br from-emerald-500/15 via-teal-500/10 to-amber-500/10 border-emerald-500'
              : 'bg-gradient-to-br from-rose-500/15 via-orange-500/10 to-slate-500/10 border-rose-500'
          }`}
        >
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-white dark:bg-[#141414] shadow-lg mx-auto">
            {room.status === 'won' ? (
              <Trophy className="w-9 h-9 text-amber-500" />
            ) : (
              <ShieldAlert className="w-9 h-9 text-rose-500" />
            )}
          </div>
          <div>
            <h2 className="font-montserrat text-3xl font-extrabold">
              {room.status === 'won' ? t('coop.victory_title') : t('coop.defeat_title')}
            </h2>
            <p className="text-gray-600 dark:text-gray-300 mt-1">
              {room.status === 'won' ? t('coop.victory_subtitle') : t('coop.defeat_subtitle')}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {elapsedSec !== null && (
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/80 dark:bg-white/10 text-sm font-bold">
                {t('coop.time_label')}: {Math.floor(elapsedSec / 60)}m {elapsedSec % 60}s
              </div>
            )}
            {room.game && 'moves' in room.game && (
              <div className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-white/80 dark:bg-white/10 text-sm font-bold">
                {t('coop.moves_label')}: {room.game.moves}
              </div>
            )}
            {room.game && 'mistakes' in room.game && (
              <div className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-white/80 dark:bg-white/10 text-sm font-bold">
                {t('coop.mistakes_label')}: {room.game.mistakes}
              </div>
            )}
            {room.game?.kind === 'dance-sort' && (
              <div className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-white/80 dark:bg-white/10 text-sm font-bold">
                {t('coop.streak_label')}: {room.game.bestStreak}
              </div>
            )}
            {room.game?.kind === 'n-queens' && (
              <div className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-white/80 dark:bg-white/10 text-sm font-bold">
                {t('coop.backtracks_label')}: {room.game.backtracks}
              </div>
            )}
            {room.game?.kind === 'capsule' && (
              <div className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-white/80 dark:bg-white/10 text-sm font-bold">
                {t('coop.strikes_label')}: {Math.max(0, room.game.maxStrikes - room.game.strikes)} /{' '}
                {room.game.maxStrikes}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {room.gameType === 'capsule' && (
              <button
                type="button"
                disabled={busy}
                onClick={() => sendStart({ swapRoles: true })}
                className="px-6 py-3 rounded-2xl bg-[#269984] hover:bg-[#1f7d6b] text-white font-bold flex items-center gap-2 shadow-md"
              >
                <RefreshCw className="w-4 h-4" />
                {t('coop.swap_and_replay')}
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => sendStart()}
              className="px-6 py-3 rounded-2xl bg-gray-900 dark:bg-white text-white dark:text-black font-bold flex items-center gap-2"
            >
              <Play className="w-4 h-4" />
              {t('coop.play_again')}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => sendStart({ backToLobby: true })}
              className="px-5 py-3 rounded-2xl border border-gray-300 dark:border-white/20 font-bold text-sm"
            >
              {t('coop.back_to_lobby')}
            </button>
          </div>
        </div>
      )}

      {/* ACTIVE GAME BOARD */}
      {room.status === 'playing' && room.game && (
        <>
          {room.game.kind === 'merge-sort' && (
            <MergeSortBoard
              game={room.game}
              myUserId={room.myUserId}
              busy={busy}
              onAction={sendAction}
            />
          )}
          {room.game.kind === 'dance-sort' && (
            <DanceSortBoard
              game={room.game}
              players={room.players}
              myUserId={room.myUserId}
              busy={busy}
              onAction={sendAction}
            />
          )}
          {room.game.kind === 'n-queens' && (
            <NQueensBoard
              game={room.game}
              players={room.players}
              myUserId={room.myUserId}
              busy={busy}
              onAction={sendAction}
            />
          )}
          {room.game.kind === 'capsule' && room.game.role === 'operator' && (
            <CapsuleOperatorBoard game={room.game} busy={busy} onAction={sendAction} />
          )}
          {room.game.kind === 'capsule' && room.game.role === 'navigator' && (
            <CapsuleNavigatorManual game={room.game} />
          )}
        </>
      )}
    </div>
  );
}
