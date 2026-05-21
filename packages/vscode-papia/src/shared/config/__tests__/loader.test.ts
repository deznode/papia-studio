import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import * as vscode from "vscode";
import { loadConfig, type LoaderDeps } from "../loader.js";

interface FakeWorkspaceConfig {
  "papia.configPath"?: string;
  "papia.alupec.dialect"?: string;
  "papia.alupec.strictSpec"?: boolean;
}

// The stub stores values under VS Code's canonical full setting keys
// (`papia.configPath`, `papia.alupec.dialect`, …). At lookup time the
// section and relative key are recomposed into the full key so that test
// data matches what users see in `settings.json`, independent of how
// `loader.ts` chooses to slice the section.
function stubGetConfiguration(values: FakeWorkspaceConfig = {}): void {
  vi.spyOn(vscode.workspace, "getConfiguration").mockImplementation(((
    section?: string
  ) => ({
    get: <T>(key: string, defaultValue?: T): T | undefined => {
      const fullKey = section ? `${section}.${key}` : key;
      const v = (values as Record<string, unknown>)[fullKey];
      return (v ?? defaultValue) as T | undefined;
    },
  })) as unknown as typeof vscode.workspace.getConfiguration);
}

function makeWorkspaceFolder(fsPath: string): vscode.WorkspaceFolder {
  return {
    uri: vscode.Uri.file(fsPath),
    name: "fake-workspace",
    index: 0,
  };
}

function makeDeps(overrides: Partial<LoaderDeps> = {}): LoaderDeps & {
  log: ReturnType<typeof vi.fn>;
  readFile: ReturnType<typeof vi.fn>;
} {
  return {
    readFile: vi.fn(async () => {
      throw new Error("ENOENT");
    }),
    getEnv: () => undefined,
    log: vi.fn(),
    ...overrides,
  } as LoaderDeps & {
    log: ReturnType<typeof vi.fn>;
    readFile: ReturnType<typeof vi.fn>;
  };
}

function makeDepsForWs(
  ws: TempWorkspace,
  overrides: Partial<LoaderDeps> = {}
): ReturnType<typeof makeDeps> {
  return makeDeps({ homedir: ws.homedir, ...overrides });
}

const validConfigJson = JSON.stringify({
  version: 1,
  aiProvider: "google",
  aiModel: "gemini-2.5-flash",
  apiKey: { envVar: "TEST_GOOGLE_KEY" },
});

const encoder = new TextEncoder();

/**
 * Per-test temp workspace. `mkdtempSync` returns a path under `os.tmpdir()`;
 * we stub `os.homedir()` to point above the temp dir so the loader's $HOME
 * cap allows walk-up to surface the file we just wrote. Tests that want to
 * exercise the cap override the homedir stub explicitly.
 */
interface TempWorkspace {
  /** Workspace folder VS Code "opens" — pass to `loadConfig`. */
  folder: vscode.WorkspaceFolder;
  /** Where walk-up will land (the ancestor of `folder` holding the config). */
  configPath: string;
  /** Homedir to inject into LoaderDeps so the $HOME cap allows the walk-up. */
  homedir: string;
  /** Cleanup helper — call in `afterEach`. */
  cleanup: () => void;
}

function setupTempWorkspace(
  options: {
    /** Subdirectory depth below the temp root where `folder` should sit. */
    nestedSegments?: readonly string[];
    /** Contents to write at `configPath`. Omit to leave no file. */
    configContents?: string;
    /** Override the resolved homedir. Default: temp root's grandparent (allow walk-up to surface). */
    homedirOverride?: string;
  } = {}
): TempWorkspace {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "papia-loader-"));
  const configPath = path.join(root, "papia.config.json");
  if (options.configContents !== undefined) {
    fs.writeFileSync(configPath, options.configContents, "utf8");
  }

  const nested = options.nestedSegments
    ? path.join(root, ...options.nestedSegments)
    : root;
  if (options.nestedSegments) {
    fs.mkdirSync(nested, { recursive: true });
  }

  const homedir = options.homedirOverride ?? path.dirname(path.dirname(root));

  return {
    folder: makeWorkspaceFolder(nested),
    configPath,
    homedir,
    cleanup: () => fs.rmSync(root, { recursive: true, force: true }),
  };
}

