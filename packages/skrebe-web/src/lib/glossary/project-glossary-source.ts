/**
 * project-glossary-source — resolve which glossary entries the linter should
 * see, given the current storage mode and project-config snapshot.
 *
 * Per ADR-0012 P2/P4 and spec 036 §Goals:
 * - FS mode + `papia.glossary.json` present → project-root glossary is canonical
 * - FS mode without that file → fall back to IDB-backed glossary
 * - IDB mode → IDB-backed glossary (existing behavior, unchanged)
 *
 * The function is pure and stateless so it can be exercised by table-driven
 * tests without mounting any React tree.
 */

import type { GlossaryEntry, ProjectGlossary } from "@papia/text-core";
import type { StorageMode } from "@/components/storage/StorageModeProvider";

export interface ResolveEffectiveGlossaryInputs {
  /** Current storage mode (`"fs"` or `"idb"`). */
  mode: StorageMode;
  /** Parsed project glossary, or `null` when the file is absent or unloaded. */
  projectGlossary: ProjectGlossary | null;
  /**
   * IDB-backed glossary entries (typically the merged global + per-bundle
   * entries returned by `useEffectiveGlossary`). Used as the fallback when
   * the project file is absent or storage mode is IDB.
   */
  idbEntries: GlossaryEntry[];
}

/**
 * Decide which glossary entries the ALUPEC linter should consume.
 *
 * Returns the project glossary entries when in FS mode and the file is
 * present; falls back to the IDB-backed entries otherwise. Never merges the
 * two — when the project file exists it takes precedence per ADR-0012 P1
 * ("file is canonical").
 */
export function resolveEffectiveGlossary(
  inputs: ResolveEffectiveGlossaryInputs
): GlossaryEntry[] {
  const { mode, projectGlossary, idbEntries } = inputs;

  if (mode === "fs" && projectGlossary !== null) {
    return projectGlossary.entries;
  }

  return idbEntries;
}
