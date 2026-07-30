# Phase 1c: ka Negation Validation

**Status**: ✅ COMPLETE (commit dc2e07a, PR #6)
**Predecessor**: Phase 1b (Word List Infrastructure) - COMPLETE
**Rule ID**: `ALUPEC_NEGATION_KA`
**Priority**: P5

---

## 1. Executive Summary

This document provides context priming for implementing `ka` negation validation in the ALUPEC linter. The rule validates that the negation marker `ka` appears in correct preverbal position, flagging potential grammatical errors.

### Why This Matters

In Kriolu, `ka` is the standard negation marker and must appear **before the verb** (preverbal position). Incorrect placement or usage of `ka` indicates:

- Portuguese interference (using "não" patterns)
- Grammatical errors in translation
- Potential misunderstanding of Kriolu syntax

### Implementation Complexity

**High** - Requires verb detection to validate ka placement

---

## 2. Linguistic Background

### 2.1 Cape Verdean as a Strict Negative Concord Language

According to Pratas (2018), Cape Verdean Creole is a **strict Negative Concord (NC) language**. This means:

1. **NPIs** (ningen "no one", nada "nothing", nunka "never") **always co-occur** with sentential negation (`ka`)
2. NPIs are prohibited in all non-negative clauses, including modal contexts
3. NPIs behave as **weak Negative Polarity Items (NPIs)**

```kriolu
# Correct: NPI + ka
Ningen ka ben.        (No one came)
N ka kume nada.       (I didn't eat anything)

# Incorrect: NPI without ka
*Ningen ben.          (No one came) - UNGRAMMATICAL
*N kume nada.         (I ate nothing) - UNGRAMMATICAL
```

### 2.2 Negation Structure

The canonical negation structure in Kriolu:

```
Subject + ka + (TMA) + Verb + (Complement)
```

| Component  | Optional              | Example           |
| ---------- | --------------------- | ----------------- |
| Subject    | Yes (can be null)     | N, El, Nos, Kes   |
| ka         | Required for negation | ka                |
| TMA marker | Yes                   | ta, sta, sa, ba   |
| Verb       | Required              | kume, bebe, papia |
| Complement | Yes                   | pes, agu, kriolu  |

### 2.3 Negation Examples

| Pattern          | Example       | Translation      | Status          |
| ---------------- | ------------- | ---------------- | --------------- |
| S + ka + V       | N ka kume     | I don't eat      | ✅              |
| S + ka + TMA + V | N ka ta kume  | I'm not eating   | ✅              |
| S + ka + V + O   | N ka kume pes | I don't eat fish | ✅              |
| NPI + ka + V     | Ningen ka ben | No one came      | ✅              |
| ka + Adj         | Ka bon        | Not good         | ⚠️ Colloquial   |
| ka alone         | Ka!           | No!              | ✅ Interjection |

### 2.4 Portuguese Interference Patterns

Common errors from Portuguese influence:

| Wrong (Portuguese) | Correct (Kriolu) | Issue                     |
| ------------------ | ---------------- | ------------------------- |
| N não kume         | N ka kume        | "não" instead of "ka"     |
| N kume não         | N ka kume        | Post-verbal negation      |
| Não ten            | Ka ten           | Missing subject allowance |
| N nada kume        | N ka kume nada   | NPI before ka             |

### 2.5 NPIs (Negative Polarity Items)

| NPI        | Meaning         | Must co-occur with ka |
| ---------- | --------------- | --------------------- |
| ningen     | no one, nobody  | Yes                   |
| nada       | nothing         | Yes                   |
| nunka      | never           | Yes                   |
| nin... nin | neither... nor  | Yes                   |
| ninhun     | no (determiner) | Yes                   |

---

## 3. Implementation Challenges

### 3.1 The Verb Detection Problem

To validate that `ka` appears before a verb, we need to **identify verbs** in the text. This is challenging because:

1. **No morphological markers**: Kriolu verbs don't have consistent endings
2. **Word class ambiguity**: Many words can be nouns or verbs
3. **No existing POS tagger**: No off-the-shelf POS tagger for Kriolu

### 3.2 Potential Approaches

#### Approach A: Verb List from Dictionary

Extract verbs from the Peace Corps dictionary (already extracted in Phase 1b):

```typescript
// Filter word list for verbs
const verbs = wordList.entries
  .filter((e) => e.pos === "verb")
  .map((e) => e.word.toLowerCase());

// Check if ka is followed by a verb
function isValidKaPosition(text: string, kaIndex: number): boolean {
  const nextWord = extractNextWord(text, kaIndex);
  return verbs.includes(nextWord) || isTMAMarker(nextWord);
}
```

**Pros**: Uses existing infrastructure
**Cons**: Dictionary may have incomplete POS tagging; ~60% coverage

#### Approach B: Heuristic Patterns

Use pattern matching for common ka constructions:

```typescript
const VALID_KA_PATTERNS = [
  /\bka\s+ta\b/, // ka ta (ka + TMA)
  /\bka\s+sta\b/, // ka sta
  /\bka\s+sa\b/, // ka sa
  /\bka\s+ba\b/, // ka ba (past)
  /\bka\s+al\b/, // ka al (future)
  /\bka\s+ten\b/, // ka ten (common: doesn't have)
  /\bka\s+e\b/, // ka e (isn't)
  /\bka\s+ta\s+\w+/, // ka ta + word
];

const INVALID_KA_PATTERNS = [
  /\w+\s+ka$/, // word ka (post-verbal)
  /^ka\s+[A-Z]/, // Ka + capitalized (sentence start without subject)
];
```

**Pros**: Fast, no external dependencies
**Cons**: Limited coverage, false positives on edge cases

#### Approach C: Hybrid (Recommended for v1)

Combine verb list + heuristics:

1. **High confidence**: Flag if ka is followed by known non-verb
2. **Medium confidence**: Flag if ka pattern doesn't match known structures
3. **Low confidence**: Skip ambiguous cases

```typescript
function validateKaPosition(text: string, kaIndex: number): ValidationResult {
  const nextWord = extractNextWord(text, kaIndex);

  // High confidence: followed by TMA marker
  if (isTMAMarker(nextWord)) return { valid: true, confidence: "high" };

  // High confidence: followed by known verb
  if (isKnownVerb(nextWord)) return { valid: true, confidence: "high" };

  // High confidence: followed by known non-verb (noun/adj)
  if (isKnownNonVerb(nextWord)) return { valid: false, confidence: "high" };

  // Low confidence: unknown word
  return { valid: null, confidence: "low" };
}
```

---

## 4. Implementation Strategy

### 4.1 Phase 1: Verb List Extraction

Leverage the existing word list to create verb and non-verb sets:

```typescript
// packages/text-core/src/alupec/wordlist.ts

// Add to existing exports
export function getVerbs(): Set<string> {
  return new Set(
    wordList.entries
      .filter((e) => e.pos === "verb")
      .map((e) => e.word.toLowerCase())
  );
}

export function getNonVerbs(): Set<string> {
  return new Set(
    wordList.entries
      .filter((e) => e.pos && e.pos !== "verb")
      .map((e) => e.word.toLowerCase())
  );
}
```

### 4.2 Phase 2: ka Validation Rule

```typescript
// packages/text-core/src/alupec/rules/ka-negation.ts

export const KA_NEGATION_RULE: ALUPECRule = {
  id: "ALUPEC_NEGATION_KA",
  name: "ka Negation Position",
  category: "grammar",
  severity: "error",
  message: "The negation marker 'ka' should appear before a verb or TMA marker",
  pattern: /\bka\b/gi,

  // Custom validation function
  validate: (match: string, context: MatchContext) => {
    const nextWord = context.nextWord;

    // Valid patterns
    if (isTMAMarker(nextWord)) return null; // No error
    if (isKnownVerb(nextWord)) return null;

    // Invalid patterns
    if (isKnownNonVerb(nextWord)) {
      return {
        message: `'ka' should be followed by a verb, not '${nextWord}'`,
        severity: "error",
      };
    }

    // Unknown - don't flag
    return null;
  },
};
```

### 4.3 Phase 3: NPI Co-occurrence Check

```typescript
// packages/text-core/src/alupec/rules/NPI-concord.ts

const NPI_WORDS = ["ningen", "nada", "nunka", "ninhun"];

export const NPI_CONCORD_RULE: ALUPECDocumentRule = {
  id: "ALUPEC_NPI_CONCORD",
  name: "NPI Negative Concord",
  category: "grammar",
  severity: "error",
  scope: "sentence",
  message:
    "NPIs like '{found}' require the negation marker 'ka' in the same clause",

  check: (sentence: string) => {
    const hasNpi = NPI_WORDS.some((nw) => sentence.toLowerCase().includes(nw));
    const hasKa = /\bka\b/i.test(sentence);

    if (hasNpi && !hasKa) {
      const npiWord = NPI_WORDS.find((nw) =>
        sentence.toLowerCase().includes(nw)
      );
      return [
        {
          found: npiWord,
          message: `NPI '${npiWord}' requires 'ka' in the same sentence`,
        },
      ];
    }

    return [];
  },
};
```

---

## 5. Data Requirements

### 5.1 Verb List Coverage

Current word list (Phase 1b) analysis:

```bash
# Check POS distribution in word list
jq '.entries | group_by(.pos) | map({pos: .[0].pos, count: length})' alupec-wordlist.json
```

Expected output:

- verb: ~800-1000 entries
- noun: ~2000 entries
- adj: ~400 entries
- unknown/null: ~500 entries

### 5.2 Common Verbs to Prioritize

If verb coverage is low, manually add these high-frequency verbs:

| Verb  | Meaning          | Frequency |
| ----- | ---------------- | --------- |
| ten   | have             | Very high |
| e     | be               | Very high |
| ta    | be (progressive) | High      |
| sta   | be (locative)    | High      |
| kume  | eat              | High      |
| bebe  | drink            | High      |
| papia | speak            | High      |
| ba    | go               | High      |
| ben   | come             | High      |
| faze  | do/make          | High      |
| da    | give             | High      |
| poi   | put              | Medium    |
| odja  | see              | Medium    |
| ofo   | hear             | Medium    |

---

## 6. Test Cases

### 6.1 Should NOT Flag (Correct Usage)

```kriolu
# Standard negation
N ka kume.                    # I don't eat
El ka ta traba.               # He's not working
Nos ka ben oji.               # We didn't come today

# NPI with ka (correct concord)
Ningen ka ben.                # No one came
N ka kume nada.               # I didn't eat anything
El nunka ka faze es koza.     # He never did this thing

# ka as interjection
Ka!                           # No!
```

### 6.2 Should Flag (Incorrect Usage)

```kriolu
# Portuguese interference
N não kume.                   # → N ka kume
El nao ten.                   # → El ka ten

# NPI without ka
Ningen ben.                   # → Ningen ka ben (missing ka)
N kume nada.                  # → N ka kume nada (missing ka)

# ka followed by non-verb (if high confidence)
Ka bon.                       # Questionable (colloquial)
```

### 6.3 Edge Cases (Don't Flag)

```kriolu
# Ambiguous - unknown word after ka
N ka [unknown_word].          # Don't flag - insufficient confidence

# ka in quoted speech
El fla "ka!"                  # Don't flag - interjection

# Code-switching
N ka want es.                 # Mixed - defer to user
```

---

## 7. Performance Considerations

| Metric              | Target | Notes                           |
| ------------------- | ------ | ------------------------------- |
| Verb lookup         | O(1)   | Use Set for verb list           |
| Pattern matching    | O(n)   | Single pass for ka occurrences  |
| False positive rate | <10%   | Only flag high-confidence cases |

---

## 8. Academic References

### Primary Sources

1. **Pratas, F. (2018)**. "Elements of denial in Capeverdean: the negator ka and the properties of NPIs." In Déprez & Henri (eds) _Negation and Negative Dependencies in Creole Languages_. John Benjamins.
   - URL: https://www.clul.ulisboa.pt/files/fernanda_pratas/Pratas_2018_negation_in_Capeverdean.pdf
   - Key insight: Cape Verdean is a strict Negative Concord language

2. **Baptista, M. (2003)**. "The Syntax of Cape Verdean Creole: The Sotavento Varieties." John Benjamins.
   - URL: https://www.jbe-platform.com/content/books/9789027296290
   - Chapter on negation and clause structure

3. **Déprez, V. & Henri, F. (eds) (2018)**. "Negation and Negative Concord: The View from Creoles." John Benjamins.
   - URL: https://www.asau.ru/files/pdf/1946885.pdf
   - Cross-creole analysis of negation patterns

### Secondary Sources

4. **Laka, I. (1990)**. "Negation in Syntax: On the Nature of Functional Categories and Projections." MIT PhD dissertation.
   - Original definition of NPIs

5. **Rodríguez Riccelli, A. (2020)**. "The Subject Domain in Cabo-Verdean Creole."
   - URL: https://www.academia.edu/41685718/
   - Syntactic analysis including negation scope

---

## 9. Related Documents

- [phase1-context-prime.md](./phase1-context-prime.md) - Section 2.5 (Negation)
- [phase1b-plan.md](./phase1b-plan.md) - Original P5 specification
- [kriolu-asr-research.md](../../papia-asr/30-research/kriolu-asr-research.md) - Morphology section
- [dictionary-extraction-strategy.md](./dictionary-extraction-strategy.md) - Word list with POS tags

---

## 10. Implementation Checklist

When implementing this feature:

- [ ] Analyze POS coverage in existing word list
- [ ] Extract verb set from word list (`getVerbs()`)
- [ ] Extract non-verb set for high-confidence flagging
- [ ] Implement `KA_NEGATION_RULE` with hybrid validation
- [ ] Implement `NPI_CONCORD_RULE` for NPI checking
- [ ] Create test fixtures for negation scenarios
- [ ] Measure false positive rate on sample translations
- [ ] Consider adding manual verb list for common verbs
- [ ] Update `quickstart.md` with new rule documentation

---

## 11. Future Enhancements

### v2: Machine Learning Approach

If false positive rate is too high with heuristics:

1. **Train simple classifier**: Use word embeddings + context to predict verb vs non-verb
2. **Leverage multilingual models**: Use Portuguese POS tagger as starting point
3. **Community annotation**: Allow users to correct false positives, building training data

### v2: Clause-level Analysis

For more accurate NPI concord checking:

1. **Sentence segmentation**: Split document into clauses
2. **Dependency parsing**: Identify clause boundaries
3. **Scope tracking**: Ensure ka and NPI are in same scope
