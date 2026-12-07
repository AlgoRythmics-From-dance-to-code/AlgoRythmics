/**
 * Helper utilities for sanitizing and normalizing course data
 * when creating, updating, or cloning courses via Payload CMS Local API
 * with locale: 'all'.
 */

import { markdownToLexical } from './lexicalConverter';

export const COURSE_LOCALES = ['hu', 'en', 'ro'] as const;
export type CourseLocale = (typeof COURSE_LOCALES)[number];

export interface LocalizedString {
  hu: string;
  en: string;
  ro: string;
}

function pickLocaleString(val: unknown, locale: CourseLocale): string | undefined {
  if (typeof val === 'string') return val;
  if (val && typeof val === 'object') {
    const candidate = (val as Record<string, unknown>)[locale];
    if (typeof candidate === 'string') return candidate;
  }
  return undefined;
}

function pickLocaleRichText(val: unknown, locale: CourseLocale): unknown {
  if (val && typeof val === 'object') {
    const obj = val as Record<string, unknown>;
    if ('hu' in obj || 'en' in obj || 'ro' in obj) {
      return obj[locale];
    }
  }
  return val;
}

function mapLocalizedMessageArray(
  items: unknown,
  refItems: unknown,
  locale: CourseLocale,
): Array<Record<string, unknown>> | undefined {
  if (!Array.isArray(items)) return undefined;
  const refs = Array.isArray(refItems) ? (refItems as Array<Record<string, unknown>>) : [];
  return items.map((item, idx) => {
    const rawItem = item && typeof item === 'object' ? (item as Record<string, unknown>) : {};
    const refRow = refs[idx];
    const rowId = typeof refRow?.id === 'string' ? refRow.id : undefined;
    return {
      ...(rowId ? { id: rowId } : {}),
      text: pickLocaleString(rawItem.text ?? item, locale) ?? '',
    };
  });
}

/**
 * Extracts a single-locale payload from normalized `{ hu, en, ro }` course data
 * so Payload `create`/`update` properly persists every locale without `locale: 'all'` overwrites.
 */
