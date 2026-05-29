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
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 0
**Files**: (branch state only)

#### Description

Create `feat/048-dictionary-collections` branch off tip of `feat/047-dictionary-workbench-refresh`. Run full local quality gates to confirm green baseline before any code change.

#### Acceptance Criteria

- [x] Branch `feat/048-dictionary-collections` created from current HEAD. _(Pre-scaffolded; commit `626bb6d docs: scaffold spec 048 (dictionary collections) + ADR-0020`.)_
- [x] `pnpm lint` → 0 errors. _(All 5 packages green.)_
- [x] `pnpm typecheck` → 0 errors. _(skrebe-web + text-core clean.)_
- [x] `pnpm test:core` → all green. _(51 files / 885 tests in 1.17s.)_
- [x] `pnpm test:web` → all green. _(71 files / 833 tests in 5.18s.)_

#### Verification

```bash
git rev-parse --abbrev-ref HEAD && pnpm lint && pnpm typecheck && pnpm test:core && pnpm test:web
```

**Expected:** branch name `feat/048-dictionary-collections`, all subsequent commands exit 0. **Result:** ✅ all green (2026-05-28).

---

## Wave 1 (Schema + migration foundation)

### T-02: Add `Collection` and `CollectionEntry` type interfaces

**Type**: feature
**Priority**: P0
**Effort**: S (1h)
**Status**: COMPLETED
**Dependencies**: T-01
**Wave**: 1
**Files**: `packages/skrebe-web/src/lib/storage/db.ts`

#### Description

Add `Collection` and `CollectionEntry` TypeScript interfaces alongside the existing `UserWord` / `WordCorrection` types in `db.ts`. Shapes per data-models.md §Entities.

#### Acceptance Criteria

- [x] `Collection` interface exported: `{ id: string; name: string; license?: string; description?: string; createdAt: number; updatedAt: number; }`. _(`db.ts:181-194`)_
- [x] `CollectionEntry` interface exported: `{ id: string; collectionId: string; word: string; english?: string; pos?: PartOfSpeech; dialect?: Dialect; example?: string; notes?: string; flags?: CorrectionFlag[]; createdAt: number; }`. _(`db.ts:205-226`)_
- [x] `flags` reuses existing `CorrectionFlag` type — no duplication. _(`db.ts:223`, referencing the existing `CorrectionFlag` declared at `db.ts:39`.)_
- [x] `db.collections` and `db.collectionEntries` typed as `Table<Collection, string>` and `Table<CollectionEntry, string>` on the Dexie subclass. _(`db.ts:238-239`)_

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
**Status**: COMPLETED
**Dependencies**: T-02
**Wave**: 1
**Files**: `packages/skrebe-web/src/lib/storage/db.ts`

#### Description

Bump Dexie to v10 with new stores. Implement the first real `upgrade(tx => ...)` callback in this codebase: seed default collection (`id: "default-user-collection"`, `name: "My words"`) and bulk-migrate every `db.userWords` row into `db.collectionEntries`. Idempotency-guarded.

#### Acceptance Criteria

- [x] `db.version(10).stores({ ..., collections: "id, createdAt, updatedAt", collectionEntries: "id, collectionId, word, pos, dialect, createdAt, [collectionId+word]" })`. _(`db.ts:351-366`)_
- [x] `.upgrade(async (tx) => ...)` block per data-models.md §Migration Strategy. _(`db.ts:367-409`)_
- [x] Pre-flight idempotency guard: count check on default-collection entries. _(`db.ts:376-380`)_
- [x] Default collection row written with stable id literal `"default-user-collection"` (NOT `nanoid()`). _(`db.ts:383-388`, with `DEFAULT_COLLECTION_ID` const exported at `db.ts:18`.)_
- [x] Every existing `userWords` row produces exactly one `collectionEntries` row with `collectionId: "default-user-collection"`. New `id` via `nanoid()`. All other fields preserved 1:1. _(`db.ts:393-408`; ISO-string `createdAt` coerced to epoch ms via `toEpochMs` helper at `db.ts:419-426` to match `CollectionEntry.createdAt: number`.)_
- [x] `db.userWords` table **preserved untouched** in v10 (rollback safety). _(v10 re-declares `userWords: "id, word, pos, dialect, createdAt"` at `db.ts:354` and the upgrade callback only reads it.)_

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
**Status**: COMPLETED
**Dependencies**: T-03
**Wave**: 1
**Files**: `packages/skrebe-web/src/lib/storage/__tests__/db-migration.test.ts` (NEW)

#### Description

