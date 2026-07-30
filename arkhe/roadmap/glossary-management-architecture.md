# Glossary Management — Architecture Guide

**Date:** 2026-03-12
**Stories:** [GLO-001 through GLO-006](requirements/glossary-management-stories.md)
**Scope:** Frontend architecture for glossary UX enhancements (Theme 3)

> **Implementation Status (verified 2026-05-08)**
>
> | Story                                      | Status      | Evidence                                                                                                                                                                                                                                                                                                                                                              |
> | ------------------------------------------ | ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
> | GLO-001 Inline source highlighting         | ✅ Shipped  | `packages/skrebe-web/src/lib/editor/glossary-decorations.ts`; `sourceEditorRef` plumbed in `SplitView.tsx:29,150,340,429`                                                                                                                                                                                                                                             |
> | GLO-002 Add-from-selection (`Cmd+Shift+K`) | ✅ Shipped  | Window-level handler from PR #32 collided with CodeMirror's default `deleteLine` (data-loss footgun). Fixed 2026-05-08 by moving the binding into the editor's keymap at `Prec.highest` in `packages/skrebe-web/src/lib/editor/extensions.ts`; per-side callbacks plumbed via `Editor.onAddToGlossary` / `SplitView.onSourceAddToGlossary` / `onTargetAddToGlossary`. |
> | GLO-003 Target-editor autocomplete         | ✅ Shipped  | `packages/skrebe-web/src/lib/editor/glossary-completion.ts`; `@codemirror/autocomplete: ^6.20.1` installed                                                                                                                                                                                                                                                            |
> | GLO-004 Global glossary                    | ✅ Shipped  | `packages/skrebe-web/src/hooks/useEffectiveGlossary.ts`; `globalGlossary` Dexie table in versions 3–7 of `db.ts`                                                                                                                                                                                                                                                      |
> | GLO-005 TBX import                         | ❌ Deferred | Not implemented in `lib/storage/glossary-io.ts`. "Could-have" priority; revisit only on user demand.                                                                                                                                                                                                                                                                  |
> | GLO-006 Fuzzy term matching                | ❌ Deferred | Not implemented in `packages/text-core/src/qc/glossary.ts`. "Could-have" priority.                                                                                                                                                                                                                                                                                    |
>
> **Bonus shipped (not in original arch doc):** `lib/editor/glossary-gaps.ts`.
>
> All P-stories in this doc are shipped (GLO-001–004). GLO-005 and GLO-006 remain deferred. The rest of this doc is preserved as a reference for the patterns that landed.

---

## Current Architecture (As-Is)

```mermaid
graph TD
    subgraph Storage
        DB["Dexie IndexedDB
        2 tables: bundles, userWords"]
    end

    subgraph "page.tsx orchestrator"
        B["bundle state
        bundle.glossary"]
        KS["Keyboard shortcuts
        useEffect keydown"]
    end

    subgraph Hooks
        UA["useAnnotations
        glossary to pipeline"]
    end

    subgraph text-core
        CP[CheckPipeline]
        GC[GlossaryCheck]
        PC[PreservationCheck]
    end

    subgraph CodeMirror Target Editor
        LD["lint-decorations.ts
        lintField StateField"]
        TT[Hover tooltips]
    end

    subgraph CodeMirror Source Editor
        SE["No decorations
        base extensions only"]
    end

    subgraph UI
        GP["GlossaryPanel
        sidebar"]
        GF["GlossaryEntryForm
        modal dialog"]
    end

    DB -->|loadBundle| B
    B -->|glossary| UA
    UA -->|pipeline.run| CP
    CP --> GC
    CP --> PC
    GC -->|Annotation array| UA
    UA -->|setAnnotations| LD
    LD --> TT
    B -->|glossary| GP
    GP -->|onAdd/onEdit| GF
    GF -->|onSave| B
    B -->|saveBundle| DB
```

### Key Architecture Facts

| Aspect                     | Current State                                   | File                        |
| -------------------------- | ----------------------------------------------- | --------------------------- |
| Glossary storage           | Embedded in `DocumentBundle`, no separate table | `db.ts:30–48`               |
| Source editor decorations  | **None** — only base extensions                 | `SplitView.tsx:192`         |
| Target editor decorations  | Full lint pipeline via `lintField` StateField   | `lint-decorations.ts:49–71` |
| `@codemirror/autocomplete` | **Not installed**                               | `package.json`              |
| `Cmd+K`                    | Adds word to **userWords** list, not glossary   | `page.tsx:660–672`          |
| `Cmd+Shift+G`              | Toggles glossary panel visibility               | `page.tsx:653–657`          |
| Glossary form trigger      | Click only (no keyboard shortcut)               | `page.tsx:390–398`          |
| Annotation filtering       | `range.side === 'target'` only                  | `lint-decorations.ts:218`   |

