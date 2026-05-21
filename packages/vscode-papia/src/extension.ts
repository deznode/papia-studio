import * as path from "node:path";
import { spawn } from "node:child_process";
import * as vscode from "vscode";
import type {
  DialectPreference,
  LintPolicy,
  ProjectGlossary,
} from "@papia/text-core";
import { suggest as llmSuggest } from "@papia/llm-core";
import { registerLintActive } from "./commands/lint-active.js";
import { fixAll } from "./commands/fix-all.js";
import { runSuggest, type SuggestRunArgs } from "./commands/suggest.js";
import { runSelectDialect } from "./commands/select-dialect.js";
import { runOpenConfig } from "./commands/open-config.js";
import { runLintWorkspace } from "./commands/lint-workspace.js";
import { AlupecCodeActionProvider } from "./adapters/code-action-provider.js";
import { CspellCodeActionProvider } from "./adapters/cspell-code-action-provider.js";
import {
  applyCspellPatch,
  locateCspellConfig,
} from "./cspell-config-patcher.js";
import { detectPackageManager } from "./package-manager.js";
import { applyVocabularyEdit } from "./vocabulary-file.js";
import { buildUpstreamIssueUrl } from "./upstream-issue-url.js";
import {
  maybeShowSetupPrompt,
  runSetup,
  type CspellIntegrationSetting,
} from "./cspell-setup-prompt.js";
import { wireCspellKea } from "./cspell-api-wiring.js";
import {
  attachStatusBar,
  type ConfigSource as StatusBarConfigSource,
} from "./ui/status-bar.js";
import { loadConfig, type ResolvedConfig } from "./config/loader.js";
import {
  createWorkspaceGlossaryWatcher,
  loadWorkspaceGlossary,
} from "./workspace-config.js";
import {
  isKrioluTextDocument,
  type DetectionMode,
} from "./utils/kriolu-detection.js";
import { describeError } from "./utils/describe-error.js";

let outputChannel: vscode.OutputChannel | undefined;
let collection: vscode.DiagnosticCollection | undefined;

let isRegisteredViaApi = false;

const SETTINGS_SECTION = "alupec";
const SUPPORTED_LANGUAGES = ["markdown", "mdx"] as const;

