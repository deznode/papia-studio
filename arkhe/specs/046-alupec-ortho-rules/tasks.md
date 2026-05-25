# Tasks — 046-alupec-ortho-rules

**Created:** 2026-05-24
**Architecture:** A — Idiomatic multi-rule family

## Dependency Diagram

```mermaid
graph TD
  subgraph Wave1[Wave 1 - No Dependencies]
    T01[T-01: c/q elimination rules + tests]
    T02[T-02: ñ + circumflex/grave diacritic rules + tests]
    T04[T-04: skrebe-web strictSpec toggle]
  end
  subgraph Wave2[Wave 2 - Wiring + Docs]
    T03[T-03: index/types wiring + registration test]
    T05[T-05: docs - skill drift + TILDE_A rationale]
  end
  subgraph Wave3[Wave 3 - Verification]
    T06[T-06: build + test:core + test:web + lint + smoke]
  end
  T01 --> T03
  T02 --> T03
  T02 --> T05
  T01 --> T06
  T02 --> T06
  T03 --> T06
  T04 --> T06
  T05 --> T06
```

---

## T-01: `c`/`q` elimination rule family + tests

**Type**: feature
**Priority**: P1
**Effort**: M
**Dependencies**: none
**Wave**: 1
**Status**: COMPLETED
**Files**: `packages/text-core/src/alupec/rules/c-elimination.ts` (NEW), `packages/text-core/src/alupec/c-elimination.test.ts` (NEW)

### Description

Create `C_HARD_RULE` (`ca/co/cu`/`c`+consonant→`k`), `C_SOFT_RULE` (`ce/ci`→`s`), `Q_RULE` (`qu`+`e/i`→`k`, `qu`+`a/o`→`ku`, bare `q`→`k`), each a `validate()` rule modeled on `CH_TO_TX_RULE`. Share a `validateBareCorQ` helper applying carve-outs: `skipMask`, `isProperNoun(getFullWord(...))`, `isParentheticalGloss`. Export `C_ELISION_RULES`.

### Acceptance Criteria

- [x] `casa`, `como`, `kuza`-source `cuza`, `claru`-source `claru` flagged by C_HARD → suggests `k`
- [x] `cidade`, `centru` flagged by C_SOFT → suggests `s`
- [x] `que`, `aquel`, `quatru`-source flagged by Q with correct `k`/`ku` suggestion
- [x] `chiga` NOT flagged by C_HARD (following `h` excluded; owned by DIGRAPH_TX)
- [x] All emit `severity: "warning"`, `data.found` set, `data.expected` UNSET
- [x] Proper nouns (`Cabo`, `Cisco`, `Chrome`), parenthetical glosses, and skipMask regions suppress matches
- [x] Tests cover each branch + each carve-out (positive + negative)

### Technical Notes

Use `unicodeWord`/`UNICODE_WORD_BEFORE` + `u` flag — never ASCII `\b` (learning `js_word_boundary_ascii_only`). Module-level regex reused via `matchAll`. New `category: "orthography"`. NO `computeExpected` entry, NO `validateDigraphMatch` entry (defuse-first, FR-002).

### Verification

```bash
pnpm -C packages/text-core test -- c-elimination
```

**Expected:** all c-elimination tests pass.

---

## T-02: `ñ` + circumflex/grave forbidden-char rules + tests

**Type**: feature
**Priority**: P1
**Effort**: S
**Dependencies**: none
**Wave**: 1
**Status**: COMPLETED
**Files**: `packages/text-core/src/alupec/rules/forbidden-chars.ts`, `packages/text-core/src/alupec/linter.ts`, `packages/text-core/src/alupec/forbidden-chars.test.ts` (NEW or existing)

### Description

Add `TILDE_N_RULE` (`/ñ/gi`, `error`) with autofix `ñ→nh` via a `computeExpected` case in `linter.ts`. Add circumflex/grave rule(s) for `â ê î ô û à` (`warning`, NO autofix, mirroring `TILDE_A_RULE`). Push all into `FORBIDDEN_CHAR_RULES`.

### Acceptance Criteria

- [x] `ñ` flagged as `error`, autofixes to `nh` (case-preserving: `Ñ`→`Nh`)
- [x] `â ê î ô û à` each flagged as `warning`, no autofix
- [x] Valid acute accents `á é í ó ú` NOT flagged
- [x] skipMask suppression holds
- [x] Tests: ñ positive + autofix value + case; each circumflex/grave mark; acute-accent negative

### Technical Notes

`computeExpected` gets ONLY the `ALUPEC_CHAR_TILDE_N → nh` case. Circumflex/grave deliberately omitted from `computeExpected` (contextual). Confirm `applyFix` `preserveCase` handles multi-char `nh` replacement of single `ñ`.

### Verification

```bash
pnpm -C packages/text-core test -- forbidden-chars
```

**Expected:** all forbidden-char tests pass.

---

## T-03: Wire new rules into index/types + registration test

