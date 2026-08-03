# ALUPEC Rules Reference

Complete rule set for proofreading Kriolu text against ALUPEC orthographic standards. Derived from the Skrebe ALUPEC linting system and Cape Verdean Creole linguistic research.

## ALUPEC Alphabet

**24 letters:** A B D E F G H I J K L M N Nh O P R S T U V X Y Z
**4 official digraphs:** DJ, LH, NH, TX
**Additional digraph:** RR (for /r/ sound internally)
**Reserved letters:** C, Q, W (loanwords and proper names only)

ALUPEC is a **phonemic orthography** — one sound = one symbol. It prioritizes Kriolu phonology over Portuguese etymological spelling.

---

## Rule Categories

### 1. Forbidden Characters (Severity: Error)

Portuguese diacritics are not used in ALUPEC.

| ID           | Pattern | Replacement | Confidence               | Notes                                                       |
| ------------ | ------- | ----------- | ------------------------ | ----------------------------------------------------------- |
| CHAR_CEDILLA | ç       | s           | High — always autofix    | Portuguese /s/ before a,o,u → ALUPEC uses 's' consistently  |
| CHAR_TILDE_O | õ       | on          | High — always autofix    | Nasal vowel written explicitly as vowel+N                   |
| CHAR_TILDE_A | ã       | an          | Medium — flag for review | Usually 'an', but some words may differ. Warn, don't error. |

**Examples:**

- coração → korason (heart)
- cabeça → kabesa (head)
- põe → pon (puts)
- mãe → man (mother)

### 2. Digraph Rules (Severity: Error/Warning)

| ID         | Pattern                                | Replacement | Severity | Requires word list?          |
| ---------- | -------------------------------------- | ----------- | -------- | ---------------------------- |
| DIGRAPH_TX | Word-initial `ch` before a vowel       | tx          | Error    | No — high confidence         |
| DIGRAPH_DJ | Word-initial `j` before a vowel        | dj          | Error    | Yes — only if dj-form exists |
| DIGRAPH_LH | `li` or `ly` before a vowel (internal) | lh          | Warning  | Yes — only if lh-form exists |
| DIGRAPH_NH | `ni` or `ny` before a vowel (internal) | nh          | Warning  | Yes — only if nh-form exists |

**Key principle:** Not all `j`-initial words become `dj`. The word "ja" (already) stays as "ja". Only apply dj/lh/nh corrections when the ALUPEC form is attested.

**Digraph phonetics:**

| Digraph | IPA  | Sound            | English equivalent |
| ------- | ---- | ---------------- | ------------------ |
| TX      | /tʃ/ | "ch" in "church" | church, chair      |
| DJ      | /dʒ/ | "j" in "jump"    | jump, judge        |
| LH      | /ʎ/  | "ll" in million  | million, billion   |
| NH      | /ɲ/  | "ñ" in mañana    | canyon, onion      |

**Examples:**

- chiga → txiga (arrive), chora → txora (cry), chefo → txefo (boss)
- janta → djanta (dinner), jinela → djinela (window), BUT ja stays ja
- familia → familha (family), filio → filhu (son), BUT lista stays lista
- minino → mininhu (little boy), galinia → galinha (chicken)

### 3. Calque Rules (Severity: Warning)

Portuguese/English borrowings that have standard Kriolu equivalents.

| ID            | Pattern                    | Replacement       | Notes                                                   |
| ------------- | -------------------------- | ----------------- | ------------------------------------------------------- |
| CALQUE_MAS    | mas (as conjunction "but") | ma                | Very frequent in Portuguese-influenced text             |
| CALQUE_PORQUE | porque, porkê              | pamodi (or pabia) | "because" — use Kriolu form                             |
| CALQUE_NAO    | não, nao                   | ka                | Kriolu negation is preverbal "ka", not Portuguese "não" |

**Important:** "mas" can also mean "more" in comparative contexts (e.g., "mas grandi" = bigger). In comparative usage, it's valid Kriolu. Only flag standalone conjunction "but" usage.

**Examples:**

