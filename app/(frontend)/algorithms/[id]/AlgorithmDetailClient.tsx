'use client';

import React, { useState, useEffect, useRef, lazy, Suspense, useMemo, useCallback } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useLocale } from '../../../i18n/LocaleProvider';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';

import VideoPlayer from '../../../components/Learning/VideoPlayer';
import { VIDEOS, ALGORITHMS } from '../../../../lib/constants';
import { useAlgorithmStore, type AlgorithmProgress } from '../../../store/useAlgorithmStore';
import { hasFullContent } from '../../../../lib/algorithms/registry';
import { CheckCircle, Circle, Lightbulb } from 'lucide-react';
import { ConfirmationModal } from '../../../components/Learning/ConfirmationModal';

// Lazy load heavy components
const AlgorithmVisualizer = lazy(() => import('../../../components/Learning/AlgorithmVisualizer'));
const ControlVisualizer = lazy(() => import('../../../components/Learning/ControlVisualizer'));
const CodeExercise = lazy(() => import('../../../components/Learning/CodeExercise'));
const AliveVisualizer = lazy(() => import('../../../components/Learning/AliveVisualizer'));

// Loading spinner for lazy components
function TabLoader() {
  return (
    <div className="flex items-center justify-center py-20">
      <div className="w-10 h-10 border-4 border-[#269984] border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

const EMPTY_PROGRESS: Readonly<Partial<AlgorithmProgress>> = Object.freeze({});

export default function AlgorithmDetailClient({ id }: { id: string }) {
  const { t, getRaw } = useLocale();
  const matchingVideo = VIDEOS.find((v) => v.id === id);
  const [activeView, setActiveView] = useState<string>(() =>
    matchingVideo ? 'Video' : 'Animation',
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [pendingTab, setPendingTab] = useState<string | null>(null);

  const { status } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (status === 'unauthenticated' && id !== 'bubble-sort') {
      router.push(
        `/login?reason=login_required&callbackUrl=${encodeURIComponent(`/algorithms/${id}`)}`,
      );
    }
  }, [status, id, router]);

  const data = useMemo(() => {
    const algo = ALGORITHMS.find((a) => a.id === id);
    if (!algo) {
      return {
        name: id.replace(/-/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase()),
        complexity: 'O(?)',
        description: t('algorithms.detail.coming_soon'),
        illAsset: 'algo_group_109.svg',
        steps: [t('about.steps.01.desc')],
      };
    }

    const localizedSteps = getRaw(`algorithms.list.${id}.steps`);

    return {
      name: t(`algorithms.list.${id}.name`),
      complexity: algo.complexity,
      description: t(`algorithms.list.${id}.description`),
      illAsset: algo.illAsset,
      steps: Array.isArray(localizedSteps) ? localizedSteps : algo.steps,
      realLife: t(`algorithms.list.${id}.real_life`),
    };
  }, [id, t, getRaw]);

  const algoHasFullContent = hasFullContent(id);

  // Optimized Selectors to avoid full store re-renders
  const toggleCompleted = useAlgorithmStore((s) => s.toggleCompleted);
  const progress = useAlgorithmStore((s) => s.algorithmProgress[id] || EMPTY_PROGRESS);
  const resetAlgorithmProgressTab = useAlgorithmStore((s) => s.resetAlgorithmProgressTab);
  const completed = useAlgorithmStore((s) => s.completedIds.includes(id));

  // Available views for this algorithm
  const availableViews = useMemo(() => {
    const views: string[] = hasFullContent(id)
      ? ['Video', 'Animation', 'Control', 'Create', 'Alive']
      : ['Video', 'Animation'];
    return matchingVideo ? views : views.filter((v) => v !== 'Video');
  }, [id, matchingVideo]);

  const getViewStatus = useCallback(
    (view: string) => {
      switch (view) {
        case 'Video':
          return {
            completed: !!progress.videoWatched,
            score: progress.videoWatched ? 100 : 0,
          };
        case 'Animation':
          return {
            completed: !!progress.animationCompleted,
            score: progress.animationCompleted ? 100 : 0,
          };
        case 'Control': {
          const score = progress.controlBestScore
            ? Math.round(Number(progress.controlBestScore))
            : 0;
          return {
            completed: !!progress.controlCompleted,
            score,
          };
        }
        case 'Create': {
          const score = progress.createCompleted
            ? (() => {
                const calc = Math.round(
                  ((Number(progress.createBlanksCorrectFirst) || 0) /
                    (Number(progress.createBlanksTotal) || 1)) *
                    100,
                );
                return isNaN(calc) ? 0 : calc;
              })()
            : 0;
          return {
            completed: !!progress.createCompleted,
            score,
          };
        }
        case 'Alive': {
          const score = progress.aliveBestScore ? Math.round(Number(progress.aliveBestScore)) : 0;
          return {
            completed: !!progress.aliveCompleted && score > 0,
            score,
          };
        }
        default:
          return { completed: false, score: 0 };
      }
    },
    [progress],
  );

  const completedCount = availableViews.filter((v: string) => getViewStatus(v).completed).length;

  const handleTabClick = (v: string) => {
    if (v === activeView) return;

    const status = getViewStatus(v);
    if (status.completed) {
      setPendingTab(v);
      setModalOpen(true);
    } else {
      setActiveView(v);
    }
  };

  const confirmRedo = () => {
    if (pendingTab) {
      // 1. Update the local store (Zustand)
      resetAlgorithmProgressTab(id, pendingTab);

      // 2. Immediate Synchronization to Backend
      // We don't wait for the debounced UserProgressSync to ensure the reset is persistent even on refresh
      const store = useAlgorithmStore.getState();

      if (status === 'authenticated') {
        fetch('/api/account/progress', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            completedIds: store.completedIds,
            visualizerProgress: store.visualizerProgress,
            algorithmProgress: {
              [id]: store.algorithmProgress[id],
            },
          }),
        }).catch((err) => console.error('Failed to sync immediate reset:', err));
      }

      setActiveView(pendingTab);
      setPendingTab(null);
    }
  };

  // Auto-mark as done only when transitioning from incomplete -> all tabs finished
  const allTabsFinished = useMemo(() => {
    return availableViews.every((v: string) => getViewStatus(v).completed);
  }, [availableViews, getViewStatus]);
  const prevAllTabsFinishedRef = useRef(false);

  useEffect(() => {
    setActiveView(matchingVideo ? 'Video' : 'Animation');
    prevAllTabsFinishedRef.current = false;
  }, [id, matchingVideo]);

  useEffect(() => {
    const wasFinished = prevAllTabsFinishedRef.current;
    prevAllTabsFinishedRef.current = allTabsFinished;
    if (!wasFinished && allTabsFinished && availableViews.length > 0 && !completed) {
      toggleCompleted(id);
    }
  }, [id, allTabsFinished, completed, toggleCompleted, availableViews.length]);

  // Render the active tab content
  const renderTabContent = () => {
    switch (activeView) {
      case 'Video':
        return matchingVideo ? (
          <div className="max-w-4xl mx-auto space-y-8">
            <VideoPlayer
              youtubeId={matchingVideo.youtubeId}
              algorithmId={id}
              title={`${data.name} Video`}
            />

            {/* Simple Explanation */}
            <div className="p-6 sm:p-8 rounded-3xl bg-[#F0FBF9] dark:bg-[#112220] border border-[#269984]/20 shadow-sm animate-in fade-in slide-in-from-bottom-4 duration-700">
              <div className="flex items-center gap-3 mb-4 text-[#269984]">
                <div className="p-2 rounded-xl bg-white dark:bg-black/20 shadow-sm">
                  <Lightbulb className="w-5 h-5" />
                </div>
                <h3 className="font-montserrat font-bold text-lg sm:text-xl">
                  {t('algorithms.detail.simple_explanation')}
                </h3>
              </div>
              <p className="font-montserrat text-base sm:text-lg text-gray-700 dark:text-gray-300 leading-relaxed max-w-3xl">
                {t(`algorithms.list.${id}.description`)}
              </p>
            </div>
          </div>
        ) : null;

      case 'Animation':
        return (
          <Suspense fallback={<TabLoader />}>
            <div className="max-w-6xl mx-auto">
              <AlgorithmVisualizer id={id} />
            </div>
          </Suspense>
        );

      case 'Control':
        if (algoHasFullContent) {
          return (
            <Suspense fallback={<TabLoader />}>
              <ControlVisualizer algorithmId={id} />
            </Suspense>
          );
        }
        break;

      case 'Create':
        if (algoHasFullContent) {
          return (
            <Suspense fallback={<TabLoader />}>
              <div className="max-w-6xl mx-auto">
                <CodeExercise algorithmId={id} />
              </div>
            </Suspense>
          );
        }
        break;

      case 'Alive':
        if (algoHasFullContent) {
          return (
            <Suspense fallback={<TabLoader />}>
              <AliveVisualizer algorithmId={id} />
            </Suspense>
          );
        }
        break;
    }

    // Fallback: coming soon
    return (
      <div className="flex items-center justify-center rounded-2xl mb-12 aspect-video max-w-3xl mx-auto bg-[#F8F8F8] dark:bg-[#1a1a1a] border border-dashed border-gray-300 dark:border-gray-700">
        <div className="text-center p-6">
          <div className="flex items-center justify-center rounded-full bg-[#F0FBF9] dark:bg-[#112220] mx-auto mb-4 w-16 h-16 shadow-inner">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="#269984">
              <polygon points="5,3 19,12 5,21" />
            </svg>
          </div>
          <p className="font-montserrat font-bold text-lg sm:text-xl text-black dark:text-white mb-2">
            {t(`features.${activeView.toLowerCase()}`)}
          </p>
          <p className="font-montserrat text-sm text-[#999] dark:text-gray-500">
            {t('algorithms.detail.view_coming_soon')
              .replace('{view}', t(`features.${activeView.toLowerCase()}`))
              .replace('{name}', data.name)}
          </p>
        </div>
      </div>
    );
  };

  if (id !== 'bubble-sort' && status !== 'authenticated') {
    return <TabLoader />;
  }

  return (
    <div className="w-full bg-white dark:bg-[#0a0a0a]">
      {/* Hero Banner */}
      <div className="w-full py-10 md:py-14 bg-[#F0FBF9] dark:bg-[#112220]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
          <Link
            href="/algorithms"
            className="inline-flex items-center gap-2 font-montserrat text-sm mb-6 hover:underline transition-all"
            style={{ color: '#269984' }}
          >
            ← {t('algorithms.detail.back')}
          </Link>
          <div className="flex flex-col md:flex-row items-center gap-8 md:gap-12">
            <div className="flex-1 text-center md:text-left animate-in fade-in slide-in-from-left-10 duration-700">
              <h1 className="font-montserrat font-bold text-3xl sm:text-4xl lg:text-5xl text-black dark:text-white mb-3">
                {data.name}
              </h1>

              <div className="flex flex-wrap items-center justify-center md:justify-start gap-3 mb-6">
                <span
                  className="inline-block font-montserrat font-bold text-xs px-4 py-1.5 rounded-full text-white shadow-sm"
                  style={{ backgroundColor: '#269984' }}
                >
                  {t('algorithms.detail.complexity')}: {data.complexity}
                </span>

                <div className="flex items-center gap-4">
                  <button
                    onClick={() => toggleCompleted(id)}
                    className={`flex items-center gap-2 font-montserrat font-bold text-xs px-4 py-1.5 rounded-full transition-all active:scale-95 shadow-lg border ${
                      completed
                        ? 'bg-green-600 text-white shadow-green-600/20 border-green-600'
                        : 'bg-white dark:bg-[#1a1a1a] text-[#269984] hover:bg-[#269984] hover:text-white border-[#269984]/20'
                    }`}
                  >
                    {completed ? (
                      <CheckCircle className="w-4 h-4 fill-white text-green-600" />
                    ) : (
                      <Circle className="w-4 h-4" />
                    )}
                    {completed
                      ? t('algorithms.detail.completed')
                      : t('algorithms.detail.mark_as_done')}
                  </button>

                  <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white dark:bg-black/20 border border-gray-200 dark:border-white/10 shadow-sm">
                    <div className="w-2 h-2 rounded-full bg-[#269984] animate-pulse" />
                    <span className="font-montserrat font-bold text-[10px] uppercase tracking-wider text-gray-500 dark:text-gray-400">
                      {completedCount}/{availableViews.length} {t('common.completed').toLowerCase()}
                    </span>
                  </div>
                </div>
              </div>

              <p
                className="font-montserrat text-sm sm:text-base lg:text-lg max-w-lg mx-auto md:mx-0 text-[#666] dark:text-gray-400"
                style={{ lineHeight: '1.8em' }}
              >
                {data.description}
              </p>

              {data.realLife && data.realLife !== `algorithms.list.${id}.real_life` && (
                <div className="mt-6 p-4 rounded-2xl bg-white/50 dark:bg-black/20 border border-[#269984]/20 flex items-start gap-3 text-left max-w-lg mx-auto md:mx-0 shadow-sm backdrop-blur-sm">
                  <div className="p-2 rounded-xl bg-[#269984]/15 text-[#269984] flex-shrink-0">
                    <Lightbulb className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-montserrat font-bold text-xs uppercase tracking-wider text-[#269984] mb-1">
                      {t('algorithms.detail.real_life_title') || 'Where is this used?'}
                    </h3>
                    <p className="font-montserrat text-xs text-[#555] dark:text-gray-300 leading-relaxed">
                      {data.realLife}
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="flex-shrink-0 w-48 sm:w-56 md:w-64 lg:w-80 animate-in fade-in zoom-in-95 duration-1000">
              <Image
                src={`/assets/${data.illAsset}`}
                alt={data.name}
                width={330}
                height={330}
                priority
                className="w-full h-auto dark:invert dark:hue-rotate-180 drop-shadow-2xl"
              />
            </div>
          </div>
        </div>
      </div>

      {/* View Tabs */}
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 relative group">
        <div className="flex overflow-x-auto border-b-2 border-[#E0E0E0] dark:border-neutral-800 scroll-smooth [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
          {availableViews.map((v) => {
            const status = getViewStatus(v);
            return (
              <button
                key={v}
                onClick={() => handleTabClick(v)}
                className="flex-shrink-0 font-montserrat font-bold transition-all px-6 sm:px-8 py-5 text-sm sm:text-base cursor-pointer whitespace-nowrap border-b-4 flex items-center gap-2.5"
                style={{
                  color: activeView === v ? '#269984' : '',
                  borderColor: activeView === v ? '#269984' : 'transparent',
                }}
              >
                <span
                  className={
                    activeView !== v
                      ? 'text-[#999] dark:text-gray-500 hover:text-[#269984] transition-colors'
                      : ''
                  }
                >
                  {t(`features.${v.toLowerCase()}`)}
                </span>
                {status.completed && (
                  <div className="flex items-center gap-1.5 ml-0.5 scale-90 sm:scale-100">
                    <CheckCircle className="w-4 h-4 text-green-500 fill-green-500/10" />
                    {v === 'Alive' && status.score > 0 && (
                      <span className="text-[10px] font-black bg-green-500/10 text-green-600 dark:text-green-400 px-1.5 py-0.5 rounded-lg border border-green-500/20">
                        {status.score}%
                      </span>
                    )}
                  </div>
                )}
              </button>
            );
          })}
        </div>
        {/* Subtle scroll masks for mobile */}
        <div className="absolute right-0 top-0 bottom-0 w-12 bg-gradient-to-l from-white dark:from-[#0a0a0a] to-transparent pointer-events-none md:hidden opacity-100 group-hover:opacity-0 transition-opacity" />
      </div>

      {/* View Content */}
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 md:py-16 min-h-[500px]">
        <div className="animate-in fade-in slide-in-from-bottom-5 duration-500" key={activeView}>
          {renderTabContent()}
        </div>

        {(() => {
          const currentGuides = getRaw(`algorithms.guides.${activeView.toLowerCase()}`);
          const displaySteps =
            activeView === 'Video'
              ? data.steps
              : Array.isArray(currentGuides)
                ? currentGuides
                : data.steps;

          if (displaySteps.length === 0) return null;

          return (
            <div className="mt-20 md:mt-32">
              <div className="flex items-center gap-4 mb-8 sm:mb-12">
                <div className="h-px flex-1 bg-gray-100 dark:bg-white/5" />
                <h2 className="font-montserrat font-black text-2xl sm:text-3xl text-black dark:text-white uppercase tracking-tight">
                  {t('algorithms.detail.step_by_step')}
                </h2>
                <div className="h-px flex-1 bg-gray-100 dark:bg-white/5" />
              </div>

              <div className="space-y-6 max-w-3xl mx-auto">
                {displaySteps.map((step: string, i: number) => (
                  <div
                    key={i}
                    className="flex items-start gap-5 p-6 rounded-2xl bg-gray-50 dark:bg-[#1a1a1a] border border-gray-100 dark:border-white/5 shadow-sm hover:shadow-md transition-all group/step"
                  >
                    <div
                      className="flex items-center justify-center rounded-2xl font-montserrat font-black text-white flex-shrink-0 w-12 h-12 shadow-lg shadow-[#269984]/20 group-hover/step:scale-110 transition-transform"
                      style={{ backgroundColor: '#269984' }}
                    >
                      {i + 1}
                    </div>
                    <p className="font-montserrat text-base sm:text-lg text-gray-700 dark:text-gray-300 pt-2 leading-relaxed">
                      {step}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          );
        })()}
      </div>

      <ConfirmationModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setPendingTab(null);
        }}
        onConfirm={confirmRedo}
        title={t('common.restart')}
        message={t('algorithms.detail.redo_confirm')}
      />
    </div>
  );
}
