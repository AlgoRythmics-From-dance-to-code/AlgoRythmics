import { notFound, redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

import CoursePlayer from '../../../components/Course/CoursePlayer';
import { getPayloadInstance } from '../../../../lib/payload';
import { findCourseBySlug, type CourseCollectionDoc } from '../../../../lib/courses/courseCatalog';
import { getServerLocale } from '../../../../lib/i18n-server';
import { getOpenRouterConfig } from '../../../../lib/ai/aiSettingsHelper';
import { auth } from '../../../../auth';

export default async function CourseDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await auth();
  if (!session) {
    redirect(`/login?reason=login_required&callbackUrl=${encodeURIComponent(`/courses/${id}`)}`);
  }

  const locale = await getServerLocale();

  let docs: CourseCollectionDoc[] = [];
  try {
    const payload = await getPayloadInstance();
    const result = await payload.find({
      collection: 'courses',
      where: {
        slug: { equals: id },
      },
      depth: 0,
      limit: 1,
      locale: locale as 'all' | 'en' | 'hu' | 'ro',
      overrideAccess: true,
    });
    docs = result.docs as unknown as CourseCollectionDoc[];
  } catch {
    docs = [];
  }

  const rawDoc = docs[0] as Record<string, unknown> | undefined;
  if (rawDoc && rawDoc.visibility === 'private') {
    const userRole = session.user?.role;
    const userId = session.user?.id ? String(session.user.id) : '';
    const instructorId = rawDoc.instructor
      ? typeof rawDoc.instructor === 'object'
        ? String((rawDoc.instructor as Record<string, unknown>).id)
        : String(rawDoc.instructor)
      : '';
    if (userRole !== 'admin' && instructorId !== userId) {
      notFound();
    }
  }

  const course = findCourseBySlug(id, docs);

  if (!course) {
    notFound();
  }

  const aiConfig = await getOpenRouterConfig();
  if (!aiConfig.mascotEnabled && course.mascot) {
    if (course.mascot.mode === 'ai-only') {
      course.mascot = {
        ...course.mascot,
        enabled: false,
        mode: 'disabled',
      };
    } else if (course.mascot.enabled && course.mascot.mode !== 'disabled') {
      course.mascot = {
        ...course.mascot,
        mode: 'manual-only',
      };
    }
  }

  return (
    <main className="relative min-h-screen w-full bg-[#fdfdfd] dark:bg-[#080808] overflow-hidden">
      {/* Background Decorative Elements */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-[1400px] h-full pointer-events-none">
        <div className="absolute top-[-10%] right-[-5%] w-[40%] h-[30%] rounded-full bg-[#269984]/5 blur-[120px]" />
        <div className="absolute bottom-[20%] left-[-10%] w-[30%] h-[40%] rounded-full bg-[#269984]/3 blur-[100px]" />
      </div>

      <div className="relative mx-auto max-w-[1500px] px-0 py-0 sm:px-4 lg:pt-6 lg:pb-12">
        <CoursePlayer course={course} globalMascotEnabled={aiConfig.mascotEnabled} />
      </div>
    </main>
  );
}