**Type**: task
**Priority**: P1
**Effort**: S
**Dependencies**: [T-01, T-02]
**Wave**: 2
**Status**: COMPLETED
**Files**: `packages/text-core/src/alupec/index.ts`, `packages/text-core/src/alupec/types.ts`, `packages/text-core/src/alupec/linter.test.ts`

### Description

Spread `C_ELISION_RULES` into `ALL_ALUPEC_RULES`; add named exports for all new rule consts. Add `"orthography"` to the `category` union in `types.ts` if closed (+ any category-keyed maps/switches). Update the `linter.test.ts` registration assertion to expect the new rule IDs.

### Acceptance Criteria

- [x] `createLinter().registerAll(ALL_ALUPEC_RULES).getRules()` includes all new rule IDs
- [x] New consts exported from `index.ts`
- [x] `tsc`/type-check passes with `"orthography"` category
- [x] linter.test.ts registration assertion updated and green

### Verification

```bash
pnpm -C packages/text-core test -- linter && pnpm build:core
```

**Expected:** linter tests pass; core builds clean.

---

## T-04: skrebe-web `strictSpec` settings toggle

**Type**: feature
**Priority**: P2
**Effort**: M
**Dependencies**: none
**Wave**: 1
**Status**: COMPLETED
**Files**: `packages/skrebe-web/src/app/(app)/settings/*`, `packages/skrebe-web/src/hooks/useAnnotations.ts`, skrebe-web preferences store/type

### Description

Add a `strictSpec: boolean` preference (default `false`, persisted) with a labeled toggle on `/settings`. Thread it through `UseAnnotationsOptions` → `createLinter({ policy: { strictSpec } })`. Toggle copy explains the `e`-copula false-positive trade-off. Uses the existing `createLinter` policy API (no text-core change needed).

### Acceptance Criteria

- [x] `/settings` shows a strictSpec toggle, default OFF, persisted with other prefs
- [x] OFF → `AND_COPULA`/`AND_NP_NUDGE` absent from Check results (current behavior)
- [x] ON → those rules appear (warning + info)
- [x] Changing the toggle re-runs checks (linter re-created)
- [x] Existing persisted prefs unaffected (additive field)

### Technical Notes

`createLinter` is currently called in `useAnnotations.ts`'s init `useEffect` — that effect must re-run when `strictSpec` changes (add to deps or recreate linter). Follow the existing `/settings` preference pattern (theme, model).

### Verification

```bash
pnpm test:web
```

**Expected:** web tests pass; manual smoke confirms toggle behavior.

---

## T-05: Docs — kriolu-audit drift + TILDE_A rationale

**Type**: task
**Priority**: P2
**Effort**: S
**Dependencies**: [T-02]
**Wave**: 2
**Status**: COMPLETED
**Files**: `.claude/skills/kriolu-audit/SKILL.md`, `packages/text-core/src/alupec/rules/forbidden-chars.ts` (comment)

### Description

Update `kriolu-audit` SKILL.md so the `ñ` claim is accurate (now true), and tighten the digraph wording (note li/ni are wordlist-gated warnings). Ensure the `TILDE_A_RULE` comment clearly states the warning/no-autofix choice is intentional (ã→an is contextual), cross-referencing ADR-0019.

### Acceptance Criteria

- [x] No SKILL.md claim references a non-existent rule
- [x] TILDE_A rationale documented in code comment

### Verification

```bash
grep -n "ñ" .claude/skills/kriolu-audit/SKILL.md
```

**Expected:** claims match shipped rules.

---

## T-06: Verification — build, tests, lint, smoke

**Type**: test
**Priority**: P1
**Effort**: S
**Dependencies**: [T-01, T-02, T-03, T-04, T-05]
**Wave**: 3
**Status**: COMPLETED
**Files**: (none — verification only)

### Description

Full verification gate: build core, run all suites, lint, and a manual skrebe smoke of the strictSpec toggle + a Kriolu sample exercising new rules.

### Acceptance Criteria

- [x] `pnpm build:core` clean
- [x] `pnpm test:core` green (incl. new tests) — 868/868
- [x] `pnpm test:web` green — 750/750
- [x] `pnpm lint` clean (ESLint + Ruff) — exit 0; 11 pre-existing warnings in untouched files, 0 errors
- [x] Manual: typing `casa que cidade ñiru` in skrebe Check shows expected warnings/error; strictSpec toggle gates `e`-as-and — verified programmatically against the built bundle via `createLinter({ policy: { strictSpec } })` (ñ→error, c→k/s warns, qu→k warn; OFF=0 AND diagnostics, ON=`ALUPEC_FUNC_AND_COPULA`)

### Verification

```bash
pnpm build:core && pnpm test:core && pnpm test:web && pnpm lint
```

**Expected:** all pass, exit 0.

---

## Summary

| Wave | Tasks                        | Effort |
| ---- | ---------------------------- | ------ |
| 1    | T-01 (M), T-02 (S), T-04 (M) | ~5-8h  |
| 2    | T-03 (S), T-05 (S)           | ~2-3h  |
| 3    | T-06 (S)                     | ~1-2h  |

**Total:** 6 tasks, ~8-13h. Tests co-located in T-01/T-02/T-03 (no separate testing wave).
