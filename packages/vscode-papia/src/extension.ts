import * as vscode from 'vscode';
import type { DialectPreference, ProjectGlossary } from '@papia/text-core';
import { suggest as llmSuggest } from '@papia/llm-core';
import { registerLintActive } from './commands/lint-active.js';
import { fixAll } from './commands/fix-all.js';
import { runSuggest, type SuggestRunArgs } from './commands/suggest.js';
import { runSelectDialect } from './commands/select-dialect.js';
import { runOpenConfig } from './commands/open-config.js';
import { runLintWorkspace } from './commands/lint-workspace.js';
import { AlupecCodeActionProvider } from './adapters/code-action-provider.js';
import { attachStatusBar, type ConfigSource as StatusBarConfigSource } from './ui/status-bar.js';
import { loadConfig, type ResolvedConfig } from './config/loader.js';
import {
  createWorkspaceGlossaryWatcher,
  loadWorkspaceGlossary,
} from './workspace-config.js';
import { isKrioluTextDocument, type DetectionMode } from './utils/kriolu-detection.js';

let outputChannel: vscode.OutputChannel | undefined;
let collection: vscode.DiagnosticCollection | undefined;

const SETTINGS_SECTION = 'alupec';
const SUPPORTED_LANGUAGES = ['markdown', 'mdx'] as const;

