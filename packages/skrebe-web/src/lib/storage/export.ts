import type { DocumentBundle } from "@papia/text-core";
import { validateBundle } from "@papia/text-core";
import { TranslationMemoryService } from "./translation-memory";

/**
 * Export bundle as downloadable .papia.json file.
 * Includes a TM snapshot of entries from this bundle if any exist.
 */
export async function exportBundle(bundle: DocumentBundle): Promise<void> {
  const tmEntries = await TranslationMemoryService.getByBundle(bundle.meta.id);

  const exportData: DocumentBundle =
    tmEntries.length > 0 ? { ...bundle, translationMemory: tmEntries } : bundle;

  const json = JSON.stringify(exportData, null, 2);
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);

  const timestamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const filename = `${sanitizeFilename(bundle.meta.title)}-${timestamp}.papia.json`;

  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();

  URL.revokeObjectURL(url);
}

/**
 * Export the target (Kriolu) text as a downloadable .md file
 */
export function exportMarkdown(bundle: DocumentBundle): void {
  if (!bundle.target?.text) {
    throw new Error("Cannot export markdown: bundle has no target");
  }

  const blob = new Blob([bundle.target.text], { type: "text/markdown" });
  const url = URL.createObjectURL(blob);

  const timestamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const filename = `${sanitizeFilename(bundle.meta.title)}-${timestamp}.md`;

  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();

  URL.revokeObjectURL(url);
}

/**
 * Parse and validate imported bundle file.
 * If the bundle contains a TM snapshot, merge entries into local TM.
 */
export async function parseImportedBundle(file: File): Promise<DocumentBundle> {
  const text = await file.text();
  const data = JSON.parse(text);

  // Validate bundle format (v0.2 required)
  const bundle = validateBundle(data);

  // Merge TM snapshot into local storage if present
  if (bundle.translationMemory && bundle.translationMemory.length > 0) {
    await TranslationMemoryService.bulkImport(bundle.translationMemory);
  }

  return bundle;
}

function sanitizeFilename(name: string): string {
  return name
    .replace(/[^a-z0-9-_]/gi, "-")
    .replace(/-+/g, "-")
    .slice(0, 50);
}
