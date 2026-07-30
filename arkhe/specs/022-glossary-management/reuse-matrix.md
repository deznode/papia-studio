# Reuse Matrix — Glossary Management

**Spec:** 022-glossary-management
**Date:** 2026-03-12

---

## Classifications

### REUSE (Use as-is)

| Component                       | File                                          | Notes                                                           |
| ------------------------------- | --------------------------------------------- | --------------------------------------------------------------- |
| `GlossaryEntry` type            | `text-core/src/glossary.ts:17-35`             | Canonical type with id, source, targets, policy, context, notes |
| `GlossaryCheck` QC              | `text-core/src/qc/glossary.ts`                | Full must/should/avoid policy enforcement                       |
| `CheckPipeline`                 | `text-core/src/qc/pipeline.ts`                | Annotation pipeline — no changes needed                         |
| `GlossaryPanel`                 | `skrebe-web/src/components/GlossaryPanel.tsx` | Fully built sidebar with CRUD callbacks                         |
| Glossary CRUD orchestration     | `page.tsx:389-491`                            | All handlers (add/edit/delete/import/export) implemented        |
| CSV/JSON import/export          | `skrebe-web/src/lib/storage/glossary-io.ts`   | Pure functions, already tested                                  |
| `DocumentBundle.glossary` field | `text-core/src/bundle/types.ts:34`            | Optional array on bundle                                        |

### ENHANCE (Extend existing)

| Component                | File                    | What to add                                                   | Story            |
| ------------------------ | ----------------------- | ------------------------------------------------------------- | ---------------- |
| Keyboard handler         | `page.tsx:624-722`      | New shortcut for add-from-selection                           | GLO-002          |
| `GlossaryEntryForm`      | `GlossaryEntryForm.tsx` | Accept `initialSource`/`initialTarget` pre-fill props         | GLO-002          |
| `SplitView`              | `SplitView.tsx`         | Expose `sourceEditorRef` (mirror `targetEditorRef` pattern)   | GLO-001, GLO-002 |
| `createEditorExtensions` | `extensions.ts`         | Add `glossaryHighlighting` and `glossarySource` options       | GLO-001, GLO-003 |
| `Editor` component       | `Editor.tsx`            | Accept `glossaryEntries` prop, dispatch updates               | GLO-001, GLO-003 |
| `useAnnotations`         | `useAnnotations.ts`     | Accept merged glossary (bundle + global) — no internal change | GLO-004          |

### CREATE (Build new)

| Component                       | Justification                                                                                                              | Story   |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ------- |
| `glossary-decorations.ts`       | Source editor needs its own StateField — `lintField` is target-only and semantically different (violations vs. highlights) | GLO-001 |
| `glossary-completion.ts`        | `@codemirror/autocomplete` not installed; new CompletionSource factory needed                                              | GLO-003 |
| `useEffectiveGlossary.ts`       | New hook merging global + per-bundle glossary via single `useLiveQuery`                                                    | GLO-004 |
| Dexie v3 `globalGlossary` table | No standalone glossary table exists; bundle-embedded storage doesn't support cross-bundle sharing                          | GLO-004 |

---

## Integration Points

| Source                 | Target                    | Connection                                          |
| ---------------------- | ------------------------- | --------------------------------------------------- |
| `bundle.glossary`      | `useAnnotations`          | Glossary entries → QC pipeline → target annotations |
| `bundle.glossary`      | `glossary-decorations.ts` | Glossary entries → source editor highlights (NEW)   |
| `bundle.glossary`      | `glossary-completion.ts`  | Glossary entries → target autocomplete (NEW)        |
| `globalGlossary` table | `useEffectiveGlossary`    | Global entries merged with per-bundle (NEW)         |
| `useEffectiveGlossary` | `page.tsx`                | Replaces direct `bundle.glossary` references (NEW)  |
| Editor selection       | `GlossaryEntryForm`       | Selected text → pre-filled form (NEW)               |

---

## Key Observations

1. **`Cmd+Shift+K` conflict**: Currently mapped to "run quality checks" but quality checks already run on save. Good candidate for repurposing to "add to glossary".
2. **Source editor has zero decorations**: `glossary-decorations.ts` would be the first extension added to the source pane.
3. **`lint-decorations.ts` is the template**: All new StateField work should follow its StateEffect → StateField → RangeSetBuilder → dispatch helper pattern exactly.
4. **No `@codemirror/search` installed**: GLO-001 architecture doc recommends `SearchCursor` — need to verify if it's available via existing deps or needs explicit install.
