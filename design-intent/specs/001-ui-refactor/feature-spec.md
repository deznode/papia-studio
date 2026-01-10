# Feature Specification: UI Refactoring

**Author:** Claude (AI Assistant)
**Date:** 2026-01-09
**Status:** Draft
**Package:** skrebe-web

---

## Summary

Refactor the Phase 0 UI to match the design system and wireframes. The current implementation is functional but uses generic Tailwind styling. This refactoring applies the researched Obsidian + Linear inspired design system with oklch color tokens, creating a polished, professional interface for translators.

---

## User Stories

### Primary User Story
> As a translator, I want the editor interface to feel professional and polished so that I can focus on my translation work without visual distractions.

### Additional Stories
- As a translator, I want consistent button styles so that I can quickly identify primary vs secondary actions.
- As a new user, I want clear empty states so that I understand how to get started.
- As a returning user, I want rich document cards so that I can quickly find and identify my work.

---

## Requirements

### Functional Requirements

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-1 | Apply design system color tokens to all components | Must Have |
| FR-2 | Refactor buttons to primary/secondary patterns | Must Have |
| FR-3 | Implement rich document cards with preview and status | Must Have |
| FR-4 | Add polished empty states with illustrations and CTAs | Must Have |
| FR-5 | Update editor header with full toolbar layout | Must Have |
| FR-6 | Apply small caps + language badges to split view labels | Should Have |
| FR-7 | Add search input to home page | Nice to Have |

### Non-Functional Requirements

| ID | Requirement | Constraint |
|----|-------------|------------|
| NFR-1 | Performance | No perceivable latency increase from styling changes |
| NFR-2 | Accessibility | Maintain keyboard navigation, focus states via design system |
| NFR-3 | Responsiveness | Layout must work at 1024px+ width |

---

## User Interface

### Wireframe References

| Component | Wireframe | Directory |
|-----------|-----------|-----------|
| App Shell Layout | 01 | `design-intent/google-stitch/skrebe/wireframes/01-layout-app-shell/` |
| Home / My Drafts | 02 | `design-intent/google-stitch/skrebe/wireframes/02-screen-home/` |
| Document Card | 03 | `design-intent/google-stitch/skrebe/wireframes/03-component-document-card/` |
| Editor with Split View | 04 | `design-intent/google-stitch/skrebe/wireframes/04-screen-editor/` |
| Editor Header | 05 | `design-intent/google-stitch/skrebe/wireframes/05-component-editor-header/` |
| Split View Panes | 06 | `design-intent/google-stitch/skrebe/wireframes/06-component-split-view/` |
| Primary Button | 07 | `design-intent/google-stitch/skrebe/wireframes/07-component-button-primary/` |
| Secondary Button | 08 | `design-intent/google-stitch/skrebe/wireframes/08-component-button-secondary/` |
| Save Status Indicator | 09 | `design-intent/google-stitch/skrebe/wireframes/09-component-save-indicator/` |
| Empty State - No Documents | 10 | `design-intent/google-stitch/skrebe/wireframes/10-component-empty-no-docs/` |
| Empty State - No Source | 11 | `design-intent/google-stitch/skrebe/wireframes/11-component-empty-no-source/` |
| Bundle/Tag Pills | 12 | `design-intent/google-stitch/skrebe/wireframes/12-component-tags/` |
| Search Input | 13 | `design-intent/google-stitch/skrebe/wireframes/13-component-search-input/` |

### UI Components

| Component | File | Current State | Target State |
|-----------|------|---------------|--------------|
| Home Page | `src/app/page.tsx` | Basic title + buttons | App shell with branding |
| BundleList | `src/components/BundleList.tsx` | Simple list items | Rich cards with preview, badges |
| Editor Page | `src/app/editor/[id]/page.tsx` | Minimal header | Full toolbar |
| SplitView | `src/components/SplitView.tsx` | Basic labels | Small caps + language badges |
| NewBundleButton | `src/components/NewBundleButton.tsx` | `bg-blue-600` | `bg-primary` design system |
| ExportButton | `src/components/ExportButton.tsx` | `bg-gray-600` | Secondary outlined |
| ImportButton | `src/components/ImportButton.tsx` | `bg-gray-600` | Secondary outlined |
| SaveIndicator | `src/components/SaveIndicator.tsx` | Basic text states | Polished badges with icons |

### Styling Notes

**Design System Reference:** `docs/skrebe/10-product/design-system.md`

| Token | Light Mode | Dark Mode | Usage |
|-------|------------|-----------|-------|
| `bg-background` | oklch(1 0 0) | oklch(0.145 0 0) | Main content area |
| `bg-background-secondary` | oklch(0.985 0 0) | oklch(0.205 0 0) | Sidebar, source pane |
| `text-foreground` | oklch(0.145 0 0) | oklch(0.985 0 0) | Primary text |
| `text-foreground-muted` | oklch(0.45 0 0) | oklch(0.708 0 0) | Secondary text |
| `bg-primary` | oklch(0.546 0.245 264) | oklch(0.623 0.214 264) | Primary buttons |
| `text-primary-foreground` | oklch(0.985 0 0) | oklch(0.145 0 0) | Text on primary |
| `border-border` | oklch(0.922 0 0) | oklch(0.269 0 0) | Card borders |

**Animations:** Use `transition-colors duration-150` for interactive elements.

---

## Data Model

No data model changes required. This is a visual-only refactoring.

---

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Very long document titles | Truncate with ellipsis in card view |
| Empty bundle list | Show empty state with CTA |
| Empty source pane | Show empty state with instructions |
| Many bundles (20+) | Cards should render without performance degradation |

---

## Dependencies

### Internal
- [x] Design system already in `globals.css`
- [x] Wireframes already generated

### External
- No new dependencies required

---

## Testing Strategy

### Unit Tests
- Not required for styling changes

### Integration Tests
- Not required for styling changes

### Manual Testing
- [ ] Visual comparison: Home page matches wireframe `02-screen-home`
- [ ] Visual comparison: Editor matches wireframe `04-screen-editor`
- [ ] Interactive: Button hover states work correctly
- [ ] Interactive: Focus states visible on keyboard navigation
- [ ] Interactive: Empty states show correctly

### Visual Regression (Playwright)
- [ ] Capture screenshots before refactoring
- [ ] Capture screenshots after refactoring
- [ ] Compare against wireframes

---

## Open Questions

- [x] Which components to prioritize? → Home page first, then editor
- [x] Include search input? → Nice to have, not required for MVP

---

## Acceptance Criteria

- [ ] All components use design system tokens (no hardcoded colors)
- [ ] Buttons match primary/secondary patterns from wireframes
- [ ] Document cards show title, timestamp, and hover states
- [ ] Empty states include heading, subtext, and CTA
- [ ] Editor header has back button, title, save status, and export
- [ ] Split view labels use uppercase small caps styling
- [ ] Linting passes (`pnpm lint`)
- [ ] Follows constitution guidelines

---

## References

- [Design System](../../../docs/skrebe/10-product/design-system.md)
- [Wireframes Index](../../google-stitch/skrebe/README.md)
- [Context Prime](../../../docs/skrebe/00-mvp/ui-context-prime.md)
- [Phase 0 Execution Plan](../../../docs/skrebe/00-mvp/execution-plan.md)
