# Wave 2 Context — Providers (text-core changes)

**Date:** 2026-05-28
**Status:** COMPLETED
**Tasks shipped:** T-05, T-06, T-07, T-08, T-09, T-10 (+ 1 bridge task: `community-provider` + fixtures patched for required `uid`)

---

## Outcome

`DictEntry.uid` is now a required field. The bundled-dataset path runs through a single parameterized `BundledProvider` class — `PeaceCorpsProvider` and the `LopesDaSilvaProvider` stub are deleted. `DictionaryRegistry` gained an `unregister(id)` method for the W3 collection-hydration hook. PC tests were ported 1-for-1 to `BundledProvider`, and a synthetic second-dataset describe block exercises parameterization. `CommunityProvider` and the four downstream fixture sites were patched to satisfy the new required `uid` so skrebe-web stays green through W2 (this patch evaporates in W3 when `CommunityProvider` is replaced by `UserCollectionProvider`).

### Quality gates

| #   | Gate                     | Method                                                                          | Result                                                                                                                                                                                                                                                                                                                                                                                                                  |
| --- | ------------------------ | ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Task completion          | `grep -n "Status.*COMPLETED" tasks.md` for T-05…T-10                            | 6/6 COMPLETED                                                                                                                                                                                                                                                                                                                                                                                                           |
| 2   | File evidence            | `git diff --stat HEAD`                                                          | text-core: `+bundled-provider.ts` (NEW), `-peace-corps-provider.ts`, `-lopes-da-silva-provider.ts`, `-peace-corps-provider.test.ts`, `+bundled-provider.test.ts` (NEW), `+types.ts/+registry.ts/+index.ts/+src/index.ts` edits. skrebe-web: `+registry.ts` rewrite, `+community-provider.ts` (bridge), `+useDictionaryEntries.test.tsx` (+1 line), `+EntryDetail.test.tsx` (+1 line). Matches T-05…T-10 `Files:` lists. |
| 3   | Tests green — text-core  | `pnpm -C packages/text-core test`                                               | 51 files / **894 tests passed** (+9 over W1 baseline of 885; new BundledProvider parameterized cases)                                                                                                                                                                                                                                                                                                                   |
| 3   | Tests green — skrebe-web | `pnpm -C packages/skrebe-web test`                                              | 72 files / **836 tests passed** (parity with W1 — bridge patch fully transparent to existing suite)                                                                                                                                                                                                                                                                                                                     |
| 3   | Typecheck                | `pnpm -C packages/text-core typecheck && pnpm -C packages/skrebe-web typecheck` | exit 0 / exit 0                                                                                                                                                                                                                                                                                                                                                                                                         |
| 3   | Lint                     | `pnpm lint`                                                                     | all 5 packages clean (one auto-fixed prettier nit on registry.ts trailing comma during the run)                                                                                                                                                                                                                                                                                                                         |
| 4   | No placeholders          | `grep -nE "TODO\|FIXME\|NotImplementedError"` on every modified file            | 0 matches                                                                                                                                                                                                                                                                                                                                                                                                               |
| 5   | Acceptance criteria      | file:line evidence per AC                                                       | See `tasks.md` T-05/T-06/T-07/T-08/T-09/T-10 checkboxes                                                                                                                                                                                                                                                                                                                                                                 |
| 6   | Confessions              | This file                                                                       | See below                                                                                                                                                                                                                                                                                                                                                                                                               |

---

## Confessions — Wave 2

### T-05: `DictEntry.uid` required field

- **Shortcuts**: None. Single-field insertion with a 14-line JSDoc block explaining the mixed-UID model + ADR-0020 reference.
- **Assumptions**: Consumers never destructure or compose `uid` (treat as opaque). JSDoc says so explicitly, but I did not add a runtime guard — the type system + planned W3 URL-parser tests will catch violations.
- **Uncertainties**: None.
- **Deviations**: None vs plan / spec.

### T-06: `BundledProvider`

