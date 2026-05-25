# ADR-0019: ALUPEC `c`/`q` Elimination + Forbidden-Diacritic Expansion

**Date:** 2026-05-24
**Status:** Proposed
**Deciders:** Joaquim Costa (native Kriolu speaker, Brava heritage)
**Related spec:** [arkhe/specs/046-alupec-ortho-rules/](../../arkhe/specs/046-alupec-ortho-rules/)
**Related:** [ADR-0013](0013-alupec-and-conjunction-design.md), [ADR-0014](0014-papia-vocabulary-architecture.md), spec-042 (defuse-first autofix safety)

## Context

The ALUPEC linter (`@papia/text-core`) was strong on negation/TMA/dialect logic but thin on the highest-volume systematic orthographic transforms. Two gaps stood out:

1. **Bare `c` and `q` were never flagged.** ALUPEC has no standalone `c` or `q` — `/k/` is always `k`, `/s/` is always `s`. Only `ch`→`tx` (DIGRAPH_TX) and `ç`→`s` (CEDILLA) touched `c`. Portuguese spellings `casa`, `como`, `nunca`, `que`, `aquel`, `cidade` passed through untouched. This is arguably the single largest systematic Portuguese→ALUPEC transform and it was entirely absent.

2. **Forbidden-diacritic coverage was incomplete.** Only `ç`, `õ`, `ã` were flagged. `ñ` (Spanish) and the circumflex/grave set (`â ê î ô û à`, Portuguese stress marks — ALUPEC uses only acute accents) were not. The `kriolu-audit` codebase skill _claimed_ `ñ` was already caught, creating documentation drift against reality.

Discovery (spec 046, Phase 0) established a key constraint: the bundled wordlist is **100% k-spelled with no `c`-form variants**, so the wordlist-gating pattern used by `DJ/LH/NH` (confirm a corrected form exists before flagging) has nothing to confirm against for `c`/`q`.

## Decision

### 1. `c`/`q` elimination — high-confidence pattern rule, defuse-first warning

Add a `c-elimination.ts` rule family of three rules modeled on `CH_TO_TX_RULE` (a `validate()` pattern rule with `skipMask` + proper-noun + parenthetical-gloss carve-outs), **not** wordlist-gated:

- `C_HARD` — `ca/co/cu` / `c`+consonant → suggest `k`
- `C_SOFT` — `ce/ci` → suggest `s`
- `Q` — `qu`+`e/i`→`k`, `qu`+`a/o`→`ku`, bare `q`→`k`

All ship at **`warning` severity with NO autofix** (`data.expected` unset). Per spec-042 (defuse-first), a rule that mechanically rewrites high-frequency base letters is shipped non-destructive first; an autofix may follow in a later patch once field-tested. `ç` (CEDILLA) and `ch` (DIGRAPH_TX) retain ownership of their forms — the `C_HARD` pattern excludes a following `h`.

### 2. `ñ` — error + autofix `ñ`→`nh`

`ñ` is added to `FORBIDDEN_CHAR_RULES` as **`error` + autofix `ñ`→`nh`** (case-preserving via the existing `applyFix` chokepoint).

**Why this does NOT contradict ADR-0013 / the defuse-first principle**, despite the 2009 decree marking the letter `Ñ` "for further study": ADR-0013's caution applies to **contested form-choices** where the linter cannot disambiguate the correct target (the `i`/`y`/`e` "and" problem, where an autofix can flip meaning). `ñ` is a different case — it is **Spanish-letter interference for a sound whose ALUPEC digraph (`nh`) is settled and already targeted by the existing `NI_TO_NH` rule**. Converting `ñ`→`nh` is pure normalization with no semantic ambiguity and no competing valid target. The native-speaker decider (Joaquim) confirmed the aggressive stance. The "for further study" note concerns whether the _letter_ `ñ` belongs in the alphabet, not whether `nh` is the right way to spell /ɲ/.

### 3. Circumflex/grave (`â ê î ô û à`) — warning, no autofix

Added as `warning`-only rules with no `computeExpected` case, mirroring the existing `TILDE_A_RULE` precedent (the correct replacement is contextual). Must not flag the valid acute accents `á é í ó ú`.

### 4. `TILDE_A` stays as-is

`TILDE_A` (`ã`) remains `warning` + no autofix while siblings `ç`/`õ` are error+autofix. This is intentional, not an oversight: `ã`→`an` is contextual. Documented here and in the code comment.

## Consequences

- **Positive:** closes the largest orthographic coverage gap; resolves the `kriolu-audit` ñ drift (the skill's claim becomes true once the rule ships); additive only — no existing rule IDs/severities change.
- **Risk:** `c`/`q` false positives on loanwords/brands (`Cabo`, `Cisco`, `Chrome`). Mitigated by defuse-first (warning, no autofix) + `isProperNoun`/gloss/`skipMask` carve-outs. `C_SOFT` (`ce/ci`→`s`) is the noisiest branch; acceptable at warning tier, revisit with field data.
- **Downstream:** warrants a `@papia/text-cli` version bump + republish (kriolu-proofread pins ≥0.2.0). New rules auto-surface in `papia lint/fix/suggest` and vscode-papia via `ALL_ALUPEC_RULES`.
- **Deferred:** autofix for `c`/`q`; lower-tier gaps (`s→z` intervocalic voicing, double-consonant collapse, silent initial `h`) — future spec.

## Alternatives Considered

1. **Wordlist-gated `c`→`k`** (like `DJ/LH/NH`) — rejected: no `c`-form variants in the wordlist to confirm against.
2. **Single consolidated `c`/`q` rule** — rejected: coarse messages, can't tune branches, diverges from the per-family multi-rule convention.
3. **`ñ` as warning/no-autofix** — rejected by the decider: `nh` is settled, so normalization is safe and helpful (distinct from the ADR-0013 form-choice ambiguity).
