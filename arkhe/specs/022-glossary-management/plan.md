# Glossary Management UX Enhancements — Implementation Plan

**Spec:** 022-glossary-management
**Created:** 2026-03-12
**Architecture:** Pattern-matching (replicate existing codebase patterns)

---

## Overview

Each glossary feature replicates a proven pattern already in the codebase: `lintField` for decorations, `Cmd+K` for selection reading, `UserWordService` for global storage. This minimizes risk and maintains architectural consistency.

---

## Technical Architecture

### Component Structure

```
glossary-decorations.ts (NEW)          glossary-completion.ts (NEW)
├── setGlossaryTerms: StateEffect      ├── buildGlossarySource(): CompletionSource
├── glossaryDataField: StateField       └── Ref-closure pattern (not Compartment)
├── glossaryDecoField: StateField
├── glossaryTooltip: hoverTooltip       useEffectiveGlossary.ts (NEW)
└── updateGlossaryTerms(): dispatch     ├── useLiveQuery merges global + per-bundle
                                        └── Override semantics: per-bundle wins

extensions.ts (ENHANCE)                SplitView.tsx (ENHANCE)
├── + glossaryHighlighting option       └── + sourceEditorRef prop
└── + glossarySource option

Editor.tsx (ENHANCE)                   page.tsx (ENHANCE)
├── + glossaryEntries prop              ├── + sourceEditorRef
├── + useEffect → dispatch updates      ├── + Cmd+Shift+K → add-from-selection
└── + glossaryTermsRef (ref-closure)    └── + useEffectiveGlossary (for GLO-004)

db.ts (ENHANCE — GLO-004 only)
└── + v3 schema: globalGlossary table
```

### Data Flow

```
bundle.glossary ──→ page.tsx ──→ SplitView ──→ Source Editor
                        │                        ├── glossaryDataField (entries)
                        │                        ├── glossaryDecoField (decorations)
                        │                        └── glossaryTooltip (hover)
                        │
                        ├──→ useAnnotations ──→ Target Editor (existing lintField)
                        │
                        └──→ SplitView ──→ Target Editor
                                           └── glossarySource (autocomplete)

[GLO-004 only]:
globalGlossary table ─┐
                      ├──→ useEffectiveGlossary ──→ replaces bundle.glossary refs
bundle.glossary ──────┘
```

### Key Files

| File                                                | Purpose                                                                             |
| --------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `skrebe-web/src/lib/editor/glossary-decorations.ts` | NEW: StateEffect + shared data field + decoration field + tooltip for source editor |
| `skrebe-web/src/lib/editor/glossary-completion.ts`  | NEW: CompletionSource factory with ref-closure pattern                              |
| `skrebe-web/src/hooks/useEffectiveGlossary.ts`      | NEW: Single useLiveQuery merging global + per-bundle glossary                       |
| `skrebe-web/src/lib/editor/extensions.ts`           | ENHANCE: Add glossaryHighlighting + glossarySource options                          |
| `skrebe-web/src/components/Editor.tsx`              | ENHANCE: Accept glossaryEntries prop, ref-closure for autocomplete                  |
| `skrebe-web/src/components/SplitView.tsx`           | ENHANCE: Expose sourceEditorRef                                                     |
| `skrebe-web/src/components/GlossaryEntryForm.tsx`   | ENHANCE: Accept initialSource/initialTarget pre-fill                                |
| `skrebe-web/src/app/editor/[id]/page.tsx`           | ENHANCE: Keyboard shortcut, sourceEditorRef, orchestration                          |
| `skrebe-web/src/lib/editor/lint-decorations.ts`     | REFERENCE: Pattern template for StateField work                                     |
| `skrebe-web/src/lib/storage/db.ts`                  | ENHANCE (GLO-004): Dexie v3 schema migration                                        |

---

## Implementation Phases

### Wave 1: FR-001 + FR-002 (Single PR)

Shared dependency: `sourceEditorRef` exposure from SplitView.

1. Expose `sourceEditorRef` in SplitView (mirrors `targetEditorRef`)
2. Create `glossary-decorations.ts` — StateEffect, data field, decoration field, tooltip
3. Wire glossary highlighting into `extensions.ts` and `Editor.tsx`
4. Add `Cmd+Shift+K` shortcut for add-from-selection in `page.tsx`
5. Enhance `GlossaryEntryForm` with pre-fill props
6. Add `.cm-glossary-term` CSS styles
7. Unit tests for `buildGlossaryDecorations` pure function

### Wave 2: FR-003 (Autocomplete)

Independent once Wave 1's extension wiring pattern is established.

1. Install `@codemirror/autocomplete`
2. Create `glossary-completion.ts` — CompletionSource factory
3. Wire via `languageData.data.of()` + `autocompletion()` in `extensions.ts`
4. Add ref-closure pattern in `Editor.tsx`
5. Add `.cm-completionIcon-glossary` CSS
6. Unit tests for CompletionSource matching

### Wave 3: FR-004 (Global Glossary) — Deferred

Higher risk due to Dexie schema migration.

1. Add `globalGlossary` table in Dexie v3 schema (re-declare ALL existing tables)
2. Create `useEffectiveGlossary` hook with single `useLiveQuery`
3. Replace `bundle.glossary` references in `page.tsx` with merged glossary
4. Add global vs. per-bundle visual distinction in GlossaryPanel
5. Integration tests with `fake-indexeddb`

---

## Dependencies & Risks

### Dependencies

- `@codemirror/autocomplete` — new package for FR-003
- `@codemirror/search` — `SearchCursor` for FR-002 term matching (verify availability)

### Risks

| Risk                                                         | Mitigation                                                                 |
| ------------------------------------------------------------ | -------------------------------------------------------------------------- |
| Dexie v3 migration drops existing tables                     | Re-declare ALL tables in `stores()` call; test with `fake-indexeddb` first |
| `Compartment.reconfigure()` closes autocomplete dropdown     | Use ref-closure pattern instead (architecture doc recommendation)          |
| Per-render StateEffect/StateField definitions break silently | Module-level singletons only (lint-decorations.ts pattern)                 |
| `SearchCursor` not available in deps                         | Verify `@codemirror/search` availability; fallback to regex with escaping  |
| Source editor perf with large glossaries                     | `map(tr.changes)` on keystrokes, full rebuild only on glossary changes     |

---

## Decision Rationale

**Selected Approach:** Pattern-matching — replicate existing codebase patterns

**Alternatives Considered:**

1. Generalize `lintField` for both editors — rejected (risky refactor, regression risk on existing target decorations)
2. Compartment-based autocomplete — rejected (documented CM6 bug closes dropdown on reconfigure)
3. Separate hooks + useMemo for global merge — rejected (double renders, intermediate states)

**Key Factors:**

- Architecture guide already provides exhaustive analysis of each decision
- Every CREATE component follows a proven pattern from the same codebase
- Low regression risk: new modules, not modifications to existing decoration logic
- Extensibility: `languageData` registration allows future TM/knowledge graph sources
