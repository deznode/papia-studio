# Common Errors and Style Guide

Patterns of Portuguese/English interference in Kriolu text, plus style conventions for natural writing. Use this reference to evaluate text quality beyond mechanical ALUPEC rule compliance.

## Portuguese Interference Patterns

These are the most common ways Portuguese creeps into Kriolu writing. They range from direct borrowings to structural calques.

### Direct Borrowings (High Frequency)

| Portuguese     | Kriolu         | Category      | Notes                                                                                                                                                                                                                    |
| -------------- | -------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| mas (but)      | ma             | Calque        | Most common borrowing — **but only when meaning "but". See "Cross-language false friends" below.**                                                                                                                       |
| porque / porkê | pamodi, pabia  | Calque        | "because"                                                                                                                                                                                                                |
| não / nao      | ka (preverbal) | Calque        | Negation system is fundamentally different                                                                                                                                                                               |
| também         | tanbe          | Spelling      | Portuguese spelling retained                                                                                                                                                                                             |
| então          | nton           | Spelling      |                                                                                                                                                                                                                          |
| com            | ku             | Function word |                                                                                                                                                                                                                          |
| para / pra     | pa             | Function word |                                                                                                                                                                                                                          |
| de / d'        | di             | Function word |                                                                                                                                                                                                                          |
| i / y / ku     | (no autofix)   | Function word | "and" — papia ≥0.2.0 emits one document-level `ALUPEC_FUNC_AND_CONSISTENCY` diagnostic when forms are mixed. Pick one consistently. **Never `e`** (that's the copula "is"). See `references/alupec-rules.md` § AND rule. |

### Cross-language false friends (critical for disambiguation)

The `mas` / `ma` pair causes the most over-correction. Both Kriolu forms are **valid Kriolu** — `mas` is not always a calque. The LLM disambiguation pass must check syntactic context before applying `mas→ma`. (For "and", there is **no** `i→e` fix — see the `#### i / e` note below and `references/alupec-rules.md` § AND rule.)

#### `mas` / `ma` / `mais`

|            | `mas`                            | `ma`                            | `mais`   |
| ---------- | -------------------------------- | ------------------------------- | -------- |
| Kriolu     | "more" (comparative) — **valid** | "but" (conjunction) — **valid** | not used |
| Portuguese | "but" (conjunction)              | (different word)                | "more"   |

The calque is Portuguese-speakers reaching for Portuguese `mas` ("but") in Kriolu text where the right word is `ma`. But Kriolu also has `mas` meaning "more" — that one is correct and must be left alone.

**Disambiguation:**

| Context                                                           | Example                      | Reading                               | Action                       |
| ----------------------------------------------------------------- | ---------------------------- | ------------------------------------- | ---------------------------- |
| `mas` followed by adjective/adverb                                | "É mas grandi" (it's bigger) | Comparative "more" — valid Kriolu     | **Leave alone**              |
| `mas` between clauses (often after comma, or starting a contrast) | "N kre bai, mas N ka podi"   | Conjunction "but" — Portuguese calque | **Fix to `ma`**              |
| Ambiguous (no clear adjective and clauses unclear)                | —                            | —                                     | Leave alone, flag in sidecar |

Note: papia (as of v0.2.0) has no POS tagging and flags every `mas` as `CALQUE_MAS`. The skill's step-4 disambiguation handles the comparative carveout. A future papia release will encode this rule directly — when it ships, `CALQUE_MAS` will only fire on the conjunction case and the LLM's appeals docket here will shrink.

#### `i` / `y` / `ku` (the "and" forms) vs `e` (the copula)

|            | `i` / `y` / `ku`                                                                            | `e` / `é`                                           |
| ---------- | ------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| Kriolu     | "and" — `ku` (NP coordination), `y` (spec clausal), `i` (common clausal/NP) — **all valid** | 3rd-person copula "is" — valid, **but never "and"** |
| Portuguese | —                                                                                           | "and" (conjunction)                                 |

`i` is **not** a Kriolu pronoun — the canonical wordlist enumerates 13 pronouns and none is `i`. `i` between nouns or clauses is the conjunction "and". papia ≥0.2.0 does **not** autofix it; it emits a document-level `ALUPEC_FUNC_AND_CONSISTENCY` warning only when a document mixes `i`/`y`/`ku`. **Never substitute `e`** — that flips meaning via copula homonymy (`lé i skrebi` "read and write" → `lé e skrebi` "read _is_ write"). See `references/alupec-rules.md` § AND rule for the full policy.

### Structural Calques (Harder to Detect)

These involve Portuguese sentence structures used with Kriolu words:

1. **Verb conjugation instead of TMA markers**
   - Wrong: "Eu estou comendo" pattern → "N sta kumeba"
   - Right: "N sa ta kume" (using preverbal progressive marker)

2. **Portuguese word order in questions**
   - Wrong: "Undi é ki bu ta bai?" (where Portuguese interrogative pattern)
   - Right: "Bu ta bai undi?" or "Undi bu ta bai?" (Kriolu pattern)

3. **Portuguese plural marking**
   - Wrong: "livros" (Portuguese -s plural)
   - Right: "livru" (Kriolu often uses bare noun, context provides number)
   - Note: Some Kriolu words do take -s plural — this varies

4. **Portuguese articles**
   - Wrong: "o/a" before nouns (Portuguese definite articles)
   - Right: Kriolu typically omits articles or uses demonstratives

### English Interference (in tech/educational content)

When writing Kriolu for technical topics (common in Skola pipeline):

| Pattern                    | Issue                              | Guidance                                                                |
| -------------------------- | ---------------------------------- | ----------------------------------------------------------------------- |
| English tech terms         | Not inherently wrong               | Keep common terms in English: "container", "API", "commit", "framework" |
| English sentence structure | SVO calque                         | Kriolu is also SVO, but has distinct topic-comment patterns             |
| Code-switching             | English phrases embedded in Kriolu | Acceptable for tech terms; flag full English clauses                    |

**Rule of thumb for tech terms:** If the term has no established Kriolu equivalent and is widely used in Portuguese tech writing too, keep it in English. Don't invent Kriolu neologisms.

---

## Style Conventions for Natural Kriolu

### Register and Tone

- **Default register:** Informal, conversational. Kriolu is primarily a spoken language; overly formal register sounds unnatural.
- **Educational content (Skola):** Slightly more structured but still warm. Use "nos" (we) to include the reader.
- **Tech content:** Mix Kriolu prose with English terms naturally. Don't force Kriolu translations for established tech vocabulary.

### Kriolu-specific phrasing (Skola brand)

For Skola content specifically:

- Tagline: "Nos ta studa, nos ta kria, nos ta partilha" (We study, we create, we share)
- Use "bu" (you, singular informal) when addressing the reader directly
- Use "nos" (we) for inclusive/collaborative voice

### Sentence Flow

- Kriolu favors shorter sentences than Portuguese
- Topic-comment structure is natural: "Es livru li, N gosta txeu" (This book, I like a lot)
- Serial verb constructions are idiomatic: "N bai kume" (I went-eat = I went to eat)

### Common Naturalness Issues

| Issue                    | Example                                | Improvement                             |
| ------------------------ | -------------------------------------- | --------------------------------------- |
| Over-formal register     | "Permita-me informar que..."           | "Ofo, N ta splika..."                   |
| Portuguese syntax calque | "É importante que..."                  | "É importanti..." or rephrase           |
| Unnecessary articles     | "un bon livru"                         | "bon livru" (articles often optional)   |
| Mixed dialect markers    | "sa ta" then "ti ta" in same paragraph | Pick one dialect's markers consistently |

---

## Few-Shot Examples of Correct ALUPEC Text

These examples demonstrate natural, ALUPEC-compliant Kriolu writing. Use them to calibrate your expectations for what "correct" looks like.

### Example 1: Educational/Tutorial (Sotavento)

```
JDBC e manera ki Java ta konekta ku bazi di dadus. Kuandu bu programa
prisiza le o skrebe dadus, JDBC ta fornese interface entre bu
aplikason ku bazi di dadus.

Pa bu kumesa, bu ta prisiza un driver. Es driver e un ponte entre
Java ku kualker bazi di dadus rilasional — MySQL, PostgreSQL, o Oracle.
```

**Why this is good:**

- Function words correct: "ku" (and / with), "di" (of), "pa" (for); "e" here is the copula "is" (never "and")
- TMA markers consistent: "ta" used throughout (habitual/progressive)
- Tech terms in English: JDBC, MySQL, PostgreSQL, Oracle, driver
- Natural Kriolu flow, not a word-for-word Portuguese translation

### Example 2: Informal/Conversational

```
Oji N ta splika bu kumu bu ta uza Git pa primera bes. Ka bu
preokupa — tudu algen ta komesa di zero. Primeiru, bu ta instala
Git na bu komputador. Dipôs, bu ta abri terminal e bu ta skrebe:
```

**Why this is good:**

- Natural spoken register: "Ka bu preokupa" (Don't worry)
- Correct negation: "Ka" before verb
- TMA: "ta" for habitual actions
- Function words: "pa" (for), "na" (in), "di" (of)

### Example 3: Barlavento Variety

```
M sta kontente pamodi m konsigi faze tutorial. Ti ta trabadja
ben na m komputador. Se bu tem duvida, bu podi manda mensajen.
```

**Why this is good (Barlavento):**

- First person: "M" (Barlavento form, vs Sotavento "N")
- Progressive: "Ti ta" (Barlavento marker)
- "pamodi" instead of Portuguese "porque"

---

## Anti-Patterns: What Overcorrection Looks Like

The biggest risk with LLM-based proofreading is overcorrecting valid Kriolu toward Portuguese. Watch for these:

1. **"Correcting" Kriolu words to Portuguese equivalents**
   - Kriolu "pamodi" is NOT wrong Portuguese "porque"
   - Kriolu "txeu" is NOT a misspelling of Portuguese "cheu"

2. **Paraphrasing instead of minimal correction**
   - Bad: Rewriting an entire sentence to "sound better"
   - Good: Changing only "ç" to "s" and leaving everything else

3. **Imposing one dialect on another**
   - If the text uses "N" (Sotavento 1st person), don't "correct" to "M" (Barlavento)
   - If the text uses "sa ta" (Sotavento progressive), don't flag it as wrong

4. **Substituting `e` for "and"**
   - `i` / `y` / `ku` for "and" — pick one consistently; **never `e`** (that's the copula "is"). See `references/alupec-rules.md` § AND rule.
   - papia ≥0.2.0 does not autofix "and"; it emits one document-level `ALUPEC_FUNC_AND_CONSISTENCY` warning when forms are mixed. Recommend the dominant form to the author; don't mechanically rewrite.

---

## Glossary of Key Terms

| Term       | Meaning                                                                         |
| ---------- | ------------------------------------------------------------------------------- |
| ALUPEC     | Alfabeto Unificado para a Escrita do Caboverdiano — unified Kriolu alphabet     |
| Kriolu     | Cape Verdean Creole (Kabuverdianu), ISO 639-3: kea                              |
| Sotavento  | Leeward/southern dialect group (Santiago, Fogo, Brava, Maio)                    |
| Barlavento | Windward/northern dialect group (São Vicente, Santo Antão, Sal, etc.)           |
| Badiu      | Santiago/Sotavento variety specifically                                         |
| Sanpadjudu | São Vicente/Barlavento variety specifically                                     |
| TMA        | Tense-Mood-Aspect — preverbal marker system                                     |
| Calque     | Borrowed word/phrase with a native Kriolu equivalent                            |
| NPI        | Negative Polarity Item — words like "nada", "nunka" that co-occur with negation |
