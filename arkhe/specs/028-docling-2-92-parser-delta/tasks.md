# Spec 028 Tasks — Docling 2.92 Parser-Delta Investigation

**Spec:** 028-docling-2-92-parser-delta
**Total Tasks:** 8
**Estimated Effort:** ~3–4 hours (mostly bisection wall-clock; gated by extraction runtime)

---

## Wave 1 (Setup + reproduction baseline)

### T-01: Create bisection worktree + reproduce regression at 2.92.0

**Type**: task
**Priority**: P0
**Effort**: S (~15 min)
**Status**: SELECTED
**Dependencies**: none
**Wave**: 1
**Files**: `.worktrees/028-docling-bisect/` (new worktree)

#### Description

Create an isolated worktree for the bisection. Reproduce the regression on `docling==2.92.0` so the bisection has a known failing endpoint.

#### Acceptance Criteria

- [ ] `git worktree add .worktrees/028-docling-bisect -b feat/028-docling-bisect` succeeds
- [ ] In worktree: `pnpm test:core` 386/386 + `pytest tests/` 93/93 confirm baseline-clean state at 2.69.1
- [ ] In worktree: lock-bump to 2.92.0 (`uv lock --upgrade-package docling`); re-run extraction; verify regression reproduces (`pnpm test:core` 4/386 fail expected)
- [ ] Capture `arkhe/audit/028-baseline-269.log` and `arkhe/audit/028-fail-292.log` in the worktree

#### Verification

```bash
git worktree list  # shows the new worktree
cd .worktrees/028-docling-bisect
grep '^name = "docling"$' uv.lock -A1 | head  # should show 2.92.0 after the bump
pnpm test:core  # expect exit 1 with 4 failures
```

---

## Wave 2 (Bisect Docling release range)

### T-02: Test Docling 2.91.0 (one-step-back from 2.92)

**Type**: task
**Priority**: P0
**Effort**: S (~5 min)
**Status**: SELECTED
**Dependencies**: T-01
**Wave**: 2
**Files**: (`pyproject.toml` + `uv.lock` in worktree, reverted between steps)

#### Description

First bisection step. If 2.91.0 also fails, the introduction is older. If 2.91.0 passes, the regression was introduced specifically at 2.92.0.

#### Acceptance Criteria

- [ ] Pin `docling==2.91.0` in `pyproject.toml`
- [ ] `uv lock` succeeds; capture lock-diff against the 2.92.0 baseline (which transitives moved)
- [ ] Run extraction + `pnpm test:core`; record verdict in the bisection table (see T-06)
- [ ] Revert `pyproject.toml` + `uv.lock` to worktree-baseline before next step

---

### T-03: Test Docling 2.85.0 (mid-range)

**Type**: task
**Priority**: P0
**Effort**: S (~5 min)
**Status**: SELECTED
**Dependencies**: T-01 (parallel with T-02; pick a different version per step)
**Wave**: 2
**Files**: (worktree-local)

#### Description

Mid-range bisection step. Combined with T-02 + T-04, narrows the introduction to a 5-version window.

#### Acceptance Criteria

- [ ] Pin `docling==2.85.0`; `uv lock` succeeds
- [ ] Capture lock-diff vs baseline
- [ ] Run extraction + `pnpm test:core`; record verdict in T-06 table
- [ ] Revert before next step

---

### T-04: Test Docling 2.75.0 (older)

**Type**: task
**Priority**: P0
**Effort**: S (~5 min)
**Status**: SELECTED
**Dependencies**: T-01
**Wave**: 2
**Files**: (worktree-local)

#### Description

Older bisection step. If 2.75.0 already fails, the regression is in the 2.69 → 2.75 window — likely a `docling-parse` 4.x bump.

#### Acceptance Criteria

- [ ] Pin `docling==2.75.0`; `uv lock` succeeds
- [ ] Capture lock-diff vs baseline
- [ ] Run extraction + `pnpm test:core`; record verdict in T-06 table
- [ ] Revert before next step

---

### T-05: Narrow further (one additional bisection step)

**Type**: task
**Priority**: P0
**Effort**: S (~5 min)
**Status**: SELECTED (conditional)
**Dependencies**: T-02, T-03, T-04 (results inform which version to test)
**Wave**: 2
**Files**: (worktree-local)

#### Description

Pick the next bisection version based on T-02/03/04 results. Aim for ≤2-version uncertainty after this step.

#### Acceptance Criteria

- [ ] Choose target version that splits the still-unknown range in half
- [ ] Pin + `uv lock` + extract + `pnpm test:core`; record in T-06 table
- [ ] If introduction point is now identified within a single Docling minor version, mark complete; otherwise, repeat T-05 once more before declaring "couldn't narrow further" and proceeding to T-06

---

### T-06: Record bisection table + identify transitive culprit

**Type**: task
**Priority**: P0
**Effort**: M (~30–60 min)
**Status**: SELECTED
**Dependencies**: T-02, T-03, T-04, T-05
**Wave**: 2
**Files**: `arkhe/specs/028-docling-2-92-parser-delta/result.md` (new)

#### Description

