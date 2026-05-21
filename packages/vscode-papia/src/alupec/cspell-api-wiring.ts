import * as vscode from "vscode";
import { describeError } from "../shared/utils/describe-error.js";

const CSPELL_EXTENSION_ID = "streetsidesoftware.code-spell-checker";
const BUNDLED_CONFIG_PATH = "dist/cspell-ext.json";
const FALLBACK_TOAST_KEY = "alupec.cspellApiFallbackToastShown";

const FALLBACK_MESSAGE =
  "ALUPEC: Could not auto-wire the Kriolu dictionary into cSpell (extension API unavailable). " +
  'Run "ALUPEC: Set Up cSpell for CLI/CI" if you also want CLI support, or report this on GitHub.';

interface CodeSpellCheckerExtensionApi {
  registerConfig?: (path: string) => Promise<void> | void;
}

export interface WireCspellKeaDeps {
  /** Lookup a VS Code extension by ID. */
  getExtension: (id: string) => vscode.Extension<unknown> | undefined;
  /** Show an informational toast (no action buttons needed). */
  showInfoToast: (message: string) => Thenable<string | undefined>;
  /** WorkspaceState accessor for the one-time toast flag. */
  workspaceState: {
    get: <T>(key: string) => T | undefined;
    update: (key: string, value: unknown) => Thenable<void> | Promise<void>;
  };
  /** Resolve an extension-relative path to an absolute filesystem path. */
  asAbsolutePath: (relPath: string) => string;
  /** Log line writer (typically the ALUPEC output channel). */
  log: (message: string) => void;
}

/**
 * Register the bundled Kriolu cSpell dictionary with
 * `streetsidesoftware.code-spell-checker` via its `registerConfig()` API.
 *
 * Returns `true` on success, `false` on any failure mode. Never throws.
 *
 * Fallback contract per ADR-0016 §4:
 *  - cSpell extension missing → log only (the legacy setup-prompt path
 *    already surfaces a notification via `hasCspellExtension()`).
 *  - cSpell installed but `registerConfig` is not a function, OR the call
 *    throws → log warning + show one-time per-workspace toast pointing the
 *    user at the legacy "Set Up cSpell for CLI/CI" command.
 *  - Activation MUST continue regardless — Kriolu linting must never be
 *    blocked by a cSpell wiring failure.
 */
export async function wireCspellKea(deps: WireCspellKeaDeps): Promise<boolean> {
  const cspellExt = deps.getExtension(CSPELL_EXTENSION_ID);
  if (!cspellExt) {
    deps.log(
      "cspell-api-wiring: cSpell extension not present, skipping registerConfig"
    );
    return false;
  }

  let api: CodeSpellCheckerExtensionApi | undefined;
  try {
    api = (await cspellExt.activate()) as
      | CodeSpellCheckerExtensionApi
      | undefined;
  } catch (err) {
    deps.log(
      `cspell-api-wiring: failed to activate cSpell extension: ${describeError(err)}`
    );
    await maybeShowFallbackToast(deps);
    return false;
  }

  if (typeof api?.registerConfig !== "function") {
    deps.log(
      "cspell-api-wiring: cSpell extension API does not expose registerConfig() — incompatible version?"
    );
    await maybeShowFallbackToast(deps);
    return false;
  }

  const configPath = deps.asAbsolutePath(BUNDLED_CONFIG_PATH);
  try {
    await api.registerConfig(configPath);
  } catch (err) {
    deps.log(
      `cspell-api-wiring: registerConfig(${configPath}) failed: ${describeError(err)}`
    );
    await maybeShowFallbackToast(deps);
    return false;
  }

  deps.log(
    `cspell-api-wiring: Kriolu dictionary registered with cSpell (${configPath})`
  );
  return true;
}

async function maybeShowFallbackToast(deps: WireCspellKeaDeps): Promise<void> {
  if (deps.workspaceState.get<boolean>(FALLBACK_TOAST_KEY) === true) return;
  await deps.workspaceState.update(FALLBACK_TOAST_KEY, true);
  void deps.showInfoToast(FALLBACK_MESSAGE);
}
