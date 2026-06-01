# Glossary↔Dictionary Integration Tasks

**Spec:** 049-glossary-dict-integration
**Total Tasks:** 33
**Estimated Effort:** ~52–72h (≈9 dev-days)

> Tasks reference `plan.md` for architecture and `spec.md` (FR-001..FR-008) for acceptance. All risks (R1–R8) below are itemized in `plan.md` § Risks.

---

## Wave 1 — Foundations (parallel, no dependencies)

### T-01: `cross-ref.ts` selectors + unit tests

**Type**: feature
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/skrebe-web/src/lib/dictionary/cross-ref.ts`, `packages/skrebe-web/src/lib/dictionary/__tests__/cross-ref.test.ts`

#### Description

Implement the three pure selectors that drive bidirectional cross-references: `buildCrossRefIndex(glossaryEntries, allCollectionEntries) → CrossRefIndex`, `glossaryForEntry(idx, englishGloss) → GlossaryEntry | null`, `dictHitsForTargets(idx, targets) → CollectionHit[]`. Match English source ↔ dictionary `english` **case-insensitive** with whitespace tolerance; match Kriolu `targets` ↔ dictionary `headword` **ALUPEC-exact**. Ignore entries with empty `english`.

#### Acceptance Criteria

- [ ] All three functions are pure (no closure over external state, no side effects).
- [ ] `CrossRefIndex` is a plain object (memoizable, structuralEqual-friendly).
- [ ] Build is O(n+m); per-row lookup is O(1).
- [ ] Match function returns ALL collection hits for multi-collection matches.
- [ ] Tests cover: exact match, case-mismatch on English, no match, whitespace tolerance on source, multi-collection match, empty-english skip, ALUPEC-exact Kriolu match.

#### Technical Notes

Use the handoff's `glossaryFor` / `dictHitsFor` in `papia/entries.js` as the behavioral reference (not the implementation). Reuse `Dialect`/`PartOfSpeech`/`CorrectionFlag` types from `text-core`. NEVER persist any index value — derived at render time only (ADR-0021 foundational constraint).

#### Verification

```bash
pnpm -C packages/skrebe-web test src/lib/dictionary/__tests__/cross-ref.test.ts
```

**Expected:** all tests pass.

---

### T-02: `XRefBadge` primitive

**Type**: feature
**Priority**: P0
**Effort**: S
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/skrebe-web/src/components/ui/XRefBadge.tsx`, `packages/skrebe-web/src/components/ui/__tests__/XRefBadge.test.tsx`

#### Description

Build the shared 16×16 G/D badge primitive per the handoff spec. Single bold letter (10px / 800), `radius-sm`. G variant: `bg-primary-muted` + `text-primary`. D variant: `bg = oklch(from var(--accent) l c h / 0.16)` + `text = oklch(from var(--accent) calc(l - 0.12) c h)`. Always carries a `title=` tooltip (`cursor: help`).

#### Acceptance Criteria

- [ ] `<XRefBadge variant="g" | "d" title="..." />` interface.
- [ ] Renders with correct background/text classes per variant.
- [ ] Tooltip via native `title=` attribute; cursor is `help`.
- [ ] A11y: badge has appropriate `aria-label`.
- [ ] Snapshot test for both variants.

#### Technical Notes

Use existing oklch token system from `globals.css`. Don't invent values. Reuse the `forwardRef` + `className` merge pattern from existing `ui/` primitives.

#### Verification

```bash
pnpm -C packages/skrebe-web test src/components/ui/__tests__/XRefBadge.test.tsx
```

**Expected:** all tests pass.

---

### T-03: `PolicyChip` primitive

**Type**: feature
**Priority**: P0
**Effort**: S
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/skrebe-web/src/components/ui/PolicyChip.tsx`, `packages/skrebe-web/src/components/ui/__tests__/PolicyChip.test.tsx`

#### Description

Pill chip mapping policy → semantic token: `must → --success`, `should → --warning`, `avoid → --destructive`. Background `oklch(from <token> l c h / 0.12)`, 5px dot of `<token>`, uppercase 0.05em tracking. Two sizes: `sm` (10.5px) and `lg` (12px).

#### Acceptance Criteria

- [ ] `<PolicyChip policy="must" | "should" | "avoid" size="sm" | "lg" />` interface.
- [ ] Renders correct dot color + background tint per policy.
- [ ] `size="sm"` and `size="lg"` produce distinct rendered output.
- [ ] Snapshot test for all 6 combinations.

#### Technical Notes

Functional use of `--destructive` for "avoid" is correct (distinct from CV-flag red). Use `oklch(from var(--token) l c h / 0.12)` derive-syntax — do not hardcode hex.

#### Verification

```bash
pnpm -C packages/skrebe-web test src/components/ui/__tests__/PolicyChip.test.tsx
```

**Expected:** all tests pass.

---

### T-04: `MiniToggle` primitive

**Type**: feature
**Priority**: P0
**Effort**: S
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/skrebe-web/src/components/ui/MiniToggle.tsx`, `packages/skrebe-web/src/components/ui/__tests__/MiniToggle.test.tsx`

#### Description

26×15 pill switch, 11px knob, 150ms ease on knob slide. On = `bg-primary`; off = `bg-background-tertiary` + 1px border. Native `<button>` for a11y.

#### Acceptance Criteria

- [ ] `<MiniToggle checked onChange title="..." />` interface.
- [ ] Click toggles state and fires `onChange(boolean)`.
- [ ] Keyboard: Space + Enter activate.
- [ ] `role="switch"` + `aria-checked` for screen readers.
- [ ] Tests: click, keyboard, controlled vs uncontrolled.

#### Technical Notes

Render as `<button role="switch">`, not `<input type="checkbox">` — gives full control over visuals + keyboard.

#### Verification

```bash
pnpm -C packages/skrebe-web test src/components/ui/__tests__/MiniToggle.test.tsx
```

**Expected:** all tests pass.

---

### T-05: `formatDictionaryContext` + char limit + export `truncate`

