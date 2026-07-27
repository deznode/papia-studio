# Implementation Plan — Skrebe Docs Audit

**Spec:** 060-skrebe-docs-audit
**Status:** Plan ready (—plan-only)
**Created:** 2026-06-04

---

## Approach

Single-deliverable spec. No code, no tests, no waves. The "implementation" is one author writing one markdown file (`docs/skrebe/10-product/docs-audit.md`) by reading the listed sources in order and filling in a templated matrix.

The plan below is the **template and process** the audit author follows — it freezes the structure decisions made in Phase 0 so the audit is consistent across rows and reviewable by a non-author.

---

## Deliverable

**File:** `docs/skrebe/10-product/docs-audit.md`

**Approx size:** ~600–900 lines (≈15 row sections × ~40 lines + header + punch list).

---

## Document Structure

```
# Skrebe User-Docs Audit

## Purpose
## Scope (in / out — copied from spec.md)
## Legends
  ### Diátaxis quadrants (one-line each)
  ### Status badges (✅ exists / 🟡 partial / 🔴 missing)
  ### Source-artifact link conventions
## Surface convention (public docs vs in-app drawer)

## Matrix

### Routes
  ### / (Home)
  ### /skrebe
  ### /editor/[id]
    #### Bilingual mode
    #### Monolingual proofread mode
    #### Mode conversion
    #### AI Draft (translate)
    #### Proofread queue
    #### Source view
    #### Issues panel
    #### Glossary panel
  ### /dictionary
    #### Collections (bundled + My Collections)
    #### Add / edit entries
    #### Suggest-fix flow
    #### Import / export
    #### Mobile workbench
  ### /glossary
    #### Policy editor (must/should/avoid)
    #### D-badges + In-dictionary card
    #### Deep-link contract
  ### /marketplace
    #### Browse presets
    #### Install / onboarding
  ### /settings
    #### Theme + dialect
    #### Model + BYOK
    #### Translation-context (cross-ref to /dictionary)

### Cross-cutting
  ### BYOK + rate limits
  ### Local-first (FS vs IDB)
  ### .papia.json document format
  ### .papia-preset.json bundle format
  ### Keyboard shortcuts
  ### ALUPEC strictSpec

### Release notes
  ### CHANGELOG feed

## Punch List
  ### P0 — Tutorial
  ### P0 — How-to
  ### P0 — Reference
  ### P0 — Explanation
  ### P1 — Tutorial
  ### P1 — How-to
  ### P1 — Reference
  ### P1 — Explanation
  ### P2 (everything else, bulleted)

## Downstream Dependencies
  - MDX pipeline ADR (deferred — separate ticket)
  - In-app help drawer architecture ADR (deferred — separate ticket)
  - Changelog feed renderer (deferred — flagged: source choice still open between local CHANGELOG.md vs GitHub Releases API)
```

---

## Row Template

Every row (route OR cross-cutting concern OR release-notes) follows this template:

```markdown
### {Row Name}

**Code:** `{primary file path(s) — repo-relative}`
**Sub-features:** {list if any}
**User goal (one line):** {what the user is trying to do here}

| Diátaxis    | Status     | Doc artifact (one-line goal)                      | Source links                                                                                                           | Gap                                                                                          |
| ----------- | ---------- | ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Tutorial    | 🔴 missing | "{e.g. First translation in 5 minutes}"           | —                                                                                                                      | Missing on both surfaces. Needs screen-by-screen walk.                                       |
| How-to      | 🟡 partial | "{e.g. Convert a bilingual doc to monolingual}"   | [ADR-0023](../../adr/0023-fs-mode-is-monolingual-only.md), [spec 050](../../../arkhe/specs/050-proofread-mode/spec.md) | Behavior is specced; user-facing how-to copy missing. Drawer-shaped (in-context on /editor). |
| Reference   | 🔴 missing | "{e.g. Proofread API parameters}"                 | —                                                                                                                      | Reference doesn't need to exist for proofread (server-side only). Mark —                     |
| Explanation | 🟡 partial | "{e.g. Why monolingual + bilingual are siblings}" | [ADR-0022](../../adr/0022-monolingual-proofread-mode.md), [ADR-0023](../../adr/0023-fs-mode-is-monolingual-only.md)    | ADR carries the why; needs a user-tone rewrite. Public-docs-shaped.                          |
```

### Cell-fill rules