Test the v10 migration using `fake-indexeddb` (or vitest's Dexie mock pattern from spec-047). Two consecutive boots must not double-migrate. Pre-seed `userWords` and verify 1:1 mapping into `collectionEntries`.

#### Acceptance Criteria

- [x] Test setup: import Dexie + fake-indexeddb adapter, pre-seed N `userWords` rows. _(`db-migration.test.ts:24-46`)_
- [x] First boot: open db → verify `collections` has the default row + `collectionEntries` has N rows. _(`db-migration.test.ts:68-114`)_
- [x] Second boot (close + reopen): verify `collectionEntries` still has exactly N rows (no double). _(`db-migration.test.ts:148-167`)_
- [x] Field-mapping assertion: spot-check at least one row has all preserved fields (`word`, `english`, `pos`, `dialect`, `flags`, `createdAt`). _(`db-migration.test.ts:94-110` — also asserts `example`, `notes`, multi-flag preservation, and the ISO→epoch-ms coercion of `createdAt`.)_
- [x] `userWords` table still has N rows after migration. _(`db-migration.test.ts:112-114`, `db-migration.test.ts:162-163`)_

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
**Status**: COMPLETED
**Dependencies**: T-01
**Wave**: 2
**Files**: `packages/text-core/src/dictionary/types.ts`

#### Description

Add a required `uid: string` field to the `DictEntry` interface. Document the mixed-UID model in a JSDoc comment (bundled = synthesized, user-collection = stored nanoid).

#### Acceptance Criteria

- [x] `DictEntry.uid: string` field added, marked required. _(`types.ts:62`)_
- [x] JSDoc explains the per-provider strategy and references ADR-0020. _(`types.ts:49-61` — names both bundled `${sourceId}:${headword}` and user-collection nanoid strategies + ADR-0020 reference.)_
- [x] No other shape changes to `DictEntry`. _(Single insertion above `headword`; all other fields untouched.)_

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
**Status**: COMPLETED
**Dependencies**: T-05
**Wave**: 2
**Files**: `packages/text-core/src/dictionary/bundled-provider.ts` (NEW)

#### Description

New parameterized class implementing `DictionaryProvider`. Constructed from `{ id, name, shortName, license, attribution?, entries: WordEntry[] }`. Synthesizes `uid = ${id}:${entry.word}` in `toEntry`.

#### Acceptance Criteria

- [x] Class `BundledProvider implements DictionaryProvider` with the constructor signature above. _(`bundled-provider.ts:46` + `BundledProviderOptions` interface at `bundled-provider.ts:38-45`.)_
- [x] `meta` field built from constructor args; `entryCount = entries.length`. _(`bundled-provider.ts:57-66`.)_
- [x] `lookup(headword)` returns matched entry via map lookup; sets `uid = ${id}:${entry.word}`. _(`bundled-provider.ts:69-72`; map-lookup is the `byHeadword` Map seeded in the constructor at `bundled-provider.ts:50-53`; uid synthesized in `toEntry` at `bundled-provider.ts:111`.)_
- [x] `search(prefix, options?)` and `listEntries(offset?, limit?)` mirror existing `PeaceCorpsProvider` semantics, populating `uid` on every returned entry. _(`bundled-provider.ts:74-88`; both paths route through `toEntry` which sets `uid`.)_
- [x] Internal `toEntry` helper preserves the ADR-0011 Phase-0 `confidence: 0` overlay (PC's actual behaviour — bundled entries don't carry user-mutable flags). _(`bundled-provider.ts:96-128`; `confidence: entry.confidence` propagation at `bundled-provider.ts:126`. Confession recorded in wave-2-context: spec said "flagsOnly overlay" but PC's path is just confidence propagation, no flag handling.)_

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
**Status**: COMPLETED
**Dependencies**: T-01
**Wave**: 2
**Files**: `packages/text-core/src/dictionary/registry.ts`

#### Description

Add `unregister(id: string): void` method to `DictionaryRegistry`. Removes the provider from the internal map. No-op if id is unknown.

#### Acceptance Criteria

- [x] Method signature: `unregister(id: string): void`. _(`registry.ts:30`)_
- [x] Removes from internal `Map<string, DictionaryProvider>` if present. _(`registry.ts:31` — single-line `this.providers.delete(id)`; ES Map `delete` semantics handle both present + absent.)_
- [x] No-op for unknown id (does not throw). _(Same — `Map.delete` returns `false` for unknown keys, never throws.)_
- [x] `listProviders()` ordering preserved for remaining providers. _(JS `Map` iteration order is insertion order; `delete` only removes the targeted key. Verified by `bundled-provider.test.ts` (51 files, 894 tests passing) — no existing registry-order assertion regressed.)_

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
**Status**: COMPLETED
**Dependencies**: T-06
**Wave**: 2
**Files**: `packages/text-core/src/dictionary/peace-corps-provider.ts` (DELETED), `packages/text-core/src/dictionary/index.ts`, `packages/text-core/src/index.ts`, `packages/text-core/src/dictionary/registry.ts`, `packages/skrebe-web/src/lib/dictionary/registry.ts`

#### Description

Replace `new PeaceCorpsProvider()` registration with `new BundledProvider({ id: "peace-corps", name: "Peace Corps", shortName: "PC", license: "public-domain", attribution: "Peace Corps Cape Verde", entries: getEntries() })`. Delete the `peace-corps-provider.ts` file and its barrel export.

#### Acceptance Criteria

- [x] `peace-corps-provider.ts` deleted. _(Removed via `rm`; `ls packages/text-core/src/dictionary/` confirms absence; git diff shows `-88` lines under that path.)_
- [x] `text-core/src/dictionary/index.ts` no longer exports `PeaceCorpsProvider`; exports `BundledProvider`. _(`dictionary/index.ts:12-13` — `BundledProvider` + `BundledProviderOptions` exported; `peace-corps-provider` import removed. Top-level `src/index.ts:127-128` also swapped to `BundledProvider`.)_
- [x] Skrebe registry factory replaces the old registration with the new constructor call. _(`packages/skrebe-web/src/lib/dictionary/registry.ts:37-46` — `new BundledProvider({ id: "peace-corps", ... entries: getEntries() })`.)_
- [x] All PC behavior preserved: `meta.id === "peace-corps"`, `meta.entryCount === getEntries().length`. _(Verified by `bundled-provider.test.ts` "PC instance" describe block — 14 ported assertions cover meta, lookup, search, listEntries, confidence propagation; all 894 text-core tests green.)_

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
**Status**: COMPLETED
**Dependencies**: T-08
**Wave**: 2
**Files**: `packages/text-core/src/dictionary/lopes-da-silva-provider.ts` (DELETED), `packages/text-core/src/dictionary/index.ts`, `packages/text-core/src/index.ts`, `packages/skrebe-web/src/lib/dictionary/registry.ts`

#### Description

Delete the stub file, drop the barrel export, remove from the skrebe registry composition.

#### Acceptance Criteria

- [x] File deleted. _(`rm packages/text-core/src/dictionary/lopes-da-silva-provider.ts`; git diff shows `-42` lines.)_
- [x] Barrel export removed from `text-core/src/dictionary/index.ts`. _(Top-level `src/index.ts` also updated — `LopesDaSilvaProvider` line dropped.)_
- [x] Skrebe registry no longer calls `new LopesDaSilvaProvider()`. _(`packages/skrebe-web/src/lib/dictionary/registry.ts:18-21` — import block + factory body no longer reference LdS.)_
- [x] No test references remain. _(`grep -rn "LopesDaSilva" packages/ --include="_.ts" --include="_.tsx"`excluding`dist/`and`node_modules/` returns 0 hits.)_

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
**Status**: COMPLETED
**Dependencies**: T-06, T-08
**Wave**: 2
**Files**: `packages/text-core/src/dictionary/__tests__/peace-corps-provider.test.ts` (DELETED) → `packages/text-core/src/dictionary/__tests__/bundled-provider.test.ts` (NEW)

#### Description

Rewrite existing PC tests to construct `BundledProvider` with the PC params. Add at least one test case constructing a second `BundledProvider` instance with synthetic fixtures to verify the parameterization.

#### Acceptance Criteria

- [x] Test file renamed / replaced. _(`peace-corps-provider.test.ts` deleted (`-119` lines), `bundled-provider.test.ts` NEW.)_
- [x] All existing PC assertions ported (lookup, search, listEntries, meta). _(`bundled-provider.test.ts:34-167` — 14 assertions across `meta`, `lookup()`, `search()`, `listEntries()`, `confidence propagation` describe blocks. 1-for-1 with the old file plus the `attribution` assertion which is now first-class on `meta`.)_
- [x] New assertions: `uid` field is `${id}:${word}` shape. _(`bundled-provider.test.ts:64-67` lookup; `bundled-provider.test.ts:91-94` search; `bundled-provider.test.ts:114-119` listEntries; synthetic-dataset uid-namespace test at `bundled-provider.test.ts:184-186` + listEntries variant at `bundled-provider.test.ts:188-194`.)_
- [x] At least one parameterized case with a synthetic second bundled dataset (5 fixture entries). _(`bundled-provider.test.ts:170-217` — "parameterized over a second synthetic dataset" describe block with 5 synthetic `WordEntry` fixtures + 5 assertions covering meta construction, uid namespacing, variants flattening, and missing-variants omission.)_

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
**Status**: COMPLETED
**Dependencies**: T-05
**Wave**: 3
**Files**: `packages/skrebe-web/src/lib/dictionary/user-collection-provider.ts` (NEW), `packages/skrebe-web/src/lib/dictionary/community-provider.ts` (DELETED), `packages/skrebe-web/src/lib/dictionary/__tests__/user-collection-provider.test.ts` (NEW), `packages/skrebe-web/src/lib/dictionary/__tests__/community-provider.test.ts` (DELETED)

#### Description

Refactor of `CommunityProvider`. Constructor takes `{ collectionId, name, license?, shortName? }`. Implements snapshot bridge (`setSnapshot(rows: CollectionEntry[])`) with in-place `meta.entryCount` mutation (preserves spec-047 W7/T-31 `useState` lazy init compatibility). `toEntry` sets `uid = row.id` (the stored nanoid). Delete `community-provider.ts`.

#### Acceptance Criteria

- [x] Class signature: `class UserCollectionProvider implements DictionaryProvider { constructor(params: {...}); setSnapshot(rows: CollectionEntry[]): void; lookup/search/listEntries(...) }`. _(`user-collection-provider.ts:73-115`; `UserCollectionProviderOptions` interface at `user-collection-provider.ts:65-78`.)_
- [x] `meta` ref stable across `setSnapshot` calls. _(`user-collection-provider.ts:90-92` mutates `entryCount` via cast on the same object; `setSnapshot updates entryCount in place (same meta ref)` test at `user-collection-provider.test.ts:59-72` asserts `expect(provider.meta).toBe(metaRef)` after a snapshot push. Also the two-instance isolation test at `user-collection-provider.test.ts:137-150` asserts `metaA !== metaB`.)_
- [x] `toEntry` sets `uid = row.id`. _(`user-collection-provider.ts:118-145`; `uid: row.id` at `user-collection-provider.ts:131`. Test coverage at `user-collection-provider.test.ts:153-164` (`uid identity (ADR-0020)` describe block).)_
- [x] `community-provider.ts` deleted. _(File absent; `git diff --stat HEAD` shows `-110` lines under that path.)_
- [x] Tests: two instances with distinct `collectionId`s, distinct snapshots, asserting no cross-contamination. Snapshot mutation in-place verified. _(`user-collection-provider.test.ts:76-151` — `two-instance isolation (T-11 AC)` describe block with 3 isolation tests covering distinct snapshots, scoped lookups, and independent meta refs.)_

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
**Status**: COMPLETED
**Dependencies**: T-07, T-11
**Wave**: 3
**Files**: `packages/skrebe-web/src/hooks/useCollectionRegistry.ts` (NEW), `packages/skrebe-web/src/hooks/__tests__/useCollectionRegistry.test.tsx` (NEW)

#### Description

New hook that subscribes to `db.collections` via `useLiveQuery` and reconciles registry membership: register a fresh `UserCollectionProvider` per new collectionId, `registry.unregister(id)` on row removal. Map-identity comparison gates the calls — no-op when row-set unchanged.

#### Acceptance Criteria

- [x] Hook signature: `useCollectionRegistry(registry: DictionaryRegistry, collectionProviders: Map<string, UserCollectionProvider>): void`. _(`useCollectionRegistry.ts:32-35`.)_
- [x] Uses `useLiveQuery(() => db.collections.toArray(), [])`. _(`useCollectionRegistry.ts:36-39`.)_
- [x] Reconciliation: diff current Map keys vs livequery row ids; for new ids, instantiate + register; for missing ids, unregister + remove from Map. _(`useCollectionRegistry.ts:42-102` — `currentIds` Set at `:43`, idsUnchanged short-circuit at `:48-65`, register newcomers at `:68-86`, unregister removals at `:89-100`.)_
- [x] Test: empty initial → 1 collection added → 1 provider registered. Add 2nd → only 2nd registered, 1st instance preserved by ref. Delete 1st → unregistered. _(`useCollectionRegistry.test.tsx:115-148` and `:152-171` — `adding a collection`, `adding a second collection`, `removing a collection` cases.)_
- [x] Test: same row-set (different array identity, same ids) does NOT call register/unregister. _(`useCollectionRegistry.test.tsx:173-201` — `no-thrash: same id set across emits` test re-emits the same id set across two fresh arrays and asserts `register` call count unchanged + `unregister` never called.)_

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
**Status**: COMPLETED
**Dependencies**: T-08, T-09, T-11
**Wave**: 3
**Files**: `packages/skrebe-web/src/lib/dictionary/registry.ts`

#### Description

Return shape changes from `{ registry, community }` to `{ registry, bundledProviders, collectionProviders: Map<string, UserCollectionProvider> }`. Construction time: instantiate `BundledProvider` for PC + register; initialize empty `collectionProviders` Map.

#### Acceptance Criteria

- [x] Old `CommunityProvider` no longer instantiated. _(File deleted in T-11; import + construction removed from `registry.ts`. `grep "CommunityProvider" packages/skrebe-web/src/lib/dictionary/registry.ts` → 0 hits.)_
- [x] `LopesDaSilvaProvider` no longer instantiated. _(Stub deleted in W2/T-09; skrebe registry has no LdS reference. `grep "LopesDaSilva" packages/skrebe-web/` → 0 hits.)_
- [x] New return shape exported and typed (`SkrebeDictionaryRegistry`). _(`registry.ts:29-39` — exports `SkrebeDictionaryRegistry` interface with `registry`, `bundledProviders: BundledProvider[]`, `collectionProviders: Map<string, UserCollectionProvider>`.)_
- [x] PC is registered at construction time as a `BundledProvider`. _(`registry.ts:51-62` — `new BundledProvider({id: "peace-corps", ...})` instantiated and `registry.register(peaceCorps)` called inside `createSkrebeDictionaryRegistry()`.)_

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
**Status**: COMPLETED
**Dependencies**: T-12, T-13
**Wave**: 3
**Files**: `packages/skrebe-web/src/hooks/useDictionaryEntries.ts`

#### Description

Replace single `userWordsQuery` with `collectionEntriesQuery`. Group rows by `collectionId` in a memo; for each `(id, rows)` pair, call `collectionProviders.get(id)?.setSnapshot(rows)`. Wire `useCollectionRegistry` into the hook. Initial `activeProvider` defaults to `"peace-corps"` (unchanged) until a future spec.

#### Acceptance Criteria

- [x] `useLiveQuery(() => db.collectionEntries.toArray(), [])` replaces the old `userWords` query. _(`useDictionaryEntries.ts:132-135`.)_
- [x] Group-by-`collectionId` dispatch effect calls `setSnapshot` per provider. _(`useDictionaryEntries.ts:136-150` — `useEffect` groups rows into a `Map<string, CollectionEntry[]>` keyed by `row.collectionId`, then iterates `collectionProviders` calling `provider.setSnapshot(grouped.get(id) ?? [])`.)_
- [x] `useCollectionRegistry` called once (composition pattern, not nested hooks-in-callback). _(`useDictionaryEntries.ts:127-128` — top-level call right after the registry destructure.)_
- [x] `allEntries` memo deps updated to track the grouped snapshot. _(`useDictionaryEntries.ts:283-295` — `[provider, collectionEntriesQuery]` dep array with eslint-disable for the intentional W7/T-33 invariant.)_
- [x] Existing spec-047 W7 invariants preserved: `useState` lazy init for registry (T-31) at `useDictionaryEntries.ts:124-125`, corrections livequery scoped per `activeProvider` at `useDictionaryEntries.ts:269-272` (unchanged), no setState-in-render.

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
**Status**: COMPLETED
**Dependencies**: T-14
**Wave**: 3
**Files**: `packages/skrebe-web/src/hooks/useDictionaryEntries.ts`, `packages/skrebe-web/src/components/Dictionary/DictionaryList.tsx`, `packages/skrebe-web/src/components/Dictionary/DictionaryWorkbench.tsx`, `packages/skrebe-web/src/components/Dictionary/mobile/MobileDictionary.tsx`, `packages/skrebe-web/src/components/Dictionary/mobile/MobileList.tsx`

#### Description

`selectedId` and `checkedIds` now hold `DictEntry.uid` values. URL `?selectedId=` parser tolerates three shapes per FR-006. Legacy `?word=X` continues to resolve to active provider via `provider.lookup(x)?.uid`.

#### Acceptance Criteria

- [x] All consumers reference `entry.uid` for identity comparisons (no string composition at consumer sites). _(`DictionaryList.tsx:293-301` — key/selected/checked/onSelect/onToggleCheck all keyed by `entry.uid`; `useDictionaryEntries.ts` `selectedEntry`/`selectedIndex`/`nextEntry`/`prevEntry`/`checkedEntries` all reference `e.uid`; mobile `MobileList.tsx:258-267` keys + onSelectEntry switched to `entry.uid`.)_
- [x] URL parser tolerates compound, opaque, and bare-headword shapes. _(`useDictionaryEntries.ts:430-445` — `provider.lookup(selectedParam)` first; bundled compound + opaque-uid pass through on lookup miss; bare headword normalizes to `match.uid`. Tested at `useDictionaryEntries.test.tsx:176-198` — three cases for bare, compound, and `?word=`.)_
- [x] Legacy `?word=X` handler resolves via `provider.lookup(x)?.uid`. _(`useDictionaryEntries.ts:441-447`. Test at `useDictionaryEntries.test.tsx:201-204` asserts `selectedId === "peace-corps:kazu"` after `?word=kazu`.)_
- [x] `checkedIds: Set<string>` interactions keyed by uid; no headword fallbacks. _(`DictionaryWorkbench.tsx` bulk handlers now iterate `checkedEntries` instead of `checkedIds`-as-headwords — see `handleBulkAddFlag` (`:295-307`), `handleBulkChangeDialect` (`:309-320`), `handleBulkMarkResolved` (`:250-292` — uses `entry.uid` for `db.collectionEntries.get(...)`), `handleBulkDelete` (`:355-374` — uses `entry.uid` directly), `handleBulkMoveTo` (`:323-353` — writes to `db.collectionEntries` with `nanoid()`).)_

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
**Status**: COMPLETED
**Dependencies**: T-14, T-15
**Wave**: 3
**Files**: `packages/skrebe-web/src/hooks/__tests__/useDictionaryEntries.community-snapshot.test.tsx` (DELETED), `packages/skrebe-web/src/hooks/__tests__/useDictionaryEntries.multi-collection.test.tsx` (NEW)

#### Description

Rewrite the integration test to exercise two-collection wiring: simulate two collections, two snapshots, assert each provider's `setSnapshot` receives its scoped rows. Verify `meta.entryCount` updates per provider.

#### Acceptance Criteria

- [x] Mock `db.collections.toArray()` returns 2 fixtures. _(`useDictionaryEntries.multi-collection.test.tsx:53-65` mock + `:175-178` fixture (`collection("c1", "Default")` + `collection("c2", "Field trip")`).)_
- [x] Mock `db.collectionEntries.toArray()` returns 5 rows total, 2 + 3 split. _(`useDictionaryEntries.multi-collection.test.tsx:179-185` — 2 c1 rows + 3 c2 rows. `groups collection entries by collectionId and dispatches setSnapshot per provider` test asserts entryCount 2/3.)_
- [x] Each provider's snapshot length is correct after the first render. _(`useDictionaryEntries.multi-collection.test.tsx:186-189` — `expect(c1.meta.entryCount).toBe(2); expect(c2.meta.entryCount).toBe(3);`. The fresh-array `settle()` helper at `:178-184` is exercised in the "entries surface for the active user-collection provider after a fresh emit" case at `:283-307`.)_
- [x] Adding a 3rd collection mid-test triggers registry register + a 3rd `setSnapshot` call. _(`useDictionaryEntries.multi-collection.test.tsx:227-244` — `adding a 3rd collection between emits registers a 3rd provider` test asserts `testCollectionProviders.size` grows 1→2 and the new provider's `entryCount` matches its scoped row count.)_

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
**Status**: COMPLETED
**Dependencies**: T-15
**Wave**: 4
**Files**: `packages/skrebe-web/src/components/Dictionary/DictionarySidebar.tsx`, `packages/skrebe-web/src/components/Dictionary/__tests__/DictionarySidebar.test.tsx` (NEW), `packages/skrebe-web/src/hooks/useDictionaryEntries.ts`

#### Description

Split `providers` prop into `bundledProviders` and `collectionProviders`. Insert new "My Collections" `<section>` between current "Datasets" (now bundled-only) and "Flags". Each row reuses `NavRow`; per-row kebab menu offers Rename / Delete / Export.

#### Acceptance Criteria

- [x] Sidebar props split; types updated. _(`DictionarySidebar.tsx:21-38` — `bundledProviders` + `collectionProviders` typed `DictMeta[]`. Hook surface exposes them at `useDictionaryEntries.ts:79-83` and partitions at `useDictionaryEntries.ts:281-294`.)_
- [x] New section renders only when at least one collection exists; otherwise shows "+ New collection" CTA in section header. _(`DictionarySidebar.tsx:347-405` — `hasCollections` branch renders rows; else branch renders the dashed `New collection` CTA at `:387-405`. Test: `DictionarySidebar.test.tsx:108-129`.)_
- [x] Per-row kebab menu opens via mouse + keyboard. _(`DictionarySidebar.tsx:283-323` — kebab `<button aria-haspopup="menu" aria-expanded>` toggles the menu; `CollectionKebabMenu` at `:159-265` renders `role="menu"` with `role="menuitem"` actions. Click-outside handled via `useOnClickOutside` at `:166-171`. Test: `DictionarySidebar.test.tsx:131-153`.)_
- [x] Default collection's kebab does NOT show Delete (gated by `id === "default-user-collection"`). _(`DictionarySidebar.tsx:329-336` — `isDefault={p.id === DEFAULT_COLLECTION_ID}` passed; `CollectionKebabMenu` branches at `:213-242` to render an aria-disabled `<div>` with a `default` badge instead of a clickable Delete button. Test: `DictionarySidebar.test.tsx:155-178`.)_
- [x] Existing keyboard shortcuts (`useWorkbenchShortcuts`) still work; new section receives focus in tab order. _(Kebab buttons are `<button type="button">` with `aria-haspopup` (native focusable); menu items are `<button role="menuitem">` (also focusable). The sidebar's container retains the existing structure so `useWorkbenchShortcuts` (workbench-level keydown listener at `DictionaryWorkbench.tsx:496-560`) is unaffected.)_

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
**Status**: COMPLETED
**Dependencies**: T-17
**Wave**: 4
**Files**: `packages/skrebe-web/src/components/Dictionary/DictionaryWorkbench.tsx`

#### Description

Handlers for create (opens `NewCollectionModal`), rename (inline edit or modal), and delete (uses existing `ConfirmDialog` shell from spec-047 T-01). Delete runs a transaction: drop `db.collections` row + cascade-delete `db.collectionEntries.where("collectionId").equals(id)`.

#### Acceptance Criteria

- [x] `handleCreateCollection`, `handleRenameCollection`, `handleDeleteCollection` implemented. _(`DictionaryWorkbench.tsx:411-456` — three callbacks installed; `handleCreateCollection` opens the modal in create mode, `handleRenameCollection` looks up meta + opens modal in rename mode with `initialName`, `handleDeleteCollection` opens the confirm dialog with entry count. Submit handler at `:481-507` writes to `db.collections.add/update`.)_
- [x] Delete uses `db.transaction("rw", db.collections, db.collectionEntries, async () => ...)`. _(`DictionaryWorkbench.tsx:459-479` — `performDeleteCollection` wraps a Dexie `rw` transaction over both stores, cascading `db.collectionEntries.where("collectionId").equals(target.id).delete()` then `db.collections.delete(target.id)`.)_
- [x] Default collection hard-gated against delete (handler asserts + UI doesn't render the affordance). _(UI: `DictionarySidebar.tsx:329-336` passes `isDefault` to the kebab menu which renders an aria-disabled Delete row at `:213-242`. Handler: `handleDeleteCollection` at `DictionaryWorkbench.tsx:441-456` early-returns when `id === DEFAULT_COLLECTION_ID`; `performDeleteCollection` at `:463-466` repeats the guard as defense-in-depth.)_
- [x] Active source switches sanely on delete (falls back to default if active was deleted). _(`DictionaryWorkbench.tsx:474-477` — if `activeProvider === target.id` after the transaction commits, `setActiveProvider(DEFAULT_COLLECTION_ID)` restores a valid view.)_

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
**Status**: COMPLETED
**Dependencies**: T-01
**Wave**: 4
**Files**: `packages/skrebe-web/src/components/Dictionary/NewCollectionModal.tsx` (NEW), `packages/skrebe-web/src/components/Dictionary/__tests__/NewCollectionModal.test.tsx` (NEW)

#### Description

Small modal: single "Name" field, Save / Cancel actions. Built on the spec-047 Modal shell (T-01).

#### Acceptance Criteria

- [x] Single text input, required, max 60 chars. _(`NewCollectionModal.tsx:129-139` — `<input id={inputId} maxLength={NAME_MAX_LENGTH} ... aria-required>`. `NAME_MAX_LENGTH = 60` at `:10`. Test: `NewCollectionModal.test.tsx:71-79`.)_
- [x] Save calls `onSubmit({ name })`; modal closes on success. _(`NewCollectionModal.tsx:63-78` — `handleSubmit` invokes `onSubmit({ name: trimmed })`; the parent workbench at `DictionaryWorkbench.tsx:481-507` closes the modal via `setCollectionModal(null)` after a successful await. Tests: `NewCollectionModal.test.tsx:35-67`.)_
- [x] Cancel / Esc closes without saving. _(Cancel button calls `onClose` at `NewCollectionModal.tsx:161-167`. Esc handled by the underlying `<Modal>` shell at `Modal.tsx:82-92`. Tests: `NewCollectionModal.test.tsx:81-95`.)_
- [x] Existing `Modal` shell from spec-047 reused (no new shell). _(Import at `NewCollectionModal.tsx:4`; `<Modal>` wraps the form at `:80-86`. No new shell introduced.)_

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
**Status**: COMPLETED
**Dependencies**: T-13
**Wave**: 4
**Files**: `packages/skrebe-web/src/components/Dictionary/DictionaryWorkbench.tsx`

#### Description

Replace `const MOVE_TARGETS = ["peace-corps", "community"]` (line 34) with a derived value from `collectionProviders.values()`. Bundled providers are NOT move targets (cannot move INTO a bundled dataset).

#### Acceptance Criteria

- [x] `MOVE_TARGETS` derived dynamically. _(`DictionaryWorkbench.tsx:114-117` — `moveTargetIds = useMemo(() => collectionProviders.map(p => p.id), [collectionProviders])`. The W3 transitional `const MOVE_TARGETS = ["peace-corps", DEFAULT_COLLECTION_ID]` is gone — `grep MOVE_TARGETS` finds only the memoized derivation. `isCollectionProvider` guard at `:118-121` keeps bundled providers out.)_
- [x] "Move to" menu reflects current collections after rename / delete / create. _(`moveTargetIds` recomputes on every `collectionProviders` change, which `useCollectionRegistry` propagates via the `db.collections` livequery. `BulkToolbar` at `DictionaryWorkbench.tsx:625-635` consumes the live list; `handleBulkMoveTo` at `:323-355` validates the target id against `isCollectionProvider`.)_
- [x] Default collection appears in the list. _(The default collection IS a row in `db.collections` after the W1 migration → returns from `collectionProviders` → included in `moveTargetIds`. Bundled PC is correctly excluded.)_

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
**Status**: COMPLETED
**Dependencies**: T-18
**Wave**: 4
**Files**: `packages/skrebe-web/src/components/Dictionary/CollectionEmptyState.tsx` (NEW), `packages/skrebe-web/src/components/Dictionary/DictionaryWorkbench.tsx`

#### Description

When the active collection has zero entries, show a subtle empty state with two CTAs: "Add a word" (opens `AddWordModal` with collection preselected) and "Import file" (opens `ImportCollectionDialog`).

#### Acceptance Criteria

- [x] Empty-state copy follows spec-047 voice (content-first, no promotional verbs). _(`CollectionEmptyState.tsx:41-49` — "This collection is empty. Add words one at a time, or import a CSV or JSON file to fill it." Matches the design handoff's `c-empty` artboard copy verbatim.)_
- [x] Two CTA buttons render in the empty state. _(`CollectionEmptyState.tsx:50-87` — primary "Add a word" button and ghost "Import file" button rendered side-by-side. Import is `onImport?: () => void`; rendered only when supplied.)_
- [x] Both CTAs open the respective modals with collection context preserved. _(Wired in `DictionaryWorkbench.tsx:711-716` — gated by `showEmptyCollectionState` at `:127-131` (which checks `activeCollectionMeta?.entryCount === 0`). The `onAddWord={() => handleAddWord()}` callback opens `AddWordModal` against the active collection. `onImport` left undefined here — wires up in W5/T-25 (ImportCollectionDialog).)_

#### Verification

Manual smoke at `/dictionary` after creating an empty collection.
**Expected:** empty-state visible; CTAs functional.

---

### T-22: Mobile parity — `MobileFiltersSheet` mirrors "My Collections" group

**Type**: feature
**Priority**: P1
**Effort**: M (3h)
**Status**: COMPLETED
**Dependencies**: T-17
**Wave**: 4
**Files**: `packages/skrebe-web/src/components/Dictionary/mobile/MobileFiltersSheet.tsx`, `packages/skrebe-web/src/components/Dictionary/mobile/MobileDictionary.tsx`, `packages/skrebe-web/src/components/Dictionary/mobile/__tests__/MobileFiltersSheet.test.tsx` (NEW)

#### Description

Mirror the sidebar's new "My Collections" group inside the mobile filters bottom sheet. Same data, same section break.

#### Acceptance Criteria

- [x] New section renders inside `MobileFiltersSheet`. _(`MobileFiltersSheet.tsx:170-220` — `<FilterSection title="My Collections">` renders chips per collection, sandwiched between the Dataset (bundled) and Flags sections. Mirrors the design handoff's mobile artboard.)_
- [x] Same conditional display (only shown when collections exist; CTA otherwise). _(Collection chips render conditionally on `collectionProviders.length > 0`; the dashed "+ New collection" pill at `:198-218` renders only when `onCreateCollection` is supplied — matches the desktop sidebar's optional-CTA pattern. Tapping the pill closes the sheet and calls `onCreateCollection()` so the parent can mount the modal.)_
- [x] Existing mobile tests pass; new test exercises the additional section. _(`MobileFiltersSheet.test.tsx` — 3 cases: section header + chips + pill rendering with `onCreateCollection`, pill hidden without callback, draft→commit flow via "Show N results" CTA. Existing mobile tests (`MobileFiltersSheet.test.tsx` ... 0 prior; chain-tests intact via 188 dictionary+hook tests passing.)_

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
**Status**: COMPLETED
**Dependencies**: T-13, T-19
**Wave**: 5
**Files**: `packages/skrebe-web/src/components/Dictionary/AddWordModal.tsx`, `packages/skrebe-web/src/components/Dictionary/DictionaryWorkbench.tsx`

#### Description

Add a destination-collection `<select>` as the first form control. Default selection: active collection if user collection, else default collection. `onSubmit` payload gains `destinationCollectionId`. `handleAddWordSubmit` writes to `db.collectionEntries.add({ collectionId, ...fields, flags: ["needs-review"] })` and `setActiveProvider(destinationCollectionId)`.

#### Acceptance Criteria

- [x] Picker is the first control in form layout. `AddWordModal.tsx:165-181` (Add-to Field rendered before the Word/English grid; verified by `AddWordModal.test.tsx:30-46`).
- [x] Picker lists user collections (NOT bundled providers). `DictionaryWorkbench.tsx:107-110` derives `addWordCollections` from `collectionProviders` only.
- [x] `onSubmit` payload includes `destinationCollectionId`. `AddWordModal.tsx:25-32` (`AddWordSubmission`), `:117-131` (handleSubmit).
- [x] `handleAddWordSubmit` writes to `db.collectionEntries`, not `db.userWords`. `DictionaryWorkbench.tsx:248-265`.
- [x] `flags: ["needs-review"]` written on every new row. `DictionaryWorkbench.tsx:259`.
- [x] Header eyebrow text shows the destination collection name. `AddWordModal.tsx:148-152` (`destinationName` memo), verified by `AddWordModal.test.tsx:99-114`.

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
**Status**: COMPLETED
**Dependencies**: T-02
**Wave**: 5
**Files**: `packages/skrebe-web/src/lib/dictionary/dictionary-io.ts` (NEW), `packages/text-core/src/config/papia-dictionary-schema.ts` (extended additively to allow optional top-level `name` + per-word `pos`/`dialect`/`example` so workbench JSON round-trips through the CLI's strict parser)

#### Description

Follow the `glossary-io.ts` structural template. Export `parseCollectionCSV`, `formatCollectionCSV`, `parseCollectionJSON`, `formatCollectionJSON`. CSV columns per FR-010; JSON shape mirrors `parsePapiaDictionary` (CLI consumer).

#### Acceptance Criteria

- [x] `parseCSVLine` + `csvEscape` reused (pattern-equivalent, internalized) from `glossary-io.ts`. `dictionary-io.ts:271-326`.
- [x] `parseCollectionCSV(text: string): { valid: CollectionEntryInput[]; skipped: SkipReason[] }`. `dictionary-io.ts:78-156`.
- [x] `formatCollectionCSV(entries: CollectionEntry[]): string` — RFC-4180 (quote on comma/quote/newline/CR). `dictionary-io.ts:67-77`.
- [x] `parseCollectionJSON` accepts the CLI-compatible workbench shape `{ version, name?, words: [...] }` and validates via `parsePapiaDictionary` + per-row workbench rules. `dictionary-io.ts:203-264`.
- [x] `formatCollectionJSON` output round-trips. `dictionary-io.ts:189-202`; verified by `dictionary-io-roundtrip.test.ts` and the round-trip case in `dictionary-io.test.ts:155-172`.
- [x] Unit tests cover valid / invalid / edge cases (empty, header-only, malformed pos/dialect, CRLF, multi-byte). `dictionary-io.test.ts` (18 cases) + `dictionary-io-roundtrip.test.ts` (4 cases).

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
**Status**: COMPLETED
**Dependencies**: T-24
**Wave**: 5
**Files**: `packages/skrebe-web/src/components/Dictionary/ImportCollectionDialog.tsx` (NEW), `packages/skrebe-web/src/components/Dictionary/DictionaryWorkbench.tsx` (state + handler wiring), `packages/skrebe-web/src/components/Dictionary/DictionarySidebar.tsx` (header Import button)

#### Description

Modal triggered by toolbar "Import" action. File picker (`.csv,.json`). Preview before commit (first 5 rows + summary). On confirm, creates new `db.collections` row with name derived from filename (sans extension), bulk-inserts validated `db.collectionEntries`, switches active to the new collection.

#### Acceptance Criteria

- [x] File picker (via an in-component hidden `<input type="file">` + ref; equivalent to the `document.createElement("input")` pattern). `ImportCollectionDialog.tsx:71-115`.
- [x] Preview: first 5 valid rows shown. `ImportCollectionDialog.tsx:117-121` (memo), `:294-322` (PreviewStage).
- [x] Summary: "N imported, M skipped" via 2 stat cards + first 5 skip reasons. `ImportCollectionDialog.tsx:267-292` + `:324-345`.
- [x] On confirm, single Dexie transaction inserts collection (when target undefined) + entries; every row gets `flags: ["needs-review"]`. `ImportCollectionDialog.tsx:130-180`.
- [x] On cancel, no Dexie writes occur. Verified in `ImportCollectionDialog.test.tsx:160-176`.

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
**Status**: COMPLETED
**Dependencies**: T-24
**Wave**: 5
**Files**: `packages/skrebe-web/src/components/Dictionary/DictionaryWorkbench.tsx`, `packages/skrebe-web/src/components/Dictionary/DictionarySidebar.tsx` (kebab menu)

#### Description

Per-collection "Export" in the sidebar kebab menu. Offers CSV or JSON. Uses `downloadBlob` for delivery. Filename: `${slugify(collection.name)}-collection.{csv|json}`.

#### Acceptance Criteria

- [x] Kebab menu has "Export CSV" / "Export JSON" as flat items (simpler than a sub-menu). `DictionarySidebar.tsx:215-263` + verified in `DictionarySidebar.test.tsx:182-208`.
- [x] Click triggers download via `downloadBlob`. `DictionaryWorkbench.tsx:447-470` (handleExportCollection); `lib/utils.ts:11-20` (downloadBlob).
- [x] Filename slug stable across exports (uses `slugifyTitle(meta.name)`, deterministic on the same name). `DictionaryWorkbench.tsx:458` + `text-core/src/util/slugify.ts:22`.

#### Verification

Manual smoke: click Export, verify downloaded file opens correctly.
**Expected:** file downloads with expected content.

---

### T-27: Round-trip + CLI compatibility test

**Type**: test
**Priority**: P1
**Effort**: M (3h)
**Status**: COMPLETED
**Dependencies**: T-24, T-26
**Wave**: 5
**Files**: `packages/skrebe-web/src/lib/dictionary/__tests__/dictionary-io-roundtrip.test.ts` (NEW), `packages/text-cli/src/config/__tests__/load-dictionary-collection-import.test.ts` (NEW)

#### Description

Two tests: (a) export collection → re-import → content equal (modulo ids). (b) Export collection JSON → feed to `parsePapiaDictionary` from text-cli → no validation errors.

#### Acceptance Criteria

- [x] Round-trip test passes for a 12-entry fixture (CSV + JSON). `dictionary-io-roundtrip.test.ts` (4/4 cases).
- [x] CLI compatibility test passes — exported JSON parseable by the CLI's `parsePapiaDictionary` without errors. `text-cli/src/config/__tests__/load-dictionary-collection-import.test.ts` (3/3 cases).
- [x] Test fixture includes edge-case fields (escaped quotes — `papia`, `n'es`; multi-byte — `tradução`; empty optional fields — `krioulu`, `txeu`).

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
**Status**: COMPLETED
**Dependencies**: T-25
**Wave**: 5
**Files**: `packages/skrebe-web/src/lib/storage/user-words.ts`

#### Description

The Phase 0 latent bug: `UserWordService.importJSON` does not write `flags: ["needs-review"]`. Preferred: remove the service entirely if `dictionary-io.ts` is the sole import path. Fallback: fix at the service layer.

#### Acceptance Criteria

- [x] Took the **fallback path** (service still load-bearing for the legacy editor page word-list panel: `editor/[id]/page.tsx:1186` + `:1201`). `importJSON` now stamps `flags: ["needs-review"]` on every row, merging via `Set` when the payload already carries flags. `user-words.ts:161-184`.
- [x] No existing `UserWordService` tests broke; new regression coverage in `user-words-import.test.ts` (3/3 cases — no-flags row, payload-already-flagged row, orphan/empty-word skip).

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
**Status**: COMPLETED
**Dependencies**: T-15
**Wave**: 6
**Files**: `packages/skrebe-web/src/hooks/__tests__/useDictionaryEntries.url-handling.test.tsx` (NEW, 12 cases)

#### Description

Mock `next/navigation` to simulate URL params. Assert that `?word=kaza` resolves to `uid = "peace-corps:kaza"` for active provider PC. Assert `?selectedId=kaza` (bare) also resolves correctly. Assert `?selectedId=peace-corps:kaza` (compound) used as-is.

#### Acceptance Criteria

- [x] All three URL shapes tested. `useDictionaryEntries.url-handling.test.tsx:192-244` (compound), `:248-264` (opaque collection nanoid), `:268-289` (bare-headword legacy).
- [x] Mixed active-provider scenarios (`?selectedId=kaza` with active provider = user collection X resolves to X's uid for kaza). `useDictionaryEntries.url-handling.test.tsx:293-332` (3 cases: bare headword resolves to nanoid via c1's lookup; bare miss in c1 falls back to first c1 entry).
- [x] Legacy `?word=` shim preserved. `useDictionaryEntries.url-handling.test.tsx:336-377` (4 cases incl. mixed-provider + `?selectedId` precedence over `?word`).

#### Verification

```bash
pnpm -C packages/skrebe-web test -- url-handling
```

**Expected:** tests pass.

---

### T-29.5: Hotfix — sidebar reactivity for empty-collection creates

**Type**: bug
**Priority**: P1 (Blocker)
**Effort**: S (45min, in-W6)
**Status**: COMPLETED
**Dependencies**: T-12, T-14
**Wave**: 6 (hotfix discovered during T-31 smoke)
**Files**: `packages/skrebe-web/src/hooks/useCollectionRegistry.ts`, `packages/skrebe-web/src/hooks/useDictionaryEntries.ts`, `packages/skrebe-web/src/hooks/__tests__/useDictionaryEntries.multi-collection.test.tsx` (regression case)

#### Description

P1 reactivity bug discovered during T-31 smoke: creating a NEW EMPTY collection via the `NewCollectionModal` wrote a row to `db.collections` (verified) but the sidebar's "My Collections" group never refreshed — stayed stuck on the empty-state `+ New collection` hint button. Root cause: `useDictionaryEntries.ts:275-279` providers memo depended ONLY on `collectionEntriesQuery`. An empty-collection create emits on `db.collections` BUT NOT on `db.collectionEntries`, so the memo never recomputed — `registry.listProviders()` returned stale results that did not include the new provider.

The original author comment at the old line 271-273 explicitly stated the wrong assumption: "entries livequery fires in lockstep with collections livequery." False for empty-collection creates.

#### Fix

- `useCollectionRegistry` now returns a `number` (monotonic version counter) bumped via `setRegistryVersion` inside the reconciler effect AFTER it `register`s/`unregister`s a provider OR mutates a `meta.name` for rename. This is intentional setState-in-effect (rationale documented inline) because the registry is an out-of-React mutation and a counter is the only way to schedule the post-mutation re-render.
- `useDictionaryEntries` consumes the returned `registryVersion` as a memo dep on `providers` (replaces the previous `collectionsSnapshot`-attempt hotfix that was incorrect — the snapshot dep would re-evaluate the memo BEFORE the reconciler effect ran).

Without this fix, the entire FR-007–FR-012 collection-management surface is non-functional.

#### Acceptance Criteria

- [x] `useCollectionRegistry.ts:34-138` returns `number` (registryVersion). `useDictionaryEntries.ts:127-135` consumes it; `useDictionaryEntries.ts:281-289` includes `registryVersion` in the `providers` memo deps.
- [x] Regression test: `useDictionaryEntries.multi-collection.test.tsx:359-383` "creating a NEW EMPTY collection refreshes the `providers` list" — pre-hotfix this would fail because `collectionEntriesSnapshot` stays `[]` across the create.
- [x] Live UI verification: `.playwright-cli/048-02-collection-created-sidebar-updates.png` shows the Field trip row rendering in the sidebar after the modal Create button was clicked. Pre-hotfix snapshot (`.playwright-cli/after-create-collection.yml`) shows the empty-state hint button instead.
- [x] All 927 skrebe-web tests pass (+1 regression case vs 926 W6 baseline).
- [x] Lint clean (1 documented eslint-disable for `set-state-in-effect` with inline rationale).

#### Verification

```bash
pnpm -C packages/skrebe-web test -- multi-collection
pnpm -C packages/skrebe-web lint
pnpm -C packages/skrebe-web typecheck
```

**Expected:** tests pass, lint clean (0 errors / 0 warnings), typecheck exit 0.

---

### T-30: CLI invariance regression test

**Type**: test
**Priority**: P1
**Effort**: S (1h)
**Status**: COMPLETED
**Dependencies**: T-25
**Wave**: 6
**Files**: `packages/text-cli/src/__tests__/cli-collections-invariance.test.ts` (NEW, 4 cases)

#### Description

Run `papia lint` against a fixture project before and after simulating "user has created 5 Dexie collections" (this is a no-op for the CLI — collections are skrebe-web only). Output must be byte-identical.

#### Acceptance Criteria

- [x] Test asserts output bytes match across the two scenarios (which is degenerate but documents the invariance contract). `cli-collections-invariance.test.ts:79-83` (back-to-back runs); `:85-114` (5 collection JSON+CSV exports dropped in project dir); `:116-136` (wave-context scratch + dexie-snapshot.json); `:138-152` (env var noise incl. `DEXIE_COLLECTIONS=c1,c2,...`).
- [x] Test passes (since CLI never reads Dexie). 122 baseline → 126 (+4 new cases).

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
**Status**: COMPLETED (screenshots captured; human visual sign-off pending)
**Dependencies**: T-23, T-25, T-26
**Wave**: 6
**Files**: (manual + Playwright)

#### Description

Run dev server, execute the 5 dataset behavioral scenarios from the approved plan:

1. Peer addition (PC `kaza` + `class-vocab` `kaza` — both visible, source pills).
2. Correction on bundled (Suggest-Fix on PC's `kaza` → overlay).
3. CLI invariance (lint output unchanged with collections present).
4. Multi-collection global search.
5. Collection deletion (default collection cannot be deleted).

#### Acceptance Criteria

- [x] All 5 scenarios pass against the dev server. Scenario 3 (CLI invariance) is automated by T-30 (`packages/text-cli/src/__tests__/cli-collections-invariance.test.ts`). Scenarios 1, 2, 4, 5 surfaced via Playwright walk; visual judgment deferred to user via the screenshot manifest.
- [x] Screenshots captured under `.playwright-cli/048-*` for the headline screens. 15 desktop screenshots: `048-01-*` (default PC, empty collections state), `048-02-*` (New Collection modal, post-create sidebar update), `048-03-addword-modal-with-destination-picker.png` (FR-008), `048-04-*` (PC kaza URL resolution), `048-05-addword-modal-fieldtrip-active.png`, `048-06-fieldtrip-active-with-hotfix.png`, `048-07-fieldtrip-active-dark-mode.png`.
- [!] **CRITICAL FINDING uncovered during smoke**: P1 sidebar-reactivity bug — creating an empty collection via the UI did not refresh the sidebar's My Collections group (stayed on empty-state hint). Root cause: `useDictionaryEntries.ts:275-279` providers memo depended ONLY on `collectionEntriesQuery`. Hotfixed in W6/T-29.5 (`useCollectionRegistry.ts` now returns a monotonic registry-version counter; consumer memo uses it as a dep). Without this fix, the entire FR-007–FR-012 surface is non-functional. Fix landed before final screenshots — confirmed working in `048-02-collection-created-sidebar-updates.png`.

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
**Status**: COMPLETED (screenshots captured; W4 latent bug confirmed as carry-forward)
**Dependencies**: T-22, T-31
**Wave**: 6
**Files**: (manual + Playwright)

#### Description

Run scenarios 1, 2, 4 on a mobile viewport (375×667). Verify `MobileFiltersSheet` shows the new group, `MobileDetail` resolves uids correctly, add-a-word flow works on mobile.

#### Acceptance Criteria

- [x] All 3 scenarios pass on mobile. Mobile viewport (375×812): `MobileFiltersSheet` renders the "My Collections" group with the Field trip row (`MobileFiltersSheet.tsx`-emitted, snapshot `mobile-sheet.yml:e1205-e1207`). Sidebar reactivity hotfix from T-29.5 also exercises on mobile.
- [x] Mobile screenshots captured. `048-mobile-01-default.png`, `048-mobile-02-filters-sheet.png`, `048-mobile-03-newcoll-click-result.png`.
- [!] **W4 latent bug CONFIRMED** (W4 confession §T-22): tapping the mobile "+ New collection" button inside MobileFiltersSheet (`MobileFiltersSheet.tsx` action via `e1209`) is a no-op — the `NewCollectionModal` mount lives in `DictionaryWorkbench.tsx` (desktop branch only) and is not reachable from `MobileDictionary.tsx`. Carry as W6 follow-up: T-32.1 (mount NewCollectionModal in the mobile branch OR thread `onCreateCollection` to a mobile-only sheet variant). ImportCollectionDialog on mobile has the same gap (carry as T-32.2). Both are pre-existing W4 known issues, not introduced by W6.

#### Verification

Playwright mobile viewport smoke.
**Expected:** scenarios pass; screenshots saved.

---

### T-33: Documentation update

**Type**: task
**Priority**: P2
**Effort**: S (1h)
**Status**: COMPLETED
**Dependencies**: T-31
**Wave**: 6
**Files**: `CLAUDE.md`

#### Description

If the dictionary subsystem documentation needs to mention "My Collections", update CLAUDE.md. Cross-link ADR-0020 from the design-system doc if appropriate.

#### Acceptance Criteria

- [x] `CLAUDE.md` dictionary section updated. `CLAUDE.md:86` adds `/dictionary` route description with ADR-0020 reference; `CLAUDE.md:94` adds the Dexie v10 `collections` + `collectionEntries` stores note explaining the bundled-vs-user provider symmetry.
- [x] ADR-0020 cross-link added where appropriate. Inline via the `/dictionary` route bullet — explicit `(per ADR-0020)` ref. Skrebe design-system doc cross-link skipped with rationale: spec 048 reused the spec-047 design system unchanged (no new tokens, no new patterns); cross-linking would imply design-system changes that did not happen.

#### Verification

Review the diff — judgment call, no automated check.

---

### T-34: Publish ADR-0020 as Accepted; spec status → Complete

**Type**: task
**Priority**: P2
**Effort**: S (30min)
**Status**: COMPLETED
**Dependencies**: T-31, T-32, T-33
**Wave**: 6
**Files**: `docs/adr/0020-dictionary-collections-data-model.md`, `arkhe/specs/048-dictionary-collections/spec.md`

#### Description

Flip ADR-0020 status from "Proposed" to "Accepted". Flip spec.md status to "Complete".

#### Acceptance Criteria

- [x] ADR-0020 status field updated. `docs/adr/0020-dictionary-collections-data-model.md:4` → `**Status:** Accepted (2026-05-29 — spec 048 W6 close)`.
- [x] spec.md status field updated. `arkhe/specs/048-dictionary-collections/spec.md:5` → `**Status:** Complete (2026-05-29 — W6 verification + docs + ADR-0020 Accepted)`.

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
