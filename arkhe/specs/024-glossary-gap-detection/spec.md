# GLO-007: Glossary Gap Detection in Source Editor

**Spec ID:** 024-glossary-gap-detection
**Status:** Complete
**Created:** 2026-03-13
**Story:** GLO-007 in `arkhe/roadmap/requirements/glossary-management-stories.md`
**Depends On:** [022-glossary-management](../022-glossary-management/spec.md) (complete)

---

## Summary

Add visual gap detection to the source editor: when a glossary term's approved translation is missing from the target text, upgrade the source term's underline from blue (awareness) to yellow (gap detected). Inspired by MateCat's terminology QA workflow.

---

## Functional Requirements

### FR-001: Visual Gap Indicator on Source Terms

**Description:** Source terms with missing target translations show a yellow/warning underline instead of the blue baseline.

**Acceptance Criteria:**

- [ ] `must` policy: yellow underline when NO target term (any of `targets[]`) appears in target text
- [ ] `should` policy: yellow underline when preferred term (`targets[0]`) is missing from target text
- [ ] `avoid` policy: unaffected (no gap concept — stays red)
- [ ] Blue underline when the approved translation IS present in target text
- [ ] Empty target text: all `must`/`should` terms show yellow
- [ ] `must` with multiple targets: any target present → no gap (blue)
- [ ] Highlighting updates within existing 300ms debounce cycle
- [ ] CSS class: `.cm-glossary-term-gap` (yellow dotted underline + amber background)

### FR-002: Gap-Aware Tooltip

**Description:** Hovering a yellow-highlighted source term shows a gap indicator in the tooltip.

**Acceptance Criteria:**

- [ ] Gap entries: tooltip shows "Missing in target" line in amber text below targets
- [ ] Non-gap entries: standard tooltip (policy badge + targets, no gap indicator)
- [ ] Both light and dark mode supported

### FR-003: Dynamic Gap Updates on Target Edit

**Description:** Source highlights update automatically when target text changes.

**Acceptance Criteria:**

- [ ] User types approved term in target → source term reverts blue (after debounce)
- [ ] User deletes approved term from target → source term upgrades to yellow (after debounce)
- [ ] Bulk translation (AI fills target) → all covered terms revert to blue

---

## Constraints

- Must reuse existing `buildGlossaryDecorations` pattern (ENHANCE, not rewrite)
- Must not add latency beyond the existing 300ms debounce
- `GlossaryCheck` (text-core) and `useAnnotations` remain unchanged — gap detection in source editor is a separate visual layer
- GLO-007d (IssuesPanel cross-navigation to source) is deferred — out of scope for this spec

## Color System (MateCat-inspired)

| Source Editor           | Meaning                             | CSS Class                 |
| ----------------------- | ----------------------------------- | ------------------------- |
| Blue dotted underline   | Glossary term — translation present | `.cm-glossary-term`       |
| Yellow dotted underline | Gap — translation missing           | `.cm-glossary-term-gap`   |
| Red dotted underline    | Avoid term (existing)               | `.cm-glossary-term-avoid` |