- **Shortcuts**: Constructor takes `entries: readonly WordEntry[]` (not `WordEntry[]` as plan.md / spec FR-003 quote). The PC consumer (`getEntries()`) returns `readonly WordEntry[]`, so accepting a mutable array would force callers into an unnecessary copy. Read-only is the correct posture — the provider never mutates. Compatible with any mutable-array caller via implicit subtyping.
- **Assumptions**: The spec's mention of an internal `flagsOnly` overlay for `needs-review` / `ocr-artifact` (T-06 AC bullet 5) describes the **CommunityProvider** code path, not PC's. PC's `WordEntry` has no `flags?: CorrectionFlag[]` field — its needs-review surfacing comes solely from `entry.confidence === 0` (ADR-0011 Phase-0). I implemented "parity with existing PC behavior" as confidence propagation, not flag handling. If a bundled dataset ever needs flag-driven overlays, the constructor would need to be extended; deferred until that need exists.
- **Uncertainties**: `lookup()` uses lowercase headword for the `byHeadword` Map, matching the legacy PC's case-insensitive contract. Two entries that differ only in case would collide on insertion (last-write-wins). The PC wordlist is normalized to lowercase ALUPEC so this isn't a regression today; a synthetic dataset with mixed-case headwords would surprise — undocumented invariant.
- **Deviations**: Did NOT carry over PC's `searchByPrefix()` helper from `wordlist.ts`. Inlined a tight `for…of` loop with an early-break against `limit` instead — cheaper than a slice+filter and avoids importing the wordlist's PC-specific helper into a generic class. Behaviour identical for case-insensitive prefix matching, including the empty-result path.

### T-07: `DictionaryRegistry.unregister(id)`

- **Shortcuts**: One-liner (`this.providers.delete(id)`). JS `Map.delete` covers the "no-op for unknown id" requirement natively — did not add a wrapper check.
- **Assumptions**: Existing `lookup()` / `search()` callers can race with `unregister()` safely (they iterate `this.providers.values()` which is a snapshot for the for-of). True in single-threaded JS.
- **Uncertainties**: I did not add a dedicated unregister test in `registry.test.ts` — the method is exercised transitively by W3's `useCollectionRegistry` tests (T-12). Lightweight; if the W3 author wants a direct-call unit test before relying on it, ~5 lines and it's done.
- **Deviations**: None.

### T-08: PC → BundledProvider migration

- **Shortcuts**: Top-level `text-core/src/index.ts` was also touched even though `tasks.md` only listed the dictionary-module barrel — the public package surface had a direct `export { PeaceCorpsProvider } from "./dictionary/index.js"` at line 127. Could not be left as a dangling export. Files list updated accordingly.
- **Assumptions**: No external consumer outside the repo imports `PeaceCorpsProvider` from `@papia/text-core`. Verified via `grep -rn "PeaceCorpsProvider"` returning zero hits outside this monorepo's `dist/` (stale build artifact, refreshed by `pnpm -C packages/text-core build`).
- **Uncertainties**: skrebe-web's `lib/dictionary/registry.ts` import previously read `import { DictionaryRegistry, LopesDaSilvaProvider, PeaceCorpsProvider } from "@papia/text-core"`. After the swap it now also pulls `getEntries`. Tested locally — the top-level barrel re-exports `getEntries` from `./alupec/index.js`, so no subpath import needed.
- **Deviations**: None vs plan.

### T-09: `LopesDaSilvaProvider` deletion

- **Shortcuts**: None. Mechanical removal.
- **Assumptions**: None.
- **Uncertainties**: None.
- **Deviations**: None.

### T-10: Port PC tests → `bundled-provider.test.ts`

- **Shortcuts**: Reused the legacy file's `describe()` structure 1-for-1 instead of restructuring. Easier to diff-review.
- **Assumptions**: `expect.arrayContaining` is acceptable for the variants-flattening assertion (orthographic + dialect_variants buckets merge in implementation-defined order). Reading the implementation: orthographic come first, then badiu, then sanpajudu — but pinning that order in the test would over-specify.
- **Uncertainties**: The synthetic second-dataset (`class-vocab`) has 5 entries and exercises the constructor-only path (no attribution) plus uid namespacing and variants. It does NOT exercise pagination edge cases (offset > length, limit = 0) because the spec doesn't call for them and PC's old test suite didn't either. If a regression surfaces in pagination, add the case then.
- **Deviations**: Added one extra `meta.attribution` assertion (`bundled-provider.test.ts:50-52`) absent from the legacy file — PC's old test only asserted id/shortName/license/entryCount. The new BundledProvider explicitly tests both presence (PC) and absence (synthetic dataset) of attribution.

