// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  __resetLoopbackTokenCache,
  getLoopbackToken,
  isDesktopShell,
} from "./shell";

function setShell(getLoopbackTokenImpl: (() => Promise<string>) | null): void {
  if (getLoopbackTokenImpl) {
    (window as Window).electronAPI = { getLoopbackToken: getLoopbackTokenImpl };
  } else {
    delete (window as Window).electronAPI;
  }
}

afterEach(() => {
  setShell(null);
  __resetLoopbackTokenCache();
});

describe("isDesktopShell", () => {
  it("is false in a normal browser tab (no electronAPI)", () => {
    setShell(null);
    expect(isDesktopShell()).toBe(false);
  });

  it("is true when electronAPI.getLoopbackToken is a function", () => {
    setShell(() => Promise.resolve("tok"));
    expect(isDesktopShell()).toBe(true);
  });

  it("is false when electronAPI exists but getLoopbackToken is not a function", () => {
    (window as unknown as { electronAPI: unknown }).electronAPI = {};
    expect(isDesktopShell()).toBe(false);
  });
});

describe("getLoopbackToken", () => {
  it("resolves null outside the shell", async () => {
    setShell(null);
    await expect(getLoopbackToken()).resolves.toBeNull();
  });

  it("resolves the token inside the shell", async () => {
    setShell(() => Promise.resolve("abc123"));
    await expect(getLoopbackToken()).resolves.toBe("abc123");
  });

  it("memoizes the token (single IPC invoke across calls)", async () => {
    const spy = vi.fn(() => Promise.resolve("once"));
    setShell(spy);
    const [a, b, c] = await Promise.all([
      getLoopbackToken(),
      getLoopbackToken(),
      getLoopbackToken(),
    ]);
    expect([a, b, c]).toEqual(["once", "once", "once"]);
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it("does not wedge the cache on a failed invoke (allows retry)", async () => {
    const spy = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error("ipc down"))
      .mockResolvedValueOnce("recovered");
    setShell(spy);
    await expect(getLoopbackToken()).resolves.toBeNull();
    await expect(getLoopbackToken()).resolves.toBe("recovered");
    expect(spy).toHaveBeenCalledTimes(2);
  });
});
