import { describe, expect, it, vi } from "vitest";
import { wireCspellKea, type WireCspellKeaDeps } from "./cspell-api-wiring.js";

function makeWorkspaceState(initial: Record<string, unknown> = {}) {
  const store = new Map(Object.entries(initial));
  return {
    get: <T>(key: string): T | undefined => store.get(key) as T | undefined,
    update: async (key: string, value: unknown): Promise<void> => {
      store.set(key, value);
    },
  };
}

function makeDeps(
  overrides: Partial<WireCspellKeaDeps> = {}
): WireCspellKeaDeps {
  return {
    getExtension: () => undefined,
    showInfoToast: vi.fn(async () => undefined),
    workspaceState: makeWorkspaceState(),
    asAbsolutePath: (rel) => `/ext/${rel}`,
    log: () => undefined,
    ...overrides,
  };
}

describe("wireCspellKea", () => {
  it("returns false and logs (no toast) when cSpell extension is missing", async () => {
    const log = vi.fn();
    const showInfoToast = vi.fn(async () => undefined);
    const result = await wireCspellKea(
      makeDeps({ getExtension: () => undefined, log, showInfoToast })
    );
    expect(result).toBe(false);
    expect(log).toHaveBeenCalledWith(
      expect.stringMatching(/cSpell extension not present/)
    );
    expect(showInfoToast).not.toHaveBeenCalled();
  });

  it("returns false + logs + shows one-time toast when API has no registerConfig()", async () => {
    const log = vi.fn();
    const showInfoToast = vi.fn(async () => undefined);
    const cspellExt = {
      activate: vi.fn(async () => ({
        /* no registerConfig */
      })),
    } as never;
    const result = await wireCspellKea(
      makeDeps({
        getExtension: () => cspellExt,
        log,
        showInfoToast,
      })
    );
    expect(result).toBe(false);
    expect(log).toHaveBeenCalledWith(
      expect.stringMatching(/does not expose registerConfig/)
    );
    expect(showInfoToast).toHaveBeenCalledOnce();
  });

  it("returns false + logs + shows toast when registerConfig() throws", async () => {
    const log = vi.fn();
    const showInfoToast = vi.fn(async () => undefined);
    const cspellExt = {
      activate: vi.fn(async () => ({
        registerConfig: vi.fn(() => {
          throw new Error("boom");
        }),
      })),
    } as never;
    const result = await wireCspellKea(
      makeDeps({ getExtension: () => cspellExt, log, showInfoToast })
    );
    expect(result).toBe(false);
    expect(log).toHaveBeenCalledWith(
      expect.stringMatching(/registerConfig.*failed.*boom/)
    );
    expect(showInfoToast).toHaveBeenCalledOnce();
  });

  it("returns true + logs success when registerConfig() resolves", async () => {
    const log = vi.fn();
    const showInfoToast = vi.fn(async () => undefined);
    const registerConfig = vi.fn(async () => undefined);
    const cspellExt = {
      activate: vi.fn(async () => ({ registerConfig })),
    } as never;
    const result = await wireCspellKea(
      makeDeps({
        getExtension: () => cspellExt,
        log,
        showInfoToast,
        asAbsolutePath: (rel) => `/ext/${rel}`,
      })
    );
    expect(result).toBe(true);
    expect(registerConfig).toHaveBeenCalledWith("/ext/dist/cspell-ext.json");
    expect(log).toHaveBeenCalledWith(
      expect.stringMatching(/Kriolu dictionary registered/)
    );
    expect(showInfoToast).not.toHaveBeenCalled();
  });

  it("suppresses the fallback toast on subsequent invocations (workspaceState flag)", async () => {
    const showInfoToast = vi.fn(async () => undefined);
    const workspaceState = makeWorkspaceState();
    const cspellExt = {
      activate: vi.fn(async () => ({
        /* no registerConfig */
      })),
    } as never;

    await wireCspellKea(
      makeDeps({ getExtension: () => cspellExt, showInfoToast, workspaceState })
    );
    await wireCspellKea(
      makeDeps({ getExtension: () => cspellExt, showInfoToast, workspaceState })
    );

    expect(showInfoToast).toHaveBeenCalledOnce();
  });

  it("returns false + shows toast when extension.activate() rejects", async () => {
    const log = vi.fn();
    const showInfoToast = vi.fn(async () => undefined);
    const cspellExt = {
      activate: vi.fn(async () => {
        throw new Error("activation failed");
      }),
    } as never;
    const result = await wireCspellKea(
      makeDeps({ getExtension: () => cspellExt, log, showInfoToast })
    );
    expect(result).toBe(false);
    expect(log).toHaveBeenCalledWith(
      expect.stringMatching(/failed to activate cSpell.*activation failed/)
    );
    expect(showInfoToast).toHaveBeenCalledOnce();
  });
});
