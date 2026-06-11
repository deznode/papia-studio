# Skrebe Design System

A comprehensive design system for Skrebe, the Kriolu markdown translation editor. Built on research from Obsidian, Linear, and Tailwind CSS v4 best practices.

---

## 1. Design Principles

### Philosophy

**Obsidian Light + Linear** — A minimal, distraction-free editor that feels native to markdown workflows.

| Principle                | Description                                        |
| ------------------------ | -------------------------------------------------- |
| **Content-first**        | UI fades into background; text is the hero         |
| **Keyboard-native**      | Every action accessible via keyboard               |
| **Minimal chrome**       | Reduce visual noise; fewer borders, subtle shadows |
| **Density control**      | Hierarchy through spacing, not decoration          |
| **Cohesive transitions** | Smooth, purposeful animations                      |

### Goals

- Clean, distraction-free writing environment
- Markdown-native feel with crisp, professional appearance
- Generous whitespace and clear visual hierarchy
- Runtime theme switching (light/dark mode)
- Drop-in Tailwind v4 integration

---

## 2. Color System

Colors use `oklch()` for perceptual uniformity and better manipulation. Each semantic color has a paired foreground for accessible contrast.

### Light Mode (`:root`)

```css
:root {
  /* Backgrounds */
  --background: oklch(1 0 0); /* #ffffff - main content */
  --background-secondary: oklch(0.985 0 0); /* #fafafa - sidebar, panels */
  --background-tertiary: oklch(0.97 0 0); /* #f5f5f5 - hover states */

  /* Foregrounds */
  --foreground: oklch(0.145 0 0); /* #1a1a1a - primary text */
  --foreground-muted: oklch(0.45 0 0); /* #6b7280 - secondary text */
  --foreground-faint: oklch(0.6 0 0); /* #9ca3af - placeholders */

  /* Primary (Blue accent) */
  --primary: oklch(0.546 0.245 264); /* #2563eb - buttons, links */
  --primary-hover: oklch(0.488 0.243 264); /* #1d4ed8 - hover state */
  --primary-foreground: oklch(0.985 0 0); /* white text on primary */
  --primary-muted: oklch(0.932 0.032 264); /* #dbeafe - tag backgrounds */

  /* Secondary */
  --secondary: oklch(0.97 0 0); /* #f5f5f5 */
  --secondary-foreground: oklch(0.205 0 0); /* dark text */

  /* Muted */
  --muted: oklch(0.97 0 0);
  --muted-foreground: oklch(0.556 0 0);

  /* Semantic */
  --success: oklch(0.627 0.194 145); /* #059669 */
  --success-foreground: oklch(0.985 0 0);
  --warning: oklch(0.679 0.181 68); /* #d97706 */
  --warning-foreground: oklch(0.145 0 0);
  --destructive: oklch(0.577 0.245 27); /* #dc2626 */
  --destructive-foreground: oklch(0.985 0 0);

  /* Borders & Inputs */
  --border: oklch(0.922 0 0); /* #e5e7eb - card borders */
  --border-muted: oklch(0.87 0 0); /* #d1d5db - input borders */
  --input: oklch(0.922 0 0);
  --ring: oklch(0.546 0.245 264); /* focus ring = primary */

  /* Layout */
  --card: oklch(1 0 0);
  --card-foreground: oklch(0.145 0 0);
  --popover: oklch(1 0 0);
  --popover-foreground: oklch(0.145 0 0);

  /* Radius */
  --radius: 0.375rem; /* 6px base */
}
```

### Dark Mode (`.dark`)

