import * as path from "node:path";
import * as vscode from "vscode";
import {
  VOCABULARY_FILENAME,
  parsePapiaGlossary,
  parseVocabulary,
  vocabularyToUserWordEntries,
  type ProjectGlossary,
  type UserWordEntry,
} from "@papia/text-core";

const GLOSSARY_FILENAME = "papia.glossary.json";
const decoder = new TextDecoder("utf-8");

export interface WorkspaceConfigDeps {
  /** File read — production wires `vscode.workspace.fs.readFile`. */
  readFile: (uri: vscode.Uri) => Promise<Uint8Array>;
  /** Optional log channel for parse / IO errors. */
  log?: (message: string) => void;
}

/**
 * Load `papia.glossary.json` from the first workspace folder, if present.
 *
 * Spec 036 W5 / Risk 5: scope the lookup to `workspaceFolders[0]` only —
 * pathological monorepos with hundreds of nested project glossaries would
 * otherwise pay an `n*roots` cost. A future spec can lift this if it surfaces
 * a real workspace-with-multiple-roots use case.
 *
 * Parse / read failures DO NOT throw — they fall through to `null` and log a
 * warning. Mirrors `loadConfig()`'s posture.
 */
export async function loadWorkspaceGlossary(
  folder: vscode.WorkspaceFolder | undefined,
  deps: WorkspaceConfigDeps
): Promise<ProjectGlossary | null> {
  if (!folder) return null;

  const fsPath = path.join(folder.uri.fsPath, GLOSSARY_FILENAME);
  const uri = vscode.Uri.file(fsPath);

  let bytes: Uint8Array;
  try {
    bytes = await deps.readFile(uri);
  } catch {
    // Missing file is the common case — silent no-op.
    return null;
  }

  let raw: string;
  try {
    raw = decoder.decode(bytes);
  } catch (err) {
    deps.log?.(
      `papia.glossary.json: failed to decode bytes (${describe(err)}).`
    );
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    deps.log?.(
      `papia.glossary.json at ${fsPath}: invalid JSON (${describe(err)}). Falling back to no glossary.`
    );
    return null;
  }

  const result = parsePapiaGlossary(parsed);
  if (!result.ok) {
    const issues = result.issues
      .map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`)
      .join("; ");
    deps.log?.(
      `papia.glossary.json at ${fsPath}: schema error (${issues}). Falling back to no glossary.`
    );
    return null;
  }

  return result.value;
}

export interface GlossaryWatcherDeps extends WorkspaceConfigDeps {
  /** Factory for `vscode.FileSystemWatcher`. Production wires `vscode.workspace.createFileSystemWatcher`. */
  createFileSystemWatcher: (
    pattern: vscode.RelativePattern
  ) => vscode.FileSystemWatcher;
}

export interface GlossaryWatcherHandle extends vscode.Disposable {
  /** Force a re-read; useful from settings-change handlers and tests. */
  reload(): Promise<void>;
}

/**
 * Watch `papia.glossary.json` in the first workspace folder and call
 * `onChange` with the freshly-parsed glossary (or `null` after a delete or
 * parse failure) on every create / change / delete event.
 *
 * Returns a disposable handle that detaches the underlying
 * `FileSystemWatcher`. Disposing twice is safe.
 */
export function createWorkspaceGlossaryWatcher(
  folder: vscode.WorkspaceFolder | undefined,
  onChange: (glossary: ProjectGlossary | null) => void,
  deps: GlossaryWatcherDeps
): GlossaryWatcherHandle {
  if (!folder) {
    return {
      dispose: () => {},
      reload: async () => {
        onChange(null);
      },
    };
  }

  const pattern = new vscode.RelativePattern(folder, GLOSSARY_FILENAME);
  const watcher = deps.createFileSystemWatcher(pattern);

  const reload = async (): Promise<void> => {
    const next = await loadWorkspaceGlossary(folder, deps);
    onChange(next);
  };

  const subscriptions: vscode.Disposable[] = [
    watcher,
    watcher.onDidCreate(() => void reload()),
    watcher.onDidChange(() => void reload()),
    watcher.onDidDelete(() => onChange(null)),
  ];

  return {
    dispose: () => {
      for (const sub of subscriptions) sub.dispose();
    },
    reload,
  };
}

function describe(err: unknown): string {
  if (err instanceof Error) return err.message;
  return String(err);
}

/**
 * Load `papia.vocabulary.txt` from the first workspace folder, if present.
 * Mirrors `loadWorkspaceGlossary()` — same posture on failure (silent null +
 * log line). Returns the parsed userWords ready to thread into
 * `linter.lint({ userWords })`.
 *
 * Canonical per ADR-0025 — this is the file every ALUPEC consumer reads to
 * suppress orthography false positives on brand / technical / foreign tokens.
 */
export async function loadWorkspaceVocabulary(
  folder: vscode.WorkspaceFolder | undefined,
  deps: WorkspaceConfigDeps
): Promise<UserWordEntry[] | null> {
  if (!folder) return null;

  const fsPath = path.join(folder.uri.fsPath, VOCABULARY_FILENAME);
  const uri = vscode.Uri.file(fsPath);

  let bytes: Uint8Array;
  try {
    bytes = await deps.readFile(uri);
  } catch {
    // Missing file is the common case — silent no-op.
    return null;
  }

  let raw: string;
  try {
    raw = decoder.decode(bytes);
  } catch (err) {
    deps.log?.(
      `papia.vocabulary.txt: failed to decode bytes (${describe(err)}).`
    );
    return null;
  }

  const parsed = parseVocabulary(raw);
  return vocabularyToUserWordEntries(parsed);
}

export interface VocabularyWatcherHandle extends vscode.Disposable {
  /** Force a re-read; useful from tests and external invalidation. */
  reload(): Promise<void>;
}

/**
 * Watch `papia.vocabulary.txt` in the first workspace folder and call
 * `onChange` with the freshly-parsed userWords (or `null` after a delete or
 * read failure) on every create / change / delete event.
 *
 * Returns a disposable handle that detaches the underlying watcher.
 */
export function createWorkspaceVocabularyWatcher(
  folder: vscode.WorkspaceFolder | undefined,
  onChange: (userWords: UserWordEntry[] | null) => void,
  deps: GlossaryWatcherDeps
): VocabularyWatcherHandle {
  if (!folder) {
    return {
      dispose: () => {},
      reload: async () => {
        onChange(null);
      },
    };
  }

  const pattern = new vscode.RelativePattern(folder, VOCABULARY_FILENAME);
  const watcher = deps.createFileSystemWatcher(pattern);

  const reload = async (): Promise<void> => {
    const next = await loadWorkspaceVocabulary(folder, deps);
    onChange(next);
  };

  const subscriptions: vscode.Disposable[] = [
    watcher,
    watcher.onDidCreate(() => void reload()),
    watcher.onDidChange(() => void reload()),
    watcher.onDidDelete(() => onChange(null)),
  ];

  return {
    dispose: () => {
      for (const sub of subscriptions) sub.dispose();
    },
    reload,
  };
}
