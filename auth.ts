import { randomUUID } from 'crypto';
import { cookies } from 'next/headers';
import NextAuth from 'next-auth';
import Google from 'next-auth/providers/google';
import Discord from 'next-auth/providers/discord';
import GitHub from 'next-auth/providers/github';
import Credentials from 'next-auth/providers/credentials';
import { ROLES, ROUTES, API_ROUTES, APP_CONFIG } from './lib/constants';
import logger from './lib/logger';

import type { User as PayloadUser } from './payload-types';
import { BaseUser } from './lib/types/auth';
import { getPayloadInstance } from './lib/payload';

declare module 'next-auth' {
  interface Session {
    user: BaseUser & {
      completedAlgorithms?: PayloadUser['completedAlgorithms'];
    };
  }
  interface User extends BaseUser {
    completedAlgorithms?: PayloadUser['completedAlgorithms'];
    mascotEnabled?: boolean;
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    id?: string;
    role?: string;
    firstName?: string;
    lastName?: string;
    imageUrl?: string | null;
    bio?: string;
    authProvider?: string;
    createdAt?: string;
    completedAlgorithms?: PayloadUser['completedAlgorithms'];
    mascotEnabled?: boolean;
    provider?: string;
    remember?: boolean;
    iat?: number;
    updatedAt?: number;
  }
}

import { Session } from 'next-auth';
import { JWT } from 'next-auth/jwt';

async function clearStaleAdminCookie() {
  try {
    const cookieStore = await cookies();
    cookieStore.delete(APP_CONFIG.COOKIE_TOKEN_NAME);
  } catch {
    // Ignore if cookies() is unavailable in a non-request context
  }
}

