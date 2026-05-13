import * as vscode from 'vscode';

export interface CspellCodeActionProviderDeps {
  /** True iff the active document should be treated as Kriolu (per existing kriolu-detection). */
  isKriolu: (document: vscode.TextDocument) => boolean;
  /** True iff `cSpell.addIgnoreWordToDocumentDictionary` is registered. */
  isIgnoreCommandAvailable: () => boolean;
}

/**
 * Quick-fix actions for `cSpell`-sourced unknown-word diagnostics on Kriolu-
 * detected files. Mirrors `AlupecCodeActionProvider`; emits up to three actions:
 *
 *   1. "Add to project vocabulary"       → `alupec.addToVocabulary`
 *   2. "Suggest for Kriolu dictionary"   → `alupec.suggestUpstream`
 *   3. "Ignore here only"                → `alupec.ignoreCspellHere`   (omitted if cSpell command unavailable)
 *
 * The first action is marked `isPreferred` (default lightbulb pick).
 */
export class CspellCodeActionProvider implements vscode.CodeActionProvider {
  static readonly providedCodeActionKinds = [vscode.CodeActionKind.QuickFix];

  constructor(private readonly deps: CspellCodeActionProviderDeps) {}

  provideCodeActions(
    document: vscode.TextDocument,
    _range: vscode.Range | vscode.Selection,
    context: vscode.CodeActionContext,
  ): vscode.CodeAction[] {
    if (!this.deps.isKriolu(document)) return [];
    const ignoreAvailable = this.deps.isIgnoreCommandAvailable();
    const actions: vscode.CodeAction[] = [];

    for (const diagnostic of context.diagnostics) {
      if (diagnostic.source !== 'cSpell') continue;
      const word = document.getText(diagnostic.range);
      if (!word) continue;
      const line = diagnostic.range.start.line;

      actions.push(buildAddAction(document, diagnostic, word));
      actions.push(buildSuggestAction(document, diagnostic, word, line));
      if (ignoreAvailable) {
        actions.push(buildIgnoreAction(document, diagnostic, word));
      }
    }

    return actions;
  }
}

function buildAddAction(
  document: vscode.TextDocument,
  diagnostic: vscode.Diagnostic,
  word: string,
): vscode.CodeAction {
  const action = new vscode.CodeAction(
    `Add "${truncate(word)}" to project vocabulary`,
    vscode.CodeActionKind.QuickFix,
  );
  action.diagnostics = [diagnostic];
  action.isPreferred = true;
  action.command = {
    command: 'alupec.addToVocabulary',
    title: 'ALUPEC: Add Word to Project Vocabulary',
    arguments: [document.uri, word],
  };
  return action;
}

function buildSuggestAction(
  document: vscode.TextDocument,
  diagnostic: vscode.Diagnostic,
  word: string,
  line: number,
): vscode.CodeAction {
  const action = new vscode.CodeAction(
    `Suggest "${truncate(word)}" for Kriolu dictionary`,
    vscode.CodeActionKind.QuickFix,
  );
  action.diagnostics = [diagnostic];
  action.command = {
    command: 'alupec.suggestUpstream',
    title: 'ALUPEC: Suggest Word for Kriolu Dictionary',
    arguments: [document.uri, word, line],
  };
  return action;
}

function buildIgnoreAction(
  document: vscode.TextDocument,
  diagnostic: vscode.Diagnostic,
  word: string,
): vscode.CodeAction {
  const action = new vscode.CodeAction(
    `Ignore here only: "${truncate(word)}"`,
    vscode.CodeActionKind.QuickFix,
  );
  action.diagnostics = [diagnostic];
  action.command = {
    command: 'alupec.ignoreCspellHere',
    title: 'ALUPEC: Ignore cSpell Word Here',
    arguments: [document.uri, word, diagnostic.range],
  };
  return action;
}

function truncate(s: string, max = 24): string {
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}
