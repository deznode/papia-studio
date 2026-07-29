---
name: ALUPEC "and" Conjunction Rule — Implementation Plan
spec_id: 038-alupec-and-rule
status: Approved
created: 2026-05-13
type: plan
---

# ALUPEC "and" Rule — Implementation Plan

**Spec:** 038-alupec-and-rule
**Created:** 2026-05-13
**Architecture:** Two-rule split with conditional registration (Option A)

---

## Overview

Delete `ALUPEC_FUNC_I_TO_E` and replace with two purpose-built rules:

1. **`AND_CONSISTENCY_RULE`** — document-level via `validate(text, dialect)` callback, always registered with `FUNCTION_WORD_RULES`. Counts standalone `i`/`e`/`y` tokens (with parser-aware skips) and emits a `warning` per occurrence of the minority variant when ≥2 variants are present and the minority has ≥2 occurrences.
2. **`AND_SPEC_RULE`** — pattern-based educational rule with severity `info`. **Not** in the default `FUNCTION_WORD_RULES` bundle. Registered only when `createLinter({ strictSpec: true })`. Hard-flags `e`-as-"and"; nudges `i`/`y` toward `ku` in NP contexts (best-effort capital-letter heuristic).

The `strictSpec` flag flows from `papia.config.json` (canonical) → VS Code setting (fallback) → `createLinter` options. LLM prompts do **not** branch on `strictSpec` — they encode the full policy as a constant, preserving prompt-cache hits.

Wordlist gains three new conjunction entries (`ku`, `y`, `i`); `e` is deliberately omitted.

---

## Technical Architecture

### Component Structure

```
┌────────────────────────────────────────────────────────────────────────┐
│                     packages/text-core (engine)                         │
│                                                                         │
│  ┌──────────────────────────┐    ┌──────────────────────────────────┐  │
│  │ rules/function-words.ts  │    │ linter.ts                        │  │
│  │  • AND_CONSISTENCY_RULE  │───▶│  • createLinter({strictSpec?})   │  │
│  │  • AND_SPEC_RULE         │    │  • register/registerAll          │  │
│  │  • FUNCTION_WORD_RULES   │    │  • computeExpected               │  │
│  │    (excludes SPEC rule)  │    │    (no AND_* cases — no autofix) │  │
│  └──────────────────────────┘    └──────────────────────────────────┘  │
│                                              │                          │
│  ┌──────────────────────────┐                │                          │
│  │ config/schema.ts         │                │                          │
│  │  • alupec.strictSpec?    │                │                          │
│  └──────────────────────────┘                │                          │
│                                              │                          │
│  ┌──────────────────────────┐                │                          │
│  │ alupec-wordlist.json     │                │                          │
│  │  + ku, y, i (pos:conj)   │                │                          │
│  └──────────────────────────┘                │                          │
└──────────────────────────────────────────────┼──────────────────────────┘
                                               │
        ┌──────────────────────────────────────┼───────────────────────┐
        │                                      │                       │
        ▼                                      ▼                       ▼
┌──────────────────┐         ┌────────────────────────────┐  ┌──────────────────┐
│ vscode-papia     │         │ skrebe-web                 │  │ llm-core         │
│  • loader.ts     │         │  • imports text-core       │  │  • alupec-rules. │
│    +strictSpec   │         │  • golden-pairs.json       │  │    ts (rewrite   │
│  • package.json  │         │    +gp-019, +gp-020        │  │    line 10)      │
│    +setting      │         │                            │  │  • examples.ts   │
└──────────────────┘         └────────────────────────────┘  │    +2 few-shots  │
                                                              └──────────────────┘
```

### Data Flow

**Default (warning-level consistency):**

```
brief.mdx text
  └─▶ ALUPECLinter.lint()
        └─▶ FUNCTION_WORD_RULES (incl. AND_CONSISTENCY_RULE)
              └─▶ AND_CONSISTENCY_RULE.validate(text)
                    ├─▶ Tokenize: skip code fences, inline code, frontmatter, sentence-initial É/I
                    ├─▶ Count standalone i/e/y occurrences
                    ├─▶ If ≥2 variants AND minority ≥2 → emit RuleMatch per minority token
                    └─▶ Else → []
              └─▶ Annotations (severity: warning, no expected/autofix)
```

**Opt-in (info-level spec nudges):**

```
papia.config.json {alupec: {strictSpec: true}}
  └─▶ vscode-papia/loader.ts ResolvedConfig.strictSpec = true
        └─▶ extension.ts createLinter({strictSpec: true})
              └─▶ register AND_SPEC_RULE (info severity, pattern-based)
                    └─▶ Match standalone i/e/y; classify NP vs clause via capital-letter neighbors
                          └─▶ Annotations (info, message-only, no autofix)
```

