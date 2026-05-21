import * as path from "node:path";
import * as vscode from "vscode";
import { parse as parseJsonc, type ParseError } from "jsonc-parser";

export const CSPELL_KEA_IMPORT = "@papia/cspell-kea/cspell-ext.json";
export const CSPELL_KEA_DICTIONARY = "kea";

export interface ProjectVocabularyDict {
  name: "papia-project";
  path: "./papia.vocabulary.txt";
  addWords: true;
}

export const PROJECT_VOCABULARY_DICT: ProjectVocabularyDict = {
  name: "papia-project",
  path: "./papia.vocabulary.txt",
  addWords: true,
};

const CSPELL_CONFIG_FILENAMES = [
  ".cspell.json",
  "cspell.json",
  "cspell.config.json",
] as const;

export type CspellConfig = Record<string, unknown> & {
  import?: string | string[];
  dictionaryDefinitions?: Array<{
    name: string;
    path: string;
    addWords?: boolean;
  }>;
  dictionaries?: string[];
};

const decoder = new TextDecoder("utf-8");

export interface CspellLocatorDeps {
  stat: (uri: vscode.Uri) => Promise<{ size: number; type: number }>;
}

export interface CspellLocateResult {
  uri: vscode.Uri;
  filename: (typeof CSPELL_CONFIG_FILENAMES)[number];
}

/**
 * Locate the workspace's cSpell config file. Priority:
 * `.cspell.json` > `cspell.json` > `cspell.config.json`. Returns `null` when
 * none exist or when only unsupported (YAML/JS) variants are present.
 */
export async function locateCspellConfig(
  folder: vscode.WorkspaceFolder,
  deps: CspellLocatorDeps
): Promise<CspellLocateResult | null> {
  for (const filename of CSPELL_CONFIG_FILENAMES) {
    const uri = vscode.Uri.file(path.join(folder.uri.fsPath, filename));
    try {
      await deps.stat(uri);
      return { uri, filename };
    } catch {
      // Probe next filename.
    }
  }
  return null;
}

export interface ParseResult {
  config: CspellConfig;
  errors: ParseError[];
}

/**
 * JSONC-tolerant parse. Empty input returns an empty object. Errors are
 * surfaced via `errors[]` rather than thrown — callers decide whether to
 * bail or proceed with a best-effort merge.
 */
export function parseCspellConfig(text: string): ParseResult {
  if (text.trim() === "") return { config: {}, errors: [] };
  const errors: ParseError[] = [];
  const parsed = parseJsonc(text, errors, { allowTrailingComma: true });
  if (parsed === undefined || parsed === null || typeof parsed !== "object") {
    return { config: {}, errors };
  }
  return { config: parsed as CspellConfig, errors };
}

export function serializeCspellConfig(config: CspellConfig): string {
  return `${JSON.stringify(config, null, 2)}\n`;
}

export function hasCspellKeaImport(config: CspellConfig): boolean {
  const imp = config.import;
  if (!imp) return false;
  if (typeof imp === "string") return imp === CSPELL_KEA_IMPORT;
  return imp.includes(CSPELL_KEA_IMPORT);
}

export function ensureCspellKeaImport(config: CspellConfig): CspellConfig {
  let next: CspellConfig = config;
  if (!hasCspellKeaImport(next)) {
    next = { ...next };
    const current = config.import;
    if (current === undefined) {
      next.import = [CSPELL_KEA_IMPORT];
    } else if (typeof current === "string") {
      next.import = [current, CSPELL_KEA_IMPORT];
    } else {
      next.import = [...current, CSPELL_KEA_IMPORT];
    }
  }
  const dicts = Array.isArray(next.dictionaries) ? next.dictionaries : [];
  if (!dicts.includes(CSPELL_KEA_DICTIONARY)) {
    next = { ...next, dictionaries: [...dicts, CSPELL_KEA_DICTIONARY] };
  }
  return next;
}

