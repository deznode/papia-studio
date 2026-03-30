export interface RateLimitInfo {
  remaining: number;
  limit: number;
  resetAt: number; // Unix seconds
}

export function extractRateLimitHeaders(
  response: Response
): RateLimitInfo | undefined {
  const remaining = response.headers.get("X-RateLimit-Remaining");
  const limit = response.headers.get("X-RateLimit-Limit");
  const resetAt = response.headers.get("X-RateLimit-Reset");
  if (remaining !== null && limit !== null && resetAt !== null) {
    return {
      remaining: parseInt(remaining, 10),
      limit: parseInt(limit, 10),
      resetAt: parseInt(resetAt, 10),
    };
  }
  return undefined;
}
