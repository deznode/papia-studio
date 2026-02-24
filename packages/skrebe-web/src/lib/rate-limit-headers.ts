export interface RateLimitInfo {
  remaining: number;
  limit: number;
}

export function extractRateLimitHeaders(response: Response): RateLimitInfo | undefined {
  const remaining = response.headers.get('X-RateLimit-Remaining');
  const limit = response.headers.get('X-RateLimit-Limit');
  if (remaining !== null && limit !== null) {
    return { remaining: parseInt(remaining, 10), limit: parseInt(limit, 10) };
  }
  return undefined;
}
