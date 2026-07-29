# Implementation Plan: Trust Guards

**Branch**: `001-trust-guards` | **Date**: 2026-01-10 | **Spec**: [spec.md](spec.md)
**Input**: Feature specification from `/specs/001-trust-guards/spec.md`

## Summary

Add quality enforcement to Skrebe through lint-driven inline highlights and annotations. The system will validate Kriolu text against ALUPEC orthography rules, preserve critical content (numbers, URLs, emails), enforce glossary policies, and display issues via CodeMirror decorations with tooltips and a collapsible sidebar panel.

## Technical Context

**Language/Version**: TypeScript (strict mode), Next.js (latest)
**Primary Dependencies**: CodeMirror 6, @papia/text-core, Dexie (IndexedDB)
**Storage**: IndexedDB via Dexie (annotations are ephemeral, not persisted)
**Testing**: Manual testing for MVP (prototype-first per constitution)
**Target Platform**: Web browser (desktop viewport 1440x900)
**Project Type**: Monorepo with shared packages
**Performance Goals**: <100ms editor input latency with checks active, visual feedback within 1 second
**Constraints**: All checks run locally (offline-capable), never block keyboard input
**Scale/Scope**: 30-50 ALUPEC rules, single-document scope

## Constitution Check

_GATE: Must pass before Phase 0 research. Re-check after Phase 1 design._

| Principle                           | Status | Notes                                                  |
| ----------------------------------- | ------ | ------------------------------------------------------ |
| I. Prototype-First                  | PASS   | MVP focuses on working implementation, tests deferred  |
| II. Monorepo Discipline             | PASS   | QC code in text-core, UI in skrebe-web                 |
| III. Technology Stack Lock          | PASS   | Uses locked stack (CodeMirror 6, Next.js, Tailwind 4)  |
| IV. Local-First & Privacy           | PASS   | All checks run locally, no network calls               |
| V. Simplicity & Pragmatism          | PASS   | Minimal abstractions, pattern-based rules              |
| VI. UI/UX Design Philosophy         | PASS   | Obsidian Light + Linear aesthetic, keyboard accessible |
| VII. Community-First Voice          | PASS   | "Check my Kriolu" button per constitution example      |
| VIII. Translation Quality Standards | PASS   | Core implementation of this principle                  |

## Project Structure

### Documentation (this feature)

```text
specs/001-trust-guards/
├── plan.md              # This file (/speckit.plan command output)
├── research.md          # Phase 0 output (/speckit.plan command)
├── data-model.md        # Phase 1 output (/speckit.plan command)
├── quickstart.md        # Phase 1 output (/speckit.plan command)
├── contracts/           # Phase 1 output (/speckit.plan command)
└── tasks.md             # Phase 2 output (/speckit.tasks command - NOT created by /speckit.plan)
```

### Source Code (repository root)

```text
packages/text-core/src/
├── qc/                          # Quality checks module
│   ├── index.ts                 # Re-exports
│   ├── types.ts                 # Check, CheckResult, CheckContext
│   ├── pipeline.ts              # CheckPipeline orchestrator
│   ├── preservation.ts          # Numbers, URLs, emails, dates, IDs check
│   └── glossary.ts              # Must/should/avoid enforcement
├── alupec/                      # ALUPEC linting module
│   ├── index.ts                 # Re-exports
│   ├── types.ts                 # Rule, RuleResult interfaces
│   ├── linter.ts                # Main linter class
│   └── rules/                   # Individual rule files
│       ├── forbidden-chars.ts   # ç, ã, õ detection
│       ├── digraphs.ts          # dj, nh, lh, tx enforcement
│       ├── calques.ts           # mas→ma, porkê→pamodi
│       └── function-words.ts    # e/i, pa/pra, na/n', ku/k', di/d'
└── annotations.ts               # Extended annotation types (modify existing)

packages/skrebe-web/src/
├── lib/editor/
│   └── lint-decorations.ts      # CodeMirror decoration extension
├── components/
│   ├── IssuesPanel.tsx          # Collapsible sidebar
│   ├── IssueRow.tsx             # Single issue list item
│   ├── IssuesBadge.tsx          # Count badge (errors/warnings)
│   └── AnnotationTooltip.tsx    # Hover popover
└── hooks/
    └── useAnnotations.ts        # Linting hook with debounce
```

**Structure Decision**: Monorepo with shared `text-core` package for business logic (QC checks, ALUPEC linter) and `skrebe-web` for UI components. This follows existing patterns and maintains package boundaries per constitution.

## Complexity Tracking

> No constitution violations requiring justification.

## Implementation Phases

### Phase 1: Core Types & Infrastructure (text-core)

1. **Extend Annotation types** in `annotations.ts`:
   - Add `severity: 'error' | 'warning' | 'info'`
   - Add `rule_id: string` for tracing
   - Add `range: { side: 'source' | 'target', start: number, end: number }`
   - Add `data.expected?: string` and `data.found?: string` for autofixes

2. **Create Check interface** in `qc/types.ts`:

   ```typescript
   interface Check {
     id: string;
     name: string;
     run(text: string, context: CheckContext): Annotation[];
   }

   interface CheckContext {
     source: string;
     target: string;
     glossary?: Glossary;
   }
   ```

3. **Implement CheckPipeline** in `qc/pipeline.ts`:
   - Register multiple checks
   - Run all checks and aggregate annotations
   - Handle overlapping annotations (highest severity wins)

4. **Implement Preservation check** in `qc/preservation.ts`:
   - Extract numbers, URLs, emails from source
   - Verify presence in target
   - Return info-level annotations for missing items

