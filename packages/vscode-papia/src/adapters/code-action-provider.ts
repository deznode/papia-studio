import * as vscode from 'vscode';
import type { Annotation } from '@papia/text-core';
import type { AlupecDiagnostic } from './diagnostic-adapter.js';

/**
 * Argument shape passed to the `alupec.suggest` command from the code action.
 * Kept as a plain object (not class) so `vscode.Command.arguments` serializes
 * across the extension/host boundary cleanly.
 */
export interface SuggestCommandArgs {
  uri: vscode.Uri;
  range: vscode.Range;
  /** The exact text the linter flagged (annotation.data.found). */
  word: string;
  /** Linter rule that fired. */
  ruleId: string;
  /** Original violation message — used as additional LLM context. */
  message: string;
  /** Suggested fix from the engine, when available — gives the LLM a starting hint. */
  expected?: string;
}

export interface CodeActionProviderDeps {
  /** Re-evaluated per call so settings changes take effect immediately. */
  isLLMSuggestEnabled: () => boolean;
}

/**
 * Provides quick-fix actions for ALUPEC diagnostics:
 * - Engine fix: when the annotation carries `data.expected` AND the document
 *   text at the diagnostic range still matches `data.found` (no drift),
 *   emit a `WorkspaceEdit.replace` action marked `isPreferred`.
 * - LLM suggest: when `alupec.enableLLMSuggest` is true, emit an action that
 *   defers to the `alupec.suggest` command (handler in `commands/suggest.ts`).
 */
export class AlupecCodeActionProvider implements vscode.CodeActionProvider {
  static readonly providedCodeActionKinds = [vscode.CodeActionKind.QuickFix];

  constructor(private readonly deps: CodeActionProviderDeps) {}

  provideCodeActions(
    document: vscode.TextDocument,
    _range: vscode.Range | vscode.Selection,
    context: vscode.CodeActionContext,
  ): vscode.CodeAction[] {
    const actions: vscode.CodeAction[] = [];
    const llmEnabled = this.deps.isLLMSuggestEnabled();

    for (const diagnostic of context.diagnostics) {
      if (diagnostic.source !== 'alupec') continue;
      const alupecDiag = diagnostic as AlupecDiagnostic;
      const annotation = alupecDiag.alupecAnnotation;
      if (!annotation) continue;

      const engineFix = buildEngineFix(document, alupecDiag, annotation);
      if (engineFix) actions.push(engineFix);

      if (llmEnabled) {
        actions.push(buildSuggestAction(document, alupecDiag, annotation));
      }
    }

    return actions;
  }
}

function buildEngineFix(
  document: vscode.TextDocument,
  diagnostic: AlupecDiagnostic,
  annotation: Annotation,
): vscode.CodeAction | undefined {
  const expected = annotation.data?.expected;
  const found = annotation.data?.found;
  if (typeof expected !== 'string' || typeof found !== 'string') return undefined;

  // Drift guard: if the document text at the diagnostic range no longer matches
  // `found`, the engine fix would corrupt content. Skip silently — the LLM
  // suggest action remains available as the safer alternative.
  const currentText = document.getText(diagnostic.range);
  if (currentText !== found) return undefined;

  const action = new vscode.CodeAction(
    `Fix: ${truncate(found)} → ${truncate(expected)}`,
    vscode.CodeActionKind.QuickFix,
  );
  action.diagnostics = [diagnostic];
  action.isPreferred = true;
  const edit = new vscode.WorkspaceEdit();
  edit.replace(document.uri, diagnostic.range, expected);
  action.edit = edit;
  return action;
}

function buildSuggestAction(
  document: vscode.TextDocument,
  diagnostic: AlupecDiagnostic,
  annotation: Annotation,
): vscode.CodeAction {
  const word = annotation.data?.found ?? document.getText(diagnostic.range);
  const args: SuggestCommandArgs = {
    uri: document.uri,
    range: diagnostic.range,
    word,
    ruleId: annotation.rule_id,
    message: annotation.message,
    expected: annotation.data?.expected,
  };
  const action = new vscode.CodeAction(
    `Suggest replacement for "${truncate(word)}"…`,
    vscode.CodeActionKind.QuickFix,
  );
  action.diagnostics = [diagnostic];
  action.command = {
    command: 'alupec.suggest',
    title: 'ALUPEC: Suggest Replacement',
    arguments: [args],
  };
  return action;
}

function truncate(s: string, max = 24): string {
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}
