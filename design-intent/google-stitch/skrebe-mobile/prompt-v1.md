<!-- Component: Mobile Home Page -->
Design a mobile home page (375px) for a markdown translation editor app used by Cape Verdean language contributors.

Include:
- Top bar with app logo left, hamburger menu icon and user avatar right
- Full-width search input below the top bar with subtle border
- Action row with "New Document" primary button and icon-only secondary buttons (import, settings) fitting within 375px
- Single-column scrollable list of document cards—each card showing title, language pair badge, last-edited date, and word count
- Empty state illustration with "Create your first document" prompt when no documents exist

Style: content-first, minimal chrome, modern Tailwind aesthetic, light neutral background (warm gray), blue primary accent, Inter font, subtle card shadows, 44px touch targets, generous vertical spacing.

Optimize for 375px mobile viewport, thumb-reachable primary actions, accessible contrast.

---

<!-- Component: Mobile Editor with Sidebar Drawer -->
Design a mobile editor page (375px) for a translation editor showing a slide-over navigation drawer open from the left.

Include:
- Compact header bar: hamburger icon left, truncated document title center, save status dot and kebab overflow icon right
- Left drawer overlay sliding in from screen edge (280px wide) with semi-transparent dark backdrop covering the editor behind
- Drawer contents: app logo at top, scrollable document list with active item highlighted in blue, "New Document" button at bottom
- Close affordance via X button in drawer header and tappable backdrop area
- Editor content dimmed and non-interactive behind the backdrop

Style: content-first, minimal, modern Tailwind aesthetic, white drawer surface, warm gray backdrop at 40% opacity, blue active states, Inter font, smooth slide-in transition, subtle elevation shadow on drawer edge.

Optimize for 375px mobile, left-hand thumb reach for drawer trigger, accessible focus management.

---

<!-- Component: Mobile Tabbed Editor -->
Design a mobile translation editor (375px) with tabbed source/target panes instead of side-by-side split view.

Include:
- Compact header: hamburger icon left, truncated document title center, save dot and kebab menu right
- Tab bar below header with two tabs: "Source" (left) and "Kriolu" (right), active tab underlined in blue
- Full-width text editor area filling remaining viewport height with monospace font (JetBrains Mono), line-wrapped content, no line numbers
- Kebab overflow menu expanded state showing: Check my Kriolu, Glossary, History, Export, dialect toggle (Sotavento/Barlavento)
- "AI Translate" floating action button (bottom-right corner, blue circle with arrow icon)

Style: content-first, distraction-free, modern Tailwind aesthetic, white editor background, Inter for UI chrome, JetBrains Mono 16px for editor text, blue tab indicator and FAB, minimal borders, warm gray tab bar background.

Optimize for 375px mobile, full-height editor using dynamic viewport units, 44px tab touch targets.

---

<!-- Component: Mobile Bottom Sheet Panel -->
Design a mobile bottom sheet overlay (375px) for a glossary/word list panel appearing over a translation editor.

Include:
- Dimmed editor content visible behind semi-transparent backdrop
- Bottom sheet at half-screen height with rounded top corners, centered drag handle pill at top
- Sheet header with panel title ("Glossary") left and close X button right
- Scrollable list of glossary entries—each row showing Kriolu term bold, English equivalent muted, and usage example in italics
- Search/filter input at top of the sheet content area
- Visual indication of expandable states: peek (25%), half (50%), full (90%)

Style: content-first, minimal, modern Tailwind aesthetic, white sheet surface, warm gray backdrop at 40% opacity, rounded 12px top corners, subtle top shadow, Inter font, blue accent for active filter, compact 14px list items with 44px row height.

Optimize for 375px mobile, smooth drag-to-resize gesture, accessible sheet navigation.

---

<!-- Component: Mobile Full-Screen Panel -->
Design a mobile full-screen overlay panel (375px) for an issues/quality check list in a translation editor.

Include:
- Full-screen white overlay covering the editor entirely
- Top bar with back arrow left, panel title "Issues" center, and filter icon right
- Summary bar showing issue counts by severity: errors (red badge), warnings (amber badge), info (blue badge)
- Scrollable list of issue cards—each card showing severity icon, issue message, affected line number, and "Go to line" tappable action
- Empty state with checkmark illustration and "No issues found" message when document passes all checks
- Sticky bottom bar with "Run Check" primary button spanning full width

Style: content-first, minimal, modern Tailwind aesthetic, white background, Inter font, semantic color badges (red/amber/blue), subtle card borders, 44px row touch targets, blue primary button, warm gray dividers between cards.

Optimize for 375px mobile, full viewport height, accessible severity indicators with both color and icon.
