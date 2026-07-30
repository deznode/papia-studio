# ADR: Skrebe Web UI Component Refactor

## Status

**Accepted** — January 2026

## Context

Skrebe-web had two divergent implementations:

1. **Existing implementation** (`packages/skrebe-web`): Production-ready with IndexedDB storage (Dexie), DocumentBundle v0.2 format, CodeMirror 6 editor, and Gemini AI translation integration.

2. **Ideation prototype** (`skrebe-ideate`): Experimental UI with refined visual design following Obsidian Light + Linear aesthetics, but using simple textarea editors and no persistent storage.

We needed to unify these into a single production implementation that combined the best of both: the ideate UI patterns with the existing robust data layer.

### Key Questions Resolved

| Question         | Decision                                                         |
| ---------------- | ---------------------------------------------------------------- |
| Editor component | Keep CodeMirror 6 (line numbers, syntax highlighting, better UX) |
| Storage layer    | Keep IndexedDB via Dexie (local-first, offline-capable)          |
| Document format  | Keep DocumentBundle v0.2 from `@papia/text-core`                 |
| AI integration   | Keep Gemini API for English→Kriolu translation                   |
| Visual design    | Adopt skrebe-ideate patterns (Obsidian Light + Linear)           |

## Decision

Refactor skrebe-web to merge the skrebe-ideate UI components with the existing data layer:

### 1. Component Architecture

Replace standalone components with integrated versions:

```
src/components/
├── Editor.tsx          # CodeMirror 6 wrapper (kept)
├── SplitView.tsx       # Resizable dual-pane editor (kept, extended)
├── EditorView.tsx      # NEW: SplitView + AI translate button
├── Header.tsx          # NEW: Document header with save/export actions
├── Sidebar.tsx         # NEW: Navigation + document list
└── Home.tsx            # NEW: Dashboard with document grid
```

### 2. State Management

Single-page app pattern in `app/page.tsx`:

- `bundles: BundleListItem[]` — Lightweight list for sidebar/dashboard
- `activeBundleId: string | null` — Currently selected document
- `activeBundle: DocumentBundle | null` — Full document data for editor
- `variant: 'Sotavento' | 'Barlavento'` — Kriolu dialect selection

### 3. Data Flow

```
IndexedDB (Dexie)
      ↓
listBundlesWithPreview() → BundleListItem[] → Sidebar/Home
      ↓
loadBundle(id) → DocumentBundle → EditorView
      ↓
useAutosave() → saveBundle() → IndexedDB
```

### 4. Visual Design Tokens

Adopted from skrebe-ideate, defined in `globals.css`:

- Surface hierarchy: `--background`, `--background-secondary`, `--background-tertiary`
- Text hierarchy: `--foreground`, `--foreground-muted`, `--foreground-faint`
- Accent: `--primary` (blue) for interactive elements
- Shadows: `shadow-lig-sm`, `shadow-lig-md` for subtle depth

### 5. Editor Pane Labels

Standardized labels matching skrebe-ideate:

| Pane   | Label                                | Badge        | Right Side          |
| ------ | ------------------------------------ | ------------ | ------------------- |
| Source | "SOURCE CONTENT"                     | "EN/PT"      | "READ_ONLY_REF"     |
| Target | "KRIOLU TRANSLATION" (primary color) | Variant name | AI Translate button |

## Consequences

### Positive

- **Single source of truth**: One implementation instead of divergent prototypes
- **Production-ready**: IndexedDB persistence, autosave, export/import all work
- **Better UX**: CodeMirror provides line numbers, keyboard shortcuts, syntax highlighting
- **AI-assisted**: One-click translation via Gemini API
- **Consistent design**: Obsidian Light + Linear aesthetic throughout

### Negative

- **Bundle size**: CodeMirror adds ~50KB to first load JS
- **Complexity**: More props threading for variant/state management
- **Migration needed**: Old skrebe-ideate prototype should be archived

### Neutral

- **Route structure preserved**: `/editor/[id]` route kept as alternative entry point
- **Design system in CSS**: No component library, just Tailwind + CSS custom properties

## Files Modified

| File                            | Change                                                         |
| ------------------------------- | -------------------------------------------------------------- |
| `src/app/page.tsx`              | Complete rewrite with state management                         |
| `src/components/SplitView.tsx`  | Added `variant`, `onSourceChange`, `targetHeaderActions` props |
| `src/components/EditorView.tsx` | NEW: Wraps SplitView with AI button                            |
| `src/components/Header.tsx`     | NEW: Document actions header                                   |
| `src/components/Sidebar.tsx`    | NEW: Navigation sidebar                                        |
| `src/components/Home.tsx`       | NEW: Dashboard view                                            |
| `src/lib/storage/bundles.ts`    | Added `listBundlesWithPreview()`                               |
| `src/types.ts`                  | Added `BundleListItem`, `Variant` types                        |

## References

- [Skrebe Design System](../10-product/design-system.md)
- [DocumentBundle Schema](../../papia-asr/20-architecture/technical-strategy.md)
- [Phase 0 Requirements](../90-archive/phase0.md)
