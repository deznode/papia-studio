# Mobile Responsive Stories for Skrebe Web App

## Context

Skrebe is currently desktop-only. The sole mobile accommodation is a `MobileNotice` banner on the editor page telling users to switch to a wider screen. Visual inspection at 375px confirms:

- **Home page**: Header buttons overflow — "New Document" is clipped off-screen, settings/profile icons invisible
- **Editor page**: Completely broken — sidebar consumes ~65% of width, split-view editor squeezed to ~100px, panel icon strip overlaps content, text is truncated and unreadable
- **Papia ASR**: Already works well at mobile — centered single-column layout
- **Settings**: Works well — single-column form renders fine

Target users are Cape Verdean community contributors — a demographic likely accessing the app from mobile devices. Responsive support is essential for adoption.

### UX Research Findings

Research into how Google Translate, Obsidian Mobile, Linear Mobile, iA Writer, and CAT tools (Smartcat, Weblate) handle similar patterns:

- **Split-pane editors**: Universally use **tabs** (not stacked) on phones. Side-by-side needs ~600px minimum. Google Translate, Obsidian, and VS Code Web all collapse to single-pane with tab switching on narrow viewports.
- **Sidebar navigation**: Linear Mobile uses a **bottom tab bar**; Notion uses a **left drawer**; Obsidian uses a hybrid (bottom toolbar + left swipe drawer). For Skrebe's simple nav (3-4 destinations), a **hamburger drawer** is sufficient.
- **Toolbar actions**: Material Design 3 pattern — minimal top app bar with overflow menu (kebab). Editor-specific actions move to a **keyboard accessory bar** above the virtual keyboard (pattern used by iA Writer, Bear, Replit).
- **Side panels**: **Bottom sheets** for quick-reference panels (Glossary), **full-screen modals** for list panels (Issues, History). Never stack sheets — navigate within them.
- **CodeMirror on mobile**: Use `font-size: 16px` minimum (prevents iOS auto-zoom), `overscroll-behavior: contain`, `interactive-widget=resizes-content` viewport meta tag, and `dvh` units instead of `vh`.

---

## User Stories

### Must Have

#### S1: Mobile Viewport Foundation

**As a** mobile user
**I want** the app to use proper mobile viewport settings and units
**So that** the layout works correctly with virtual keyboards and dynamic browser chrome

**Acceptance Criteria:**

- **Given** any page, **When** it loads on mobile, **Then** the viewport meta includes `interactive-widget=resizes-content`
- **Given** any page using full-height layouts, **When** rendered on mobile, **Then** it uses `dvh` (dynamic viewport height) instead of `vh` to account for browser chrome and virtual keyboard
- **Given** the editor's CodeMirror instances, **When** rendered on mobile, **Then** font-size is at least 16px to prevent iOS Safari auto-zoom
- **Given** any CodeMirror editor, **When** scrolled on mobile, **Then** `overscroll-behavior: contain` prevents pull-to-refresh interference

**Key files:** `app/layout.tsx`, `globals.css`, CodeMirror configuration files

---

#### S2: Responsive Home Page

**As a** mobile user
**I want** the home/dashboard page to be fully usable on my phone
**So that** I can browse, create, and open documents on mobile

**Acceptance Criteria:**

- **Given** a viewport below 640px, **When** the home page loads, **Then** the header action buttons (Papia ASR, Import, New Document) wrap or collapse gracefully — no clipping or horizontal overflow
- **Given** a viewport below 640px, **When** the home page loads, **Then** the document grid shows 1 column with reduced horizontal padding
- **Given** any viewport, **When** I interact with document cards and buttons, **Then** tap targets are at least 44x44px
- **Given** a narrow viewport, **When** I view the search bar, **Then** it is full-width

**Key files:** `components/Home.tsx`

---

#### S3: Responsive Editor Navigation (Sidebar as Drawer)

**As a** mobile user
**I want** the app sidebar to become a slide-over drawer on narrow screens
**So that** I can access navigation without it consuming my editing space

**Acceptance Criteria:**

