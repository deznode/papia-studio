# Implementation Plan: [Feature Name]

## Metadata

| Field | Value |
|-------|-------|
| **Spec** | `design-intent/specs/NNN-slug/feature-spec.md` |
| **Date** | YYYY-MM-DD |
| **Status** | Draft / Approved / In Progress / Complete |

---

## File Changes

### New Files

| File | Package | Purpose |
|------|---------|---------|
| | `packages/skrebe-web` | |

### Modified Files

| File | Package | Change |
|------|---------|--------|
| | | |

### Deleted Files

| File | Package | Reason |
|------|---------|--------|
| | | |

---

## Implementation Phases

### Phase 1: [Name]

_Description of what this phase accomplishes._

1. [ ] Step
2. [ ] Step
3. [ ] Step

### Phase 2: [Name]

1. [ ] Step
2. [ ] Step

---

## Tailwind v4 Tokens Used

_All styling must reference tokens from `@theme inline` in `globals.css`._

| Token | Usage in This Feature |
|-------|-----------------------|
| `--color-background` | |
| `--color-foreground` | |
| `--color-primary` | |
| `--color-border` | |

### Dark Mode Verification

- [ ] All new components render correctly with `.dark` class
- [ ] No hardcoded `oklch()` values — all via CSS custom properties
- [ ] Contrast ratios verified in both modes

---

## Dependencies & Build Order

_Check all that apply._

- [ ] `pnpm build:core` required (text-core changes)
- [ ] New npm dependency: `package@version`
- [ ] New Python dependency (add to `pyproject.toml`)
- [ ] Database migration (IndexedDB/Dexie schema change)

**Build sequence:**
```bash
# If text-core modified:
pnpm build:core

# Then:
pnpm dev:web    # or pnpm dev for Electron
```

---

## Testing Plan

### Automated

| Test | Type | Command |
|------|------|---------|
| | Unit (pytest) | `pnpm test` |
| | Lint | `pnpm lint` |

### Manual Verification

- [ ] Feature works as specified in feature-spec.md
- [ ] Light mode rendering correct
- [ ] Dark mode rendering correct
- [ ] Keyboard navigation works
- [ ] CodeMirror decorations render (if applicable)
- [ ] No console errors

---

## Copy Review

_Per `docs/skrebe/10-product/branding.md`:_

- [ ] All user-facing text uses community-friendly tone
- [ ] Short verbs: Talk, Write, Fix, Share
- [ ] No enterprise language: compliance, workflow, governance
- [ ] ALUPEC framed as stewardship ("Check my Kriolu"), not enforcement

---

## Constitution Compliance

- [ ] **Art. I (Simplicity):** No over-engineering. Builds for current task only.
- [ ] **Art. II (Frameworks):** Uses approved stack (Next.js 15, React 19, Tailwind v4, CodeMirror 6)
- [ ] **Art. III (Design System):** All components use existing tokens
- [ ] **Art. IV (Code Quality):** Passes lint and type checks
- [ ] **Art. V (Monorepo):** Correct build order followed
- [ ] **Art. VI (UI Quality):** Light/dark mode, keyboard, accessibility
- [ ] **Art. VII (Security):** No secrets, IPC paths sanitized

---

## Rollback Plan

_How to revert if something goes wrong._

---

## Notes

_Any additional context for the implementer._
