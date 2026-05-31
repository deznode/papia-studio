/**
 * Cross-reference selectors for glossary ↔ dictionary integration (spec 049).
 *
 * Pure functions only. The index is derived at render time from live Dexie
 * snapshots; nothing here is persisted (ADR-0021).
 *
 * Match rules:
 * - English (glossary `source` ↔ dictionary `english`): case-insensitive,
 *   whitespace-tolerant (trim + lowercase).
 * - Kriolu (glossary `targets` ↔ dictionary `word`): ALUPEC-exact, no
 *   normalization. Curators distinguish e.g. `nha` vs `ña` deliberately.
 */

import type { GlossaryEntry } from "@papia/text-core";
import type { Collection, CollectionEntry } from "@/lib/storage/db";

/**
 * Per-row hit returned by {@link dictHitsForTargets}. Multi-collection matches
 * yield one hit per matching entry — callers dedupe by `collectionId` if they
 * want one-per-collection display (e.g. the FR-003 tooltip "in: A, B").
 *
 * The shape intentionally mirrors the `EntryOrigin` `kind: 'collection'`
 * variant (T-06) so consumers can pass hits straight through without remapping.
 */
export interface CollectionHit {
  collectionId: string;
  collectionName: string;
  entryUid: string;
}

/**
 * Memoizable cross-ref index. Plain-object shape (no Map/Set) so React `useMemo`
 * + identity comparison stays cheap and the value is JSON-roundtrippable for
 * debugging snapshots.
 *
 * - `glossaryByEnglishKey`: keyed by `trim().toLowerCase()` of `GlossaryEntry.source`.
 * - `hitsByHeadword`: keyed by ALUPEC-exact `CollectionEntry.word`; value is the
 *   pre-resolved hit list (collection name already joined in).
 */
export interface CrossRefIndex {
  glossaryByEnglishKey: Record<string, GlossaryEntry>;
  hitsByHeadword: Record<string, CollectionHit[]>;
}

const EMPTY_INDEX: CrossRefIndex = Object.freeze({
  glossaryByEnglishKey: Object.freeze({}) as Record<string, GlossaryEntry>,
  hitsByHeadword: Object.freeze({}) as Record<string, CollectionHit[]>,
}) as CrossRefIndex;

function normalizeEnglish(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.toLowerCase();
}

/**
 * Build the cross-ref index in O(n + m). Caller is responsible for memoization
 * on `[glossaryEntries, collections, collectionEntries]` snapshot identity.
 *
 * Collections are passed separately because `CollectionEntry` carries only the
 * FK; the index joins names in once so per-row consumers stay O(1).
 *
 * Entries whose `collectionId` does not match any provided `Collection` row are
 * skipped silently (defensive against transient delete-reconcile races).
 */
export function buildCrossRefIndex(
  glossaryEntries: readonly GlossaryEntry[],
  collections: readonly Collection[],
  collectionEntries: readonly CollectionEntry[]
): CrossRefIndex {
  if (glossaryEntries.length === 0 && collectionEntries.length === 0) {
    return EMPTY_INDEX;
  }

  const glossaryByEnglishKey: Record<string, GlossaryEntry> = {};
  for (const entry of glossaryEntries) {
    const key = normalizeEnglish(entry.source);
    if (key === null) continue;
    glossaryByEnglishKey[key] = entry;
  }

  const collectionNameById = new Map<string, string>();
  for (const coll of collections) {
    collectionNameById.set(coll.id, coll.name);
  }

  const hitsByHeadword: Record<string, CollectionHit[]> = {};
  for (const entry of collectionEntries) {
    const collectionName = collectionNameById.get(entry.collectionId);
    if (collectionName === undefined) continue;
    const bucket =
      hitsByHeadword[entry.word] ?? (hitsByHeadword[entry.word] = []);
    bucket.push({
      collectionId: entry.collectionId,
      collectionName,
      entryUid: entry.id,
    });
  }

  return { glossaryByEnglishKey, hitsByHeadword };
}

/**
 * O(1) glossary lookup for a dictionary entry's English gloss.
 *
 * @returns The matching `GlossaryEntry`, or `null` when input is empty or no
 *   glossary entry matches. Last-write-wins if two glossary rows normalize to
 *   the same key — callers should treat that as a curator-side issue.
 */
export function glossaryForEntry(
  index: CrossRefIndex,
  englishGloss: string | null | undefined
): GlossaryEntry | null {
  const key = normalizeEnglish(englishGloss);
  if (key === null) return null;
  return index.glossaryByEnglishKey[key] ?? null;
}

/**
 * O(k) dictionary-hit lookup for a glossary entry's `targets` (where k is the
 * total number of matching entries). Returns one hit per matching entry.
 *
 * Duplicate targets in the input are deduped before lookup (a target listed
 * twice will not double-count).
 */
export function dictHitsForTargets(
  index: CrossRefIndex,
  targets: readonly string[] | null | undefined
): CollectionHit[] {
  if (!targets || targets.length === 0) return [];
  const seen = new Set<string>();
  const out: CollectionHit[] = [];
  for (const target of targets) {
    if (seen.has(target)) continue;
    seen.add(target);
    const hits = index.hitsByHeadword[target];
    if (!hits) continue;
    for (const hit of hits) out.push(hit);
  }
  return out;
}
