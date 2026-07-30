# ADR-0012 Phase 1 (P0.5) Component Reuse Matrix

**Spec:** 029-adr0012-target-optional
**Analysis Date:** 2026-04-30

---

## Summary

| Decision | Count | Components                                                                                                       |
| -------- | ----- | ---------------------------------------------------------------------------------------------------------------- |
| REUSE    | 4     | Existing null-coalesce patterns, Dexie schema, BundleMeta lang fields, snapshot string shape                     |
| ENHANCE  | 13    | text-core types/validate/constants, all skrebe-web bundle consumers (storage, hooks, components, page, fixtures) |
| CREATE   | 2     | `migrate.ts`, `migrate.test.ts`                                                                                  |

---

## REUSE — Use Existing As-Is

### Existing null-coalesce idiom in `Editor.tsx`

**Location:** `packages/skrebe-web/src/components/Editor.tsx:205`
**Current purpose:** Gates glossary-gap detection on `targetText === undefined`, exiting early.
**Why reuse:** Same pattern is the model for SplitView and page.tsx changes. We're propagating an established idiom, not inventing one.

### Existing optional-chaining in `Home.tsx`

**Location:** `packages/skrebe-web/src/components/Home.tsx:49,114,139`
**Current purpose:** Lists bundles with optional `sourcePreview` field; uses `bundle.sourcePreview?.X ?? fallback`.
**Why reuse:** No changes needed. Already tolerates a missing source preview, which generalizes naturally to a missing source.

### Existing guard in `useSegments.ts`

**Location:** `packages/skrebe-web/src/hooks/useSegments.ts:78`
**Current purpose:** `if (targetText === undefined) return;` — early-exit pattern when target text is unavailable.
**Why reuse:** The exact pattern needed when target becomes truly optional. The new work is just ensuring the read at line 49 produces `undefined` (not crashes) when `bundle.target` is missing.

### Dexie schema (`db.ts`)

**Location:** `packages/skrebe-web/src/lib/storage/db.ts:10,94+`
**Current purpose:** Stores `BundleRecord = DocumentBundle` directly, currently at Dexie schema v5.
**Why reuse:** No Dexie `version()` bump needed. The migration runs in the read path (`validateBundle → migrateBundle`) before records hit any consumer. Dexie itself doesn't need to know about v0.2 → v0.3 because the on-disk shape stays compatible.

### Snapshot string shape in `Version`

**Location:** `packages/text-core/src/bundle/types.ts:138-141`
**Current purpose:** `snapshot: { source: string; target: string }` — plain strings, always present.
**Why reuse:** Keep this shape. New snapshots from target-only bundles store `source: ''` (empty string), forward-compatible with existing snapshots. Avoids cascading optional changes into version history.

---

## ENHANCE — Extend Existing

### text-core type definitions

**Location:** `packages/text-core/src/bundle/types.ts`
**Current purpose:** Defines the v0.2 DocumentBundle interface with required `source` and `target` fields.
**Enhancement needed:** Make `source?`, `target?`, `meta.sourceLanguage?`, `meta.targetLanguage?` all optional. Update file-header comment to document v0.3.
**Why enhance:** Single source of truth for the schema. Creating a parallel v0.3 type would fragment the codebase.

**Proposed changes:**

- Add `?` to four field declarations
- Update header docblock from "v0.2" to "v0.3 — bilingual or single-language documents"

### text-core validation

**Location:** `packages/text-core/src/bundle/validate.ts:14-49`
**Current purpose:** Validates bundle is v0.2 with both source and target.
**Enhancement needed:** Call `migrateBundle()` first; require `(source || target)`; conditional text checks per side.
**Why enhance:** Migration must happen _before_ validation to keep validators simple. The migrate-then-validate pattern composes cleanly.

### text-core version constant

**Location:** `packages/text-core/src/bundle/constants.ts:6`
**Current purpose:** `BUNDLE_VERSION = '0.2'` — single source of truth for bundle stamping.
**Enhancement needed:** Bump to `'0.3'`.
**Why enhance:** Single edit, no need for a new file.

### text-core validate test fixtures

**Location:** `packages/text-core/src/bundle/validate.test.ts:4-23,47-92`
**Current purpose:** `validBundle()` factory always provides source+target; tests reject missing fields.
**Enhancement needed:** Add new factory variants (target-only, source-only, neither); add new test cases for v0.3 acceptance and v0.2-input migration.
**Why enhance:** Test file already follows a clear factory pattern; extending it is cheaper than creating a parallel test file.

### skrebe-web `createBundle()`

**Location:** `packages/skrebe-web/src/lib/storage/bundles.ts:22-23`
**Current purpose:** Always creates an empty bilingual bundle with empty `source.text` and `target.text`.
**Enhancement needed:** Accept optional `{ source?, target?, title? }` input. Default zero-arg call still creates bilingual empty for backward compat. When called with only target/source, omit the missing field entirely.
**Why enhance:** Existing call sites (e.g., new-bundle UI) shouldn't break. New call sites (e.g., DEMO_BUNDLE_4 seed, future "create greenfield" UI) can pass an explicit shape.

### skrebe-web `versions.ts` (3 functions)

**Location:** `packages/skrebe-web/src/lib/storage/versions.ts:16-17,60-63,120-121`
**Current purpose:** Creates, restores, and diffs version snapshots assuming both source and target are present strings.
**Enhancement needed:** Null-coalesce all bundle text reads. Conditional spread in restoreVersion.
**Why enhance:** Existing snapshot shape (Version type) stays unchanged; only the read/write paths need defensive coalescing.

