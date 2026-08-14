/**
 * Demo data seeder — populates IndexedDB with preset fixture data.
 *
 * Idempotent: checks for sentinel bundle before writing.
 * Dynamically imports demo-fixtures.ts to keep it out of main bundle.
 */

import { db } from "@/lib/storage/db";
import { TranslationMemoryService } from "@/lib/storage/translation-memory";
import { GlobalGlossaryService } from "@/lib/storage/global-glossary";

export interface SeedResult {
  seeded: boolean;
  firstBundleId: string;
}

export async function seedDemo(): Promise<SeedResult> {
  const SENTINEL_ID = "demo-001-welcome-guide";

  // Idempotency: skip if demo data already exists
  const existing = await db.bundles.get(SENTINEL_ID);
  if (existing) {
    return { seeded: false, firstBundleId: SENTINEL_ID };
  }

  // Dynamic import keeps fixture data out of main bundle
  const fixtures = await import("./demo-fixtures");

  // Ensure default collection exists
  const now = Date.now();
  await db.collections.put({
    id: "default-user-collection",
    name: "My words",
    createdAt: now,
    updatedAt: now,
  });

  // Write all data types
  await db.bundles.bulkPut([
    fixtures.DEMO_BUNDLE_1,
    fixtures.DEMO_BUNDLE_2,
    fixtures.DEMO_BUNDLE_3,
    fixtures.DEMO_BUNDLE_4,
  ]);
  await TranslationMemoryService.bulkImport(fixtures.DEMO_TM_ENTRIES);
  await db.collectionEntries.bulkPut(fixtures.DEMO_COLLECTION_ENTRIES);
  await GlobalGlossaryService.bulkCreate(fixtures.DEMO_GLOBAL_GLOSSARY);
  await db.wordCorrections.bulkPut(fixtures.DEMO_WORD_CORRECTIONS);

  return { seeded: true, firstBundleId: SENTINEL_ID };
}