```css
.dark {
  /* Backgrounds */
  --background: oklch(0.145 0 0); /* #1a1a1a */
  --background-secondary: oklch(0.205 0 0); /* #2a2a2a */
  --background-tertiary: oklch(0.269 0 0); /* #3a3a3a */

  /* Foregrounds */
  --foreground: oklch(0.985 0 0); /* #fafafa */
  --foreground-muted: oklch(0.708 0 0); /* #a3a3a3 */
  --foreground-faint: oklch(0.556 0 0); /* #737373 */

  /* Primary (Blue - slightly brighter for dark mode) */
  --primary: oklch(0.623 0.214 264); /* #3b82f6 */
  --primary-hover: oklch(0.696 0.17 264); /* #60a5fa */
  --primary-foreground: oklch(0.145 0 0);
  --primary-muted: oklch(0.269 0.05 264);

  /* Secondary */
  --secondary: oklch(0.269 0 0);
  --secondary-foreground: oklch(0.985 0 0);

  /* Muted */
  --muted: oklch(0.269 0 0);
  --muted-foreground: oklch(0.708 0 0);

  /* Semantic - adjusted for dark */
  --success: oklch(0.696 0.17 162);
  --warning: oklch(0.769 0.188 70);
  --destructive: oklch(0.637 0.237 25);

  /* Borders & Inputs */
  --border: oklch(0.269 0 0);
  --border-muted: oklch(0.35 0 0);
  --input: oklch(0.269 0 0);
  --ring: oklch(0.623 0.214 264);

  /* Layout */
  --card: oklch(0.205 0 0);
  --card-foreground: oklch(0.985 0 0);
  --popover: oklch(0.205 0 0);
  --popover-foreground: oklch(0.985 0 0);
}
```

### Color Token Reference

| Token          | Light      | Dark        | Usage                        |
| -------------- | ---------- | ----------- | ---------------------------- |
| `--background` | white      | near-black  | Main content area            |
| `--foreground` | near-black | near-white  | Primary text                 |
| `--primary`    | blue       | bright blue | Buttons, links, accents      |
| `--muted`      | light gray | dark gray   | Disabled, secondary surfaces |
| `--border`     | light gray | dark gray   | Card borders, dividers       |
| `--ring`       | blue       | blue        | Focus indicators             |

---

## 3. Typography

### Font Stacks

```css
:root {
  --font-sans:
    "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  --font-mono: "JetBrains Mono", "SF Mono", Monaco, "Cascadia Code", monospace;
}
```

### Type Scale

| Token         | Size            | Weight | Line Height | Usage                    |
| ------------- | --------------- | ------ | ----------- | ------------------------ |
| `--text-xs`   | 0.75rem (12px)  | 400    | 1rem        | Labels, metadata         |
| `--text-sm`   | 0.875rem (14px) | 400    | 1.25rem     | Secondary text, captions |
| `--text-base` | 1rem (16px)     | 400    | 1.5rem      | Body text                |
| `--text-lg`   | 1.125rem (18px) | 500    | 1.75rem     | Section titles           |
| `--text-xl`   | 1.25rem (20px)  | 600    | 1.75rem     | Page titles              |
| `--text-2xl`  | 1.5rem (24px)   | 700    | 2rem        | App header               |

### Font Weights

| Token             | Value | Usage              |
| ----------------- | ----- | ------------------ |
| `--font-normal`   | 400   | Body text          |
| `--font-medium`   | 500   | Buttons, labels    |
| `--font-semibold` | 600   | Headings, emphasis |
| `--font-bold`     | 700   | Strong emphasis    |

---

## 4. Spacing

Based on a 4px unit scale for precise alignment.

| Token         | Value    | Pixels | Usage                         |
| ------------- | -------- | ------ | ----------------------------- |
| `--space-0`   | 0        | 0px    | Reset                         |
| `--space-0.5` | 0.125rem | 2px    | Tight gaps                    |
| `--space-1`   | 0.25rem  | 4px    | Icon padding                  |
| `--space-2`   | 0.5rem   | 8px    | Button padding-y, inline gaps |
| `--space-3`   | 0.75rem  | 12px   | Button padding-x, list gaps   |
| `--space-4`   | 1rem     | 16px   | Card padding, section gaps    |
| `--space-5`   | 1.25rem  | 20px   | Medium gaps                   |
| `--space-6`   | 1.5rem   | 24px   | Page padding                  |
| `--space-8`   | 2rem     | 32px   | Large gaps                    |
| `--space-10`  | 2.5rem   | 40px   | Panel margins                 |
| `--space-12`  | 3rem     | 48px   | Page sections                 |

