import { auth } from '../../../../auth';
import { getPayloadInstance } from '../../../../lib/payload';
import { NextResponse } from 'next/server';
import type { User, AlgorithmProgress } from '../../../../payload-types';
import { ALGORITHMS, ROLES } from '../../../../lib/constants';
import { signCertificateToken } from '../../../../lib/certificates/signToken';
import {
  VALID_ALGORITHM_IDS,
  sanitizeAlgorithmProgressUpdates,
  mergeAlgorithmProgressUpdates,
  computeAlgorithmAggregates,
} from '../../../../lib/algorithms/progressHelper';

export async function GET() {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const payload = await getPayloadInstance();
    const userId = Number(session.user.id);
    if (!Number.isFinite(userId)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const [user, progressDocs, courseProgressDocs] = await Promise.all([
      payload.findByID({
        collection: 'users',
        id: userId,
        depth: 0,
      }),
      payload.find({
        collection: 'algorithm-progress',
        where: { user: { equals: userId } },
        pagination: false,
        depth: 0,
      }),
      payload.find({
        collection: 'course-progress',
        where: { user: { equals: userId } },
        pagination: false,
        depth: 0,
      }),
    ]);

    const algorithmProgress: Record<string, unknown> = {};
    progressDocs.docs.forEach((doc) => {
      const progressDoc = doc as unknown as AlgorithmProgress;
      algorithmProgress[progressDoc.algorithmId] = progressDoc;
    });

    const courseProgress: Record<string, unknown> = {};
    courseProgressDocs.docs.forEach((doc) => {
      const pDoc = doc as unknown as {
        courseId: string;
        activePhaseIndex: number;
        completedPhases?: string[];
        lastConfidenceRating?: string;
        phaseResults?: Record<string, string>;
        points?: number;
        isCompleted?: boolean;
        totalTimeMs?: number;
        totalMistakes?: number;
        mascotInteractionsTotal?: number;
        confidenceResults?: Record<string, string>;
        firstStartedAt?: string;
        lastActivityAt?: string;
        detailedStats?: Record<string, unknown>;
        phasePoints?: Record<string, unknown>;
      };
      courseProgress[pDoc.courseId] = {
        activePhaseIndex: pDoc.activePhaseIndex,
        completedPhases: pDoc.completedPhases || [],
        lastConfidenceRating: pDoc.lastConfidenceRating,
        phaseResults: pDoc.phaseResults,
        points: pDoc.points || 0,
        isCompleted: !!pDoc.isCompleted,
        shareToken: pDoc.isCompleted ? signCertificateToken(userId, pDoc.courseId) : undefined,
        totalTimeMs: pDoc.totalTimeMs || 0,
        totalMistakes: pDoc.totalMistakes || 0,
        mascotInteractionsTotal: pDoc.mascotInteractionsTotal || 0,
        confidenceResults: pDoc.confidenceResults || {},
        firstStartedAt: pDoc.firstStartedAt,
        lastActivityAt: pDoc.lastActivityAt,
        detailedStats: pDoc.detailedStats || {},
        phasePoints: pDoc.phasePoints || {},
      };
    });

    return NextResponse.json({
      completedIds: user.completedAlgorithms || [],
      visualizerProgress: user.visualizerProgress || {},
      algorithmProgress,
      courseProgress,
    });
  } catch (error) {
    console.error('Error fetching progress:', error);
    return NextResponse.json({ error: 'Failed to fetch progress' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { completedIds, visualizerProgress, algorithmProgress, courseProgress } =
      await req.json();

    // Runtime validation
    if (completedIds !== undefined && !Array.isArray(completedIds)) {
      return NextResponse.json({ error: 'completedIds must be an array' }, { status: 400 });
    }

    if (
      visualizerProgress !== undefined &&
      (typeof visualizerProgress !== 'object' || visualizerProgress === null)
    ) {
      return NextResponse.json({ error: 'visualizerProgress must be an object' }, { status: 400 });
    }

    const payload = await getPayloadInstance();
    const userId = Number(session.user.id);
    if (!Number.isFinite(userId)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Fetch user and existing progress records in parallel upfront (avoids duplicate queries at the end)
    const [userDoc, allAlgoDocsResult, allCourseDocsResult] = await Promise.all([
      payload.findByID({ collection: 'users', id: userId, depth: 0 }),
      payload.find({
        collection: 'algorithm-progress',
        where: { user: { equals: userId } },
        pagination: false,
        depth: 0,
      }),
      payload.find({
        collection: 'course-progress',
        where: { user: { equals: userId } },
        pagination: false,
        depth: 0,
      }),
    ]);

    const existingByAlgoId = new Map(
      allAlgoDocsResult.docs.map((doc) => [
        String((doc as unknown as AlgorithmProgress).algorithmId),
        doc as unknown as AlgorithmProgress,
      ]),
    );

    type CourseProgRecord = {
      id: string | number;
      courseId: string;
      points?: number;
      totalTimeMs?: number;
      totalMistakes?: number;
      mascotInteractionsTotal?: number;
      completedPhases?: string[];
      isCompleted?: boolean;
      firstStartedAt?: string;
    };

    const existingBySlug = new Map(
      allCourseDocsResult.docs.map((doc) => {
        const cDoc = doc as unknown as CourseProgRecord;
        return [String(cDoc.courseId), cDoc];
      }),
    );

    // 1. Sync Algorithm-specific Progress in parallel
    if (algorithmProgress && typeof algorithmProgress === 'object') {
      const now = new Date().toISOString();
      const progressEntries = Object.entries(algorithmProgress).filter(
        ([id, data]) => VALID_ALGORITHM_IDS.has(id) && data && typeof data === 'object',
      ) as [string, Record<string, unknown>][];

      await Promise.all(
        progressEntries.map(async ([id, data]) => {
          const existingDoc = existingByAlgoId.get(id);
          const { updates, resetFlags } = sanitizeAlgorithmProgressUpdates(data);

          mergeAlgorithmProgressUpdates(existingDoc, updates, resetFlags);

          const { totalTimeSpentMs, overallProgress } = computeAlgorithmAggregates(
            id,
            existingDoc,
            updates,
          );
          updates.totalTimeSpentMs = totalTimeSpentMs;
          updates.overallProgress = overallProgress;

          if (existingDoc) {
            const updated = await payload.update({
              collection: 'algorithm-progress',
              id: existingDoc.id,
              data: {
                ...updates,
                lastActivityAt: now,
              },
            });
            existingByAlgoId.set(id, updated as unknown as AlgorithmProgress);
          } else {
            const created = await payload.create({
              collection: 'algorithm-progress',
              data: {
                ...updates,
                user: userId,
                algorithmId: id,
                firstStartedAt: now,
                lastActivityAt: now,
              },
            });
            existingByAlgoId.set(id, created as unknown as AlgorithmProgress);
          }
        }),
      );
    }

    // 2. Sync Course-specific Progress in parallel
    if (courseProgress && typeof courseProgress === 'object') {
      const now = new Date().toISOString();
      const courseEntries = Object.entries(courseProgress).filter(
        ([, data]) => data && typeof data === 'object',
      ) as [string, Record<string, unknown>][];

      // Fetch course blueprints from DB to validate slugs, visibility, phaseIds, and maxPoints
      const requestedSlugs = courseEntries.map(([slug]) => slug).filter(Boolean);
      const courseMetaBySlug = new Map<
        string,
        { phaseIds: Set<string>; maxPossiblePoints: number }
      >();
      if (requestedSlugs.length > 0) {
        const { docs: courseDocs } = await payload.find({
          collection: 'courses',
          where: { slug: { in: requestedSlugs } },
          depth: 0,
          limit: requestedSlugs.length,
        });
        courseDocs.forEach((cDoc) => {
          const raw = cDoc as unknown as {
            slug?: string;
            visibility?: string;
            instructor?: number | string | { id?: number | string } | null;
            phases?: Array<{ phaseId?: string; maxPoints?: number }>;
          };
          if (!raw.slug) return;
          if (raw.visibility === 'private') {
            const instructorId =
              raw.instructor && typeof raw.instructor === 'object'
                ? String(raw.instructor.id ?? '')
                : raw.instructor !== undefined && raw.instructor !== null
                  ? String(raw.instructor)
                  : '';
            if (userDoc.role !== ROLES.ADMIN && instructorId !== String(userId)) {
              return;
            }
          }
          const phaseIds = new Set<string>();
          let maxPossiblePoints = 0;
          if (Array.isArray(raw.phases)) {
            raw.phases.forEach((p) => {
              if (p?.phaseId) phaseIds.add(String(p.phaseId));
              const pts =
                typeof p?.maxPoints === 'number' && Number.isFinite(p.maxPoints)
                  ? Math.max(0, p.maxPoints)
                  : 10;
              maxPossiblePoints += pts;
            });
          }
          courseMetaBySlug.set(raw.slug, { phaseIds, maxPossiblePoints });
        });
      }

      const toFiniteNonNeg = (val: unknown, fallback = 0): number => {
        const n = Number(val);
        return Number.isFinite(n) && n >= 0 ? n : fallback;
      };

      await Promise.all(
        courseEntries.map(async ([slug, data]) => {
          const courseMeta = courseMetaBySlug.get(slug);
          if (!courseMeta) {
            // Ignore unknown/nonexistent/unauthorized private course slugs
            return;
          }

          const updates = { ...data } as Record<string, unknown>;
          delete updates.user;
          delete updates.courseId;
          delete updates.id;
          delete updates.createdAt;
          delete updates.updatedAt;
          delete updates.shareToken;

          const existing = existingBySlug.get(slug);

          // Filter & deduplicate completedPhases against actual phases of the course
          const rawCompletedPhases = Array.isArray(updates.completedPhases)
            ? updates.completedPhases
            : existing?.completedPhases || [];
          const validCompletedPhases = Array.from(new Set(rawCompletedPhases.map(String))).filter(
            (pid) => courseMeta.phaseIds.has(pid),
          );
          updates.completedPhases = validCompletedPhases;

          // Derive completion strictly server-side from verified completedPhases
          updates.isCompleted =
            courseMeta.phaseIds.size > 0 && validCompletedPhases.length >= courseMeta.phaseIds.size;

          const maxPointsAllowed =
            courseMeta.phaseIds.size > 0
              ? Math.max(0, Math.round(courseMeta.maxPossiblePoints * 1.5))
              : 100;

          if (updates.points !== undefined) {
            updates.points = Math.max(
              0,
              Math.min(maxPointsAllowed, Math.round(toFiniteNonNeg(updates.points, 0))),
            );
          }

          if (existing) {
            updates.firstStartedAt =
              existing.firstStartedAt || (updates.firstStartedAt as string) || now;

            updates.totalTimeMs = Math.max(
              existing.totalTimeMs || 0,
              toFiniteNonNeg(updates.totalTimeMs, 0),
            );
            updates.totalMistakes = Math.max(
              existing.totalMistakes || 0,
              toFiniteNonNeg(updates.totalMistakes, 0),
            );
            updates.mascotInteractionsTotal = Math.max(
              existing.mascotInteractionsTotal || 0,
              toFiniteNonNeg(updates.mascotInteractionsTotal, 0),
            );

            const updated = await payload.update({
              collection: 'course-progress',
              id: existing.id,
              data: { ...updates, lastActivityAt: now },
            });
            existingBySlug.set(slug, updated as unknown as CourseProgRecord);
          } else {
            const firstStartedAt =
              typeof updates.firstStartedAt === 'string' && updates.firstStartedAt
                ? updates.firstStartedAt
                : now;
            updates.totalTimeMs = toFiniteNonNeg(updates.totalTimeMs, 0);
            updates.totalMistakes = toFiniteNonNeg(updates.totalMistakes, 0);
            updates.mascotInteractionsTotal = toFiniteNonNeg(updates.mascotInteractionsTotal, 0);

            const created = await payload.create({
              collection: 'course-progress',
              data: {
                ...updates,
                user: userId,
                courseId: slug,
                firstStartedAt,
                lastActivityAt: now,
              },
            });
            existingBySlug.set(slug, created as unknown as CourseProgRecord);
          }
        }),
      );
    }

    // 3. Compute aggregated learningStats in memory from the up-to-date maps and update User once
    const allAlgoDocs = Array.from(existingByAlgoId.values());
    const allCourseDocs = Array.from(existingBySlug.values());

    // Derive completedCourseIds from all persisted CourseProgress docs so partial updates don't wipe completedCourses
    let completedCourseIds: (string | number)[] = [];
    const completedCourseSlugs = allCourseDocs
      .filter((doc) => doc.isCompleted)
      .map((doc) => doc.courseId)
      .filter(Boolean);
    if (completedCourseSlugs.length > 0) {
      const { docs: courseDocs } = await payload.find({
        collection: 'courses',
        where: { slug: { in: completedCourseSlugs } },
        depth: 0,
        limit: 100,
      });
      completedCourseIds = courseDocs.map((c) => c.id);
    }

    let totalTimeSpentMs = 0;
    let totalMistakes = 0;
    let totalHintsUsed = 0;
    let totalPoints = 0;
    let totalControlAttempts = 0;
    let totalCreateAttempts = 0;
    let totalAliveAttempts = 0;
    const totalAlgorithmsStarted = allAlgoDocs.length;

    allAlgoDocs.forEach((aDoc) => {
      totalTimeSpentMs +=
        (aDoc.videoWatchTimeMs || 0) +
        (aDoc.animationTotalTimeMs || 0) +
        (aDoc.controlTotalTimeMs || 0) +
        (aDoc.createTotalTimeMs || 0) +
        (aDoc.aliveTotalTimeMs || 0);
      totalMistakes += (aDoc.controlMistakes || 0) + (aDoc.createMistakes || 0);
      totalHintsUsed +=
        (aDoc.controlHintsUsed || 0) + (aDoc.createHelpUsed ? 1 : 0) + (aDoc.aliveHelpUsed ? 1 : 0);
      totalControlAttempts += aDoc.controlAttempts || 0;
      totalCreateAttempts += aDoc.createAttempts || 0;
      totalAliveAttempts += aDoc.aliveCodeSubmissions || 0;
    });

    allCourseDocs.forEach((cDoc) => {
      totalTimeSpentMs += cDoc.totalTimeMs || 0;
      totalMistakes += cDoc.totalMistakes || 0;
      totalHintsUsed += cDoc.mascotInteractionsTotal || 0;
      totalPoints += cDoc.points || 0;
    });

    const existingStats = (userDoc.learningStats || {}) as Record<string, unknown>;
    const existingCompletedAlgorithms = Array.isArray(userDoc.completedAlgorithms)
      ? userDoc.completedAlgorithms
      : [];
    const validAlgoIds = new Set(ALGORITHMS.map((a) => a.id));
    const rawCompletedAlgos =
      completedIds !== undefined ? completedIds : existingCompletedAlgorithms;
    const sanitizedCompletedAlgos = Array.isArray(rawCompletedAlgos)
      ? Array.from(new Set(rawCompletedAlgos.map(String))).filter((id) => validAlgoIds.has(id))
      : [];
    const validCompletedAlgoCount = sanitizedCompletedAlgos.length;
    totalPoints += validCompletedAlgoCount * 100;

    const totalAlgorithmsCompleted = validCompletedAlgoCount;
    const totalCoursesCompleted = allCourseDocs.filter((doc) => doc.isCompleted).length;
    const totalCoursesStarted = allCourseDocs.length;

    // --- Streak Calculation ---
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    let currentStreak = (existingStats.currentStreak as number) || 0;
    let longestStreak = (existingStats.longestStreak as number) || 0;

    if (existingStats.lastActiveDate) {
      const lastActive = new Date(existingStats.lastActiveDate as string);
      lastActive.setUTCHours(0, 0, 0, 0);

      const diffTime = today.getTime() - lastActive.getTime();
      const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

      if (diffDays === 1) {
        currentStreak += 1;
        if (currentStreak > longestStreak) longestStreak = currentStreak;
      } else if (diffDays > 1) {
        currentStreak = 1;
        if (longestStreak === 0) longestStreak = 1;
      } else if (diffDays === 0 && currentStreak === 0) {
        currentStreak = 1;
        if (longestStreak === 0) longestStreak = 1;
      }
    } else {
      currentStreak = 1;
      longestStreak = 1;
    }

    // --- Average Score Calculation ---
    let totalScoreSum = 0;
    let scoreCount = 0;
    allAlgoDocs.forEach((aDoc) => {
      if (
        aDoc.controlBestScore !== undefined &&
        aDoc.controlBestScore !== null &&
        aDoc.controlBestScore > 0
      ) {
        totalScoreSum += aDoc.controlBestScore;
        scoreCount++;
      }
      if (
        aDoc.aliveBestScore !== undefined &&
        aDoc.aliveBestScore !== null &&
        aDoc.aliveBestScore > 0
      ) {
        totalScoreSum += aDoc.aliveBestScore;
        scoreCount++;
      }
    });
    const averageScore = scoreCount > 0 ? Math.round(totalScoreSum / scoreCount) : 0;

    // --- Preferred Speed Calculation ---
    let preferredSpeed =
      typeof existingStats.preferredSpeed === 'number' ? existingStats.preferredSpeed : 1;
    if (visualizerProgress && typeof visualizerProgress === 'object') {
      const speeds = Object.values(visualizerProgress)
        .map((v) => (v as { speed?: number })?.speed)
        .filter((s): s is number => typeof s === 'number');
      if (speeds.length > 0) {
        preferredSpeed = Number((speeds.reduce((a, b) => a + b, 0) / speeds.length).toFixed(2));
      }
    }

    const userUpdateData: Partial<User> = {
      completedCourses: completedCourseIds as User['completedCourses'],
      learningStats: {
        ...existingStats,
        totalTimeSpentMs,
        totalMistakes,
        totalHintsUsed,
        totalPoints,
        totalControlAttempts,
        totalCreateAttempts,
        totalAliveAttempts,
        totalAlgorithmsStarted,
        totalAlgorithmsCompleted,
        totalCoursesStarted,
        totalCoursesCompleted,
        currentStreak,
        longestStreak,
        averageScore,
        preferredSpeed,
        lastActiveDate: new Date().toISOString(),
      },
    };

    if (completedIds !== undefined) {
      userUpdateData.completedAlgorithms = sanitizedCompletedAlgos as User['completedAlgorithms'];
    }
    if (visualizerProgress !== undefined) {
      userUpdateData.visualizerProgress = visualizerProgress as User['visualizerProgress'];
    }

    // Single combined user update for both completed arrays and learningStats
    await payload.update({
      collection: 'users',
      id: userId,
      data: userUpdateData,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error updating progress:', error);
    return NextResponse.json({ error: 'Failed to update progress' }, { status: 500 });
  }
}
