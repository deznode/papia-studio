import * as vscode from "vscode";
import type { DialectPreference } from "@papia/text-core";

const DIALECTS: ReadonlyArray<{
  label: DialectPreference;
  description: string;
}> = [
  { label: "general", description: "Pan-Kriolu (default)" },
  {
    label: "sotavento",
    description: "Leeward Islands (Santiago, Fogo, Brava, Maio)",
  },
  {
    label: "barlavento",
    description: "Windward Islands (São Vicente, Santo Antão, …)",
  },
];

interface DialectQuickPickItem extends vscode.QuickPickItem {
  label: DialectPreference;
}

interface ScopeQuickPickItem extends vscode.QuickPickItem {
  target: vscode.ConfigurationTarget;
}

export interface SelectDialectDeps {
  showQuickPick: <T extends vscode.QuickPickItem>(
    items: T[],
    options?: vscode.QuickPickOptions
  ) => Promise<T | undefined>;
  updateConfig: (
    key: string,
    value: unknown,
    target: vscode.ConfigurationTarget | boolean | undefined
  ) => Promise<void>;
  hasWorkspaceFolder: () => boolean;
  relintOpenDocuments: () => void;
  showInfo: (message: string) => void;
  log: (message: string) => void;
}

/**
 * `papia.selectDialect` runtime: pick dialect → pick scope → persist setting →
 * relint open `.md`/`.mdx` documents so the new dialect takes effect immediately.
 *
 * Scope handling:
 *  - When a workspace folder is open: offer Workspace (default) + User scopes.
 *  - When no workspace folder: only offer User scope (Workspace.update would
 *    silently fail or persist to a non-existent target).
 */
export async function runSelectDialect(deps: SelectDialectDeps): Promise<void> {
  const dialectItems: DialectQuickPickItem[] = DIALECTS.map((d) => ({
    label: d.label,
    description: d.description,
  }));

  const dialectPick = await deps.showQuickPick(dialectItems, {
    placeHolder: "Papia: select active ALUPEC dialect",
  });
  if (!dialectPick) return;

  const scopeItems: ScopeQuickPickItem[] = [];
  if (deps.hasWorkspaceFolder()) {
    scopeItems.push({
      label: "Workspace",
      description: "Apply to this workspace only",
      target: vscode.ConfigurationTarget.Workspace,
    });
  }
  scopeItems.push({
    label: "User",
    description: "Apply globally for this user",
    target: vscode.ConfigurationTarget.Global,
  });

  const scopePick = await deps.showQuickPick(scopeItems, {
    placeHolder: `Apply "${dialectPick.label}" where?`,
  });
  if (!scopePick) return;

  await deps.updateConfig(
    "alupec.dialect",
    dialectPick.label,
    scopePick.target
  );
  deps.log(
    `Papia: ALUPEC dialect set to "${dialectPick.label}" (scope: ${scopePick.label}). Re-linting open documents…`
  );
  deps.relintOpenDocuments();
  deps.showInfo(
    `Papia: ALUPEC dialect ${dialectPick.label} (${scopePick.label.toLowerCase()})`
  );
}