describe("loadConfig", () => {
  let cleanups: Array<() => void> = [];

  beforeEach(() => {
    vi.restoreAllMocks();
    vscode.workspace.isTrusted = true;
  });

  afterEach(() => {
    for (const c of cleanups) c();
    cleanups = [];
  });

  function track<T extends TempWorkspace>(ws: T): T {
    cleanups.push(ws.cleanup);
    return ws;
  }

  it("returns settings-default when no override and no workspace folder", async () => {
    stubGetConfiguration({ "papia.alupec.dialect": "sotavento" });
    const deps = makeDeps();

    const result = await loadConfig(undefined, deps);

    expect(result.source).toBe("settings-default");
    expect(result.dialect).toBe("sotavento");
    expect(result.config).toBeUndefined();
    expect(result.apiKey).toBeUndefined();
    expect(result.configPath).toBeUndefined();
    expect(deps.readFile).not.toHaveBeenCalled();
  });

  it("returns settings-default when workspace folder has no papia.config.json", async () => {
    stubGetConfiguration({ "papia.alupec.dialect": "general" });
    const ws = track(setupTempWorkspace()); // no config written
    const deps = makeDepsForWs(ws);

    const result = await loadConfig(ws.folder, deps);

    expect(result.source).toBe("settings-default");
    expect(deps.readFile).not.toHaveBeenCalled();
  });

  it("loads papia.config.json from the workspace root when present (config-file)", async () => {
    stubGetConfiguration({ "papia.alupec.dialect": "barlavento" });
    const ws = track(setupTempWorkspace({ configContents: validConfigJson }));
    const deps = makeDepsForWs(ws, {
      readFile: vi.fn(async () => encoder.encode(validConfigJson)),
      getEnv: (name) =>
        name === "TEST_GOOGLE_KEY" ? "sk-test-from-env" : undefined,
    });

    const result = await loadConfig(ws.folder, deps);

    expect(result.source).toBe("config-file");
    expect(result.config?.aiProvider).toBe("google");
    expect(result.dialect).toBe("barlavento");
    expect(result.apiKey).toBe("sk-test-from-env");
    expect(result.configPath).toBe(ws.configPath);
  });

  it("honors papia.configPath override (override-path)", async () => {
    const ws = track(setupTempWorkspace()); // no walk-up target
    const overridePath = path.join(ws.folder.uri.fsPath, "..", "custom.json");
    stubGetConfiguration({
      "papia.alupec.dialect": "general",
      "papia.configPath": overridePath,
    });
    const deps = makeDepsForWs(ws, {
      readFile: vi.fn(async (uri: vscode.Uri) => {
        if (uri.fsPath === overridePath) return encoder.encode(validConfigJson);
        throw new Error("ENOENT");
      }),
      getEnv: () => "sk-via-override",
    });

    const result = await loadConfig(ws.folder, deps);

    expect(result.source).toBe("override-path");
    expect(result.configPath).toBe(overridePath);
    expect(result.apiKey).toBe("sk-via-override");
  });

  it("falls through to workspace discovery when override path fails", async () => {
    const ws = track(setupTempWorkspace({ configContents: validConfigJson }));
    stubGetConfiguration({
      "papia.alupec.dialect": "general",
      "papia.configPath": "/missing/path.json",
    });
    const deps = makeDepsForWs(ws, {
      readFile: vi.fn(async (uri: vscode.Uri) => {
        if (uri.fsPath === ws.configPath)
          return encoder.encode(validConfigJson);
        throw new Error("ENOENT");
      }),
    });

    const result = await loadConfig(ws.folder, deps);

    expect(result.source).toBe("config-file");
    expect(result.configPath).toBe(ws.configPath);
    expect(deps.log).toHaveBeenCalledWith(
      expect.stringContaining('papia.configPath="/missing/path.json"')
    );
  });

  it("logs and falls back when JSON is malformed", async () => {
    stubGetConfiguration({ "papia.alupec.dialect": "general" });
    const ws = track(setupTempWorkspace({ configContents: "{ broken json" }));
    const deps = makeDepsForWs(ws, {
      readFile: vi.fn(async () => encoder.encode("{ broken json")),
    });

    const result = await loadConfig(ws.folder, deps);

    expect(result.source).toBe("settings-default");
    expect(deps.log).toHaveBeenCalledWith(
      expect.stringContaining("Failed to parse")
    );
  });

  it("logs and falls back when schema validation fails", async () => {
    stubGetConfiguration({ "papia.alupec.dialect": "general" });
    const invalid = JSON.stringify({ version: 999 });
    const ws = track(setupTempWorkspace({ configContents: invalid }));
    const deps = makeDepsForWs(ws, {
      readFile: vi.fn(async () => encoder.encode(invalid)),
    });

    const result = await loadConfig(ws.folder, deps);

    expect(result.source).toBe("settings-default");
    expect(deps.log).toHaveBeenCalledWith(
      expect.stringContaining("Invalid papia.config.json")
    );
  });

  it('treats whitespace-only override path as "no override"', async () => {
    stubGetConfiguration({
      "papia.alupec.dialect": "general",
      "papia.configPath": "   ",
    });
    const deps = makeDeps();

    const result = await loadConfig(undefined, deps);

    expect(result.source).toBe("settings-default");
    expect(deps.readFile).not.toHaveBeenCalled();
  });

  it("returns no apiKey when resolveApiKey yields undefined", async () => {
    stubGetConfiguration({ "papia.alupec.dialect": "general" });
    const configWithNoKey = JSON.stringify({
      version: 1,
      aiProvider: "google",
    });
    const ws = track(setupTempWorkspace({ configContents: configWithNoKey }));
    const deps = makeDepsForWs(ws, {
      readFile: vi.fn(async () => encoder.encode(configWithNoKey)),
      getEnv: () => undefined,
    });

    const result = await loadConfig(ws.folder, deps);

    expect(result.source).toBe("config-file");
    expect(result.apiKey).toBeUndefined();
  });

  describe("walk-up discovery", () => {
    it("finds an ancestor papia.config.json when the workspace folder is a nested subdir (issue #94)", async () => {
      stubGetConfiguration({ "papia.alupec.dialect": "general" });
      const ws = track(
        setupTempWorkspace({
          configContents: validConfigJson,
          nestedSegments: ["topics", "slug-a"],
        })
      );
      const deps = makeDepsForWs(ws, {
        readFile: vi.fn(async (uri: vscode.Uri) => {
          if (uri.fsPath === ws.configPath)
            return encoder.encode(validConfigJson);
          throw new Error("ENOENT");
        }),
      });

      const result = await loadConfig(ws.folder, deps);

      expect(result.source).toBe("config-file");
      expect(result.configPath).toBe(ws.configPath);
    });

    it("does not call walk-up when papia.configPath override succeeds", async () => {
      // Ancestor config exists, but override should bypass it entirely.
      const ws = track(
        setupTempWorkspace({
          configContents: validConfigJson,
          nestedSegments: ["nested"],
        })
      );
      const overridePath = path.join(ws.folder.uri.fsPath, "custom.json");
      stubGetConfiguration({
        "papia.alupec.dialect": "general",
        "papia.configPath": overridePath,
      });
      const overrideJson = JSON.stringify({
        version: 1,
        aiProvider: "anthropic",
      });
      const deps = makeDepsForWs(ws, {
        readFile: vi.fn(async (uri: vscode.Uri) => {
          if (uri.fsPath === overridePath) return encoder.encode(overrideJson);
          throw new Error("ENOENT");
        }),
      });

      const result = await loadConfig(ws.folder, deps);

      expect(result.source).toBe("override-path");
      expect(result.configPath).toBe(overridePath);
      // The override took the entire request: walk-up's ancestor was never read.
      const readPaths = (deps.readFile.mock.calls as Array<[vscode.Uri]>).map(
        ([uri]) => uri.fsPath
      );
      expect(readPaths).not.toContain(ws.configPath);
    });

    it("skips walk-up entirely when the workspace is untrusted", async () => {
      stubGetConfiguration({ "papia.alupec.dialect": "general" });
      const ws = track(setupTempWorkspace({ configContents: validConfigJson }));
      vscode.workspace.isTrusted = false;
      const deps = makeDepsForWs(ws, {
        readFile: vi.fn(async () => encoder.encode(validConfigJson)),
      });

      const result = await loadConfig(ws.folder, deps);

      expect(result.source).toBe("settings-default");
      expect(result.configPath).toBeUndefined();
      // readFile was never called because walk-up returned null before tryLoadFromPath.
      expect(deps.readFile).not.toHaveBeenCalled();
    });

    it("ignores configs resolved above $HOME (cap)", async () => {
      stubGetConfiguration({ "papia.alupec.dialect": "general" });
      // homedirOverride is a path that does NOT contain the temp tree, so the
      // config the temp root carries is effectively "above $HOME" from the
      // loader's perspective.
      const ws = track(
        setupTempWorkspace({
          configContents: validConfigJson,
          homedirOverride: "/nonexistent/home",
        })
      );
      const deps = makeDepsForWs(ws, {
        readFile: vi.fn(async () => encoder.encode(validConfigJson)),
      });

      const result = await loadConfig(ws.folder, deps);

      expect(result.source).toBe("settings-default");
      expect(result.configPath).toBeUndefined();
      expect(deps.readFile).not.toHaveBeenCalled();
    });

    it("accepts a config exactly at $HOME/papia.config.json (cap boundary)", async () => {
      // Regression guard for the `path.relative`-based cap check: a config
      // sitting at the homedir root must still be accepted, with the workspace
      // opened in a nested subdir of $HOME.
      stubGetConfiguration({ "papia.alupec.dialect": "general" });
      const root = fs.mkdtempSync(path.join(os.tmpdir(), "papia-loader-home-"));
      cleanups.push(() => fs.rmSync(root, { recursive: true, force: true }));
      const configPath = path.join(root, "papia.config.json");
      fs.writeFileSync(configPath, validConfigJson, "utf8");
      const nested = path.join(root, "proj");
      fs.mkdirSync(nested);

      const folder = makeWorkspaceFolder(nested);
      const deps = makeDeps({
        homedir: root,
        readFile: vi.fn(async () => encoder.encode(validConfigJson)),
      });

      const result = await loadConfig(folder, deps);

      expect(result.source).toBe("config-file");
      expect(result.configPath).toBe(configPath);
    });

    it("skips walk-up for non-file workspace folder URIs", async () => {
      stubGetConfiguration({ "papia.alupec.dialect": "general" });
      // Construct a non-file workspace folder (e.g., vscode-remote://).
      const folder: vscode.WorkspaceFolder = {
        uri: vscode.Uri.parse("vscode-remote://wsl%2Bubuntu/home/me/proj"),
        name: "remote-ws",
        index: 0,
      };
      const deps = makeDeps();

      const result = await loadConfig(folder, deps);

      expect(result.source).toBe("settings-default");
      expect(deps.readFile).not.toHaveBeenCalled();
    });
  });

  describe("strictSpec precedence", () => {
    it("config-file alupec.strictSpec wins over VS Code setting", async () => {
      stubGetConfiguration({
        "papia.alupec.dialect": "general",
        "papia.alupec.strictSpec": false,
      });
      const configJson = JSON.stringify({
        version: 1,
        alupec: { strictSpec: true },
      });
      const ws = track(setupTempWorkspace({ configContents: configJson }));
      const deps = makeDepsForWs(ws, {
        readFile: vi.fn(async () => encoder.encode(configJson)),
      });

      const result = await loadConfig(ws.folder, deps);

      expect(result.source).toBe("config-file");
      expect(result.policy.strictSpec).toBe(true);
    });

    it("config-file alupec.strictSpec=false wins over VS Code setting=true", async () => {
      stubGetConfiguration({
        "papia.alupec.dialect": "general",
        "papia.alupec.strictSpec": true,
      });
      const configJson = JSON.stringify({
        version: 1,
        alupec: { strictSpec: false },
      });
      const ws = track(setupTempWorkspace({ configContents: configJson }));
      const deps = makeDepsForWs(ws, {
        readFile: vi.fn(async () => encoder.encode(configJson)),
      });

      const result = await loadConfig(ws.folder, deps);

      expect(result.source).toBe("config-file");
      expect(result.policy.strictSpec).toBe(false);
    });

    it("VS Code setting fills in when config-file is silent on strictSpec", async () => {
      stubGetConfiguration({
        "papia.alupec.dialect": "general",
        "papia.alupec.strictSpec": true,
      });
      const configWithoutAlupec = JSON.stringify({
        version: 1,
        aiProvider: "google",
      });
      const ws = track(
        setupTempWorkspace({ configContents: configWithoutAlupec })
      );
      const deps = makeDepsForWs(ws, {
        readFile: vi.fn(async () => encoder.encode(configWithoutAlupec)),
      });

      const result = await loadConfig(ws.folder, deps);

      expect(result.source).toBe("config-file");
      expect(result.policy.strictSpec).toBe(true);
    });

    it("VS Code setting wins when no config-file is present (settings-default)", async () => {
      stubGetConfiguration({
        "papia.alupec.dialect": "general",
        "papia.alupec.strictSpec": true,
      });
      const deps = makeDeps();

      const result = await loadConfig(undefined, deps);

      expect(result.source).toBe("settings-default");
      expect(result.policy.strictSpec).toBe(true);
    });

    it("defaults to false when neither config nor setting is present", async () => {
      stubGetConfiguration({ "papia.alupec.dialect": "general" });
      const deps = makeDeps();

      const result = await loadConfig(undefined, deps);

      expect(result.source).toBe("settings-default");
      expect(result.policy.strictSpec).toBe(false);
    });

    it("treats explicit alupec: {} (no strictSpec) the same as silent", async () => {
      stubGetConfiguration({
        "papia.alupec.dialect": "general",
        "papia.alupec.strictSpec": true,
      });
      const configWithEmptyAlupec = JSON.stringify({
        version: 1,
        alupec: {},
      });
      const ws = track(
        setupTempWorkspace({ configContents: configWithEmptyAlupec })
      );
      const deps = makeDepsForWs(ws, {
        readFile: vi.fn(async () => encoder.encode(configWithEmptyAlupec)),
      });

      const result = await loadConfig(ws.folder, deps);

      expect(result.source).toBe("config-file");
      expect(result.policy.strictSpec).toBe(true);
    });
  });
});
