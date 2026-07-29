# Plan 028 — Docling 2.92 Parser-Delta Investigation

**Spec:** [028-docling-2-92-parser-delta](spec.md)
**Status:** Draft (scaffold)

---

## Approach: bisection + characterization + decision

Three sequential phases. Each phase has a clear "exit early" condition so the budget doesn't blow up if the answer arrives sooner than expected.

### Phase 0 — Setup + reproduction fixture

Goal: stand up the bisection environment and capture the known regression point.

1. Create worktree: `git worktree add .worktrees/028-docling-bisect -b feat/028-docling-bisect`
2. Switch into worktree; verify HEAD state matches main (Docling 2.69.1, all tests green).
3. Lock-bump to 2.92.0 (`uv lock --upgrade-package docling`); re-run extraction (`uv run python -m src.extract_dictionary`); run both gates (`pnpm test:core`, `pytest`). Capture wordlist + run logs in worktree-local `arkhe/audit/`.
4. **Exit gate:** confirms the regression reproduces at 2.92.0 with HEAD code (it already did in this session — re-confirming on the worktree branch).

**Estimated cost:** ~10 min (env setup + one extraction run).

### Phase 1 — Bisect Docling release range

Goal: narrow the introduction point to a single minor version.

Strategy: binary search across the Docling release range 2.69.1 → 2.92.0. Likely candidates worth testing in priority order: 2.91.0, 2.85.0, 2.80.0, 2.75.0, 2.71.0. If 2.71.0 fails, narrow further; if 2.91.0 passes, narrow downward.

For each tested version `v`:

1. Edit `pyproject.toml` to `"docling>={v},<{v+1}"` (or pin exact `=={v}`).
2. `uv lock --upgrade-package docling` and capture the lock-diff (which transitives moved).
3. `uv run python -m src.extract_dictionary` — let it run (~45s).
4. `pnpm test:core` — note pass/fail.
5. Append a row to a running results table: `version`, `pytest`, `test:core`, `entry-count`, `accented_in_english flag count`, `notable transitive deltas`.
6. Use git to revert lock changes between steps so the bisection state is clean: `git checkout -- pyproject.toml uv.lock` and re-edit fresh per step.

**Exit gate:** the regression-introduction Docling minor version is identified.

**Estimated cost:** ~5 min per version × ~4 versions = ~20 min.

### Phase 2 — Identify transitive culprit

Goal: from the narrowed Docling version, identify the specific transitive package whose bump caused the behavior change.

1. Diff `uv.lock` between the last-passing Docling version and the first-failing Docling version. Note all transitive deltas.
2. For each candidate transitive (most likely: `docling-parse`, `docling-core`, `docling-ibm-models`):
   a. Try to pin the transitive back to its older version while keeping the failing Docling version (e.g., `[tool.uv.sources]` overrides or explicit `==` pins).
   b. If the pin is feasible and the test gates pass with that combination, the pinned transitive is identified as the culprit.
   c. If Docling hard-requires the newer transitive (resolution fails), record that and move to the next candidate.
3. Once the culprit is identified, read its release notes for the pinned-fail-version to pinned-pass-version range to characterize the behavioral change in human-readable terms.

**Exit gate:** the specific package + version delta + behavioral change description is captured.

**Estimated cost:** ~30–60 min depending on how many candidates need testing.

### Phase 3 — Decision

Goal: decide path (a), (b), or (c) per the spec's success bar, with rationale.

| Path                           | When to choose                                                                                                                                                       | Cost                                                                 |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| (a) Downstream code adjustment | If the parser change is a deliberate, documented behavior change that can be normalized in `extract_dictionary.py` (e.g., new tokenization rule we can post-process) | M–L (1–4h) — prototype in worktree, re-verify both gates, then merge |
| (b) Accept + update gates      | If the new behavior is genuinely correct and the existing `wordlist.test.ts` gates were over-fit to 2.69.x output                                                    | M (1–2h) — update the failing 4 assertions, document why             |
| (c) Stay on 2.69.x             | If the transitive cannot be pinned and the new behavior cannot be cheaply normalized; defer until there's a forcing function (security patch, etc.)                  | XS (0h) — already at HEAD                                            |

Document the decision in `result.md` with:

- Bisection table from Phase 1
- Transitive identification + behavioral description from Phase 2
- Selected path + rationale
- If (a): the diff against `extract_dictionary.py` plus before/after metrics
- If (b): the diff against `wordlist.test.ts` plus rationale per assertion

**Exit:** PR from worktree → main (if path (a) or (b)) or close the spec as "investigated, deferred" (if path (c)).

## Architecture Notes

### Why bisection over reading the changelog first

Reading the Docling 2.69 → 2.92 changelog directly is tempting and cheaper, but the relevant change may be in a transitive (`docling-parse` or `docling-core`) whose release notes are separate. Bisection produces ground truth in one pass; the changelog is then read with a specific question in hand ("what changed in `docling-parse` 4.x → 5.x text segmentation?") rather than scanning multiple changelogs blindly.

If during the bisection one of the steps reveals the answer immediately (e.g., a release note pops up in the lock diff), exit early.

### Why separate worktree

Bisection involves repeatedly editing `pyproject.toml` + `uv.lock` and running `uv sync`. On `main`, this would conflict with concurrent work and risk leaving the working tree in a broken state if interrupted. A worktree gives an isolated branch that can be discarded if the investigation goes nowhere.

### Why `pnpm test:core` is the canonical gate (lesson from spec 027)

pytest alone is insufficient because it tests pipeline shape (entry count band, required-words presence) but not ALUPEC orthography rules. `wordlist.test.ts > Data Quality Gates` is the assertion suite that catches OCR artifacts, calques, and forbidden diacritics. **Both gates must pass per bisection step**; pytest-only is the trap that hid this regression in spec 027 Wave 1.

## Out of Scope (deferred to future specs if needed)

- Migrating the entire Docling integration to `docling-slim` (the new sibling). Out of scope unless Phase 2 surfaces it as the only viable path.
- Replacing Docling with a different PDF library (e.g., `pdfplumber`, `PyMuPDF`). Spec 028 stays within Docling.
- Adding pre-commit hooks to run `pnpm test:core` on extraction-pipeline edits. Worth doing eventually but separate concern.

## Risk Register

| Risk                                                                            | Likelihood | Mitigation                                                                                       |
| ------------------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------ |
| Docling versions don't resolve cleanly when partial-pinning transitives         | M          | Phase 2 step explicitly tries this and exits early to path (b) or (c) if not feasible            |
| Bisection finds no clean introduction point (multiple changes contribute)       | L          | Document as "multi-source regression" and recommend (b) or (c)                                   |
| The behavior change is intentional and ALUPEC-correct (not a regression at all) | L          | Characterize in Phase 2; if true, path (b) is the right call and `wordlist.test.ts` was over-fit |
| Worktree lock-state pollutes main accidentally                                  | L          | Worktree isolation + explicit `git checkout --` between bisection steps                          |
| Time budget exceeded with no answer                                             | M          | 4h hard limit; if hit, document partial findings and close as "investigated, deferred"           |

## Acceptance Criteria

- [ ] `result.md` written with bisection table, transitive identification, and decision rationale
- [ ] If decision is (a) or (b): the change is implemented and verified (`pnpm test:core` 386/386, `pytest` 93/93)
- [ ] If decision is (c): no code changes; the deferral is recorded in `arkhe/roadmap/next-actions.md` with a re-evaluation trigger
- [ ] Worktree is cleaned up (`git worktree remove`) regardless of outcome
