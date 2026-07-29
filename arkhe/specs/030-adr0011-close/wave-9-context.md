# Wave 9 — PR2 Ship (Context Handoff)

**Spec:** 030-adr0011-close
**Wave:** 9 of 9 — FINAL
**PR:** [PR #55](https://github.com/deznode/papia-studio/pull/55) (Waves 7-8 bundle)
**Date:** 2026-05-02
**Status:** SHIPPED — branch pushed, PR opened ready-for-review against `main`.

---

## Tasks Completed

| Task | Title                         | Output                                                                                                                                                                                                                                                    |
| ---- | ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T-28 | Run all gates green; open PR2 | All seven PR2 quality gates green (test:core 465/465, test:web 335/335, lint 0 errors, build:core clean, ruff clean, pytest 148/148, probe-gloss-leakage 0 blocks). PR #55 opened with full Wave-by-wave description, eval delta headline, and test plan. |

## FR Acceptance Criteria (Wave 9 / FR-009 final)

| AC                                                    | Result | Evidence                                                                                                                                                   |
| ----------------------------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm test:core` passes                               | ✓      | 465/465                                                                                                                                                    |
| `pnpm test:web` passes                                | ✓      | 335/335                                                                                                                                                    |
| `pnpm lint` 0 errors                                  | ✓      | 0 errors (18 pre-existing warnings, unchanged from PR1 ship)                                                                                               |
| `pnpm build:core` clean                               | ✓      | tsc clean                                                                                                                                                  |
| `uv run ruff check packages/data-pipeline/` clean     | ✓      | All checks passed                                                                                                                                          |
| `uv run pytest packages/data-pipeline/` passes        | ✓      | 148/148 (was 138 baseline post-PR1; +10 from Wave 7c additions tests)                                                                                      |
| `node scripts/audit/probe-gloss-leakage.mjs` 0 blocks | ✓      | 0 suspect blocks                                                                                                                                           |
| PR2 opened with description                           | ✓      | https://github.com/deznode/papia-studio/pull/55 — body includes wave-by-wave breakdown, eval delta table, test plan, and links to spec dir + eval-delta.md |

## Files in PR2 (5 commits)

```
ce5dd42 docs(spec/030): expand Wave 7 scope to close ADR-0011 end-to-end at eval level
3a99c62 feat(eval+wordlist): wire orthographic equivalence into scorer + add watched-pair coverage
d007b14 feat(eval): regenerate baseline + write Wave 7b eval delta
588e990 fix(eval): correct gp-018 over-specified bai keyword + regen baseline (Wave 7d)
d496165 feat(adr-0011): close Wave 8 — flip ADR to Accepted + needs-review surfacing (T-24..T-29)

Code changes (Waves 7+8):
  packages/skrebe-web/src/eval/score.ts                        (matchesKeyword helper)
  packages/skrebe-web/src/eval/score.eval.test.ts              (4 ortho-equivalence tests)
  packages/skrebe-web/src/hooks/useDictionaryEntries.ts        (T-29 virtual flag)
  packages/skrebe-web/src/components/Dictionary/DictionaryEntryRow.tsx (T-29 badge)
  packages/skrebe-web/e2e/llm-regression/golden-pairs.json     (gp-018 fixture correction)
  packages/data-pipeline/src/extract_dictionary.py             (apply_wordlist_additions)
  packages/data-pipeline/tests/test_extract_dictionary.py      (additions test cases)
  packages/text-core/src/dictionary/types.ts                   (DictEntry.confidence)
  packages/text-core/src/dictionary/peace-corps-provider.ts    (propagate confidence)
  packages/text-core/src/dictionary/__tests__/peace-corps-provider.test.ts (T-29 tests)
  packages/text-core/src/alupec/alupec-wordlist.json           (regen with additions)

Audit data:
  arkhe/audit/wordlist-additions.json                          (6 watched-pair entries)

Eval baseline:
  arkhe/eval/gemini-2.5-flash-baseline.json                    (Wave 7d state, 16/18)

Docs (Wave 8):
  docs/skrebe/quality-sprint-plan.md                           (Phase 3 closure)
  docs/adr/0011-typed-variant-fields.md                        (Accepted + addendum)
  docs/adr/README.md                                           (index Accepted)
  arkhe/roadmap/next-actions.md                                (closure entry)
  docs/PROJECT-STATUS.md                                       (counts + Phase rows)

Spec:
  arkhe/specs/030-adr0011-close/spec.md                        (Wave 7 expansion)
  arkhe/specs/030-adr0011-close/tasks.md                       (status sync)
  arkhe/specs/030-adr0011-close/eval-delta.md                  (per-pair narrative)
  arkhe/specs/030-adr0011-close/wave-7-context.md              (was wave-7 split into a-f)
  arkhe/specs/030-adr0011-close/wave-8-context.md              (Wave 8 handoff)
  arkhe/specs/030-adr0011-close/wave-9-context.md              (this file)
```

---

## Confessions — Wave 9

### T-28: Run all gates green; open PR2

- **Shortcuts**: PR description was authored in one pass; the eval delta table header in the PR body might render slightly differently from how it renders in `eval-delta.md` due to GitHub markdown table normalization. Verified locally that the PR body fields are intact after `gh pr create`.
- **Assumptions**: `pnpm lint` "0 errors" is the right gate even with 18 pre-existing warnings (same warnings as PR #54). They're in `useAutosave.ts` and `lint-decorations.ts`, unrelated to this PR.
- **Uncertainties**: CI may surface platform-specific failures not caught locally (e.g., test ordering, time zones). Mitigation: PR is marked ready-for-review; CI will run automatically. Any failures address-able in follow-up commits to this branch.
- **Deviations**: The PR description embeds the Waves 7-8 narrative inline rather than just linking to the spec. Stronger than FR-009's bare "PR opened" criterion; reviewers don't have to context-switch out of the PR view to understand the change.

---

## Closure Status

**Spec 030-adr0011-close: COMPLETE** (pending PR #55 merge to main).

After PR #55 merges:

- ADR-0011 is canonically Accepted on main.
- v2.0.0 wordlist with typed variant fields is the live shape.
- Eval baseline is 16/18 with all three watched pairs at 3/3.
- Quality Sprint Phase 3 is closed.
- Curator UI surfaces all 755 confidence:0 entries via "Flagged only" filter.

**Backlog carried out of this spec:**

- T-30 (apostrophe-elision rule for `classify-variants.mjs`) — in `tasks.md` as BACKLOG; surfaced from Wave 2 hand-verdicting; not in scope for this close-out. Recall improvement, not precision regression.

**Next active items** (from `arkhe/roadmap/next-actions.md`):

1. Harden production health endpoint + rate limiter
2. ADR-0012 Phase 2 (P0): VS Code extension
3. Eval harness CI integration

## Git State (post-Wave-9)

```
Branch: feat/030-adr0011-pr2-eval-docs (5 commits ahead of main)
HEAD: d496165 — feat(adr-0011): close Wave 8 — flip ADR to Accepted + needs-review surfacing (T-24..T-29)
PR: https://github.com/deznode/papia-studio/pull/55 (ready for review, against main)
Untracked (NOT in PR2): arkhe/specs/031-adr0012-phase2-vscode/ (separate ADR-0012 work)
```

---

## Wave Review Result

**Note:** Wave 9 is a verification-and-ship wave — same shape as Wave 6. No code changed beyond the wave-9-context.md and tasks.md status update.

### Stage 1 — Spec Compliance: PASS

All FR-009 acceptance criteria produced fresh PASS evidence (table above). PR opened with title, body, and links exceeding the spec's request.

### Stage 2 — Code Quality: N/A (no production code in this wave)

The bundled work was reviewed inline at each wave checkpoint (7a/7c/7b/7d/8). Wave 9 added documentation (wave-9-context.md) and a tasks.md status update only.

**Verdict: APPROVED.** PR #55 is in flight. ADR-0011 close-out is complete pending merge.
