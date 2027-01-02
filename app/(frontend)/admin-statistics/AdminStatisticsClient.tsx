'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { ROLES } from '../../../lib/constants';
import { useLocale } from '../../i18n/LocaleProvider';
import {
  BarChart3,
  Clock,
  AlertTriangle,
  Users,
  Video,
  CheckCircle2,
  Brain,
  Sparkles,
  Filter,
  RefreshCw,
  ShieldAlert,
  Layers,
  Search,
  ChevronRight,
  HelpCircle,
  Download,
  BookOpen,
  Code2,
  Bug,
  Compass,
  Zap,
  GraduationCap,
  Check,
  Target,
  Lightbulb,
  ArrowUpRight,
  Flame,
  AlertCircle,
  LayoutGrid,
} from 'lucide-react';

import ActivityTimelineChart, { type TimelineDataPoint } from './components/ActivityTimelineChart';
import HourlyActivityHeatmap, { type HeatmapDayData } from './components/HourlyActivityHeatmap';
import SkillRadarChart, { type CompetencyItem } from './components/SkillRadarChart';

interface BottleneckItem {
  algorithmId: string;
  stepOrBlank: string;
  tab: string;
  mistakeCount: number;
  avgHesitationMs: number;
  avgHesitationSeconds: number;
}

interface AlgoHesitationItem {
  algorithmId: string;
  averageHesitationMs: number;
  averageHesitationSeconds: number;
  totalMistakes: number;
  errorRate: number;
  completedCount: number;
  hintsUsed: number;
}

interface DropoffPhase {
  phaseId: string;
  title: string;
  sourceView: string;
  retentionRate: number;
  avgTimeMinutes: number;
  mistakeCount: number;
  isBottleneck: boolean;
  status?: 'excellent' | 'normal' | 'high_mistakes' | 'bottleneck';
  recommendation?: string;
}

interface StudentRosterItem {
  userId: string;
  name: string;
  email: string;
  progressPercent: number;
  completedPhasesCount: number;
  totalPhasesCount: number;
  currentPhaseIndex: number;
  currentPhaseTitle: string;
  points: number;
  totalMistakes: number;
  timeSpentMinutes: number;
  isCompleted: boolean;
  status: 'completed' | 'struggling' | 'in_progress';
  mascotHelpCount?: number;
  improvedAfterMascotCount?: number;
  lastActive: string;
  courseTitle?: string;
  courseId?: string;
}

interface CourseEvalItem {
  courseId: string;
  title: string;
  difficulty: string;
  estimatedMinutes: number;
  actualAvgMinutes: number;
  pacingRatio: number;
  enrolledCount: number;
  completedCount: number;
  completionRate: number;
  avgScore: number;
  totalMistakes: number;
  mascotInteractionsTotal: number;
  mascotRetentionBoost: number;
  mascotHelpedPhasesCount?: number;
  mascotImprovedPhasesCount?: number;
  mascotImprovementRate?: number;
  qualityIndex: number;
  dropoffFunnel: DropoffPhase[];
  studentsRoster?: StudentRosterItem[];
  strugglingCount?: number;
  inProgressCount?: number;
  instructorName?: string;
}

interface PhaseEffectivenessItem {
  type?: string;
  sourceView?: string;
  label?: string;
  avgTimeSec?: number;
  avgDurationSec?: number;
  avgMistakes?: number;
  totalMistakes?: number;
  completionRate?: number;
  avgAccuracy?: number;
  avgScore?: number;
  engagementScore?: number;
}

interface MistakeHotspotItem {
  id: string;
  targetType: 'course' | 'algorithm';
  targetId: string;
  targetTitle: string;
  phaseId: string;
  phaseTitle: string;
  phaseType: 'quiz' | 'create' | 'debug' | 'simulation' | 'control' | 'info' | 'video';
  mistakeCount: number;
  affectedStudents: number;
  avgRetryCount: number;
  avgTimeOnTaskSec: number;
  topWrongAnswers: Array<{ answer: string; count: number; reason: string }>;
  errorDistribution: Array<{ label: string; percent: number }>;
  severity: 'critical' | 'moderate' | 'low';
  pedagogicalAction: string;
}

interface StatisticsResponse {
  timestamp: string;
  timeRange: string;
  algorithm: string;
  courseId?: string;
  difficulty?: string;
  phaseType?: string;
  kpis: {
    activeLearnersCount: number;
    platformLearnersCount?: number;
    algorithmLearnersCount?: number;
    totalRecordedHours: number;
    formattedTotalTime?: string;
    totalAlgorithmsCompleted: number;
    totalCoursesCompleted: number;
    totalCompletedCombined?: number;
    avgHesitationSeconds: number;
    avgErrorRatePercent: number;
    totalMistakesRecorded?: number;
  };
  mistakesAnalysis?:
    | Array<{
        id: string;
        courseId: string;
        courseTitle: string;
        phaseId: string;
        phaseTitle: string;
        sourceView: string;
        difficulty: string;
        mistakeCount: number;
        affectedLearnersPercent: number;
        avgHesitationSec: number;
        confidenceType: string;
        title: string;
        description: string;
        sampleExpected?: string;
        sampleActual?: string;
        recommendation: string;
      }>
    | {
        summary?: {
          totalMistakesCount: number;
          criticalHotspotsCount: number;
          mostProblematicPhaseType: string;
          mostProblematicPhaseTypeRate: number;
          avgRetriesToSuccess: number;
          firstTrySuccessRate: number;
        };
        hotspots?: MistakeHotspotItem[];
      };
  timelineTrends?: TimelineDataPoint[];
  competencyRadar?: CompetencyItem[];
  hourlyHeatmap?: HeatmapDayData[];
  pedagogy: {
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
      withHelp: {
        count: number;
        avgScore: number;
        avgSubmissions: number;
        completionRate: number;
      };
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
      algorithmName: string;
      phase: string;
      wrongInput: string;
      expectedInput: string;
      occurrences: number;
      cognitiveCause: string;
    }>;
    processMining: {
      optimalPathRate: number;
      visualCrutchRate: number;
      trialAndErrorLoopRate: number;
      videoRewatchRecoveryRate: number;
    };
    visualBlocksThreshold: {
      fallbackPercentage: number;
      avgFailedAttemptsBeforeFallback: number;
      successfulReturnToCodeRate: number;
    };
    cognitiveLoadDynamics: {
      baselineReactionSec: number;
      immediatePostErrorSec: number;
      step2RecoverySec: number;
      step3RecoverySec: number;
      overloadIndex: number;
    };
  };
  coursesEvaluation?: {
    coursesList: CourseEvalItem[];
    allCoursesList?: CourseEvalItem[];
    phaseTypeEffectiveness: PhaseEffectivenessItem[];
    confidenceTrajectory: Array<{
      phaseOrder: string;
      highConfidenceRate: number;
      accuracyRate: number;
    }>;
    allStudentsRoster?: StudentRosterItem[];
  };
  algorithmHesitationList: AlgoHesitationItem[];
  topBottlenecks: BottleneckItem[];
  searchAnalytics: {
    topSearches: Array<{ query: string; count: number; resultsCount: number; language: string }>;
    zeroResultSearches: Array<{ query: string; count: number; language: string }>;
  };
  coursesSummary: {
    totalCourses: number;
    totalEnrolled: number;
  };
  scope?: {
    role: string;
    isTeacher: boolean;
    isAdmin: boolean;
    activeInstructorFilter: string | null;
    instructorsList?: Array<{ id: string; name: string; email: string; role: string }>;
  };
}

const ALGORITHM_IDS = [
  'all',
  'bubble-sort',
  'selection-sort',
  'insertion-sort',
  'shell-sort',
  'quick-sort',
  'merge-sort',
  'heap-sort',
  'linear-search',
  'binary-search',
  'n-queens',
  'bogosort',
] as const;

const PHASE_TYPE_STYLES: Record<
  string,
  { labelKey: string; color: string; bg: string; border: string; iconType: string }
> = {
  quiz: {
    labelKey: 'admin_stats.phase_type_quiz',
    color: 'text-amber-600 dark:text-amber-400',
    bg: 'bg-amber-500/10',
    border: 'border-amber-500/25',
    iconType: 'quiz',
  },
  create: {
    labelKey: 'admin_stats.phase_type_create',
    color: 'text-purple-600 dark:text-purple-400',
    bg: 'bg-purple-500/10',
    border: 'border-purple-500/25',
    iconType: 'code',
  },
  debug: {
    labelKey: 'admin_stats.phase_type_debug',
    color: 'text-rose-600 dark:text-rose-400',
    bg: 'bg-rose-500/10',
    border: 'border-rose-500/25',
    iconType: 'bug',
  },
  simulation: {
    labelKey: 'admin_stats.phase_type_simulation',
    color: 'text-indigo-600 dark:text-indigo-400',
    bg: 'bg-indigo-500/10',
    border: 'border-indigo-500/25',
    iconType: 'zap',
  },
  control: {
    labelKey: 'admin_stats.phase_type_control',
    color: 'text-teal-600 dark:text-teal-400',
    bg: 'bg-teal-500/10',
    border: 'border-teal-500/25',
    iconType: 'compass',
  },
  info: {
    labelKey: 'admin_stats.phase_type_info',
    color: 'text-blue-600 dark:text-blue-400',
    bg: 'bg-blue-500/10',
    border: 'border-blue-500/25',
    iconType: 'book',
  },
  video: {
    labelKey: 'admin_stats.phase_type_video',
    color: 'text-emerald-600 dark:text-emerald-400',
    bg: 'bg-emerald-500/10',
    border: 'border-emerald-500/25',
    iconType: 'video',
  },
  'video-custom': {
    labelKey: 'admin_stats.phase_type_video_custom',
    color: 'text-emerald-600 dark:text-emerald-400',
    bg: 'bg-emerald-500/10',
    border: 'border-emerald-500/25',
    iconType: 'video',
  },
  order: {
    labelKey: 'admin_stats.phase_type_order',
    color: 'text-sky-600 dark:text-sky-400',
    bg: 'bg-sky-500/10',
    border: 'border-sky-500/25',
    iconType: 'compass',
  },
  match: {
    labelKey: 'admin_stats.phase_type_match',
    color: 'text-fuchsia-600 dark:text-fuchsia-400',
    bg: 'bg-fuchsia-500/10',
    border: 'border-fuchsia-500/25',
    iconType: 'compass',
  },
  'gap-fill': {
    labelKey: 'admin_stats.phase_type_gap_fill',
    color: 'text-violet-600 dark:text-violet-400',
    bg: 'bg-violet-500/10',
    border: 'border-violet-500/25',
    iconType: 'code',
  },
  alive: {
    labelKey: 'admin_stats.phase_type_alive',
    color: 'text-cyan-600 dark:text-cyan-400',
    bg: 'bg-cyan-500/10',
    border: 'border-cyan-500/25',
    iconType: 'code',
  },
  'final-challenge': {
    labelKey: 'admin_stats.phase_type_final_challenge',
    color: 'text-orange-600 dark:text-orange-400',
    bg: 'bg-orange-500/10',
    border: 'border-orange-500/25',
    iconType: 'zap',
  },
  animation: {
    labelKey: 'admin_stats.phase_type_animation',
    color: 'text-teal-600 dark:text-teal-400',
    bg: 'bg-teal-500/10',
    border: 'border-teal-500/25',
    iconType: 'zap',
  },
};

type DashboardViewMode =
  | 'platform_overview' // Admin big picture: Courses + Standalone Algorithms + Search + Pedagogy
  | 'teacher_overview' // General Courses Overview (All courses comparison + student status + overview)
  | 'by_course' // Course-by-course deep dive (Single course funnel + roster + mistakes + pacing)
  | 'algorithms_deep' // Standalone Algorithms Deep Dive (Heatmap + Bottlenecks + Cognitive Research)
  | 'mistakes_explorer'; // Searchable Mistakes & Students Explorer

