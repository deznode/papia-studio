import * as path from "node:path";
import * as vscode from "vscode";
import {
  VOCABULARY_FILENAME,
  VOCABULARY_HEADER,
  parseVocabulary,
  serializeVocabulary,
  sortedInsert,
} from "@papia/text-core";

// Pure parser/serializer/sortedInsert moved to `@papia/text-core` per ADR-0025
// so text-cli, vscode-papia, and skrebe-web all consume one implementation.
// This file now re-exports the canonical helpers (back-compat for any consumer
// importing them from this path) and keeps the VS Code–specific edit applier.

export {
  VOCABULARY_FILENAME,
  VOCABULARY_HEADER,
  parseVocabulary,
  serializeVocabulary,
  sortedInsert,
};
export type { ParsedVocabulary } from "@papia/text-core";

export interface VocabularyEditDeps {
  /** Read the vocabulary file. Throws (e.g., ENOENT) when missing — caller treats as fresh-file. */
  readFile: (uri: vscode.Uri) => Promise<Uint8Array>;
  /** Apply an atomic edit. Production wires `vscode.workspace.applyEdit`. */
  applyEdit: (edit: vscode.WorkspaceEdit) => Promise<boolean>;
}

export interface VocabularyEditResult {
  /** True when the file content actually changed. */
  changed: boolean;
  /** True when applyEdit returned false (write was rejected by VS Code). */
  failed?: boolean;
}

const decoder = new TextDecoder("utf-8");

/**
 * Atomic insert-and-write of `word` into the workspace's `papia.vocabulary.txt`.
 *
 * - If the file does not exist, a new one is created with the banner header.
 * - If `word` is already present (case-insensitive), this is a no-op.
 * - Write is staged via `vscode.WorkspaceEdit` so the user can undo as one step.
 *
 * Multi-root caveat: targets `folder.uri` only (consistent with the glossary
 * watcher in `workspace-config.ts`; explicit non-goal per Spec 039).
 */
export async function applyVocabularyEdit(
  folder: vscode.WorkspaceFolder,
  word: string,
  deps: VocabularyEditDeps
): Promise<VocabularyEditResult> {
  const uri = vscode.Uri.file(
    path.join(folder.uri.fsPath, VOCABULARY_FILENAME)
  );

  let priorText = "";
  let fresh = false;
  try {
    const bytes = await deps.readFile(uri);
    priorText = decoder.decode(bytes);
  } catch {
    fresh = true;
  }

  const parsed = parseVocabulary(priorText);
  const insert = sortedInsert(word, parsed.words);

  if (!insert.changed && !fresh) return { changed: false };

  const header = fresh
    ? VOCABULARY_HEADER.split("\n").filter((line) => line !== "")
    : parsed.header;
  const nextText = serializeVocabulary(header, insert.sorted);

  if (!fresh && nextText === priorText) return { changed: false };

  const edit = new vscode.WorkspaceEdit();
  if (fresh) {
    edit.createFile(uri, {
      contents: new TextEncoder().encode(nextText),
      ignoreIfExists: true,
    });
  } else {
    const priorLines = priorText.split("\n");
    const endLine = Math.max(0, priorLines.length - 1);
    const endChar = priorLines[endLine]?.length ?? 0;
    edit.replace(
      uri,
      new vscode.Range(
        new vscode.Position(0, 0),
        new vscode.Position(endLine, endChar)
      ),
      nextText
    );
  }

  const applied = await deps.applyEdit(edit);
  if (!applied) return { changed: false, failed: true };
  return { changed: true };
}
