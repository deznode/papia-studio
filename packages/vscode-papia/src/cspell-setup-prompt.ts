import * as vscode from 'vscode';
import type { CspellLocateResult } from './cspell-config-patcher.js';
import { hasCspellKeaImport, parseCspellConfig } from './cspell-config-patcher.js';
import type { PackageManager } from './package-manager.js';

export type CspellIntegrationSetting = 'auto' | 'never';

export interface SetupPromptDeps {
  /** Read `alupec.suggestCspellIntegration` setting. */
  getSetting: () => CspellIntegrationSetting;
  /** True iff `streetsidesoftware.code-spell-checker` is installed. */
  hasCspellExtension: () => boolean;
  /** Return the workspace folder when the active editor holds a Kriolu document; else undefined. */
  getActiveKrioluFolder: () => vscode.WorkspaceFolder | undefined;
  /** Locate the workspace's cSpell config file. */
  locateCspellConfig: (folder: vscode.WorkspaceFolder) => Promise<CspellLocateResult | null>;
  /** Read raw text of a cSpell config file (JSONC tolerated). */
  readCspellConfig: (uri: vscode.Uri) => Promise<string>;
  /** Show an info notification with action buttons; returns selected label or undefined. */
  showInfoNotification: (
    message: string,
    actions: readonly string[],
  ) => Promise<string | undefined>;
  /** Show a transient info toast, optionally with action buttons. */
  showInfoToast: (message: string, ...actions: string[]) => Promise<string | undefined>;
  /** Detect package manager via lockfile presence. */
  detectPackageManager: (folder: vscode.WorkspaceFolder) => Promise<PackageManager | null>;
  /** Check whether a package is already resolvable in node_modules. */
  hasNodeModule: (folder: vscode.WorkspaceFolder, pkg: string) => Promise<boolean>;
  /** Check whether a package.json exists at the workspace root. */
  hasPackageJson: (folder: vscode.WorkspaceFolder) => Promise<boolean>;
  /** Spawn the install command (argv) inside the workspace folder. */
  spawnInstall: (argv: string[], folder: vscode.WorkspaceFolder) => Promise<void>;
  /** Apply the .cspell.json patch (idempotent — append kea import). */
  applyCspellPatch: (folder: vscode.WorkspaceFolder) => Promise<{ changed: boolean }>;
  /** Invoke `vscode.commands.executeCommand`. */
  executeCommand: (command: string, ...args: unknown[]) => Promise<void>;
  /** Optional log channel. */
  log: (message: string) => void;
}

interface ExtensionContextLike {
  workspaceState: {
    get: <T>(key: string) => T | undefined;
    update: (key: string, value: unknown) => Thenable<void> | Promise<void>;
  };
}

const WORKSPACE_STATE_KEY = 'alupec.setupPromptDone';
const KEA_PACKAGE = '@papia/cspell-kea';

const NOTIFICATION_MESSAGE =
  'Silence cSpell false positives on Kriolu words? Wire @papia/cspell-kea into your workspace\'s .cspell.json.';
const NOTIFICATION_ACTIONS = ['Set up', 'Not now', "Don't show in this workspace"] as const;

/**
 * Show the one-time setup prompt when all of these guards hold:
 *  - setting `alupec.suggestCspellIntegration !== 'never'`
 *  - `workspaceState['alupec.setupPromptDone']` is not `true`
 *  - active editor has a Kriolu-detected document
 *  - `streetsidesoftware.code-spell-checker` is installed
 *  - `.cspell.json` (or sibling) doesn't already import `@papia/cspell-kea`
 *
 * Otherwise this is a no-op.
 */
export async function maybeShowSetupPrompt(
  context: ExtensionContextLike,
  deps: SetupPromptDeps,
): Promise<void> {
  if (deps.getSetting() === 'never') return;
  if (context.workspaceState.get<boolean>(WORKSPACE_STATE_KEY) === true) return;
  const folder = deps.getActiveKrioluFolder();
  if (!folder) return;
  if (!deps.hasCspellExtension()) return;

  // If a cSpell config already imports kea, nothing to do.
  const located = await deps.locateCspellConfig(folder);
  if (located) {
    try {
      const text = await deps.readCspellConfig(located.uri);
      const { config } = parseCspellConfig(text);
      if (hasCspellKeaImport(config)) return;
    } catch (err) {
      deps.log(`cspell-setup-prompt: failed to read ${located.filename}: ${describe(err)}`);
      // Fall through — surface the prompt anyway.
    }
  }

  const choice = await deps.showInfoNotification(NOTIFICATION_MESSAGE, NOTIFICATION_ACTIONS);

  if (choice === 'Set up') {
    await runSetup(folder, deps);
    return;
  }
  if (choice === "Don't show in this workspace") {
    await context.workspaceState.update(WORKSPACE_STATE_KEY, true);
    return;
  }
  // 'Not now' or dismissed (undefined) — no state mutation; re-fires next activation.
}

/**
 * Execute the setup flow against `folder`:
 *  1. Inspect: pm, node_modules, package.json.
 *  2. Install `@papia/cspell-kea` as devDep if missing (or bail with toast if no package.json).
 *  3. Apply `.cspell.json` patch (idempotent).
 *  4. Prompt user to reload window so cSpell re-reads the dictionary.
 *
 * Exposed directly so the `alupec.setupCspell` command-palette entry can call it
 * without re-running the pre-flight bail checks.
 */
export async function runSetup(
  folder: vscode.WorkspaceFolder,
  deps: SetupPromptDeps,
): Promise<void> {
  const hasKea = await deps.hasNodeModule(folder, KEA_PACKAGE);

  if (!hasKea) {
    const hasPkg = await deps.hasPackageJson(folder);
    if (!hasPkg) {
      await deps.showInfoToast(
        'ALUPEC: No package.json found. Run `npm i -g @papia/cspell-kea` (or equivalent) and re-run "ALUPEC: Set Up cSpell Integration".',
      );
      return;
    }
    const pm = (await deps.detectPackageManager(folder)) ?? 'npm';
    try {
      const argv = installArgv(pm);
      await deps.spawnInstall(argv, folder);
    } catch (err) {
      await deps.showInfoToast(
        `ALUPEC: Failed to install @papia/cspell-kea (${describe(err)}). Install it manually and re-run setup.`,
      );
      return;
    }
  }

  let patched: { changed: boolean };
  try {
    patched = await deps.applyCspellPatch(folder);
  } catch (err) {
    await deps.showInfoToast(
      `ALUPEC: Failed to patch .cspell.json (${describe(err)}). Add "@papia/cspell-kea/cspell-ext.json" to the import array manually.`,
    );
    return;
  }

  if (patched.changed) {
    const choice = await deps.showInfoToast(
      'cspell-kea wired. Reload window for cSpell to pick up the dictionary?',
      'Reload',
    );
    if (choice === 'Reload') {
      await deps.executeCommand('workbench.action.reloadWindow');
    }
  } else {
    await deps.showInfoToast('ALUPEC: cspell-kea was already wired. Nothing to do.');
  }
}

function installArgv(pm: PackageManager): string[] {
  switch (pm) {
    case 'pnpm':
      return ['pnpm', 'add', '--save-dev', KEA_PACKAGE];
    case 'yarn':
      return ['yarn', 'add', '--dev', KEA_PACKAGE];
    case 'npm':
      return ['npm', 'install', '--save-dev', KEA_PACKAGE];
    case 'bun':
      return ['bun', 'add', '--dev', KEA_PACKAGE];
  }
}

function describe(err: unknown): string {
  if (err instanceof Error) return err.message;
  return String(err);
}
