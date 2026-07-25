import { afterEach, describe, expect, it } from "vitest";
import {
  __resetSidecarState,
  getOwnedPid,
  getStatus,
  isAdopted,
  onStatusChange,
  setAdopted,
  setOwnedPid,
  setStatus,
  type SidecarStatus,
} from "./state";

afterEach(() => __resetSidecarState());

describe("setStatus / getStatus", () => {
  it("starts in 'stopped'", () => {
    expect(getStatus()).toBe("stopped");
  });

  it("emits only on an actual change", () => {
    const seen: SidecarStatus[] = [];
    onStatusChange((s) => seen.push(s));
    setStatus("starting");
    setStatus("starting"); // no-op, no emit
    setStatus("healthy");
    setStatus("healthy"); // no-op, no emit
    expect(seen).toEqual(["starting", "healthy"]);
    expect(getStatus()).toBe("healthy");
  });

  it("covers every transition exactly once", () => {
    const all: SidecarStatus[] = [
      "starting",
      "healthy",
      "unmanaged",
      "unhealthy",
      "restarting",
      "unavailable",
      "stopped",
    ];
    const seen: SidecarStatus[] = [];
    onStatusChange((s) => seen.push(s));
    for (const s of all) setStatus(s);
    expect(seen).toEqual(all);
  });

  it("unsubscribe stops delivery", () => {
    const seen: SidecarStatus[] = [];
    const off = onStatusChange((s) => seen.push(s));
    setStatus("starting");
    off();
    setStatus("healthy");
    expect(seen).toEqual(["starting"]);
  });
});

describe("owned pid + adopted flag", () => {
  it("records and clears the owned pid", () => {
    expect(getOwnedPid()).toBeNull();
    setOwnedPid(4242);
    expect(getOwnedPid()).toBe(4242);
    setOwnedPid(null);
    expect(getOwnedPid()).toBeNull();
  });

  it("tracks the adopted flag", () => {
    expect(isAdopted()).toBe(false);
    setAdopted(true);
    expect(isAdopted()).toBe(true);
    setAdopted(false);
    expect(isAdopted()).toBe(false);
  });
});
