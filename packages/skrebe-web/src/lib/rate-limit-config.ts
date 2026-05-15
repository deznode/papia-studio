export { BYOK_HEADER } from "@/lib/ai-headers";

/**
 * Rate limit tiers — business logic, not secrets.
 * Changes should go through code review.
 */
export const RATE_LIMIT_CONFIG = {
  /** Demo users identified by IP — generous enough to try the app */
  anon: { limit: 5, windowMs: 60 * 60 * 1000 }, // 5 req/hr
  /** Signed-in users identified by Clerk user ID */
  auth: { limit: 50, windowMs: 24 * 60 * 60 * 1000 }, // 50 req/day
} as const;

/**
 * Burst (token-bucket) layer — IP-keyed abuse protection, always-on.
 * Generous capacity so legit users hit the per-tier quota layer first;
 * only sustained per-IP hammering trips this.
 */
export const BURST_LIMIT = {
  refillTokens: 60,
  interval: "1 h",
  capacity: 60,
  prefix: "rl:burst",
} as const;

/**
 * Redis key prefix per quota tier. Bound to the limiter instance at
 * construction time — changing a value here orphans existing keys in Redis.
 */
export const QUOTA_PREFIXES = {
  anon: "rl:anon",
  auth: "rl:auth",
} as const;