export function extractLocaleCourseData(
  data: Record<string, unknown>,
  locale: CourseLocale,
  referenceDoc?: Record<string, unknown>,
  includeNonLocalized = locale === 'hu',
): Record<string, unknown> {
  const out: Record<string, unknown> = {};

  if (includeNonLocalized) {
    const nonLocalizedKeys = [
      'slug',
      'difficulty',
      'estimatedMinutes',
      'visibility',
      'isOfficial',
      'instructor',
      'accentColor',
      'icon',
      'illustrationAsset',
    ] as const;
    for (const key of nonLocalizedKeys) {
      if (data[key] !== undefined) {
        out[key] = data[key];
      }
    }
  }

  for (const key of ['title', 'summary', 'heroTagline'] as const) {
    if (data[key] !== undefined) {
      out[key] = pickLocaleString(data[key], locale) ?? '';
    }
  }

  if (data.mascot && typeof data.mascot === 'object') {
    const m = data.mascot as Record<string, unknown>;
    const refM =
      referenceDoc?.mascot && typeof referenceDoc.mascot === 'object'
        ? (referenceDoc.mascot as Record<string, unknown>)
        : {};

    const mascotOut: Record<string, unknown> = {
      enabled: m.enabled,
      mode: m.mode,
      asset: m.asset,
      accentColor: m.accentColor,
      idleTriggerSeconds: m.idleTriggerSeconds,
      mistakeTriggerCount: m.mistakeTriggerCount,
      name: pickLocaleString(m.name, locale) ?? 'Bubi',
      summonLabel: pickLocaleString(m.summonLabel, locale) ?? '',
      idlePrompt: pickLocaleString(m.idlePrompt, locale) ?? '',
      mistakePrompt: pickLocaleString(m.mistakePrompt, locale) ?? '',
    };

    const welcomeMessages = mapLocalizedMessageArray(
      m.welcomeMessages,
      refM.welcomeMessages,
      locale,
    );
    if (welcomeMessages !== undefined) mascotOut.welcomeMessages = welcomeMessages;

    const overconfidentMessages = mapLocalizedMessageArray(
      m.overconfidentMessages,
      refM.overconfidentMessages,
      locale,
    );
    if (overconfidentMessages !== undefined) {
      mascotOut.overconfidentMessages = overconfidentMessages;
    }

    const streakMessages = mapLocalizedMessageArray(m.streakMessages, refM.streakMessages, locale);
    if (streakMessages !== undefined) mascotOut.streakMessages = streakMessages;

    out.mascot = mascotOut;
  }

  if (Array.isArray(data.phases)) {
    const refPhases = Array.isArray(referenceDoc?.phases)
      ? (referenceDoc.phases as Array<Record<string, unknown>>)
      : [];

    out.phases = data.phases.map((rawPhase, idx) => {
      const p =
        rawPhase && typeof rawPhase === 'object' ? (rawPhase as Record<string, unknown>) : {};
      const refP = refPhases[idx] || {};
      const phaseRowId = typeof refP.id === 'string' ? refP.id : undefined;

      const phaseOut: Record<string, unknown> = {
        ...(phaseRowId ? { id: phaseRowId } : {}),
        phaseId: p.phaseId,
        sourceAlgorithmId: p.sourceAlgorithmId,
        sourceView: p.sourceView,
        askConfidence: p.askConfidence,
        maxPoints: p.maxPoints,
        title: pickLocaleString(p.title, locale) ?? '',
        summary: pickLocaleString(p.summary, locale) ?? '',
        mascotLine: pickLocaleString(p.mascotLine, locale) ?? '',
        mascotMistakeLine: pickLocaleString(p.mascotMistakeLine, locale) ?? '',
        hintCopy: pickLocaleString(p.hintCopy, locale) ?? '',
        idleHelp: pickLocaleString(p.idleHelp, locale) ?? '',
      };

      if (p.customVideoId !== undefined) phaseOut.customVideoId = p.customVideoId;
      if (p.debugCode !== undefined) phaseOut.debugCode = p.debugCode;
      if (p.expectedCode !== undefined) phaseOut.expectedCode = p.expectedCode;
      if (p.infoContent !== undefined) {
        phaseOut.infoContent = pickLocaleRichText(p.infoContent, locale);
      }
      if (p.gapFillContent !== undefined) {
        phaseOut.gapFillContent = pickLocaleString(p.gapFillContent, locale) ?? '';
      }

      if (Array.isArray(p.quiz)) {
        const refQuiz = Array.isArray(refP.quiz)
          ? (refP.quiz as Array<Record<string, unknown>>)
          : [];
        phaseOut.quiz = p.quiz.map((rawQ, qi) => {
          const q = rawQ && typeof rawQ === 'object' ? (rawQ as Record<string, unknown>) : {};
          const refQ = refQuiz[qi] || {};
          const qId = typeof refQ.id === 'string' ? refQ.id : undefined;
          const refOpts = Array.isArray(refQ.options)
            ? (refQ.options as Array<Record<string, unknown>>)
            : [];
          const options = Array.isArray(q.options)
            ? q.options.map((rawOpt, oi) => {
                const opt =
                  rawOpt && typeof rawOpt === 'object' ? (rawOpt as Record<string, unknown>) : {};
                const refOpt = refOpts[oi] || {};
                const optId = typeof refOpt.id === 'string' ? refOpt.id : undefined;
                return {
                  ...(optId ? { id: optId } : {}),
                  option: pickLocaleString(opt.option ?? rawOpt, locale) ?? '',
                };
              })
            : [];
          return {
            ...(qId ? { id: qId } : {}),
            question: pickLocaleString(q.question, locale) ?? '',
            options,
            correctIndex: q.correctIndex,
            explanation: pickLocaleString(q.explanation, locale) ?? '',
          };
        });
      }

      if (Array.isArray(p.matching)) {
        const refMatching = Array.isArray(refP.matching)
          ? (refP.matching as Array<Record<string, unknown>>)
          : [];
        phaseOut.matching = p.matching.map((rawM, mi) => {
          const m = rawM && typeof rawM === 'object' ? (rawM as Record<string, unknown>) : {};
          const refMatch = refMatching[mi] || {};
          const mId = typeof refMatch.id === 'string' ? refMatch.id : undefined;
          return {
            ...(mId ? { id: mId } : {}),
            left: pickLocaleString(m.left, locale) ?? '',
            right: pickLocaleString(m.right, locale) ?? '',
          };
        });
      }

      if (Array.isArray(p.ordering)) {
        const refOrdering = Array.isArray(refP.ordering)
          ? (refP.ordering as Array<Record<string, unknown>>)
          : [];
        phaseOut.ordering = p.ordering.map((rawO, oi) => {
          const o = rawO && typeof rawO === 'object' ? (rawO as Record<string, unknown>) : {};
          const refOrder = refOrdering[oi] || {};
          const oId = typeof refOrder.id === 'string' ? refOrder.id : undefined;
          return {
            ...(oId ? { id: oId } : {}),
            text: pickLocaleString(o.text ?? rawO, locale) ?? '',
          };
        });
      }

      if (Array.isArray(p.gapFillOptions)) {
        const refOpts = Array.isArray(refP.gapFillOptions)
          ? (refP.gapFillOptions as Array<Record<string, unknown>>)
          : [];
        phaseOut.gapFillOptions = p.gapFillOptions.map((rawG, gi) => {
          const g = rawG && typeof rawG === 'object' ? (rawG as Record<string, unknown>) : {};
          const refOpt = refOpts[gi] || {};
          const gId = typeof refOpt.id === 'string' ? refOpt.id : undefined;
          return {
            ...(gId ? { id: gId } : {}),
            option: pickLocaleString(g.option ?? rawG, locale) ?? '',
          };
        });
      }

      if (Array.isArray(p.gapFillSolutions)) {
        const refSols = Array.isArray(refP.gapFillSolutions)
          ? (refP.gapFillSolutions as Array<Record<string, unknown>>)
          : [];
        phaseOut.gapFillSolutions = p.gapFillSolutions.map((rawS, si) => {
          const s = rawS && typeof rawS === 'object' ? (rawS as Record<string, unknown>) : {};
          const refSol = refSols[si] || {};
          const sId = typeof refSol.id === 'string' ? refSol.id : undefined;
          return {
            ...(sId ? { id: sId } : {}),
            solution: pickLocaleString(s.solution ?? rawS, locale) ?? '',
          };
        });
      }

      return phaseOut;
    });
  }

  return out;
}

