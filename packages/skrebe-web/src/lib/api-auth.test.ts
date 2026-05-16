import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest, NextResponse } from "next/server";

vi.mock("@clerk/nextjs/server", () => ({
  auth: vi.fn(),
}));

vi.mock("@/lib/get-client-ip", () => ({
  getClientIp: vi.fn(),
}));

const burstLimit = vi.fn();
const quotaAnonLimit = vi.fn();
const quotaAuthLimit = vi.fn();

vi.mock("@/lib/rate-limiters", () => ({
  getBurstLimiter: () => ({ limit: burstLimit }),
  getQuotaLimiter: (tier: "anon" | "auth") => ({
    limit: tier === "auth" ? quotaAuthLimit : quotaAnonLimit,
  }),
}));

import { checkAuthAndRateLimit, withRateLimitHeaders } from "./api-auth";
import { auth } from "@clerk/nextjs/server";
import { getClientIp } from "@/lib/get-client-ip";

function makeRequest(): NextRequest {
  return new NextRequest("http://localhost:3001/api/translate", {
    method: "POST",
  });
}

/** Default burst-layer "allowed" response — used when a test only cares about the quota layer. */
function burstAllowed() {
  return {
    success: true,
    limit: 60,
    remaining: 59,
    reset: Date.now() + 3_600_000,
    pending: Promise.resolve(),
  };
}

