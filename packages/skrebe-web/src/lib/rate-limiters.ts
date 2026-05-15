import { Ratelimit } from "@upstash/ratelimit";
import { getRedis } from "@/lib/upstash";
import { BURST_LIMIT, RATE_LIMIT_CONFIG } from "@/lib/rate-limit-config";

// Lazy: importing this module must NOT trigger Upstash construction.
// `getRedis()` is only called on the first `get*Limiter()` invocation,
// so `pnpm dev:web` (which sets PAPIA_LOCAL_MODE=1 and short-circuits
// before any limiter call) keeps working without Upstash env vars.

let burstLimiter: Ratelimit | undefined;
let quotaAnonLimiter: Ratelimit | undefined;
let quotaAuthLimiter: Ratelimit | undefined;

export function getBurstLimiter(): Ratelimit {
  if (burstLimiter) return burstLimiter;
  burstLimiter = new Ratelimit({
    redis: getRedis(),
    limiter: Ratelimit.tokenBucket(
      BURST_LIMIT.refillTokens,
      BURST_LIMIT.interval,
      BURST_LIMIT.capacity
    ),
    prefix: "rl:burst",
    analytics: false,
  });
  return burstLimiter;
}

export type QuotaTier = "anon" | "auth";

export function getQuotaLimiter(tier: QuotaTier): Ratelimit {
  if (tier === "anon") {
    if (quotaAnonLimiter) return quotaAnonLimiter;
    quotaAnonLimiter = new Ratelimit({
      redis: getRedis(),
      limiter: Ratelimit.slidingWindow(RATE_LIMIT_CONFIG.anon.limit, "1 h"),
      prefix: "rl:anon",
      analytics: false,
    });
    return quotaAnonLimiter;
  }
  if (quotaAuthLimiter) return quotaAuthLimiter;
  quotaAuthLimiter = new Ratelimit({
    redis: getRedis(),
    limiter: Ratelimit.slidingWindow(RATE_LIMIT_CONFIG.auth.limit, "1 d"),
    prefix: "rl:auth",
    analytics: false,
  });
  return quotaAuthLimiter;
}

// Cached Ratelimit instances bind to the Redis client at construction time,
// so swapping `setRedisForTests(fake)` between cases requires resetting the
// cache here too.
export function resetLimitersForTests(): void {
  if (process.env.NODE_ENV !== "test") {
    throw new Error("resetLimitersForTests is only available in NODE_ENV=test");
  }
  burstLimiter = undefined;
  quotaAnonLimiter = undefined;
  quotaAuthLimiter = undefined;
}