export default function AdminStatisticsClient() {
  const { t, locale } = useLocale();
  const { data: session, status } = useSession();

  const getAlgoLabel = useCallback(
    (algoId: string) => {
      if (algoId === 'all') return t('admin_stats.all_algorithms');
      const key = `algorithms.list.${algoId}.name`;
      const translated = t(key);
      if (translated && translated !== key) return translated;
      return algoId;
    },
    [t],
  );

  const getPhaseTypeMeta = useCallback(
    (typeKey: string) => {
      const style = PHASE_TYPE_STYLES[typeKey] || PHASE_TYPE_STYLES.info;
      return { ...style, label: t(style.labelKey) };
    },
    [t],
  );

  const getDifficultyLabel = useCallback(
    (difficulty: string) => {
      const d = (difficulty || '').toLowerCase();
      if (d === 'beginner') return t('admin_stats.diff_beginner');
      if (d === 'intermediate') return t('admin_stats.diff_intermediate');
      if (d === 'advanced') return t('admin_stats.diff_advanced');
      return difficulty;
    },
    [t],
  );
  const sessionUser = session?.user as { role?: string } | undefined;
  const authLoading = status === 'loading';
  const [isAuthorized, setIsAuthorized] = useState<boolean | null>(
    sessionUser?.role === ROLES.ADMIN || sessionUser?.role === ROLES.EDITOR ? true : null,
  );

  // Filters
  const [timeRange, setTimeRange] = useState<string>('all');
  const [selectedInstructorId, setSelectedInstructorId] = useState<string>('all');
  const [selectedAlgorithm, setSelectedAlgorithm] = useState<string>('all');
  const [selectedPhaseType, setSelectedPhaseType] = useState<string>('all');

  // Primary View Mode
  const [viewMode, setViewMode] = useState<DashboardViewMode | null>(null);

  // Course-by-course state
  const [activeCourseId, setActiveCourseId] = useState<string>('');
  const [courseSection, setCourseSection] = useState<'all' | 'funnel' | 'students' | 'mistakes'>(
    'all',
  );

  // Student & Mistake search/filter states
  const [studentSearchQuery, setStudentSearchQuery] = useState<string>('');
  const [studentStatusFilter, setStudentStatusFilter] = useState<
    'all' | 'struggling' | 'in_progress' | 'completed'
  >('all');
  const [mistakeSearchQuery, setMistakeSearchQuery] = useState<string>('');
  const [expandedHotspotId, setExpandedHotspotId] = useState<string | null>(null);
  const [showAllRoster, setShowAllRoster] = useState<boolean>(false);

  // Data state
  const [data, setData] = useState<StatisticsResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Global AI Mascot Master Switch & Anti-Abuse Limits state
  const [globalMascotEnabled, setGlobalMascotEnabled] = useState<boolean>(true);
  const [mascotMaxMessagesPerDay, setMascotMaxMessagesPerDay] = useState<number | ''>(30);
  const [mascotMaxMessagesPerPhase, setMascotMaxMessagesPerPhase] = useState<number | ''>(5);
  const [mascotCooldownSeconds, setMascotCooldownSeconds] = useState<number>(8);
  const [aiModel, setAiModel] = useState<string>('google/gemini-2.5-flash');
  const [aiSaving, setAiSaving] = useState<boolean>(false);
  const [aiStatusMsg, setAiStatusMsg] = useState<string | null>(null);
  const [showAiLimitsPanel, setShowAiLimitsPanel] = useState<boolean>(false);

  const isAdmin = data?.scope?.isAdmin ?? sessionUser?.role === ROLES.ADMIN;
  const isTeacher = data?.scope?.isTeacher ?? sessionUser?.role === ROLES.EDITOR;
  const _isAdminOrEditor = isAdmin || isTeacher || isAuthorized === true;

  useEffect(() => {
    if (authLoading) return;
    let active = true;
    fetch('/api/admin/ai-settings', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((cfg) => {
        if (!active || !cfg) return;
        setGlobalMascotEnabled(cfg.mascotEnabled !== false);
        if (typeof cfg.mascotMaxMessagesPerDay === 'number') {
          setMascotMaxMessagesPerDay(cfg.mascotMaxMessagesPerDay);
        }
        if (typeof cfg.mascotMaxMessagesPerPhase === 'number') {
          setMascotMaxMessagesPerPhase(cfg.mascotMaxMessagesPerPhase);
        }
        if (typeof cfg.mascotCooldownSeconds === 'number') {
          setMascotCooldownSeconds(cfg.mascotCooldownSeconds);
        }
        if (typeof cfg.model === 'string' && cfg.model) {
          setAiModel(cfg.model);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [authLoading]);

  const handleToggleGlobalMascot = async () => {
    if (aiSaving || !isAdmin) return;
    const nextState = !globalMascotEnabled;
    setAiSaving(true);
    setAiStatusMsg(null);
    try {
      const res = await fetch('/api/admin/ai-settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ mascotEnabled: nextState }),
      });
      if (res.ok) {
        const updated = await res.json();
        setGlobalMascotEnabled(updated.mascotEnabled !== false);
        setAiStatusMsg(
          updated.mascotEnabled !== false
            ? t('admin_stats.ai_toggle_on_msg')
            : t('admin_stats.ai_toggle_off_msg'),
        );
      } else {
        setAiStatusMsg(t('admin_stats.ai_toggle_err_msg'));
      }
    } catch {
      setAiStatusMsg(t('admin_stats.ai_network_err_msg'));
    } finally {
      setAiSaving(false);
    }
  };

  const handleSaveAiLimits = async (e: React.FormEvent) => {
    e.preventDefault();
    if (aiSaving || !isAdmin) return;
    const safeMaxPerDay =
      typeof mascotMaxMessagesPerDay === 'number' && mascotMaxMessagesPerDay >= 1
        ? Math.min(500, Math.round(mascotMaxMessagesPerDay))
        : 30;
    const safeMaxPerPhase =
      typeof mascotMaxMessagesPerPhase === 'number' && mascotMaxMessagesPerPhase >= 1
        ? Math.min(50, Math.round(mascotMaxMessagesPerPhase))
        : 5;
    setMascotMaxMessagesPerDay(safeMaxPerDay);
    setMascotMaxMessagesPerPhase(safeMaxPerPhase);
    setAiSaving(true);
    setAiStatusMsg(null);
    try {
      const res = await fetch('/api/admin/ai-settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          model: aiModel,
          mascotEnabled: globalMascotEnabled,
          mascotMaxMessagesPerDay: safeMaxPerDay,
          mascotMaxMessagesPerPhase: safeMaxPerPhase,
          mascotCooldownSeconds,
        }),
      });
      if (res.ok) {
        const updated = await res.json();
        setGlobalMascotEnabled(updated.mascotEnabled !== false);
        setMascotMaxMessagesPerDay(updated.mascotMaxMessagesPerDay);
        setMascotMaxMessagesPerPhase(updated.mascotMaxMessagesPerPhase);
        setMascotCooldownSeconds(updated.mascotCooldownSeconds);
        setAiStatusMsg(t('admin_stats.ai_limits_saved_msg'));
      } else {
        setAiStatusMsg(t('admin_stats.ai_limits_err_msg'));
      }
    } catch {
      setAiStatusMsg(t('admin_stats.ai_network_err_msg'));
    } finally {
      setAiSaving(false);
    }
  };

  // Set default viewMode once user role is known
  useEffect(() => {
    if (viewMode === null && (isAdmin || isTeacher)) {
      if (isAdmin) {
        setViewMode('platform_overview');
      } else {
        setViewMode('teacher_overview');
      }
    }
  }, [isAdmin, isTeacher, viewMode]);

  useEffect(() => {
    if (viewMode !== null && viewMode !== 'algorithms_deep' && selectedAlgorithm !== 'all') {
      setSelectedAlgorithm('all');
    }
    if (viewMode !== null && viewMode !== 'mistakes_explorer' && selectedPhaseType !== 'all') {
      setSelectedPhaseType('all');
    }
  }, [viewMode, selectedAlgorithm, selectedPhaseType]);

  const effectiveAlgorithm = viewMode === 'algorithms_deep' ? selectedAlgorithm : 'all';
  const effectivePhaseType = viewMode === 'mistakes_explorer' ? selectedPhaseType : 'all';

  const fetchStatistics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        timeRange,
        algorithmId: effectiveAlgorithm,
        courseId: 'all',
        difficulty: 'all',
        phaseType: effectivePhaseType,
        instructorId: selectedInstructorId,
        locale,
      });
      const res = await fetch(`/api/admin/statistics?${params.toString()}`, {
        credentials: 'include',
      });
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          setIsAuthorized(false);
        }
        throw new Error(t('admin_stats.load_stats_err'));
      }
      const json: StatisticsResponse = await res.json();
      setIsAuthorized(true);
      setData(json);

      const list =
        json.coursesEvaluation?.allCoursesList || json.coursesEvaluation?.coursesList || [];
      if (list.length > 0) {
        setActiveCourseId((prev) =>
          prev && list.some((c) => c.courseId === prev) ? prev : list[0].courseId,
        );
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t('admin_stats.fetch_err'));
    } finally {
      setLoading(false);
    }
  }, [timeRange, effectiveAlgorithm, effectivePhaseType, selectedInstructorId, locale, t]);

  useEffect(() => {
    if (!authLoading) {
      fetchStatistics();
    }
  }, [authLoading, fetchStatistics]);

  // Derived data helpers
  const coursesList = useMemo(
    () => data?.coursesEvaluation?.allCoursesList || data?.coursesEvaluation?.coursesList || [],
    [data],
  );

  const selectedCourseObj = useMemo(
    () => coursesList.find((c) => c.courseId === activeCourseId) || coursesList[0] || null,
    [coursesList, activeCourseId],
  );

  const allStudentsRoster = useMemo(() => {
    if (
      data?.coursesEvaluation?.allStudentsRoster &&
      data.coursesEvaluation.allStudentsRoster.length > 0
    ) {
      return data.coursesEvaluation.allStudentsRoster;
    }
    return coursesList.flatMap((c) =>
      (c.studentsRoster || []).map((s) => ({
        ...s,
        courseTitle: c.title,
        courseId: c.courseId,
      })),
    );
  }, [data, coursesList]);

  const totalStrugglingStudents = useMemo(
    () => allStudentsRoster.filter((s) => s.status === 'struggling').length,
    [allStudentsRoster],
  );

  const averageCourseCompletionRate = useMemo(() => {
    if (coursesList.length === 0) return 0;
    const withStudents = coursesList.filter((c) => c.enrolledCount > 0);
    if (withStudents.length === 0) return 0;
    return Math.round(
      withStudents.reduce((acc, c) => acc + c.completionRate, 0) / withStudents.length,
    );
  }, [coursesList]);

  const normalizedHotspots = useMemo((): MistakeHotspotItem[] => {
    const raw = data?.mistakesAnalysis;
    if (!raw) return [];
    if (Array.isArray(raw)) {
      return raw.map((m, idx) => {
        const courseEnrolledCount =
          coursesList.find((c) => c.courseId === m.courseId)?.enrolledCount ?? 0;
        return {
          id: m.id || `hotspot-${idx}`,
          targetType: 'course' as const,
          targetId: m.courseId,
          targetTitle: m.courseTitle,
          phaseId: m.phaseId,
          phaseTitle: m.title || m.phaseTitle,
          phaseType: (m.sourceView as MistakeHotspotItem['phaseType']) || 'quiz',
          mistakeCount: m.mistakeCount,
          affectedStudents:
            courseEnrolledCount > 0 && m.affectedLearnersPercent > 0
              ? Math.max(1, Math.round((m.affectedLearnersPercent / 100) * courseEnrolledCount))
              : 0,
          avgRetryCount: 0,
          avgTimeOnTaskSec: m.avgHesitationSec,
          topWrongAnswers: m.sampleActual
            ? [
                {
                  answer: m.sampleActual,
                  count: m.mistakeCount,
                  reason:
                    m.description ||
                    (m.sampleExpected
                      ? t('admin_stats.expected_prefix', { val: m.sampleExpected })
                      : ''),
                },
              ]
            : [
                {
                  answer: m.phaseTitle,
                  count: m.mistakeCount,
                  reason: m.description,
                },
              ],
          errorDistribution: [],
          severity: m.mistakeCount >= 10 ? ('critical' as const) : ('moderate' as const),
          pedagogicalAction: m.recommendation,
        };
      });
    }
    return (raw.hotspots || []).map((h, idx) => ({
      ...h,
      id: h.id || `hotspot-${idx}`,
    }));
  }, [data?.mistakesAnalysis, coursesList, t]);

  const openCourseDetails = (courseId: string) => {
    setActiveCourseId(courseId);
    setViewMode('by_course');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Export CSV
  const handleExportCSV = () => {
    if (!data) return;
    const rows: string[][] = [
      [
        t('admin_stats.csv_col_type'),
        t('admin_stats.csv_col_id_course'),
        t('admin_stats.csv_col_title_student'),
        t('admin_stats.csv_col_status_diff'),
        t('admin_stats.csv_col_enrolled_progress'),
        t('admin_stats.csv_col_completion_score'),
        t('admin_stats.csv_col_mistakes'),
        t('admin_stats.csv_col_time_min'),
      ],
    ];

    coursesList.forEach((c) => {
      rows.push([
        t('admin_stats.csv_type_course'),
        c.courseId,
        c.title,
        getDifficultyLabel(c.difficulty),
        `${c.enrolledCount} ${t('admin_stats.students_unit')}`,
        t('admin_stats.csv_course_comp', { rate: c.completionRate, avg: c.avgScore }),
        `${c.totalMistakes}`,
        t('admin_stats.csv_plan_short', {
          actual: c.actualAvgMinutes,
          est: c.estimatedMinutes,
        }),
      ]);
    });

    allStudentsRoster.forEach((s) => {
      rows.push([
        t('admin_stats.csv_type_student'),
        s.courseTitle || '',
        `${s.name} (${s.email})`,
        s.status === 'completed'
          ? t('admin_stats.status_completed')
          : s.status === 'struggling'
            ? t('admin_stats.status_struggling')
            : t('admin_stats.status_in_progress'),
        `${s.progressPercent}% (${s.completedPhasesCount}/${s.totalPhasesCount})`,
        `${s.points} ${t('admin_stats.pt_unit')}`,
        `${s.totalMistakes}`,
        `${s.timeSpentMinutes}`,
      ]);
    });

    if (isAdmin) {
      (data.algorithmHesitationList || []).forEach((a) => {
        rows.push([
          t('admin_stats.csv_type_algo'),
          a.algorithmId,
          getAlgoLabel(a.algorithmId),
          t('admin_stats.csv_algo_err_rate', { rate: a.errorRate }),
          t('admin_stats.csv_algo_completed', { count: a.completedCount }),
          t('admin_stats.csv_algo_hints', { count: a.hintsUsed }),
          `${a.totalMistakes}`,
          t('admin_stats.csv_sec_per_step', { sec: a.averageHesitationSeconds }),
        ]);
      });
    }

    const sanitizeCsvCell = (value: string | number) => {
      const str = String(value ?? '');
      const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
      return `"${neutralized.replace(/"/g, '""')}"`;
    };

    const csvString = '\uFEFF' + rows.map((row) => row.map(sanitizeCsvCell).join(';')).join('\n');
    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute(
      'download',
      `algorythmics_statisztika_${new Date().toISOString().slice(0, 10)}.csv`,
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const renderPhaseIcon = (iconType: string) => {
    switch (iconType) {
      case 'quiz':
        return <HelpCircle className="w-4 h-4" />;
      case 'code':
        return <Code2 className="w-4 h-4" />;
      case 'bug':
        return <Bug className="w-4 h-4" />;
      case 'zap':
        return <Zap className="w-4 h-4" />;
      case 'compass':
        return <Compass className="w-4 h-4" />;
      case 'video':
        return <Video className="w-4 h-4" />;
      default:
        return <BookOpen className="w-4 h-4" />;
    }
  };

  if (authLoading || (loading && !data && isAuthorized === null)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#0c0c0c]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-[#269984]/30 border-t-[#269984] rounded-full animate-spin" />
          <p className="text-sm font-medium text-gray-500 dark:text-gray-400 font-montserrat">
            {t('admin_stats.checking_auth')}
          </p>
        </div>
      </div>
    );
  }

  if (isAuthorized === false) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center px-4">
        <div className="max-w-md w-full bg-white dark:bg-[#161616] border border-red-500/20 rounded-3xl p-8 text-center shadow-xl">
          <div className="w-14 h-14 rounded-2xl bg-red-500/10 text-red-500 flex items-center justify-center mx-auto mb-4">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white font-montserrat mb-2">
            {t('admin_stats.access_denied_title')}
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
            {t('admin_stats.teacher_access_denied_desc')}
          </p>
          <Link
            href="/"
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[#269984] text-white text-sm font-semibold hover:bg-[#1f7d6c] transition-colors"
          >
            {t('admin_stats.back_to_home')}
          </Link>
        </div>
      </div>
    );
  }

  const currentView = viewMode || (isAdmin ? 'platform_overview' : 'teacher_overview');

  return (
    <div className="min-h-screen bg-slate-50/70 dark:bg-[#0a0a0a] py-6 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        {/* 1. FEJLÉC, SZEREPKÖR JELZŐ ÉS GLOBÁLIS SZŰRŐK                */}
        {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        <div className="bg-white dark:bg-[#121212] border border-gray-200 dark:border-white/10 rounded-3xl p-6 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                {isAdmin ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 text-xs font-extrabold uppercase tracking-wider border border-indigo-500/20">
                    <Sparkles className="w-3.5 h-3.5" />
                    {t('admin_stats.badge_admin_center')}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#269984]/10 text-[#269984] text-xs font-extrabold uppercase tracking-wider border border-[#269984]/20">
                    <GraduationCap className="w-3.5 h-3.5" />
                    {t('admin_stats.badge_teacher_desk')}
                  </span>
                )}

                {isAdmin && selectedInstructorId !== 'all' && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 text-xs font-bold border border-amber-500/20">
                    {t('admin_stats.filtered_by_teacher')}{' '}
                    {data?.scope?.instructorsList?.find((i) => i.id === selectedInstructorId)
                      ?.name || t('admin_stats.selected_teacher')}
                    <button
                      onClick={() => setSelectedInstructorId('all')}
                      className="ml-1 underline hover:no-underline"
                    >
                      {t('admin_stats.clear_filter')}
                    </button>
                  </span>
                )}
              </div>

              <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white font-montserrat tracking-tight">
                {isAdmin
                  ? t('admin_stats.header_title_admin')
                  : t('admin_stats.header_title_teacher')}
              </h1>
              <p className="text-sm text-gray-500 dark:text-gray-400 max-w-3xl">
                {isAdmin
                  ? t('admin_stats.header_desc_admin')
                  : t('admin_stats.header_desc_teacher')}
              </p>
            </div>

            {/* Global Controls: Instructor filter (for Admin), Time range, Export, Refresh */}
            <div className="flex flex-wrap items-center gap-2.5 max-w-full">
              {isAdmin && data?.scope?.instructorsList && data.scope.instructorsList.length > 0 && (
                <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl px-3 py-2 max-w-full min-w-0">
                  <Users className="w-4 h-4 text-indigo-500 shrink-0" />
                  <select
                    value={selectedInstructorId}
                    onChange={(e) => setSelectedInstructorId(e.target.value)}
                    className="bg-transparent text-xs font-bold text-gray-800 dark:text-gray-200 focus:outline-none cursor-pointer max-w-full min-w-0 truncate"
                    title={t('admin_stats.filter_by_teacher_title')}
                  >
                    <option value="all" className="dark:bg-[#1a1a1a]">
                      {t('admin_stats.all_teachers_option')}
                    </option>
                    {data.scope.instructorsList
                      .filter((inst) => inst.id !== 'all')
                      .map((inst) => (
                        <option key={inst.id} value={inst.id} className="dark:bg-[#1a1a1a]">
                          👨‍🏫 {inst.name} (
                          {inst.role === 'admin'
                            ? t('admin_stats.role_admin')
                            : t('admin_stats.role_teacher')}
                          )
                        </option>
                      ))}
                  </select>
                </div>
              )}

              <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl px-3 py-2">
                <Clock className="w-4 h-4 text-[#269984] shrink-0" />
                <select
                  value={timeRange}
                  onChange={(e) => setTimeRange(e.target.value)}
                  className="bg-transparent text-xs font-bold text-gray-800 dark:text-gray-200 focus:outline-none cursor-pointer"
                >
                  <option value="all" className="dark:bg-[#1a1a1a]">
                    {t('admin_stats.range_all')}
                  </option>
                  <option value="7d" className="dark:bg-[#1a1a1a]">
                    {t('admin_stats.range_7d')}
                  </option>
                  <option value="30d" className="dark:bg-[#1a1a1a]">
                    {t('admin_stats.range_30d')}
                  </option>
                  <option value="90d" className="dark:bg-[#1a1a1a]">
                    {t('admin_stats.range_90d')}
                  </option>
                </select>
              </div>

              <button
                onClick={handleExportCSV}
                disabled={loading || !data}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 text-gray-700 dark:text-gray-200 text-xs font-bold hover:border-[#269984] hover:text-[#269984] transition-all disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{t('admin_stats.csv_export_btn')}</span>
              </button>

              <button
                onClick={fetchStatistics}
                disabled={loading}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#269984] text-white text-xs font-bold hover:bg-[#1f7d6c] transition-all shadow-sm disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>{t('admin_stats.refresh_btn')}</span>
              </button>
            </div>
          </div>

          {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
          {/* GLOBÁLIS AI KABALA (BUBI) FŐKAPCSOLÓ & VÉDELMI LIMITEK (ADMIN) */}
          {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
          {isAdmin && (
            <div
              className={`mt-6 p-5 rounded-2xl border-2 transition-all ${
                globalMascotEnabled
                  ? 'bg-emerald-500/[0.06] dark:bg-emerald-500/[0.08] border-emerald-500/30'
                  : 'bg-red-500/[0.06] dark:bg-red-500/[0.08] border-red-500/30'
              }`}
            >
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                <div className="flex items-start gap-4">
                  <div
                    className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 text-2xl shadow-sm ${
                      globalMascotEnabled ? 'bg-[#269984] text-white' : 'bg-red-500 text-white'
                    }`}
                  >
                    🤖
                  </div>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="text-base sm:text-lg font-extrabold text-gray-900 dark:text-white font-montserrat">
                        {t('admin_stats.ai_master_title')}
                      </h2>
                      <span
                        className={`px-3 py-0.5 rounded-full text-xs font-black uppercase tracking-wider ${
                          globalMascotEnabled
                            ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                            : 'bg-red-500/20 text-red-700 dark:text-red-300 border border-red-500/30'
                        }`}
                      >
                        {globalMascotEnabled
                          ? t('admin_stats.ai_status_active')
                          : t('admin_stats.ai_status_disabled')}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-300 max-w-3xl">
                      {globalMascotEnabled
                        ? t('admin_stats.ai_master_desc_on', {
                            day: mascotMaxMessagesPerDay || 30,
                            phase: mascotMaxMessagesPerPhase || 5,
                            cooldown: mascotCooldownSeconds,
                          })
                        : t('admin_stats.ai_master_desc_off')}
                    </p>
                    {aiStatusMsg && (
                      <p className="text-xs font-bold text-[#269984] dark:text-emerald-400 pt-1">
                        {aiStatusMsg}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowAiLimitsPanel((v) => !v)}
                    className="px-4 py-3 rounded-xl bg-white dark:bg-white/10 border border-gray-200 dark:border-white/15 text-xs font-extrabold text-gray-800 dark:text-gray-100 hover:border-[#269984] transition-all"
                  >
                    {t('admin_stats.ai_limits_btn', {
                      day: mascotMaxMessagesPerDay || 30,
                      phase: mascotMaxMessagesPerPhase || 5,
                    })}
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleGlobalMascot}
                    disabled={aiSaving}
                    aria-pressed={globalMascotEnabled}
                    className={`relative inline-flex items-center gap-3 px-6 py-3.5 rounded-2xl text-xs sm:text-sm font-black uppercase tracking-wider text-white shadow-lg transition-all active:scale-95 disabled:opacity-60 cursor-pointer ${
                      globalMascotEnabled
                        ? 'bg-red-600 hover:bg-red-700 shadow-red-600/25'
                        : 'bg-[#269984] hover:bg-[#1f7d6c] shadow-[#269984]/25'
                    }`}
                  >
                    <span
                      className={`w-3 h-3 rounded-full ${
                        globalMascotEnabled ? 'bg-red-200' : 'bg-emerald-200 animate-pulse'
                      }`}
                    />
                    <span>
                      {aiSaving
                        ? t('admin_stats.ai_saving')
                        : globalMascotEnabled
                          ? t('admin_stats.ai_turn_off')
                          : t('admin_stats.ai_turn_on')}
                    </span>
                  </button>
                </div>
              </div>

              {showAiLimitsPanel && (
                <form
                  onSubmit={handleSaveAiLimits}
                  className="mt-4 pt-4 border-t border-gray-200/70 dark:border-white/10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
                >
                  <div>
                    <label className="block text-[11px] font-extrabold uppercase tracking-wider text-gray-600 dark:text-gray-300 mb-1">
                      {t('admin_stats.ai_label_daily')}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={500}
                      value={mascotMaxMessagesPerDay}
                      onChange={(e) => {
                        const raw = e.target.value;
                        if (raw === '') {
                          setMascotMaxMessagesPerDay('');
                        } else {
                          const v = Number(raw);
                          if (Number.isFinite(v)) setMascotMaxMessagesPerDay(v);
                        }
                      }}
                      onBlur={() => {
                        if (mascotMaxMessagesPerDay === '' || mascotMaxMessagesPerDay < 1) {
                          setMascotMaxMessagesPerDay(30);
                        } else if (mascotMaxMessagesPerDay > 500) {
                          setMascotMaxMessagesPerDay(500);
                        }
                      }}
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1a1a1a] border border-gray-200 dark:border-white/15 text-xs font-bold text-gray-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-extrabold uppercase tracking-wider text-gray-600 dark:text-gray-300 mb-1">
                      {t('admin_stats.ai_label_phase')}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={mascotMaxMessagesPerPhase}
                      onChange={(e) => {
                        const raw = e.target.value;
                        if (raw === '') {
                          setMascotMaxMessagesPerPhase('');
                        } else {
                          const v = Number(raw);
                          if (Number.isFinite(v)) setMascotMaxMessagesPerPhase(v);
                        }
                      }}
                      onBlur={() => {
                        if (mascotMaxMessagesPerPhase === '' || mascotMaxMessagesPerPhase < 1) {
                          setMascotMaxMessagesPerPhase(5);
                        } else if (mascotMaxMessagesPerPhase > 50) {
                          setMascotMaxMessagesPerPhase(50);
                        }
                      }}
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1a1a1a] border border-gray-200 dark:border-white/15 text-xs font-bold text-gray-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-extrabold uppercase tracking-wider text-gray-600 dark:text-gray-300 mb-1">
                      {t('admin_stats.ai_label_cooldown')}
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={120}
                      value={mascotCooldownSeconds}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setMascotCooldownSeconds(
                          Number.isFinite(v) ? Math.max(0, Math.min(120, v)) : 0,
                        );
                      }}
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1a1a1a] border border-gray-200 dark:border-white/15 text-xs font-bold text-gray-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-extrabold uppercase tracking-wider text-gray-600 dark:text-gray-300 mb-1">
                      {t('admin_stats.ai_label_model')}
                    </label>
                    <input
                      type="text"
                      value={aiModel}
                      onChange={(e) => setAiModel(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1a1a1a] border border-gray-200 dark:border-white/15 text-xs font-bold text-gray-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <button
                      type="submit"
                      disabled={aiSaving}
                      className="w-full px-4 py-2.5 rounded-xl bg-[#269984] hover:bg-[#1f7d6c] text-white text-xs font-black uppercase tracking-wider shadow-sm transition-all disabled:opacity-50"
                    >
                      {aiSaving ? t('admin_stats.ai_saving') : t('admin_stats.ai_save_limits_btn')}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
          {/* FŐ NAVIGÁCIÓS NÉZETVÁLTÓ (SZEREPKÖRRE SZABOTT)               */}
          {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
          <div className="mt-6 pt-5 border-t border-gray-100 dark:border-white/10">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              {/* 1. ADMIN NAGY ÁTTEKINTÉS (Kurzusok + Algoritmusok) */}
              {isAdmin && (
                <button
                  onClick={() => setViewMode('platform_overview')}
                  className={`flex items-center gap-3 p-3.5 rounded-2xl border text-left transition-all ${
                    currentView === 'platform_overview'
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-600/20'
                      : 'bg-slate-50/80 dark:bg-white/[0.03] border-gray-200 dark:border-white/10 text-gray-700 dark:text-gray-300 hover:border-indigo-500/40'
                  }`}
                >
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      currentView === 'platform_overview'
                        ? 'bg-white/20 text-white'
                        : 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400'
                    }`}
                  >
                    <LayoutGrid className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold truncate">
                      {t('admin_stats.nav_overview_title')}
                    </div>
                    <div
                      className={`text-[10px] truncate ${
                        currentView === 'platform_overview'
                          ? 'text-indigo-100'
                          : 'text-gray-500 dark:text-gray-400'
                      }`}
                    >
                      {t('admin_stats.nav_overview_sub')}
                    </div>
                  </div>
                </button>
              )}

              {/* 2. ÁLTALÁNOS KURZUS ÁTTEKINTÉS (Tanároknak az 1. fő nézet) */}
              <button
                onClick={() => setViewMode('teacher_overview')}
                className={`flex items-center gap-3 p-3.5 rounded-2xl border text-left transition-all ${
                  currentView === 'teacher_overview'
                    ? 'bg-[#269984] text-white border-[#269984] shadow-md shadow-[#269984]/20'
                    : 'bg-slate-50/80 dark:bg-white/[0.03] border-gray-200 dark:border-white/10 text-gray-700 dark:text-gray-300 hover:border-[#269984]/40'
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    currentView === 'teacher_overview'
                      ? 'bg-white/20 text-white'
                      : 'bg-[#269984]/10 text-[#269984]'
                  }`}
                >
                  <BarChart3 className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold truncate">
                    {isAdmin
                      ? t('admin_stats.nav_courses_title_admin')
                      : t('admin_stats.nav_courses_title_teacher')}
                  </div>
                  <div
                    className={`text-[10px] truncate ${
                      currentView === 'teacher_overview'
                        ? 'text-emerald-100'
                        : 'text-gray-500 dark:text-gray-400'
                    }`}
                  >
                    {t('admin_stats.nav_courses_sub')}
                  </div>
                </div>
              </button>

              {/* 3. KURZUSOKKÉNTI RÉSZLETES NÉZET */}
              <button
                onClick={() => setViewMode('by_course')}
                className={`flex items-center gap-3 p-3.5 rounded-2xl border text-left transition-all ${
                  currentView === 'by_course'
                    ? 'bg-[#269984] text-white border-[#269984] shadow-md shadow-[#269984]/20'
                    : 'bg-slate-50/80 dark:bg-white/[0.03] border-gray-200 dark:border-white/10 text-gray-700 dark:text-gray-300 hover:border-[#269984]/40'
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    currentView === 'by_course'
                      ? 'bg-white/20 text-white'
                      : 'bg-teal-500/10 text-teal-600 dark:text-teal-400'
                  }`}
                >
                  <BookOpen className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold truncate">
                    {isAdmin
                      ? t('admin_stats.nav_by_course_title_admin')
                      : t('admin_stats.nav_by_course_title_teacher')}
                  </div>
                  <div
                    className={`text-[10px] truncate ${
                      currentView === 'by_course'
                        ? 'text-emerald-100'
                        : 'text-gray-500 dark:text-gray-400'
                    }`}
                  >
                    {t('admin_stats.nav_by_course_sub')}
                  </div>
                </div>
              </button>

              {/* 4. SIMA ALGORITMUSOK MÉLYELEMZÉSE (Adminoknak kiemelt, vagy tanároknak is elérhető) */}
              {isAdmin && (
                <button
                  onClick={() => setViewMode('algorithms_deep')}
                  className={`flex items-center gap-3 p-3.5 rounded-2xl border text-left transition-all ${
                    currentView === 'algorithms_deep'
                      ? 'bg-purple-600 text-white border-purple-600 shadow-md shadow-purple-600/20'
                      : 'bg-slate-50/80 dark:bg-white/[0.03] border-gray-200 dark:border-white/10 text-gray-700 dark:text-gray-300 hover:border-purple-500/40'
                  }`}
                >
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      currentView === 'algorithms_deep'
                        ? 'bg-white/20 text-white'
                        : 'bg-purple-500/10 text-purple-600 dark:text-purple-400'
                    }`}
                  >
                    <Zap className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold truncate">
                      {t('admin_stats.nav_algos_title')}
                    </div>
                    <div
                      className={`text-[10px] truncate ${
                        currentView === 'algorithms_deep'
                          ? 'text-purple-100'
                          : 'text-gray-500 dark:text-gray-400'
                      }`}
                    >
                      {t('admin_stats.nav_algos_sub')}
                    </div>
                  </div>
                </button>
              )}

              {/* 5. HIBAGÓCOK & DIÁK KERESŐ */}
              <button
                onClick={() => setViewMode('mistakes_explorer')}
                className={`flex items-center gap-3 p-3.5 rounded-2xl border text-left transition-all ${
                  currentView === 'mistakes_explorer'
                    ? 'bg-rose-600 text-white border-rose-600 shadow-md shadow-rose-600/20'
                    : 'bg-slate-50/80 dark:bg-white/[0.03] border-gray-200 dark:border-white/10 text-gray-700 dark:text-gray-300 hover:border-rose-500/40'
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    currentView === 'mistakes_explorer'
                      ? 'bg-white/20 text-white'
                      : 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                  }`}
                >
                  <Flame className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold truncate">
                    {isAdmin
                      ? t('admin_stats.nav_mistakes_title_admin')
                      : t('admin_stats.nav_mistakes_title_teacher')}
                  </div>
                  <div
                    className={`text-[10px] truncate ${
                      currentView === 'mistakes_explorer'
                        ? 'text-rose-100'
                        : 'text-gray-500 dark:text-gray-400'
                    }`}
                  >
                    {t('admin_stats.nav_mistakes_sub')}
                  </div>
                </div>
              </button>
            </div>
          </div>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 p-4 rounded-2xl text-sm flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        {/* VIEW 1: ADMIN NAGY ÁTTEKINTÉS (KURZUSOK ÉS ALGORITMUSOK EGYÜTT) */}
        {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        {currentView === 'platform_overview' && (
          <div className="space-y-6 animate-in fade-in duration-200">
            {/* 6 Executive KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {/* 1. Total Platform Learners */}
              <div className="bg-white dark:bg-[#121212] border border-gray-200 dark:border-white/10 rounded-2xl p-5 shadow-sm">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-gray-400">
                    {t('admin_stats.kpi_platform_learners')}
                  </span>
                  <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                    <Users className="w-5 h-5" />
                  </div>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold text-gray-900 dark:text-white font-montserrat">
                    {loading
                      ? '...'
                      : data?.kpis?.platformLearnersCount || data?.kpis?.activeLearnersCount || 0}
                  </span>
                  <span className="text-xs font-semibold text-gray-500">
                    {t('admin_stats.unique_students')}
                  </span>
                </div>
                <div className="mt-3 pt-2.5 border-t border-gray-100 dark:border-white/5 flex items-center justify-between text-xs text-gray-500">
                  <span>
                    {t('admin_stats.kpi_on_courses')}{' '}
                    <strong className="text-gray-800 dark:text-gray-200">
                      {data?.kpis?.activeLearnersCount ?? 0} {t('admin_stats.students_unit')}
                    </strong>
                  </span>
                  <span>
                    {t('admin_stats.kpi_on_algos')}{' '}
                    <strong className="text-gray-800 dark:text-gray-200">
                      {data?.kpis?.algorithmLearnersCount ?? 0} {t('admin_stats.students_unit')}
                    </strong>
                  </span>
                </div>
              </div>

              {/* 2. Combined Completions (Courses + Algorithms) */}
              <div className="bg-white dark:bg-[#121212] border border-gray-200 dark:border-white/10 rounded-2xl p-5 shadow-sm">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-gray-400">
                    {t('admin_stats.kpi_combined_completions')}
                  </span>
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold text-emerald-600 dark:text-emerald-400 font-montserrat">
                    {loading
                      ? '...'
                      : (data?.kpis?.totalCoursesCompleted ?? 0) +
                        (data?.kpis?.totalAlgorithmsCompleted ?? 0)}
                  </span>
                  <span className="text-xs font-semibold text-gray-500">
                    {t('admin_stats.completed_modules')}
                  </span>
                </div>
                <div className="mt-3 pt-2.5 border-t border-gray-100 dark:border-white/5 flex items-center justify-between text-xs text-gray-500">
                  <span>
                    {t('admin_stats.kpi_courses_label')}{' '}
                    <strong className="text-emerald-600 dark:text-emerald-400">
                      {data?.kpis?.totalCoursesCompleted ?? 0} {t('admin_stats.pcs_unit')}
                    </strong>
                  </span>
                  <span>
                    {t('admin_stats.kpi_standalone_algos')}{' '}
                    <strong className="text-purple-600 dark:text-purple-400">
                      {data?.kpis?.totalAlgorithmsCompleted ?? 0} {t('admin_stats.pcs_unit')}
                    </strong>
                  </span>
                </div>
              </div>

              {/* 3. Total Learning Time & Hesitation */}
              <div className="bg-white dark:bg-[#121212] border border-gray-200 dark:border-white/10 rounded-2xl p-5 shadow-sm">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-gray-400">
                    {t('admin_stats.kpi_learning_thinking_time')}
                  </span>
                  <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                    <Clock className="w-5 h-5" />
                  </div>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold text-gray-900 dark:text-white font-montserrat">
                    {loading
                      ? '...'
                      : data?.kpis?.formattedTotalTime ||
                        `${data?.kpis?.totalRecordedHours ?? 0} ${t('admin_stats.hours_unit')}`}
                  </span>
                </div>
                <div className="mt-3 pt-2.5 border-t border-gray-100 dark:border-white/5 flex items-center justify-between text-xs text-gray-500">
                  <span>
                    {t('admin_stats.kpi_avg_reaction')}{' '}
                    <strong className="text-gray-800 dark:text-gray-200">
                      {t('admin_stats.csv_sec_per_step', {
                        sec: data?.kpis?.avgHesitationSeconds ?? 0,
                      })}
                    </strong>
                  </span>
                  <span>
                    {t('admin_stats.kpi_post_error_slowdown')}{' '}
                    <strong className="text-purple-600">
                      {(() => {
                        const pes = data?.pedagogy?.pesSlowdownPercentage ?? 0;
                        return `${pes > 0 ? '+' : ''}${pes}%`;
                      })()}
                    </strong>
                  </span>
                </div>
              </div>

              {/* 4. Error Rate & Critical Hotspots */}
              <div className="bg-white dark:bg-[#121212] border border-gray-200 dark:border-white/10 rounded-2xl p-5 shadow-sm">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-gray-400">
                    {t('admin_stats.kpi_avg_error_hotspots')}
                  </span>
                  <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold text-rose-600 dark:text-rose-400 font-montserrat">
                    {loading ? '...' : `${data?.kpis?.avgErrorRatePercent ?? 0}%`}
                  </span>
                  <span className="text-xs font-semibold text-gray-500">
                    {t('admin_stats.recorded_mistakes_paren', {
                      count: data?.kpis?.totalMistakesRecorded ?? 0,
                    })}
                  </span>
                </div>
                <div className="mt-3 pt-2.5 border-t border-gray-100 dark:border-white/5 flex items-center justify-between text-xs text-gray-500">
                  <span>
                    {t('admin_stats.kpi_identified_hotspots')}{' '}
                    <strong className="text-rose-600">
                      {normalizedHotspots.length} {t('admin_stats.pcs_unit')}
                    </strong>
                  </span>
                  <span>
                    {t('admin_stats.kpi_struggling_students')}{' '}
                    <strong className="text-amber-600">
                      {totalStrugglingStudents} {t('admin_stats.students_unit')}
                    </strong>
                  </span>
                </div>
              </div>

              {/* 5. Video Pedagogical Effect */}
              <div className="bg-white dark:bg-[#121212] border border-gray-200 dark:border-white/10 rounded-2xl p-5 shadow-sm">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-gray-400">
                    {t('admin_stats.kpi_video_effect')}
                  </span>
                  <div className="w-10 h-10 rounded-xl bg-[#269984]/10 text-[#269984] flex items-center justify-center">
                    <Video className="w-5 h-5" />
                  </div>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold text-[#269984] font-montserrat">
                    {loading
                      ? '...'
                      : (() => {
                          const v = data?.pedagogy?.videoErrorReductionPercent ?? 0;
                          return v > 0 ? `${v}%` : v < 0 ? `+${Math.abs(v)}%` : '0%';
                        })()}
                  </span>
                  <span className="text-xs font-semibold text-gray-500">
                    {t('admin_stats.fewer_errors')}
                  </span>
                </div>
                <div className="mt-3 pt-2.5 border-t border-gray-100 dark:border-white/5 flex items-center justify-between text-xs text-gray-500">
                  <span>
                    {t('admin_stats.with_video_label')}{' '}
                    <strong className="text-emerald-600">
                      {data?.pedagogy?.avgMistakesWithVideo ?? 0} {t('admin_stats.errors_word')}
                    </strong>
                  </span>
                  <span>
                    {t('admin_stats.without_video_label')}{' '}
                    <strong className="text-rose-600">
                      {data?.pedagogy?.avgMistakesWithoutVideo ?? 0} {t('admin_stats.errors_word')}
                    </strong>
                  </span>
                </div>
              </div>

              {/* 6. Self-Correction & Retry Success */}
              <div className="bg-white dark:bg-[#121212] border border-gray-200 dark:border-white/10 rounded-2xl p-5 shadow-sm">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-gray-400">
                    {t('admin_stats.kpi_self_correction')}
                  </span>
                  <div className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center">
                    <Brain className="w-5 h-5" />
                  </div>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold text-purple-600 dark:text-purple-400 font-montserrat">
                    {loading ? '...' : `${data?.pedagogy?.retrySuccessRate ?? 0}%`}
                  </span>
                  <span className="text-xs font-semibold text-gray-500">
                    {t('admin_stats.successful_self_correction')}
                  </span>
                </div>
                <div className="mt-3 pt-2.5 border-t border-gray-100 dark:border-white/5 flex items-center justify-between text-xs text-gray-500">
                  <span>
                    {t('admin_stats.first_try_correct')}{' '}
                    <strong className="text-gray-800 dark:text-gray-200">
                      {(data?.kpis?.activeLearnersCount ?? 0) > 0 ||
                      (data?.kpis?.totalMistakesRecorded ?? 0) > 0
                        ? Math.max(0, 100 - (data?.kpis?.avgErrorRatePercent ?? 0))
                        : 0}
                      %
                    </strong>
                  </span>
                  <span>
                    {t('admin_stats.recorded_mistake_label')}{' '}
                    <strong className="text-gray-800 dark:text-gray-200">
                      {data?.kpis?.totalMistakesRecorded ?? 0} {t('admin_stats.pcs_unit')}
                    </strong>
                  </span>
                </div>
              </div>
            </div>

            {/* Daily Activity & Accuracy Timeline Chart */}
            {data?.timelineTrends && data.timelineTrends.length > 0 && (
              <ActivityTimelineChart data={data.timelineTrends} />
            )}

            {/* SIDE-BY-SIDE: KURZUSOK ÁTTEKINTÉSE + SIMA ALGORITMUSOK ÁTTEKINTÉSE */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* LEFT (7 cols): ALL COURSES SUMMARY */}
              <div className="lg:col-span-7 bg-white dark:bg-[#121212] border border-gray-200 dark:border-white/10 rounded-3xl p-6 shadow-sm flex flex-col justify-between space-y-5">
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#269984]">
                        {t('admin_stats.pillar1_label', { count: coursesList.length })}
                      </span>
                      <h2 className="text-lg font-extrabold text-gray-900 dark:text-white font-montserrat flex items-center gap-2">
                        <BookOpen className="w-5 h-5 text-[#269984]" />
                        <span>{t('admin_stats.courses_perf_title')}</span>
                      </h2>
                    </div>
                    <button
                      onClick={() => setViewMode('by_course')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#269984]/10 text-[#269984] text-xs font-bold hover:bg-[#269984] hover:text-white transition-all"
                    >
                      <span>{t('admin_stats.courses_detail_btn')}</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  {coursesList.length === 0 ? (
                    <div className="p-8 text-center text-sm text-gray-500 border border-dashed border-gray-200 dark:border-white/10 rounded-2xl">
                      {t('admin_stats.no_courses_yet')}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {coursesList.map((course) => {
                        const struggling =
                          course.strugglingCount ??
                          (course.studentsRoster || []).filter((s) => s.status === 'struggling')
                            .length;
                        return (
                          <div
                            key={course.courseId}
                            onClick={() => openCourseDetails(course.courseId)}
                            className="group p-4 rounded-2xl bg-slate-50/70 dark:bg-white/[0.02] border border-gray-200/80 dark:border-white/10 hover:border-[#269984] transition-all cursor-pointer"
                          >
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2.5">
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-bold text-sm text-gray-900 dark:text-white group-hover:text-[#269984] transition-colors">
                                    {course.title}
                                  </span>
                                  <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-gray-200/70 dark:bg-white/10 text-gray-700 dark:text-gray-300">
                                    {getDifficultyLabel(course.difficulty)}
                                  </span>
                                  {course.instructorName && (
                                    <span className="text-[11px] text-gray-500 dark:text-gray-400 font-medium">
                                      • 👨‍🏫 {course.instructorName}
                                    </span>
                                  )}
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                {struggling > 0 && (
                                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                                    {t('admin_stats.struggling_badge', { count: struggling })}
                                  </span>
                                )}
                                <span className="inline-flex items-center gap-1 text-xs font-bold text-[#269984] group-hover:translate-x-0.5 transition-transform">
                                  {t('admin_stats.analyze_cta')}{' '}
                                  <ArrowUpRight className="w-3.5 h-3.5" />
                                </span>
                              </div>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                              <div>
                                <span className="text-gray-400 block text-[10px]">
                                  {t('admin_stats.enrolled_done_col')}
                                </span>
                                <span className="font-extrabold text-gray-800 dark:text-gray-200">
                                  {course.enrolledCount} {t('admin_stats.students_unit')} /{' '}
                                  {course.completedCount} {t('admin_stats.students_unit')}
                                </span>
                              </div>
                              <div>
                                <span className="text-gray-400 block text-[10px]">
                                  {t('admin_stats.completion_rate_col')}
                                </span>
                                <div className="flex items-center gap-2 mt-0.5">
                                  <div className="w-16 h-2 bg-gray-200 dark:bg-white/10 rounded-full overflow-hidden">
                                    <div
                                      className="h-full bg-[#269984] rounded-full"
                                      style={{ width: `${course.completionRate}%` }}
                                    />
                                  </div>
                                  <span className="font-extrabold text-[#269984]">
                                    {course.completionRate}%
                                  </span>
                                </div>
                              </div>
                              <div>
                                <span className="text-gray-400 block text-[10px]">
                                  {t('admin_stats.time_plan_actual_col')}
                                </span>
                                <span className="font-bold text-gray-700 dark:text-gray-300">
                                  {course.estimatedMinutes}
                                  {t('admin_stats.min_short')} → {course.actualAvgMinutes}
                                  {t('admin_stats.min_short')}
                                </span>
                              </div>
                              <div>
                                <span className="text-gray-400 block text-[10px]">
                                  {t('admin_stats.mistakes_quality_col')}
                                </span>
                                <span className="font-bold text-gray-800 dark:text-gray-200">
                                  <span className="text-rose-500">
                                    {t('admin_stats.errors_count_short', {
                                      count: course.totalMistakes,
                                    })}
                                  </span>{' '}
                                  • {course.qualityIndex}/100
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-gray-100 dark:border-white/5 flex items-center justify-between text-xs text-gray-500">
                  <span>{t('admin_stats.click_course_hint')}</span>
                  <button
                    onClick={() => setViewMode('teacher_overview')}
                    className="font-bold text-[#269984] hover:underline"
                  >
                    {t('admin_stats.open_all_students_btn')}
                  </button>
                </div>
              </div>

              {/* RIGHT (5 cols): STANDALONE ALGORITHMS HEATMAP SUMMARY */}
              <div className="lg:col-span-5 bg-white dark:bg-[#121212] border border-gray-200 dark:border-white/10 rounded-3xl p-6 shadow-sm flex flex-col justify-between space-y-5">
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-purple-600 dark:text-purple-400">
                        {t('admin_stats.pillar2_label', {
                          count: data?.algorithmHesitationList?.length || 0,
                        })}
                      </span>
                      <h2 className="text-lg font-extrabold text-gray-900 dark:text-white font-montserrat flex items-center gap-2">
                        <Zap className="w-5 h-5 text-purple-500" />
                        <span>{t('admin_stats.algo_ranking_title')}</span>
                      </h2>
                    </div>
                    <button
                      onClick={() => setViewMode('algorithms_deep')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 text-xs font-bold hover:bg-purple-600 hover:text-white transition-all"
                    >
                      <span>{t('admin_stats.algo_detail_btn')}</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {(data?.algorithmHesitationList || []).slice(0, 7).map((algo) => {
                      const isHard = algo.errorRate >= 35;
                      const isMed = algo.errorRate >= 20 && algo.errorRate < 35;
                      return (
                        <div
                          key={algo.algorithmId}
                          onClick={() => {
                            setSelectedAlgorithm(algo.algorithmId);
                            setViewMode('algorithms_deep');
                          }}
                          className="p-3.5 rounded-2xl bg-slate-50/70 dark:bg-white/[0.02] border border-gray-200/80 dark:border-white/10 hover:border-purple-500/50 transition-all cursor-pointer"
                        >
                          <div className="flex items-center justify-between text-xs mb-1.5">
                            <span className="font-bold text-gray-900 dark:text-white truncate">
                              {getAlgoLabel(algo.algorithmId)}
                            </span>
                            <span
                              className={`font-extrabold ${
                                isHard
                                  ? 'text-rose-500'
                                  : isMed
                                    ? 'text-amber-500'
                                    : 'text-emerald-500'
                              }`}
                            >
                              {t('admin_stats.algo_err_rate_inline', { rate: algo.errorRate })}
                            </span>
                          </div>
                          <div className="w-full h-2 bg-gray-200 dark:bg-white/10 rounded-full overflow-hidden mb-2">
                            <div
                              className={`h-full rounded-full ${
                                isHard ? 'bg-rose-500' : isMed ? 'bg-amber-500' : 'bg-emerald-500'
                              }`}
                              style={{ width: `${Math.max(6, algo.errorRate)}%` }}
                            />
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-gray-500">
                            <span>
                              ⏱️{' '}
                              {t('admin_stats.csv_sec_per_step', {
                                sec: algo.averageHesitationSeconds,
                              })}
                            </span>
                            <span>
                              ❌{' '}
                              {t('admin_stats.errors_count_short', { count: algo.totalMistakes })}
                            </span>
                            <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                              {t('admin_stats.algo_completed_inline', {
                                count: algo.completedCount,
                              })}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-3 border-t border-gray-100 dark:border-white/5 flex items-center justify-between text-xs text-gray-500">
                  <span>{t('admin_stats.click_algo_hint')}</span>
                  <Link
                    href="/admin-statistics/algorithms"
                    className="font-bold text-purple-600 dark:text-purple-400 hover:underline"
                  >
                    {t('admin_stats.dedicated_algo_page_btn')}
                  </Link>
                </div>
              </div>
            </div>

            {/* BOTTOM ROW OF PLATFORM OVERVIEW: SEARCH ANALYTICS & METACOGNITION */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Search Analytics & 0-Result Curriculum Gaps */}
              <div className="bg-white dark:bg-[#121212] border border-gray-200 dark:border-white/10 rounded-3xl p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-extrabold text-gray-900 dark:text-white font-montserrat flex items-center gap-2">
                      <Search className="w-5 h-5 text-[#269984]" />
                      <span>{t('admin_stats.search_trends_title')}</span>
                    </h3>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {t('admin_stats.search_trends_subtitle')}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.02] border border-gray-200/60 dark:border-white/5 space-y-2.5">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-gray-500 block">
                      {t('admin_stats.top_searches_short')}
                    </span>
                    {(data?.searchAnalytics?.topSearches || []).length === 0 ? (
                      <p className="text-xs text-gray-400">{t('admin_stats.no_search_recorded')}</p>
                    ) : (
                      (data?.searchAnalytics?.topSearches || []).slice(0, 5).map((item, i) => (
                        <div key={i} className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-gray-800 dark:text-gray-200 truncate">
                            “{item.query}”
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-[#269984]/10 text-[#269984] font-bold">
                            {item.count}x
                          </span>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="p-4 rounded-2xl bg-rose-500/[0.04] border border-rose-500/20 space-y-2.5">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-rose-600 dark:text-rose-400 block">
                      {t('admin_stats.zero_searches_short')}
                    </span>
                    {(data?.searchAnalytics?.zeroResultSearches || []).length === 0 ? (
                      <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                        {t('admin_stats.all_searches_had_results')}
                      </p>
                    ) : (
                      (data?.searchAnalytics?.zeroResultSearches || [])
                        .slice(0, 5)
                        .map((item, i) => (
                          <div key={i} className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-gray-800 dark:text-gray-200 truncate">
                              “{item.query}”
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-600 dark:text-rose-400 font-bold">
                              {t('admin_stats.zero_results_badge', { count: item.count })}
                            </span>
                          </div>
                        ))
                    )}
                  </div>
                </div>
              </div>

              {/* Confidence Matrix */}
              <div className="bg-white dark:bg-[#121212] border border-gray-200 dark:border-white/10 rounded-3xl p-6 shadow-sm space-y-4">
                <div>
                  <h3 className="text-base font-extrabold text-gray-900 dark:text-white font-montserrat flex items-center gap-2">
                    <Target className="w-5 h-5 text-indigo-500" />
                    <span>{t('admin_stats.confidence_matrix_title')}</span>
                  </h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    {t('admin_stats.confidence_matrix_subtitle')}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20">
                    <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 block">
                      {t('admin_stats.matrix_mastery')}
                    </span>
                    <span className="text-2xl font-black text-emerald-600 dark:text-emerald-400 font-montserrat">
                      {data?.pedagogy?.confidenceMatrix?.mastery ?? 0}%
                    </span>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/20">
                    <span className="text-[11px] font-bold text-rose-700 dark:text-rose-300 block">
                      {t('admin_stats.matrix_overconfidence')}
                    </span>
                    <span className="text-2xl font-black text-rose-600 dark:text-rose-400 font-montserrat">
                      {data?.pedagogy?.confidenceMatrix?.overconfidence ?? 0}%
                    </span>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20">
                    <span className="text-[11px] font-bold text-amber-700 dark:text-amber-300 block">
                      {t('admin_stats.matrix_hesitant')}
                    </span>
                    <span className="text-2xl font-black text-amber-600 dark:text-amber-400 font-montserrat">
                      {data?.pedagogy?.confidenceMatrix?.hesitant ?? 0}%
                    </span>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-slate-500/10 border border-slate-500/20">
                    <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 block">
                      {t('admin_stats.matrix_recognized_gap')}
                    </span>
                    <span className="text-2xl font-black text-slate-600 dark:text-slate-400 font-montserrat">
                      {data?.pedagogy?.confidenceMatrix?.recognizedGap ?? 0}%
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Pedagogical Competency Radar & Weekly Hourly Activity Heatmap */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {data?.competencyRadar && data.competencyRadar.length > 0 && (
                <div className="lg:col-span-6">
                  <SkillRadarChart data={data.competencyRadar} />
                </div>
              )}
              {data?.hourlyHeatmap && data.hourlyHeatmap.length > 0 && (
                <div className="lg:col-span-6">
                  <HourlyActivityHeatmap data={data.hourlyHeatmap} />
                </div>
              )}
            </div>
          </div>
        )}

        {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        {/* VIEW 2: ÁLTALÁNOS TANÁRI / KURZUS ÁTTEKINTÉS (MINDEN KURZUS)   */}
        {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        {currentView === 'teacher_overview' && (
          <div className="space-y-6 animate-in fade-in duration-200">
            {/* 4 Focused Teacher KPIs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white dark:bg-[#121212] border border-gray-200 dark:border-white/10 rounded-2xl p-5 shadow-sm">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-gray-400">
                    {t('admin_stats.teacher_kpi_enrolled')}
                  </span>
                  <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center">
                    <Users className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-3xl font-extrabold text-gray-900 dark:text-white font-montserrat">
                  {loading ? '...' : (data?.kpis?.activeLearnersCount ?? 0)}{' '}
                  {t('admin_stats.students_unit')}
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  {t('admin_stats.across_courses', { count: coursesList.length })}
                </p>
              </div>

              <div className="bg-white dark:bg-[#121212] border border-gray-200 dark:border-white/10 rounded-2xl p-5 shadow-sm">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-gray-400">
                    {t('admin_stats.teacher_kpi_completions')}
                  </span>
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold text-emerald-600 dark:text-emerald-400 font-montserrat">
                    {loading ? '...' : (data?.kpis?.totalCoursesCompleted ?? 0)}{' '}
                    {t('admin_stats.pcs_unit')}
                  </span>
                  <span className="text-xs font-bold text-emerald-600">
                    {t('admin_stats.avg_pct_paren', { pct: averageCourseCompletionRate })}
                  </span>
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  {t('admin_stats.teacher_kpi_completions_sub')}
                </p>
              </div>

              <div className="bg-white dark:bg-[#121212] border border-gray-200 dark:border-white/10 rounded-2xl p-5 shadow-sm">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-gray-400">
                    {t('admin_stats.teacher_kpi_struggling')}
                  </span>
                  <div className="w-9 h-9 rounded-xl bg-rose-500/10 text-rose-500 flex items-center justify-center">
                    <AlertTriangle className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-3xl font-extrabold text-rose-600 dark:text-rose-400 font-montserrat">
                  {loading ? '...' : totalStrugglingStudents} {t('admin_stats.students_word')}
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  {t('admin_stats.teacher_kpi_struggling_sub')}
                </p>
              </div>

              <div className="bg-white dark:bg-[#121212] border border-gray-200 dark:border-white/10 rounded-2xl p-5 shadow-sm">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-gray-400">
                    {t('admin_stats.teacher_kpi_time')}
                  </span>
                  <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
                    <Clock className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-3xl font-extrabold text-gray-900 dark:text-white font-montserrat">
                  {loading
                    ? '...'
                    : data?.kpis?.formattedTotalTime ||
                      `${data?.kpis?.totalRecordedHours ?? 0} ${t('admin_stats.hours_unit')}`}
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  {t('admin_stats.total_mistakes_inline')}{' '}
                  <strong>{data?.kpis?.totalMistakesRecorded ?? 0}</strong>
                </p>
              </div>
            </div>

            {/* COURSES OVERVIEW CARDS / TABLE (CLICK TO DRILL DOWN INTO A COURSE) */}
            <div className="bg-white dark:bg-[#121212] border border-gray-200 dark:border-white/10 rounded-3xl p-6 sm:p-8 shadow-sm space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-[#269984]">
                    {t('admin_stats.courses_table_eyebrow')}
                  </span>
                  <h2 className="text-xl font-extrabold text-gray-900 dark:text-white font-montserrat mt-0.5">
                    {t('admin_stats.courses_table_title')}
                  </h2>
                </div>
                <button
                  onClick={() => setViewMode('by_course')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#269984] text-white text-xs font-bold hover:bg-[#1f7d6c] transition-all shrink-0"
                >
                  <BookOpen className="w-4 h-4" />
                  <span>{t('admin_stats.courses_detail_btn')}</span>
                </button>
              </div>

              {coursesList.length === 0 ? (
                <div className="p-12 text-center border border-dashed border-gray-200 dark:border-white/10 rounded-2xl">
                  <p className="text-sm font-bold text-gray-600 dark:text-gray-300">
                    {t('admin_stats.no_courses_display')}
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-gray-200 dark:border-white/10 text-[11px] font-bold uppercase text-gray-400 tracking-wider">
                        <th className="py-3.5 pr-4">{t('admin_stats.col_course_name')}</th>
                        <th className="py-3.5 px-3">{t('admin_stats.col_students')}</th>
                        <th className="py-3.5 px-3">{t('admin_stats.col_completion_rate')}</th>
                        <th className="py-3.5 px-3">{t('admin_stats.col_struggling_student')}</th>
                        <th className="py-3.5 px-3">{t('admin_stats.col_time_plan_actual')}</th>
                        <th className="py-3.5 px-3">{t('admin_stats.col_avg_score_mistakes')}</th>
                        <th className="py-3.5 pl-3 text-right">{t('admin_stats.col_action')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-white/5 text-sm">
                      {coursesList.map((course) => {
                        const struggling =
                          course.strugglingCount ??
                          (course.studentsRoster || []).filter((s) => s.status === 'struggling')
                            .length;
                        const isSlow = course.pacingRatio > 1.25;
                        return (
                          <tr
                            key={course.courseId}
                            onClick={() => openCourseDetails(course.courseId)}
                            className="hover:bg-slate-50/90 dark:hover:bg-white/[0.02] transition-colors cursor-pointer group"
                          >
                            <td className="py-4 pr-4">
                              <div className="font-bold text-gray-900 dark:text-white group-hover:text-[#269984] transition-colors">
                                {course.title}
                              </div>
                              <div className="flex items-center gap-2 text-xs text-gray-400 mt-0.5">
                                <span>{getDifficultyLabel(course.difficulty)}</span>
                                <span>•</span>
                                <span>
                                  {t('admin_stats.phases_count', {
                                    count: course.dropoffFunnel?.length || 0,
                                  })}
                                </span>
                                {isAdmin && course.instructorName && (
                                  <>
                                    <span>•</span>
                                    <span>👨‍🏫 {course.instructorName}</span>
                                  </>
                                )}
                              </div>
                            </td>
                            <td className="py-4 px-3 font-bold text-gray-800 dark:text-gray-200">
                              {course.enrolledCount} {t('admin_stats.students_unit')}{' '}
                              <span className="text-xs font-normal text-gray-400">
                                ({course.completedCount} {t('admin_stats.status_done_short')})
                              </span>
                            </td>
                            <td className="py-4 px-3">
                              <div className="flex items-center gap-2.5">
                                <div className="w-24 h-2.5 bg-gray-100 dark:bg-white/10 rounded-full overflow-hidden">
                                  <div
                                    className={`h-full rounded-full ${
                                      course.completionRate >= 70
                                        ? 'bg-emerald-500'
                                        : course.completionRate >= 40
                                          ? 'bg-amber-500'
                                          : 'bg-rose-500'
                                    }`}
                                    style={{ width: `${course.completionRate}%` }}
                                  />
                                </div>
                                <span className="font-extrabold text-xs text-gray-900 dark:text-white">
                                  {course.completionRate}%
                                </span>
                              </div>
                            </td>
                            <td className="py-4 px-3">
                              {struggling > 0 ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-500/10 text-rose-600 dark:text-rose-400">
                                  <AlertTriangle className="w-3.5 h-3.5" />
                                  {struggling} {t('admin_stats.students_unit')}
                                </span>
                              ) : (
                                <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                                  {t('admin_stats.no_struggle_ok')}
                                </span>
                              )}
                            </td>
                            <td className="py-4 px-3 text-xs">
                              <span className="font-bold text-gray-700 dark:text-gray-300">
                                {course.estimatedMinutes}
                                {t('admin_stats.min_short')} → {course.actualAvgMinutes}
                                {t('admin_stats.min_short')}
                              </span>
                              <span
                                className={`ml-1.5 px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                  isSlow
                                    ? 'bg-rose-500/10 text-rose-600'
                                    : 'bg-emerald-500/10 text-emerald-600'
                                }`}
                              >
                                {course.pacingRatio}x
                              </span>
                            </td>
                            <td className="py-4 px-3 text-xs">
                              <span className="font-bold text-gray-900 dark:text-white">
                                {course.avgScore} {t('admin_stats.pt_unit')}
                              </span>
                              <span className="text-gray-400 mx-1">•</span>
                              <span className="font-bold text-rose-500">
                                {t('admin_stats.errors_count_short', {
                                  count: course.totalMistakes,
                                })}
                              </span>
                            </td>
                            <td className="py-4 pl-3 text-right">
                              <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#269984]/10 text-[#269984] text-xs font-bold group-hover:bg-[#269984] group-hover:text-white transition-all">
                                {t('admin_stats.details_cta')}{' '}
                                <ChevronRight className="w-3.5 h-3.5" />
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* ALL STUDENTS PROGRESS ROSTER (WITH QUICK FILTERS FOR STRUGGLING STUDENTS) */}
            <div className="bg-white dark:bg-[#121212] border border-gray-200 dark:border-white/10 rounded-3xl p-6 sm:p-8 shadow-sm space-y-5">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-indigo-500">
                    {t('admin_stats.roster_eyebrow')}
                  </span>
                  <h3 className="text-xl font-extrabold text-gray-900 dark:text-white font-montserrat mt-0.5">
                    {t('admin_stats.roster_title', { count: allStudentsRoster.length })}
                  </h3>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {/* Status Filter Pills */}
                  {(
                    [
                      {
                        id: 'all',
                        label: t('admin_stats.filter_all', { count: allStudentsRoster.length }),
                      },
                      {
                        id: 'struggling',
                        label: t('admin_stats.filter_struggling', {
                          count: allStudentsRoster.filter((s) => s.status === 'struggling').length,
                        }),
                      },
                      {
                        id: 'in_progress',
                        label: t('admin_stats.filter_in_progress', {
                          count: allStudentsRoster.filter((s) => s.status === 'in_progress').length,
                        }),
                      },
                      {
                        id: 'completed',
                        label: t('admin_stats.filter_completed', {
                          count: allStudentsRoster.filter((s) => s.status === 'completed').length,
                        }),
                      },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setStudentStatusFilter(tab.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                        studentStatusFilter === tab.id
                          ? 'bg-[#269984] text-white shadow-sm'
                          : 'bg-slate-100 dark:bg-white/5 text-gray-600 dark:text-gray-300 hover:bg-gray-200/70'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}

                  {/* Search Input */}
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={studentSearchQuery}
                      onChange={(e) => setStudentSearchQuery(e.target.value)}
                      placeholder={t('admin_stats.roster_search_placeholder')}
                      className="pl-8 pr-3 py-1.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-gray-200 dark:border-white/10 text-xs text-gray-800 dark:text-gray-200 focus:outline-none focus:border-[#269984]"
                    />
                  </div>
                </div>
              </div>

              {(() => {
                const filteredRoster = allStudentsRoster.filter((s) => {
                  if (studentStatusFilter !== 'all' && s.status !== studentStatusFilter)
                    return false;
                  if (studentSearchQuery.trim()) {
                    const q = studentSearchQuery.toLowerCase();
                    return (
                      s.name.toLowerCase().includes(q) ||
                      s.email.toLowerCase().includes(q) ||
                      (s.courseTitle || '').toLowerCase().includes(q)
                    );
                  }
                  return true;
                });

                if (filteredRoster.length === 0) {
                  return (
                    <div className="p-10 text-center border border-dashed border-gray-200 dark:border-white/10 rounded-2xl text-xs text-gray-500">
                      {t('admin_stats.roster_empty')}
                    </div>
                  );
                }

                return (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-gray-200 dark:border-white/10 text-[11px] font-bold uppercase text-gray-400 tracking-wider">
                          <th className="py-3 pr-4">{t('admin_stats.col_student')}</th>
                          <th className="py-3 px-3">{t('admin_stats.col_course')}</th>
                          <th className="py-3 px-3">{t('admin_stats.col_progress')}</th>
                          <th className="py-3 px-3">{t('admin_stats.col_current_phase')}</th>
                          <th className="py-3 px-3">{t('admin_stats.col_mistakes_score')}</th>
                          <th className="py-3 pl-3 text-right">{t('admin_stats.col_status')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 dark:divide-white/5 text-xs">
                        {(showAllRoster ? filteredRoster : filteredRoster.slice(0, 30)).map(
                          (student, idx) => (
                            <tr
                              key={`${student.userId}-${student.courseId}-${idx}`}
                              className="hover:bg-slate-50/70 dark:hover:bg-white/[0.02]"
                            >
                              <td className="py-3.5 pr-4">
                                <div className="font-bold text-gray-900 dark:text-white">
                                  {student.name}
                                </div>
                                <div className="text-[11px] text-gray-400">{student.email}</div>
                              </td>
                              <td className="py-3.5 px-3">
                                <button
                                  onClick={() =>
                                    student.courseId && openCourseDetails(student.courseId)
                                  }
                                  className="font-semibold text-[#269984] hover:underline text-left"
                                >
                                  {student.courseTitle}
                                </button>
                              </td>
                              <td className="py-3.5 px-3">
                                <div className="flex items-center gap-2">
                                  <div className="w-20 h-2 bg-gray-200 dark:bg-white/10 rounded-full overflow-hidden">
                                    <div
                                      className={`h-full rounded-full ${
                                        student.status === 'completed'
                                          ? 'bg-emerald-500'
                                          : student.status === 'struggling'
                                            ? 'bg-rose-500'
                                            : 'bg-[#269984]'
                                      }`}
                                      style={{ width: `${student.progressPercent}%` }}
                                    />
                                  </div>
                                  <span className="font-bold text-gray-800 dark:text-gray-200">
                                    {student.progressPercent}% ({student.completedPhasesCount}/
                                    {student.totalPhasesCount})
                                  </span>
                                </div>
                              </td>
                              <td className="py-3.5 px-3 text-gray-600 dark:text-gray-300 font-medium">
                                {student.currentPhaseTitle}
                              </td>
                              <td className="py-3.5 px-3">
                                <span
                                  className={`font-bold ${student.totalMistakes >= 3 ? 'text-rose-500' : 'text-gray-700 dark:text-gray-300'}`}
                                >
                                  {t('admin_stats.errors_count_short', {
                                    count: student.totalMistakes,
                                  })}
                                </span>
                                <span className="text-gray-400 mx-1">•</span>
                                <span className="font-bold text-emerald-600">
                                  {student.points} {t('admin_stats.pt_unit')}
                                </span>
                                <span className="text-gray-400 mx-1">•</span>
                                <span className="text-gray-500">
                                  {student.timeSpentMinutes}
                                  {t('admin_stats.min_short')}
                                </span>
                              </td>
                              <td className="py-3.5 pl-3 text-right">
                                {student.status === 'completed' ? (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                                    <Check className="w-3 h-3" />{' '}
                                    {t('admin_stats.status_completed')}
                                  </span>
                                ) : student.status === 'struggling' ? (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-500/10 text-rose-600 dark:text-rose-400">
                                    <AlertTriangle className="w-3 h-3" />{' '}
                                    {t('admin_stats.status_struggling')}
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-blue-500/10 text-blue-600 dark:text-blue-400">
                                    {t('admin_stats.status_in_progress')}
                                  </span>
                                )}
                              </td>
                            </tr>
                          ),
                        )}
                      </tbody>
                    </table>
                    {filteredRoster.length > 30 && (
                      <div className="mt-4 pt-3 border-t border-gray-100 dark:border-white/10 flex items-center justify-between text-xs text-gray-500">
                        <span>
                          {t('admin_stats.showing_label')}{' '}
                          <strong className="text-gray-800 dark:text-gray-200">
                            {showAllRoster ? filteredRoster.length : 30} / {filteredRoster.length}
                          </strong>{' '}
                          {t('admin_stats.enrollments_word')}
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowAllRoster((prev) => !prev)}
                          className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-white/5 hover:bg-[#269984]/15 text-[#269984] font-bold transition-colors"
                        >
                          {showAllRoster
                            ? t('admin_stats.show_less_30')
                            : t('admin_stats.show_all_count', { count: filteredRoster.length })}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>

            {/* PHASE TYPE EFFECTIVENESS SUMMARY */}
            {data?.coursesEvaluation?.phaseTypeEffectiveness && (
              <div className="bg-white dark:bg-[#121212] border border-gray-200 dark:border-white/10 rounded-3xl p-6 sm:p-8 shadow-sm space-y-4">
                <div>
                  <h3 className="text-lg font-extrabold text-gray-900 dark:text-white font-montserrat flex items-center gap-2">
                    <Layers className="w-5 h-5 text-[#269984]" />
                    <span>{t('admin_stats.task_eff_title')}</span>
                  </h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    {t('admin_stats.task_eff_subtitle')}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {data.coursesEvaluation.phaseTypeEffectiveness.map((item, idx) => {
                    const typeKey = item.type || item.sourceView || 'info';
                    const meta = getPhaseTypeMeta(typeKey);
                    const timeSec = item.avgTimeSec ?? item.avgDurationSec ?? 0;
                    const mistakes = item.avgMistakes ?? item.totalMistakes ?? 0;
                    const rate = item.completionRate ?? item.avgAccuracy ?? 0;
                    const score = item.avgScore ?? item.avgAccuracy ?? 0;
                    return (
                      <div
                        key={`${typeKey}-${idx}`}
                        className="p-4 rounded-2xl bg-slate-50/70 dark:bg-white/[0.02] border border-gray-200/80 dark:border-white/10 space-y-2.5"
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className={`inline-flex items-center gap-1.5 text-xs font-extrabold ${meta.color}`}
                          >
                            {renderPhaseIcon(meta.iconType)}
                            {item.label || meta.label}
                          </span>
                          <span className="text-xs font-black text-emerald-600 dark:text-emerald-400">
                            {t('admin_stats.success_pct', { rate })}
                          </span>
                        </div>
                        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-gray-200/60 dark:border-white/5 text-[11px]">
                          <div>
                            <span className="text-gray-400 block">
                              {t('admin_stats.avg_time_short')}
                            </span>
                            <strong className="text-gray-800 dark:text-gray-200">
                              {Math.round((timeSec / 60) * 10) / 10} {t('admin_stats.min_word')}
                            </strong>
                          </div>
                          <div>
                            <span className="text-gray-400 block">
                              {t('admin_stats.avg_mistakes_short')}
                            </span>
                            <strong className="text-rose-500">
                              {mistakes} {t('admin_stats.pcs_unit')}
                            </strong>
                          </div>
                          <div>
                            <span className="text-gray-400 block">
                              {t('admin_stats.avg_points_short')}
                            </span>
                            <strong className="text-gray-800 dark:text-gray-200">
                              {score} {t('admin_stats.pt_unit')}
                            </strong>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        {/* VIEW 3: KURZUSOKKÉNTI RÉSZLETES ELEMZÉS (1 KURZUS MINDEN ADATA) */}
        {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        {currentView === 'by_course' && (
          <div className="space-y-6 animate-in fade-in duration-200">
            {/* Course Selector Bar */}
            <div className="bg-white dark:bg-[#121212] border border-gray-200 dark:border-white/10 rounded-3xl p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#269984] flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4" />
                  {t('admin_stats.choose_course_label', { count: coursesList.length })}
                </span>
                <button
                  onClick={() => setViewMode('teacher_overview')}
                  className="text-xs font-bold text-gray-500 hover:text-[#269984]"
                >
                  {t('admin_stats.back_to_all_courses')}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {coursesList.map((course) => {
                  const isSelected = selectedCourseObj?.courseId === course.courseId;
                  const struggling =
                    course.strugglingCount ??
                    (course.studentsRoster || []).filter((s) => s.status === 'struggling').length;
                  return (
                    <button
                      key={course.courseId}
                      onClick={() => setActiveCourseId(course.courseId)}
                      className={`p-4 rounded-2xl border text-left transition-all ${
                        isSelected
                          ? 'bg-[#269984]/10 border-2 border-[#269984] shadow-sm'
                          : 'bg-slate-50/70 dark:bg-white/[0.02] border-gray-200 dark:border-white/10 hover:border-[#269984]/50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-extrabold text-sm text-gray-900 dark:text-white line-clamp-1">
                          {course.title}
                        </span>
                        {isSelected && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#269984] text-white shrink-0">
                            {t('admin_stats.active_badge')}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center justify-between text-xs text-gray-500 mt-2">
                        <span>
                          👥 {course.enrolledCount} {t('admin_stats.students_word')}
                        </span>
                        <span className="font-bold text-[#269984]">
                          ✅ {course.completionRate}% {t('admin_stats.status_done_short')}
                        </span>
                        {struggling > 0 && (
                          <span className="font-bold text-rose-500">
                            ⚠️ {struggling} {t('admin_stats.status_struggling').toLowerCase()}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {!selectedCourseObj ? (
              <div className="bg-white dark:bg-[#121212] border border-gray-200 dark:border-white/10 rounded-3xl p-12 text-center">
                <p className="text-sm text-gray-500">{t('admin_stats.no_course_selected')}</p>
              </div>
            ) : (
              <>
                {/* SELECTED COURSE HEADER & 4 COURSE KPIS */}
                <div className="bg-white dark:bg-[#121212] border border-gray-200 dark:border-white/10 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-gray-100 dark:border-white/10 pb-5">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 mb-1.5">
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#269984]/10 text-[#269984]">
                          {getDifficultyLabel(selectedCourseObj.difficulty)}
                        </span>
                        {selectedCourseObj.instructorName && (
                          <span className="text-xs font-semibold text-gray-500">
                            {t('admin_stats.instructor_prefix')}{' '}
                            <strong>{selectedCourseObj.instructorName}</strong>
                          </span>
                        )}
                        <span className="text-xs text-gray-400">
                          {t('admin_stats.quality_index_label')}{' '}
                          <strong className="text-gray-800 dark:text-gray-200">
                            {selectedCourseObj.qualityIndex}/100
                          </strong>
                        </span>
                      </div>
                      <h2 className="text-2xl font-extrabold text-gray-900 dark:text-white font-montserrat">
                        {selectedCourseObj.title}
                      </h2>
                    </div>

                    {/* Sub-section Quick Filter inside the Course */}
                    <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 dark:bg-white/5 p-1.5 rounded-2xl">
                      {(
                        [
                          { id: 'all', label: t('admin_stats.sec_all') },
                          { id: 'funnel', label: t('admin_stats.sec_funnel') },
                          {
                            id: 'students',
                            label: t('admin_stats.sec_students', {
                              count: selectedCourseObj.enrolledCount,
                            }),
                          },
                          { id: 'mistakes', label: t('admin_stats.sec_mistakes') },
                        ] as const
                      ).map((sec) => (
                        <button
                          key={sec.id}
                          onClick={() => setCourseSection(sec.id)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                            courseSection === sec.id
                              ? 'bg-white dark:bg-[#1e1e1e] text-[#269984] shadow-sm'
                              : 'text-gray-600 dark:text-gray-400 hover:text-gray-900'
                          }`}
                        >
                          {sec.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 4 Course KPI Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.02] border border-gray-200/70 dark:border-white/10">
                      <span className="text-xs font-bold text-gray-400 uppercase">
                        {t('admin_stats.course_kpi_enrolled')}
                      </span>
                      <div className="text-2xl font-extrabold text-gray-900 dark:text-white font-montserrat mt-1">
                        {selectedCourseObj.enrolledCount} {t('admin_stats.students_unit')}{' '}
                        <span className="text-sm font-bold text-emerald-600">
                          ({selectedCourseObj.completedCount} {t('admin_stats.status_done_short')})
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-500 mt-1">
                        {t('admin_stats.course_kpi_completion_rate')}{' '}
                        <strong>{selectedCourseObj.completionRate}%</strong>
                      </p>
                    </div>

                    <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.02] border border-gray-200/70 dark:border-white/10">
                      <span className="text-xs font-bold text-gray-400 uppercase">
                        {t('admin_stats.course_kpi_time')}
                      </span>
                      <div className="text-2xl font-extrabold text-gray-900 dark:text-white font-montserrat mt-1">
                        {selectedCourseObj.estimatedMinutes}
                        {t('admin_stats.min_short')} → {selectedCourseObj.actualAvgMinutes}
                        {t('admin_stats.min_short')}
                      </div>
                      <p className="text-[11px] text-gray-500 mt-1">
                        {t('admin_stats.course_kpi_time_ratio')}{' '}
                        <strong>{selectedCourseObj.pacingRatio}x</strong>{' '}
                        {selectedCourseObj.pacingRatio > 1.25
                          ? t('admin_stats.pacing_slow')
                          : t('admin_stats.pacing_optimal')}
                      </p>
                    </div>

                    <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.02] border border-gray-200/70 dark:border-white/10">
                      <span className="text-xs font-bold text-gray-400 uppercase">
                        {t('admin_stats.course_kpi_score_mascot')}
                      </span>
                      <div className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 font-montserrat mt-1">
                        {selectedCourseObj.avgScore} {t('admin_stats.points_word')}
                      </div>
                      <p className="text-[11px] text-gray-500 mt-1">
                        {t('admin_stats.mascot_retention_line')}{' '}
                        <strong>+{selectedCourseObj.mascotRetentionBoost}%</strong>
                        {typeof selectedCourseObj.mascotImprovementRate === 'number' &&
                          selectedCourseObj.mascotImprovementRate > 0 && (
                            <span>
                              {' '}
                              {t('admin_stats.success_improvement')}{' '}
                              <strong className="text-emerald-600 dark:text-emerald-400">
                                {selectedCourseObj.mascotImprovementRate}%
                              </strong>
                            </span>
                          )}
                      </p>
                    </div>

                    <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.02] border border-gray-200/70 dark:border-white/10">
                      <span className="text-xs font-bold text-gray-400 uppercase">
                        {t('admin_stats.course_kpi_mistakes')}
                      </span>
                      <div className="text-2xl font-extrabold text-rose-600 dark:text-rose-400 font-montserrat mt-1">
                        {t('admin_stats.errors_count_short', {
                          count: selectedCourseObj.totalMistakes,
                        })}
                      </div>
                      <p className="text-[11px] text-gray-500 mt-1">
                        {t('admin_stats.struggling_students_line')}{' '}
                        <strong className="text-rose-500">
                          {
                            (selectedCourseObj.studentsRoster || []).filter(
                              (s) => s.status === 'struggling',
                            ).length
                          }{' '}
                          {t('admin_stats.students_unit')}
                        </strong>
                      </p>
                    </div>
                  </div>
                </div>

                {/* SECTION A: PHASE DROP-OFF FUNNEL & STEP DIAGNOSTICS */}
                {(courseSection === 'all' || courseSection === 'funnel') && (
                  <div className="bg-white dark:bg-[#121212] border border-gray-200 dark:border-white/10 rounded-3xl p-6 sm:p-8 shadow-sm space-y-5">
                    <div>
                      <span className="text-xs font-bold uppercase tracking-wider text-[#269984]">
                        {t('admin_stats.sec1_eyebrow')}
                      </span>
                      <h3 className="text-xl font-extrabold text-gray-900 dark:text-white font-montserrat mt-0.5">
                        {t('admin_stats.sec1_title')}
                      </h3>
                    </div>

                    {selectedCourseObj.dropoffFunnel.length === 0 ? (
                      <p className="text-sm text-gray-500">{t('admin_stats.no_phases_recorded')}</p>
                    ) : (
                      <div className="space-y-3">
                        {selectedCourseObj.dropoffFunnel.map((phase, idx) => {
                          const meta = getPhaseTypeMeta(phase.sourceView);
                          return (
                            <div
                              key={phase.phaseId || idx}
                              className={`p-4 rounded-2xl border ${
                                phase.isBottleneck
                                  ? 'bg-rose-500/[0.04] border-rose-500/30'
                                  : 'bg-slate-50/70 dark:bg-white/[0.02] border-gray-200/80 dark:border-white/10'
                              }`}
                            >
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                                <div className="flex items-center gap-2.5">
                                  <span className="w-6 h-6 rounded-lg bg-gray-900 dark:bg-white text-white dark:text-gray-900 text-xs font-extrabold flex items-center justify-center">
                                    {idx + 1}
                                  </span>
                                  <span className="font-bold text-sm text-gray-900 dark:text-white">
                                    {phase.title}
                                  </span>
                                  <span
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold ${meta.bg} ${meta.color}`}
                                  >
                                    {renderPhaseIcon(meta.iconType)}
                                    {meta.label}
                                  </span>
                                  {phase.isBottleneck && (
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-500 text-white">
                                      {t('admin_stats.critical_dropoff')}
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center gap-4 text-xs">
                                  <span className="text-gray-500">
                                    {t('admin_stats.avg_label')}{' '}
                                    <strong>
                                      {phase.avgTimeMinutes} {t('admin_stats.min_word')}
                                    </strong>
                                  </span>
                                  <span className="text-rose-500 font-bold">
                                    ❌{' '}
                                    {t('admin_stats.errors_count_short', {
                                      count: phase.mistakeCount,
                                    })}
                                  </span>
                                  <span className="font-extrabold text-[#269984]">
                                    {t('admin_stats.retention_label', {
                                      rate: phase.retentionRate,
                                    })}
                                  </span>
                                </div>
                              </div>

                              <div className="w-full h-2.5 bg-gray-200 dark:bg-white/10 rounded-full overflow-hidden mb-2">
                                <div
                                  className={`h-full rounded-full transition-all ${
                                    phase.isBottleneck
                                      ? 'bg-rose-500'
                                      : phase.retentionRate >= 80
                                        ? 'bg-[#269984]'
                                        : 'bg-amber-500'
                                  }`}
                                  style={{ width: `${phase.retentionRate}%` }}
                                />
                              </div>

                              {phase.recommendation && (
                                <p className="text-xs text-gray-600 dark:text-gray-400 flex items-center gap-1.5 mt-1">
                                  <Lightbulb className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                                  <span>{phase.recommendation}</span>
                                </p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* SECTION B: STUDENTS ROSTER FOR THIS COURSE */}
                {(courseSection === 'all' || courseSection === 'students') && (
                  <div className="bg-white dark:bg-[#121212] border border-gray-200 dark:border-white/10 rounded-3xl p-6 sm:p-8 shadow-sm space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <span className="text-xs font-bold uppercase tracking-wider text-indigo-500">
                          {t('admin_stats.sec2_eyebrow')}
                        </span>
                        <h3 className="text-xl font-extrabold text-gray-900 dark:text-white font-montserrat mt-0.5">
                          {t('admin_stats.sec2_title', {
                            title: selectedCourseObj.title,
                            count: selectedCourseObj.studentsRoster?.length || 0,
                          })}
                        </h3>
                      </div>
                    </div>

                    {!selectedCourseObj.studentsRoster ||
                    selectedCourseObj.studentsRoster.length === 0 ? (
                      <div className="p-8 text-center border border-dashed border-gray-200 dark:border-white/10 rounded-2xl text-xs text-gray-500">
                        {t('admin_stats.no_students_enrolled')}
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="border-b border-gray-200 dark:border-white/10 text-[11px] font-bold uppercase text-gray-400 tracking-wider">
                              <th className="py-3 pr-4">{t('admin_stats.col_student_email')}</th>
                              <th className="py-3 px-3">{t('admin_stats.col_progress')}</th>
                              <th className="py-3 px-3">
                                {t('admin_stats.col_current_phase_short')}
                              </th>
                              <th className="py-3 px-3">{t('admin_stats.col_score')}</th>
                              <th className="py-3 px-3">{t('admin_stats.col_mistakes')}</th>
                              <th className="py-3 px-3">{t('admin_stats.col_mascot_help')}</th>
                              <th className="py-3 px-3">{t('admin_stats.col_time_spent')}</th>
                              <th className="py-3 pl-3 text-right">
                                {t('admin_stats.col_status')}
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-100 dark:divide-white/5 text-xs">
                            {selectedCourseObj.studentsRoster.map((student, idx) => (
                              <tr
                                key={`${student.userId}-${idx}`}
                                className="hover:bg-slate-50/70 dark:hover:bg-white/[0.02]"
                              >
                                <td className="py-3.5 pr-4">
                                  <div className="font-bold text-gray-900 dark:text-white">
                                    {student.name}
                                  </div>
                                  <div className="text-[11px] text-gray-400">{student.email}</div>
                                </td>
                                <td className="py-3.5 px-3">
                                  <div className="flex items-center gap-2">
                                    <div className="w-24 h-2 bg-gray-200 dark:bg-white/10 rounded-full overflow-hidden">
                                      <div
                                        className={`h-full rounded-full ${
                                          student.status === 'completed'
                                            ? 'bg-emerald-500'
                                            : student.status === 'struggling'
                                              ? 'bg-rose-500'
                                              : 'bg-[#269984]'
                                        }`}
                                        style={{ width: `${student.progressPercent}%` }}
                                      />
                                    </div>
                                    <span className="font-bold">
                                      {student.progressPercent}% ({student.completedPhasesCount}/
                                      {student.totalPhasesCount})
                                    </span>
                                  </div>
                                </td>
                                <td className="py-3.5 px-3 font-medium text-gray-700 dark:text-gray-300">
                                  {student.currentPhaseTitle}
                                </td>
                                <td className="py-3.5 px-3 font-bold text-emerald-600">
                                  {student.points} {t('admin_stats.pt_unit')}
                                </td>
                                <td className="py-3.5 px-3 font-bold text-rose-500">
                                  {student.totalMistakes} {t('admin_stats.pcs_unit')}
                                </td>
                                <td className="py-3.5 px-3">
                                  {student.mascotHelpCount ? (
                                    <span className="inline-flex items-center gap-1 font-bold text-[#269984] dark:text-[#36D6BA]">
                                      {student.mascotHelpCount}x
                                      {typeof student.improvedAfterMascotCount === 'number' &&
                                        student.improvedAfterMascotCount > 0 && (
                                          <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                                            ({student.improvedAfterMascotCount}✓)
                                          </span>
                                        )}
                                    </span>
                                  ) : (
                                    <span className="text-gray-400">-</span>
                                  )}
                                </td>
                                <td className="py-3.5 px-3 text-gray-500">
                                  {student.timeSpentMinutes} {t('admin_stats.min_word')}
                                </td>
                                <td className="py-3.5 pl-3 text-right">
                                  {student.status === 'completed' ? (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                                      <Check className="w-3 h-3" />{' '}
                                      {t('admin_stats.status_finished')}
                                    </span>
                                  ) : student.status === 'struggling' ? (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-500/10 text-rose-600 dark:text-rose-400">
                                      <AlertTriangle className="w-3 h-3" />{' '}
                                      {t('admin_stats.status_struggling')}
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-blue-500/10 text-blue-600 dark:text-blue-400">
                                      {t('admin_stats.status_in_progress')}
                                    </span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                {/* SECTION C: COURSE-SPECIFIC MISTAKE HOTSPOTS */}
                {(courseSection === 'all' || courseSection === 'mistakes') && (
                  <div className="bg-white dark:bg-[#121212] border border-gray-200 dark:border-white/10 rounded-3xl p-6 sm:p-8 shadow-sm space-y-5">
                    <div>
                      <span className="text-xs font-bold uppercase tracking-wider text-rose-500">
                        {t('admin_stats.sec3_eyebrow')}
                      </span>
                      <h3 className="text-xl font-extrabold text-gray-900 dark:text-white font-montserrat mt-0.5">
                        {t('admin_stats.sec3_title')}
                      </h3>
                    </div>

                    {(() => {
                      const courseHotspots = normalizedHotspots.filter(
                        (h) =>
                          h.targetId === selectedCourseObj.courseId ||
                          h.targetTitle === selectedCourseObj.title,
                      );

                      if (courseHotspots.length === 0) {
                        return (
                          <div className="p-8 text-center border border-dashed border-gray-200 dark:border-white/10 rounded-2xl text-xs text-gray-500">
                            {t('admin_stats.no_course_hotspots')}
                          </div>
                        );
                      }

                      return (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {courseHotspots.map((spot) => {
                            const meta = getPhaseTypeMeta(spot.phaseType);
                            return (
                              <div
                                key={spot.id}
                                className="p-5 rounded-2xl bg-slate-50/70 dark:bg-white/[0.02] border border-gray-200 dark:border-white/10 space-y-3"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span
                                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${meta.bg} ${meta.color}`}
                                  >
                                    {renderPhaseIcon(meta.iconType)}
                                    {meta.label}
                                  </span>
                                  <span className="text-xs font-extrabold text-rose-600 dark:text-rose-400">
                                    {t('admin_stats.errors_and_students', {
                                      mistakes: spot.mistakeCount,
                                      students: spot.affectedStudents,
                                    })}
                                  </span>
                                </div>

                                <div className="font-bold text-sm text-gray-900 dark:text-white">
                                  {spot.phaseTitle}
                                </div>

                                {spot.topWrongAnswers && spot.topWrongAnswers.length > 0 && (
                                  <div className="p-3 rounded-xl bg-white dark:bg-black/30 border border-gray-200/60 dark:border-white/5 space-y-1.5">
                                    <span className="text-[10px] font-bold uppercase text-rose-500 block">
                                      {t('admin_stats.most_common_wrong')}
                                    </span>
                                    <div className="text-xs font-mono font-bold text-gray-800 dark:text-gray-200">
                                      {spot.topWrongAnswers[0].answer} (
                                      {spot.topWrongAnswers[0].count}x)
                                    </div>
                                    <div className="text-[11px] text-gray-500">
                                      {t('admin_stats.reason_prefix')}{' '}
                                      {spot.topWrongAnswers[0].reason}
                                    </div>
                                  </div>
                                )}

                                <div className="text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 p-3 rounded-xl flex items-start gap-2">
                                  <Lightbulb className="w-4 h-4 shrink-0 mt-0.5" />
                                  <span>{spot.pedagogicalAction}</span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      );
                    })()}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        {/* VIEW 4: SIMA ALGORITMUSOK MÉLYELEMZÉSE (ADMIN)                */}
        {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        {currentView === 'algorithms_deep' && (
          <div className="space-y-6 animate-in fade-in duration-200">
            {/* Algorithm Filter Bar */}
            <div className="bg-white dark:bg-[#121212] border border-gray-200 dark:border-white/10 rounded-3xl p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-purple-600 dark:text-purple-400">
                  {t('admin_stats.view4_eyebrow')}
                </span>
                <h2 className="text-xl font-extrabold text-gray-900 dark:text-white font-montserrat">
                  {t('admin_stats.view4_title')}
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <Filter className="w-4 h-4 text-purple-500" />
                <select
                  value={selectedAlgorithm}
                  onChange={(e) => setSelectedAlgorithm(e.target.value)}
                  className="bg-slate-100 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl px-3.5 py-2 text-xs font-bold text-gray-800 dark:text-gray-200 focus:outline-none"
                >
                  {ALGORITHM_IDS.map((key) => (
                    <option key={key} value={key} className="dark:bg-[#1a1a1a]">
                      {getAlgoLabel(key)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Algorithm Difficulty Heatmap Table */}
            <div className="bg-white dark:bg-[#121212] border border-gray-200 dark:border-white/10 rounded-3xl p-6 sm:p-8 shadow-sm space-y-5">
              <h3 className="text-lg font-extrabold text-gray-900 dark:text-white font-montserrat flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-purple-500" />
                <span>{t('admin_stats.view4_heatmap_title')}</span>
              </h3>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-gray-200 dark:border-white/10 text-[11px] font-bold uppercase text-gray-400 tracking-wider">
                      <th className="py-3 pr-4">{t('admin_stats.col_algorithm')}</th>
                      <th className="py-3 px-3">{t('admin_stats.col_error_rate')} (%)</th>
                      <th className="py-3 px-3">{t('admin_stats.col_hesitation')}</th>
                      <th className="py-3 px-3">{t('admin_stats.col_recorded_mistakes')}</th>
                      <th className="py-3 px-3">{t('admin_stats.col_hints_hint')}</th>
                      <th className="py-3 pl-3 text-right">
                        {t('admin_stats.col_successful_completions')}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-white/5 text-sm">
                    {(data?.algorithmHesitationList || [])
                      .filter(
                        (algo) =>
                          selectedAlgorithm === 'all' || algo.algorithmId === selectedAlgorithm,
                      )
                      .map((algo) => {
                        const isHard = algo.errorRate >= 35;
                        const isMed = algo.errorRate >= 20 && algo.errorRate < 35;
                        return (
                          <tr
                            key={algo.algorithmId}
                            className="hover:bg-slate-50/80 dark:hover:bg-white/[0.02]"
                          >
                            <td className="py-4 pr-4 font-bold text-gray-900 dark:text-white">
                              {getAlgoLabel(algo.algorithmId)}
                            </td>
                            <td className="py-4 px-3">
                              <div className="flex items-center gap-2.5">
                                <div className="w-28 h-2.5 bg-gray-100 dark:bg-white/10 rounded-full overflow-hidden">
                                  <div
                                    className={`h-full rounded-full ${
                                      isHard
                                        ? 'bg-rose-500'
                                        : isMed
                                          ? 'bg-amber-500'
                                          : 'bg-emerald-500'
                                    }`}
                                    style={{ width: `${Math.max(5, algo.errorRate)}%` }}
                                  />
                                </div>
                                <span
                                  className={`text-xs font-extrabold ${
                                    isHard
                                      ? 'text-rose-500'
                                      : isMed
                                        ? 'text-amber-500'
                                        : 'text-emerald-500'
                                  }`}
                                >
                                  {algo.errorRate}%
                                </span>
                              </div>
                            </td>
                            <td className="py-4 px-3 font-semibold text-gray-700 dark:text-gray-300">
                              {t('admin_stats.csv_sec_per_step', {
                                sec: algo.averageHesitationSeconds,
                              })}
                            </td>
                            <td className="py-4 px-3 font-bold text-rose-500">
                              {algo.totalMistakes} {t('admin_stats.pcs_unit')}
                            </td>
                            <td className="py-4 px-3 text-gray-500">
                              {algo.hintsUsed} {t('admin_stats.times_unit')}
                            </td>
                            <td className="py-4 pl-3 text-right font-extrabold text-emerald-600 dark:text-emerald-400">
                              {algo.completedCount} {t('admin_stats.pcs_unit')}
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Step Bottlenecks & Cognitive Load */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Top Step Bottlenecks */}
              <div className="bg-white dark:bg-[#121212] border border-gray-200 dark:border-white/10 rounded-3xl p-6 shadow-sm space-y-4">
                <h3 className="text-base font-extrabold text-gray-900 dark:text-white font-montserrat flex items-center gap-2">
                  <AlertCircle className="w-5 h-5 text-amber-500" />
                  <span>{t('admin_stats.bottlenecks_eyebrow')}</span>
                </h3>
                <div className="space-y-3">
                  {(data?.topBottlenecks || []).map((b, idx) => (
                    <div
                      key={idx}
                      className="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.02] border border-gray-200/80 dark:border-white/10 space-y-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-gray-900 dark:text-white">
                          {getAlgoLabel(b.algorithmId)}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/10 text-purple-600 dark:text-purple-400 uppercase">
                          {b.tab === 'control'
                            ? t('admin_stats.algo_tab_control')
                            : b.tab === 'create'
                              ? t('admin_stats.algo_tab_create')
                              : b.tab}
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-gray-600 dark:text-gray-300">
                        {b.stepOrBlank}
                      </div>
                      <div className="flex items-center justify-between text-[11px] pt-1 text-gray-500">
                        <span className="text-rose-500 font-bold">
                          ❌ {t('admin_stats.errors_count_short', { count: b.mistakeCount })}
                        </span>
                        <span>
                          ⏱️ {t('admin_stats.algo_hesitation_sec', { sec: b.avgHesitationSeconds })}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Cognitive Recovery & Visual Blocks Transfer */}
              <div className="bg-white dark:bg-[#121212] border border-gray-200 dark:border-white/10 rounded-3xl p-6 shadow-sm space-y-5">
                <div>
                  <h3 className="text-base font-extrabold text-gray-900 dark:text-white font-montserrat flex items-center gap-2">
                    <Brain className="w-5 h-5 text-purple-500" />
                    <span>{t('admin_stats.cog_transfer_title')}</span>
                  </h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    {t('admin_stats.cog_transfer_subtitle')}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-4 rounded-2xl bg-purple-500/10 border border-purple-500/20">
                    <span className="text-[11px] font-bold text-purple-700 dark:text-purple-300 block">
                      {t('admin_stats.alive_after_help')}
                    </span>
                    <span className="text-2xl font-black text-purple-600 dark:text-purple-400 font-montserrat">
                      {data?.research?.helpSeekingTransfer?.withHelp?.completionRate ?? 0}%
                    </span>
                    <span className="text-[10px] text-gray-500 block mt-1">
                      {t('admin_stats.without_help')}{' '}
                      {data?.research?.helpSeekingTransfer?.autonomous?.completionRate ?? 0}%
                    </span>
                  </div>

                  <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20">
                    <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 block">
                      {t('admin_stats.successful_return_code')}
                    </span>
                    <span className="text-2xl font-black text-emerald-600 dark:text-emerald-400 font-montserrat">
                      {data?.research?.visualBlocksThreshold?.successfulReturnToCodeRate ?? 0}%
                    </span>
                    <span className="text-[10px] text-gray-500 block mt-1">
                      {t('admin_stats.avg_after_attempts', {
                        attempts:
                          data?.research?.visualBlocksThreshold?.avgFailedAttemptsBeforeFallback ??
                          0,
                      })}
                    </span>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.02] border border-gray-200/70 dark:border-white/10 space-y-2">
                  <span className="text-xs font-extrabold text-gray-800 dark:text-gray-200 block">
                    {t('admin_stats.pes_curve_title')}
                  </span>
                  <div className="grid grid-cols-4 gap-2 text-center text-xs pt-1">
                    <div className="p-2 rounded-xl bg-white dark:bg-black/30">
                      <span className="text-[10px] text-gray-400 block">
                        {t('admin_stats.pes_baseline')}
                      </span>
                      <strong>
                        {data?.research?.cognitiveLoadDynamics?.baselineReactionSec ?? 0}{' '}
                        {t('admin_stats.sec_unit')}
                      </strong>
                    </div>
                    <div className="p-2 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
                      <span className="text-[10px] block">{t('admin_stats.pes_step1')}</span>
                      <strong>
                        {data?.research?.cognitiveLoadDynamics?.immediatePostErrorSec ?? 0}{' '}
                        {t('admin_stats.sec_unit')}
                      </strong>
                    </div>
                    <div className="p-2 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                      <span className="text-[10px] block">{t('admin_stats.pes_step2')}</span>
                      <strong>
                        {data?.research?.cognitiveLoadDynamics?.step2RecoverySec ?? 0}{' '}
                        {t('admin_stats.sec_unit')}
                      </strong>
                    </div>
                    <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                      <span className="text-[10px] block">{t('admin_stats.pes_step3')}</span>
                      <strong>
                        {data?.research?.cognitiveLoadDynamics?.step3RecoverySec ?? 0}{' '}
                        {t('admin_stats.sec_unit')}
                      </strong>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Pedagogical Competency Radar & Weekly Hourly Activity Heatmap */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {data?.competencyRadar && data.competencyRadar.length > 0 && (
                <div className="lg:col-span-6">
                  <SkillRadarChart data={data.competencyRadar} />
                </div>
              )}
              {data?.hourlyHeatmap && data.hourlyHeatmap.length > 0 && (
                <div className="lg:col-span-6">
                  <HourlyActivityHeatmap data={data.hourlyHeatmap} />
                </div>
              )}
            </div>
          </div>
        )}

        {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        {/* VIEW 5: HIBAGÓCOK & TÍPUSHIBÁK KERESŐ                         */}
        {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        {currentView === 'mistakes_explorer' && (
          <div className="space-y-6 animate-in fade-in duration-200">
            <div className="bg-white dark:bg-[#121212] border border-gray-200 dark:border-white/10 rounded-3xl p-6 shadow-sm space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-rose-500">
                    {t('admin_stats.view5_eyebrow')}
                  </span>
                  <h2 className="text-xl font-extrabold text-gray-900 dark:text-white font-montserrat">
                    {t('admin_stats.view5_title', { count: normalizedHotspots.length })}
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={selectedPhaseType}
                    onChange={(e) => setSelectedPhaseType(e.target.value)}
                    className="bg-slate-100 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs font-bold text-gray-800 dark:text-gray-200"
                  >
                    <option
                      value="all"
                      className="bg-white dark:bg-[#1a1a1a] text-gray-800 dark:text-gray-200"
                    >
                      {t('admin_stats.all_task_types')}
                    </option>
                    <option
                      value="quiz"
                      className="bg-white dark:bg-[#1a1a1a] text-gray-800 dark:text-gray-200"
                    >
                      {t('admin_stats.phase_type_quiz')}
                    </option>
                    <option
                      value="order"
                      className="bg-white dark:bg-[#1a1a1a] text-gray-800 dark:text-gray-200"
                    >
                      {t('admin_stats.phase_type_order')}
                    </option>
                    <option
                      value="match"
                      className="bg-white dark:bg-[#1a1a1a] text-gray-800 dark:text-gray-200"
                    >
                      {t('admin_stats.phase_type_match')}
                    </option>
                    <option
                      value="gap-fill"
                      className="bg-white dark:bg-[#1a1a1a] text-gray-800 dark:text-gray-200"
                    >
                      {t('admin_stats.phase_type_gap_fill')}
                    </option>
                    <option
                      value="create"
                      className="bg-white dark:bg-[#1a1a1a] text-gray-800 dark:text-gray-200"
                    >
                      {t('admin_stats.phase_type_create')}
                    </option>
                    <option
                      value="debug"
                      className="bg-white dark:bg-[#1a1a1a] text-gray-800 dark:text-gray-200"
                    >
                      {t('admin_stats.phase_type_debug')}
                    </option>
                    <option
                      value="control"
                      className="bg-white dark:bg-[#1a1a1a] text-gray-800 dark:text-gray-200"
                    >
                      {t('admin_stats.phase_type_control')}
                    </option>
                    <option
                      value="alive"
                      className="bg-white dark:bg-[#1a1a1a] text-gray-800 dark:text-gray-200"
                    >
                      {t('admin_stats.phase_type_alive')}
                    </option>
                    <option
                      value="final-challenge"
                      className="bg-white dark:bg-[#1a1a1a] text-gray-800 dark:text-gray-200"
                    >
                      {t('admin_stats.phase_type_final_challenge')}
                    </option>
                    <option
                      value="simulation"
                      className="bg-white dark:bg-[#1a1a1a] text-gray-800 dark:text-gray-200"
                    >
                      {t('admin_stats.phase_type_simulation')}
                    </option>
                  </select>

                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={mistakeSearchQuery}
                      onChange={(e) => setMistakeSearchQuery(e.target.value)}
                      placeholder={t('admin_stats.mistakes_search_placeholder')}
                      className="pl-8 pr-3 py-2 rounded-xl bg-slate-100 dark:bg-white/5 border border-gray-200 dark:border-white/10 text-xs text-gray-800 dark:text-gray-200 focus:outline-none focus:border-rose-500"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                {normalizedHotspots
                  .filter((h) => {
                    if (selectedPhaseType !== 'all' && h.phaseType !== selectedPhaseType)
                      return false;
                    if (mistakeSearchQuery.trim()) {
                      const q = mistakeSearchQuery.toLowerCase();
                      return (
                        h.targetTitle.toLowerCase().includes(q) ||
                        h.phaseTitle.toLowerCase().includes(q)
                      );
                    }
                    return true;
                  })
                  .map((spot) => {
                    const meta = getPhaseTypeMeta(spot.phaseType);
                    const isExpanded = expandedHotspotId === spot.id;
                    return (
                      <div
                        key={spot.id}
                        className="p-5 rounded-2xl bg-slate-50/70 dark:bg-white/[0.02] border border-gray-200 dark:border-white/10 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${meta.bg} ${meta.color}`}
                          >
                            {renderPhaseIcon(meta.iconType)}
                            {meta.label}
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                              spot.severity === 'critical'
                                ? 'bg-rose-500/15 text-rose-600'
                                : 'bg-amber-500/15 text-amber-600'
                            }`}
                          >
                            {t('admin_stats.mistakes_card_meta', {
                              mistakes: spot.mistakeCount,
                              students: spot.affectedStudents,
                            })}
                          </span>
                        </div>

                        <div>
                          <div className="text-xs font-semibold text-gray-400">
                            {spot.targetTitle}
                          </div>
                          <div className="text-sm font-extrabold text-gray-900 dark:text-white mt-0.5">
                            {spot.phaseTitle}
                          </div>
                        </div>

                        {spot.topWrongAnswers && spot.topWrongAnswers.length > 0 && (
                          <div className="space-y-1.5 pt-1">
                            {spot.topWrongAnswers.slice(0, isExpanded ? 5 : 2).map((wa, i) => (
                              <div
                                key={i}
                                className="p-2.5 rounded-xl bg-white dark:bg-black/30 border border-gray-200/60 dark:border-white/5 text-xs"
                              >
                                <div className="flex items-center justify-between font-mono font-bold text-rose-600 dark:text-rose-400">
                                  <span>“{wa.answer}”</span>
                                  <span>{wa.count}x</span>
                                </div>
                                <div className="text-[11px] text-gray-500 mt-0.5">{wa.reason}</div>
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 p-3 rounded-xl flex items-start gap-2">
                          <Lightbulb className="w-4 h-4 shrink-0 mt-0.5" />
                          <span>{spot.pedagogicalAction}</span>
                        </div>

                        {spot.topWrongAnswers && spot.topWrongAnswers.length > 2 && (
                          <button
                            onClick={() => setExpandedHotspotId(isExpanded ? null : spot.id)}
                            className="text-xs font-bold text-[#269984] hover:underline"
                          >
                            {isExpanded
                              ? t('admin_stats.show_less')
                              : t('admin_stats.more_wrong_answers', {
                                  count: spot.topWrongAnswers.length,
                                })}
                          </button>
                        )}
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
