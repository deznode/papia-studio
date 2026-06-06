# Embeddable SkrebeEditor — Spec Starting Point

**Spec ID:** `arkhe/specs/NNN-skrebe-editor-embeddable` (assign next number after 043)
**Status:** Draft — pre-implementation, decisions confirmed
**Created:** 2026-06-05
**Related:** ADR-0012 (IDE-first platform / `StorageAdapter` seam, P1), spec 034 (`@papia/text-cli`, pure-stateless precedent), spec 016 (multi-provider AI)

---

## Summary

Extract the Skrebe editing surface into a distributable React component package, `@papia/skrebe-editor`, publishable to npm under the `@papia` scope. The package ships the full rich editor (lint/proofread, glossary, segments, review log, version history, AI translate/suggest) but lets consumers narrow the surface via feature flags and keep heavy adapters out of their dependency graph via subpath exports.

The logic layers (`@papia/text-core`, `@papia/llm-core`) are already Next-free and reusable. The work is in the **React orchestration layer**: lifting state out of `app/editor/[id]/page.tsx` into a self-contained component with injected storage and AI seams.

---

## Confirmed decisions

| Decision          | Choice                                                                         |
| ----------------- | ------------------------------------------------------------------------------ |
| Scope             | Full `SkrebeEditor` (not lint-only)                                            |
| Consumption modes | **Both** controlled and self-contained                                         |
| Surface control   | Feature flags (`features={{ ... }}`)                                           |
| Packaging         | Single package + subpath exports (`/dexie`, `/rest`, `/ai`, `/styles.css`)     |
| Store interface   | Async (`Promise`-returning) from day one                                       |
| AI                | Presence-driven — no `translate` adapter passed → AI affordances do not render |

---

## What is in scope vs. app chrome

**Moves into the package** (the editor surface):
`Editor.tsx`, `SplitView.tsx`, `EditorView.tsx`, the `lib/editor/*` extension layer
(`extensions.ts`, `lint-decorations.ts`, `segment-decorations.ts`, `glossary-decorations.ts`,
`glossary-completion.ts`), and the panels: `IssuesPanel`/`IssueRow`, `ReviewLogPanel`/`ReviewEventRow`,
`GlossaryPanel`/`GlossaryEntryForm`, `VersionHistoryPanel`, `SaveIndicator`. Plus the hooks:
`useAnnotations`, `useSegments`, `useReviewLog`, `useVersionHistory`, `useEffectiveGlossary`,
`useAutosave`, `useTMIngestion`.

**Stays in skrebe-web** (the host application chrome):
`Header.tsx`, `Sidebar.tsx`, `Home.tsx`, `BundleList.tsx`, `NewBundleButton.tsx`, the document-list
dashboard, routing, and the Next.js API routes (`/api/translate`, `/api/suggest`) which become the
_backing_ for skrebe-web's own adapter instances rather than a dependency of the package.

---

## Interface contract

```ts
// @papia/skrebe-editor — public API

import type {
  DocumentBundle,
  GlossaryEntry,
  DialectPreference,
  BundleListItem,
} from "@papia/text-core";

interface SkrebeEditorProps {
  // ── Controlled mode ──────────────────────────────────────────────
  // Host owns the bundle and persistence.
  bundle?: DocumentBundle;
  onBundleChange?: (next: DocumentBundle) => void;

  // ── Self-contained mode ──────────────────────────────────────────
  // Editor manages its own state, synced through the store adapter.
  store?: BundleStore;
  bundleId?: string;

  // ── Common ───────────────────────────────────────────────────────
  variant: DialectPreference;
  onVariantChange?: (v: DialectPreference) => void;

  // Host-resolved glossary (controlled), or omit and let the store
  // provide it (self-contained). See open question Q3.
  glossary?: GlossaryEntry[];

  adapters?: {
    translate?: TranslateAdapter; // absent → AI translate hidden
    suggest?: SuggestAdapter; // absent → AI suggest hidden
  };

  features?: FeatureFlags;
  readOnly?: boolean;
  className?: string;
}

// ── Storage seam ────────────────────────────────────────────────────
interface BundleStore {
  load(id: string): Promise<DocumentBundle | null>;
  save(bundle: DocumentBundle): Promise<void>;
  list?(): Promise<BundleListItem[]>; // optional; only for hosts that browse
  remove?(id: string): Promise<void>; // optional
}

// ── AI seam (wraps @papia/llm-core) ─────────────────────────────────
type TranslateAdapter = (
  text: string,
  opts: {
    variant: DialectPreference;
    glossary?: GlossaryEntry[];
    signal?: AbortSignal;
  }
) => Promise<string>;

type SuggestAdapter = (
  text: string,
  opts: {
    variant: DialectPreference;
    glossary?: GlossaryEntry[];
    signal?: AbortSignal;
  }
) => Promise<SuggestionResult[]>; // SuggestionResult re-exported from llm-core

// ── Feature flags ───────────────────────────────────────────────────
interface FeatureFlags {
  lint?: boolean; // default true — core proofreading
  glossary?: boolean;
  segments?: boolean;
  reviewLog?: boolean;
  versionHistory?: boolean;
  ai?: boolean; // also implicitly off if no translate/suggest adapter
}
```