---

## Design Principles

Research-backed principles guiding all decisions below:

1. **Follow existing patterns** — `lint-decorations.ts` is the template for all StateField work. Match its structure exactly.
2. **Module-level singletons** — `StateEffect.define()` and `StateField.define()` must be module-level constants. Each `define()` call creates a unique identity; per-render definitions break `effect.is()` checks silently.
3. **Ref-closure over Compartment** — For dynamic data that updates infrequently (glossary changes), use a React ref closure. `Compartment.reconfigure()` closes the active autocomplete dropdown (documented CM6 bug).
4. **Single data field, multiple consumers** — A shared `glossaryDataField` holds raw entries. Both the decoration StateField and the autocomplete source read from it. One dispatch updates both.
5. **One query, one merge** — `useLiveQuery` reads both tables and merges atomically. No separate hooks + useMemo.
6. **Design for extensibility** — Autocomplete uses `languageData` registration so future sources (TM, knowledge graph) slot in without touching existing code.

---

## GLO-002: Add to Glossary from Selection

**Lowest effort, highest impact. Do this first.**

### Architecture Decision: Repurpose `Cmd+K` or new binding?

`Cmd+K` currently adds to the **userWords** list (ALUPEC false-positive suppression). This is a different concept from glossary. Options:

| Option | Binding                            | Pros                             | Cons                                  |
| ------ | ---------------------------------- | -------------------------------- | ------------------------------------- |
| A      | `Cmd+Shift+K`                      | Available, near existing `Cmd+K` | Currently mapped to "Check my Kriolu" |
| B      | `Cmd+G`                            | Mnemonic (G for Glossary)        | May conflict with browser "Find next" |
| C      | `Cmd+Shift+E`                      | Available                        | Not intuitive                         |
| **D**  | Toolbar button + context detection | No conflict                      | Less keyboard-native                  |

**Recommendation:** Repurpose `Cmd+Shift+K` (currently "Check my Kriolu" which duplicates save-on-edit behavior) or use a **toolbar icon** that appears when text is selected. The shortcut is a secondary affordance.

### Implementation Path

```text
page.tsx (keyboard handler)
  ├── Read selection from sourceEditorRef OR targetEditorRef
  │     └── ref.current?.getView()?.state.selection.main → doc.sliceString()
  ├── Determine which field to pre-fill:
  │     ├── Selection from source editor → pre-fill `source`
  │     └── Selection from target editor → pre-fill `targets[0]`
  ├── setGlossaryFormEntry({ id: nanoid(), source, targets, policy: 'must' })
  └── setIsGlossaryFormOpen(true)
```

**Note:** The ref type is `EditorHandle` (exposes `getView(): EditorView | null`), not direct `EditorView`. Follow the existing `Cmd+K` pattern at `page.tsx:661–664`.

**Files to modify:**

1. `page.tsx:624–722` — Add new keyboard shortcut case
2. `page.tsx:390–398` — Modify `handleGlossaryAdd` to accept optional pre-fill
3. `SplitView.tsx` — Expose source `EditorView` ref (currently not exposed)

**Critical gap:** The source editor's `EditorView` ref is not currently exposed to `page.tsx`. The `SplitView` component creates the source `<Editor>` without a ref. You need to:

- Add a `sourceEditorRef` prop to `SplitView` (mirror the existing `targetEditorRef` pattern)
- Forward it to the source `<Editor ref={sourceEditorRef}>` instance

---

## GLO-001: Inline Term Highlighting in Source Editor

### Architecture Decision: New extension or reuse `lintField`?

The existing `lintField` in `lint-decorations.ts` is tightly coupled to the **target** editor — it filters by `range.side === 'target'` and the CSS classes assume lint semantics.

| Option | Approach                                                  | Effort                                                |
| ------ | --------------------------------------------------------- | ----------------------------------------------------- |
| **A**  | New `glossaryHighlightField` StateField for source editor | Medium — clean separation, no regression risk         |
| B      | Generalize `lintField` to work on both sides              | Higher — risky refactor, affects existing decorations |

**Recommendation:** Option A — a new, small StateField specifically for glossary term highlights in the source editor.

### New Module: `glossary-decorations.ts`

