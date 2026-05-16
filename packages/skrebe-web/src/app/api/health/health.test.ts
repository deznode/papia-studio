import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { GET } from "./route";

describe("/api/health", () => {
  beforeEach(() => {
    // Verify this route has zero external deps by stripping Upstash env vars
    // before each call. If the handler accidentally reached for Upstash it
    // would throw MissingUpstashConfig.
    vi.unstubAllEnvs();
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns 200 with status:'ok' and a numeric uptime_seconds", async () => {
    const response = GET();
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toMatchObject({ status: "ok" });
    expect(typeof body.uptime_seconds).toBe("number");
    expect(body.uptime_seconds).toBeGreaterThanOrEqual(0);
  });

  it("does not call out to Upstash (works without Upstash env vars set)", async () => {
    // Already stripped in beforeEach. Call must succeed.
    const response = GET();
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.status).toBe("ok");
  });
});
