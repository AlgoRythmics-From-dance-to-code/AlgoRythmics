'use client';

import React, { useState, useRef } from 'react';
import {
  FileText,
  Upload,
  Sparkles,
  X,
  CheckCircle2,
  Loader2,
  AlertCircle,
  Trash2,
  ArrowLeft,
  Wand2,
  BookOpen,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  extractTextFromPdfFile,
  buildRangeTextWithMarkers,
  buildExcerptForPhase,
  type ExtractedPdfResult,
} from '@/lib/courses/pdfExtractor';
import { lexicalToMarkdown } from '@/lib/courses/lexicalConverter';

export interface LocalizedTextObj {
  hu: string;
  en: string;
  ro: string;
}

export interface PdfBlueprintPhase {
  phaseId: string;
  title: LocalizedTextObj;
  summary: LocalizedTextObj;
  sourceView: 'info' | 'quiz' | 'match' | 'order' | 'gap-fill' | 'debug';
  pageStart: number;
  pageEnd: number;
  keyConcepts: string;
  maxPoints: number;
}

export interface PdfCourseBlueprint {
  title: LocalizedTextObj;
  slug: string;
  summary: LocalizedTextObj;
  heroTagline: LocalizedTextObj;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  estimatedMinutes: number;
  icon: string;
  phases: PdfBlueprintPhase[];
}

export interface GeneratedPdfCoursePayload {
  title: LocalizedTextObj;
  slug: string;
  summary: LocalizedTextObj;
  heroTagline: LocalizedTextObj;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  estimatedMinutes: number;
  icon: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  phases: any[];
}

const PHASE_VIEW_OPTIONS: Array<{
  value: PdfBlueprintPhase['sourceView'];
  label: string;
  badgeColor: string;
}> = [
  {
    value: 'info',
    label: 'Elmélet (Markdown)',
    badgeColor: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
  },
  {
    value: 'quiz',
    label: 'Kvíz',
    badgeColor: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  },
  {
    value: 'match',
    label: 'Párosítás',
    badgeColor: 'bg-purple-500/15 text-purple-700 dark:text-purple-300',
  },
  {
    value: 'order',
    label: 'Sorrendezés',
    badgeColor: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  },
  {
    value: 'gap-fill',
    label: 'Kitöltős feladat',
    badgeColor: 'bg-teal-500/15 text-teal-700 dark:text-teal-300',
  },
  {
    value: 'debug',
    label: 'Hibakeresés (Kód)',
    badgeColor: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
  },
];

function ensureLoc(val: unknown, fallback = ''): LocalizedTextObj {
  if (val && typeof val === 'object' && !Array.isArray(val)) {
    const o = val as Record<string, unknown>;
    const hu = typeof o.hu === 'string' && o.hu.trim() ? o.hu.trim() : '';
    const en = typeof o.en === 'string' && o.en.trim() ? o.en.trim() : '';
    const ro = typeof o.ro === 'string' && o.ro.trim() ? o.ro.trim() : '';
    const best = hu || en || ro || fallback;
    return { hu: hu || best, en: en || best, ro: ro || best };
  }
  const s = typeof val === 'string' && val.trim() ? val.trim() : fallback;
  return { hu: s, en: s, ro: s };
}

