import { Redis } from "@upstash/redis";

// `@upstash/ratelimit` only consumes these three methods on its `redis` arg
// (see `RegionRatelimitConfig` in the package types). Narrowing the type
// surface here lets test fakes implement just three methods rather than
// casting through `as unknown as Redis`.
export type RedisClient = Pick<Redis, "evalsha" | "get" | "set">;

export class MissingUpstashConfig extends Error {
  constructor() {
    super(
      "Missing UPSTASH_REDIS_REST_URL and/or UPSTASH_REDIS_REST_TOKEN environment variables. " +
        "Provision via `fly redis create --region iad`, or copy from `.env.example` for local dev."
    );
    this.name = "MissingUpstashConfig";
  }
}

let client: Redis | undefined;

export function getRedis(): Redis {
  if (client) return client;
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) throw new MissingUpstashConfig();
  client = new Redis({ url, token });
  return client;
}

export function setRedisForTests(fake: RedisClient | undefined): void {
  if (process.env.NODE_ENV !== "test") {
    throw new Error("setRedisForTests is only available in NODE_ENV=test");
  }
  // Test fakes only need to satisfy `RedisClient`; cast to the full type
  // for the singleton storage so production callers still see real `Redis`.
  client = fake as Redis | undefined;
}
