'use client';

import React, { useState } from 'react';
import { Reorder } from 'framer-motion';
import { GripVertical } from 'lucide-react';
import { useAlgorithmStore } from '../../store/useAlgorithmStore';
import { useLocale } from '../../i18n/LocaleProvider';
import type { CoursePhase } from '../../../lib/courses/courseCatalog';
import { useAnalytics } from '../../hooks/useAnalytics';
import {
  evaluateConfidence,
  type ConfidenceLevel,
  type ConfidenceEvaluationResult,
} from '../../../lib/courses/confidenceEngine';
import ConfidenceSelector from './ConfidenceSelector';
import AdaptiveFeedbackCard from './AdaptiveFeedbackCard';
import { useReportMascotScreen } from './MascotScreenContext';

interface OrderingComponentProps {
  phase: CoursePhase;
  courseId: string;
  onMistake?: () => void;
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export default function OrderingComponent({ phase, courseId, onMistake }: OrderingComponentProps) {
  const { t } = useLocale();
  const { markCoursePhaseComplete, setCoursePhaseResult, setCoursePhasePoints, syncProgress } =
    useAlgorithmStore();
  const isDone = useAlgorithmStore((state) =>
    state.courseProgress[courseId]?.completedPhases?.includes(phase.phaseId),
  );

  const { trackEvent } = useAnalytics(undefined, 'order', courseId);

  const initialItems = React.useMemo(
    () =>
      phase.ordering?.map((o, i) => ({
        id: `O-${i}`,
        text: String(o.text || '').replace(/\s*(?<!\|)\|(?!\|)\s*/g, ' '),
        originalIndex: i,
      })) || [],
    [phase.ordering],
  );

  // Shuffle deterministically after mount to avoid SSR hydration mismatches and Fisher-Yates bias
  const [items, setItems] = useState(initialItems);
  React.useEffect(() => {
    setItems(initialItems.length > 1 ? shuffleArray(initialItems) : initialItems);
    setShowFeedback(false);
    setEvaluation(null);
  }, [phase.phaseId, initialItems]);

  const [showFeedback, setShowFeedback] = useState(false);
  const [confidence, setConfidence] = useState<ConfidenceLevel>('high');
  const [evaluation, setEvaluation] = useState<ConfidenceEvaluationResult | null>(null);

  useReportMascotScreen(
    'order',
    React.useMemo(
      () => ({
        itemsCount: items.length,
        currentOrder: items.map((i) => i.text),
        confidence,
        isEvaluated: !!evaluation,
        isCorrect: evaluation
          ? evaluation.category === 'mastery' || evaluation.category === 'lucky'
          : undefined,
        isCompleted: !!isDone,
      }),
      [items, confidence, evaluation, isDone],
    ),
  );

  const { setCourseConfidenceRating } = useAlgorithmStore();

  const checkOrder = () => {
    const totalCount = items.length;
    if (totalCount === 0) return;

    // Compare step text so duplicate step labels remain valid in either matching position
    const correctCount = items.filter(
      (item, idx) => item.text.trim() === (initialItems[idx]?.text ?? '').trim(),
    ).length;
    const matchesOriginal = totalCount > 0 && correctCount === totalCount;

    if (!matchesOriginal) onMistake?.();

    const maxPoints = phase.maxPoints ?? 10;
    const evalResult = evaluateConfidence({
      isCorrect: matchesOriginal,
      confidence,
      basePoints: maxPoints,
      hintCopy: phase.hintCopy,
      summary: phase.summary,
    });
    setEvaluation(evalResult);

    trackEvent('ordering_checked', {
      phaseId: phase.phaseId,
      allCorrect: matchesOriginal,
      correctCount,
      totalCount,
      confidence,
      currentOrder: items.map((item) => item.text),
    });

    const baseEarned = totalCount === 0 ? 0 : Math.round((correctCount / totalCount) * maxPoints);
    const earnedPoints = matchesOriginal
      ? Math.min(
          maxPoints + evalResult.bonusPoints,
          Math.round(baseEarned * evalResult.scoreMultiplier) + evalResult.bonusPoints,
        )
      : Math.round(baseEarned * evalResult.scoreMultiplier);

    // Set points immediately
    setCoursePhasePoints(courseId, phase.phaseId, {
      earned: earnedPoints,
      max: maxPoints,
      helpUsed: false,
      partial: correctCount > 0 && correctCount < totalCount,
    });

    setShowFeedback(true);
    setCoursePhaseResult(courseId, phase.phaseId, matchesOriginal ? 'success' : 'fail');
    setCourseConfidenceRating(courseId, phase.phaseId, confidence);

    if (matchesOriginal || !evalResult.canRetry) {
      markCoursePhaseComplete(courseId, phase.phaseId);
    }

    // Sync to backend immediately
    setTimeout(() => syncProgress(), 0);
  };

  const handleRetry = () => {
    setShowFeedback(false);
    setEvaluation(null);
  };

  const isConfidenceEnabled = phase.askConfidence !== false;

  return (
    <div className="flex flex-col items-center gap-8 p-4">
      <div className="w-full max-w-xl">
        <h4 className="text-[10px] font-black uppercase tracking-widest text-gray-400 mb-6 text-center">
          {t('course.quiz.ordering_title') || 'Állítsd helyes sorrendbe a lépéseket!'}
        </h4>

        <Reorder.Group
          axis="y"
          values={items}
          onReorder={(newOrder) => {
            if (isDone || showFeedback || evaluation) return;
            setItems(newOrder);
            trackEvent('ordering_reorder', { currentOrder: newOrder.map((i) => i.text) });
          }}
          className="space-y-3"
        >
          {items.map((item, idx) => {
            const isItemCorrect = item.text.trim() === (initialItems[idx]?.text ?? '').trim();
            return (
              <Reorder.Item
                key={item.id}
                data-mascot-anchor={`order-item-${idx}`}
                value={item}
                className={`flex items-center gap-4 p-4 sm:p-5 rounded-2xl border-2 cursor-grab active:cursor-grabbing transition-all ${
                  showFeedback
                    ? isItemCorrect
                      ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/20'
                      : 'border-rose-500/50 bg-rose-50/50 dark:bg-rose-950/20'
                    : 'border-gray-200/80 dark:border-white/10 bg-white dark:bg-white/5 hover:border-[#269984]/40 shadow-sm hover:shadow-md'
                }`}
              >
                <div className="w-7 h-7 rounded-lg bg-gray-100 dark:bg-white/10 flex items-center justify-center font-bold text-xs text-gray-500 dark:text-gray-400 shrink-0">
                  {idx + 1}
                </div>
                <GripVertical className="w-5 h-5 text-gray-400 shrink-0" />
                <span className="font-bold text-sm sm:text-base text-gray-800 dark:text-gray-100 flex-1">
                  {item.text}
                </span>
              </Reorder.Item>
            );
          })}
        </Reorder.Group>
      </div>

      {!showFeedback && !isDone && (
        <div className="flex flex-col items-center gap-6 w-full max-w-xl">
          {isConfidenceEnabled && (
            <ConfidenceSelector
              data-mascot-anchor="confidence-selector"
              selected={confidence}
              onChange={(lvl) => setConfidence(lvl)}
              className="w-full"
            />
          )}

          <button
            data-mascot-anchor="order-submit-btn"
            type="button"
            onClick={checkOrder}
            className="w-full sm:w-auto px-10 py-4 bg-[#269984] hover:bg-[#208270] text-white rounded-2xl font-montserrat font-black uppercase tracking-widest shadow-xl shadow-[#269984]/25 hover:scale-[1.02] active:scale-[0.98] transition-all cursor-pointer"
          >
            {t('course.quiz.check') || 'Sorrend ellenőrzése'}
          </button>
        </div>
      )}

      {evaluation && (
        <div className="w-full max-w-xl">
          <AdaptiveFeedbackCard evaluation={evaluation} onRetry={handleRetry} />
        </div>
      )}
    </div>
  );
}
