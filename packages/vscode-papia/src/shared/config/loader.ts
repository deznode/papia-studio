import * as os from "node:os";
import * as path from "node:path";
import * as vscode from "vscode";
import {
  parsePapiaConfig,
  resolveApiKey,
  type DialectPreference,
  type LintPolicy,
  type PapiaConfig,
} from "@papia/text-core";
import { findConfigUp } from "@papia/text-core/node";

export type ConfigSource = "config-file" | "override-path" | "settings-default";

export interface ResolvedConfig {
  /** Parsed `papia.config.json` (undefined when only settings defaults applied). */
  config: PapiaConfig | undefined;
  /** Effective dialect — from config (if applicable) or from `alupec.dialect` setting. */
  dialect: DialectPreference;
  /**
   * Effective opt-in lint policy at load time. `papia.config.json` is canonical
   * for each flag; the corresponding VS Code setting fills in when the file is
   * silent or absent. See `LintPolicy` for the flag list.
   */
  policy: LintPolicy;
  /** Resolved API key string, or undefined if no source yielded one. */
  apiKey: string | undefined;
  /** Where the config came from. */
  source: ConfigSource;
  /** Absolute path to the config file that was read, when applicable. */
  configPath: string | undefined;
}

export interface LoaderDeps {
  readFile: (uri: vscode.Uri) => Promise<Uint8Array>;
  getEnv: (name: string) => string | undefined;
  log: (message: string) => void;
  /** Override for the home-directory cap on walk-up. Defaults to `os.homedir()`. */
  homedir?: string;
}

const SETTINGS_SECTION = "papia";

const decoder = new TextDecoder("utf-8");

/**
 * Walk up from a workspace folder looking for `papia.config.json`, gated by
 * extension trust posture. Returns the resolved absolute path or `null`.
 *
 * Differences from the CLI's walk-up:
 *   - Only walks for `file:` scheme workspace folders (skips `vscode-remote:`
 *     fallback, `untitled:`, `vscode-userdata:`, etc.).
 *   - Returns `null` in untrusted workspaces — files outside the workspace
 *     folder shouldn't influence lint behavior without explicit trust.
 *   - Caps the walk at `$HOME`: any config resolved above the user's home
 *     directory is ignored. Defends against a planted `/papia.config.json`
 *     or `/Users/papia.config.json` inheriting into every workspace below.
 *
 * Override paths (`alupec.configPath`) bypass this — that setting is
 * User-settings-only and treated as an explicit, trusted choice.
 */
function discoverConfigPath(
  workspaceFolder: vscode.WorkspaceFolder | undefined,
  workspaceTrust: { isTrusted: boolean },
  homedir: string
): string | null {
  if (!workspaceFolder) return null;
  if (workspaceFolder.uri.scheme !== "file") return null;
  if (!workspaceTrust.isTrusted) return null;

  const resolved = findConfigUp(workspaceFolder.uri.fsPath);
  if (resolved === null) return null;

  // Cap at $HOME — `findConfigUp` returns a file path, so this rejects anything
  // outside the home tree (e.g. `/etc/papia.config.json`) while accepting any
  // `papia.config.json` at or below `$HOME`. `path.relative` is platform-aware:
  // case-insensitive on Windows (handles `C:\Users\me` vs `c:\Users\me\proj`
  // drive-letter drift) and case-sensitive on POSIX.
  const rel = path.relative(homedir, resolved);
  if (rel === "" || rel.startsWith("..") || path.isAbsolute(rel)) return null;

  return resolved;
}

/**
 * Resolve the active extension configuration for a workspace folder.
 *
 * Resolution order:
 *   1. `alupec.configPath` setting → load that file (override path)
 *   2. Walk up from `workspaceFolder.uri.fsPath` to find `papia.config.json`,
 *      capped at `$HOME` and gated on workspace trust (config file)
 *   3. Otherwise return defaults backed by the `alupec.dialect` setting
 *
 * Parse failures DO NOT throw — they fall through to settings defaults and log
 * a warning to the supplied `log` sink.
 */
export async function loadConfig(
  workspaceFolder: vscode.WorkspaceFolder | undefined,
  deps: LoaderDeps
): Promise<ResolvedConfig> {
  const settings = vscode.workspace.getConfiguration(SETTINGS_SECTION);
  const dialectSetting = (settings.get<string>("alupec.dialect", "general") ??
    "general") as DialectPreference;
  const policySetting: LintPolicy = {
    strictSpec: settings.get<boolean>("alupec.strictSpec", false) ?? false,
  };
  const overridePath = settings.get<string>("configPath", "") ?? "";

  if (overridePath.trim().length > 0) {
    const result = await tryLoadFromPath(
      overridePath,
      dialectSetting,
      policySetting,
      deps
    );
    if (result) {
      return { ...result, source: "override-path" };
    }
    deps.log(
      `papia.configPath="${overridePath}" did not yield a usable config — falling back to defaults.`
    );
  }

  const discovered = discoverConfigPath(
    workspaceFolder,
    { isTrusted: vscode.workspace.isTrusted },
    deps.homedir ?? os.homedir()
  );
  if (discovered !== null) {
    const result = await tryLoadFromPath(
      discovered,
      dialectSetting,
      policySetting,
      deps
    );
    if (result) {
      return { ...result, source: "config-file" };
    }
  }

  return {
    config: undefined,
    dialect: dialectSetting,
    policy: policySetting,
    apiKey: undefined,
    source: "settings-default",
    configPath: undefined,
  };
}

async function tryLoadFromPath(
  filePath: string,
  fallbackDialect: DialectPreference,
  fallbackPolicy: LintPolicy,
  deps: LoaderDeps
): Promise<ResolvedConfig | undefined> {
  let raw: string;
  try {
    const bytes = await deps.readFile(vscode.Uri.file(filePath));
    raw = decoder.decode(bytes);
  } catch {
    return undefined;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    deps.log(`Failed to parse ${filePath}: ${message}`);
    return undefined;
  }

  const result = parsePapiaConfig(parsed);
  if (!result.ok) {
    const issueSummary = result.issues
      .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("; ");
    deps.log(`Invalid papia.config.json at ${filePath}: ${issueSummary}`);
    return undefined;
  }

  const config = result.value;
  const apiKey = await resolveApiKey(config, { getEnv: deps.getEnv });

  // `papia.config.json` is canonical for each policy flag: the file's value
  // wins over the VS Code setting; when the file is silent on a flag, the
  // setting fills the gap.
  const policy: LintPolicy = {
    strictSpec: config.alupec?.strictSpec ?? fallbackPolicy.strictSpec,
  };

  return {
    config,
    dialect: fallbackDialect,
    policy,
    apiKey,
    source: "config-file",
    configPath: filePath,
  };
}
