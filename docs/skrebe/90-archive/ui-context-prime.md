# Skrebe UI Context Prime

Context document for UI refactoring handoff to design intent workflow.

---

## Executive Summary

- **Phase 0 complete**: Bundle storage + split-view editor working
- **Current UI**: Functional but uses generic Tailwind styling
- **Ready for refactoring**: Design system tokens and wireframes prepared

---

## Design Decisions Made

| Decision       | Choice                                      | Rationale                                          |
| -------------- | ------------------------------------------- | -------------------------------------------------- |
| Visual style   | Light/minimal                               | Obsidian (light mode) + Linear inspiration         |
| Accent color   | Blue (`oklch(0.546 0.245 264)` / `#2563eb`) | Professional, accessible, matches Linear aesthetic |
| Color format   | `oklch()`                                   | Tailwind v4 best practice, perceptual uniformity   |
| Dark mode      | Architecturally supported                   | `.dark` class toggle ready in globals.css          |
| Wireframe tool | Google Stitch                               | Quick iteration on layout concepts                 |
| Font           | Inter                                       | Clean, professional, widely available              |

---

## Current Implementation State

### Screenshots

| Screen      | Screenshot                            |
| ----------- | ------------------------------------- |
| Home Page   | ![Home](current-ui/home-page.png)     |
| Editor Page | ![Editor](current-ui/editor-page.png) |

### Components (10 files)

| Component       | File                                 | Wireframe Reference             |
| --------------- | ------------------------------------ | ------------------------------- |
| Home Page       | `src/app/page.tsx`                   | `02-screen-home`                |
| Editor Page     | `src/app/editor/[id]/page.tsx`       | `04-screen-editor`              |
| BundleList      | `src/components/BundleList.tsx`      | `03-component-document-card`    |
| SplitView       | `src/components/SplitView.tsx`       | `06-component-split-view`       |
| Editor          | `src/components/Editor.tsx`          | (CodeMirror wrapper)            |
| SaveIndicator   | `src/components/SaveIndicator.tsx`   | `09-component-save-indicator`   |
| ExportButton    | `src/components/ExportButton.tsx`    | `08-component-button-secondary` |
| ImportButton    | `src/components/ImportButton.tsx`    | `08-component-button-secondary` |
| NewBundleButton | `src/components/NewBundleButton.tsx` | `07-component-button-primary`   |

---

## Design Assets Ready

### Design System

| Asset              | Location                                  |
| ------------------ | ----------------------------------------- |
| Full specification | `docs/skrebe/10-product/design-system.md` |
| Tailwind v4 tokens | `packages/skrebe-web/src/app/globals.css` |

### Wireframes (13 total)

| Asset               | Location                                          |
| ------------------- | ------------------------------------------------- |
| Wireframe directory | `design-intent/google-stitch/skrebe/wireframes/`  |
| Wireframe index     | `design-intent/google-stitch/skrebe/README.md`    |
| Generation prompts  | `design-intent/google-stitch/skrebe/prompt-v1.md` |

**Wireframe Index:**

| #   | Component                  | Directory                        |
| --- | -------------------------- | -------------------------------- |
| 01  | App Shell Layout           | `01-layout-app-shell/`           |
| 02  | Home / My Drafts           | `02-screen-home/`                |
| 03  | Document Card              | `03-component-document-card/`    |
| 04  | Editor with Split View     | `04-screen-editor/`              |
| 05  | Editor Header              | `05-component-editor-header/`    |
| 06  | Split View Panes           | `06-component-split-view/`       |
| 07  | Primary Button             | `07-component-button-primary/`   |
| 08  | Secondary Button           | `08-component-button-secondary/` |
| 09  | Save Status Indicator      | `09-component-save-indicator/`   |
| 10  | Empty State - No Documents | `10-component-empty-no-docs/`    |
| 11  | Empty State - No Source    | `11-component-empty-no-source/`  |
| 12  | Bundle/Tag Pills           | `12-component-tags/`             |
| 13  | Search Input               | `13-component-search-input/`     |

---

## Gap Analysis (Current vs Wireframes)

| Area                  | Current                               | Target (Wireframe)                                                       |
| --------------------- | ------------------------------------- | ------------------------------------------------------------------------ |
| **Header**            | Basic title only                      | App shell with search, full navigation                                   |
| **Bundle cards**      | Simple list items with delete button  | Rich cards with preview text, status badges, hover states                |
| **Buttons**           | Generic `bg-blue-600` / `bg-gray-600` | Design system `bg-primary` / secondary outlined styles                   |
| **Empty states**      | Plain centered text                   | Illustrated with icon, heading, subtext, clear CTA                       |
| **Editor header**     | Minimal back + title + export         | Full toolbar with back arrow, editable title, save status, export        |
| **Split view labels** | Basic "Source" / "Target" text        | Uppercase small caps with language badges                                |
| **Colors**            | Generic Tailwind grays                | Design system semantic tokens (`bg-background`, `text-foreground-muted`) |

---

## Implementation Files Reference

### Core Phase 0 Files

```
packages/skrebe-web/src/
├── app/
│   ├── layout.tsx                  # Root layout
│   ├── page.tsx                    # Home screen
│   ├── globals.css                 # Design tokens (updated with oklch)
│   └── editor/[id]/page.tsx        # Editor screen
├── components/
│   ├── BundleList.tsx              # Document list
│   ├── Editor.tsx                  # CodeMirror wrapper
│   ├── ExportButton.tsx            # Export .papia.json
│   ├── ImportButton.tsx            # Import .papia.json
│   ├── NewBundleButton.tsx         # Create new bundle
│   ├── SaveIndicator.tsx           # Saving/Saved/Error states
│   └── SplitView.tsx               # Source/Target split pane
├── hooks/
│   └── useAutosave.ts              # Debounced autosave hook
└── lib/
    └── storage/
        ├── db.ts                   # Dexie IndexedDB setup
        ├── bundles.ts              # CRUD operations
        └── export.ts               # Export/download logic
```

### Shared Package

```
packages/text-core/src/
└── bundle/
    ├── types.ts                    # DocumentBundle, Segment, etc.
    ├── constants.ts                # BUNDLE_VERSION
    └── index.ts                    # Re-exports
```

---

## Phase 0 Source Documents

| Document                               | Purpose                                           |
| -------------------------------------- | ------------------------------------------------- |
| `docs/skrebe/00-mvp/execution-plan.md` | Full 12-week execution plan with task definitions |
| `docs/skrebe/00-mvp/phase0.md`         | Phase 0 implementation steps                      |
| `docs/skrebe/00-mvp/next-steps.md`     | Progress tracking checklist                       |
| `docs/skrebe/00-mvp/requirements.md`   | Non-negotiable constraints                        |

---

## Next Steps

1. **Create feature spec** for UI refactoring using design intent workflow
2. **Prioritize components** by visual impact (home page → editor → buttons)
3. **Apply design tokens** from `globals.css` to replace generic Tailwind classes
4. **Match wireframe layouts** for structural changes (header, cards, empty states)

---

## Related Links

- [Design System](../10-product/design-system.md)
- [Wireframes README](../../../design-intent/google-stitch/skrebe/README.md)
- [Wireframe Prompts](../../../design-intent/google-stitch/skrebe/prompt-v1.md)
