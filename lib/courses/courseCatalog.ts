export type CourseSourceView =
  | 'video'
  | 'video-custom'
  | 'animation'
  | 'control'
  | 'create'
  | 'alive'
  | 'quiz'
  | 'match'
  | 'order'
  | 'debug'
  | 'gap-fill'
  | 'info'
  | 'final-challenge';

export type CourseQuizQuestion = {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
};

export type CoursePhase = {
  phaseId: string;
  title: string;
  sourceView: CourseSourceView;
  sourceAlgorithmId: string;
  summary: string;
  mascotLine: string;
  mascotMistakeLine?: string;
  hintCopy: string;
  idleHelp?: string;
  askConfidence?: boolean;
  maxPoints: number;
  quiz?: CourseQuizQuestion[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  infoContent?: any;
  customVideoId?: string;
  matching?: { left: string; right: string }[];
  ordering?: { text: string }[];
  debugCode?: string;
  expectedCode?: string;
  gapFillContent?: string;
  gapFillOptions?: string[];
  gapFillSolutions?: string[];
};

export type CourseMascot = {
  enabled: boolean;
  mode?: 'disabled' | 'ai-only' | 'ai-fallback' | 'manual-only';
  name: string;
  asset: string;
  accentColor: string;
  idleTriggerSeconds: number;
  mistakeTriggerCount: number;
  summonLabel: string;
  idlePrompt: string;
  mistakePrompt: string;
  welcomeMessages: string[];
  overconfidentMessages: string[];
  streakMessages: string[];
};

export type CourseBlueprint = {
  slug: string;
  title: string;
  algorithmId: string;
  summary: string;
  heroTagline: string;
  icon: string;
  accentColor: string;
  illustrationAsset: string;
  estimatedMinutes: number;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  mascot: CourseMascot;
  phases: CoursePhase[];
  category?: string;
};

export type CourseCollectionDoc = Partial<CourseBlueprint> & {
  id?: string;
  slug?: string;
};

const DEFAULT_ACCENT = '#269984';

function humanizeSlug(slug: string) {
  return slug
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase())
    .trim();
}

function extractString(val: unknown, fallback = ''): string {
  if (typeof val === 'string') return val;
  if (val && typeof val === 'object') {
    const obj = val as Record<string, unknown>;
    return (
      (typeof obj.hu === 'string' && obj.hu ? obj.hu : '') ||
      (typeof obj.en === 'string' && obj.en ? obj.en : '') ||
      (typeof obj.ro === 'string' && obj.ro ? obj.ro : '') ||
      fallback
    );
  }
  return fallback;
}

/**
 * Normalizes string arrays that might come from Payload as objects with a 'text' or 'tip' or 'option' property.
 */
function toStringArray(value: unknown, property: string = 'text'): string[] {
  if (!Array.isArray(value)) return [];

  return value
    .map((item) => {
      if (typeof item === 'string') return item;
      if (item && typeof item === 'object') {
        const record = item as Record<string, unknown>;
        const candidate =
          record[property] ??
          record.tip ??
          record.value ??
          record.label ??
          record.text ??
          record.option ??
          record.solution;
        if (typeof candidate === 'string') return candidate;
        if (candidate && typeof candidate === 'object') {
          return extractString(candidate);
        }
      }
      return '';
    })
    .filter((item) => item.trim().length > 0);
}

