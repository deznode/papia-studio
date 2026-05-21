import * as path from "node:path";
import * as vscode from "vscode";

export type PackageManager = "pnpm" | "yarn" | "npm" | "bun";

export interface PackageManagerDeps {
  /** `vscode.workspace.fs.stat` shim — throws when the path doesn't exist. */
  stat: (uri: vscode.Uri) => Promise<{ size: number; type: number }>;
}

const LOCKFILE_PRIORITY: ReadonlyArray<{ file: string; pm: PackageManager }> = [
  { file: "pnpm-lock.yaml", pm: "pnpm" },
  { file: "yarn.lock", pm: "yarn" },
  { file: "package-lock.json", pm: "npm" },
  { file: "bun.lockb", pm: "bun" },
];

/**
 * Detect the workspace's package manager from lockfile presence. Probes in
 * priority order; returns the first match or `null` if none are found.
 *
 * Lockfile priority: pnpm > yarn > npm > bun. The order matches what the
 * Papia monorepo uses (pnpm) and falls through to the most common alternatives.
 */
export async function detectPackageManager(
  folder: vscode.WorkspaceFolder,
  deps: PackageManagerDeps
): Promise<PackageManager | null> {
  for (const { file, pm } of LOCKFILE_PRIORITY) {
    const candidate = vscode.Uri.file(path.join(folder.uri.fsPath, file));
    try {
      await deps.stat(candidate);
      return pm;
    } catch {
      // File missing; keep probing.
    }
  }
  return null;
}

/**
 * Build the argv for installing a package via the chosen package manager.
 *
 * Returned form is suitable for `child_process.spawn(argv[0], argv.slice(1))`.
 */
export function installCommand(
  pm: PackageManager,
  pkg: string,
  asDev: boolean
): string[] {
  switch (pm) {
    case "pnpm":
      return asDev ? ["pnpm", "add", "--save-dev", pkg] : ["pnpm", "add", pkg];
    case "yarn":
      return asDev ? ["yarn", "add", "--dev", pkg] : ["yarn", "add", pkg];
    case "npm":
      return asDev
        ? ["npm", "install", "--save-dev", pkg]
        : ["npm", "install", pkg];
    case "bun":
      return asDev ? ["bun", "add", "--dev", pkg] : ["bun", "add", pkg];
  }
}
