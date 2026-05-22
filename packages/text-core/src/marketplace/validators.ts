/**
 * Runtime validators for the marketplace JSON Schemas (spec-043, T-03).
 *
 * Strategy:
 *   1. Schemas are bundled as JSON modules from `text-core/schemas/`.
 *   2. `integrity.json` (built by `scripts/build-schema-integrity.mjs`,
 *      T-02b) records the canonical-form SHA-256 of each schema. At
 *      module load we recompute the same canonical-form hash and assert
 *      it matches; mismatch throws `CatalogIntegrityError`.
 *   3. Once integrity passes, we build a Zod validator per schema via
 *      `z.fromJSONSchema()` (Zod 4.3+, December 2025 — see spec.md
 *      Resolved Decision 4 for why we use Zod over Ajv).
 *
 * Why lazy: SHA-256 is async (`crypto.subtle.digest` returns a Promise),
 * and module-load side effects can't await. We expose `getValidators()`
 * which returns a memoized promise — the integrity check runs once on
 * first use, and subsequent calls reuse the same validators.
 *
 * For tests that want to assert mismatch behavior, use the unexported
 * `__buildValidatorsForTest()` (also imported by the test file via the
 * `vitest` module-internal pattern).
 */

import { z, type ZodType } from "zod";
import catalogIndexSchema from "../../schemas/catalog-index.schema.json" with { type: "json" };
import glossaryEntrySchema from "../../schemas/glossary-entry.schema.json" with { type: "json" };
import presetManifestSchema from "../../schemas/preset-manifest.schema.json" with { type: "json" };
import integrityManifest from "../../schemas/integrity.json" with { type: "json" };
import { CatalogIntegrityError } from "./types.js";

/**
 * Filename keys exactly match the entries in `schemas/integrity.json`.
 * Keep these strings literal so a renamed schema file fails fast.
 */
const SCHEMA_REGISTRY = [
  {
    file: "catalog-index.schema.json",
    schema: catalogIndexSchema,
  },
  {
    file: "glossary-entry.schema.json",
    schema: glossaryEntrySchema,
  },
  {
    file: "preset-manifest.schema.json",
    schema: presetManifestSchema,
  },
] as const;

export interface MarketplaceValidators {
  /** Catalog index (`index.json`). */
  catalogIndexValidator: ZodType;
  /** Per-preset glossary file (`glossary.json`). */
  glossaryFileValidator: ZodType;
  /** Per-preset manifest (`manifest.json`). */
  presetManifestValidator: ZodType;
}

let validatorsPromise: Promise<MarketplaceValidators> | null = null;

/**
 * Lazily construct (and memoize) the Zod validators. First call performs
 * the integrity check + `z.fromJSONSchema()` construction; subsequent
 * calls return the cached promise. If the integrity check fails, the
 * memoized promise is the rejection — callers that want to retry must
 * call `__resetValidatorsForTest()` first.
 */
export function getValidators(): Promise<MarketplaceValidators> {
  if (!validatorsPromise) {
    validatorsPromise = buildValidators();
  }
  return validatorsPromise;
}

/**
 * Reset the validator cache. Test-only — production callers always
 * want the memoized version. Exported separately so production code
 * doesn't accidentally reach for it.
 */
export function __resetValidatorsForTest(): void {
  validatorsPromise = null;
}

async function buildValidators(): Promise<MarketplaceValidators> {
  await assertSchemaIntegrity();
  // Cast: JSON modules infer `$schema` as the wide `string`, while
  // z.fromJSONSchema's parameter type narrows `$schema` to a literal
  // union of supported drafts. The bundled schemas declare draft 2020-12
  // (which IS in Zod's accepted set), so the cast is sound at runtime —
  // it's a known TypeScript gap around JSON-module type inference.
  type JsonSchemaArg = Parameters<typeof z.fromJSONSchema>[0];
  return {
    catalogIndexValidator: z.fromJSONSchema(
      catalogIndexSchema as unknown as JsonSchemaArg
    ),
    glossaryFileValidator: z.fromJSONSchema(
      glossaryEntrySchema as unknown as JsonSchemaArg
    ),
    presetManifestValidator: z.fromJSONSchema(
      presetManifestSchema as unknown as JsonSchemaArg
    ),
  };
}

async function assertSchemaIntegrity(): Promise<void> {
  const recorded = integrityManifest as Record<string, string>;
  for (const { file, schema } of SCHEMA_REGISTRY) {
    const expected = recorded[file];
    if (!expected) {
      throw new CatalogIntegrityError(
        `schema integrity entry missing for ${file}`,
        file,
        "<missing>",
        "<unknown>"
      );
    }
    const observed = await sha256Hex(canonicalJson(schema));
    if (observed !== expected) {
      throw new CatalogIntegrityError(
        `schema integrity mismatch for ${file}`,
        file,
        expected,
        observed
      );
    }
  }
}

/**
 * Canonical JSON form for hashing — must match what the build script
 * computes. `JSON.stringify(parsedObject)` preserves the object's
 * insertion-order keys (per ECMA-262), which matches the original
 * file's key order on V8/JavaScriptCore. Whitespace and trailing
 * newlines are normalized away.
 */
function canonicalJson(value: unknown): string {
  return JSON.stringify(value);
}

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const hashBuf = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hashBuf), (b) =>
    b.toString(16).padStart(2, "0")
  ).join("");
}
