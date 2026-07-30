# Quality Checks Architecture

Overview of Skrebe's translation quality checking systems: the glossary, ALUPEC word list, and dialect/variant integration.

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           @papia/text-core                                  │
├─────────────────────────────────────────────────────────────────────────────┤
│  ┌─────────────────────┐          ┌─────────────────────────────────────┐  │
│  │   CheckPipeline     │          │        ALUPECLinter                 │  │
│  │  (qc/pipeline.ts)   │          │    (alupec/linter.ts)               │  │
│  ├─────────────────────┤          ├─────────────────────────────────────┤  │
│  │ • PreservationCheck │          │ • Forbidden chars                   │  │
│  │ • GlossaryCheck     │          │ • Digraphs (uses wordlist)          │  │
│  │                     │          │ • Calques                           │  │
│  │ Needs: source,      │          │ • Function words                    │  │
│  │        target,      │          │ • TMA consistency                   │  │
│  │        glossary[]   │          │ • ka-negation (uses wordlist)       │  │
│  └─────────────────────┘          └────────────────┬────────────────────┘  │
│                                                    │                        │
│  ┌─────────────────────┐          ┌────────────────▼────────────────────┐  │
│  │   GlossaryEntry[]   │          │       alupec-wordlist.json          │  │
│  │   (from bundle)     │          │  3653 entries, bundled at build     │  │
│  └─────────────────────┘          └─────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────────────┘
                                       │
                                       ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                          packages/skrebe-web                                │
