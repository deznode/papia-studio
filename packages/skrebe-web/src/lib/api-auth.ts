import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { rateLimit, getClientIp } from "@/lib/rate-limit";
import { RATE_LIMIT_CONFIG } from "@/lib/rate-limit-config";
import { isLocalMode } from "@/lib/local-mode";

interface AuthResult {
  userId: string | null;
  remaining: number;
  limit: number;
  resetAt: number;
  errorResponse?: NextResponse;
}

export async function checkAuthAndRateLimit(
  request: NextRequest
): Promise<AuthResult | null> {
  // ADR-0012 Principle 2: no auth or rate-limit on a developer's machine
  if (isLocalMode()) return null;

  const { userId } = await auth();

  const tier = userId ? RATE_LIMIT_CONFIG.auth : RATE_LIMIT_CONFIG.anon;
  const key = userId ? `user:${userId}` : `ip:${getClientIp(request)}`;

  const result = rateLimit(key, tier.limit, tier.windowMs);

  if (!result.allowed) {
    const message = userId
      ? `Daily limit reached (${tier.limit}/day). Resets in ${formatDuration(result.retryAfterSeconds)}.`
      : `Demo limit reached (${tier.limit}/hr). Sign in for higher limits (${RATE_LIMIT_CONFIG.auth.limit}/day).`;

    const errorResponse = NextResponse.json(
      { error: message },
      {
        status: 429,
        headers: {
          "Retry-After": String(result.retryAfterSeconds),
          "X-RateLimit-Limit": String(result.limit),
          "X-RateLimit-Remaining": "0",
          "X-RateLimit-Reset": String(Math.ceil(result.resetAt / 1000)),
        },
      }
    );

    return {
      userId,
      remaining: 0,
      limit: result.limit,
      resetAt: result.resetAt,
      errorResponse,
    };
  }

  return {
    userId,
    remaining: result.remaining,
    limit: result.limit,
    resetAt: result.resetAt,
  };
}

export function withRateLimitHeaders(
  response: NextResponse,
  remaining: number,
  limit: number,
  resetAt: number
): NextResponse {
  response.headers.set("X-RateLimit-Remaining", String(remaining));
  response.headers.set("X-RateLimit-Limit", String(limit));
  response.headers.set("X-RateLimit-Reset", String(Math.ceil(resetAt / 1000)));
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
