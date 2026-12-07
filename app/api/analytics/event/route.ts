import { auth } from '../../../../auth';
import { getPayloadInstance } from '../../../../lib/payload';
import { NextResponse } from 'next/server';
import type { LearningEvent } from '../../../../payload-types';
import logger from '../../../../lib/logger';

interface LearningEventInput {
  algorithmId?: string;
  courseId?: string;
  tab?: string;
  eventType: string;
  eventData?: Record<string, unknown>;
  sessionId: string;
  durationMs?: number;
}

/**
 * POST /api/analytics/event
 * Batch-insert learning events and update user learning stats.
 */
export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { events } = (await req.json()) as { events: LearningEventInput[] };

    if (!Array.isArray(events) || events.length === 0) {
      return NextResponse.json({ error: 'events must be a non-empty array' }, { status: 400 });
    }

    // Cap at 50 events per batch to prevent abuse
    const batch = events.slice(0, 50);
    const userId = Number(session.user.id);
    if (!Number.isFinite(userId)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const payload = await getPayloadInstance();

    const sanitizeDuration = (val: unknown): number => {
      if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
        return Math.min(val, 300000);
      }
      return 0;
    };

    // Insert events
    const insertPromises = batch.map((evt) =>
      payload.create({
        collection: 'learning-events',
        data: {
          user: userId,
          algorithmId: evt.algorithmId,
          courseId: evt.courseId,
          tab: evt.tab as LearningEvent['tab'],
          eventType: evt.eventType,
          eventData: evt.eventData || {},
          sessionId: evt.sessionId,
          durationMs: sanitizeDuration(evt.durationMs),
        },
      }),
    );

    const results = await Promise.allSettled(insertPromises);

    // Aggregate time spent and count only from successfully inserted events
    let totalDurationMs = 0;
    let succeededCount = 0;
    results.forEach((res, index) => {
      if (res.status === 'fulfilled') {
        succeededCount += 1;
        totalDurationMs += sanitizeDuration(batch[index]?.durationMs);
      } else {
        logger.warn(
          { userId, eventType: batch[index]?.eventType, error: res.reason },
          'Failed to insert learning event in batch',
        );
      }
    });

    // Update user learning stats (best-effort)
    if (totalDurationMs > 0) {
      try {
        const user = await payload.findByID({ collection: 'users', id: userId, depth: 0 });
        const stats = (user.learningStats as Record<string, number | string | null>) || {};

        await payload.update({
          collection: 'users',
          id: userId,
          data: {
            learningStats: {
              ...stats,
              totalTimeSpentMs: ((stats.totalTimeSpentMs as number) || 0) + totalDurationMs,
              lastActiveDate: new Date().toISOString(),
            },
          },
        });
      } catch {
        // Non-critical — don't fail the request
      }
    }

    return NextResponse.json({ success: true, count: succeededCount });
  } catch (error) {
    console.error('[Analytics] Failed to save events:', error);
    return NextResponse.json({ error: 'Failed to save events' }, { status: 500 });
  }
}