export async function activate(context: vscode.ExtensionContext): Promise<void> {
  outputChannel = vscode.window.createOutputChannel('ALUPEC');
  collection = vscode.languages.createDiagnosticCollection('alupec');
  context.subscriptions.push(outputChannel, collection);

  outputChannel.appendLine('ALUPEC extension activated');

  const folder = vscode.workspace.workspaceFolders?.[0];
  let resolved = await loadConfig(folder, {
    readFile: (uri) => Promise.resolve(vscode.workspace.fs.readFile(uri)).then((v) => v as Uint8Array),
    getEnv: (name) => process.env[name],
    log: (msg) => outputChannel?.appendLine(msg),
  });

  outputChannel.appendLine(
    `Config: source=${resolved.source} dialect=${resolved.dialect} apiKey=${resolved.apiKey ? '<resolved>' : '<none>'}`,
  );

  // Spec 036 W5 — load `papia.glossary.json` (if present) from the first
  // workspace folder. The watcher is wired below, after `lintActive` exists
  // so its `relintAll()` callback can refresh diagnostics on hot-reload.
  const glossaryDeps = {
    readFile: (uri: vscode.Uri): Promise<Uint8Array> =>
      Promise.resolve(vscode.workspace.fs.readFile(uri)).then((v) => v as Uint8Array),
    log: (msg: string): void => outputChannel?.appendLine(msg),
    createFileSystemWatcher: (pattern: vscode.RelativePattern) =>
      vscode.workspace.createFileSystemWatcher(pattern),
  };
  let workspaceGlossary: ProjectGlossary | null = await loadWorkspaceGlossary(
    folder,
    glossaryDeps,
  );
  outputChannel.appendLine(
    `Glossary: ${workspaceGlossary ? `${workspaceGlossary.entries.length} entries` : '<none>'}`,
  );

  const debounceMs = vscode.workspace
    .getConfiguration(SETTINGS_SECTION)
    .get<number>('debounceMs', 300);

  const lintActive = registerLintActive(collection, {
    debounceMs,
    resolveOptions: (doc) => ({
      ...readLintOptions(resolved.dialect),
      strictSpec: readStrictSpec(resolved),
      glossary: workspaceGlossary?.entries,
      source: doc.getText(),
    }),
    resolveDetectionMode: () => readDetectionMode(),
  });
  context.subscriptions.push(lintActive);

  const glossaryWatcher = createWorkspaceGlossaryWatcher(
    folder,
    (next) => {
      workspaceGlossary = next;
      outputChannel?.appendLine(
        `Glossary reloaded: ${next ? `${next.entries.length} entries` : '<none>'}`,
      );
      lintActive.relintAll();
    },
    glossaryDeps,
  );
  context.subscriptions.push(glossaryWatcher);

  // T-15: Code action provider — engine fixes + LLM suggest routing.
  const codeActionProvider = new AlupecCodeActionProvider({
    isLLMSuggestEnabled: () =>
      vscode.workspace
        .getConfiguration(SETTINGS_SECTION)
        .get<boolean>('enableLLMSuggest', true) ?? true,
  });
  for (const language of SUPPORTED_LANGUAGES) {
    context.subscriptions.push(
      vscode.languages.registerCodeActionsProvider(
        { language, scheme: 'file' },
        codeActionProvider,
        { providedCodeActionKinds: AlupecCodeActionProvider.providedCodeActionKinds },
      ),
    );
  }

  // alupec.lint — manual re-lint of the active editor.
  context.subscriptions.push(
    vscode.commands.registerCommand('alupec.lint', () => {
      const editor = vscode.window.activeTextEditor;
      if (!editor) return;
      const doc = editor.document;
      if (doc.languageId !== 'markdown' && doc.languageId !== 'mdx') return;
      if (!isKrioluTextDocument(doc, readDetectionMode())) {
        collection?.delete(doc.uri);
        return;
      }
      const opts = readLintOptions(resolved.dialect);
      const strictSpec = readStrictSpec(resolved);
      void import('./commands/lint-active.js').then(({ lintText }) => {
        const isMdx = doc.languageId === 'mdx';
        const diagnostics = lintText(doc.getText(), { isMdx, ...opts, strictSpec });
        collection?.set(doc.uri, diagnostics);
      });
    }),
  );

  // T-16: alupec.fix — apply all engine fixes in active editor as one undo step.
  context.subscriptions.push(
    vscode.commands.registerCommand('alupec.fix', async () =>
      fixAll({
        getActiveEditor: () => vscode.window.activeTextEditor,
        getDiagnostics: (uri) => collection?.get(uri) ?? [],
        applyEdit: (edit) => Promise.resolve(vscode.workspace.applyEdit(edit)),
        showInfo: (msg) => void vscode.window.showInformationMessage(msg),
      }),
    ),
  );

  // T-17: alupec.suggest — LLM-backed replacement suggestions.
  context.subscriptions.push(
    vscode.commands.registerCommand('alupec.suggest', async (args: SuggestRunArgs) =>
      runSuggest(args, {
        resolveConfig: async () => {
          const fresh = await loadConfig(vscode.workspace.workspaceFolders?.[0], {
            readFile: (uri) => Promise.resolve(vscode.workspace.fs.readFile(uri)).then((v) => v as Uint8Array),
            getEnv: (name) => process.env[name],
            log: (msg) => outputChannel?.appendLine(msg),
          });
          const settings = vscode.workspace.getConfiguration(SETTINGS_SECTION);
          const dialect = (settings.get<string>('dialect', fresh.dialect) ?? fresh.dialect) as DialectPreference;
          return {
            apiKey: fresh.apiKey,
            dialect,
            model: fresh.config?.aiModel,
          };
        },
        callSuggest: (opts) => llmSuggest(opts),
        showQuickPick: (items, options) => Promise.resolve(vscode.window.showQuickPick(items, options)),
        showError: (msg) => void vscode.window.showErrorMessage(msg),
        showInfo: (msg) => void vscode.window.showInformationMessage(msg),
        applyEdit: (edit) => Promise.resolve(vscode.workspace.applyEdit(edit)),
        getCurrentText: async (uri, range) => {
          try {
            const doc = await vscode.workspace.openTextDocument(uri);
            return doc.getText(range);
          } catch {
            return undefined;
          }
        },
        withProgress: (options, task) => Promise.resolve(vscode.window.withProgress(options, task)),
        log: (msg) => outputChannel?.appendLine(msg),
      }),
    ),
  );

  // T-18: alupec.selectDialect — pick dialect + scope, persist, relint.
  context.subscriptions.push(
    vscode.commands.registerCommand('alupec.selectDialect', async () =>
      runSelectDialect({
        showQuickPick: (items, options) => Promise.resolve(vscode.window.showQuickPick(items, options)),
        updateConfig: (key, value, target) =>
          Promise.resolve(
            vscode.workspace.getConfiguration(SETTINGS_SECTION).update(key, value, target),
          ),
        hasWorkspaceFolder: () => Boolean(vscode.workspace.workspaceFolders?.length),
        relintOpenDocuments: () => lintActive.relintAll(),
        showInfo: (msg) => void vscode.window.showInformationMessage(msg),
        log: (msg) => outputChannel?.appendLine(msg),
      }),
    ),
  );

  // T-19: alupec.openConfig — open or scaffold papia.config.json.
  context.subscriptions.push(
    vscode.commands.registerCommand('alupec.openConfig', async () =>
      runOpenConfig({
        getWorkspaceFolder: () => vscode.workspace.workspaceFolders?.[0],
        fileExists: async (uri) => {
          try {
            await vscode.workspace.fs.stat(uri);
            return true;
          } catch {
            return false;
          }
        },
        writeFile: (uri, content) => Promise.resolve(vscode.workspace.fs.writeFile(uri, content)),
        openTextDocument: (uri) => Promise.resolve(vscode.workspace.openTextDocument(uri)),
        showTextDocument: (doc) => Promise.resolve(vscode.window.showTextDocument(doc)),
        showInfo: (msg) => void vscode.window.showInformationMessage(msg),
        showWarning: (msg) => void vscode.window.showWarningMessage(msg),
        showError: (msg) => void vscode.window.showErrorMessage(msg),
        confirm: async (prompt) => {
          const choice = await vscode.window.showInformationMessage(prompt, 'Create', 'Cancel');
          return choice === 'Create';
        },
        log: (msg) => outputChannel?.appendLine(msg),
      }),
    ),
  );

  // T-21: alupec.lintWorkspace — lint every .md/.mdx in the workspace.
  context.subscriptions.push(
    vscode.commands.registerCommand('alupec.lintWorkspace', async () => {
      const settings = vscode.workspace.getConfiguration(SETTINGS_SECTION);
      const concurrency = settings.get<number>('lintWorkspaceConcurrency', 4) ?? 4;
      const opts = readLintOptions(resolved.dialect);
      await runLintWorkspace({
        concurrency,
        dialect: opts.dialect,
        treatWarningsAsErrors: opts.treatWarningsAsErrors,
        strictSpec: readStrictSpec(resolved),
        ...(workspaceGlossary !== null && {
          glossary: workspaceGlossary.entries,
        }),
        resolveDetectionMode: () => readDetectionMode(),
        findFiles: (include, exclude) =>
          Promise.resolve(vscode.workspace.findFiles(include, exclude)).then((u) => [...u]),
        readFile: (uri) =>
          Promise.resolve(vscode.workspace.fs.readFile(uri)).then((v) => v as Uint8Array),
        setDiagnostics: (uri, diagnostics) => collection?.set(uri, diagnostics),
        withProgress: (options, task) => Promise.resolve(vscode.window.withProgress(options, task)),
        showInfo: (msg) => void vscode.window.showInformationMessage(msg),
        showWarning: (msg) => void vscode.window.showWarningMessage(msg),
        log: (msg) => outputChannel?.appendLine(msg),
      });
    }),
  );

  // T-22: status bar — `$(icon) ALUPEC: N errors, M warnings · dialect · source`.
  context.subscriptions.push(
    attachStatusBar({
      getDiagnostics: (uri) => collection?.get(uri) ?? [],
      getSnapshotState: () => {
        const settings = vscode.workspace.getConfiguration(SETTINGS_SECTION);
        const dialect = (settings.get<string>('dialect', resolved.dialect) ?? resolved.dialect) as DialectPreference;
        return { dialect, configSource: resolved.source as StatusBarConfigSource };
      },
      isKrioluActive: () => {
        const editor = vscode.window.activeTextEditor;
        if (!editor) return false;
        return isKrioluTextDocument(editor.document, readDetectionMode());
      },
    }),
  );

  // Re-lint open documents whenever ALUPEC settings change so dialect/threshold
  // toggles take effect without needing a manual edit. Also re-resolve the
  // config when alupec.configPath flips so workspace-lint + status-bar pick
  // up the new source label.
  context.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration(async (event) => {
      if (!event.affectsConfiguration(SETTINGS_SECTION)) return;
      lintActive.relintAll();
      if (event.affectsConfiguration(`${SETTINGS_SECTION}.configPath`)) {
        resolved = await loadConfig(vscode.workspace.workspaceFolders?.[0], {
          readFile: (uri) =>
            Promise.resolve(vscode.workspace.fs.readFile(uri)).then((v) => v as Uint8Array),
          getEnv: (name) => process.env[name],
          log: (msg) => outputChannel?.appendLine(msg),
        });
      }
    }),
  );
}