### Mode resolution rule

- `bundle` + `onBundleChange` present → **controlled**. `store`/`bundleId` ignored.
- `store` + `bundleId` present → **self-contained**. Internal state is the source of truth, persisted through the store.
- Both or neither → development error (throw with a clear message), mirroring React's controlled/uncontrolled warnings.

---

## Package structure & exports

```
packages/skrebe-editor/
├── package.json
├── tsconfig.json
├── vitest.config.ts
├── src/
│   ├── index.ts                  # SkrebeEditor, types, FeatureFlags
│   ├── SkrebeEditor.tsx          # top-level component + mode resolution
│   ├── controller/               # extracted orchestrator state (was page.tsx)
│   │   └── useSkrebeController.ts
│   ├── components/               # Editor, SplitView, panels (moved)
│   ├── editor/                   # CodeMirror extension layer (moved)
│   ├── hooks/                    # editor hooks (moved, store-parameterized)
│   ├── adapters/
│   │   ├── dexie.ts              # DexieAdapter — wraps existing storage/bundles.ts
│   │   ├── rest.ts               # createRestAdapter — fetch over a configurable URL
│   │   └── ai.ts                 # createTranslateAdapter / createSuggestAdapter
│   └── styles.css                # CSS custom-property defaults
```

```jsonc
// package.json "exports"
{
  ".": "./dist/index.js",
  "./dexie": "./dist/adapters/dexie.js", // pulls in dexie
  "./rest": "./dist/adapters/rest.js", // fetch-only, zero deps
  "./ai": "./dist/adapters/ai.js", // pulls in @papia/llm-core
  "./styles.css": "./dist/styles.css",
}
```

**Dependency posture:**

- `react`, `react-dom` → **peerDependencies** (avoid duplicate React / broken hooks).
- CodeMirror packages (`@codemirror/*`, `@uiw/react-codemirror`) → **peerDependencies** (let host dedupe).
- `@papia/text-core` → **dependency** (carries the ALUPEC linter + ~3,653-word wordlist).
- `@papia/llm-core` → **dependency of the `/ai` subpath only**, not the root.
- `dexie` → **optional peer**, only relevant for the `/dexie` subpath.

A consumer who wants only linting:

```tsx
import { SkrebeEditor } from "@papia/skrebe-editor";
import "@papia/skrebe-editor/styles.css";

<SkrebeEditor
  bundle={bundle}
  onBundleChange={setBundle}
  variant="Sotavento"
  features={{ lint: true }}
/>;
```

No dexie, no llm-core, no AI endpoint — lean graph despite the full package.

A consumer backing the editor with Postgres via their own API:

```tsx
import { SkrebeEditor } from "@papia/skrebe-editor";
import { createRestAdapter } from "@papia/skrebe-editor/rest";

const store = createRestAdapter({ baseUrl: "/api/bundles" }); // → server → Postgres

<SkrebeEditor store={store} bundleId={id} variant="Sotavento" />;
```

---

## Orchestrator-extraction wave breakdown

Effort: **S** ≈ 1–2h · **M** ≈ 2–4h · **L** ≈ half-day+. The L items concentrate the risk.

### Wave 1 — Seams & scaffold (foundation, parallel-safe)

| Task | Title                                                                                                                 | Effort |
| ---- | --------------------------------------------------------------------------------------------------------------------- | ------ |
| W1-1 | Scaffold `packages/skrebe-editor/` (mirror `llm-core`/`text-cli` manifest, tsconfig, vitest)                          | S      |
| W1-2 | Define `BundleStore`, `TranslateAdapter`, `SuggestAdapter`, `FeatureFlags`, `SkrebeEditorProps` in `src/index.ts`     | M      |
| W1-3 | `DexieAdapter` implementing `BundleStore` over existing `storage/bundles.ts` CRUD                                     | M      |
| W1-4 | `createRestAdapter` (fetch-based `BundleStore`) + `createTranslateAdapter`/`createSuggestAdapter` wrapping `llm-core` | M      |

