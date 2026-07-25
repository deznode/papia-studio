// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  __resetLoopbackTokenCache,
  getLoopbackToken,
  getSidecarStatus,
  isDesktopShell,
  onSidecarStatus,
  type PapiaElectronAPI,
} from "./shell";

function setShell(getLoopbackTokenImpl: (() => Promise<string>) | null): void {
  if (getLoopbackTokenImpl) {
    (window as Window).electronAPI = { getLoopbackToken: getLoopbackTokenImpl };
  } else {
    delete (window as Window).electronAPI;
  }
}

function setFullShell(api: Partial<PapiaElectronAPI>): void {
  (window as Window).electronAPI = {
    getLoopbackToken: () => Promise.resolve("tok"),
    ...api,
  };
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

describe("getSidecarStatus", () => {
  it("resolves null outside the shell", async () => {
    setShell(null);
    await expect(getSidecarStatus()).resolves.toBeNull();
  });

  it("resolves null on a Phase-1 shell without the method", async () => {
    setShell(() => Promise.resolve("tok")); // token only, no getSidecarStatus
    await expect(getSidecarStatus()).resolves.toBeNull();
  });

  it("resolves the status inside a Phase-2 shell", async () => {
    setFullShell({ getSidecarStatus: () => Promise.resolve("unmanaged") });
    await expect(getSidecarStatus()).resolves.toBe("unmanaged");
  });
});

describe("onSidecarStatus", () => {
  it("returns a no-op unsubscribe outside the shell", () => {
    setShell(null);
    const off = onSidecarStatus(() => {});
    expect(typeof off).toBe("function");
    expect(() => off()).not.toThrow();
  });

  it("subscribes and forwards pushes inside a Phase-2 shell", () => {
    const unsub = vi.fn();
    const onSidecar = vi.fn(() => unsub);
    setFullShell({ onSidecarStatus: onSidecar });
    const cb = vi.fn();
    const off = onSidecarStatus(cb);
    expect(onSidecar).toHaveBeenCalledWith(cb);
    off();
    expect(unsub).toHaveBeenCalled();
  });
});
