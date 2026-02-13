import type { DocumentBundle } from '@papia/text-core';
import { validateBundle } from '@papia/text-core';

/**
 * Export bundle as downloadable .papia.json file
 */
export function exportBundle(bundle: DocumentBundle): void {
  const json = JSON.stringify(bundle, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);

  const timestamp = new Date()
    .toISOString()
    .replace(/[:.]/g, '-')
    .slice(0, 19);
  const filename = `${sanitizeFilename(bundle.meta.title)}-${timestamp}.papia.json`;

  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();

  URL.revokeObjectURL(url);
}

/**
 * Export the target (Kriolu) text as a downloadable .md file
 */
export function exportMarkdown(bundle: DocumentBundle): void {
  const blob = new Blob([bundle.target.text], { type: 'text/markdown' });
  const url = URL.createObjectURL(blob);

  const timestamp = new Date()
    .toISOString()
    .replace(/[:.]/g, '-')
    .slice(0, 19);
  const filename = `${sanitizeFilename(bundle.meta.title)}-${timestamp}.md`;

  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();

  URL.revokeObjectURL(url);
}

/**
 * Parse and validate imported bundle file
 */
export async function parseImportedBundle(file: File): Promise<DocumentBundle> {
  const text = await file.text();
  const data = JSON.parse(text);

  // Validate bundle format (v0.2 required)
  const bundle = validateBundle(data);

  return bundle;
}

function sanitizeFilename(name: string): string {
  return name
    .replace(/[^a-z0-9-_]/gi, '-')
    .replace(/-+/g, '-')
    .slice(0, 50);
}