**Type**: feature
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/llm-core/src/prompts/glossary-formatter.ts`, `packages/llm-core/src/prompts/__tests__/glossary-formatter.test.ts`

#### Description

Add `const DICTIONARY_CONTEXT_CHAR_LIMIT = 1000` and `formatDictionaryContext(entries, opts?) → string` alongside existing two formatters. Export the existing `truncate(text, limit)` helper (currently unexported, line 68). Format: groups entries by `collection` name as sub-header; entries sorted alphabetically within each collection; each row `headword (pos): english — example` with `example` truncated to 60 chars; total block truncated to 1000 chars with `[+N more]` marker.

#### Acceptance Criteria

- [ ] Constant `DICTIONARY_CONTEXT_CHAR_LIMIT = 1000` is exported.
- [ ] `truncate` is exported (was unexported).
- [ ] Empty array → returns empty string.
- [ ] Block format matches spec FR-006 exactly (verified via test fixture).
- [ ] Oversized input produces `[+N more]` marker; truncation is per-entry boundary, never mid-row.
- [ ] Within each collection, rows are alphabetical by headword.

#### Technical Notes

Add as `const DICTIONARY_CONTEXT_CHAR_LIMIT = 1000;` on line 5, alongside the existing `GLOSSARY_CHAR_LIMIT` and `USER_WORDS_CHAR_LIMIT`. The new function follows the same shape as `formatGlossary` / `formatUserWords`. Caller pre-sorts collections by `createdAt` ASC — formatter drops from end (Risk 5).

#### Verification

```bash
pnpm -C packages/llm-core test src/prompts/__tests__/glossary-formatter.test.ts
```

**Expected:** all tests pass.

---

### T-06: `DictionaryContext` wire type + `EntryOrigin` 'collection' variant

**Type**: feature
**Priority**: P0
**Effort**: S
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/llm-core/src/prompts/types.ts`, `packages/skrebe-web/src/hooks/useEffectiveGlossary.ts`

#### Description

Add `DictionaryContext { collection: string; entries: Array<{ headword: string; pos: Pos; english: string; example?: string }> }` wire type in `llm-core`. Additively extend `EntryOrigin` discriminated union with `kind: 'collection'; collectionId; collectionName; entryUid` variant. **The collection variant is consumed ONLY by `cross-ref.ts` selectors — it is NOT injected into `mergeGlossaries`** (Risk 8).

#### Acceptance Criteria

- [ ] `DictionaryContext` type defined and exported from `llm-core/prompts/types.ts`.
- [ ] `EntryOrigin` union additively gains the `'collection'` variant.
- [ ] `mergeGlossaries` signature + behavior unchanged.
- [ ] Existing `useEffectiveGlossary` consumers compile without changes.
- [ ] Typecheck clean.

#### Verification

```bash
pnpm typecheck
```

**Expected:** exit 0.

---

## Wave 2 — Dictionary-side cross-ref (FR-001 + FR-002)

### T-07: `useCrossRefIndex` hook + Dexie reactivity test

**Type**: feature
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-01, T-06]
**Wave**: 2
**Files**: `packages/skrebe-web/src/hooks/useCrossRefIndex.ts`, `packages/skrebe-web/src/hooks/__tests__/useCrossRefIndex.test.ts`

#### Description

Hook wrapping `useLiveQuery` on `db.globalGlossary` + `db.collectionEntries.toArray()`. Returns the memoized `CrossRefIndex` from `buildCrossRefIndex`. Memo on `[glossarySnapshot, collectionEntriesSnapshot]` so per-row consumers re-render only when the underlying data changes (Risk 1).

#### Acceptance Criteria

- [ ] `useCrossRefIndex(): CrossRefIndex | null` (null during first load).
- [ ] Returns the same object reference when neither snapshot changes (memoized).
- [ ] Updates within 100ms of a `db.globalGlossary` write (verified by Dexie reactivity test).
- [ ] Updates within 100ms of a `db.collectionEntries` write.
- [ ] No render cascade on unrelated `userPreferences` writes.

#### Technical Notes

Follow `useEffectiveGlossary` pattern for live-query composition. Use `useMemo` with snapshot references as deps. Test uses `fake-indexeddb` (existing pattern in spec-047 tests).

#### Verification

```bash
pnpm -C packages/skrebe-web test src/hooks/__tests__/useCrossRefIndex.test.ts
```

**Expected:** all tests pass.

---

### T-08: `EntryDetail` glossary inlay (matched + empty states)

**Type**: feature
**Priority**: P0
**Effort**: L
**Status**: COMPLETED
**Dependencies**: [T-02, T-03, T-07]
**Wave**: 2
**Files**: `packages/skrebe-web/src/components/Dictionary/EntryDetail.tsx`

#### Description

Render the FR-002 inlay block ABOVE the entry's own fields. Two states:

- **Matched:** `bg-background-secondary` + 1px border + `radius-md`; header (G badge + `GLOSSARY POLICY` eyebrow + right-aligned "Open in glossary" external-link icon → `href="/glossary?selectedId={glossaryMatch.id}"` — link 404s until W6; add explicit `TODO(W6)` comment); body (`PolicyChip lg` → arrow → mono bordered ALUPEC target tokens); footnote "Linked from the global glossary on '<source>'. Editing the policy happens in the glossary, not here."
- **Empty:** dashed-border prompt + book icon + "No glossary policy yet" + primary "Create glossary policy" button. Button is disabled (tooltip "Add an English gloss first") when `effectiveEnglish` is empty. Button stays disabled until W4 wires the modal — leave `onCreateGlossaryPolicy?` prop hook now.

**Match against `effectiveEnglish` (post-correction), NOT raw `entry.definitions[0].gloss`** (Risk 2). The `effectiveEnglish` value is already computed at `EntryDetail.tsx:170-172` — reuse it.

#### Acceptance Criteria

- [ ] Inlay renders ABOVE existing fields.
- [ ] Matched state uses `PolicyChip lg` + mono targets.
- [ ] Click on "Open in glossary" navigates to `/glossary?selectedId=...` (link still 404s; verified via Playwright in W7).
- [ ] Empty state renders dashed-border prompt with disabled button.
- [ ] No inlay when `effectiveEnglish` is empty.
- [ ] Lookup uses `effectiveEnglish`, NOT raw `entry.english` (snapshot test verifies correction-overridden gloss matches correctly).
- [ ] Existing `EntryDetail` tests continue to pass (additive change).

