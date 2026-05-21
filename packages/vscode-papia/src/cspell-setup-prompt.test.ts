import { describe, expect, it, vi } from "vitest";
import * as vscode from "vscode";
import {
  maybeShowSetupPrompt,
  runSetup,
  type SetupPromptDeps,
} from "./cspell-setup-prompt.js";

const encoder = new TextEncoder();

const folder: vscode.WorkspaceFolder = {
  uri: vscode.Uri.file("/work/papia"),
  name: "papia",
  index: 0,
};

function makeContext(initial: Record<string, unknown> = {}): {
  workspaceState: {
    get: <T>(key: string) => T | undefined;
    update: (key: string, value: unknown) => Promise<void>;
  };
} {
  const store = new Map(Object.entries(initial));
  return {
    workspaceState: {
      get: <T>(key: string): T | undefined => store.get(key) as T | undefined,
      update: async (key: string, value: unknown): Promise<void> => {
        store.set(key, value);
      },
    },
  };
}

function makeDeps(overrides: Partial<SetupPromptDeps> = {}): SetupPromptDeps {
  return {
    getSetting: () => "auto",
    hasCspellExtension: () => true,
    isRegisteredViaApi: () => false,
    getActiveKrioluFolder: () => folder,
    locateCspellConfig: async () => null,
    readCspellConfig: async () => "",
    showInfoNotification: async () => "Set up",
    showInfoToast: async () => undefined,
    detectPackageManager: async () => "pnpm",
    hasNodeModule: async () => true,
    hasPackageJson: async () => true,
    spawnInstall: async () => undefined,
    applyCspellPatch: async () => ({ changed: true }),
    executeCommand: async () => undefined,
    log: () => undefined,
    ...overrides,
  };
}

describe("maybeShowSetupPrompt — pre-flight bails", () => {
  it('bails when setting === "never"', async () => {
    const showInfoNotification = vi.fn(
      async () => "Set up" as string | undefined
    );
    await maybeShowSetupPrompt(
      makeContext() as never,
      makeDeps({ getSetting: () => "never", showInfoNotification })
    );
    expect(showInfoNotification).not.toHaveBeenCalled();
  });

  it("bails when isRegisteredViaApi() returns true (editor wiring done)", async () => {
    const showInfoNotification = vi.fn(
      async () => "Set up" as string | undefined
    );
    const hasCspellExtension = vi.fn(() => true);
    const getActiveKrioluFolder = vi.fn(() => folder);
    await maybeShowSetupPrompt(
      makeContext() as never,
      makeDeps({
        isRegisteredViaApi: () => true,
        showInfoNotification,
        hasCspellExtension,
        getActiveKrioluFolder,
      })
    );
    expect(showInfoNotification).not.toHaveBeenCalled();
    // Should short-circuit BEFORE the more expensive guards fire.
    expect(hasCspellExtension).not.toHaveBeenCalled();
    expect(getActiveKrioluFolder).not.toHaveBeenCalled();
  });

  it("falls through to normal flow when isRegisteredViaApi() returns false", async () => {
    const showInfoNotification = vi.fn(
      async () => undefined as string | undefined
    );
    await maybeShowSetupPrompt(
      makeContext() as never,
      makeDeps({ isRegisteredViaApi: () => false, showInfoNotification })
    );
    // No early bail — guard ran through; notification was shown.
    expect(showInfoNotification).toHaveBeenCalledOnce();
  });

  it("bails when workspaceState.setupPromptDone === true", async () => {
    const showInfoNotification = vi.fn(
      async () => "Set up" as string | undefined
    );
    await maybeShowSetupPrompt(
      makeContext({ "alupec.setupPromptDone": true }) as never,
      makeDeps({ showInfoNotification })
    );
    expect(showInfoNotification).not.toHaveBeenCalled();
  });

  it("bails when no Kriolu folder is active", async () => {
    const showInfoNotification = vi.fn(
      async () => "Set up" as string | undefined
    );
    await maybeShowSetupPrompt(
      makeContext() as never,
      makeDeps({ getActiveKrioluFolder: () => undefined, showInfoNotification })
    );
    expect(showInfoNotification).not.toHaveBeenCalled();
  });

  it("bails when cSpell extension is not installed", async () => {
    const showInfoNotification = vi.fn(
      async () => "Set up" as string | undefined
    );
    await maybeShowSetupPrompt(
      makeContext() as never,
      makeDeps({ hasCspellExtension: () => false, showInfoNotification })
    );
    expect(showInfoNotification).not.toHaveBeenCalled();
  });

  it("bails when .cspell.json already imports @papia/cspell-kea", async () => {
    const showInfoNotification = vi.fn(
      async () => "Set up" as string | undefined
    );
    await maybeShowSetupPrompt(
      makeContext() as never,
      makeDeps({
        locateCspellConfig: async () => ({
          uri: vscode.Uri.file("/work/papia/.cspell.json"),
          filename: ".cspell.json",
        }),
        readCspellConfig: async () =>
          JSON.stringify({ import: ["@papia/cspell-kea/cspell-ext.json"] }),
        showInfoNotification,
      })
    );
    expect(showInfoNotification).not.toHaveBeenCalled();
  });
});

