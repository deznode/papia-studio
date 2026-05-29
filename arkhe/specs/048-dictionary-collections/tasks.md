# Dictionary Collections Tasks

**Spec:** 048-dictionary-collections
**Total Tasks:** 34
**Estimated Effort:** ~80 hours (~10 dev-days)

---

## Wave 0 (Branch setup + baseline)

### T-01: Create feature branch + verify baseline

**Type**: task
**Priority**: P0
**Effort**: S (1h)
**Status**: SELECTED
**Dependencies**: none
**Wave**: 0
**Files**: (branch state only)

#### Description

Create `feat/048-dictionary-collections` branch off tip of `feat/047-dictionary-workbench-refresh`. Run full local quality gates to confirm green baseline before any code change.

#### Acceptance Criteria

- [ ] Branch `feat/048-dictionary-collections` created from current HEAD.
- [ ] `pnpm lint` → 0 errors.
- [ ] `pnpm typecheck` → 0 errors.
- [ ] `pnpm test:core` → all green.
- [ ] `pnpm test:web` → all green.

#### Verification

```bash
git rev-parse --abbrev-ref HEAD && pnpm lint && pnpm typecheck && pnpm test:core && pnpm test:web
```

**Expected:** branch name `feat/048-dictionary-collections`, all subsequent commands exit 0.

---

## Wave 1 (Schema + migration foundation)

### T-02: Add `Collection` and `CollectionEntry` type interfaces

**Type**: feature
**Priority**: P0
**Effort**: S (1h)
**Status**: SELECTED
**Dependencies**: T-01
**Wave**: 1
**Files**: `packages/skrebe-web/src/lib/storage/db.ts`

#### Description

Add `Collection` and `CollectionEntry` TypeScript interfaces alongside the existing `UserWord` / `WordCorrection` types in `db.ts`. Shapes per data-models.md §Entities.

#### Acceptance Criteria

- [ ] `Collection` interface exported: `{ id: string; name: string; license?: string; description?: string; createdAt: number; updatedAt: number; }`.
- [ ] `CollectionEntry` interface exported: `{ id: string; collectionId: string; word: string; english?: string; pos?: PartOfSpeech; dialect?: Dialect; example?: string; notes?: string; flags?: CorrectionFlag[]; createdAt: number; }`.
- [ ] `flags` reuses existing `CorrectionFlag` type — no duplication.
- [ ] `db.collections` and `db.collectionEntries` typed as `Table<Collection, string>` and `Table<CollectionEntry, string>` on the Dexie subclass.

#### Verification

```bash
pnpm -C packages/skrebe-web typecheck
```

**Expected:** exit 0. Spot-check via `grep -n "interface Collection" packages/skrebe-web/src/lib/storage/db.ts`.

---

### T-03: Implement Dexie v10 stores + first `upgrade()` callback

**Type**: feature
**Priority**: P0
**Effort**: M (3h)
**Status**: SELECTED
**Dependencies**: T-02
**Wave**: 1
**Files**: `packages/skrebe-web/src/lib/storage/db.ts`

#### Description

Bump Dexie to v10 with new stores. Implement the first real `upgrade(tx => ...)` callback in this codebase: seed default collection (`id: "default-user-collection"`, `name: "My words"`) and bulk-migrate every `db.userWords` row into `db.collectionEntries`. Idempotency-guarded.

#### Acceptance Criteria

- [ ] `db.version(10).stores({ ..., collections: "id, createdAt, updatedAt", collectionEntries: "id, collectionId, word, pos, dialect, createdAt, [collectionId+word]" })`.
- [ ] `.upgrade(async (tx) => ...)` block per data-models.md §Migration Strategy.
- [ ] Pre-flight idempotency guard: `if (await tx.table("collectionEntries").where("collectionId").equals("default-user-collection").count() > 0) return;`.
- [ ] Default collection row written with stable id literal `"default-user-collection"` (NOT `nanoid()`).
- [ ] Every existing `userWords` row produces exactly one `collectionEntries` row with `collectionId: "default-user-collection"`. New `id` via `nanoid()`. All other fields preserved 1:1.
- [ ] `db.userWords` table **preserved untouched** in v10 (rollback safety).

#### Technical Notes

- This is the codebase's first `upgrade(tx => ...)` callback — establish the pattern carefully.
- `nanoid` is already imported elsewhere in `db.ts` consumers; reuse.
- The `tx.table()` API in Dexie's upgrade tx returns a different typed handle than `db.xxx`; use the dynamic shape.

#### Verification

```bash
pnpm -C packages/skrebe-web typecheck && grep -n 'version(10)' packages/skrebe-web/src/lib/storage/db.ts
```

**Expected:** exit 0; grep finds the v10 declaration with `.upgrade(`.

---

### T-04: Unit test — migration idempotency + bulk-migration correctness

**Type**: test
**Priority**: P1
**Effort**: M (2h)
**Status**: SELECTED
**Dependencies**: T-03
**Wave**: 1
**Files**: `packages/skrebe-web/src/lib/storage/__tests__/db-migration.test.ts` (NEW)

#### Description

