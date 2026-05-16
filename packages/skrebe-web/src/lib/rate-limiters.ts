import { Ratelimit } from "@upstash/ratelimit";
import { getRedis } from "@/lib/upstash";
import {
  BURST_LIMIT,
  QUOTA_PREFIXES,
  RATE_LIMIT_CONFIG,
} from "@/lib/rate-limit-config";

// Lazy construction so `pnpm dev:web` (PAPIA_LOCAL_MODE=1, short-circuits
// before any limiter call) doesn't need Upstash env vars.

// Fail-open after 1s if Upstash is slow/unreachable. The burst + quota tiers
// are abuse defense, not billing — availability beats strict enforcement.
const LIMITER_TIMEOUT_MS = 1000;

export type QuotaTier = "anon" | "auth";

const QUOTA_CONFIG = {
  anon: {
    limit: RATE_LIMIT_CONFIG.anon.limit,
    window: "1 h",
    prefix: QUOTA_PREFIXES.anon,
  },
  auth: {
    limit: RATE_LIMIT_CONFIG.auth.limit,
    window: "1 d",
    prefix: QUOTA_PREFIXES.auth,
  },
} as const;

let burstLimiter: Ratelimit | undefined;
const quotaCache: Partial<Record<QuotaTier, Ratelimit>> = {};

export function getBurstLimiter(): Ratelimit {
  if (burstLimiter) return burstLimiter;
  burstLimiter = new Ratelimit({
    redis: getRedis(),
    limiter: Ratelimit.tokenBucket(
      BURST_LIMIT.refillTokens,
      BURST_LIMIT.interval,
      BURST_LIMIT.capacity
    ),
    prefix: BURST_LIMIT.prefix,
    analytics: false,
    timeout: LIMITER_TIMEOUT_MS,
  });
  return burstLimiter;
}

export function getQuotaLimiter(tier: QuotaTier): Ratelimit {
  const cached = quotaCache[tier];
  if (cached) return cached;
  const cfg = QUOTA_CONFIG[tier];
  const limiter = new Ratelimit({
    redis: getRedis(),
    limiter: Ratelimit.slidingWindow(cfg.limit, cfg.window),
    prefix: cfg.prefix,
    analytics: false,
    timeout: LIMITER_TIMEOUT_MS,
  });
  quotaCache[tier] = limiter;
  return limiter;
}

// Cached Ratelimit instances bind to the Redis client at construction time,
// so swapping `setRedisForTests(fake)` between cases requires resetting the
// cache here too.
export function resetLimitersForTests(): void {
  if (process.env.NODE_ENV !== "test") {
    throw new Error("resetLimitersForTests is only available in NODE_ENV=test");
  }
  burstLimiter = undefined;
  quotaCache.anon = undefined;
  quotaCache.auth = undefined;
}
