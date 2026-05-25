# Wave 1 Context — ALUPEC Orthography Rule Expansion

**Spec:** 046-alupec-ortho-rules
**Wave:** 1 of 3
**Generated:** 2026-05-25
**Session:** completed

---

## Feature Summary

Expand the ALUPEC linter (`@papia/text-core`) to close orthographic coverage gaps: eliminate bare `c`/`q` (Portuguese interference), add missing forbidden diacritics (`ñ`, circumflex/grave), and surface the existing `strictSpec` "and" rules in the skrebe-web UI.

**Spec path:** `arkhe/specs/046-alupec-ortho-rules/`

---

## Architecture Overview

Approach A — idiomatic multi-rule family. Additive only: no new services, no breaking contracts. c/q rules modeled on `CH_TO_TX_RULE` (`validate()` + shared carve-out helper); diacritics extend `forbidden-chars.ts`; skrebe-web threads a `strictSpec` preference into `createLinter({ policy })`. Defuse-first posture (spec-042): c/q rules are warning-only with no autofix.

---

## Completed Wave 1 Summary

### Tasks Completed

| Task | Title                                             | Effort | Status    |
| ---- | ------------------------------------------------- | ------ | --------- |
| T-01 | c/q elimination rule family + tests               | M      | COMPLETED |
| T-02 | ñ + circumflex/grave forbidden-char rules + tests | S      | COMPLETED |
| T-04 | skrebe-web strictSpec settings toggle             | M      | COMPLETED |

### Files Changed

```
NEW  packages/text-core/src/alupec/rules/c-elimination.ts
NEW  packages/text-core/src/alupec/c-elimination.test.ts          (28 tests)
NEW  packages/text-core/src/alupec/forbidden-chars.test.ts        (13 tests)
EDIT packages/text-core/src/alupec/rules/forbidden-chars.ts       (+ TILDE_N, CIRCUMFLEX_GRAVE)
EDIT packages/text-core/src/alupec/linter.ts                      (+ ñ→nh computeExpected case)
EDIT packages/text-core/src/alupec/types.ts                       (+ "orthography" category)
EDIT packages/text-core/src/alupec/proper-nouns.ts                (+ cabo, cisco)
NEW  packages/skrebe-web/src/hooks/useAnnotations.test.ts         (3 tests)
EDIT packages/skrebe-web/src/hooks/useAnnotations.ts              (strictSpec policy threading)
EDIT packages/skrebe-web/src/context/SettingsContext.tsx          (setStrictSpec + load/persist)
EDIT packages/skrebe-web/src/lib/settings/types.ts                (strictSpec field + storage key)
EDIT packages/skrebe-web/src/lib/settings/defaults.ts             (strictSpec: false)
EDIT packages/skrebe-web/src/components/Settings/QualitySection.tsx (toggle UI)
EDIT packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx       (pass settings.strictSpec)
```

### Test Status

- **Tests added:** 44 (28 c-elimination + 13 forbidden-chars + 3 useAnnotations)
- **Tests passing:** text-core 860/860, skrebe-web 750/750
- **Lint:** 0 errors (12 pre-existing warnings, none new)

### Commits

```
(none yet — wave changes uncommitted; commit at branch finish)
```

### Key Decisions

- C_HARD uses a single negative-lookahead `c(?![eiéíh])` (covers back-vowel, consonant, word-final, excludes `ch`) instead of enumerating each branch — equivalent coverage, simpler, no overlap with C_SOFT (`c(?=[eiéí])`).
- Q_RULE carries one generic message covering both `k` and `ku` outcomes; since defuse-first emits no `expected`, branch-specific guidance lives in message text and `data.found`.
- CIRCUMFLEX_GRAVE shipped as a single char-class rule (spec explicitly permitted) with the offending mark surfaced via `data.found`.
- Linter moved from `useRef` to `useState` in `useAnnotations` so the `strictSpec` policy change re-derives `runChecks` and re-fires the auto-run effect — cleaner than suppressing exhaustive-deps.

### Notes

- `"orthography"` category was added to `types.ts` in this wave (plan slotted it in T-03/Wave 2) so `tsc` stays green mid-wave. T-03 still owns the `index.ts` wiring (spread `C_ELISION_RULES` into `ALL_ALUPEC_RULES`, named exports, registration assertion).
- ñ + circumflex/grave are already live in `ALL_ALUPEC_RULES` via the `FORBIDDEN_CHAR_RULES` spread; only their named exports remain for T-03.
- The c/q `C_ELISION_RULES` are NOT yet in `ALL_ALUPEC_RULES` — that wiring is T-03.

---

## Confessions — Wave 1

### T-01: c/q elimination rule family