export async function activate(
  context: vscode.ExtensionContext
): Promise<void> {
  outputChannel = vscode.window.createOutputChannel("ALUPEC");
  collection = vscode.languages.createDiagnosticCollection("alupec");
  context.subscriptions.push(outputChannel, collection);

  outputChannel.appendLine("ALUPEC extension activated");

  isRegisteredViaApi = await wireCspellKea({
    getExtension: (id) => vscode.extensions.getExtension(id),
    showInfoToast: (message) => vscode.window.showInformationMessage(message),
    workspaceState: context.workspaceState,
    asAbsolutePath: (relPath) => context.asAbsolutePath(relPath),
    log: (msg) => outputChannel?.appendLine(msg),
  });

  const folder = vscode.workspace.workspaceFolders?.[0];
  const configDeps = {
    readFile: (uri: vscode.Uri) =>
      Promise.resolve(vscode.workspace.fs.readFile(uri)).then(
        (v) => v as Uint8Array
      ),
    getEnv: (name: string) => process.env[name],
    log: (msg: string) => outputChannel?.appendLine(msg),
  };
  let resolved = await loadConfig(folder, configDeps);

  outputChannel.appendLine(
    `Config: source=${resolved.source}${
      resolved.configPath ? ` path=${resolved.configPath}` : ""
    } dialect=${resolved.dialect} apiKey=${resolved.apiKey ? "<resolved>" : "<none>"}`
  );

  // Spec 036 W5 — load `papia.glossary.json` (if present) from the first
  // workspace folder. The watcher is wired below, after `lintActive` exists
  // so its `relintAll()` callback can refresh diagnostics on hot-reload.
  const glossaryDeps = {
    readFile: (uri: vscode.Uri): Promise<Uint8Array> =>
      Promise.resolve(vscode.workspace.fs.readFile(uri)).then(
        (v) => v as Uint8Array
      ),
    log: (msg: string): void => outputChannel?.appendLine(msg),
    createFileSystemWatcher: (pattern: vscode.RelativePattern) =>
      vscode.workspace.createFileSystemWatcher(pattern),
  };
  let workspaceGlossary: ProjectGlossary | null = await loadWorkspaceGlossary(
    folder,
    glossaryDeps
  );
  outputChannel.appendLine(
    `Glossary: ${workspaceGlossary ? `${workspaceGlossary.entries.length} entries` : "<none>"}`
  );

  const debounceMs = vscode.workspace
    .getConfiguration(SETTINGS_SECTION)
    .get<number>("debounceMs", 300);

  const lintActive = registerLintActive(collection, {
    debounceMs,
    resolveOptions: (doc) => ({
      ...readLintOptions(resolved.dialect),
      policy: readLintPolicy(resolved),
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
        `Glossary reloaded: ${next ? `${next.entries.length} entries` : "<none>"}`
      );
      lintActive.relintAll();
    },
    glossaryDeps
  );
  context.subscriptions.push(glossaryWatcher);

  // Re-run config discovery when the workspace becomes trusted. `loadConfig`'s
  // walk-up is gated on `vscode.workspace.isTrusted` — without this listener
  // users would have to reload the window after granting trust to pick up an
  // ancestor `papia.config.json`. (VS Code does not fire an event for trust
  // revocation; revoking typically reloads the host, which re-activates us.)
  context.subscriptions.push(
    vscode.workspace.onDidGrantWorkspaceTrust(async () => {
      resolved = await loadConfig(folder, configDeps);
      outputChannel?.appendLine(
        `Config reloaded after trust grant: source=${resolved.source}${
          resolved.configPath ? ` path=${resolved.configPath}` : ""
        } dialect=${resolved.dialect} apiKey=${resolved.apiKey ? "<resolved>" : "<none>"}`
      );
      lintActive.relintAll();
    })
  );

  // T-15: Code action provider — engine fixes + LLM suggest routing.
  const codeActionProvider = new AlupecCodeActionProvider({
    isLLMSuggestEnabled: () =>
      vscode.workspace
        .getConfiguration(SETTINGS_SECTION)
        .get<boolean>("enableLLMSuggest", true) ?? true,
  });
  for (const language of SUPPORTED_LANGUAGES) {
    context.subscriptions.push(
      vscode.languages.registerCodeActionsProvider(
        { language, scheme: "file" },
        codeActionProvider,
        {
          providedCodeActionKinds:
            AlupecCodeActionProvider.providedCodeActionKinds,
        }
      )
    );
  }

  // Spec 039 — cSpell code action provider (vocabulary CodeAction).
  // Resolves Kriolu detection + Ignore-command availability lazily so settings
  // changes and cSpell version differences are picked up without a reload.
  let ignoreCommandAvailable = false;
  void vscode.commands.getCommands(true).then((cmds) => {
    ignoreCommandAvailable = cmds.includes(
      "cSpell.addIgnoreWordToDocumentDictionary"
    );
  });
  const cspellCodeActionProvider = new CspellCodeActionProvider({
    isKriolu: (doc) => isKrioluTextDocument(doc, readDetectionMode()),
    isIgnoreCommandAvailable: () => ignoreCommandAvailable,
  });
  for (const language of SUPPORTED_LANGUAGES) {
    context.subscriptions.push(
      vscode.languages.registerCodeActionsProvider(
        { language, scheme: "file" },
        cspellCodeActionProvider,
        {
          providedCodeActionKinds:
            CspellCodeActionProvider.providedCodeActionKinds,
        }
      )
    );
  }

  // alupec.lint — manual re-lint of the active editor.
  context.subscriptions.push(
    vscode.commands.registerCommand("alupec.lint", () => {
      const editor = vscode.window.activeTextEditor;
      if (!editor) return;
      const doc = editor.document;
      if (doc.languageId !== "markdown" && doc.languageId !== "mdx") return;
      if (!isKrioluTextDocument(doc, readDetectionMode())) {
        collection?.delete(doc.uri);
        return;
      }
      const opts = readLintOptions(resolved.dialect);
      const policy = readLintPolicy(resolved);
      void import("./commands/lint-active.js").then(({ lintText }) => {
        const isMdx = doc.languageId === "mdx";
        const diagnostics = lintText(doc.getText(), { isMdx, ...opts, policy });
        collection?.set(doc.uri, diagnostics);
      });
    })
  );

  // T-16: alupec.fix — apply all engine fixes in active editor as one undo step.
  context.subscriptions.push(
    vscode.commands.registerCommand("alupec.fix", async () =>
      fixAll({
        getActiveEditor: () => vscode.window.activeTextEditor,
        getDiagnostics: (uri) => collection?.get(uri) ?? [],
        applyEdit: (edit) => Promise.resolve(vscode.workspace.applyEdit(edit)),
        showInfo: (msg) => void vscode.window.showInformationMessage(msg),
      })
    )
  );

  // T-17: alupec.suggest — LLM-backed replacement suggestions.
  context.subscriptions.push(
    vscode.commands.registerCommand(
      "alupec.suggest",
      async (args: SuggestRunArgs) =>
        runSuggest(args, {
          resolveConfig: async () => {
            const fresh = await loadConfig(
              vscode.workspace.workspaceFolders?.[0],
              {
                readFile: (uri) =>
                  Promise.resolve(vscode.workspace.fs.readFile(uri)).then(
                    (v) => v as Uint8Array
                  ),
                getEnv: (name) => process.env[name],
                log: (msg) => outputChannel?.appendLine(msg),
              }
            );
            const settings =
              vscode.workspace.getConfiguration(SETTINGS_SECTION);
            const dialect = (settings.get<string>("dialect", fresh.dialect) ??
              fresh.dialect) as DialectPreference;
            return {
              apiKey: fresh.apiKey,
              dialect,
              model: fresh.config?.aiModel,
            };
          },
          callSuggest: (opts) => llmSuggest(opts),
          showQuickPick: (items, options) =>
            Promise.resolve(vscode.window.showQuickPick(items, options)),
          showError: (msg) => void vscode.window.showErrorMessage(msg),
          showInfo: (msg) => void vscode.window.showInformationMessage(msg),
          applyEdit: (edit) =>
            Promise.resolve(vscode.workspace.applyEdit(edit)),
          getCurrentText: async (uri, range) => {
            try {
              const doc = await vscode.workspace.openTextDocument(uri);
              return doc.getText(range);
            } catch {
              return undefined;
            }
          },
          withProgress: (options, task) =>
            Promise.resolve(vscode.window.withProgress(options, task)),
          log: (msg) => outputChannel?.appendLine(msg),
        })
    )
  );

  // T-18: alupec.selectDialect — pick dialect + scope, persist, relint.
  context.subscriptions.push(
    vscode.commands.registerCommand("alupec.selectDialect", async () =>
      runSelectDialect({
        showQuickPick: (items, options) =>
          Promise.resolve(vscode.window.showQuickPick(items, options)),
        updateConfig: (key, value, target) =>
          Promise.resolve(
            vscode.workspace
              .getConfiguration(SETTINGS_SECTION)
              .update(key, value, target)
          ),
        hasWorkspaceFolder: () =>
          Boolean(vscode.workspace.workspaceFolders?.length),
        relintOpenDocuments: () => lintActive.relintAll(),
        showInfo: (msg) => void vscode.window.showInformationMessage(msg),
        log: (msg) => outputChannel?.appendLine(msg),
      })
    )
  );

  // T-19: alupec.openConfig — open or scaffold papia.config.json.
  context.subscriptions.push(
    vscode.commands.registerCommand("alupec.openConfig", async () =>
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
        writeFile: (uri, content) =>
          Promise.resolve(vscode.workspace.fs.writeFile(uri, content)),
        openTextDocument: (uri) =>
          Promise.resolve(vscode.workspace.openTextDocument(uri)),
        showTextDocument: (doc) =>
          Promise.resolve(vscode.window.showTextDocument(doc)),
        showInfo: (msg) => void vscode.window.showInformationMessage(msg),
        showWarning: (msg) => void vscode.window.showWarningMessage(msg),
        showError: (msg) => void vscode.window.showErrorMessage(msg),
        confirm: async (prompt) => {
          const choice = await vscode.window.showInformationMessage(
            prompt,
            "Create",
            "Cancel"
          );
          return choice === "Create";
        },
        log: (msg) => outputChannel?.appendLine(msg),
      })
    )
  );

  // T-21: alupec.lintWorkspace — lint every .md/.mdx in the workspace.
  context.subscriptions.push(
    vscode.commands.registerCommand("alupec.lintWorkspace", async () => {
      const settings = vscode.workspace.getConfiguration(SETTINGS_SECTION);
      const concurrency =
        settings.get<number>("lintWorkspaceConcurrency", 4) ?? 4;
      const opts = readLintOptions(resolved.dialect);
      await runLintWorkspace({
        concurrency,
        dialect: opts.dialect,
        treatWarningsAsErrors: opts.treatWarningsAsErrors,
        policy: readLintPolicy(resolved),
        ...(workspaceGlossary !== null && {
          glossary: workspaceGlossary.entries,
        }),
        resolveDetectionMode: () => readDetectionMode(),
        findFiles: (include, exclude) =>
          Promise.resolve(vscode.workspace.findFiles(include, exclude)).then(
            (u) => [...u]
          ),
        readFile: (uri) =>
          Promise.resolve(vscode.workspace.fs.readFile(uri)).then(
            (v) => v as Uint8Array
          ),
        setDiagnostics: (uri, diagnostics) => collection?.set(uri, diagnostics),
        withProgress: (options, task) =>
          Promise.resolve(vscode.window.withProgress(options, task)),
        showInfo: (msg) => void vscode.window.showInformationMessage(msg),
        showWarning: (msg) => void vscode.window.showWarningMessage(msg),
        log: (msg) => outputChannel?.appendLine(msg),
      });
    })
  );

  // T-22: status bar — `$(icon) ALUPEC: N errors, M warnings · dialect · source`.
  context.subscriptions.push(
    attachStatusBar({
      getDiagnostics: (uri) => collection?.get(uri) ?? [],
      getSnapshotState: () => {
        const settings = vscode.workspace.getConfiguration(SETTINGS_SECTION);
        const dialect = (settings.get<string>("dialect", resolved.dialect) ??
          resolved.dialect) as DialectPreference;
        return {
          dialect,
          configSource: resolved.source as StatusBarConfigSource,
        };
      },
      isKrioluActive: () => {
        const editor = vscode.window.activeTextEditor;
        if (!editor) return false;
        return isKrioluTextDocument(editor.document, readDetectionMode());
      },
    })
  );

  // Spec 039 — vocabulary CodeAction command handlers.
  const buildSetupPromptDeps = () => buildCspellSetupPromptDeps(outputChannel);

  context.subscriptions.push(
    vscode.commands.registerCommand(
      "alupec.addToVocabulary",
      async (uri: vscode.Uri, word: string) => {
        await addWordToVocabulary(uri, word, outputChannel);
      }
    )
  );

  context.subscriptions.push(
    vscode.commands.registerCommand(
      "alupec.suggestUpstream",
      async (uri: vscode.Uri, word: string, line: number) => {
        await suggestWordUpstream(uri, word, line, outputChannel);
      }
    )
  );

  context.subscriptions.push(
    vscode.commands.registerCommand(
      "alupec.ignoreCspellHere",
      async (_uri: vscode.Uri, word: string, _range: vscode.Range) => {
        const cmds = await vscode.commands.getCommands(true);
        if (cmds.includes("cSpell.addIgnoreWordToDocumentDictionary")) {
          await vscode.commands.executeCommand(
            "cSpell.addIgnoreWordToDocumentDictionary",
            word
          );
          return;
        }
        await vscode.window.showInformationMessage(
          `ALUPEC: cSpell extension does not expose 'Ignore here' for this word. Add a 'cspell: disable-line' comment manually.`
        );
      }
    )
  );

  context.subscriptions.push(
    vscode.commands.registerCommand("alupec.setupCspell", async () => {
      const folder = vscode.workspace.workspaceFolders?.[0];
      if (!folder) {
        await vscode.window.showInformationMessage(
          "ALUPEC: Open a workspace folder to run cSpell setup."
        );
        return;
      }
      await runSetup(folder, buildSetupPromptDeps());
    })
  );

  // Surface the one-time setup prompt after activation work is done.
  void maybeShowSetupPrompt(context, buildSetupPromptDeps());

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
            Promise.resolve(vscode.workspace.fs.readFile(uri)).then(
              (v) => v as Uint8Array
            ),
          getEnv: (name) => process.env[name],
          log: (msg) => outputChannel?.appendLine(msg),
        });
      }
    })
  );
}