Establishes every seam before any component moves. No behavior change in skrebe-web yet.

### Wave 2 — Move the presentational tree (depends on W1)

| Task | Title                                                                                                                | Effort |
| ---- | -------------------------------------------------------------------------------------------------------------------- | ------ |
| W2-1 | Move `Editor.tsx` + `lib/editor/*` extension layer into the package; parameterize, drop Next/Dexie imports           | M      |
| W2-2 | Move `SplitView.tsx` + `EditorView.tsx`; thread props, no direct service calls                                       | M      |
| W2-3 | Move panels (Issues, ReviewLog, Glossary, VersionHistory, SaveIndicator)                                             | M      |
| W2-4 | Decouple from `SettingsContext` — provider/model/variant arrive via props or feature flags                           | M      |
| W2-5 | Ship `styles.css` with CSS custom-property defaults (`--destructive`, `--warning`, `--primary`, surface/text tokens) | S      |

### Wave 3 — Controller extraction + dual mode (depends on W2) — **highest risk**

| Task | Title                                                                                                                                       | Effort |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| W3-1 | Extract `page.tsx` orchestration into `useSkrebeController` (bundle, variant, annotations, segments, review log, version history, autosave) | **L**  |
| W3-2 | Implement controlled vs. self-contained resolution; wire state through the active mode                                                      | **L**  |
| W3-3 | Route autosave / version history / segments through `BundleStore` in self-contained mode                                                    | M      |
| W3-4 | Feature-flag gating across panels and editor extensions                                                                                     | M      |
| W3-5 | AI presence-driven rendering (translate/suggest hidden when adapters absent)                                                                | S      |

### Wave 4 — Re-integrate skrebe-web (depends on W3)

| Task | Title                                                                                                                            | Effort |
| ---- | -------------------------------------------------------------------------------------------------------------------------------- | ------ |
| W4-1 | Replace `editor/[id]/page.tsx` internals with `<SkrebeEditor store={dexieAdapter} bundleId={id} … />`                            | M      |
| W4-2 | Wire skrebe-web's translate/suggest adapters to its existing `/api/*` routes via `createTranslateAdapter`/`createSuggestAdapter` | S      |
| W4-3 | Keep Header/Sidebar/Home as host chrome; confirm parity (existing tests + smoke)                                                 | M      |

### Wave 5 — Packaging & distribution (depends on W4)

| Task | Title                                                                                           | Effort |
| ---- | ----------------------------------------------------------------------------------------------- | ------ |
| W5-1 | Finalize peer deps, `exports` map, `sideEffects`, ESM + types output                            | M      |
| W5-2 | Wordlist bundling decision — tree-shake vs. lazy fetch (see Q5)                                 | S      |
| W5-3 | README + usage examples (lint-only, controlled, self-contained, Postgres-via-REST)              | M      |
| W5-4 | Dual-track release per `RELEASING.md` (`skrebe-editor-v0.1.0` scoped tag); npm publish ceremony | S      |

---

## Open questions (carry into Phase 0 / code-explorer pass)

1. **Reuse matrix with line citations** — a `core:code-explorer` walkthrough must classify each moved file as REUSE / ENHANCE / MOVE / CREATE with exact line references. Not fabricated here.
2. **SettingsContext decoupling depth** — how much provider/model selection becomes props vs. stays host-owned. Spec 016's `model-factory` + `api-key-store` live in skrebe-web and should _not_ move into the package; the package only sees adapters.
3. **Glossary resolution ownership** — does `useEffectiveGlossary` (four-layer merge) stay internal in self-contained mode (needs the store) and accept a host-injected `glossary` prop in controlled mode? Likely yes; confirm the merge precedence in controlled mode.
4. **CSS token strategy** — ship `styles.css` defaults that hosts override, or scope tokens to a component root class? Decision affects W2-5.
5. **Wordlist (~3,653 words) delivery** — confirm it tree-shakes out for non-lint configs, or move to a lazy `import()` so it doesn't bloat every consumer's initial JS.
6. **`DocumentBundle` v0.3 export** — confirm the bundle type (optional source/target, per spec 029) is part of `text-core`'s public API surface consumers can import.
7. **Spec number** — assign the next free `NNN` after 043.
