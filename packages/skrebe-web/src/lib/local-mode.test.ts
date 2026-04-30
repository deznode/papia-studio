import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { isLocalMode } from "./local-mode";

describe("isLocalMode", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns true when PAPIA_LOCAL_MODE=1 and no production env vars are set", () => {
    vi.stubEnv("PAPIA_LOCAL_MODE", "1");
    vi.stubEnv("FLY_APP_NAME", "");
    vi.stubEnv("VERCEL", "");

    expect(isLocalMode()).toBe(true);
  });

  it("returns false when PAPIA_LOCAL_MODE is unset", () => {
    vi.stubEnv("PAPIA_LOCAL_MODE", "");

    expect(isLocalMode()).toBe(false);
  });

  it("returns false when PAPIA_LOCAL_MODE is set to anything other than '1'", () => {
    vi.stubEnv("PAPIA_LOCAL_MODE", "true");
    expect(isLocalMode()).toBe(false);

    vi.stubEnv("PAPIA_LOCAL_MODE", "yes");
    expect(isLocalMode()).toBe(false);

    vi.stubEnv("PAPIA_LOCAL_MODE", "0");
    expect(isLocalMode()).toBe(false);
  });

  it("returns false when FLY_APP_NAME is set, even with PAPIA_LOCAL_MODE=1", () => {
    vi.stubEnv("PAPIA_LOCAL_MODE", "1");
    vi.stubEnv("FLY_APP_NAME", "papia-studio");

    expect(isLocalMode()).toBe(false);
  });

  it("returns false when VERCEL is set, even with PAPIA_LOCAL_MODE=1", () => {
    vi.stubEnv("PAPIA_LOCAL_MODE", "1");
    vi.stubEnv("VERCEL", "1");

    expect(isLocalMode()).toBe(false);
  });

  it("returns false when NODE_ENV=production, even with PAPIA_LOCAL_MODE=1 and no platform vars", () => {
    vi.stubEnv("PAPIA_LOCAL_MODE", "1");
    vi.stubEnv("FLY_APP_NAME", "");
    vi.stubEnv("VERCEL", "");
    vi.stubEnv("NODE_ENV", "production");

    expect(isLocalMode()).toBe(false);
  });
});
