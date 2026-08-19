/**
 * Demo data seeder — populates IndexedDB with preset fixture data.
 *
 * Idempotent: checks for sentinel bundle before writing.
 * Dynamically imports demo-fixtures.ts to keep it out of main bundle.
 */

import { db } from "@/lib/storage/db";
import { TranslationMemoryService } from "@/lib/storage/translation-memory";
import { GlobalGlossaryService } from "@/lib/storage/global-glossary";
import { ensureDefaultCollection } from "@/lib/storage/user-words";

export interface SeedResult {
  seeded: boolean;
  firstBundleId: string;
}

/**
 * Must match `DEMO_BUNDLE_ID_1` in demo-fixtures.ts. Kept as a literal rather
 * than imported so the idempotency check below can short-circuit *before* the
 * dynamic import pulls in the fixture chunk.
 */
const SENTINEL_ID = "demo-001-welcome-guide";

export async function seedDemo(): Promise<SeedResult> {
  // Idempotency: skip if demo data already exists
  const existing = await db.bundles.get(SENTINEL_ID);
  if (existing) {
    return { seeded: false, firstBundleId: SENTINEL_ID };
  }

  // Dynamic import keeps fixture data out of main bundle. Must resolve before
  // the transaction opens — awaiting a non-Dexie promise inside one kills it.
  const fixtures = await import("./demo-fixtures");

  // One transaction so the sentinel bundle only ever lands alongside the rest:
  // a mid-seed throw rolls back every table, leaving a re-runnable empty DB.
  await db.transaction(
    "rw",
    [
      db.collections,
      db.bundles,
      db.translationMemory,
      db.collectionEntries,
      db.globalGlossary,
      db.wordCorrections,
    ],
    async () => {
      await ensureDefaultCollection();
      await db.bundles.bulkPut(fixtures.DEMO_BUNDLES);
      await TranslationMemoryService.bulkImport(fixtures.DEMO_TM_ENTRIES);
      await db.collectionEntries.bulkPut(fixtures.DEMO_COLLECTION_ENTRIES);
      await GlobalGlossaryService.bulkCreate(fixtures.DEMO_GLOBAL_GLOSSARY);
      await db.wordCorrections.bulkPut(fixtures.DEMO_WORD_CORRECTIONS);
    }
  );

  return { seeded: true, firstBundleId: SENTINEL_ID };
}
