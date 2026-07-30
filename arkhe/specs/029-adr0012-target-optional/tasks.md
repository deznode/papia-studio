# ADR-0012 Phase 1 (P0.5) — Tasks

**Spec:** 029-adr0012-target-optional
**Total Tasks:** 13
**Estimated Effort:** ~10h (range 8–12h per spec.md)

The work splits into 3 layers (text-core → storage/hooks → UI) that must merge in dependency order, plus a final manual smoke wave. Within each layer, file scopes don't overlap, so tasks parallelize.

---

## Wave 1 — text-core foundations (parallel)

### T-01: Bump `BUNDLE_VERSION` to `0.3`

**Type**: task
**Priority**: P0
**Effort**: S
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/text-core/src/bundle/constants.ts`

#### Description

Single-line change: bump the version constant from `'0.2'` to `'0.3'` so all newly created bundles stamp the new schema version.

#### Acceptance Criteria

- [ ] `constants.ts` line 6: `export const BUNDLE_VERSION = '0.3';`
- [ ] No other constants altered

#### Technical Notes

This is the only place the version literal lives in `text-core`. Validate.ts (T-04) and tests will reference the constant indirectly.

#### Verification

```bash
grep -n "BUNDLE_VERSION = '0.3'" packages/text-core/src/bundle/constants.ts
```

**Expected:** match found on line 6.

---

### T-02: Make `source`/`target`/`*Language` fields optional in `types.ts`

**Type**: refactor
**Priority**: P0
**Effort**: S
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/text-core/src/bundle/types.ts`

#### Description

Drop the requirement that `DocumentBundle` carry both `source` and `target`. Make `source`, `target`, `meta.sourceLanguage`, `meta.targetLanguage` optional. Update the file-header comment to document v0.3.

#### Acceptance Criteria

- [ ] `DocumentBundle.source?: DocumentContent`
- [ ] `DocumentBundle.target?: DocumentContent`
- [ ] `BundleMeta.sourceLanguage?: string`
- [ ] `BundleMeta.targetLanguage?: string`
- [ ] File-header docblock updated: "DocumentBundle v0.3 — bilingual or single-language documents"
- [ ] `Version.snapshot.{source,target}` stay required strings (do NOT make optional — empty string represents absent side)

#### Technical Notes

`Version` snapshot shape stays unchanged per plan.md "REUSE — Snapshot string shape." This is a forward-compatible decision.

#### Verification

```bash
grep -nE "(source|target)\??: DocumentContent" packages/text-core/src/bundle/types.ts
```

**Expected:** both `source?:` and `target?:` (with `?`) present.

---

### T-03: Create `migrate.ts` + `migrate.test.ts`