Aggregate the bisection results. Diff `uv.lock` between the last-passing and first-failing Docling versions to identify which transitive package(s) bumped at the regression-introduction point. If multiple transitives bumped, attempt partial pinning to isolate.

#### Acceptance Criteria

- [ ] Bisection table written to `result.md` with columns: docling version, pytest pass/fail, test:core pass/fail, entry count, accented_in_english count, notable transitive deltas
- [ ] Specific introduction Docling version identified (e.g., "first failing version: 2.81.0")
- [ ] `uv.lock` diff between last-passing and first-failing analyzed; transitive delta candidates listed
- [ ] If feasible, attempt partial pinning of the leading suspect (`docling-parse` or `docling-core`); record outcome
- [ ] Behavioral description of the change (from release notes/PR history) captured in human-readable terms

#### Technical Notes

- For partial pinning, try `[tool.uv.sources]` overrides in `pyproject.toml` first; fall back to explicit `==` pins of the transitive if Docling allows it.
- If Docling hard-requires the new transitive version, the partial-pin path is closed — record that and proceed to T-07's decision.

---

## Wave 3 (Decision + implementation if applicable)

### T-07: Decision — pick path (a/b/c) per spec FR-001

**Type**: task
**Priority**: P0
**Effort**: S (~30 min)
**Status**: SELECTED
**Dependencies**: T-06
**Wave**: 3
**Files**: `arkhe/specs/028-docling-2-92-parser-delta/result.md`

#### Description

Choose between:

- (a) Downstream extraction-code adjustment in `extract_dictionary.py`
- (b) Accept the change and update `wordlist.test.ts` data-quality gates
- (c) Stay pinned at Docling 2.69.x

Decision is grounded in T-06's transitive identification + behavioral description.

#### Acceptance Criteria

- [ ] Path selected with rationale
- [ ] If (a): scope of code change estimated (lines/functions affected)
- [ ] If (b): scope of gate change estimated (which 4 assertions need updating, and how)
- [ ] If (c): re-evaluation trigger documented (e.g., "revisit when Docling 3.x lands" or "revisit when ADR-0011 Phase 0 begins")
- [ ] Decision recorded in `result.md` "Decision" section

---

### T-08: Implement chosen path + verify + merge to main

**Type**: feature/test/docs (depends on T-07 outcome)
**Priority**: P0
**Effort**: depends on path: (a) M–L 1–4h / (b) M 1–2h / (c) XS 0h
**Status**: SELECTED (conditional)
**Dependencies**: T-07
**Wave**: 3
**Files**: depends on path

#### Description

Implement the chosen path in the worktree, verify both gates, and merge to main.

#### Acceptance Criteria

**If path (a):**

- [ ] Code change in `extract_dictionary.py` produces wordlist that passes `pnpm test:core` 386/386
- [ ] `pytest tests/` 93/93 still passes
- [ ] Wordlist diff against HEAD is reasonable (entry count near 3,239, no unintended drops)
- [ ] PR opened from `feat/028-docling-bisect` → `main`

**If path (b):**

- [ ] Updated assertions in `wordlist.test.ts` reflect intentional new behavior; rationale comment per assertion
- [ ] Both gates pass with Docling at the chosen version
- [ ] PR opened from `feat/028-docling-bisect` → `main`

**If path (c):**

- [ ] Worktree closed without code changes
- [ ] `arkhe/roadmap/next-actions.md` updated with the deferral + re-evaluation trigger
- [ ] `result.md` notes the close-without-change

- [ ] In all paths: `git worktree remove .worktrees/028-docling-bisect` runs cleanly after merge/close

---

## Dependency Diagram

```mermaid
graph TD
    subgraph W1[Wave 1 - Setup]
        T01[T-01: Worktree + reproduce 2.92 fail]
    end

    subgraph W2[Wave 2 - Bisect parallel]
        T02[T-02: 2.91]
        T03[T-03: 2.85]
        T04[T-04: 2.75]
        T05[T-05: Narrow further]
        T06[T-06: Identify transitive]
    end

    subgraph W3[Wave 3 - Decide & implement]
        T07[T-07: Pick path a/b/c]
        T08[T-08: Implement + merge]
    end

    T01 --> T02
    T01 --> T03
    T01 --> T04
    T02 --> T05
    T03 --> T05
    T04 --> T05
    T05 --> T06
    T06 --> T07
    T07 --> T08
```

**Legend:**

- T-02/03/04 can fan out in parallel (each is ~5 min)
- T-05 is conditional on T-02/03/04 results
- T-08's effort depends on T-07's path selection

---

## Summary

| Wave      | Tasks      | Effort     | Notes                                                           |
| --------- | ---------- | ---------- | --------------------------------------------------------------- |
| 1         | T-01       | S (15 min) | Worktree + baseline-fail reproduction                           |
| 2         | T-02..T-06 | M (~1h)    | Bisection — most steps parallel                                 |
| 3         | T-07, T-08 | S to L     | Decision + implementation; effort depends on chosen path        |
| **Total** | 8          | ~3–4h      | Time-boxed; exit early to (b) or (c) if (a) becomes prohibitive |
