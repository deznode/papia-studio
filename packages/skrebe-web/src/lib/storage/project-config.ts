/**
 * project-config — read project-root configuration files (papia.config.json,
 * papia.glossary.json, papia.tm.json) via a `StorageAdapter`.
 *
 * The browser-side counterpart to the Node-side loaders that text-cli +
 * vscode-papia will pick up in Wave 5. Same Zod schemas (`@papia/text-core`),
 * different IO. Each field is null when its file is missing — the lazy
 * "no auto-create on Open Folder" posture from spec 036 §Goals.
 */

import {
  parsePapiaConfig,
  parsePapiaGlossary,
  parsePapiaTM,
  parseVocabulary,
  vocabularyToUserWordEntries,
  VOCABULARY_FILENAME,
  type PapiaConfig,
  type ProjectGlossary,
  type ProjectTM,
  type UserWordEntry,
} from "@papia/text-core";
import type { StorageAdapter } from "./adapter";

export const PROJECT_CONFIG_FILENAME = "papia.config.json";
export const PROJECT_GLOSSARY_FILENAME = "papia.glossary.json";
export const PROJECT_TM_FILENAME = "papia.tm.json";
export const PROJECT_VOCABULARY_FILENAME = VOCABULARY_FILENAME;

export interface ProjectConfigBundle {
  /** `papia.config.json` parsed shape, or `null` if the file is absent. */
  config: PapiaConfig | null;
  /** `papia.glossary.json` parsed shape, or `null` if the file is absent. */
  glossary: ProjectGlossary | null;
  /** `papia.tm.json` parsed shape, or `null` if the file is absent. */
  tm: ProjectTM | null;
  /**
   * `papia.vocabulary.txt` parsed into `UserWordEntry[]`, or `null` if the
   * file is absent. Per ADR-0025, this is the canonical project word allowlist
   * — the editor merges these with per-document IndexedDB userWords so the
   * combined list suppresses ALUPEC orthography false positives.
   */
  userWords: UserWordEntry[] | null;
}

/**
 * Browser readFile() throws DOMException("…", "NotFoundError") when a leaf is
 * missing. Treat that as "file absent" → null. Anything else (permission
 * denied, IO errors) propagates so the UI can surface it.
 */
function isFileNotFoundError(err: unknown): boolean {
  return err instanceof DOMException && err.name === "NotFoundError";
}

async function readOptional(
  adapter: StorageAdapter,
  filename: string
): Promise<string | null> {
  try {
    return await adapter.readFile(filename);
  } catch (err) {
    if (isFileNotFoundError(err)) return null;
    throw err;
  }
}

/**
 * Format a Zod issue array into a one-line summary suitable for logs / toasts.
 * Each issue contributes `path: message`. Path uses dot notation for nested
 * fields ("entries.0.policy") so a translator can find the offending entry.
 */
function summarizeIssues(
  issues: ReadonlyArray<{ path: ReadonlyArray<PropertyKey>; message: string }>
): string {
  return issues
    .map((issue) => {
      const path = issue.path.length > 0 ? issue.path.join(".") : "(root)";
      return `${path}: ${issue.message}`;
    })
    .join("; ");
}

class ProjectConfigParseError extends Error {
  override readonly name = "ProjectConfigParseError";
  constructor(filename: string, detail: string) {
    super(`Failed to parse ${filename}: ${detail}`);
  }
}

function parseJSONOrThrow(filename: string, text: string): unknown {
  try {
    return JSON.parse(text);
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    throw new ProjectConfigParseError(filename, `invalid JSON — ${detail}`);
  }
}

/**
 * Load all three project-root configuration files via the storage adapter.
 *
 * - Missing file → field is `null` (lazy posture; configs are opt-in).
 * - Parse failure (invalid JSON or schema violation) → throws
 *   `ProjectConfigParseError` with the filename and Zod issue summary.
 * - Non-NotFound IO errors propagate unchanged.
 *
 * Reads are issued concurrently; ordering of the underlying `readFile` calls
 * is therefore unspecified.
 */
export async function loadProjectConfig(
  adapter: StorageAdapter
): Promise<ProjectConfigBundle> {
  const [configText, glossaryText, tmText, vocabularyText] = await Promise.all([
    readOptional(adapter, PROJECT_CONFIG_FILENAME),
    readOptional(adapter, PROJECT_GLOSSARY_FILENAME),
    readOptional(adapter, PROJECT_TM_FILENAME),
    readOptional(adapter, PROJECT_VOCABULARY_FILENAME),
  ]);

  let config: PapiaConfig | null = null;
  if (configText !== null) {
    const parsed = parsePapiaConfig(
      parseJSONOrThrow(PROJECT_CONFIG_FILENAME, configText)
    );
    if (!parsed.ok) {
      throw new ProjectConfigParseError(
        PROJECT_CONFIG_FILENAME,
        summarizeIssues(parsed.issues)
      );
    }
    config = parsed.value;
  }

  let glossary: ProjectGlossary | null = null;
  if (glossaryText !== null) {
    const parsed = parsePapiaGlossary(
      parseJSONOrThrow(PROJECT_GLOSSARY_FILENAME, glossaryText)
    );
    if (!parsed.ok) {
      throw new ProjectConfigParseError(
        PROJECT_GLOSSARY_FILENAME,
        summarizeIssues(parsed.issues)
      );
    }
    glossary = parsed.value;
  }

  let tm: ProjectTM | null = null;
  if (tmText !== null) {
    const parsed = parsePapiaTM(parseJSONOrThrow(PROJECT_TM_FILENAME, tmText));
    if (!parsed.ok) {
      throw new ProjectConfigParseError(
        PROJECT_TM_FILENAME,
        summarizeIssues(parsed.issues)
      );
    }
    tm = parsed.value;
  }

  // Vocabulary file has no schema version — plain text parses to a Set, then
  // maps to UserWordEntry[]. Read failures throw above (NotFound is handled);
  // an empty/header-only file resolves to an empty array.
  let userWords: UserWordEntry[] | null = null;
  if (vocabularyText !== null) {
    const parsed = parseVocabulary(vocabularyText);
    userWords = vocabularyToUserWordEntries(parsed);
  }

  return { config, glossary, tm, userWords };
}

export { ProjectConfigParseError };