### skrebe-web `exportMarkdown()`

**Location:** `packages/skrebe-web/src/lib/storage/export.ts:34`
**Current purpose:** Always writes `bundle.target.text` to a Blob.
**Enhancement needed:** Throw a clear error when target is missing/empty.
**Why enhance:** Failing fast with a caller-visible error is better than producing an empty file silently.

### skrebe-web hooks (3 hooks)

**Location:**

- `packages/skrebe-web/src/hooks/useSegments.ts:49,96`
- `packages/skrebe-web/src/hooks/useVersionHistory.ts:70-71,79-80`
- `packages/skrebe-web/src/hooks/useTMIngestion.ts:40-41`

**Current purpose:** Read `bundle.source.text` / `bundle.target.text` for segments, diffs, TM derivation.
**Enhancement needed:** Null-coalesce reads. `useSegments` already has the guard pattern; just lift the assignment. `useTMIngestion`'s alignment check (`sourceParas.length === targetParas.length`) already fails gracefully on empty arrays.
**Why enhance:** Tiny mechanical changes; the hook structure is correct.

### skrebe-web `SplitView`

**Location:** `packages/skrebe-web/src/components/SplitView.tsx:164-327`
**Current purpose:** Renders source pane left, target pane right (mobile + desktop branches).
**Enhancement needed:** Detect `hasSource` / `hasTarget` from the bundle; render single-pane (full-width) when only one side is present. Hide glossary-gap callout in single-pane mode.
**Why enhance:** Most of the layout structure (CodeMirror wrappers, toolbar, status indicators) is reusable; only the pane visibility logic changes.

### skrebe-web `EditorView`

**Location:** `packages/skrebe-web/src/components/EditorView.tsx:114,126,133,176`
**Current purpose:** Computes `hasSourceText`, `hasTargetText`; passes source to translate calls.
**Enhancement needed:** Null-coalesce text reads. Translate calls already gated by `hasSourceText`, but defensively coalesce.
**Why enhance:** Trivial null-safety fix.

### skrebe-web editor page

**Location:** `packages/skrebe-web/src/app/editor/[id]/page.tsx:211,212,252,253,1176,1265,1268`
**Current purpose:** Tracks last-saved refs, footer stats, IssuesPanel target text.
**Enhancement needed:** Null-coalesce 7 access sites; render "—" in footer stats when a side is missing.
**Why enhance:** Mechanical fix; the page already null-coalesces in some places (lines 268, 295-296), so we're propagating the established pattern.

### skrebe-web demo fixtures

**Location:** `packages/skrebe-web/src/lib/seed/demo-fixtures.ts`
**Current purpose:** Three demo bundles seeded for dev (`DEMO_BUNDLE_1` bilingual, `DEMO_BUNDLE_2` mismatched, `DEMO_BUNDLE_3` empty draft).
**Enhancement needed:** Bump `version` field to `'0.3'`. Add `DEMO_BUNDLE_4` for greenfield Kriolu (target-only).
**Why enhance:** Same pattern; one new fixture to exercise the single-pane render path.

---

## CREATE — Build New

### `migrate.ts`

**Why new:** No migration helper exists in the repo. This is the first schema migration in `text-core`. Creating a clean seam now means future migrations (v0.3 → v0.4, etc.) follow the same pattern instead of accumulating ad-hoc upgrades inside `validateBundle`.

**Similar components considered:**

- Inline migration in `validate.ts` — Rejected. Conflates two responsibilities (shape coercion vs. correctness checking) and makes future migrations awkward.
- Dexie `version()` upgrade hooks — Rejected. Dexie hooks fire only at DB version bump time; we want migration on every read so non-Dexie callers (future CLI, VS Code extension) get the same behavior.

**Proposed design:**

```ts
// packages/text-core/src/bundle/migrate.ts
export function migrateBundle(raw: unknown): unknown {
  if (!raw || typeof raw !== "object") return raw;
  const data = raw as Record<string, unknown>;
  if (data.version === "0.2") return migrateV02toV03(data);
  return data; // already v0.3 or unknown shape — let validate handle
}

function migrateV02toV03(
  data: Record<string, unknown>
): Record<string, unknown> {
  return { ...data, version: "0.3" };
}
```

### `migrate.test.ts`

**Why new:** Mirrors the new module. Vitest convention in this package is `<module>.test.ts` colocated with source.

**Proposed design:** Test cases for v0.2 → v0.3 (rewrites version, preserves all other fields), v0.3 passthrough, malformed input passthrough.

---

## Integration Points

| Existing component                    | Integration type           | Notes                                                           |
| ------------------------------------- | -------------------------- | --------------------------------------------------------------- |
| `validateBundle()`                    | Calls `migrateBundle()`    | Migration runs first; validation checks the v0.3 result         |
| `createBundle()`                      | Imports `BUNDLE_VERSION`   | Stamps new bundles with the bumped constant                     |
| `BundleRecord` (Dexie)                | Stores `DocumentBundle`    | No Dexie schema change; read-path validation handles drift      |
| `Version` type                        | Unchanged                  | Snapshot strings stay required (empty string when side missing) |
| `SplitView`, `EditorView`, `page.tsx` | Render `DocumentBundle`    | Read paths null-coalesce; layout adapts to single-pane mode     |
| `useSegments`                         | Reads `bundle.target.text` | Null-coalesce + existing `:78` guard handle absence             |
| `exportMarkdown`                      | Reads `bundle.target.text` | Throws clear error when target missing                          |
