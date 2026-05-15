import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { getClientIp } from "@/lib/get-client-ip";
import { getBurstLimiter, getQuotaLimiter } from "@/lib/rate-limiters";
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
  const ip = getClientIp(request);

  // Layer 1: IP-keyed burst protection (always-on, abuse defense).
  const burst = await getBurstLimiter().limit(`ip:${ip}`);
  if (!burst.success) {
    const retryAfterSeconds = Math.max(
      0,
      Math.ceil((burst.reset - Date.now()) / 1000)
    );
    return {
      userId,
      remaining: 0,
      limit: burst.limit,
      resetAt: burst.reset,
      errorResponse: NextResponse.json(
        {
          error: `Too many requests from this IP. Please retry in ${retryAfterSeconds} seconds.`,
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(retryAfterSeconds),
            "X-RateLimit-Limit": String(burst.limit),
            "X-RateLimit-Remaining": "0",
            "X-RateLimit-Reset": String(Math.ceil(burst.reset / 1000)),
          },
        }
      ),
    };
  }

  // Layer 2: tier-specific quota (anon 5/hr by IP, auth 50/day by user ID).
  const tier: "anon" | "auth" = userId ? "auth" : "anon";
  const quotaKey = userId ? `user:${userId}` : `ip:${ip}`;
  const quota = await getQuotaLimiter(tier).limit(quotaKey);

  if (!quota.success) {
    const retryAfterSeconds = Math.max(
      0,
      Math.ceil((quota.reset - Date.now()) / 1000)
    );
    const message = userId
      ? `Daily limit reached (${RATE_LIMIT_CONFIG.auth.limit}/day). Resets in ${formatDuration(retryAfterSeconds)}.`
      : `Demo limit reached (${RATE_LIMIT_CONFIG.anon.limit}/hr). Sign in for higher limits (${RATE_LIMIT_CONFIG.auth.limit}/day).`;

    return {
      userId,
      remaining: 0,
      limit: quota.limit,
      resetAt: quota.reset,
      errorResponse: NextResponse.json(
        { error: message },
        {
          status: 429,
          headers: {
            "Retry-After": String(retryAfterSeconds),
            "X-RateLimit-Limit": String(quota.limit),
            "X-RateLimit-Remaining": "0",
            "X-RateLimit-Reset": String(Math.ceil(quota.reset / 1000)),
          },
        }
      ),
    };
  }

  return {
    userId,
    remaining: quota.remaining,
    limit: quota.limit,
    resetAt: quota.reset,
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
