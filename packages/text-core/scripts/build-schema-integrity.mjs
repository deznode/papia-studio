#!/usr/bin/env node
/**
 * Compute SHA-256 hashes of every bundled JSON Schema and write
 * `schemas/integrity.json` (T-02b, spec-043).
 *
 * Runs before `tsc` on every `pnpm --filter @papia/text-core build`.
 * The generated file is committed so CI and developer machines see the
 * same hashes, and `marketplace/validators.ts` (T-03) verifies each
 * schema's runtime hash against this manifest before constructing a
 * Zod validator. A mismatch throws `CatalogIntegrityError` and fails
 * fast — a tampered schema in the published bundle cannot construct a
 * validator.
 *
 * Output shape: { "<filename>": "<sha256-hex>" }
 *
 * The hash is computed over the *canonical* form `JSON.stringify(parsed)`,
 * not the raw file bytes. Rationale: when text-core is consumed by a
 * bundler (webpack/vite/turbopack via skrebe-web), JSON modules are
 * parsed at build time and embedded as object literals; the runtime
 * has no access to the original file bytes. Hashing the canonical
 * stringified form on both sides keeps the integrity check meaningful
 * across bundler reformatting (e.g. prettier whitespace changes) while
 * still detecting actual content tampering.
 *
 * Determinism: filenames are listed in lexicographic order so two
 * back-to-back invocations produce byte-identical output, which keeps
 * `git status` clean when there are no schema changes.
 */

import { createHash } from "node:crypto";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const SCHEMA_DIR = join(__dirname, "..", "schemas");
const OUTPUT_PATH = join(SCHEMA_DIR, "integrity.json");

async function main() {
  const entries = await readdir(SCHEMA_DIR);
  const schemaFiles = entries
    .filter((name) => name.endsWith(".schema.json"))
    .sort();

  if (schemaFiles.length === 0) {
    throw new Error(
      `build-schema-integrity: no *.schema.json files found in ${SCHEMA_DIR}`
    );
  }

  /** @type {Record<string, string>} */
  const integrity = {};
  for (const filename of schemaFiles) {
    const raw = await readFile(join(SCHEMA_DIR, filename), "utf8");
    const canonical = JSON.stringify(JSON.parse(raw));
    integrity[filename] = createHash("sha256")
      .update(canonical, "utf8")
      .digest("hex");
  }

  // Stable JSON output: keys are already insertion-ordered from the sorted
  // file list, and a trailing newline keeps editors and prettier happy.
  const json = `${JSON.stringify(integrity, null, 2)}\n`;
  await writeFile(OUTPUT_PATH, json, "utf8");

  // Concise log so CI build output stays readable.
  console.log(
    `build-schema-integrity: wrote ${schemaFiles.length} hashes to schemas/integrity.json`
  );
  for (const [filename, hex] of Object.entries(integrity)) {
    console.log(`  ${hex.slice(0, 12)}…  ${filename}`);
  }
}

main().catch((err) => {
  console.error("build-schema-integrity failed:", err);
  process.exit(1);
});
