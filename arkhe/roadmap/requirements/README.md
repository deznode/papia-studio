# Requirements

User stories for Papia Studio features, organized by theme. Each file contains acceptance criteria and dependency maps.

## Story Index

| File                                                                 | Stories                                           | Theme                                   | Status                                                                                                                                                                                   | Spec                                                   |
| -------------------------------------------------------------------- | ------------------------------------------------- | --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| [asr-integration-stories.md](./asr-integration-stories.md)           | P1-001 to P1-004                                  | ASR Integration                         | Done                                                                                                                                                                                     | [018](../../specs/018-p1-asr-integration/)             |
| [skrebe-test-coverage-stories.md](./skrebe-test-coverage-stories.md) | P2-001 to P2-007                                  | Test Coverage                           | P2-006/P2-007 done, rest not started                                                                                                                                                     | [019](../../specs/019-p2-test-coverage/)               |
| [asr-cloud-stories.md](./asr-cloud-stories.md)                       | P3-001 to P3-003                                  | ASR Cloud                               | Not started                                                                                                                                                                              | —                                                      |
| [housekeeping-stories.md](./housekeeping-stories.md)                 | P4-001 to P4-005                                  | Housekeeping                            | Done                                                                                                                                                                                     | [017](../../specs/017-p4-housekeeping/)                |
| [llm-regression-backlog.md](./llm-regression-backlog.md)             | —                                                 | LLM Regression                          | Backlog                                                                                                                                                                                  | —                                                      |
| [mobile-responsive-stories.md](./mobile-responsive-stories.md)       | S1–S8                                             | Mobile Responsive                       | Done — spec 020 Complete; verified live 2026-08-04 (bottom sheets, labelled tab bar, no overflow at 375px). File's "desktop-only" context is stale.                                      | [020](../../specs/020-mobile-responsive/)              |
| [skrebe-ux-findings-stories.md](./skrebe-ux-findings-stories.md)     | UX-001 to UX-019                                  | Skrebe Pre-Release UX                   | Not started — 5 launch-gate stories (UX-001..005). UX-006 reclassified out of the gate: the copula rule flags correct Kriolu. See [2026-08-04-priorities.md](./2026-08-04-priorities.md) | —                                                      |
| [research-derived-stories.md](./research-derived-stories.md)         | TM-001–004, LINT-001–002, TOK-001–004, KG-001–003 | TM, Linting, Tokenizer, Knowledge Graph | TM-001..004 done (v0.8.0); TOK-001..003 done (foundation shipped May 2026); LINT-001 done; LINT-002 + TOK-004 + KG-001..003 not started                                                  | —                                                      |
| [tm-eval-stories.md](./tm-eval-stories.md)                           | TM-1..3                                           | TM + Eval (legacy split)                | Done — superseded by research-derived TM stories                                                                                                                                         | [theme1 plan](../theme1-tm-eval-harness.md) (archived) |

## Naming Convention

Story files use `{product-theme}-stories.md`:

- `asr-*-stories.md` — Papia ASR stories
- `skrebe-*-stories.md` — Skrebe translation editor stories
- `{theme}-stories.md` — cross-cutting stories (e.g., `housekeeping-stories.md`)

Non-story artifacts use descriptive suffixes (e.g., `-backlog.md`).

Prioritization snapshots use `{YYYY-MM-DD}-priorities.md`:

- [2026-08-04-priorities.md](./2026-08-04-priorities.md) — MoSCoW + value/effort for UX-001..018