---

## 5. Borders & Shadows

### Border Radius

| Token           | Value                     | Usage                    |
| --------------- | ------------------------- | ------------------------ |
| `--radius-sm`   | calc(var(--radius) - 2px) | Small buttons, tags      |
| `--radius-md`   | var(--radius)             | Inputs, standard buttons |
| `--radius-lg`   | calc(var(--radius) + 2px) | Cards, panels            |
| `--radius-xl`   | calc(var(--radius) + 6px) | Modals, dialogs          |
| `--radius-full` | 9999px                    | Pills, avatars           |

### Shadows (Subtle elevation)

```css
:root {
  --shadow-sm: 0 1px 2px oklch(0 0 0 / 0.05);
  --shadow-md: 0 4px 6px oklch(0 0 0 / 0.07);
  --shadow-lg: 0 10px 15px oklch(0 0 0 / 0.1);
}

.dark {
  --shadow-sm: 0 1px 2px oklch(0 0 0 / 0.3);
  --shadow-md: 0 4px 6px oklch(0 0 0 / 0.4);
  --shadow-lg: 0 10px 15px oklch(0 0 0 / 0.5);
}
```

---

## 6. Components

### Button

**Primary**

```html
<button
  class="bg-primary text-primary-foreground hover:bg-primary-hover
               px-4 py-2 rounded-md font-medium transition-colors"
>
  Button
</button>
```

**Secondary**

```html
<button
  class="bg-secondary text-secondary-foreground border border-border
               hover:bg-background-tertiary px-4 py-2 rounded-md font-medium"
>
  Button
</button>
```

**Ghost**

```html
<button
  class="text-foreground-muted hover:text-foreground hover:bg-background-tertiary
               px-4 py-2 rounded-md font-medium"
>
  Button
</button>
```

### Input

```html
<input
  class="w-full bg-background border border-border-muted rounded-md
              px-3 py-2 text-foreground placeholder:text-foreground-faint
              focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
/>
```

### Card

```html
<div
  class="bg-card text-card-foreground border border-border rounded-lg p-4 shadow-sm"
>
  <h3 class="font-semibold">Title</h3>
  <p class="text-muted-foreground text-sm">Description</p>
</div>
```

### Tag / Badge

```html
<span
  class="bg-primary-muted text-primary px-2 py-0.5 rounded-full text-xs font-medium"
>
  Tag
</span>
```

### Save Indicator

```html
<!-- Saving -->
<span class="text-foreground-muted text-sm flex items-center gap-1">
  <Spinner class="w-4 h-4 animate-spin" />
  Saving...
</span>

<!-- Saved -->
<span class="text-success text-sm flex items-center gap-1">
  <Check class="w-4 h-4" />
  Saved
</span>
```

### Modal pattern (Spec 052, ADR-0026)

Two unified composer modals — `<WordEntryModal>` and `<GlossaryEntryModal>` —
share six primitives in `components/ui/`. New composer screens (suggest a fix,
add a word, edit a glossary policy, etc.) compose these primitives instead of
re-implementing chrome.

