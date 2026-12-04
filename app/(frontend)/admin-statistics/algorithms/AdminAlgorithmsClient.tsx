'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import {
  BarChart3,
  Users,
  Clock,
  CheckCircle2,
  Brain,
  Download,
  RefreshCw,
  Search,
  AlertTriangle,
  Shield,
  FileSpreadsheet,
  FileCode,
  Zap,
  BookOpen,
  AlertCircle,
  Video,
} from 'lucide-react';
import { ROUTES, ROLES, ALGORITHMS } from '../../../../lib/constants';
import { useLocale } from '../../../i18n/LocaleProvider';

interface AlgorithmHesitationItem {
  algorithmId: string;
  averageHesitationMs: number;
  averageHesitationSeconds: number;
  totalMistakes: number;
  errorRate: number;
  completedCount: number;
  hintsUsed: number;
}

interface StepBottleneckItem {
  algorithmId: string;
  stepOrBlank: string;
  mistakeCount: number;
  tab: string;
  avgHesitationSeconds: number;
}

interface AlgorithmStatisticsData {
  timestamp: string;
  timeRange: string;
  algorithm: string;
  kpis: {
    activeLearnersCount: number;
    algorithmLearnersCount?: number;
    totalRecordedHours: number;
    formattedTotalTime?: string;
    totalAlgorithmsCompleted: number;
    totalCoursesCompleted: number;
    totalCompletedCombined?: number;
    avgHesitationSeconds: number;
    avgErrorRatePercent?: number;
    totalMistakesRecorded?: number;
  };
  algorithmHesitationList: AlgorithmHesitationItem[];
  topBottlenecks: StepBottleneckItem[];
  pedagogy?: {
    pesSlowdownPercentage: number;
    avgNormalDurationMs: number;
    avgPostErrorDurationMs: number;
    retrySuccessRate: number;
    videoErrorReductionPercent: number;
    avgMistakesWithVideo: number;
    avgMistakesWithoutVideo: number;
    confidenceMatrix: {
      mastery: number;
      overconfidence: number;
      hesitant: number;
      recognizedGap: number;
    };
  };
  research?: {
    helpSeekingTransfer: {
      withHelp: { count: number; avgScore: number; avgSubmissions: number; completionRate: number };
      autonomous: {
        count: number;
        avgScore: number;
        avgSubmissions: number;
        completionRate: number;
      };
      scoreDifferencePercent: number;
    };
    misconceptions: Array<{
      id: string;
      algorithmId: string;
      title: string;
      description: string;
      affectedPercentage: number;
      sampleExpected: string;
      sampleActual: string;
      recommendation: string;
    }>;
    cognitiveLoadDynamics: {
      baselineReactionSec: number;
      immediatePostErrorSec: number;
      step2RecoverySec: number;
      step3RecoverySec: number;
      overloadIndex: number;
    };
  };
  scope?: {
    role: string;
    isTeacher: boolean;
    isAdmin: boolean;
    activeInstructorFilter: string | null;
    instructorsList?: Array<{ id: string; name: string; role?: string }>;
  };
}

