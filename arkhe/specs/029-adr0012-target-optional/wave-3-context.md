# Wave 3 Context — ADR-0012 Phase 1: Optional source/target in DocumentBundle

**Spec:** 029-adr0012-target-optional
**Wave:** 3 of 5 (Waves 4-5 deferred this session)
**Generated:** 2026-04-30
**Session:** completed

---

## Feature Summary

Wave 3 lifts the schema flexibility from text-core into skrebe-web's runtime: `createBundle` accepts optional sides, version snapshot/restore null-coalesces, markdown export fails fast on missing target, and three hooks (`useSegments`, `useVersionHistory`, `useTMIngestion`) defensively read `bundle.{source,target}?.text`. After Wave 3, the storage + hooks layer can persist, snapshot, restore, and read target-only / source-only bundles end-to-end. Two `createBundle("title")` call sites were updated to the new options-object signature.

**Spec path:** `arkhe/specs/029-adr0012-target-optional/`

---

## Architecture Overview

skrebe-web's storage + hooks layer was built assuming `bundle.source.text` and `bundle.target.text` are always strings. Wave 3 makes every runtime read tolerate `undefined` containers without crashing or silently producing wrong values. The "absent vs empty" distinction is preserved at write time (`createBundle` omits the missing field instead of writing `{ text: '' }`) so validation can tell them apart. Snapshot shape stays `{ source: string, target: string }` per plan.md — empty string represents an absent side at version-snapshot time.

---

## Completed Wave 3 Summary

### Tasks Completed

| Task | Title                                                               | Effort | Status    |
| ---- | ------------------------------------------------------------------- | ------ | --------- |
| T-05 | Update `storage/bundles.ts` for optional sides                      | S      | COMPLETED |
| T-06 | Update `storage/versions.ts` null-safety                            | M      | COMPLETED |
| T-07 | Update `storage/export.ts` fail-fast on missing target              | S      | COMPLETED |
| T-08 | Null-safety in `useSegments`, `useVersionHistory`, `useTMIngestion` | S      | COMPLETED |

### Files Changed (Wave 3)

```
M  packages/skrebe-web/src/lib/storage/bundles.ts          (+24 -6;  options-object signature, null-safe preview)
M  packages/skrebe-web/src/lib/storage/versions.ts         (+11 -5;  null-coalesce + conditional spread restore)
M  packages/skrebe-web/src/lib/storage/export.ts           (+4  -0;  fail-fast on missing target)
M  packages/skrebe-web/src/hooks/useSegments.ts            (+18 -9;  null-coalesce reads + early-return guards)
M  packages/skrebe-web/src/hooks/useVersionHistory.ts      (+2  -2;  null-coalesce diff inputs)
M  packages/skrebe-web/src/hooks/useTMIngestion.ts         (+2  -2;  null-coalesce deriveSegments inputs)
M  packages/skrebe-web/src/app/page.tsx                    (+1  -1;  createBundle call-site update)
M  packages/skrebe-web/src/app/editor/[id]/page.tsx        (+1  -1;  createBundle call-site update)
```

`git diff --stat` (Wave 3 scope only):

```
8 files changed, 60 insertions(+), 29 deletions(-)
```

### Test Status

