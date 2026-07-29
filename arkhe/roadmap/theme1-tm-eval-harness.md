# Theme 1: Translation Memory + Eval Harness

> **Status: SHIPPED (2026-05-04)** — historical record. All phases (1A, 2, 3, 5, 6) and Phase E (eval harness) are merged on `main` via PRs [#35](../../../pull/35), [#38](../../../pull/38), [#39](../../../pull/39), [#41](../../../pull/41), and follow-up commits through May 2026. The implementation is complete; this file is preserved for context, design rationale, and traceability. New TM-related work should land via fresh specs/RFCs, not by amending this plan.

## Context

Skrebe's MVP is complete (Phases 0-3f). The next strategic milestone on Track A is Translation Memory: reuse human-approved translations instead of generating fresh LLM drafts for every segment. Every approved translation is valuable for a low-resource language like Kriolu and should be stored, searchable, and portable.

**Decisions:**

- Tokenizer normalization first, then TM — full tokenizer pipeline deferred to before fuzzy matching
- Full three-layer storage: IndexedDB (global TM) + bundle snapshot (.papia.json) + TMX export
- Word-level edit distance for fuzzy matching (industry standard), 75% minimum threshold
- Eval harness included but decoupled: ships as a parallel PR with zero TM dependency
- Language tag: `kea` (ISO 639-3 for Kabuverdianu). Note: `cpv` is an ISO 3166-1 country code for Cabo Verde, NOT a language code.
- TM integrates at the translation flow level (pre-translate substitution), not the annotation popover

**Research-backed architecture decisions:**

- **Alignment**: Positional alignment (source paragraph N ↔ target paragraph N) is industry-standard. All major CAT tools (Trados, memoQ, OmegaT, MateCat) prevent mismatches architecturally by locking the source side. Skrebe's free-text editor uses a softer approach: skip TM ingestion + warn when paragraph counts differ.
- **TM format**: TMX 1.4b is the universal TM interchange format. No CAT tool embeds TM in documents — TM is always a separate queryable resource. Bundle snapshots contain a _snapshot of used entries_, not a full TM.
- **Fuzzy matching**: Industry standard is word-level edit distance with bands (100% / 95-99% / 85-94% / 75-84%). Minimum threshold: 75%.
- **Sources**: XLIFF 1.2/2.1 (OASIS), TMX 1.4b (LISA OSCAR), OmegaT/memoQ/MateCat/Trados documentation

### Changes from v1

This is a revision of the original plan, incorporating findings from a deep architectural review against the actual codebase:

| #   | Finding                                                                   | Change                                                                                                    |
| --- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| 1   | TM suggestions can't surface in the annotation-centric suggestion popover | Replaced with pre-translate substitution in `translateWithTM()`                                           |
| 2   | TM ingestion should be event-driven, not reactive                         | `useTMIngestion` now exposes `handleApproval()` / `handleUnapproval()` called from `handleReviewEvent`    |
| 3   | Full tokenizer pipeline over-invested for TM MVP                          | Split: `normalizeText` ships first (Phase 1A), rest deferred to Phase 5 before fuzzy matching             |
| 4   | Bundle version bump unnecessary for an additive optional field            | No version bump — `translationMemory?: TMEntry[]` added as optional field, `BUNDLE_VERSION` stays `'0.2'` |
| 5   | `cpv` is a country code, not ISO 639-3                                    | Fixed to `kea` throughout                                                                                 |
| 6   | Missing: TM ranking, unapproval handling, translate intercept design      | Added TM ranking (updatedAt desc), unapproval deletion, `translateWithTM()` function spec                 |
| 7   | Eval harness has zero TM dependency                                       | Decoupled as parallel Phase E                                                                             |

---

## Phase 1A: Text Normalization (Sprint 1)

**Create** `packages/text-core/src/tokenizer/normalize.ts`

```typescript
normalizeText(input: string): string
```

- Smart quotes → straight quotes (`\u201C`/`\u201D` → `"`, `\u2018`/`\u2019` → `'`)
- Multi-space → single space (preserve `\n`)
- `\r\n` and `\r` → `\n`, trim trailing whitespace per line
- NFC Unicode normalization (consistent diacritical marks — important for ALUPEC)
- Must be idempotent: `normalizeText(normalizeText(x)) === normalizeText(x)`

**Create** `packages/text-core/src/tokenizer/normalize.test.ts`
**Create** `packages/text-core/src/tokenizer/index.ts` — barrel export (minimal: just normalize)
**Modify** `packages/text-core/src/index.ts` — add tokenizer exports

### Phase 1A Deliverable

`normalizeText()` available in `@papia/text-core`. Unblocks TM ingestion and lookup. Pure function, no UI, no DB changes.

---

## Phase 2: TM Data Layer (Sprint 1)

### 2A: TM Types

**Create** `packages/text-core/src/tm/types.ts`

```typescript
interface TMEntry {
  id: string; // nanoid
  sourceText: string; // Original source (English)
  targetText: string; // Original target (Kriolu)
  sourceNormalized: string; // Normalized source for lookup
  confidence: number; // 0.0-1.0 (1.0 = human-approved)
  approved: boolean;
  bundleId: string; // Origin document
  segmentId?: string; // Origin segment (for unapproval lookup)
  createdAt: string; // ISO 8601
  updatedAt: string;
  sourceLanguage: string; // "en"
  targetLanguage: string; // "kea"
}
```

**Create** `packages/text-core/src/tm/index.ts`, update `packages/text-core/src/index.ts`

### 2B: Dexie Schema v5

**Modify** `packages/skrebe-web/src/lib/storage/db.ts`

- Add `translationMemory` table: `'id, sourceNormalized, bundleId, [bundleId+segmentId], createdAt, updatedAt'`
- Re-declare ALL existing tables in v5 (critical Dexie pattern: bundles, userWords, globalGlossary, wordCorrections)
- Compound index `[bundleId+segmentId]` enables unapproval lookup

### 2C: TM Service

**Create** `packages/skrebe-web/src/lib/storage/translation-memory.ts`

Follow `UserWordService` pattern (most complete existing service):

- `upsert(entry)` — dedup by `sourceNormalized + bundleId`; different bundles keep separate entries
- `findExact(sourceNormalized)` — indexed lookup, **sorted by `updatedAt` descending** (most recent wins)
- `getAll()` — for fuzzy search (load into memory)
- `getByBundle(bundleId)` — for bundle export snapshot
- `findBySegment(bundleId, segmentId)` — compound key lookup for unapproval
- `bulkImport(entries)` — for bundle import merge
- `delete(id)`, `deleteBySegment(bundleId, segmentId)`, `count()`

**Create** `packages/skrebe-web/src/lib/storage/translation-memory.test.ts`

Tests should cover: upsert dedup, findExact ranking (most recent first), findBySegment for unapproval, bulkImport merge, count.

### 2D: Ingestion Hook

**Create** `packages/skrebe-web/src/hooks/useTMIngestion.ts`

```typescript
interface UseTMIngestionResult {
  /** Call from handleReviewEvent when type === 'approved' */
  handleApproval: (segmentId: string) => void;
  /** Call when unapproving a segment — removes TM entry */
  handleUnapproval: (segmentId: string) => void;
  /** False when source/target paragraph counts differ */
  isAligned: boolean;
}

function useTMIngestion(bundle: DocumentBundle | null): UseTMIngestionResult;
```

**Event-driven design** (not reactive — avoids fragile segment diffing):

`handleApproval(segmentId)`:

1. Derive source paragraphs via `deriveSegments(bundle.source.text)`
2. Derive target paragraphs via `deriveSegments(bundle.target.text)`
3. **Guard: paragraph count must match** — if counts differ, skip TM ingestion and log a console warning. Matches industry practice (XTM: "cells without a counterpart are ignored").
4. Find the segment's position index within `bundle.target.segments` by ID (this is the paragraph index — segments are 1:1 with paragraphs from `deriveSegments`)
5. Use that position index to find the corresponding source paragraph (positional alignment)
6. Normalize both source and target with `normalizeText()` from the tokenizer
7. Call `TranslationMemoryService.upsert()` with the source-target pair, `segmentId`, and `bundleId`

`handleUnapproval(segmentId)`:

1. Call `TranslationMemoryService.deleteBySegment(bundle.meta.id, segmentId)` to remove the TM entry created on approval

`isAligned`:

- Computed reactively: `deriveSegments(source).length === deriveSegments(target).length`
- Drives the paragraph mismatch warning UI

**Wiring in editor page** (`packages/skrebe-web/src/app/editor/[id]/page.tsx`):

```typescript
const tmIngestion = useTMIngestion(bundle);

const handleReviewEvent = useCallback(
  (event) => {
    setBundle((prev) => addReviewEvent(prev, event));
    if (event.type === "approved" && event.segmentId) {
      tmIngestion.handleApproval(event.segmentId);
    }
  },
  [tmIngestion]
);

// Wire unapproval into useSegments callback or directly:
const handleUnapproveSegment = useCallback(
  (id: string) => {
    unapproveSegment(id);
    tmIngestion.handleUnapproval(id);
  },
  [unapproveSegment, tmIngestion]
);
```

**Why event-driven**: `approveSegment()` in `useSegments` already calls `onReviewEvent({ type: 'approved', segmentId })`. Hooking into this existing event flow is explicit, synchronous, handles batch approvals naturally, and avoids the fragile `useEffect` + `prevRef` diffing pattern.

**Why positional alignment is correct**: Research confirms all major CAT tools (Trados, memoQ, OmegaT, MateCat) enforce 1:1 source-target alignment architecturally by locking the source side. Skrebe's free-text editor can't lock the source, so we use the softer guard: skip + warn on count mismatch. This is safe because Skrebe's workflow (paste English, translate, edit Kriolu) naturally preserves paragraph structure.

**Future enhancement** (not in this plan): Add optional `sourceSegmentId` to the `Segment` type for explicit alignment. This would require deriving source segments at import time and linking them when translation is triggered. Deferred to a future spec.

### 2E: Paragraph Mismatch Warning

**Modify** `packages/skrebe-web/src/app/editor/[id]/page.tsx`

- When `tmIngestion.isAligned === false`, show a subtle inline warning near the segment approval UI: "Source and target have different paragraph counts — TM will not record approvals until aligned."
- This makes the implicit alignment contract explicit to the user.

### Phase 2 Deliverable

TM table in IndexedDB. Approving a segment silently stores the source-target pair. Unapproving removes it. Paragraph mismatch warning prevents silent TM corruption.

---

## Phase 3: TM Lookup + Pre-Translate (Sprint 2)

### 3A: TM Lookup (Exact)

**Create** `packages/text-core/src/tm/lookup.ts`

```typescript
interface TMLookupResult {
  entry: TMEntry;
  matchType: 'exact' | 'fuzzy';
  score: number;
  band: '100%' | '95-99%' | '85-94%' | '75-84%';
}
tmLookupExact(query: string, entries: TMEntry[]): TMLookupResult[]
```

Pure function — no Dexie dependency. Returns results sorted by `entry.updatedAt` descending (most recent first). First result is the "best" match for pre-translate.

### 3B: Extend SuggestionSource (for future use)

**Modify** `packages/text-core/src/annotations.ts`

- Add `'tm'` to `SuggestionSource` union type

**Modify** `packages/skrebe-web/src/hooks/useSuggestions.ts`

- Add `tm: 4` to `SOURCE_PRIORITY` (highest — human-approved)

Note: This prepares the type system for a future per-segment TM indicator UI, but is NOT the primary integration surface. TM matches are surfaced via pre-translate substitution (3C-3D below), not the annotation popover.

### 3C: TM-Aware Translation Service

**Create** `packages/skrebe-web/src/services/translateWithTM.ts`

```typescript
import { deriveSegments } from "@papia/text-core";
import { normalizeText } from "@papia/text-core";
import { tmLookupExact } from "@papia/text-core";
import {
  translateToKriolu,
  type TranslateOptions,
  type TranslationResult,
} from "./translationService";
import type { TMEntry } from "@papia/text-core";
import type { Variant } from "@/types";

interface TMTranslationResult extends TranslationResult {
  tmHits: number; // Paragraphs resolved from TM
  llmHits: number; // Paragraphs sent to LLM
  totalParagraphs: number;
}

async function translateWithTM(
  sourceText: string,
  variant: Variant,
  tmEntries: TMEntry[],
  options?: TranslateOptions
): Promise<TMTranslationResult>;
```

**Algorithm:**

1. Derive source paragraphs via `deriveSegments(sourceText)`
2. For each paragraph, normalize with `normalizeText()` and look up in TM via `tmLookupExact()`
3. Paragraphs with exact TM matches: use `matches[0].entry.targetText` directly
4. Paragraphs with no TM match: collect into a batch
5. Send only unmatched paragraphs to `translateToKriolu()` as a single API call (joined with `\n\n`)
6. Split the LLM response via `deriveSegments()` and map back to the original paragraph indices
7. Stitch all results together in original paragraph order, joined with `\n\n`
8. Return with `provider: tmHits === totalParagraphs ? 'tm' : 'hybrid'`

**Edge cases:**

- If TM covers all paragraphs → skip LLM call entirely (pure TM translation, free)
- If TM covers zero paragraphs → falls through to regular `translateToKriolu()` (no behavior change)
- If LLM returns fewer paragraphs than sent → pad with empty strings (defensive)

**Quality checks**: TM-supplied text goes through `onTargetChange()` like any translation result, so the ALUPEC linter and glossary checks run automatically on the combined output. No special handling needed.

### 3D: Editor Integration

**Modify** `packages/skrebe-web/src/components/EditorView.tsx`

- Import `translateWithTM` and `TranslationMemoryService`
- In `handleTranslate`:
  - Load TM entries via `TranslationMemoryService.getAll()`
  - If entries exist, call `translateWithTM(sourceText, variant, entries, options)` instead of `translateToKriolu()`
  - If no entries, fall back to `translateToKriolu()` (identical to current behavior)
- Optionally show a toast: "Translated: 3 from memory, 2 from AI"

**Modify** `packages/skrebe-web/src/app/editor/[id]/page.tsx`

- Wire `useTMIngestion(bundle)` — connect `handleApproval`/`handleUnapproval` to review events and segment actions (see Phase 2D wiring)

### Phase 3 Deliverable

TM pre-translate: exact matches from approved segments bypass LLM. Event-driven ingestion on approval, deletion on unapproval. Users see TM savings reflected in translation results. Quality checks still run on all output.

---

## Phase E: Eval Harness (PARALLEL — No TM Dependency)

This phase has zero dependency on TM and can ship as a separate PR at any time.

### E1: Expanded Golden Pairs

**Modify** `packages/skrebe-web/e2e/llm-regression/golden-pairs.json`

- Expand from 5 to 12-15 pairs covering: plurals, TMA markers, negation, multi-sentence, possessives, questions, past tense, glossary enforcement, markdown, idioms

### E2: ALUPEC Compliance Score

**Create** `packages/text-core/src/eval/alupec-score.ts`

```typescript
interface ALUPECComplianceResult {
  score: number;           // 0.0-1.0
  violationCount: number;
  wordCount: number;
  ruleBreakdown: Record<string, number>;
}
scoreALUPECCompliance(text: string, options?): ALUPECComplianceResult
```

Uses existing `ALUPECLinter.lint()` internally. Score = `1 - (violations / words)`, clamped [0,1].

**Create** `packages/text-core/src/eval/alupec-score.test.ts`
**Create** `packages/text-core/src/eval/index.ts`

### E3: CI Integration

**Modify** `packages/skrebe-web/e2e/llm-regression.spec.ts`

- Add ALUPEC compliance assertion per golden pair (threshold >= 0.7)

### Phase E Deliverable

12-15 golden pairs with ALUPEC compliance scoring. CI-runnable regression test. Independent of TM — ships when ready.

---

## Phase 5: Full Tokenizer Pipeline (Sprint 3)

Completes the tokenizer foundation from the [tokenizer research doc](../../docs/skrebe/30-research/tokenizer-segmenter.md). Unblocks fuzzy matching in Phase 6. All functions are pure, analysis-only, and live in `packages/text-core/src/tokenizer/`.

### 5A: Sentence Segmentation (TOK-002)

**Create** `packages/text-core/src/tokenizer/segment-sentences.ts`

```typescript
interface SentenceInfo {
  index: number;   // Zero-based within paragraph
  text: string;    // Sentence text (trimmed)
  start: number;   // Char offset in original text
  end: number;     // Exclusive
}

segmentSentences(text: string): SentenceInfo[]
```

- Split on `.` `!` `?` followed by whitespace or end-of-string
- Handle abbreviations: `Sr.`, `Sra.`, `Dr.`, `etc.`, `ex.`, `p.`, `fig.`
- Handle numbers with decimals: `3.14`, `25.000`
- Handle ellipses: `...` is a single boundary, not three
- Handle multiple consecutive end punctuation: `?!` is one boundary
- No final punctuation → treat entire input as one sentence (common in Kriolu titles)
- Composes with existing `deriveSegments()`: `paragraphs.flatMap(p => segmentSentences(p.text))` (adjust offsets by `p.start`)

**Create** `packages/text-core/src/tokenizer/segment-sentences.test.ts`

### 5B: Word Tokenization (TOK-002 extension)

**Create** `packages/text-core/src/tokenizer/tokenize-words.ts`

```typescript
interface Token {
  text: string;
  start: number;   // Char offset in original text
  end: number;     // Exclusive
  type: 'word' | 'punctuation' | 'phrase';
}

tokenizeWords(text: string): Token[]
```

- Split on whitespace within sentences
- Classify tokens: words vs. punctuation (detach trailing/leading punctuation from words)
- Preserve character offsets relative to input
- This is the naive baseline — step 5C refines it

**Create** `packages/text-core/src/tokenizer/tokenize-words.test.ts`

### 5C: Multi-Word Expression Detection (TOK-003)

**Create** `packages/text-core/src/tokenizer/phrases.ts`

```typescript
/** Known Kriolu multi-word expressions */
const MWE_LIST: string[] = [
  'pa modi',    // "because"
  'dja ki',     // "since"
  'pa ki',      // "so that"
  'txeu bes',   // "many times"
  'sta ta',     // progressive marker (Barlavento)
  'sa ta',      // progressive marker (informal)
];

detectPhrases(tokens: Token[]): Token[]
```

- Scan adjacent word tokens against the MWE list
- Merge matching sequences into a single token with `type: 'phrase'`
- Maintain correct `start`/`end` offsets (span from first token start to last token end)
- Safety: don't merge across sentence boundaries
- MWE list is hardcoded initially, extensible later from wordlist/glossary/TM

**Create** `packages/text-core/src/tokenizer/phrases.test.ts`

Test: `"N ta bai kasa pa modi N ten trabadju."` produces `pa modi` as a single `phrase` token.

### 5D: Full Pipeline + Token Metadata (Step 5)

**Create** `packages/text-core/src/tokenizer/pipeline.ts`

```typescript
interface TokenizeResult {
  sentences: SentenceInfo[];
  tokens: Token[];
}

tokenize(text: string): TokenizeResult
```

Orchestrates: normalize → segment sentences → tokenize words → detect phrases → return combined result. This is the main entry point for downstream consumers (linter, TM fuzzy, knowledge graph).

**Create** `packages/text-core/src/tokenizer/pipeline.test.ts`

### 5E: Module Wiring

**Modify** `packages/text-core/src/tokenizer/index.ts` — extend barrel export with all new functions and types
**Modify** `packages/text-core/src/index.ts` — add extended tokenizer exports

### Phase 5 Deliverable

Full tokenizer pipeline (5 steps) with complete test coverage in `@papia/text-core`. Pure functions, no UI, no DB changes. Available to Skrebe, ASR, and future packages. Unblocks fuzzy matching.

---

## Phase 6: Fuzzy Matching + Export (Sprint 4)

### 6A: Word-Level Edit Distance

**Create** `packages/text-core/src/tm/fuzzy.ts`

```typescript
tmLookupFuzzy(query: string, entries: TMEntry[], options?: { threshold?: number; maxResults?: number }): TMLookupResult[]
```

- Tokenize query and candidates into words using `tokenizeWords()` from Phase 5
- Compute word-level edit distance: `similarity = 1 - (edit_ops / max(words_a, words_b))`
- Filter >= 75%, sort descending
- Display bands: 100% / 95-99% / 85-94% / 75-84%

**Create** `packages/text-core/src/tm/fuzzy.test.ts`

- Exact -> 1.0, punctuation diff -> >0.95, one-word change -> 0.8-0.9, different text -> <0.3
- Benchmark: 10K entries under 100ms

### 6B: Unified Lookup

**Modify** `packages/text-core/src/tm/lookup.ts`

- `tmLookup()` — exact first, then fuzzy if no exact match
- Fuzzy confidence: `entry.confidence * fuzzyScore`

### 6C: Bundle Snapshot Export

**Modify** `packages/text-core/src/bundle/types.ts`

- Add optional `translationMemory?: TMEntry[]` to `DocumentBundle`
- **No version bump** — `BUNDLE_VERSION` stays `'0.2'`. This is an additive optional field that does not break existing bundles.

**Modify** export logic in `packages/skrebe-web/src/lib/storage/export.ts`

- On export: include `TranslationMemoryService.getByBundle(bundleId)` as snapshot if non-empty
- On import: if `bundle.translationMemory` is present, merge into local TM via `bulkImport()`

### 6D: TMX Export

**Create** `packages/skrebe-web/src/lib/storage/tmx-export.ts`

```typescript
exportTMX(): Promise<void>  // Downloads skrebe-tm-en-kea.tmx
importTMX(file: File): Promise<number>  // Returns count of imported entries
```

- TMX 1.4b XML format
- Language tags: `en` (source), `kea` (target, ISO 639-3 for Kabuverdianu)
- `<prop type="x-orthography">ALUPEC</prop>` on each TU

### 6E: Fuzzy Pre-Translate

**Modify** `packages/skrebe-web/src/services/translateWithTM.ts`

- Extend `translateWithTM()` to use `tmLookup()` (unified: exact + fuzzy) instead of `tmLookupExact()` only
- Fuzzy matches (score >= 85%) can be used as pre-translate, but with lower confidence — consider including them as context in the LLM prompt rather than direct substitution
- Exact matches still bypass LLM; fuzzy matches are best-effort

### 6F: Settings UI for TM

**Modify** `packages/skrebe-web/src/components/Settings/SettingsPage.tsx`

- Add "Translation Memory" section: entry count, fuzzy threshold slider (75-100%), export TMX button, import TMX button, clear TM button

### Phase 6 Deliverable

Fuzzy matching with industry-standard bands. TM entries in .papia.json exports. TMX export/import for professional tool interop. Settings UI for TM management.

---

## PR Sequence

```
PR 1:  Phase 1A — normalizeText (3 new files, 1 modified)
PR 2:  Phase 2A-2C — TM types + Dexie v5 + TM service (4 new files, 2 modified)
PR 3:  Phase 2D-2E — TM ingestion + mismatch warning (1 new file, 1 modified)
PR 4:  Phase 3A-3D — TM lookup + pre-translate + editor integration (2 new files, 4 modified)
PR E:  Phase E — Eval harness [PARALLEL, no TM dependency] (3 new files, 3 modified)
PR 5:  Phase 5 — Full tokenizer pipeline (8 new files, 2 modified)
PR 6:  Phase 6A-6F — Fuzzy matching + export + settings (3 new files, 5 modified)
```

**High-risk commits requiring extra care:**

1. **Phase 2B (Dexie v5)**: If tables are not re-declared correctly, the app won't load. Add a dedicated migration test.
2. **Phase 3D (editor integration)**: The editor page is 1200+ lines. TM hooks could cause re-render storms. Wire carefully, test manually.
3. **Phase 6C (bundle export change)**: Verify round-trip: export v0.2 bundle → import → re-export → compare.

---

## File Inventory

### New Files (24)

| File                                                             | Phase |
| ---------------------------------------------------------------- | ----- |
| `packages/text-core/src/tokenizer/normalize.ts`                  | 1A    |
| `packages/text-core/src/tokenizer/normalize.test.ts`             | 1A    |
| `packages/text-core/src/tokenizer/index.ts`                      | 1A    |
| `packages/text-core/src/tm/types.ts`                             | 2A    |
| `packages/text-core/src/tm/index.ts`                             | 2A    |
| `packages/skrebe-web/src/lib/storage/translation-memory.ts`      | 2C    |
| `packages/skrebe-web/src/lib/storage/translation-memory.test.ts` | 2C    |
| `packages/skrebe-web/src/hooks/useTMIngestion.ts`                | 2D    |
| `packages/text-core/src/tm/lookup.ts`                            | 3A    |
| `packages/skrebe-web/src/services/translateWithTM.ts`            | 3C    |
| `packages/text-core/src/eval/alupec-score.ts`                    | E2    |
| `packages/text-core/src/eval/alupec-score.test.ts`               | E2    |
| `packages/text-core/src/eval/index.ts`                           | E2    |
| `packages/text-core/src/tokenizer/segment-sentences.ts`          | 5A    |
| `packages/text-core/src/tokenizer/segment-sentences.test.ts`     | 5A    |
| `packages/text-core/src/tokenizer/tokenize-words.ts`             | 5B    |
| `packages/text-core/src/tokenizer/tokenize-words.test.ts`        | 5B    |
| `packages/text-core/src/tokenizer/phrases.ts`                    | 5C    |
| `packages/text-core/src/tokenizer/phrases.test.ts`               | 5C    |
| `packages/text-core/src/tokenizer/pipeline.ts`                   | 5D    |
| `packages/text-core/src/tokenizer/pipeline.test.ts`              | 5D    |
| `packages/text-core/src/tm/fuzzy.ts`                             | 6A    |
| `packages/text-core/src/tm/fuzzy.test.ts`                        | 6A    |
| `packages/skrebe-web/src/lib/storage/tmx-export.ts`              | 6D    |

### Modified Files (12)

| File                                                           | Phase          | Change                                                    |
| -------------------------------------------------------------- | -------------- | --------------------------------------------------------- |
| `packages/text-core/src/index.ts`                              | 1A, 2A, E2, 5E | Export tokenizer, TM types, eval                          |
| `packages/text-core/src/annotations.ts`                        | 3B             | Add `'tm'` to SuggestionSource                            |
| `packages/text-core/src/bundle/types.ts`                       | 6C             | Add optional `translationMemory` field (no version bump)  |
| `packages/skrebe-web/src/lib/storage/db.ts`                    | 2B             | Dexie v5 with `translationMemory` table                   |
| `packages/skrebe-web/src/hooks/useSuggestions.ts`              | 3B             | Add `tm: 4` to SOURCE_PRIORITY                            |
| `packages/skrebe-web/src/components/EditorView.tsx`            | 3D             | Call `translateWithTM()` instead of `translateToKriolu()` |
| `packages/skrebe-web/src/app/editor/[id]/page.tsx`             | 2D, 2E, 3D     | Wire TM ingestion, mismatch warning, TM lookup            |
| `packages/skrebe-web/src/lib/storage/export.ts`                | 6C             | TM snapshot in bundle export/import                       |
| `packages/skrebe-web/e2e/llm-regression/golden-pairs.json`     | E1             | Expand to 12-15 pairs                                     |
| `packages/skrebe-web/e2e/llm-regression.spec.ts`               | E3             | Add ALUPEC compliance check                               |
| `packages/skrebe-web/src/components/Settings/SettingsPage.tsx` | 6F             | TM settings section                                       |
| `packages/text-core/src/tokenizer/index.ts`                    | 5E             | Extend barrel with full tokenizer exports                 |

---

## Reuse Inventory

| Existing                                                                 | Reuse For                                                                                                   |
| ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| `deriveSegments()` in `text-core/src/bundle/segments.ts`                 | Paragraph-level segmentation in ingestion and pre-translate; `SentenceInfo` mirrors `ParagraphInfo` pattern |
| `reconcileSegments()` in same file                                       | Reference for offset tracking and segment ID stability                                                      |
| `UserWordService` in `skrebe-web/src/lib/storage/user-words.ts`          | Service pattern template for `TranslationMemoryService` (most complete existing service)                    |
| `SOURCE_PRIORITY` in `skrebe-web/src/hooks/useSuggestions.ts`            | Extend with `tm: 4` for future unified suggestion panel                                                     |
| `ALUPECLinter.lint()` in `text-core/src/alupec/linter.ts`                | Powers `scoreALUPECCompliance()`                                                                            |
| `translateToKriolu()` in `skrebe-web/src/services/translationService.ts` | Called by `translateWithTM()` for unmatched paragraphs                                                      |
| `handleReviewEvent` in `skrebe-web/src/app/editor/[id]/page.tsx`         | Event-driven trigger for TM ingestion on approval                                                           |

---

## Verification

### Per Phase

- **Phase 1A**: `pnpm test:core` — normalizeText tests pass
- **Phase 2**: `pnpm test:web` — TM service tests pass. Manual: approve a segment, check IndexedDB `translationMemory` table for entry. Unapprove → verify entry deleted.
- **Phase 3**: `pnpm test` — all tests pass. Manual: approve segments in doc A, open doc B with same source text, translate → verify some paragraphs come from TM (toast shows "X from memory"). Run quality checks on result.
- **Phase E**: `pnpm test:core` — ALUPEC compliance tests pass. `pnpm test:llm-regression` — expanded golden pairs pass with compliance >= 0.7.
- **Phase 5**: `pnpm test:core` — all tokenizer tests pass (sentence, word, phrase, pipeline)
- **Phase 6**: `pnpm test` — fuzzy matching tests pass (incl. 10K benchmark). Manual: export .papia.json, verify `translationMemory` field present when entries exist. Export TMX, verify valid XML with `kea` language tag.

### End-to-End Smoke Test

1. Open doc A, paste English text, translate (all paragraphs go to LLM), approve 3 segments
2. Check IndexedDB → 3 TM entries exist
3. Open doc B, paste same English text, translate → 3 paragraphs from TM, rest from LLM. Toast: "Translated: 3 from memory, 2 from AI"
4. Unapprove segment 2 in doc A → TM entry for that segment deleted
5. Paste slightly different English text → fuzzy matches used as context (Phase 6)
6. Export doc A as .papia.json → verify `translationMemory` array present
7. Export TMX → verify valid XML with `xml:lang="kea"`
8. Run `pnpm test:llm-regression` — all 15 pairs pass with ALUPEC compliance >= 0.7

---

## Risks

| Risk                                                                | Mitigation                                                                                                                                           |
| ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Source-target paragraph alignment breaks if paragraph counts differ | Skip TM ingestion + show warning (research-backed: matches XTM "cells without counterpart ignored" approach)                                         |
| TM entry persists after unapproval                                  | `handleUnapproval()` deletes entry via compound key `[bundleId+segmentId]`                                                                           |
| Multiple TM entries for same source (different bundles)             | `findExact()` returns sorted by `updatedAt` desc — most recent wins for pre-translate                                                                |
| Pre-translate stitching produces wrong paragraph order              | Explicit index mapping; defensive padding for LLM paragraph count mismatch                                                                           |
| Fuzzy search too slow at scale                                      | Word-level edit distance is O(n\*m) per candidate; pre-filter by first word or length ratio. Benchmark at 10K. Consider web worker if > 20K entries. |
| Dexie v4 to v5 migration failure                                    | Additive-only change (new table). Re-declare all existing tables. Add dedicated migration test.                                                      |
| LLM golden pair flakiness                                           | Broad `expectedKeywords`, temperature 0.3, goal is catching gross regressions                                                                        |
| MWE list incomplete                                                 | Start with 6 known expressions from research. Extensible list — grows from wordlist/glossary/TM over time.                                           |
| Sentence segmentation edge cases for Kriolu                         | Handle abbreviations, numbers, ellipses. Accept that some Kriolu text lacks final punctuation — treat as single sentence.                            |
| No TM entry management UI                                           | Phase 6F settings page has count + clear. Full TM browser deferred to a future spec.                                                                 |

---

## Deferred (Acknowledged, Not in Scope)

| Feature                                                          | Why Deferred                                                                           | When to Revisit                                                                 |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Per-segment TM indicator in editor gutter                        | Requires new CodeMirror decoration component; pre-translate is sufficient for MVP      | After Phase 6, if users want to see match quality per-segment                   |
| Sentence-level TM entries                                        | Requires sentence alignment (source sentence N ↔ target sentence N), which is unsolved | After tokenizer proves reliable + user feedback on paragraph-level TM hit rates |
| TM entry management UI (browse, edit, delete individual entries) | MVP users can clear all + re-approve; full management is a power-user feature          | When TM exceeds ~100 entries and users report needing fine-grained control      |
| Vector embeddings for semantic fuzzy matching                    | Word-level edit distance sufficient for MVP; embeddings require model hosting          | When fuzzy hit rates plateau and users report missing semantic matches          |
| Web worker for fuzzy search                                      | 10K entries < 100ms synchronous; web worker is premature optimization                  | When TM exceeds 20K entries                                                     |

---

## Research Artifacts

- [`docs/skrebe/30-research/translation-memory-storage.md`](../../docs/skrebe/30-research/translation-memory-storage.md) — TMX format, three-layer architecture, fuzzy bands (note: `cpv` reference in this doc is incorrect, should be `kea`)
- [`docs/skrebe/30-research/segment-alignment.md`](../../docs/skrebe/30-research/segment-alignment.md) — XLIFF model, CAT tool alignment, positional vs ID-based
- [`docs/skrebe/30-research/translation-memory.md`](../../docs/skrebe/30-research/translation-memory.md) — Core TM concept and integration design
- [`docs/skrebe/30-research/tokenizer-segmenter.md`](../../docs/skrebe/30-research/tokenizer-segmenter.md) — Kriolu tokenizer pipeline design
