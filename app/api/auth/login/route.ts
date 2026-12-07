import { getPayloadInstance } from '../../../../lib/payload';
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import jsonwebtoken from 'jsonwebtoken';
import { APP_CONFIG, ROLES } from '../../../../lib/constants';
import logger from '../../../../lib/logger';
import { getT } from '../../../../lib/i18n-server';

export async function POST(req: Request) {
  const t = await getT();
  try {
    const body = await req.json();
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!email || !password) {
      return NextResponse.json({ error: t('toasts.login_error') }, { status: 400 });
    }

    const payload = await getPayloadInstance();

    const result = await payload.login({
      collection: 'users',
      data: { email, password },
    });

    const userRole = (result.user as { role?: string } | undefined)?.role;
    if (result.token && (userRole === ROLES.ADMIN || userRole === ROLES.EDITOR)) {
      const decoded = jsonwebtoken.decode(result.token) as { exp?: number; iat?: number } | null;
      const tokenTtl =
        decoded?.exp && decoded?.iat && decoded.exp > decoded.iat
          ? decoded.exp - decoded.iat
          : 7200;
      const cookieStore = await cookies();
      cookieStore.set(APP_CONFIG.COOKIE_TOKEN_NAME, result.token, {
        path: '/',
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: tokenTtl,
      });
    }

    logger.info({ email }, t('toasts.login_success'));
    return NextResponse.json({ user: result.user });
  } catch (error) {
    const message = error instanceof Error ? error.message : t('toasts.login_error');
    logger.error({ error: message }, t('toasts.login_error'));
    return NextResponse.json({ error: t('toasts.login_error') }, { status: 401 });
  }
}
