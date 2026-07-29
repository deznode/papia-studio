# Translation Memory + Eval Harness — User Stories

## Context

Skrebe's MVP is complete (Phases 0–3d). The next strategic milestone on [Track A](docs/skrebe/10-product/priority-framework.md) is **Translation Memory** (Alt 2): every approved segment becomes a reusable translation pair. Before calling the LLM, check if a similar source segment was already approved — if so, suggest it directly.

The architecture was designed for this. The **Four Primitives** (bundle, checks, suggestions, review log) are stable. The suggestions interface is pluggable (`SuggestionSource` in `text-core/src/annotations.ts:100`). The review log already captures `'approved'` events with `segmentId`. Segment approvals track `'draft' → 'edited' → 'approved'` status in `bundle.target.segments`.

### What exists today

- **Review log**: `ReviewEvent[]` stored in `bundle.reviewLog` (IndexedDB via Dexie v2)
- **Segment approvals**: `approveSegment(id)` in `useSegments.ts` sets status + emits event
- **Suggestions**: `SuggestionSource = 'alupec' | 'glossary' | 'ai'` with priority-based dedup in `useSuggestions.ts`
- **Golden pairs**: 5 pairs in `e2e/llm-regression/golden-pairs.json`, tested via Playwright E2E
- **Storage**: Dexie DB `skrebe` v2 with `bundles` and `userWords` tables

### What's missing

- No TM storage or lookup
- No way to reuse previously approved translations
- No standalone eval harness (only E2E golden pairs via Playwright)
- No ALUPEC compliance scoring metric

---

## User Stories

### Must Have

#### TM-1: TM Entry Creation from Approved Segments

**As a** translator who approves segments
**I want** each approved segment to be saved as a translation memory entry
**So that** my approved work can be reused in future translations

**Acceptance Criteria:**

- **Given** I approve a target segment, **When** the approval completes, **Then** a TM entry is created with the corresponding source text, target text, bundle ID, and segment ID
- **Given** I approve a segment whose source text already has a TM entry from the same bundle, **When** the approval completes, **Then** the existing TM entry's target text is updated (upsert, not duplicate)
- **Given** I approve a segment in Bundle B whose source text matches a TM entry from Bundle A, **When** the approval completes, **Then** a separate TM entry is created (multiple bundles can contribute TM entries for the same source)
- **Given** TM entry creation, **When** the entry is stored, **Then** source text is normalized (trimmed, whitespace collapsed, lowercased) and a hash is computed for O(1) lookup

**Key files:** `useSegments.ts` (approval trigger), new `tm-service.ts` (storage), new `text-core/src/tm/` (types + normalize)

---

#### TM-2: TM Exact-Match Lookup

**As a** translator working on a new document
**I want** the editor to find TM matches for my source segments
**So that** I can reuse previously approved translations instead of starting from scratch

**Acceptance Criteria:**

- **Given** a source segment with text that exactly matches (after normalization) a TM entry, **When** the editor loads or source text changes, **Then** the segment is flagged as having a TM match
- **Given** a source segment with no TM match, **When** the editor loads, **Then** no TM indicator is shown
- **Given** multiple TM entries match the same source text (from different bundles), **When** lookup runs, **Then** all matches are returned, sorted newest-first by `updatedAt`
- **Given** the TM lookup, **When** matches are found, **Then** each match includes: target text, confidence score (1.0 for exact), match type ("exact"), and source bundle ID

**Key files:** new `tm-service.ts` (findExactMatch), new `useTMSuggestions.ts` (hook), new `text-core/src/tm/types.ts` (TMMatch)

---

#### TM-3: TM Integration into Suggestions

**As a** translator reviewing quality issues
**I want** TM-sourced suggestions to appear alongside ALUPEC and glossary suggestions
**So that** I see the best available fix from all sources in one place

**Acceptance Criteria:**

