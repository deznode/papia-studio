/**
 * preset-bundle-import — atomic commit handler for the joint preset
 * bundle (spec-049 T-23, FR-008). Wraps `collections + collectionEntries
 * + globalGlossary` in a single `db.transaction('rw', ...)` so a
 * mid-transaction throw rolls back ALL writes (Risk 4 mitigation).
 *
 * Glossary merge is custom: a case-insensitive + whitespace-trimmed
 * `source` lookup against `existingSources` skips duplicates before the
 * `bulkAdd` survivors. We do NOT reuse `importGlossaryJSON` — its
 * `bulkPut` overwrites on `id` conflict, which is wrong semantics for
 * curator hand-off (Risk 6 mitigation).
 */
import { nanoid } from "nanoid";
import type { GlossaryEntry } from "@papia/text-core";
import {
  isValidGlossaryEntryRow,
  type PapiaPresetBundle,
} from "./preset-bundle-io";
import type { BundleDatabase, CollectionEntry } from "@/lib/storage/db";

/**
 * Result of a successful commit. The caller (workbench) reads
 * `landingCollectionId` to flip `activeProvider` so the imported
 * collection auto-opens in the workbench (FR-008 AC).
 */
export interface PresetBundleCommitResult {
  landingCollectionId: string;
  landingCollectionName: string;
  collectionEntriesAdded: number;
  glossaryAdded: number;
  glossarySkipped: number;
}

/**
 * Atomic write of a parsed preset bundle. Runs everything inside a
 * single `db.transaction('rw', ...)`. Throws bubble up to the caller,
 * where the modal stays in `preview` phase and surfaces the error —
 * Dexie auto-rolls back the transaction (FR-008 AC + Risk 4).
 *
 * @param bundle  Pre-validated bundle from `parsePresetBundle`.
 * @param existingSources  Set of lowercase+trimmed `source` values
 *   already in `db.globalGlossary`. Passed from the modal's preview
 *   stats — no need to recompute inside the transaction.
 * @param existingCollectionNames  Set of names already taken in
 *   `db.collections`, used to compute the collision suffix `(N)`.
 * @param db  BundleDatabase instance (real Dexie or fake-indexeddb in tests).
 */
export async function commitPresetBundle(
  bundle: PapiaPresetBundle,
  existingSources: Set<string>,
  existingCollectionNames: Set<string>,
  db: BundleDatabase
): Promise<PresetBundleCommitResult> {
  const now = Date.now();
  const landingCollectionName = uniqueCollectionName(
    bundle.collection.name ?? "Imported bundle",
    existingCollectionNames
  );
  const landingCollectionId = nanoid();

  const entryRows: CollectionEntry[] = bundle.collection.words.map((w) => ({
    id: nanoid(),
    collectionId: landingCollectionId,
    word: typeof w === "string" ? w : w.word,
    ...(typeof w !== "string" && w.english !== undefined
      ? { english: w.english }
      : {}),
    ...(typeof w !== "string" && w.pos !== undefined ? { pos: w.pos } : {}),
    ...(typeof w !== "string" && w.dialect !== undefined
      ? { dialect: w.dialect }
      : {}),
    ...(typeof w !== "string" && w.example !== undefined
      ? { example: w.example }
      : {}),
    ...(typeof w !== "string" && w.notes !== undefined
      ? { notes: w.notes }
      : {}),
    flags: ["needs-review"],
    createdAt: now,
  }));

  let glossaryAdded = 0;
  let glossarySkipped = 0;

  await db.transaction(
    "rw",
    db.collections,
    db.collectionEntries,
    db.globalGlossary,
    async () => {
      // Recompute the duplicate-source set from the LIVE table inside the
      // transaction so a concurrent globalGlossary write between the
      // modal's `existingSources` snapshot and this commit can't sneak a
      // duplicate `source` past the merge rule. `existingSources` is kept
      // as a parameter for the preview stats (now treated as a hint).
      const liveGlossary = await db.globalGlossary.toArray();
      const seen = new Set<string>(existingSources);
      for (const g of liveGlossary) seen.add(g.source.trim().toLowerCase());

      const survivors: GlossaryEntry[] = [];
      for (const entry of bundle.glossary) {
        if (!isValidGlossaryEntryRow(entry)) {
          // Malformed rows are dropped — `parsePresetBundle` already
          // validates the envelope; this is defense-in-depth.
          glossarySkipped++;
          continue;
        }
        const norm = entry.source.trim().toLowerCase();
        if (seen.has(norm)) {
          glossarySkipped++;
          continue;
        }
        // Explicit field copy (not `{...entry, id}`) so foreign keys on the
        // parsed row — `_origin`, future fields, prototype-shaped junk —
        // never reach Dexie. `isValidGlossaryEntryRow` doesn't cover every
        // optional field, so we list them here.
        const survivor: GlossaryEntry = {
          id: nanoid(),
          source: entry.source,
          targets: [...entry.targets],
          policy: entry.policy,
        };
        if (entry.context !== undefined) survivor.context = entry.context;
        if (entry.notes !== undefined) survivor.notes = entry.notes;
        if (entry.targetMeta !== undefined)
          survivor.targetMeta = entry.targetMeta;
        survivors.push(survivor);
        seen.add(norm);
      }

      glossaryAdded = survivors.length;

      await db.collections.add({
        id: landingCollectionId,
        name: landingCollectionName,
        createdAt: now,
        updatedAt: now,
      });
      if (entryRows.length > 0) {
        await db.collectionEntries.bulkAdd(entryRows);
      }
      if (survivors.length > 0) {
        await db.globalGlossary.bulkAdd(survivors);
      }
    }
  );

  return {
    landingCollectionId,
    landingCollectionName,
    collectionEntriesAdded: entryRows.length,
    glossaryAdded,
    glossarySkipped,
  };
}

/**
 * Append `(2)`, `(3)`, …  until the name is unique against
 * `existingNames`. Mirrors the spec-048 collection-rename collision
 * pattern.
 */
export function uniqueCollectionName(
  base: string,
  existingNames: Set<string>
): string {
  const trimmed = base.trim() || "Imported bundle";
  if (!existingNames.has(trimmed)) return trimmed;
  let n = 2;
  while (existingNames.has(`${trimmed} (${n})`)) {
    n++;
  }
  return `${trimmed} (${n})`;
}
