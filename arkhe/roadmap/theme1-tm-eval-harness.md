# Theme 1: Translation Memory + Eval Harness

## Context

Skrebe's MVP is complete (Phases 0-3f). The next strategic milestone on Track A is Translation Memory: reuse human-approved translations instead of generating fresh LLM drafts for every segment. Every approved translation is valuable for a low-resource language like Kriolu and should be stored, searchable, and portable.

**Decisions:**
- Full tokenizer pipeline first (TOK-001 through TOK-003), then TM — sentence-level segmentation improves TM hit rates
- Full three-layer storage: IndexedDB (global TM) + bundle snapshot (.papia.json) + TMX export
- Word-level edit distance for fuzzy matching (industry standard), 75% minimum threshold
- Eval harness included: expand golden pairs (5→15) + ALUPEC compliance scoring
- Keep `kea` language tag for now (both `kea` and `cpv` are valid ISO 639-3 for Kabuverdianu)

**Research-backed architecture decisions:**
- **Alignment**: Positional alignment (source paragraph N ↔ target paragraph N) is industry-standard. All major CAT tools (Trados, memoQ, OmegaT, MateCat) prevent mismatches architecturally by locking the source side. Skrebe's free-text editor uses a softer approach: skip TM ingestion + warn when paragraph counts differ.
- **TM format**: TMX 1.4b is the universal TM interchange format. No CAT tool embeds TM in documents — TM is always a separate queryable resource. Bundle snapshots contain a *snapshot of used entries*, not a full TM.
- **Fuzzy matching**: Industry standard is word-level edit distance with bands (100% / 95-99% / 85-94% / 75-84%). Minimum threshold: 75%.
- **Sources**: XLIFF 1.2/2.1 (OASIS), TMX 1.4b (LISA OSCAR), OmegaT/memoQ/MateCat/Trados documentation

---

## Phase 1: Tokenizer Foundation (Sprint 1-2)

