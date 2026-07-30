# Reuse Matrix: 024-glossary-gap-detection

| Component                     | Classification | File                          | Justification                                                  |
| ----------------------------- | -------------- | ----------------------------- | -------------------------------------------------------------- |
| `buildGlossaryDecorations()`  | ENHANCE        | `glossary-decorations.ts:61`  | Add `hasGap` field to return type                              |
| `glossaryDecoField`           | ENHANCE        | `glossary-decorations.ts:113` | Read gap flag to pick mark                                     |
| `glossaryTooltip`             | ENHANCE        | `glossary-decorations.ts:189` | Show gap indicator                                             |
| `Editor.tsx` glossary effect  | ENHANCE        | `Editor.tsx:144`              | No change needed — entries change triggers re-dispatch         |
| `SplitView.tsx`               | REUSE          | `SplitView.tsx:200`           | Already passes glossaryEntries — enriched entries flow through |
| `page.tsx` glossary flow      | ENHANCE        | `page.tsx:100,903`            | Add useMemo for gap computation                                |
| `globals.css` glossary styles | ENHANCE        | `globals.css:240`             | Add `.cm-glossary-term-gap`                                    |
| `GlossaryCheck` (text-core)   | REUSE          | `text-core/qc/glossary.ts`    | Unchanged — IssuesPanel annotations independent                |
| `useAnnotations`              | REUSE          | `useAnnotations.ts`           | Unchanged                                                      |
| `useEffectiveGlossary`        | REUSE          | `useEffectiveGlossary.ts`     | Unchanged — produces base entries                              |
| `escapeRegExp()`              | REUSE          | `glossary-decorations.ts:51`  | Same regex pattern for gap checking                            |
| Gap computation               | CREATE         | `glossary-gaps.ts` (new)      | New pure function                                              |
| Gap tests                     | CREATE         | `glossary-gaps.test.ts` (new) | New test file                                                  |
