import * as vscode from 'vscode';
import type { AlupecDiagnostic } from '../adapters/diagnostic-adapter.js';

export interface FixAllDeps {
  getActiveEditor: () => { document: vscode.TextDocument } | undefined;
  /** Reads the alupec collection's diagnostics for a uri. */
  getDiagnostics: (uri: vscode.Uri) => readonly vscode.Diagnostic[];
  applyEdit: (edit: vscode.WorkspaceEdit) => Promise<boolean>;
  showInfo: (message: string) => void;
}

/**
 * Build a single `WorkspaceEdit` containing every engine-fixable ALUPEC
 * diagnostic in `collection` for the active document. Diagnostics are skipped
 * silently when:
 *  - source is not `"alupec"`
 *  - no `alupecAnnotation` stash on the diagnostic
 *  - annotation lacks `data.expected` (suggest-only)
 *  - document text at the range no longer matches `annotation.data.found` (drift)
 *
 * Returning a single `WorkspaceEdit` is intentional — applying it via
 * `vscode.workspace.applyEdit` produces ONE undo step that reverts every fix.
 */
export function buildFixAllEdit(
  document: vscode.TextDocument,
  collection: vscode.DiagnosticCollection,
): vscode.WorkspaceEdit {
  const edit = new vscode.WorkspaceEdit();
  const diagnostics = collection.get(document.uri) ?? [];
  for (const diagnostic of diagnostics) {
    if (diagnostic.source !== 'alupec') continue;
    const annotation = (diagnostic as AlupecDiagnostic).alupecAnnotation;
    if (!annotation) continue;

    const expected = annotation.data?.expected;
    const found = annotation.data?.found;
    if (typeof expected !== 'string' || typeof found !== 'string') continue;

    const currentText = document.getText(diagnostic.range);
    if (currentText !== found) continue;

    edit.replace(document.uri, diagnostic.range, expected);
  }
  return edit;
}

/**
 * Runtime entry for the `alupec.fix` command. Pure logic + DI sinks so the
 * command can be exercised without launching VS Code.
 */
export async function fixAll(deps: FixAllDeps): Promise<void> {
  const editor = deps.getActiveEditor();
  if (!editor) {
    deps.showInfo('ALUPEC: No active editor to fix.');
    return;
  }

  const document = editor.document;
  const diagnostics = deps.getDiagnostics(document.uri);
  const edit = buildEditFromDiagnostics(document, diagnostics);
  if (edit.size === 0) {
    deps.showInfo('ALUPEC: No fixable diagnostics in this file.');
    return;
  }

  await deps.applyEdit(edit);
}

function buildEditFromDiagnostics(
  document: vscode.TextDocument,
  diagnostics: readonly vscode.Diagnostic[],
): vscode.WorkspaceEdit {
  const edit = new vscode.WorkspaceEdit();
  for (const diagnostic of diagnostics) {
    if (diagnostic.source !== 'alupec') continue;
    const annotation = (diagnostic as AlupecDiagnostic).alupecAnnotation;
    if (!annotation) continue;
    const expected = annotation.data?.expected;
    const found = annotation.data?.found;
    if (typeof expected !== 'string' || typeof found !== 'string') continue;
    const currentText = document.getText(diagnostic.range);
    if (currentText !== found) continue;
    edit.replace(document.uri, diagnostic.range, expected);
  }
  return edit;
}
