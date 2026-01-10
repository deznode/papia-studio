# Feature Specification: [Feature Name]

**Author:** [Name]
**Date:** [YYYY-MM-DD]
**Status:** Draft | In Review | Approved | Implemented
**Package:** desktop | skrebe-web | text-core | inference | training | data-pipeline

---

## Summary

[One paragraph describing what this feature does and why it's needed]

---

## User Stories

### Primary User Story
> As a [user type], I want to [action] so that [benefit].

### Additional Stories
- As a [user type], I want to [action] so that [benefit].
- As a [user type], I want to [action] so that [benefit].

---

## Requirements

### Functional Requirements

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-1 | [Description] | Must Have |
| FR-2 | [Description] | Should Have |
| FR-3 | [Description] | Nice to Have |

### Non-Functional Requirements

| ID | Requirement | Constraint |
|----|-------------|------------|
| NFR-1 | Performance | [e.g., < 200ms response time] |
| NFR-2 | Accessibility | [e.g., keyboard navigable] |
| NFR-3 | Offline Support | [e.g., must work without network] |

---

## User Interface

### Wireframe/Mockup

[Description of UI layout or link to design]

### UI Components

| Component | Description | State Variations |
|-----------|-------------|------------------|
| [Component] | [Purpose] | idle, active, disabled, error |

### Styling Notes

**Design System Reference:** `docs/skrebe/10-product/design-system.md`

| Token | Value | Usage |
|-------|-------|-------|
| `bg-background` | oklch(1 0 0) / oklch(0.145 0 0) | Main content area |
| `text-foreground` | Primary text | Body copy |
| `bg-primary` | Blue accent | Buttons, links |
| `border-border` | Subtle gray | Card borders |

**Animations:** Use `transition-colors duration-150` for interactive elements.

---

## Data Model

### New Types/Interfaces

```typescript
interface FeatureName {
  id: string;
  // ...
}
```

### State Management

[How state is managed - React hooks, context, etc.]

### Persistence

[Where data is stored - IndexedDB, file system, memory]

---

## API/IPC Contract

### Electron IPC (if applicable)

```typescript
// Main → Renderer
window.api.featureName.action(params): Promise<Result>

// Renderer → Main
ipcRenderer.invoke('feature:action', params)
```

### Python Server (if applicable)

```python
# ZeroMQ request format
{
    "type": "feature_action",
    "payload": { ... }
}

# Response format
{
    "status": "success" | "error",
    "data": { ... }
}
```

---

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| [Edge case 1] | [How to handle] |
| [Edge case 2] | [How to handle] |

---

## Dependencies

### Internal
- [ ] Depends on `text-core` package
- [ ] Requires changes to [other feature]

### External
- [ ] New npm package: [package name]
- [ ] New Python package: [package name]

---

## Testing Strategy

### Unit Tests
- [ ] [Component/function to test]
- [ ] [Component/function to test]

### Integration Tests
- [ ] [End-to-end scenario]

### Manual Testing
- [ ] [User flow to verify]

---

## Open Questions

- [ ] [Question 1]
- [ ] [Question 2]

---

## Acceptance Criteria

- [ ] [Criterion 1]
- [ ] [Criterion 2]
- [ ] [Criterion 3]
- [ ] Linting passes (`pnpm lint`)
- [ ] Tests pass (`pnpm test`)
- [ ] Follows constitution guidelines

---

## References

- [Related spec or document]
- [External documentation]