Test the v10 migration using `fake-indexeddb` (or vitest's Dexie mock pattern from spec-047). Two consecutive boots must not double-migrate. Pre-seed `userWords` and verify 1:1 mapping into `collectionEntries`.

#### Acceptance Criteria

- [ ] Test setup: import Dexie + fake-indexeddb adapter, pre-seed N `userWords` rows.
- [ ] First boot: open db → verify `collections` has the default row + `collectionEntries` has N rows.
- [ ] Second boot (close + reopen): verify `collectionEntries` still has exactly N rows (no double).
- [ ] Field-mapping assertion: spot-check at least one row has all preserved fields (`word`, `english`, `pos`, `dialect`, `flags`, `createdAt`).
- [ ] `userWords` table still has N rows after migration.

#### Verification

```bash
pnpm -C packages/skrebe-web test -- db-migration
```

**Expected:** test file runs, all cases pass.

---

## Wave 2 (Providers + identity field — text-core changes)

### T-05: Add `uid` field to `DictEntry` interface

**Type**: refactor
**Priority**: P0
**Effort**: S (1h)
**Status**: SELECTED
**Dependencies**: T-01
**Wave**: 2
**Files**: `packages/text-core/src/dictionary/types.ts`

#### Description

Add a required `uid: string` field to the `DictEntry` interface. Document the mixed-UID model in a JSDoc comment (bundled = synthesized, user-collection = stored nanoid).

#### Acceptance Criteria

- [ ] `DictEntry.uid: string` field added, marked required.
- [ ] JSDoc explains the per-provider strategy and references ADR-0020.
- [ ] No other shape changes to `DictEntry`.

#### Verification

```bash
grep -n "uid:" packages/text-core/src/dictionary/types.ts && pnpm -C packages/text-core typecheck
```

**Expected:** grep finds the field; typecheck passes (existing providers will fail until T-08; that's expected).

---

### T-06: Implement `BundledProvider` class

**Type**: feature
**Priority**: P0
**Effort**: M (3h)
**Status**: SELECTED
**Dependencies**: T-05
**Wave**: 2
**Files**: `packages/text-core/src/dictionary/bundled-provider.ts` (NEW)

#### Description

New parameterized class implementing `DictionaryProvider`. Constructed from `{ id, name, shortName, license, attribution?, entries: WordEntry[] }`. Synthesizes `uid = ${id}:${entry.word}` in `toEntry`.

#### Acceptance Criteria

- [ ] Class `BundledProvider implements DictionaryProvider` with the constructor signature above.
- [ ] `meta` field built from constructor args; `entryCount = entries.length`.
- [ ] `lookup(headword)` returns matched entry via map lookup; sets `uid = ${id}:${entry.word}`.
- [ ] `search(prefix, options?)` and `listEntries(offset?, limit?)` mirror existing `PeaceCorpsProvider` semantics, populating `uid` on every returned entry.
- [ ] Internal `toEntry` helper handles the `flagsOnly` virtual `confidence: 0` overlay for `needs-review` / `ocr-artifact` flags (parity with existing PC behavior).

#### Verification

```bash
pnpm -C packages/text-core typecheck && ls packages/text-core/src/dictionary/bundled-provider.ts
```

**Expected:** typecheck passes; file exists.

---

### T-07: Add `DictionaryRegistry.unregister(id)` method

**Type**: feature
**Priority**: P1
**Effort**: S (1h)
**Status**: SELECTED
**Dependencies**: T-01
**Wave**: 2
**Files**: `packages/text-core/src/dictionary/registry.ts`

#### Description

Add `unregister(id: string): void` method to `DictionaryRegistry`. Removes the provider from the internal map. No-op if id is unknown.

#### Acceptance Criteria

- [ ] Method signature: `unregister(id: string): void`.
- [ ] Removes from internal `Map<string, DictionaryProvider>` if present.
- [ ] No-op for unknown id (does not throw).
- [ ] `listProviders()` ordering preserved for remaining providers.

#### Verification

```bash
pnpm -C packages/text-core test -- registry
```

**Expected:** all registry tests pass (existing + new for `unregister`).

---

### T-08: Migrate PC registration to `BundledProvider`; delete `PeaceCorpsProvider`

**Type**: refactor
**Priority**: P0
**Effort**: S (1h)
**Status**: SELECTED
**Dependencies**: T-06
**Wave**: 2
**Files**: `packages/text-core/src/dictionary/peace-corps-provider.ts` (DELETE), `packages/text-core/src/dictionary/index.ts`, `packages/skrebe-web/src/lib/dictionary/registry.ts`

#### Description

Replace `new PeaceCorpsProvider()` registration with `new BundledProvider({ id: "peace-corps", name: "Peace Corps", shortName: "PC", license: "public-domain", attribution: "Peace Corps Cape Verde", entries: getEntries() })`. Delete the `peace-corps-provider.ts` file and its barrel export.

#### Acceptance Criteria

- [ ] `peace-corps-provider.ts` deleted.
- [ ] `text-core/src/dictionary/index.ts` no longer exports `PeaceCorpsProvider`; exports `BundledProvider`.
- [ ] Skrebe registry factory replaces the old registration with the new constructor call.
- [ ] All PC behavior preserved: `meta.id === "peace-corps"`, `meta.entryCount === 3240` (or matches `getEntries().length`).

#### Verification

```bash
test ! -e packages/text-core/src/dictionary/peace-corps-provider.ts && grep -rn "new BundledProvider" packages/skrebe-web/src/lib/dictionary/
```

**Expected:** file deleted; grep finds the new registration site.

---

### T-09: Delete `LopesDaSilvaProvider` stub

**Type**: task
**Priority**: P2
**Effort**: S (30min)
**Status**: SELECTED
**Dependencies**: T-08
**Wave**: 2
**Files**: `packages/text-core/src/dictionary/lopes-da-silva-provider.ts` (DELETE), `packages/text-core/src/dictionary/index.ts`, `packages/skrebe-web/src/lib/dictionary/registry.ts`

#### Description

Delete the stub file, drop the barrel export, remove from the skrebe registry composition.

#### Acceptance Criteria

- [ ] File deleted.
- [ ] Barrel export removed from `text-core/src/dictionary/index.ts`.
- [ ] Skrebe registry no longer calls `new LopesDaSilvaProvider()`.
- [ ] No test references remain (`grep -r LopesDaSilva packages/` returns empty).

#### Verification

```bash
test ! -e packages/text-core/src/dictionary/lopes-da-silva-provider.ts && ! grep -rn LopesDaSilva packages/
```

**Expected:** file absent; grep finds nothing.

---

### T-10: Migrate `PeaceCorpsProvider` tests to parameterized `BundledProvider` tests

**Type**: test
**Priority**: P1
**Effort**: M (2h)
**Status**: SELECTED
**Dependencies**: T-06, T-08
**Wave**: 2
**Files**: `packages/text-core/src/dictionary/__tests__/peace-corps-provider.test.ts` → rewrite as `bundled-provider.test.ts`

#### Description

Rewrite existing PC tests to construct `BundledProvider` with the PC params. Add at least one test case constructing a second `BundledProvider` instance with synthetic fixtures to verify the parameterization.

#### Acceptance Criteria

- [ ] Test file renamed / replaced.
- [ ] All existing PC assertions ported (lookup, search, listEntries, meta).
- [ ] New assertions: `uid` field is `${id}:${word}` shape.
- [ ] At least one parameterized case with a synthetic second bundled dataset (e.g., 5 fixture entries).

#### Verification

```bash
pnpm -C packages/text-core test -- bundled-provider
```

**Expected:** test file runs, all cases pass.

---

## Wave 3 (Hook + registry hydration)

### T-11: Implement `UserCollectionProvider` class + isolation tests

**Type**: feature
**Priority**: P0
**Effort**: M (3h)
**Status**: SELECTED
**Dependencies**: T-05
**Wave**: 3
**Files**: `packages/skrebe-web/src/lib/dictionary/user-collection-provider.ts` (NEW), `packages/skrebe-web/src/lib/dictionary/community-provider.ts` (DELETE), `packages/skrebe-web/src/lib/dictionary/__tests__/user-collection-provider.test.ts` (NEW)

#### Description

Refactor of `CommunityProvider`. Constructor takes `{ collectionId, name, license?, shortName? }`. Implements snapshot bridge (`setSnapshot(rows: CollectionEntry[])`) with in-place `meta.entryCount` mutation (preserves spec-047 W7/T-31 `useState` lazy init compatibility). `toEntry` sets `uid = row.id` (the stored nanoid). Delete `community-provider.ts`.

#### Acceptance Criteria

- [ ] Class signature: `class UserCollectionProvider implements DictionaryProvider { constructor(params: {...}); setSnapshot(rows: CollectionEntry[]): void; lookup/search/listEntries(...) }`.
- [ ] `meta` ref stable across `setSnapshot` calls (test: `expect(provider.meta).toBe(provider.meta)` after mutation).
- [ ] `toEntry` sets `uid = row.id`.
- [ ] `community-provider.ts` deleted.
- [ ] Tests: two instances with distinct `collectionId`s, distinct snapshots, asserting no cross-contamination. Snapshot mutation in-place verified.

#### Verification

```bash
pnpm -C packages/skrebe-web test -- user-collection-provider && test ! -e packages/skrebe-web/src/lib/dictionary/community-provider.ts
```

**Expected:** tests pass; old file absent.

---

### T-12: Implement `useCollectionRegistry` reconciliation hook + tests

**Type**: feature
**Priority**: P0
**Effort**: L (5h)
**Status**: SELECTED
**Dependencies**: T-07, T-11
**Wave**: 3
**Files**: `packages/skrebe-web/src/hooks/useCollectionRegistry.ts` (NEW), `packages/skrebe-web/src/hooks/__tests__/useCollectionRegistry.test.tsx` (NEW)

#### Description

New hook that subscribes to `db.collections` via `useLiveQuery` and reconciles registry membership: register a fresh `UserCollectionProvider` per new collectionId, `registry.unregister(id)` on row removal. Map-identity comparison gates the calls — no-op when row-set unchanged.

#### Acceptance Criteria

- [ ] Hook signature: `useCollectionRegistry(registry: DictionaryRegistry, providerMap: Map<string, UserCollectionProvider>): void`.
- [ ] Uses `useLiveQuery(() => db.collections.toArray(), [])`.
- [ ] Reconciliation: diff current Map keys vs livequery row ids; for new ids, instantiate + register; for missing ids, unregister + remove from Map.
- [ ] Test: empty initial → 1 collection added → 1 provider registered. Add 2nd → only 2nd registered, 1st instance preserved by ref. Delete 1st → unregistered.
- [ ] Test: same row-set (different array identity, same ids) does NOT call register/unregister.

#### Technical Notes

- The `providerMap` is held outside React (in the registry factory's return value); the hook mutates it as a side effect of livequery emission.
- Use the spec-047 community-snapshot test pattern (`renderHook` + mocked `dexie-react-hooks` + `settle(rerender)` for Dexie's fresh-array-per-emit semantics).

#### Verification

```bash
pnpm -C packages/skrebe-web test -- useCollectionRegistry
```

**Expected:** test file runs, all cases pass including no-thrash assertion.

---

### T-13: Rewrite `createSkrebeDictionaryRegistry()` factory shape

**Type**: refactor
**Priority**: P0
**Effort**: M (2h)
**Status**: SELECTED
**Dependencies**: T-08, T-09, T-11
**Wave**: 3
**Files**: `packages/skrebe-web/src/lib/dictionary/registry.ts`

#### Description

Return shape changes from `{ registry, community }` to `{ registry, bundledProviders, collectionProviders: Map<string, UserCollectionProvider> }`. Construction time: instantiate `BundledProvider` for PC + register; initialize empty `collectionProviders` Map.

#### Acceptance Criteria

- [ ] Old `CommunityProvider` no longer instantiated.
- [ ] `LopesDaSilvaProvider` no longer instantiated.
- [ ] New return shape exported and typed (`SkrebeDictionaryRegistry`).
- [ ] PC is registered at construction time as a `BundledProvider`.

#### Verification

```bash
pnpm -C packages/skrebe-web typecheck && grep -n 'collectionProviders' packages/skrebe-web/src/lib/dictionary/registry.ts
```

**Expected:** typecheck passes; grep finds the new field.

---

### T-14: Per-collection snapshot dispatch in `useDictionaryEntries`

**Type**: refactor
**Priority**: P0
**Effort**: L (6h)
**Status**: SELECTED
**Dependencies**: T-12, T-13
**Wave**: 3
**Files**: `packages/skrebe-web/src/hooks/useDictionaryEntries.ts`

#### Description

Replace single `userWordsQuery` with `collectionEntriesQuery`. Group rows by `collectionId` in a memo; for each `(id, rows)` pair, call `collectionProviders.get(id)?.setSnapshot(rows)`. Wire `useCollectionRegistry` into the hook. Initial `activeProvider` defaults to `"peace-corps"` (unchanged) until a future spec.

#### Acceptance Criteria

- [ ] `useLiveQuery(() => db.collectionEntries.toArray(), [])` replaces the old `userWords` query.
- [ ] Group-by-`collectionId` memo dispatches `setSnapshot` per provider.
- [ ] `useCollectionRegistry` called once (composition pattern, not nested hooks-in-callback).
- [ ] `allEntries` memo deps updated to track the grouped snapshot.
- [ ] Existing spec-047 W7 invariants preserved: `useState` lazy init for registry (T-31), corrections livequery scoped per `activeProvider` (unchanged), no setState-in-render.

#### Technical Notes

- Heavy file (~500 lines). Read in sections.
- The community-snapshot test (`useDictionaryEntries.community-snapshot.test.tsx:109-150`) is the pattern for the new test that comes in T-17.
- This is the highest-blast-radius task. Pair with a careful review.

#### Verification

```bash
pnpm -C packages/skrebe-web typecheck && pnpm -C packages/skrebe-web test -- useDictionaryEntries
```

**Expected:** typecheck passes; existing tests pass (T-17 may add more).

---

### T-15: Mixed-UID identity migration (URL parser + consumers)

**Type**: refactor
**Priority**: P0
**Effort**: L (5h)
**Status**: SELECTED
**Dependencies**: T-14
**Wave**: 3
**Files**: `packages/skrebe-web/src/hooks/useDictionaryEntries.ts`, `packages/skrebe-web/src/components/Dictionary/DictionaryWorkbench.tsx`, `packages/skrebe-web/src/components/Dictionary/DictionaryListRow.tsx`, `packages/skrebe-web/src/components/Dictionary/EntryDetail.tsx`, `packages/skrebe-web/src/components/Dictionary/mobile/MobileDetail.tsx`

#### Description

`selectedId` and `checkedIds` now hold `DictEntry.uid` values. URL `?selectedId=` parser tolerates three shapes per FR-006. Legacy `?word=X` continues to resolve to active provider via `provider.lookup(x)?.uid`.

#### Acceptance Criteria

- [ ] All consumers reference `entry.uid` for identity comparisons (no string composition at consumer sites).
- [ ] URL parser logic: split on first `:`; if matches `${activeProvider}:...` shape, treat as bundled compound; if matches a known collection id prefix, parse as bundled; else treat as opaque collection uid; bare strings resolve via active provider lookup.
- [ ] Legacy `?word=X` handler unchanged in semantics, only in implementation (uses `provider.lookup(x)?.uid`).
- [ ] `checkedIds: Set<string>` interactions (bulk select / mark-resolved / move) keyed by uid; no headword fallbacks.

#### Verification

```bash
pnpm -C packages/skrebe-web typecheck && pnpm -C packages/skrebe-web test -- useDictionaryEntries
```

**Expected:** typecheck passes; tests green.

---

### T-16: Update `useDictionaryEntries` community-snapshot integration test for multi-collection

**Type**: test
**Priority**: P1
**Effort**: M (2h)
**Status**: SELECTED
**Dependencies**: T-14, T-15
**Wave**: 3
**Files**: `packages/skrebe-web/src/hooks/__tests__/useDictionaryEntries.community-snapshot.test.tsx` (rename or extend)

#### Description

Rewrite the integration test to exercise two-collection wiring: simulate two collections, two snapshots, assert each provider's `setSnapshot` receives its scoped rows. Verify `meta.entryCount` updates per provider.

#### Acceptance Criteria

- [ ] Mock `db.collections.toArray()` returns 2 fixtures.
- [ ] Mock `db.collectionEntries.toArray()` returns 5 rows total, 2 + 3 split.
- [ ] After `settle(rerender)`, each provider's snapshot length is correct.
- [ ] Adding a 3rd collection mid-test triggers registry register + a 3rd `setSnapshot` call.

#### Verification

```bash
pnpm -C packages/skrebe-web test -- community-snapshot
```

**Expected:** tests pass.

---

## Wave 4 (UI: sidebar + workbench CRUD)

### T-17: `DictionarySidebar` "My Collections" group + context menu

**Type**: feature
**Priority**: P0
**Effort**: L (5h)
**Status**: SELECTED
**Dependencies**: T-15
**Wave**: 4
**Files**: `packages/skrebe-web/src/components/Dictionary/DictionarySidebar.tsx`

#### Description

Split `providers` prop into `bundledProviders` and `collectionProviders`. Insert new "My Collections" `<section>` between current "Datasets" (now bundled-only) and "Flags". Each row reuses `NavRow`; per-row kebab menu offers Rename / Delete / Export.

#### Acceptance Criteria

- [ ] Sidebar props split; types updated.
- [ ] New section renders only when at least one collection exists; otherwise shows "+ New collection" CTA in section header.
- [ ] Per-row kebab menu opens via mouse + keyboard.
- [ ] Default collection's kebab does NOT show Delete (gated by `id === "default-user-collection"`).
- [ ] Existing keyboard shortcuts (`useWorkbenchShortcuts`) still work; new section receives focus in tab order.

#### Verification

```bash
pnpm -C packages/skrebe-web test -- DictionarySidebar
```

**Expected:** existing + new tests pass.

---

### T-18: Collection CRUD handlers in `DictionaryWorkbench`

**Type**: feature
**Priority**: P0
**Effort**: L (6h)
**Status**: SELECTED
**Dependencies**: T-17
**Wave**: 4
**Files**: `packages/skrebe-web/src/components/Dictionary/DictionaryWorkbench.tsx`

#### Description

Handlers for create (opens `NewCollectionModal`), rename (inline edit or modal), and delete (uses existing `ConfirmDialog` shell from spec-047 T-01). Delete runs a transaction: drop `db.collections` row + cascade-delete `db.collectionEntries.where("collectionId").equals(id)`.

#### Acceptance Criteria

- [ ] `handleCreateCollection`, `handleRenameCollection`, `handleDeleteCollection` implemented.
- [ ] Delete uses `db.transaction("rw", db.collections, db.collectionEntries, async () => ...)`.
- [ ] Default collection hard-gated against delete (handler asserts + UI doesn't render the affordance).
- [ ] Active source switches sanely on delete (falls back to default if active was deleted).

#### Verification

```bash
pnpm -C packages/skrebe-web typecheck && pnpm -C packages/skrebe-web test -- DictionaryWorkbench
```

**Expected:** typecheck + tests pass.

---

### T-19: `NewCollectionModal` component

**Type**: feature
**Priority**: P1
**Effort**: M (2h)
**Status**: SELECTED
**Dependencies**: T-01
**Wave**: 4
**Files**: `packages/skrebe-web/src/components/Dictionary/NewCollectionModal.tsx` (NEW)

#### Description

Small modal: single "Name" field, Save / Cancel actions. Built on the spec-047 Modal shell (T-01).

#### Acceptance Criteria

- [ ] Single text input, required, max 60 chars.
- [ ] Save calls `onSubmit({ name })`; modal closes on success.
- [ ] Cancel / Esc closes without saving.
- [ ] Existing `Modal` shell from spec-047 reused (no new shell).

#### Verification

```bash
pnpm -C packages/skrebe-web test -- NewCollectionModal
```

**Expected:** tests pass.

---

### T-20: Dynamic `MOVE_TARGETS` derivation

**Type**: refactor
**Priority**: P1
**Effort**: S (1h)
**Status**: SELECTED
**Dependencies**: T-13
**Wave**: 4
**Files**: `packages/skrebe-web/src/components/Dictionary/DictionaryWorkbench.tsx`

#### Description

Replace `const MOVE_TARGETS = ["peace-corps", "community"]` (line 34) with a derived value from `collectionProviders.values()`. Bundled providers are NOT move targets (cannot move INTO a bundled dataset).

#### Acceptance Criteria

- [ ] `MOVE_TARGETS` derived dynamically.
- [ ] "Move to" menu reflects current collections after rename / delete / create.
- [ ] Default collection appears in the list.

#### Verification

```bash
grep -n "MOVE_TARGETS" packages/skrebe-web/src/components/Dictionary/DictionaryWorkbench.tsx
```

**Expected:** grep finds a derived (not hardcoded array) value.

---

### T-21: Empty-state UI for new collections

**Type**: feature
**Priority**: P1
**Effort**: S (1.5h)
**Status**: SELECTED
**Dependencies**: T-18
**Wave**: 4
**Files**: `packages/skrebe-web/src/components/Dictionary/DictionaryWorkbench.tsx` (or new sub-component)

#### Description

When the active collection has zero entries, show a subtle empty state with two CTAs: "Add a word" (opens `AddWordModal` with collection preselected) and "Import file" (opens `ImportCollectionDialog`).

#### Acceptance Criteria

- [ ] Empty-state copy follows spec-047 voice (content-first, no promotional verbs).
- [ ] Two CTA buttons render in the empty state.
- [ ] Both CTAs open the respective modals with collection context preserved.

#### Verification

Manual smoke at `/dictionary` after creating an empty collection.
**Expected:** empty-state visible; CTAs functional.

---

### T-22: Mobile parity — `MobileFiltersSheet` mirrors "My Collections" group

**Type**: feature
**Priority**: P1
**Effort**: M (3h)
**Status**: SELECTED
**Dependencies**: T-17
**Wave**: 4
**Files**: `packages/skrebe-web/src/components/Dictionary/mobile/MobileFiltersSheet.tsx`

#### Description

Mirror the sidebar's new "My Collections" group inside the mobile filters bottom sheet. Same data, same section break.

#### Acceptance Criteria

- [ ] New section renders inside `MobileFiltersSheet`.
- [ ] Same conditional display (only shown when collections exist; CTA otherwise).
- [ ] Existing mobile tests pass; new test exercises the additional section.

#### Verification

```bash
pnpm -C packages/skrebe-web test -- MobileFiltersSheet
```

**Expected:** tests pass.

---

## Wave 5 (UI: AddWordModal + Import/Export)

### T-23: Collection-first `AddWordModal` refactor

**Type**: refactor
**Priority**: P0
**Effort**: M (3h)
**Status**: SELECTED
**Dependencies**: T-13, T-19
**Wave**: 5
**Files**: `packages/skrebe-web/src/components/Dictionary/AddWordModal.tsx`, `packages/skrebe-web/src/components/Dictionary/DictionaryWorkbench.tsx`

#### Description

Add a destination-collection `<select>` as the first form control. Default selection: active collection if user collection, else default collection. `onSubmit` payload gains `destinationCollectionId`. `handleAddWordSubmit` writes to `db.collectionEntries.add({ collectionId, ...fields, flags: ["needs-review"] })` and `setActiveProvider(destinationCollectionId)`.

#### Acceptance Criteria

- [ ] Picker is the first control in form layout.
- [ ] Picker lists user collections (NOT bundled providers).
- [ ] `onSubmit` payload includes `destinationCollectionId`.
- [ ] `handleAddWordSubmit` writes to `db.collectionEntries`, not `db.userWords`.
- [ ] `flags: ["needs-review"]` written on every new row (parity with current T-13 behavior).
- [ ] Header eyebrow text shows the destination collection name.

#### Verification

```bash
pnpm -C packages/skrebe-web test -- AddWordModal
```

**Expected:** tests pass.

---

### T-24: `dictionary-io.ts` CSV + JSON parser/serializer

**Type**: feature
**Priority**: P0
**Effort**: L (5h)
**Status**: SELECTED
**Dependencies**: T-02
**Wave**: 5
**Files**: `packages/skrebe-web/src/lib/dictionary/dictionary-io.ts` (NEW)

#### Description

Follow the `glossary-io.ts` structural template. Export `parseCollectionCSV`, `formatCollectionCSV`, `parseCollectionJSON`, `formatCollectionJSON`. CSV columns per FR-010; JSON shape mirrors `parsePapiaDictionary` (CLI consumer).

#### Acceptance Criteria

- [ ] `parseCSVLine` + `csvEscape` reused or copied from `glossary-io.ts`.
- [ ] `parseCollectionCSV(text: string): { valid: CollectionEntryInput[]; skipped: SkipReason[] }`.
- [ ] `formatCollectionCSV(entries: CollectionEntry[]): string` — RFC-4180.
- [ ] `parseCollectionJSON` accepts `{ name?, entries: DictEntry-compatible[] }` and validates via type-guard pattern.
- [ ] `formatCollectionJSON` output round-trips: `parseCollectionJSON(formatCollectionJSON(c)).valid` matches `c.entries` content-wise (ids regenerated).
- [ ] Unit tests for each function: valid input, invalid input, edge cases (empty, only header, malformed pos/dialect).

#### Verification

```bash
pnpm -C packages/skrebe-web test -- dictionary-io
```

**Expected:** all tests pass.

---

### T-25: `ImportCollectionDialog` component

**Type**: feature
**Priority**: P1
**Effort**: M (3h)
**Status**: SELECTED
**Dependencies**: T-24
**Wave**: 5
**Files**: `packages/skrebe-web/src/components/Dictionary/ImportCollectionDialog.tsx` (NEW)

#### Description

Modal triggered by toolbar "Import" action. File picker (`.csv,.json`). Preview before commit (first 5 rows + summary). On confirm, creates new `db.collections` row with name derived from filename (sans extension), bulk-inserts validated `db.collectionEntries`, switches active to the new collection.

#### Acceptance Criteria

- [ ] File picker via the `document.createElement("input")` pattern from `editor/[id]/page.tsx:1092-1094`.
- [ ] Preview: first 5 valid rows shown.
- [ ] Summary: "N imported, M skipped" with first 5 skip reasons.
- [ ] On confirm, transaction inserts collection + entries; each entry has `flags: ["needs-review"]`.
- [ ] On cancel, no writes occur.

#### Verification

```bash
pnpm -C packages/skrebe-web test -- ImportCollectionDialog
```

**Expected:** tests pass.

---

### T-26: Per-collection Export action

**Type**: feature
**Priority**: P1
**Effort**: S (1h)
**Status**: SELECTED
**Dependencies**: T-24
**Wave**: 5
**Files**: `packages/skrebe-web/src/components/Dictionary/DictionaryWorkbench.tsx`, `packages/skrebe-web/src/components/Dictionary/DictionarySidebar.tsx` (kebab menu)

#### Description

Per-collection "Export" in the sidebar kebab menu. Offers CSV or JSON. Uses `downloadBlob` for delivery. Filename: `${slugify(collection.name)}-collection.{csv|json}`.

#### Acceptance Criteria

- [ ] Kebab menu has "Export → CSV" / "Export → JSON".
- [ ] Click triggers download via `downloadBlob`.
- [ ] Filename slug stable across exports.

#### Verification

Manual smoke: click Export, verify downloaded file opens correctly.
**Expected:** file downloads with expected content.

---

### T-27: Round-trip + CLI compatibility test

**Type**: test
**Priority**: P1
**Effort**: M (3h)
**Status**: SELECTED
**Dependencies**: T-24, T-26
**Wave**: 5
**Files**: `packages/skrebe-web/src/lib/dictionary/__tests__/dictionary-io-roundtrip.test.ts` (NEW), `packages/text-cli/src/config/__tests__/load-dictionary-collection-import.test.ts` (NEW)

#### Description

Two tests: (a) export collection → re-import → content equal (modulo ids). (b) Export collection JSON → feed to `parsePapiaDictionary` from text-cli → no validation errors.

#### Acceptance Criteria

- [ ] Round-trip test passes for a fixture collection of 10+ entries.
- [ ] CLI compatibility test passes — exported JSON parseable by the CLI's `parsePapiaDictionary` without errors.
- [ ] Test fixture includes edge-case fields (escaped quotes, multi-byte chars, empty optional fields).

#### Verification

```bash
pnpm -C packages/skrebe-web test -- dictionary-io-roundtrip && pnpm -C packages/text-cli test -- load-dictionary-collection-import
```

**Expected:** both test files pass.

---

### T-28: Fix or remove `UserWordService.importJSON` flags bug (FR-015)

**Type**: bug
**Priority**: P1
**Effort**: S (1h)
**Status**: SELECTED
**Dependencies**: T-25
**Wave**: 5
**Files**: `packages/skrebe-web/src/lib/storage/user-words.ts`

#### Description

The Phase 0 latent bug: `UserWordService.importJSON` does not write `flags: ["needs-review"]`. Preferred: remove the service entirely if `dictionary-io.ts` is the sole import path. Fallback: fix at the service layer.

#### Acceptance Criteria

- [ ] EITHER `UserWordService` deleted (and any callers migrated) OR `importJSON` writes `flags: ["needs-review"]` on every imported row.
- [ ] Existing tests for `UserWordService` still pass (or are deleted with the service).

#### Verification

```bash
grep -rn "UserWordService" packages/skrebe-web/src/ || echo "service removed"
```

**Expected:** either no references found (deleted) or remaining references go through a fixed implementation.

---

## Wave 6 (Verification + docs)

### T-29: Regression test — `?word=` and bare-headword `?selectedId=` URL resolution

**Type**: test
**Priority**: P1
**Effort**: M (2h)
**Status**: SELECTED
**Dependencies**: T-15
**Wave**: 6
**Files**: `packages/skrebe-web/src/hooks/__tests__/useDictionaryEntries.url-handling.test.tsx` (NEW)

#### Description

Mock `next/navigation` to simulate URL params. Assert that `?word=kaza` resolves to `uid = "peace-corps:kaza"` for active provider PC. Assert `?selectedId=kaza` (bare) also resolves correctly. Assert `?selectedId=peace-corps:kaza` (compound) used as-is.

#### Acceptance Criteria

- [ ] All three URL shapes tested.
- [ ] Mixed active-provider scenarios (`?selectedId=kaza` with active provider = user collection X resolves to X's uid for kaza).

#### Verification

```bash
pnpm -C packages/skrebe-web test -- url-handling
```

**Expected:** tests pass.

---

### T-30: CLI invariance regression test

**Type**: test
**Priority**: P1
**Effort**: S (1h)
**Status**: SELECTED
**Dependencies**: T-25
**Wave**: 6
**Files**: `packages/text-cli/src/__tests__/cli-collections-invariance.test.ts` (NEW)

#### Description

Run `papia lint` against a fixture project before and after simulating "user has created 5 Dexie collections" (this is a no-op for the CLI — collections are skrebe-web only). Output must be byte-identical.

#### Acceptance Criteria

- [ ] Test asserts output bytes match across the two scenarios (which is degenerate but documents the invariance contract).
- [ ] Test passes (since CLI never reads Dexie).

#### Verification

```bash
pnpm -C packages/text-cli test -- collections-invariance
```

**Expected:** test passes.

---

### T-31: Manual smoke — desktop scenarios 1–5

**Type**: test
**Priority**: P1
**Effort**: M (3h)
**Status**: SELECTED
**Dependencies**: T-23, T-25, T-26
**Wave**: 6
**Files**: (manual)

#### Description

Run dev server, execute the 5 dataset behavioral scenarios from the approved plan:

1. Peer addition (PC `kaza` + `class-vocab` `kaza` — both visible, source pills).
2. Correction on bundled (Suggest-Fix on PC's `kaza` → overlay).
3. CLI invariance (lint output unchanged with collections present).
4. Multi-collection global search.
5. Collection deletion (default collection cannot be deleted).

#### Acceptance Criteria

- [ ] All 5 scenarios pass against the dev server.
- [ ] Screenshots captured under `.playwright-cli/048-*` for the headline screens.

#### Verification

```bash
pnpm dev:web  # then exercise scenarios manually
```

**Expected:** all 5 scenarios behave as documented.

---

### T-32: Manual smoke — mobile parity

**Type**: test
**Priority**: P1
**Effort**: M (2h)
**Status**: SELECTED
**Dependencies**: T-22, T-31
**Wave**: 6
**Files**: (manual)

#### Description

Run scenarios 1, 2, 4 on a mobile viewport (375×667). Verify `MobileFiltersSheet` shows the new group, `MobileDetail` resolves uids correctly, add-a-word flow works on mobile.

#### Acceptance Criteria

- [ ] All 3 scenarios pass on mobile.
- [ ] Mobile screenshots captured.

#### Verification

Playwright mobile viewport smoke.
**Expected:** scenarios pass; screenshots saved.

---

### T-33: Documentation update

**Type**: task
**Priority**: P2
**Effort**: S (1h)
**Status**: SELECTED
**Dependencies**: T-31
**Wave**: 6
**Files**: `CLAUDE.md` (dictionary section update), `docs/skrebe/10-product/design-system.md` (cross-ref) — only if needed

#### Description

If the dictionary subsystem documentation needs to mention "My Collections", update CLAUDE.md. Cross-link ADR-0020 from the design-system doc if appropriate.

#### Acceptance Criteria

- [ ] `CLAUDE.md` dictionary section updated if behavior changed user-facingly.
- [ ] ADR-0020 cross-link added where appropriate (or skipped with rationale).

#### Verification

Review the diff — judgment call, no automated check.

---

### T-34: Publish ADR-0020 as Accepted; spec status → Complete

**Type**: task
**Priority**: P2
**Effort**: S (30min)
**Status**: SELECTED
**Dependencies**: T-31, T-32, T-33
**Wave**: 6
**Files**: `docs/adr/0020-dictionary-collections-data-model.md`, `arkhe/specs/048-dictionary-collections/spec.md`

#### Description

Flip ADR-0020 status from "Proposed" to "Accepted". Flip spec.md status to "Complete".

#### Acceptance Criteria

- [ ] ADR-0020 status field updated.
- [ ] spec.md status field updated.

#### Verification

```bash
grep -E "Status:.*(Accepted|Complete)" docs/adr/0020-* arkhe/specs/048-dictionary-collections/spec.md
```

**Expected:** both files show the updated status.

---

## Dependency Diagram

```mermaid
graph LR
    subgraph W0[Wave 0]
        T01[T-01: Branch + baseline]
    end
    subgraph W1[Wave 1: Schema]
        T02[T-02: Types]
        T03[T-03: v10 + upgrade]
        T04[T-04: Migration tests]
    end
    subgraph W2[Wave 2: Providers]
        T05[T-05: DictEntry.uid]
        T06[T-06: BundledProvider]
        T07[T-07: unregister]
        T08[T-08: PC migration]
        T09[T-09: Drop LdS]
        T10[T-10: BundledProvider tests]
    end
    subgraph W3[Wave 3: Hook]
        T11[T-11: UserCollectionProvider]
        T12[T-12: useCollectionRegistry]
        T13[T-13: Factory rewrite]
        T14[T-14: Snapshot dispatch]
        T15[T-15: Mixed-UID identity]
        T16[T-16: Snapshot test]
    end
    subgraph W4[Wave 4: UI CRUD]
        T17[T-17: Sidebar group]
        T18[T-18: CRUD handlers]
        T19[T-19: NewCollectionModal]
        T20[T-20: Dynamic MOVE_TARGETS]
        T21[T-21: Empty state]
        T22[T-22: Mobile parity]
    end
    subgraph W5[Wave 5: I/O]
        T23[T-23: AddWordModal]
        T24[T-24: dictionary-io.ts]
        T25[T-25: Import dialog]
        T26[T-26: Export action]
        T27[T-27: Roundtrip tests]
        T28[T-28: importJSON bug fix]
    end
    subgraph W6[Wave 6: Verify]
        T29[T-29: URL test]
        T30[T-30: CLI invariance]
        T31[T-31: Desktop smoke]
        T32[T-32: Mobile smoke]
        T33[T-33: Docs]
        T34[T-34: ADR + spec status]
    end

    T01 --> T02
    T02 --> T03
    T03 --> T04
    T01 --> T05
    T05 --> T06
    T01 --> T07
    T06 --> T08
    T08 --> T09
    T06 --> T10
    T08 --> T10
    T05 --> T11
    T07 --> T12
    T11 --> T12
    T08 --> T13
    T09 --> T13
    T11 --> T13
    T12 --> T14
    T13 --> T14
    T14 --> T15
    T14 --> T16
    T15 --> T16
    T15 --> T17
    T17 --> T18
    T01 --> T19
    T13 --> T20
    T18 --> T21
    T17 --> T22
    T13 --> T23
    T19 --> T23
    T02 --> T24
    T24 --> T25
    T24 --> T26
    T24 --> T27
    T26 --> T27
    T25 --> T28
    T15 --> T29
    T25 --> T30
    T23 --> T31
    T25 --> T31
    T26 --> T31
    T22 --> T32
    T31 --> T32
    T31 --> T33
    T31 --> T34
    T32 --> T34
    T33 --> T34
```

**Legend:**

- Tasks in same subgraph can run in parallel within their wave.
- Arrows show blocking dependencies.
- Critical path: T-01 → T-05 → T-06 → T-08 → T-13 → T-14 → T-15 → T-17 → T-18 → T-23 → T-31 → T-34.

---

## Summary

| Wave      | Tasks                              | Effort                   | Dependencies               |
| --------- | ---------------------------------- | ------------------------ | -------------------------- |
| W0        | T-01                               | S (1h)                   | none                       |
| W1        | T-02, T-03, T-04                   | S, M, M (6h)             | T-01                       |
| W2        | T-05, T-06, T-07, T-08, T-09, T-10 | S, M, S, S, S, M (8.5h)  | T-01 (parallel internally) |
| W3        | T-11, T-12, T-13, T-14, T-15, T-16 | M, L, M, L, L, M (23.5h) | W2                         |
| W4        | T-17, T-18, T-19, T-20, T-21, T-22 | L, L, M, S, S, M (18.5h) | W3                         |
| W5        | T-23, T-24, T-25, T-26, T-27, T-28 | M, L, M, S, M, S (16h)   | W3+W4 partial              |
| W6        | T-29, T-30, T-31, T-32, T-33, T-34 | M, S, M, M, S, S (7.5h)  | All prior                  |
| **Total** | **34 tasks**                       | **~81h (~10 dev-days)**  |                            |

---

## Notes for Implementation Phase

- **Critical path tasks** (T-01 → T-15 → T-23 → T-31 chain) should be prioritized; failure in any breaks the chain.
- **High-blast-radius tasks**: T-14 (`useDictionaryEntries` rewrite) and T-15 (identity migration) should get extra review attention. Recommend pairing them in the same wave commit so any rollback is atomic.
- **Heavy file edit (T-14)**: `useDictionaryEntries.ts` is ~500 lines after spec-047. Read in sections; preserve the W7 refactor invariants documented at line ~262 (`userWordsQuery` dep justification) and ~122-124 (`useState` lazy init).
- **Test-first opportunities**: T-04, T-12, T-16, T-29 can be drafted as failing tests before their dependencies land.
- **No skipped/xfail-style escape hatches**: per project convention. If a test must defer, file a follow-up task with a deadline.
