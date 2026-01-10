# Development Constitution

## Preamble

This constitution establishes the core principles guiding all development on the Papia Studio project. These principles ensure consistency, quality, and maintainability across the monorepo.

**Suite:** Papia Studio — Tools for Cape Verdean Kriolu language preservation

**Modules:**
- **Papia ASR** — "Speak Kriolu. Get text." (Offline speech recognition)
- **Skrebe** — "Write Kriolu." (English → Kriolu Markdown translation editor)

---

## Article I: Simplicity

**The right amount of complexity is the minimum needed for the current task.**

### Design Philosophy

**Obsidian Light + Linear** — A minimal, distraction-free editor that feels native to markdown workflows.

| Principle | Description |
|-----------|-------------|
| **Content-first** | UI fades into background; text is the hero |
| **Keyboard-native** | Every action accessible via keyboard |
| **Minimal chrome** | Reduce visual noise; fewer borders, subtle shadows |
| **Density control** | Hierarchy through spacing, not decoration |
| **Cohesive transitions** | Smooth, purposeful animations |

### Priorities

1. **Content-first, utility over novelty** - Every feature serves a clear purpose; text is the hero
2. **Keyboard navigation** - Power users expect fast, keyboard-driven interactions
3. **Consistent patterns** - Use established patterns that team members recognize
4. **Progressive complexity** - Simple tasks should be simple; advanced features available but not intrusive

### Prohibited Practices

- Adding features not explicitly requested
- Refactoring code adjacent to changes
- Creating abstractions for single-use cases
- Adding "just in case" error handling for impossible scenarios
- Over-documenting obvious code

---

## Article II: Framework Standards

### React 19 + TypeScript

**Components:**
- Functional components with hooks only
- Hooks for state: `useState`, `useCallback`, `useEffect`, `useMemo`
- TypeScript strict mode enabled - no `any` types without explicit justification
- Props interfaces defined for all components

**Patterns:**
```typescript
// Preferred: Named exports with explicit typing
export function TranscriptionPanel({ audioPath }: TranscriptionPanelProps) {
  const [state, setState] = useState<TranscriptionState>('idle');
  // ...
}

// Avoid: Default exports, implicit any
export default function(props) { ... }
```

### Electron Desktop (packages/desktop)

- IPC communication via `window.api` bridge (defined in preload)
- Main process spawns Python sidecar for inference
- Use `electron-vite` build tooling
- Platform-aware code guarded by `process.platform`

### Next.js 15 Web (packages/skrebe-web)

- `'use client'` directive for interactive components
- Server components for data fetching and static content
- App Router patterns (`app/` directory)
- Path alias: `@/*` maps to `src/*`

### Shared Code (packages/text-core)

- Pure TypeScript utilities (no React, no DOM)
- Must build (`pnpm build:core`) before dependent packages
- Export types and functions for cross-package use

---

## Article III: Design System

### Skrebe Design System

Based on **Obsidian Light + Linear** aesthetic. Uses `oklch()` colors for perceptual uniformity. Supports runtime light/dark theme switching.

**Reference:** Full design system at `docs/skrebe/10-product/design-system.md`

### Color System (OKLCH)

Colors use `oklch()` for perceptual uniformity. Each semantic color has a paired foreground for accessible contrast.

**Core Tokens:**
| Token | Light | Dark | Usage |
|-------|-------|------|-------|
| `--background` | white | near-black | Main content area |
| `--background-secondary` | #fafafa | #2a2a2a | Sidebar, panels |
| `--foreground` | near-black | near-white | Primary text |
| `--foreground-muted` | #6b7280 | #a3a3a3 | Secondary text |
| `--primary` | #2563eb | #3b82f6 | Buttons, links, accents |
| `--primary-muted` | #dbeafe | dark blue | Tag backgrounds |
| `--border` | #e5e7eb | #3a3a3a | Card borders, dividers |
| `--ring` | blue | blue | Focus indicators |

**Semantic Colors:**
| Token | Usage |
|-------|-------|
| `--success` | Saved state, success messages |
| `--warning` | Caution states |
| `--destructive` | Errors, delete actions |

### Typography

**Font Stacks:**
```css
--font-sans: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
--font-mono: "JetBrains Mono", "SF Mono", Monaco, "Cascadia Code", monospace;
```

**Type Scale:**
| Token | Size | Weight | Usage |
|-------|------|--------|-------|
| `--text-xs` | 12px | 400 | Labels, metadata |
| `--text-sm` | 14px | 400 | Secondary text |
| `--text-base` | 16px | 400 | Body text |
| `--text-lg` | 18px | 500 | Section titles |
| `--text-xl` | 20px | 600 | Page titles |

### Spacing

4px unit scale for precise alignment:
| Token | Value | Usage |
|-------|-------|-------|
| `--space-2` | 8px | Button padding-y, inline gaps |
| `--space-3` | 12px | Button padding-x, list gaps |
| `--space-4` | 16px | Card padding, section gaps |
| `--space-6` | 24px | Page padding |

