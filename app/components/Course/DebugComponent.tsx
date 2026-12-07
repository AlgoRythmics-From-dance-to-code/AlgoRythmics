'use client';

import React, { useState } from 'react';
import { Bug } from 'lucide-react';
import { useAlgorithmStore } from '../../store/useAlgorithmStore';
import { useLocale } from '../../i18n/LocaleProvider';
import { useAnalytics } from '../../hooks/useAnalytics';
import type { CoursePhase } from '../../../lib/courses/courseCatalog';
import {
  evaluateConfidence,
  type ConfidenceLevel,
  type ConfidenceEvaluationResult,
} from '../../../lib/courses/confidenceEngine';
import ConfidenceSelector from './ConfidenceSelector';
import AdaptiveFeedbackCard from './AdaptiveFeedbackCard';
import { useReportMascotScreen } from './MascotScreenContext';

interface DebugComponentProps {
  phase: CoursePhase;
  courseId: string;
  onMistake?: () => void;
}

export default function DebugComponent({ phase, courseId, onMistake }: DebugComponentProps) {
  const { t } = useLocale();
  const { markCoursePhaseComplete, setCoursePhaseResult, setCoursePhasePoints, syncProgress } =
    useAlgorithmStore();
  const isDone = useAlgorithmStore((state) =>
    state.courseProgress[courseId]?.completedPhases?.includes(phase.phaseId),
  );

  const { trackEvent } = useAnalytics(undefined, 'debug', courseId);

  const debugLines = React.useMemo(
    () => (phase.debugCode || '').replace(/\\n/g, '\n').split('\n'),
    [phase.debugCode],
  );
  const expectedLines = React.useMemo(
    () => (phase.expectedCode || '').replace(/\\n/g, '\n').split('\n'),
    [phase.expectedCode],
  );

  // Find all differing lines (the bugs); clamp to last line if expectedCode has extra lines at the end
  const bugLineIndices = React.useMemo(() => {
    const diffs = new Set<number>();
    debugLines.forEach((line, i) => {
      if (line.trim() !== expectedLines[i]?.trim()) {
        diffs.add(i);
      }
    });
    if (diffs.size === 0 && expectedLines.length > debugLines.length && debugLines.length > 0) {
      diffs.add(debugLines.length - 1);
    }
    return diffs;
  }, [debugLines, expectedLines]);
  const primaryBugLineIndex = React.useMemo(
    () => (bugLineIndices.size > 0 ? Math.min(...Array.from(bugLineIndices)) : -1),
    [bugLineIndices],
  );

  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [showFeedback, setShowFeedback] = useState(false);
  const [confidence, setConfidence] = useState<ConfidenceLevel>('high');
  const [evaluation, setEvaluation] = useState<ConfidenceEvaluationResult | null>(null);

  useReportMascotScreen(
    'debug',
    React.useMemo(
      () => ({
        debugLines,
        selectedIndex,
        selectedLine: selectedIndex !== null ? debugLines[selectedIndex] : undefined,
        confidence,
        isEvaluated: !!evaluation,
        isCorrect: evaluation
          ? evaluation.category === 'mastery' || evaluation.category === 'lucky'
          : undefined,
        isCompleted: !!isDone,
      }),
      [debugLines, selectedIndex, confidence, evaluation, isDone],
    ),
    !!isDone,
  );

  const { setCourseConfidenceRating } = useAlgorithmStore();

  const handleLineClick = (idx: number) => {
    if (isDone || showFeedback || evaluation) return;
    setSelectedIndex(idx);
    trackEvent('debug_line_click', { lineIndex: idx, lineText: debugLines[idx] });
  };

  const checkBug = () => {
    if (isDone || showFeedback || evaluation || selectedIndex === null) return;

    const correct = bugLineIndices.has(selectedIndex);
    if (!correct) onMistake?.();

    const isConfidenceEnabled = phase.askConfidence !== false;
    const effectiveConfidence: ConfidenceLevel = isConfidenceEnabled ? confidence : 'medium';
    const maxPoints = phase.maxPoints ?? 10;
    const selectedLineText = debugLines[selectedIndex]?.trim();
    const correctLineText =
      primaryBugLineIndex >= 0 ? debugLines[primaryBugLineIndex]?.trim() : undefined;

    const rawEvalResult = evaluateConfidence({
      isCorrect: correct,
      confidence: effectiveConfidence,
      basePoints: maxPoints,
      hintCopy: phase.hintCopy,
      summary: phase.summary,
      selectedAnswerText: selectedLineText,
      correctAnswerText: correctLineText,
    });
    const evalResult: ConfidenceEvaluationResult = isConfidenceEnabled
      ? rawEvalResult
      : {
          ...rawEvalResult,
          bonusPoints: 0,
          scoreMultiplier: 1.0,
        };
    setEvaluation(evalResult);

    trackEvent('debug_checked', {
      phaseId: phase.phaseId,
      correct,
      selectedIndex,
      bugLineIndex: primaryBugLineIndex,
      confidence: isConfidenceEnabled ? effectiveConfidence : undefined,
      selectedLineText: debugLines[selectedIndex],
    });

    const baseEarned = correct ? maxPoints : 0;
    const earnedPoints = correct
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
      partial: false,
    });

    setShowFeedback(true);
    setCoursePhaseResult(courseId, phase.phaseId, correct ? 'success' : 'fail');
    if (isConfidenceEnabled) {
      setCourseConfidenceRating(courseId, phase.phaseId, effectiveConfidence);
    }

    if (correct || !evalResult.canRetry) {
      markCoursePhaseComplete(courseId, phase.phaseId);
    }

    // Sync to backend immediately
    setTimeout(() => syncProgress(), 0);
  };

  const handleRetry = () => {
    setShowFeedback(false);
    setEvaluation(null);
    setSelectedIndex(null);
  };

  return (
    <div className="flex flex-col items-center gap-8 p-4">
      <div
        data-mascot-anchor="debug-editor"
        className="w-full max-w-2xl bg-[#1e1e2e] rounded-3xl overflow-hidden shadow-2xl border border-white/5"
      >
        <div className="px-6 py-4 bg-[#181825] border-b border-white/5 flex items-center justify-between">
          <div className="flex gap-1.5">
            <div className="w-3 h-3 rounded-full bg-red-500/50" />
            <div className="w-3 h-3 rounded-full bg-yellow-500/50" />
            <div className="w-3 h-3 rounded-full bg-green-500/50" />
          </div>
          <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest font-mono">
            debug_mode.js
          </span>
        </div>

        <div className="p-8 font-mono text-sm leading-relaxed overflow-x-auto">
          {debugLines.map((line, i) => {
            const isSelected = selectedIndex === i;
            const isBug = bugLineIndices.has(i);

            let bgClass = 'hover:bg-white/5';
            if (isDone && isBug) {
              bgClass = 'bg-emerald-500/20 border-emerald-500/40';
            } else if (isSelected) {
              bgClass = 'bg-[#269984]/20 border-[#269984]/40';
            }
            if (showFeedback) {
              if (isSelected && isBug) bgClass = 'bg-green-500/20 border-green-500/40';
              else if (isSelected) bgClass = 'bg-red-500/20 border-red-500/40';
            }

            return (
              <button
                key={i}
                type="button"
                disabled={isDone || showFeedback || !!evaluation}
                data-mascot-anchor={`debug-line-${i + 1}`}
                onClick={() => handleLineClick(i)}
                className={`w-full text-left group flex items-start gap-6 px-4 py-1.5 rounded-lg border border-transparent transition-all cursor-pointer disabled:cursor-default ${bgClass}`}
              >
                <span className="w-6 text-gray-600 text-right select-none">{i + 1}</span>
                <span className="text-gray-300 whitespace-pre">{line}</span>
                {((!showFeedback && isSelected) || (isDone && isBug)) && (
                  <Bug
                    className={`w-4 h-4 ml-auto shrink-0 ${
                      isDone && isBug ? 'text-emerald-400' : 'text-[#269984] animate-pulse'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="text-center space-y-2">
        <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">
          {t('course.quiz.debug_instructions')}
        </p>
      </div>

      {!showFeedback && !isDone && (
        <div className="flex flex-col items-center gap-6 w-full max-w-xl">
          {phase.askConfidence !== false && (
            <ConfidenceSelector
              data-mascot-anchor="confidence-selector"
              selected={confidence}
              onChange={(lvl) => setConfidence(lvl)}
              className="w-full"
            />
          )}

          <button
            data-mascot-anchor="debug-submit-btn"
            type="button"
            disabled={selectedIndex === null}
            onClick={checkBug}
            className="w-full sm:w-auto px-10 py-4 bg-[#269984] hover:bg-[#208270] text-white rounded-2xl font-montserrat font-black uppercase tracking-widest shadow-xl shadow-[#269984]/25 hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-30 disabled:scale-100 cursor-pointer disabled:cursor-not-allowed"
          >
            {t('course.quiz.debug_title') || 'Hiba megjelölése és ellenőrzése'}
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
