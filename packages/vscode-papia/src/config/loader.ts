import * as path from 'node:path';
import * as vscode from 'vscode';
import {
  parsePapiaConfig,
  resolveApiKey,
  type DialectPreference,
  type PapiaConfig,
} from '@papia/text-core';

export type ConfigSource = 'config-file' | 'override-path' | 'settings-default';

export interface ResolvedConfig {
  /** Parsed `papia.config.json` (undefined when only settings defaults applied). */
  config: PapiaConfig | undefined;
  /** Effective dialect — from config (if applicable) or from `alupec.dialect` setting. */
  dialect: DialectPreference;
  /**
   * Effective `alupec.strictSpec` at load time. `papia.config.json` is canonical
   * (`config.alupec.strictSpec`); falls back to the `alupec.strictSpec` VS Code
   * setting when the config file is silent or absent; default `false`.
   * Per spec 038-alupec-and-rule / ADR-0013.
   */
  strictSpec: boolean;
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
}

const SETTINGS_SECTION = 'alupec';
const DEFAULT_FILENAME = 'papia.config.json';

const decoder = new TextDecoder('utf-8');

/**
 * Resolve the active extension configuration for a workspace folder.
 *
 * Resolution order:
 *   1. `alupec.configPath` setting → load that file (override path)
 *   2. `<workspaceFolder>/papia.config.json` → load if present (config file)
 *   3. Otherwise return defaults backed by the `alupec.dialect` setting
 *
 * Parse failures DO NOT throw — they fall through to settings defaults and log
 * a warning to the supplied `log` sink.
 */
export async function loadConfig(
  workspaceFolder: vscode.WorkspaceFolder | undefined,
  deps: LoaderDeps,
): Promise<ResolvedConfig> {
  const settings = vscode.workspace.getConfiguration(SETTINGS_SECTION);
  const dialectSetting = (settings.get<string>('dialect', 'general') ?? 'general') as DialectPreference;
  const strictSpecSetting = settings.get<boolean>('strictSpec', false) ?? false;
  const overridePath = settings.get<string>('configPath', '') ?? '';

  if (overridePath.trim().length > 0) {
    const result = await tryLoadFromPath(overridePath, dialectSetting, strictSpecSetting, deps);
    if (result) {
      return { ...result, source: 'override-path' };
    }
    deps.log(`alupec.configPath="${overridePath}" did not yield a usable config — falling back to defaults.`);
  }

  if (workspaceFolder) {
    const candidate = path.join(workspaceFolder.uri.fsPath, DEFAULT_FILENAME);
    const result = await tryLoadFromPath(candidate, dialectSetting, strictSpecSetting, deps);
    if (result) {
      return { ...result, source: 'config-file' };
    }
  }

  return {
    config: undefined,
    dialect: dialectSetting,
    strictSpec: strictSpecSetting,
    apiKey: undefined,
    source: 'settings-default',
    configPath: undefined,
  };
}

async function tryLoadFromPath(
  filePath: string,
  fallbackDialect: DialectPreference,
  fallbackStrictSpec: boolean,
  deps: LoaderDeps,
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
      .map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('; ');
    deps.log(`Invalid papia.config.json at ${filePath}: ${issueSummary}`);
    return undefined;
  }

  const config = result.value;
  const apiKey = await resolveApiKey(config, { getEnv: deps.getEnv });

  // Per spec 038: `papia.config.json` is canonical for `alupec.strictSpec`.
  // The file's value wins over the VS Code setting; when the file is silent,
  // the setting fills the gap.
  const strictSpec = config.alupec?.strictSpec ?? fallbackStrictSpec;

  return {
    config,
    dialect: fallbackDialect,
    strictSpec,
    apiKey,
    source: 'config-file',
    configPath: filePath,
  };
}
