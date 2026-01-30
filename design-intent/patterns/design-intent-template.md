# Pattern: [Pattern Name]

## Metadata

| Field | Value |
|-------|-------|
| **Category** | Component / State / Styling / IPC / Data / Animation / CodeMirror Extension |
| **Date** | YYYY-MM-DD |
| **Status** | Proposed / Adopted / Deprecated |
| **Used In** | _List of features or files using this pattern_ |

---

## Problem

_What problem does this pattern solve? Why is it needed?_

---

## Structure

```
┌─────────────────────────────────────┐
│                                     │
│    ASCII diagram of the pattern     │
│                                     │
└─────────────────────────────────────┘
```

---

## Code

```typescript
// Example implementation
// Reference actual file paths: packages/skrebe-web/src/...
```

---

## Tailwind Integration

_How this pattern uses the design system tokens._

| Token | Purpose |
|-------|---------|
| `--color-background` | |
| `--color-foreground` | |

### oklch Notes

All color values come from CSS custom properties defined in `globals.css` using `oklch()`. Never use raw color values in components.

```css
/* Correct: reference token */
background-color: var(--background);

/* Correct: Tailwind utility */
class="bg-background"

/* Incorrect: raw value */
background-color: oklch(1 0 0);
```

### Dark Mode

Uses `@custom-variant dark (&:is(.dark *))` from Tailwind v4. Test both modes.

```html
<!-- Automatic via tokens — no extra classes needed -->
<div class="bg-background text-foreground">
  Adapts to light/dark automatically
</div>

<!-- Manual dark override (use sparingly) -->
<div class="bg-background dark:bg-background-secondary">
  Different surface in dark mode
</div>
```

---

## CodeMirror Patterns

_Include this section only for editor-related patterns._

### StateField

```typescript
import { StateField, StateEffect } from "@codemirror/state";

const exampleField = StateField.define<ExampleState>({
  create() { return initialState; },
  update(value, tr) { /* ... */ },
});
```

### ViewPlugin

```typescript
import { ViewPlugin, ViewUpdate } from "@codemirror/view";

const examplePlugin = ViewPlugin.fromClass(
  class {
    update(update: ViewUpdate) { /* ... */ }
  }
);
```

### Decoration

```typescript
import { Decoration, DecorationSet } from "@codemirror/view";

const mark = Decoration.mark({ class: "cm-example" });
```

---

## Accessibility

| Criterion | Requirement | How Satisfied |
|-----------|-------------|---------------|
| Color contrast | 4.5:1 (text), 3:1 (UI) | Uses design system tokens |
| Keyboard | All actions reachable | |
| Screen reader | Semantic HTML + ARIA | |
| Focus indicator | Visible ring | `focus:ring-2 focus:ring-ring` |
| Motion | Respects prefers-reduced-motion | |

---

## Examples

_Reference actual implementations in the repo._

| Example | File |
|---------|------|
| | `packages/skrebe-web/src/...` |

---

## Related Patterns

- _Link to related patterns in `design-intent/patterns/`_

---

## Notes

_Additional context, trade-offs, or known limitations._