- **Tests passing (text-core):** 420/420 (no change vs Wave 2 — Wave 3 doesn't touch text-core)
- **Tests passing (skrebe-web):** 319/319 (all green)
- **Lint:** 0 errors, 19 warnings (all pre-existing — verified by lint-on-stash baseline)
- **No new tests added.** Wave 3 is null-safety hardening; behavior under bilingual operation is unchanged. Behavior changes (target-only / source-only end-to-end) are exercised at Wave 5 (manual smoke + acceptance gate per T-13).

### Commits

```
(no commits yet — Waves 1+2+3 work staged for batch commit at user discretion)
```

### Key Decisions

- **`createBundle` accepts conditional `sourceLanguage` / `targetLanguage` per side.** Plan.md is silent on whether a target-only bundle's `meta.targetLanguage` should be set when target is provided but source isn't. Implementation: `sourceLanguage` is added only when source is present; `targetLanguage` only when target is present. Zero-arg call (back-compat) sets both because both sides are present (empty). Aligns with FR-001's "make `meta.{source,target}Language` optional" intent.
- **`useSegments` early-returns `prev` when `prev.target` is undefined** in `approveSegment` / `unapproveSegment` / debounced reconciliation, instead of synthesizing an empty target. The existing `:78` guard already short-circuits the effect when target is undefined, and the `segments` array is empty for target-less bundles, so the approve/unapprove handlers are unreachable in practice — the early-return is defensive against future call paths.
- **`exportMarkdown` throw site only.** Per plan, Wave 3 implements the throw; caller-side toast handling lands in Wave 4 (T-09/T-11 page UI). Currently `app/editor/[id]/page.tsx` may surface this as an unhandled error if a user clicks export on a source-only bundle; that UX gap is intentional and bounded to Wave 4.
- **`restoreVersion` may upgrade target-only → bilingual** when the snapshot has non-empty `source`. Plan.md explicitly accepts this ("restoring brings back what was saved"). Conditional spread preserves any non-text fields (segments, etc.) on a present side, drops them on a previously-absent side.

### Notes

- skrebe-web's UI components (`SplitView`, `EditorView`, `app/editor/[id]/page.tsx` rendering) still read `bundle.source.text` / `bundle.target.text` directly in places. **This is expected and intentionally fixed in Wave 4** (T-09..T-11). `pnpm test:web` passes because the mock fixtures (DEMO_BUNDLE_1..3) are still bilingual; DEMO_BUNDLE_4 (target-only) lands with T-12 in Wave 4.
- Pre-existing lint warnings (19) include `react-hooks/refs` on `useSegments.ts:73` (`onReviewEventRef.current = onReviewEvent`) — that pattern was untouched by Wave 3 and pre-dates this spec. Verified via `git stash` + lint baseline: 0 new lint errors introduced by Wave 3.

---

## Confessions — Wave 3

### T-05: Update `storage/bundles.ts` for optional sides

- **Shortcuts**: None.
- **Assumptions**:
  - `createBundle({ source: '...' })` should _omit_ `targetLanguage` from `meta` (not include it). Plan.md is silent; I went with "lang only when side is present" since that mirrors FR-001's optionalization. A reviewer expecting `targetLanguage: LANGUAGE.KRIOLU` to always be set would find this newly conditional.
  - The conditional spread `...(hasSource && { source: { text: source ?? "" } })` produces no `source` key when `hasSource === false`. JS spreads on `false` are no-ops — verified mentally against TC39 spec for spread-of-non-object.
  - The two updated call sites (`app/page.tsx:37`, `app/editor/[id]/page.tsx:327`) only ever passed a title string. Migrating them to `createBundle({ title: "..." })` is mechanical; no other call sites exist in the repo (verified via Grep: only 3 results — definition + 2 call sites).
- **Uncertainties**:
  - `dialect_preference: "general"` is always set even on source-only bundles. That's a meta config that arguably only makes sense for target-bearing bundles, but it's also what existing v0.2 bundles always carry, so I left it unconditional. If a reviewer disagrees, this can be made conditional on `hasTarget`.
- **Deviations**: None vs. plan. Plan said "zero-arg → bilingual empty" — done. "Omit field entirely (not `{ text: '' }`)" — done via conditional spread.

### T-06: Update `storage/versions.ts` null-safety

- **Shortcuts**: None.
- **Assumptions**:
  - `Version.snapshot.{source,target}` shape stays as required `string`. Empty string represents an absent side at snapshot time. Plan T-06 technical notes confirms this; FR-004 ac confirms this; types.ts confirms (per Wave 1 confession: snapshot shape unchanged).
  - When `bundle.source` is undefined and we restore from a snapshot with non-empty `source`, the restored bundle becomes bilingual. Plan.md explicitly accepts this. The conditional-spread pattern produces `source: { text: snapshot.source }` (no other fields), losing any prior `source.segments` etc. — but since `bundle.source` was undefined in this branch, there were no prior fields to preserve. Symmetric for target.
  - `hasContentChanged` returns `true` for the case where the latest snapshot has empty `source: ''` and the current bundle has `source: undefined`. Both null-coalesce to `""`, so they compare equal — `hasContentChanged` returns `false` for that pair, which is correct (no content drift between snapshot's `''` and current's absent).
- **Uncertainties**:
  - When `snapshot.source === ''` and `bundle.source === undefined`, `restoreVersion` will produce `bundle.source = { text: '' }` — i.e., the restore _creates_ a present-but-empty source where there was none before. Plan didn't explicitly address this corner. I went with: the snapshot is the source of truth for restore; if the user wants the restored bundle to remain target-only, they shouldn't have saved a snapshot. This is consistent with plan.md's "restoring brings back what was saved" framing.
- **Deviations**: None.

### T-07: Update `storage/export.ts` fail-fast on missing target

- **Shortcuts**: None.
- **Assumptions**: The error message string `"Cannot export markdown: bundle has no target"` is exact per FR-004. Caller-side toast surfacing is deferred to Wave 4 per plan.md.
- **Uncertainties**:
  - The current call site (`app/editor/[id]/page.tsx`) likely calls `exportMarkdown(bundle)` from a click handler with no try/catch. On a source-only bundle, this will surface as an uncaught exception in dev / a generic error in prod until Wave 4 wires the toast. The plan explicitly accepts this gap.
  - The check is `!bundle.target?.text` — both `target: undefined` AND `target: { text: '' }` AND `target: { text: undefined }` (impossible per types but defensive) trigger the throw. Plan says "missing or empty"; this matches.
- **Deviations**: None.

### T-08: Null-safety in `useSegments`, `useVersionHistory`, `useTMIngestion`

- **Shortcuts**: None.
- **Assumptions**:
  - `useSegments`'s `approveSegment` / `unapproveSegment` / debounced reconciler now early-return `prev` when `prev.target` is undefined, instead of synthesizing an empty target. Plan said "null-coalesce reads"; I extended to defensive early-returns since `segments` only make sense when target is present, and the segments array is empty for target-less bundles, making these handlers unreachable in practice. Treating "no target" as "no-op" is safer than "create empty target".
  - `useVersionHistory`'s diff with an absent side as `?? ""` produces a single insert/delete diff segment vs. the snapshot — visually correct (the diff viewer renders the snapshot string as fully-deleted-or-inserted), no undefined-deref crash.
  - `useTMIngestion`'s alignment check `sourceParas.length === targetParas.length` returns `true` for `(0, 0)` when both sides absent. The downstream `handleApproval` early-returns on mismatch, so the path is safe; for the (0, 0) case, `handleApproval` reaches a no-op (no segments to approve).
- **Uncertainties**:
  - The early-return-prev pattern in `useSegments` callbacks is a minor behavior change vs. the original: before Wave 3, calling `approveSegment` on a target-less bundle would have crashed at `prev.target.segments`. Now it silently no-ops. UI doesn't expose these handlers when target is absent (segments array is empty, no buttons render), but the change is observable from a unit-test perspective. No existing test exercises the now-no-op path.
- **Deviations**: None vs. plan. Plan said null-coalesce three hooks; done.

---

## Wave Review Result

**Stage 1 (Spec Compliance)**: PASS
**Stage 2 (Code Quality)**: PASS
**Verdict**: PASS
**Notes**: Inline review (orchestrator) — wave is mechanical null-safety + one signature refactor. See breakdown below.
**Fix cycles**: 0

### Stage 1 — Spec Compliance Review

**Reviewer:** orchestrator (inline)

| FR / criterion                                                               | Evidence                                                                                                       | Verdict                                           |
| ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- | ---- |
| FR-004: `createBundle({ source?, target?, title? })` accepts optional sides  | `bundles.ts:9-16` (interface + signature)                                                                      | PASS                                              |
| FR-004: zero-arg call returns bilingual empty bundle (back-compat)           | `bundles.ts:21-26` (`isBilingual` branch sets both `hasSource` and `hasTarget` to true)                        | PASS                                              |
| T-05 ac: `createBundle({ target: '...' })` omits `source` field entirely     | `bundles.ts:38` (conditional spread `...(hasSource && { source: ... })`)                                       | PASS                                              |
| T-05 ac: `createBundle({ source: '...' })` omits `target` field entirely     | `bundles.ts:39` (conditional spread `...(hasTarget && { target: ... })`)                                       | PASS                                              |
| T-05 ac: `listBundlesWithPreview` uses optional chaining                     | `bundles.ts:115` (`b.source?.text`)                                                                            | PASS                                              |
| T-05 ac: bundle stamped with imported `BUNDLE_VERSION`                       | `bundles.ts:30` (`version: BUNDLE_VERSION`) — already correct from Wave 1                                      | PASS                                              |
| FR-004: `createVersion` null-coalesces both sides                            | `versions.ts:16-17` (`bundle.source?.text ?? ""`, `bundle.target?.text ?? ""`)                                 | PASS                                              |
| FR-004: `restoreVersion` conditional spread per plan.md                      | `versions.ts:62-67` (`withSafety.source ? { ...withSafety.source, text } : { text }`)                          | PASS                                              |
| FR-004: `hasContentChanged` null-coalesces both sides                        | `versions.ts:120-121` (`(bundle.source?.text ?? "")`)                                                          | PASS                                              |
| FR-004: `exportMarkdown` throws on missing target with exact message         | `export.ts:34-36` (string matches FR-004 exactly)                                                              | PASS                                              |
| FR-005: `useSegments` reads `bundle.target?.text` with `:78` guard intact    | `useSegments.ts:49`, `:96` (`prevTarget` early-return), `:78` guard retained at line 81 (renumbered post-edit) | PASS                                              |
| FR-005: `useVersionHistory` null-coalesces diff inputs                       | `useVersionHistory.ts:71`, `:80` (`bundle.target?.text ?? ""`, `bundle.source?.text ?? ""`)                    | PASS                                              |
| FR-005: `useTMIngestion` null-coalesces `deriveSegments()` calls             | `useTMIngestion.ts:40-41` (`deriveSegments(bundle.source?.text ?? "")`)                                        | PASS                                              |
| T-08 ac: no `bundle.{source,target}.text` direct reads remain in three hooks | grep evidence: `Grep("bundle\\.(source\\                                                                       | target)\\.text", path=hooks/) → No matches found` | PASS |
| FR-005: alignment check still passes for empty input                         | `useTMIngestion.ts:45` (`sourceParas.length === targetParas.length` — `(0,0) === (0,0)` is true)               | PASS                                              |

**Extra/unneeded work check:** Two call-site updates (`app/page.tsx:37`, `app/editor/[id]/page.tsx:327`) needed to follow `createBundle` signature change. These are mechanical and bounded; they don't change the page-level UI behavior gated for Wave 4. No work outside Wave 3 scope was performed.

### Stage 2 — Code Quality Review

**Reviewer:** orchestrator (inline)

| Check                        | Finding                                                                                                                                                                                                                                                                         | Verdict |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| Confessed weak spots         | T-05 conditional `sourceLanguage`/`targetLanguage` is the most consequential decision; it aligns with FR-001 and is internally consistent. T-08 early-return-prev is unreachable in practice but defensive. T-07 throw without caller-handling is bounded to Wave 4 per plan.   | PASS    |
| Cross-task interactions      | T-05 (createBundle) → T-12 (DEMO_BUNDLE_4 in Wave 4) will exercise omit-side behavior. T-06 (versions) ↔ T-08 (useVersionHistory) share snapshot shape — both null-coalesce consistently. T-07 (export) ↔ Wave 4 page UI: gap explicit and accepted. No conflicts.              | PASS    |
| File responsibility          | Each file's responsibility unchanged. `bundles.ts` grew by one interface (`CreateBundleInput`) — single-purpose. `versions.ts` retained 5 exported functions, all null-safe now. `useSegments.ts` introduced `prevTarget` local — symmetric across 3 callbacks, no duplication. | PASS    |
| Test quality                 | No new tests in Wave 3 (mechanical null-safety; behavior under bilingual op unchanged; target-only path lands in Wave 4 fixtures + Wave 5 manual smoke). All 319 skrebe-web tests + 420 text-core tests pass — regression coverage holds.                                       | PASS    |
| Type safety                  | No `as any` introduced. `?? ""` and `?.text` patterns are TS-strict-null-safe. Conditional spreads `...(hasSource && { source: ... })` produce statically known shapes.                                                                                                         | PASS    |
| Lint baseline                | 0 errors, 19 warnings — verified pre-existing via stash baseline. Wave 3 added no new warnings.                                                                                                                                                                                 | PASS    |
| Style preferences (excluded) | n/a                                                                                                                                                                                                                                                                             | n/a     |

**Verdict:** Wave 3 is a clean PASS on both stages. No fix cycle required.

---

## Next Wave: Wave 4 (DEFERRED this session)

### Tasks (deferred)

| Task | Title                                                 | Effort | Dependencies Met?     |
| ---- | ----------------------------------------------------- | ------ | --------------------- |
| T-09 | `SplitView` single-pane mode + header rules           | L      | Yes — Wave 3 complete |
| T-10 | `EditorView` single-pane gating                       | S      | Yes                   |
| T-11 | `app/editor/[id]/page.tsx` null-coalesce + footer "—" | M      | Yes                   |
| T-12 | Demo fixtures — bump to v0.3 + add `DEMO_BUNDLE_4`    | S      | Yes                   |

### Files to Modify (Wave 4)

```
M  packages/skrebe-web/src/components/SplitView.tsx
M  packages/skrebe-web/src/components/EditorView.tsx
M  packages/skrebe-web/src/app/editor/[id]/page.tsx
M  packages/skrebe-web/src/lib/seed/demo-fixtures.ts
```

### Prerequisites

- text-core schema ships optional `source?` / `target?` — done (Wave 1).
- `validateBundle` accepts target-only / source-only — done (Wave 2).
- skrebe-web storage + hooks tolerate optional sides — done (Wave 3).

---

## Git State

- **Branch:** `papia-local-mode-auth-bypass`
- **Last commit:** `b507ef8 docs(roadmap): update next actions with new generated date and commit reference`
- **Diff stat (Wave 3 scope):** `8 files changed, 60 insertions(+), 29 deletions(-)`
- **Cumulative diff stat (Waves 1+2+3):** `15 files changed (8 modified + 2 new + 5 prior modified), ~250 insertions, ~75 deletions`

---

## Resume Instructions

To continue from Wave 4 (deferred this session per original plan):

```bash
/core:develop @arkhe/specs/029-adr0012-target-optional/
```

The skill will auto-detect this context file and offer to continue from Wave 4.

For a fresh context window (recommended for Wave 4 since it touches 4 UI files including the largest one, SplitView):

1. Run `/clear` (or start a new conversation)
2. Paste and run: `/core:develop @arkhe/specs/029-adr0012-target-optional/`

---

## Session Metadata

- **Waves completed:** 3 of 5 (Wave 4 — UI; Wave 5 — manual smoke gate, both deferred this session)
- **Tasks completed:** 8 (T-01..T-08) of 13
- **Tasks deferred this session:** T-09..T-13 (Waves 4-5)
- **Elapsed waves this session:** 3 (Wave 3 only this turn; Waves 1+2 from prior turns)
- **Remaining waves this spec:** Wave 4 (T-09..T-12, ~3-4h), Wave 5 (T-13, ~1h)