describe("maybeShowSetupPrompt — Notification flow", () => {
  it("shows the notification when all guards pass", async () => {
    const showInfoNotification = vi.fn(async () => undefined);
    await maybeShowSetupPrompt(
      makeContext() as never,
      makeDeps({ showInfoNotification })
    );
    expect(showInfoNotification).toHaveBeenCalledOnce();
    const args = showInfoNotification.mock.calls[0];
    expect(args?.[0]).toMatch(/cSpell/i);
    expect(args?.[1]).toEqual(
      expect.arrayContaining([
        "Set up",
        "Not now",
        "Don't show in this workspace",
      ])
    );
  });

  it('sets workspaceState on "Don\'t show in this workspace"', async () => {
    const context = makeContext();
    await maybeShowSetupPrompt(
      context as never,
      makeDeps({
        showInfoNotification: async () => "Don't show in this workspace",
      })
    );
    expect(context.workspaceState.get("alupec.setupPromptDone")).toBe(true);
  });

  it('does NOT set workspaceState on "Not now"', async () => {
    const context = makeContext();
    await maybeShowSetupPrompt(
      context as never,
      makeDeps({ showInfoNotification: async () => "Not now" })
    );
    expect(
      context.workspaceState.get("alupec.setupPromptDone")
    ).toBeUndefined();
  });

  it("does NOT set workspaceState when notification is dismissed (undefined)", async () => {
    const context = makeContext();
    await maybeShowSetupPrompt(
      context as never,
      makeDeps({ showInfoNotification: async () => undefined })
    );
    expect(
      context.workspaceState.get("alupec.setupPromptDone")
    ).toBeUndefined();
  });

  it('dispatches to runSetup on "Set up" when kea is already in node_modules', async () => {
    const applyCspellPatch = vi.fn(async () => ({ changed: true }));
    const spawnInstall = vi.fn(async () => undefined);
    await maybeShowSetupPrompt(
      makeContext() as never,
      makeDeps({
        showInfoNotification: async () => "Set up",
        showInfoToast: async () => undefined,
        hasNodeModule: async () => true,
        spawnInstall,
        applyCspellPatch,
      })
    );
    expect(spawnInstall).not.toHaveBeenCalled();
    expect(applyCspellPatch).toHaveBeenCalled();
  });

  it('installs kea on "Set up" when missing in node_modules but package.json exists', async () => {
    const spawnInstall = vi.fn(async () => undefined);
    const applyCspellPatch = vi.fn(async () => ({ changed: true }));
    await maybeShowSetupPrompt(
      makeContext() as never,
      makeDeps({
        showInfoNotification: async () => "Set up",
        showInfoToast: async () => undefined,
        hasNodeModule: async () => false,
        hasPackageJson: async () => true,
        spawnInstall,
        applyCspellPatch,
      })
    );
    expect(spawnInstall).toHaveBeenCalledOnce();
    expect(spawnInstall.mock.calls[0]?.[0]).toEqual([
      "pnpm",
      "add",
      "--save-dev",
      "@papia/cspell-kea",
    ]);
    expect(applyCspellPatch).toHaveBeenCalled();
  });

  it('bails install-step on "Set up" with informational toast when no package.json', async () => {
    const showInfoToast = vi.fn(async () => undefined);
    const spawnInstall = vi.fn(async () => undefined);
    const applyCspellPatch = vi.fn(async () => ({ changed: true }));
    await maybeShowSetupPrompt(
      makeContext() as never,
      makeDeps({
        showInfoNotification: async () => "Set up",
        showInfoToast,
        hasNodeModule: async () => false,
        hasPackageJson: async () => false,
        spawnInstall,
        applyCspellPatch,
      })
    );
    expect(spawnInstall).not.toHaveBeenCalled();
    expect(applyCspellPatch).not.toHaveBeenCalled();
    expect(showInfoToast).toHaveBeenCalled();
    expect(
      showInfoToast.mock.calls.some((c) => String(c[0]).match(/package\.json/i))
    ).toBe(true);
  });

  it("prompts to reload after a successful patch", async () => {
    const showInfoToast = vi.fn(async () => undefined as string | undefined);
    const executeCommand = vi.fn(async () => undefined);
    await maybeShowSetupPrompt(
      makeContext() as never,
      makeDeps({
        showInfoNotification: async () => "Set up",
        showInfoToast: async (msg, ...actions): Promise<string | undefined> => {
          showInfoToast(msg, ...actions);
          if (/reload/i.test(msg)) return "Reload";
          return undefined;
        },
        executeCommand,
      })
    );
    expect(executeCommand).toHaveBeenCalledWith(
      "workbench.action.reloadWindow"
    );
  });
});

describe("runSetup (direct entry — bypasses notification)", () => {
  it("skips install when kea is in node_modules, applies patch, prompts reload", async () => {
    const spawnInstall = vi.fn(async () => undefined);
    const applyCspellPatch = vi.fn(async () => ({ changed: true }));
    const executeCommand = vi.fn(async () => undefined);
    await runSetup(
      folder,
      makeDeps({
        hasNodeModule: async () => true,
        spawnInstall,
        applyCspellPatch,
        showInfoToast: async (msg) =>
          /reload/i.test(msg) ? "Reload" : undefined,
        executeCommand,
      })
    );
    expect(spawnInstall).not.toHaveBeenCalled();
    expect(applyCspellPatch).toHaveBeenCalled();
    expect(executeCommand).toHaveBeenCalledWith(
      "workbench.action.reloadWindow"
    );
  });
});

describe("encoder smoke", () => {
  it("uses TextEncoder for fixtures (sanity)", () => {
    expect(encoder.encode("hi")).toBeInstanceOf(Uint8Array);
  });
});
