# Feature Spec: [Feature Name]

## Metadata

| Field | Value |
|-------|-------|
| **Author** | |
| **Date** | YYYY-MM-DD |
| **Status** | Draft / In Review / Approved / Implemented |
| **Package** | `packages/skrebe-web` / `packages/desktop` / `packages/text-core` |
| **Spec ID** | NNN (matches `design-intent/specs/NNN-slug/`) |

---

## Summary

_One paragraph describing what this feature does and why it matters for Kriolu language preservation._

---

## User Stories

_Use community-friendly language per `docs/skrebe/10-product/branding.md`._

- As a [user type], I want to [action] so that [benefit].
- As a [user type], I want to [action] so that [benefit].

---

## Requirements

| ID | Requirement | Priority | Notes |
|----|------------|----------|-------|
| R1 | | Must | |
| R2 | | Must | |
| R3 | | Should | |
| R4 | | Nice | |

---

## UI Design

### Wireframe Reference

| Screen / Component | Wireframe Path |
|-------------------|----------------|
| | `design-intent/google-stitch/[product]/wireframes/...` |

### Component Inventory

_List all UI components needed, noting which already exist._

| Component | Status | Variants Used | Notes |
|-----------|--------|---------------|-------|
| `Button` | Existing | Primary, Ghost | |
| `Card` | Existing | Default | |
| `Input` | Existing | Default | |
| `Badge` | Existing | Default | |
| `Spinner` | Existing | Default | |
| `SearchInput` | Existing | Default | |
| `[NewComponent]` | New | | _Describe purpose_ |

### Styling Tokens

_Reference tokens from `docs/skrebe/10-product/design-system.md`._

| Element | Token | Value |
|---------|-------|-------|
| Background | `--background` | Main surface |
| Text | `--foreground` | Primary text |
| Accent | `--primary` | Buttons, links |
| Border | `--border` | Dividers |

---

## Data Model

_TypeScript interfaces. Follow `.papia.json` bundle schema where applicable._

```typescript
interface Example {
  id: string;
  // ...
}
```

---

## API / IPC Contract

_Depending on the package:_

### Next.js Routes (Skrebe)

| Method | Route | Request | Response |
|--------|-------|---------|----------|
| | | | |

### Electron IPC (Papia ASR)

| Channel | Direction | Payload | Response |
|---------|-----------|---------|----------|
| | | | |

### Python ZeroMQ (Inference)

| Message Type | Request | Response |
|-------------|---------|----------|
| | | |

---

## CodeMirror Integration

_If this feature touches the editor._

| Aspect | Detail |
|--------|--------|
| **Extension type** | StateField / ViewPlugin / Facet |
| **Decoration classes** | |
| **Tooltip styling** | |
| **Keyboard shortcuts** | |

---

## Edge Cases

- [ ] _What happens when...?_
- [ ] _What if the user...?_

---

## Constitution Compliance

- [ ] **Art. I (Simplicity):** Does this help someone write, fix, or share Kriolu text?
- [ ] **Art. III (Design System):** Uses only existing tokens — no raw color values
- [ ] **Art. VI (UI Quality):** Works in both light and dark mode
- [ ] **Art. VI (UI Quality):** Keyboard accessible
- [ ] **Art. VI (UI Quality):** WCAG 2.1 AA contrast ratios
- [ ] **Art. VIII/IX (Priorities):** Aligns with current priority level
- [ ] **Branding:** Community-friendly copy (per `docs/skrebe/10-product/branding.md`)

---

## Open Questions

1. _Question?_
