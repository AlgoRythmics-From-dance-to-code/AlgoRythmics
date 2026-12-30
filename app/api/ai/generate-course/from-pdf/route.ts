import { NextRequest, NextResponse } from 'next/server';
import { authorizeTeacherOrAdmin } from '@/lib/ai/aiAuthHelper';
import { ROLES } from '@/lib/constants';
import {
  callOpenRouterStructured,
  localizedStringSchema,
  sanitizeLocalizedField,
  type LocalizedField,
} from '@/lib/ai/openRouterClient';

export const maxDuration = 60;

const ALLOWED_PDF_VIEWS = ['info', 'quiz', 'match', 'order', 'gap-fill', 'debug'] as const;
type AllowedPdfView = (typeof ALLOWED_PDF_VIEWS)[number];

const ALLOWED_ICONS = ['📘', '🧠', '💻', '📊', '🚀', '⚡', '🧩', '📚', '🔬', '🎯'] as const;

const MAX_INPUT_CHARS = 140_000;

function buildPdfBlueprintSchema(desiredPhases: number) {
  return {
    type: 'object',
    properties: {
      title: localizedStringSchema,
      slug: {
        type: 'string',
        description: 'Short lowercase ASCII kebab-case slug, e.g. adatszerkezetek-alapjai',
      },
      summary: localizedStringSchema,
      heroTagline: localizedStringSchema,
      difficulty: {
        type: 'string',
        enum: ['Beginner', 'Intermediate', 'Advanced'],
      },
      estimatedMinutes: { type: 'integer' },
      icon: {
        type: 'string',
        enum: [...ALLOWED_ICONS],
        description: 'Pick one fitting emoji from the enum.',
      },
      phases: {
        type: 'array',
        minItems: desiredPhases,
        maxItems: desiredPhases,
        description: `Array of EXACTLY ${desiredPhases} course phases covering the PDF from start to finish.`,
        items: {
          type: 'object',
          properties: {
            title: localizedStringSchema,
            summary: localizedStringSchema,
            sourceView: {
              type: 'string',
              enum: ['info', 'quiz', 'match', 'order', 'gap-fill', 'debug'],
            },
            pageStart: { type: 'integer' },
            pageEnd: { type: 'integer' },
            keyConcepts: {
              type: 'string',
              description:
                'Concise comma-separated list of the exact concepts, formulas, terms, or code from those PDF pages that this phase must cover.',
            },
            maxPoints: { type: 'integer' },
          },
          required: [
            'title',
            'summary',
            'sourceView',
            'pageStart',
            'pageEnd',
            'keyConcepts',
            'maxPoints',
          ],
        },
      },
    },
    required: [
      'title',
      'slug',
      'summary',
      'heroTagline',
      'difficulty',
      'estimatedMinutes',
      'icon',
      'phases',
    ],
  };
}

interface RawPdfBlueprint {
  title: LocalizedField;
  slug: string;
  summary: LocalizedField;
  heroTagline: LocalizedField;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  estimatedMinutes: number;
  icon: string;
  phases: Array<{
    title: LocalizedField;
    summary: LocalizedField;
    sourceView: string;
    pageStart: number;
    pageEnd: number;
    keyConcepts: string;
    maxPoints: number;
  }>;
}

function sanitizeSlug(raw: string): string {
  const ascii = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return ascii || `pdf-kurzus-${Date.now().toString(36)}`;
}

function trimPdfTextSmart(rawText: string, maxChars: number): { text: string; truncated: boolean } {
  if (rawText.length <= maxChars) {
    return { text: rawText, truncated: false };
  }
  // Keep beginning, middle sample, and end so the blueprint captures the full arc of very large PDFs
  const headSize = Math.floor(maxChars * 0.55);
  const midSize = Math.floor(maxChars * 0.25);
  const tailSize = maxChars - headSize - midSize;
  const midStart = Math.floor((rawText.length - midSize) / 2);

  const combined = [
    rawText.slice(0, headSize),
    '\n\n[... középső kivonat a PDF-ből ...]\n\n',
    rawText.slice(midStart, midStart + midSize),
    '\n\n[... záró rész a PDF-ből ...]\n\n',
    rawText.slice(rawText.length - tailSize),
  ].join('');

  return { text: combined, truncated: true };
}

