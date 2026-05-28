# Wave 5d Context — Mark-resolved fix (ADR-0011 virtual flags)

**Spec:** 047-dictionary-workbench-refresh
**Wave:** 5d (carried-forward W5c follow-up #1)
**Date:** 2026-05-28
**Branch:** `feat/047-dictionary-workbench-refresh`
**Status:** ✅ Complete — code shipped, tests passing.

---

## Feature Summary

Fix the Mark-resolved bulk action's no-op behavior for entries flagged via the
ADR-0011 Phase 0 virtual rule (`confidence === 0 → needs-review`). Before this
wave, clicking "Mark resolved" against PC entries with no prior IDB correction
cleared bulk-mode but left the orange flag dot in place and the sidebar
"Needs review" count unchanged.

The fix is an additive `reviewedAt?: string` marker on `WordCorrection`. The
virtual-flag predicates everywhere (5 sites in `useDictionaryEntries`,
`DictionaryList`, `EntryDetail`, `MobileList`, `MobileDetail`) now treat the
virtual flag as suppressed when the correction has been explicitly
`reviewedAt`. The bulk handler upserts a marker row so virtually-flagged
entries get a correction record for the first time.

No Dexie schema bump — `reviewedAt` is unindexed and additive.

---

## Wave 5d — Completed Tasks

| ID    | Task                                                    | Status      |
| ----- | ------------------------------------------------------- | ----------- |
| T-29  | Diagnose Mark-resolved no-op for ADR-0011 virtual flags | ✅ COMPLETE |
| T-30  | Implement Mark-resolved fix + unit test                 | ✅ COMPLETE |
| W5d-G | Quality gates (lint + typecheck + test)                 | ✅ COMPLETE |

---

## Quality Gates (fresh evidence)

### Lint

```bash
$ pnpm -C packages/skrebe-web lint
✖ 22 problems (0 errors, 22 warnings)
```

**0 errors. 22 warnings — all pre-existing.** Same baseline as W5/W5b/W5c
(documented in `wave-5c-context.md` follow-up #6: `useDictionaryEntries`
`react-hooks/refs` warnings, registry-ref idiom). No new warnings introduced.

### Typecheck

```bash
$ pnpm -C packages/skrebe-web typecheck
# (clean — no output)
```

### Tests

```bash
$ pnpm -C packages/skrebe-web test
 Test Files  65 passed (65)
      Tests  759 passed (759)
   Duration  3.72s
```

Baseline went from 756 → 759 (3 new tests in `word-corrections.test.ts`).

---

## Diagnosis (T-29 evidence)

**Bug surfaced by:** Wave 5c §W5c-3 smoke flow (checked 3 PC entries —
`abajour`, `abandona`, `abastesi` — clicked "Mark resolved" → bulk mode
exited but the orange dot stayed and the sidebar count did not move).

**Root cause:**

```ts
// DictionaryWorkbench.tsx (BEFORE)
const handleBulkMarkResolved = useCallback(async () => {
  for (const headword of checkedIds) {
    const existing = await WordCorrectionService.getByWord(
      activeProvider,
      headword
    );
    if (existing && existing.flags.length > 0) {
      // ← short-circuits when no overlay
      await WordCorrectionService.update(existing.id, { flags: [] });
    }
  }
  clearChecked();
}, [activeProvider, checkedIds, clearChecked]);
```

For the **majority** of flagged rows in PC (and the cohort the user actually
clicks on), the orange dot comes from the ADR-0011 virtual rule
(`confidence === 0`), NOT from a prior user-added flag. So:

- `existing` is `undefined` → guard skips
- Even if `existing` exists with `flags: []`, the predicate
  `confidence === 0` still wins everywhere downstream

The system had no first-class way to express "the user has acknowledged
this and the virtual flag should now be suppressed."

**Design options considered:**

| Option                                            | Idea                                                                | Verdict                                                                       |
| ------------------------------------------------- | ------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| A — upsert `flags: []` everywhere                 | Doesn't fix anything; virtual predicate ORs with `confidence === 0` | ❌                                                                            |
| B — "any correction row exists" = reviewed        | Editing a gloss implicitly clears virtual flag                      | ❌ — semantically wrong: editing English ≠ vouching for the headword spelling |
| C — `"review-resolved"` sentinel in `flags` union | Adds noise to every `flags.length > 0` site                         | ❌ — pollutes 6+ sites                                                        |
| **D — `reviewedAt?: string` on `WordCorrection`** | Additive optional field; predicates check `!correction?.reviewedAt` | ✅ chosen                                                                     |

Option D is the only one that (a) requires no schema bump, (b) keeps `flags`
semantics consistent (flags add things), and (c) cleanly separates "I
edited this entry" from "I reviewed this and it's fine."

---

## Implementation (T-30 evidence)

### Data model (additive)

```diff
// packages/skrebe-web/src/lib/storage/db.ts
 export interface WordCorrection {
   id: string;
   sourceId: string;
   originalWord: string;
   corrections: CorrectionFields;
   flags: CorrectionFlag[];
   notes?: string;
+  /**
+   * ISO timestamp marking the entry as user-acknowledged-reviewed. When set,
+   * suppresses the ADR-0011 Phase 0 virtual `confidence === 0 → needs-review`
+   * mapping. Independent from `flags` so editing a gloss does not implicitly
+   * resolve a low-confidence review (spec 047 W5d).
+   */
+  reviewedAt?: string;
   createdAt: string;
   updatedAt: string;
 }
```

```diff
// packages/skrebe-web/src/lib/storage/word-corrections.ts
 export interface CreateCorrectionInput {
   …
+  reviewedAt?: string;
 }
 export interface UpdateCorrectionInput {
   …
+  reviewedAt?: string;
 }
```

`create` and `update` pass `reviewedAt` through. `update`'s conditional
spread (`...(input.reviewedAt !== undefined && { reviewedAt: input.reviewedAt })`)
ensures editing a correction does NOT clobber a previously-set
`reviewedAt`.

### Bulk handler — upsert a marker row

```diff
// packages/skrebe-web/src/components/Dictionary/DictionaryWorkbench.tsx
 const handleBulkMarkResolved = useCallback(async () => {
+  // Mark-resolved must clear BOTH:
+  //   (a) user-applied flags on an existing correction, and
+  //   (b) the ADR-0011 Phase 0 virtual `confidence === 0 → needs-review`
+  //       mapping on entries with no prior correction row.
+  // We upsert a correction with `flags: []` + `reviewedAt: now`; the
+  // virtual-flag predicates (useDictionaryEntries, DictionaryList) honor
+  // `reviewedAt` to suppress (a) the row dot and (b) the sidebar count.
+  const now = new Date().toISOString();
   for (const headword of checkedIds) {
     const existing = await WordCorrectionService.getByWord(activeProvider, headword);
-    if (existing && existing.flags.length > 0) {
-      await WordCorrectionService.update(existing.id, { flags: [] });
+    if (existing) {
+      await WordCorrectionService.update(existing.id, {
+        flags: [],
+        reviewedAt: now,
+      });
+    } else {
+      await WordCorrectionService.create({
+        sourceId: activeProvider,
+        originalWord: headword,
+        corrections: {},
+        flags: [],
+        reviewedAt: now,
+      });
     }
   }
   clearChecked();
 }, [activeProvider, checkedIds, clearChecked]);
```

### Virtual-flag predicate updates (5 sites)

| File                          | Site                                    | Predicate change                                                       |
| ----------------------------- | --------------------------------------- | ---------------------------------------------------------------------- |
| `useDictionaryEntries.ts:300` | flag filter (review facet)              | `e.confidence === 0` → `e.confidence === 0 && !correction?.reviewedAt` |
| `useDictionaryEntries.ts:350` | sidebar facets `flagCounts.needsReview` | same                                                                   |
| `useDictionaryEntries.ts:379` | toolbar progress bar                    | same                                                                   |
| `DictionaryList.tsx:289-291`  | row dot virtual flag                    | same                                                                   |
| `EntryDetail.tsx:228-229`     | flag callout in detail pane             | `&& !correction?.reviewedAt` added                                     |
| `MobileList.tsx:252-254`      | mobile row flag dot                     | same                                                                   |
| `MobileDetail.tsx:62-63`      | mobile detail header flag               | same                                                                   |

### Bulk summary (count consistency)

```diff
// packages/skrebe-web/src/components/Dictionary/DictionaryWorkbench.tsx
 const bulkSummary = useMemo(() => {
   let flagged = 0;
   let withCorrection = 0;
   for (const entry of checkedEntries) {
     const correction = getCorrectionForWord(entry.headword);
     if (correction) {
-      withCorrection += 1;
-      if (correction.flags.length > 0) flagged += 1;
+      // Count a correction row as a "correction" only when it carries
+      // real user data — empty `flags: []` + `reviewedAt` rows are pure
+      // resolution markers, not corrections.
+      const hasCorrectionData =
+        Object.keys(correction.corrections).length > 0 || !!correction.notes;
+      if (hasCorrectionData) withCorrection += 1;
+      if (correction.flags.length > 0) {
+        flagged += 1;
+      } else if (entry.confidence === 0 && !correction.reviewedAt) {
+        flagged += 1;
+      }
     } else if (entry.confidence === 0) {
       flagged += 1;
     }
   }
   return { flagged, withCorrection };
 }, [checkedEntries, getCorrectionForWord]);
```

### Test (W5d-T)

```ts
// packages/skrebe-web/src/lib/storage/__tests__/word-corrections.test.ts
describe("reviewedAt (spec 047 W5d)", () => {
  it("create() persists reviewedAt when provided", …);
  it("create() omits reviewedAt when not provided (undefined, not null)", …);
  it("update() sets reviewedAt on an existing correction", …);
  // ↳ also asserts that update({ corrections: {…} }) does NOT clobber reviewedAt
});
```

3 of 3 passing.

---

## Confessions — Wave 5d

### Round-trip semantics

- `reviewedAt` is **local-only** for now. The export-patch flow
  (`WordCorrectionService.exportPatch`) does NOT include it. If a curator
  marks 500 entries resolved and shares the patch, the resolution state is
  lost on import. Acceptable for v1 (the patch is for _corrections_, and
  the importing user can re-mark-resolve); flagged as a follow-up below.
- Pure marker rows (`{ corrections: {}, flags: [], reviewedAt: <ISO> }`)
  persist in IDB. They're harmless — bulkSummary excludes them from
  `withCorrection`, exportPatch's `withCorrections` and `withFlags`
  filters both skip them — but they DO accumulate. A cleanup pass on
  next-major could prune them. Not a v1 problem.

### Did NOT verify

- Live-browser smoke against `next dev` — code changes are typed,
  unit-tested, and lint-clean, and the touched predicates are mechanical
  (`X` → `X && !y`). Confidence is high but smoke against the real app
  remains a follow-up (`pnpm dev:web`, check 3 PC entries, Mark resolved,
  verify dots clear and sidebar drops).
- Whether editing a gloss in EntryDetail after Mark-resolve preserves
  `reviewedAt`. The service code path is correct (`update`'s spread is
  conditional), but the EntryDetail save flow in
  `DictionaryWorkbench.tsx:106-118` doesn't pass `reviewedAt` at all, so
  the prior value survives. Verified via reading; not exercised live.

### Did NOT do (deliberately)

- Did NOT add a "Mark unresolved" / "Restore needs-review" reverse action.
  If a curator wants to re-flag, they explicitly add `needs-review` via
  EntryDetail. Scope creep.
- Did NOT update the export patch format. Patch round-trip is part of a
  larger product question (does sharing review status make sense?) and
  belongs in a separate spec.
- Did NOT migrate existing corrections to backfill `reviewedAt`. Pre-W5d
  rows simply don't have it, which is correct semantically (the user
  hadn't acknowledged review yet at the time those rows were created).

---

## Git State

```
Branch:  feat/047-dictionary-workbench-refresh
Last:    dc26fd5 chore(spec-047): wave 5c desktop polish + smoke backfill
Files:   10 changed, 189 insertions(+), 13 deletions(-)
```

Files touched:

- `arkhe/specs/047-dictionary-workbench-refresh/tasks.md`
- `packages/skrebe-web/src/lib/storage/db.ts`
- `packages/skrebe-web/src/lib/storage/word-corrections.ts`
- `packages/skrebe-web/src/lib/storage/__tests__/word-corrections.test.ts`
- `packages/skrebe-web/src/hooks/useDictionaryEntries.ts`
- `packages/skrebe-web/src/components/Dictionary/DictionaryList.tsx`
- `packages/skrebe-web/src/components/Dictionary/DictionaryWorkbench.tsx`
- `packages/skrebe-web/src/components/Dictionary/EntryDetail.tsx`
- `packages/skrebe-web/src/components/Dictionary/mobile/MobileList.tsx`
- `packages/skrebe-web/src/components/Dictionary/mobile/MobileDetail.tsx`

---

## Wave 5d Follow-ups (carried forward)

1. **Live-browser smoke** of Mark-resolved against `next dev` — verify
   dots clear and sidebar `Needs review` count drops in real-time after
   the bulk action. ~5min.
2. **`reviewedAt` in export-patch round-trip** — if curator-shared
   resolution state matters, extend `CorrectionPatch.version: 2` to
   include `reviewedAt` per row. Out of scope for 047.
3. **Marker-row cleanup pass** — sweep through pure resolution markers
   on a major version bump; OR re-use them when the user later adds a
   correction (already covered by the `update` path). Defer.
4. Carried forward from W5c (still outstanding):
   - T-24 — AppHeader + Settings cross-link manual test
   - Lighthouse accessibility audit on `/dictionary`
   - Tab-order walk through `<EntryDetail>`
   - Wave 6 test backfill — T-25 through T-28
   - `useDictionaryEntries` `react-hooks/refs` warnings (22, pre-existing)

---

## Resume Instructions

```
/core:develop @arkhe/specs/047-dictionary-workbench-refresh/
```

This will detect `wave-5d-context.md` as the most recent context. The
natural next step is **Wave 6** (test backfill — T-25 through T-28):
locks in the Wave-1 abstractions before more churn.

For a fresh context window (recommended):

1. `/clear` (or start a new conversation)
2. Paste and run: `/core:develop @arkhe/specs/047-dictionary-workbench-refresh/`
