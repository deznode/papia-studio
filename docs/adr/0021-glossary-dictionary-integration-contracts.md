# ADR-0021: Glossary↔Dictionary Integration — Contracts

**Date:** 2026-05-31
**Status:** Accepted (2026-05-31 — spec 049 W7 close)
**Deciders:** Joaquim Costa
**Related spec:** [arkhe/specs/049-glossary-dict-integration/](../../arkhe/specs/049-glossary-dict-integration/)
**Related ADRs:** ADR-0011 (corrections overlay), ADR-0014 (normative vs descriptive), ADR-0020 (dictionary collections data model)

## Context

Two stores carry meaning about Kriolu translation in skrebe-web:

- **`db.globalGlossary`** (ADR-0014, _normative_): policy entries with `source` (English), `targets` (Kriolu), `policy ∈ {must, should, avoid}`. Drives the editor's linter and is normative — saying "translate _to walk_ as **anda** (must)" tells the prompt + linter what to do.
- **`db.collections` + `db.collectionEntries`** (ADR-0020, _descriptive_): user-curated dictionary collections. Records that the headword `anda` exists, what its part-of-speech is, an example sentence — but takes no policy stance.

Spec 049 wires the two together — bidirectional cross-references, a "Create glossary policy" composer that pre-fills from a dictionary entry, a per-collection "use for translation" toggle that injects `<dictionary_context>` into the LLM prompt, and a joint export/import bundle. Five contract-level decisions emerge from the implementation and need durable rationale.

The single load-bearing constraint at every contract boundary: **ADR-0014's normative/descriptive separation must remain crisp.** No field on `CollectionEntry` may carry policy. No field on `GlossaryEntry` may carry a dictionary FK. Anything that looks like a cross-reference must be _derived_, never persisted.

## Decision

We ship five interdependent contracts. Each derives from the foundational "cross-refs are derived at render time" constraint; splitting them into five separate ADRs would scatter the narrative, so they live together.

### 1. Cross-references are derived at render time, never persisted

The `useCrossRefIndex()` hook (`packages/skrebe-web/src/hooks/useCrossRefIndex.ts`) wraps a live Dexie query over `globalGlossary` + `collections` + `collectionEntries` and memoizes the output of `buildCrossRefIndex(...)`. Per-row consumers call `glossaryForEntry(index, effectiveEnglish)` or `dictHitsForTargets(index, targets)` — both O(1) on the index. Match rules: English is case-insensitive + whitespace-tolerant; Kriolu is ALUPEC-exact (curators distinguish `nha` vs `ña` deliberately).

This is the foundational ADR-0014 enforcement: no `CollectionEntry.glossaryId`, no `GlossaryEntry.collectionId`, no `WordCorrection.glossaryLink`. Cross-references survive a `db.collectionEntries.clear()` because they never existed in storage to begin with.

### 2. `userPreferences.translationContextCollections: string[]` for FR-005 toggle state

Per-collection "use for translation" state lives at `db.userPreferences["translationContextCollections"]` as a `string[]` of collection IDs. Default: empty array (all off, prompt-cache invariance preserved). Deletion reconciliation runs **inside the existing collection-delete handler** in `DictionaryWorkbench` — not in a separate effect — so the orphan-ID race is closed before the next render.

We chose this shape over `Collection.translationContext: boolean` (a new column on `db.collections`) for three reasons: (a) zero Dexie migration coupling with the v11 userWords-drop spec; (b) `userPreferences` already carries device-local settings and is invisible to the CLI (CLI-invariance contract); (c) the toggle is a UX preference, not a property of the collection itself — a user importing a collection bundle should not silently inherit the previous owner's toggle state.

### 3. `PapiaPresetBundle` v1 envelope schema

The joint export/import file format is `{ version: 1, kind: "papia-preset-bundle", collection: CollectionJSON, glossary: GlossaryEntry[], exportedAt: ISO8601 }`. Validation happens in `parsePresetBundle(raw): Result<PapiaPresetBundle, ValidationError>` **before any DB write** — wrong `version`, missing `kind`, missing `collection`, or missing `glossary` returns a discriminated `Err` that the UI surfaces as a clear rejection message.

Commit is atomic via `db.transaction('rw', [db.collections, db.collectionEntries, db.globalGlossary], async () => { ... })` — all three tables succeed or all roll back (verified by `preset-bundle-import.test.ts` with a forced throw).

Glossary merge uses a custom skip-on-`source` loop, **not** `importGlossaryJSON`'s blind `bulkPut` (which would overwrite on `id` conflict — wrong semantics for curator hand-off). Existing entries are never modified; the bundle's importer pre-loads existing sources into a `Set<string>` (lowercased + trimmed), iterates the bundle's glossary, skips on hit, and `bulkAdd`s survivors with fresh nanoids.

Forward-compatibility plan: `version: 2` bumps the literal in both encoder and parser, plus a backward-compat reader path. v1 readers don't break on a forward field added without bumping `version`, but a `version: 2` document should never be silently parsed by a v1 reader.

### 4. `formatDictionaryContext` 1000-char budget + oldest-collection-first eviction

The `<dictionary_context>` LLM prompt block has a hard cap of `DICTIONARY_CONTEXT_CHAR_LIMIT = 1000`. Format: groups entries by collection name as a sub-header; entries sorted alphabetically within each collection; each row `headword (pos): english — example` with `example` truncated to 60 chars. When the total exceeds 1000 chars, the formatter drops from the **end** of its input — so callers pre-sort collections by `Collection.createdAt ASC` to get oldest-first preservation.

