# ADR-0013: ALUPEC "and" Conjunction — Consistency-First Rule Design

**Date:** 2026-05-13
**Status:** Accepted (2026-05-13, implemented in [#87](https://github.com/deznode/papia-studio/pull/87))
**Deciders:** Joaquim Costa (native Kriolu speaker, Brava heritage)
**Related spec:** [arkhe/specs/038-alupec-and-rule/](../../arkhe/specs/038-alupec-and-rule/)

## Context

The ALUPEC linter has shipped a rule (`ALUPEC_FUNC_I_TO_E`, in `packages/text-core/src/alupec/rules/function-words.ts:95`) that flags the standalone Kriolu `i` token and autofixes it to `e`, on the asserted premise that "`e` is correct ALUPEC and `i` is Portuguese-influenced."

This premise is wrong on three independent axes:

1. **Spec-wrong.** The official ALUPEC standard (Decreto-Lei n.º 67/98, institutionalized by Decreto-Lei n.º 8/2009) reserves the letter **`y`** for the copulative conjunction — Spanish-style. `e` is not the spec form. See Wikipedia ALUPEC (linked below).
2. **Direction-wrong.** Portuguese — the influence the linter is supposed to push back against — uses `e` for "and" (and `é` for "is"). The autofix produces _more_ Portuguese-influenced text, not less.
3. **Semantically harmful.** In Kriolu, `e`/`é` is the 3rd-person-singular copula ("is"). Replacing `i` with `e` in casual unaccented writing flips meaning:
   - Original: `Fásil di lé i skrebi` ("easy to read **and** write")
   - After autofix: `Fásil di lé e skrebi` ("easy to read **is** write")

Compounding this, our own research (`docs/research/kriolu-alupec-orthography-dialects.md:101`) noted that the 2009 decree marks the letters `Ñ`, `Y`, and `LH` as "for further study" — i.e., not fully settled. A confident autofix into a "for further study" form is unsupported by the spec itself.

Additionally, APiCS Survey 31 (Brava — the dialect of primary interest to Papia Studio's owner) documents a fourth form that the existing rule had no concept of:

> _"the preposition **ku** 'with' or 'and' is used as a nominal conjunction linking two nouns, as in irmon ku irman 'the brother and the sister'; otherwise the conjunction of coordination **y** is used."_

So the actual landscape has **four** forms with grammatically-determined correctness:

| Form | When it's right                                                              | Notes                                          |
| ---- | ---------------------------------------------------------------------------- | ---------------------------------------------- |
| `ku` | Coordinating noun phrases (`pai ku mai`, `Pandas ku NumPy`)                  | Per APiCS Brava                                |
| `y`  | Spec-correct clausal coordination                                            | Decreto-Lei 8/2009; "for further study" letter |
| `i`  | Common clausal coordination; widely accepted in NP cases for casual register | Real-world dominant form                       |
| `e`  | **Never** correct for "and"                                                  | Portuguese-influenced; clashes with the copula |

The linter cannot reliably disambiguate NP-vs-clausal coordination by regex alone, and the spec itself explicitly marks `Y` as unsettled. So any rule that confidently rewrites between these forms will be wrong some of the time.

A separate concern: this decision affects more than just one rule definition. The translation LLM prompt (`packages/llm-core/src/prompts/alupec-rules.ts:10`) currently encodes the same wrong rule (`"e" not "i" (prepositions)` — wrong on label too: it's a conjunction). The `kriolu-prompt-expert` skill (`/Users/jcosta/Projects/papia-studio/.claude/skills/kriolu-prompt-expert/SKILL.md:48`) literally codifies the homonymy bug by asserting both `"Copula: e (is)"` and `"Conjunction: e (and)"`. Existing translations, golden-pair eval baselines, and any user-facing documentation may carry the same error. The decision is therefore cross-module.

## Decision

Replace `ALUPEC_FUNC_I_TO_E` with a **consistency-first** design composed of two rules, plus aligned policy across LLM prompts, skills, docs, and the wordlist.

### Rule design

1. **`ALUPEC_FUNC_AND_CONSISTENCY`** — default ON, `category: function-word`, `severity: warning`, **no autofix**.
   - Implemented as a document-level rule via the existing `ALUPECRule.validate(text, dialect)` callback.
   - Tokenizes the document, skipping code fences (` ``` `), inline code (`` ` ``), YAML/MDX frontmatter, JSX expressions, sentence-initial English `I`, and sentence-initial Kriolu `É` (the copula with diacritic).
   - Counts standalone `i`/`e`/`y` tokens (case-insensitive, surrounded by whitespace or punctuation, excluding the skip cases).
   - **Fires when** ≥2 variants are present **and** the minority variant has ≥2 occurrences. Emits one `RuleMatch` per minority-variant occurrence. Tolerates a single typo.
   - Picks no winner. Enforces self-consistency. Safe regardless of which form the author prefers.

2. **`ALUPEC_FUNC_AND_SPEC`** — default OFF, `category: function-word`, `severity: info`, **no autofix**.
   - Pattern-based, with educational messages.
   - **Not** included in the default `FUNCTION_WORD_RULES` bundle. Registered only when the linter is constructed with `createLinter({ strictSpec: true })`.
   - Hard-flags `e` when used as "and" (warning text: _"`e` is the copula 'is' in Kriolu — use `ku` (NP) or `y`/`i` (clause) for 'and'"_).
   - Best-effort NP-vs-clause heuristic: when `i`/`y` appears between two capital-letter neighbors (likely proper-noun coordination), suggests `ku`. Heuristic is informational only — it can be imperfect because the rule is `info`-severity with no autofix; the cost of a stray nudge is low.

### Configuration source-of-truth

Single boolean knob: **`alupec.strictSpec`**.

- **Canonical home:** `papia.config.json` `{ alupec: { strictSpec: true } }`, validated by `papiaConfigSchema` in `@papia/text-core/src/config/schema.ts`. Additive change to the v1 schema — no version bump.
- **Fallback:** VS Code workspace/user setting `alupec.strictSpec` (registered in `vscode-papia/package.json`). Used when no `papia.config.json` is present.
- **Single reader:** the linter (`createLinter({ strictSpec })`). The LLM prompt does **not** branch on this flag — it ships a fixed preference-agnostic policy text. Keeping the prompt invariant preserves prompt-cache hits on Gemini.
- **Explicitly rejected:** a `conjunctions.and: "i" | "e" | "y" | "ku" | "any"` enum. YAGNI; nobody needs to tune individual conjunctions yet. If demand emerges (e.g., publishing a literacy textbook with a fixed style), add it as a separate ADR.

### LLM prompt policy (fixed text)

`packages/llm-core/src/prompts/alupec-rules.ts` line 10 is rewritten to encode the four-form policy directly:

> _For 'and': prefer `ku` to coordinate noun phrases (`pai ku mai`, `Pandas ku NumPy`); `y`/`i` for clausal coordination. Never substitute `e` for 'and' — `e`/`é` means 'is'._

Two new few-shot translation examples are added to `examples.ts`: one demonstrating NP coordination with `ku`, one demonstrating clausal coordination with `y`/`i`.

### Wordlist alignment

Phase 0 audit confirmed the wordlist has only three `pos: conj` entries today (`konformi`, `mas`, `pamódi`), and "and" is absent. We add three new entries:

- **`ku`** — `pos: conj`, `english: "and / with"`, `dialect: common`, `alupec_verified: true`
- **`y`** — `pos: conj`, `english: "and"`, `dialect: common`, `alupec_verified: true` (spec form)
- **`i`** — `pos: conj`, `english: "and"`, `dialect: common`, `alupec_verified: false` (widely used but not spec)
- **`e`** is deliberately **not** added as a conjunction. Adding it would legitimize the Portuguese-influenced form in our authoritative dataset and contradict the rule design above.

### Skills, docs, and tests

- `.claude/skills/kriolu-prompt-expert/SKILL.md` line 48 is rewritten to match the policy.
- `docs/skrebe/alupec-linting-deep-dive.md` §5.5 is rewritten around the two new rules.
- `docs/glossary.md` gains entries for `i`, `e`, `y`, `ku` with the linguistic notes.
- 6 existing test blocks in `packages/text-core/src/alupec/linter.test.ts` that assert the `i → e` behavior are rewritten; new tests cover the consistency rule and the spec rule. 2 new golden pairs (`gp-019`, `gp-020`) cover the LLM regression.

## Considered Options

### Option 1: Two-rule split with conditional registration (CHOSEN)

Two separate rule objects; `AND_CONSISTENCY_RULE` always registered, `AND_SPEC_RULE` registered only under `strictSpec: true` via the existing `createLinter` factory.

**Pros:**

- Clean separation of concerns (consistency vs spec education are independently evolvable).
- Reuses the existing `ALUPECRule.validate` callback — no interface changes.
- Each rule has independent unit tests; failures pin to the right rule.
- Trivial to disable either rule independently if it turns out to be wrong.

**Cons:**

- Two exports instead of one.

### Option 2: Single multiplexed `AND_RULE`

One rule with internal severity and behavior switching on a runtime `strictSpec` flag.

**Pros:**

- Slightly fewer exports.

**Cons:**

- Couples two concerns; changes to consistency logic risk breaking spec logic.
- Unit tests need linter context per behavior — more setup, more brittleness.
- Harder to evolve (e.g., promoting consistency to `error` while keeping spec at `info` would require a second flag).

### Option 3: Plugin-style rule loader

JSON-declared rules + dynamic dispatch.

**Pros:**

- Future-proof for a much larger ruleset.

**Cons:**

- Overengineered for two rules.
- Loses TypeScript type checking on rule shapes.
- The existing `register` API already gives us composable rule loading at TS-level — no new machinery needed. YAGNI.

### Option 4: Delete `I_TO_E_RULE`, ship nothing in its place

**Pros:**

- Maximum honesty about uncertainty.

**Cons:**

- Loses a legitimate signal: intra-document inconsistency in "and" choice is a real quality issue. The current rule's bug is the _direction_ of correction, not the existence of the check.

### Option 5: Flip the rule to `i → y` (strict-spec-only, on by default)

**Pros:**

- Matches the written ALUPEC spec literally.

**Cons:**

- `y` is rare in real-world Kriolu corpora; default-on would alienate authors.
- Still picks a single global winner and ignores the NP/clause distinction (Brava `ku`).
- Decree 8/2009 marks `Y` as "for further study" — confident autofix into an unsettled form is unsupported.

## Consequences

### Positive

- The linter stops imposing Portuguese orthography while claiming to enforce ALUPEC.
- The semantic-ambiguity foot-gun (`i → e` flipping "and" to "is") is gone.
- Authors who prefer `i` (the real-world dominant form) no longer get a screen of false positives.
- Authors who want spec-strict orthography for publishing-grade content can opt in via a single boolean.
- The LLM, the dictionary, the linter, the skill, and the docs all agree on one policy.
- The design is reversible at low cost (un-register one rule; revert one ADR).

### Negative

- Slightly more configuration surface (one new boolean field in `papia.config.json` and a VS Code setting).
- Two new rule objects and a wordlist data change require coordinated changes across `text-core`, `llm-core`, `vscode-papia`, `skrebe-web`, docs, and a Claude skill — coordination cost paid once.
- The NP-vs-clause heuristic in `AND_SPEC_RULE` is imperfect and may misclassify edge cases; we accept the imprecision because it's `info`-severity and informational, not prescriptive.
- Existing LLM-generated content that drifted to `e` for "and" is not codemod'd — those documents trip the consistency rule once each instead, which is the appropriate signal.

### Neutral

- The wordlist gains three new conjunction entries (`ku`, `y`, `i`). Downstream consumers of the wordlist (LLM glossary, dictionary browser) will surface these as legitimate vocabulary.
- ALUPEC orthography is officially "for further study" for some letters; this decision is intentionally revisitable. ADR-0013 can be amended without invalidating the rule structure (e.g., if a future decree settles `Y` definitively, we can promote `AND_SPEC_RULE` to default-on).

## Follow-ups (not addressed by this ADR)

Two related wordlist/calque inconsistencies were discovered during the Phase 0 audit. Each deserves its own ADR-style decision cycle:

1. **`mas` (Portuguese "but") is listed in `alupec-wordlist.json` as a valid `pos: conj` while `MAS_RULE` flags it as a calque and autofixes to `ma`.** Two sources of truth disagree.
2. **`pamódi` (with acute on `ó`) is the wordlist canonical for "because" while `computeExpected` for `ALUPEC_CALQUE_PORQUE` strips the diacritic.** The autofix produces a different orthography than the dictionary's canonical form.

Both are filed as separate work; this ADR scopes only to "and".

## References

- [Wikipedia: ALUPEC](https://en.wikipedia.org/wiki/ALUPEC) — primary source for the `y`-as-copulative-conjunction stipulation
- [Wikipedia (PT): Alfabeto Unificado para a Escrita do Cabo-Verdiano](https://pt.wikipedia.org/wiki/Alfabeto_Unificado_para_a_Escrita_do_Cabo-Verdiano)
- [APiCS Online — Cape Verdean Creole of Brava (Survey 31)](https://apics-online.info/surveys/31) — `ku` for NP coordination; `y` for clausal
- [APiCS Online — Cape Verdean Creole of Santiago (Survey 30)](https://apics-online.info/surveys/30)
- [Omniglot — Cape Verdean Creole alphabet](https://www.omniglot.com/writing/kriol.php)
- [ADR-0012: IDE-First Platform Architecture](./0012-ide-first-platform-architecture.md) — established `papia.config.json` as the cross-surface configuration source
- `docs/research/kriolu-alupec-orthography-dialects.md` — internal research note marking `Y`/`Ñ`/`LH` as "for further study" per Decreto-Lei n.º 8/2009
- `arkhe/specs/038-alupec-and-rule/spec.md` — functional requirements
- `arkhe/specs/038-alupec-and-rule/plan.md` — implementation architecture
- Project memory `alupec_and_conjunction_design.md` — captures the rationale for cross-conversation continuity