- **Given** a viewport below 768px, **When** the editor page loads, **Then** the sidebar is hidden by default
- **Given** a viewport below 768px, **When** I tap a hamburger menu icon in the header, **Then** the sidebar slides in from the left as an overlay drawer with a semi-transparent backdrop
- **Given** the sidebar drawer is open, **When** I tap the backdrop, select a document, or tap the close button, **Then** the drawer closes
- **Given** a viewport at or above 768px, **When** the page loads, **Then** the sidebar behaves as today (collapsible inline, `w-64` / `w-12`)

**Key files:** `components/Sidebar.tsx`, `app/editor/[id]/page.tsx`

---

#### S4: Responsive Editor Header / Toolbar

**As a** mobile user editing a document
**I want** the editor toolbar to adapt to narrow screens
**So that** I can access save, export, and quality check actions without overflow

**Acceptance Criteria:**

- **Given** a viewport below 768px, **When** the editor header renders, **Then** only essential actions are visible: hamburger menu (left), truncated document title (center), save indicator + overflow menu icon (right)
- **Given** a viewport below 768px, **When** I tap the overflow menu (kebab icon), **Then** a dropdown shows: Check my Kriolu, Glossary, History, Export Markdown, and dialect toggle
- **Given** any viewport, **When** I interact with toolbar actions, **Then** all functionality remains accessible (rearranged, never removed)

**Key files:** `components/Header.tsx`

---

#### S5: Tabbed Editor Panes on Mobile

**As a** mobile translator
**I want** to switch between source and target panes via tabs
**So that** I can focus on one pane at a time and use my full screen width

**Acceptance Criteria:**

- **Given** a viewport below 768px, **When** the editor renders, **Then** a tab bar appears below the header with two tabs: "Source" and "Target (Kriolu)"
- **Given** tab mode, **When** I tap a tab, **Then** the corresponding pane fills 100% of the available width and height
- **Given** tab mode, **When** I switch between tabs, **Then** my scroll position and cursor position in each pane are preserved
- **Given** tab mode, **When** the split-view renders, **Then** the drag-to-resize divider is hidden
- **Given** a viewport at or above 768px, **When** the editor renders, **Then** the side-by-side split view with drag divider works as today
- [NICE TO HAVE] **Given** a touch device in tab mode, **When** I swipe left/right on the editor area, **Then** the tabs switch with a smooth transition

**Key files:** `components/SplitView.tsx`, `components/EditorView.tsx`

---

#### S6: Mobile-Friendly Right Panels

**As a** mobile user
**I want** the issues, glossary, and other side panels to display as overlays on narrow screens
**So that** I can review quality feedback without fighting for horizontal space

**Acceptance Criteria:**

- **Given** a viewport below 768px, **When** I open the Glossary or Word List panel, **Then** it renders as a bottom sheet (expandable: peek 25% → half 50% → full 90%) with a drag handle
- **Given** a viewport below 768px, **When** I open the Issues, Version History, or Review Log panel, **Then** it renders as a full-screen modal overlay with a close button and back gesture support
- **Given** any panel is open as an overlay, **When** I tap the backdrop or close button, **Then** the panel closes and returns to the editor
- **Given** a viewport below 768px, **When** the editor renders, **Then** the `PanelIconStrip` (right-edge icon rail) is hidden and panel access is via the header overflow menu
- **Given** a viewport at or above 768px, **When** panels are opened, **Then** they behave as today (320px inline slide-in)

**Key files:** `components/IssuesPanel.tsx`, `components/GlossaryPanel.tsx`, `components/WordListPanel.tsx`, `components/VersionHistoryPanel.tsx`, `components/ReviewLogPanel.tsx`, `components/PanelIconStrip.tsx`

---

### Should Have

#### S7: Touch-Friendly Interactions

**As a** touch-screen user
**I want** interactive elements to respond well to touch
**So that** I can use the app without a mouse or keyboard

**Acceptance Criteria:**