│  useAnnotations hook → merges results → CodeMirror decorations + Panel     │
└─────────────────────────────────────────────────────────────────────────────┘
```

## Data Flow

1. User types in target editor
2. `useAnnotations` debounces changes (300ms)
3. `CheckPipeline` runs preservation + glossary checks
4. `ALUPECLinter` runs orthography rules (some use word list)
5. Annotations merged, sorted, deduplicated by severity
6. CodeMirror shows inline highlights
7. Issues Panel shows list view

---

## Glossary System

**Location**: `packages/text-core/src/glossary.ts`, `packages/text-core/src/qc/glossary.ts`

### Type Definition

```typescript
interface GlossaryEntry {
  id: string;
  source: string; // English term to match
  targets: string[]; // Kriolu translations (first is preferred)
  policy: "must" | "should" | "avoid";
  context?: string;
  notes?: string;
}
```

### Policies

| Policy   | Behavior                                  | Severity |
| -------- | ----------------------------------------- | -------- |
| `must`   | Error if required translation missing     | Error    |
| `should` | Warning if non-preferred translation used | Warning  |
| `avoid`  | Error if forbidden term appears in target | Error    |

### Current Status

| Aspect                    | Status                         |
| ------------------------- | ------------------------------ |
| Types defined             | ✅                             |
| GlossaryCheck implemented | ✅                             |
| Stored in DocumentBundle  | ✅                             |
| Passed to useAnnotations  | ✅                             |
| UI for management         | ❌ Hardcoded `SAMPLE_GLOSSARY` |

**Integration Point**: `page.tsx:121` passes `{ glossary: bundle?.glossary }` to `useAnnotations`.

### Future Considerations

- **Per-document vs. project-wide**: Should glossary entries be shareable across documents?
- **Import/export format**: What format for glossary interchange (CSV, JSON, TBX)?
- **UI design**: What should the glossary management interface look like?

---

## ALUPEC Word List

**Location**: `packages/text-core/src/alupec/wordlist.ts`, `alupec-wordlist.json`

### Data Source

Peace Corps English-Kriolu Dictionary, extracted via Docling (IBM Research PDF extraction tool).

### Statistics

| Metric                | Value  |
| --------------------- | ------ |
| Total entries         | 3653   |
| Entries with variants | 1430   |
| Nouns                 | 1900   |
| Verbs                 | 1060   |
| Adjectives            | 574    |
| Bundle size           | ~350KB |

### Entry Structure

```typescript
interface WordEntry {
  word: string; // Kriolu word (ALUPEC spelling)
  english: string; // English translation
  variants: string[]; // Non-ALUPEC spellings
  pos: PartOfSpeech; // noun, verb, adj, etc.
  dialect: Dialect; // 'badiu' | 'sanpajudu' | 'common'
  alupec_verified: boolean;
  confidence: number;
}
```

### Lookup Functions

All lookups are O(1) via pre-computed Sets/Maps:

| Function                      | Purpose                            |
| ----------------------------- | ---------------------------------- |
| `hasWord(word)`               | Check if word exists               |
| `getEntry(word)`              | Get full entry with metadata       |
| `isVariant(text)`             | Check if it's a non-ALUPEC variant |
| `getCorrectSpelling(variant)` | Get ALUPEC form for variant        |
| `findDjForm(word)`            | j→dj transformation lookup         |
| `findLhForm(word)`            | li→lh transformation lookup        |
| `findNhForm(word)`            | ni→nh transformation lookup        |
| `getVerbSet()`                | Get all verbs for POS checking     |
| `getNonVerbSet()`             | Get non-verbs for POS checking     |

### Used By

- **digraphs.ts**: j→dj, li→lh, ni→nh rules use word list to avoid false positives
- **ka-negation.ts**: Validates that `ka` precedes verbs not nouns

### Future Considerations

- **User additions**: How to allow users to add custom words without rebuilding?
- **Data quality**: Some entries have odd English definitions (extraction artifacts)
- **Dialect filtering**: Should linter respect user's dialect preference?
- **Autocomplete**: Surface word list for typing suggestions?

---

## Dialect/Variant System

### Terminology Mapping

| UI Term    | Linguistic Term | Geographic Area                | Word List Value |
| ---------- | --------------- | ------------------------------ | --------------- |
| Sotavento  | Badiu           | Santiago, Fogo, Brava, Maio    | `"badiu"`       |
| Barlavento | Sanpajudu       | São Vicente, Santo Antão, etc. | `"sanpajudu"`   |
| (both)     | Common          | Used across all islands        | `"common"`      |

### UI Definition

```typescript
// packages/skrebe-web/src/types.ts
export type Variant = "Sotavento" | "Barlavento";
```

### Current Integration

| Feature           | Uses Variant? | Notes                                          |
| ----------------- | ------------- | ---------------------------------------------- |
| Header toggle     | ✅            | Visual selector between Sotavento/Barlavento   |
| Gemini AI prompts | ✅            | Instructs translation to use dialect           |
| SplitView badge   | ✅            | Shows selected dialect                         |
| Document storage  | ❌            | Preference not persisted in bundle             |
| ALUPEC linter     | ❌            | Validates all dialects equally                 |
| Word list lookup  | ❌            | No dialect filtering                           |
| TMA consistency   | ❌            | Picks dominant marker, ignores user preference |

### TMA Markers by Dialect

The TMA consistency rule (`tma-consistency.ts`) detects mixing of progressive markers:

| Marker | Dialect                | Usage                |
| ------ | ---------------------- | -------------------- |
| `ta`   | Sotavento (Badiu)      | Progressive aspect   |
| `sta`  | Barlavento (Sanpajudu) | Progressive aspect   |
| `sa`   | Informal               | Rapid speech variant |

The rule flags inconsistent mixing but doesn't know which dialect the user prefers.

### Future Considerations

- **Storage**: Add `meta.dialectPreference` to DocumentBundle?
- **Linting**: Pass variant to linter for dialect-aware validation?
- **TMA enhancement**: Suggest user's preferred marker instead of dominant?
- **UI feedback**: Show dialect info in hover tooltips?

---

## Architectural Decisions

### Why Two Systems (CheckPipeline + ALUPECLinter)?

| System        | Purpose                | Input                      |
| ------------- | ---------------------- | -------------------------- |
| CheckPipeline | Cross-text validation  | source + target + glossary |
| ALUPECLinter  | Target-only validation | target text only           |

The separation is pragmatic: some checks need both source and target (preservation, glossary), while ALUPEC orthography only needs the target. Could be unified in the future.

### Why Per-Document Glossary?

- Domain-specific terminology per translation project
- Glossary travels with document on export (`.papia.json`)
- Trade-off: No shared terminology database across documents (yet)

### Why Bundled Word List?

- **Offline capability**: Aligns with local-first architecture
- **Deterministic behavior**: Same results every run
- **Fast lookup**: O(1) via pre-computed data structures
- **Trade-off**: Can't add words without rebuild

---

## Open Questions

### Architecture

1. Should ALUPECLinter become a Check in CheckPipeline for unified orchestration?
2. Is 300ms debounce optimal for large documents?
3. Annotations are ephemeral (regenerated on load) - should they be cacheable?

### Dialect Integration

1. How should the Sotavento/Barlavento UI selection affect linting?
2. Should word list lookups filter by dialect preference?
3. How to handle words that exist in both dialects but with different meanings?

---

## Related Files

### Type Definitions

- `packages/text-core/src/glossary.ts` - GlossaryEntry, GlossaryPolicy
- `packages/text-core/src/bundle/types.ts` - DocumentBundle
- `packages/text-core/src/alupec/types.ts` - ALUPECRule, RuleMatch
- `packages/skrebe-web/src/types.ts` - Variant type

### Validation Logic

- `packages/text-core/src/qc/glossary.ts` - GlossaryCheck
- `packages/text-core/src/qc/pipeline.ts` - CheckPipeline
- `packages/text-core/src/alupec/linter.ts` - ALUPECLinter
- `packages/text-core/src/alupec/wordlist.ts` - Word list lookups
- `packages/text-core/src/alupec/rules/digraphs.ts` - Digraph rules
- `packages/text-core/src/alupec/rules/ka-negation.ts` - Negation rules
- `packages/text-core/src/alupec/rules/tma-consistency.ts` - TMA rules

### Integration

- `packages/skrebe-web/src/hooks/useAnnotations.ts` - Orchestration hook
- `packages/skrebe-web/src/lib/storage/bundles.ts` - SAMPLE_GLOSSARY
- `packages/skrebe-web/src/app/editor/[id]/page.tsx` - Editor integration
- `packages/skrebe-web/src/services/geminiService.ts` - AI translation
- `packages/skrebe-web/src/components/Header.tsx` - Variant selector

## See Also

- [ADR-0006: Word List Validation](../../adr/0006-word-list-validation.md)
- [ADR-0004: Local-First IndexedDB](../../adr/0004-local-first-indexeddb.md)
- [Trust Guards Spec](../../../arkhe/specs/000-trust-guards/spec.md)
- [Terminology Glossary](../../glossary.md)
