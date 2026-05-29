# Dictionary Collections Data Models

**Spec:** 048-dictionary-collections
**Database:** Dexie (IndexedDB)

---

## Entity Relationship Diagram

```
┌────────────────────────┐         ┌──────────────────────────┐
│      collections       │         │    collectionEntries     │
├────────────────────────┤         ├──────────────────────────┤
│ id (PK)                │────────<│ collectionId (FK)        │
│ name                   │         │ id (PK)                  │
│ license? (nullable)    │         │ word                     │
│ description? (nullable)│         │ english? (nullable)      │
│ createdAt              │         │ pos? (nullable)          │
│ updatedAt              │         │ dialect? (nullable)      │
└────────────────────────┘         │ example? (nullable)      │
                                   │ notes? (nullable)        │
                                   │ flags? (nullable array)  │
                                   │ createdAt                │
                                   └──────────────────────────┘

  (compound index: [collectionId+word])
```

Two existing tables remain unchanged but conceptually related:

```
┌──────────────────────────┐  (unchanged — preserved for rollback)
│        userWords         │
└──────────────────────────┘

┌──────────────────────────┐  (unchanged — read-time overlay on any DictEntry)
│     wordCorrections      │
└──────────────────────────┘
```

---

## Enums

| Enum Name        | TypeScript Type                                                  | Values                                      | Description                                                                                   |
| ---------------- | ---------------------------------------------------------------- | ------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `PartOfSpeech`   | `import("@papia/text-core").PartOfSpeech`                        | `noun`, `verb`, `adj`, etc. (see text-core) | Part of speech for entries (consistent with PC wordlist).                                     |
| `Dialect`        | `import("@papia/text-core").Dialect`                             | `badiu`, `sanpajudu`, `common`              | Dialect tag.                                                                                  |
| `CorrectionFlag` | `"needs-review" \| "ocr-artifact" \| "non-kriolu" \| "informal"` | (from `db.ts`)                              | Reused from existing `userWords.flags` shape; powers ADR-0011 virtual `needs-review` overlay. |

**Note:** No new enums introduced. All types reused from text-core or existing `db.ts`.

---

## Entities

### Collection

**Table:** `db.collections`
**Description:** A user-owned bucket of dictionary entries with provenance metadata. One per `UserCollectionProvider` instance in the registry.

| Column        | Type     | Nullable | Default                                    | Description                                             |
| ------------- | -------- | -------- | ------------------------------------------ | ------------------------------------------------------- |
| `id`          | `string` | No       | `nanoid()` (or stable literal for default) | Primary key. Becomes `sourceId` of the provider.        |
| `name`        | `string` | No       | —                                          | Human-readable, shown in sidebar + AddWordModal picker. |
| `license`     | `string` | Yes      | `undefined`                                | E.g., "user-contributed", "CC-BY". Optional.            |
| `description` | `string` | Yes      | `undefined`                                | Optional free text shown in collection settings.        |
| `createdAt`   | `number` | No       | `Date.now()`                               | Indexed.                                                |
| `updatedAt`   | `number` | No       | `Date.now()`                               | Indexed. Updated on rename / metadata edits.            |

**Schema string (Dexie):** `"id, createdAt, updatedAt"`

**Indexes:**

- Primary `id` for O(1) lookup by collection id (used when reconciling registry).
- `createdAt` for stable display ordering in sidebar.
- `updatedAt` for "recently-used" affordances (future).

**Constraints:**

- `id === "default-user-collection"` is reserved for the migrated-from-`userWords` default collection. UI hard-gates: cannot be deleted.

**Relationships:**

- Has many `CollectionEntry` via `collectionId`.

---

### CollectionEntry

**Table:** `db.collectionEntries`
**Description:** A single dictionary entry inside a user collection. Schema mirrors the existing `UserWord` shape (so migration is a 1:1 field mapping) with `collectionId` added as the FK.