/**
 * Safely converts string or partial localized object into a full { hu, en, ro } structure.
 */
export function toLocalized(val: unknown, fallback = ''): LocalizedString {
  if (typeof val === 'string') {
    const s = val.trim() || fallback;
    return { hu: s, en: s, ro: s };
  }
  if (typeof val === 'object' && val !== null) {
    const obj = val as Record<string, unknown>;
    const anyAvailable =
      (typeof obj.hu === 'string' && obj.hu.trim() ? obj.hu.trim() : '') ||
      (typeof obj.en === 'string' && obj.en.trim() ? obj.en.trim() : '') ||
      (typeof obj.ro === 'string' && obj.ro.trim() ? obj.ro.trim() : '') ||
      fallback;
    const hu = typeof obj.hu === 'string' && obj.hu.trim() ? obj.hu.trim() : anyAvailable;
    const en = typeof obj.en === 'string' && obj.en.trim() ? obj.en.trim() : anyAvailable;
    const ro = typeof obj.ro === 'string' && obj.ro.trim() ? obj.ro.trim() : anyAvailable;
    return { hu, en, ro };
  }
  return { hu: fallback, en: fallback, ro: fallback };
}

/**
 * Normalizes a single course phase for Payload CMS schema compliance.
 */
export function sanitizePhase(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  phase: any,
  index: number,
  courseSlug?: string,
): Record<string, unknown> {
  const phaseNum = index + 1;
  const phaseId =
    typeof phase.phaseId === 'string' && phase.phaseId.trim()
      ? phase.phaseId.trim()
      : `phase-${phaseNum}`;

  const validViews = [
    'video',
    'video-custom',
    'animation',
    'control',
    'create',
    'alive',
    'quiz',
    'match',
    'order',
    'debug',
    'gap-fill',
    'info',
    'final-challenge',
  ];
  const sourceView = validViews.includes(phase.sourceView) ? phase.sourceView : 'video';

  // sourceAlgorithmId is required in Courses collection schema
  let sourceAlgorithmId =
    typeof phase.sourceAlgorithmId === 'string' && phase.sourceAlgorithmId.trim()
      ? phase.sourceAlgorithmId.trim()
      : '';
  if (!sourceAlgorithmId) {
    sourceAlgorithmId = courseSlug?.replace(/-basics.*$/, '') || 'general';
  }

  const result: Record<string, unknown> = {
    phaseId,
    title: toLocalized(phase.title, `${phaseNum}. Fázis`),
    sourceAlgorithmId,
    sourceView,
    summary: toLocalized(phase.summary, 'Fázis leírás'),
    mascotLine: toLocalized(phase.mascotLine, ''),
    mascotMistakeLine: toLocalized(phase.mascotMistakeLine, ''),
    hintCopy: toLocalized(phase.hintCopy, ''),
    idleHelp: toLocalized(phase.idleHelp, ''),
    askConfidence: phase.askConfidence ?? true,
    maxPoints:
      phase.maxPoints !== undefined &&
      phase.maxPoints !== null &&
      phase.maxPoints !== '' &&
      Number.isFinite(Number(phase.maxPoints))
        ? Math.max(0, Number(phase.maxPoints))
        : 10,
  };

  if (phase.customVideoId) {
    result.customVideoId = String(phase.customVideoId).trim();
  }

  // Info Content: parse Markdown string to Lexical JSON for Payload
  if (phase.infoContent) {
    if (typeof phase.infoContent === 'object' && phase.infoContent !== null) {
      const infoObj = phase.infoContent as Record<string, unknown>;
      const isSingleLocaleLexical =
        'root' in infoObj && !('hu' in infoObj) && !('en' in infoObj) && !('ro' in infoObj);
      if (isSingleLocaleLexical) {
        result.infoContent = { hu: infoObj, en: infoObj, ro: infoObj };
      } else {
        const fallbackInfoVal =
          (typeof infoObj.hu === 'object' && infoObj.hu !== null ? infoObj.hu : null) ||
          (typeof infoObj.en === 'object' && infoObj.en !== null ? infoObj.en : null) ||
          (typeof infoObj.ro === 'object' && infoObj.ro !== null ? infoObj.ro : null) ||
          markdownToLexical(
            String(
              (typeof infoObj.hu === 'string' && infoObj.hu) ||
                (typeof infoObj.en === 'string' && infoObj.en) ||
                (typeof infoObj.ro === 'string' && infoObj.ro) ||
                '',
            ),
          );
        const resolveLocaleInfo = (val: unknown) => {
          if (typeof val === 'object' && val !== null) return val;
          if (typeof val === 'string' && val.trim()) return markdownToLexical(val);
          return fallbackInfoVal;
        };
        result.infoContent = {
          hu: resolveLocaleInfo(infoObj.hu),
          en: resolveLocaleInfo(infoObj.en),
          ro: resolveLocaleInfo(infoObj.ro),
        };
      }
    } else {
      const md = String(phase.infoContent || '');
      const lex = markdownToLexical(md);
      result.infoContent = { hu: lex, en: lex, ro: lex };
    }
  }

  // Quiz questions
  if (Array.isArray(phase.quiz) && phase.quiz.length > 0) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    result.quiz = phase.quiz.map((q: any) => {
      const options =
        Array.isArray(q.options) && q.options.length > 0
          ? // eslint-disable-next-line @typescript-eslint/no-explicit-any
            q.options.map((opt: any) => ({
              option: toLocalized(
                typeof opt === 'object' && opt?.option ? opt.option : opt,
                'Válaszlehetőség',
              ),
            }))
          : [
              { option: toLocalized('A válasz', 'Option A') },
              { option: toLocalized('B válasz', 'Option B') },
            ];
      const maxIdx = Math.max(0, options.length - 1);
      const rawIdx = Number(q.correctIndex);
      const correctIndex = Number.isFinite(rawIdx)
        ? Math.min(maxIdx, Math.max(0, Math.trunc(rawIdx)))
        : 0;
      return {
        question: toLocalized(q.question, 'Kérdés'),
        options,
        correctIndex,
        explanation: toLocalized(q.explanation, 'Magyarázat'),
      };
    });
  }

  // Matching
  if (Array.isArray(phase.matching) && phase.matching.length > 0) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    result.matching = phase.matching.map((m: any) => ({
      left: toLocalized(m.left, 'Bal oldal'),
      right: toLocalized(m.right, 'Jobb oldal'),
    }));
  }

  // Ordering
  if (Array.isArray(phase.ordering) && phase.ordering.length > 0) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    result.ordering = phase.ordering.map((o: any) => ({
      text: toLocalized(typeof o === 'object' && o?.text ? o.text : o, 'Lépés'),
    }));
  }

  if (phase.debugCode) result.debugCode = String(phase.debugCode);
  if (phase.expectedCode) result.expectedCode = String(phase.expectedCode);

  // Gap fill: merge options, solutions, and decoys into gapFillOptions (schema has no separate gapFillDecoys field)
  if (phase.gapFillContent) {
    result.gapFillContent = toLocalized(phase.gapFillContent, '');
    const mergedOptions: Array<{ option: LocalizedString }> = [];
    const seenOptions = new Set<string>();
    const pushOption = (raw: unknown) => {
      const loc = toLocalized(raw, '');
      const key = `${loc.hu.trim()}|${loc.en.trim()}|${loc.ro.trim()}`;
      if ((!loc.hu.trim() && !loc.en.trim() && !loc.ro.trim()) || seenOptions.has(key)) return;
      seenOptions.add(key);
      mergedOptions.push({ option: loc });
    };

    const hasDecoysField = Array.isArray(phase.gapFillDecoys);
    if (!hasDecoysField && Array.isArray(phase.gapFillOptions)) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      phase.gapFillOptions.forEach((g: any) =>
        pushOption(typeof g === 'object' && g?.option ? g.option : g),
      );
    }
    if (Array.isArray(phase.gapFillSolutions)) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      result.gapFillSolutions = phase.gapFillSolutions.map((s: any) => {
        const val = typeof s === 'object' && s?.solution ? s.solution : s;
        pushOption(val);
        return { solution: toLocalized(val, '') };
      });
    }
    if (hasDecoysField) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      phase.gapFillDecoys.forEach((d: any) =>
        pushOption(typeof d === 'object' && d?.decoy ? d.decoy : d),
      );
    }
    result.gapFillOptions = mergedOptions;
  }

  return result;
}

