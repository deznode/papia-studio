# Spec 070 pre-audit — user-facing strings in the Skrebe editor vertical

**Total: 649 strings across 86 files** (166 files reachable from the editor entry points; 80 carry no copy).

Derived by walking the import graph from `skrebe/page.tsx`, `skrebe/SkrebeApp.tsx`, `editor/[id]/page.tsx`, and `(app)/layout.tsx`, then extracting JSX text, copy-bearing JSX attributes, and non-JSX string literals with CSS values, Dexie index specs, DOMException names, key names, and brand nouns filtered out.

## By area

| Area                       | Strings | Files |
| -------------------------- | ------: | ----: |
| Editor & panels            |     310 |    34 |
| Dictionary/Glossary modals |      87 |     3 |
| Proofread                  |      67 |     7 |
| lib / hooks                |      64 |    19 |
| Route pages                |      55 |     3 |
| Storage                    |      40 |    10 |
| Sidebar                    |      17 |     3 |
| ui primitives              |       9 |     7 |

## By file

| File                                                | JSX | non-JSX | Total |
| --------------------------------------------------- | --: | ------: | ----: |
| `src/app/[locale]/(app)/editor/[id]/page.tsx`       |  20 |      21 |    41 |
| `src/components/Dictionary/GlossaryEntryModal.tsx`  |  16 |      19 |    35 |
| `src/components/TranslationMemoryPanel.tsx`         |  27 |       2 |    29 |
| `src/components/Dictionary/WordEntryModal.tsx`      |  17 |      12 |    29 |
| `src/components/Header.tsx`                         |  25 |       2 |    27 |
| `src/components/SplitView.tsx`                      |  20 |       4 |    24 |
| `src/lib/dictionary-constants.ts`                   |   0 |      23 |    23 |
| `src/components/storage/MigrationPrompt.tsx`        |  17 |       4 |    21 |
| `src/components/ReviewEventRow.tsx`                 |   2 |      18 |    20 |
| `src/lib/proofread/rule-labels.ts`                  |   0 |      20 |    20 |
| `src/components/WordListPanel.tsx`                  |  15 |       3 |    18 |
| `src/components/UserMenu.tsx`                       |  14 |       3 |    17 |
| `src/components/GlossaryPanel.tsx`                  |  13 |       4 |    17 |
| `src/components/Home.tsx`                           |  15 |       0 |    15 |
| `src/components/proofread/ProposalRail.tsx`         |  12 |       3 |    15 |
| `src/components/StartChooser.tsx`                   |   5 |       8 |    13 |
| `src/lib/editor/panel-companions.ts`                |   0 |      13 |    13 |
| `src/components/VersionHistoryPanel.tsx`            |  11 |       1 |    12 |
| `src/components/MobileTabBar.tsx`                   |   5 |       7 |    12 |
| `src/components/Sidebar.tsx`                        |  11 |       0 |    11 |
| `src/components/proofread/ProofreadToolbar.tsx`     |  11 |       0 |    11 |
| `src/components/AnnotationTooltip.tsx`              |   3 |       8 |    11 |
| `src/components/IssueRow.tsx`                       |  10 |       0 |    10 |
| `src/components/VersionRow.tsx`                     |   6 |       4 |    10 |
| `src/components/IssuesPanel.tsx`                    |   5 |       4 |     9 |
| `src/components/ReviewLogPanel.tsx`                 |   2 |       7 |     9 |
| `src/components/proofread/ProposalCard.tsx`         |   8 |       0 |     8 |
| `src/components/EditorView.tsx`                     |   6 |       2 |     8 |
| `src/lib/settings/types.ts`                         |   0 |       8 |     8 |
| `src/components/PanelIconStrip.tsx`                 |   0 |       8 |     8 |
| `src/components/proofread/mobile/ProposalSheet.tsx` |   7 |       0 |     7 |
| `src/components/storage/StorageBar.tsx`             |   7 |       0 |     7 |
| `src/app/[locale]/(app)/skrebe/SkrebeApp.tsx`       |   1 |       6 |     7 |
| `src/lib/editor/proofread-overlay.ts`               |   0 |       7 |     7 |
| `src/app/[locale]/(app)/skrebe/page.tsx`            |   0 |       7 |     7 |
| `src/components/ImportScopeDialog.tsx`              |   6 |       0 |     6 |
| `src/components/AlternativesPopover.tsx`            |   3 |       3 |     6 |
| `src/components/RestoreDialog.tsx`                  |   4 |       1 |     5 |
| `src/components/proofread/ProofreadPopover.tsx`     |   4 |       1 |     5 |
| `src/lib/storage/fs-adapter.ts`                     |   0 |       5 |     5 |
| `src/lib/nav-items.ts`                              |   0 |       5 |     5 |
| `src/lib/sidebar-nav-items.tsx`                     |   0 |       5 |     5 |
| `src/components/BrandChip.tsx`                      |   4 |       0 |     4 |
| `src/lib/editor/glossary-decorations.ts`            |   0 |       4 |     4 |
| `src/components/OpenBesideChooser.tsx`              |   3 |       0 |     3 |
| `src/components/sidebar/FileTree.tsx`               |   3 |       0 |     3 |
| `src/components/sidebar/BundleList.tsx`             |   2 |       1 |     3 |
| `src/lib/editor/tm-gutter.ts`                       |   0 |       3 |     3 |
| `src/lib/rate-limit-headers.ts`                     |   0 |       3 |     3 |
| `src/components/ModeConvertMenu.tsx`                |   2 |       0 |     2 |
| `src/components/PanelSplitButton.tsx`               |   2 |       0 |     2 |
| `src/components/ui/ConfirmDialog.tsx`               |   1 |       1 |     2 |
| `src/lib/editor/extensions.ts`                      |   0 |       2 |     2 |
| `src/services/proofreadService.ts`                  |   0 |       2 |     2 |
| `src/components/ui/ChipInput.tsx`                   |   0 |       2 |     2 |
| `src/lib/editor/tm-insert.ts`                       |   0 |       2 |     2 |
| `src/lib/suggestion-source.ts`                      |   0 |       2 |     2 |
| `src/components/ThemeToggle.tsx`                    |   0 |       2 |     2 |
| `src/context/ThemeContext.tsx`                      |   0 |       2 |     2 |
| `src/lib/editor/lint-decorations.ts`                |   0 |       2 |     2 |
| `src/lib/project/section-classifier.ts`             |   0 |       2 |     2 |
| `src/services/translationService.ts`                |   0 |       2 |     2 |
| `src/components/InlineDiff.tsx`                     |   1 |       0 |     1 |
| `src/components/NavLinks.tsx`                       |   1 |       0 |     1 |
| `src/components/PanelDock.tsx`                      |   1 |       0 |     1 |
| `src/components/icons/KTxekaIconLive.tsx`           |   1 |       0 |     1 |
| `src/components/proofread/ProofreadRunCta.tsx`      |   1 |       0 |     1 |
| `src/components/ui/ModalFooter.tsx`                 |   1 |       0 |     1 |
| `src/components/ui/ModalHeader.tsx`                 |   1 |       0 |     1 |
| `src/lib/storage/db.ts`                             |   0 |       1 |     1 |
| `src/components/storage/StorageModeProvider.tsx`    |   0 |       1 |     1 |
| `src/components/ui/Drawer.tsx`                      |   0 |       1 |     1 |
| `src/components/ui/PanelHeader.tsx`                 |   0 |       1 |     1 |
| `src/components/ui/SegmentedPolicy.tsx`             |   0 |       1 |     1 |
| `src/context/SettingsContext.tsx`                   |   0 |       1 |     1 |
| `src/hooks/useAutosaveOnSwitch.ts`                  |   0 |       1 |     1 |
| `src/hooks/useAutosave.ts`                          |   0 |       1 |     1 |
| `src/lib/editor/alternatives.ts`                    |   0 |       1 |     1 |
| `src/lib/editor/glossary-completion.ts`             |   0 |       1 |     1 |
| `src/lib/project/auto-reopen-on-deep-link.ts`       |   0 |       1 |     1 |
| `src/lib/project/idb-deep-link-fallback-toast.ts`   |   0 |       1 |     1 |
| `src/lib/storage/catalog-cache.ts`                  |   0 |       1 |     1 |
| `src/lib/storage/dir-handle-store.ts`               |   0 |       1 |     1 |
| `src/lib/storage/export.ts`                         |   0 |       1 |     1 |
| `src/lib/storage/idb-adapter.ts`                    |   0 |       1 |     1 |
| `src/lib/storage/versions.ts`                       |   0 |       1 |     1 |