export default function AdminAlgorithmsClient() {
  const { t, locale } = useLocale();
  const { data: session, status } = useSession();
  const user = session?.user as { role?: string } | undefined;
  const isAdminOrEditor = user?.role === ROLES.ADMIN || user?.role === ROLES.EDITOR;

  const [timeRange, setTimeRange] = useState<'7d' | '30d' | '90d' | 'all'>('30d');
  const [selectedAlgo, setSelectedAlgo] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'heatmap' | 'bottlenecks' | 'cognition'>('heatmap');

  const [data, setData] = useState<AlgorithmStatisticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAuthorized, setIsAuthorized] = useState<boolean | null>(isAdminOrEditor ? true : null);
  const [error, setError] = useState<string | null>(null);
  const [exportDropdownOpen, setExportDropdownOpen] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!exportDropdownOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setExportDropdownOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExportDropdownOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [exportDropdownOpen]);

  const getAlgoDisplayName = useCallback(
    (algoId: string) => {
      const key = `algorithms.list.${algoId}.name`;
      const translated = t(key);
      if (translated && translated !== key) return translated;
      return algoId
        .split('-')
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
    },
    [t],
  );

  const fetchStats = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const params = new URLSearchParams({
        timeRange,
        algorithmId: selectedAlgo,
        locale,
      });

      const res = await fetch(`/api/admin/statistics?${params.toString()}`, { cache: 'no-store' });
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          setIsAuthorized(false);
          throw new Error(t('admin_stats.algo_err_unauthorized'));
        }
        throw new Error(t('admin_stats.algo_err_load_failed'));
      }
      const json: AlgorithmStatisticsData = await res.json();
      setIsAuthorized(true);
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('admin_stats.algo_err_unexpected'));
    } finally {
      setLoading(false);
    }
  }, [timeRange, selectedAlgo, locale, t]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  // Export handlers
  const exportJSON = () => {
    if (!data) return;
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `algorythmics-algorithms-stats-${timeRange}-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setExportDropdownOpen(false);
  };

  const exportCSV = () => {
    if (!data) return;
    const sanitizeCell = (val: string | number) => {
      const s = String(val ?? '');
      const neutralized = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
      return `"${neutralized.replace(/"/g, '""')}"`;
    };
    const header = [
      t('admin_stats.algo_csv_header_algo'),
      t('admin_stats.algo_csv_header_err'),
      t('admin_stats.algo_csv_header_hes'),
      t('admin_stats.algo_csv_header_mistakes'),
      t('admin_stats.algo_csv_header_hints'),
      t('admin_stats.algo_csv_header_completed'),
    ]
      .map(sanitizeCell)
      .join(';');
    const lines = data.algorithmHesitationList.map((a) =>
      [
        a.algorithmId,
        `${a.errorRate}%`,
        `${a.averageHesitationSeconds} ${t('admin_stats.sec_unit')}`,
        a.totalMistakes,
        a.hintsUsed,
        a.completedCount,
      ]
        .map(sanitizeCell)
        .join(';'),
    );
    const csv = '\uFEFF' + [header, ...lines].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `algorythmics-algorithm-heatmap-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setExportDropdownOpen(false);
  };

  // Filtered algorithms list
  const filteredAlgorithms = useMemo(() => {
    const list = data?.algorithmHesitationList || [];
    return list.filter((item) => {
      if (selectedAlgo !== 'all' && item.algorithmId !== selectedAlgo) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return item.algorithmId.toLowerCase().includes(q);
      }
      return true;
    });
  }, [data?.algorithmHesitationList, selectedAlgo, searchQuery]);

  // Filtered bottlenecks list
  const filteredBottlenecks = useMemo(() => {
    const list = data?.topBottlenecks || [];
    return list.filter((item) => {
      if (selectedAlgo !== 'all' && item.algorithmId !== selectedAlgo) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          item.algorithmId.toLowerCase().includes(q) ||
          item.stepOrBlank.toLowerCase().includes(q) ||
          item.tab.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [data?.topBottlenecks, selectedAlgo, searchQuery]);

  // Loading state
  if (status === 'loading' || (loading && !data && isAuthorized !== false)) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-[#0a0a0a] space-y-4">
        <div className="animate-spin rounded-full h-12 w-12 border-3 border-[#269984] border-t-transparent" />
        <p className="text-sm font-bold text-slate-500">{t('admin_stats.algo_loading')}</p>
      </div>
    );
  }

  // Access denied state
  if (isAuthorized === false) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center p-4 bg-slate-50 dark:bg-[#0a0a0a]">
        <div className="max-w-md w-full bg-white dark:bg-[#151515] p-8 rounded-3xl border border-gray-200 dark:border-white/10 text-center shadow-xl space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-red-50 dark:bg-red-500/10 text-red-600 flex items-center justify-center mx-auto">
            <Shield className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-bold font-montserrat text-gray-900 dark:text-white">
            {t('admin_stats.algo_access_title')}
          </h2>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            {t('admin_stats.algo_access_desc')}
          </p>
          <Link
            href={ROUTES.HOME}
            className="inline-block mt-4 px-6 py-3 bg-[#269984] text-white rounded-xl font-bold font-montserrat hover:bg-[#208270] transition-colors"
          >
            {t('admin_stats.back_to_home')}
          </Link>
        </div>
      </div>
    );
  }

  // Error state
  if (error && !data) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center p-4 bg-slate-50 dark:bg-[#0a0a0a]">
        <div className="max-w-md w-full bg-white dark:bg-[#151515] p-8 rounded-3xl border border-red-200 dark:border-red-500/20 text-center shadow-xl space-y-4">
          <AlertTriangle className="w-12 h-12 text-red-500 mx-auto" />
          <h2 className="text-xl font-bold font-montserrat text-gray-900 dark:text-white">
            {t('admin_stats.error_title')}
          </h2>
          <p className="text-sm text-gray-600 dark:text-gray-400">{error}</p>
          <button
            onClick={fetchStats}
            className="px-6 py-2.5 bg-[#269984] text-white rounded-xl font-bold font-montserrat hover:bg-[#208270] transition-colors cursor-pointer"
          >
            {t('admin_stats.algo_retry')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0a0a0a] text-gray-900 dark:text-gray-100 transition-colors py-8 px-4 sm:px-6 lg:px-12">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* ━━━ TOP HEADER & SWITCH BAR ━━━ */}
        <div className="flex flex-col gap-6 pb-6 border-b border-gray-200 dark:border-white/10">
          {/* View Switcher Pills (Course Stats vs Algorithm Stats) */}
          <div className="inline-flex items-center p-1 rounded-2xl bg-gray-200/70 dark:bg-white/5 border border-gray-200 dark:border-white/10 w-fit">
            <Link
              href={ROUTES.ADMIN_STATISTICS}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-all"
            >
              <BookOpen className="w-4 h-4 text-[#269984]" />
              <span>{t('admin_stats.algo_switch_courses')}</span>
            </Link>

            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#269984] text-white shadow-sm text-xs font-bold transition-all">
              <Zap className="w-4 h-4 text-amber-300" />
              <span>{t('admin_stats.algo_switch_algos')}</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-2xl bg-purple-500/10 text-purple-600 dark:text-purple-400 shrink-0">
                <Zap className="w-7 h-7" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-2xl sm:text-3xl font-black font-montserrat tracking-tight text-gray-900 dark:text-white">
                    {t('admin_stats.algo_page_title')}
                  </h1>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20">
                    {t('admin_stats.algo_page_badge')}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-0.5">
                  {t('admin_stats.algo_page_subtitle')}
                </p>
              </div>
            </div>

            {/* Refresh & Export Controls */}
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={fetchStats}
                disabled={loading}
                title={t('admin_stats.refresh')}
                className="p-2.5 rounded-xl border border-gray-200 dark:border-white/10 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/5 transition-colors"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-[#269984]' : ''}`} />
              </button>

              <div className="relative" ref={exportMenuRef}>
                <button
                  type="button"
                  onClick={() => setExportDropdownOpen(!exportDropdownOpen)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 text-gray-800 dark:text-gray-200 font-bold text-xs hover:border-[#269984] transition-all shadow-sm"
                >
                  <Download className="w-4 h-4 text-[#269984]" />
                  <span>{t('admin_stats.export')}</span>
                </button>

                {exportDropdownOpen && (
                  <div className="absolute right-0 mt-2 w-48 bg-white dark:bg-[#181818] border border-gray-200 dark:border-white/10 rounded-2xl shadow-xl z-30 py-2 space-y-1">
                    <button
                      type="button"
                      onClick={exportCSV}
                      className="w-full text-left px-4 py-2 text-xs font-bold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/5 flex items-center gap-2"
                    >
                      <FileSpreadsheet className="w-4 h-4 text-emerald-500" />
                      <span>{t('admin_stats.algo_export_csv')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={exportJSON}
                      className="w-full text-left px-4 py-2 text-xs font-bold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/5 flex items-center gap-2"
                    >
                      <FileCode className="w-4 h-4 text-blue-500" />
                      <span>{t('admin_stats.algo_export_json')}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* ━━━ FILTER CONTROLS ━━━ */}
          <div className="flex flex-wrap items-center gap-3 p-3 rounded-2xl bg-white dark:bg-white/[0.03] border border-gray-200 dark:border-white/10 shadow-sm">
            {/* Time Range Pills */}
            <div className="flex items-center bg-gray-100 dark:bg-white/5 p-1 rounded-xl border border-gray-200 dark:border-white/5">
              {[
                { id: '7d', label: t('admin_stats.time_7d') },
                { id: '30d', label: t('admin_stats.time_30d') },
                { id: '90d', label: t('admin_stats.time_90d') },
                { id: 'all', label: t('admin_stats.time_all') },
              ].map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setTimeRange(pill.id as '7d' | '30d' | 'all')}
                  className={`px-3 py-1.5 text-xs font-montserrat font-bold rounded-lg transition-all ${
                    timeRange === pill.id
                      ? 'bg-white dark:bg-[#269984] text-[#269984] dark:text-white shadow-sm'
                      : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>

            {/* Algorithm Selector */}
            <div className="flex items-center gap-1.5 bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 px-3 py-1.5 rounded-xl">
              <Zap className="w-4 h-4 text-purple-500 shrink-0" />
              <select
                value={selectedAlgo}
                onChange={(e) => setSelectedAlgo(e.target.value)}
                className="bg-transparent text-xs font-bold text-gray-700 dark:text-gray-200 outline-none"
              >
                <option value="all" className="dark:bg-slate-900">
                  {t('admin_stats.all_algorithms')}
                </option>
                {ALGORITHMS.map((algo) => (
                  <option key={algo.id} value={algo.id} className="dark:bg-slate-900">
                    {getAlgoDisplayName(algo.id)}
                  </option>
                ))}
              </select>
            </div>

            {/* Search filter */}
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('admin_stats.algo_search_placeholder')}
                className="w-full pl-9 pr-4 py-1.5 rounded-xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/5 text-xs text-gray-800 dark:text-gray-100 focus:outline-none focus:border-[#269984]"
              />
            </div>
          </div>
        </div>

        {/* ━━━ 4 ALGORITHM KPI CARDS ━━━ */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <div className="p-6 rounded-3xl bg-white dark:bg-[#121212] border border-blue-500/20 shadow-sm space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold font-montserrat uppercase tracking-wider text-gray-400">
                {t('admin_stats.algo_kpi_learners')}
              </span>
              <Users className="w-5 h-5 text-blue-500" />
            </div>
            <div className="text-3xl font-black font-montserrat text-gray-900 dark:text-white">
              {data?.kpis.algorithmLearnersCount ?? data?.kpis.activeLearnersCount ?? 0}
            </div>
            <p className="text-xs text-gray-500">{t('admin_stats.algo_kpi_learners_sub')}</p>
          </div>

          <div className="p-6 rounded-3xl bg-white dark:bg-[#121212] border border-emerald-500/20 shadow-sm space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold font-montserrat uppercase tracking-wider text-gray-400">
                {t('admin_stats.algo_kpi_completed')}
              </span>
              <CheckCircle2 className="w-5 h-5 text-emerald-500" />
            </div>
            <div className="text-3xl font-black font-montserrat text-gray-900 dark:text-white">
              {data?.kpis.totalAlgorithmsCompleted ?? 0} {t('admin_stats.pcs_unit')}
            </div>
            <p className="text-xs text-gray-500">{t('admin_stats.kpi_completed_courses_sub')}</p>
          </div>

          <div className="p-6 rounded-3xl bg-white dark:bg-[#121212] border border-purple-500/20 shadow-sm space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold font-montserrat uppercase tracking-wider text-gray-400">
                {t('admin_stats.kpi_avg_hesitation')}
              </span>
              <Brain className="w-5 h-5 text-purple-500" />
            </div>
            <div className="text-3xl font-black font-montserrat text-gray-900 dark:text-white">
              {data?.kpis.avgHesitationSeconds ?? 0} {t('admin_stats.sec_unit')}
            </div>
            <p className="text-xs text-gray-500">{t('admin_stats.kpi_avg_hesitation_sub')}</p>
          </div>

          <div className="p-6 rounded-3xl bg-white dark:bg-[#121212] border border-[#269984]/20 shadow-sm space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold font-montserrat uppercase tracking-wider text-gray-400">
                {t('admin_stats.algo_kpi_video_eff')}
              </span>
              <Video className="w-5 h-5 text-[#269984]" />
            </div>
            <div className="text-3xl font-black font-montserrat text-[#269984]">
              {(() => {
                const v = data?.pedagogy?.videoErrorReductionPercent ?? 0;
                const ew = t('admin_stats.errors_word');
                return v > 0 ? `-${v}% ${ew}` : v < 0 ? `+${Math.abs(v)}% ${ew}` : `0% ${ew}`;
              })()}
            </div>
            <p className="text-xs text-gray-500">{t('admin_stats.algo_kpi_video_eff_sub')}</p>
          </div>
        </div>

        {/* ━━━ TAB NAVIGATION ━━━ */}
        <div className="flex flex-wrap items-center gap-2 border-b border-gray-200 dark:border-white/10 pb-3">
          <button
            type="button"
            onClick={() => setActiveTab('heatmap')}
            className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-montserrat text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeTab === 'heatmap'
                ? 'bg-purple-600 text-white shadow-md shadow-purple-600/25'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/5'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span>{t('admin_stats.algo_tab_heatmap')}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('bottlenecks')}
            className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-montserrat text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeTab === 'bottlenecks'
                ? 'bg-purple-600 text-white shadow-md shadow-purple-600/25'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/5'
            }`}
          >
            <AlertCircle className="w-4 h-4" />
            <span>
              {t('admin_stats.algo_tab_bottlenecks', { count: filteredBottlenecks.length })}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('cognition')}
            className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-montserrat text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeTab === 'cognition'
                ? 'bg-purple-600 text-white shadow-md shadow-purple-600/25'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/5'
            }`}
          >
            <Brain className="w-4 h-4" />
            <span>{t('admin_stats.algo_tab_cognition')}</span>
          </button>
        </div>

        {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        {/* TAB 1: ALGORITMUSOK NEHÉZSÉGI & HIBAARÁNY TÉRKÉPE              */}
        {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        {activeTab === 'heatmap' && (
          <div className="bg-white dark:bg-[#121212] border border-gray-200 dark:border-white/10 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6 animate-in fade-in duration-200">
            <div>
              <h3 className="text-xl font-bold font-montserrat text-gray-900 dark:text-white">
                {t('admin_stats.algo_difficulty_map')}
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                {t('admin_stats.algo_difficulty_subtitle')}
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-montserrat">
                <thead>
                  <tr className="border-b border-gray-200 dark:border-white/10 text-gray-400 uppercase tracking-wider text-[11px]">
                    <th className="pb-3 font-bold">{t('admin_stats.col_algorithm')}</th>
                    <th className="pb-3 font-bold">{t('admin_stats.col_error_rate')}</th>
                    <th className="pb-3 font-bold">{t('admin_stats.col_hesitation')}</th>
                    <th className="pb-3 font-bold">{t('admin_stats.col_total_errors')}</th>
                    <th className="pb-3 font-bold">{t('admin_stats.col_hints')}</th>
                    <th className="pb-3 font-bold text-right">{t('admin_stats.col_completed')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                  {filteredAlgorithms.map((algo) => {
                    const isHigh = algo.errorRate >= 30;
                    const isMedium = algo.errorRate >= 20 && algo.errorRate < 30;

                    return (
                      <tr
                        key={algo.algorithmId}
                        className="hover:bg-slate-50 dark:hover:bg-white/[0.02] transition-colors cursor-pointer group"
                        onClick={() => {
                          setSelectedAlgo(algo.algorithmId);
                          setActiveTab('bottlenecks');
                        }}
                      >
                        <td className="py-4 font-bold text-sm text-gray-900 dark:text-white flex items-center gap-2">
                          <span className="group-hover:text-purple-600 transition-colors">
                            {getAlgoDisplayName(algo.algorithmId)}
                          </span>
                        </td>
                        <td className="py-4">
                          <div className="flex items-center gap-3">
                            <span
                              className={`font-black ${
                                isHigh
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : isMedium
                                    ? 'text-amber-600 dark:text-amber-400'
                                    : 'text-emerald-600 dark:text-emerald-400'
                              }`}
                            >
                              {algo.errorRate}%
                            </span>
                            <div className="w-24 bg-gray-200 dark:bg-white/10 rounded-full h-2 overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  isHigh
                                    ? 'bg-rose-500'
                                    : isMedium
                                      ? 'bg-amber-500'
                                      : 'bg-emerald-500'
                                }`}
                                style={{ width: `${algo.errorRate}%` }}
                              />
                            </div>
                          </div>
                        </td>
                        <td className="py-4 font-medium text-gray-700 dark:text-gray-300">
                          {algo.averageHesitationSeconds} {t('admin_stats.sec_unit')}
                        </td>
                        <td className="py-4 font-bold text-gray-900 dark:text-white">
                          {algo.totalMistakes}
                        </td>
                        <td className="py-4 text-gray-500">{algo.hintsUsed}</td>
                        <td className="py-4 text-right font-extrabold text-emerald-600 dark:text-emerald-400">
                          {algo.completedCount} {t('admin_stats.pcs_unit')}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        {/* TAB 2: LÉPÉSEK & ELAKADÁSI GÓCPONTOK (BOTTLENECKS)             */}
        {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        {activeTab === 'bottlenecks' && (
          <div className="bg-white dark:bg-[#121212] border border-gray-200 dark:border-white/10 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6 animate-in fade-in duration-200">
            <div>
              <h3 className="text-xl font-bold font-montserrat text-gray-900 dark:text-white flex items-center gap-2">
                <AlertCircle className="w-5 h-5 text-amber-500" />
                <span>{t('admin_stats.algo_bottlenecks_title')}</span>
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                {t('admin_stats.algo_bottlenecks_subtitle')}
              </p>
            </div>

            {filteredBottlenecks.length === 0 ? (
              <div className="p-12 text-center border border-dashed border-gray-200 dark:border-white/10 rounded-2xl">
                <p className="text-sm font-bold text-gray-600">
                  {t('admin_stats.algo_bottlenecks_empty')}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredBottlenecks.map((b, idx) => (
                  <div
                    key={idx}
                    className="p-5 rounded-2xl bg-slate-50 dark:bg-white/[0.02] border border-gray-200 dark:border-white/10 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm text-gray-900 dark:text-white capitalize">
                        {getAlgoDisplayName(b.algorithmId)}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/10 text-purple-600 dark:text-purple-400 uppercase">
                        {b.tab === 'control'
                          ? t('admin_stats.algo_tab_control')
                          : b.tab === 'create'
                            ? t('admin_stats.algo_tab_create')
                            : b.tab}
                      </span>
                    </div>

                    <div className="text-xs font-bold text-gray-700 dark:text-gray-300">
                      {b.stepOrBlank}
                    </div>

                    <div className="flex items-center justify-between text-xs pt-2 border-t border-gray-200/60 dark:border-white/5">
                      <span className="text-rose-600 dark:text-rose-400 font-extrabold flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        {t('admin_stats.algo_mistakes_recorded', { count: b.mistakeCount })}
                      </span>
                      <span className="text-gray-500 flex items-center gap-1 font-medium">
                        <Clock className="w-3.5 h-3.5" />
                        {t('admin_stats.algo_hesitation_sec', { sec: b.avgHesitationSeconds })}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        {/* TAB 3: KOGNITÍV & MÓDSZERTANI ELEMZÉS (PEDAGÓGIA)               */}
        {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        {activeTab === 'cognition' && (
          <div className="space-y-6 animate-in fade-in duration-200">
            {/* Video Impact Card */}
            <div className="bg-white dark:bg-[#121212] border border-gray-200 dark:border-white/10 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
              <div>
                <h3 className="text-xl font-bold font-montserrat text-gray-900 dark:text-white flex items-center gap-2">
                  <Video className="w-5 h-5 text-[#269984]" />
                  <span>{t('admin_stats.algo_video_title')}</span>
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                  {t('admin_stats.algo_video_subtitle')}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 space-y-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                    {t('admin_stats.algo_video_with')}
                  </span>
                  <div className="text-3xl font-black font-montserrat text-emerald-600 dark:text-emerald-400">
                    {t('admin_stats.algo_errors_per_run', {
                      count: data?.pedagogy?.avgMistakesWithVideo ?? 0,
                    })}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    {t('admin_stats.algo_video_with_desc')}
                  </p>
                </div>

                <div className="p-5 rounded-2xl bg-rose-500/10 border border-rose-500/20 space-y-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-rose-700 dark:text-rose-300">
                    {t('admin_stats.algo_video_without')}
                  </span>
                  <div className="text-3xl font-black font-montserrat text-rose-600 dark:text-rose-400">
                    {t('admin_stats.algo_errors_per_run', {
                      count: data?.pedagogy?.avgMistakesWithoutVideo ?? 0,
                    })}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    {(data?.pedagogy?.avgMistakesWithVideo ?? 0) > 0 &&
                    (data?.pedagogy?.avgMistakesWithoutVideo ?? 0) >
                      (data?.pedagogy?.avgMistakesWithVideo ?? 0)
                      ? t('admin_stats.algo_video_without_more', {
                          ratio: (
                            data!.pedagogy!.avgMistakesWithoutVideo /
                            data!.pedagogy!.avgMistakesWithVideo
                          ).toFixed(1),
                        })
                      : t('admin_stats.algo_video_without_fallback')}
                  </p>
                </div>
              </div>
            </div>

            {/* Post-Error Slowing (PES) */}
            <div className="bg-white dark:bg-[#121212] border border-gray-200 dark:border-white/10 rounded-3xl p-6 sm:p-8 shadow-sm space-y-4">
              <h3 className="text-lg font-bold font-montserrat text-gray-900 dark:text-white flex items-center gap-2">
                <Brain className="w-5 h-5 text-purple-500" />
                <span>{t('admin_stats.algo_pes_title')}</span>
              </h3>
              <p className="text-xs text-gray-500 leading-relaxed">
                {t('admin_stats.algo_pes_lead')}{' '}
                <strong className="text-purple-600 dark:text-purple-400 font-extrabold">
                  {(() => {
                    const pes = data?.pedagogy?.pesSlowdownPercentage ?? 0;
                    return t('admin_stats.algo_pes_time_diff', {
                      val: `${pes > 0 ? '+' : ''}${pes}`,
                    });
                  })()}
                </strong>{' '}
                {t('admin_stats.algo_pes_mid')}
                {Math.round(((data?.pedagogy?.avgPostErrorDurationMs ?? 0) / 1000) * 10) / 10}{' '}
                {t('admin_stats.algo_pes_vs')}{' '}
                {Math.round(((data?.pedagogy?.avgNormalDurationMs ?? 0) / 1000) * 10) / 10}{' '}
                {t('admin_stats.algo_pes_tail')}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