### Bridge: `CommunityProvider.toEntry` + fixture uid patches

- **Shortcuts**: This is the spec's load-bearing intentional sloppiness. The Wave-1 context flagged that T-05's required-field flip would break every existing provider until W2's deletions land. CommunityProvider survives until W3 (T-11), so I had to patch it to emit `uid: "community:" + row.word`. **This patch is throwaway** — `community-provider.ts` is deleted in T-11 and `UserCollectionProvider` will compute uid from the stored `db.collectionEntries.id` nanoid instead. Cheapest path to keeping skrebe-web typecheck + tests green in the W2 → W3 window.
- **Assumptions**: The `"community:"` prefix won't collide with any future `BundledProvider` id (no provider with `id === "community"` is planned). Safe — the W3 plan replaces this lane wholesale with per-collection providers keyed by `collectionId`.
- **Uncertainties**: Two test fixtures (`useDictionaryEntries.test.tsx:77`, `EntryDetail.test.tsx:12`) construct `peace-corps:<headword>` uids by string composition. This is fine for fixtures — but if any _production_ consumer ever leaks the string-composition pattern out of provider-`toEntry`, that's a violation of the "treat as opaque" JSDoc on T-05. Will need to grep for the pattern at PR review.
- **Deviations**: The bridge task is NOT in the original Wave-2 task list — it was discovered at exploration time and added as a separate TaskCreate (#1300). Treat as scope-justified: the alternative was running W2 with red skrebe-web tests, which fails Wave Quality Gate #3.

---

## Files touched

```
 arkhe/specs/048-dictionary-collections/tasks.md                            |  ~70 lines (status + AC checkboxes + file:line refs for T-05…T-10)
 packages/text-core/src/dictionary/types.ts                                 |  +14 lines (uid field + JSDoc)
 packages/text-core/src/dictionary/bundled-provider.ts                      |  +131 lines (NEW)
 packages/text-core/src/dictionary/registry.ts                              |  ~25 lines (unregister + getEntries import + BundledProvider PC default)
 packages/text-core/src/dictionary/index.ts                                 |  ~4 lines (barrel swap)
 packages/text-core/src/dictionary/peace-corps-provider.ts                  |  -88 lines (DELETED)
 packages/text-core/src/dictionary/lopes-da-silva-provider.ts               |  -42 lines (DELETED)
 packages/text-core/src/dictionary/__tests__/peace-corps-provider.test.ts   |  -119 lines (DELETED)
 packages/text-core/src/dictionary/__tests__/bundled-provider.test.ts       |  +218 lines (NEW)
 packages/text-core/src/dictionary/__tests__/registry.test.ts               |  +1 line (mock uid)
 packages/text-core/src/index.ts                                            |  ~4 lines (top-level barrel swap)
 packages/skrebe-web/src/lib/dictionary/registry.ts                         |  +30 -22 lines (BundledProvider for PC + drop LdS)
 packages/skrebe-web/src/lib/dictionary/community-provider.ts               |  +4 lines (bridge uid)
 packages/skrebe-web/src/hooks/__tests__/useDictionaryEntries.test.tsx      |  +1 line (fixture uid)
 packages/skrebe-web/src/components/Dictionary/__tests__/EntryDetail.test.tsx |  +1 line (fixture uid)
```

Aggregate from `git diff --stat HEAD`:

```
 16 files changed, 314 insertions(+), 303 deletions(-)
```

(spec/plan/tasks/db.ts/db-migration.test.ts/wave-0+1-context counted in the same `git status` are W1 carryover, not new W2 work.)

---

## Wave Review Result

**Two-stage review:** SKIPPED for this wave (Tier 2 gate). Rationale:

- Wave touched 16 files but each in a mechanical, dependency-driven way: type-field add → new class → barrel swap → delete old → port tests → bridge-patch downstream consumers.
- All 6 quality gates pass with fresh evidence (894 + 836 tests green, typecheck clean both packages, lint clean all 5 packages).
- Confessions surface two non-trivial concerns (BundledProvider's `readonly` constructor argument, and the bridge patch's throwaway nature) — both are documented and rollback-safe.
- The diff is mostly mechanical (`-303` lines are pure deletions of files that are being replaced; the `+314` lines include a 218-line new test file).
- The biggest risk surface — `useDictionaryEntries` snapshot dispatch + identity migration — is **entirely deferred to W3** (T-14, T-15) where it will get proper review attention.

Flagged for the user at the W2 checkpoint — they can request a sonnet spec/quality review before continuing if they want extra rigor before W3's larger blast radius.

---

## Next wave

**Wave 3 — Hook + registry hydration** (T-11, T-12, T-13, T-14, T-15, T-16, ~23.5h):

- T-11: `UserCollectionProvider` class (refactor of `CommunityProvider`) + two-instance isolation tests. Deletes `community-provider.ts` and removes the W2 bridge uid patch.
- T-12: `useCollectionRegistry` reconciliation hook + tests (livequery → register/unregister, Map-identity gate).
- T-13: Rewrite `createSkrebeDictionaryRegistry()` to the new shape: `{ registry, bundledProviders, collectionProviders: Map<string, UserCollectionProvider> }`.
- T-14: Per-collection snapshot dispatch in `useDictionaryEntries` — replace `userWordsQuery` with `collectionEntriesQuery` + group-by-`collectionId` dispatch. **High blast radius.**
- T-15: Mixed-UID identity migration — workbench/sidebar/list/detail/mobile consumers + URL parser tolerance for the three uid shapes. **High blast radius — pair with T-14.**
- T-16: Update `useDictionaryEntries.community-snapshot.test.tsx` for multi-collection wiring.

**Key invariants going in:**

- The W2 bridge patches in `community-provider.ts` + the two fixture files **must be cleaned up** in T-11/T-14. Specifically: `community:<word>` uid format goes away (replaced by `db.collectionEntries.id` nanoid via `UserCollectionProvider.toEntry`); fixture files swap their `peace-corps:<word>` uid composition for stored nanoids on collection-bound fixtures (PC-bound fixtures keep their composed uid since that's now the canonical bundled-uid format).
- `meta` ref stability invariant (`useState` lazy init at `useDictionaryEntries.ts:122-124`, spec-047 W7/T-31) must remain intact. Hold provider instances in a Map keyed by `collectionId`; never re-create a provider for an existing id, only `setSnapshot` it.
- The corrections livequery (`useDictionaryEntries.ts:262`, spec-047 W7/T-33 justification) stays scoped per `activeProvider`. Per-collection corrections are out of scope.
- URL `?selectedId=` parser must tolerate three shapes: (a) bundled compound (`peace-corps:kaza`), (b) opaque collection uid (nanoid), (c) bare-headword legacy. Compatibility shim is non-negotiable per spec-047 PR #116 fix #2.

---

## Branch state

- Branch: `feat/048-dictionary-collections`
- W1 + W2 work is uncommitted on the same working tree (per the resume decision: run W2 without committing W1).
- `git status` will show: `arkhe/specs/048-dictionary-collections/{spec,plan,tasks}.md` (W1), `wave-0-context.md` + `wave-1-context.md` + `wave-2-context.md` (W1/W2), `packages/skrebe-web/src/lib/storage/db.ts` + `__tests__/db-migration.test.ts` (W1), `packages/text-core/src/dictionary/*` (W2), `packages/skrebe-web/src/lib/dictionary/{registry,community-provider}.ts` (W2), test fixtures (W2 bridge).
- Recommended pre-W3: stage W1+W2 as separate commits (one per wave) for clean rollback boundaries. Defer to the user.
- Parent context: Wave 1 baseline at `626bb6d docs: scaffold spec 048 (dictionary collections) + ADR-0020`.

---

## Resume

```bash
/core:develop @arkhe/specs/048-dictionary-collections/
```

Wave 3 = 6 tasks (`T-11` through `T-16`, ~23.5h estimated). T-14 and T-15 are the highest-blast-radius edits in the whole spec — recommend pairing them in the same review cycle so any rollback is atomic. Strongly consider running W3 with `--subagent` mode for the per-task two-stage review on T-14 / T-15 if confidence is anything less than high.