/**
 * Normalizes mascot configuration for Payload CMS schema compliance.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function sanitizeMascot(mascot: any): Record<string, unknown> {
  const VALID_MODES = ['disabled', 'ai-only', 'ai-fallback', 'manual-only'];
  const rawMode = mascot?.mode;
  let mode: 'disabled' | 'ai-only' | 'ai-fallback' | 'manual-only' = 'disabled';

  if (rawMode && VALID_MODES.includes(rawMode)) {
    mode = rawMode;
  } else if (mascot?.enabled) {
    mode = 'manual-only';
  } else {
    mode = 'disabled';
  }

  const enabled = mode !== 'disabled';

  if (!mascot || typeof mascot !== 'object') {
    return {
      enabled: false,
      mode: 'disabled',
      name: toLocalized('Bubi', 'Bubi'),
      asset: 'algo_group_109.svg',
      accentColor: '#269984',
      idleTriggerSeconds: 30,
      mistakeTriggerCount: 2,
      summonLabel: { hu: 'Segítség kérése', en: 'Summon guide', ro: 'Ajutor' },
      idlePrompt: {
        hu: 'Segíthetek a következő lépésben?',
        en: 'Need help with this step?',
        ro: 'Ai nevoie de ajutor?',
      },
      mistakePrompt: {
        hu: 'Ne aggódj a hibák miatt, együtt megoldjuk!',
        en: "Don't worry about mistakes, let's solve it together!",
        ro: 'Nu-ți face griji, rezolvăm împreună!',
      },
      welcomeMessages: [
        { text: { hu: 'Üdv a kurzuson!', en: 'Welcome to the course!', ro: 'Bun venit la curs!' } },
      ],
      overconfidentMessages: [
        {
          text: {
            hu: 'Nézd át újra alaposan a lépéseket!',
            en: 'Review the steps carefully!',
            ro: 'Verifică pașii cu atenție!',
          },
        },
      ],
      streakMessages: [
        { text: { hu: 'Kiváló válaszsorozat!', en: 'Great streak!', ro: 'Serie excelentă!' } },
      ],
    };
  }

  return {
    enabled,
    mode,
    name: toLocalized(mascot.name, 'Bubi'),
    asset: mascot.asset || 'algo_group_109.svg',
    accentColor: mascot.accentColor || '#269984',
    idleTriggerSeconds: Math.max(5, Number(mascot.idleTriggerSeconds) || 30),
    mistakeTriggerCount: Math.max(1, Number(mascot.mistakeTriggerCount) || 2),
    summonLabel: toLocalized(mascot.summonLabel, 'Segítség kérése'),
    idlePrompt: toLocalized(mascot.idlePrompt, 'Segíthetek a következő lépésben?'),
    mistakePrompt: toLocalized(mascot.mistakePrompt, 'Ne aggódj a hibák miatt!'),
    welcomeMessages:
      Array.isArray(mascot.welcomeMessages) && mascot.welcomeMessages.length > 0
        ? // eslint-disable-next-line @typescript-eslint/no-explicit-any
          mascot.welcomeMessages.map((m: any) => ({
            text: toLocalized(typeof m === 'object' && m?.text ? m.text : m, 'Üdv a kurzuson!'),
          }))
        : [
            {
              text: {
                hu: 'Üdv a kurzuson!',
                en: 'Welcome to the course!',
                ro: 'Bun venit la curs!',
              },
            },
          ],
    overconfidentMessages:
      Array.isArray(mascot.overconfidentMessages) && mascot.overconfidentMessages.length > 0
        ? // eslint-disable-next-line @typescript-eslint/no-explicit-any
          mascot.overconfidentMessages.map((m: any) => ({
            text: toLocalized(typeof m === 'object' && m?.text ? m.text : m, 'Nézd át újra!'),
          }))
        : [{ text: { hu: 'Nézd át újra!', en: 'Take another look!', ro: 'Mai verifică!' } }],
    streakMessages:
      Array.isArray(mascot.streakMessages) && mascot.streakMessages.length > 0
        ? // eslint-disable-next-line @typescript-eslint/no-explicit-any
          mascot.streakMessages.map((m: any) => ({
            text: toLocalized(typeof m === 'object' && m?.text ? m.text : m, 'Kiváló!'),
          }))
        : [{ text: { hu: 'Kiváló haladás!', en: 'Great streak!', ro: 'Excelent!' } }],
  };
}

/**
 * Builds a complete Payload course document data object suitable for create/update with locale: 'all'.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function buildPayloadCourseData(input: any): Record<string, unknown> {
  const {
    title,
    slug,
    summary,
    heroTagline,
    difficulty = 'Beginner',
    estimatedMinutes = 20,
    visibility = 'public',
    isOfficial = false,
    instructor,
    phases = [],
    mascot,
    accentColor = '#269984',
    icon = '📘',
    illustrationAsset = 'algo_group_109.svg',
  } = input;

  const validDifficulties = ['Beginner', 'Intermediate', 'Advanced'];
  const finalDifficulty = validDifficulties.includes(difficulty) ? difficulty : 'Beginner';

  const data: Record<string, unknown> = {
    title: toLocalized(title, 'Új kurzus'),
    slug: String(slug).trim(),
    summary: toLocalized(summary, 'Kurzus összefoglaló leírás'),
    heroTagline: toLocalized(heroTagline || '', ''),
    difficulty: finalDifficulty,
    estimatedMinutes: Math.max(1, Number(estimatedMinutes) || 20),
    visibility: visibility === 'private' ? 'private' : 'public',
    isOfficial: Boolean(isOfficial),
    phases: (() => {
      const usedPhaseIds = new Set<string>();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return (Array.isArray(phases) ? phases : []).map((p: any, idx: number) => {
        const sanitized = sanitizePhase(p, idx, slug);
        let pid = String(sanitized.phaseId || `phase-${idx + 1}`).trim();
        if (!pid) pid = `phase-${idx + 1}`;
        while (usedPhaseIds.has(pid)) {
          pid = `${pid}-${idx + 1}`;
        }
        usedPhaseIds.add(pid);
        sanitized.phaseId = pid;
        return sanitized;
      });
    })(),
    mascot: sanitizeMascot(mascot),
    accentColor: accentColor || '#269984',
    icon: icon || '📘',
    illustrationAsset: illustrationAsset || 'algo_group_109.svg',
  };

  if (instructor !== undefined && instructor !== null) {
    data.instructor = instructor;
  }

  return data;
}
