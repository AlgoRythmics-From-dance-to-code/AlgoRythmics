'use client';

import React, { useState } from 'react';
import { Reorder, useDragControls } from 'framer-motion';
import { ArrowDown, ArrowUp, GripVertical } from 'lucide-react';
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

function shuffleNonSolved<T extends { text: string }>(items: T[]): T[] {
  if (items.length <= 1) return [...items];
  const hasDistinctTexts = new Set(items.map((i) => i.text.trim())).size > 1;
  if (!hasDistinctTexts) return shuffleArray(items);
  for (let attempt = 0; attempt < 10; attempt++) {
    const candidate = shuffleArray(items);
    const sameAsOriginal = candidate.every((it, idx) => it.text.trim() === items[idx].text.trim());
    if (!sameAsOriginal) return candidate;
  }
  return shuffleArray(items);
}

interface OrderRowProps {
  item: { id: string; text: string; originalIndex: number };
  idx: number;
  total: number;
  isItemCorrect: boolean;
  showFeedback: boolean;
  disabled: boolean;
  onMove: (fromIdx: number, toIdx: number) => void;
}

function OrderRow({
  item,
  idx,
  total,
  isItemCorrect,
  showFeedback,
  disabled,
  onMove,
}: OrderRowProps) {
  const dragControls = useDragControls();
  return (
    <Reorder.Item
      data-mascot-anchor={`order-item-${idx}`}
      value={item}
      dragListener={false}
      dragControls={dragControls}
      className={`flex items-center gap-3 sm:gap-4 p-4 sm:p-5 rounded-2xl border-2 transition-all ${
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
      <button
        type="button"
        disabled={disabled}
        onPointerDown={(e) => {
          if (!disabled) dragControls.start(e);
        }}
        aria-label="Drag handle"
        className="touch-none text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 cursor-grab active:cursor-grabbing disabled:opacity-40 disabled:cursor-default shrink-0"
      >
        <GripVertical className="w-5 h-5" />
      </button>
      <span className="font-bold text-sm sm:text-base text-gray-800 dark:text-gray-100 flex-1">
        {item.text}
      </span>
      {!disabled && (
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            disabled={idx === 0}
            onClick={() => onMove(idx, idx - 1)}
            aria-label="Move up"
            className="p-1.5 rounded-lg border border-gray-200 dark:border-white/10 text-gray-500 hover:text-[#269984] hover:border-[#269984]/40 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={idx === total - 1}
            onClick={() => onMove(idx, idx + 1)}
            aria-label="Move down"
            className="p-1.5 rounded-lg border border-gray-200 dark:border-white/10 text-gray-500 hover:text-[#269984] hover:border-[#269984]/40 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            <ArrowDown className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </Reorder.Item>
  );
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

  const isDoneRef = React.useRef(isDone);
  isDoneRef.current = isDone;

  // Shuffle deterministically after mount (show solved order when reviewing completed phase)
  const [items, setItems] = useState(initialItems);
  React.useEffect(() => {
    setItems(isDoneRef.current ? initialItems : shuffleNonSolved(initialItems));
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
    !!isDone,
  );

  const { setCourseConfidenceRating } = useAlgorithmStore();

  const checkOrder = () => {
    if (isDone || showFeedback || evaluation) return;
    const totalCount = items.length;
    if (totalCount === 0) return;

    const isConfidenceEnabled = phase.askConfidence !== false;
    const effectiveConfidence: ConfidenceLevel = isConfidenceEnabled ? confidence : 'medium';

    // Compare step text so duplicate step labels remain valid in either matching position
    const correctCount = items.filter(
      (item, idx) => item.text.trim() === (initialItems[idx]?.text ?? '').trim(),
    ).length;
    const matchesOriginal = totalCount > 0 && correctCount === totalCount;

    if (!matchesOriginal) onMistake?.();

    const maxPoints = phase.maxPoints ?? 10;
    const rawEvalResult = evaluateConfidence({
      isCorrect: matchesOriginal,
      confidence: effectiveConfidence,
      basePoints: maxPoints,
      hintCopy: phase.hintCopy,
      summary: phase.summary,
    });
    const evalResult: ConfidenceEvaluationResult = isConfidenceEnabled
      ? rawEvalResult
      : {
          ...rawEvalResult,
          bonusPoints: 0,
          scoreMultiplier: 1.0,
        };
    setEvaluation(evalResult);

    trackEvent('ordering_checked', {
      phaseId: phase.phaseId,
      allCorrect: matchesOriginal,
      correctCount,
      totalCount,
      confidence: isConfidenceEnabled ? effectiveConfidence : undefined,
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
    if (isConfidenceEnabled) {
      setCourseConfidenceRating(courseId, phase.phaseId, effectiveConfidence);
    }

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
              <OrderRow
                key={item.id}
                item={item}
                idx={idx}
                total={items.length}
                isItemCorrect={isItemCorrect}
                showFeedback={showFeedback}
                disabled={!!isDone || showFeedback || !!evaluation}
                onMove={(fromIdx, toIdx) => {
                  if (isDone || showFeedback || evaluation) return;
                  if (toIdx < 0 || toIdx >= items.length) return;
                  const next = [...items];
                  const [moved] = next.splice(fromIdx, 1);
                  next.splice(toIdx, 0, moved);
                  setItems(next);
                  trackEvent('ordering_reorder', { currentOrder: next.map((i) => i.text) });
                }}
              />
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