#### Technical Notes

Compose `XRefBadge` + `PolicyChip` from W1. `glossaryMatch` is computed in the workbench from `useCrossRefIndex()` + `effectiveEnglish` and passed as a prop. `onCreateGlossaryPolicy` callback is fed by W4 (now a no-op).

#### Verification

```bash
pnpm -C packages/skrebe-web test src/components/Dictionary/__tests__/EntryDetail.test.tsx
```

**Expected:** all existing + new inlay tests pass.

---

### T-09: `DictionaryListRow` G badge + list-header legend

**Type**: feature
**Priority**: P0
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-02, T-07]
**Wave**: 2
**Files**: `packages/skrebe-web/src/components/Dictionary/DictionaryListRow.tsx`, `packages/skrebe-web/src/components/Dictionary/DictionaryList.tsx`

#### Description

`DictionaryListRow` renders G badge inline (AFTER POS, BEFORE flag dot, lines 92–103) when `glossaryMatch` prop is non-null. Tooltip shows `Glossary: <policy> → <targets>`. List header gains a tiny legend: G badge + "glossary link".

#### Acceptance Criteria

- [ ] G badge appears at the correct slot when `glossaryMatch` is truthy.
- [ ] No badge when `glossaryMatch` is null.
- [ ] Tooltip text matches handoff spec.
- [ ] List header legend renders once at the top of the list.
- [ ] Badge re-renders reactively as `useCrossRefIndex` updates.

#### Technical Notes

Compose `XRefBadge variant="g"`. `glossaryMatch` is per-row, computed from the row's `effectiveEnglish` against the index (Risk 2 applies here too).

#### Verification

```bash
pnpm -C packages/skrebe-web test src/components/Dictionary/__tests__/DictionaryListRow.test.tsx
```

**Expected:** all tests pass.

---

## Wave 3 — Translation context (FR-005 + FR-006)

### T-10: `translationContextService` (get/add/remove/prune)

**Type**: feature
**Priority**: P0
**Effort**: S
**Status**: COMPLETED
**Dependencies**: none (independent of W1/W2)
**Wave**: 3
**Files**: `packages/skrebe-web/src/lib/storage/translation-context.ts`, `packages/skrebe-web/src/lib/storage/__tests__/translation-context.test.ts`

#### Description

Service extending the existing `settingsService` pattern, keyed at `db.userPreferences["translationContextCollections"]: string[]`. Methods: `getEnabledIds()`, `add(id)`, `remove(id)`, `prune(currentIds: string[])` (drops orphan IDs that no longer match a collection).

#### Acceptance Criteria

- [ ] All four methods implemented and unit-tested.
- [ ] Default value: empty array when key absent.
- [ ] `prune()` is idempotent (running twice is a no-op).
- [ ] Concurrent `add`+`remove` calls don't race (use Dexie transaction or atomic put).

#### Technical Notes

Follow `settingsService.ts` delegation to `userPreferencesService.get<T>` / `set<T>`. No Dexie schema migration — `userPreferences` table is already v10.

#### Verification

```bash
pnpm -C packages/skrebe-web test src/lib/storage/__tests__/translation-context.test.ts
```

**Expected:** all tests pass.

---

### T-11: Sidebar mini toggle + caption + `CollectionRow` reservedRight

**Type**: feature
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-04, T-10]
**Wave**: 3
**Files**: `packages/skrebe-web/src/components/Dictionary/DictionarySidebar.tsx`

#### Description

Add `MiniToggle` between count and kebab on each WRITABLE `CollectionRow` (no toggle on bundled rows — eligibility inferred from `collectionProviders` array, Risk 3). Add one-line caption under the My Collections eyebrow: `link-2` icon + "Toggle a collection to use as translation context". Adjust `CollectionRow`'s `reservedRight` from ~7-char pad to ~52px to fit toggle + kebab (Risk 3).

#### Acceptance Criteria

- [ ] Toggle renders only on writable collection rows.
- [ ] Toggle state reads from `translationContextService.getEnabledIds()`.
- [ ] Click fires `onToggleTranslationContext(collectionId)` callback prop.
- [ ] Bundled rows (Peace Corps) have NO toggle.
- [ ] Caption renders once at the top of the My Collections group.
- [ ] Existing layout (count + kebab spacing) is preserved on bundled rows.

#### Technical Notes

Compose `MiniToggle` from W1. `onToggleTranslationContext` is wired in `DictionaryWorkbench` to call the service. The reservedRight adjustment is local to collection rows — don't change the bundled-row variant.

#### Verification

```bash
pnpm -C packages/skrebe-web test src/components/Dictionary/__tests__/DictionarySidebar.test.tsx
```

**Expected:** all existing + new tests pass.

---

### T-12: Toolbar "Translation context: on" pill

**Type**: feature
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-10]
**Wave**: 3
**Files**: `packages/skrebe-web/src/components/Dictionary/WorkbenchToolbar.tsx`

#### Description

Render a small "Translation context: on" pill in the workbench toolbar when ≥1 collection is enabled via `translationContextService`. Pill is absent when zero are enabled (parity with prompt-cache invariance — no UI noise when off).

#### Acceptance Criteria

- [ ] Pill appears when `getEnabledIds().length > 0`.
- [ ] Pill is absent when zero are enabled.
- [ ] Pill updates reactively when toggles change.
- [ ] Snapshot test for both states.

#### Verification

```bash
pnpm -C packages/skrebe-web test src/components/Dictionary/__tests__/WorkbenchToolbar.test.tsx
```

**Expected:** all tests pass.

---

### T-13: Mobile parity in `MobileFiltersSheet`

**Type**: feature
**Priority**: P1
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-04, T-10]
**Wave**: 3
**Files**: `packages/skrebe-web/src/components/Dictionary/mobile/MobileFiltersSheet.tsx`, corresponding `__tests__`

#### Description

