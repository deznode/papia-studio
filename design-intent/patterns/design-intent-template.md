# Pattern: [Pattern Name]

**Category:** Component | Layout | Interaction | Animation | State
**Created:** YYYY-MM-DD
**Last Updated:** YYYY-MM-DD

---

## Intent

*What problem does this pattern solve? When should it be used?*

---

## Visual Reference

*Screenshot, diagram, or description of the visual appearance.*

```
┌─────────────────────────┐
│                         │
│   Visual diagram here   │
│                         │
└─────────────────────────┘
```

---

## Structure

```tsx
// Component structure example
<Container>
  <Header />
  <Content />
  <Footer />
</Container>
```

---

## Implementation

### React Component

```tsx
interface PatternProps {
  // Props interface
}

export function PatternName({ prop1, prop2 }: PatternProps) {
  return (
    // Implementation
  );
}
```

### Tailwind Classes

```tsx
// Key utility classes used
const classes = {
  container: "flex flex-col gap-4 p-6",
  header: "text-lg font-semibold text-white",
  content: "flex-1 bg-white/5 rounded-lg",
};
```

---

## Variants

| Variant | Use Case | Differences |
|---------|----------|-------------|
| Default | Standard usage | Base implementation |
| Compact | Space-constrained | Reduced padding |
| Expanded | Detail view | Full information |

---

## States

| State | Appearance | Behavior |
|-------|------------|----------|
| Default | Normal styling | Awaiting input |
| Hover | Subtle highlight | Interactive feedback |
| Active | Accent color | Pressed state |
| Disabled | Muted opacity | No interaction |
| Loading | Skeleton/spinner | Waiting for data |

---

## Accessibility

- **Keyboard:** How to navigate with keyboard
- **Screen Reader:** ARIA labels and announcements
- **Focus:** Focus indicator styling
- **Motion:** Reduced motion considerations

---

## Do's and Don'ts

### Do
- Use for [appropriate context]
- Maintain consistent spacing
- Follow the color palette

### Don't
- Use when [inappropriate context]
- Customize colors arbitrarily
- Skip accessibility requirements

---

## Examples in Codebase

| Location | Usage |
|----------|-------|
| `src/renderer/App.tsx` | Main application layout |
| `src/renderer/components/X.tsx` | Specific feature |

---

## Related Patterns

- [Pattern Name](./pattern-name.md) - How they relate
- [Another Pattern](./another.md) - Complementary usage

---

## Changelog

| Date | Change |
|------|--------|
| YYYY-MM-DD | Initial pattern documentation |