function toPhases(value: unknown): CoursePhase[] {
  if (!Array.isArray(value)) return [];

  return value
    .map((phase, index): CoursePhase | null => {
      if (!phase || typeof phase !== 'object') return null;
      const current = phase as Record<string, unknown>;
      const phaseId = (current.phaseId as string) || `phase-${index + 1}`;

      const normalizeCodeBlock = (val: unknown): string | undefined => {
        if (!val) return undefined;
        const str = String(val);
        return str.includes('\n') ? str : str.replace(/\\n/g, '\n');
      };

      const quiz: CourseQuizQuestion[] | undefined = Array.isArray(current.quiz)
        ? current.quiz.map((q: unknown) => {
            const quizItem = q as Record<string, unknown>;
            return {
              question: extractString(quizItem.question, ''),
              options: toStringArray(quizItem.options, 'option'),
              correctIndex: typeof quizItem.correctIndex === 'number' ? quizItem.correctIndex : 0,
              explanation: extractString(quizItem.explanation, ''),
            };
          })
        : undefined;

      return {
        phaseId,
        title: extractString(current.title, humanizeSlug(phaseId)),
        sourceView: (current.sourceView as CourseSourceView) || 'video',
        sourceAlgorithmId: (current.sourceAlgorithmId as string) || 'bubble-sort',
        summary: extractString(current.summary, ''),
        mascotLine: extractString(current.mascotLine, ''),
        mascotMistakeLine: extractString(current.mascotMistakeLine, ''),
        hintCopy: extractString(current.hintCopy, ''),
        idleHelp: extractString(current.idleHelp, ''),
        askConfidence: current.askConfidence !== false,
        maxPoints: typeof current.maxPoints === 'number' ? current.maxPoints : 10,
        quiz,
        infoContent: current.infoContent,
        customVideoId: current.customVideoId as string,
        matching: Array.isArray(current.matching)
          ? current.matching.map((m: Record<string, unknown>) => ({
              left: extractString(m.left, ''),
              right: extractString(m.right, ''),
            }))
          : undefined,
        ordering: Array.isArray(current.ordering)
          ? current.ordering.map((o: Record<string, unknown>) => ({
              text: extractString(o.text, ''),
            }))
          : undefined,
        debugCode: normalizeCodeBlock(current.debugCode),
        expectedCode: normalizeCodeBlock(current.expectedCode),
        gapFillContent: extractString(current.gapFillContent),
        gapFillOptions: toStringArray(current.gapFillOptions, 'option'),
        gapFillSolutions: toStringArray(current.gapFillSolutions, 'solution'),
      };
    })
    .filter((phase): phase is CoursePhase => phase !== null);
}

export function normalizeCourse(doc: Record<string, unknown>): CourseBlueprint {
  const slug = (doc.slug as string) || 'untitled-course';
  const mascot = (doc.mascot as Record<string, unknown>) || {};
  const phases = (doc.phases as unknown[]) || [];

  return {
    slug,
    title: extractString(doc.title, humanizeSlug(slug)),
    algorithmId:
      ((phases[0] as Record<string, unknown>)?.sourceAlgorithmId as string) ||
      (doc.algorithmId as string) ||
      slug,
    summary: extractString(
      doc.summary,
      'A structured course blueprint for learning the algorithm through practice.',
    ),
    heroTagline: extractString(
      doc.heroTagline,
      'Learn by predicting, building, debugging, and reflecting.',
    ),
    icon: (doc.icon as string) || '📘',
    accentColor: (doc.accentColor as string) || DEFAULT_ACCENT,
    illustrationAsset: (doc.illustrationAsset as string) || 'algo_group_109.svg',
    estimatedMinutes: Number(doc.estimatedMinutes || 0),
    difficulty: (doc.difficulty as 'Beginner' | 'Intermediate' | 'Advanced') || 'Beginner',
    mascot: {
      enabled: mascot.enabled !== false && mascot.mode !== 'disabled',
      mode:
        (mascot.mode as 'disabled' | 'ai-only' | 'ai-fallback' | 'manual-only') ||
        (mascot.enabled === false ? 'disabled' : 'manual-only'),
      name: extractString(mascot.name, 'Guide'),
      asset: (mascot.asset as string) || 'algo_group_109.svg',
      accentColor: (mascot.accentColor as string) || DEFAULT_ACCENT,
      idleTriggerSeconds: Number(mascot.idleTriggerSeconds || 30),
      mistakeTriggerCount: Number(mascot.mistakeTriggerCount || 2),
      summonLabel: extractString(mascot.summonLabel, 'Summon guide'),
      idlePrompt: extractString(mascot.idlePrompt, 'Need a hint?'),
      mistakePrompt: extractString(
        mascot.mistakePrompt,
        'Let us slow down and inspect the rule again.',
      ),
      welcomeMessages: toStringArray(mascot.welcomeMessages),
      overconfidentMessages: toStringArray(mascot.overconfidentMessages),
      streakMessages: toStringArray(mascot.streakMessages),
    },
    phases: toPhases(phases),
    category: typeof doc.category === 'string' ? doc.category : undefined,
  };
}

export const courseBlueprints: CourseBlueprint[] = [];

export async function getCourseCatalog(docs: unknown[] = []) {
  return docs
    .filter((doc): doc is Record<string, unknown> => !!doc && typeof doc === 'object')
    .map((doc) => normalizeCourse(doc))
    .sort((left, right) => left.title.localeCompare(right.title));
}

export function findCourseBySlug(slug: string, docs: unknown[] = []) {
  const found = docs.find((d) => {
    const doc = d as Record<string, unknown>;
    return doc && doc.slug === slug;
  }) as Record<string, unknown> | undefined;

  if (found) {
    return normalizeCourse(found);
  }
  return null;
}
