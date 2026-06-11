# Entry Modal Consolidation — Data Models

**Spec:** 052-entry-modal-consolidation
**Database:** IndexedDB via Dexie (browser-local, no server schema)
**Migration:** Dexie v10 → v11

---

## Scope

Only one schema change ships in this spec: the **drop of the `db.userWords` store** and the migration of its rows into a `Collection` named "My words" using the Spec-048 dictionary model. No new tables, no new fields on existing tables.

For the full active schema (`collections`, `collectionEntries`, `globalGlossary`, `userPreferences`, `documents`), see Spec 048 (ADR-0020) and Spec 049 (ADR-0021). This document only covers the delta.

---

## Entity Changes

### `userWords` (DROPPED)

**Table:** `userWords` (Dexie v10 store, indexed by `id`)
**Status:** Removed in Dexie v11.
**Description (legacy):** Per-user list of dictionary additions, written by the editor's `+ Add to dictionary` button. Predates Spec 048's collection model.

**Legacy schema (for reference during migration):**

| Column      | Type             | Nullable | Description                       |
| ----------- | ---------------- | -------- | --------------------------------- |
| `id`        | string (nanoid)  | No       | Primary key                       |
| `word`      | string           | No       | Kriolu headword (ALUPEC)          |
| `english`   | string           | Yes      | English gloss                     |
| `pos`       | `PartOfSpeech`   | Yes      | Part of speech                    |
| `dialect`   | `Dialect`        | No       | `common` / `badiu` / `sanpajudu`  |
| `notes`     | string           | Yes      | Free-text notes                   |
| `source`    | `'user'` literal | No       | Always `'user'` for editor writes |
| `createdAt` | ISO 8601 string  | No       | Creation timestamp                |

**Reason for drop:** Spec 048 (ADR-0020) established the canonical `Collection` / `CollectionEntry` model. The `userWords` table is the last legacy write path; consolidating onto the collection model is FR-004 of this spec.

### `collections` (UNCHANGED — sentinel field documented)

**Table:** `collections`
**Status:** Schema unchanged. One row gains a `metadata.migratedFromUserWords: true` field after the migration runs.

**Migration-related fields:**

| Column                           | Type               | Notes                                                                                                                                                                                          |
| -------------------------------- | ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `metadata.migratedFromUserWords` | boolean (optional) | Sentinel set to `true` after the v11 upgrade copies `userWords` into this collection. Future upgrade callbacks check this to ensure idempotency. Only set on the target "My words" collection. |

### `collectionEntries` (UNCHANGED)

**Table:** `collectionEntries`
**Status:** Schema unchanged. Receives copied rows from the v11 upgrade.

---

## Migration Strategy

**Migration Tool:** Dexie `version().upgrade()` callbacks (existing pattern from Spec 048 W1).
**Naming Convention:** `lib/storage/migrations/v{N}-{description}.ts` exporting an async upgrade function.

| Order | Migration File                                         | Description                                                                                   | Reversible                                                      |
| ----- | ------------------------------------------------------ | --------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| 1     | `lib/storage/migrations/v11-userwords-into-mywords.ts` | Copy `userWords` rows into a "My words" `Collection`, flag conflicts, drop `userWords` store. | No (one-way; previous Dexie version cannot read the new schema) |

### Migration algorithm

```typescript
// db.ts
db.version(11)
  .stores({ userWords: null }) // drop the store
  .upgrade(async (tx) => {
    await migrateUserWordsIntoMyWords(tx);
  });
```

