/**
 * Dictionary entry visibility (spec 065 FR-001 / finding `P0-1`).
 *
 * 755 of the 3,196 bundled Peace Corps entries carry row-misaligned — i.e.
 * factually wrong — glosses (`abajour` is a lampshade, not a kitchen). They all
 * carry `confidence: 0`. Showing them to a first-time visitor reads as "this
 * tool is broken", so default Browse hides them. The marker is never stripped:
 * the entries are still there, still flagged, one checkbox away.
 *
 * Spec 064 (lexicon build pipeline) is the real fix for the underlying data.
 * This is the presentation gate and ships independently of it.
 */

import type { DictEntry } from "@papia/text-core";
import type { WordCorrection } from "@/lib/storage/db";

/**
 * The ADR-0011 Phase-0 virtual `needs-review` predicate: an entry whose source
 * extraction produced no usable confidence, and which no curator has since
 * acknowledged.
 *
 * `reviewedAt` is deliberately separate from `flags` (spec 047 W5d) — editing a
 * gloss does not implicitly resolve a low-confidence review, so this must read
 * `reviewedAt` and not `flags.length`.
 *
 * ## Callers must scope this to bundled providers
 *
 * This predicate says nothing about *why* `confidence` is 0, and the two
 * producers mean opposite things by it:
 *
 * - `BundledProvider` passes through the extraction confidence baked into the
 *   wordlist. Zero means "we do not trust this row" — hide it.
 * - `UserCollectionProvider.toEntry` *synthesizes* `confidence: 0` from the
 *   user's own `needs-review` / `ocr-artifact` flags
 *   (`user-collection-provider.ts`). Zero means "the curator flagged this
 *   themselves" — hiding it would make a freshly imported collection render
 *   empty, since every import path lands rows flagged `needs-review`
 *   (`ImportCollectionDialog`, `preset-bundle-import`, `MobileDictionary`,
 *   `DictionaryWorkbench`).
 *
 * So the hide is gated on bundled membership at each call site, not in here.
 * `useDictionaryEntries` uses its existing `bundledIds` set; `WordListPanel`
 * browses Peace Corps exclusively.
 *
 * ## Known duplication left in place
 *
 * The same expression is inlined at the badge/count call sites —
 * `useDictionaryEntries` (flag filter, facets, progress), `DictionaryList`,
 * `EntryDetail`, `mobile/MobileList`, `mobile/MobileDetail`. Those decide
 * whether to *draw a marker*, not whether to show a row, and spec 065 leaves
 * them alone. Consolidating them is a safe follow-up.
 */
export function isUnverifiedEntry(
  entry: DictEntry,
  correction?: WordCorrection
): boolean {
  return entry.confidence === 0 && !correction?.reviewedAt;
}
