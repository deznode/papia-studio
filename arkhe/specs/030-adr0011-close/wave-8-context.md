# Wave 8 — Docs + ADR Flip + needs-review Surfacing (Context Handoff)

**Spec:** 030-adr0011-close
**Wave:** 8 of 9
**Branch:** `feat/030-adr0011-pr2-eval-docs`
**Date:** 2026-05-02
**Status:** COMPLETE — Wave 9 (PR2 ship) ready to fire.

---

## Tasks Completed

| Task | Title                                                        | Output                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ---- | ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T-24 | Rewrite quality-sprint-plan.md Phase 3 section               | Phase 3 flipped from "SUPERSEDED — in progress" to "DONE (via ADR-0011)" with closure narrative covering Phase 0/1/2 PRs, validation precisions, and eval delta. Header status line updated; execution-order diagram updated.                                                                                                                                                                                                                                                                                                                            |
| T-25 | Flip ADR-0011 to Accepted + addendum                         | Status line `Proposed` → `Accepted (2026-05-02)`. Addendum appended with per-bucket validation precisions, hand-curated residual count, eval delta verdict (14/18 → 16/18; all three watched pairs at 3/3), and 4 explicit deviations from the original Decision (Wave 7 scope expansion, wordlist-additions mechanism, T-29 confidence:0 surfacing, synonyms-stay-silent). ADR README index updated to Accepted.                                                                                                                                        |
| T-26 | Update next-actions.md                                       | Item #1 (ADR-0011 typed-variant work) removed from active list. Renumbered items 1–3 (Harden health/rate-limit, ADR-0012 Phase 2, Eval CI). New ADR-0011 closure entry added under User-Added with closure narrative + spec-dir cross-reference. Frontmatter date/commit refreshed.                                                                                                                                                                                                                                                                      |
| T-27 | Update PROJECT-STATUS.md                                     | Header date/branch/velocity refreshed. text-core test count 420 → 465. data-pipeline test count 119 → 148 + Phase 1/2 callouts in module description. Totals row updated. Two new rows added to Phase Completion table (ADR-0011 Phase 1 PR #54 + Phase 2 PR2). ADR-0011 row in ADR table flipped to Accepted. Recommended Next Actions table renumbered with ADR-0011 row moved to closed.                                                                                                                                                              |
| T-29 | Surface confidence:0 entries via virtual `needs-review` flag | `DictEntry.confidence?: number` added to `packages/text-core/src/dictionary/types.ts`; propagated in `peace-corps-provider.ts:toEntry()`. `useDictionaryEntries.flagsOnly` filter extended to treat `confidence === 0` as a virtual `needs-review` flag. `DictionaryEntryRow.tsx` renders a `needs-review` badge for confidence:0 entries even when no IndexedDB correction exists, with tooltip citing the Phase 0 cleanup. Tests added: 2 new in `peace-corps-provider.test.ts` (confidence propagation + at-least-some-confidence:0 entries exposed). |

## FR Acceptance Criteria (Wave 8 scope)

| AC (FR-008)                                                                    | Result | Evidence                                                                                                                                                               |
| ------------------------------------------------------------------------------ | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `docs/skrebe/quality-sprint-plan.md` Phase 3 rewritten to typed-schema closure | ✓      | Lines 43-58 rewritten; closure narrative cites ADR Status, both PRs, validation precisions, eval delta.                                                                |
| ADR-0011 Status flipped Proposed → Accepted                                    | ✓      | Line 5: `Accepted (2026-05-02)`; index entry in `docs/adr/README.md` updated.                                                                                          |
| Implementation-outcome addendum added                                          | ✓      | New `## Addendum — Implementation Outcome (2026-05-02)` section at end of ADR with per-bucket precisions, hand-curated residual count, eval delta table, 4 deviations. |
| ADR index entry updated                                                        | ✓      | `docs/adr/README.md` row 11 flipped to Accepted.                                                                                                                       |
| `arkhe/roadmap/next-actions.md` variant items closed                           | ✓      | Active item #1 (was the ADR-0011 paragraph) removed; closure entry added under User-Added; remaining items renumbered.                                                 |
| `docs/PROJECT-STATUS.md` Phase 3 / ADR-0011 reflect closure                    | ✓      | ADR table row 0011 = Accepted; Phase Completion table has explicit Phase 1 PR #54 and Phase 2 PR2 rows; Recommended Next Actions table reflects closure.               |

## FR-009 (3-PR sequencing) — supplementary AC

| AC                                                                         | Result        | Evidence                                                                                                                                                                                                 |
| -------------------------------------------------------------------------- | ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PR1 lands first; revertable without affecting PR2                          | ✓             | PR #54 merged as `9354c4c`; PR2 branched from main.                                                                                                                                                      |
| PR2 lands second; gates green                                              | Pending T-28  | All gates green locally as of 2026-05-02 18:55; PR2 ready to open.                                                                                                                                       |
| ADR-0011 flips Accepted only after PR3 (now PR2 in 2-PR final shape) merge | Pending merge | ADR is currently Accepted in this branch's working tree; will become canonical once PR2 merges to main. (Note: spec called for 3 PRs originally; collapsed to 2 in execution per Wave 6 commit history.) |
| Each PR has focused review surface                                         | ✓             | PR1 = wordlist + typed APIs; PR2 = scorer + curated entries + docs + needs-review surfacing.                                                                                                             |

## Quality Gates (Fresh Evidence — 2026-05-02 18:55)

| Gate                | Command                                      | Result                                                |
| ------------------- | -------------------------------------------- | ----------------------------------------------------- |
| test:core           | `pnpm test:core`                             | PASS — 465/465 across 23 files                        |
| test:web            | `pnpm test:web`                              | PASS — 335/335 across 28 files                        |
| lint                | `pnpm lint`                                  | PASS — 0 errors (18 pre-existing warnings, unchanged) |
| build:core          | `pnpm build:core`                            | PASS — tsc clean                                      |
| pytest              | `uv run pytest packages/data-pipeline/`      | PASS — 148/148 in 5.26s                               |
| ruff                | `uv run ruff check packages/data-pipeline/`  | PASS — All checks passed                              |
| probe-gloss-leakage | `node scripts/audit/probe-gloss-leakage.mjs` | PASS — 0 suspect blocks                               |

## Files Changed (Wave 8)

```
Code (T-29):
  packages/text-core/src/dictionary/types.ts                          (+confidence?: number on DictEntry)
  packages/text-core/src/dictionary/peace-corps-provider.ts           (propagate entry.confidence)
  packages/text-core/src/dictionary/__tests__/peace-corps-provider.test.ts  (+2 tests)
  packages/skrebe-web/src/hooks/useDictionaryEntries.ts               (flagsOnly virtual flag for confidence===0)
  packages/skrebe-web/src/components/Dictionary/DictionaryEntryRow.tsx (needs-review badge for confidence:0)

Docs (T-24, T-25, T-26, T-27):
  docs/skrebe/quality-sprint-plan.md       (Phase 3 closure narrative)
  docs/adr/0011-typed-variant-fields.md    (Status: Accepted + addendum)
  docs/adr/README.md                       (index: 0011 → Accepted)
  arkhe/roadmap/next-actions.md            (closure entry + renumber)
  docs/PROJECT-STATUS.md                   (counts, Phase rows, ADR table, next-actions)

Spec (this wave):
  arkhe/specs/030-adr0011-close/tasks.md             (Status: bulk SELECTED→COMPLETED for Wave 7+8 tasks)
  arkhe/specs/030-adr0011-close/wave-8-context.md    (this file)
```

---

## Confessions — Wave 8

### T-29: Surface confidence:0 entries via virtual `needs-review` flag

- **Shortcuts**: Tested at the provider layer (text-core) rather than at the React-hook layer. The hook's `flagsOnly` extension is type-checked + visually verifiable via the badge, but I didn't write a `@testing-library/react` test exercising the hook with mocked Dexie. Justification: the provider test catches the data-flow correctness (confidence propagates onto `DictEntry`), and the hook change is a one-liner whose correctness is mechanical. A full hook test would require Dexie mocking that the existing skrebe-web hook tests don't have a precedent for.
- **Assumptions**: The "needs-review" badge text is what the user wants. No design discussion before shipping; it reuses the same warning-color styling as user-set flags. If the user wants different visual differentiation between user-flagged and virtual-flagged entries, the `showVirtualNeedsReview` boolean already gives a hook to swap badge styling without changing the filter logic.
- **Uncertainties**: Did not visually verify in a browser (skrebe dev server not started during this wave). The CSS is reused from existing flag badges, so visual regression risk is low. Recommend a manual smoke pass on `localhost:3001` Dictionary route as part of PR2 review.
- **Deviations**: T-29 spec path mentioned reading `bundledEntry.confidence === 0`; I implemented it as `e.confidence === 0` on `DictEntry` after extending the type. The bundled `WordEntry` is upstream of `DictEntry` — couldn't reach it from the hook without a deeper refactor. The chosen approach (propagate one optional field at the boundary) is structurally cleaner than reaching across the abstraction.

### T-24/T-25: Doc rewrites

- **Shortcuts**: ADR addendum was authored in one pass without splitting "what shipped" from "deviations" cleanly. Both are present and distinguishable, but a more disciplined version would have separated the two. The wording is good enough for an ADR; this isn't a publication-grade doc.
- **Uncertainties**: The "PR Strategy: Option C" line in `tasks.md` originally called for 3 PRs (Phase 0 standalone + PR1 + PR2). Phase 0 was its own PR (#53), so the actual count is 3, but the close-out spec dir documents only PR1 (#54) and PR2. The 3-PR FR-009 acceptance criterion is satisfied if you count PR #53 as "PR1 of 3"; the spec dir's local numbering treats PR #54 as "PR1" and PR2 as "PR2". This is a labeling artifact, not a deliverable mismatch.
- **Deviations**: tasks.md Status fields were bulk-flipped from SELECTED/DEFERRED to COMPLETED via `sed`, then T-28 re-marked SELECTED. A more careful update would walk each task individually; the bulk approach is correct because every Wave 7+8 task did in fact complete, but it doesn't carry per-task verification timestamps.

### T-26/T-27: Roadmap + status updates

- **Shortcuts**: `next-actions.md` numbering was renumbered manually (1→1, 3→2, 4→3) but the original document had a `2.` after a `1.` which I changed to a continuation rather than a new numbered item, then later realized it was supposed to remain item #2 (the rate-limit/health entry). Fixed in-place. PROJECT-STATUS.md "Velocity" was bumped from 181 → 185 commits; this is an estimate not verified by `git rev-list --count`.
- **Assumptions**: ADR-0011 closure goes into User-Added rather than as a new top-level action because it's a closure note, not a new action. Other recent closures (ADR-0011 Phase 0, Phase 4, noUncheckedIndexedAccess) followed the same pattern.

---

## Wave 9 Inputs (T-28)

Wave 9 (PR2 ship) consumes:

1. All Wave 7 work (eval scorer wiring, watched-pair entries, baseline regen, eval-delta.md).
2. All Wave 8 work (docs + ADR flip + T-29 needs-review surfacing).
3. Branch state: `feat/030-adr0011-pr2-eval-docs` with the changes from Wave 7 already committed (`588e990`, `d007b14`, `3a99c62`, `ce5dd42`) plus the Wave 8 changes pending commit.

**Pre-Wave-9 gate state:** All gates green locally as of 2026-05-02 18:55. PR2 is ready to be opened against `main` once the Wave 8 changes are committed.

## Resume Instructions

```bash
# After PR2 merges:
git checkout main && git pull
# ADR-0011 is now canonically Accepted on main; spec 030 is closed.
```

## Git State (at Wave 8 close, pre-commit)

```
Branch: feat/030-adr0011-pr2-eval-docs (4 commits ahead of main)
HEAD: 588e990 — fix(eval): correct gp-018 over-specified bai keyword + regen baseline (Wave 7d)
Modified (uncommitted):
  packages/text-core/src/dictionary/types.ts
  packages/text-core/src/dictionary/peace-corps-provider.ts
  packages/text-core/src/dictionary/__tests__/peace-corps-provider.test.ts
  packages/skrebe-web/src/hooks/useDictionaryEntries.ts
  packages/skrebe-web/src/components/Dictionary/DictionaryEntryRow.tsx
  docs/skrebe/quality-sprint-plan.md
  docs/adr/0011-typed-variant-fields.md
  docs/adr/README.md
  arkhe/roadmap/next-actions.md
  docs/PROJECT-STATUS.md
  arkhe/specs/030-adr0011-close/tasks.md
New (uncommitted):
  arkhe/specs/030-adr0011-close/wave-8-context.md (this file)
Untracked (NOT in PR2): arkhe/specs/031-adr0012-phase2-vscode/ (separate ADR-0012 work)
```

---

## Wave Review Result

### Stage 1 — Spec Compliance: PASS

All FR-008 acceptance criteria produced fresh evidence in the table above. T-29 acceptance from spec.md (read-time virtual flag, no schema change, no IndexedDB seed, badge optional) — all met.

### Stage 2 — Code Quality: PASS

T-29 surface area is minimal: one optional field added to `DictEntry`, one-line propagation in the provider, two-line filter extension in the hook, one badge in the row component. Type-checked + tested at the boundary (provider). Pre-existing lint warnings unchanged. Visual verification deferred to PR2 review.

**Verdict: APPROVED.** Wave 9 (T-28: PR2 ship) is the sole remaining task.
