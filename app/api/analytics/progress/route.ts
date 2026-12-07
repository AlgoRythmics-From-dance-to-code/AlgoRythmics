import { NextResponse } from 'next/server';
import { auth } from '../../../../auth';
import { getPayloadInstance } from '../../../../lib/payload';
import type { AlgorithmProgress } from '../../../../payload-types';
import {
  VALID_ALGORITHM_IDS,
  sanitizeAlgorithmProgressUpdates,
  mergeAlgorithmProgressUpdates,
  computeAlgorithmAggregates,
} from '../../../../lib/algorithms/progressHelper';

/**
 * GET /api/analytics/progress?algorithmId=bubble-sort
 * Returns the AlgorithmProgress record for the authenticated user.
 */
export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const userId = Number(session.user.id);
  if (!Number.isFinite(userId)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const algorithmId = searchParams.get('algorithmId');

  if (!algorithmId || !VALID_ALGORITHM_IDS.has(algorithmId)) {
    return NextResponse.json({ error: 'Valid algorithmId is required' }, { status: 400 });
  }

  try {
    const payload = await getPayloadInstance();

    const { docs } = await payload.find({
      collection: 'algorithm-progress',
      where: {
        and: [{ user: { equals: userId } }, { algorithmId: { equals: algorithmId } }],
      },
      limit: 1,
      depth: 0,
    });

    if (docs.length === 0) {
      return NextResponse.json({ progress: null });
    }

    return NextResponse.json({ progress: docs[0] });
  } catch (error) {
    console.error('[Analytics] Failed to get progress:', error);
    return NextResponse.json({ error: 'Failed to get progress' }, { status: 500 });
  }
}

/**
 * POST /api/analytics/progress
 * Upsert algorithm progress: creates if not exists, merges if exists.
 */
export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const userId = Number(session.user.id);
  if (!Number.isFinite(userId)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { algorithmId, updates: rawUpdates } = await req.json();

    if (
      typeof algorithmId !== 'string' ||
      !VALID_ALGORITHM_IDS.has(algorithmId) ||
      !rawUpdates ||
      typeof rawUpdates !== 'object'
    ) {
      return NextResponse.json(
        { error: 'Valid algorithmId and updates object are required' },
        { status: 400 },
      );
    }

    const { updates, resetFlags } = sanitizeAlgorithmProgressUpdates(
      rawUpdates as Record<string, unknown>,
    );

    const payload = await getPayloadInstance();

    // Find existing record
    const { docs } = await payload.find({
      collection: 'algorithm-progress',
      where: {
        and: [{ user: { equals: userId } }, { algorithmId: { equals: algorithmId } }],
      },
      limit: 1,
      depth: 0,
    });

    const now = new Date().toISOString();
    const existing = docs.length > 0 ? (docs[0] as AlgorithmProgress) : undefined;

    mergeAlgorithmProgressUpdates(existing, updates, resetFlags);

    const { totalTimeSpentMs, overallProgress } = computeAlgorithmAggregates(
      algorithmId,
      existing,
      updates,
    );
    updates.totalTimeSpentMs = totalTimeSpentMs;
    updates.overallProgress = overallProgress;

    if (existing) {
      await payload.update({
        collection: 'algorithm-progress',
        id: existing.id,
        data: {
          ...updates,
          lastActivityAt: now,
        },
      });
    } else {
      await payload.create({
        collection: 'algorithm-progress',
        data: {
          user: userId,
          algorithmId,
          ...updates,
          firstStartedAt: now,
          lastActivityAt: now,
        },
      });

      // Increment totalAlgorithmsStarted on user
      try {
        const user = await payload.findByID({ collection: 'users', id: userId, depth: 0 });
        const stats = (user.learningStats as Record<string, number | string | null>) || {};
        await payload.update({
          collection: 'users',
          id: userId,
          data: {
            learningStats: {
              ...stats,
              totalAlgorithmsStarted: ((stats.totalAlgorithmsStarted as number) || 0) + 1,
            },
          },
        });
      } catch {
        // Non-critical
      }
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[Analytics] Failed to update progress:', error);
    return NextResponse.json({ error: 'Failed to update progress' }, { status: 500 });
  }
}
