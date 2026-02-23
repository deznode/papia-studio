import { NextResponse, type NextRequest } from 'next/server';
import type { User } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';
import { rateLimit, getClientIp } from '@/lib/rate-limit';

const ANON_LIMIT = 5;
const ANON_WINDOW_MS = 60 * 60 * 1000; // 1 hour

const AUTH_LIMIT = 50;
const AUTH_WINDOW_MS = 24 * 60 * 60 * 1000; // 24 hours

interface AuthResult {
  user: User | null;
  remaining: number;
  limit: number;
  errorResponse?: NextResponse;
}

export async function checkAuthAndRateLimit(
  request: NextRequest,
): Promise<AuthResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let key: string;
  let limit: number;
  let windowMs: number;

  if (user) {
    key = `user:${user.id}`;
    limit = AUTH_LIMIT;
    windowMs = AUTH_WINDOW_MS;
  } else {
    key = `ip:${getClientIp(request)}`;
    limit = ANON_LIMIT;
    windowMs = ANON_WINDOW_MS;
  }

  const result = rateLimit(key, limit, windowMs);

  if (!result.allowed) {
    const message = user
      ? `Daily limit reached (${limit}/day). Resets in ${formatDuration(result.retryAfterSeconds)}.`
      : `Demo limit reached (${limit}/hr). Sign in for higher limits (${AUTH_LIMIT}/day).`;

    const errorResponse = NextResponse.json(
      { error: message },
      {
        status: 429,
        headers: {
          'Retry-After': String(result.retryAfterSeconds),
          'X-RateLimit-Limit': String(result.limit),
          'X-RateLimit-Remaining': '0',
          'X-RateLimit-Reset': String(Math.ceil(result.resetAt / 1000)),
        },
      },
    );

    return { user, remaining: 0, limit: result.limit, errorResponse };
  }

  return { user, remaining: result.remaining, limit: result.limit };
}

export function withRateLimitHeaders(
  response: NextResponse,
  remaining: number,
  limit: number,
): NextResponse {
  response.headers.set('X-RateLimit-Remaining', String(remaining));
  response.headers.set('X-RateLimit-Limit', String(limit));
  return response;
}

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return remainingMinutes > 0 ? `${hours}h ${remainingMinutes}m` : `${hours}h`;
}
