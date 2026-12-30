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

const MAX_INPUT_CHARS = 140_000;

const pdfCourseBlueprintSchema = {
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
      description: 'Single fitting emoji for the course card, e.g. 📘, 🧠, 💻, 📊',
    },
    phases: {
      type: 'array',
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
              'Concise bullet/comma list of the exact concepts, formulas, terms, or code from those PDF pages that this phase must cover.',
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
2. Design a smooth, motivating progression of ${desiredPhases} phases alternating clear theory ('info') with active practice ('quiz', 'match', 'order', 'gap-fill', 'debug'):
   - Always start with an introductory 'info' phase.
   - Only use 'debug' if the PDF genuinely contains programming code, SQL, scripts, or formal algorithms; otherwise use 'quiz', 'match', 'order', or 'gap-fill'.
   - End with a comprehensive 'quiz' (or 'debug'/'gap-fill') mastery check.
3. For every phase, set 'pageStart' and 'pageEnd' (between ${minPage} and ${maxPage}) to the exact PDF page range that covers that phase's topic, using the "--- PAGE X ---" markers in the text.
4. Provide natural, accurate translations in ALL 3 languages: Hungarian ("hu"), English ("en"), and Romanian ("ro"). Never leave any language empty.
5. Keep summaries and taglines crisp (1-2 sentences). Adhere strictly to the JSON schema.`;

    const userPrompt = `Source PDF file: "${fileName}" (Pages ${minPage}–${maxPage}${truncated ? ', sampled due to length' : ''})
Requested phase count: ${desiredPhases}
Difficulty preference: ${difficultyPref === 'Auto' ? 'Determine automatically from the material' : difficultyPref}
${teacherNote ? `Teacher's custom focus/instructions: "${teacherNote}"` : ''}

=== EXTRACTED PDF CONTENT ===
${boundedText}
=== END OF PDF CONTENT ===

Create the complete course blueprint and phase outline matching the requested schema.`;

    const requestedModel =
      user.role === ROLES.ADMIN && typeof body.model === 'string' && body.model.trim()
        ? body.model.trim()
        : undefined;

    const { data: raw, modelUsed } = await callOpenRouterStructured<RawPdfBlueprint>({
      model: requestedModel,
      systemPrompt,
      userPrompt,
      schema: pdfCourseBlueprintSchema,
      schemaName: 'pdf_course_blueprint',
      timeoutMs: 60_000,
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
        icon: typeof raw.icon === 'string' && raw.icon.trim() ? raw.icon.trim().slice(0, 4) : '📘',
        phases: sanitizedPhases,
      },
    });
  } catch (error) {
    console.error('[GenerateCourseFromPdf API Error]:', error);
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
