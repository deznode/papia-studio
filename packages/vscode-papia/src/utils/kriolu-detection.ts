import * as path from 'node:path';

export type DetectionMode = 'auto' | 'always' | 'never';

const KRIOLU_FILENAME_RE = /(^|\.)kea\.(md|mdx)$/i;

const FRONTMATTER_RE = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;

const FRONTMATTER_LANG_RE = /^(?:language|lang):\s*([A-Za-z][A-Za-z0-9-]*)\s*$/m;

export function hasKrioluFilename(fsPath: string): boolean {
  return KRIOLU_FILENAME_RE.test(path.basename(fsPath));
}

export function parseFrontmatterLang(text: string): string | undefined {
  const fm = text.match(FRONTMATTER_RE);
  if (!fm || fm.index !== 0) return undefined;
  const body = fm[1];
  if (body === undefined) return undefined;
  const lang = body.match(FRONTMATTER_LANG_RE);
  if (!lang) return undefined;
  const value = lang[1];
  return value === undefined ? undefined : value.toLowerCase();
}

export interface IsKrioluDocumentInput {
  fsPath: string;
  getText: () => string;
  mode: DetectionMode;
}

export function isKrioluDocument(input: IsKrioluDocumentInput): boolean {
  if (input.mode === 'never') return false;
  if (input.mode === 'always') return true;
  if (hasKrioluFilename(input.fsPath)) return true;
  return parseFrontmatterLang(input.getText()) === 'kea';
}