- **Shortcuts**: Single negative-lookahead pattern for C_HARD instead of the plan's enumerated branch table (equivalent). Q_RULE uses one message for both k/ku branches.
- **Assumptions**: Added `cabo`/`cisco` to `PROPER_NOUNS` to satisfy FR-001 carve-out examples. `cabo` could plausibly be a common word in some contexts, not only the place name — allowlisting it suppresses ALL c-warnings on it.
- **Uncertainties**: C_HARD/C_SOFT will warn heavily on English loanwords (`code`, `class`, `cidade`-like) — acceptable at warning tier per spec, but real-world noise volume is unmeasured. The `fullStart`/`fullEnd` derivation mirrors `CH_TO_TX_RULE` exactly, including its mixed unicode-walk-back + ASCII-length computation.
- **Deviations**: `"orthography"` category added now (plan: T-03). Tests live at `src/alupec/c-elimination.test.ts` per tasks.md, not under `rules/`.

### T-02: ñ + circumflex/grave forbidden-char rules

- **Shortcuts**: One `CIRCUMFLEX_GRAVE_RULE` with a char-class pattern rather than six per-mark rules (spec permitted either).
- **Assumptions**: Single-char `Ñ` autofix yields title-case `Nh` via the shared `preserveCase` chokepoint — matches FR-003 AC. All-caps words (`NIÑO`) become `NINhO` because the match scope is the single char; consistent with the existing CEDILLA rule's behavior.
- **Uncertainties**: None significant.
- **Deviations**: Named exports for `TILDE_N_RULE`/`CIRCUMFLEX_GRAVE_RULE` from `index.ts` deferred to T-03 (rules already reachable via `FORBIDDEN_CHAR_RULES`).

### T-04: skrebe-web strictSpec toggle

- **Shortcuts**: Refactored `linterRef` → `useState` to satisfy `react-hooks/exhaustive-deps` cleanly instead of disabling the rule.
- **Assumptions**: Toggle is independent of `alupecEnabled`; when ALUPEC linting is off the strict rules simply have no effect (no UI coupling added).
- **Uncertainties**: Manual in-browser smoke (Check panel actually showing AND_COPULA when toggle is on) not yet performed — deferred to T-06 verification wave. Automated coverage exists via `useAnnotations.test.ts`.
- **Deviations**: None.

## Wave Review Result

**Stage 1 (Spec Compliance)**: PASS — all Wave-1 acceptance criteria verified with file:line evidence; deferred T-03/T-05 items correctly out of Wave-1 scope.
**Stage 2 (Code Quality)**: ISSUES (0 Critical, 2 Important, 1 Minor) → all fixed in fix cycle 1.
**Verdict**: PASS (after 1 fix cycle)
**Notes**:

- Removed `setLinter(null)` from the `useAnnotations` effect cleanup to avoid a redundant render/check cycle on a strictSpec toggle (Important #2).
- Added an explicit lowercase-`cabo` suppression test documenting the case-insensitive allowlist trade-off (Important #1).
- Added the `cé` positive case to C_SOFT tests (Minor #3).
- `fullStart`/`fullEnd` mixed unicode/ASCII derivation accepted as the established `CH_TO_TX_RULE` pattern (not a Wave-1 regression).
  **Fix cycles**: 1

---

## Next Wave: Wave 2

### Tasks

| Task | Title                                               | Effort | Dependencies Met?     |
| ---- | --------------------------------------------------- | ------ | --------------------- |
| T-03 | Wire new rules into index/types + registration test | S      | Yes (T-01, T-02 done) |
| T-05 | Docs — kriolu-audit drift + TILDE_A rationale       | S      | Yes (T-02 done)       |

### Files to Modify

```
packages/text-core/src/alupec/index.ts          (spread C_ELISION_RULES, named exports)
packages/text-core/src/alupec/linter.test.ts     (registration assertion for new IDs)
.claude/skills/kriolu-audit/SKILL.md             (ñ claim + digraph wording)
packages/text-core/src/alupec/rules/forbidden-chars.ts  (TILDE_A rationale comment — already partly present)
docs/adr/0019-...md                              (TILDE_A consistency rationale)
```

### Prerequisites

- `"orthography"` category already in `types.ts` (done in Wave 1).
- ñ/circumflex rules already in `FORBIDDEN_CHAR_RULES`; T-03 adds only named exports + c/q wiring.

---

## Git State

- **Branch:** `feat/alupec-ortho-rules-046`
- **Last commit:** _(uncommitted — Wave 1 changes staged at finish)_
- **Diff stat:** ~6 text-core + 6 skrebe-web files; +44 tests

---

## Resume Instructions

To continue from Wave 2:

```bash
/core:develop @arkhe/specs/046-alupec-ortho-rules/
```

The skill will auto-detect this context file and offer to continue from Wave 2.

---

## Session Metadata

- **Waves completed:** 1 of 3
- **Total tasks completed:** 3 of 6
- **Tasks deferred:** 0
- **Elapsed waves:** 1
- **Remaining waves:** 2-3
