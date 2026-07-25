/**
 * Bundle validation utilities
 *
 * Validates that imported data is a valid current-version DocumentBundle.
 * Older versions (e.g., v0.2) are silently upgraded via `migrateBundle`
 * before validation, so existing IndexedDB records load without manual steps.
 */

import { BUNDLE_VERSION } from "./constants.js";
import { migrateBundle } from "./migrate.js";
import type { DocumentBundle } from "./types.js";

/**
 * Validate that imported data is a valid current-version (v0.4) DocumentBundle.
 *
 * Pre-validation, the data is run through `migrateBundle` so older
 * versions (v0.2, v0.3) upgrade transparently on read. Bundles must have at
 * least one of `source` or `target` (or both, for the bilingual case).
 *
 * @param data - Raw data to validate
 * @returns Validated DocumentBundle (post-migration)
 * @throws Error if data is invalid or wrong version
 */
export function validateBundle(data: unknown): DocumentBundle {
  if (!data || typeof data !== "object") {
    throw new Error("Invalid bundle: expected object");
  }

  const migrated = migrateBundle(data) as Record<string, unknown>;

  if (migrated.version !== BUNDLE_VERSION) {
    throw new Error(
      `Unsupported bundle version: ${String(migrated.version)}. Expected ${BUNDLE_VERSION}`
    );
  }

  if (!migrated.meta) {
    throw new Error("Invalid bundle: missing required field (meta)");
  }
  if (migrated.source === undefined && migrated.target === undefined) {
    throw new Error(
      "Invalid bundle: must have at least one of source or target"
    );
  }

  const meta = migrated.meta as Record<string, unknown>;
  if (typeof meta.id !== "string" || !meta.id) {
    throw new Error("Invalid bundle: meta.id must be a non-empty string");
  }
  if (
    meta.sourceLanguage !== undefined &&
    typeof meta.sourceLanguage !== "string"
  ) {
    throw new Error("Invalid bundle: meta.sourceLanguage must be a string");
  }
  if (
    meta.targetLanguage !== undefined &&
    typeof meta.targetLanguage !== "string"
  ) {
    throw new Error("Invalid bundle: meta.targetLanguage must be a string");
  }

  if (migrated.source !== undefined) {
    const source = migrated.source as Record<string, unknown>;
    if (typeof source.text !== "string") {
      throw new Error("Invalid bundle: source.text must be a string");
    }
  }

  if (migrated.target !== undefined) {
    const target = migrated.target as Record<string, unknown>;
    if (typeof target.text !== "string") {
      throw new Error("Invalid bundle: target.text must be a string");
    }
  }

  // Unified review record (v0.4) is optional; when present it must be the
  // paragraph-keyed shape (`units` map + `pendingProposals` array).
  if (migrated.review !== undefined) {
    const review = migrated.review as Record<string, unknown>;
    if (
      typeof review !== "object" ||
      review === null ||
      typeof review.units !== "object" ||
      review.units === null ||
      !Array.isArray(review.pendingProposals)
    ) {
      throw new Error(
        "Invalid bundle: review must have a units object and a pendingProposals array"
      );
    }
  }

  return migrated as unknown as DocumentBundle;
}
