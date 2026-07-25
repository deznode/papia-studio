/**
 * Tests for sidecar/spawn.ts (spec 055 / FR-001, FR-007).
 *
 * Closes the verification-report coverage gap: the env-only token injection, the
 * `PAPIA_SIDECAR_RELOAD` omission, the log-redaction filter, and the ENOENT
 * spawn-failure branch were previously verified by source reading only.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

const TOKEN = "test-loopback-token-abc123";

const h = vi.hoisted(() => ({
  spawn: vi.fn(),
  existsSync: vi.fn(),
  httpHealth: vi.fn(),
  setOwnedPid: vi.fn(),
  setStatus: vi.fn(),
  getAppPath: vi.fn(() => "/repo/packages/desktop-shell"),
}));

vi.mock("node:child_process", () => ({ spawn: h.spawn }));
vi.mock("node:fs", () => ({ existsSync: h.existsSync }));
vi.mock("electron", () => ({ app: { getAppPath: h.getAppPath } }));
vi.mock("../token", () => ({ getLoopbackToken: () => TOKEN }));
vi.mock("./probe", () => ({ httpHealth: h.httpHealth }));
vi.mock("./state", () => ({
  setOwnedPid: h.setOwnedPid,
  setStatus: h.setStatus,
}));

import {
  redactToken,
  resolveInferenceDir,
  resolveUvBin,
  spawnSidecar,
} from "./spawn";

interface FakeChildOpts {
  pid?: number;
  error?: Error;
  exitCode?: number | null;
}

function fakeChild(opts: FakeChildOpts = {}) {
  return {
    pid: opts.pid ?? 4321,
    stdout: { on: vi.fn() },
    stderr: { on: vi.fn() },
    exitCode: opts.exitCode ?? null,
    // The "error" handler is invoked synchronously when an error is supplied so
    // the await-ready loop observes it on its first iteration.
    once: (event: string, cb: (err: Error) => void) => {
      if (event === "error" && opts.error) cb(opts.error);
    },
    kill: vi.fn(),
  };
}

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
});

describe("redactToken", () => {
  it("replaces a single occurrence with the marker", () => {
    expect(redactToken(`auth=${TOKEN} done`, TOKEN)).toBe(
      "auth=[REDACTED_TOKEN] done"
    );
  });

  it("replaces every occurrence", () => {
    expect(redactToken(`${TOKEN} and ${TOKEN}`, TOKEN)).toBe(
      "[REDACTED_TOKEN] and [REDACTED_TOKEN]"
    );
  });

  it("leaves a line without the token unchanged", () => {
    expect(redactToken("nothing to redact", TOKEN)).toBe("nothing to redact");
  });

  it("returns the line unchanged for an empty token (never blanks the log)", () => {
    expect(redactToken("some output", "")).toBe("some output");
  });
});

describe("resolveInferenceDir", () => {
  it("resolves the sibling packages/inference by default", () => {
    expect(resolveInferenceDir("/repo/packages/desktop-shell")).toBe(
      "/repo/packages/inference"
    );
  });

  it("honors the PAPIA_INFERENCE_DIR override", () => {
    vi.stubEnv("PAPIA_INFERENCE_DIR", "/custom/inference");
    expect(resolveInferenceDir("/repo/packages/desktop-shell")).toBe(
      "/custom/inference"
    );
  });
});

describe("resolveUvBin", () => {
  it("prefers the Homebrew absolute path when it exists", () => {
    h.existsSync.mockReturnValue(true);
    expect(resolveUvBin()).toBe("/opt/homebrew/bin/uv");
  });

  it("falls back to bare 'uv' (PATH-resolved) when Homebrew is absent", () => {
    h.existsSync.mockReturnValue(false);
    expect(resolveUvBin()).toBe("uv");
  });
});

describe("spawnSidecar", () => {
  it("injects the token via env (never argv), omits the reload flag, and records the PID", async () => {
    h.existsSync.mockReturnValue(false);
    h.httpHealth.mockResolvedValue(true);
    h.spawn.mockReturnValue(fakeChild({ pid: 9999 }));

    await spawnSidecar();

    expect(h.spawn).toHaveBeenCalledTimes(1);
    const [bin, args, options] = h.spawn.mock.calls[0] as [
      string,
      string[],
      { env: Record<string, string | undefined>; cwd: string },
    ];

    expect(bin).toBe("uv");
    expect(args).toEqual(["run", "python", "-m", "src.http_server"]);
    // Token rides in env only — argv is world-readable via `ps`.
    expect(args).not.toContain(TOKEN);
    expect(options.env.PAPIA_SIDECAR_TOKEN).toBe(TOKEN);
    // The managed launch must NOT enable the dev reloader (§4 P2 #7).
    expect(options.env.PAPIA_SIDECAR_RELOAD).toBeUndefined();
    expect(options.cwd).toBe("/repo/packages/inference");

    expect(h.setStatus).toHaveBeenCalledWith("starting");
    expect(h.setOwnedPid).toHaveBeenCalledWith(9999);
  });

  it("rejects with a diagnosable error when uv is missing (ENOENT)", async () => {
    h.existsSync.mockReturnValue(false);
    h.httpHealth.mockResolvedValue(false);
    h.spawn.mockReturnValue(fakeChild({ error: new Error("spawn uv ENOENT") }));

    await expect(spawnSidecar()).rejects.toThrow(
      /Failed to spawn sidecar via "uv" in \/repo\/packages\/inference: spawn uv ENOENT/
    );
  });
});