| Column         | Type               | Nullable | Default      | Description                                                                                                             |
| -------------- | ------------------ | -------- | ------------ | ----------------------------------------------------------------------------------------------------------------------- |
| `id`           | `string`           | No       | `nanoid()`   | Primary key. **Also serves as the user-collection provider's `DictEntry.uid`** (see ADR-0020 mixed-UID identity model). |
| `collectionId` | `string`           | No       | —            | FK to `collections.id`. Indexed.                                                                                        |
| `word`         | `string`           | No       | —            | ALUPEC headword (lowercased). Indexed.                                                                                  |
| `english`      | `string`           | Yes      | `undefined`  | Gloss.                                                                                                                  |
| `pos`          | `PartOfSpeech`     | Yes      | `undefined`  | Part of speech. Indexed.                                                                                                |
| `dialect`      | `Dialect`          | Yes      | `undefined`  | Dialect tag. Indexed.                                                                                                   |
| `example`      | `string`           | Yes      | `undefined`  | Usage example (unindexed).                                                                                              |
| `notes`        | `string`           | Yes      | `undefined`  | Curator notes (unindexed).                                                                                              |
| `flags`        | `CorrectionFlag[]` | Yes      | `undefined`  | E.g., `["needs-review"]`. Powers ADR-0011 virtual overlay.                                                              |
| `createdAt`    | `number`           | No       | `Date.now()` | Indexed.                                                                                                                |

**Schema string (Dexie):** `"id, collectionId, word, pos, dialect, createdAt, [collectionId+word]"`

**Indexes:**

- Primary `id`.
- Secondary `collectionId` for per-collection livequery dispatch.
- Compound `[collectionId+word]` for fast per-collection uniqueness checks and lookup by headword inside a specific collection.
- Secondary `word`, `pos`, `dialect`, `createdAt` for filtering parity with existing `userWords`.

**Constraints:**

