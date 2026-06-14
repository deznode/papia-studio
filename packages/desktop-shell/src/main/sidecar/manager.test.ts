/**
 * Tests for sidecar/manager.ts orchestration (spec 055 / FR-001, FR-002, FR-003).
 *
 * Closes the verification-report gap: the probe → adopt-or-spawn → supervise
 * branch and the "no second process spawned on adopt" guarantee (the FR-002
 * distinguishing seam) were previously verified only indirectly through the
 * constituent unit tests. Every dependency is mocked so the wiring is asserted
 * directly.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  probePort: vi.fn(),
  authedHealth: vi.fn(),
  httpHealth: vi.fn(),
  spawnSidecar: vi.fn(),
  shutdownSidecar: vi.fn(),
  pidIsAlive: vi.fn(),
  startSupervisor: vi.fn(),
  stopSupervisor: vi.fn(),
  setStatus: vi.fn(),
  setAdopted: vi.fn(),
  setOwnedPid: vi.fn(),
  getOwnedPid: vi.fn(() => null),
  isAdopted: vi.fn(() => false),
}));

vi.mock("../token", () => ({ getLoopbackToken: () => "tok" }));
vi.mock("./probe", () => ({
  probePort: m.probePort,
  authedHealth: m.authedHealth,
  httpHealth: m.httpHealth,
}));
vi.mock("./spawn", () => ({ spawnSidecar: m.spawnSidecar }));
vi.mock("./shutdown", () => ({
  shutdownSidecar: m.shutdownSidecar,
  pidIsAlive: m.pidIsAlive,
}));
vi.mock("./supervisor", () => ({
  startSupervisor: m.startSupervisor,
  stopSupervisor: m.stopSupervisor,
}));
vi.mock("./state", () => ({
  setStatus: m.setStatus,
  setAdopted: m.setAdopted,
  setOwnedPid: m.setOwnedPid,
  getOwnedPid: m.getOwnedPid,
  isAdopted: m.isAdopted,
}));

import { startManagedSidecar, stopManagedSidecar } from "./manager";

afterEach(() => vi.clearAllMocks());

describe("startManagedSidecar", () => {
  it("foreign port → unavailable, no spawn, no supervisor", async () => {
    m.probePort.mockResolvedValue("foreign");

    await startManagedSidecar();

    expect(m.setStatus).toHaveBeenCalledWith("unavailable");
    expect(m.spawnSidecar).not.toHaveBeenCalled();
    expect(m.startSupervisor).not.toHaveBeenCalled();
  });

  it("occupied + our token (managed) → adopt healthy, no second process", async () => {
    m.probePort.mockResolvedValue("papia");
    m.authedHealth.mockResolvedValue("managed");

    await startManagedSidecar();

    expect(m.setAdopted).toHaveBeenCalledWith(true);
    expect(m.setOwnedPid).toHaveBeenCalledWith(null);
    expect(m.setStatus).toHaveBeenCalledWith("healthy");
    expect(m.spawnSidecar).not.toHaveBeenCalled(); // adopt ≠ spawn
    expect(m.startSupervisor).toHaveBeenCalledTimes(1);
  });

  it("occupied + foreign token (unmanaged) → unmanaged banner state", async () => {
    m.probePort.mockResolvedValue("papia");
    m.authedHealth.mockResolvedValue("unmanaged");

    await startManagedSidecar();

    expect(m.setAdopted).toHaveBeenCalledWith(true);
    expect(m.setStatus).toHaveBeenCalledWith("unmanaged");
    expect(m.spawnSidecar).not.toHaveBeenCalled();
    expect(m.startSupervisor).toHaveBeenCalledTimes(1);
  });

  it("free port → spawn, healthy, supervise", async () => {
    m.probePort.mockResolvedValue("free");
    m.spawnSidecar.mockResolvedValue(undefined);

    await startManagedSidecar();

    expect(m.setAdopted).toHaveBeenCalledWith(false);
    expect(m.spawnSidecar).toHaveBeenCalledTimes(1);
    expect(m.setStatus).toHaveBeenCalledWith("healthy");
    expect(m.startSupervisor).toHaveBeenCalledTimes(1);
  });

  it("free port + spawn failure → unavailable, no supervisor", async () => {
    m.probePort.mockResolvedValue("free");
    m.spawnSidecar.mockRejectedValue(new Error("uv missing"));

    await startManagedSidecar();

    expect(m.setStatus).toHaveBeenCalledWith("unavailable");
    expect(m.startSupervisor).not.toHaveBeenCalled();
  });
});

describe("stopManagedSidecar", () => {
  it("stops the supervisor and shuts down the owned sidecar", () => {
    stopManagedSidecar();

    expect(m.stopSupervisor).toHaveBeenCalledTimes(1);
    expect(m.shutdownSidecar).toHaveBeenCalledTimes(1);
  });
});
