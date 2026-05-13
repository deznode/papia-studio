import * as path from 'node:path';
import * as vscode from 'vscode';

export const VOCABULARY_FILENAME = 'papia.vocabulary.txt';

export const VOCABULARY_HEADER =
  '# Papia project vocabulary — Kriolu words recognized in this project.\n' +
  '# Generated and managed by vscode-papia. Manual edits preserved.\n' +
  '# See ADR-0014.\n';

export interface ParsedVocabulary {
  /** Leading `#`-prefixed comment block, lines preserved verbatim (no trailing newline). */
  header: string[];
  /** Remaining non-empty word lines, case preserved. */
  words: Set<string>;
}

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

const decoder = new TextDecoder('utf-8');
const collator = new Intl.Collator('pt', { sensitivity: 'base', usage: 'sort' });

export function parseVocabulary(text: string): ParsedVocabulary {
  const header: string[] = [];
  const words = new Set<string>();
  const lines = text.split('\n');

  let headerDone = false;
  for (const rawLine of lines) {
    const line = rawLine.replace(/\s+$/, '');
    if (!headerDone) {
      if (line.startsWith('#')) {
        header.push(line);
        continue;
      }
      if (line === '') continue;
      headerDone = true;
    }
    if (line === '' || line.startsWith('#')) continue;
    words.add(line.trim());
  }

  return { header, words };
}

/**
 * Insert `word` into the sorted vocabulary list. Case-insensitive dedup using a
 * locale-aware (pt) collator. Idempotent — returns `{ changed: false }` when
 * the word (or any case variant) is already present.
 */
export function sortedInsert(
  word: string,
  words: Set<string>,
): { changed: boolean; sorted: string[] } {
  const trimmed = word.trim();
  for (const existing of words) {
    if (collator.compare(existing, trimmed) === 0) {
      return { changed: false, sorted: sortWords([...words]) };
    }
  }
  const next = [...words, trimmed];
  return { changed: true, sorted: sortWords(next) };
}

function sortWords(words: string[]): string[] {
  return [...words].sort((a, b) => collator.compare(a, b));
}

export function serializeVocabulary(header: string[], words: string[]): string {
  const parts: string[] = [];
  for (const line of header) parts.push(line);
  for (const word of words) parts.push(word);
  // Always end with exactly one trailing newline.
  return parts.length > 0 ? `${parts.join('\n')}\n` : '';
}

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
  deps: VocabularyEditDeps,
): Promise<VocabularyEditResult> {
  const uri = vscode.Uri.file(path.join(folder.uri.fsPath, VOCABULARY_FILENAME));

  let priorText = '';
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
    ? VOCABULARY_HEADER.split('\n').filter((line) => line !== '')
    : parsed.header;
  const nextText = serializeVocabulary(header, insert.sorted);

  if (!fresh && nextText === priorText) return { changed: false };

  const edit = new vscode.WorkspaceEdit();
  // Replace the entire content with the new serialized form. The Range is the
  // full prior document; for a fresh file we still emit a replace from (0,0)
  // to (0,0) — VS Code's applyEdit handles this as a create + insert.
  if (fresh) {
    edit.insert(uri, new vscode.Position(0, 0), nextText);
  } else {
    const lineCount = priorText.split('\n').length;
    const endLine = Math.max(0, lineCount - 1);
    const endChar = priorText.split('\n')[endLine]?.length ?? 0;
    edit.replace(uri, new vscode.Range(new vscode.Position(0, 0), new vscode.Position(endLine, endChar)), nextText);
  }

  const applied = await deps.applyEdit(edit);
  if (!applied) return { changed: false, failed: true };
  return { changed: true };
}
