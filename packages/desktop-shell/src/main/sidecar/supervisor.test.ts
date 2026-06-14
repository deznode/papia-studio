import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  startSupervisor,
  type SupervisorDeps,
  stopSupervisor,
} from "./supervisor";

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  stopSupervisor();
  vi.useRealTimers();
});

function makeDeps(over: Partial<SupervisorDeps> = {}): SupervisorDeps {
  return {
    probe: vi.fn().mockResolvedValue(true),
    respawn: vi.fn().mockResolvedValue(undefined),
    isAdopted: () => false,
    setStatus: vi.fn(),
    intervalMs: 1000,
    maxFailures: 3,
    maxRestarts: 2,
    backoffMs: 100,
    ...over,
  };
}

describe("healthy steady state", () => {
  it("asserts 'healthy' for a spawned sidecar that keeps passing", async () => {
    const setStatus = vi.fn();
    startSupervisor(
      makeDeps({ probe: vi.fn().mockResolvedValue(true), setStatus })
    );
    await vi.advanceTimersByTimeAsync(1000);
    expect(setStatus).toHaveBeenCalledWith("healthy");
  });

  it("never reasserts status for a passing adopted sidecar", async () => {
    const setStatus = vi.fn();
    startSupervisor(
      makeDeps({
        probe: vi.fn().mockResolvedValue(true),
        isAdopted: () => true,
        setStatus,
      })
    );
    await vi.advanceTimersByTimeAsync(1000);
    expect(setStatus).not.toHaveBeenCalled();
  });
});

describe("spawned restart", () => {
  it("restarts after consecutive failures and recovers to 'healthy'", async () => {
    const respawn = vi.fn().mockResolvedValue(undefined);
    const setStatus = vi.fn();
    startSupervisor(
      makeDeps({ probe: vi.fn().mockResolvedValue(false), respawn, setStatus })
    );
    // 3 failing polls (maxFailures=3) at interval 1000.
    await vi.advanceTimersByTimeAsync(1000);
    await vi.advanceTimersByTimeAsync(1000);
    await vi.advanceTimersByTimeAsync(1000);
    expect(setStatus).toHaveBeenCalledWith("restarting");
    // Backoff 100 → respawn → healthy.
    await vi.advanceTimersByTimeAsync(100);
    expect(respawn).toHaveBeenCalledTimes(1);
    expect(setStatus).toHaveBeenLastCalledWith("healthy");
  });
});

describe("adopted sidecar is never restarted", () => {
  it("reflects death as 'unavailable' without respawning", async () => {
    const respawn = vi.fn();
    const setStatus = vi.fn();
    startSupervisor(
      makeDeps({
        probe: vi.fn().mockResolvedValue(false),
        respawn,
        setStatus,
        isAdopted: () => true,
      })
    );
    await vi.advanceTimersByTimeAsync(1000);
    expect(setStatus).toHaveBeenCalledWith("unavailable");
    expect(respawn).not.toHaveBeenCalled();
  });
});

describe("restart budget exhaustion", () => {
  it("gives up → 'unavailable' after maxRestarts respawns", async () => {
    const respawn = vi.fn().mockResolvedValue(undefined);
    const setStatus = vi.fn();
    startSupervisor(
      makeDeps({
        probe: vi.fn().mockResolvedValue(false), // never recovers
        respawn,
        setStatus,
        maxFailures: 1,
        maxRestarts: 2,
        intervalMs: 1000,
        backoffMs: 100,
      })
    );
    // Each 1100ms chunk covers one full fail(1000)+restart(100) cycle. After the
    // 2 restart attempts are spent, the 3rd failing poll → 'unavailable' + stop,
    // so further advances are no-ops and respawn stays capped at 2.
    for (let i = 0; i < 10; i++) {
      await vi.advanceTimersByTimeAsync(1100);
    }
    expect(respawn).toHaveBeenCalledTimes(2);
    expect(setStatus).toHaveBeenLastCalledWith("unavailable");
  });

  it("gives up → 'unavailable' when a respawn itself throws", async () => {
    const respawn = vi.fn().mockRejectedValue(new Error("uv missing"));
    const setStatus = vi.fn();
    startSupervisor(
      makeDeps({
        probe: vi.fn().mockResolvedValue(false),
        respawn,
        setStatus,
        maxFailures: 1,
        backoffMs: 100,
      })
    );
    await vi.advanceTimersByTimeAsync(1000); // fail → restarting
    await vi.advanceTimersByTimeAsync(100); // respawn rejects → unavailable
    expect(setStatus).toHaveBeenLastCalledWith("unavailable");
  });
});

describe("lifecycle", () => {
  it("stopSupervisor halts further polling", async () => {
    const probe = vi.fn().mockResolvedValue(true);
    startSupervisor(makeDeps({ probe }));
    await vi.advanceTimersByTimeAsync(1000);
    const callsAfterFirst = probe.mock.calls.length;
    stopSupervisor();
    await vi.advanceTimersByTimeAsync(5000);
    expect(probe.mock.calls.length).toBe(callsAfterFirst);
  });

  it("startSupervisor is idempotent", async () => {
    const probe = vi.fn().mockResolvedValue(true);
    const deps = makeDeps({ probe });
    startSupervisor(deps);
    startSupervisor(deps); // no second loop
    await vi.advanceTimersByTimeAsync(1000);
    expect(probe).toHaveBeenCalledTimes(1);
  });
});
