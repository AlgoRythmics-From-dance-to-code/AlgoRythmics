'use client';

import React, { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import { motion, AnimatePresence, Reorder, PanInfo } from 'framer-motion';
import {
  Play,
  Trash2,
  HelpCircle,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Loader2,
} from 'lucide-react';
import { useAnalytics } from '../../hooks/useAnalytics';
import { useSession } from 'next-auth/react';
import { useLocale } from '../../i18n/LocaleProvider';
import { getAlgorithmNodes, type AlgorithmNode } from '../../../lib/algorithms/nodeDefinitions';
import {
  getCodePatterns,
  analyzeCodeAsync,
  type CodeAnalysisResult,
} from '../../../lib/algorithms/codeAnalysis';
import { useAlgorithmStore, type AlgorithmProgress } from '../../store/useAlgorithmStore';
import { useReportMascotScreen } from '../Course/MascotScreenContext';

const DROP_THRESHOLD = 50; // pixels
const EMPTY_PROGRESS: Readonly<Partial<AlgorithmProgress>> = Object.freeze({});

const PATTERN_LABEL_TRANSLATIONS: Record<string, { hu: string; ro: string }> = {
  'Outer loop': { hu: 'Külső ciklus', ro: 'Buclă exterioară' },
  'Inner loop': { hu: 'Belső ciklus', ro: 'Buclă interioară' },
  'Element comparison': { hu: 'Elemek összehasonlítása', ro: 'Compararea elementelor' },
  'Swap operation': { hu: 'Csere művelet', ro: 'Operație de interschimbare' },
  'While loop': { hu: 'While ciklus', ro: 'Buclă while' },
  'Picking the key': { hu: 'Kulcselem kiválasztása', ro: 'Selectarea cheii' },
  'Shift operation': { hu: 'Eltolás művelet', ro: 'Operație de deplasare' },
  Insertion: { hu: 'Beszúrás', ro: 'Inserare' },
  'Min index initialization': { hu: 'Minimum index kezdőérték', ro: 'Inițializare index minim' },
  'Min comparison': { hu: 'Minimum összehasonlítás', ro: 'Comparare minim' },
  'Base case': { hu: 'Alapeset', ro: 'Caz de bază' },
  'Recursive calls': { hu: 'Rekurzív hívások', ro: 'Apeluri recursive' },
  'Merge function/call': { hu: 'Összefésülés hívás', ro: 'Funcție/apel interclasare' },
  'Splitting array': { hu: 'Tömb felezése', ro: 'Împărțirea vectorului' },
  'Pivot selection': { hu: 'Pivot választása', ro: 'Alegerea pivotului' },
  'Array partitioning/filtering': { hu: 'Tömb particionálása', ro: 'Partiționarea vectorului' },
  'Iteration loop': { hu: 'Bejáró ciklus', ro: 'Buclă de parcurgere' },
  'Target comparison': { hu: 'Célelem összehasonlítása', ro: 'Comparare cu ținta' },
  'Returning index': { hu: 'Index visszaadása', ro: 'Returnarea indexului' },
  'While loop (low <= high)': { hu: 'While ciklus (low <= high)', ro: 'Buclă while (low <= high)' },
  'Calculating mid point': { hu: 'Középpont kiszámítása', ro: 'Calculul mijlocului' },
  'Found target check': { hu: 'Találat ellenőrzése', ro: 'Verificare găsire țintă' },
  'Updating low/high': { hu: 'Határok frissítése (low/high)', ro: 'Actualizare limite (low/high)' },
  'Gap reduction loop': { hu: 'Lépésköz-csökkentő ciklus', ro: 'Buclă reducere pas (gap)' },
  'Gap-based insertion loop': { hu: 'Lépésközös beszúró ciklus', ro: 'Buclă inserare pe pas' },
  'Element shifting': { hu: 'Elemek eltolása', ro: 'Deplasarea elementelor' },
  'Building max heap': { hu: 'Max-kupac felépítése', ro: 'Construirea max-heap-ului' },
  'Extraction loop': { hu: 'Kiemelő ciklus', ro: 'Buclă de extragere' },
  'Heapify function/call': { hu: 'Kupacolás (heapify) hívás', ro: 'Apel heapify' },
  'Sorted check': { hu: 'Rendezettség ellenőrzése', ro: 'Verificare sortare' },
  'Shuffle operation': { hu: 'Keverés művelet', ro: 'Operație de amestecare' },
  'Safe placement check': { hu: 'Biztonságos mező ellenőrzése', ro: 'Verificare poziție sigură' },
  'Recursive solve call': { hu: 'Rekurzív megoldás hívás', ro: 'Apel recursiv de rezolvare' },
  'Backtracking step': { hu: 'Visszalépés (backtrack)', ro: 'Pas de revenire (backtrack)' },
};

function localizePatternLabel(label: string, locale: string): string {
  if (locale === 'hu') return PATTERN_LABEL_TRANSLATIONS[label]?.hu ?? label;
  if (locale === 'ro') return PATTERN_LABEL_TRANSLATIONS[label]?.ro ?? label;
  return label;
}

function formatAliveExecutionError(
  rawError: string | undefined,
  t: (key: string) => string,
): string {
  if (!rawError) return t('alive.errors.runtime_error');

  if (rawError.startsWith('Végtelen ciklus')) {
    return t('alive.errors.infinite_loop');
  }
  if (rawError.startsWith('Időtúllépés')) {
    return t('alive.errors.timeout');
  }

  const missingFnMatch = rawError.match(/Kérlek hozz létre egy '([^']+)' nevű függvényt!/);
  if (missingFnMatch) {
    return t('alive.errors.missing_fn').replace('{fnName}', missingFnMatch[1]);
  }

  const searchMatch = rawError.match(
    /Hiba: Hibás keresési eredmény! Kapott: (.*), Várt index pl\.: (.*)/,
  );
  if (searchMatch) {
    return t('alive.errors.search_mismatch')
      .replace('{received}', searchMatch[1])
      .replace('{expected}', searchMatch[2]);
  }

  if (rawError.includes('nem tömböt adott vissza')) {
    return t('alive.errors.not_array');
  }
  if (rawError.includes('mérete nem egyezik')) {
    return t('alive.errors.length_mismatch');
  }

  const sortMatch = rawError.match(
    /Hiba: A tömb nem lett megfelelően rendezve\. Eredményed: \[(.*)\] Várható: \[(.*)\]/,
  );
  if (sortMatch) {
    return t('alive.errors.sort_mismatch')
      .replace('{received}', sortMatch[1])
      .replace('{expected}', sortMatch[2]);
  }

  if (
    rawError === 'Szintaktikai vagy futási hiba történt.' ||
    rawError === 'Nem sikerült elindítani a végrehajtó környezetet.'
  ) {
    return t('alive.errors.runtime_error');
  }

  return rawError;
}

