/**
 * Adopt preset glossary entries into text-core's `GlossaryEntry` shape (spec-043).
 *
 * The catalog's `glossary.json` uses a richer per-target object shape
 * (`{term, preferred?, dialect?, register?}`) than text-core's flat
 * `targets: string[]`. `adoptPresetEntry()` populates BOTH:
 *   - `targets[]` — preferred term first, then the rest (so existing
 *     code that reads `targets[0]` as "the preferred translation"
 *     continues to work);
 *   - `targetMeta[]` — index-aligned rich records for UI attribution
 *     and dialect/register-aware lookups.
 *
 * The conversion is total and lossless from the catalog's perspective —
 * every field except the wire-format-only `partOfSpeech` (handled
 * separately by callers that need it) survives the round-trip into
 * `GlossaryEntry`.
 */

import type { GlossaryEntry, TargetMeta } from "../glossary.js";
import type {
  GlossaryFileEntry,
  PresetManifest,
  PresetGlossaryTarget,
} from "./types.js";

/**
 * Project a preset's on-disk glossary entry into text-core's runtime
 * `GlossaryEntry` shape.
 *
 * @param entry — the raw entry from `glossary.json`
 * @param preset — the parsed manifest, used to derive a stable `id`
 *                 when `entry.id` is omitted
 */
export function adoptPresetEntry(
  entry: GlossaryFileEntry,
  preset: PresetManifest
): GlossaryEntry {
  const orderedTargets = orderByPreferred(entry.targets);
  const targets = orderedTargets.map((t) => t.term);
  const targetMeta: TargetMeta[] = orderedTargets.map((t) => ({
    term: t.term,
    ...(t.preferred !== undefined && { preferred: t.preferred }),
    ...(t.dialect !== undefined && { dialect: t.dialect }),
    ...(t.register !== undefined && { register: t.register }),
  }));

  return {
    id: entry.id ?? `${preset.id}:${entry.source}`,
    source: entry.source,
    targets,
    targetMeta,
    policy: entry.policy,
    ...(entry.notes !== undefined && { notes: entry.notes }),
    ...(entry.context !== undefined && { context: entry.context }),
  };
}

/**
 * Return targets sorted so the preferred one (if any explicitly flagged)
 * comes first; otherwise preserve input order. The catalog schema permits
 * at most one `preferred: true` per entry but doesn't enforce it; we just
 * pick the first match if multiple exist.
 *
 * When NO target is flagged `preferred`, the schema says "the first
 * target is treated as preferred", so we leave the order untouched.
 */
function orderByPreferred(
  targets: PresetGlossaryTarget[]
): PresetGlossaryTarget[] {
  const preferredIdx = targets.findIndex((t) => t.preferred === true);
  if (preferredIdx <= 0) return targets;
  const head = targets[preferredIdx];
  if (!head) return targets;
  return [head, ...targets.filter((_, i) => i !== preferredIdx)];
}
