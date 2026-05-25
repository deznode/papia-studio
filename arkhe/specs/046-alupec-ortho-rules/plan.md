# ALUPEC Orthography Rule Expansion Implementation Plan

**Spec:** 046-alupec-ortho-rules
**Created:** 2026-05-24
**Architecture:** A — Idiomatic multi-rule family

---

## Overview

Additive expansion of the ALUPEC linter with no new services, schema, or breaking contracts. Three workstreams: (1) a new `c`/`q` elimination rule family modeled on `CH_TO_TX_RULE`, (2) forbidden-diacritic extensions in the existing `forbidden-chars.ts`, (3) a skrebe-web `strictSpec` settings toggle threaded into `useAnnotations`. Plus two doc tasks (skill-drift fix, TILDE_A rationale). Selected Approach A because it matches the established per-family multi-rule convention (digraphs=4, calques=3), yields distinct per-branch messages, and isolates shared carve-out logic in one helper.

---

## Technical Architecture

### Component Structure

```
packages/text-core/src/alupec/
├── rules/
│   ├── c-elimination.ts        [NEW]  C_HARD_RULE, C_SOFT_RULE, Q_RULE + validateBareCorQ helper
│   │                                   exports C_ELISION_RULES
│   └── forbidden-chars.ts      [EDIT] + TILDE_N_RULE (ñ, error), CIRCUMFLEX_GRAVE_RULE(s) (warning)
├── linter.ts                   [EDIT] computeExpected: + ALUPEC_CHAR_TILDE_N → nh case ONLY
│                                       (c/q rules emit NO expected per FR-002 defuse-first)
├── index.ts                    [EDIT] + spread C_ELISION_RULES into ALL_ALUPEC_RULES;
│                                       + export new rule consts; possibly + "orthography" category
└── types.ts                    [EDIT?] add "orthography" to category union if it's a closed type

packages/skrebe-web/src/
├── app/(app)/settings/...      [EDIT] + strictSpec toggle (default OFF) in preferences UI
├── hooks/useAnnotations.ts     [EDIT] read strictSpec → createLinter({ policy: { strictSpec } })
│                                       (+ thread option through UseAnnotationsOptions)
└── (preferences store/type)    [EDIT] add strictSpec: boolean (default false), persisted

.claude/skills/kriolu-audit/SKILL.md  [EDIT] verify ñ claim now accurate; tighten digraph wording
```

### Data Flow

```
target text ──> ALUPECLinter.lint()
                  ├─ skipMask built once
                  ├─ for each rule in ALL_ALUPEC_RULES (now incl. C_ELISION_RULES):
                  │    validate() → matches (warning, no expected for c/q)
                  │    └─ shared validateBareCorQ: skipMask + isProperNoun + isParentheticalGloss
                  └─ user-dict suppression (existing linter post-filter via getFullWord)
                ──> annotations ──> CLI reporters / skrebe IssuesPanel

skrebe /settings strictSpec ──> preferences (persisted) ──> useAnnotations
                                   └─ createLinter({policy:{strictSpec}}) ──> AND_COPULA + AND_NP_NUDGE active
```

### Key Files

| File                                                         | Purpose                                                                |
| ------------------------------------------------------------ | ---------------------------------------------------------------------- |
| `rules/c-elimination.ts` (NEW)                               | 3 c/q rules + shared carve-out helper; `C_ELISION_RULES` export        |
| `rules/forbidden-chars.ts`                                   | + `ñ` (error+autofix) and circumflex/grave (warning) rules             |
| `linter.ts`                                                  | + `computeExpected` case `ALUPEC_CHAR_TILDE_N → nh` (only)             |
| `index.ts`                                                   | wire new rules into `ALL_ALUPEC_RULES` + named exports                 |
| `types.ts`                                                   | add `"orthography"` category if union is closed                        |
| `regex-utils.ts`                                             | reuse `unicodeWord` / `UNICODE_WORD_BEFORE` + `u` flag (no ASCII `\b`) |
| `proper-nouns.ts`, `parenthetical-gloss.ts`, `word-utils.ts` | reused by the carve-out helper                                         |
| `skrebe-web/.../settings`, `useAnnotations.ts`, prefs store  | strictSpec toggle + policy threading                                   |
| `.claude/skills/kriolu-audit/SKILL.md`                       | doc drift fix                                                          |

### Rule transform reference (for implementation)

