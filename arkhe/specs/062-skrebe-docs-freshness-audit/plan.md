# Skrebe Docs Freshness Audit Implementation Plan

**Spec:** 062-skrebe-docs-freshness-audit
**Created:** 2026-07-25
**Architecture:** Direct in-place edit, one file per finding group

---

## Overview

This is a documentation-correction task, not a code feature — there is no component/data/API architecture to choose between. The FR-to-file mapping in `spec.md` already fully determines the work: each finding is a targeted text edit to an existing MDX article or the `docs-audit.md` matrix, scoped by exact file:line references gathered during Phase 0's four-track audit. No new files, no rendering-pipeline changes, no code changes.

Skipped Step 2a-res (domain research): no external domain knowledge is needed — every correction is sourced from this repo's own code/specs, already cited in spec.md.

---

## Technical Architecture

### Component Structure

```
packages/skrebe-web/content/docs/
├── reference/byok-providers-and-models.mdx   ← FR-001 (model table + default callout + tier guidance)
├── tutorial/setup-byok.mdx                    ← FR-001 (mirrored tier guidance)
├── tutorial/polish-a-draft-in-5-minutes.mdx   ← FR-002 ("every paragraph" claim)
├── how-to/run-quick-polish.mdx                ← FR-002 ("every paragraph" + Open beside/Review Log mention)
├── how-to/navigate-the-proofread-queue.mdx    ← FR-002 (Open beside/Review Log mention)
└── explanation/why-monolingual-is-first-class.mdx ← FR-002 (mode-agnostic AI Draft) + FR-003 (prefer policy)

docs/skrebe/10-product/docs-audit.md           ← FR-003 (Policy editor row) + FR-004 (out-of-scope line)
```

### Data Flow

N/A — static content edits, no runtime data flow.

### Key Files

| File                                                                              | Purpose                                             |
| --------------------------------------------------------------------------------- | --------------------------------------------------- |
| `packages/skrebe-web/content/docs/reference/byok-providers-and-models.mdx`        | Model catalog reference table — FR-001              |
| `packages/skrebe-web/content/docs/tutorial/setup-byok.mdx`                        | BYOK setup tutorial, mirrors tier guidance — FR-001 |
| `packages/skrebe-web/content/docs/tutorial/polish-a-draft-in-5-minutes.mdx`       | Monolingual proofread tutorial — FR-002             |
| `packages/skrebe-web/content/docs/how-to/run-quick-polish.mdx`                    | Quick Polish how-to — FR-002                        |
| `packages/skrebe-web/content/docs/how-to/navigate-the-proofread-queue.mdx`        | Proofread queue how-to — FR-002                     |
| `packages/skrebe-web/content/docs/explanation/why-monolingual-is-first-class.mdx` | Monolingual explanation — FR-002 + FR-003           |
| `docs/skrebe/10-product/docs-audit.md`                                            | Spec-060 Diátaxis audit matrix — FR-003 + FR-004    |

---

## Implementation Phases

Single wave — all edits are independent (no file depends on another's edit) and each is small (1-4 line changes). Grouped by FR for review clarity:

### Wave 1: All corrections (parallel-safe, single wave)

- T-01: FR-001 — correct model table, default callout, tier guidance in `byok-providers-and-models.mdx`
- T-02: FR-001 — correct mirrored tier guidance in `setup-byok.mdx`
- T-03: FR-002 — correct "every paragraph" claim + add reviewed-skip note in `run-quick-polish.mdx` and `polish-a-draft-in-5-minutes.mdx`
- T-04: FR-002 — add Open-beside/Review-Log mention to `navigate-the-proofread-queue.mdx` (and/or `run-quick-polish.mdx`)
- T-05: FR-002 — revise mode-agnostic AI Draft argument in `why-monolingual-is-first-class.mdx`
- T-06: FR-003 — add `prefer` to policy enumeration in `why-monolingual-is-first-class.mdx` + `docs-audit.md` Policy-editor row
- T-07: FR-004 — add desktop-shell scope-clarity line to `docs-audit.md`

---

## Dependencies & Risks

### Dependencies

- None — no build step required to validate MDX prose; existing `pnpm lint:docs` frontmatter lint (spec 061 FR-006) already covers structural validity and doesn't need to be re-run for prose-only edits, but will be run as a sanity check.

### Risks

| Risk                                                                                             | Mitigation                                                                                                                       |
| ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| Line numbers cited in spec.md may have drifted since the audit ran                               | Re-grep each target snippet before editing rather than trusting line numbers blindly (already flagged in spec.md's closing note) |
| Over-editing tone/voice and drifting from spec-061's user-tone invariants (FR-003 of spec 061)   | Keep edits surgical — replace only the stale clause/table row, not full-paragraph rewrites                                       |
| `docs-audit.md` edits accidentally expanding scope (new rows) beyond what FR-003/FR-004 call for | Restrict to touching existing rows/bullets only, per spec.md's Constraints section                                               |

---

## Decision Rationale

**Selected Approach:** Direct in-place edit, single wave, grouped by FR.

**Alternatives Considered:**

1. Full re-authoring of the affected articles — rejected: acceptance criteria call for surgical corrections, and spec-061's tone/length budgets were already met; wholesale rewrites would risk violating them and re-introduce review overhead disproportionate to the actual drift.
2. Multi-wave sequencing (e.g., FR-001 first, verify, then FR-002...) — rejected: the 7 tasks touch disjoint files with no shared state; splitting into waves would only add checkpoint overhead without reducing risk.

**Key Factors:**

- All corrections are already fully specified with acceptance criteria in spec.md — no design ambiguity to resolve.
- File-level independence makes single-wave parallel-safe execution correct.

---

## Research References

**Topic:** N/A — research skipped (no external domain knowledge needed; all facts sourced from this repo's code/specs).
**Cache:** N/A
**Source:** Skipped
