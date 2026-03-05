<!-- Layout: Mobile Editor with Bottom Tab Bar -->
Design a mobile translation editor screen (375x812) with a fixed bottom tab bar for quick access to tool panels.

Include:
- Compact header bar (56px): hamburger menu icon left, document title "Minha Traduson" center-aligned, small green saved-indicator dot, kebab overflow icon right
- Stacked editor area filling remaining height: English source text on top with monospace font and line numbers, thin horizontal separator, Kriolu target text below with monospace font and line numbers
- Fixed bottom tab bar (56px) anchored to screen bottom with five icon-and-label tabs in a horizontal row, top border and subtle upward shadow

Tab bar details:
- Tab 1 "Issues": clipboard checklist icon, active state with blue icon and blue label, small red circular badge showing "3" at icon top-right
- Tab 2 "Glossary": open book icon, muted gray icon and label
- Tab 3 "Words": language translate icon, muted gray icon and label
- Tab 4 "History": clock icon, muted gray icon and label
- Tab 5 "More": horizontal three-dots icon, muted gray icon and label

Style: content-first, minimal chrome, Obsidian-Light-meets-Linear aesthetic, white tab bar surface, warm neutral background, blue primary accent for active tab, Inter 10px tab labels, subtle shadows, generous touch targets.

Optimize for 375px mobile, 44px minimum touch targets per tab, safe-area bottom padding for notched devices.

---

<!-- Component: More Tab Popover Menu -->
Design a mobile translation editor screen (375x812) showing a small popover menu floating above the bottom tab bar when the "More" tab is tapped.

Include:
- Same compact header, stacked editor area, and bottom tab bar as the previous screen
- The "More" tab (rightmost) now active with blue icon and blue label
- A floating popover card anchored above the "More" tab: white background, 8px rounded corners, subtle border and drop shadow, small downward-pointing caret connecting to the tab
- Popover contains one row: document-text icon on the left, "Review Log" label in the center, muted gray count badge "12" on the right
- Semi-transparent dark overlay (40% opacity) covering the screen behind the popover, editor and other tabs dimmed

Style: content-first, minimal, Obsidian-Light-meets-Linear aesthetic, white popover surface, warm gray backdrop overlay, blue active tab state, Inter font, subtle elevation shadow on popover, compact popover padding.

Optimize for 375px mobile, tappable popover items with 44px row height, dismissible via backdrop tap.