Mirror the FR-005 toggle in the mobile filters sheet's "My Collections" group. Same eligibility rule (writable only). Same caption.

#### Acceptance Criteria

- [ ] Toggle renders next to each writable collection row in the sheet.
- [ ] State source/sink: shared `translationContextService` (single-source).
- [ ] Tap toggles state.
- [ ] Existing spec-048 T-22 tests still pass.

#### Verification

```bash
pnpm -C packages/skrebe-web test src/components/Dictionary/mobile/__tests__/MobileFiltersSheet.test.tsx
```

**Expected:** all tests pass.

---

### T-14: FR-005 deletion reconciliation in workbench delete handler

**Type**: feature
**Priority**: P0
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-10]
**Wave**: 3
**Files**: `packages/skrebe-web/src/components/Dictionary/DictionaryWorkbench.tsx`

#### Description

In the existing collection-delete async handler (`handleDeleteCollection` / `confirmDeleteCollection`), call `await translationContextService.remove(id)` BEFORE the modal closes — in the SAME handler as `db.collections.delete(id)` (NOT in a separate effect — that introduces a render-cycle race window where the orphan ID is observable).

#### Acceptance Criteria

- [ ] Deleting a collection that was enabled removes its ID from `translationContextCollections` before the next render.
- [ ] Test: enable collection, delete it, assert `getEnabledIds()` no longer includes it.
- [ ] No race-window test failures (await sequencing verified).

#### Technical Notes

This is the explicit Risk 4 mitigation. Confirm via reading + adjusting the existing W4/T-18 spec-048 handler.

#### Verification

```bash
pnpm -C packages/skrebe-web test src/components/Dictionary/__tests__/DictionaryWorkbench.test.tsx
```

**Expected:** all tests pass; new regression test confirms no orphan ID.

---

### T-15: Wire `dictionary` field through translation pipeline

**Type**: feature
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-05, T-06, T-10]
**Wave**: 3
**Files**: `packages/skrebe-web/src/services/translationService.ts`, `packages/skrebe-web/src/app/api/translate/route.ts`, `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx`

#### Description

Add `dictionary?: DictionaryContext[]` to `TranslateRequestBody`. Cap server-side at 200 entries. In the editor call site, read `translationContextService.getEnabledIds()`, fetch each enabled collection's entries, pre-sort collections by `createdAt` ASC (Risk 5), build `DictionaryContext[]`, pass into `translationService.translateToKriolu(text, { dictionary })`.

#### Acceptance Criteria

- [ ] `TranslateRequestBody` accepts optional `dictionary` field.
- [ ] Server-side cap: 200 entries (excess silently dropped with a console warn).
- [ ] Caller pre-sorts by `Collection.createdAt` ASC.
- [ ] When `translationContextService` is empty, no `dictionary` field appears in the request body (NOT an empty array — undefined).
- [ ] Unit test: caller produces correct payload from a 2-collection enabled set.

#### Technical Notes

Risk 5: the formatter relies on caller pre-sort, not on its own `createdAt` knowledge. Document this in the function JSDoc.

#### Verification

```bash
pnpm -C packages/skrebe-web test src/services/__tests__/translationService.test.ts
```

**Expected:** all tests pass.

---

### T-16: `buildTranslateUserPrompt` `<dictionary_context>` + invariance test

**Type**: feature
**Priority**: P0
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-05, T-15]
**Wave**: 3
**Files**: `packages/llm-core/src/prompts/translate-prompt.ts`, `packages/llm-core/src/prompts/__tests__/translate-prompt.test.ts`

#### Description

Emit `<dictionary_context>` block via `formatDictionaryContext` BETWEEN `<accepted_vocabulary>` and `<source_text>`. Conditional emission: only when `dictionary` is non-empty. **Invariance test**: `expect(buildTranslateUserPrompt("x", { dictionary: [] })).toBe(buildTranslateUserPrompt("x"))` AND `expect(buildTranslateUserPrompt("x")).toBe(<frozen pre-049 baseline>)`.

#### Acceptance Criteria

- [ ] `<dictionary_context>` appears exactly once when non-empty.
- [ ] Order: `<glossary>` (if any) → `<accepted_vocabulary>` (if any) → `<dictionary_context>` (if any) → `<source_text>`.
- [ ] Empty `dictionary` → byte-for-byte identical prompt to no-dictionary call (verified via `expect(a).toBe(b)`).
- [ ] Existing empty-array tests (lines 72–87) still pass.

#### Technical Notes

Risk 7. The invariance test is the prompt-cache safety net — any future prompt-builder edit that breaks it fails CI fast.

#### Verification

```bash
pnpm -C packages/llm-core test src/prompts/__tests__/translate-prompt.test.ts
```

**Expected:** all tests pass.

---

## Wave 4 — Composer (FR-004)

### T-17: `CreateGlossaryPolicyModal` component

**Type**: feature
**Priority**: P0
**Effort**: L
**Status**: COMPLETED
**Dependencies**: [T-02, T-03]
**Wave**: 4
**Files**: `packages/skrebe-web/src/components/Dictionary/CreateGlossaryPolicyModal.tsx`, corresponding `__tests__`

#### Description

560px modal using shared `Modal` shell (spec-047 T-01). Pre-fill five fields from the source entry: `source = entry.english`, `targets = [entry.headword]`, `policy = 'should'`, `context = entry.example`, `notes = entry.notes`. Targets as removable chip input (mono). Policy as segmented control (must / should / avoid) previewing the chosen segment's semantic color. Duplicate guard: case-insensitive `source` lookup against `db.globalGlossary` → warning banner under the source field with click-through to existing entry. On save: assign `id = nanoid()`, call `GlobalGlossaryService.create()`, close.

#### Acceptance Criteria

- [ ] Modal renders with all five fields pre-filled per the rules.
- [ ] User can edit any field; required fields are `source` + at least one `target` + `policy`.
- [ ] Duplicate-guard banner appears when same-source entry exists (case-insensitive).
- [ ] Click-through on the duplicate banner navigates to `/glossary?selectedId={existing.id}` (link still 404s until W6).
- [ ] Save calls `GlobalGlossaryService.create()` with `nanoid()` id.
- [ ] Cancel discards changes; ⌘⏎ submits; Esc closes.

