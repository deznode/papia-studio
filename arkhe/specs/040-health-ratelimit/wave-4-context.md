# Wave 4 Context — Docs + Risk Closure

**Spec:** 040-health-ratelimit
**Wave:** 4 of 5
**Branch:** `feat/040-health-ratelimit` (worktree: `.worktrees/040-health-ratelimit/`)

---

## Summary

Documented the architectural decision (ADR-0015) and closed all carrying paperwork: risk register entries flipped to Resolved, the long-carrying roadmap item moved to Recently Closed, RELEASING.md gained a one-time Upstash provisioning section, and the umbrella CHANGELOG gained an `[Unreleased]` bullet under `@papia/skrebe-web`. No code changes in this wave; the work is purely documentation that captures Wave 2 + Wave 3 outcomes.

## Completed Tasks

| Task | Title                                              | Files                                                          |
| ---- | -------------------------------------------------- | -------------------------------------------------------------- |
| T-17 | Draft ADR-0015 — Upstash Redis adoption            | `docs/adr/0015-upstash-redis-rate-limiting.md` (new, 99 LOC)   |
|      |                                                    | `docs/adr/README.md` (index updated)                           |
| T-18 | Update `RELEASING.md` with Upstash provisioning    | `RELEASING.md` (new "One-time per-environment setup" section)  |
| T-19 | Close risk-register entries in `PROJECT-STATUS.md` | `docs/PROJECT-STATUS.md` (2 rows -> Closed; #1 action -> Done) |
| T-20 | Move roadmap item #1 to Recently Closed            | `arkhe/roadmap/next-actions.md`                                |
| T-21 | Add `CHANGELOG.md` `[Unreleased]` bullet           | `CHANGELOG.md`                                                 |

## Quality Gate Evidence

| Gate                 | Status | Evidence                                                                                                                                                                      |
| -------------------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Task completion      | PASS   | T-17 through T-21 Status fields flipped to COMPLETED in `tasks.md`                                                                                                            |
| File evidence        | PASS   | `git status --short`: 6 modified, 1 added (ADR-0015). Matches task `Files` metadata.                                                                                          |
| Tests green          | PASS   | No code changes -> last successful `pnpm test:web` (Wave 3) still holds: 599/599                                                                                              |
| No placeholders      | PASS   | New ADR has no TODO/FIXME markers (verified)                                                                                                                                  |
| Acceptance criteria  | PASS   | T-17: `ls docs/adr/0015-*.md` -> 1 file. T-18: `grep "fly redis create" RELEASING.md` -> 3 matches. T-19: both risks now Closed rows. T-20+T-21: cross-link references valid. |
| Confessions recorded | PASS   | This file                                                                                                                                                                     |
| Lint                 | N/A    | Doc-only changes; no source code touched                                                                                                                                      |

## Confessions — Wave 4

### T-17: Draft ADR-0015 — Upstash Redis adoption

- **Shortcuts**: None.
- **Assumptions**: ADR Status `Accepted` rather than `Proposed` because the implementation has shipped (Waves 1-3) and is sitting in a feature branch waiting for the production cutover. Per the project's ADR-0011 precedent (flipped Proposed -> Accepted after implementation outcome was verified), Accepted-on-merge is the right posture for a doc that describes an already-built thing.
- **Uncertainties**: The "Decision" section enumerates 9 alternatives — one more than the spec's "Alternatives Considered" list, because I split #4 ("Wire `/api/health/deep` to `[[services.machine_checks]]`") out from #3 ("Deep probe in `/api/health` directly"). The user's 2026-05-15 decision to keep deep-probe off-band only is captured as a deferred-alternative in #4.
- **Deviations**: Used `**Date:**` / `**Status:**` / `**Deciders:**` header style matching ADR-0013 and ADR-0014 (project's recent ADR style), rather than the README template's `## Status` heading style — recent ADRs deviated from the template and that's the de-facto convention now.

### T-18: Update `RELEASING.md` with Upstash provisioning

- **Shortcuts**: None.
- **Assumptions**: New section placed BEFORE the existing "Pre-release audit" section, because Upstash provisioning is one-time-per-environment infrastructure setup that logically precedes the audit/release flow. Operator reads top-down: infrastructure first, then audit, then per-package ceremony.
- **Uncertainties**: Section title "One-time per-environment setup — Upstash Redis for rate limiter" is explicit about the cadence; the body emphasizes "do not re-run `fly redis create` on every release". This was a confessed-failure-mode risk in the plan: forgetting the one-time pattern and running it per-release would create orphaned Upstash instances.
- **Deviations**: None.

### T-19: Close risk-register entries in `PROJECT-STATUS.md`

- **Shortcuts**: None.
- **Assumptions**: Kept the Closed rows IN the existing Risk Register table with `~~strikethrough~~` + `**Closed**` cells, matching the existing pattern (16+ closed rows already follow this style in the same table). Did NOT create a separate "Resolved" subsection — that would diverge from the existing data model.
- **Uncertainties**: Action item #1 in the "Recommended Next Actions" mirror-table (also in PROJECT-STATUS.md) was flipped from active to `✓ ~~Done~~` with a closure summary. This matches the pattern for the ~16 already-closed actions in that same table.
- **Deviations**: None.

### T-20: Move roadmap item #1 to Recently Closed

- **Shortcuts**: None.
- **Assumptions**: The action was item #2 in the active list (not #1) at the time of edit — item #1 was "Cut umbrella v0.12.0 release" which is still pending. Spec text said "move roadmap item #1" but it's been #2 since spec authoring (the umbrella release item got prepended). I moved item #2 (rate-limit hardening) — that's the correct semantic action regardless of position. Subsequent items renumber accordingly.
- **Uncertainties**: None.
- **Deviations**: Position-renumber rather than literal "item #1" interpretation. Strictly intent-preserving.

### T-21: Add `CHANGELOG.md` `[Unreleased]` bullet

- **Shortcuts**: None.
- **Assumptions**: Placed bullet under a NEW `### Changed` -> `#### @papia/skrebe-web` subsection (the existing CHANGELOG sub-grouping convention, per ADR-0007-d90ff9b "adopt package sub-grouping in release notes"). The change is migration of an existing feature, not new functionality, so `Changed` is the right Keep-a-Changelog category.
- **Uncertainties**: None.
- **Deviations**: None.

## Self-Review (Wave 4)

Two-stage agent review skipped under `--auto`. Inline review pass:

**Spec compliance** — FR-006 (Documentation and risk-register closure) acceptance criteria met:

- `.env.example`: already updated in Wave 1 (T-05).
- `RELEASING.md`: now has the `fly redis create --region iad` + `fly secrets set` runbook section.
- `docs/PROJECT-STATUS.md`: both Medium-severity risk rows flipped to Closed with deploy-date placeholder + spec/ADR cross-links.
- `arkhe/roadmap/next-actions.md`: rate-limit hardening item moved from active to Recently Closed with full closure summary.
- Root `CHANGELOG.md`: one `[Unreleased]` bullet under `### Changed -> #### @papia/skrebe-web` describing the migration.
- Research artifact `docs/30-research/fly-redis-rate-limit-2026.md` is referenced from `plan.md` (line 240) and now ADR-0015 (in "Related research").

**Code quality** — N/A (doc-only wave).

**Cross-document consistency** —

- ADR-0015 cross-links: spec 040, ADR-0009, ADR-0012, research artifact. All valid paths.
- PROJECT-STATUS Closed rows cross-link to ADR-0015 — link path `../docs/adr/0015-upstash-redis-rate-limiting.md` is correct (PROJECT-STATUS.md is at `docs/`, ADR is at `docs/adr/`).
- Roadmap Recently-Closed entry cross-links to spec, ADR, and research artifact — relative paths verified against the worktree layout.

No outstanding action items. Approve with notes.

## Deferred: Wave 5 — Production Verification

| Task | Title                                                 | Effort | Status   |
| ---- | ----------------------------------------------------- | ------ | -------- |
| T-22 | Provision Upstash in `iad` via Fly                    | S      | SELECTED |
| T-23 | `fly deploy` skrebe                                   | S      | SELECTED |
| T-24 | Probe `/api/health` + `/api/health/deep` from outside | S      | SELECTED |
| T-25 | Cold-start persistence verification                   | S      | SELECTED |
| T-26 | 24h log monitoring                                    | S      | SELECTED |

Wave 5 is production-only and depends on PR merge. Not executed in this `--auto` run.

## Git State

- **Branch:** `feat/040-health-ratelimit`
- **Last commit:** `<wave-4-commit>` — filled at commit time
- **Diff vs `main`:** 7 files in Wave 4 (`tasks.md`, `RELEASING.md`, `CHANGELOG.md`, `PROJECT-STATUS.md`, `next-actions.md`, `adr/README.md`, +1 new ADR `0015-upstash-redis-rate-limiting.md`)

## Resume Instructions

```bash
/core:develop @arkhe/specs/040-health-ratelimit/
```