- **Given** a touch device on tablet (where split-view is active), **When** I drag the SplitView divider, **Then** touch events (`touchstart`/`touchmove`/`touchend`) work for resizing alongside existing mouse events
- **Given** a touch device, **When** I tap buttons, links, and inputs, **Then** all interactive targets meet the 44x44px minimum size
- **Given** a touch device, **When** I interact with dialogs/modals, **Then** they are scrollable if content exceeds viewport height

**Key files:** `components/SplitView.tsx`, `components/ui/Button.tsx`, dialog components

---

#### S8: Papia ASR Mobile Polish

**As a** mobile user using speech-to-text
**I want** the Papia ASR page to feel native on my phone
**So that** I can record and transcribe speech comfortably on mobile

**Acceptance Criteria:**

- **Given** a mobile viewport, **When** the Papia page loads, **Then** the recording interface uses `dvh` to fill the viewport naturally, accounting for browser chrome
- **Given** a mobile viewport, **When** I view the transcription result, **Then** text is readable (16px min) and copy/action buttons are easily tappable (44x44px)
- **Given** a mobile viewport, **When** I navigate back, **Then** the back button area is at least 44x44px

**Key files:** `app/papia/page.tsx`, `components/papia/RecordingInterface.tsx`

---

#### S9: Remove MobileNotice Banner

**As a** mobile user
**I want** the "use a wider screen" warning removed
**So that** I feel welcome using the app on my phone

**Acceptance Criteria:**

- **Given** responsive editor layouts are implemented (S3-S6), **When** the editor loads at any viewport, **Then** the `MobileNotice` component is not rendered
- **Given** the component is removed, **When** the codebase is reviewed, **Then** `MobileNotice.tsx` and its imports are deleted

**Key files:** `components/ui/MobileNotice.tsx`, `app/editor/[id]/page.tsx`

---

### Could Have

#### S10: Swipe Gestures for Panel Navigation

**As a** mobile user
**I want** to swipe to open/close the sidebar and panels
**So that** navigation feels natural on touch devices

**Acceptance Criteria:**

- **Given** a touch device on the editor page, **When** I swipe right from the left edge (~20px), **Then** the sidebar drawer opens
- **Given** the sidebar drawer is open, **When** I swipe left, **Then** the sidebar closes
- **Given** a bottom sheet panel is open, **When** I swipe down past the peek threshold, **Then** the panel closes

---

## Priority Summary

| Priority | Story                           | Effort | Impact                                             |
| -------- | ------------------------------- | ------ | -------------------------------------------------- |
| Must     | S1: Mobile Viewport Foundation  | XS     | High — prevents iOS zoom, keyboard layout issues   |
| Must     | S2: Responsive Home Page        | S      | High — first screen users see, currently overflows |
| Must     | S3: Sidebar as Drawer           | M      | High — unlocks editor usability on mobile          |
| Must     | S4: Responsive Header/Toolbar   | S      | High — prevents toolbar overflow                   |
| Must     | S5: Tabbed Editor Panes         | M      | High — core editing experience on mobile           |
| Must     | S6: Mobile-Friendly Panels      | L      | High — quality features accessible on mobile       |
| Should   | S7: Touch-Friendly Interactions | S      | Medium — polish for touch/tablet UX                |
| Should   | S8: Papia ASR Mobile Polish     | S      | Medium — already close, small tweaks               |
| Should   | S9: Remove MobileNotice         | XS     | Low — cleanup after responsive work                |
| Could    | S10: Swipe Gestures             | M      | Low — enhancement, feels native but not essential  |

## Suggested Implementation Order

1. **S1** (viewport foundation) — prerequisite for all other stories
2. **S2** (home page) — quick win, high visibility
3. **S3** (sidebar drawer) — unlocks editor page on mobile
4. **S4** (header/toolbar) — completes editor chrome responsiveness
5. **S5** (tabbed editor panes) — core editing experience
6. **S6** (panels as overlays/sheets) — completes editor feature access
7. **S7–S9** (polish) — after core responsive work is done
8. **S10** (swipe gestures) — optional enhancement