- `(collectionId, word)` SHOULD be unique within a collection (enforced by application code, not by Dexie — Dexie compound indexes don't enforce uniqueness).
- `collectionId` MUST reference an existing `collections.id` (orphan rows are a bug; the delete-collection transaction must cascade).

**Relationships:**

- Belongs to `Collection` via `collectionId`.

---

## Migration Strategy

**Migration Tool:** Dexie's built-in `version().upgrade()` mechanism.
**Naming Convention:** Inline `upgrade(tx => ...)` per version in `db.ts`.

| Order | Version                        | Description                                                                                                                                                                                                  | Reversible                                                                                                                               |
| ----- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | v10                            | Add `collections` + `collectionEntries` tables. First real `upgrade()` callback: seed default collection, bulk-migrate every `userWords` row into `collectionEntries`. Preserve `userWords` table untouched. | One-way (Dexie does not support down-migrations) — but additive enough that `userWords` rollback is possible by ignoring the new tables. |
| 2     | v11 (future, NOT in this spec) | After a validation window, drop `db.userWords`.                                                                                                                                                              | One-way.                                                                                                                                 |

### v10 upgrade callback (pseudocode)

```ts
db.version(10)
  .stores({
    // ... existing stores from v9 unchanged ...
    collections: "id, createdAt, updatedAt",
    collectionEntries:
      "id, collectionId, word, pos, dialect, createdAt, [collectionId+word]",
  })
  .upgrade(async (tx) => {
    const collections = tx.table("collections");
    const entries = tx.table("collectionEntries");
    const userWords = tx.table("userWords");

    // Idempotency: skip if default collection already seeded
    const existingCount = await entries
      .where("collectionId")
      .equals("default-user-collection")
      .count();
    if (existingCount > 0) return;

    // Seed default collection
    const now = Date.now();
    await collections.put({
      id: "default-user-collection",
      name: "My words",
      createdAt: now,
      updatedAt: now,
    });

    // Bulk-migrate userWords → collectionEntries (1:1 field mapping)
    const allUserWords = await userWords.toArray();
    await entries.bulkAdd(
      allUserWords.map((u) => ({
        id: nanoid(),
        collectionId: "default-user-collection",
        word: u.word,
        english: u.english,
        pos: u.pos,
        dialect: u.dialect,
        example: u.example,
        notes: u.notes,
        flags: u.flags,
        createdAt: u.createdAt,
      }))
    );
  });
```

### Idempotency Strategy

- Stable default-collection id `"default-user-collection"` (not random).
- Pre-flight count check guards against double-migration on edge cases (e.g., race with browser eviction + restore).
- Dexie's `version().upgrade()` runs exactly once per origin per version bump — the defense-in-depth count check is a belt-and-suspenders safety.

### Rollback Strategy

- Dexie does not support down-migrations.
- `db.userWords` is preserved untouched in v10, so rolling back to v9 binary keeps the data accessible via the old code path.
- The default collection's stable id means re-running v10 against rolled-back data is idempotent.

---

## Soft Delete Strategy

**No soft-deletes.** Collection deletion is a hard cascade — the delete-collection workbench action runs a Dexie transaction:

```ts
db.transaction("rw", db.collections, db.collectionEntries, async () => {
  await db.collectionEntries.where("collectionId").equals(id).delete();
  await db.collections.delete(id);
});
```

`WordCorrection` rows are NOT touched (they're keyed by source provider, not by collection's "owner" model). Corrections scoped to a deleted collection's `sourceId` become orphan-but-harmless overlays — they affect nothing once the provider is unregistered. A future cleanup pass can sweep them; not in scope here.

---

## Audit Fields

| Column      | Type                                        | Purpose                             | Auto-populated                              |
| ----------- | ------------------------------------------- | ----------------------------------- | ------------------------------------------- |
| `createdAt` | `number` (Dexie convention: ms since epoch) | Record creation time                | App-level (set by service write helpers).   |
| `updatedAt` | `number`                                    | Last modification (Collection only) | App-level (set on rename / metadata edits). |

No `created_by` / `updated_by` — this is per-user IndexedDB, single-tenant by construction.

---

## Queries

### Common Query Patterns

**Get collection by id:**

```ts
const c = await db.collections.get(id);
```

**List all collections (for registry hydration):**

```ts
const all = await db.collections.toArray();
```

**Get all entries in a collection (for `setSnapshot`):**

```ts
const rows = await db.collectionEntries
  .where("collectionId")
  .equals(id)
  .toArray();
```

**Per-collection livequery (in `useDictionaryEntries`):**

```ts
const allEntries = useLiveQuery(() => db.collectionEntries.toArray(), []);
// then group-by-collectionId in a useEffect → setSnapshot per provider
```

**Uniqueness check before add (compound index):**

```ts
const existing = await db.collectionEntries
  .where("[collectionId+word]")
  .equals([collectionId, word.toLowerCase()])
  .first();
```

**Delete-cascade (collection + its entries):**

```ts
await db.transaction("rw", db.collections, db.collectionEntries, async () => {
  await db.collectionEntries.where("collectionId").equals(id).delete();
  await db.collections.delete(id);
});
```

---

## Seed Data

**Development seed:** Not applicable — collections are user-created in-browser. The v10 migration is the only "seed": existing `userWords` rows migrate into the default collection on first load after the bump.

**Test fixtures:** Live in test files. Pattern:

```ts
const fixtureCollection: Collection = {
  id: "test-collection-1",
  name: "Test",
  createdAt: 1000,
  updatedAt: 1000,
};
const fixtureEntries: CollectionEntry[] = [
  {
    id: "e1",
    collectionId: "test-collection-1",
    word: "kaza",
    english: "house",
    createdAt: 1000,
  },
];
```

---

## Cross-Reference with Spec.md

| FR                                     | Models Touched                                                                                                                                                                                                                                              |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR-001 (new tables)                    | Both `collections`, `collectionEntries` (schema declarations)                                                                                                                                                                                               |
| FR-002 (migration)                     | `upgrade()` callback above                                                                                                                                                                                                                                  |
| FR-003 (BundledProvider)               | Read-only — no Dexie touches                                                                                                                                                                                                                                |
| FR-004 (UserCollectionProvider)        | Reads `collectionEntries` via in-memory snapshot                                                                                                                                                                                                            |
| FR-005 (dynamic hydration)             | Reads `collections` via livequery                                                                                                                                                                                                                           |
| FR-006 (DictEntry.uid mixed-UID model) | `DictEntry.uid` populated at provider read-time: bundled = `${sourceId}:${headword}` (synthesized); user-collection = `collectionEntries.id` (stored nanoid). No additional schema column — `uid` is computed for bundled, reuses `id` for user-collection. |
| FR-007 (sidebar group)                 | Reads `collections` via livequery                                                                                                                                                                                                                           |
| FR-008 (collection-first modal)        | Writes `collectionEntries.add({collectionId, ...})`                                                                                                                                                                                                         |
| FR-009 (CRUD UI)                       | Writes `collections` + cascade-delete transaction on `collectionEntries`                                                                                                                                                                                    |
| FR-010 (import)                        | Bulk write to `collectionEntries`; creates `collections` row                                                                                                                                                                                                |
| FR-011 (export)                        | Reads `collectionEntries.where("collectionId").equals(id).toArray()`                                                                                                                                                                                        |
| FR-012 (empty state)                   | Reads `collectionEntries.where("collectionId").equals(id).count()`                                                                                                                                                                                          |
| FR-013 (drop LdS stub)                 | No schema impact                                                                                                                                                                                                                                            |
| FR-014 (dynamic MOVE_TARGETS)          | Reads collection list                                                                                                                                                                                                                                       |
| FR-015 (importJSON flags fix)          | Touches `flags` field of `userWords` or removes the service                                                                                                                                                                                                 |
