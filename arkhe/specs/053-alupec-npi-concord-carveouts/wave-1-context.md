---
name: Wave 1 Context — NPI Concord Carve-outs
spec_id: 053-alupec-npi-concord-carveouts
wave: 1
created: 2026-06-10
type: wave-context
---

# Wave 1 Context — ALUPEC NPI Concord Carve-outs

**Feature:** Scope `ALUPEC_NEGATION_NPI` to negative arguments — `sen`/`sem` licenser (FR-001), parenthetical-apposition exemption (FR-002), and `nunka` recategorization as a negative adverb (FR-003), preserving `nada`/`ningen`/`ninhun` argument concord (FR-004).

**Architecture:** Single rule file (`packages/text-core/src/alupec/rules/ka-negation.ts`) + its test. Split `NPI_WORDS` → `STRICT_NPI`/`ADVERB_NPI`; three local helpers; rewritten `validateNpiConcord` loop. No new modules, no config surface, no `types.ts` change.

## Tasks Completed (T-01 → T-04)

| Task | Title                                               | Status    |
| ---- | --------------------------------------------------- | --------- |
| T-01 | TDD red — corpus fixtures + flip 2 nunka assertions | COMPLETED |
| T-02 | Implement — split sets, 3 helpers, rewrite loop     | COMPLETED |
| T-03 | Rebuild + full suite green                          | COMPLETED |
| T-04 | CHANGELOG (nunka error→warning behavior note)       | COMPLETED |

## Files Changed

- `packages/text-core/src/alupec/rules/ka-negation.ts` — `STRICT_NPI`/`ADVERB_NPI` split, `ADVERB_NPI_SEVERITY = "warning"`, `isParentheticallyEnclosed`, `hasSenSemLicenserBefore`, `classifyNunka`, rewritten `validateNpiConcord`.
- `packages/text-core/src/alupec/ka-negation.test.ts` — FR-001/002/003/004 describe blocks; OQ-1 cross-check + colon/em-dash guards; updated 3 nunka-entangled assertions.
- `packages/text-core/CHANGELOG.md` — `[Unreleased]` Changed entry.
- `packages/text-core/dist/` — rebuilt.

## Test Status

**979 / 979 passing** (full `@papia/text-core` suite; +2 from the review-driven boundary guards). Build (`tsc`) clean. 0 placeholders.

## Confessions — Wave 1

### T-01: TDD red fixtures

- **Shortcuts**: None.
- **Assumptions**: Treated the FR-008 "lowercase/title-case stays error" tests as testing the _emphatic boundary_ (not nunka concord), so I re-pointed them at strict NPIs (`nada`) rather than asserting nunka's new severity. Nunka behavior is fully covered by the new FR-003 block.
- **Uncertainties**: None material — every assertion maps to a spec acceptance line or evidence corpus row.
- **Deviations**: None.

### T-02: validateNpiConcord rewrite

- **Shortcuts**: `classifyNunka` uses a **clause-initial = exempt / mid-clause = soft** heuristic instead of the plan's verb-detection approach. This correctly classifies all 9 corpus nunka lines (7 exempt, 2 soft) and is more robust (no dependence on `txiga` being in the verb set). Trade-off: a clause-initial _declarative_ `nunka` (e.g. `Nunka ten omi`) is exempted as if imperative — inherent to the spec's clause-initial heuristic, which can't distinguish imperative `Nunka skexi` from declarative syntactically.
- **Assumptions**: OQ-1 licenser predicate = "no `)` and no clause boundary between licenser and NPI in the same clause." Validated against all 4 Class-A lines + the FR-002 guard line.
- **Uncertainties**: `classifyNunka` returns only `exempt|soft` (not the plan's three-way incl. `concord`). Reversibility is preserved via `ADVERB_NPI_SEVERITY` (flip to `error` restores strict adverb concord for Class D; Class B stays exempt). Reviewer confirmed this is not a functional gap given OQ-2 = warning.
- **Deviations**: Simplified `classifyNunka` (above); documented in the function docstring.

### T-03 / T-04: Build + CHANGELOG

- **Shortcuts**: None.
- **Assumptions**: Corpus re-lint (14→0/warnings) is verified via the fixture suite encoding the same lines; the actual Skola re-lint is downstream/out-of-scope per spec.
- **Uncertainties**: None.
- **Deviations**: None.

## Wave Review Result

**Two-stage review (core:code-reviewer): PASS after 1 builder-fix round.**

- Spec compliance: all of FR-001/002/003/004 + OQ-1/OQ-2 satisfied with file:line evidence. FR-008 emphatic path preserved for both categories.
- One Important issue (confidence 87): `hasSenSemLicenserBefore` gap check blocked only `)`/`,`, omitting `;:—–--` from `CLAUSE_BOUNDARY_PATTERN` → over-suppression across a colon/em-dash. **Fixed** (gap now rejects the full boundary set) + 2 regression tests added. Re-verified green.
- Reviewer-confirmed clean: FR-002 `list()` guard, `classifyNunka` lastIndex reset, `SEN_SEM_PATTERN` matchAll safety, FR-004 invariants.

## Git State

- Branch: `feat/053-npi-concord-carveouts`
- Not yet committed (awaiting Phase 4 approval).

## Resume

```
/core:develop @arkhe/specs/053-alupec-npi-concord-carveouts/
```