function readLintOptions(fallbackDialect: DialectPreference): {
  dialect: DialectPreference;
  treatWarningsAsErrors: boolean;
} {
  const settings = vscode.workspace.getConfiguration(SETTINGS_SECTION);
  const dialect = (settings.get<string>("dialect", fallbackDialect) ??
    fallbackDialect) as DialectPreference;
  const treatWarningsAsErrors = settings.get<boolean>(
    "treatWarningsAsErrors",
    false
  );
  return { dialect, treatWarningsAsErrors };
}

function readDetectionMode(): DetectionMode {
  const value = vscode.workspace
    .getConfiguration(SETTINGS_SECTION)
    .get<string>("detectKriolu", "auto");
  return value === "always" || value === "never" ? value : "auto";
}

/**
 * Resolve the active `LintPolicy`. For each flag: `papia.config.json` is
 * canonical — when the file specifies the flag, it wins. Otherwise the VS Code
 * setting fills in, read fresh per lint cycle so toggling takes effect without
 * a reload.
 */
function readLintPolicy(resolved: ResolvedConfig): LintPolicy {
  const settings = vscode.workspace.getConfiguration(SETTINGS_SECTION);
  const fileStrictSpec = resolved.config?.alupec?.strictSpec;
  return {
    strictSpec:
      fileStrictSpec !== undefined
        ? fileStrictSpec
        : settings.get<boolean>("strictSpec", false),
  };
}

