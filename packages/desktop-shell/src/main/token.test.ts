/**
 * Tests for token.ts (ADR-0027 / FR-002, FR-004, FR-007).
 *
 * The per-launch token is generated once and cached. That memoization is the
 * source of the "spawn and restart inject the SAME token" guarantee (FR-004 /
 * FR-007): the supervisor re-invokes spawn, which re-reads getLoopbackToken(),
 * which must return the identical value for the shell-process lifetime.
 */
import { describe, expect, it, vi } from "vitest";

vi.mock("electron", () => ({
  ipcMain: { handle: vi.fn(), removeHandler: vi.fn() },
}));

import { generateLoopbackToken, getLoopbackToken } from "./token";

describe("generateLoopbackToken", () => {
  it("produces a 43-char base64url string (256-bit)", () => {
    expect(generateLoopbackToken()).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it("is unique per call (CSPRNG)", () => {
    expect(generateLoopbackToken()).not.toBe(generateLoopbackToken());
  });
});

describe("getLoopbackToken", () => {
  it("returns the same cached token across calls (stable for restart re-injection)", () => {
    const first = getLoopbackToken();
    const second = getLoopbackToken();
    const third = getLoopbackToken();
    expect(first).toBe(second);
    expect(second).toBe(third);
    expect(first).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });
});
