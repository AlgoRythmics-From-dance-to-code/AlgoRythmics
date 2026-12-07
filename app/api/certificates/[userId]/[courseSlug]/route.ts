import { NextRequest, NextResponse } from 'next/server';
import { headers as getHeaders } from 'next/headers';
import { auth } from '../../../../../auth';
import { getPayloadInstance } from '../../../../../lib/payload';
import {
  courseBlueprints,
  findCourseBySlug,
  normalizeCourse,
} from '../../../../../lib/courses/courseCatalog';
import { APP_CONFIG, ROLES } from '../../../../../lib/constants';
import {
  signCertificateToken,
  verifyCertificateToken,
} from '../../../../../lib/certificates/signToken';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ userId: string; courseSlug: string }> },
) {
  try {
    const { userId: userIdStr, courseSlug } = await params;
    const userId = parseInt(userIdStr, 10);

    if (isNaN(userId)) {
      return NextResponse.json({ error: 'Érvénytelen felhasználói azonosító' }, { status: 400 });
    }

    const token = request.nextUrl.searchParams.get('token');
    const rawLocale = request.nextUrl.searchParams.get('locale');
    const locale: 'hu' | 'en' | 'ro' = rawLocale === 'en' || rawLocale === 'ro' ? rawLocale : 'hu';
    const hasValidToken = verifyCertificateToken(userId, courseSlug, token);
    let isOwnerOrAdmin = false;
    let nextAuthNonOwnerUserId: number | null = null;

    if (!hasValidToken) {
      try {
        const session = await auth();
        const sessionUser = session?.user as { id?: string | number; role?: string } | undefined;
        if (sessionUser) {
          if (String(sessionUser.id) === String(userId)) {
            isOwnerOrAdmin = true;
          } else if (sessionUser.role === ROLES.ADMIN || sessionUser.role === ROLES.EDITOR) {
            const parsedSessionId = Number(sessionUser.id);
            if (Number.isFinite(parsedSessionId)) {
              nextAuthNonOwnerUserId = parsedSessionId;
            }
          }
        }
      } catch {
        // Continue to Payload CMS auth check
      }
    }

    const hasPayloadCookie = Boolean(
      request.cookies.get(APP_CONFIG.COOKIE_TOKEN_NAME)?.value ||
      request.cookies.get('payload-token')?.value,
    );

    if (!hasValidToken && !isOwnerOrAdmin && !nextAuthNonOwnerUserId && !hasPayloadCookie) {
      return NextResponse.json({ error: 'A keresett tanúsítvány nem található' }, { status: 404 });
    }

    const payload = await getPayloadInstance();

    if (!hasValidToken && !isOwnerOrAdmin && nextAuthNonOwnerUserId !== null) {
      try {
        const dbRequester = await payload.findByID({
          collection: 'users',
          id: nextAuthNonOwnerUserId,
          depth: 0,
          overrideAccess: true,
        });
        if (
          dbRequester &&
          (dbRequester.role === ROLES.ADMIN || dbRequester.role === ROLES.EDITOR)
        ) {
          isOwnerOrAdmin = true;
        }
      } catch {
        // Re-verification failed
      }
    }

    if (!hasValidToken && !isOwnerOrAdmin && hasPayloadCookie) {
      try {
        const reqHeaders = await getHeaders();
        const { user: payloadUser } = await payload.auth({ headers: reqHeaders });
        if (
          payloadUser &&
          (String(payloadUser.id) === String(userId) ||
            payloadUser.role === ROLES.ADMIN ||
            payloadUser.role === ROLES.EDITOR)
        ) {
          isOwnerOrAdmin = true;
        }
      } catch {
        // Not authenticated via Payload CMS cookie
      }
    }

    if (!hasValidToken && !isOwnerOrAdmin) {
      return NextResponse.json({ error: 'A keresett tanúsítvány nem található' }, { status: 404 });
    }

    // 1. Fetch User (public display name only — do not expose email)
    let userName = `Tanuló #${userId}`;
    let userCompletedCourses: Array<number | string | { id?: number | string; slug?: string }> = [];
    let courseDocId: number | string | null = null;

    try {
      const user = await payload.findByID({
        collection: 'users',
        id: userId,
        depth: 0,
        overrideAccess: true,
      });

      if (!user) {
        return NextResponse.json({ error: 'A felhasználó nem található' }, { status: 404 });
      }

      userCompletedCourses = (user.completedCourses || []) as Array<
        number | string | { id?: number | string; slug?: string }
      >;

      if (user.firstName || user.lastName) {
        userName = `${user.lastName || ''} ${user.firstName || ''}`.trim();
      } else if (user.email) {
        userName = user.email.split('@')[0];
      }
    } catch {
      return NextResponse.json({ error: 'A felhasználó nem található' }, { status: 404 });
    }

    // 2. Fetch Course Details
    let courseTitle = courseSlug.replace(/[-_]+/g, ' ').toUpperCase();
    let courseSummary = '';
    let accentColor = '#269984';
    let courseExists = false;

    try {
      const courseDocs = await payload.find({
        collection: 'courses',
        where: { slug: { equals: courseSlug } },
        depth: 0,
        limit: 1,
        locale,
        overrideAccess: true,
      });

      if (courseDocs.docs.length > 0) {
        courseExists = true;
        courseDocId = courseDocs.docs[0].id;
        const normalized = normalizeCourse(
          courseDocs.docs[0] as unknown as Record<string, unknown>,
        );
        courseTitle = normalized.title;
        courseSummary = normalized.summary;
        accentColor = normalized.accentColor || '#269984';
      } else {
        const blueprint = findCourseBySlug(courseSlug, courseBlueprints);
        if (blueprint) {
          courseExists = true;
          courseTitle = blueprint.title;
          courseSummary = blueprint.summary;
          accentColor = blueprint.accentColor || '#269984';
        }
      }
    } catch {
      // Fall back to check
    }

    if (!courseExists) {
      return NextResponse.json({ error: 'A kurzus nem található' }, { status: 404 });
    }

    // 3. Fetch Course Progress & Verify Completion
    let isCompleted = false;
    let completedAt: string | null = null;
    let points = 0;

    try {
      const progressDocs = await payload.find({
        collection: 'course-progress',
        where: {
          and: [{ user: { equals: userId } }, { courseId: { equals: courseSlug } }],
        },
        depth: 0,
        limit: 1,
        overrideAccess: true,
      });

      if (progressDocs.docs.length > 0) {
        const prog = progressDocs.docs[0] as unknown as {
          isCompleted?: boolean;
          updatedAt?: string;
          lastActivityAt?: string;
          points?: number;
        };
        isCompleted = prog.isCompleted === true;
        completedAt = prog.updatedAt || prog.lastActivityAt || null;
        points = prog.points || 0;
      }
    } catch {
      // No progress record found
    }

    // Fallback check in user.completedCourses if courseDocId is present
    if (!isCompleted && courseDocId !== null && Array.isArray(userCompletedCourses)) {
      isCompleted = userCompletedCourses.some((item) => {
        if (typeof item === 'object' && item !== null) {
          return String(item.id) === String(courseDocId) || item.slug === courseSlug;
        }
        return String(item) === String(courseDocId);
      });
    }

    if (!isCompleted) {
      return NextResponse.json(
        { error: 'A keresett tanúsítvány nem található, mert a kurzus még nincs teljesítve' },
        { status: 404 },
      );
    }

    // Generate unique signed verification ID & shareable token
    const shareToken = signCertificateToken(userId, courseSlug);
    const certificateId = `ALG-CERT-${userId}-${courseSlug.toUpperCase().replace(/[^A-Z0-9]/g, '')}-${shareToken.slice(0, 8).toUpperCase()}`;

    return NextResponse.json({
      success: true,
      userId,
      userName,
      courseSlug,
      courseTitle,
      courseSummary,
      isCompleted: true,
      completedAt: completedAt || new Date().toISOString(),
      points,
      certificateId,
      shareToken,
      accentColor,
    });
  } catch (error) {
    console.error('Error fetching certificate:', error);
    return NextResponse.json({ error: 'Hiba történt a tanúsítvány lekérésekor' }, { status: 500 });
  }
}
