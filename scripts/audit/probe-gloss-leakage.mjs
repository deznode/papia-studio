#!/usr/bin/env node
/**
 * Phase 0 (ADR-0011) probe: detect OCR/extraction failures where the same
 * (english, variants[]) pair leaked across multiple unrelated parent entries.
 *
 * Smoking-gun case: 17 unrelated parents all share english:"Kitchen" +
 * variants:["konki"] — a single column-break in the source dictionary leaked
 * one gloss/variant pair across an entire block.
 *
 * Run: node scripts/audit/probe-gloss-leakage.mjs
 * Output: arkhe/audit/gloss-leakage.csv (one row per suspect block)
 */

import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const WORDLIST_PATH = resolve(
  process.cwd(),
  "packages/text-core/src/alupec/alupec-wordlist.json"
);
const OUT_PATH = resolve(process.cwd(), "arkhe/audit/gloss-leakage.csv");

const MIN_PARENTS = 3;
const GLOSS_LEAKAGE_PREFIX = "[GLOSS LEAKAGE] ";

const wordlist = JSON.parse(readFileSync(WORDLIST_PATH, "utf-8"));

function signatureFor(entry) {
  const english = entry.english == null ? "" : String(entry.english).trim();
  if (!english) return null;
  // Skip entries already tagged by extract_dictionary.py's
  // blank_leaked_glosses — the marker means the leakage was already
  // detected and recorded, so re-flagging would double-count.
  // Mirror this skip in the Python implementation if either changes.
  if (english.startsWith(GLOSS_LEAKAGE_PREFIX)) return null;
  if (!entry.variants || entry.variants.length === 0) return null;
  const variants = [...entry.variants].map((v) => v.toLowerCase()).sort();
  return {
    english,
    englishKey: english.toLowerCase(),
    variants,
    variantsKey: variants.join("|"),
  };
}

const groups = new Map();
for (const entry of wordlist.entries) {
  const sig = signatureFor(entry);
  if (!sig) continue;
  const key = `${sig.englishKey}\x1f${sig.variantsKey}`;
  let bucket = groups.get(key);
  if (!bucket) {
    bucket = {
      english: sig.english,
      variants: sig.variants,
      parents: [],
    };
    groups.set(key, bucket);
  }
  bucket.parents.push({
    word: entry.word,
    dialect: entry.dialect,
    pos: entry.pos ?? "",
    confidence: entry.confidence ?? "",
  });
}

const suspects = [];
for (const bucket of groups.values()) {
  const distinctParents = new Set(bucket.parents.map((p) => p.word));
  if (distinctParents.size < MIN_PARENTS) continue;
  suspects.push({
    english: bucket.english,
    variants: bucket.variants,
    parentCount: distinctParents.size,
    parents: bucket.parents,
  });
}

suspects.sort((a, b) => b.parentCount - a.parentCount);

const HEADER = [
  "english",
  "variants_signature",
  "variants_count",
  "parent_count",
  "parents",
  "parent_dialects",
];

function csvEscape(v) {
  const s = String(v);
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replaceAll('"', '""')}"`;
  }
  return s;
}

const lines = [HEADER.join(",")];
for (const s of suspects) {
  lines.push(
    [
      s.english,
      s.variants.join("|"),
      s.variants.length,
      s.parentCount,
      s.parents.map((p) => p.word).join("|"),
      s.parents.map((p) => p.dialect).join("|"),
    ]
      .map(csvEscape)
      .join(",")
  );
}

writeFileSync(OUT_PATH, lines.join("\n"), "utf-8");

const totalAffected = new Set();
for (const s of suspects) {
  for (const p of s.parents) totalAffected.add(p.word);
}

console.log(
  `Wrote ${suspects.length} suspect block(s) covering ${totalAffected.size} parent entries to ${OUT_PATH}`
);

if (suspects.length > 0) {
  console.log("\nTop blocks by parent count:");
  for (const s of suspects.slice(0, 5)) {
    const variantsPreview = s.variants.join(",");
    console.log(
      `  ${s.parentCount.toString().padStart(3)} parents | "${s.english}" / [${variantsPreview}]`
    );
  }
}

console.log("\nKnown smoking-gun (should appear above):");
const kitchen = suspects.find(
  (s) =>
    s.english.toLowerCase() === "kitchen" && s.variants.join(",") === "konki"
);
console.log(
  kitchen
    ? `  Kitchen/konki block found: ${kitchen.parentCount} parents`
    : `  Kitchen/konki block NOT FOUND (unexpected)`
);