// --- Spec 039 helpers ---

async function addWordToVocabulary(
  uri: vscode.Uri,
  word: string,
  log: vscode.OutputChannel | undefined
): Promise<void> {
  const folder =
    vscode.workspace.getWorkspaceFolder(uri) ??
    vscode.workspace.workspaceFolders?.[0];
  if (!folder) {
    await vscode.window.showInformationMessage(
      "ALUPEC: Cannot add word — no workspace folder is open."
    );
    return;
  }

  const result = await applyVocabularyEdit(folder, word, {
    readFile: (u) =>
      Promise.resolve(vscode.workspace.fs.readFile(u)).then(
        (v) => v as Uint8Array
      ),
    applyEdit: (edit) => Promise.resolve(vscode.workspace.applyEdit(edit)),
  });

  if (result.failed) {
    await vscode.window.showErrorMessage(
      `ALUPEC: Failed to write papia.vocabulary.txt for "${word}".`
    );
    return;
  }

  // Auto-register the project vocabulary dictionary in .cspell.json so cSpell
  // picks it up on the next read. Idempotent — creates .cspell.json if absent.
  try {
    await applyCspellPatch(folder, {
      ensureImport: false,
      ensureVocabularyDict: true,
      deps: buildCspellPatchDeps(),
    });
  } catch (err) {
    log?.appendLine(
      `alupec.addToVocabulary: cspell patch failed (${describeError(err)})`
    );
  }

  // cSpell auto-reloads papia.vocabulary.txt via its FileSystemWatcher on the
  // papia-project dictionary path; the squiggle clears on its next pass.
  // Calling cSpell.addWordToWorkspaceDictionary here would append a duplicate
  // (papia-project has addWords:true) and race with our atomic write.

  await vscode.window.showInformationMessage(
    `ALUPEC: Added "${word}" to project vocabulary.`
  );
}