#### Technical Notes

Reuse `Modal` shell. Segmented control: small custom component (3 buttons + indicator) — no new dep. Risk: nanoid is already a dep (spec-048 uses it).

#### Verification

```bash
pnpm -C packages/skrebe-web test src/components/Dictionary/__tests__/CreateGlossaryPolicyModal.test.tsx
```

**Expected:** all tests pass.

---

### T-18: Wire composer into `EntryDetail` + row kebab

**Type**: feature
**Priority**: P0
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-08, T-17]
**Wave**: 4
**Files**: `packages/skrebe-web/src/components/Dictionary/EntryDetail.tsx`, `packages/skrebe-web/src/components/Dictionary/DictionaryListRow.tsx`, `packages/skrebe-web/src/components/Dictionary/DictionaryWorkbench.tsx`

#### Description

Activate the "Create glossary policy" button in `EntryDetail`'s empty-state inlay (T-08 left it as a hook). Add a "Create glossary policy" action to the row kebab on dictionary entries. Both open `CreateGlossaryPolicyModal` with the entry pre-filled. Disabled tooltip "Add an English gloss first" appears on both surfaces when entry has empty `english`.

#### Acceptance Criteria

- [ ] EntryDetail empty-state button opens the modal with prefill.
- [ ] Row kebab "Create glossary policy" opens the modal with prefill.
- [ ] Both disabled (with tooltip) when entry has no `english`.
- [ ] After save, the source entry shows the G badge within one tick (W2's live query).

#### Verification

```bash
pnpm -C packages/skrebe-web test src/components/Dictionary/__tests__/DictionaryWorkbench.test.tsx
```

**Expected:** all integration tests pass.

---

### T-19: Composer unit tests — prefill + duplicate guard

**Type**: test
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-17]
**Wave**: 4
**Files**: `packages/skrebe-web/src/components/Dictionary/__tests__/CreateGlossaryPolicyModal.test.tsx`

#### Description

Round-trip tests: pre-fill rules per FR-004; duplicate guard banner appears on case-insensitive `source` collision; banner does not appear when source differs; ⌘⏎ + Esc keyboard handlers fire correctly.

#### Acceptance Criteria

- [ ] All five pre-fill rules covered.
- [ ] Duplicate guard: same source (different case) triggers banner.
- [ ] Duplicate guard: different source does not trigger banner.
- [ ] Keyboard cases pass.

#### Verification

```bash
pnpm -C packages/skrebe-web test src/components/Dictionary/__tests__/CreateGlossaryPolicyModal.test.tsx
```

**Expected:** all tests pass.

---

## Wave 5 — Joint preset bundle (FR-007 + FR-008)

### T-20: `PapiaPresetBundle` envelope + IO helpers

**Type**: feature
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: none (parallel with W4)
**Wave**: 5
**Files**: `packages/skrebe-web/src/lib/preset/preset-bundle-io.ts`, `packages/skrebe-web/src/lib/dictionary/dictionary-io.ts`, corresponding `__tests__`

#### Description

Declare `CollectionJSON` interface explicitly in `dictionary-io.ts` (currently inferred). Declare `PapiaPresetBundle { version: 1, kind: "papia-preset-bundle", collection: CollectionJSON, glossary: GlossaryEntry[], exportedAt: string }`. Implement `formatPresetBundle(collection, allGlossary): string` and `parsePresetBundle(raw): Result<PapiaPresetBundle, ValidationError>`. **Validation happens BEFORE any DB write** — reject unknown `version`, missing `collection`, missing `glossary`, wrong `kind` (Risk 4).

#### Acceptance Criteria

- [ ] `CollectionJSON` exported from `dictionary-io.ts`.
- [ ] `PapiaPresetBundle` exported from `preset-bundle-io.ts`.
- [ ] `formatPresetBundle` round-trips with `parsePresetBundle` (modulo `exportedAt`).
- [ ] `parsePresetBundle` returns Err for: wrong version, missing kind, missing collection, missing glossary.
- [ ] Unit tests cover all error paths + happy path.

#### Technical Notes

Reuse `formatCollectionJSON` from `dictionary-io.ts` and `exportGlossaryJSON` from `glossary-io.ts` — no duplicate serialization. ValidationError discriminated union for clear caller handling.

#### Verification

```bash
pnpm -C packages/skrebe-web test src/lib/preset/__tests__/preset-bundle-io.test.ts
```

**Expected:** all tests pass.

---

### T-21: Bundle export option in kebab + disabled-when-glossary-empty

**Type**: feature
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-20]
**Wave**: 5
**Files**: `packages/skrebe-web/src/components/Dictionary/CollectionKebabMenu.tsx`, `packages/skrebe-web/src/components/Dictionary/DictionarySidebar.tsx`, `packages/skrebe-web/src/components/Dictionary/DictionaryWorkbench.tsx`

#### Description

Extend the `onExportCollection(id, format)` callback signature: `format: "csv" | "json" | "bundle"`. Add "Bundle (collection + glossary)" two-line item to the kebab's Export submenu beneath CSV and JSON, with `.papia-preset.json` subtitle and bundle/box icon (primary). Item is disabled (tooltip "Add at least one glossary entry first") when `db.globalGlossary` is empty. On click, calls `formatPresetBundle` + `downloadBlob` with filename `{slugified-name}-bundle-{YYYY-MM-DD}.papia-preset.json`.

#### Acceptance Criteria

- [ ] Bundle option appears in the Export submenu.
- [ ] Disabled (with tooltip) when global glossary is empty.
- [ ] Export produces the correct filename pattern.
- [ ] Existing CSV + JSON export paths unchanged.

#### Verification

```bash
pnpm -C packages/skrebe-web test src/components/Dictionary/__tests__/CollectionKebabMenu.test.tsx
```

**Expected:** all tests pass.

---

### T-22: `ImportBundlePreviewModal` + eyebrow action

