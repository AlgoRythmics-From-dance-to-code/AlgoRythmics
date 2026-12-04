import { randomUUID } from 'crypto';
import { getPayloadInstance } from '../../../../lib/payload';
import { NextResponse } from 'next/server';
import { auth } from '../../../../auth';
import logger from '../../../../lib/logger';
import { getT } from '../../../../lib/i18n-server';

export async function GET() {
  const t = await getT();
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: t('errors.unauthorized') }, { status: 401 });
    }

    const userId = Number(session.user.id);
    if (isNaN(userId)) {
      return NextResponse.json({ error: t('errors.unauthorized') }, { status: 401 });
    }

    const payload = await getPayloadInstance();
    const reports = await payload.find({
      collection: 'bug-reports',
      where: {
        user: {
          equals: userId,
        },
      },
      sort: '-createdAt',
      depth: 1,
      overrideAccess: true,
    });

    return NextResponse.json({ reports: reports.docs });
  } catch (error) {
    const message = error instanceof Error ? error.message : t('toasts.unexpected_error');
    logger.error({ error: message }, 'Failed to fetch bug reports');
    return NextResponse.json({ error: t('toasts.unexpected_error') }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const t = await getT();
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: t('errors.unauthorized') }, { status: 401 });
    }

    const userId = Number(session.user.id);
    if (isNaN(userId)) {
      return NextResponse.json({ error: t('errors.unauthorized') }, { status: 401 });
    }

    const formData = await req.formData();
    const rawDescription = formData.get('description');
    const description = typeof rawDescription === 'string' ? rawDescription.trim() : '';
    const rawSeverity = formData.get('severity');
    const VALID_SEVERITIES = ['low', 'medium', 'high', 'critical'] as const;
    const severityStr = typeof rawSeverity === 'string' ? rawSeverity.trim() : 'medium';
    if (!VALID_SEVERITIES.includes(severityStr as (typeof VALID_SEVERITIES)[number])) {
      return NextResponse.json({ error: 'Invalid severity value' }, { status: 400 });
    }
    const severity = severityStr as 'low' | 'medium' | 'high' | 'critical';
    const rawPageUrl = formData.get('pageUrl');
    const pageUrl = typeof rawPageUrl === 'string' ? rawPageUrl.trim() : '';
    const rawScreenshot = formData.get('screenshot');
    const screenshotFile = rawScreenshot instanceof File ? rawScreenshot : null;

    if (!description) {
      return NextResponse.json({ error: 'Description is required' }, { status: 400 });
    }

    const payload = await getPayloadInstance();
    const userAgent = req.headers.get('user-agent') || undefined;

    const MAX_SCREENSHOT_SIZE = 5 * 1024 * 1024; // 5 MB
    let fileObj: { data: Buffer; name: string; mimetype: string; size: number } | undefined;
    if (screenshotFile && screenshotFile.size > 0) {
      if (screenshotFile.size > MAX_SCREENSHOT_SIZE) {
        return NextResponse.json(
          { error: 'Screenshot file is too large (max 5 MB)' },
          { status: 413 },
        );
      }
      const ALLOWED_MIME_TYPES = [
        'image/png',
        'image/jpeg',
        'image/jpg',
        'image/webp',
        'image/gif',
      ];
      const fileType = screenshotFile.type?.toLowerCase() || '';
      if (!ALLOWED_MIME_TYPES.includes(fileType)) {
        return NextResponse.json(
          { error: 'Only raster images (PNG, JPEG, WebP, GIF) are allowed for screenshots' },
          { status: 400 },
        );
      }
      const normalizedMimeType = fileType === 'image/jpg' ? 'image/jpeg' : fileType;
      const bytes = await screenshotFile.arrayBuffer();
      const buffer = Buffer.from(bytes);
      const extMap: Record<string, string> = {
        'image/png': 'png',
        'image/jpeg': 'jpg',
        'image/jpg': 'jpg',
        'image/webp': 'webp',
        'image/gif': 'gif',
      };
      const ext = extMap[fileType] || 'png';
      fileObj = {
        data: buffer,
        name: `bug-${randomUUID()}.${ext}`,
        mimetype: normalizedMimeType,
        size: screenshotFile.size,
      };
    }

    const bugReport = await payload.create({
      collection: 'bug-reports',
      data: {
        description,
        severity,
        status: 'new',
        user: userId,
        pageUrl: pageUrl || undefined,
        userAgent,
      },
      file: fileObj,
      overrideAccess: true,
    });

    logger.info({ userId, reportId: bugReport.id }, 'Bug report created successfully');

    return NextResponse.json({
      message: t('toasts.bug_report_submitted') || 'Bug report submitted successfully',
      bugReport,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : t('toasts.unexpected_error');
    logger.error({ error: message }, 'Failed to create bug report');
    return NextResponse.json({ error: t('toasts.unexpected_error') }, { status: 500 });
  }
}
