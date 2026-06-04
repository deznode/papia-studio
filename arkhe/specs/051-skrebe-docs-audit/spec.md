# Skrebe User-Docs Audit (Diátaxis Matrix)

**Spec ID:** 051-skrebe-docs-audit
**Status:** Complete
**Created:** 2026-06-04
**Completed:** 2026-06-04
**Deliverable:** [docs/skrebe/10-product/docs-audit.md](../../../docs/skrebe/10-product/docs-audit.md)

---

## Summary

Produce a single markdown deliverable — `docs/skrebe/10-product/docs-audit.md` — that catalogs the Skrebe user-facing documentation landscape as a Diátaxis matrix (Tutorial / How-to / Reference / Explanation × per-route / per-sub-feature). For each cell, mark `exists` / `partial` / `missing`, link to current artifacts (ADRs, specs, existing internal docs), and note the gap.

The output drives downstream content-writing tickets. **This spec does not write any user-facing docs content.**

---

## Scope

**In scope (Skrebe web surface):**

- `/` Home (start chooser, recents, tools grid)
- `/skrebe` route (Skrebe app landing inside `(app)`)
- `/editor/[id]` (bilingual mode, monolingual proofread mode, mode conversion, AI Draft, proofread queue, source view, glossary panel, issues panel)
- `/dictionary` (collections, bundled datasets, My Collections, add/edit/import/export, mobile workbench, suggest-fix)
- `/glossary` (policy editor, D-badges, In-dictionary card, deep links)
- `/marketplace` (browse presets, install, onboarding)
- `/settings` (theme, model, BYOK, dialect, translation-context toggle area)
- Cross-cutting: BYOK + rate limits, local-first / FS vs IDB, `.papia.json` + `.papia-preset.json`, keyboard shortcuts, ALUPEC strictSpec, onboarding

**Explicitly out of scope:**

- `/papia` ASR route — defer; ADR-0007 says ASR is web-first hybrid, docs would be aspirational.
- `@papia/text-cli` — has its own README + CHANGELOG on npm, ships its own docs.
- `@papia/vscode-papia` — Marketplace listing has its own README/CHANGELOG.
- ALUPEC rule catalog as an end-user reference — possible follow-up, not part of this audit.

---

## Goals

1. Single artifact at `docs/skrebe/10-product/docs-audit.md`.
2. Matrix is **actionable**: every `missing`/`partial` cell carries enough context for a content writer to pick it up.
3. Each cell links to (a) the current code path or route, (b) any existing internal artifact (ADR/spec/CLAUDE.md/design-system.md), (c) a one-line gap description.
4. Captures the **two delivery surfaces** (public `(marketing)/docs/*` mirror + in-app contextual drawer) so downstream tickets can be scoped per-surface.
5. Tracks **release notes** as a top-level row (not per-route) — the changelog feed is its own UX surface.

## Non-Goals

- Writing any tutorial, how-to, reference, or explanation content.
- Picking an MDX rendering pipeline (next-mdx-remote vs Fumadocs vs Contentlayer) — that's a separate ADR.
- Designing the in-app help drawer component.
- Building the changelog feed renderer.

---

## Functional Requirements

- **FR-001** Single deliverable file at `docs/skrebe/10-product/docs-audit.md`.
- **FR-002** Top section: scope, Diátaxis legend, status legend (`exists` / `partial` / `missing`), source-artifact legend.
- **FR-003** One sub-section per row (route OR cross-cutting concern), each containing a 4-column Diátaxis matrix.
- **FR-004** Each matrix cell is **either** `—` (not applicable for this row × column) **or** carries:
  - status badge (✅ exists / 🟡 partial / 🔴 missing)
  - one-line description of the doc artifact's user-facing goal
  - link(s) to current internal artifacts (file path + line range, ADR number, spec slug)
  - one-line gap note (what's missing for it to ship as user-facing docs)
- **FR-005** Closing section: prioritized punch list grouped by Diátaxis quadrant (Tutorial P0, How-to P0, Reference P0, etc.) — drives ticket creation.
- **FR-006** Closing section: cross-references to the not-yet-written architecture ADR (MDX pipeline + drawer architecture) and the change-log feed.
- **FR-007** Rows include explicit sub-features (e.g. "Proofread mode" under `/editor/[id]`, "Preset bundles" under `/marketplace` or `/dictionary`).

## Non-Functional Requirements

- **NFR-001** Audit reflects code state as of `main` HEAD on the date the audit lands (specifically: post spec-050 mode refactor + ADR-0023 FS-mode-monolingual-only).
- **NFR-002** Internal-doc links MUST use repo-relative paths (no absolute paths, no GitHub URLs) so the doc stays correct on forks.
- **NFR-003** Matrix readable in rendered Markdown (GitHub) — no obscure extensions, fits visually inside 4 columns at typical terminal width.

---

_Architecture in `plan.md`. Task breakdown deferred (audit is single-deliverable, no waves needed)._
