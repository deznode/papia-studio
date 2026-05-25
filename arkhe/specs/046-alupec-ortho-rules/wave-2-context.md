# Wave 2 Context — ALUPEC Orthography Rule Expansion

**Spec:** 046-alupec-ortho-rules
**Wave:** 2 of 3
**Generated:** 2026-05-25
**Session:** completed (stopped after Wave 2 at user request)

---

## Feature Summary

Expand the ALUPEC linter (`@papia/text-core`) to close orthographic coverage gaps: eliminate bare `c`/`q` (Portuguese interference), add missing forbidden diacritics (`ñ`, circumflex/grave), and surface the existing `strictSpec` "and" rules in the skrebe-web UI.

**Spec path:** `arkhe/specs/046-alupec-ortho-rules/`

---

## Architecture Overview

Approach A — idiomatic multi-rule family. Additive only. Wave 2 is pure wiring + docs: spread `C_ELISION_RULES` into `ALL_ALUPEC_RULES`, add named exports, assert registration, and reconcile the `kriolu-audit` skill doc + `TILDE_A` rationale against shipped reality.

---

## Completed Wave 2 Summary

### Tasks Completed

| Task | Title                                               | Effort | Status    |
| ---- | --------------------------------------------------- | ------ | --------- |
| T-03 | Wire new rules into index/types + registration test | S      | COMPLETED |
| T-05 | Docs — kriolu-audit drift + TILDE_A rationale       | S      | COMPLETED |

### Files Changed

```
EDIT packages/text-core/src/alupec/index.ts                 (+ C_ELISION import, named exports, ALL_ALUPEC_RULES spread + ordering note)
EDIT packages/text-core/src/alupec/linter.test.ts           (+ registration assertion, + cross-rule deferral integration test)
EDIT packages/text-core/src/alupec/rules/forbidden-chars.ts (TILDE_A rationale comment → ADR-0019 §4)
EDIT .claude/skills/kriolu-audit/SKILL.md                   (ñ/digraph/diacritic claims reconciled to shipped rules)
EDIT packages/text-core/src/alupec/rules/c-elimination.ts   (fix cycle 1: RULE_OWNED_TOKENS deferral for co/porque)
EDIT packages/text-core/src/alupec/c-elimination.test.ts    (fix cycle 1: 4 deferral carve-out tests)
EDIT packages/text-core/src/alupec/rules/calques.ts         (decider fix: removed non-existent `pabia` from PORQUE message/comment)
EDIT docs/skrebe/alupec-linting-deep-dive.md                (decider fix: removed `pabia` from PORQUE doc)
```

`types.ts` was listed in T-03's `Files` metadata but needed no change — the `"orthography"` category was added in Wave 1, and no exhaustive switch keys on `RuleCategory` (verified via grep).

### Test Status

- **Tests added:** 6 (1 registration assertion + 1 cross-rule deferral integration in `linter.test.ts`; 4 deferral carve-out unit tests in `c-elimination.test.ts`)
- **Tests passing:** text-core 868/868 (was 862)
- **Build:** `pnpm build:core` clean (tsc + schema-integrity)
- **Lint:** `@papia/text-core` eslint clean

### Acceptance Criteria Evidence

**T-03**

- `registerAll(ALL_ALUPEC_RULES).getRules()` includes new IDs → `linter.test.ts:44-53` (asserts `ALUPEC_ORTHO_C_HARD/C_SOFT/Q`, `ALUPEC_CHAR_TILDE_N`, `ALUPEC_CHAR_CIRCUMFLEX_GRAVE`) — green
- New consts exported → `index.ts:45-58` (`TILDE_N_RULE`, `CIRCUMFLEX_GRAVE_RULE`, `C_ELISION_RULES`, `C_HARD_RULE`, `C_SOFT_RULE`, `Q_RULE`)
- tsc passes with `"orthography"` → `pnpm build:core` clean
- Registration assertion updated + green → 107/107 in `linter.test.ts`

**T-05**

- No SKILL.md claim references a non-existent rule → verified all 12 referenced rule consts exist (grep)
- TILDE_A rationale in code comment → `forbidden-chars.ts:47-58`, cross-references ADR-0019 §4

---

## Confessions — Wave 2

### T-03: Wire new rules into index/types + registration test

