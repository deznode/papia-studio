/**
 * Bundle editor-mode derivation (spec 050 — proofread mode).
 *
 * `DocumentBundle.mode` is an additive optional field — bundles authored
 * before spec 050 don't have it and must keep loading without migration.
 * `getBundleMode()` is the canonical reader: explicit `mode` wins; when
 * absent, the mode is derived from the presence of a non-empty `source`
 * (bilingual ⇔ source pane is meant to be edited).
 *
 * Used by `/editor/[id]/page.tsx` to decide between the single-pane
 * proofread shell (`monolingual`) and the existing `SplitView`
 * (`bilingual`).
 */

import type { DocumentBundle } from "./types.js";

export type BundleMode = NonNullable<DocumentBundle["mode"]>;

export function getBundleMode(
  bundle: Pick<DocumentBundle, "mode" | "source">
): BundleMode {
  if (bundle.mode === "monolingual" || bundle.mode === "bilingual") {
    return bundle.mode;
  }
  // Derivation: a bundle without an explicit mode is monolingual iff its
  // source pane is absent or empty after trimming. Whitespace-only source
  // counts as empty (a user can't meaningfully review against blank prose).
  const sourceText = bundle.source?.text;
  if (sourceText === undefined || sourceText.trim().length === 0) {
    return "monolingual";
  }
  return "bilingual";
}

export function isMonolingualBundle(
  bundle: Pick<DocumentBundle, "mode" | "source">
): boolean {
  return getBundleMode(bundle) === "monolingual";
}
