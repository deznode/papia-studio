export { BYOK_HEADER } from '@/lib/ai-headers';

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