- **Shortcuts**: None.
- **Assumptions**: `"orthography"` category already in `types.ts` from Wave 1, and no `RuleCategory`-keyed exhaustive switch/map exists anywhere (grep-verified), so wiring touched only `index.ts` + `linter.test.ts`. The registration assertion uses `createLinter()` (default policy) since all new rules are policy-independent.
- **Uncertainties**: Wiring `C_ELISION_RULES` into `ALL_ALUPEC_RULES` makes a pre-existing rule interaction live: the word **`co`** ("with") now double-fires — `ALUPEC_ORTHO_C_HARD` (warning, "use k") AND `ALUPEC_FUNC_K_APOSTROPHE` (warning, "use ku"). Both are warnings pointing toward a fix; no autofix conflict (C_HARD emits no `expected`), but the user sees two diagnostics on one token. Confirmed empirically against the built bundle. Not introduced by Wave 2 logic — surfaced by activation. Candidate for a follow-up de-dup (suppress C_HARD when a function-word rule already owns the token).
- **Deviations**: `types.ts` not modified despite being in the task's `Files` list (already complete from Wave 1).

### T-05: Docs — kriolu-audit drift + TILDE_A rationale

- **Shortcuts**: Code comment cross-references ADR-0019 §4 rather than duplicating the full rationale (the ADR already records it).
- **Assumptions**: ADR-0019 §4 ("TILDE_A stays as-is") is the canonical rationale source; the comment defers to it.
- **Uncertainties**: I widened the SKILL.md edits beyond the literal "ñ + digraph wording" to also correct two adjacent inaccuracies surfaced by the shipped rules: `ã` was bucketed as Critical/"definitely forbidden" but is actually `warning` (TILDE_A, contextual), and circumflex/grave was labeled "uncertain — some sources allow" but now has a shipped `CIRCUMFLEX_GRAVE_RULE` (warning). In-scope for "claims match shipped rules" but broader than the minimal phrasing.
- **Deviations**: None.

---

## Wave Review Result

**Stage 1 (Spec Compliance)**: PASS — both T-03 and T-05 delivered exactly the requested scope; acceptance criteria verified with file:line evidence.
**Stage 2 (Code Quality)**: ISSUES (0 Critical, 1 Important, 1 Question, 1 Minor) → resolved in fix cycle 1.
**Verdict**: PASS (after 1 fix cycle).
**Notes**:

- **Important — `co`/`porque` double-fire (fixed):** wiring `C_ELISION_RULES` activated a pre-existing overlap where the generic c/q hint pointed at still-wrong intermediate forms (`ko`, `porke`) while a more specific rule owned the token. Added a `RULE_OWNED_TOKENS` deferral set (`co`→K_APOSTROPHE/`ku`, `porque`→PORQUE/`pamodi`) to `validateBareCorQ`, with 4 unit tests + 1 integration test. Documented as a curated stopgap pending a general cross-rule ownership mechanism (follow-up).
- **Decider correctness fix (beyond review):** the native-speaker decider flagged that `pabia` (suggested by the existing `PORQUE_RULE` message) is not a valid Kriolu word. Removed `pabia` from the rule message + doc comment in `calques.ts` and from `docs/skrebe/alupec-linting-deep-dive.md`. The autofix in `linter.ts` already used only `pamodi` (unaffected). Archive docs under `90-archive/` left frozen.
- **Question — `ALL_ALUPEC_RULES` ordering:** clarified with a doc comment — order is not load-bearing (matches collected independently; overlaps carved out explicitly), so emission order does not change results.
- **Minor — test name staleness:** anchored the new integration test name to `spec-046`.
  **Fix cycles**: 1

---

## Next Wave: Wave 3

### Tasks

| Task | Title                                    | Effort | Dependencies Met?     |
| ---- | ---------------------------------------- | ------ | --------------------- |
| T-06 | Verification — build, tests, lint, smoke | S      | Yes (T-01..T-05 done) |

### Scope

Full verification gate: `pnpm build:core && pnpm test:core && pnpm test:web && pnpm lint`, plus a manual skrebe smoke (type `casa que cidade ñiru`, confirm warnings/error; toggle strictSpec to gate `e`-as-and).

---

## Git State

- **Branch:** `feat/alupec-ortho-rules-046`
- **Last commit:** _(uncommitted — Wave 1+2 changes staged at branch finish)_

---

## Resume Instructions

```bash
/core:develop @arkhe/specs/046-alupec-ortho-rules/
```
