import { NextResponse } from "next/server";
import { getRedis } from "@/lib/upstash";

// NOT wired to fly.toml [[http_service.checks]] — see
// docs/30-research/fly-redis-rate-limit-2026.md for why. This route is for
// off-band ops visibility (manual curl + future external monitoring); a
// transient Upstash blip here MUST NOT remove the machine from rotation.

const UPSTASH_PING_TIMEOUT_MS = 2_000;
const REACHABILITY_CACHE_TTL_MS = 10_000;

interface ReachabilityCache {
  value: boolean;
  expiresAt: number;
}

let reachabilityCache: ReachabilityCache | undefined;

export function resetDeepHealthCacheForTests(): void {
  if (process.env.NODE_ENV !== "test") {
    throw new Error(
      "resetDeepHealthCacheForTests is only available in NODE_ENV=test"
    );
  }
  reachabilityCache = undefined;
}

async function checkUpstashReachable(): Promise<boolean> {
  const now = Date.now();
  if (reachabilityCache && reachabilityCache.expiresAt > now) {
    return reachabilityCache.value;
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error("timeout")),
      UPSTASH_PING_TIMEOUT_MS
    );
  });
  const value = await Promise.race([getRedis().ping(), timeoutPromise])
    .then(() => true)
    .catch(() => false)
    .finally(() => clearTimeout(timer));
  reachabilityCache = { value, expiresAt: now + REACHABILITY_CACHE_TTL_MS };
  return value;
}

export async function GET() {
  const clerk_env = Boolean(process.env.CLERK_SECRET_KEY);
  const gemini_env = Boolean(process.env.GOOGLE_GENERATIVE_AI_API_KEY);
  const upstash_env = Boolean(
    process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
  );

  // Short-circuit before trying to ping — `getRedis()` would throw
  // MissingUpstashConfig if env is incomplete.
  const upstash_reachable = upstash_env ? await checkUpstashReachable() : false;

  const all_ok = clerk_env && gemini_env && upstash_env && upstash_reachable;

  return NextResponse.json(
    {
      status: all_ok ? "ok" : "degraded",
      checks: {
        clerk_env,
        gemini_env,
        upstash_env,
        upstash_reachable,
        uptime_seconds: Math.floor(process.uptime()),
      },
      version: process.env.FLY_IMAGE_REF ?? "dev",
      timestamp: new Date().toISOString(),
    },
    { status: all_ok ? 200 : 503 }
  );
}
