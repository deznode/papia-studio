# Reuse Matrix: 011-review-log-approvals

## Classifications

| Area                               | Action  | File                                                  | Justification                                              |
| ---------------------------------- | ------- | ----------------------------------------------------- | ---------------------------------------------------------- |
| ReviewEvent types                  | REUSE   | `text-core/src/bundle/types.ts:97-122`                | Schema complete with all 6 event types + `segmentId` field |
| addReviewEvent helper              | REUSE   | `skrebe-web/src/lib/storage/bundles.ts:101-116`       | Immutable append with auto-id/timestamp                    |
| handleReviewEvent callback         | REUSE   | `skrebe-web/src/app/editor/[id]/page.tsx:276-281`     | Already wired in editor page                               |
| Panel component structure          | REUSE   | `skrebe-web/src/components/VersionHistoryPanel.tsx`   | Aside w-80, header/content/footer pattern                  |
| Row component structure            | REUSE   | `skrebe-web/src/components/VersionRow.tsx`            | Dot + label + timestamp + hover actions                    |
| Filter tabs pattern                | REUSE   | `skrebe-web/src/components/IssuesPanel.tsx:66-100`    | Severity filter tabs                                       |
| RightPanel toggle system           | REUSE   | `skrebe-web/src/app/editor/[id]/page.tsx:39`          | Mutual exclusivity union type                              |
| Keyboard shortcut pattern          | REUSE   | `skrebe-web/src/app/editor/[id]/page.tsx:460-535`     | useEffect keydown handler                                  |
| Time formatting utility            | REUSE   | `skrebe-web/src/components/VersionRow.tsx:22-35`      | formatRelativeTime function                                |
| Segment type schema                | REUSE   | `text-core/src/bundle/types.ts:71-92`                 | Segment + SegmentStatus already defined                    |
| CodeMirror StateField pattern      | REUSE   | `skrebe-web/src/lib/editor/lint-decorations.ts:49-71` | lintField as template for segmentField                     |
| Extension registration             | REUSE   | `skrebe-web/src/lib/editor/extensions.ts:67-76`       | Conditional extension push pattern                         |
| Editor prop threading              | REUSE   | `skrebe-web/src/components/Editor.tsx`                | linting/annotations as pattern for segments                |
| useReviewLog hook                  | CREATE  | new file                                              | Follows useVersionHistory pattern                          |
| ReviewLogPanel + Toggle            | CREATE  | new file                                              | Follows VersionHistoryPanel pattern                        |
| ReviewEventRow                     | CREATE  | new file                                              | Follows VersionRow pattern                                 |
| deriveSegments / reconcileSegments | CREATE  | `text-core/src/bundle/segments.ts`                    | Pure functions, no existing equivalent                     |
| useSegments hook                   | CREATE  | new file                                              | Follows useVersionHistory pattern                          |
| Segment decorations extension      | CREATE  | `skrebe-web/src/lib/editor/segment-decorations.ts`    | Follows lintField pattern                                  |
| IssueRow dismiss button            | ENHANCE | `skrebe-web/src/components/IssueRow.tsx`              | Add onDismiss prop + X button                              |
| IssuesPanel dismiss handler        | ENHANCE | `skrebe-web/src/components/IssuesPanel.tsx`           | Pass onDismissAnnotation through                           |
| Editor.tsx segment props           | ENHANCE | `skrebe-web/src/components/Editor.tsx`                | Add segments/segmentData props                             |
| SplitView segment pass-through     | ENHANCE | `skrebe-web/src/components/SplitView.tsx`             | Pass segmentData to target Editor                          |
| EditorView segment pass-through    | ENHANCE | `skrebe-web/src/components/EditorView.tsx`            | Pass segmentData through                                   |
| globals.css segment CSS            | ENHANCE | `skrebe-web/src/app/globals.css`                      | Add .cm-segment-\* border classes                          |

## Summary

- **REUSE**: 14 items (existing infrastructure used as-is)
- **ENHANCE**: 6 items (small additions to existing files)
- **CREATE**: 6 items (new files following established patterns)

**Overall**: ~80% reuse of existing patterns. All CREATE items follow established codebase conventions.