**LLM prompt (fixed policy, cacheable):**

```
ALUPEC_RULES_SUMMARY (constant string)
  └─▶ Includes: "For 'and': prefer ku for NP; y/i for clause; never e"
        └─▶ Gemini system prompt (cached across requests)
```

### Key Files

| File                                                       | Purpose                                                       | Touchpoint |
| ---------------------------------------------------------- | ------------------------------------------------------------- | ---------- |
| `packages/text-core/src/alupec/rules/function-words.ts`    | Add 2 new rule objects; remove `I_TO_E_RULE`                  | Edit       |
| `packages/text-core/src/alupec/linter.ts`                  | Remove `I_TO_E` autofix case; extend `createLinter` signature | Edit       |
| `packages/text-core/src/alupec/index.ts`                   | Swap exports                                                  | Edit       |
| `packages/text-core/src/alupec/linter.test.ts`             | Rewrite 6 test blocks; add 6+ new tests                       | Edit       |
| `packages/text-core/src/alupec/alupec-wordlist.json`       | Add 3 entries (`ku`, `y`, `i`)                                | Edit       |
| `packages/text-core/src/config/schema.ts`                  | Add `alupec.strictSpec` optional Zod field                    | Edit       |
| `packages/llm-core/src/prompts/alupec-rules.ts`            | Rewrite line 10                                               | Edit       |
| `packages/llm-core/src/prompts/examples.ts`                | Add 2 `TranslationExample` entries                            | Edit       |
| `packages/vscode-papia/package.json`                       | Add `alupec.strictSpec` boolean setting                       | Edit       |
| `packages/vscode-papia/src/config/loader.ts`               | Read & propagate `strictSpec` field                           | Edit       |
| `packages/vscode-papia/src/extension.ts`                   | Pass `strictSpec` to `createLinter()`                         | Edit       |
| `packages/skrebe-web/e2e/llm-regression/golden-pairs.json` | Add `gp-019`, `gp-020`                                        | Edit       |
| `docs/adr/0013-alupec-and-conjunction-design.md`           | New ADR                                                       | Create     |
| `docs/skrebe/alupec-linting-deep-dive.md`                  | Rewrite §5.5                                                  | Edit       |
| `docs/glossary.md`                                         | Add `i`, `e`, `y`, `ku` entries                               | Edit       |
| `.claude/skills/kriolu-prompt-expert/SKILL.md`             | Fix line 48                                                   | Edit       |

---

## Implementation Phases (Wave-based — see tasks.md for ticket-level breakdown)

### Wave 1 — text-core foundation (BLOCKING for downstream waves)

- Add `AND_CONSISTENCY_RULE` and `AND_SPEC_RULE` to `function-words.ts`
- Implement consistency tokenizer helper (parser-aware skip list)
- Extend `createLinter()` signature with `{ strictSpec?: boolean }`
- Delete `I_TO_E_RULE` references throughout `text-core`
- Add `alupec.strictSpec` to `papiaConfigSchema`
- Add 3 wordlist entries (`ku`, `y`, `i`)
- Rewrite 6 existing test blocks + add 6+ new tests
- **Exit gate:** `pnpm --filter @papia/text-core test` green

### Wave 2 — vscode-papia integration

- Add `alupec.strictSpec` to `package.json` contributes block
- Extend `ResolvedConfig` and `loadConfig` to surface `strictSpec`
- Wire `createLinter({ strictSpec })` through `extension.ts`
- Update tests in `packages/vscode-papia/src/config/__tests__/`
- **Exit gate:** `pnpm --filter vscode-papia test` green; manual smoke on `brief.mdx`

### Wave 3 — llm-core prompt alignment (parallel with Wave 2)

- Rewrite `ALUPEC_RULES_SUMMARY` line 10
- Add 2 `TranslationExample` few-shots
- **Exit gate:** unit tests in `__tests__/` green; no `"e" not "i"` substring anywhere in `packages/llm-core/`

### Wave 4 — docs + skill + ADR (parallel with Waves 2-3)

- Write `docs/adr/0013-alupec-and-conjunction-design.md`
- Rewrite §5.5 of `alupec-linting-deep-dive.md`
- Add 4 glossary entries
- Fix line 48 of `kriolu-prompt-expert/SKILL.md`
- **Exit gate:** grep across all `*.md` files finds zero residual `ALUPEC_FUNC_I_TO_E` or `"e" (and)` references

### Wave 5 — eval baseline + end-to-end

- Add `gp-019` (NP→`ku`) and `gp-020` (clausal→`i`|`y`) to `golden-pairs.json`
- Run live eval against dev server
- E2E sweep: open `brief.mdx` with default config → 0 conjunction warnings; flip `strictSpec: true` → expected info-level nudges
- **Exit gate:** all acceptance criteria in spec.md ticked

