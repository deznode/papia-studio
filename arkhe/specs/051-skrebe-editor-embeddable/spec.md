# Embeddable SkrebeEditor — Spec

**Spec ID:** `arkhe/specs/051-skrebe-editor-embeddable`
**Status:** Complete — all 5 waves implemented (W1–W4 committed `3f89a96`; W5 committed `a135db7`). v0.1 controlled mode shipped; npm publish deferred by decision (text-core/llm-core are private). See `wave-5-context.md`.
**Created:** 2026-06-05 · **Revised:** 2026-06-05 (rev. 2)
**Related:** ADR-0012 (IDE-first platform; `StorageAdapter` seam P1 / spec 035; folder-mode P5 / spec 036), spec 034 (`@papia/text-cli`, pure-stateless + tsup precedent), spec 016 (multi-provider AI)
**Companion:** `useSkrebeController-design.md` (rev. 2), `reuse-matrix.md` (Phase 0)

---

## Summary

Extract the Skrebe **open-document editing surface** into a distributable React component package, `@papia/skrebe-editor`, publishable to npm under the `@papia` scope. The package ships the full rich editor (lint/proofread, glossary, segments, review log, version history, AI translate/suggest), narrowable via feature flags, with heavy adapters kept out of the dependency graph via subpath exports.

The logic layers (`@papia/text-core`, `@papia/llm-core`) are already Next-free. The work is in the **React orchestration layer** — but scoped deliberately: the editor owns the _open document_; the **host keeps the workspace** (folder/FS mode, file tree, routing, external-edit detection, the autosave loop, and the Dexie-bound glossary resolver). This boundary is what keeps the extraction tractable, because the Phase 0 matrix found `app/editor/[id]/page.tsx` is **~2961 lines**, not the ~780 originally assumed, and that it tangles open-document editing with filesystem-workspace orchestration.

---

## Confirmed decisions

| Decision                      | Choice                                                                                                                |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Scope                         | Full `SkrebeEditor` (not lint-only)                                                                                   |
| Editor vs. workspace boundary | Editor owns the **open document**; FS/workspace orchestration **stays in the host**                                   |
| Consumption modes             | **Controlled in v0.1**; self-contained (`BundleStore`) deferred to **v0.2**                                           |
| skrebe-web integration        | Runs on **controlled mode for both IDB and FS** (FS features untouched)                                               |
| Glossary (Q3)                 | Export **pure** `mergeGlossaries`/`orderPresets` + types; **keep the live `useEffectiveGlossary` hook in skrebe-web** |
| Surface control               | Feature flags (`features={{ ... }}`)                                                                                  |
| Packaging                     | Single package + subpath exports (`/ai`, `/styles.css` in v0.1; `/dexie`, `/rest` in v0.2)                            |
| Build                         | **tsup** (matches `text-cli`) — package ships React/JSX, not plain TS                                                 |
| AI                            | Presence-driven — no `translate` adapter passed → AI affordances do not render                                        |

---

## The boundary: editor owns the document, host owns the workspace

