# Wave 1+2 Context — Glossary Management

**Spec:** 022-glossary-management
**Waves:** 1 (Foundation) + 2 (Integration)
**Date:** 2026-03-12

---

## Feature Summary

UX enhancements for Skrebe's glossary management: inline term highlighting in source editor, add-to-glossary from text selection, autocomplete, and global glossary.

## Architecture Overview

Pattern-matching approach — each feature replicates existing codebase patterns (lintField for decorations, Cmd+K for selection reading).

---

## Completed Tasks

| Task | Title                                               | Status    |
| ---- | --------------------------------------------------- | --------- |
| T-01 | Expose sourceEditorRef in SplitView                 | COMPLETED |
| T-02 | Create glossary-decorations.ts module               | COMPLETED |
| T-03 | Enhance GlossaryEntryForm with pre-fill props       | COMPLETED |
| T-04 | Wire glossary highlighting into Editor + extensions | COMPLETED |
| T-05 | Add Cmd+Shift+K shortcut for add-from-selection     | COMPLETED |
| T-06 | Add glossary CSS styles                             | COMPLETED |

## Files Changed

- `packages/skrebe-web/src/lib/editor/glossary-decorations.ts` — NEW: StateEffect + data field + decoration field + tooltip + dispatch helper
- `packages/skrebe-web/src/lib/editor/extensions.ts` — Added `glossaryHighlighting` option
- `packages/skrebe-web/src/components/Editor.tsx` — Added `glossaryEntries` + `glossaryHighlighting` props, useEffect dispatch
- `packages/skrebe-web/src/components/EditorView.tsx` — Thread `sourceEditorRef` + `glossaryEntries` through
- `packages/skrebe-web/src/components/SplitView.tsx` — Added `sourceEditorRef` + `glossaryEntries` props
- `packages/skrebe-web/src/components/GlossaryEntryForm.tsx` — Added `initialSource` + `initialTarget` props
- `packages/skrebe-web/src/app/editor/[id]/page.tsx` — sourceEditorRef, Cmd+Shift+K shortcut, glossary form pre-fill state
- `packages/skrebe-web/src/app/globals.css` — .cm-glossary-term, .cm-glossary-tooltip styles

## Build Status

- TypeScript: Clean (only pre-existing e2e test errors)
- New file: `glossary-decorations.ts` (228 lines)

---

## Next Wave: Wave 3 (Autocomplete)

**2 remaining tasks:**

| Task | Title                                                              | Effort |
| ---- | ------------------------------------------------------------------ | ------ |
| T-07 | Create glossary-completion.ts and install @codemirror/autocomplete | L      |
| T-08 | Wire autocomplete into Editor and extensions                       | M      |

## Resume

```
/core:develop @arkhe/specs/022-glossary-management/
```