async function suggestWordUpstream(
  uri: vscode.Uri,
  word: string,
  line: number,
  log: vscode.OutputChannel | undefined
): Promise<void> {
  const folder =
    vscode.workspace.getWorkspaceFolder(uri) ??
    vscode.workspace.workspaceFolders?.[0];
  if (!folder) {
    await vscode.window.showInformationMessage(
      "ALUPEC: Cannot suggest upstream — no workspace folder is open."
    );
    return;
  }

  // 1. Local-first: add to vocabulary so the current editor stays quiet.
  await addWordToVocabulary(uri, word, log);

  // 2. Extract surrounding-sentence context from the document line.
  let contextSentence = "";
  try {
    const doc = await vscode.workspace.openTextDocument(uri);
    const lineText = doc.lineAt(
      Math.max(0, Math.min(line, doc.lineCount - 1))
    ).text;
    contextSentence = lineText.trim();
  } catch {
    contextSentence = word;
  }

  const fileRelativePath = path.relative(folder.uri.fsPath, uri.fsPath);
  const url = buildUpstreamIssueUrl({
    word,
    contextSentence,
    fileRelativePath,
  });

  log?.appendLine(
    `alupec.suggestUpstream: opening URL (len=${url.length}): ${url}`
  );

  try {
    const opened = await vscode.env.openExternal(vscode.Uri.parse(url));
    log?.appendLine(`alupec.suggestUpstream: openExternal returned ${opened}`);
    if (!opened) {
      await vscode.window.showInformationMessage(
        `Could not open browser. Copy this URL to suggest "${word}" upstream: ${url}`
      );
    }
  } catch (err) {
    log?.appendLine(
      `alupec.suggestUpstream: openExternal failed (${describeError(err)})`
    );
    await vscode.window.showInformationMessage(
      `Could not open browser. Copy this URL to suggest "${word}" upstream: ${url}`
    );
  }
}