```text
packages/skrebe-web/src/lib/editor/glossary-decorations.ts

  Module-level constants (singletons):
  ├── setGlossaryTerms: StateEffect<GlossaryEntry[]>
  ├── glossaryDataField: StateField<GlossaryEntry[]>
  │     └── Shared data store — readable by both decorations and autocomplete
  ├── glossaryDecoField: StateField<DecorationSet>
  │     └── buildGlossaryDecorations(entries, doc)
  │           ├── For each entry.source: use SearchCursor (@codemirror/search)
  │           │   to find all case-insensitive whole-word matches
  │           ├── Collect {from, to} pairs, sort by from, deduplicate overlaps
  │           └── Feed sorted ranges into RangeSetBuilder → DecorationSet
  ├── glossaryTooltip — hover tooltip showing target terms + policy
  └── updateGlossaryTerms(view, entries) — React-facing dispatch helper

  StateField update rule (glossaryDecoField):
  ├── 1. Check for setGlossaryTerms effect → full rebuild via buildGlossaryDecorations()
  ├── 2. Else if tr.docChanged → decos.map(tr.changes) (O(log n) position shift)
  └── 3. Else → return existing DecorationSet unchanged
```

**Why `SearchCursor`:** It handles case-insensitive matching, word boundaries, and Unicode correctly. Manual regex is fragile for user-supplied glossary terms that may contain special characters.

**Why `glossaryDataField`:** A shared StateField holding raw `GlossaryEntry[]` entries. The autocomplete source (GLO-003) reads from this same field via `view.state.field(glossaryDataField)`, so one `updateGlossaryTerms` dispatch feeds both systems.

**Why `map(tr.changes)`:** On document edits where the glossary hasn't changed, `DecorationSet.map()` shifts existing mark positions in O(log n) — no full rebuild needed. Full rebuild only happens on `setGlossaryTerms` dispatch (when user adds/removes entries). This matches the `lintField` pattern exactly.

### Integration Points

```mermaid
graph LR
    subgraph page.tsx
        G[bundle.glossary]
    end

    subgraph SplitView
        SE[Source Editor]
        TE[Target Editor]
    end

    subgraph New glossary-decorations.ts
        GDF[glossaryDataField]
        GD[glossaryDecoField]
        GT[glossaryTooltip]
    end

    subgraph Existing lint-decorations.ts
        LD[lintField]
    end

    G -->|updateGlossaryTerms| GDF
    GDF --> GD
    GD --> SE
    GT --> SE
    G -->|via useAnnotations| LD
    LD --> TE
```

**Files to modify:**

1. **New:** `glossary-decorations.ts` — StateEffect + shared data field + decoration field + tooltip
2. `extensions.ts:18–92` — Add `glossaryHighlighting` option, include new fields in extension array
3. `Editor.tsx` — Accept `glossaryEntries` prop, call `updateGlossaryTerms` in `useEffect`
4. `SplitView.tsx:192` — Pass `glossaryEntries={bundle.glossary}` to source `<Editor>`
5. `globals.css` — Add `.cm-glossary-term` style (blue dotted underline) + `.cm-glossary-tooltip` styles

**Performance:** Full rebuild is O(terms × doc) but only runs when glossary changes. On every keystroke, `map(tr.changes)` runs in O(log n). For glossaries under 200 entries and typical document sizes, this is negligible. If glossaries grow large, pre-compile entry sources into a single regex for `SearchCursor`.

---

## GLO-003: Autocomplete in Target Editor

### New Dependency

```bash
pnpm add @codemirror/autocomplete --filter skrebe-web
```

### Architecture: Ref-Closure Pattern (not Compartment)

**Why not Compartment:** `Compartment.reconfigure()` closes the active autocomplete dropdown — a documented CM6 bug. Since glossary data changes infrequently (user adds/removes terms, not on every keystroke), the ref-closure pattern is simpler and avoids this issue.

```text
packages/skrebe-web/src/lib/editor/glossary-completion.ts

  buildGlossarySource(getTerms: () => GlossaryEntry[]): CompletionSource
  └── Returns a stable function that reads current terms via closure at call time
      ├── context.matchBefore(/\w{2,}/) — 2-char minimum to reduce noise
      ├── If no match and not context.explicit → return null
      ├── Map terms to Completion objects:
      │     label: entry.targets[0]       — inserted text
      │     detail: entry.source          — shown inline
      │     type: 'glossary'              — drives .cm-completionIcon-glossary
      │     boost: 10                     — rank above generic completions
      │     section: { name: 'Glossary', rank: 1 }  — visual grouping
      └── Return { from, options, validFor: /^\w*$/ }
```

**Key properties:**

- **`validFor: /^\w*$/`** — CM6 reuses the result set while the user keeps typing word characters, preventing unnecessary re-invocations
- **`section`** — enables visual grouping when future sources (TM, knowledge graph) are added
- **`type: 'glossary'`** — define `.cm-completionIcon-glossary` in CSS for a custom icon