**Type**: feature
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/text-core/src/bundle/migrate.ts` (NEW), `packages/text-core/src/bundle/migrate.test.ts` (NEW)

#### Description

Add the read-time migration helper. v0.2 → v0.3 is a version-string rewrite (v0.2 always had source+target; that shape is already a valid v0.3 bundle). The seam is the value here — future bumps slot into the same pattern.

#### Acceptance Criteria

- [ ] `migrateBundle(raw: unknown): unknown` exported
- [ ] v0.2 input returns object with `version: '0.3'`, all other fields preserved
- [ ] v0.3 input returns object unchanged
- [ ] Non-object input (null, undefined, string, number) returns input as-is (validate will reject)
- [ ] Object missing `version` field returns input as-is (validate will reject)
- [ ] `migrate.test.ts` covers all four cases above

#### Technical Notes

Implementation per plan.md:

```ts
export function migrateBundle(raw: unknown): unknown {
  if (!raw || typeof raw !== "object") return raw;
  const data = raw as Record<string, unknown>;
  if (data.version === "0.2") return migrateV02toV03(data);
  return data;
}
function migrateV02toV03(
  data: Record<string, unknown>
): Record<string, unknown> {
  return { ...data, version: "0.3" };
}
```

Export `migrateBundle` from `packages/text-core/src/index.ts` (or wherever the bundle barrel lives) so external callers (future CLI, VS Code extension) can use it.

#### Verification

```bash
pnpm -C packages/text-core test migrate
```

**Expected:** all migrate tests pass.

---

## Wave 2 — text-core integration

### T-04: Update `validate.ts` + extend `validate.test.ts`

**Type**: refactor
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-01, T-02, T-03]
**Wave**: 2
**Files**: `packages/text-core/src/bundle/validate.ts`, `packages/text-core/src/bundle/validate.test.ts`

#### Description

Make `validateBundle` migrate-then-validate. Replace the "both source and target required" rule with "at least one of source/target required". Validate `source.text` / `target.text` only when the side is present. Validate `meta.sourceLanguage` / `meta.targetLanguage` as strings only when present.

#### Acceptance Criteria

- [ ] `validateBundle` calls `migrateBundle(data)` before any field checks
- [ ] Version check: `data.version === '0.3'` after migration
- [ ] Replace `if (!raw.meta || !raw.source || !raw.target)` with: require `meta`, require `(raw.source || raw.target)`
- [ ] `meta.sourceLanguage` / `meta.targetLanguage`: validated as `string` only when present
- [ ] `source.text` / `target.text`: validated as `string` only when respective side is present
- [ ] Test: bundle with only target → accepted, returns v0.3
- [ ] Test: bundle with only source → accepted, returns v0.3
- [ ] Test: bundle with neither → rejected
- [ ] Test: v0.2 input → migrates and validates as v0.3
- [ ] Test: bundle without `meta.sourceLanguage` and without `meta.targetLanguage` → accepted (greenfield)
- [ ] Existing rejection tests still pass (missing meta, malformed shape, etc.)

#### Technical Notes

The existing `validBundle()` test factory likely needs partner factories: `targetOnlyBundle()`, `sourceOnlyBundle()`. Keep the existing factory API stable.

#### Verification

```bash
pnpm test:core
```

**Expected:** all text-core tests green.

---

## Wave 3 — skrebe-web storage + hooks (parallel)

### T-05: Update `storage/bundles.ts` for optional sides

**Type**: refactor
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-04]
**Wave**: 3
**Files**: `packages/skrebe-web/src/lib/storage/bundles.ts`

#### Description

`createBundle` accepts optional `{ source?, target?, title? }`. Zero-arg call still creates a bilingual empty bundle (back-compat). When called with only target/source, omit the missing field entirely from the persisted record. `listBundlesWithPreview` tolerates `bundle.source` being `undefined`.

#### Acceptance Criteria

- [ ] `createBundle()` signature: `(input?: { source?: string; target?: string; title?: string }) => DocumentBundle`
- [ ] Zero-arg call returns bilingual empty bundle (v0.3 stamped)
- [ ] `createBundle({ target: '...' })` returns bundle with NO `source` field (not `source: { text: '' }`)
- [ ] `createBundle({ source: '...' })` returns bundle with NO `target` field
- [ ] `listBundlesWithPreview` reads `b.source?.text` (optional chaining)
- [ ] Bundle stamped with imported `BUNDLE_VERSION` constant (no hardcoded `'0.3'` string)

#### Technical Notes

The "omit field entirely" rule matters because validation distinguishes `undefined` (absent) from `{ text: '' }` (empty present side). DEMO_BUNDLE_4 (T-12) relies on this distinction.

#### Verification

```bash
pnpm -C packages/skrebe-web test bundles
```

**Expected:** all bundles tests pass (or no regression if no test file exists yet).

---

### T-06: Update `storage/versions.ts` null-safety

**Type**: refactor
**Priority**: P1
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-04]
**Wave**: 3
**Files**: `packages/skrebe-web/src/lib/storage/versions.ts`

#### Description

`createVersion`, `restoreVersion`, `hasContentChanged` null-coalesce all bundle text reads. Snapshot shape (`{ source: string, target: string }`) stays as-is — empty string represents an absent side. `restoreVersion` uses conditional spread so a target-only bundle whose snapshot has non-empty source becomes bilingual on restore.

#### Acceptance Criteria

- [ ] `createVersion`: `source: bundle.source?.text ?? ''`, `target: bundle.target?.text ?? ''`
- [ ] `restoreVersion`: conditional spread per plan.md (target-only restoring with source content → becomes bilingual)
- [ ] `hasContentChanged`: null-coalesce both sides
- [ ] No `bundle.source.text` or `bundle.target.text` reads remain (only `?.text ?? ''` form)

#### Technical Notes

Plan.md explicitly notes the restore behavior is acceptable: "When restoring on a target-only bundle and the snapshot has a non-empty `source` value, the bundle becomes bilingual. (Acceptable — restoring brings back what was saved.)"

#### Verification

```bash
grep -nE "bundle\.(source|target)\.text" packages/skrebe-web/src/lib/storage/versions.ts
```

**Expected:** no matches (all reads use `?.text` null-coalesce).

---

### T-07: Update `storage/export.ts` to fail-fast on missing target

**Type**: feature
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-04]
**Wave**: 3
**Files**: `packages/skrebe-web/src/lib/storage/export.ts`

#### Description

`exportMarkdown` throws a clear, caller-visible error when target is missing or empty. Caller (page.tsx toast) surfaces the message.

#### Acceptance Criteria

- [ ] If `!bundle.target?.text`, throw `Error('Cannot export markdown: bundle has no target')`
- [ ] Error message is exact (covered by FR-004 acceptance criteria)
- [ ] Bilingual / target-present cases unchanged

#### Technical Notes

Caller-side toast handling can be added separately; this task is the throw site only.

#### Verification

```bash
grep -n "Cannot export markdown: bundle has no target" packages/skrebe-web/src/lib/storage/export.ts
```

**Expected:** exact error string present.

---

### T-08: Null-safety in `useSegments`, `useVersionHistory`, `useTMIngestion`

**Type**: refactor
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-04]
**Wave**: 3
**Files**: `packages/skrebe-web/src/hooks/useSegments.ts`, `packages/skrebe-web/src/hooks/useVersionHistory.ts`, `packages/skrebe-web/src/hooks/useTMIngestion.ts`

#### Description

Three hooks read `bundle.source.text` / `bundle.target.text`. All reads become `?.text ?? ''`. The existing `useSegments:78` undefined guard stays intact.

#### Acceptance Criteria

- [ ] `useSegments:49` and `:96`: null-coalesce `bundle.target?.text ?? ''`
- [ ] `useSegments:78`: existing `if (targetText === undefined) return;` retained (still hits when target absent)
- [ ] `useVersionHistory:70-71` and `:79-80`: null-coalesce both source and target diff inputs
- [ ] `useTMIngestion:40-41`: null-coalesce `bundle.source?.text ?? ''` and `bundle.target?.text ?? ''`
- [ ] No `bundle.source.text` or `bundle.target.text` reads remain in any of the three hooks

#### Technical Notes

`useTMIngestion`'s alignment check `sourceParas.length === targetParas.length` already gracefully handles empty arrays — no extra guard needed.

#### Verification

```bash
grep -nE "bundle\.(source|target)\.text" packages/skrebe-web/src/hooks/useSegments.ts packages/skrebe-web/src/hooks/useVersionHistory.ts packages/skrebe-web/src/hooks/useTMIngestion.ts
```

**Expected:** no matches.

---

## Wave 4 — skrebe-web UI + fixtures (parallel)

### T-09: `SplitView` single-pane mode + header rules

**Type**: feature
**Priority**: P0
**Effort**: L
**Status**: COMPLETED
**Dependencies**: [T-05, T-06, T-07, T-08]
**Wave**: 4
**Files**: `packages/skrebe-web/src/components/SplitView.tsx`

#### Description

Render a centered single-pane layout when only one side is present. Mobile drops the TabBar. Desktop wraps the lone editor in `mx-auto max-w-4xl w-full` and conditionally omits the opposing pane and resize divider from the JSX. Header strip rules differ for target-only vs source-only vs bilingual. Bilingual flow stays pixel-identical.

#### Acceptance Criteria

- [ ] `const hasSource = bundle.source !== undefined; const hasTarget = bundle.target !== undefined; const isSinglePane = !hasSource || !hasTarget;` computed at render
- [x] Desktop single-pane: lone editor wrapped in `flex w-full flex-col` container (full-width sidebar-to-sidebar; revised in Wave 5 user review)
- [ ] Desktop single-pane: opposing pane and resize divider conditionally omitted from JSX (NOT `display:none`)
- [ ] Mobile single-pane: NO `<TabBar />` rendered
- [ ] Mobile bilingual: TabBar unchanged
- [ ] Header (target-only): `KRIOLU` label (drop "TRANSLATION") + variant chip
- [ ] Header (source-only): `SOURCE` label + `EN` chip, NO `READ_ONLY_REF` indicator
- [ ] Header (bilingual): unchanged (`SOURCE CONTENT` + `EN/PT`, `KRIOLU TRANSLATION` + variant)
- [ ] Glossary-gap callout (lines 169, 253): renders only when `hasSource && hasTarget`
- [ ] All `bundle.source.text` / `bundle.target.text` reads → `?.text ?? ''`
- [ ] Bilingual smoke (DEMO_BUNDLE_1) renders pixel-identical to current
- [ ] Source-only mode: source pane is editable (no `readOnly={!onSourceChange}` pseudo-readonly behavior; SplitView already gates on `!onSourceChange` — confirm this still gives editability when the parent passes `onSourceChange`)

#### Technical Notes

Plan.md visual table is the authoritative reference. Empty-state placeholder text (`"Start writing in Kriolu…"` / `"Start writing in English…"`) likely needs to thread through `Editor` component — verify whether `Editor` accepts a `placeholder` prop; if not, add one. Defer to follow-up if `Editor` requires significant refactor (note in completion).

#### Verification

```bash
pnpm test:web && pnpm lint
```

**Expected:** green.

---

### T-10: `EditorView` single-pane gating

**Type**: refactor
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-05, T-06, T-07, T-08]
**Wave**: 4
**Files**: `packages/skrebe-web/src/components/EditorView.tsx`

#### Description

Null-coalesce text reads at lines 114, 176. When `bundle.source === undefined`, pass `targetHeaderActions={undefined}` and `targetEmptyAction={undefined}` to `<SplitView>` so the AI Translate button and CTA disappear without SplitView needing mode awareness.

#### Acceptance Criteria

- [ ] Line 114: `const hasSourceText = (bundle.source?.text ?? '').trim().length > 0;`
- [ ] Line 176: `const hasTargetText = (bundle.target?.text ?? '').trim().length > 0;`
- [ ] When `bundle.source === undefined`: `<SplitView ... targetHeaderActions={undefined} targetEmptyAction={undefined} />`
- [ ] When `bundle.source !== undefined`: existing `translateButton` / `translateCTA` props passed
- [ ] Translate handler (lines 126, 133) defensively null-coalesces input strings (it's gated by `hasSourceText`, but harden anyway)

#### Technical Notes

This task keeps SplitView's prop contract pure — SplitView renders whatever `targetHeaderActions` it receives. Mode-awareness lives in EditorView only.

#### Verification

```bash
grep -nE "bundle\.(source|target)\.text" packages/skrebe-web/src/components/EditorView.tsx
```

**Expected:** no matches.

---

### T-11: `app/editor/[id]/page.tsx` null-coalesce + footer "—"

**Type**: refactor
**Priority**: P1
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-05, T-06, T-07, T-08]
**Wave**: 4
**Files**: `packages/skrebe-web/src/app/editor/[id]/page.tsx`

#### Description

Null-coalesce 7 access sites (last-saved refs ×2 occurrences each, IssuesPanel target text, footer source/target stats). Footer renders `—` for missing sides.

#### Acceptance Criteria

- [ ] Lines 211, 252: `lastSavedSourceRef.current = data.source?.text ?? '';`
- [ ] Lines 212, 253: `lastSavedTargetRef.current = data.target?.text ?? '';`
- [ ] Line 1176: `targetText={bundle.target?.text ?? ''}` (IssuesPanel)
- [ ] Line 1265: when `bundle.source === undefined`, render `—` instead of "X chars"
- [ ] Line 1268: when `bundle.target === undefined`, render `—` instead of "Y words"
- [ ] No `bundle.source.text` or `bundle.target.text` direct reads in page.tsx
- [ ] No runtime errors from `undefined.split()`, `undefined.length`, `undefined.trim()` in dev console

#### Technical Notes

Footer format: `SOURCE: — · TARGET: 247 chars · 38 words` (or symmetric). Match existing footer separator/styling exactly.

#### Verification

```bash
grep -nE "bundle\.(source|target)\.text" packages/skrebe-web/src/app/editor/\[id\]/page.tsx
```

**Expected:** no matches.

---

### T-12: Demo fixtures — bump to v0.3 + add `DEMO_BUNDLE_4`

**Type**: feature
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-05]
**Wave**: 4
**Files**: `packages/skrebe-web/src/lib/seed/demo-fixtures.ts`

#### Description

Bump `DEMO_BUNDLE_1`, `_2`, `_3` to `version: '0.3'`. Add `DEMO_BUNDLE_4`: greenfield Kriolu document, target-only (no `source` field at all), Sotavento variant, multi-paragraph Kriolu text. This fixture exercises the single-pane render path.

#### Acceptance Criteria

- [ ] DEMO_BUNDLE_1, \_2, \_3 carry `version: '0.3'`
- [ ] DEMO_BUNDLE_4 defined with `version: '0.3'`, NO `source` field (omitted, not `{ text: '' }`)
- [ ] DEMO_BUNDLE_4 has multi-paragraph Kriolu target (~3-5 paragraphs, Sotavento variant)
- [ ] DEMO_BUNDLE_4 has sensible `meta.targetLanguage = 'kea'` (or equivalent), no `meta.sourceLanguage`
- [ ] DEMO_BUNDLE_4 has a meaningful title (e.g., "Kel manhâ na Brava" or similar)
- [ ] Loading DEMO_BUNDLE_4 in dev: no console errors

#### Technical Notes

Use real Kriolu (ALUPEC) text — exercises linter + glossary highlighting paths and gives manual smoke (T-13) something realistic to test against.

#### Verification

```bash
grep -n "DEMO_BUNDLE_4" packages/skrebe-web/src/lib/seed/demo-fixtures.ts
```

**Expected:** export present.

---

## Wave 5 — manual smoke + acceptance gate

### T-13: Manual smoke + acceptance checklist

**Type**: test
**Priority**: P0
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-09, T-10, T-11, T-12]
**Wave**: 5
**Files**: (none — verification only)

#### Description

Run the manual smoke matrix from spec.md against `pnpm dev:web` (port 3001). Tick the acceptance gate.

#### Acceptance Criteria

- [x] Existing v0.2 demo bundle loads → silently upgrades to v0.3 → edits work _(load+edit verified; disk version field stays "0.2" because loadBundle doesn't call validateBundle — flagged in wave-5-context.md)_
- [x] DEMO_BUNDLE_4 renders single-pane, centered max-w-4xl, with `KRIOLU` + variant chip header
- [x] DEMO_BUNDLE_4: no AI Translate button, no glossary-gap callout
- [x] DEMO_BUNDLE_4 footer shows `SOURCE: —`
- [x] DEMO_BUNDLE_4 mobile (responsive width <640px) drops the TabBar
- [x] DEMO_BUNDLE_4: ALUPEC linter runs, save version + restore version both work
- [x] Bilingual flow (DEMO_BUNDLE_1) pixel-identical to baseline
- [x] `exportMarkdown` on target-only bundle → downloads clean `.md` with target text
- [x] `exportMarkdown` on source-only bundle → caller surfaces "Cannot export markdown: bundle has no target" error (e.g., toast) _(required adding handleExport try/catch + toast in page.tsx in Wave 5)_
- [x] `pnpm test:core` green
- [x] `pnpm test:web` green
- [x] `pnpm lint` green
- [x] `pnpm build:core && pnpm build:web` clean

#### Technical Notes

Use `playwright:playwright-cli` skill for visual verification of the centered single-pane layout if mocking the breakpoint by hand is tedious.

#### Verification

```bash
pnpm test:core && pnpm test:web && pnpm lint && pnpm build:core && pnpm build:web
```

**Expected:** all four commands exit 0.

---

## Dependency Diagram

```mermaid
graph LR
    subgraph W1[Wave 1 - text-core foundations]
        T01[T-01: BUNDLE_VERSION 0.3]
        T02[T-02: optional source/target types]
        T03[T-03: migrate.ts + tests]
    end

    subgraph W2[Wave 2 - text-core integration]
        T04[T-04: validate.ts + tests]
    end

    subgraph W3[Wave 3 - storage + hooks]
        T05[T-05: bundles.ts]
        T06[T-06: versions.ts]
        T07[T-07: export.ts]
        T08[T-08: 3 hooks null-safety]
    end

    subgraph W4[Wave 4 - UI + fixtures]
        T09[T-09: SplitView single-pane]
        T10[T-10: EditorView gating]
        T11[T-11: page.tsx null-coalesce]
        T12[T-12: demo-fixtures + DEMO_BUNDLE_4]
    end

    subgraph W5[Wave 5 - smoke gate]
        T13[T-13: manual smoke + acceptance]
    end

    T01 --> T04
    T02 --> T04
    T03 --> T04

    T04 --> T05
    T04 --> T06
    T04 --> T07
    T04 --> T08

    T05 --> T09
    T05 --> T10
    T05 --> T11
    T05 --> T12
    T06 --> T09
    T07 --> T09
    T08 --> T09

    T09 --> T13
    T10 --> T13
    T11 --> T13
    T12 --> T13
```

**Legend:**

- Tasks in same subgraph can run in parallel.
- Arrows show blocking dependencies.
- Critical path: T-03 → T-04 → T-09 → T-13 (~6h).

---

## Summary

| Wave      | Tasks                  | Effort     | Dependencies |
| --------- | ---------------------- | ---------- | ------------ |
| 1         | T-01, T-02, T-03       | S, S, M    | none         |
| 2         | T-04                   | M          | Wave 1       |
| 3         | T-05, T-06, T-07, T-08 | S, M, S, S | T-04         |
| 4         | T-09, T-10, T-11, T-12 | L, S, M, S | Wave 3       |
| 5         | T-13                   | S          | Wave 4       |
| **Total** | 13                     | **~10h**   |              |

**Notes:**

- Tests for `migrate.ts` and `validate.ts` are embedded in T-03 / T-04 (matches existing colocated `.test.ts` convention in `text-core`).
- No separate test wave — `pnpm test:core` and `pnpm test:web` gates in T-13 catch regressions across the whole change.
- Single-pane visual decisions are pinned in `plan.md` "Visual decisions (reference)" table — implementers should treat that as the source of truth for T-09 / T-10 / T-11.