| Primitive                   | Role                                                                                                                                                                                                                                                                                    |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `<ModalHeader>`             | Eyebrow + title + close button. Eyebrow uses `tracking-[0.18em] uppercase` at 10.5px; optional 30px leading icon hidden below `md:`.                                                                                                                                                    |
| `<ModalFooter>`             | `⌘⏎` kbd hint (desktop-only) + Cancel + Submit. Buttons ≥44px tall on mobile via `min-h-11 md:min-h-0`. Pass `onSubmit` only when the footer renders outside a `<form>` — otherwise omit it so the button is `type="submit"` and the parent form's `onSubmit` stays the canonical wire. |
| `<ChipInput>`               | Enter/comma commit, Backspace pop, blur commit, ✕ removes. Duplicate-guard built in.                                                                                                                                                                                                    |
| `<SegmentedPolicy>`         | `must` / `should` / `avoid` segmented control with semantic CSS-var tinting (`success` / `warning` / `destructive`). Mobile-collapses to `grid grid-cols-3 w-full` below `md:`.                                                                                                         |
| `<ScopePillToggle>`         | Generic two-option pill toggle (`global`/`bundle`, `all`/`selected`, …). Reused by `<ImportScopeDialog>`.                                                                                                                                                                               |
| `useResponsiveModalShell()` | Hook returning `{ Shell, isMobile }`. `<Shell>` swaps `<Modal>` ↔ `<BottomSheet snap={[0.9]}>` at 768px via `matchMedia`. SSR-stable.                                                                                                                                                   |

**Composition pattern:**

```tsx
const { Shell } = useResponsiveModalShell();
return (
  <Shell
    open={open}
    onClose={onClose}
    labelledBy={titleId}
    className="w-[560px] …"
  >
    <form onSubmit={handleSubmit} onKeyDown={handleFormKeyDown}>
      <ModalHeader eyebrow="…" title="…" titleId={titleId} onClose={onClose} />
      <div className="px-[22px] py-5">{/* fields */}</div>
      <ModalFooter
        kbdHint="⌘ ⏎"
        primaryLabel="…"
        onCancel={onClose}
        disabled={!isValid}
      />
    </form>
  </Shell>
);
```

**Cross-link:** [`docs/adr/0026-entry-modal-consolidation.md`](../../adr/0026-entry-modal-consolidation.md).

---

## 7. Layout

### App Shell

```
+----------------------------------------------------------+
| Header (h-14, border-b border-border)                    |
+----------------------------------------------------------+
| Sidebar (w-64)     |  Main Content                       |
| bg-background-     |  bg-background                      |
| secondary          |                                     |
+----------------------------------------------------------+
```

### Editor Layout (Split View)

```
+----------------------------------------------------------+
| Header: ← Back | Title | Save Status | Export            |
+----------------------------------------------------------+
| Source (50%)              | Target (50%)                 |
| bg-background-secondary   | bg-background                |
| Read-only                 | CodeMirror editor            |
+----------------------------------------------------------+
```

### Responsive Breakpoints

| Token | Value  | Description      |
| ----- | ------ | ---------------- |
| `sm`  | 640px  | Mobile landscape |
| `md`  | 768px  | Tablet           |
| `lg`  | 1024px | Desktop          |
| `xl`  | 1280px | Wide desktop     |
| `2xl` | 1536px | Ultra-wide       |

---

## 8. States

### Focus

```css
/* Ring-based focus indicator */
.focus-visible {
  outline: none;
  ring: 2px;
  ring-color: var(--ring);
  ring-offset: 2px;
}
```

### Hover

- Background shift: `hover:bg-background-tertiary`
- Text shift: `hover:text-foreground`
- Transition: `transition-colors duration-150`

### Active

- Slight scale: `active:scale-[0.98]`
- Darker background

### Disabled

```css
.disabled {
  opacity: 0.5;
  cursor: not-allowed;
  pointer-events: none;
}
```

### Loading

- Spinner: Use `animate-spin` with `--primary` color
- Skeleton: Animated gradient on `--muted`

---

## 9. Motion

### Transitions

| Property  | Duration | Easing      |
| --------- | -------- | ----------- |
| Colors    | 150ms    | ease        |
| Transform | 200ms    | ease-out    |
| Opacity   | 200ms    | ease        |
| Layout    | 300ms    | ease-in-out |

### Animations