function readLintOptions(fallbackDialect: DialectPreference): {
  dialect: DialectPreference;
  treatWarningsAsErrors: boolean;
} {
  const settings = vscode.workspace.getConfiguration(SETTINGS_SECTION);
  const dialect = (settings.get<string>('dialect', fallbackDialect) ?? fallbackDialect) as DialectPreference;
  const treatWarningsAsErrors = settings.get<boolean>('treatWarningsAsErrors', false);
  return { dialect, treatWarningsAsErrors };
}

function readDetectionMode(): DetectionMode {
  const value = vscode.workspace
    .getConfiguration(SETTINGS_SECTION)
    .get<string>('detectKriolu', 'auto');
  return value === 'always' || value === 'never' ? value : 'auto';
}

/**
 * Resolve `alupec.strictSpec` per spec 038-alupec-and-rule.
 *
 * `papia.config.json` is canonical: when the file specifies `alupec.strictSpec`
 * (true or false), it wins over the VS Code setting. When the file is silent,
 * the VS Code setting fills in. Default `false`.
 *
 * Read fresh per lint cycle so toggling the VS Code setting takes effect
 * immediately, without needing to re-resolve the workspace config.
 */
function readStrictSpec(resolved: ResolvedConfig): boolean {
  const fromFile = resolved.config?.alupec?.strictSpec;
  if (fromFile !== undefined) return fromFile;
  return (
    vscode.workspace
      .getConfiguration(SETTINGS_SECTION)
      .get<boolean>('strictSpec', resolved.strictSpec) ?? resolved.strictSpec
  );
}

export function deactivate(): void {
  collection?.dispose();
  collection = undefined;
  outputChannel?.dispose();
  outputChannel = undefined;
}
