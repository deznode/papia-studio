import { nanoid } from "nanoid";
import { TranslationMemoryService } from "./translation-memory";
import { normalizeTMKey } from "@papia/text-core";
import type { TMEntry } from "@papia/text-core";

/** Escape XML special characters */
function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** Serialize TM entries to TMX 1.4b XML string */
function entriesToTMX(entries: TMEntry[]): string {
  const tus = entries
    .map(
      (entry) => `    <tu>
      <prop type="x-orthography">ALUPEC</prop>
      <prop type="x-bundle-id">${escapeXml(entry.bundleId)}</prop>
      <tuv xml:lang="${escapeXml(entry.sourceLanguage)}">
        <seg>${escapeXml(entry.sourceText)}</seg>
      </tuv>
      <tuv xml:lang="${escapeXml(entry.targetLanguage)}">
        <seg>${escapeXml(entry.targetText)}</seg>
      </tuv>
    </tu>`
    )
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<tmx version="1.4">
  <header
    creationtool="Skrebe"
    creationtoolversion="1.0"
    segtype="paragraph"
    o-tmf="Skrebe"
    adminlang="en"
    srclang="en"
    datatype="plaintext"
  />
  <body>
${tus}
  </body>
</tmx>
`;
}

/**
 * Export all TM entries as a downloadable TMX 1.4b file.
 */
export async function exportTMX(): Promise<void> {
  const entries = await TranslationMemoryService.getAll();
  if (entries.length === 0) return;

  const xml = entriesToTMX(entries);
  const blob = new Blob([xml], { type: "application/xml" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = "skrebe-tm-en-kea.tmx";
  a.click();

  URL.revokeObjectURL(url);
}

/**
 * Import TM entries from a TMX 1.4b file.
 * @returns Number of entries imported.
 */
export async function importTMX(file: File): Promise<number> {
  const text = await file.text();
  const parser = new DOMParser();
  const doc = parser.parseFromString(text, "application/xml");

  const parseError = doc.querySelector("parsererror");
  if (parseError) {
    throw new Error("Invalid TMX file: XML parse error");
  }

  const tus = doc.querySelectorAll("tu");
  const entries: TMEntry[] = [];

  tus.forEach((tu) => {
    const tuvs = tu.querySelectorAll("tuv");
    if (tuvs.length < 2) return;

    let sourceText = "";
    let targetText = "";
    let sourceLang = "en";
    let targetLang = "kea";

    tuvs.forEach((tuv) => {
      const lang = tuv.getAttribute("xml:lang") ?? "";
      const seg = tuv.querySelector("seg");
      if (!seg?.textContent) return;

      if (lang === "en") {
        sourceText = seg.textContent;
        sourceLang = lang;
      } else {
        targetText = seg.textContent;
        targetLang = lang;
      }
    });

    if (!sourceText || !targetText) return;

    const bundleIdProp = tu.querySelector('prop[type="x-bundle-id"]');

    entries.push({
      id: nanoid(),
      sourceText,
      targetText,
      sourceNormalized: normalizeTMKey(sourceText),
      confidence: 1.0,
      approved: true,
      bundleId: bundleIdProp?.textContent ?? "tmx-import",
      sourceLanguage: sourceLang,
      targetLanguage: targetLang,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  });

  if (entries.length === 0) return 0;

  return TranslationMemoryService.bulkImport(entries);
}