| Branch | Pattern intent (Unicode, `u` flag)                      | Suggest  | Excludes                                           |
| ------ | ------------------------------------------------------- | -------- | -------------------------------------------------- |
| C_HARD | `c` + `[aouáóú]` or `c` + consonant or word-final `c`   | `k`      | `ch` (owned by DIGRAPH_TX) — exclude following `h` |
| C_SOFT | `c` + `[eiéí]`                                          | `s`      | —                                                  |
| Q      | `qu`+`[ei]`→`k`; `qu`+`[ao]`→`ku`; bare `q`(no `u`)→`k` | `k`/`ku` | —                                                  |

`ç` is a distinct codepoint already owned by CEDILLA — no overlap. All emit `severity: "warning"`, `data.found` set, `data.expected` UNSET (defuse-first). Carve-outs applied in-rule (skipMask, proper noun, gloss); user-dict suppression is automatic via the linter loop.

---

## Implementation Phases

### Phase 1: Rule engine (text-core)

- Create `c-elimination.ts` with the 3 rules + `validateBareCorQ` helper + tests
- Add `ñ` and circumflex/grave rules to `forbidden-chars.ts` + tests
- Wire `computeExpected` (ñ→nh only); wire `index.ts` exports + `ALL_ALUPEC_RULES`; `types.ts` category
- Update `linter.test.ts` registration assertion to include new rule IDs

### Phase 2: Consumer surface (skrebe-web)

- Add `strictSpec` preference (type + default false + persistence)
- `/settings` toggle UI with copy explaining the e-copula trade-off
- Thread through `useAnnotations` → `createLinter({policy})`; ensure check re-runs on change

### Phase 3: Docs + verification

- Fix `kriolu-audit` SKILL.md ñ/digraph wording
- Document TILDE_A rationale (comment + this plan/ADR)
- Run `pnpm test:core`, `pnpm test:web`, `pnpm lint`; manual skrebe smoke for the toggle

---

## Dependencies & Risks

### Dependencies

- `@papia/text-core` build must precede skrebe-web (`pnpm build:core`).
- Warrants a `@papia/text-cli` version bump + republish post-merge (downstream kriolu-proofread pins ≥0.2.0). Publish ceremony OUT of scope for code waves — flagged in summary.

### Risks

| Risk                                                                  | Mitigation                                                                                                   |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `c/q` false positives on loanwords/brands (`Cabo`, `Cisco`, `Chrome`) | Defuse-first (warning, no autofix) + `isProperNoun`/gloss/skipMask carve-outs; field-test before any autofix |
| `c→k` double-firing with `ch→tx`                                      | Exclude following `h` in C_HARD pattern; test `chiga` not flagged by C_HARD                                  |
| ASCII `\b` mismatches accented words                                  | Use `unicodeWord`/`UNICODE_WORD_BEFORE` + `u` flag (learning `js_word_boundary_ascii_only`)                  |
| `"orthography"` category breaks a closed union/exhaustive switch      | Check `types.ts`; add to union + any category-keyed maps                                                     |
| strictSpec toggle regresses persisted prefs                           | Additive optional field, default false; verify migration of existing stored prefs                            |
| C_SOFT `ce/ci→s` over-flags English loans                             | Carve-outs + warning-only; acceptable noise at warning tier, revisit with field data                         |

---

## Decision Rationale

**Selected Approach:** A — Idiomatic multi-rule family

**Alternatives Considered:**

1. Single consolidated `BARE_C_Q_RULE` — rejected: coarse messages, can't tune branches, diverges from the per-family convention every other rule group follows.
2. Wordlist-gated c→k (like DJ/LH/NH) — rejected in Phase 0: the wordlist is 100% k-spelled with no c-form variants, so there is nothing to confirm against; high-confidence pattern (CH_TO_TX model) is correct.

**Key Factors:**

- Convention consistency with digraphs/calques families.
- Distinct, actionable per-branch messages ("use `k`" vs "use `s`").
- Defuse-first (spec-042) removes autofix complexity from this release entirely.

---

## Research References

**Topic:** N/A — domain research skipped (Tier-2 gate)
**Cache:** N/A
**Key Findings:** Linguistic facts (c/q elimination, ce/ci→s split) well-established and captured in project memory + the kriolu-audit skill; primary risk is engineering (false-positive containment), not domain knowledge.

**Source:** Skipped