1. **Cell value `—`** when a quadrant genuinely doesn't apply (e.g. Tutorial for "deep-link contract"). Audit author must briefly justify (one phrase) why it doesn't apply, otherwise default to 🔴 missing.
2. **`✅ exists`** ONLY when an artifact is already user-tone and reachable from a place a user would look (public docs route or in-app drawer). Internal ADRs/specs alone NEVER qualify as `exists`.
3. **`🟡 partial`** when content exists but is (a) in internal docs only, OR (b) addresses only one surface (public OR drawer, not both), OR (c) covers the topic but not the user-tone goal.
4. **`🔴 missing`** when nothing usable exists.
5. **Source links** are repo-relative (NFR-002). Always link from `docs/skrebe/10-product/` perspective (`../../adr/...`, `../../../arkhe/specs/...`).
6. **Gap line** MUST mention surface (`drawer-shaped`, `public-shaped`, `both`) so downstream surface-split is preserved despite single-status-per-cell convention.

---

## Audit Process (for the author)

### Pass 1 — Code walk (don't write yet)

Read in this order and take notes:

1. `packages/skrebe-web/src/app/(app)/**/page.tsx` for each in-scope route
2. `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx` (the largest surface)
3. `packages/skrebe-web/src/app/api/{translate,proofread,suggest,health,health/deep}/route.ts`
4. `packages/skrebe-web/src/components/{Editor,SplitView,StartChooser,Sidebar,PanelIconStrip,ModeConvertMenu,Home}.tsx`
5. `packages/skrebe-web/src/components/proofread/*` and `Dictionary/*` and `Glossary/*` and `Marketplace/*` and `Settings/*`
6. `CHANGELOG.md` (release-notes row)

### Pass 2 — Artifact discovery

For each row, grep ADR / spec / `docs/skrebe/10-product/*.md` for related content. Note matches.

### Pass 3 — Fill the matrix

- Use the row template verbatim.
- Mark cells with the most conservative status (when in doubt: 🔴).
- One-line gap text MUST mention surface.

### Pass 4 — Punch list assembly

- Walk every cell.
- Emit one bullet per non-`exists`, non-`—` cell into the P0/P1/P2 grouping.
- Priority heuristic:
  - **P0**: Things a new user can't recover from (onboarding, first translation, BYOK setup, document creation, export).
  - **P1**: Power-user workflows (proofread queue, dictionary curation, glossary policies, preset bundles).
  - **P2**: Reference + Explanation rounding-out.

### Pass 5 — Self-review

- Every row has a one-line "User goal" (consistent voice).
- Every `🔴`/`🟡` cell has a gap note that names a surface.
- Every external link is repo-relative.
- Matrix renders in plain GitHub Markdown (no extensions).

---

## Acceptance Criteria

The audit is "done" when:

- [ ] File exists at `docs/skrebe/10-product/docs-audit.md`.
- [ ] Every row in the §"Document Structure" outline above has a §### section with the row template filled.
- [ ] No cell is left as a TODO/placeholder — every cell is either `—` (with justification) or carries status + artifact + links + gap.
- [ ] Punch list closes with at least one entry per Diátaxis quadrant at P0 (proves cross-quadrant coverage).
- [ ] Downstream-dependencies section names the two deferred ADRs and the changelog-feed source-of-truth question (local CHANGELOG.md vs GitHub Releases API — flagged for re-confirmation since `/core:discuss` choice contradicted the original prompt).
- [ ] No tests, no code touched, no other docs edited.

---

## Out of Scope (this spec)

- Writing tutorial / how-to / reference / explanation content (downstream tickets per punch-list).
- MDX pipeline ADR.
- In-app help drawer architecture ADR.
- Changelog feed renderer.
- ALUPEC rule end-user reference doc.
- `/papia` ASR docs.
- CLI / VS Code docs.

---

## Resume Instructions

To execute this plan in a fresh session:

```
/core:develop @arkhe/specs/060-skrebe-docs-audit/ --phase=4
```

Or simply ask: "Implement the spec-051 audit." The implementer just writes the one file per the §"Document Structure" outline and §"Audit Process" passes.

---

## Risks

| Risk                                                                           | Mitigation                                                                                                                       |
| ------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| Audit author marks too many cells `✅ exists` because internal ADRs are linked | Cell-fill rule #2 is explicit: internal ADRs alone NEVER qualify. Reviewer should spot-check 5 random `✅` cells.                |
| Sub-feature explosion — matrix becomes 40+ rows                                | Sub-feature list is frozen in §"Document Structure" outline above. No discretionary additions during audit.                      |
| Author writes user docs while filling cells                                    | Cell-fill rule plus §"Out of Scope" — gap text is one line max, not a draft. Reviewer should reject any cell with prose >1 line. |
| Surface-split lost despite single-status-per-cell choice                       | Cell-fill rule #6 forces surface naming in the gap line.                                                                         |