- **Given** `SuggestionSource` type in text-core, **When** TM is added, **Then** `'tm'` is a valid source alongside `'alupec'`, `'glossary'`, and `'ai'`
- **Given** the suggestion deduplication system, **When** TM and AI produce the same candidate text, **Then** the TM candidate wins (TM priority > AI priority, but lower than glossary and ALUPEC)
- **Given** the priority order, **When** candidates are deduplicated, **Then** the order is: alupec (4) > glossary (3) > tm (2) > ai (1)

**Key files:** `text-core/src/annotations.ts` (SuggestionSource), `useSuggestions.ts` (SOURCE_PRIORITY)

---

#### TM-4: TM Data Model and Storage

**As a** developer
**I want** TM entries stored in a dedicated IndexedDB table
**So that** TM data is queryable across bundles and doesn't bloat bundle storage

**Acceptance Criteria:**

- **Given** the Dexie database, **When** the app loads for the first time after this update, **Then** the database migrates from v2 to v3 with a new `tmEntries` table
- **Given** the v3 migration, **When** applied to an existing v2 database, **Then** all existing `bundles` and `userWords` data is preserved
- **Given** the `tmEntries` table, **When** entries are stored, **Then** they are indexed on `id` (primary key), `sourceHash` (for exact lookup), and `bundleId` (for bundle-scoped queries)
- **Given** the TM service, **When** operations are performed, **Then** CRUD methods are available: `upsert()`, `findExactMatch()`, `findMatches()`, `getAll()`, `count()`, `deleteByBundleId()`

**Key files:** `db.ts` (Dexie schema v3), new `tm-service.ts`

---

#### TM-5: TM Text Normalization

**As a** developer
**I want** source text normalized consistently before TM storage and lookup
**So that** minor formatting differences don't prevent matches

**Acceptance Criteria:**