---

## Dependencies & Risks

### Dependencies

- Wave 1 blocks Waves 2-5 (everything downstream consumes `@papia/text-core`)
- Waves 2, 3, 4 are independent — can parallelize
- Wave 5 depends on Waves 1-4

### Risks

| Risk                                                                                         | Likelihood | Impact | Mitigation                                                                                                                     |
| -------------------------------------------------------------------------------------------- | ---------- | ------ | ------------------------------------------------------------------------------------------------------------------------------ |
| Consistency tokenizer false-positives in MDX (e.g., counts `i` inside `<i>` JSX or alt-text) | Med        | Med    | Skip JSX expressions and HTML tags during tokenization; test against `brief.mdx` + a synthetic mixed-MDX fixture               |
| NP-vs-clause heuristic in `AND_SPEC_RULE` flags clausal `i`/`y` as NP cases                  | Med        | Low    | Heuristic is informational (info-level, no autofix). Test on `Fásil di lé i skrebi` to ensure clausal cases don't fire         |
| LLM regression: changing the prompt card breaks an unrelated golden pair                     | Low        | Med    | Run full eval suite (all 20 pairs) after prompt edit, not just new pairs                                                       |
| `papia.config.json` consumers other than text-core break on additive `alupec` field          | Low        | Low    | Field is `.optional()`; existing configs without `alupec` continue to parse                                                    |
| VS Code setting/config-file precedence subtly wrong                                          | Low        | Med    | Three explicit unit tests covering all 3 combinations (config-only, setting-only, neither)                                     |
| Wordlist addition triggers re-generation pipeline (LLM glossary, eval baselines)             | Low        | Low    | Wordlist is data, not code — additions are additive; downstream re-generation is a separate concern handled in normal workflow |

---

## Decision Rationale

**Selected Approach: Option A — Two-rule split with conditional registration**

### Alternatives Considered

1. **Option B — Single multiplexed `AND_RULE` with internal severity/behavior switch on `strictSpec`**
   - **Why not:** Couples two independent concerns (consistency check vs spec education). Unit tests must construct linter context for each behavior. Harder to evolve either rule independently (e.g., if we later want consistency at error severity but spec at info, we'd need two flags).

2. **Option C — Plugin-style rule loader (JSON-declared rules + dynamic dispatch)**
   - **Why not:** Overengineered for two rules. Loses TS type checking on rule shapes. The existing `ALUPECRule` interface with `register` API already gives us composable rule loading at TypeScript-level — no need for a runtime plugin system.

3. **Option D — Remove the rule, ship nothing**
   - **Why not:** Loses a legitimate signal (intra-document consistency). The current rule's bug is the _direction_ of correction, not the existence of a "watch out for 'and' choice" check.

### Key Factors

- **Existing patterns:** `ALUPECRule.validate` callback already supports document-level rules — `AND_CONSISTENCY_RULE` uses it directly with no new abstractions.
- **Test isolation:** Each rule has independent unit tests; failures point to the right rule immediately.
- **Single source of truth:** `papia.config.json` `alupec.strictSpec` is read by exactly one consumer (`createLinter` in text-core). LLM prompts are policy-driven and don't branch.
- **Reversibility:** If `AND_SPEC_RULE` turns out to be wrong (e.g., NP heuristic too noisy), we can disable it by un-registering — no need to roll back the whole feature.
- **Performance:** Document-level `validate` is O(n) single pass. No regex backtracking. LLM prompt is unchanged shape; cache hit rate preserved.

---

## Research References

**Topic:** Cape Verdean Creole (Kriolu/Kabuverdianu) orthography for the "and" conjunction
**Cache:** Project memory `alupec_and_conjunction_design.md`
**Key Findings:**

- **APiCS Survey 31 (Brava)** — `ku` is the nominal conjunction for two-noun coordination; `y` is the clausal conjunction of coordination
- **Wikipedia ALUPEC** — Decreto-Lei n.º 67/98 reserves `y` for the copulative conjunction, Spanish-style; Decreto-Lei n.º 8/2009 institutionalized ALUPEC but marked `Y`/`Ñ`/`LH` as "for further study"
- **Funana.org & community usage** — `i` is the dominant real-world spelling; `e` is Portuguese-influenced and creates copula homonymy
- **Internal precedent (ADR-0012)** — `papia.config.json` is the established cross-surface config source; adding `alupec.strictSpec` extends the existing pattern

**Source:** WebSearch + WebFetch (Phase 0) + APiCS primary source + deep-think-partner cross-repo grep

---

## Out of Scope (deferred)

See spec.md "Out of Scope" section and the two latent bugs in "Follow-up tickets". Both fileable as separate spec/PR cycles.