function buildCspellPatchDeps(): {
  stat: (u: vscode.Uri) => Promise<{ size: number; type: number }>;
  readFile: (u: vscode.Uri) => Promise<Uint8Array>;
  applyEdit: (edit: vscode.WorkspaceEdit) => Promise<boolean>;
} {
  return {
    stat: (u) =>
      Promise.resolve(vscode.workspace.fs.stat(u)) as Promise<{
        size: number;
        type: number;
      }>,
    readFile: (u) =>
      Promise.resolve(vscode.workspace.fs.readFile(u)).then(
        (v) => v as Uint8Array
      ),
    applyEdit: (edit) => Promise.resolve(vscode.workspace.applyEdit(edit)),
  };
}

function buildCspellSetupPromptDeps(
  log: vscode.OutputChannel | undefined
): import("./cspell-setup-prompt.js").SetupPromptDeps {
  const decoder = new TextDecoder("utf-8");
  return {
    getSetting: (): CspellIntegrationSetting => {
      const value = vscode.workspace
        .getConfiguration(SETTINGS_SECTION)
        .get<string>("suggestCspellIntegration", "auto");
      return value === "never" ? "never" : "auto";
    },
    hasCspellExtension: () =>
      vscode.extensions.getExtension(
        "streetsidesoftware.code-spell-checker"
      ) !== undefined,
    isRegisteredViaApi: () => isRegisteredViaApi,
    getActiveKrioluFolder: (): vscode.WorkspaceFolder | undefined => {
      const editor = vscode.window.activeTextEditor;
      if (!editor) return undefined;
      if (!isKrioluTextDocument(editor.document, readDetectionMode()))
        return undefined;
      return (
        vscode.workspace.getWorkspaceFolder(editor.document.uri) ??
        vscode.workspace.workspaceFolders?.[0]
      );
    },
    locateCspellConfig: (folder) =>
      locateCspellConfig(folder, {
        stat: (u) =>
          Promise.resolve(vscode.workspace.fs.stat(u)) as Promise<{
            size: number;
            type: number;
          }>,
      }),
    readCspellConfig: async (uri) => {
      const bytes = await vscode.workspace.fs.readFile(uri);
      return decoder.decode(bytes as Uint8Array);
    },
    showInfoNotification: async (message, actions) =>
      vscode.window.showInformationMessage(message, ...actions),
    showInfoToast: async (message, ...actions) =>
      vscode.window.showInformationMessage(message, ...actions),
    detectPackageManager: (folder) =>
      detectPackageManager(folder, {
        stat: (u) =>
          Promise.resolve(vscode.workspace.fs.stat(u)) as Promise<{
            size: number;
            type: number;
          }>,
      }),
    hasNodeModule: async (folder, pkg) => {
      const candidate = vscode.Uri.file(
        path.join(folder.uri.fsPath, "node_modules", pkg, "package.json")
      );
      try {
        await vscode.workspace.fs.stat(candidate);
        return true;
      } catch {
        return false;
      }
    },
    hasPackageJson: async (folder) => {
      const candidate = vscode.Uri.file(
        path.join(folder.uri.fsPath, "package.json")
      );
      try {
        await vscode.workspace.fs.stat(candidate);
        return true;
      } catch {
        return false;
      }
    },
    spawnInstall: (argv, folder) => runInstall(argv, folder, log),
    applyCspellPatch: async (folder) => {
      const result = await applyCspellPatch(folder, {
        ensureImport: true,
        ensureVocabularyDict: false,
        deps: buildCspellPatchDeps(),
      });
      return { changed: result.changed };
    },
    executeCommand: async (command, ...args) => {
      await vscode.commands.executeCommand(command, ...args);
    },
    log: (msg) => log?.appendLine(msg),
  };
}

function runInstall(
  argv: string[],
  folder: vscode.WorkspaceFolder,
  log: vscode.OutputChannel | undefined
): Promise<void> {
  return Promise.resolve(
    vscode.window.withProgress(
      {
        location: vscode.ProgressLocation.Notification,
        title: `ALUPEC: Installing @papia/cspell-kea via ${argv[0]}…`,
      },
      () =>
        new Promise<void>((resolve, reject) => {
          const [cmd, ...rest] = argv;
          if (!cmd) {
            reject(new Error("Empty install command"));
            return;
          }
          const child = spawn(cmd, rest, {
            cwd: folder.uri.fsPath,
            shell: false,
          });
          child.stdout?.on("data", (chunk: Buffer) =>
            log?.appendLine(chunk.toString().trimEnd())
          );
          child.stderr?.on("data", (chunk: Buffer) =>
            log?.appendLine(chunk.toString().trimEnd())
          );
          child.on("error", (err) => reject(err));
          child.on("close", (code) => {
            if (code === 0) resolve();
            else reject(new Error(`Install exited with code ${code}`));
          });
        })
    )
  );
}

export function deactivate(): void {
  collection?.dispose();
  collection = undefined;
  outputChannel?.dispose();
  outputChannel = undefined;
}