```css
@keyframes fade-in {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@keyframes slide-up {
  from {
    opacity: 0;
    transform: translateY(4px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
```

### Micro-interactions

- **Save indicator**: Fade in/out with checkmark
- **Button press**: Scale to 0.98
- **List item hover**: Background fade
- **Focus ring**: Ring appears with subtle animation

---

## 10. Accessibility

### Contrast Requirements

- Normal text: 4.5:1 minimum
- Large text (18px+ or 14px bold): 3:1 minimum
- UI components: 3:1 minimum

### Focus Indicators

- All interactive elements must have visible focus states
- Use `ring` utility for consistent focus styling
- Never rely on color alone

### Keyboard Navigation

- Tab order follows visual flow
- All actions accessible via keyboard
- Escape closes modals/popovers
- Arrow keys navigate lists

### Screen Reader

- Use semantic HTML (`button`, `nav`, `main`, `article`)
- Add `aria-label` to icon-only buttons
- Use `sr-only` class for visually hidden labels

---

## 11. Tailwind v4 Implementation

Copy this entire CSS file to your app's main stylesheet (e.g., `globals.css`).

```css
@import "tailwindcss";

/* Dark mode variant */
@custom-variant dark (&:is(.dark *));

/* ============================================
   LIGHT MODE TOKENS
   ============================================ */
:root {
  /* Backgrounds */
  --background: oklch(1 0 0);
  --background-secondary: oklch(0.985 0 0);
  --background-tertiary: oklch(0.97 0 0);

  /* Foregrounds */
  --foreground: oklch(0.145 0 0);
  --foreground-muted: oklch(0.45 0 0);
  --foreground-faint: oklch(0.6 0 0);

  /* Primary (Blue) */
  --primary: oklch(0.546 0.245 264);
  --primary-hover: oklch(0.488 0.243 264);
  --primary-foreground: oklch(0.985 0 0);
  --primary-muted: oklch(0.932 0.032 264);

  /* Secondary */
  --secondary: oklch(0.97 0 0);
  --secondary-foreground: oklch(0.205 0 0);

  /* Muted */
  --muted: oklch(0.97 0 0);
  --muted-foreground: oklch(0.556 0 0);

  /* Semantic */
  --success: oklch(0.627 0.194 145);
  --success-foreground: oklch(0.985 0 0);
  --warning: oklch(0.679 0.181 68);
  --warning-foreground: oklch(0.145 0 0);
  --destructive: oklch(0.577 0.245 27);
  --destructive-foreground: oklch(0.985 0 0);

  /* Borders & Inputs */
  --border: oklch(0.922 0 0);
  --border-muted: oklch(0.87 0 0);
  --input: oklch(0.922 0 0);
  --ring: oklch(0.546 0.245 264);

  /* Cards & Popovers */
  --card: oklch(1 0 0);
  --card-foreground: oklch(0.145 0 0);
  --popover: oklch(1 0 0);
  --popover-foreground: oklch(0.145 0 0);

  /* Radius */
  --radius: 0.375rem;
}

/* ============================================
   DARK MODE TOKENS
   ============================================ */
.dark {
  --background: oklch(0.145 0 0);
  --background-secondary: oklch(0.205 0 0);
  --background-tertiary: oklch(0.269 0 0);

  --foreground: oklch(0.985 0 0);
  --foreground-muted: oklch(0.708 0 0);
  --foreground-faint: oklch(0.556 0 0);

  --primary: oklch(0.623 0.214 264);
  --primary-hover: oklch(0.696 0.17 264);
  --primary-foreground: oklch(0.145 0 0);
  --primary-muted: oklch(0.269 0.05 264);

  --secondary: oklch(0.269 0 0);
  --secondary-foreground: oklch(0.985 0 0);

  --muted: oklch(0.269 0 0);
  --muted-foreground: oklch(0.708 0 0);

  --success: oklch(0.696 0.17 162);
  --warning: oklch(0.769 0.188 70);
  --destructive: oklch(0.637 0.237 25);

  --border: oklch(0.269 0 0);
  --border-muted: oklch(0.35 0 0);
  --input: oklch(0.269 0 0);
  --ring: oklch(0.623 0.214 264);

  --card: oklch(0.205 0 0);
  --card-foreground: oklch(0.985 0 0);
  --popover: oklch(0.205 0 0);
  --popover-foreground: oklch(0.985 0 0);
}

/* ============================================
   TAILWIND THEME MAPPING
   ============================================ */
@theme inline {
  /* Colors */
  --color-background: var(--background);
  --color-background-secondary: var(--background-secondary);
  --color-background-tertiary: var(--background-tertiary);

  --color-foreground: var(--foreground);
  --color-foreground-muted: var(--foreground-muted);
  --color-foreground-faint: var(--foreground-faint);

  --color-primary: var(--primary);
  --color-primary-hover: var(--primary-hover);
  --color-primary-foreground: var(--primary-foreground);
  --color-primary-muted: var(--primary-muted);

  --color-secondary: var(--secondary);
  --color-secondary-foreground: var(--secondary-foreground);

  --color-muted: var(--muted);
  --color-muted-foreground: var(--muted-foreground);

  --color-success: var(--success);
  --color-success-foreground: var(--success-foreground);
  --color-warning: var(--warning);
  --color-warning-foreground: var(--warning-foreground);
  --color-destructive: var(--destructive);
  --color-destructive-foreground: var(--destructive-foreground);

  --color-border: var(--border);
  --color-border-muted: var(--border-muted);
  --color-input: var(--input);
  --color-ring: var(--ring);

  --color-card: var(--card);
  --color-card-foreground: var(--card-foreground);
  --color-popover: var(--popover);
  --color-popover-foreground: var(--popover-foreground);

  /* Radius */
  --radius-sm: calc(var(--radius) - 2px);
  --radius-md: var(--radius);
  --radius-lg: calc(var(--radius) + 2px);
  --radius-xl: calc(var(--radius) + 6px);
}

/* ============================================
   BASE STYLES
   ============================================ */
@layer base {
  * {
    @apply border-border;
  }

  body {
    @apply bg-background text-foreground;
    font-family:
      "Inter",
      -apple-system,
      BlinkMacSystemFont,
      "Segoe UI",
      Roboto,
      sans-serif;
  }

  /* Focus visible styles */
  :focus-visible {
    @apply outline-none ring-2 ring-ring ring-offset-2 ring-offset-background;
  }
}
```