The pre-sort lives in the caller (`translationService.ts` for FR-006) so the formatter stays a pure function over its input array. A truncation marker `[+N more]` is emitted when entries are dropped. Server-side cap: 200 entries on `TranslateRequestBody.dictionary` (excess silently dropped with a console warn).

### 5. Prompt-cache invariance contract

When `translationContextCollections` is empty, the translation prompt is **byte-for-byte identical** to the pre-spec-049 prompt — no empty `<dictionary_context>` block, no whitespace difference. Verified by an explicit equality test in `translate-prompt.test.ts`:

```ts
expect(buildTranslateUserPrompt("x", { dictionary: [] })).toBe(
  buildTranslateUserPrompt("x")
);
```

This is the prompt-cache safety net. Any future prompt-builder edit that breaks invariance fails CI fast and forces the author to confront the cache cost.

Order is fixed: `<glossary>` (if any) → `<accepted_vocabulary>` (if any) → `<dictionary_context>` (if any) → `<source_text>`. The `<dictionary_context>` block is conditionally emitted only when the dictionary array is non-empty.

## Considered Options

### Cross-references via fields on `CollectionEntry` (rejected)

Adding `GlossaryEntry.dictHits?: CollectionHit[]` or `CollectionEntry.glossaryId?: string` was a strawman ruled out at Phase 0. Both forms violate ADR-0014's normative/descriptive boundary, both introduce sync hazards (what happens when the matched glossary row is deleted?), and both demand a Dexie migration whenever the match logic evolves.

### `Collection.translationContext: boolean` (rejected)

Carrying the toggle as a column on `db.collections` couples the toggle's lifecycle to the collection's persistence. The toggle is a device-local preference; the collection is data. Mixing them invites cross-device sync confusion when collection sharing arrives.

### Per-glossary-entry policy as XML attributes vs as separate tokens (rejected)

We considered serializing glossary policy as `<glossary policy="must">source → target</glossary>` instead of the current `MUST: source → target` token. Rejected because the prompt-cache invariance contract (Decision 5) requires byte-identical output when the dictionary array is empty — and changing the glossary block format would force a baseline re-establishment, a cost not justified by the marginal prompt-clarity gain.

## Consequences

**Positive**

- ADR-0014's normative/descriptive boundary stays crisp. A reviewer can audit either store in isolation and prove correctness without consulting the other.
- Cross-ref correctness is a function of live Dexie state. No drift, no orphan IDs, no migration when match rules evolve.
- Bundle export/import is reproducible: the spec-049 round-trip test (`preset-bundle-roundtrip.test.ts`) proves export → import → re-export equivalence modulo `exportedAt` + nanoid regeneration.
- `<dictionary_context>` is gated on user opt-in, so existing translations stay byte-identical and the prompt-cache hit rate is preserved.
- The CLI (`papia text-cli`) is unchanged: it doesn't read `db.userPreferences`, doesn't see the toggle, doesn't emit `<dictionary_context>`. CLI-invariance survives the integration.

**Negative**

- Per-render cross-ref index build runs on every Dexie snapshot change. Mitigated by memoization on `[glossarySnapshot, collectionEntriesSnapshot, collectionsSnapshot]`; per-row lookup is O(1) on the index. Budget verified at the spec-049 perf constraint (≤16ms for 10k×500 entries).
- The 1000-char `<dictionary_context>` budget is opinionated. Future collections with very long example sentences may be truncated; users see this in the prompt-debug view. Adjusting the budget is a one-line change but rolls the prompt-cache.
- Bundle import does not surface a dry-run UI beyond the preview modal. A "rollback after commit" path would require a Dexie undo log; deemed out of scope for v0.13.0.
- Cross-ref dependence on Dexie live-query means SSR cannot pre-resolve the badges. The `/glossary` and `/dictionary` routes are client islands by design; no impact on observed UX.

**Forward compat**

- The `useCrossRefIndex` hook is the single seam — future cross-ref features (per-document bundle glossaries, marketplace presets) compose at the input layer without modifying any storage shape.
- `PapiaPresetBundle.version: 2` is reserved; the strategy is bump-and-fork-parser, with a forward-compat reader added in the same PR.
- A `useEffectiveDictionary` companion hook (merging multiple writable collections) could land later without changing this ADR's contracts; the cross-ref index already groups by collection name.

## Implementation Notes

- The cross-ref selectors are pure functions in `packages/skrebe-web/src/lib/dictionary/cross-ref.ts`. The live hook composing them is `packages/skrebe-web/src/hooks/useCrossRefIndex.ts`.
- The composer modal `CreateGlossaryPolicyModal` is the single FR-004 surface — used both from `EntryDetail`'s empty-state CTA and from `/glossary`'s toolbar "New policy" in new-from-scratch mode (`entry={null}`).
- The bundle IO layer (`packages/skrebe-web/src/lib/preset/`) is the single FR-007/008 boundary: `preset-bundle-io.ts` for envelope encode/decode, `preset-bundle-import.ts` for the atomic transaction + skip-merge.
- `<dictionary_context>` emission lives in `packages/llm-core/src/prompts/translate-prompt.ts`; the formatter is in `glossary-formatter.ts` next to the existing `formatGlossary` / `formatUserWords`.
