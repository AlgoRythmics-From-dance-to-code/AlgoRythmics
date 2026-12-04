import { getPayloadInstance } from '../../../../lib/payload';
import type { User } from '../../../../payload-types';
import { NextResponse } from 'next/server';
import logger from '../../../../lib/logger';
import { getT } from '../../../../lib/i18n-server';

export async function POST(req: Request) {
  const t = await getT();
  try {
    const { token, password } = await req.json();

    const MIN_PASSWORD_LENGTH = 6;
    if (!token || typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
      return NextResponse.json({ error: t('toasts.password_min') }, { status: 400 });
    }

    const payload = await getPayloadInstance();

    // Call Payload's resetPassword operation
    // This will handle the token verification and hashing the new password
    await payload.resetPassword({
      collection: 'users',
      data: {
        token,
        password,
      },
      overrideAccess: true,
      context: { isPasswordReset: true },
    });
    return NextResponse.json({
      title: t('login.reset_password_success_title'),
      message: t('login.reset_password_success_desc'),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : t('toasts.unexpected_error');

    // Check if it's a "Token is invalid" error from Payload
    if (message.includes('Token is invalid') || message.includes('expired')) {
      return NextResponse.json({ error: t('login.errors.reset_token_invalid') }, { status: 400 });
    }

    logger.error({ error: message }, 'Reset password error');
    return NextResponse.json({ error: t('toasts.unexpected_error') }, { status: 500 });
  }
}

export async function GET(req: Request) {
  const t = await getT();
  const { searchParams } = new URL(req.url);
  const token = searchParams.get('token');

  if (!token) {
    return NextResponse.json(
      { error: t('login.errors.reset_token_invalid') },
      {
        status: 400,
        headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate' },
      },
    );
  }

  try {
    const payload = await getPayloadInstance();

    // Look for user with this token
    // Payload stores these in internal fields
    const users = await payload.find({
      collection: 'users',
      where: {
        resetPasswordToken: {
          equals: token,
        },
      },
      limit: 1,
      depth: 0,
      overrideAccess: true,
      showHiddenFields: true,
    });

    if (!users.docs.length) {
      return NextResponse.json({ error: t('login.errors.reset_token_invalid') }, { status: 400 });
    }

    const user = users.docs[0] as User;
    const expiration = user.resetPasswordExpiration
      ? new Date(user.resetPasswordExpiration).getTime()
      : 0;
    const now = Date.now();

    if (!expiration || now > expiration) {
      return NextResponse.json(
        { error: t('login.errors.reset_token_invalid') },
        {
          status: 400,
          headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate' },
        },
      );
    }

    return NextResponse.json(
      { valid: true },
      {
        headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate' },
      },
    );
  } catch (error) {
    logger.error({ error }, 'Validate reset token error');
    return NextResponse.json(
      { error: t('toasts.unexpected_error') },
      {
        status: 500,
        headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate' },
      },
    );
  }
}
