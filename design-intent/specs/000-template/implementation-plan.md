# Implementation Plan: [Feature Name]

**Spec Reference:** [Link to feature-spec.md]
**Author:** [Name]
**Date:** [YYYY-MM-DD]
**Estimated Effort:** [Small | Medium | Large]

---

## Overview

[Brief summary of implementation approach]

---

## File Changes

### New Files

| File Path | Purpose |
|-----------|---------|
| `packages/[pkg]/src/[path]` | [Description] |

### Modified Files

| File Path | Changes |
|-----------|---------|
| `packages/[pkg]/src/[path]` | [What changes] |

### Deleted Files

| File Path | Reason |
|-----------|--------|
| `packages/[pkg]/src/[path]` | [Why removing] |

---

## Implementation Steps

### Phase 1: [Name]

**Goal:** [What this phase achieves]

1. [ ] **Step 1.1** - [Description]
   - File: `path/to/file`
   - Details: [Implementation notes]

2. [ ] **Step 1.2** - [Description]
   - File: `path/to/file`
   - Details: [Implementation notes]

**Checkpoint:** [How to verify phase is complete]

### Phase 2: [Name]

**Goal:** [What this phase achieves]

1. [ ] **Step 2.1** - [Description]
2. [ ] **Step 2.2** - [Description]

**Checkpoint:** [How to verify phase is complete]

### Phase 3: [Name]

**Goal:** [What this phase achieves]

1. [ ] **Step 3.1** - [Description]
2. [ ] **Step 3.2** - [Description]

**Checkpoint:** [How to verify phase is complete]

---

## Code Snippets

### Key Implementation: [Component/Function Name]

```typescript
// packages/[pkg]/src/[path]

export function featureFunction() {
  // Implementation approach
}
```

### State Management

```typescript
// State shape
interface FeatureState {
  // ...
}

// Hook usage
const [state, setState] = useState<FeatureState>(initialState);
```

### Tailwind Styling (Skrebe Design System)

```tsx
// Primary button
<button className="bg-primary text-primary-foreground hover:bg-primary-hover
                   px-4 py-2 rounded-md font-medium transition-colors">
  Make a draft
</button>

// Secondary button
<button className="bg-secondary text-secondary-foreground border border-border
                   hover:bg-background-tertiary px-4 py-2 rounded-md font-medium">
  Cancel
</button>

// Card
<div className="bg-card text-card-foreground border border-border rounded-lg p-4 shadow-sm">
  {/* Content */}
</div>

// Focus states are automatic via :focus-visible in globals.css
```

**Reference:** `docs/skrebe/10-product/design-system.md`

---

## Dependencies

### Build Order

1. `pnpm build:core` - If modifying text-core
2. Package-specific build

### New Dependencies

| Package | Reason | npm/pip |
|---------|--------|---------|
| [name] | [why needed] | npm |

---

## Testing Plan

### Unit Tests

| Test | File | Description |
|------|------|-------------|
| [Test name] | `path/to/test` | [What it verifies] |

### Integration Tests

| Scenario | Steps |
|----------|-------|
| [Scenario name] | 1. [Step] 2. [Step] 3. [Expected] |

### Manual Verification

1. [ ] Start dev server: `pnpm dev` or `pnpm dev:web`
2. [ ] [Manual test step 1]
3. [ ] [Manual test step 2]
4. [ ] Verify: [Expected behavior]

---

## Rollback Plan

[How to revert if issues arise]

1. `git revert [commit]`
2. [Additional rollback steps if needed]

---

## Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| [Risk 1] | Low/Medium/High | Low/Medium/High | [How to mitigate] |

---

## Constitution Compliance

- [ ] **Article I (Simplicity):** No unnecessary complexity; content-first design
- [ ] **Article II (Framework):** Follows React 19/TypeScript/Next.js 15 patterns
- [ ] **Article III (Design System):** Uses OKLCH tokens, Tailwind v4 theme
- [ ] **Article IV (Code Quality):** TypeScript strict, linting passes
- [ ] **Article V (Monorepo):** Build order respected
- [ ] **Article VIII (Skrebe Priorities):** Follows priority framework; uses community-friendly copy

---

## Post-Implementation

### Documentation Updates

- [ ] Update README if needed
- [ ] Add inline comments for complex logic
- [ ] Update design-intent patterns if new pattern established

### Session Diary

- [ ] Create diary entry documenting decisions made
- [ ] Note any deviations from plan and rationale