export function hasProjectVocabularyDict(config: CspellConfig): boolean {
  const defs = config.dictionaryDefinitions;
  if (!Array.isArray(defs)) return false;
  if (!defs.some((d) => d?.name === PROJECT_VOCABULARY_DICT.name)) return false;
  const dicts = config.dictionaries;
  return Array.isArray(dicts) && dicts.includes(PROJECT_VOCABULARY_DICT.name);
}

export function ensureProjectVocabularyDict(
  config: CspellConfig
): CspellConfig {
  if (hasProjectVocabularyDict(config)) return config;
  const next: CspellConfig = { ...config };

  const defs = Array.isArray(config.dictionaryDefinitions)
    ? [...config.dictionaryDefinitions]
    : [];
  if (!defs.some((d) => d?.name === PROJECT_VOCABULARY_DICT.name)) {
    defs.push({ ...PROJECT_VOCABULARY_DICT });
  }
  next.dictionaryDefinitions = defs;

  const dicts = Array.isArray(config.dictionaries)
    ? [...config.dictionaries]
    : [];
  if (!dicts.includes(PROJECT_VOCABULARY_DICT.name)) {
    dicts.push(PROJECT_VOCABULARY_DICT.name);
  }
  next.dictionaries = dicts;

  return next;
}

export interface CspellPatchOptions {
  ensureImport: boolean;
  ensureVocabularyDict: boolean;
  deps: CspellLocatorDeps & {
    readFile: (uri: vscode.Uri) => Promise<Uint8Array>;
    applyEdit: (edit: vscode.WorkspaceEdit) => Promise<boolean>;
  };
}

export interface CspellPatchResult {
  changed: boolean;
  created?: boolean;
  failed?: boolean;
}

/**
 * Apply the requested patches to the workspace's cSpell config:
 * - Auto-locate existing config; create `.cspell.json` if none.
 * - Optionally append the `@papia/cspell-kea/cspell-ext.json` import.
 * - Optionally register the `papia-project` vocabulary dictionary.
 *
 * Idempotent: re-running with the same flags is a no-op when both patches
 * are already applied. Preserves all user-set keys; only mutates the
 * `import` / `dictionaryDefinitions` / `dictionaries` fields.
 */
export async function applyCspellPatch(
  folder: vscode.WorkspaceFolder,
  options: CspellPatchOptions
): Promise<CspellPatchResult> {
  const { ensureImport, ensureVocabularyDict, deps } = options;

  const located = await locateCspellConfig(folder, deps);
  const targetUri =
    located?.uri ??
    vscode.Uri.file(path.join(folder.uri.fsPath, ".cspell.json"));

  let priorText = "";
  let fresh = false;
  if (located) {
    try {
      const bytes = await deps.readFile(located.uri);
      priorText = decoder.decode(bytes);
    } catch {
      fresh = true;
    }
  } else {
    fresh = true;
  }

  const parsed = parseCspellConfig(priorText);
  let next = parsed.config;
  if (ensureImport) next = ensureCspellKeaImport(next);
  if (ensureVocabularyDict) next = ensureProjectVocabularyDict(next);

  const nextText = serializeCspellConfig(next);
  if (!fresh && nextText === serializeCspellConfig(parsed.config)) {
    return { changed: false };
  }

  const edit = new vscode.WorkspaceEdit();
  if (fresh) {
    edit.createFile(targetUri, {
      contents: new TextEncoder().encode(nextText),
      ignoreIfExists: true,
    });
  } else {
    const priorLines = priorText.split("\n");
    const endLine = Math.max(0, priorLines.length - 1);
    const endChar = priorLines[endLine]?.length ?? 0;
    edit.replace(
      targetUri,
      new vscode.Range(
        new vscode.Position(0, 0),
        new vscode.Position(endLine, endChar)
      ),
      nextText
    );
  }

  const applied = await deps.applyEdit(edit);
  if (!applied) return { changed: false, failed: true };
  return { changed: true, created: fresh };
}
