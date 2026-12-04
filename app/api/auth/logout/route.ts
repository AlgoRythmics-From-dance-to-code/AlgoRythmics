import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import jsonwebtoken from 'jsonwebtoken';
import { APP_CONFIG } from '../../../../lib/constants';
import { getPayloadInstance } from '../../../../lib/payload';

/**
 * Unified logout handler that clears all possible authentication sessions
 * including Payload CMS admin tokens (and revokes DB session) and NextAuth session cookies.
 */
export async function POST() {
  await revokePayloadSession();
  await clearAuthSessionCookies();
  return NextResponse.json({ success: true });
}

async function revokePayloadSession() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(APP_CONFIG.COOKIE_TOKEN_NAME)?.value;
    if (!token) return;

    const payload = await getPayloadInstance();
    const decoded = jsonwebtoken.verify(token, payload.secret) as {
      id?: string | number;
      sid?: string;
    };
    if (!decoded?.id || !decoded?.sid) return;

    const dbUser = (await payload.findByID({
      collection: 'users',
      id: decoded.id,
      depth: 0,
      overrideAccess: true,
    })) as unknown as {
      id: string | number;
      sessions?: Array<{ id: string; createdAt?: string; expiresAt?: string }>;
    };

    if (Array.isArray(dbUser?.sessions)) {
      const remaining = dbUser.sessions.filter((s) => s.id !== decoded.sid);
      if (remaining.length !== dbUser.sessions.length) {
        await payload.update({
          collection: 'users',
          id: dbUser.id,
          data: { sessions: remaining } as Record<string, unknown>,
          overrideAccess: true,
        });
      }
    }
  } catch {
    // Best-effort revocation; still clear cookies on expired/invalid tokens
  }
}

async function clearAuthSessionCookies() {
  const cookieStore = await cookies();

  // 1. Clear Payload CMS Admin cookie
  cookieStore.set(APP_CONFIG.COOKIE_TOKEN_NAME, '', {
    path: '/',
    maxAge: 0,
    expires: new Date(0),
  });

  // 2. Clear NextAuth session cookies (all variations)
  const authCookies = [
    'next-auth.session-token',
    '__Secure-next-auth.session-token',
    'authjs.session-token',
    '__Secure-authjs.session-token',
    'next-auth.callback-url',
    'next-auth.csrf-token',
  ];

  authCookies.forEach((name) => {
    const isSecure = name.startsWith('__Secure-');
    cookieStore.set(name, '', {
      path: '/',
      maxAge: 0,
      expires: new Date(0),
      httpOnly: true,
      sameSite: 'lax',
      ...(isSecure ? { secure: true } : {}),
    });
  });
}