- Portuguese: "Não sei" → Kriolu: "N ka sabi" (I don't know)
- Portuguese: "mas ele foi" → Kriolu: "ma el bai" (but he went)
- Portuguese: "porque sim" → Kriolu: "pamodi sin" (because yes)

### 4. Function Word Rules (Severity: Warning)

Grammatical words that often retain Portuguese forms in informal writing.

| ID           | Pattern          | Replacement | Notes                             |
| ------------ | ---------------- | ----------- | --------------------------------- |
| FUNC_PRA     | pra, p' (for/to) | pa          | Standard Kriolu preposition       |
| FUNC_N_APOST | n' (in the)      | na          | Expanded form preferred in ALUPEC |
| FUNC_K_APOST | k', co (with)    | ku          | Standard Kriolu preposition       |
| FUNC_D_APOST | d' (of)          | di          | Standard Kriolu preposition       |

> "and" is **not** a function-word autofix. See § 5 (AND Rule) — papia ≥0.2.0 emits a no-autofix consistency diagnostic and never rewrites `i`→`e`.

**Examples:**

- "pra kaza" → "pa kaza" (to the house)
- "n' tera" → "na tera" (in the land)

### 5. AND Rule (Consistency-First)

> _This section mirrors [ADR-0013](https://github.com/deznode/papia-studio/blob/main/docs/adr/0013-alupec-and-conjunction-design.md) (papia-studio) and FR-009 of spec 042. Sync convention: refresh on `@papia/text-cli` minor bumps._

**The 4-form landscape for Kriolu "and":**

| Form | When it's right                                                             | Notes                                                                                                                                                 |
| ---- | --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ku` | Coordinating noun phrases (`pai ku mai`, `Pandas ku NumPy`, `Java ku JDBC`) | APiCS Survey 31 (Brava); spec-recommended for NP                                                                                                      |
| `y`  | Spec-correct clausal coordination                                           | Decreto-Lei 8/2009; "for further study" letter                                                                                                        |
| `i`  | Common clausal coordination; widely accepted for NP in casual register      | Real-world dominant form                                                                                                                              |
| `e`  | **NEVER correct for "and"**                                                 | `e` / `é` is the 3rd-person copula ("is"). Substituting `i → e` flips meaning: `lé i skrebi` ("read and write") → `lé e skrebi` ("read **is** write") |

**Why this matters:** Earlier versions of papia and this skill autofixed `i → e` for "and". That was wrong on three independent axes — spec-wrong (the spec form is `y`, not `e`), direction-wrong (Portuguese uses `e`, so the fix produced _more_ Portuguese-influenced text), and semantically harmful (it flipped meaning via copula homonymy). The rule and its autofix were deleted in `@papia/text-cli@0.2.0` (spec 038).

**Diagnostic shape (papia ≥0.2.0):**

`ALUPEC_FUNC_AND_CONSISTENCY` is a **document-level** rule. When a document mixes `i`/`y`/`ku` for "and" (≥2 variants, minority variant ≥2 occurrences), papia emits **one diagnostic** at the first non-dominant occurrence:

```json
{
  "ruleId": "ALUPEC_FUNC_AND_CONSISTENCY",
  "severity": "warning",
  "message": "Mixed 'and' forms (i: 4, y: 2, ku: 1). Pick one and apply consistently throughout the document.",
  "line": 12,
  "column": 8,
  "data": {
    "related_positions": [
      { "start": 184, "end": 185 },
      { "start": 302, "end": 303 }
    ]
  }
}
```

**Read the message, not the count.** A single AND*CONSISTENCY diagnostic in `kriolu-report.md` represents \_N* underlying occurrences — `N` is encoded in the message (`i: 4, y: 2, ku: 1` = 7 occurrences total). Don't conclude "1 inconsistency" from a single bullet point.

**Three rules, one config knob:**

- **`ALUPEC_FUNC_AND_CONSISTENCY`** — default ON, `warning`, no autofix. Enforces self-consistency only; picks no winner.
- **`ALUPEC_FUNC_AND_COPULA`** — default OFF, opt-in via `papia.config.json` `alupec.strictSpec: true`, no autofix. Hard-flags `e` when it is used as "and" (`e`/`é` is the copula "is").
- **`ALUPEC_FUNC_AND_NP_NUDGE`** — default OFF, opt-in via the same `alupec.strictSpec: true`, `info`, no autofix. Nudges toward `ku` for NP coordination.

**Skill default behavior:** When you see an AND_CONSISTENCY diagnostic during review, recommend the author **pick one** of `ku`/`y`/`i` and apply throughout. If they ask which to pick, lean toward the spec policy: `ku` for noun coordination, `y` or `i` for clauses, **never `e`**. If the document is mostly consistent with one form and mixed only by typo, recommend the dominant form.

**Disambiguation cases (do NOT flag — leave as-is):**

- Sentence-initial English `I` (in code samples, English headings).
- Sentence-initial Kriolu `É` (the copula with diacritic — different word).
- `i` / `e` / `y` inside code fences, inline code, frontmatter, JSX expressions — the linter already skips these.

**Wrong fixes to NEVER apply (anti-examples, verbatim from the deprecated rule):**

| Original           | Wrong fix          | Why it's wrong                                           |
| ------------------ | ------------------ | -------------------------------------------------------- |
| `lé i skrebi`      | `lé e skrebi`      | Flips meaning to "read **is** write" via copula homonymy |
| `aplikason i bazi` | `aplikason e bazi` | NP coordination — use `ku` or leave as `i`; never `e`    |
| `Java i kualker`   | `Java e kualker`   | NP coordination — use `ku` or leave as `i`; never `e`    |
| `JDBC i manera`    | `JDBC e manera`    | Same — `e` introduces copula homonymy                    |

### 6. RR Rule

- /r/ sound is written as **RR** word-internally
- Written as **R** at word beginnings
- Distinction: karu (expensive) vs karru (cart)

---

## TMA (Tense-Mood-Aspect) Markers

Kriolu uses **preverbal markers** instead of verb conjugation. These are grammatically critical and vary by dialect.

### Progressive Aspect

| Dialect        | Markers                              | Examples                     |
| -------------- | ------------------------------------ | ---------------------------- |
| **Sotavento**  | sa, sa ta, sata, ata, sta ta, sta na | "N sa ta kume" (I am eating) |
| **Barlavento** | ta, ti ta, sta                       | "N ti ta kume" (I am eating) |

### Other Major Markers

| Marker | Function                        | Position            | Both dialects? |
| ------ | ------------------------------- | ------------------- | -------------- |
| ta     | Habitual / progressive / future | Preverbal           | Yes            |
| -ba    | Anterior (past)                 | Verb suffix         | Yes            |
| dja    | Completive aspect               | Preverbal or adverb | Yes            |
| al     | Modal                           | Preverbal           | Yes            |

### TMA Combination Patterns (valid, do not flag)

- ta + sta ta + V (future progressive)
- dja + subject + sta ta / sata + V (completed progressive)
- al + ta + V (modal + habitual/future)

### TMA Consistency Check

Flag when a text **mixes progressive markers from different dialects** without apparent code-switching:

- Using both "sa ta" (Sotavento) and "ti ta" (Barlavento) in the same paragraph
- Mixing "sata" with "sta" inconsistently

This is a **warning**, not an error — some speakers do mix forms.

---

## Negation System

### Sotavento (Santiago)

- Preverbal marker **ka**
- Pattern: Subject + ka + verb
- Example: "N ka sabe nada di keli" (I don't know anything about that)

### Key Rules

- Never replace "ka" with Portuguese "não"
- Check for NPI (Negative Polarity Item) concord: "ka... nada", "ka... nunka"
- "ka" must appear before the verb, not after

---

## Dialect Reference

### Sotavento (Leeward, Southern)

- Islands: Maio, Santiago, Fogo, Brava
- Reference variety: Santiago (Badiu)
- Older, more creole-like (basilectal)
- First-person pronoun: [ñ] (nasalized)

### Barlavento (Windward, Northern)

- Islands: Boavista, Sal, São Nicolau, São Vicente, Santo Antão
- Reference variety: São Vicente (Sanpadjudu)
- Closer to Portuguese (acrolectal)
- First-person pronoun: [m] (maintained consonant)
- Retains palato-alveolar fricative [š]

### Phonological Differences

| Feature                   | Sotavento                         | Barlavento       |
| ------------------------- | --------------------------------- | ---------------- |
| "I" pronoun (from PT mim) | [ñ]                               | [m]              |
| Palato-alveolar fricative | Absent                            | [š] present      |
| Verb stress (Santiago)    | Stress shifts backward in present | Standard pattern |

---

## Handling Spelling Variation

ALUPEC does not fully standardize spelling. Documented variations include:

| Variant A | Variant B | Status                                              |
| --------- | --------- | --------------------------------------------------- |
| sempri    | senpri    | Both attested in academic corpus                    |
| nel       | n-el      | Both valid (compact vs morphologically transparent) |
| mãi       | main      | Both used for "mother" (tilde vs explicit nasal)    |

**Strategy:** Accept both variants. Flag **inconsistency within the same document** — e.g., "This text uses 'sempri' on line 5 but 'senpri' on line 23."

---

## Features Marked for Further Study (Be Conservative)

Per Decreto-Lei n.º 8/2009, these remain officially unstandardized:

- Accentuation (acentuason)
- Tilde usage beyond basic nasalization
- Letters Ñ, Y, LH — their role and necessity

Do not flag accent/tilde usage as errors unless it clearly involves a Portuguese diacritic (ç, õ).