- **Given** source text with leading/trailing whitespace, **When** normalized, **Then** whitespace is trimmed
- **Given** source text with multiple consecutive spaces or tabs, **When** normalized, **Then** they collapse to single spaces
- **Given** source text with mixed case, **When** normalized, **Then** it is lowercased
- **Given** source text with Markdown markers (`##`, `**`, `*`, `` ` ``), **When** normalized, **Then** markers are stripped (content preserved)
- **Given** normalized text, **When** hashed, **Then** the same input always produces the same hash (deterministic)
- **Given** two different normalized texts, **When** hashed, **Then** they produce different hashes (collision resistant)

**Key files:** new `text-core/src/tm/normalize.ts`

---

### Should Have

#### TM-6: Eval Harness — Scoring Functions

**As a** developer iterating on prompts and models
**I want** standalone scoring functions for translation quality
**So that** I can measure regressions without running full E2E tests

**Acceptance Criteria:**

- **Given** a translation and a list of expected keywords, **When** `checkKeywords()` runs, **Then** it returns `{ hits: string[], misses: string[] }` with case-insensitive matching
- **Given** a translation and a list of forbidden patterns, **When** `checkForbidden()` runs, **Then** it returns the patterns that were found (case-insensitive)
- **Given** a list of translations, **When** `computeAlupecScore()` runs with an ALUPEC linter, **Then** it returns the percentage (0-100) of translations with zero linting violations

**Key files:** new `text-core/src/eval/score.ts`, new `text-core/src/eval/types.ts`

---

#### TM-7: Eval Harness — Golden Pairs Runner

**As a** developer
**I want** a CI-runnable eval suite that tests translations against golden pairs
**So that** I can detect quality regressions when prompts or models change

**Acceptance Criteria:**

- **Given** the eval runner, **When** it executes, **Then** for each golden pair it: calls the prompt builders directly (no HTTP), invokes the LLM via Vercel AI SDK, runs the ALUPEC linter on the result, and produces an `EvalResult`
- **Given** the eval results, **When** all pairs are evaluated, **Then** an `EvalSummary` is produced with: total pairs, passed/failed counts, ALUPEC compliance score (%), and average duration per pair
- **Given** the eval suite, **When** run via `pnpm eval`, **Then** it uses a separate vitest config with longer timeouts (not mixed into `pnpm test`)
- **Given** the golden pairs file, **When** reviewed, **Then** it contains at least 10 pairs covering: greetings, number preservation, glossary terms, ALUPEC digraphs, Markdown preservation, and multi-sentence paragraphs
- **Given** the existing 5 pairs in `e2e/llm-regression/golden-pairs.json`, **When** the eval harness is built, **Then** the E2E Playwright test continues unchanged (eval harness is complementary, not a replacement)

**Key files:** new `skrebe-web/src/eval/runner.ts`, new `skrebe-web/src/eval/eval.test.ts`, new `skrebe-web/vitest.eval.config.ts`, new `skrebe-web/src/eval/golden-pairs.json`

---

### Could Have

#### TM-8: TM Segment Indicator in Editor

**As a** translator
**I want** a visual indicator on source segments that have TM matches
**So that** I know which paragraphs already have approved translations available

**Acceptance Criteria:**

- **Given** a source segment with a TM match, **When** the editor renders, **Then** a small icon (e.g., memory/database icon) appears in the gutter next to that paragraph
- **Given** I click the TM indicator, **When** the popover opens, **Then** I see the matched target text, the source bundle name, and an "Apply" button
- **Given** I click "Apply", **When** the action completes, **Then** the matched target text replaces the corresponding target paragraph and the segment status is set to `'edited'`

**Key files:** editor page, `useTMSuggestions.ts`, CodeMirror gutter integration

---

#### TM-9: TM Management (View and Clear)

**As a** translator
**I want** to view my TM entries and clear them if needed
**So that** I can manage my translation memory

**Acceptance Criteria:**

- **Given** the settings page, **When** I navigate to it, **Then** a "Translation Memory" section shows the total TM entry count
- **Given** the TM section, **When** I click "Clear Translation Memory", **Then** all TM entries are deleted after confirmation
- **Given** TM entries exist, **When** I view the count, **Then** it reflects the actual number of entries in IndexedDB

**Key files:** settings page, `tm-service.ts`

---

## Priority Summary

| Priority | Story                               | Effort | Impact                                    |
| -------- | ----------------------------------- | ------ | ----------------------------------------- |
| Must     | TM-1: Entry creation from approvals | S      | High — starts the data flywheel           |
| Must     | TM-2: Exact-match lookup            | S      | High — core TM value proposition          |
| Must     | TM-3: Suggestions integration       | XS     | High — makes TM visible to users          |
| Must     | TM-4: Data model and storage        | S      | High — infrastructure prerequisite        |
| Must     | TM-5: Text normalization            | S      | High — match quality depends on it        |
| Should   | TM-6: Eval scoring functions        | S      | Medium — enables quality measurement      |
| Should   | TM-7: Golden pairs runner           | M      | Medium — CI-runnable regression detection |
| Could    | TM-8: TM segment indicator          | M      | Medium — UX for discovering TM matches    |
| Could    | TM-9: TM management                 | S      | Low — settings page addition              |

## Suggested Implementation Order

**PR 1: Translation Memory Core (Must Have — TM-4, TM-5, TM-1, TM-2, TM-3)**

1. TM-5 (normalization) + TM-4 (data model/storage) — prerequisites
2. TM-1 (entry creation from approvals) — population
3. TM-2 (exact-match lookup) — retrieval
4. TM-3 (suggestions integration) — type plumbing

**PR 2: Eval Harness (Should Have — TM-6, TM-7)**

1. TM-6 (scoring functions) — pure logic
2. TM-7 (golden pairs runner) — LLM-dependent eval

**PR 3: TM UX (Could Have — TM-8, TM-9)**

1. TM-8 (segment indicator) — editor integration
2. TM-9 (management) — settings page
