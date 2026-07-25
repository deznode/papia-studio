import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type ShutdownDeps, shutdownSidecar } from "./shutdown";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function makeDeps(over: Partial<ShutdownDeps> = {}): ShutdownDeps {
  return {
    getOwnedPid: () => 4242,
    isAdopted: () => false,
    kill: vi.fn(),
    isAlive: () => true,
    setStatus: vi.fn(),
    clearOwnedPid: vi.fn(),
    graceMs: 3000,
    ...over,
  };
}

describe("owned sidecar", () => {
  it("escalates SIGTERM → SIGKILL after the grace window", () => {
    const kill = vi.fn();
    shutdownSidecar(makeDeps({ kill, isAlive: () => true }));
    expect(kill).toHaveBeenCalledWith(4242, "SIGTERM");
    expect(kill).not.toHaveBeenCalledWith(4242, "SIGKILL");
    vi.advanceTimersByTime(3000);
    expect(kill).toHaveBeenCalledWith(4242, "SIGKILL");
  });

  it("skips SIGKILL if the process exited within grace", () => {
    const kill = vi.fn();
    shutdownSidecar(makeDeps({ kill, isAlive: () => false }));
    expect(kill).toHaveBeenCalledWith(4242, "SIGTERM");
    vi.advanceTimersByTime(3000);
    expect(kill).not.toHaveBeenCalledWith(4242, "SIGKILL");
  });

  it("marks 'stopped' and clears the owned pid", () => {
    const setStatus = vi.fn();
    const clearOwnedPid = vi.fn();
    shutdownSidecar(makeDeps({ setStatus, clearOwnedPid }));
    expect(setStatus).toHaveBeenCalledWith("stopped");
    expect(clearOwnedPid).toHaveBeenCalled();
  });
});

describe("adopted / none owned", () => {
  it("never signals an adopted sidecar", () => {
    const kill = vi.fn();
    shutdownSidecar(makeDeps({ kill, isAdopted: () => true }));
    vi.advanceTimersByTime(5000);
    expect(kill).not.toHaveBeenCalled();
  });

  it("is a no-op when no sidecar is owned", () => {
    const kill = vi.fn();
    const setStatus = vi.fn();
    shutdownSidecar(makeDeps({ kill, getOwnedPid: () => null, setStatus }));
    expect(kill).not.toHaveBeenCalled();
    expect(setStatus).not.toHaveBeenCalled();
  });
});

describe("already-dead pid", () => {
  it("handles SIGTERM throwing (ESRCH) gracefully", () => {
    const clearOwnedPid = vi.fn();
    const setStatus = vi.fn();
    const kill = vi.fn((_pid: number, signal: NodeJS.Signals) => {
      if (signal === "SIGTERM") throw new Error("ESRCH");
    });
    expect(() =>
      shutdownSidecar(makeDeps({ kill, clearOwnedPid, setStatus }))
    ).not.toThrow();
    expect(setStatus).toHaveBeenCalledWith("stopped");
    expect(clearOwnedPid).toHaveBeenCalled();
  });
});
