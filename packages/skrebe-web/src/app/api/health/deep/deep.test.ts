import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

const pingMock = vi.fn();

vi.mock("@/lib/upstash", () => ({
  getRedis: () => ({ ping: pingMock }),
}));

import { GET, resetDeepHealthCacheForTests } from "./route";

const REQUIRED_ENVS = {
  CLERK_SECRET_KEY: "sk_test_clerk",
  GOOGLE_GENERATIVE_AI_API_KEY: "AIzaSyTestGemini",
  UPSTASH_REDIS_REST_URL: "https://example.upstash.io",
  UPSTASH_REDIS_REST_TOKEN: "tok-test",
};

function stubEnvs(overrides: Partial<typeof REQUIRED_ENVS> = {}) {
  for (const key of Object.keys(REQUIRED_ENVS) as Array<
    keyof typeof REQUIRED_ENVS
  >) {
    const value =
      key in overrides ? (overrides[key] as string) : REQUIRED_ENVS[key];
    vi.stubEnv(key, value);
  }
}

describe("/api/health/deep", () => {
  beforeEach(() => {
    pingMock.mockReset();
    pingMock.mockResolvedValue("PONG");
    resetDeepHealthCacheForTests();
    vi.unstubAllEnvs();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns 200 with full check breakdown when all env set and Upstash reachable", async () => {
    stubEnvs();

    const response = await GET();

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.status).toBe("ok");
    expect(body.checks).toMatchObject({
      clerk_env: true,
      gemini_env: true,
      upstash_env: true,
      upstash_reachable: true,
    });
    expect(typeof body.checks.uptime_seconds).toBe("number");
    expect(body.version).toBe("dev");
    expect(typeof body.timestamp).toBe("string");
  });

  it("returns 503 when CLERK_SECRET_KEY is missing", async () => {
    stubEnvs({ CLERK_SECRET_KEY: "" });

    const response = await GET();

    expect(response.status).toBe(503);
    const body = await response.json();
    expect(body.status).toBe("degraded");
    expect(body.checks.clerk_env).toBe(false);
    expect(body.checks.gemini_env).toBe(true);
  });

  it("returns 503 when GOOGLE_GENERATIVE_AI_API_KEY is missing", async () => {
    stubEnvs({ GOOGLE_GENERATIVE_AI_API_KEY: "" });

    const response = await GET();

    expect(response.status).toBe(503);
    const body = await response.json();
    expect(body.checks.gemini_env).toBe(false);
  });

  it("returns 503 when UPSTASH_REDIS_REST_URL is missing", async () => {
    stubEnvs({ UPSTASH_REDIS_REST_URL: "" });

    const response = await GET();

    expect(response.status).toBe(503);
    const body = await response.json();
    expect(body.checks.upstash_env).toBe(false);
    // Reachability should be false (we short-circuit before pinging)
    expect(body.checks.upstash_reachable).toBe(false);
    expect(pingMock).not.toHaveBeenCalled();
  });

  it("returns 503 when UPSTASH_REDIS_REST_TOKEN is missing", async () => {
    stubEnvs({ UPSTASH_REDIS_REST_TOKEN: "" });

    const response = await GET();

    expect(response.status).toBe(503);
    const body = await response.json();
    expect(body.checks.upstash_env).toBe(false);
    expect(pingMock).not.toHaveBeenCalled();
  });

  it("returns 503 when Upstash PING throws", async () => {
    stubEnvs();
    pingMock.mockRejectedValue(new Error("upstream down"));

    const response = await GET();

    expect(response.status).toBe(503);
    const body = await response.json();
    expect(body.checks.upstash_env).toBe(true);
    expect(body.checks.upstash_reachable).toBe(false);
  });

  it("returns 503 when Upstash PING times out (>2s)", async () => {
    stubEnvs();
    // Hang forever — the 2s timeout in the handler must fire.
    pingMock.mockImplementation(() => new Promise(() => {}));
    vi.useFakeTimers();

    const promise = GET();
    await vi.advanceTimersByTimeAsync(2_500);
    const response = await promise;

    expect(response.status).toBe(503);
    const body = await response.json();
    expect(body.checks.upstash_reachable).toBe(false);
    vi.useRealTimers();
  });

  it("caches reachability for 10s — second call within window does not ping again", async () => {
    stubEnvs();

    const r1 = await GET();
    expect(r1.status).toBe(200);
    expect(pingMock).toHaveBeenCalledTimes(1);

    const r2 = await GET();
    expect(r2.status).toBe(200);
    expect(pingMock).toHaveBeenCalledTimes(1); // still 1 — served from cache
  });

  it("expires reachability cache after 10s", async () => {
    stubEnvs();
    vi.useFakeTimers();
    vi.setSystemTime(0);

    await GET();
    expect(pingMock).toHaveBeenCalledTimes(1);

    // Advance 11s — past the 10s TTL
    vi.setSystemTime(11_000);
    await GET();
    expect(pingMock).toHaveBeenCalledTimes(2);

    vi.useRealTimers();
  });

  it("reports version from FLY_IMAGE_REF when set", async () => {
    stubEnvs();
    vi.stubEnv("FLY_IMAGE_REF", "registry.fly.io/skrebe:deployment-01ABC");

    const response = await GET();
    const body = await response.json();
    expect(body.version).toBe("registry.fly.io/skrebe:deployment-01ABC");
  });
});