**Type**: feature
**Priority**: P0
**Effort**: L
**Status**: COMPLETED
**Dependencies**: [T-20]
**Wave**: 5
**Files**: `packages/skrebe-web/src/components/Dictionary/ImportBundlePreviewModal.tsx`, `packages/skrebe-web/src/components/Dictionary/DictionarySidebar.tsx`, corresponding `__tests__`

#### Description

Add "Import preset bundle…" action in the "My Collections" group eyebrow (upload icon). Opens file picker (`.papia-preset.json` / `.json` with content-sniff for `kind: "papia-preset-bundle"`). After parse: 480px preview-before-commit modal with two cards (dictionary side: "Will create collection '<name>' with N entries · all flagged Needs review", success-tinted; glossary side: two stat tiles — policies added / skipped duplicates). Info card "Glossary merge skips entries whose English source already exists… Collection + glossary commit together." Footer: envelope-verified indicator (`version 1`) + Cancel / **Import bundle**.

#### Acceptance Criteria

- [ ] File picker accepts both extensions.
- [ ] Invalid envelope rejected with clear error message (no preview shown).
- [ ] Preview shows correct dictionary + glossary stats.
- [ ] Modal does NOT write to DB until "Import bundle" is clicked.
- [ ] Cancel discards.

#### Verification

```bash
pnpm -C packages/skrebe-web test src/components/Dictionary/__tests__/ImportBundlePreviewModal.test.tsx
```

**Expected:** all tests pass.

---

### T-23: Atomic write + custom skip-on-source merge

**Type**: feature
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-22]
**Wave**: 5
**Files**: `packages/skrebe-web/src/components/Dictionary/DictionaryWorkbench.tsx`, `packages/skrebe-web/src/lib/preset/preset-bundle-import.ts` (new), corresponding `__tests__`

#### Description

"Import bundle" commit handler runs inside `db.transaction('rw', [db.collections, db.collectionEntries, db.globalGlossary], async tx => { … })`. **Custom skip-on-source merge** for glossary side — NOT `importGlossaryJSON`'s blind `bulkPut` (Risk 6). Pre-load existing `source` values from `db.globalGlossary.toArray()` into a `Set<string>` (lowercased + whitespace-trimmed). Iterate import entries, skip on hit, `bulkAdd` survivors. Collection + entries written first; glossary merged second; rollback if either throws. Imported collection auto-opens in workbench post-commit.

#### Acceptance Criteria

- [ ] All three tables written atomically (single `db.transaction()`).
- [ ] Mid-transaction throw rolls back ALL writes (verified by test with a forced throw).
- [ ] Existing glossary entries are NEVER overwritten (case-insensitive `source` skip).
- [ ] Skip count reported in preview is accurate.
- [ ] Collection name collision: suffixes `(N)` per spec-048 precedent.
- [ ] Imported collection auto-opens in workbench post-commit.

#### Technical Notes

The Risk 6 mitigation. `importGlossaryJSON` is NOT reused here — its `bulkPut` would overwrite on `id` conflict, which is wrong semantics. The custom merge loop is small (~15 lines) and lives in `preset-bundle-import.ts` separately from `glossary-io.ts`.

#### Verification

```bash
pnpm -C packages/skrebe-web test src/lib/preset/__tests__/preset-bundle-import.test.ts
```

**Expected:** all tests pass including the rollback-on-throw case.

---

### T-24: Round-trip integrity test

**Type**: test
**Priority**: P0
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-20, T-21, T-22, T-23]
**Wave**: 5
**Files**: `packages/skrebe-web/src/lib/preset/__tests__/preset-bundle-roundtrip.test.ts`

#### Description

Export bundle → import bundle → re-export bundle. Assert that the second export is equivalent to the first modulo `exportedAt` timestamp and nanoid regeneration (so: same `version`, `kind`, same `collection.entries` count + content, same `glossary` count + content).

#### Acceptance Criteria

- [ ] Round-trip test passes.
- [ ] Test exercises non-trivial collection (≥3 entries) + glossary (≥3 entries with all 3 policies).

#### Verification

```bash
pnpm -C packages/skrebe-web test src/lib/preset/__tests__/preset-bundle-roundtrip.test.ts
```

**Expected:** passes.

---

## Wave 6 — Glossary editor (FR-003)

### T-25: `/glossary` route + `GlossaryEditor` shell

**Type**: feature
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: none (parallel with earlier waves but practically last)
**Wave**: 6
**Files**: `packages/skrebe-web/src/app/(app)/glossary/page.tsx`, `packages/skrebe-web/src/components/Glossary/GlossaryEditor.tsx`

#### Description

New route `/glossary` rendering `GlossaryEditor` two-pane shell (list + detail). Toolbar: neutral "Global glossary" pill (book icon + mono count) + caption "Normative rules · shared across all documents"; right cluster: ghost Export + primary "New policy". URL param `?selectedId={glossaryEntry.id}` selects an entry on mount.

#### Acceptance Criteria

- [ ] Route renders at `/glossary`.
- [ ] Two-pane layout matches `gx-glossary` artboard.
- [ ] `?selectedId=` parameter parses + selects entry.
- [ ] Toolbar pill renders glossary count from `useLiveQuery` on `db.globalGlossary`.
- [ ] "New policy" button opens `CreateGlossaryPolicyModal` in new-from-scratch mode (no entry context).

#### Technical Notes

Reuse existing `GlossaryPanel` could be tempting but its prop shape is editor-coupled. Better to compose `GlossaryListRow` + `GlossaryDetail` (new components) wired to `GlobalGlossaryService` directly, per Q1 architect recommendation.

#### Verification

```bash
pnpm -C packages/skrebe-web test src/app/__tests__/glossary-route.test.tsx
```

**Expected:** route renders + URL param resolves.

---

### T-26: `GlossaryListRow` with D-badge column

**Type**: feature
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-02, T-07, T-25]
**Wave**: 6
**Files**: `packages/skrebe-web/src/components/Glossary/GlossaryListRow.tsx`

#### Description

4-column grid row per `gx-glossary` artboard: English source (14.5px / 600) · `PolicyChip sm` · Kriolu mono bordered targets · Links. Links column: D badge with `×N` mono count when `dictHitsForTargets(targets).length > 1`; em-dash when no hits. Tooltip lists collection names. Click-through on D badge → `/dictionary?selectedId={firstWritableHit.uid}`.

