# Skrebe UI Wireframes - Google Stitch Prompts

Generate wireframes for Skrebe, a minimal markdown translation editor for Cape Verdean Kriolu.

**Design system:** Light/minimal inspired by Obsidian (light mode) + Linear

> **Implementation reference:** See `docs/skrebe/10-product/design-system.md` for the complete design system with Tailwind v4 CSS tokens (oklch colors, spacing scale, component patterns).

---

<!-- Layout: Skrebe App Shell -->
Design a clean desktop web application layout for a markdown translation editor.

- Full-height light background (#ffffff main, #fafafa sidebar)
- Left sidebar (256px width) with navigation and document list
- Main content area taking remaining space
- Header bar (56px height) with app title, search, and actions
- Subtle 1px gray borders (#e5e7eb) between panels
- Inter font family throughout

**Style cues:** Minimal and distraction-free, crisp 1px borders, generous whitespace, blue accent (#2563eb), Linear/Obsidian aesthetic, no gradients, clean shadows.

**Constraints:** Desktop viewport (1440x900), light mode only, professional editor feel.

---

<!-- Screen: Home / My Drafts -->
Design a home screen showing a list of saved documents for a translation editor.

- Header with app name "Skrebe" in medium weight, blue accent underline
- Subtitle "Kriolu Translation Editor" in gray (#6b7280)
- Search bar with magnifying glass icon, placeholder "Search documents..."
- Two action buttons in top right: "Import" (secondary/outline) and "New Document" (primary blue)
- Document list as cards with:
  - Title in semibold
  - Last modified date in small gray text
  - First line preview in muted text
  - Subtle hover state (light gray background)
- Empty state when no documents: centered message "No documents yet" with "Create your first document" button

**Style cues:** Clean card list, subtle shadows on hover, generous padding (24px), clear hierarchy.

---

<!-- Component: Document Card -->
Design a list item card for a document in a translation editor.

- White background with 1px light gray border (#e5e7eb)
- 6px border radius
- Padding 16px
- Document title in 16px semibold black text
- "Last edited 2 hours ago" in 12px gray (#6b7280)
- Preview text truncated to one line in 14px muted gray
- On hover: background becomes #fafafa, subtle shadow
- Optional status badge (Draft/In Progress/Complete) as small colored pill

**Style cues:** Subtle and clean, not heavy borders, clear clickable affordance on hover.

---

<!-- Screen: Editor with Split View -->
Design a split-pane translation editor screen with source text on left and editable target on right.

- Minimal header bar (56px) with:
  - Back arrow button (gray, left side)
  - Document title (editable on click, center-left)
  - Save status indicator ("Saved" with checkmark or "Saving..." with spinner)
  - Export button (secondary style, right side)
- Split view divider (4px, draggable, light gray)
- Left pane (Source - 50%):
  - Label "Source (English)" in small caps gray
  - Read-only text area with slightly darker background (#fafafa)
  - Monospace or serif font for content
  - Scroll independent of right pane
- Right pane (Target - 50%):
  - Label "Target (Kriolu)" in small caps gray
  - Editable area with white background
  - CodeMirror-style line numbers (optional, subtle)
  - Cursor blinking, ready to type

**Style cues:** Distraction-free editor, clear pane separation, minimal chrome, focus on content.

---

<!-- Component: Editor Header -->
Design a minimal header bar for a document editor.

- Height 56px, white background, bottom border 1px (#e5e7eb)
- Left: Back button (left arrow icon, gray, hover turns darker)
- Center-left: Document title in 16px medium weight, editable appearance (subtle underline on hover)
- Center-right: Save status badge ("Saved" green text with checkmark, or "Saving..." with spinner)
- Right: Export button with download icon, secondary style (outlined)

**Style cues:** Minimal, functional, everything aligned center vertically, ample spacing between elements.

---

<!-- Component: Split View Panes -->
Design the two-pane split view for a source/target translation editor.

- Vertical split, 50/50 default
- Draggable divider (4px wide, #e5e7eb, cursor: col-resize)
- Left pane header: "SOURCE" label in 11px uppercase gray, background #fafafa
- Right pane header: "TARGET" label in 11px uppercase gray, background #ffffff
- Content areas scroll independently
- Left content: read-only, slightly muted text color
- Right content: editable, standard text color, line highlight on current line

**Style cues:** Clear visual distinction between source (reference) and target (editable), minimal labels.

---

<!-- Component: Primary Button -->
Design a primary action button for a minimal editor UI.

- Background: Blue (#2563eb)
- Text: White, 14px medium weight
- Padding: 8px 16px
- Border radius: 4px
- Hover: Darker blue (#1d4ed8), subtle lift
- Active: Slight scale down (0.98)
- Focus: Blue ring with 2px offset

**Style cues:** Solid, confident, not too large, Linear-style button.

---

<!-- Component: Secondary Button -->
Design a secondary/outline button for a minimal editor UI.

- Background: Transparent
- Border: 1px gray (#d1d5db)
- Text: Dark gray (#374151), 14px medium
- Padding: 8px 16px
- Border radius: 4px
- Hover: Light gray background (#f3f4f6)
- Focus: Blue ring

**Style cues:** Subtle, doesn't compete with primary action, clearly clickable.

---

<!-- Component: Save Status Indicator -->
Design a save status badge showing document save state.

- Three states: Saving, Saved, Error
- "Saving...": Gray text (#6b7280), small spinner icon
- "Saved": Green text (#059669), checkmark icon, fades after 2s
- "Error": Red text (#dc2626), warning icon
- Font size: 13px
- Positioned inline with header elements

**Style cues:** Unobtrusive, informational, quick glance readable.

---

<!-- Component: Empty State - No Documents -->
Design an empty state for when a user has no saved documents.

- Centered vertically and horizontally in content area
- Light gray illustration or icon (document with plus sign)
- Heading "No documents yet" in 18px medium gray
- Subtext "Create your first Kriolu translation" in 14px lighter gray
- Primary button "New Document" below the text
- Generous spacing between elements

**Style cues:** Friendly, encouraging, not stark or cold, clear call to action.

---

<!-- Component: Empty State - No Source Text -->
Design an empty state for the source pane when no text has been added.

- Centered in the left pane
- Placeholder text "Paste or type your English source text here"
- Text in 14px italic gray (#9ca3af)
- Optional: subtle dashed border around the placeholder area

**Style cues:** Inviting, indicates where content should go, not distracting.

---

<!-- Component: Bundle/Tag Pills -->
Design small status tags for document metadata.

- Pill shape (border-radius: full)
- Background: Light blue (#dbeafe) for default
- Text: Blue (#2563eb), 11px medium
- Padding: 2px 8px
- Variants:
  - Draft: Gray background, gray text
  - In Progress: Yellow background, amber text
  - Complete: Green background, green text

**Style cues:** Small, compact, Notion/Linear-style tags.

---

<!-- Component: Search Input -->
Design a search input field for the documents list.

- Full width or contained (320px max)
- Left icon: Magnifying glass in gray
- Placeholder: "Search documents..." in gray
- Background: White with 1px gray border
- Focus: Blue border, subtle shadow
- Border radius: 4px
- Height: 36px

**Style cues:** Clean, standard input, icon inside field, quick filter feel.

---

## Usage Instructions

1. Copy each prompt section (between `<!-- -->` markers) into Google Stitch
2. Generate one component/screen at a time
3. Save outputs to `design-intent/google-stitch/skrebe/wireframes/`
4. Naming convention: `{component-name}.png` (e.g., `layout.png`, `home.png`, `editor.png`)

## Expected Outputs

| Prompt | Output Directory |
|--------|------------------|
| Layout: Skrebe App Shell | `wireframes/01-layout-app-shell/` |
| Screen: Home / My Drafts | `wireframes/02-screen-home/` |
| Component: Document Card | `wireframes/03-component-document-card/` |
| Screen: Editor with Split View | `wireframes/04-screen-editor/` |
| Component: Editor Header | `wireframes/05-component-editor-header/` |
| Component: Split View Panes | `wireframes/06-component-split-view/` |
| Component: Primary Button | `wireframes/07-component-button-primary/` |
| Component: Secondary Button | `wireframes/08-component-button-secondary/` |
| Component: Save Status Indicator | `wireframes/09-component-save-indicator/` |
| Component: Empty State - No Documents | `wireframes/10-component-empty-no-docs/` |
| Component: Empty State - No Source Text | `wireframes/11-component-empty-no-source/` |
| Component: Bundle/Tag Pills | `wireframes/12-component-tags/` |
| Component: Search Input | `wireframes/13-component-search-input/` |
