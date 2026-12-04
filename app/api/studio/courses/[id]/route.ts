import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { getPayloadInstance } from '../../../../../lib/payload';
import { ROLES } from '../../../../../lib/constants';
import { authorizeTeacherOrAdmin } from '../../../../../lib/ai/aiAuthHelper';

import {
  toLocalized,
  sanitizePhase,
  sanitizeMascot,
  extractLocaleCourseData,
} from '../../../../../lib/courses/studioHelper';

async function findCourseOrNull(
  payload: Awaited<ReturnType<typeof getPayloadInstance>>,
  id: string,
  depth: number,
  locale?: 'all' | 'hu' | 'en' | 'ro',
) {
  try {
    return await payload.findByID({
      collection: 'courses',
      id,
      depth,
      ...(locale ? { locale: locale as 'hu' } : {}),
    });
  } catch {
    return null;
  }
}

function extractInstructorId(item: unknown): string {
  if (!item || typeof item !== 'object') return '';
  const obj = item as Record<string, unknown>;
  const inst = obj.instructor;
  if (!inst) return '';
  if (typeof inst === 'object' && inst !== null && 'id' in inst) {
    return String((inst as { id: string | number }).id);
  }
  return String(inst);
}

function isCoursePrivate(item: unknown): boolean {
  if (!item || typeof item !== 'object') return false;
  return (item as Record<string, unknown>).visibility === 'private';
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const user = await authorizeTeacherOrAdmin();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const payload = await getPayloadInstance();
    const course = await findCourseOrNull(payload, id, 1, 'all');

    if (!course) {
      return NextResponse.json({ error: 'Kurzus nem található' }, { status: 404 });
    }

    const currentUserId = user.id ? String(user.id) : '';
    const instructorId = extractInstructorId(course);
    const isPrivate = isCoursePrivate(course);

    if (isPrivate && user.role !== ROLES.ADMIN && instructorId !== currentUserId) {
      return NextResponse.json(
        { error: 'Nincs jogosultságod megtekinteni ezt a privát kurzust!' },
        { status: 403 },
      );
    }

    return NextResponse.json({ course });
  } catch (error) {
    console.error('[Studio Courses Get ID Error]:', error);
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const user = await authorizeTeacherOrAdmin();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const payload = await getPayloadInstance();
    const existing = await findCourseOrNull(payload, id, 0, 'all');

    if (!existing) {
      return NextResponse.json({ error: 'Kurzus nem található' }, { status: 404 });
    }

    // Permission check: Admin can edit any, Editor can edit only their own
    const currentUserId = user.id ? String(user.id) : '';
    const instructorId = extractInstructorId(existing);
    if (user.role !== ROLES.ADMIN && instructorId !== currentUserId) {
      return NextResponse.json(
        { error: 'Nincs jogosultságod ezt a kurzust módosítani!' },
        { status: 403 },
      );
    }

    const body = await req.json();
    const updateData: Record<string, unknown> = {};

    if (body.title !== undefined) {
      const nextTitles = toLocalized(body.title, 'Kurzus');
      const otherCourses = await payload.find({
        collection: 'courses',
        where: { id: { not_equals: existing.id } },
        limit: 500,
        depth: 0,
        locale: 'all' as 'hu',
      });
      const titleCollides = otherCourses.docs.some((doc) => {
        const docTitle = toLocalized((doc as unknown as { title?: unknown }).title, '');
        return (
          (nextTitles.hu && docTitle.hu.toLowerCase() === nextTitles.hu.toLowerCase()) ||
          (nextTitles.en && docTitle.en.toLowerCase() === nextTitles.en.toLowerCase()) ||
          (nextTitles.ro && docTitle.ro.toLowerCase() === nextTitles.ro.toLowerCase())
        );
      });
      if (titleCollides) {
        return NextResponse.json({ error: 'Már létezik kurzus ezzel a címmel!' }, { status: 409 });
      }
      updateData.title = nextTitles;
    }
    let nextSlug = existing.slug;
    if (typeof body.slug === 'string' && body.slug.trim()) {
      const requestedSlug = body.slug.trim();
      if (requestedSlug !== existing.slug) {
        const collision = await payload.find({
          collection: 'courses',
          where: {
            and: [{ slug: { equals: requestedSlug } }, { id: { not_equals: existing.id } }],
          },
          limit: 1,
          depth: 0,
        });
        if (collision.docs.length > 0) {
          return NextResponse.json(
            { error: 'Ez az URL azonosító (slug) már foglalt!' },
            { status: 409 },
          );
        }
        updateData.slug = requestedSlug;
        nextSlug = requestedSlug;
      }
    }
    if (body.summary !== undefined) {
      updateData.summary = toLocalized(body.summary, 'Kurzus összefoglaló leírás');
    }
    if (body.heroTagline !== undefined) updateData.heroTagline = toLocalized(body.heroTagline, '');
    if (body.difficulty !== undefined) updateData.difficulty = body.difficulty;
    if (body.estimatedMinutes !== undefined) {
      updateData.estimatedMinutes = Math.max(1, Number(body.estimatedMinutes) || 20);
    }
    if (body.visibility !== undefined) updateData.visibility = body.visibility;
    if (body.phases !== undefined) {
      const usedPhaseIds = new Set<string>();
      updateData.phases = (Array.isArray(body.phases) ? body.phases : []).map(
        (p: unknown, idx: number) => {
          const sanitized = sanitizePhase(p as Record<string, unknown>, idx, nextSlug);
          let pid = String(sanitized.phaseId || `phase-${idx + 1}`).trim();
          if (!pid) pid = `phase-${idx + 1}`;
          while (usedPhaseIds.has(pid)) {
            pid = `${pid}-${idx + 1}`;
          }
          usedPhaseIds.add(pid);
          sanitized.phaseId = pid;
          return sanitized;
        },
      );
    }
    if (body.mascot !== undefined) updateData.mascot = sanitizeMascot(body.mascot);
    if (body.accentColor !== undefined) updateData.accentColor = body.accentColor;
    if (body.icon !== undefined) updateData.icon = body.icon;
    if (body.illustrationAsset !== undefined) updateData.illustrationAsset = body.illustrationAsset;

    if (user.role === ROLES.ADMIN && body.isOfficial !== undefined) {
      updateData.isOfficial = Boolean(body.isOfficial);
    }

    console.log(`[Studio Courses Update] Updating course ${id}...`);

    const huUpdated = await payload.update({
      collection: 'courses',
      id,
      data: extractLocaleCourseData(updateData, 'hu', undefined, true) as never,
      locale: 'hu',
    });

    const refDoc = huUpdated as unknown as Record<string, unknown>;
    for (const loc of ['en', 'ro'] as const) {
      const locData = extractLocaleCourseData(updateData, loc, refDoc, false);
      if (Object.keys(locData).length > 0) {
        await payload.update({
          collection: 'courses',
          id,
          data: locData as never,
          locale: loc,
        });
      }
    }

    const updated = await findCourseOrNull(payload, id, 0, 'all');

    try {
      revalidatePath('/courses');
      if (existing?.slug) {
        revalidatePath(`/courses/${existing.slug}`);
      }
      if (nextSlug && nextSlug !== existing?.slug) {
        revalidatePath(`/courses/${nextSlug}`);
      }
    } catch (e) {
      console.warn('[Studio Courses] Cache revalidation warning:', e);
    }

    return NextResponse.json({ success: true, course: updated });
  } catch (error) {
    console.error('[Studio Courses Update Error]:', error);
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const user = await authorizeTeacherOrAdmin();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const payload = await getPayloadInstance();
    const existing = await findCourseOrNull(payload, id, 0);

    if (!existing) {
      return NextResponse.json({ error: 'Kurzus nem található' }, { status: 404 });
    }

    const currentUserId = user.id ? String(user.id) : '';
    const instructorId = extractInstructorId(existing);
    if (user.role !== ROLES.ADMIN && instructorId !== currentUserId) {
      return NextResponse.json(
        { error: 'Nincs jogosultságod ezt a kurzust törölni!' },
        { status: 403 },
      );
    }

    await payload.delete({
      collection: 'courses',
      id,
    });

    try {
      revalidatePath('/courses');
      if (existing?.slug) {
        revalidatePath(`/courses/${existing.slug}`);
      }
    } catch (e) {
      console.warn('[Studio Courses] Cache revalidation warning:', e);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
