import * as vscode from "vscode";
import type { DialectPreference } from "@papia/text-core";

export type ConfigSource = "config-file" | "override-path" | "settings-default";

export interface StatusBarSnapshot {
  errorCount: number;
  warningCount: number;
  dialect: DialectPreference;
  configSource: ConfigSource;
  /** Visible only when an `.md` / `.mdx` editor is active. */
  visible: boolean;
}

export interface StatusBarRenderResult {
  text: string;
  tooltip: string;
}

const SUPPORTED_LANGUAGES = new Set(["markdown", "mdx"]);

/**
 * Pure formatter: turn a snapshot into the StatusBarItem `text` + `tooltip`.
 * Format follows FR-3:
 *   `$(alert) Papia: 3 errors, 1 warning · general · papia.config.json`
 * When counts are zero the icon swaps to the calmer `$(check)`.
 *
 * Exported for unit testing — `extension.ts` uses `attachStatusBar` (below).
 */
export function renderStatusBar(
  snapshot: StatusBarSnapshot
): StatusBarRenderResult {
  const { errorCount, warningCount, dialect, configSource } = snapshot;
  const sourceLabel = formatSource(configSource);

  let text: string;
  if (errorCount === 0 && warningCount === 0) {
    text = "Papia $(check)";
  } else {
    const parts: string[] = ["Papia"];
    if (errorCount > 0) parts.push(`$(error) ${errorCount}`);
    if (warningCount > 0) parts.push(`$(warning) ${warningCount}`);
    text = parts.join(" ");
  }

  return {
    text,
    tooltip: [
      `Papia: ALUPEC orthography lint`,
      `${errorCount} error${errorCount === 1 ? "" : "s"}, ${warningCount} warning${warningCount === 1 ? "" : "s"}`,
      `Dialect: ${dialect}`,
      `Config: ${sourceLabel}`,
      `Click to open Problems panel.`,
    ].join("\n"),
  };
}

function formatSource(source: ConfigSource): string {
  switch (source) {
    case "config-file":
      return "papia.config.json";
    case "override-path":
      return "custom path";
    case "settings-default":
      return "default settings";
  }
}

export function isSupportedEditorLanguage(
  languageId: string | undefined
): boolean {
  return languageId !== undefined && SUPPORTED_LANGUAGES.has(languageId);
}

export interface StatusBarItemLike {
  text: string;
  tooltip?: string | vscode.MarkdownString;
  command?: string | vscode.Command;
  show(): void;
  hide(): void;
  dispose(): void;
}

/**
 * Compute counts for the active editor's diagnostics, filtered to the alupec source.
 */
export function countAlupecDiagnostics(
  diagnostics: readonly vscode.Diagnostic[]
): { errorCount: number; warningCount: number } {
  let errorCount = 0;
  let warningCount = 0;
  for (const d of diagnostics) {
    if (d.source !== "alupec") continue;
    if (d.severity === vscode.DiagnosticSeverity.Error) errorCount++;
    else if (d.severity === vscode.DiagnosticSeverity.Warning) warningCount++;
  }
  return { errorCount, warningCount };
}

export interface StatusBarDeps {
  item: StatusBarItemLike;
  getActiveEditor: () =>
    | { document: { languageId: string; uri: vscode.Uri } }
    | undefined;
  getDiagnostics: (uri: vscode.Uri) => readonly vscode.Diagnostic[];
  /** Live read of the resolved dialect/config source. Re-evaluated on each refresh. */
  getSnapshotState: () => Pick<StatusBarSnapshot, "dialect" | "configSource">;
  /** Optional Kriolu detection predicate. When provided and returning false, the status bar hides even if the active editor is `.md`/`.mdx`. */
  isKrioluActive?: () => boolean;
}

/**
 * Compute and apply the current snapshot to the status bar item.
 * Hides the item entirely when the active editor is not `.md` / `.mdx`.
 */
export function refreshStatusBar(deps: StatusBarDeps): StatusBarSnapshot {
  const editor = deps.getActiveEditor();
  const krioluVisible = deps.isKrioluActive ? deps.isKrioluActive() : true;
  if (
    !editor ||
    !isSupportedEditorLanguage(editor.document.languageId) ||
    !krioluVisible
  ) {
    deps.item.hide();
    const stateBlank = deps.getSnapshotState();
    return {
      errorCount: 0,
      warningCount: 0,
      dialect: stateBlank.dialect,
      configSource: stateBlank.configSource,
      visible: false,
    };
  }
  const diagnostics = deps.getDiagnostics(editor.document.uri);
  const { errorCount, warningCount } = countAlupecDiagnostics(diagnostics);
  const state = deps.getSnapshotState();
  const snapshot: StatusBarSnapshot = {
    errorCount,
    warningCount,
    dialect: state.dialect,
    configSource: state.configSource,
    visible: true,
  };
  const rendered = renderStatusBar(snapshot);
  deps.item.text = rendered.text;
  deps.item.tooltip = rendered.tooltip;
  deps.item.show();
  return snapshot;
}

export interface AttachStatusBarOptions {
  /** Live read of the dialect + config source. Production wires this against `loader.ts` + settings. */
  getSnapshotState: () => Pick<StatusBarSnapshot, "dialect" | "configSource">;
  /** Read the alupec collection's diagnostics for a given uri. */
  getDiagnostics: (uri: vscode.Uri) => readonly vscode.Diagnostic[];
  /** Optional Kriolu detection predicate. When false, the status bar hides for the active document. */
  isKrioluActive?: () => boolean;
  /** Used in tests to swap the StatusBarItem factory. Defaults to `vscode.window.createStatusBarItem`. */
  createItem?: () => StatusBarItemLike;
}

/**
 * Wire the Papia Studio status bar item. Subscribes to active-editor and
 * diagnostic-change events, filters to the alupec source, and refreshes the
 * item. Returns a `Disposable` that tears down everything (item + listeners)
 * on extension deactivation.
 */
export function attachStatusBar(
  options: AttachStatusBarOptions
): vscode.Disposable {
  const item =
    options.createItem?.() ??
    (vscode.window.createStatusBarItem(
      vscode.StatusBarAlignment.Right,
      100
    ) as unknown as StatusBarItemLike);
  item.command = "workbench.actions.view.problems";

  const deps: StatusBarDeps = {
    item,
    getActiveEditor: () => {
      const editor = vscode.window.activeTextEditor;
      if (!editor) return undefined;
      return {
        document: {
          languageId: editor.document.languageId,
          uri: editor.document.uri,
        },
      };
    },
    getDiagnostics: options.getDiagnostics,
    getSnapshotState: options.getSnapshotState,
    isKrioluActive: options.isKrioluActive,
  };

  const subs: vscode.Disposable[] = [];
  subs.push(
    vscode.window.onDidChangeActiveTextEditor(() => refreshStatusBar(deps)),
    vscode.languages.onDidChangeDiagnostics(
      (event: { uris: readonly vscode.Uri[] }) => {
        const editor = vscode.window.activeTextEditor;
        if (!editor) return;
        const activeUri = editor.document.uri.toString();
        for (const uri of event.uris) {
          if (uri.toString() === activeUri) {
            refreshStatusBar(deps);
            return;
          }
        }
      }
    )
  );

  refreshStatusBar(deps);
  queueMicrotask(() => refreshStatusBar(deps));

  return {
    dispose: (): void => {
      for (const sub of subs) sub.dispose();
      item.dispose();
    },
  };
}
