# Phase 1c: TMA Marker Consistency Checking

**Status**: ✅ COMPLETE (commit dc2e07a, PR #6)
**Predecessor**: Phase 1b (Word List Infrastructure) - COMPLETE
**Rule ID**: `ALUPEC_TMA_INCONSISTENT`
**Priority**: P4

---

## 1. Executive Summary

This document provides context priming for implementing TMA (Tense-Mood-Aspect) marker consistency checking in the ALUPEC linter. The rule detects when a document mixes dialectal variants of progressive markers (ta/sta/sa), which indicates inconsistent dialect usage.

### Why This Matters

Cape Verdean Kriolu has distinct dialectal markers for progressive aspect:

- **ta** - Common/neutral progressive
- **sta** - Sotavento progressive (Santiago, Fogo)
- **sa** - Brava/localized progressive

Mixing these in a single translation signals dialect inconsistency, reducing translation quality and potentially confusing readers.

### Implementation Complexity

**Medium** - Requires document-level state tracking (not just pattern matching)

---

## 2. Linguistic Background

### 2.1 TMA System Overview

Kriolu verbs are generally invariant; tense, mood, and aspect are carried by **pre-verbal particles**. This is a common feature of Atlantic creoles.

| Category    | Markers     | Position   | Example                        |
| ----------- | ----------- | ---------- | ------------------------------ |
| Progressive | ta, sta, sa | Pre-verbal | N **ta** kume (I am eating)    |
| Anterior    | -ba         | Suffix     | N kanta**ba** (I had sung)     |
| Future      | al, a       | Pre-verbal | N **al** kume (I will eat)     |
| Completive  | dja         | Pre-verbal | N **dja** kume (I already ate) |
| Habitual    | ta          | Pre-verbal | N **ta** kume pes (I eat fish) |

### 2.2 Progressive Marker Variants

The progressive aspect shows the clearest dialectal split in Kriolu:

| Marker  | Dialect Group | Islands              | Notes                                |
| ------- | ------------- | -------------------- | ------------------------------------ |
| `ta`    | Common        | All islands          | Default/neutral, also marks habitual |
| `sta`   | Sotavento     | Santiago, Fogo, Maio | From Portuguese "estar"              |
| `sa`    | Brava         | Brava                | Reduced form of "sta"                |
| `sa ta` | Sotavento     | Santiago             | Reinforced progressive               |

**Key Insight from Jacobs (2011)**: The marker `ta` in Cape Verdean functions as both habitual AND progressive marker, similar to Papiamentu. This dual function is important for distinguishing progressive from habitual contexts.

### 2.3 The -ba Anterior Suffix

A defining feature of Sotavento dialects is the **anterior suffix -ba**, which attaches to the verb:

```
N kantaba     (I had sung)
El kumeba     (He had eaten)
```

This differs from Barlavento dialects where anteriority may be marked differently. For the TMA consistency rule, -ba usage should be tracked but not flagged as inconsistent (it's compatible with both ta and sta).

### 2.4 Dialectal Distribution

```
Barlavento (Windward):
├── Santo Antão
├── São Vicente
├── São Nicolau
├── Sal
└── Boa Vista
    → Tendency: ta (common form)

Sotavento (Leeward):
├── Maio
├── Santiago (Badiu) → sta, sa ta
├── Fogo → sta
└── Brava → sa
    → Tendency: sta/sa variants
```

---

## 3. Implementation Strategy

### 3.1 Architecture Decision

**Approach**: Document-level state tracking via extended CheckContext

The current linter processes rules independently per match. TMA consistency requires:

1. Collecting ALL TMA marker occurrences in a document
2. Determining the dominant pattern
3. Flagging deviations from the dominant pattern

### 3.2 Required Data Structures

```typescript
interface TMAOccurrence {
  marker: "ta" | "sta" | "sa";
  position: number;
  context: string; // surrounding text for debugging
}

interface TMAState {
  occurrences: TMAOccurrence[];
  dominantMarker: "ta" | "sta" | "sa" | null;
  confidence: number; // 0-1, based on ratio
}

// Extended CheckContext (from qc/types.ts)
interface CheckContext {
  source: string;
  target: string;
  glossary?: Glossary;
  tmaState?: TMAState; // NEW: document-level TMA tracking
}
```

### 3.3 Algorithm Design

```
PHASE 1: Collection
─────────────────────
For each word in document:
  If word matches /\b(ta|sta|sa)\b/ AND is in pre-verbal position:
    Record occurrence with position and context

PHASE 2: Analysis
─────────────────────
Count occurrences by marker type:
  ta_count, sta_count, sa_count

Determine dominant marker:
  dominant = marker with highest count
  confidence = dominant_count / total_count

PHASE 3: Flagging
─────────────────────
If confidence >= THRESHOLD (e.g., 0.7):
  For each occurrence != dominant:
    Create annotation with:
      severity: 'warning'
      message: "Document primarily uses '{dominant}' for progressive.
               Consider using '{dominant}' instead of '{found}' for consistency."
      autofix: dominant marker
```

### 3.4 Edge Cases

| Case                          | Handling                               |
| ----------------------------- | -------------------------------------- |
| Mixed ta/sta in same sentence | Flag the minority marker               |
| Only 1-2 TMA markers total    | Don't flag (insufficient data)         |
| Equal distribution            | Don't flag (no clear dominant)         |
| ta used for habitual only     | Don't flag ta when in habitual context |
| Code-switched sentences       | Skip sentences with Portuguese markers |

### 3.5 Distinguishing Progressive vs Habitual

The marker `ta` serves dual purpose:

| Context                           | Interpretation | Example                                      |
| --------------------------------- | -------------- | -------------------------------------------- |
| With time adverbs (agora, oji)    | Progressive    | N **ta** kume agora (I am eating now)        |
| With frequency (senpri, kada dia) | Habitual       | N **ta** kume pes senpri (I always eat fish) |
| Bare (no adverbs)                 | Ambiguous      | N **ta** kume (I am eating / I eat)          |

**Implementation Note**: For v1, treat all `ta` as progressive candidates. A future enhancement could use adverb detection to filter habitual uses.

---

## 4. Integration Points

### 4.1 Linter Extension

The current `ALUPECLinter` class needs extension to support document-level rules:

```typescript
// Current: per-rule processing
lint(text: string): Annotation[]

// Needed: two-phase processing
lint(text: string, context?: CheckContext): Annotation[] {
  // Phase 1: Run per-rule checks
  const ruleAnnotations = this.runRules(text);

  // Phase 2: Run document-level checks
  const docAnnotations = this.runDocumentChecks(text, context);

  return [...ruleAnnotations, ...docAnnotations];
}
```

### 4.2 New File Structure

```
packages/text-core/src/alupec/
├── rules/
│   ├── tma-consistency.ts    # NEW: TMA consistency rule
│   └── ...
├── document-checks/          # NEW: document-level checks
│   ├── index.ts
│   └── tma-tracker.ts        # TMA state management
└── linter.ts                 # Extended with document support
```

### 4.3 Rule Definition

```typescript
// packages/text-core/src/alupec/rules/tma-consistency.ts

export const TMA_CONSISTENCY_RULE: ALUPECDocumentRule = {
  id: 'ALUPEC_TMA_INCONSISTENT',
  name: 'TMA Marker Consistency',
  category: 'consistency',
  severity: 'warning',
  scope: 'document', // NEW: indicates document-level rule
  message: "Inconsistent TMA marker usage. Document uses '{dominant}' predominantly.",

  // Document rules don't use pattern; they use custom check function
  check: (text: string, context: CheckContext) => TMAAnnotation[],
};
```

---

## 5. Test Cases

### 5.1 Should Flag (Inconsistent)

```kriolu
# Test: Mixed sta/ta in same document
Input:
  "N sta kume pes.
   El ta bebe agu.
   Nos sta traba."

Expected:
  - Flag "ta" in line 2 (dominant is "sta")
  - Suggestion: "Consider using 'sta' instead of 'ta'"
```

```kriolu
# Test: Brava sa mixed with common ta
Input:
  "N sa kume. N sa bebe. El ta traba."

Expected:
  - Flag "ta" (dominant is "sa")
```

### 5.2 Should NOT Flag (Consistent)

```kriolu
# Test: All ta (common/neutral)
Input:
  "N ta kume. El ta bebe. Nos ta traba."

Expected: No flags
```

```kriolu
# Test: All sta (Sotavento consistent)
Input:
  "N sta kume. El sta bebe. Nos sta traba."

Expected: No flags
```

```kriolu
# Test: Insufficient data
Input:
  "N ta kume."

Expected: No flags (only 1 marker)
```

### 5.3 Edge Cases

```kriolu
# Test: Equal distribution (no dominant)
Input:
  "N ta kume. El sta bebe."

Expected: No flags (50/50 split)
```

```kriolu
# Test: ta in habitual context (future enhancement)
Input:
  "N ta kume pes senpri. El sta traba agora."

Expected:
  - v1: May flag (treats all ta as progressive)
  - v2: Should not flag ta (habitual context detected)
```

---

## 6. Performance Considerations

| Metric          | Target | Notes                   |
| --------------- | ------ | ----------------------- |
| Processing time | <10ms  | Single pass collection  |
| Memory          | O(n)   | Store occurrences array |
| Complexity      | O(n)   | Linear scan of document |

The implementation should use a single pass to collect TMA markers, then analyze. No need for multiple document scans.

---

## 7. Academic References

### Primary Sources

1. **Jacobs, B. (2011)**. "Cape Verdean 'ta' in its role as a progressive aspect marker." _PAPIA: Revista Brasileira de Estudos Crioulos e Similares_.
   - URL: https://www.academia.edu/621023/Cape_Verdean_tain_its_role_as_a_progressive_aspect_marker
   - Key insight: ta marks both progressive AND habitual aspect

2. **Tavares, B. (2012)**. "The Verbal System of the Cape Verdean Creole of Tarrafal, Santiago: A Semantic Analysis of the Tense, Mood and Aspect Markers." University of Coimbra.
   - URL: https://orbilu.uni.lu/handle/10993/19064
   - Comprehensive TMA analysis for Santiago dialect

3. **Pratas, F. (2006)**. "Tense features and argument structure in Capeverdean predicates." Universidade Nova de Lisboa.
   - URL: https://www.clul.ulisboa.pt/files/fernanda_pratas/pratas_PhD.pdf
   - Theoretical framework for TMA in Capeverdean

4. **Winford, D. (2018)**. "Creole Tense-Mood-Aspect Systems." _Annual Review of Linguistics_ 4:193-212.
   - URL: https://www.annualreviews.org/content/journals/10.1146/annurev-linguistics-011516-034054
   - Cross-creole comparison of TMA systems

### Secondary Sources

5. **Baptista, M. (2003)**. "The Syntax of Cape Verdean Creole: The Sotavento Varieties." John Benjamins.
   - URL: https://www.jbe-platform.com/content/books/9789027296290
   - Comprehensive syntax including TMA markers

6. **Pratas, F. (2018)**. "Progressive forms and meanings: the curious case of Capeverdean." _Estudos de Lingüística Galega_.
   - URL: https://revistas.usc.gal/index.php/elg/article/view/5045/5665
   - Detailed analysis of progressive constructions

---

## 8. Related Documents

- [phase1-context-prime.md](./phase1-context-prime.md) - Section 2.4 (TMA Markers)
- [phase1b-plan.md](./phase1b-plan.md) - Original P4 specification
- [kriolu-asr-research.md](../../papia-asr/30-research/kriolu-asr-research.md) - TMA markers section
- [execution-plan.md](./execution-plan.md) - Task 10 (checks pipeline)

---

## 9. Implementation Checklist

When implementing this feature:

- [ ] Extend `CheckContext` with `tmaState` property
- [ ] Create `document-checks/tma-tracker.ts` module
- [ ] Implement collection phase (single-pass TMA extraction)
- [ ] Implement analysis phase (dominant marker detection)
- [ ] Implement flagging phase (annotation generation)
- [ ] Add `ALUPEC_TMA_INCONSISTENT` rule to exports
- [ ] Create test fixtures for consistency scenarios
- [ ] Update `quickstart.md` with new rule documentation
- [ ] Measure false positive rate on sample translations
