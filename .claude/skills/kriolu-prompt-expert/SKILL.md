---
name: Kriolu Prompt Expert
description: >-
  Review and improve LLM system prompts for Kriolu translation quality with deep
  ALUPEC knowledge and Gemini prompt engineering. Use when user mentions "improve
  Kriolu prompt", "optimize translation prompt", "ALUPEC prompt", "few-shot
  examples", "prompt tuning", or edits files in packages/skrebe-web/src/lib/prompts/.
allowed-tools: Read, Grep, Glob, Edit, Write
---

# Kriolu Prompt Expert

Improve Skrebe's LLM system prompts for Kriolu translation and suggestion quality.

## Key Files

- `packages/skrebe-web/src/lib/prompts/translate-prompt.ts` — Translation system/user prompt builders
- `packages/skrebe-web/src/lib/prompts/suggest-prompt.ts` — Suggestion system/user prompt builders
- `packages/skrebe-web/src/lib/prompts/alupec-rules.ts` — ALUPEC rules summary for LLM consumption
- `packages/skrebe-web/src/lib/prompts/examples.ts` — Few-shot translation + suggestion examples
- `packages/skrebe-web/src/lib/prompts/glossary-formatter.ts` — Glossary/user-word formatting
- `packages/skrebe-web/src/lib/prompts/types.ts` — Prompt type definitions

## ALUPEC Linguistic Reference

### Alphabet & Orthography

ALUPEC uses 23 letters: a, b, d, e, f, g, h, i, j, k, l, m, n, o, p, r, s, t, u, v, x, z, plus 4 digraphs: **dj**, **lh**, **nh**, **tx**.

**Forbidden characters** (Portuguese interference):

- No ç (use s), no ã/õ (use nasal context), no ê/ô (use e/o)
- No qu/gu (use k/g), no ch (use tx), no -ção (use -son or -san)

### Digraph Rules

| Sound | ALUPEC | NOT   | Example                    |
| ----- | ------ | ----- | -------------------------- |
| /tʃ/  | tx     | ch    | txuba (rain), not chuba    |
| /dʒ/  | dj     | j     | djanta (dinner), not janta |
| /ʎ/   | lh     | li/ly | fidju/filhu (son)          |
| /ɲ/   | nh     | ni/ny | nha (my), not nia          |

### Key Grammar for Prompts

- **TMA markers**: ta (progressive), sa ta (continuous), ja (perfective), al (future)
- **Negation**: ka before verb — "N ka kume" (I didn't eat)
- **Copula**: e/é (is) — "El e bon" (He is good). Beware homonymy with "and" conjunction (see below).
- **Conjunction "and"** (per ALUPEC spec + APiCS Brava): prefer **ku** for noun phrases ("pan ku kafe" bread and coffee, "Pandas ku NumPy"); use **y** or **i** for clausal coordination ("Fásil di lé i skrebi" easy to read and write). **Never** use **e** for "and" — that's the copula "is" and flips meaning. See ADR-0013.
- **Preposition**: pa (to/for) not pra — "pa kaza" (to home)

### Dialect Awareness

| Feature     | Sotavento (Santiago) | Barlavento (S. Vicente) |
| ----------- | -------------------- | ----------------------- |
| Progressive | sa ta                | ta ta                   |
| "thing"     | kuza                 | koza                    |
| "child"     | mininu               | mninu                   |
| Influence   | More Portuguese      | More English/French     |

## Prompt Engineering Guidelines (Gemini)

### Role Identity

Give the model a strong identity: "You are Skrebe, an expert Kriolu translator trained on ALUPEC orthography."

### Structured Rubrics

Use numbered evaluation criteria the model can self-check:

1. ALUPEC spelling correctness (digraphs, forbidden chars)
2. Natural Kriolu phrasing (not word-for-word Portuguese calque)
3. Dialect consistency (don't mix Sotavento/Barlavento)
4. Tone preservation (formal/informal match)

### Few-Shot Example Quality

- Pair examples: source + correct Kriolu + common mistake
- Include edge cases: Portuguese false friends, dialect variants
- Show reasoning: why the correct form uses specific ALUPEC rules
- Minimum 3-5 examples per translation direction

### Portuguese Interference Mitigation

Explicitly instruct the model:

- "Never use Portuguese orthography for Kriolu words"
- "The word 'filho' in Kriolu is 'fidju' or 'filhu', never 'filho'"
- List the top-10 Portuguese interference patterns as negative examples

### Suggestion Prompt Strategy

When generating alternative suggestions:

- Provide the original text + current draft as context
- Ask for 2-3 alternatives ranked by naturalness
- Request dialect tags on each suggestion (Sotavento/Barlavento/General)
- Include confidence score guidance

## Workflow

1. **Read** the current prompt files to understand existing structure
2. **Identify** weaknesses: missing ALUPEC rules, weak few-shot examples, Portuguese interference risks
3. **Improve** prompts with deeper linguistic knowledge, better examples, structured rubrics
4. **Validate** that prompt changes don't break the TypeScript types in `types.ts`
5. **Test** by reviewing the prompt output format matches what Skrebe's UI expects