### Component Patterns

**Button (Primary):**
```html
<button class="bg-primary text-primary-foreground hover:bg-primary-hover
               px-4 py-2 rounded-md font-medium transition-colors">
```

**Button (Secondary):**
```html
<button class="bg-secondary text-secondary-foreground border border-border
               hover:bg-background-tertiary px-4 py-2 rounded-md font-medium">
```

**Card:**
```html
<div class="bg-card text-card-foreground border border-border rounded-lg p-4 shadow-sm">
```

**Focus States:**
```css
:focus-visible {
  @apply outline-none ring-2 ring-ring ring-offset-2 ring-offset-background;
}
```

### Motion

| Property | Duration | Easing |
|----------|----------|--------|
| Colors | 150ms | ease |
| Transform | 200ms | ease-out |
| Opacity | 200ms | ease |

### Accessibility

- **Contrast:** Normal text 4.5:1, Large text 3:1, UI components 3:1
- **Focus:** All interactive elements must have visible focus states
- **Keyboard:** Tab order follows visual flow; Escape closes modals
- **Semantic HTML:** Use `button`, `nav`, `main`, `article`; add `aria-label` to icon-only buttons

### Papia Desktop (Legacy Theme)

The desktop app uses a dark-only glass-morphism theme:

| Token | Value | Usage |
|-------|-------|-------|
| `--color-primary` | `#4fc3f7` | Interactive elements |
| `--color-navy-dark` | `#1a1a2e` | Background base |
| `--color-recording` | `#ef5350` | Recording state |
| `--color-transcribing` | `#ffb74d` | Transcribing state |
| `--color-glass` | `rgba(255,255,255,0.05)` | Glass backgrounds |

### Icons
- Inline SVG elements (no icon library)
- Match text color using `currentColor`

---

## Article IV: Code Quality

### TypeScript
- Strict mode enabled in all packages
- No implicit `any` - use explicit types
- Prefer interfaces over type aliases for object shapes
- Use discriminated unions for state machines

### Linting
- ESLint for TypeScript/JavaScript
- Ruff for Python (rules: E, F, I, UP, B, SIM)
- Run `pnpm lint` before committing

### Testing
- pytest for Python packages
- Run `pnpm test` to execute test suite

---

## Article V: Monorepo Workflow

### Package Managers
- **pnpm**: JavaScript/TypeScript packages
- **uv**: Python packages (workspace in root `pyproject.toml`)

### Build Order
1. `pnpm build:core` - Build shared TypeScript utilities
2. `pnpm build` or `pnpm build:web` - Build applications

### Development
```bash
pnpm dev      # Electron desktop app
pnpm dev:web  # Next.js web app (port 3001)
```

---

## Article VI: Communication Flow

```
React UI <--IPC--> Electron Main <--ZeroMQ TCP:5555--> Python Inference Server
```

- Electron main process manages Python sidecar lifecycle
- ZeroMQ request-reply pattern for transcription requests
- Portuguese (`pt`) language token for Kriolu (closest available)

---

## Article VII: Security

- Never commit secrets or credentials
- Validate user input at system boundaries
- Sanitize file paths in Electron IPC handlers
- Use HTTPS for any external API calls

---

## Article VIII: Skrebe Product Priorities

**The Markdown Editor is the center of the workflow.**

### Priority Framework

**Priority 0: Unblock the workflow**
- Paste/import English → generate Kriolu → edit Markdown → export
- If this loop isn't frictionless, nothing else matters

**Priority 1: Prevent costly errors**
- Markdown safety (AST-based so suggestions don't break formatting)
- Numbers / links / names preservation checks

**Priority 2: Consistency (ALUPEC + terminology)**
- ALUPEC linter + auto-fix
- Glossary enforcement (must-use / avoid)

**Priority 3: Make review faster**
- Segment approvals
- Diffs / history
- Quick alternatives (2–3 candidates max)

**Priority 4: Measurement + learning loop**
- Save (English, draft, edits, approved) + error tags
- Minimal eval harness

### Community-Friendly Copy

Use warm, simple words in UI:
- "Translate" → **"Make a draft"**
- "Regenerate" → **"Try another version"**
- "Run checks" → **"Check my Kriolu"**
- "Export" → **"Save & share"**
- "Glossary" → **"Word list"**

Avoid enterprise words: compliance, workflow, governance.

---

## Amendments

This constitution may be amended as the project evolves. Document significant changes here with date and rationale.

| Date | Amendment |
|------|-----------|
| 2026-01-09 | Initial constitution established |
| 2026-01-09 | Added Skrebe design system (OKLCH, Tailwind v4), product priorities, and community-friendly copy guidelines |
| 2026-01-10 | Updated branding to reflect Papia Studio suite structure |
