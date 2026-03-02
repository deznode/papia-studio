# Skrebe Trust Guards - Google Stitch Prompts

Generate wireframes for Skrebe Phase 1: Trust Guards - quality enforcement UI for ALUPEC linting, glossary enforcement, and preservation checks.

**Design system:** Light/minimal inspired by Obsidian (light mode) + Linear
**Context:** Extension of `skrebe/prompt-v1.md` editor screens

> **Implementation reference:** See `docs/skrebe/10-product/design-system.md` for design tokens and `docs/skrebe/90-archive/phase1-context-prime.md` for full spec.

---

<!-- Layout: Editor with Issues Panel -->
Design a split-pane translation editor with an issues panel on the right for quality checks.

- Three-column layout: Source (40%) | Target (40%) | Issues Panel (20%)
- Issues panel collapsible with toggle button in header
- Header bar (56px) includes "Check my Kriolu" button with checkmark icon
- Issues panel header shows count badge: "3 issues" in red pill when errors exist
- Main editor panes unchanged from base editor (source left, target right)
- Thin dividers (1px) between all panels

**Style cues:** Minimal and clean, issues panel feels like a utility drawer not primary content, white background throughout, subtle hierarchy.

**Constraints:** Desktop viewport (1440x900), light mode, professional editor feel.

---

<!-- Screen: Editor with Inline Highlights -->
Design the target editor pane showing text with inline quality highlights (errors and warnings).

- White editor background with monospace text
- Error highlights: Red wavy underline (#dc2626), faint red background tint (5% opacity)
- Warning highlights: Amber wavy underline (#d97706), faint amber background tint (5% opacity)
- Info markers: Blue dotted underline (#2563eb), no background
- Example text with mixed highlights:
  - "txiga" with error underline (should be "djiga")
  - "mas" with warning underline (prefer "ma")
  - Number "123" with info dot (preserved correctly)
- Line numbers in left gutter, subtle gray

**Style cues:** Highlights are clear but not overwhelming, text remains readable, wavy underlines like VS Code/Word spell check.

---

<!-- Component: Annotation Tooltip -->
Design a hover tooltip showing details for a highlighted annotation.

- Appears on hover over highlighted text
- White background, subtle shadow (0 2px 8px rgba(0,0,0,0.1))
- Border radius 6px, max-width 280px
- Content structure:
  - Severity icon + rule type label (top row): Error icon (red) + "ALUPEC"
  - Message in 14px: "Use digraph 'dj' instead of 'j' for /dʒ/ sound"
  - Code snippet showing: Found: "juda" → Expected: "djuda"
  - Fix button: "Apply fix" in small blue text link style
- Pointer arrow pointing to highlighted text

**Style cues:** Informative but compact, actionable, similar to IDE tooltips, escape dismisses.

---

<!-- Component: Issues Panel -->
Design a collapsible sidebar panel listing all quality issues in the document.

- Panel header (44px): "Issues" label + count badge + collapse chevron
- Filter tabs below header: All | Errors | Warnings | Info (underline active)
- Issue list as compact rows:
  - Severity icon (circle: red/amber/blue)
  - Message text (one line, truncated with ellipsis)
  - Line number badge on right (e.g., "L12")
  - Hover: light gray background, cursor pointer
  - Click navigates to position in editor
- Empty state: Checkmark icon + "No issues found" in green
- Fixed height, scrollable list

**Style cues:** Dense but readable, Linear-style list, clear visual hierarchy, functional not decorative.

---

<!-- Component: Issue Row -->
Design a single row item in the issues panel list.

- Height: 40px
- Left: Severity dot (8px circle, colored by severity)
- Middle: Message text in 13px, single line, truncate long text
- Right: Line number in small gray pill "L24"
- Spacing: 12px padding horizontal
- Hover state: #fafafa background
- Click: highlights corresponding text in editor

**Style cues:** Compact, scannable, every row same height, clickable feel.

---

<!-- Component: Issues Count Badge -->
Design small count badges for the issues panel header.

- Pill shape (border-radius: full)
- Variants by content:
  - Errors present: Red background (#fee2e2), red text (#dc2626), "3 errors"
  - Warnings only: Amber background (#fef3c7), amber text (#d97706), "2 warnings"
  - All clear: Green background (#dcfce7), green text (#059669), checkmark only
- Font size: 11px medium weight
- Padding: 2px 8px

**Style cues:** Small, informative, Notion-style badges, color indicates severity.

---

## Usage Instructions

1. Copy each prompt section (between `<!-- -->` markers) into Google Stitch
2. Generate one component/screen at a time
3. Save outputs to `design-intent/google-stitch/skrebe-trust-guards/exports/`
4. Naming convention: `{component-name}.png`

## Expected Outputs

| Prompt | Output File |
|--------|-------------|
| Layout: Editor with Issues Panel | `exports/01-layout-editor-issues.png` |
| Screen: Editor with Inline Highlights | `exports/02-screen-inline-highlights.png` |
| Component: Annotation Tooltip | `exports/03-component-tooltip.png` |
| Component: Issues Panel | `exports/04-component-issues-panel.png` |
| Component: Issue Row | `exports/05-component-issue-row.png` |
| Component: Issues Count Badge | `exports/06-component-count-badge.png` |

## Prompt Summary

**Total prompts:** 6 (within Stitch's 6-prompt limit)

- 1 Layout prompt (three-column editor)
- 1 Screen prompt (inline highlights)
- 4 Component prompts (tooltip, panel, row, badge)
