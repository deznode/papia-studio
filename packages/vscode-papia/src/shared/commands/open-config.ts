import * as vscode from "vscode";
import { DEFAULT_GEMINI_MODEL } from "@papia/llm-core";
import type { PapiaConfig } from "@papia/text-core";

const CONFIG_FILENAME = "papia.config.json";

/**
 * Default `papia.config.json` written by `papia.openConfig` when no file
 * exists in the workspace root.
 *
 * The literal here MUST validate against `papiaConfigSchema` (strict mode).
 * `dialect` is intentionally omitted — the schema does not include it; dialect
 * comes from the `papia.alupec.dialect` VS Code setting (per Wave 2 confession on
 * config-loader scope).
 */
export const DEFAULT_CONFIG_TEMPLATE: PapiaConfig = {
  version: 1,
  aiProvider: "google",
  aiModel: DEFAULT_GEMINI_MODEL,
  apiKey: { envVar: "GOOGLE_GENERATIVE_AI_API_KEY" },
};

export interface OpenConfigDeps {
  getWorkspaceFolder: () => vscode.WorkspaceFolder | undefined;
  fileExists: (uri: vscode.Uri) => Promise<boolean>;
  writeFile: (uri: vscode.Uri, content: Uint8Array) => Promise<void>;
  openTextDocument: (uri: vscode.Uri) => Promise<vscode.TextDocument>;
  showTextDocument: (doc: vscode.TextDocument) => Promise<unknown>;
  showInfo: (message: string) => void;
  showWarning: (message: string) => void;
  showError: (message: string) => void;
  /** Returns true when the user wants the file scaffolded. */
  confirm: (prompt: string) => Promise<boolean>;
  log: (message: string) => void;
}

/**
 * `papia.openConfig` runtime: open existing `papia.config.json` or scaffold a
 * fresh one with the env-var API-key fallback. No-ops with an error toast when
 * the user has no workspace folder open.
 */
export async function runOpenConfig(deps: OpenConfigDeps): Promise<void> {
  const folder = deps.getWorkspaceFolder();
  if (!folder) {
    deps.showError(
      "Papia: Open a workspace folder before creating papia.config.json."
    );
    return;
  }

  const configUri = vscode.Uri.file(
    joinPath(folder.uri.fsPath, CONFIG_FILENAME)
  );
  const exists = await deps.fileExists(configUri);
  if (!exists) {
    const proceed = await deps.confirm(
      `papia.config.json not found in workspace root. Create one with default settings?`
    );
    if (!proceed) return;
    const encoded = new TextEncoder().encode(
      `${JSON.stringify(DEFAULT_CONFIG_TEMPLATE, null, 2)}\n`
    );
    await deps.writeFile(configUri, encoded);
    deps.log(`Papia Studio: Scaffolded ${configUri.fsPath}.`);
  }

  const doc = await deps.openTextDocument(configUri);
  await deps.showTextDocument(doc);
}

function joinPath(base: string, name: string): string {
  if (base.endsWith("/") || base.endsWith("\\")) return `${base}${name}`;
  return `${base}/${name}`;
}