describe("checkAuthAndRateLimit", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getClientIp).mockReturnValue("203.0.113.1");
    vi.unstubAllEnvs();
    // Ensure tests don't pick up local mode from the host environment
    vi.stubEnv("PAPIA_LOCAL_MODE", "");
    burstLimit.mockResolvedValue(burstAllowed());
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("rate-limits authenticated users at 50/day by user:{id} key", async () => {
    vi.mocked(auth).mockResolvedValue({ userId: "user-123" } as never);
    quotaAuthLimit.mockResolvedValue({
      success: true,
      limit: 50,
      remaining: 49,
      reset: Date.now() + 86_400_000,
      pending: Promise.resolve(),
    });

    const result = await checkAuthAndRateLimit(makeRequest());

    expect(quotaAuthLimit).toHaveBeenCalledWith("user:user-123");
    expect(quotaAnonLimit).not.toHaveBeenCalled();
    expect(result).not.toBeNull();
    expect(result!.userId).toBe("user-123");
    expect(result!.remaining).toBe(49);
    expect(result!.limit).toBe(50);
    expect(result!.resetAt).toBeGreaterThan(Date.now());
    expect(result!.errorResponse).toBeUndefined();
  });

  it("rate-limits anonymous users at 5/hr by ip:{ip} key", async () => {
    vi.mocked(auth).mockResolvedValue({ userId: null } as never);
    quotaAnonLimit.mockResolvedValue({
      success: true,
      limit: 5,
      remaining: 4,
      reset: Date.now() + 3_600_000,
      pending: Promise.resolve(),
    });

    const result = await checkAuthAndRateLimit(makeRequest());

    expect(burstLimit).toHaveBeenCalledWith("ip:203.0.113.1");
    expect(quotaAnonLimit).toHaveBeenCalledWith("ip:203.0.113.1");
    expect(quotaAuthLimit).not.toHaveBeenCalled();
    expect(result).not.toBeNull();
    expect(result!.userId).toBeNull();
    expect(result!.remaining).toBe(4);
    expect(result!.limit).toBe(5);
    expect(result!.resetAt).toBeGreaterThan(Date.now());
    expect(result!.errorResponse).toBeUndefined();
  });

  it('returns 429 with "Daily limit reached" for authenticated users', async () => {
    vi.mocked(auth).mockResolvedValue({ userId: "user-456" } as never);
    quotaAuthLimit.mockResolvedValue({
      success: false,
      limit: 50,
      remaining: 0,
      reset: Date.now() + 43_200_000,
      pending: Promise.resolve(),
    });

    const result = await checkAuthAndRateLimit(makeRequest());

    expect(result).not.toBeNull();
    expect(result!.errorResponse).toBeDefined();
    expect(result!.errorResponse!.status).toBe(429);
    const body = await result!.errorResponse!.json();
    expect(body.error).toMatch(/Daily limit reached/);
  });

  it('returns 429 with "Demo limit reached" and sign-in prompt for anonymous users', async () => {
    vi.mocked(auth).mockResolvedValue({ userId: null } as never);
    quotaAnonLimit.mockResolvedValue({
      success: false,
      limit: 5,
      remaining: 0,
      reset: Date.now() + 1_800_000,
      pending: Promise.resolve(),
    });

    const result = await checkAuthAndRateLimit(makeRequest());

    expect(result).not.toBeNull();
    expect(result!.errorResponse).toBeDefined();
    expect(result!.errorResponse!.status).toBe(429);
    const body = await result!.errorResponse!.json();
    expect(body.error).toMatch(/Demo limit reached/);
    expect(body.error).toMatch(/Sign in/);
  });

  it('returns 429 with "Too many requests from this IP" when burst layer blocks', async () => {
    vi.mocked(auth).mockResolvedValue({ userId: null } as never);
    burstLimit.mockResolvedValue({
      success: false,
      limit: 60,
      remaining: 0,
      reset: Date.now() + 1_800_000,
      pending: Promise.resolve(),
    });

    const result = await checkAuthAndRateLimit(makeRequest());

    expect(result).not.toBeNull();
    expect(result!.errorResponse).toBeDefined();
    expect(result!.errorResponse!.status).toBe(429);
    const body = await result!.errorResponse!.json();
    expect(body.error).toMatch(/Too many requests from this IP/);
    // Burst block must short-circuit BEFORE the quota layer is consulted.
    expect(quotaAnonLimit).not.toHaveBeenCalled();
    expect(quotaAuthLimit).not.toHaveBeenCalled();
  });

  it("returns null in local mode (PAPIA_LOCAL_MODE=1, no production env)", async () => {
    vi.stubEnv("PAPIA_LOCAL_MODE", "1");
    vi.stubEnv("FLY_APP_NAME", "");
    vi.stubEnv("VERCEL", "");

    const result = await checkAuthAndRateLimit(makeRequest());

    expect(result).toBeNull();
    expect(auth).not.toHaveBeenCalled();
    expect(burstLimit).not.toHaveBeenCalled();
    expect(quotaAnonLimit).not.toHaveBeenCalled();
    expect(quotaAuthLimit).not.toHaveBeenCalled();
  });

  it("does not honor PAPIA_LOCAL_MODE when FLY_APP_NAME is set (defense-in-depth)", async () => {
    vi.stubEnv("PAPIA_LOCAL_MODE", "1");
    vi.stubEnv("FLY_APP_NAME", "papia-studio");

    vi.mocked(auth).mockResolvedValue({ userId: null } as never);
    quotaAnonLimit.mockResolvedValue({
      success: true,
      limit: 5,
      remaining: 4,
      reset: Date.now() + 3_600_000,
      pending: Promise.resolve(),
    });

    const result = await checkAuthAndRateLimit(makeRequest());

    expect(result).not.toBeNull();
    expect(auth).toHaveBeenCalled();
    expect(burstLimit).toHaveBeenCalled();
    expect(quotaAnonLimit).toHaveBeenCalled();
  });

  it("sets rate-limit headers on 429 response", async () => {
    vi.mocked(auth).mockResolvedValue({ userId: null } as never);
    const resetAt = Date.now() + 3_600_000;
    quotaAnonLimit.mockResolvedValue({
      success: false,
      limit: 5,
      remaining: 0,
      reset: resetAt,
      pending: Promise.resolve(),
    });

    const result = await checkAuthAndRateLimit(makeRequest());

    expect(result).not.toBeNull();
    const headers = result!.errorResponse!.headers;
    expect(headers.get("Retry-After")).toBeTruthy();
    expect(Number(headers.get("Retry-After"))).toBeGreaterThan(0);
    expect(headers.get("X-RateLimit-Limit")).toBe("5");
    expect(headers.get("X-RateLimit-Remaining")).toBe("0");
    expect(headers.get("X-RateLimit-Reset")).toBe(
      String(Math.ceil(resetAt / 1000))
    );
  });
});

describe("withRateLimitHeaders", () => {
  it("sets X-RateLimit-Remaining, X-RateLimit-Limit, and X-RateLimit-Reset on the response", () => {
    const response = NextResponse.json({ ok: true });
    const resetAt = 1700000000000; // ms
    const result = withRateLimitHeaders(response, 42, 50, resetAt);

    expect(result.headers.get("X-RateLimit-Remaining")).toBe("42");
    expect(result.headers.get("X-RateLimit-Limit")).toBe("50");
    expect(result.headers.get("X-RateLimit-Reset")).toBe(
      String(Math.ceil(resetAt / 1000))
    );
  });

  it("returns the same response object", () => {
    const response = NextResponse.json({ ok: true });
    const result = withRateLimitHeaders(response, 0, 5, Date.now() + 3_600_000);
    expect(result).toBe(response);
  });
});