### React Integration (ref-closure)

```text
Editor.tsx:
  ├── glossaryTermsRef = useRef(glossaryTerms ?? [])
  ├── useEffect: sync glossaryTermsRef.current on prop change
  ├── glossarySourceRef = useRef(buildGlossarySource(() => glossaryTermsRef.current))
  └── Pass glossarySourceRef.current into extensions at mount time (stable, never recreated)
```

The source function has a **stable identity** (created once) but always reads **current data** via the ref. The editor extensions array is never reconfigured.

### Registration via `languageData` (extensible)

```text
extensions.ts:
  if (options.glossarySource) {
    extensions.push(
      markdownLanguage.data.of({ autocomplete: options.glossarySource }),
      autocompletion({ activateOnTyping: true })
    );
  }
```

Using `markdownLanguage.data.of()` instead of `autocompletion({ override: [...] })` means future sources (TM, knowledge graph) can register independently without touching existing code. CM6 **merges results automatically** from all registered sources.

### UX Settings

| Setting            | Value                | Rationale                                                                   |
| ------------------ | -------------------- | --------------------------------------------------------------------------- |
| `activateOnTyping` | `true`               | Local in-memory source, zero latency                                        |
| Min match length   | 2 chars (via regex)  | Reduces noise on single characters                                          |
| `validFor`         | `/^\w*$/`            | Reuses result set while typing continues                                    |
| Tab binding        | **None**             | Tab has semantic meaning in prose/Markdown (indentation, list continuation) |
| Accept key         | Enter (default)      | Standard CM6 behavior                                                       |
| Explicit trigger   | Ctrl+Space (default) | Shows all suggestions regardless of min length                              |

**Files to modify:**

1. **New:** `glossary-completion.ts` — `buildGlossarySource` factory + `CompletionSource`
2. `extensions.ts` — Wire via `markdownLanguage.data.of()` + single `autocompletion()` call
3. `Editor.tsx` — Add `glossaryTerms` prop, ref-closure pattern, pass source to extensions

---

## GLO-004: Global Glossary

### Storage Layer Change

Add a third Dexie table in schema version 3:

```typescript
// db.ts — MUST re-declare ALL existing tables (omission = deletion)
this.version(3).stores({
  bundles: "meta.id, meta.updatedAt",
  userWords: "id, word, pos, dialect, createdAt",
  globalGlossary: "id, source, policy", // NEW
});
```

**Migration rules (from Dexie research):**

- No `upgrade()` callback needed — table is created empty, users populate via UI
- **Must re-declare all existing tables** in v3 `stores()`. Omitting `bundles` or `userWords` would delete them and all their data.
- Existing data in `bundles` and `userWords` survives completely — Dexie only touches the IndexedDB schema during upgrade

### Merge Strategy: Single `useLiveQuery`

One hook, one callback, atomic merge — not separate hooks + useMemo:

```text
hooks/useEffectiveGlossary.ts:

  useEffectiveGlossary(documentId: string): GlossaryEntry[] | undefined
  └── useLiveQuery(async () => {
        const [globalEntries, bundle] = await Promise.all([
          db.globalGlossary.toArray(),
          db.bundles.get(documentId),
        ]);
        // Merge: build Map from global, then override with per-bundle
        const merged = new Map(globalEntries.map(e => [e.source.toLowerCase(), e]));
        for (const entry of bundle?.glossary ?? [])
          merged.set(entry.source.toLowerCase(), entry);
        return Array.from(merged.values());
      }, [documentId])
```

**Why inside `useLiveQuery`:** Dexie instruments every IndexedDB read inside the callback — both tables are observed. When either `globalGlossary` or the relevant `bundles` record changes, the entire merge re-runs atomically. One re-run, one state update, one re-render. Splitting into separate hooks causes intermediate states and double renders.

**Merge key:** `entry.source.toLowerCase()` — natural lookup key for a glossary term.

**Override semantics:** Per-bundle wins. If the same source term exists in both, the per-bundle entry replaces the global one. Consistent with the app's local-first philosophy.

### Data Flow

```mermaid
graph TD
    GG[Dexie globalGlossary table] -->|useLiveQuery| EG[useEffectiveGlossary]
    BG[bundle.glossary] --> EG
    EG --> UA[useAnnotations]
    EG --> GP[GlossaryPanel]
    EG --> SE[Source Editor highlights]
    EG --> TE[Target Editor autocomplete]
```

**Files to modify:**

