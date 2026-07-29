#!/usr/bin/env node
/**
 * Build a CSpell-compatible Kriolu dictionary from the ALUPEC wordlist.
 *
 * Reads `packages/text-core/src/alupec/alupec-wordlist.json` and writes
 * `packages/cspell-kea/kea.txt` (one word per line, sorted, deduped, lowercase).
 * Words containing forbidden ALUPEC characters (ç, ã, õ, ñ) are dropped — they
 * indicate Portuguese-influenced spellings that should not be added to a
 * Kriolu dictionary.
 *
 * Usage: `node packages/text-core/scripts/build-cspell-dict.mjs`
 *        (or via `pnpm -C packages/text-core build:cspell-dict`)
 */

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const FORBIDDEN_CHARS = /[çãõñÇÃÕÑ]/;

/**
 * Pure builder: turn a parsed wordlist object into the kea.txt body string.
 * Exposed so tests can drive it without touching the filesystem.
 *
 * @param {{ version?: string, entries?: Array<Record<string, unknown>> }} wordlist
 * @returns {string}
 */
export function buildDictionary(wordlist) {
  const version = wordlist.version ?? "unknown";
  const entries = Array.isArray(wordlist.entries) ? wordlist.entries : [];
  const collator = new Intl.Collator("pt", {
    sensitivity: "base",
    usage: "sort",
  });
  const set = new Set();

  for (const entry of entries) {
    if (!entry || typeof entry !== "object") continue;
    addWord(set, entry.word);
    const dialectVariants = entry.dialect_variants;
    if (dialectVariants && typeof dialectVariants === "object") {
      for (const variantList of Object.values(dialectVariants)) {
        if (!Array.isArray(variantList)) continue;
        for (const variant of variantList) addWord(set, variant);
      }
    }
    if (Array.isArray(entry.orthographic_variants)) {
      for (const variant of entry.orthographic_variants) addWord(set, variant);
    }
  }

  const sorted = [...set].sort((a, b) => collator.compare(a, b));
  const header = [
    `# Kriolu (Kabuverdianu, ISO 639-3: kea) CSpell dictionary`,
    `# Generated from @papia/text-core wordlist v${version} — do not edit by hand.`,
    `# Source: packages/text-core/src/alupec/alupec-wordlist.json`,
    `# Entries: ${sorted.length}`,
    "",
  ].join("\n");
  return `${header}${sorted.join("\n")}\n`;
}

function addWord(set, value) {
  if (typeof value !== "string") return;
  const trimmed = value.trim();
  if (!trimmed) return;
  if (FORBIDDEN_CHARS.test(trimmed)) return;
  set.add(trimmed.toLowerCase());
}

function main() {
  const here = dirname(fileURLToPath(import.meta.url));
  const wordlistPath = resolve(
    here,
    "..",
    "src",
    "alupec",
    "alupec-wordlist.json"
  );
  const outPath = resolve(here, "..", "..", "cspell-kea", "kea.txt");

  const raw = readFileSync(wordlistPath, "utf-8");
  const wordlist = JSON.parse(raw);
  const body = buildDictionary(wordlist);

  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, body, "utf-8");

  const lines = body
    .split("\n")
    .filter((line) => line && !line.startsWith("#"));
  console.log(`Wrote ${lines.length} entries to ${outPath}`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}
