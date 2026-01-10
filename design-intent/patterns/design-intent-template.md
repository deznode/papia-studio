# Design Pattern: [Pattern Name]

**Category:** Component | State | Styling | IPC | Data | Animation
**Date Added:** [YYYY-MM-DD]
**Status:** Established | Experimental | Deprecated

---

## Intent

[What problem does this pattern solve? When should it be used?]

---

## Structure

### Visual Representation

```
[ASCII diagram or description of structure]
```

### Code Structure

```typescript
// Key interfaces/types

// Pattern implementation
```

---

## Implementation

### Basic Example

```typescript
// Minimal working example
```

### Complete Example

```typescript
// Full example with all variations
```

---

## Usage Guidelines

### When to Use

- [Scenario 1]
- [Scenario 2]

### When NOT to Use

- [Anti-pattern scenario 1]
- [Anti-pattern scenario 2]

---

## Variations

### Variation 1: [Name]

```typescript
// Variation implementation
```

**Use when:** [Scenario]

### Variation 2: [Name]

```typescript
// Variation implementation
```

**Use when:** [Scenario]

---

## Tailwind Integration (Skrebe Design System)

### Required Theme Tokens (OKLCH)

```css
/* Colors - use oklch() for perceptual uniformity */
--background: oklch(1 0 0);           /* Main content */
--background-secondary: oklch(0.985 0 0);  /* Panels */
--foreground: oklch(0.145 0 0);       /* Primary text */
--primary: oklch(0.546 0.245 264);    /* Blue accent */
--border: oklch(0.922 0 0);           /* Subtle borders */
--ring: oklch(0.546 0.245 264);       /* Focus ring */
```

**Full reference:** `docs/skrebe/10-product/design-system.md`

### Component Classes

```tsx
// Button (Primary)
<button className="bg-primary text-primary-foreground hover:bg-primary-hover
                   px-4 py-2 rounded-md font-medium transition-colors">

// Button (Secondary)
<button className="bg-secondary text-secondary-foreground border border-border
                   hover:bg-background-tertiary px-4 py-2 rounded-md font-medium">

// Card
<div className="bg-card text-card-foreground border border-border rounded-lg p-4 shadow-sm">

// State variations
className={cn(
  "bg-background text-foreground",
  state === 'active' && "bg-primary text-primary-foreground",
  state === 'disabled' && "opacity-50 cursor-not-allowed"
)}
```

### Motion

| Property | Duration | Usage |
|----------|----------|-------|
| Colors | 150ms | `transition-colors` |
| Transform | 200ms | `transition-transform` |
| Opacity | 200ms | `transition-opacity` |

---

## Accessibility

**WCAG Requirements:**
- Normal text: 4.5:1 contrast ratio
- Large text (18px+): 3:1 contrast ratio
- UI components: 3:1 contrast ratio

| Requirement | Implementation |
|-------------|----------------|
| Keyboard | Tab order follows visual flow; Escape closes modals |
| Screen Reader | Use semantic HTML; add `aria-label` to icon-only buttons |
| Focus | Ring-based via `:focus-visible { ring-2 ring-ring ring-offset-2 }` |

---

## Testing

### Unit Test Pattern

```typescript
// How to test this pattern
describe('[PatternName]', () => {
  it('should [expected behavior]', () => {
    // Test implementation
  });
});
```

---

## Related Patterns

- [Related Pattern 1] - [Relationship description]
- [Related Pattern 2] - [Relationship description]

---

## Examples in Codebase

| Location | Usage |
|----------|-------|
| `packages/desktop/src/renderer/App.tsx` | [How it's used] |
| `packages/skrebe-web/src/components/[...]` | [How it's used] |

---

## History

| Date | Change |
|------|--------|
| [YYYY-MM-DD] | Pattern established |
| [YYYY-MM-DD] | [Modification description] |