Full 5-step pipeline from the [tokenizer research doc](../../docs/skrebe/30-research/tokenizer-segmenter.md). All functions are pure (no side effects), analysis-only (do not modify user's document), and live in `packages/text-core/src/tokenizer/`.

### 1A: Text Normalization (TOK-001)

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

### 1B: Sentence Segmentation (TOK-002)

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

### 1C: Word Tokenization (TOK-002 extension)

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
- This is the naive baseline — step 1D refines it

**Create** `packages/text-core/src/tokenizer/tokenize-words.test.ts`

### 1D: Multi-Word Expression Detection (TOK-003)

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

### 1E: Full Pipeline + Token Metadata (Step 5)

**Create** `packages/text-core/src/tokenizer/pipeline.ts`

```typescript
interface TokenizeResult {
  sentences: SentenceInfo[];
  tokens: Token[];
}

tokenize(text: string): TokenizeResult
```

Orchestrates: normalize → segment sentences → tokenize words → detect phrases → return combined result. This is the main entry point for downstream consumers (linter, TM, knowledge graph).

**Create** `packages/text-core/src/tokenizer/pipeline.test.ts`

### 1F: Module Wiring

**Create** `packages/text-core/src/tokenizer/index.ts` — barrel export all functions and types
**Modify** `packages/text-core/src/index.ts` — add tokenizer exports

### Phase 1 Deliverable

Full tokenizer pipeline (5 steps) with complete test coverage in `@papia/text-core`. Pure functions, no UI, no DB changes. Available to Skrebe, ASR, and future packages.

---

## Phase 2: TM Data Layer (Sprint 2)

### 2A: TM Types

**Create** `packages/text-core/src/tm/types.ts`
```typescript
interface TMEntry {
  id: string;                // nanoid
  sourceText: string;        // Original source (English)
  targetText: string;        // Original target (Kriolu)
  sourceNormalized: string;  // Normalized source for lookup
  confidence: number;        // 0.0-1.0 (1.0 = human-approved)
  approved: boolean;
  bundleId: string;          // Origin document
  segmentId?: string;        // Origin segment
  createdAt: string;         // ISO 8601
  updatedAt: string;
  sourceLanguage: string;    // "en"
  targetLanguage: string;    // "kea"
}
```

**Create** `packages/text-core/src/tm/index.ts`, update `packages/text-core/src/index.ts`

### 2B: Dexie Schema v5

**Modify** `packages/skrebe-web/src/lib/storage/db.ts`
- Add `translationMemory` table: `'id, sourceNormalized, bundleId, createdAt, updatedAt'`
- Re-declare ALL existing tables in v5 (critical Dexie pattern)

### 2C: TM Service

**Create** `packages/skrebe-web/src/lib/storage/translation-memory.ts`

Follow `GlobalGlossaryService` pattern:
- `upsert(entry)` — dedup by `sourceNormalized + bundleId`; different bundles keep separate entries
- `findExact(sourceNormalized)` — indexed lookup
- `getAll()` — for fuzzy search (load into memory)
- `getByBundle(bundleId)` — for bundle export snapshot
- `bulkImport(entries)` — for bundle import merge
- `delete(id)`, `count()`

**Create** `packages/skrebe-web/src/lib/storage/translation-memory.test.ts`

### 2D: Ingestion Hook

**Create** `packages/skrebe-web/src/hooks/useTMIngestion.ts`

```typescript
interface UseTMIngestionOptions {
  bundle: DocumentBundle | null;
  segments: SegmentWithPosition[];  // from useSegments
}
```

**Alignment strategy** (research-backed — matches industry CAT tool practice):

1. When a segment's status transitions to `'approved'`:
   - Derive source paragraphs via `deriveSegments(bundle.source.text)`
   - Derive target paragraphs via `deriveSegments(bundle.target.text)`
2. **Guard: paragraph count must match** — if counts differ, skip TM ingestion entirely and emit a console warning. This matches industry practice (XTM: "cells without a counterpart are ignored").
3. Use the segment's `paragraphIndex` to find the corresponding source paragraph (positional alignment)
4. Normalize both source and target with `normalizeText()` from the tokenizer
5. If the paragraph contains multiple sentences (via `segmentSentences()`), store as one TM entry at paragraph level for now. Sentence-level TM entries are a future enhancement when sentence alignment is solved.
6. Call `TranslationMemoryService.upsert()` with the source-target pair

**Why positional alignment is correct**: Research confirms all major CAT tools (Trados, memoQ, OmegaT, MateCat) enforce 1:1 source-target alignment architecturally by locking the source side. Skrebe's free-text editor can't lock the source, so we use the softer guard: skip + warn on count mismatch. This is safe because Skrebe's workflow (paste English, translate, edit Kriolu) naturally preserves paragraph structure.

**Future enhancement** (not in this plan): Add optional `sourceSegmentId` to the `Segment` type for explicit alignment. This would require deriving source segments at import time and linking them when translation is triggered. Deferred to a future spec.

### 2E: Paragraph Mismatch Warning

**Modify** `packages/skrebe-web/src/app/editor/[id]/page.tsx`
- When source and target paragraph counts differ, show a subtle inline warning near the segment approval UI: "Source and target have different paragraph counts — TM will not record approvals until aligned."
- This makes the implicit alignment contract explicit to the user.

### Phase 2 Deliverable
TM table in IndexedDB. Approving a segment silently stores the source-target pair. Paragraph mismatch warning prevents silent TM corruption.

---

## Phase 3: TM Lookup + Eval Harness (Sprint 3)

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
Pure function — no Dexie dependency.

### 3B: Extend SuggestionSource

**Modify** `packages/text-core/src/annotations.ts`
- Add `'tm'` to `SuggestionSource` union type

**Modify** `packages/skrebe-web/src/hooks/useSuggestions.ts`
- Add `tm: 4` to `SOURCE_PRIORITY` (highest — human-approved)

### 3C: TM Suggestion Hook

**Create** `packages/skrebe-web/src/hooks/useTMSuggestions.ts`
- Loads all TM entries into memory on mount (up to 10K is small)
- `getTMCandidates(sourceParagraphText)` → `SuggestionCandidate[]` with `source: 'tm'`

### 3D: Editor Integration

**Modify** `packages/skrebe-web/src/app/editor/[id]/page.tsx`
- Wire `useTMIngestion({ bundle, segments })`
- Wire `useTMSuggestions({ sourceText, bundle })`
- Before calling `/api/translate`, check TM for exact matches per source paragraph
- TM matches appear in the existing suggestion popover (no new UI component)

### 3E: Eval Harness — Expanded Golden Pairs

**Modify** `packages/skrebe-web/e2e/llm-regression/golden-pairs.json`
- Expand from 5 to 12-15 pairs covering: plurals, TMA markers, negation, multi-sentence, possessives, questions, past tense, glossary enforcement, markdown, idioms

### 3F: Eval Harness — ALUPEC Compliance Score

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

### 3G: Eval — CI Integration

**Modify** `packages/skrebe-web/e2e/llm-regression.spec.ts`
- Add ALUPEC compliance assertion per golden pair (threshold >= 0.7)

### Phase 3 Deliverable
TM exact-match lookup in suggestion popover. 12-15 golden pairs with ALUPEC compliance scoring. CI-runnable regression test.

---

## Phase 4: Fuzzy Matching + Export (Sprint 4)

### 4A: Word-Level Edit Distance

**Create** `packages/text-core/src/tm/fuzzy.ts`
```typescript
tmLookupFuzzy(query: string, entries: TMEntry[], options?: { threshold?: number; maxResults?: number }): TMLookupResult[]
```
- Tokenize query and candidates into words
- Compute word-level edit distance: `similarity = 1 - (edit_ops / max(words_a, words_b))`
- Filter >= 75%, sort descending
- Display bands: 100% / 95-99% / 85-94% / 75-84%

**Create** `packages/text-core/src/tm/fuzzy.test.ts`
- Exact -> 1.0, punctuation diff -> >0.95, one-word change -> 0.8-0.9, different text -> <0.3
- Benchmark: 10K entries under 100ms

### 4B: Unified Lookup

**Modify** `packages/text-core/src/tm/lookup.ts`
- `tmLookup()` — exact first, then fuzzy if no exact match
- Fuzzy confidence: `entry.confidence * fuzzyScore`

### 4C: Bundle Snapshot Export

**Modify** `packages/text-core/src/bundle/types.ts`
- Add optional `translationMemory?: TMEntry[]` to `DocumentBundle`

**Modify** `packages/text-core/src/bundle/constants.ts` — bump to `0.3`
**Modify** bundle validation — accept v0.2 and v0.3 (backward compatible)

**Modify** export logic in `packages/skrebe-web/src/lib/storage/export.ts`
- On export: include `TranslationMemoryService.getByBundle(bundleId)` as snapshot
- On import: merge `bundle.translationMemory` into local TM via `bulkImport()`

### 4D: TMX Export

**Create** `packages/skrebe-web/src/lib/storage/tmx-export.ts`
```typescript
exportTMX(): Promise<void>  // Downloads skrebe-tm-en-cpv.tmx
importTMX(file: File): Promise<number>  // Returns count of imported entries
```
- TMX 1.4b XML format
- Language tags: `en` (source), `cpv` (target, ISO 639-3 for Kriolu)
- `<prop type="x-orthography">ALUPEC</prop>` on each TU

### 4E: Settings UI for TM

**Modify** `packages/skrebe-web/src/components/Settings/SettingsPage.tsx`
- Add "Translation Memory" section: entry count, fuzzy threshold slider (75-100%), export TMX button, import TMX button, clear TM button

### Phase 4 Deliverable
Fuzzy matching with industry-standard bands. TM entries in .papia.json exports. TMX export/import for professional tool interop. Settings UI for TM management.

---

## File Inventory

### New Files (22)
| File | Phase |
|------|-------|
| `packages/text-core/src/tokenizer/normalize.ts` | 1A |
| `packages/text-core/src/tokenizer/normalize.test.ts` | 1A |
| `packages/text-core/src/tokenizer/segment-sentences.ts` | 1B |
| `packages/text-core/src/tokenizer/segment-sentences.test.ts` | 1B |
| `packages/text-core/src/tokenizer/tokenize-words.ts` | 1C |
| `packages/text-core/src/tokenizer/tokenize-words.test.ts` | 1C |
| `packages/text-core/src/tokenizer/phrases.ts` | 1D |
| `packages/text-core/src/tokenizer/phrases.test.ts` | 1D |
| `packages/text-core/src/tokenizer/pipeline.ts` | 1E |
| `packages/text-core/src/tokenizer/pipeline.test.ts` | 1E |
| `packages/text-core/src/tokenizer/index.ts` | 1F |
| `packages/text-core/src/tm/types.ts` | 2A |
| `packages/text-core/src/tm/index.ts` | 2A |
| `packages/text-core/src/tm/lookup.ts` | 3A |
| `packages/text-core/src/tm/fuzzy.ts` | 4A |
| `packages/text-core/src/tm/fuzzy.test.ts` | 4A |
| `packages/text-core/src/eval/alupec-score.ts` | 3F |
| `packages/text-core/src/eval/alupec-score.test.ts` | 3F |
| `packages/text-core/src/eval/index.ts` | 3F |
| `packages/skrebe-web/src/lib/storage/translation-memory.ts` | 2C |
| `packages/skrebe-web/src/hooks/useTMIngestion.ts` | 2D |
| `packages/skrebe-web/src/hooks/useTMSuggestions.ts` | 3C |
| `packages/skrebe-web/src/lib/storage/tmx-export.ts` | 4D |

### Modified Files (11)
| File | Phase | Change |
|------|-------|--------|
| `packages/text-core/src/index.ts` | 1C, 2A, 3F | Export tokenizer, TM types, eval |
| `packages/text-core/src/annotations.ts` | 3B | Add `'tm'` to SuggestionSource |
| `packages/text-core/src/bundle/types.ts` | 4C | Add optional `translationMemory` field |
| `packages/text-core/src/bundle/constants.ts` | 4C | Bump version to 0.3 |
| `packages/skrebe-web/src/lib/storage/db.ts` | 2B | Dexie v5 with `translationMemory` table |
| `packages/skrebe-web/src/hooks/useSuggestions.ts` | 3B | Add `tm: 4` to SOURCE_PRIORITY |
| `packages/skrebe-web/src/app/editor/[id]/page.tsx` | 3D | Wire TM hooks |
| `packages/skrebe-web/src/lib/storage/export.ts` | 4C | TM snapshot in bundle export/import |
| `packages/skrebe-web/e2e/llm-regression/golden-pairs.json` | 3E | Expand to 12-15 pairs |
| `packages/skrebe-web/e2e/llm-regression.spec.ts` | 3G | Add ALUPEC compliance check |
| `packages/skrebe-web/src/components/Settings/SettingsPage.tsx` | 4E | TM settings section |

---

## Reuse Inventory

| Existing | Reuse For |
|----------|-----------|
| `deriveSegments()` in `text-core/src/bundle/segments.ts` | Paragraph-level segmentation; `SentenceInfo` mirrors `ParagraphInfo` pattern |
| `reconcileSegments()` in same file | Reference for offset tracking and segment ID stability |
| `GlobalGlossaryService` in `skrebe-web/src/lib/storage/global-glossary.ts` | Service pattern template for `TranslationMemoryService` |
| `SOURCE_PRIORITY` in `skrebe-web/src/hooks/useSuggestions.ts` | Extend with `tm: 4` for priority dedup |
| `ALUPECLinter.lint()` in `text-core/src/alupec/linter.ts` | Powers `scoreALUPECCompliance()` |
| `validateBundle()` in `text-core/src/bundle/validate.ts` | Extend for v0.3 backward compat |

---

## Verification

### Per Phase
- **Phase 1**: `pnpm test:core` — all tokenizer tests pass
- **Phase 2**: `pnpm test:web` — TM service tests pass. Manual: approve a segment, check IndexedDB for TM entry
- **Phase 3**: `pnpm test` — all tests pass. Manual: approve in doc A, open doc B with same source text, verify TM suggestion appears. `pnpm test:llm-regression` — expanded golden pairs pass
- **Phase 4**: `pnpm test` — fuzzy matching tests pass (incl. 10K benchmark). Manual: export .papia.json, verify `translationMemory` field present. Export TMX, import into OmegaT to verify format.

### End-to-End Smoke Test
1. Open doc A, paste English text, translate, approve 3 segments
2. Open doc B, paste same English text — TM suggestions appear (exact match, badge "From memory")
3. Paste slightly different English text — fuzzy matches appear with similarity bands
4. Export doc A as .papia.json — verify `translationMemory` array present
5. Export TMX — verify valid XML, open in text editor
6. Run `pnpm test:llm-regression` — all 15 pairs pass with ALUPEC compliance >= 0.7

---

## Risks

| Risk | Mitigation |
|------|------------|
| Source-target paragraph alignment breaks if paragraph counts differ | Skip TM ingestion + show warning (research-backed: matches XTM "cells without counterpart ignored" approach) |
| Fuzzy search too slow at scale | Word-level edit distance is O(n*m) per candidate; pre-filter by first word or length ratio. Benchmark at 10K. |
| Dexie v4 to v5 migration failure | Additive-only change (new table). Re-declare all existing tables. |
| LLM golden pair flakiness | Broad `expectedKeywords`, temperature 0.3, goal is catching gross regressions |
| MWE list incomplete | Start with 6 known expressions from research. Extensible list — grows from wordlist/glossary/TM over time. |
| Sentence segmentation edge cases for Kriolu | Handle abbreviations, numbers, ellipses. Accept that some Kriolu text lacks final punctuation — treat as single sentence. |

---

## Research Artifacts

- [`docs/skrebe/30-research/translation-memory-storage.md`](../../docs/skrebe/30-research/translation-memory-storage.md) — TMX format, three-layer architecture, fuzzy bands
- [`docs/skrebe/30-research/segment-alignment.md`](../../docs/skrebe/30-research/segment-alignment.md) — XLIFF model, CAT tool alignment, positional vs ID-based
- [`docs/skrebe/30-research/translation-memory.md`](../../docs/skrebe/30-research/translation-memory.md) — Core TM concept and integration design
- [`docs/skrebe/30-research/tokenizer-segmenter.md`](../../docs/skrebe/30-research/tokenizer-segmenter.md) — Kriolu tokenizer pipeline design
