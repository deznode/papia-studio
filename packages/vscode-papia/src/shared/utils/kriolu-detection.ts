import * as path from "node:path";

export type DetectionMode = "auto" | "always" | "never";

const KRIOLU_FILENAME_RE = /(^|\.)kea\.(md|mdx)$/i;

const FRONTMATTER_RE = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;

const FRONTMATTER_LANG_RE =
  /^(?:language|lang):\s*([A-Za-z][A-Za-z0-9-]*)\s*$/m;

export function hasKrioluFilename(fsPath: string): boolean {
  return KRIOLU_FILENAME_RE.test(path.basename(fsPath));
}

export function parseFrontmatterLang(text: string): string | undefined {
  // Regex is anchored with `^` and has no `m` flag, so a successful match is
  // guaranteed to start at offset 0.
  const body = text.match(FRONTMATTER_RE)?.[1];
  if (body === undefined) return undefined;
  const value = body.match(FRONTMATTER_LANG_RE)?.[1];
  return value === undefined ? undefined : value.toLowerCase();
}

export interface IsKrioluDocumentInput {
  fsPath: string;
  getText: () => string;
  mode: DetectionMode;
}

export function isKrioluDocument(input: IsKrioluDocumentInput): boolean {
  if (input.mode === "never") return false;
  if (input.mode === "always") return true;
  if (hasKrioluFilename(input.fsPath)) return true;
  return parseFrontmatterLang(input.getText()) === "kea";
}

/**
 * Convenience adapter for VS Code `TextDocument` (or any object exposing
 * `.uri.fsPath` + `.getText()`). Resolves the detection mode lazily so callers
 * can pass a `() => DetectionMode` reader that re-reads settings every cycle.
 */
export function isKrioluTextDocument(
  doc: { uri: { fsPath: string }; getText: () => string },
  mode: DetectionMode
): boolean {
  return isKrioluDocument({
    fsPath: doc.uri.fsPath,
    getText: () => doc.getText(),
    mode,
  });
}
