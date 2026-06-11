# ALUPEC NPI Concord Carve-outs Tasks

**Spec:** 053-alupec-npi-concord-carveouts
**Total Tasks:** 4
**Estimated Effort:** ~6–8 hours

> **OQ-1** (sen/sem licenser predicate): resolved at TDD time inside T-02 — the licenser scan must reject a `sem`/`sen` bound to a parenthesized code token (`sem list()`) so the FR-002 regression-guard line still flags. Predicate locked against all 4 Class-A lines + the guard line before T-02 closes.
> **OQ-2** (nunka + finite clause severity): **RESOLVED → `warning`** (`ADVERB_NPI_SEVERITY = "warning"`). See spec.md.

---

## Wave 1 (No Dependencies)

### T-01: TDD red — corpus-derived NPI fixtures + update existing nunka assertions

**Type**: test
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/text-core/src/alupec/ka-negation.test.ts`

#### Description

Write every spec acceptance line as a `vitest` case BEFORE touching the rule logic. Add three `describe` blocks (FR-001, FR-002, FR-003) plus the FR-004 invariants and the OQ-1 cross-check. Update the two existing assertions that flip from `error` → `warning` under the resolved `nunka` policy. Run the suite and confirm the new cases fail (red) while the rest stay green.

#### Acceptance Criteria

- [x] `describe("FR-001 sen/sem licenser")` — all 4 Class-A lines → 0; `sen`/`sem` _after_ the NPI does NOT license; `N faze nada` (no licenser, no ka) still flagged.
- [x] `describe("FR-002 parenthetical apposition")` — `(vazi, zeru, nada)` gloss → 0; **regression guard** `Si bo skrebe map(...) sem list(), nada ta akontese ainda` → still flags (`nada` preverbal subject).
- [x] `describe("FR-003 nunka recategorization")` — all 7 imperative/elliptical lines → 0; the 2 preverbal+finite lines (`ma nunka txiga na 5`, `bo nunka más ta skrebe …`) → `warning`.
- [x] FR-004 invariants: `nada ta akontese`, `nada ta impidi bo`, `ningen ben` → still `error`.
- [x] OQ-1 cross-check: `…sem list(), nada ta akontese …` asserts `error` (in its own test).
- [x] **Updated** existing assertions: `"should flag nunka without ka"` (`El nunka faze es.`) and FR-008 `"keeps error severity when NPI is lowercase (nunka)"` (`el nunka ta muda.`) now assert `warning` (not `error`).
- [x] Suite run shows the new FR-001/002/003 cases failing; pre-existing unrelated tests still green.

#### Technical Notes

- Fixture source: spec.md Acceptance Criteria + evidence.md corpus rows. Use the `npiAnns(text)` helper already in the file (filters to `ALUPEC_NEGATION_NPI`).
- Severity assertions: check `anns[0]!.severity` — `warning` cases carry no `emphatic_uppercase` flag (that's FR-008's distinct path; don't conflate).
- The FR-008 uppercase `NUNKA` test (line ~179) stays `warning` + `emphatic_uppercase: true` and is unaffected.
- Code-fence test at line ~322 keeps asserting `data.found === "nunka"` (severity not checked there) — leave it.

#### Verification

```bash
pnpm --filter @papia/text-core test ka-negation 2>&1 | tail -30
```

**Expected:** New FR-001/FR-002/FR-003 cases FAIL (red); unrelated suites pass. Confirms fixtures exercise unimplemented behavior.

---

## Wave 2 (Depends on Wave 1)

### T-02: Implement — split NPI sets, add 3 helpers, rewrite validateNpiConcord (green)

**Type**: feature
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-01]
**Wave**: 2
**Files**: `packages/text-core/src/alupec/rules/ka-negation.ts`

#### Description

Refactor `validateNpiConcord` per plan.md: split `NPI_WORDS` into `STRICT_NPI = [ningen, nada, ninhun]` and `ADVERB_NPI = [nunka]`; add `ADVERB_NPI_SEVERITY = "warning"`; add the three local helpers; rewrite the per-match loop to apply category-specific carve-outs. Preserve the existing `skipMask` self-filter and FR-008 emphatic-uppercase logic. Drive to green against T-01's fixtures.

#### Acceptance Criteria

- [x] `isParentheticallyEnclosed(text, idx)` — true iff a `(` precedes `idx` with no intervening `)`, AND a `)` exists after. Suppresses Class C; does NOT suppress `…list(), nada …` (closed paren before the comma).
- [x] `hasSenSemLicenserBefore(sentence, npiIdx)` — `\b(sen|sem)\b` before the NPI, **rejecting** a licenser immediately bound to a `()` code token (OQ-1). Validated against all 4 Class-A lines + the FR-002 guard line.
- [x] `classifyNunka(sentence, idx)` → `'exempt' | 'soft' | 'concord'`: exempt = no finite verb in segment OR clause-initial w/o preceding subject pronoun; soft = preverbal + finite/TMA verb and/or preceding subject pronoun (`n,bu,bo,e,el,nu,nos,es,ela`); concord = fallthrough. Treats `:` `—` `--` as clause boundaries (splitSentences only breaks on `.!?`).
- [x] Loop order matches plan pseudocode: skipMask → enclosure → ADVERB branch (classifyNunka) → STRICT branch (ka / licenser) → ka check → push (error or FR-008 downgrade).
- [x] `soft` verdict pushes with `severity: ADVERB_NPI_SEVERITY` ("warning"); FR-008 emphatic path unchanged for uppercase.
- [x] All T-01 fixtures green.

#### Technical Notes

- Keep `NPI_WORDS` export only if consumed elsewhere — `grep -rn "NPI_WORDS" packages/` first; if unused outside the file, replace cleanly.
- `classifyNunka` clause-boundary handling is the spec's named "Sentence splitter limits" risk — slice the segment from the nearest preceding `:`/`—`/`--`/sentence-start before the finite-verb / subject scan.
- Finite-verb detection: reuse `getVerbSet()`/TMA_MARKERS already imported in the file rather than a new wordlist.
- No `types.ts` change unless adding a `data` flag (e.g. `{ nunka_adverbial: true }`); optional, mirrors FR-008. Decide during impl — not required by spec.

#### Verification

```bash
pnpm --filter @papia/text-core test ka-negation 2>&1 | tail -20
```

**Expected:** Full `ka-negation` suite green (0 failures), including FR-001/002/003, FR-004 invariants, and the OQ-1 cross-check.

---

## Wave 3 (Depends on Wave 2)

### T-03: Rebuild + Skola corpus re-lint (14 → 0/warnings)

**Type**: task
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-02]
**Wave**: 3
**Files**: `packages/text-core/dist/` (build artifact)

#### Description

Rebuild `@papia/text-core` (text-cli bundles `dist/`) and confirm the full text-core suite stays green. End-to-end check: the 14 corpus FP classes resolve — Classes A/B/C → 0 diagnostics, Class D → `warning`. Corpus re-lint itself is downstream (Skola repo) and out of scope for committing here; verify via the fixture suite which encodes the same 14 lines.

#### Acceptance Criteria

- [x] `pnpm --filter @papia/text-core build` succeeds (no TS errors).
- [x] `pnpm --filter @papia/text-core test` fully green (only the 2 intentionally-updated `nunka` assertions changed).
- [x] FR-004 invariants still error (guardrail against over-suppression).

#### Verification

```bash
pnpm --filter @papia/text-core build && pnpm --filter @papia/text-core test 2>&1 | tail -15
```

**Expected:** Build exits 0; test run reports all suites passing.

---

### T-04: CHANGELOG entry (nunka behavior-change note)

**Type**: task
**Priority**: P2
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-02]
**Wave**: 3
**Files**: `CHANGELOG.md`

#### Description

Add a text-core changelog entry under the appropriate version. Note the FR-001/FR-002 bugfixes (always-on) and the **behavior change** for `nunka`: recategorized as a negative adverb; preverbal+finite `nunka` without `ka` now `warning` (was `error`); imperative/elliptical `nunka` no longer flagged.

#### Acceptance Criteria

- [x] Entry references spec `053-alupec-npi-concord-carveouts` and the Skola evidence commit `9d2b5fa7`.
- [x] Explicitly calls out the `nunka` severity change (error → warning) as a behavior change, not a pure bugfix.
- [x] Conventional-commit-aligned phrasing: `fix(text-core): scope NPI concord to negative arguments`.

#### Verification

```bash
grep -n "NPI concord\|nunka\|053" CHANGELOG.md | head
```

**Expected:** Entry present with the nunka behavior-change note and spec reference.

---

## Dependency Diagram

```mermaid
graph TD
    subgraph Wave1[Wave 1 - No Dependencies]
        T01[T-01: TDD red fixtures]
    end

    subgraph Wave2[Wave 2 - Implementation]
        T02[T-02: Rewrite validateNpiConcord]
    end

    subgraph Wave3[Wave 3 - Build & Docs]
        T03[T-03: Rebuild + re-lint]
        T04[T-04: CHANGELOG]
    end

    T01 --> T02
    T02 --> T03
    T02 --> T04
```

**Legend:**

- Tasks in same subgraph can run in parallel
- Arrows show blocking dependencies
- Critical path: T-01 → T-02 → T-03

---

## Summary

| Wave      | Tasks      | Effort     | Dependencies |
| --------- | ---------- | ---------- | ------------ |
| 1         | T-01       | M          | none         |
| 2         | T-02       | M          | T-01         |
| 3         | T-03, T-04 | S, S       | T-02         |
| **Total** | 4          | ~6–8 hours |              |
