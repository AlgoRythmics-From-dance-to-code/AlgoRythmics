'use client';

import React, { useState, useCallback, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { HelpCircle, RotateCcw, CheckCircle2 } from 'lucide-react';
import { useSession } from 'next-auth/react';
import { useAnalytics } from '../../hooks/useAnalytics';
import { useLocale } from '../../i18n/LocaleProvider';
import { getCodeTemplate, type BlankSlot } from '../../../lib/algorithms/codeTemplates';
import { simulateCreateTemplate } from '../../../lib/algorithms/liveSimulator';
import { useAlgorithmStore } from '../../store/useAlgorithmStore';
import LiveSandboxVisualizer from './LiveSandboxVisualizer';
import { useReportMascotScreen } from '../Course/MascotScreenContext';

interface CodeExerciseProps {
  algorithmId: string;
  onMistake?: () => void;
}

function normalizeBlankAnswer(val: string): string {
  return val
    .trim()
    .replace(/\s*([=<>!+\-*/%&|,;()[\]{}.:])\s*/g, '$1')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

export default function CodeExercise({ algorithmId, onMistake }: CodeExerciseProps) {
  const { t } = useLocale();
  const { status: sessionStatus } = useSession();
  const { trackEvent, updateProgress } = useAnalytics(algorithmId, 'create');

  const template = useMemo(() => getCodeTemplate(algorithmId), [algorithmId]);

  // State for each blank: { value, isCorrect, attempts }
  const [blankStates, setBlankStates] = useState<
    Record<string, { value: string; isCorrect: boolean | null; attempts: number }>
  >(() => {
    if (!template) return {};
    const initial: Record<string, { value: string; isCorrect: boolean | null; attempts: number }> =
      {};
    for (const blank of template.blanks) {
      initial[blank.id] = { value: '', isCorrect: null, attempts: 0 };
    }
    return initial;
  });

  const [helpActive, setHelpActive] = useState(false);
  const [dragCards, setDragCards] = useState<Record<string, string[]>>(() => {
    if (!template) return {};
    const cards: Record<string, string[]> = {};
    for (const blank of template.blanks) {
      cards[blank.id] = [...blank.options];
    }
    return cards;
  });

  React.useEffect(() => {
    if (!template) {
      setDragCards({});
      return;
    }
    const cards: Record<string, string[]> = {};
    for (const blank of template.blanks) {
      const opts = [...blank.options];
      for (let i = opts.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [opts[i], opts[j]] = [opts[j], opts[i]];
      }
      cards[blank.id] = opts;
    }
    setDragCards(cards);
  }, [template]);
  const [activeBlank, setActiveBlank] = useState<string | null>(null);
  const [activeWrongOptions, setActiveWrongOptions] = useState<Record<string, Set<string>>>({});
  const [isComplete, setIsComplete] = useState(false);
  const [mistakes, setMistakes] = useState(0);
  const mistakesRef = useRef(0);
  mistakesRef.current = mistakes;
  const startTime = useRef(Date.now());
  const lastTickRef = useRef(Date.now());
  const { resetAlgorithmProgressTab } = useAlgorithmStore();
  const prevAlgoIdRef = useRef(algorithmId);

  React.useEffect(() => {
    if (prevAlgoIdRef.current !== algorithmId) {
      prevAlgoIdRef.current = algorithmId;
      const initial: Record<
        string,
        { value: string; isCorrect: boolean | null; attempts: number }
      > = {};
      if (template) {
        for (const blank of template.blanks) {
          initial[blank.id] = { value: '', isCorrect: null, attempts: 0 };
        }
      }
      setBlankStates(initial);
      setActiveBlank(null);
      setActiveWrongOptions({});
      setIsComplete(false);
      setMistakes(0);
      setHelpActive(false);
      startTime.current = Date.now();
      lastTickRef.current = Date.now();
    }
  }, [algorithmId, template]);

  // Track spent time on unmount
  React.useEffect(() => {
    return () => {
      const delta = Date.now() - lastTickRef.current;
      const currentTotal =
        useAlgorithmStore.getState().algorithmProgress[algorithmId]?.createTotalTimeMs || 0;
      updateProgress({
        createTotalTimeMs: currentTotal + delta,
      });
    };
  }, [algorithmId, updateProgress]);

  const blanksMap = useMemo(() => {
    const map: Record<string, BlankSlot> = {};
    if (template) {
      for (const b of template.blanks) map[b.id] = b;
    }
    return map;
  }, [template]);

  const totalBlanks = template?.blanks.length || 0;

  // Compute live simulation based on current values
  const blankValues = useMemo(() => {
    const map: Record<string, string> = {};
    for (const [id, state] of Object.entries(blankStates)) {
      map[id] = state.value;
    }
    return map;
  }, [blankStates]);

  const simulation = useMemo(() => {
    return simulateCreateTemplate(algorithmId, blankValues);
  }, [algorithmId, blankValues]);

  useReportMascotScreen(
    'create',
    useMemo(
      () => ({
        algorithmId,
        totalBlanks,
        filledCount: Object.values(blankStates).filter((s) => s.isCorrect === true).length,
        activeBlank,
        activeBlankSlot: activeBlank ? blanksMap[activeBlank]?.placeholder : undefined,
        helpActive,
        isComplete,
        mistakes,
        simulationOutcome: simulation.isCorrect ? 'correct' : simulation.status,
      }),
      [
        algorithmId,
        totalBlanks,
        blankStates,
        activeBlank,
        blanksMap,
        helpActive,
        isComplete,
        mistakes,
        simulation,
      ],
    ),
    isComplete,
  );

  // Check a single blank
  const checkBlank = useCallback(
    (blankId: string, customValue?: string) => {
      const blank = blanksMap[blankId];
      if (!blank) return;

      const state = blankStates[blankId];
      const valToCheck = customValue !== undefined ? customValue : state.value;
      const trimmed = valToCheck.trim();
      const isCorrect = normalizeBlankAnswer(valToCheck) === normalizeBlankAnswer(blank.answer);

      setBlankStates((prev) => ({
        ...prev,
        [blankId]: {
          ...prev[blankId],
          value: customValue !== undefined ? customValue : prev[blankId].value,
          isCorrect,
          attempts: prev[blankId].attempts + 1,
        },
      }));

      trackEvent('create_blank_attempt', {
        blankId,
        typed: trimmed,
        correct: isCorrect,
        answer: blank.answer,
      });

      // Check if all correct
      const allCorrect =
        isCorrect &&
        Object.entries(blankStates).every(([id, s]) =>
          id === blankId ? true : s.isCorrect === true,
        );

      if (allCorrect) {
        setIsComplete(true);
        setActiveBlank(null);
        const elapsed = Date.now() - startTime.current;
        const firstTryCorrect = Object.entries(blankStates).reduce((count, [id, s]) => {
          const attemptsAfter = id === blankId ? s.attempts + 1 : s.attempts;
          const isCorrectAfter = id === blankId ? isCorrect : s.isCorrect;
          return count + (isCorrectAfter && attemptsAfter === 1 ? 1 : 0);
        }, 0);

        trackEvent('create_complete', {
          helpUsed: helpActive,
          timeMs: elapsed,
          blanksCorrectFirst: firstTryCorrect,
          totalBlanks,
        });
        updateProgress({
          createCompleted: true,
          createHelpUsed: helpActive,
          createBlanksCorrectFirst: firstTryCorrect,
          createBlanksTotal: totalBlanks,
          createMistakes: mistakesRef.current,
          createAttempts:
            (useAlgorithmStore.getState().algorithmProgress[algorithmId]?.createAttempts || 0) + 1,
          createCompletedAt: new Date().toISOString(),
        });
      } else if (isCorrect) {
        // Auto-advance to next empty blank if this one is correct
        const nextEmpty = template?.blanks.find(
          (b) => b.id !== blankId && blankStates[b.id]?.isCorrect !== true,
        );
        if (nextEmpty) {
          // Small delay to let the user see the green feedback before jumping
          setTimeout(() => setActiveBlank(nextEmpty.id), 400);
        } else {
          setActiveBlank(null);
        }
      } else {
        const nextMistakes = mistakesRef.current + 1;
        setMistakes(nextMistakes);
        updateProgress({ createMistakes: nextMistakes });
        onMistake?.();
      }
    },
    [
      blanksMap,
      blankStates,
      helpActive,
      startTime,
      totalBlanks,
      trackEvent,
      updateProgress,
      template,
      onMistake,
      algorithmId,
    ],
  );

  // Validate all filled, unvalidated blanks at once
  const checkAllBlanks = useCallback(() => {
    if (!template || isComplete) return;

    const nextStates = { ...blankStates };
    let wrongCount = 0;

    for (const blank of template.blanks) {
      const st = nextStates[blank.id];
      if (!st || st.isCorrect !== null || !st.value.trim()) continue;

      const isCorrect = normalizeBlankAnswer(st.value) === normalizeBlankAnswer(blank.answer);
      nextStates[blank.id] = {
        ...st,
        isCorrect,
        attempts: st.attempts + 1,
      };

      trackEvent('create_blank_attempt', {
        blankId: blank.id,
        typed: st.value.trim(),
        correct: isCorrect,
        answer: blank.answer,
      });

      if (!isCorrect) {
        wrongCount++;
      }
    }

    setBlankStates(nextStates);

    if (wrongCount > 0) {
      const nextMistakes = mistakesRef.current + wrongCount;
      setMistakes(nextMistakes);
      updateProgress({ createMistakes: nextMistakes });
      onMistake?.();
    }

    const allCorrect = template.blanks.every((b) => nextStates[b.id]?.isCorrect === true);
    if (allCorrect) {
      setIsComplete(true);
      setActiveBlank(null);
      const elapsed = Date.now() - startTime.current;
      const firstTryCorrect = Object.values(nextStates).reduce(
        (count, s) => count + (s.isCorrect && s.attempts === 1 ? 1 : 0),
        0,
      );

      trackEvent('create_complete', {
        helpUsed: helpActive,
        timeMs: elapsed,
        blanksCorrectFirst: firstTryCorrect,
        totalBlanks,
      });
      updateProgress({
        createCompleted: true,
        createHelpUsed: helpActive,
        createBlanksCorrectFirst: firstTryCorrect,
        createBlanksTotal: totalBlanks,
        createMistakes: wrongCount > 0 ? mistakesRef.current + wrongCount : mistakesRef.current,
        createAttempts:
          (useAlgorithmStore.getState().algorithmProgress[algorithmId]?.createAttempts || 0) + 1,
        createCompletedAt: new Date().toISOString(),
      });
    }
  }, [
    template,
    isComplete,
    blankStates,
    trackEvent,
    updateProgress,
    onMistake,
    helpActive,
    totalBlanks,
    algorithmId,
  ]);

  if (!template) {
    return (
      <div className="text-center py-20 text-gray-500">{t('algorithms.detail.coming_soon')}</div>
    );
  }

  const filledCount = Object.values(blankStates).filter((b) => b.isCorrect === true).length;

  // Handle typing in a blank
  const handleBlankChange = (blankId: string, value: string) => {
    setBlankStates((prev) => ({
      ...prev,
      [blankId]: { ...prev[blankId], value, isCorrect: null },
    }));
  };

  // Handle Enter key for checking
  const handleKeyDown = (e: React.KeyboardEvent, blankId: string) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      checkBlank(blankId);
    }
  };

  // Activate help
  const handleHelp = () => {
    setHelpActive(true);
    trackEvent('create_help_activated');

    if (!activeBlank) {
      const firstEmpty = template?.blanks.find((b) => blankStates[b.id]?.isCorrect !== true);
      if (firstEmpty) {
        setActiveBlank(firstEmpty.id);
      }
    }
  };

  // Handle clicking a help option
  const handleOptionClick = (blankId: string, optionValue: string) => {
    const blank = blanksMap[blankId];
    if (!blank) return;

    const isCorrect = optionValue.trim().toLowerCase() === blank.answer.trim().toLowerCase();

    if (!isCorrect) {
      // Mark as wrong for this specific session
      setActiveWrongOptions((prev) => ({
        ...prev,
        [blankId]: new Set([...(prev[blankId] || []), optionValue]),
      }));

      // Update state to show red feedback
      setBlankStates((prev) => ({
        ...prev,
        [blankId]: {
          ...prev[blankId],
          value: optionValue,
          isCorrect: false,
          attempts: prev[blankId].attempts + 1,
        },
      }));

      const nextMistakes = mistakesRef.current + 1;
      setMistakes(nextMistakes);
      updateProgress({ createMistakes: nextMistakes });
      onMistake?.();

      trackEvent('create_option_select', { blankId, option: optionValue, correct: false });
    } else {
      trackEvent('create_option_select', { blankId, option: optionValue, correct: true });

      // Proceed with the logic (auto-advance, etc)
      checkBlank(blankId, optionValue);
    }
  };

  // Reset
  const handleReset = () => {
    const initial: Record<string, { value: string; isCorrect: boolean | null; attempts: number }> =
      {};
    for (const blank of template.blanks) {
      initial[blank.id] = { value: '', isCorrect: null, attempts: 0 };
    }
    setBlankStates(initial);
    setMistakes(0);
    startTime.current = Date.now();
    lastTickRef.current = Date.now();
    setIsComplete(false);
    setHelpActive(false);
    setActiveWrongOptions({});
    trackEvent('create_reset');

    // 1. Reset progress in the store and flush analytics buffer so stale completion cannot overwrite reset
    resetAlgorithmProgressTab(algorithmId, 'create');
    updateProgress(
      {
        createCompleted: false,
        createHelpUsed: false,
        createAttempts: 0,
        createBlanksCorrectFirst: 0,
        createMistakes: 0,
        createCompletedAt: null,
      },
      true,
    );

    // 2. Immediate Sync to Backend when authenticated
    if (sessionStatus === 'authenticated') {
      const store = useAlgorithmStore.getState();
      fetch('/api/account/progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          completedIds: store.completedIds,
          visualizerProgress: store.visualizerProgress,
          algorithmProgress: {
            [algorithmId]: store.algorithmProgress[algorithmId],
          },
        }),
      }).catch((err) => console.error('[Create] Failed to sync reset:', err));
    }
  };

  // Render code line with blanks
  const renderLine = (lineText: string, indent: number, lineIdx: number) => {
    // Split on {{blankId}} markers
    const parts = lineText.split(/(\{\{[^}]+\}\})/g);

    return (
      <div
        key={lineIdx}
        className="flex items-center gap-0 py-1"
        style={{ paddingLeft: `${indent * 24}px` }}
      >
        {/* Line number */}
        <span className="w-8 text-right mr-4 text-xs font-mono text-gray-400 dark:text-gray-600 select-none flex-shrink-0">
          {lineIdx + 1}
        </span>

        {/* Code content */}
        <div className="flex flex-wrap items-center gap-0">
          {parts.map((part, partIdx) => {
            const blankMatch = part.match(/\{\{(.+)\}\}/);
            if (blankMatch) {
              const blankId = blankMatch[1];
              const blank = blanksMap[blankId];
              const state = blankStates[blankId];
              if (!blank || !state) return null;

              return (
                <span key={partIdx} className="inline-flex items-center mx-1">
                  <input
                    data-mascot-anchor={`create-blank-${blankId}`}
                    type="text"
                    value={state.value}
                    onChange={(e) => handleBlankChange(blankId, e.target.value)}
                    onKeyDown={(e) => handleKeyDown(e, blankId)}
                    onBlur={() => {
                      if (state.value.trim().length > 0 && state.isCorrect === null) {
                        checkBlank(blankId);
                      }
                    }}
                    onFocus={() => setActiveBlank(blankId)}
                    placeholder={blank.placeholder}
                    disabled={state.isCorrect === true}
                    className={`inline-block font-mono text-sm px-2 py-0.5 rounded-lg border-2 transition-all outline-none min-w-[60px] ${
                      state.isCorrect === true
                        ? 'border-green-500 bg-green-500/15 text-green-300'
                        : state.isCorrect === false
                          ? 'border-red-500 bg-red-500/15 text-red-300 animate-[shake_0.3s_ease-in-out]'
                          : 'border-[#269984]/40 bg-[#151515] text-white placeholder:text-gray-500 focus:border-[#269984]'
                    }`}
                    style={{ width: `${blank.widthCh + 2}ch` }}
                  />
                </span>
              );
            }

            // Regular code text — apply syntax highlighting
            return (
              <span key={partIdx} className="font-mono text-sm">
                {highlightSyntax(part)}
              </span>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="w-full flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="font-montserrat font-bold text-lg text-black dark:text-white">
          {t('create.title')}
        </h3>
        <div className="flex items-center gap-3">
          {!isComplete && (
            <button
              data-mascot-anchor="create-check-btn"
              type="button"
              onClick={checkAllBlanks}
              disabled={
                !Object.values(blankStates).some(
                  (s) => s.value.trim().length > 0 && s.isCorrect === null,
                )
              }
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl font-montserrat font-bold text-xs bg-[#269984] text-white hover:bg-[#1f7a6a] disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-sm"
            >
              <CheckCircle2 className="w-4 h-4" />
              {t('create.check')}
            </button>
          )}
          {!helpActive && (
            <button
              data-mascot-anchor="create-help-btn"
              type="button"
              onClick={handleHelp}
              className="flex items-center gap-2 px-4 py-2 rounded-xl font-montserrat font-bold text-xs bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500/20 transition-all"
            >
              <HelpCircle className="w-4 h-4" />
              {t('create.help')}
            </button>
          )}
          <button
            data-mascot-anchor="create-reset-btn"
            type="button"
            aria-label={t('common.restart')}
            onClick={handleReset}
            className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-white/5 text-gray-400 transition-all"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Progress */}
      <div className="flex items-center gap-3">
        <div className="flex-1 h-2 bg-gray-100 dark:bg-white/5 rounded-full overflow-hidden">
          <motion.div
            className="h-full bg-[#269984]"
            animate={{ width: `${(filledCount / totalBlanks) * 100}%` }}
            transition={{ duration: 0.5 }}
          />
        </div>
        <span className="font-montserrat font-bold text-xs text-gray-500">
          {t('create.progress')
            .replace('{filled}', String(filledCount))
            .replace('{total}', String(totalBlanks))}
        </span>
      </div>

      {/* Help badge */}
      {helpActive && (
        <div className="px-4 py-2 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 font-montserrat text-xs font-bold">
          💡 {t('create.help_active')}
        </div>
      )}

      {/* Main 2-column Workspace: Code Editor (left) & Live Simulation Sandbox (right) */}
      <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Code Editor Column */}
        <div className="lg:col-span-7 flex flex-col gap-4">
          <div
            data-mascot-anchor="create-editor"
            className="rounded-2xl bg-[#1e1e2e] dark:bg-[#0d0d0d] border border-gray-200 dark:border-white/5 shadow-xl overflow-hidden"
          >
            <div className="flex items-center gap-2 px-4 py-3 bg-[#181825] dark:bg-[#080808] border-b border-white/5">
              <div className="w-3 h-3 rounded-full bg-red-500/60" />
              <div className="w-3 h-3 rounded-full bg-yellow-500/60" />
              <div className="w-3 h-3 rounded-full bg-green-500/60" />
              <span className="ml-3 text-xs font-mono text-gray-500">{template.language}</span>
            </div>
            <div className="p-4 sm:p-6 overflow-x-auto">
              {template.lines.map((line, idx) => renderLine(line.text, line.indent, idx))}
            </div>
          </div>

          {/* Help Cards — shown when help is active */}
          <AnimatePresence>
            {helpActive && activeBlank && dragCards[activeBlank] && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 10 }}
                className="flex flex-wrap gap-2 p-4 rounded-2xl bg-white dark:bg-[#1a1a1a] border border-gray-100 dark:border-white/5 shadow-lg"
              >
                <div className="w-full flex items-center justify-between mb-2">
                  <span className="font-montserrat text-xs font-bold text-gray-500 uppercase tracking-widest">
                    {t('create.choose_correct')}
                  </span>
                  <span className="text-[10px] text-amber-500 font-bold bg-amber-500/10 px-2 py-0.5 rounded">
                    Help Mode
                  </span>
                </div>
                {dragCards[activeBlank].map((option) => {
                  const isCorrect =
                    blankStates[activeBlank]?.value === option &&
                    blankStates[activeBlank]?.isCorrect === true;
                  const isWrong = activeWrongOptions[activeBlank]?.has(option);

                  return (
                    <motion.button
                      key={option}
                      type="button"
                      whileHover={!isCorrect ? { scale: 1.02 } : {}}
                      whileTap={!isCorrect ? { scale: 0.98 } : {}}
                      onClick={() => handleOptionClick(activeBlank, option)}
                      disabled={isCorrect}
                      className={`px-4 py-2 rounded-xl font-mono text-sm border-2 transition-all flex-1 min-w-[120px] text-center ${
                        isCorrect
                          ? 'border-green-500 bg-green-500/10 text-green-600 dark:text-green-400 cursor-default'
                          : isWrong
                            ? 'border-red-500 bg-red-500/10 text-red-600 dark:text-red-400'
                            : 'border-[#269984]/20 bg-[#269984]/5 text-[#269984] hover:border-[#269984] hover:bg-[#269984]/10'
                      }`}
                    >
                      {option}
                    </motion.button>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Live Simulation Sandbox Column */}
        <div data-mascot-anchor="create-simulation" className="lg:col-span-5 flex flex-col gap-4">
          <LiveSandboxVisualizer simulation={simulation} algorithmId={algorithmId} />
        </div>
      </div>

      {/* Completion */}
      {isComplete && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-6 rounded-2xl bg-gradient-to-br from-[#269984] to-[#1f7a6a] text-white text-center shadow-2xl shadow-[#269984]/20"
        >
          <div className="text-4xl mb-3">🎉</div>
          <h3 className="font-montserrat font-bold text-xl mb-2">{t('create.all_correct')}</h3>
          {helpActive && (
            <p className="font-montserrat text-sm opacity-70 mt-1">{t('create.used_help')}</p>
          )}
        </motion.div>
      )}
    </div>
  );
}

/**
 * Simple syntax highlighting for pseudocode keywords.
 * Returns React elements with color classes.
 */
function highlightSyntax(text: string): React.ReactNode[] {
  const keywords = ['function', 'for', 'if', 'return', 'to', 'swap'];
  const parts = text.split(/\b/);

  return parts.map((part, i) => {
    const lower = part.toLowerCase().trim();
    if (keywords.includes(lower)) {
      return (
        <span key={i} className="text-purple-400 font-bold">
          {part}
        </span>
      );
    }
    if (/^(arr|i|j|n)$/.test(lower)) {
      return (
        <span key={i} className="text-cyan-400">
          {part}
        </span>
      );
    }
    if (/^\d+$/.test(part)) {
      return (
        <span key={i} className="text-amber-400">
          {part}
        </span>
      );
    }
    if (/^[+\-*/><=!]+$/.test(part)) {
      return (
        <span key={i} className="text-pink-400">
          {part}
        </span>
      );
    }
    return (
      <span key={i} className="text-gray-300">
        {part}
      </span>
    );
  });
}