### Phase 2: ALUPEC Linter (text-core)

1. **Define Rule interface** in `alupec/types.ts`:

   ```typescript
   interface Rule {
     id: string;
     name: string;
     severity: "error" | "warning" | "info";
     check(text: string): RuleResult[];
     autofix?(text: string, result: RuleResult): string;
   }
   ```

2. **Implement priority rules** (10-15 for MVP):
   - `forbidden-chars.ts`: Detect ç, ã, õ, wrong accents
   - `digraphs.ts`: Enforce dj, nh, lh, tx over j, n, li, ch
   - `calques.ts`: Flag mas→ma, porkê→pamodi, etc.

3. **Create Linter class** in `alupec/linter.ts`:
   - Register rules
   - Run rules and convert to Annotations
   - Support autofix application

### Phase 3: CodeMirror Integration (skrebe-web)

1. **Create decoration extension** in `lint-decorations.ts`:

   ```typescript
   const errorMark = Decoration.mark({ class: "cm-lint-error" });
   const warningMark = Decoration.mark({ class: "cm-lint-warning" });
   const infoMark = Decoration.mark({ class: "cm-lint-info" });
   ```

2. **Add CSS classes** to `globals.css`:

   ```css
   .cm-lint-error {
     text-decoration: underline wavy var(--destructive);
     background: oklch(0.577 0.245 27 / 0.05);
   }
   .cm-lint-warning {
     text-decoration: underline wavy var(--warning);
     background: oklch(0.679 0.181 68 / 0.05);
   }
   .cm-lint-info {
     border-bottom: 2px dotted var(--primary);
   }
   ```

3. **Implement useAnnotations hook**:
   - Debounce text changes (300-500ms)
   - Run CheckPipeline in requestIdleCallback
   - Return annotations for decoration and UI display

### Phase 4: Tooltip & Sidebar UI (skrebe-web)

1. **Create AnnotationTooltip component**:
   - Use CodeMirror's hoverTooltip extension
   - Display: severity icon, rule type, message, suggestion
   - "Apply fix" action when autofix available

2. **Create IssuesPanel component**:
   - Collapsible sidebar (collapsed by default)
   - Header with count badge and collapse toggle
   - Filter tabs: All | Errors | Warnings | Info
   - Issue list with click-to-navigate

3. **Create IssueRow and IssuesBadge components**:
   - Compact 40px rows with severity dot
   - Badge shows colored count based on highest severity

4. **Integrate into editor layout**:
   - Add "Check my Kriolu" button to header
   - Add IssuesPanel as third column (20% width when expanded)

## Wireframe Reference

UI components reference wireframes in `design-intent/google-stitch/skrebe-trust-guards/`:

| Component                       | Wireframe                                     |
| ------------------------------- | --------------------------------------------- |
| Editor with Issues Panel Layout | `wireframes/editor_with_issues_panel_layout/` |
| Editor with Inline Highlights   | `wireframes/editor_with_inline_highlights/`   |
| Annotation Tooltip              | `wireframes/annotation_tooltip_component/`    |
| Issues Panel Sidebar            | `wireframes/issues_panel_sidebar_component/`  |
| Issue Row                       | `wireframes/issue_row_component/`             |
| Issues Count Badge              | `wireframes/issues_count_badge_component/`    |

## Verification

1. **Type text with ALUPEC violations** → Red underlines appear
2. **Type warnings (mas instead of ma)** → Amber underlines appear
3. **Hover over highlight** → Tooltip shows rule and suggestion
4. **Click "Apply fix"** → Text replaced, highlight clears
5. **Open issues panel** → All issues listed with correct counts
6. **Click issue row** → Editor scrolls to location
7. **Filter by severity** → List updates correctly
8. **Correct all issues** → Empty state shows "No issues found"
9. **Type quickly** → No input lag (checks debounced)

## Files to Create/Modify

**Create:**

- `packages/text-core/src/qc/index.ts`
- `packages/text-core/src/qc/types.ts`
- `packages/text-core/src/qc/pipeline.ts`
- `packages/text-core/src/qc/preservation.ts`
- `packages/text-core/src/qc/glossary.ts`
- `packages/text-core/src/alupec/index.ts`
- `packages/text-core/src/alupec/types.ts`
- `packages/text-core/src/alupec/linter.ts`
- `packages/text-core/src/alupec/rules/forbidden-chars.ts`
- `packages/text-core/src/alupec/rules/digraphs.ts`
- `packages/text-core/src/alupec/rules/calques.ts`
- `packages/text-core/src/alupec/rules/function-words.ts`
- `packages/text-core/src/__fixtures__/test-violations.md`
- `packages/skrebe-web/src/lib/editor/lint-decorations.ts`
- `packages/skrebe-web/src/components/IssuesPanel.tsx`
- `packages/skrebe-web/src/components/IssueRow.tsx`
- `packages/skrebe-web/src/components/IssuesBadge.tsx`
- `packages/skrebe-web/src/components/AnnotationTooltip.tsx`
- `packages/skrebe-web/src/hooks/useAnnotations.ts`

**Modify:**

- `packages/text-core/src/annotations.ts` (extend types)
- `packages/text-core/src/index.ts` (add exports)
- `packages/skrebe-web/src/globals.css` (add lint decoration styles)
- `packages/skrebe-web/src/lib/editor/extensions.ts` (add lint decorations)
- `packages/skrebe-web/src/components/SplitView.tsx` (add issues panel)
- `packages/skrebe-web/src/app/editor/[id]/page.tsx` (add "Check my Kriolu" button)
