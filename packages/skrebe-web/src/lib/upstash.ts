import { Redis } from "@upstash/redis";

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

export function setRedisForTests(fake: Redis | undefined): void {
  if (process.env.NODE_ENV !== "test") {
    throw new Error("setRedisForTests is only available in NODE_ENV=test");
  }
  client = fake;
}