### Usage Examples

After adding the CSS above, you can use these utility classes:

```html
<!-- Backgrounds -->
<div class="bg-background">Main content</div>
<div class="bg-background-secondary">Sidebar</div>
<div class="bg-card">Card container</div>

<!-- Text -->
<p class="text-foreground">Primary text</p>
<p class="text-foreground-muted">Secondary text</p>
<p class="text-primary">Link or accent</p>

<!-- Buttons -->
<button class="bg-primary text-primary-foreground hover:bg-primary-hover">
  Primary
</button>

<!-- Borders -->
<div class="border border-border rounded-md">Bordered element</div>

<!-- Focus -->
<input class="focus:ring-2 focus:ring-ring" />
```

---

## Sources

This design system was researched from:

- [Obsidian Developer Docs - CSS Variables](https://docs.obsidian.md/Reference/CSS+variables/Foundations/Colors)
- [Linear UI Redesign Blog](https://linear.app/now/how-we-redesigned-the-linear-ui)
- [Linear Brand Guidelines](https://linear.app/brand)
- [Tailwind CSS v4.0 Blog](https://tailwindcss.com/blog/tailwindcss-v4)
- [shadcn/ui Tailwind v4 Migration](https://ui.shadcn.com/docs/tailwind-v4)
- [Carbon Design System](https://carbondesignsystem.com/elements/color/tokens/)