export const { handlers, signIn, signOut, auth } = NextAuth({
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      profile(profile) {
        return {
          id: profile.sub,
          name: profile.name,
          email: profile.email,
          image: profile.picture,
          firstName: profile.given_name,
          lastName: profile.family_name,
        };
      },
    }),
    Discord({
      clientId: process.env.DISCORD_CLIENT_ID!,
      clientSecret: process.env.DISCORD_CLIENT_SECRET!,
      profile(profile) {
        return {
          id: profile.id,
          name: profile.global_name || profile.username,
          email: profile.email,
          image: profile.avatar
            ? `https://cdn.discordapp.com/avatars/${profile.id}/${profile.avatar}.png`
            : undefined,
        };
      },
    }),
    GitHub({
      clientId: process.env.GITHUB_CLIENT_ID!,
      clientSecret: process.env.GITHUB_CLIENT_SECRET!,
      issuer: 'https://github.com/login/oauth',
      profile(profile) {
        return {
          id: profile.id.toString(),
          name: profile.name || profile.login,
          email: profile.email,
          image: profile.avatar_url,
        };
      },
    }),
    Credentials({
      name: 'Credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
        remember: { label: 'Remember', type: 'text' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;

        try {
          const payload = await getPayloadInstance();

          const result = await payload.login({
            collection: 'users',
            data: {
              email: credentials.email as string,
              password: credentials.password as string,
            },
          });

          if (result && result.user && result.user.id) {
            const u = result.user as unknown as PayloadUser;
            return {
              id: u.id.toString(),
              name: u.firstName ? `${u.firstName} ${u.lastName || ''}`.trim() : u.email,
              email: u.email,
              role: u.role,
              remember: credentials.remember === 'true',
              // Optimized: Include profile fields now to avoid another DB hit in jwt()
              firstName: u.firstName || undefined,
              lastName: u.lastName || undefined,
              bio: u.bio || undefined,
              imageUrl: u.imageUrl,
              authProvider: u.authProvider || 'email',
              createdAt: u.createdAt,
              completedAlgorithms: u.completedAlgorithms || [],
              mascotEnabled: u.mascotEnabled !== false,
            };
          }
          logger.warn({ result: !!result }, 'Authorize: Failed (credentials or missing ID)');
          return null;
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          logger.error({ error: message }, 'Authorize: Error (credentials)');
          return null;
        }
      },
    }),
  ],
  secret: process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET,
  trustHost: true,
  session: {
    strategy: 'jwt',
    maxAge: APP_CONFIG.TOKEN_EXPIRATION_REMEMBER_ME,
  },
  pages: {
    signIn: ROUTES.LOGIN,
  },
  callbacks: {
    async signIn({ user, account }) {
      if (!account || !user.email) {
        logger.error(
          {
            provider: account?.provider,
            hasEmail: !!user.email,
          },
          'NextAuth signIn error: Missing account or email',
        );
        return false;
      }

      if (account.provider === 'credentials') {
        await clearStaleAdminCookie();
        return true;
      }

      try {
        const payload = await getPayloadInstance();

        if (!payload) {
          throw new Error('Could not initialize Payload');
        }

        const existing = await payload.find({
          collection: 'users',
          where: {
            email: { equals: user.email },
          },
          limit: 1,
        });

        const docUser = user as BaseUser;
        const nameParts = docUser.name ? docUser.name.split(' ') : [];
        const firstName = docUser.firstName || nameParts[0] || '';
        const lastName = docUser.lastName || nameParts.slice(1).join(' ') || '';

        if (existing.docs.length === 0) {
          // Create new user — auto-verified, no password needed for social login
          await payload.create({
            collection: 'users',
            data: {
              email: user.email,
              password: `social_${randomUUID()}`,
              role: ROLES.USER as 'user',
              _verified: true,
              authProvider: account.provider as PayloadUser['authProvider'],
              authProviderId: account.providerAccountId,
              imageUrl: user.image || null,
              firstName,
              lastName,
            },
            disableVerificationEmail: true,
          });
          logger.info({ provider: account.provider }, 'New user created');
        } else {
          // Update existing user with latest provider info
          const existingUser = existing.docs[0] as unknown as PayloadUser;
          const updateData: Record<string, unknown> = {};

          // Only link/update provider info without breaking existing verified email accounts
          if (!existingUser._verified || !existingUser.authProvider) {
            updateData.authProvider = account.provider as PayloadUser['authProvider'];
          }
          updateData.authProviderId = account.providerAccountId;

          if (user.image && user.image !== existingUser.imageUrl) {
            updateData.imageUrl = user.image;
          }
          if (!existingUser._verified) {
            updateData._verified = true;
            // Invalidate any pre-registered unverified password to prevent pre-account takeover
            updateData.password = `social_${randomUUID()}`;
          }
          // Only sync name if current names are empty/null to preserve manual edits
          if (!existingUser.firstName && firstName) {
            updateData.firstName = firstName;
          }
          if (!existingUser.lastName && lastName) {
            updateData.lastName = lastName;
          }

          if (Object.keys(updateData).length > 0) {
            await payload.update({
              collection: 'users',
              id: existingUser.id,
              data: updateData,
              overrideAccess: true,
            });
            logger.info({ provider: account.provider }, 'Updated user with latest provider info');
          }
        }

        await clearStaleAdminCookie();
        return true;
      } catch (error) {
        logger.error({ error }, 'NextAuth signIn callback: CRITICAL ERROR');
        return false;
      }
    },

    async jwt({ token, account, user, trigger, session }) {
      if (user) {
        token.provider = account?.provider;
        token.email = user.email;
        token.remember = (user as BaseUser).remember;
        token.iat = Math.floor(Date.now() / 1000);

        // Optimization: If we already have the full user (from Credentials), store it now
        if (typeof user === 'object' && user && 'role' in user) {
          const u = user as BaseUser;
          token.id = u.id?.toString();
          token.role = u.role as string;
          token.firstName = u.firstName || undefined;
          token.lastName = u.lastName || undefined;
          token.imageUrl = u.imageUrl;
          token.bio = u.bio || undefined;
          token.authProvider = u.authProvider || undefined;
          token.createdAt = u.createdAt;
          token.completedAlgorithms = u.completedAlgorithms || [];
          token.mascotEnabled = u.mascotEnabled !== false;
          token.learningStats = u.learningStats;
        }
      }

      // 1. Dynamic expiry enforcement
      if (token.iat && !token.remember) {
        const now = Math.floor(Date.now() / 1000);
        if (now - (token.iat as number) > APP_CONFIG.TOKEN_EXPIRATION_DEFAULT) {
          return null;
        }
      }

      // 2. Sync from DB on session update OR social sign-in (where token.role is missing)
      if (token.email && (trigger === 'update' || (account && !token.role))) {
        try {
          const payload = await getPayloadInstance();
          const result = await payload.find({
            collection: 'users',
            where: { email: { equals: token.email } },
            limit: 1,
            depth: 0,
            overrideAccess: true,
          });

          if (result.docs.length > 0) {
            const dbUser = result.docs[0] as unknown as PayloadUser;
            token.id = dbUser.id?.toString();
            token.role = dbUser.role as string;
            token.firstName = dbUser.firstName || undefined;
            token.lastName = dbUser.lastName || undefined;
            token.imageUrl = dbUser.imageUrl;
            token.bio = dbUser.bio || undefined;
            token.authProvider = dbUser.authProvider || undefined;
            token.createdAt = dbUser.createdAt;
            token.completedAlgorithms = dbUser.completedAlgorithms || [];
            token.mascotEnabled = dbUser.mascotEnabled !== false;
            token.learningStats = dbUser.learningStats;
          }
        } catch (error) {
          logger.error({ error }, 'JWT callback profile sync error');
        }
      }

      // 3. Manual Client-Side Updates (via update() call)
      // These should OVERRIDE the DB sync values to ensure the UI updates instantly
      if (trigger === 'update' && session) {
        if (typeof session.firstName === 'string') token.firstName = session.firstName;
        if (typeof session.lastName === 'string') token.lastName = session.lastName;
        if (typeof session.bio === 'string') token.bio = session.bio;
        if (typeof session.mascotEnabled === 'boolean') token.mascotEnabled = session.mascotEnabled;
        token.updatedAt = Date.now(); // Force update
      }

      return token;
    },

    async session({ session, token }: { session: Session; token: JWT }) {
      if (token && session.user) {
        session.user.id = String(token.id || '');
        session.user.role = String(token.role || '');
        session.user.firstName = String(token.firstName || '');
        session.user.lastName = String(token.lastName || '');
        session.user.imageUrl = token.imageUrl as string | null;
        session.user.bio = String(token.bio || '');
        session.user.authProvider = String(token.authProvider || '');
        session.user.createdAt = String(token.createdAt || '');
        session.user.completedAlgorithms = token.completedAlgorithms;
        session.user.mascotEnabled = token.mascotEnabled !== false;
        session.user.learningStats = token.learningStats as Record<string, unknown> | undefined;
      }
      return session;
    },

    async redirect({ url, baseUrl }) {
      // After social login, redirect to our custom callback ONLY if we're completing sign-in
      // This prevents sign-out or other redirects from being trapped in a loop
      try {
        const parsed = new URL(url, baseUrl);
        if (parsed.origin !== baseUrl) {
          return baseUrl;
        }
        if (parsed.pathname.startsWith('/api/auth/callback')) {
          return `${baseUrl}${API_ROUTES.AUTH.SOCIAL_CALLBACK}`;
        }
        if (url.startsWith('/') && !url.startsWith('//') && !url.includes('\\')) {
          return `${baseUrl}${url}`;
        }
        return url;
      } catch {
        return baseUrl;
      }
    },
  },
});