The single most important scoping decision (resolves matrix divergence #1 + #2).

**Moves into the package** (open-document editor):
`Editor.tsx`, `SplitView.tsx`, `EditorView.tsx`, the `lib/editor/*` extension layer, the panels
(`IssuesPanel`/`IssueRow`, `ReviewLogPanel`/`ReviewEventRow`, `GlossaryPanel`/`GlossaryEntryForm`,
`VersionHistoryPanel`, `SaveIndicator`), and the open-document hooks
(`useAnnotations`, `useSegments`, `useReviewLog`, `useVersionHistory`, `useAutosave` (generic),
`useTMIngestion`, `useProofread`, `useSuggestions`). Plus the **pure** glossary merge functions.

**Stays in skrebe-web** (host chrome / workspace):
`Header.tsx`, `Sidebar.tsx`, `Home.tsx`, `BundleList.tsx`, `NewBundleButton.tsx`, routing, the Next.js
API routes; the **`StorageAdapter` layer** (`useStorageAdapter`, `StorageModeProvider`, IDB + FS
adapters); **all FS-mode orchestration** (`useProjectConfig`, `useExternalEditDetection`,
`useAutosaveOnSwitch`, `activeFilePath`, `adapter.loadByPath`, file tree, `?file=` routing); the
**autosave loop**; and the **live `useEffectiveGlossary` hook** (Dexie-bound via `useLiveQuery`).

**Why FS-mode stays out:** in folder mode the host loads a file into a bundle, hands it to
`<SkrebeEditor bundle onBundleChange>`, and writes the result back through its `FilesystemStorageAdapter`.
The editor never knows it edits a file on disk. The only seam FS-mode needs from the package is an
imperative ref (`getViewState`/`setViewState`) for the host's `useAutosaveOnSwitch` to capture/restore
per-tab cursor + scroll.

---

## Interface contract (v0.1)

```ts
// @papia/skrebe-editor — public API

import type {
  DocumentBundle,
  GlossaryEntry,
  GlossaryPolicy,
  DialectPreference,
  SuggestionCandidate, // NOTE: real export; "SuggestionResult" does not exist
} from "@papia/text-core";

// Defined IN the package (matrix Q6: not exported by text-core):
//   EffectiveGlossaryEntry, EntryOrigin  → moved alongside the pure merge fns
//   BundleListItem                       → v0.2 only (browsing stays in host for v0.1)

interface SkrebeEditorProps {
  // ── Controlled (v0.1) — host owns the bundle, persistence, and autosave ──
  bundle: DocumentBundle;
  onBundleChange: (next: DocumentBundle) => void;

  variant: DialectPreference;
  onVariantChange?: (v: DialectPreference) => void;

  glossary?: EffectiveGlossaryEntry[]; // host-resolved (host runs useEffectiveGlossary)
  saveStatus?: SaveStatus; // host-reported; host owns the autosave loop

  adapters?: {
    translate?: TranslateAdapter; // absent → AI translate hidden
    suggest?: SuggestAdapter; // absent → AI suggest hidden
  };

  features?: FeatureFlags;
  readOnly?: boolean;
  className?: string;

  // ── v0.2 (present in type, guarded off in v0.1) ──
  // store?: BundleStore; bundleId?: string;
  // resolveGlossary?: () => Promise<GlossaryLayers>;
}

// Imperative handle — the one seam FS-mode (host autosave-on-switch) needs.
interface SkrebeEditorHandle {
  getViewState(): EditorViewState;
  setViewState(state: EditorViewState): void;
}
// EditorViewState shape (per-pane cursor + scroll; confirm proofread-overlay state) — see Open Q.

type SaveStatus = "host-managed" | "idle" | "saving" | "saved" | "error";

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
) => Promise<SuggestionCandidate[]>;

// ── Feature flags ───────────────────────────────────────────────────
interface FeatureFlags {
  lint?: boolean; // default true — core proofreading
  glossary?: boolean;
  segments?: boolean;
  reviewLog?: boolean;
  versionHistory?: boolean;
  ai?: boolean; // also implicitly off if no translate/suggest adapter
}

// ── v0.2 — storage seam (single-purpose; glossary NOT folded in here) ──
interface BundleStore {
  load(id: string): Promise<DocumentBundle | null>;
  save(bundle: DocumentBundle): Promise<void>;
  // list()/remove() + BundleListItem arrive with v0.2 browsing
}
```

### Mode resolution rule

- **v0.1:** `bundle` + `onBundleChange` required → controlled. (`store`/`bundleId` are typed but guarded with a dev-error if passed.)
- **v0.2:** `store` + `bundleId` → self-contained; the controller owns internal state, a `useAutosave → store.save` loop, and (optionally) glossary resolution via the injected `resolveGlossary` + exported pure merge.
- Both or neither → development error, mirroring React's controlled/uncontrolled warnings.

---

## Functional Requirements (v0.1 — controlled)

> Derived from the confirmed decisions + reuse matrix. Each FR is the testable contract a Phase 4 reviewer checks against. NFRs follow.

### FR-001: Package scaffold & build

**Description:** A new `packages/skrebe-editor/` publishable under `@papia/skrebe-editor`, built with tsup (`jsx: react-jsx` + `.d.ts`), matching the `text-cli` precedent.
**Acceptance Criteria:**

- [ ] `pnpm --filter @papia/skrebe-editor build` emits `dist/` ESM + type declarations.
- [ ] `react`, `react-dom`, `@codemirror/*`, `@uiw/react-codemirror` are declared `peerDependencies` (host dedupes); `@papia/text-core` is a `dependency`.
- [ ] `package.json` `exports` map declares `.`, `./ai`, `./styles.css` (no `/dexie`, `/rest` in v0.1).
- [ ] `@papia/llm-core` is pulled in **only** via the `/ai` subpath, not the root entry.

### FR-002: Controlled-mode editing contract

**Description:** `<SkrebeEditor bundle onBundleChange variant … />` renders the full open-document editor; the host owns the bundle as source of truth.
**Acceptance Criteria:**

- [ ] Editing the target text calls `onBundleChange(next)` with an updated `DocumentBundle`; the component re-renders from the new `bundle` prop.
- [ ] Multiple `updateBundle` calls within one tick (e.g. AI translate + review event) all land — last-write does not clobber (latestRef guard). Covered by a unit test firing overlapping mutations.
- [ ] Passing `store`/`bundleId` (v0.2 props) in v0.1 raises a dev-time error; passing neither `bundle` nor `store` also errors (mirrors React controlled/uncontrolled warnings).
- [ ] `readOnly` disables all mutating affordances.

### FR-003: Imperative view-state handle

**Description:** A `ref` exposing `getViewState()`/`setViewState()` so the host's `useAutosaveOnSwitch` can capture/restore per-tab cursor + scroll.
**Acceptance Criteria:**

- [ ] `SkrebeEditorHandle.getViewState()` returns per-pane cursor + scroll (source + target); `setViewState()` restores them.
- [ ] Round-trip is lossless: `setViewState(getViewState())` is a no-op on the editor view.
- [ ] `EditorViewState` shape is pinned (Q8) before W3-2, including whether proofread-overlay state rides along.

### FR-004: Feature-flag gating

**Description:** `features={{ lint, glossary, segments, reviewLog, versionHistory, ai }}` narrows the rendered surface.
**Acceptance Criteria:**

- [ ] `lint` defaults true; omitting a flag hides its panel/extension without runtime errors.
- [ ] A lint-only consumer (`features={{ lint: true }}`) renders no glossary/segments/reviewLog/versionHistory/AI affordances.
- [ ] Flag gating covers both panels and the corresponding CodeMirror extensions.

### FR-005: Pure glossary-merge export (resolves Q3)

**Description:** The package exports pure `mergeGlossaries` + `orderPresets` + `EffectiveGlossaryEntry`/`EntryOrigin` types; the live `useEffectiveGlossary` hook stays in skrebe-web.
**Acceptance Criteria:**

- [ ] `glossary/merge.ts` imports no Dexie / `dexie-react-hooks` / `settingsService`.
- [ ] Exported `mergeGlossaries` produces output identical to skrebe-web's current merge for the same layer inputs (regression-tested).
- [ ] The controller consumes `glossary` as a host-resolved prop and never calls `useEffectiveGlossary`.

### FR-006: AI adapters (presence-driven)

**Description:** Optional `adapters.translate` / `adapters.suggest` (wrapping `@papia/llm-core` via `/ai`) drive AI affordances by presence.
**Acceptance Criteria:**

- [ ] No `translate` adapter → AI translate affordance does not render; no `suggest` adapter → suggest affordance does not render.
- [ ] `SuggestAdapter` returns `SuggestionCandidate[]` (the real `@papia/text-core` export — `SuggestionResult` does not exist).
- [ ] Adapters receive `{ variant, glossary?, signal? }`; in-flight requests are abortable via `signal`.

### FR-007: Host-owned autosave / save status as input

**Description:** The autosave loop stays in skrebe-web; `saveStatus` is a prop the component renders, not state it computes.
**Acceptance Criteria:**

- [ ] `SaveIndicator` is driven by the `saveStatus` prop (REUSE confirmed — already prop-driven).
- [ ] The package contains no autosave timer / `StorageAdapter` coupling in v0.1.
- [ ] `SaveStatus` superset value `"host-managed"` renders no indicator (deliberate; documented).

### FR-008: skrebe-web re-integration parity (IDB + FS)

**Description:** skrebe-web's `editor/[id]/page.tsx` open-document slice is replaced by `<SkrebeEditor>`; the host retains FS orchestration, autosave loop, `useEffectiveGlossary`, `StorageAdapter`.
**Acceptance Criteria:**

- [ ] All existing skrebe-web editor tests pass unchanged.
- [ ] Manual/automated smoke confirms parity in **both** IDB and FS modes: edit, lint, proofread, glossary, segments, review log, version history, AI translate/suggest.
- [ ] FS-specific behavior intact: external-edit detection + autosave-on-switch (per-tab cursor/scroll via the ref) still work.
- [ ] `SettingsContext` remains host-only; settings reach the component as props.

### FR-009: Styles delivery

**Description:** `@papia/skrebe-editor/styles.css` ships CSS-custom-property defaults so a bare consumer gets a styled editor (Q4).
**Acceptance Criteria:**

- [ ] Importing `styles.css` yields a visually complete editor without skrebe-web's globals.
- [ ] Tokens are overridable by the host (decision Q4: defaults vs. root-class scope pinned in Phase 2).

### Non-Functional Requirements / Constraints

- **NFR-1 (no backend coupling in root entry):** the `.` entry imports no Dexie, no Next.js, no `/api` fetch. Verified by build-graph inspection.
- **NFR-2 (tree-shaking / wordlist):** the ~3,653-word ALUPEC wordlist (via `@papia/text-core`) is delivered without bloating lint-only consumers — strategy (tree-shake vs lazy `import()`) pinned in Phase 2 (Q5).
- **NFR-3 (backward compatibility):** skrebe-web end-user behavior is unchanged; this is an internal refactor + new package, no user-facing feature change.
- **NFR-4 (React 19 / strict mode):** the component is correct under React 19 strict-mode double-invocation; no effect runs persistence twice.
- **NFR-5 (ALUPEC correctness):** moving the linter must not alter ALUPEC orthography validation output (no diacritics/digraph regressions) — guarded by existing `text-core` tests.

### Architecture questions — resolved in Phase 2

| #   | Resolution                                                                                             | Affects      |
| --- | ------------------------------------------------------------------------------------------------------ | ------------ |
| Q4  | Self-contained `styles.css`: compiled, root-class-scoped (`.skrebe-editor`) utilities + token defaults | FR-009, W2-7 |
| Q5  | Eager/static wordlist for v0.1 (lazy `import()` deferred to v0.2)                                      | NFR-2, W5-2  |
| Q8  | `{ source, target: { cursor, scrollTop } }`; proofread-overlay excluded                                | FR-003, W3-2 |

---

## Package structure & exports

```
packages/skrebe-editor/
├── tsup.config.ts                # jsx: react-jsx + d.ts (per text-cli precedent)
├── package.json
├── vitest.config.ts
├── src/
│   ├── index.ts                  # SkrebeEditor, SkrebeEditorHandle, types, FeatureFlags
│   ├── SkrebeEditor.tsx          # top-level component + ref + (v0.1) controlled wiring
│   ├── controller/
│   │   └── useSkrebeController.ts # open-document state only (see design doc rev. 2)
│   ├── components/               # Editor, SplitView, EditorView, panels (moved)
│   ├── editor/                   # CodeMirror extension layer (moved)
│   ├── hooks/                    # open-document hooks (moved; services injected)
│   ├── glossary/
│   │   └── merge.ts              # PURE mergeGlossaries + orderPresets + types (exported)
│   ├── adapters/
│   │   └── ai.ts                 # createTranslateAdapter / createSuggestAdapter (v0.1)
│   │   # dexie.ts, rest.ts       → v0.2
│   └── styles.css                # CSS custom-property defaults
```

```jsonc
// package.json "exports" — v0.1
{
  ".": "./dist/index.js",
  "./ai": "./dist/adapters/ai.js", // pulls in @papia/llm-core
  "./styles.css": "./dist/styles.css",
  // "./dexie", "./rest" → v0.2
}
```

**Dependency posture:**

- `react`, `react-dom` → **peerDependencies**.
- CodeMirror (`@codemirror/*`, `@uiw/react-codemirror`) → **peerDependencies** (host dedupes).
- `@papia/text-core` → **dependency** (ALUPEC linter + ~3,653-word wordlist).
- `@papia/llm-core` → **dependency of the `/ai` subpath only**.
- `dexie` → **optional peer** (v0.2 `/dexie`).

Lint-only consumer (controlled):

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

v0.2 — Postgres-backed via self-contained `BundleStore`:

```tsx
import { SkrebeEditor } from "@papia/skrebe-editor";
import { createRestAdapter } from "@papia/skrebe-editor/rest"; // v0.2
const store = createRestAdapter({ baseUrl: "/api/bundles" }); // → server → Postgres
<SkrebeEditor store={store} bundleId={id} variant="Sotavento" />;
```

---

## Wave breakdown — v0.1 (controlled)

Effort: **S** ≈ 1–2h · **M** ≈ 2–4h · **L** ≈ half-day+. The orchestrator surface is ~2961 lines; controlled-first is what keeps Wave 3 from inheriting all of it (FS/workspace slice stays in the host).

### Wave 1 — Seams & scaffold (parallel-safe)

| Task | Title                                                                                                                                               | Effort |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| W1-1 | Scaffold `packages/skrebe-editor/` with **tsup** (jsx + d.ts), peerDeps, vitest                                                                     | S      |
| W1-2 | Define `SkrebeEditorProps` (controlled), `SkrebeEditorHandle`, `EditorViewState`, `FeatureFlags`, `TranslateAdapter`/`SuggestAdapter`, `SaveStatus` | M      |
| W1-3 | Export **pure** `mergeGlossaries` + `orderPresets` + `EffectiveGlossaryEntry`/`EntryOrigin` from `glossary/merge.ts` (resolves Q3)                  | M      |
| W1-4 | Redefine package-local types the matrix found missing (`SuggestionCandidate` re-export check)                                                       | S      |
| W1-5 | `createTranslateAdapter` / `createSuggestAdapter` wrapping `llm-core` (`/ai` subpath)                                                               | M      |

### Wave 2 — Move the tree + cut couplings (depends on W1)

| Task | Title                                                                                                                                                                             | Effort |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| W2-1 | Move `Editor.tsx` + pure CM6 extensions (`extensions`, `segment-/glossary-decorations`, `glossary-completion`, `glossary-gaps`, `tm-gutter`, `proofread-apply`/`-events`) — REUSE | M      |
| W2-2 | **ENHANCE** `lint-decorations.ts` — break circular ref into `components/AnnotationTooltip` (co-move)                                                                              | M      |
| W2-3 | **ENHANCE** `proofread-overlay.ts` — relocate `lib/proofread/` subtree (`stale-detector`)                                                                                         | M      |
| W2-4 | **ENHANCE** `SplitView` (co-move `useIsMobile`) + `EditorView` (inject `translationService`/TM/quota instead of importing)                                                        | M      |
| W2-5 | Move panels (Issues, ReviewLog, Glossary, VersionHistory, SaveIndicator) + co-moving types                                                                                        | M      |
| W2-6 | Confirm `SettingsContext` stays in host (matrix: only `page.tsx` consumes it; settings reach children as props)                                                                   | S      |
| W2-7 | Ship `styles.css` with CSS custom-property defaults (Q4)                                                                                                                          | S      |

### Wave 3 — Controller extraction (open-document, controlled) — **highest risk**

| Task | Title                                                                                                                                                                            | Effort |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| W3-1 | Extract open-document state into `useSkrebeController` (bundle, variant, annotations, segments, review log, version history) — controlled-only; `latestRef` multi-mutation guard | **L**  |
| W3-2 | Implement `SkrebeEditorHandle` ref (`get/setViewState`) for host autosave-on-switch                                                                                              | M      |
| W3-3 | **ENHANCE** open-document hooks to inject services: `useTMIngestion`, `useProofread`, `useSuggestions`, `useVersionHistory` (relocate pure `lib/storage/versions` helpers)       | **L**  |
| W3-4 | Feature-flag gating across panels + editor extensions; AI presence-driven rendering                                                                                              | M      |

### Wave 4 — Re-integrate skrebe-web on controlled mode (depends on W3)

| Task | Title                                                                                                                                                                                                     | Effort |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| W4-1 | Replace the open-document slice of `editor/[id]/page.tsx` with `<SkrebeEditor bundle onBundleChange ref … />`; **host retains** FS orchestration, autosave loop, `useEffectiveGlossary`, `StorageAdapter` | **L**  |
| W4-2 | Wire skrebe-web's translate/suggest to its `/api/*` routes via `createTranslateAdapter`/`createSuggestAdapter`                                                                                            | S      |
| W4-3 | Verify parity in **both IDB and FS modes** (existing tests + smoke; external-edit detection + autosave-on-switch still work)                                                                              | M      |

### Wave 5 — Packaging & distribution (v0.1)

| Task | Title                                                                                | Effort |
| ---- | ------------------------------------------------------------------------------------ | ------ |
| W5-1 | Finalize tsup output, peerDeps, `exports` (`.`, `/ai`, `/styles.css`), `sideEffects` | M      |
| W5-2 | Wordlist (~3,653 words) delivery — tree-shake vs. lazy `import()` (Q5)               | S      |
| W5-3 | README + examples (lint-only, controlled, FS-host integration)                       | M      |
| W5-4 | Dual-track release per `RELEASING.md` (`skrebe-editor-v0.1.0`); npm publish ceremony | S      |

---

## Deferred to v0.2 (self-contained + adapters)

- Self-contained mode: second `updateBundle` branch, internal bundle state, `BundleStore.load`, internal `useAutosave → store.save` computing `saveStatus`.
- `/dexie` adapter (wrap existing IDB `StorageAdapter`) and `/rest` adapter (fetch over a configurable URL → e.g. Postgres/Supabase server-side).
- Glossary **resolver** injection (`resolveGlossary`) calling the exported pure merge.
- `list()`/`remove()` on `BundleStore` + package-local `BundleListItem` for hosts that browse.

---

## Open questions

| #   | Question                           | Status                                                                                                                                                                                                                                                                                                                                               |
| --- | ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q1  | Reuse matrix with line citations   | **Resolved** — `reuse-matrix.md` (Phase 0)                                                                                                                                                                                                                                                                                                           |
| Q2  | SettingsContext decoupling depth   | **Resolved** — only `page.tsx` consumes `useSettings`; stays in host, settings flow as props                                                                                                                                                                                                                                                         |
| Q3  | Glossary resolution ownership      | **Resolved** — pure merge fns travel; live hook stays in skrebe-web; host passes resolved `glossary` (controlled)                                                                                                                                                                                                                                    |
| Q6  | text-core type exports             | **Partial** — `DocumentBundle`/`GlossaryEntry`/`GlossaryPolicy`/`DialectPreference` ✅; `BundleListItem` ❌ (host type, v0.2); `SuggestionResult` ❌ → use `SuggestionCandidate`                                                                                                                                                                     |
| Q7  | Spec number                        | **Resolved** — 051                                                                                                                                                                                                                                                                                                                                   |
| Q4  | CSS token strategy                 | **Resolved** (Phase 2) — ship **self-contained** `styles.css`: compiled, **root-class-scoped (`.skrebe-editor`)** Tailwind v4 utilities + token defaults. Drop-in; no Tailwind required in host. (Components use generated utilities like `bg-primary`, not raw `var(--*)`.)                                                                         |
| Q5  | Wordlist delivery                  | **Resolved** (Phase 2) — **eager/static for v0.1** (text-core's `wordlist.ts:11` static import; skrebe-web already ships it → zero regression). Lazy `import()` deferred to v0.2 for external lint-off consumers.                                                                                                                                    |
| Q8  | `EditorViewState` shape            | **Resolved** (Phase 2) — `{ source, target: { cursor: number; scrollTop: number } }`, read from `view.state.selection.main.head` + `view.scrollDOM.scrollTop`. **Proofread-overlay state excluded** (re-derives on remount via the viewEpoch bump). Note: per-tab restore is **new** capability — `useAutosaveOnSwitch` is content-flush only today. |
| Q9  | `SaveIndicator` — REUSE vs ENHANCE | **Resolved** — verified `SaveIndicator({ status })` is already prop-driven (`components/SaveIndicator.tsx:3-7`) → **REUSE**. Caveat: its prop type omits `"host-managed"` (renders nothing for it; documented in FR-007)                                                                                                                             |