#### Acceptance Criteria

- [ ] 4-column layout matches artboard.
- [ ] D badge appears with correct multi-hit `×N` count.
- [ ] Em-dash when no dictionary match.
- [ ] Tooltip lists all hit collection names.
- [ ] Click-through navigates correctly (prefer first writable collection).
- [ ] Selected row gets `bg-primary-muted` + 3px primary left edge.

#### Verification

```bash
pnpm -C packages/skrebe-web test src/components/Glossary/__tests__/GlossaryListRow.test.tsx
```

**Expected:** all tests pass.

---

### T-27: `GlossaryDetail` with "In dictionary" cross-ref card

**Type**: feature
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-07, T-25]
**Wave**: 6
**Files**: `packages/skrebe-web/src/components/Glossary/GlossaryDetail.tsx`

#### Description

Per `gx-glossary` artboard detail pane: source headline + `PolicyChip lg` → targets. "In dictionary" cross-ref card lists each hit collection (colored dot + name + "Open entry →" with `?selectedId=` contract footnote). Editable Context + Notes via `GlobalGlossaryService.update()` (call delegates to existing service).

#### Acceptance Criteria

- [ ] Source headline + policy chip render correctly.
- [ ] "In dictionary" card lists each hit collection with click-through.
- [ ] Footnote names the `?selectedId=` URL contract.
- [ ] Context + Notes are editable.
- [ ] Save calls `GlobalGlossaryService.update()`.

#### Verification

```bash
pnpm -C packages/skrebe-web test src/components/Glossary/__tests__/GlossaryDetail.test.tsx
```

**Expected:** all tests pass.

---

### T-28: Toolbar "New policy" + Export

**Type**: feature
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-17, T-25]
**Wave**: 6
**Files**: `packages/skrebe-web/src/components/Glossary/GlossaryEditor.tsx`

#### Description

"New policy" button opens `CreateGlossaryPolicyModal` in new-from-scratch mode (no entry context — modal must support both modes). Export button reuses `exportGlossaryJSON` from `glossary-io.ts`.

#### Acceptance Criteria

- [ ] "New policy" opens modal with empty pre-fill.
- [ ] Modal closes after save; new entry appears in list within one tick.
- [ ] Export downloads via `downloadBlob` with timestamped filename.

#### Verification

```bash
pnpm -C packages/skrebe-web test src/components/Glossary/__tests__/GlossaryEditor.test.tsx
```

**Expected:** all tests pass.

---

### T-29: Verify W2's "Open in glossary" link now works

**Type**: test
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-25, T-08]
**Wave**: 6
**Files**: `packages/skrebe-web/src/components/Dictionary/__tests__/EntryDetail-glossary-link.test.tsx`

#### Description

Integration test that exercises the W2 "Open in glossary" external-link click-through from `EntryDetail`'s glossary inlay. After W6 lands, this link should navigate cleanly to `/glossary?selectedId={glossaryMatch.id}` and the target entry should be selected.

#### Acceptance Criteria

- [ ] Click on "Open in glossary" navigates to `/glossary?selectedId=...`.
- [ ] Target glossary entry is selected on the new route.

#### Verification

```bash
pnpm -C packages/skrebe-web test src/components/Dictionary/__tests__/EntryDetail-glossary-link.test.tsx
```

**Expected:** passes.

---

## Wave 7 — Quality gates

### T-30: Full quality gates (lint + typecheck + test)

**Type**: task
**Priority**: P0
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-01..T-29]
**Wave**: 7
**Files**: n/a

#### Description

Run the full `pnpm lint` + `pnpm typecheck` + `pnpm test` + `pnpm -C packages/skrebe-web test:web` suite. Fix any drift. Confirm no regressions in existing 931 tests; confirm new spec-049 tests integrate cleanly.

#### Acceptance Criteria

- [ ] `pnpm lint` exits 0.
- [ ] `pnpm typecheck` exits 0.
- [ ] `pnpm test` exits 0.
- [ ] Total test count ≥ 931 (baseline) + spec-049 additions.
- [ ] No skipped tests added.

#### Verification

```bash
pnpm lint && pnpm typecheck && pnpm test
```

**Expected:** exit 0.

---

### T-31: Playwright smoke flows

**Type**: test
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-30]
**Wave**: 7
**Files**: `packages/skrebe-web/__tests__/e2e/spec-049-smoke.spec.ts`

#### Description

Five smoke flows (desktop + mobile):

1. G badge appears on dictionary entry with matching glossary; click "Open in glossary" navigates correctly.
2. "Create glossary policy" on dictionary entry → composer → save → G badge appears within one tick.
3. Sidebar toggle on → toolbar pill appears → translate request payload contains `<dictionary_context>` (capture via Playwright network).
4. Export bundle → re-import bundle → counts match.
5. D badge on glossary entry → click navigates to correct dictionary entry.

#### Acceptance Criteria

- [ ] All 5 desktop flows pass.
- [ ] Mobile flows 1, 2, 3 pass on the mobile viewport (4 + 5 are desktop-only — bulk + bundle don't ship to mobile in v0.13.0).
- [ ] Network capture confirms `<dictionary_context>` block presence/absence.

#### Verification

```bash
pnpm -C packages/skrebe-web playwright test e2e/spec-049-smoke.spec.ts
```

**Expected:** all 5 flows pass.

---

### T-32: ADR-0021 + docs update

**Type**: task
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-30]
**Wave**: 7
**Files**: `docs/adr/0021-glossary-dictionary-integration-contracts.md`, `CLAUDE.md`, `docs/skrebe/10-product/glossary-dictionary-integration.md` (new)

#### Description

- ADR-0021 "Glossary↔Dictionary Integration Contracts" with 5 sections (per plan.md ADR scope).
- CLAUDE.md update: document `/glossary` route + `<dictionary_context>` prompt section + `translationContextCollections` userPreferences key.
- New skrebe doc page `glossary-dictionary-integration.md` cross-linking from the existing dictionary doc.