interface AliveVisualizerProps {
  algorithmId: string;
  onMistake?: () => void;
}

type Mode = 'code' | 'nodes';

export default function AliveVisualizer({ algorithmId, onMistake }: AliveVisualizerProps) {
  const { t } = useLocale();
  const { status: sessionStatus } = useSession();
  const { trackEvent, updateProgress } = useAnalytics(algorithmId, 'alive');
  const { algorithmProgress, resetAlgorithmProgressTab } = useAlgorithmStore();
  const progress = algorithmProgress[algorithmId] || EMPTY_PROGRESS;

  const [mode, setMode] = useState<Mode>('code');
  const [helpUsed, setHelpUsed] = useState(false);
  const startTime = useRef(Date.now());
  const lastTickRef = useRef(Date.now());

  useReportMascotScreen(
    'alive',
    useMemo(
      () => ({
        algorithmId,
        mode,
        helpUsed,
        aliveCompleted: !!progress.aliveCompleted,
        aliveBestScore: progress.aliveBestScore || 0,
        submissionsCount: progress.aliveCodeSubmissions || 0,
        hasLastCode: !!progress.aliveLastCode,
      }),
      [algorithmId, mode, helpUsed, progress],
    ),
    !!progress.aliveCompleted,
  );

  // Unified Reset Function for the component
  const handleReset = useCallback(() => {
    setHelpUsed(false);
    // 1. Update local store
    resetAlgorithmProgressTab(algorithmId, 'alive');

    // 2. Synchronize with analytics and flush any pending updates
    updateProgress(
      {
        aliveCompleted: false,
        aliveHelpUsed: false,
        aliveBestScore: 0,
        aliveCodeSubmissions: 0,
        aliveLastCode: '',
        aliveTotalTimeMs: 0,
        aliveCompletedAt: null,
      },
      true, // syncNow
    );

    // 3. Immediate Sync to Backend when authenticated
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
      }).catch((err) => console.error('[Alive] Failed to sync reset:', err));
    }

    trackEvent('alive_reset');
    startTime.current = Date.now();
    lastTickRef.current = Date.now();
  }, [algorithmId, resetAlgorithmProgressTab, sessionStatus, trackEvent, updateProgress]);

  const progressRef = useRef(progress);
  React.useEffect(() => {
    progressRef.current = progress;
  }, [progress]);

  // Track spent time on unmount
  React.useEffect(() => {
    return () => {
      const delta = Date.now() - lastTickRef.current;
      const currentTotal = progressRef.current?.aliveTotalTimeMs || 0;
      updateProgress({
        aliveTotalTimeMs: currentTotal + delta,
      });
    };
  }, [algorithmId, updateProgress]);

  return (
    <div className="w-full max-w-4xl mx-auto">
      {mode === 'code' ? (
        <CodeMode
          algorithmId={algorithmId}
          trackEvent={trackEvent}
          updateProgress={updateProgress}
          handleReset={handleReset}
          progress={progress}
          startTime={startTime.current}
          helpUsed={helpUsed}
          onMistake={onMistake}
          onSwitchToNodes={() => {
            setMode('nodes');
            setHelpUsed(true);
            trackEvent('alive_help_activated');
          }}
          t={t}
        />
      ) : (
        <NodeMode
          algorithmId={algorithmId}
          trackEvent={trackEvent}
          updateProgress={updateProgress}
          handleReset={handleReset}
          startTime={startTime.current}
          t={t}
          onMistake={onMistake}
        />
      )}
    </div>
  );
}

