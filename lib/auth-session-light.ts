import { getToken } from 'next-auth/jwt';
import type { Session } from 'next-auth';
import { APP_CONFIG } from './constants';
import type { User as PayloadUser } from '../payload-types';

const SESSION_COOKIE_NAMES = [
  '__Secure-authjs.session-token',
  'authjs.session-token',
  '__Secure-next-auth.session-token',
  'next-auth.session-token',
] as const;

interface CookieStoreLike {
  getAll(): Array<{ name: string; value: string }>;
}

/**
 * Lightweight, Payload-free session reader for frontend layout SSR.
 * Decodes the NextAuth JWE session cookie directly without importing Payload CMS or PostgreSQL,
 * so the Header renders authenticated/unauthenticated navigation immediately on first paint (0ms).
 *
 * Protected routes and API endpoints still use the full `auth()` from `auth.ts`
 * (which performs periodic DB role sync and deletion checks).
 */
export async function getLightSession(
  cookieStore: CookieStoreLike,
): Promise<Session | null | undefined> {
  const allCookies = cookieStore.getAll();
  const matchingCookieNames = SESSION_COOKIE_NAMES.filter((baseName) =>
    allCookies.some((c) => c.name === baseName || c.name.startsWith(`${baseName}.`)),
  );

  // No session cookie present -> logged out immediately (no client /api/auth/session fetch needed)
  if (matchingCookieNames.length === 0) {
    return null;
  }

  const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
  if (!secret) {
    return undefined;
  }

  try {
    let token = null;

    for (const cookieName of matchingCookieNames) {
      const relevantCookies = allCookies.filter(
        (c) => c.name === cookieName || c.name.startsWith(`${cookieName}.`),
      );
      const cookieHeader = relevantCookies.map((c) => `${c.name}=${c.value}`).join('; ');
      token = await getToken({
        req: { headers: { cookie: cookieHeader } },
        secret,
        cookieName,
        salt: cookieName,
      });
      if (token) break;
    }

    if (!token) {
      return null;
    }

    // Mirror dynamic expiry enforcement from auth.ts
    const sessionStart = (token.loginAt as number | undefined) ?? (token.iat as number | undefined);
    if (sessionStart && !token.remember) {
      const now = Math.floor(Date.now() / 1000);
      if (now - sessionStart > APP_CONFIG.TOKEN_EXPIRATION_DEFAULT) {
        return null;
      }
    }

    // If token hasn't completed initial DB profile sync yet (e.g. brand-new OAuth),
    // let SessionProvider fetch /api/auth/session to trigger full auth.ts sync.
    if (!token.id || !token.role) {
      return undefined;
    }

    const expSec =
      typeof token.exp === 'number'
        ? token.exp
        : Math.floor(Date.now() / 1000) + APP_CONFIG.TOKEN_EXPIRATION_DEFAULT;

    const session: Session = {
      user: {
        id: String(token.id),
        email: typeof token.email === 'string' ? token.email : '',
        name: typeof token.name === 'string' ? token.name : '',
        image: typeof token.picture === 'string' ? token.picture : null,
        role: String(token.role),
        firstName: String(token.firstName || ''),
        lastName: String(token.lastName || ''),
        imageUrl: (token.imageUrl as string | null | undefined) ?? null,
        bio: String(token.bio || ''),
        authProvider: String(token.authProvider || ''),
        createdAt: String(token.createdAt || ''),
        completedAlgorithms: token.completedAlgorithms as PayloadUser['completedAlgorithms'],
        mascotEnabled: token.mascotEnabled !== false,
        learningStats: token.learningStats as Record<string, unknown> | undefined,
      },
      expires: new Date(expSec * 1000).toISOString(),
    };

    return session;
  } catch {
    return undefined;
  }
}