#### Acceptance Criteria

- [ ] ADR-0021 contains all 5 sections from plan.md.
- [ ] ADR-0021 status is "Proposed" on commit; flips to "Accepted" with the PR.
- [ ] CLAUDE.md adds the three documentation paragraphs.
- [ ] doc page cross-links from dictionary doc + ADR-0021.

#### Verification

```bash
ls docs/adr/0021-glossary-dictionary-integration-contracts.md && \
grep -q "translationContextCollections" CLAUDE.md && \
grep -q "/glossary" CLAUDE.md
```

**Expected:** all three checks pass.

---

### T-33: Final wave-7 context + branch ready for PR

**Type**: task
**Priority**: P0
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-30, T-31, T-32]
**Wave**: 7
**Files**: `arkhe/specs/049-glossary-dict-integration/wave-7-context.md`

#### Description

Generate the final wave-7 context summarizing the work, quality gates, and PR-ready status. Tag ADR-0021 → Accepted; flip spec.md Status → Complete. Branch ready for PR open.

#### Acceptance Criteria

- [ ] wave-7-context.md exists and summarizes all 7 waves.
- [ ] spec.md Status → Complete.
- [ ] ADR-0021 → Accepted.
- [ ] All task Statuses updated to COMPLETED.

#### Verification

```bash
grep -q "Status:.*Complete" arkhe/specs/049-glossary-dict-integration/spec.md && \
grep -q "Status:.*Accepted" docs/adr/0021-glossary-dictionary-integration-contracts.md
```

**Expected:** both checks pass.

---

## Dependency Diagram

```mermaid
graph LR
    subgraph W1[Wave 1 - Foundations]
        T01[T-01: cross-ref.ts selectors]
        T02[T-02: XRefBadge]
        T03[T-03: PolicyChip]
        T04[T-04: MiniToggle]
        T05[T-05: formatDictionaryContext]
        T06[T-06: DictionaryContext + EntryOrigin]
    end

    subgraph W2[Wave 2 - Dictionary cross-ref]
        T07[T-07: useCrossRefIndex hook]
        T08[T-08: EntryDetail inlay]
        T09[T-09: DictionaryListRow G badge]
    end

    subgraph W3[Wave 3 - Translation context]
        T10[T-10: translationContextService]
        T11[T-11: Sidebar toggle]
        T12[T-12: Toolbar pill]
        T13[T-13: Mobile parity]
        T14[T-14: Deletion reconcile]
        T15[T-15: Translation pipeline]
        T16[T-16: Prompt + invariance test]
    end

    subgraph W4[Wave 4 - Composer]
        T17[T-17: CreateGlossaryPolicyModal]
        T18[T-18: Wire composer]
        T19[T-19: Composer tests]
    end

    subgraph W5[Wave 5 - Bundle IO]
        T20[T-20: PapiaPresetBundle + IO]
        T21[T-21: Bundle export]
        T22[T-22: Import preview modal]
        T23[T-23: Atomic write + skip-merge]
        T24[T-24: Round-trip test]
    end

    subgraph W6[Wave 6 - Glossary editor]
        T25[T-25: /glossary route + shell]
        T26[T-26: GlossaryListRow D badge]
        T27[T-27: GlossaryDetail]
        T28[T-28: New policy + Export]
        T29[T-29: W2 link verification]
    end

    subgraph W7[Wave 7 - Quality gates]
        T30[T-30: Lint + typecheck + test]
        T31[T-31: Playwright smoke]
        T32[T-32: ADR + docs]
        T33[T-33: wave-7 ctx + PR ready]
    end

    T01 --> T07
    T06 --> T07
    T02 --> T08
    T03 --> T08
    T07 --> T08
    T02 --> T09
    T07 --> T09

    T04 --> T11
    T10 --> T11
    T10 --> T12
    T04 --> T13
    T10 --> T13
    T10 --> T14
    T05 --> T15
    T06 --> T15
    T10 --> T15
    T05 --> T16
    T15 --> T16

    T02 --> T17
    T03 --> T17
    T08 --> T18
    T17 --> T18
    T17 --> T19

    T20 --> T21
    T20 --> T22
    T22 --> T23
    T20 --> T24
    T21 --> T24
    T22 --> T24
    T23 --> T24

    T02 --> T26
    T07 --> T26
    T25 --> T26
    T07 --> T27
    T25 --> T27
    T17 --> T28
    T25 --> T28
    T25 --> T29
    T08 --> T29

    T01 --> T30
    T08 --> T30
    T16 --> T30
    T19 --> T30
    T24 --> T30
    T29 --> T30
    T30 --> T31
    T30 --> T32
    T31 --> T33
    T32 --> T33
```

**Legend:**

- Tasks in same subgraph can run in parallel (within wave).
- Arrows show blocking dependencies.
- Critical path: W1 → W2 → W4 → W5 → W6 → W7 (longest chain through cross-ref + composer + bundle + editor).

---

## Summary

| Wave                      | Tasks      | Effort                    | Dependencies                            |
| ------------------------- | ---------- | ------------------------- | --------------------------------------- |
| W1 — Foundations          | T-01..T-06 | 6 tasks ≈ 8–12h           | none                                    |
| W2 — Dictionary cross-ref | T-07..T-09 | 3 tasks ≈ 5–8h            | W1                                      |
| W3 — Translation context  | T-10..T-16 | 7 tasks ≈ 10–14h          | W1 (T-04, T-05, T-06)                   |
| W4 — Composer             | T-17..T-19 | 3 tasks ≈ 6–9h            | W1 (T-02, T-03) + W2 (T-08)             |
| W5 — Bundle IO            | T-20..T-24 | 5 tasks ≈ 10–14h          | none (parallel with W4)                 |
| W6 — Glossary editor      | T-25..T-29 | 5 tasks ≈ 8–12h           | W1 (T-02, T-07) + W4 (T-17) + W2 (T-08) |
| W7 — Quality gates        | T-30..T-33 | 4 tasks ≈ 5–7h            | all prior waves                         |
| **Total**                 | **33**     | **~52–76h (≈9 dev-days)** |                                         |