export default function PdfCourseGeneratorModal({
  isOpen,
  onClose,
  onCourseGenerated,
  lang = 'hu',
}: {
  isOpen: boolean;
  onClose: () => void;
  onCourseGenerated: (course: GeneratedPdfCoursePayload) => void;
  lang?: 'hu' | 'en' | 'ro';
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cancelRef = useRef(false);

  const [step, setStep] = useState<'upload' | 'blueprint' | 'generating'>('upload');
  const [isDragging, setIsDragging] = useState(false);

  // Step 1: PDF reading & options
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractProgress, setExtractProgress] = useState<{ current: number; total: number } | null>(
    null,
  );
  const [extractedPdf, setExtractedPdf] = useState<ExtractedPdfResult | null>(null);
  const [extractError, setExtractError] = useState<string | null>(null);

  const [pageStart, setPageStart] = useState(1);
  const [pageEnd, setPageEnd] = useState(1);
  const [desiredPhases, setDesiredPhases] = useState(7);
  const [difficulty, setDifficulty] = useState<'Auto' | 'Beginner' | 'Intermediate' | 'Advanced'>(
    'Auto',
  );
  const [teacherNote, setTeacherNote] = useState('');

  // Step 2: Blueprint
  const [isBuildingBlueprint, setIsBuildingBlueprint] = useState(false);
  const [blueprint, setBlueprint] = useState<PdfCourseBlueprint | null>(null);

  // Step 3: Phase-by-phase generation
  const [phaseStatuses, setPhaseStatuses] = useState<
    Array<'pending' | 'running' | 'done' | 'error'>
  >([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [generatedPhases, setGeneratedPhases] = useState<any[]>([]);
  const [isGeneratingPhases, setIsGeneratingPhases] = useState(false);

  if (!isOpen) return null;

  const resetAll = () => {
    cancelRef.current = true;
    setStep('upload');
    setIsExtracting(false);
    setExtractProgress(null);
    setExtractedPdf(null);
    setExtractError(null);
    setBlueprint(null);
    setPhaseStatuses([]);
    setGeneratedPhases([]);
    setIsGeneratingPhases(false);
    setIsBuildingBlueprint(false);
  };

  const handleClose = () => {
    if (isGeneratingPhases) {
      cancelRef.current = true;
    }
    onClose();
  };

  const processPdfFile = async (file: File) => {
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      toast.error('Kérjük, PDF (.pdf) fájlt válassz ki!');
      return;
    }

    setExtractError(null);
    setExtractedPdf(null);
    setIsExtracting(true);
    setExtractProgress({ current: 0, total: 1 });

    try {
      const result = await extractTextFromPdfFile(file, (cur, tot) => {
        setExtractProgress({ current: cur, total: tot });
      });

      if (result.totalChars < 80) {
        setExtractError(
          'Nem találtunk kiolvasható szöveget ebben a PDF-ben. Ha beszkennelt képekből áll, kérjük tölts fel szöveges (kereshető) PDF-et!',
        );
        return;
      }

      setExtractedPdf(result);
      setPageStart(1);
      setPageEnd(result.totalPages);
      // Pick a smart default phase count based on PDF length
      setDesiredPhases(result.totalPages <= 6 ? 5 : result.totalPages <= 20 ? 7 : 9);
      toast.success(
        `PDF beolvasva: ${result.totalPages} oldal, ${result.totalWords.toLocaleString()} szó`,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Nem sikerült feldolgozni a PDF fájlt.';
      setExtractError(msg);
      toast.error(msg);
    } finally {
      setIsExtracting(false);
    }
  };

  const handleCreateBlueprint = async () => {
    if (!extractedPdf) return;
    const safeStart = Math.max(1, Math.min(pageStart, extractedPdf.totalPages));
    const safeEnd = Math.max(safeStart, Math.min(pageEnd, extractedPdf.totalPages));

    const rangeText = buildRangeTextWithMarkers(extractedPdf.pages, safeStart, safeEnd);
    if (rangeText.length < 80) {
      toast.error('A kiválasztott oldaltartomány nem tartalmaz elegendő szöveget.');
      return;
    }

    setIsBuildingBlueprint(true);
    try {
      const res = await fetch('/api/ai/generate-course/from-pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: extractedPdf.fileName,
          pdfText: rangeText,
          pageStart: safeStart,
          pageEnd: safeEnd,
          desiredPhases,
          difficulty,
          teacherNote: teacherNote.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Nem sikerült elkészíteni a kurzus vázlatát.');
      }
      setBlueprint(data.blueprint as PdfCourseBlueprint);
      setStep('blueprint');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Hiba történt a vázlatkészítés során.');
    } finally {
      setIsBuildingBlueprint(false);
    }
  };

  const generateSinglePhase = async (
    bp: PdfCourseBlueprint,
    phase: PdfBlueprintPhase,
    prevTitles: string[],
  ) => {
    if (!extractedPdf) throw new Error('Missing PDF');

    const excerpt = buildExcerptForPhase(
      extractedPdf.pages,
      phase.pageStart,
      phase.pageEnd,
      pageStart,
      pageEnd,
    );

    const customInstruction = [
      phase.keyConcepts ? `Kulcsfogalmak a PDF-ből: ${phase.keyConcepts}` : '',
      teacherNote.trim() ? `Tanári kérés: ${teacherNote.trim()}` : '',
    ]
      .filter(Boolean)
      .join(' | ');

    const res = await fetch('/api/ai/generate-course/phase', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        courseContext: {
          topic: bp.title.hu || bp.title.en,
          title: bp.title.hu || bp.title.en,
          difficulty: bp.difficulty,
          algorithmId: 'general',
        },
        phase: {
          phaseId: phase.phaseId,
          title: phase.title,
          summary: phase.summary,
          sourceView: phase.sourceView,
          sourceAlgorithmId: 'general',
          maxPoints: phase.maxPoints,
        },
        previousPhasesSummary: prevTitles,
        customInstruction: customInstruction || undefined,
        sourceMaterial: excerpt,
      }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'A fázis generálása sikertelen.');
    }

    const data = await res.json();
    const gen = data.phase;

    let infoContent = gen.infoContent;
    if (infoContent) {
      if (typeof infoContent === 'object' && infoContent !== null && !infoContent.root) {
        infoContent = {
          hu: lexicalToMarkdown(infoContent.hu),
          en: lexicalToMarkdown(infoContent.en),
          ro: lexicalToMarkdown(infoContent.ro),
        };
      } else {
        const md = lexicalToMarkdown(infoContent);
        infoContent = { hu: md, en: md, ro: md };
      }
    }

    return {
      phaseId: phase.phaseId,
      title: ensureLoc(gen.title, phase.title.hu),
      sourceView: phase.sourceView,
      sourceAlgorithmId: 'general',
      summary: ensureLoc(gen.summary, phase.summary.hu),
      maxPoints: gen.maxPoints ?? phase.maxPoints ?? 10,
      askConfidence: phase.sourceView !== 'info',
      customVideoId: gen.customVideoId || '',
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      quiz: (gen.quiz || []).map((q: any) => ({
        question: ensureLoc(q.question),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        options: (q.options || []).map((opt: any) => ({
          option: ensureLoc(typeof opt === 'object' && opt?.option ? opt.option : opt),
        })),
        correctIndex: Math.min(
          Math.max(0, Number(q.correctIndex) || 0),
          Math.max(0, (q.options || []).length - 1),
        ),
        explanation: ensureLoc(q.explanation),
      })),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      matching: (gen.matching || []).map((m: any) => ({
        left: ensureLoc(m.left),
        right: ensureLoc(m.right),
      })),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ordering: (gen.ordering || []).map((o: any) => ({
        text: ensureLoc(o.text),
      })),
      debugCode: gen.debugCode || '',
      expectedCode: gen.expectedCode || '',
      gapFillContent: gen.gapFillContent ? ensureLoc(gen.gapFillContent) : undefined,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      gapFillOptions: (gen.gapFillOptions || []).map((g: any) => ({
        option: ensureLoc(typeof g === 'object' && g?.option ? g.option : g),
      })),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      gapFillSolutions: (gen.gapFillSolutions || []).map((s: any) => ({
        solution: ensureLoc(typeof s === 'object' && s?.solution ? s.solution : s),
      })),
      infoContent,
      mascotLine: ensureLoc(gen.mascotLine, 'Kezdjük el ezt a lépést!'),
      mascotMistakeLine: ensureLoc(gen.mascotMistakeLine, 'Semmi baj, próbáld újra!'),
      hintCopy: ensureLoc(gen.hintCopy, 'Nézd át még egyszer a lényeget!'),
      idleHelp: ensureLoc(gen.idleHelp, 'Folytassuk, amikor készen állsz!'),
      isGenerated: true,
    };
  };

  const handleGenerateAllPhases = async () => {
    if (!blueprint || blueprint.phases.length === 0) return;

    cancelRef.current = false;
    setStep('generating');
    setIsGeneratingPhases(true);

    const total = blueprint.phases.length;
    const statuses: Array<'pending' | 'running' | 'done' | 'error'> = Array.from(
      { length: total },
      () => 'pending',
    );
    setPhaseStatuses([...statuses]);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const builtPhases: any[] = [];
    const coveredTitles: string[] = [];

    for (let i = 0; i < total; i++) {
      if (cancelRef.current) break;

      statuses[i] = 'running';
      setPhaseStatuses([...statuses]);

      try {
        const built = await generateSinglePhase(blueprint, blueprint.phases[i], coveredTitles);
        builtPhases.push(built);
        coveredTitles.push(blueprint.phases[i].title.hu);
        statuses[i] = 'done';
      } catch (err) {
        console.error(`Phase ${i + 1} failed:`, err);
        statuses[i] = 'error';
      }
      setPhaseStatuses([...statuses]);
      setGeneratedPhases([...builtPhases]);
    }

    setIsGeneratingPhases(false);

    if (!cancelRef.current && builtPhases.length > 0) {
      const failedCount = statuses.filter((s) => s === 'error').length;
      if (failedCount === 0) {
        toast.success(`Mind a ${builtPhases.length} fázis elkészült a PDF-ből!`);
        onCourseGenerated({
          title: blueprint.title,
          slug: blueprint.slug,
          summary: blueprint.summary,
          heroTagline: blueprint.heroTagline,
          difficulty: blueprint.difficulty,
          estimatedMinutes: blueprint.estimatedMinutes,
          icon: blueprint.icon,
          phases: builtPhases,
        });
        resetAll();
        onClose();
      } else {
        toast.warning(
          `${builtPhases.length} / ${total} fázis elkészült. A kész fázisokat máris megnyithatod a szerkesztőben!`,
        );
      }
    }
  };

  const completedCount = phaseStatuses.filter((s) => s === 'done').length;
  const totalBlueprintPhases = blueprint?.phases.length || 0;
  const progressPct =
    totalBlueprintPhases > 0 ? Math.round((completedCount / totalBlueprintPhases) * 100) : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="w-full max-w-3xl rounded-3xl bg-white dark:bg-[#141414] border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden my-auto max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-5 bg-gradient-to-r from-[#269984]/15 via-emerald-500/10 to-indigo-500/10 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#269984] text-white flex items-center justify-center shadow-md">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                Kurzus generálása PDF-ből
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#269984]/15 text-[#269984]">
                  AI • 3 nyelv
                </span>
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Töltsd fel a meglévő jegyzetedet vagy diasorodat — az AI interaktív kurzust épít
                belőle.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 text-slate-500"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {/* STEP 1: UPLOAD PDF */}
          {step === 'upload' && (
            <>
              {/* Dropzone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) void processPdfFile(file);
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`rounded-2xl border-2 border-dashed p-8 text-center cursor-pointer transition-all ${
                  isDragging
                    ? 'border-[#269984] bg-[#269984]/10 scale-[1.01]'
                    : extractedPdf
                      ? 'border-emerald-400 bg-emerald-50/50 dark:bg-emerald-500/5'
                      : 'border-slate-300 dark:border-white/15 hover:border-[#269984] bg-slate-50/70 dark:bg-white/5'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/pdf,.pdf"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void processPdfFile(file);
                  }}
                />

                {isExtracting ? (
                  <div className="space-y-3">
                    <Loader2 className="w-10 h-10 text-[#269984] animate-spin mx-auto" />
                    <p className="font-bold text-slate-800 dark:text-white">
                      PDF feldolgozása helyben a böngészőben...
                    </p>
                    {extractProgress && (
                      <p className="text-xs text-slate-500">
                        {extractProgress.current} / {extractProgress.total} oldal beolvasva
                      </p>
                    )}
                  </div>
                ) : extractedPdf ? (
                  <div className="space-y-2">
                    <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
                    <p className="font-bold text-slate-900 dark:text-white">
                      {extractedPdf.fileName}
                    </p>
                    <p className="text-xs text-emerald-700 dark:text-emerald-300 font-semibold">
                      {extractedPdf.totalPages} oldal • {extractedPdf.totalWords.toLocaleString()}{' '}
                      szó • {(extractedPdf.fileSizeBytes / (1024 * 1024)).toFixed(1)} MB
                    </p>
                    <p className="text-xs text-slate-400 pt-1">
                      Kattints ide másik PDF kiválasztásához
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="w-14 h-14 rounded-2xl bg-[#269984]/15 text-[#269984] flex items-center justify-center mx-auto mb-3">
                      <Upload className="w-7 h-7" />
                    </div>
                    <p className="font-bold text-slate-900 dark:text-white text-base">
                      Húzd ide a PDF fájlt, vagy kattints a tallózáshoz
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Akár nagy (50–100+ oldalas) egyetemi jegyzeteket és diasorokat is támogat.
                    </p>
                  </div>
                )}
              </div>

              {extractError && (
                <div className="rounded-xl p-4 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 text-sm flex items-start gap-2.5">
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                  <span>{extractError}</span>
                </div>
              )}

              {/* Simple Teacher Options (only shown once PDF is loaded) */}
              {extractedPdf && (
                <div className="rounded-2xl p-5 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {/* Page range */}
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                        Oldaltartomány (1–{extractedPdf.totalPages})
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={1}
                          max={extractedPdf.totalPages}
                          value={pageStart}
                          onChange={(e) => setPageStart(Math.max(1, Number(e.target.value) || 1))}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#1a1a1a] text-sm font-bold text-center"
                        />
                        <span className="text-slate-400 font-bold">–</span>
                        <input
                          type="number"
                          min={pageStart}
                          max={extractedPdf.totalPages}
                          value={pageEnd}
                          onChange={(e) =>
                            setPageEnd(
                              Math.min(
                                extractedPdf.totalPages,
                                Math.max(pageStart, Number(e.target.value) || pageStart),
                              ),
                            )
                          }
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#1a1a1a] text-sm font-bold text-center"
                        />
                      </div>
                    </div>

                    {/* Desired phase count */}
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                        Fázisok száma
                      </label>
                      <select
                        value={desiredPhases}
                        onChange={(e) => setDesiredPhases(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#1a1a1a] text-sm font-bold"
                      >
                        {[4, 5, 6, 7, 8, 9, 10, 12].map((n) => (
                          <option key={n} value={n}>
                            {n} fázis (~{n * 4} perc)
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Difficulty */}
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                        Nehézségi szint
                      </label>
                      <select
                        value={difficulty}
                        onChange={(e) =>
                          setDifficulty(
                            e.target.value as 'Auto' | 'Beginner' | 'Intermediate' | 'Advanced',
                          )
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#1a1a1a] text-sm font-bold"
                      >
                        <option value="Auto">Automatikus</option>
                        <option value="Beginner">Kezdő (Beginner)</option>
                        <option value="Intermediate">Közepes (Intermediate)</option>
                        <option value="Advanced">Haladó (Advanced)</option>
                      </select>
                    </div>
                  </div>

                  {/* Optional teacher focus note */}
                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                      Opcionális tanári iránymutatás
                    </label>
                    <input
                      type="text"
                      value={teacherNote}
                      onChange={(e) => setTeacherNote(e.target.value)}
                      placeholder="pl. Fókuszálj a gyakorlati példákra, vizsgakérdésekre és a bonyolultságra..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#1a1a1a] text-sm"
                    />
                  </div>
                </div>
              )}
            </>
          )}

          {/* STEP 2: REVIEW / EDIT BLUEPRINT */}
          {step === 'blueprint' && blueprint && (
            <div className="space-y-5">
              <div className="rounded-2xl p-5 bg-gradient-to-r from-[#269984]/10 to-emerald-500/10 border border-[#269984]/25">
                <div className="flex items-start gap-3">
                  <span className="text-3xl">{blueprint.icon}</span>
                  <div className="flex-1">
                    <input
                      type="text"
                      value={blueprint.title[lang] || blueprint.title.hu}
                      onChange={(e) =>
                        setBlueprint({
                          ...blueprint,
                          title: { ...blueprint.title, [lang]: e.target.value },
                        })
                      }
                      className="w-full font-extrabold text-lg bg-transparent border-b border-transparent focus:border-[#269984] outline-none text-slate-900 dark:text-white"
                    />
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                      {blueprint.summary[lang] || blueprint.summary.hu}
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-[#269984]" />
                    Javasolt kurzusfázisok ({blueprint.phases.length} db) — igény szerint
                    módosítható
                  </h3>
                </div>

                {blueprint.phases.map((p, idx) => (
                  <div
                    key={p.phaseId}
                    className="p-3.5 rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/5 flex flex-col sm:flex-row sm:items-center gap-3"
                  >
                    <span className="w-7 h-7 rounded-lg bg-[#269984]/15 text-[#269984] font-extrabold text-xs flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>

                    <div className="flex-1 min-w-0">
                      <input
                        type="text"
                        value={p.title[lang] || p.title.hu}
                        onChange={(e) => {
                          const next = [...blueprint.phases];
                          next[idx] = {
                            ...p,
                            title: { ...p.title, [lang]: e.target.value },
                          };
                          setBlueprint({ ...blueprint, phases: next });
                        }}
                        className="w-full font-bold text-sm bg-transparent border-b border-transparent focus:border-[#269984] outline-none text-slate-900 dark:text-white"
                      />
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        PDF {p.pageStart}–{p.pageEnd}. oldal • {p.summary[lang] || p.summary.hu}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <select
                        value={p.sourceView}
                        onChange={(e) => {
                          const next = [...blueprint.phases];
                          next[idx] = {
                            ...p,
                            sourceView: e.target.value as PdfBlueprintPhase['sourceView'],
                          };
                          setBlueprint({ ...blueprint, phases: next });
                        }}
                        className="px-2.5 py-1.5 rounded-lg text-xs font-bold border border-slate-200 dark:border-white/15 bg-white dark:bg-[#1a1a1a]"
                      >
                        {PHASE_VIEW_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>

                      {blueprint.phases.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            setBlueprint({
                              ...blueprint,
                              phases: blueprint.phases.filter((_, i) => i !== idx),
                            });
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                          title="Fázis eltávolítása"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* STEP 3: LIVE PHASE-BY-PHASE PROGRESS */}
          {step === 'generating' && blueprint && (
            <div className="space-y-5">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm font-bold">
                  <span className="flex items-center gap-2 text-[#269984]">
                    {isGeneratingPhases ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4" />
                    )}
                    {isGeneratingPhases
                      ? `Fázisok generálása a PDF alapján... (${completedCount}/${totalBlueprintPhases})`
                      : `Elkészült: ${completedCount}/${totalBlueprintPhases} fázis`}
                  </span>
                  <span>{progressPct}%</span>
                </div>
                <div className="w-full h-3 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#269984] to-emerald-400 transition-all duration-500"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>

              <div className="space-y-2">
                {blueprint.phases.map((p, idx) => {
                  const st = phaseStatuses[idx] || 'pending';
                  return (
                    <div
                      key={p.phaseId}
                      className={`px-4 py-3 rounded-xl border flex items-center justify-between gap-3 text-sm ${
                        st === 'done'
                          ? 'bg-emerald-50/70 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30'
                          : st === 'running'
                            ? 'bg-teal-50/70 dark:bg-teal-500/10 border-[#269984]'
                            : st === 'error'
                              ? 'bg-rose-50 dark:bg-rose-500/10 border-rose-300 dark:border-rose-500/30'
                              : 'bg-slate-50 dark:bg-white/5 border-slate-200 dark:border-white/10 opacity-60'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {st === 'done' && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                        )}
                        {st === 'running' && (
                          <Loader2 className="w-4 h-4 text-[#269984] animate-spin shrink-0" />
                        )}
                        {st === 'error' && (
                          <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
                        )}
                        {st === 'pending' && (
                          <span className="w-4 h-4 rounded-full border-2 border-slate-300 dark:border-white/20 shrink-0" />
                        )}
                        <span className="font-bold truncate">
                          {idx + 1}. {p.title[lang] || p.title.hu}
                        </span>
                      </div>
                      <span className="text-xs text-slate-500 shrink-0">
                        {PHASE_VIEW_OPTIONS.find((o) => o.value === p.sourceView)?.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-slate-200 dark:border-white/10 bg-slate-50/80 dark:bg-white/5 flex items-center justify-between gap-3 shrink-0">
          {step === 'upload' && (
            <>
              <button
                type="button"
                onClick={handleClose}
                className="px-4 py-2.5 rounded-xl text-sm font-bold text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/10"
              >
                Mégse
              </button>
              <button
                type="button"
                disabled={!extractedPdf || isExtracting || isBuildingBlueprint}
                onClick={handleCreateBlueprint}
                className="px-6 py-2.5 rounded-xl bg-[#269984] hover:bg-[#1e7e6c] disabled:opacity-40 text-white font-bold text-sm flex items-center gap-2 shadow-md"
              >
                {isBuildingBlueprint ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Vázlat elemzése...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    Vázlat készítése a PDF-ből
                  </>
                )}
              </button>
            </>
          )}

          {step === 'blueprint' && blueprint && (
            <>
              <button
                type="button"
                onClick={() => setStep('upload')}
                className="px-4 py-2.5 rounded-xl text-sm font-bold text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/10 flex items-center gap-1.5"
              >
                <ArrowLeft className="w-4 h-4" />
                Vissza
              </button>
              <button
                type="button"
                disabled={blueprint.phases.length === 0}
                onClick={handleGenerateAllPhases}
                className="px-6 py-2.5 rounded-xl bg-[#269984] hover:bg-[#1e7e6c] disabled:opacity-40 text-white font-bold text-sm flex items-center gap-2 shadow-md"
              >
                <Wand2 className="w-4 h-4" />
                Teljes kurzus legenerálása ({blueprint.phases.length} fázis)
              </button>
            </>
          )}

          {step === 'generating' && blueprint && (
            <>
              {isGeneratingPhases ? (
                <button
                  type="button"
                  onClick={() => {
                    cancelRef.current = true;
                  }}
                  className="px-4 py-2.5 rounded-xl text-sm font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                >
                  Megszakítás
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setStep('blueprint')}
                  className="px-4 py-2.5 rounded-xl text-sm font-bold text-slate-600 dark:text-slate-300"
                >
                  Vissza a vázlathoz
                </button>
              )}

              {!isGeneratingPhases && generatedPhases.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onCourseGenerated({
                      title: blueprint.title,
                      slug: blueprint.slug,
                      summary: blueprint.summary,
                      heroTagline: blueprint.heroTagline,
                      difficulty: blueprint.difficulty,
                      estimatedMinutes: blueprint.estimatedMinutes,
                      icon: blueprint.icon,
                      phases: generatedPhases,
                    });
                    resetAll();
                    onClose();
                  }}
                  className="px-6 py-2.5 rounded-xl bg-[#269984] hover:bg-[#1e7e6c] text-white font-bold text-sm flex items-center gap-2 shadow-md"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Kész fázisok megnyitása a szerkesztőben ({generatedPhases.length})
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