// ─── Code Mode ─────────────────────────────────────────────────

interface CodeModeProps {
  algorithmId: string;
  trackEvent: (type: string, data?: Record<string, unknown>) => void;
  updateProgress: (updates: Partial<AlgorithmProgress>, syncNow?: boolean) => void;
  handleReset: () => void;
  progress: Partial<AlgorithmProgress>;
  startTime: number;
  helpUsed: boolean;
  onSwitchToNodes: () => void;
  t: (key: string) => string;
  onMistake?: () => void;
}

function CodeMode({
  algorithmId,
  trackEvent,
  updateProgress,
  handleReset,
  progress,
  startTime,
  helpUsed,
  onSwitchToNodes,
  t,
  onMistake,
}: CodeModeProps) {
  const { locale } = useLocale();
  const [code, setCode] = useState(() => progress?.aliveLastCode || '');
  const [result, setResult] = useState<CodeAnalysisResult | null>(null);
  const [submissions, setSubmissions] = useState(() => progress?.aliveCodeSubmissions || 0);
  const [isRunning, setIsRunning] = useState(false);
  const runIdRef = useRef(0);
  const isMountedRef = useRef(true);
  const gutterRef = useRef<HTMLDivElement>(null);
  const prevAlgoIdRef = useRef(algorithmId);
  const hasHydratedCodeRef = useRef(Boolean(progress?.aliveLastCode));

  // Restore saved code if store hydrates once or algorithmId changes (without blocking manual clear)
  useEffect(() => {
    if (prevAlgoIdRef.current !== algorithmId) {
      prevAlgoIdRef.current = algorithmId;
      hasHydratedCodeRef.current = Boolean(progress?.aliveLastCode);
      setCode(progress?.aliveLastCode || '');
      setSubmissions(progress?.aliveCodeSubmissions || 0);
      setResult(null);
    } else if (!hasHydratedCodeRef.current && progress?.aliveLastCode) {
      hasHydratedCodeRef.current = true;
      setCode(progress.aliveLastCode);
    }
  }, [algorithmId, progress?.aliveLastCode, progress?.aliveCodeSubmissions]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      runIdRef.current += 1;
    };
  }, []);

  const patterns = useMemo(() => getCodePatterns(algorithmId), [algorithmId]);

  const handleRun = useCallback(async () => {
    if (!patterns || isRunning) return;

    const runId = ++runIdRef.current;
    setIsRunning(true);

    try {
      const analysis = await analyzeCodeAsync(code, patterns, algorithmId);
      if (!isMountedRef.current || runIdRef.current !== runId) return;

      const attemptNum = submissions + 1;
      setResult(analysis);
      setSubmissions(attemptNum);

      trackEvent('alive_code_submit', {
        code,
        score: analysis.score,
        isCorrect: analysis.isCorrect,
        matched: analysis.matched,
        missing: analysis.missing,
        attempt: attemptNum,
      });

      const bestScore = Math.max(progress?.aliveBestScore || 0, analysis.score);

      if (analysis.isCorrect) {
        trackEvent('alive_code_success', {
          code,
          attempts: attemptNum,
          timeMs: Date.now() - startTime,
        });
        updateProgress({
          aliveCompleted: true,
          aliveHelpUsed: helpUsed,
          aliveCodeSubmissions: attemptNum,
          aliveLastCode: code,
          aliveBestScore: bestScore,
          aliveCompletedAt: new Date().toISOString(),
        });
      } else {
        onMistake?.();
        trackEvent('alive_code_error', {
          missing: analysis.missing,
          score: analysis.score,
        });

        updateProgress({
          aliveCompleted: progress?.aliveCompleted ?? false,
          aliveLastCode: code,
          aliveBestScore: bestScore,
          aliveCodeSubmissions: attemptNum,
          aliveLastActivityAt: new Date().toISOString(),
        });
      }
    } finally {
      if (isMountedRef.current && runIdRef.current === runId) {
        setIsRunning(false);
      }
    }
  }, [
    code,
    patterns,
    isRunning,
    algorithmId,
    submissions,
    startTime,
    helpUsed,
    trackEvent,
    updateProgress,
    progress?.aliveBestScore,
    progress?.aliveCompleted,
    onMistake,
  ]);

  const handleClear = () => {
    runIdRef.current += 1;
    setIsRunning(false);
    setCode('');
    setResult(null);
    setSubmissions(0);
    handleReset();
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="font-montserrat font-bold text-lg text-black dark:text-white">
          {t('alive.title')}
        </h3>
        <div className="flex items-center gap-3">
          <button
            data-mascot-anchor="alive-switch-btn"
            onClick={onSwitchToNodes}
            className="flex items-center gap-2 px-4 py-2 rounded-xl font-montserrat font-bold text-xs bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500/20 transition-all"
          >
            <HelpCircle className="w-4 h-4" />
            {t('alive.help')}
          </button>
        </div>
      </div>

      {/* Reference panel — what elements are needed */}
      <div className="flex flex-wrap gap-2 p-3 rounded-xl bg-gray-50/80 dark:bg-white/5 border border-gray-100 dark:border-white/5">
        <span className="font-montserrat font-bold text-xs text-gray-500 mr-2 self-center">
          {t('alive.reference')}:
        </span>
        {patterns?.map((p) => {
          const found = result?.details.find((d) => d.id === p.id);
          return (
            <span
              key={p.id}
              className={`px-3 py-1 rounded-lg font-montserrat text-xs font-bold transition-all ${
                found?.found
                  ? 'bg-green-500/10 text-green-600 dark:text-green-400 border border-green-500/20'
                  : result
                    ? 'bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/20'
                    : 'bg-white dark:bg-[#1a1a1a] text-gray-500 border border-gray-200 dark:border-white/10'
              }`}
            >
              {found?.found && <CheckCircle className="w-3 h-3 inline mr-1 -mt-0.5" />}
              {result && !found?.found && <XCircle className="w-3 h-3 inline mr-1 -mt-0.5" />}
              {localizePatternLabel(p.label, locale)}
            </span>
          );
        })}
      </div>

      {/* Code Editor */}
      <div className="rounded-2xl bg-[#1e1e2e] dark:bg-[#0d0d0d] border border-gray-200 dark:border-white/5 shadow-xl overflow-hidden">
        <div className="flex items-center gap-2 px-4 py-3 bg-[#181825] dark:bg-[#080808] border-b border-white/5">
          <div className="w-3 h-3 rounded-full bg-red-500/60" />
          <div className="w-3 h-3 rounded-full bg-yellow-500/60" />
          <div className="w-3 h-3 rounded-full bg-green-500/60" />
          <span className="ml-3 text-xs font-mono text-gray-500">JavaScript</span>
        </div>
        <div className="relative overflow-hidden">
          {/* Line numbers */}
          <div
            ref={gutterRef}
            className="absolute left-0 top-0 bottom-0 w-10 bg-[#1a1a2e] dark:bg-[#0a0a0a] border-r border-white/5 flex flex-col items-end pr-2 pt-4 pb-4 overflow-hidden pointer-events-none select-none"
          >
            {code.split('\n').map((_, i) => (
              <span key={i} className="text-xs font-mono text-gray-600 leading-6 shrink-0">
                {i + 1}
              </span>
            ))}
          </div>
          <textarea
            data-mascot-anchor="alive-code-editor"
            value={code}
            onChange={(e) => {
              setCode(e.target.value);
              setResult(null);
            }}
            onScroll={(e) => {
              if (gutterRef.current) {
                gutterRef.current.scrollTop = e.currentTarget.scrollTop;
              }
            }}
            placeholder={t('alive.placeholder')}
            spellCheck={false}
            className="w-full min-h-[300px] max-h-[500px] p-4 pl-14 bg-transparent text-gray-200 font-mono text-sm leading-6 resize-y outline-none placeholder:text-gray-600"
          />
        </div>
      </div>

      {/* Action buttons */}
      <div className="flex items-center gap-3">
        <button
          data-mascot-anchor="alive-run-btn"
          onClick={handleRun}
          disabled={!code.trim() || isRunning}
          className="flex items-center gap-2 px-6 py-3 rounded-2xl font-montserrat font-bold text-sm bg-[#269984] text-white shadow-lg shadow-[#269984]/20 hover:bg-[#1f7a6a] transition-all active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed"
        >
          {isRunning ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Play className="w-4 h-4 fill-current" />
          )}
          {t('alive.run')}
        </button>
        <button
          onClick={handleClear}
          className="flex items-center gap-2 px-4 py-3 rounded-2xl font-montserrat font-bold text-xs text-gray-400 hover:bg-gray-100 dark:hover:bg-white/5 transition-all"
        >
          <Trash2 className="w-4 h-4" />
          {t('alive.clear')}
        </button>
        {submissions > 0 && (
          <span className="ml-auto font-montserrat font-bold text-xs text-gray-500">
            {t('alive.score')}: {result?.score || 0}/100
          </span>
        )}
      </div>

      {/* Analysis Result */}
      <AnimatePresence>
        {result && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className={`p-5 rounded-2xl border shadow-sm ${
              result.isCorrect
                ? 'bg-green-500/5 border-green-500/20'
                : 'bg-red-500/5 border-red-500/20'
            }`}
          >
            {result.isCorrect ? (
              <div className="flex items-center gap-3">
                <CheckCircle className="w-8 h-8 text-green-500" />
                <div>
                  <h4 className="font-montserrat font-bold text-green-600 dark:text-green-400">
                    {t('alive.success')}
                  </h4>
                  <p className="font-montserrat text-sm text-green-600/70 dark:text-green-400/70 mt-1">
                    🎉{' '}
                    {submissions === 1
                      ? t('alive.first_try')
                      : t('alive.attempts').replace('{count}', String(submissions))}
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-amber-500" />
                  <span className="font-montserrat font-bold text-sm text-gray-700 dark:text-gray-300">
                    {t('alive.score')}: {result.score}/100
                  </span>
                </div>
                {result.missing.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {result.missing.map((m) => (
                      <span
                        key={m}
                        className="px-3 py-1 rounded-lg bg-red-500/10 text-red-600 dark:text-red-400 font-montserrat text-xs font-bold border border-red-500/20"
                      >
                        {t('alive.missing').replace('{element}', localizePatternLabel(m, locale))}
                      </span>
                    ))}
                  </div>
                )}
                {/* Real Code Execution Feedback */}
                {result.executionPassed !== undefined && (
                  <div className="mt-2 pt-3 border-t border-red-500/10 dark:border-red-500/20">
                    <h5 className="font-montserrat font-bold text-xs text-gray-700 dark:text-gray-300 mb-2 uppercase tracking-wide">
                      {t('alive.test_execution')}
                    </h5>
                    {result.executionPassed ? (
                      <div className="flex items-center gap-2 text-green-600 dark:text-green-400">
                        <CheckCircle className="w-4 h-4" />
                        <span className="text-xs font-bold">{t('alive.passed')}</span>
                      </div>
                    ) : (
                      <div className="flex items-start gap-2 text-red-600 dark:text-red-400 bg-red-500/5 p-2 rounded-lg border border-red-500/10">
                        <XCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                        <span className="text-xs font-bold font-mono">
                          {formatAliveExecutionError(result.executionError, t)}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Node Mode ─────────────────────────────────────────────────

interface NodeModeProps {
  algorithmId: string;
  trackEvent: (type: string, data?: Record<string, unknown>) => void;
  updateProgress: (updates: Partial<AlgorithmProgress>, syncNow?: boolean) => void;
  handleReset: () => void;
  startTime: number;
  t: (key: string) => string;
  onMistake?: () => void;
}

function NodeMode({
  algorithmId,
  trackEvent,
  updateProgress,
  handleReset,
  startTime,
  t,
  onMistake,
}: NodeModeProps) {
  const allNodes = useMemo(() => getAlgorithmNodes(algorithmId) || [], [algorithmId]);

  // Palette: shuffled nodes
  const shuffledPalette = useMemo(() => [...allNodes].sort(() => Math.random() - 0.5), [allNodes]);

  const [palette, setPalette] = useState<AlgorithmNode[]>(shuffledPalette);
  const [program, setProgram] = useState<AlgorithmNode[]>([]);
  const [result, setResult] = useState<'correct' | 'incorrect' | null>(null);
  const [attempts, setAttempts] = useState(0);
  const programRef = React.useRef<HTMLDivElement>(null);
  const prevNodeAlgoIdRef = React.useRef(algorithmId);

  useEffect(() => {
    if (prevNodeAlgoIdRef.current !== algorithmId) {
      prevNodeAlgoIdRef.current = algorithmId;
      setPalette(shuffledPalette);
      setProgram([]);
      setResult(null);
      setAttempts(0);
    }
  }, [algorithmId, shuffledPalette]);

  // Drag interaction states
  const [draggingNode, setDraggingNode] = useState<AlgorithmNode | null>(null);
  const [dragHoverIndex, setDragHoverIndex] = useState<number | null>(null);

  // Add node to program
  const addNode = useCallback(
    (node: AlgorithmNode, atIndex?: number) => {
      setPalette((p) => p.filter((n) => n.id !== node.id));
      setProgram((p) => {
        if (p.some((n) => n.id === node.id)) return p; // Prevent duplicates!
        const next = [...p];
        if (typeof atIndex === 'number' && atIndex >= 0 && atIndex <= p.length) {
          next.splice(atIndex, 0, node);
        } else {
          next.push(node);
        }
        return next;
      });
      setResult(null);
      trackEvent('alive_node_place', { nodeId: node.id, position: atIndex ?? program.length });
    },
    [program.length, trackEvent],
  );

  // Handle Drag Move (to show preview)
  const onPaletteDrag = (_event: unknown, info: PanInfo) => {
    if (!programRef.current) return;

    const rect = programRef.current.getBoundingClientRect();
    const scrollY = window.scrollY || window.pageYOffset;
    const scrollX = window.scrollX || window.pageXOffset;

    // Page-relative coordinates for the container
    const pageRectTop = rect.top + scrollY;
    const pageRectBottom = rect.bottom + scrollY;
    const pageRectLeft = rect.left + scrollX;
    const pageRectRight = rect.right + scrollX;

    const x = info.point.x;
    const y = info.point.y;

    // Use a larger hit box for easier dropping (add DROP_THRESHOLD padding conceptually)
    const padding = DROP_THRESHOLD;
    const isOver =
      x >= pageRectLeft - padding &&
      x <= pageRectRight + padding &&
      y >= pageRectTop - padding &&
      y <= pageRectBottom + padding;

    if (isOver) {
      // Use pure mathematical index calculation to be completely immune to
      // DOM node layout animations and visual shifting during Framer Motion updates.
      // Container has p-6 (24px padding). Items are 56px height + space-y-2 (8px gap) = 64px stride.
      const offsetY = y - pageRectTop - 24;

      // Calculate which "slot" the pointer is hovering over.
      // Center of slot 0 is 28px. Threshold between slot 0 and 1 is 28px + 36px offset.
      let insertIndex = Math.max(0, Math.floor((offsetY + 36) / 64));

      if (insertIndex > program.length) {
        insertIndex = program.length;
      }

      setDragHoverIndex(insertIndex);
    } else {
      setDragHoverIndex(null);
    }
  };

  // Handle Drag End from Palette
  const onPaletteDragEnd = (_event: unknown, _info: unknown, node: AlgorithmNode) => {
    if (dragHoverIndex !== null) {
      addNode(node, dragHoverIndex);
    }
    setDraggingNode(null);
    setDragHoverIndex(null);
  };

  // Handle Drag End from Program (to remove/move back)
  const onProgramDragEnd = (_event: unknown, info: PanInfo, node: AlgorithmNode) => {
    if (!programRef.current) return;

    const rect = programRef.current.getBoundingClientRect();
    const scrollY = window.scrollY || window.pageYOffset;
    const scrollX = window.scrollX || window.pageXOffset;

    const pageRectTop = rect.top + scrollY;
    const pageRectBottom = rect.bottom + scrollY;
    const pageRectLeft = rect.left + scrollX;
    const pageRectRight = rect.right + scrollX;

    const x = info.point.x;
    const y = info.point.y;

    // If dragged outside the program area, remove it
    if (x < pageRectLeft || x > pageRectRight || y < pageRectTop || y > pageRectBottom) {
      removeNode(node);
    }
  };

  // Remove node from program
  const removeNode = (node: AlgorithmNode) => {
    setProgram((p) => p.filter((n) => n.id !== node.id));
    setPalette((p) => [...p, node].sort(() => Math.random() - 0.5));
    setResult(null);
    trackEvent('alive_node_remove', { nodeId: node.id });
  };

  // Run / check the order
  const handleRun = () => {
    setAttempts((a) => a + 1);

    // Check: no distractors, correct order
    const hasDistractor = program.some((n) => n.isDistractor);
    const correctNodes = allNodes.filter((n) => !n.isDistractor).sort((a, b) => a.order - b.order);
    const isCorrectOrder =
      !hasDistractor &&
      program.length === correctNodes.length &&
      program.every((n, i) => n.id === correctNodes[i].id);

    trackEvent('alive_node_run', {
      order: program.map((n) => n.id),
      isCorrect: isCorrectOrder,
      attempt: attempts + 1,
    });

    if (isCorrectOrder) {
      setResult('correct');
      trackEvent('alive_node_complete', {
        helpUsed: true,
        attempts: attempts + 1,
        timeMs: Date.now() - startTime,
      });
      updateProgress({
        aliveCompleted: true,
        aliveHelpUsed: true,
        aliveCodeSubmissions: attempts + 1,
        aliveBestScore: 100,
        aliveCompletedAt: new Date().toISOString(),
      });
    } else {
      onMistake?.();
      setResult('incorrect');
      updateProgress({
        aliveLastActivityAt: new Date().toISOString(),
      });
    }
  };

  // Clear all
  const handleClear = () => {
    setProgram([]);
    setPalette([...allNodes].sort(() => Math.random() - 0.5));
    setResult(null);
    setAttempts(0);
    handleReset();
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="font-montserrat font-bold text-lg text-black dark:text-white">
          {t('alive.title')}
        </h3>
        <span className="px-3 py-1 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 font-montserrat text-xs font-bold">
          {t('alive.help_active')}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Palette */}
        <div className="space-y-3">
          <h4 className="font-montserrat font-bold text-sm text-gray-500 uppercase tracking-widest">
            {t('alive.available_blocks')}
          </h4>
          <div className="space-y-2 min-h-[200px] p-4 rounded-2xl bg-gray-50/50 dark:bg-white/5 border-2 border-dashed border-gray-200 dark:border-white/10">
            {palette.length === 0 && (
              <p className="text-center text-gray-400 font-montserrat text-sm py-8">
                {t('alive.all_placed')}
              </p>
            )}
            {palette.map((node) => (
              <motion.div
                key={node.id}
                drag
                dragSnapToOrigin
                onDragStart={() => setDraggingNode(node)}
                onDrag={(e, info) => onPaletteDrag(e, info)}
                onDragEnd={(e, info) => onPaletteDragEnd(e, info, node)}
                whileDrag={{ scale: 1.05, zIndex: 50, cursor: 'grabbing' }}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onTap={() => addNode(node)}
                className={`w-full flex items-center gap-3 p-3 rounded-xl border-l-4 bg-white dark:bg-[#1a1a1a] border border-gray-100 dark:border-white/5 shadow-sm hover:shadow-md transition-shadow cursor-grab border-l-gray-300 dark:border-l-gray-700 ${
                  draggingNode?.id === node.id ? 'opacity-50' : ''
                }`}
              >
                <span className="text-xl pointer-events-none">{node.icon}</span>
                <span className="font-mono text-sm text-black dark:text-white font-bold pointer-events-none">
                  {node.label}
                </span>
              </motion.div>
            ))}
          </div>
        </div>

        {/* Program */}
        <div className="space-y-3">
          <h4 className="font-montserrat font-bold text-sm text-gray-500 uppercase tracking-widest">
            {t('alive.your_program')}
          </h4>
          <div
            ref={programRef}
            className="space-y-2 min-h-[300px] p-6 rounded-3xl bg-white dark:bg-[#0a0a0a] border-2 border-dashed border-[#269984]/20 shadow-[inner_0_2px_12px_rgba(0,0,0,0.05)] transition-colors hover:border-[#269984]/40"
          >
            {program.length === 0 && (
              <p className="text-center text-gray-400 font-montserrat text-sm py-8">
                {t('alive.help_active')}
              </p>
            )}
            <Reorder.Group
              axis="y"
              values={program}
              onReorder={(newOrder) => {
                setProgram(newOrder);
                setResult(null);
                trackEvent('alive_node_reorder', {
                  order: newOrder.map((n) => n.id),
                });
              }}
              className="space-y-2"
            >
              {program.map((node, idx) => {
                const correctNodes = allNodes
                  .filter((n) => !n.isDistractor)
                  .sort((a, b) => a.order - b.order);
                const isCorrectAtPos =
                  result && correctNodes[idx] && node.id === correctNodes[idx].id;

                let statusColor = 'border-l-gray-300 dark:border-l-gray-700';
                if (result) {
                  statusColor = isCorrectAtPos ? 'border-l-green-500' : 'border-l-red-500';
                }

                return (
                  <React.Fragment key={`frag-${node.id}`}>
                    {dragHoverIndex === idx && (
                      <motion.div
                        key={`placeholder-${idx}`}
                        layout
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 56 }}
                        exit={{ opacity: 0, height: 0 }}
                        className="rounded-xl border-2 border-dashed border-[#269984]/50 bg-[#269984]/10"
                      />
                    )}
                    <Reorder.Item
                      value={node}
                      data-node-wrapper
                      drag
                      dragSnapToOrigin
                      onDragEnd={(e, info) => onProgramDragEnd(e, info, node)}
                    >
                      <motion.div
                        layout
                        data-node-id={node.id}
                        className={`flex items-center gap-3 p-3 rounded-xl border-l-4 bg-gray-50 dark:bg-[#151515] border border-gray-100 dark:border-white/5 shadow-sm cursor-grab active:cursor-grabbing ${statusColor}`}
                        whileDrag={{ scale: 1.05, zIndex: 60 }}
                      >
                        <span className="text-gray-400 font-mono text-xs w-5 text-right flex-shrink-0">
                          {idx + 1}
                        </span>
                        <span className="text-xl">{node.icon}</span>
                        <span className="font-mono text-sm text-black dark:text-white font-bold flex-1">
                          {node.label}
                        </span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            removeNode(node);
                          }}
                          className="p-1 rounded-lg hover:bg-red-500/10 text-gray-400 hover:text-red-500 transition-all"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </motion.div>
                    </Reorder.Item>
                  </React.Fragment>
                );
              })}
              {dragHoverIndex === program.length && (
                <motion.div
                  key="placeholder-end"
                  layout
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 56 }}
                  exit={{ opacity: 0, height: 0 }}
                  className="rounded-xl border-2 border-dashed border-[#269984]/50 bg-[#269984]/10"
                />
              )}
            </Reorder.Group>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-3">
        <button
          onClick={handleRun}
          disabled={program.length === 0}
          className="flex items-center gap-2 px-6 py-3 rounded-2xl font-montserrat font-bold text-sm bg-[#269984] text-white shadow-lg shadow-[#269984]/20 hover:bg-[#1f7a6a] transition-all active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed"
        >
          <Play className="w-4 h-4 fill-current" />
          {t('alive.run')}
        </button>
        <button
          onClick={handleClear}
          className="flex items-center gap-2 px-4 py-3 rounded-2xl font-montserrat font-bold text-xs text-gray-400 hover:bg-gray-100 dark:hover:bg-white/5 transition-all"
        >
          <Trash2 className="w-4 h-4" />
          {t('alive.clear')}
        </button>
      </div>

      {/* Result */}
      <AnimatePresence>
        {result && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className={`p-5 rounded-2xl border shadow-sm ${
              result === 'correct'
                ? 'bg-green-500/5 border-green-500/20'
                : 'bg-red-500/5 border-red-500/20'
            }`}
          >
            {result === 'correct' ? (
              <div className="flex items-center gap-3">
                <CheckCircle className="w-8 h-8 text-green-500" />
                <div>
                  <h4 className="font-montserrat font-bold text-green-600 dark:text-green-400">
                    {t('alive.success')}
                  </h4>
                  <p className="font-montserrat text-sm text-green-600/70 dark:text-green-400/70 mt-1">
                    {t('alive.used_help')}
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <XCircle className="w-8 h-8 text-red-500" />
                <p className="font-montserrat font-bold text-sm text-red-600 dark:text-red-400">
                  {t('alive.error') ||
                    'Something went wrong — check the order and remove wrong blocks'}
                </p>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
