# ALUPEC Linting System: Deep-Dive Documentation

**Version:** 1.0 (Phase 1b)
**Date:** 2026-01-14
**Package:** `@papia/text-core`

---

## Table of Contents

1. [Introduction](#1-introduction)
2. [Forbidden Characters](#2-forbidden-characters)
3. [Digraph Rules](#3-digraph-rules)
4. [Calque Rules](#4-calque-rules)
5. [Function Word Rules](#5-function-word-rules)
6. [Word List System](#6-word-list-system)
7. [Real-World Examples](#7-real-world-examples)
8. [Improvement Suggestions](#8-improvement-suggestions)
9. [Research Directions](#9-research-directions)

---

## 1. Introduction

### What is ALUPEC?

**ALUPEC** (Alfabetu Unificadu pa Lingua Kabuverdianu) is the unified alphabet for Cape Verdean Kriolu, officially standardized in 1998 and revised in 2009. It provides consistent orthographic rules for writing Kriolu, distinguishing it from Portuguese-influenced spellings.

Key principles of ALUPEC:

- **Phonemic writing**: Each sound has one consistent spelling
- **No Portuguese diacritics**: Replaces ç, ã, õ with phonetic equivalents
- **Kriolu-specific digraphs**: Uses `dj`, `tx`, `nh`, `lh` for sounds unique to Kriolu

### Purpose of the Linting System

The ALUPEC linting system in Skrebe helps writers:

1. **Identify orthographic violations** in Kriolu text
2. **Suggest corrections** based on ALUPEC standards
3. **Reduce Portuguese interference** (calques and borrowed forms)
4. **Validate against a dictionary** to reduce false positives

### Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                    ALUPECLinter                             │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐ │
│  │ Rules       │  │ Word List   │  │ Output              │ │
│  │ ├─forbidden │  │ (3,653      │  │ └─Annotations[]     │ │
│  │ ├─digraphs  │──│  entries)   │──│   ├─start/end       │ │
│  │ ├─calques   │  │             │  │   ├─severity        │ │
│  │ └─function  │  │             │  │   ├─message         │ │
│  └─────────────┘  └─────────────┘  │   └─autofix         │ │
│                                     └─────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
```

### TypeScript Interfaces

```typescript
// Rule categories
type RuleCategory =
  | "forbidden-char" // Disallowed characters (ç, ã, õ)
  | "digraph" // Digraph consistency (dj, nh, lh, tx)
  | "calque" // Portuguese/English calques
  | "function-word" // Function word variants (e/i, pa/pra, etc.)
  | "tma" // Tense-mood-aspect markers (future)
  | "negation"; // Negation patterns (future)

// Rule definition
interface ALUPECRule {
  id: string; // e.g., "ALUPEC_DIGRAPH_DJ"
  name: string; // Human-readable name
  category: RuleCategory;
  severity: "error" | "warning" | "info";
  message: string; // Tooltip explanation
  pattern: RegExp; // Detection pattern
  autofix?: {
    search: RegExp;
    replace: string;
  };
}
```

---

## 2. Forbidden Characters

ALUPEC does not use Portuguese-style diacritics. These three rules detect forbidden characters and suggest replacements.

### 2.1 ALUPEC_CHAR_CEDILLA

| Property     | Value                              |
| ------------ | ---------------------------------- |
| **ID**       | `ALUPEC_CHAR_CEDILLA`              |
| **Category** | `forbidden-char`                   |
| **Severity** | `error`                            |
| **Pattern**  | `/ç/gi`                            |
| **Message**  | "Use 's' instead of 'ç' in ALUPEC" |
| **Autofix**  | `ç` → `s`                          |

**Linguistic Context:**
Portuguese uses ç (cedilla) for the /s/ sound before a, o, u. ALUPEC uses 's' consistently in all positions.

**Code:**

```typescript
export const CEDILLA_RULE: ALUPECRule = {
  id: "ALUPEC_CHAR_CEDILLA",
  name: "Cedilla not allowed",
  category: "forbidden-char",
  severity: "error",
  message: "Use 's' instead of 'ç' in ALUPEC",
  pattern: /ç/gi,
  autofix: {
    search: /ç/gi,
    replace: "s",
  },
};
```

**Examples:**

| Portuguese | ALUPEC  | English  |
| ---------- | ------- | -------- |
| coração    | korason | heart    |
| cabeça     | kabesa  | head     |
| começar    | komesar | to begin |

---

### 2.2 ALUPEC_CHAR_TILDE_O

| Property     | Value                               |
| ------------ | ----------------------------------- |
| **ID**       | `ALUPEC_CHAR_TILDE_O`               |
| **Category** | `forbidden-char`                    |
| **Severity** | `error`                             |
| **Pattern**  | `/õ/gi`                             |
| **Message**  | "Use 'on' instead of 'õ' in ALUPEC" |
| **Autofix**  | `õ` → `on`                          |

**Linguistic Context:**
Portuguese nasal vowel õ is written as 'on' in ALUPEC to make nasalization explicit.

**Code:**

```typescript
export const TILDE_O_RULE: ALUPECRule = {
  id: "ALUPEC_CHAR_TILDE_O",
  name: "Tilde-O not allowed",
  category: "forbidden-char",
  severity: "error",
  message: "Use 'on' instead of 'õ' in ALUPEC",
  pattern: /õ/gi,
  autofix: {
    search: /õ/gi,
    replace: "on",
  },
};
```

**Examples:**

| Portuguese-style | ALUPEC       | English      |
| ---------------- | ------------ | ------------ |
| põe              | pon          | puts         |
| dispõe           | dispon       | disposes     |
| diskonpõe-l      | diskonpon-el | decompose it |

---

### 2.3 ALUPEC_CHAR_TILDE_A

| Property     | Value                                                         |
| ------------ | ------------------------------------------------------------- |
| **ID**       | `ALUPEC_CHAR_TILDE_A`                                         |
| **Category** | `forbidden-char`                                              |
| **Severity** | `warning`                                                     |
| **Pattern**  | `/ã/gi`                                                       |
| **Message**  | "Consider using 'an' instead of 'ã' - verify ALUPEC spelling" |
| **Autofix**  | None (requires contextual review)                             |

**Linguistic Context:**
Portuguese nasal ã is typically 'an' in ALUPEC, but some words may have different spellings. This is a warning rather than error because it requires human verification.

**Code:**

```typescript
export const TILDE_A_RULE: ALUPECRule = {
  id: "ALUPEC_CHAR_TILDE_A",
  name: "Tilde-A needs review",
  category: "forbidden-char",
  severity: "warning",
  message: "Consider using 'an' instead of 'ã' - verify ALUPEC spelling",
  pattern: /ã/gi,
  // No autofix - contextual
};
```

**Examples:**

| Portuguese-style | ALUPEC  | English  |
| ---------------- | ------- | -------- |
| mãe              | man     | mother   |
| irmã             | irman   | sister   |
| amanhã           | amanhan | tomorrow |

---

## 3. Digraph Rules

ALUPEC uses specific digraphs for phonemes that don't exist in Portuguese or are spelled differently:

| Digraph | IPA  | Sound            | Portuguese equivalent |
| ------- | ---- | ---------------- | --------------------- |
| **tx**  | /tʃ/ | "ch" in "church" | ch                    |
| **dj**  | /dʒ/ | "j" in "judge"   | j                     |
| **lh**  | /ʎ/  | "ll" in Spanish  | li/ly                 |
| **nh**  | /ɲ/  | "ñ" in Spanish   | ni/ny                 |

### 3.1 ALUPEC_DIGRAPH_TX

| Property      | Value                                               |
| ------------- | --------------------------------------------------- |
| **ID**        | `ALUPEC_DIGRAPH_TX`                                 |
| **Category**  | `digraph`                                           |
| **Severity**  | `error`                                             |
| **Pattern**   | `/\bch(?=[aeiouáéíóú])/gi`                          |
| **Message**   | "Use 'tx' instead of 'ch' for /tʃ/ sound in ALUPEC" |
| **Autofix**   | `ch` → `tx`                                         |
| **Word List** | Not required (high confidence)                      |

**Linguistic Context:**
This is the most confident digraph rule. Word-initial "ch" followed by a vowel should almost always be "tx" in ALUPEC.

**Code:**

```typescript
export const CH_TO_TX_RULE: ALUPECRule = {
  id: "ALUPEC_DIGRAPH_TX",
  name: "Use tx instead of ch",
  category: "digraph",
  severity: "error",
  message: "Use 'tx' instead of 'ch' for /tʃ/ sound in ALUPEC",
  pattern: /\bch(?=[aeiouáéíóú])/gi,
  autofix: {
    search: /ch/gi,
    replace: "tx",
  },
};
```

**Examples:**

| Portuguese-style | ALUPEC | English |
| ---------------- | ------ | ------- |
| chiga            | txiga  | arrive  |
| chora            | txora  | cry     |
| chefo            | txefo  | boss    |
| chefo            | txeu   | a lot   |

---

### 3.2 ALUPEC_DIGRAPH_DJ (Word-List-Aware)

| Property      | Value                                              |
| ------------- | -------------------------------------------------- |
| **ID**        | `ALUPEC_DIGRAPH_DJ`                                |
| **Category**  | `digraph`                                          |
| **Severity**  | `error`                                            |
| **Pattern**   | `/\bj[aeiouáéíóú]\w*/gi`                           |
| **Message**   | "Use 'dj' instead of 'j' for /dʒ/ sound in ALUPEC" |
| **Autofix**   | None (requires word list validation)               |
| **Word List** | **Required**                                       |

**Linguistic Context:**
Not all words starting with "j" should become "dj". The word list validation prevents false positives by only flagging words where the "dj" form exists in the dictionary.

**Code:**

```typescript
export const J_TO_DJ_RULE: ALUPECRule = {
  id: "ALUPEC_DIGRAPH_DJ",
  name: "Use dj instead of j for /dʒ/ sound",
  category: "digraph",
  severity: "error",
  message: "Use 'dj' instead of 'j' for /dʒ/ sound in ALUPEC",
  pattern: /\bj[aeiouáéíóú]\w*/gi,
  // No autofix - requires word list validation in linter
};
```

**Word List Validation:**

```typescript
export function findDjForm(word: string): string | undefined {
  const lowerWord = word.toLowerCase();
  if (lowerWord.startsWith("j")) {
    const djForm = "dj" + lowerWord.slice(1);
    if (hasWord(djForm)) {
      return djForm;
    }
  }
  return undefined;
}
```

**Examples:**

| Detected | Correction | English | In Word List?   |
| -------- | ---------- | ------- | --------------- |
| janta    | djanta     | dinner  | ✅ Yes          |
| jinela   | djinela    | window  | ✅ Yes          |
| ja       | —          | already | ❌ No (no flag) |

---

### 3.3 ALUPEC_DIGRAPH_LH (Word-List-Aware)

| Property      | Value                                                      |
| ------------- | ---------------------------------------------------------- |
| **ID**        | `ALUPEC_DIGRAPH_LH`                                        |
| **Category**  | `digraph`                                                  |
| **Severity**  | `warning`                                                  |
| **Pattern**   | `/\b\w*l[iy][aeiouáéíóú]\w*/gi`                            |
| **Message**   | "Consider 'lh' instead of 'li/ly' for /ʎ/ sound in ALUPEC" |
| **Word List** | **Required**                                               |

**Code:**

```typescript
export function findLhForm(word: string): string | undefined {
  const lowerWord = word.toLowerCase();
  const liIndex = lowerWord.indexOf("li");
  if (liIndex !== -1) {
    const lhForm =
      lowerWord.slice(0, liIndex) + "lh" + lowerWord.slice(liIndex + 2);
    if (hasWord(lhForm)) {
      return lhForm;
    }
  }
  return undefined;
}
```

**Examples:**

| Detected | Correction | English        |
| -------- | ---------- | -------------- |
| familia  | familha    | family         |
| filio    | filhu      | son            |
| lista    | —          | list (no flag) |

---

### 3.4 ALUPEC_DIGRAPH_NH (Word-List-Aware)

| Property      | Value                                   |
| ------------- | --------------------------------------- |
| **ID**        | `ALUPEC_DIGRAPH_NH`                     |
| **Category**  | `digraph`                               |
| **Severity**  | `warning`                               |
| **Pattern**   | `/\b\w*n[iy][aeiouáéíóú]\w*/gi`         |
| **Message**   | "Consider 'nh' for /ɲ/ sound in ALUPEC" |
| **Word List** | **Required**                            |

**Code:**

```typescript
export function findNhForm(word: string): string | undefined {
  const lowerWord = word.toLowerCase();
  const niIndex = lowerWord.indexOf("ni");
  if (niIndex !== -1) {
    const nhForm =
      lowerWord.slice(0, niIndex) + "nh" + lowerWord.slice(niIndex + 2);
    if (hasWord(nhForm)) {
      return nhForm;
    }
  }
  return undefined;
}
```

**Examples:**

| Detected | Correction | English    |
| -------- | ---------- | ---------- |
| minino   | mininhu    | little boy |
| galinia  | galinha    | chicken    |

---

## 4. Calque Rules

Calques are borrowed words or phrases that have native Kriolu equivalents. These rules flag Portuguese borrowings that should be replaced with ALUPEC-standard Kriolu forms.

### 4.1 ALUPEC_CALQUE_MAS

| Property     | Value                                                                                        |
| ------------ | -------------------------------------------------------------------------------------------- |
| **ID**       | `ALUPEC_CALQUE_MAS`                                                                          |
| **Category** | `calque`                                                                                     |
| **Severity** | `warning`                                                                                    |
| **Pattern**  | `/\bmas\b/gi`                                                                                |
| **Message**  | "If this 'mas' means 'but', use 'ma' — 'mas' is also the comparative 'more'; verify meaning" |
| **Autofix**  | None (detect-only — requires contextual review)                                              |

**Linguistic Context:**
Portuguese "mas" (but) is commonly borrowed into Kriolu speech, where the standard form is "ma". But `mas` is a PT/Kr false friend: Kriolu `mas` is itself the comparative "more" (from PT `mais`), so a bare word-boundary match cannot tell the two apart — and the comparative is the common case.

**Detect-only (spec 042 defuse):** this rule deliberately has no `computeExpected` case, so `applyFix` is a no-op. Autofixing would rewrite "N krê mas kafé" (I want more coffee) into "N krê ma kafé" (I want but coffee) — a meaning change under cover of a one-character diff. A context-aware rule needs clause-boundary detection and is tracked separately.

**Code:**

```typescript
export const MAS_RULE: ALUPECRule = {
  id: "ALUPEC_CALQUE_MAS",
  name: "Prefer ma over mas",
  category: "calque",
  severity: "warning",
  message:
    "If this 'mas' means 'but', use 'ma' — 'mas' is also the comparative 'more'; verify meaning",
  pattern: /\bmas\b/gi,
  // No autofix - contextual
};
```

**Examples from Test Article:** every one of these is the comparative "more", i.e. a false positive that the rule flags for review and must not rewrite.

| Line | Context                                          |
| ---- | ------------------------------------------------ |
| L28  | "mesmu si **mas** tardi bu uza framework"        |
| L29  | "framework di nivel **mas** altu"                |
| L183 | "SQL injection (**mas** sobri es **mas** tardi)" |
| L187 | "é **mas** lejivel i ta sobrevive"               |
| L191 | "ResultSet **Mas** Fundu" (section heading)      |

---

### 4.2 ALUPEC_CALQUE_PORQUE

| Property     | Value                                                            |
| ------------ | ---------------------------------------------------------------- |
| **ID**       | `ALUPEC_CALQUE_PORQUE`                                           |
| **Category** | `calque`                                                         |
| **Severity** | `warning`                                                        |
| **Pattern**  | `/\b(porque\|porkê)\b/gi`                                        |
| **Message**  | "Use 'pamodi' instead of 'porque/porkê' for 'because' in Kriolu" |
| **Autofix**  | `porque/porkê` → `pamodi`                                        |

**Linguistic Context:**
The Portuguese conjunction "porque" (because) should be replaced with Kriolu "pamodi".

**Code:**

```typescript
export const PORQUE_RULE: ALUPECRule = {
  id: "ALUPEC_CALQUE_PORQUE",
  name: "Prefer pamodi over porque",
  category: "calque",
  severity: "warning",
  message: "Use 'pamodi' instead of 'porque/porkê' for 'because' in Kriolu",
  pattern: /\b(porque|porkê)\b/gi,
  autofix: {
    search: /(porque|porkê)/gi,
    replace: "pamodi",
  },
};
```

---

### 4.3 ALUPEC_CALQUE_NAO

| Property     | Value                                                  |
| ------------ | ------------------------------------------------------ |
| **ID**       | `ALUPEC_CALQUE_NAO`                                    |
| **Category** | `calque`                                               |
| **Severity** | `warning`                                              |
| **Pattern**  | `/\b(não\|nao)\b/gi`                                   |
| **Message**  | "Use 'ka' instead of 'não/nao' for negation in Kriolu" |
| **Autofix**  | `não/nao` → `ka`                                       |

**Linguistic Context:**
Kriolu negation uses "ka" placed before the verb, not the Portuguese "não". This is a simplified rule; full negation syntax validation (ka-before-verb) is planned for future phases.

**Code:**

```typescript
export const NAO_RULE: ALUPECRule = {
  id: "ALUPEC_CALQUE_NAO",
  name: "Prefer ka over não",
  category: "calque",
  severity: "warning",
  message: "Use 'ka' instead of 'não/nao' for negation in Kriolu",
  pattern: /\b(não|nao)\b/gi,
  autofix: {
    search: /(não|nao)/gi,
    replace: "ka",
  },
};
```

**Examples:**

| Portuguese | Kriolu    | English      |
| ---------- | --------- | ------------ |
| Não sei    | N ka sabi | I don't know |
| Não pode   | N ka podi | I can't      |

---

## 5. Function Word Rules

Function words are grammatical words (prepositions, conjunctions, articles) that often retain Portuguese forms in informal writing. These rules enforce ALUPEC-standard forms.

### 5.1 ALUPEC_FUNC_PRA

| Property     | Value                                                      |
| ------------ | ---------------------------------------------------------- |
| **ID**       | `ALUPEC_FUNC_PRA`                                          |
| **Category** | `function-word`                                            |
| **Severity** | `warning`                                                  |
| **Pattern**  | `/(?<=^\|\s)(pra\|p')(?=\s\|$\|[.,!?:;])/gi`               |
| **Message**  | "Use 'pa' instead of 'pra' or 'p'' for 'for/to' in Kriolu" |
| **Autofix**  | `pra/p'` → `pa`                                            |

**Code:**

```typescript
export const PRA_RULE: ALUPECRule = {
  id: "ALUPEC_FUNC_PRA",
  name: "Prefer pa over pra/p'",
  category: "function-word",
  severity: "warning",
  message: "Use 'pa' instead of 'pra' or 'p'' for 'for/to' in Kriolu",
  pattern: /(?<=^|\s)(pra|p')(?=\s|$|[.,!?:;])/gi,
  autofix: {
    search: /(pra|p')/gi,
    replace: "pa",
  },
};
```

---

### 5.2 ALUPEC_FUNC_N_APOSTROPHE

| Property    | Value                                             |
| ----------- | ------------------------------------------------- |
| **ID**      | `ALUPEC_FUNC_N_APOSTROPHE`                        |
| **Pattern** | `/(?<=^\|\s)n'(?=\s\|$\|[.,!?:;])/gi`             |
| **Message** | "Use 'na' instead of 'n'' for 'in the' in Kriolu" |
| **Autofix** | `n'` → `na`                                       |

---

### 5.3 ALUPEC_FUNC_K_APOSTROPHE

| Property    | Value                                                   |
| ----------- | ------------------------------------------------------- |
| **ID**      | `ALUPEC_FUNC_K_APOSTROPHE`                              |
| **Pattern** | `/(?<=^\|\s)(k'\|co)(?=\s\|$\|[.,!?:;])/gi`             |
| **Message** | "Use 'ku' instead of 'k'' or 'co' for 'with' in Kriolu" |
| **Autofix** | `k'/co` → `ku`                                          |

---

### 5.4 ALUPEC_FUNC_D_APOSTROPHE

| Property    | Value                                         |
| ----------- | --------------------------------------------- |
| **ID**      | `ALUPEC_FUNC_D_APOSTROPHE`                    |
| **Pattern** | `/(?<=^\|\s)d'(?=\s\|$\|[.,!?:;])/gi`         |
| **Message** | "Use 'di' instead of 'd'' for 'of' in Kriolu" |
| **Autofix** | `d'` → `di`                                   |

---

### 5.5 ALUPEC*FUNC_AND*\* — "and" Conjunction Rules

> **Note:** The previous `ALUPEC_FUNC_I_TO_E` rule was removed in spec 038 (ADR-0013). Its autofix `i` → `e` was linguistically wrong on three axes: it prescribed the Portuguese-influenced form (`e`), it overrode the ALUPEC spec form (`y`), and it created a copula homonymy (`e`/`é` means "is"). Spec 038 replaced it with two purpose-built rules described below.

See [ADR-0013: ALUPEC "and" conjunction design](../adr/0013-alupec-and-conjunction-design.md) for the linguistic rationale and the four-form policy: `ku` (NP coordination, preferred), `y`/`i` (clausal coordination), never `e` (which is the copula).

#### 5.5.1 ALUPEC_FUNC_AND_CONSISTENCY (default ON)

| Property           | Value                                                        |
| ------------------ | ------------------------------------------------------------ |
| **ID**             | `ALUPEC_FUNC_AND_CONSISTENCY`                                |
| **Category**       | `function-word`                                              |
| **Severity**       | `warning`                                                    |
| **Implementation** | Document-level `validate(text)` callback (not pattern-based) |
| **Autofix**        | None                                                         |

**Behavior:** Counts standalone `i`/`e`/`y` tokens across the whole document. Fires when at least two variants are present **and the minority variant has ≥2 occurrences**, emitting one `RuleMatch` per minority-variant token (so the user sees each instance highlighted). Tolerates a single typo.

**Tokenizer skips:**

- Fenced code blocks (` `...` `)
- Inline code spans (`` `...` ``)
- YAML/MDX frontmatter blocks
- JSX expressions (`{...}`)
- Sentence-initial English pronoun `I`
- Sentence-initial Kriolu copula `É`

**Examples:**

| Input                                 | Counts        | Matches                |
| ------------------------------------- | ------------- | ---------------------- |
| `pai i mae` (all `i`, single variant) | i:1           | 0                      |
| `i ×5, e ×1` (minority `e` < 2)       | i:5, e:1      | 0                      |
| `i ×5, e ×2`                          | i:5, e:2      | 2 (on the `e` tokens)  |
| `i ×5, e ×3, y ×2`                    | i:5, e:3, y:2 | 5 (3 on `e`, 2 on `y`) |

#### 5.5.2 ALUPEC_FUNC_AND_SPEC (opt-in, `strictSpec: true`)

| Property           | Value                                                                                              |
| ------------------ | -------------------------------------------------------------------------------------------------- |
| **ID**             | `ALUPEC_FUNC_AND_SPEC`                                                                             |
| **Category**       | `function-word`                                                                                    |
| **Severity**       | `info`                                                                                             |
| **Implementation** | Pattern-based `validate(text)` callback, registered only when `createLinter({ strictSpec: true })` |
| **Autofix**        | None                                                                                               |

**Behavior:** Educational rule. Fires per standalone `i`/`e`/`y` token with policy-appropriate messages:

- **`e` standalone** → message: _"`e`/`é` is the copula 'is' in Kriolu — use `ku` (NP) or `y`/`i` (clausal) for 'and'."_
- **`i` or `y` between two capital-letter neighbors** → message: _"NP coordination — consider `ku` (preferred per ALUPEC spec for two nouns)."_
- **`i` or `y` in clausal context** (lowercase or punctuation neighbor) → **no match** (the form is fine for clauses)

**Examples (with `strictSpec: true`):**

| Input                  | Match?             | Reason                                    |
| ---------------------- | ------------------ | ----------------------------------------- |
| `Pandas i NumPy`       | yes (info, on `i`) | NP heuristic — both neighbors capitalized |
| `Fásil di lé i skrebi` | no                 | clausal — neighbors lowercase             |
| `pai e mae`            | yes (info, on `e`) | always flag `e` as "and"                  |

**Configuration:** Enable via `papia.config.json` (`{alupec: {strictSpec: true}}`) or the VS Code setting `alupec.strictSpec`. The config-file value wins over the setting; default is `false`.

---

## 6. Word List System

### Overview

The ALUPEC linter uses a **3,653-entry word list** extracted from the Peace Corps Cape Verdean Kriolu Dictionary. This word list enables:

1. **Word-list-aware digraph rules**: Only flag j→dj, li→lh, ni→nh when the corrected form exists
2. **Variant lookup**: Map non-ALUPEC spellings to correct forms
3. **Part-of-speech queries**: Identify verbs, nouns, etc. for future grammar rules

### Data Structure

```typescript
interface WordEntry {
  word: string; // Kriolu word in ALUPEC spelling
  english: string; // English translation
  variants: string[]; // Alternative spellings (non-ALUPEC)
  pos?: PartOfSpeech; // Part of speech
  dialect: "badiu" | "sanpajudu" | "common";
  alupec_verified: boolean;
  confidence: number; // Extraction confidence 0-1
}

interface WordList {
  version: string;
  source: string;
  generated_at: string;
  stats: {
    total_entries: number; // 3,653
    with_variants: number;
    by_pos: Record<string, number>;
    unique_words: number;
  };
  entries: WordEntry[];
}
```

### Pre-computed Lookups

For O(1) access, the word list module pre-computes:

```typescript
// Main lookups
const wordSet = new Set<string>(); // All ALUPEC words
const variantToWord = new Map(); // variant → correct spelling
const wordToEntry = new Map(); // word → full entry

// Digraph-specific sets
const djWords = new Set<string>(); // Words containing 'dj'
const lhWords = new Set<string>(); // Words containing 'lh'
const nhWords = new Set<string>(); // Words containing 'nh'
const txWords = new Set<string>(); // Words containing 'tx'
```

### Key Functions

```typescript
// Check if word is in dictionary
function hasWord(word: string): boolean;

// Get correct spelling for a variant
function getCorrectSpelling(variant: string): string | undefined;

// Digraph transformations
function findDjForm(word: string): string | undefined;
function findLhForm(word: string): string | undefined;
function findNhForm(word: string): string | undefined;

// Part-of-speech queries
function isVerb(word: string): boolean;
function isNoun(word: string): boolean;
function getWordsByPos(pos: PartOfSpeech): WordEntry[];
```

### Usage in Linter

The linter checks word-list-aware rules specially:

```typescript
private runRule(rule: ALUPECRule, text: string): RuleResult {
  const requiresWordList = WORDLIST_RULE_IDS.has(rule.id);

  // ...

  if (requiresWordList) {
    const correctedForm = validateDigraphMatch(matchedWord, rule.id);
    // Skip if no correction found (not a real violation)
    if (!correctedForm) continue;

    matches.push({
      start: match.index,
      end: match.index + matchedWord.length,
      found: matchedWord,
      expected: correctedForm,  // From word list
    });
  }
}
```

---

## 7. Real-World Examples

### Test Article Summary

**File:** `docs/skrebe/article.md`
**Content:** Java JDBC tutorial written in Kriolu
**Stats:** 773 lines, 875 Kriolu words, 6,199 characters

### Issues Detected

| Category       | Rule                        | Count  | Severity |
| -------------- | --------------------------- | ------ | -------- |
| Forbidden Char | ALUPEC_CHAR_TILDE_O         | 1      | Error    |
| Calque         | ALUPEC_CALQUE_MAS           | 8      | Warning  |
| Function Word  | ALUPEC_FUNC_AND_CONSISTENCY | (n/a)  | Warning  |
| **Total**      |                             | **16** |          |

### Detailed Examples

#### Error: Forbidden Character õ

```
Line 119: "diskonpõe-l"
          ^^^^^^^^
Suggestion: "diskonpon-el" (Use 'on' instead of 'õ')
```

#### Warning: Calque mas → ma

```
Line 28:  "mesmu si mas tardi bu uza framework"
                  ^^^
Line 29:  "framework di nivel mas altu"
                            ^^^
Line 187: "é mas lejivel i ta sobrevive"
             ^^^
```

**Not corrected** — all three are the comparative "more", not the conjunction "but", so the rule flags them for review and offers no autofix. Rewriting them to `ma` would change the meaning ("more legible" → "but legible"). This is why the rule is detect-only; see §4.1.

#### Warning: Function Word i → e

```
Line 17:  "JDBC i manera ki es ta trabadja"
               ^
Line 19:  "ta le i skrebe dadus"
               ^
Line 187: "é mas lejivel i ta sobrevive"
                         ^
```

**Corrected:**

```
Line 17:  "JDBC e manera ki es ta trabadja"
Line 19:  "ta le e skrebe dadus"
Line 187: "é ma lejivel e ta sobrevive"
```

---

## 8. Improvement Suggestions

### 8.1 False Positive Reduction

**Issue:** The `i → e` rule may flag legitimate pronoun usage.

**Suggestion:** Implement context-aware analysis:

- Check if "i" follows a verb (likely pronoun)
- Check if "i" is between two nouns (likely conjunction)
- Use part-of-speech tagging from the word list

```typescript
// Proposed enhancement
function isLikelyConjunction(text: string, position: number): boolean {
  const before = getWordBefore(text, position);
  const after = getWordAfter(text, position);

  // If both neighbors are nouns, likely conjunction
  if (isNoun(before) && isNoun(after)) return true;

  // If preceded by a verb, likely pronoun
  if (isVerb(before)) return false;

  return true; // Default to conjunction
}
```

### 8.2 Missing Rule Categories

**TMA (Tense-Mood-Aspect) Markers:**

- Validate correct usage of `ta` (progressive)
- Validate correct usage of `sa ta` (continuous)
- Flag Portuguese-style tense constructions

**Negation Syntax:**

- Validate `ka` placement before verbs
- Flag `ka` in wrong position
- Handle double negation patterns

**Pluralization:**

- Many Kriolu nouns don't change form for plural
- Flag Portuguese-style -s plurals where inappropriate

### 8.3 Autofix Improvements

**Current limitation:** Some rules lack autofix because corrections depend on context.

**Suggestions:**

1. Add confidence scores to autofixes
2. Offer multiple suggestions when ambiguous
3. Allow users to add words to a personal dictionary

### 8.4 UI/UX Improvements

1. **Quick-fix all:** Button to apply all autofixes at once
2. **Ignore rule:** Allow users to suppress specific rules
3. **Learn from corrections:** Track user corrections to improve suggestions
4. **Severity filtering:** Show only errors, or errors + warnings

### 8.5 Performance Optimizations

1. **Incremental linting:** Only re-lint changed paragraphs
2. **Web Worker:** Move linting to background thread
3. **Caching:** Cache results for unchanged text blocks

---

## 9. Research Directions

### 9.1 Academic Resources

**Primary Sources:**

- **Veiga, Manuel (2000)** - "Le créole du Cap-Vert: étude grammaticale descriptive et contrastive"
- **Baptista, Marlyse (2002)** - "The Syntax of Cape Verdean Creole: The Sotavento Varieties"
- **Lang, Jürgen (2009)** - "Les langues des autres dans la créolisation"

**ALUPEC Official Documents:**

- Decree-Law 67/98 (original ALUPEC standardization)
- Decree-Law 8/2009 (ALUPEC revision)
- Instituto de Investigação e Património Culturais (IIPC) guidelines

### 9.2 Community Resources

**Native Speaker Networks:**

- Cape Verdean diaspora communities (Boston, Rotterdam, Lisbon)
- Social media groups for Kriolu language enthusiasts
- University of Cape Verde (Uni-CV) linguistics department

**Online Resources:**

- Kriolu.info - Community dictionary project
- Cape Verdean Wikipedia (closed, but archived)
- Peace Corps Kriolu language materials

### 9.3 Corpus Development

**Goal:** Build a validated corpus of ALUPEC-compliant text for:

1. Training data for future AI-assisted corrections
2. Frequency analysis for rule prioritization
3. Dialectal variation documentation

**Potential Sources:**

- Cape Verdean government publications
- Religious texts (Bible, liturgical materials)
- Literature (poetry, novels, song lyrics)
- News media (A Semana, Expresso das Ilhas)

### 9.4 Dialectal Considerations

Kriolu has two main dialect groups:

- **Sotavento** (southern islands): Santiago (Badiu), Fogo, Brava, Maio
- **Barlavento** (northern islands): São Vicente (Sanpadjudu), Santo Antão, São Nicolau, Sal, Boa Vista

**Future improvements:**

- Tag words by dialect origin
- Offer dialect-specific suggestions
- Document phonological differences affecting orthography

### 9.5 Integration Opportunities

**Machine Learning:**

- Train a spell-checker on ALUPEC corpus
- Develop Portuguese → Kriolu translation suggestions
- Create a grammar checker for TMA and negation

**External Services:**

- Integrate with Hunspell for general spell-checking
- Connect to translation memory systems
- API for third-party applications

---

## Appendix A: Rule Summary Table

| ID                            | Category       | Severity | Pattern                         | Autofix          |
| ----------------------------- | -------------- | -------- | ------------------------------- | ---------------- |
| ALUPEC_CHAR_CEDILLA           | forbidden-char | error    | `/ç/gi`                         | ✅ ç→s           |
| ALUPEC_CHAR_TILDE_O           | forbidden-char | error    | `/õ/gi`                         | ✅ õ→on          |
| ALUPEC_CHAR_TILDE_A           | forbidden-char | warning  | `/ã/gi`                         | ❌               |
| ALUPEC_DIGRAPH_TX             | digraph        | error    | `/\bch(?=[aeiou])/gi`           | ✅ ch→tx         |
| ALUPEC_DIGRAPH_DJ             | digraph        | error    | `/\bj[aeiou]\w*/gi`             | 🔍 Word list     |
| ALUPEC_DIGRAPH_LH             | digraph        | warning  | `/\b\w*l[iy][aeiou]\w*/gi`      | 🔍 Word list     |
| ALUPEC_DIGRAPH_NH             | digraph        | warning  | `/\b\w*n[iy][aeiou]\w*/gi`      | 🔍 Word list     |
| ALUPEC_CALQUE_MAS             | calque         | warning  | `/\bmas\b/gi`                   | ❌ (detect-only) |
| ALUPEC_CALQUE_PORQUE          | calque         | warning  | `/\b(porque\|porkê)\b/gi`       | ✅ →pamodi       |
| ALUPEC_CALQUE_NAO             | calque         | warning  | `/\b(não\|nao)\b/gi`            | ✅ →ka           |
| ALUPEC_FUNC_PRA               | function-word  | warning  | `/(?<=\s)(pra\|p')(?=\s)/gi`    | ✅ →pa           |
| ALUPEC_FUNC_N_APOSTROPHE      | function-word  | warning  | `/(?<=\s)n'(?=\s)/gi`           | ✅ n'→na         |
| ALUPEC_FUNC_K_APOSTROPHE      | function-word  | warning  | `/(?<=\s)(k'\|co)(?=\s)/gi`     | ✅ →ku           |
| ALUPEC_FUNC_D_APOSTROPHE      | function-word  | warning  | `/(?<=\s)d'(?=\s)/gi`           | ✅ d'→di         |
| ALUPEC_FUNC_AND_CONSISTENCY   | function-word  | warning  | `validate(text)` document-level | ❌ (no autofix)  |
| ALUPEC_FUNC_AND_SPEC (opt-in) | function-word  | info     | `validate(text)` document-level | ❌ (no autofix)  |

---

## Appendix B: File Locations

```
packages/text-core/src/alupec/
├── linter.ts              # Main ALUPECLinter class
├── types.ts               # TypeScript interfaces
├── wordlist.ts            # Dictionary utilities
├── alupec-wordlist.json   # 3,653-entry word list
└── rules/
    ├── forbidden-chars.ts # 3 rules
    ├── digraphs.ts        # 4 rules
    ├── calques.ts         # 3 rules
    └── function-words.ts  # 5 rules
```

---

_Generated with [Claude Code](https://claude.ai/claude-code)_