export async function POST(req: NextRequest) {
  try {
    const user = await authorizeTeacherOrAdmin();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = (await req.json()) as {
      fileName?: string;
      pdfText?: string;
      pageStart?: number;
      pageEnd?: number;
      desiredPhases?: number;
      difficulty?: 'Auto' | 'Beginner' | 'Intermediate' | 'Advanced';
      teacherNote?: string;
      model?: string;
    };

    const rawPdfText = typeof body.pdfText === 'string' ? body.pdfText.trim() : '';
    if (rawPdfText.length < 80) {
      return NextResponse.json(
        {
          error:
            'A PDF nem tartalmaz elegendő kinyerhető szöveget (lehet, hogy csak beszkennelt képekből áll).',
        },
        { status: 400 },
      );
    }

    const fileName =
      typeof body.fileName === 'string' ? body.fileName.trim().slice(0, 120) : 'Tananyag.pdf';
    const minPage = Math.max(1, Number(body.pageStart) || 1);
    const maxPage = Math.max(minPage, Number(body.pageEnd) || minPage);
    const desiredPhases = Math.min(12, Math.max(3, Number(body.desiredPhases) || 7));
    const difficultyPref =
      body.difficulty && ['Beginner', 'Intermediate', 'Advanced'].includes(body.difficulty)
        ? body.difficulty
        : 'Auto';
    const teacherNote =
      typeof body.teacherNote === 'string' ? body.teacherNote.trim().slice(0, 600) : '';

    const { text: boundedText, truncated } = trimPdfTextSmart(rawPdfText, MAX_INPUT_CHARS);

    const systemPrompt = `You are a master instructional designer who converts a teacher's PDF lecture notes/slides into a structured, engaging interactive course.
Strict pedagogical rules:
1. Ground 100% of the course strictly in the uploaded PDF material — do NOT invent unrelated topics.
2. CRITICAL: The "phases" array MUST contain EXACTLY ${desiredPhases} distinct phase objects (NEVER return just 1 phase — you MUST output all ${desiredPhases} phases covering pages ${minPage} to ${maxPage}).
3. Alternate clear theory ('info') with active practice ('quiz', 'match', 'order', 'gap-fill', 'debug'):
   - Phase 1 MUST be an introductory 'info' phase.
   - Include a rich variety of interactive phase types across the ${desiredPhases} phases (e.g. info, quiz, match, order, gap-fill, debug).
   - Only use 'debug' if the PDF genuinely contains programming code, SQL, scripts, or formal algorithms.
   - The final phase MUST be a comprehensive 'quiz' (or 'debug'/'gap-fill') mastery check.
4. For every phase, set 'pageStart' and 'pageEnd' (between ${minPage} and ${maxPage}) to the exact PDF page range that covers that phase's topic, using the "--- PAGE X ---" markers in the text.
5. Provide natural, concise translations in ALL 3 languages: Hungarian ("hu"), English ("en"), and Romanian ("ro"). Keep each title short (3-7 words) and each summary to 1 concise sentence.
6. For "icon", choose ONE emoji from the allowed enum (never a word).`;

    const userPrompt = `Source PDF file: "${fileName}" (Pages ${minPage}–${maxPage}${truncated ? ', sampled due to length' : ''})
EXACT required phase count: ${desiredPhases} phases
Difficulty preference: ${difficultyPref === 'Auto' ? 'Determine automatically from the material' : difficultyPref}
${teacherNote ? `Teacher's custom focus/instructions: "${teacherNote}"` : ''}

=== EXTRACTED PDF CONTENT ===
${boundedText}
=== END OF PDF CONTENT ===

Output the JSON object with ALL ${desiredPhases} phases in the "phases" array.`;

    const requestedModel =
      user.role === ROLES.ADMIN && typeof body.model === 'string' && body.model.trim()
        ? body.model.trim()
        : undefined;

    const { data: raw, modelUsed } = await callOpenRouterStructured<RawPdfBlueprint>({
      model: requestedModel,
      systemPrompt,
      userPrompt,
      schema: buildPdfBlueprintSchema(desiredPhases),
      schemaName: 'pdf_course_blueprint',
      timeoutMs: 60_000,
      disableReasoning: true,
      maxTokens: 4096,
      temperature: 0.4,
    });

    const difficulty: 'Beginner' | 'Intermediate' | 'Advanced' =
      raw.difficulty === 'Intermediate' || raw.difficulty === 'Advanced'
        ? raw.difficulty
        : 'Beginner';

    const sanitizedPhases = (Array.isArray(raw.phases) ? raw.phases : [])
      .slice(0, 12)
      .map((p, idx) => {
        const sourceView: AllowedPdfView = ALLOWED_PDF_VIEWS.includes(
          p.sourceView as AllowedPdfView,
        )
          ? (p.sourceView as AllowedPdfView)
          : idx === 0
            ? 'info'
            : 'quiz';

        const pStart = Math.min(maxPage, Math.max(minPage, Number(p.pageStart) || minPage));
        const pEnd = Math.min(maxPage, Math.max(pStart, Number(p.pageEnd) || pStart));

        return {
          phaseId: `pdf-phase-${idx + 1}-${Date.now().toString(36)}`,
          title: sanitizeLocalizedField(p.title, `${idx + 1}. Lépés`),
          summary: sanitizeLocalizedField(p.summary, ''),
          sourceView,
          pageStart: pStart,
          pageEnd: pEnd,
          keyConcepts: typeof p.keyConcepts === 'string' ? p.keyConcepts.trim().slice(0, 1000) : '',
          maxPoints: Math.min(
            50,
            Math.max(5, Number(p.maxPoints) || (sourceView === 'info' ? 10 : 15)),
          ),
        };
      });

    if (sanitizedPhases.length === 0) {
      return NextResponse.json(
        { error: 'Nem sikerült kurzusfázisokat kinyerni a PDF-ből. Próbáld újra!' },
        { status: 500 },
      );
    }

    return NextResponse.json({
      success: true,
      modelUsed,
      blueprint: {
        title: sanitizeLocalizedField(raw.title, fileName.replace(/\.pdf$/i, '')),
        slug: sanitizeSlug(raw.slug || raw.title?.hu || fileName.replace(/\.pdf$/i, '')),
        summary: sanitizeLocalizedField(raw.summary, ''),
        heroTagline: sanitizeLocalizedField(raw.heroTagline, ''),
        difficulty: difficultyPref === 'Auto' ? difficulty : difficultyPref,
        estimatedMinutes: Math.min(
          180,
          Math.max(10, Number(raw.estimatedMinutes) || sanitizedPhases.length * 5),
        ),
        icon: ALLOWED_ICONS.includes(raw.icon as (typeof ALLOWED_ICONS)[number]) ? raw.icon : '📘',
        phases: sanitizedPhases,
      },
    });
  } catch (error) {
    console.error('[GenerateCourseFromPdf API Error]:', error);
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