1. `db.ts` — Add `globalGlossary` table declaration + v3 schema
2. **New:** `hooks/useEffectiveGlossary.ts` — query + merge in single hook
3. `page.tsx` — Replace `bundle.glossary` references with `useEffectiveGlossary(bundleId)`
4. `GlossaryPanel.tsx` — Visual distinction for global vs. per-bundle entries (badge/icon)

### Export Behavior

Per the stories: `.papia.json` export includes only per-bundle entries. Global glossary is device-local. This is architecturally consistent with how `userWords` works (device-local suppression list, not exported).

---

## Implementation Order and Risk

| Story       | New Files                     | Modified Files                                                    | New Deps                   | Risk                           |
| ----------- | ----------------------------- | ----------------------------------------------------------------- | -------------------------- | ------------------------------ |
| **GLO-002** | 0                             | 3 (`page.tsx`, `SplitView.tsx`, `GlossaryEntryForm.tsx`)          | 0                          | Low                            |
| **GLO-001** | 1 (`glossary-decorations.ts`) | 4 (`extensions.ts`, `Editor.tsx`, `SplitView.tsx`, `globals.css`) | `@codemirror/search`       | Low-Medium                     |
| **GLO-003** | 1 (`glossary-completion.ts`)  | 2 (`extensions.ts`, `Editor.tsx`)                                 | `@codemirror/autocomplete` | Medium                         |
| **GLO-004** | 1 (`useEffectiveGlossary.ts`) | 3 (`db.ts`, `page.tsx`, `GlossaryPanel.tsx`)                      | 0                          | Medium-High (schema migration) |

**GLO-002 + GLO-001** share the same `SplitView.tsx` change (exposing source editor ref) — **ship together in one PR**.

**GLO-003** is independent once GLO-001's extension wiring pattern is established.

**GLO-004** should wait — it touches the Dexie schema (migration risk) and the merge semantics need product validation before building.

---

## Test Strategy

| Module                    | Type                                    | What to test                                                                                                                                                                                    |
| ------------------------- | --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `glossary-decorations.ts` | Unit (Vitest)                           | `buildGlossaryDecorations(entries, docText)` — pure function: entries + text in, `{from, to}[]` ranges out. Test case-insensitive matching, word boundaries, overlapping terms, empty glossary. |
| `glossary-completion.ts`  | Unit (Vitest)                           | `buildGlossarySource` factory — mock `CompletionContext`, verify prefix matching, 2-char minimum, `validFor`, result shape.                                                                     |
| `useEffectiveGlossary.ts` | Integration (Vitest + `fake-indexeddb`) | Merge override semantics: global + per-bundle → per-bundle wins. Empty global. Empty per-bundle. Both empty.                                                                                    |
| `glossary-io.ts`          | Unit (Vitest)                           | Already pure functions (CSV/JSON import/export). Add test file if not already covered.                                                                                                          |
| Source editor highlights  | E2E (Playwright)                        | Add glossary entry → verify `.cm-glossary-term` decoration appears in source editor.                                                                                                            |

---

## Key Files Reference

**Entry point and orchestration:**

- `packages/skrebe-web/src/app/editor/[id]/page.tsx`

**Check pipeline / annotations:**

- `packages/skrebe-web/src/hooks/useAnnotations.ts`
- `packages/text-core/src/qc/glossary.ts`
- `packages/text-core/src/qc/pipeline.ts`

**CodeMirror decoration layer:**

- `packages/skrebe-web/src/lib/editor/lint-decorations.ts`
- `packages/skrebe-web/src/lib/editor/extensions.ts`
- `packages/skrebe-web/src/components/Editor.tsx`

**Split view (source vs target editor):**

- `packages/skrebe-web/src/components/SplitView.tsx`
- `packages/skrebe-web/src/components/EditorView.tsx`

**Glossary UI:**

- `packages/skrebe-web/src/components/GlossaryPanel.tsx`
- `packages/skrebe-web/src/components/GlossaryEntryForm.tsx`

**Storage:**

- `packages/skrebe-web/src/lib/storage/db.ts`
- `packages/skrebe-web/src/lib/storage/bundles.ts`
- `packages/skrebe-web/src/lib/storage/glossary-io.ts`

**Type definitions:**

- `packages/text-core/src/bundle/types.ts`
- `packages/text-core/src/glossary.ts`

## See Also

- [Quality Checks Architecture](../../docs/skrebe/20-architecture/quality-checks.md) — GlossaryCheck, pipeline, ALUPEC linter
- [Glossary Management Stories](requirements/glossary-management-stories.md) — GLO-001 to GLO-006
- [CAT Tool Research](../../docs/skrebe/30-research/cat-tool-glossary-management.md) — OmegaT, memoQ, Trados, Smartcat, MateCat patterns