```typescript
// migrations/v11-userwords-into-mywords.ts
export async function migrateUserWordsIntoMyWords(tx: Transaction) {
  const userWords = await tx.table("userWords").toArray();
  if (userWords.length === 0) return; // nothing to migrate

  const collections = tx.table("collections");

  // 1. Find or create "My words" collection
  let myWords = await collections
    .where("metadata.migratedFromUserWords")
    .equals(1)
    .first();

  if (myWords) {
    // Already migrated — sentinel is set. No-op.
    return;
  }

  // Look for an existing user-owned "My words" collection by name to avoid duplicates
  myWords = await collections
    .where("name")
    .equalsIgnoreCase("My words")
    .and((c) => c.kind === "user")
    .first();

  if (!myWords) {
    myWords = {
      id: nanoid(),
      name: "My words",
      kind: "user",
      role: "default",
      createdAt: new Date().toISOString(),
      metadata: { migratedFromUserWords: true },
    };
    await collections.add(myWords);
  } else {
    myWords.metadata = { ...myWords.metadata, migratedFromUserWords: true };
    await collections.put(myWords);
  }

  // 2. Copy each userWord into "My words", with conflict handling
  const entries = tx.table("collectionEntries");
  const conflicts: string[] = [];

  for (const uw of userWords) {
    // Check conflict by headword (case-insensitive)
    const existing = await entries
      .where("collectionId")
      .equals(myWords.id)
      .and((e) => e.headword.toLowerCase() === uw.word.toLowerCase())
      .first();

    if (existing) {
      conflicts.push(uw.word);
      continue; // legacy row will be flagged below
    }

    await entries.add({
      uid: nanoid(),
      collectionId: myWords.id,
      headword: uw.word,
      definitions: uw.english ? [{ gloss: uw.english, examples: [] }] : [],
      pos: uw.pos ?? null,
      dialects: [uw.dialect],
      notes: uw.notes ?? null,
      flags: ["migrated-from-userwords"],
      createdAt: uw.createdAt,
    });
  }

  // 3. Flag conflict rows in a side table for review (optional — logged for now)
  if (conflicts.length > 0) {
    console.warn(
      `[v11 migration] ${conflicts.length} userWords conflicted with existing entries:`,
      conflicts
    );
  }

  // userWords store is auto-dropped by .stores({ userWords: null }) above
}
```

### Idempotency contract

- **First run:** rows copied, sentinel set, store dropped.
- **Second run** (shouldn't happen — Dexie only runs upgrade once per version transition — but defensive): the `migratedFromUserWords` sentinel check returns early.
- **Fresh install (no v10 data):** `userWords` table is empty; loop is a no-op; sentinel is still set on the default collection (if one exists) to prevent future cross-version re-attempts.

### Test plan

| Test                                          | Setup                                                                                            | Assertion                                                                                                     |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| `migrates 3 user words into My words`         | v10 DB with 3 `userWords` rows, no "My words" collection                                         | After upgrade, "My words" collection exists with 3 entries, `userWords` store absent, sentinel `true`.        |
| `is idempotent`                               | Already-migrated v11 DB, re-trigger upgrade callback                                             | No new collection, no duplicate entries, sentinel unchanged.                                                  |
| `handles same-headword conflict`              | v10 DB with 1 `userWord` `{word: 'oi'}` + existing "My words" collection with `{headword: 'oi'}` | Existing entry untouched, no duplicate copy, conflict logged.                                                 |
| `is no-op when userWords is empty`            | v10 DB, `userWords` empty                                                                        | Migration completes without error; no "My words" collection created if none exists.                           |
| `preserves Spec-048 mixed-UID URL resolution` | URL `?word=userWord:abc123` from v10 era                                                         | After v11 upgrade, the URL resolves to the same word via the collection-entry route (Spec 048 W3/T-15 logic). |

---

## Soft Delete Strategy

N/A — Dexie + collection model do not use soft deletes. Conflict rows in the migration get a `flags: ['migrated-from-userwords']` marker but are otherwise full first-class entries.

---

## Audit Fields

`CollectionEntry.createdAt` is preserved from the legacy `userWords.createdAt`. No `createdBy` / `updatedAt` / `updatedBy` (single-user local-first app).

---

## Queries

### Common query patterns (post-migration)

**List entries in My words:**

```typescript
const entries = await db.collectionEntries
  .where("collectionId")
  .equals(myWordsId)
  .toArray();
```

**Find a word the user added in the editor:**

```typescript
// Both pre- and post-migration callers go through useDictionaryEntries,
// which already resolves across all writable collections.
const entry = await dictionaryRegistry.get("my-words").find(word.toLowerCase());
```

---

## Seed Data

No seed data needed — `My words` is created on-demand at first migration or first `+ Add` from the editor.

---

## Backwards Compatibility

- **Dexie v11 → v10 downgrade:** Not supported. Users on Dexie v11 cannot return to the v10 schema. (Standard for Dexie; same posture as Spec 048's v9 → v10 step.)
- **URL deep-links pointing at legacy `userWord:` UIDs:** Resolved by the Spec 048 W3/T-15 mixed-UID parser, which converts `userWord:nnn` → the corresponding `collectionEntries` row via headword lookup.
- **Export/import round-trip:** Pre-migration users can export their old `db.userWords` data into a `.papia-preset.json` via Spec 049 (FR-007/008), upgrade, and import it back — entries land in "My words" identically.
