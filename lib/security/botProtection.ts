import 'server-only';
import logger from '../logger';

const MAX_TRACKED_KEYS = 4000;
const rateLimitBuckets = new Map<string, number[]>();

export function getClientIp(req: Request): string {
  const cfIp = req.headers.get('cf-connecting-ip')?.trim();
  if (cfIp) return cfIp;
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  return req.headers.get('x-real-ip')?.trim() || 'unknown';
}

export function isRateLimited(
  bucket: string,
  ip: string,
  maxRequests = 5,
  windowMs = 15 * 60 * 1000,
): boolean {
  const now = Date.now();
  const key = `${bucket}:${ip}`;

  if (rateLimitBuckets.size > MAX_TRACKED_KEYS) {
    for (const [k, timestamps] of rateLimitBuckets.entries()) {
      const fresh = timestamps.filter((ts) => now - ts < windowMs);
      if (fresh.length === 0) {
        rateLimitBuckets.delete(k);
      } else {
        rateLimitBuckets.set(k, fresh);
      }
    }
    if (rateLimitBuckets.size > MAX_TRACKED_KEYS) {
      const firstKey = rateLimitBuckets.keys().next().value;
      if (firstKey) rateLimitBuckets.delete(firstKey);
    }
  }

  const existing = (rateLimitBuckets.get(key) || []).filter((ts) => now - ts < windowMs);
  if (existing.length >= maxRequests) {
    rateLimitBuckets.set(key, existing);
    return true;
  }

  existing.push(now);
  rateLimitBuckets.set(key, existing);
  return false;
}

export interface BotCheckResult {
  ok: boolean;
  reason?: 'rate_limited' | 'honeypot' | 'too_fast' | 'turnstile_failed';
  status?: number;
  silentSuccess?: boolean;
}

export async function verifyBotProtection(
  req: Request,
  body: Record<string, unknown>,
  options: {
    bucket: string;
    maxRequests?: number;
    windowMs?: number;
    minFillMs?: number;
  },
): Promise<BotCheckResult> {
  const ip = getClientIp(req);

  // 1. Rate limit per IP
  if (
    isRateLimited(options.bucket, ip, options.maxRequests ?? 5, options.windowMs ?? 15 * 60 * 1000)
  ) {
    logger.warn({ bucket: options.bucket, ip }, 'Bot protection: rate limited');
    return { ok: false, reason: 'rate_limited', status: 429 };
  }

  // 2. Honeypot field — humans never fill this hidden input, bots do
  if (typeof body.website === 'string' && body.website.trim().length > 0) {
    logger.warn({ bucket: options.bucket, ip }, 'Bot protection: honeypot triggered');
    return { ok: false, reason: 'honeypot', status: 200, silentSuccess: true };
  }

  // 3. Minimum human form fill time (reject instant script submissions)
  const minFillMs = options.minFillMs ?? 1500;
  if (minFillMs > 0) {
    const startedAt = typeof body.formStartedAt === 'number' ? body.formStartedAt : 0;
    const elapsed = Date.now() - startedAt;
    if (!startedAt || elapsed < minFillMs || elapsed > 24 * 60 * 60 * 1000) {
      logger.warn(
        { bucket: options.bucket, ip, elapsed },
        'Bot protection: suspicious form timing',
      );
      return { ok: false, reason: 'too_fast', status: 400 };
    }
  }

  // 4. Cloudflare Turnstile verification (active automatically when TURNSTILE_SECRET_KEY is set)
  const turnstileSecret = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (turnstileSecret) {
    const token = typeof body.turnstileToken === 'string' ? body.turnstileToken.trim() : '';
    if (!token) {
      logger.warn({ bucket: options.bucket, ip }, 'Bot protection: missing Turnstile token');
      return { ok: false, reason: 'turnstile_failed', status: 400 };
    }

    try {
      const formData = new URLSearchParams();
      formData.append('secret', turnstileSecret);
      formData.append('response', token);
      if (ip && ip !== 'unknown') {
        formData.append('remoteip', ip);
      }

      const verifyRes = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: formData.toString(),
        signal: AbortSignal.timeout(5000),
      });

      const verifyData = (await verifyRes.json()) as {
        success?: boolean;
        'error-codes'?: string[];
      };
      if (!verifyData.success) {
        logger.warn(
          { bucket: options.bucket, ip, errors: verifyData['error-codes'] },
          'Bot protection: Turnstile verification rejected',
        );
        return { ok: false, reason: 'turnstile_failed', status: 400 };
      }
    } catch (error) {
      logger.error(
        { bucket: options.bucket, error: error instanceof Error ? error.message : String(error) },
        'Bot protection: Turnstile verification request failed',
      );
      return { ok: false, reason: 'turnstile_failed', status: 503 };
    }
  }

  return { ok: true };
}
