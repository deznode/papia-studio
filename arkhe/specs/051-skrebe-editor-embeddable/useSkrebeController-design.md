# `useSkrebeController` — Design Blueprint (rev. 2)

**Companion to:** `spec.md` (Wave 3, tasks W3-1 / W3-2)
**Spec:** 051-skrebe-editor-embeddable
**Revised:** 2026-06-05 — reconciled with the Phase 0 reuse matrix.

> **What changed in rev. 2** (three decisions from the reuse-matrix pass):
>
> 1. **FS-mode stays in the host.** The controller is re-scoped to **open-document state only**; the workspace/filesystem orchestration the matrix found in `page.tsx` does **not** move into the package.
> 2. **Glossary (Q3) corrected.** The live `useEffectiveGlossary` hook stays in skrebe-web (it's Dexie-bound). The package exports the **pure merge functions** only. The controller receives a resolved `glossary` — it does **not** call the hook. (My rev. 1 "add an `override` param" plan was wrong: a `useLiveQuery`-bound hook can't decouple via a param.)
> 3. **Controlled mode ships first (v0.1).** Self-contained mode + `BundleStore` + adapters move to v0.2. The controller is built controlled-only, with the normalization seam pre-cut so v0.2 drops in without restructuring.

---

## The boundary: editor owns the open document, host owns the workspace

This is the load-bearing decision. The reuse matrix showed `page.tsx` (~2961 lines) is two things tangled together: an **open-document editor** and a **workspace shell**. Only the first moves.

| Stays in the **host** (skrebe-web chrome)                                                                              | Moves into the **package** (controller + tree)                      |
| ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `useStorageAdapter` / `StorageModeProvider` (IDB vs FS)                                                                | open `bundle` + all mutations to it                                 |
| FS-mode: `useProjectConfig`, `useExternalEditDetection`, `useAutosaveOnSwitch`, `activeFilePath`, `adapter.loadByPath` | `variant`, annotations, segments, review log, version history       |
| file tree, `ProjectPanel`, section classification, `?file=` routing                                                    | the editor extensions, panels, and editor sub-hooks                 |
| **the autosave loop** (host persists via its `StorageAdapter`)                                                         | view state, exposed to the host via an imperative ref               |
| **the live `useEffectiveGlossary` hook** (Dexie-bound)                                                                 | the **pure** `mergeGlossaries` / `orderPresets` (exported for v0.2) |

**skrebe-web runs on controlled mode for both IDB and FS.** Because FS orchestration never moves, every filesystem feature stays intact — the host loads a file into a bundle, feeds it to `<SkrebeEditor bundle onBundleChange>`, and writes the result back through its `FilesystemStorageAdapter`. The editor never knows it's editing a file on disk. This is what collapses the "extract 2961 lines" risk into "lift the open-document state."

The one seam FS-mode needs from the package is an imperative ref so the host's `useAutosaveOnSwitch` can capture/restore per-tab cursor + scroll:

```ts
interface SkrebeEditorHandle {
  getViewState(): EditorViewState; // { source, target: {cursor, scroll} }
  setViewState(state: EditorViewState): void;
}
```

You already have the ref pattern (`sourceEditorRef`, `proofreadBridgeHandlersRef`), so this is an addition, not a migration.

---

## The one principle (unchanged)

The controlled/self-contained branch lives **only** where the controller produces:

```
{ bundle, updateBundle }
```

Everything below — sub-hooks, panels, the editor — consumes that pair and is mode-blind. In **v0.1 only the controlled branch is implemented**; the seam is pre-cut so v0.2's self-contained branch slots in without touching anything downstream.

---

## State ownership (v0.1 — controlled)

| State                             | Source                                         | Notes                                                 |
| --------------------------------- | ---------------------------------------------- | ----------------------------------------------------- |
| `bundle`                          | `props.bundle`                                 | host is the source of truth                           |
| bundle mutations                  | `onBundleChange(next)`                         | host persists (incl. FS write-back)                   |
| `variant`                         | `props.variant` (+ optional `onVariantChange`) | uncontrolled fallback allowed                         |
| `glossary`                        | `props.glossary` (host-resolved array)         | host runs `useEffectiveGlossary`, passes result       |
| `saveStatus`                      | `props.saveStatus`                             | **input** — host owns the autosave loop, reports down |
| view state                        | imperative ref                                 | host captures/restores on file switch                 |
| review events / version snapshots | bundle mutations via `updateBundle`            | mode-agnostic                                         |

> **v0.2 (self-contained)** will add: internal `bundle` state loaded via `BundleStore.load(bundleId)`; an internal `useAutosave` → `store.save` that _computes_ `saveStatus`; and an optional glossary **resolver** injection that calls the exported pure merge. None of these exist in v0.1.

---

## Signature & return (v0.1)

```ts
type DialectPreference = "Sotavento" | "Barlavento";
type SaveStatus = "host-managed" | "idle" | "saving" | "saved" | "error";

interface ControllerInput {
  // controlled (v0.1)
  bundle: DocumentBundle;
  onBundleChange: (next: DocumentBundle) => void;

  variant: DialectPreference;
  onVariantChange?: (v: DialectPreference) => void;

  glossary?: EffectiveGlossaryEntry[]; // host-resolved; default []
  saveStatus?: SaveStatus; // host-reported; default "host-managed"

  adapters?: { translate?: TranslateAdapter; suggest?: SuggestAdapter };
  features?: FeatureFlags;

  // v0.2 — present in the type, ignored/guarded in v0.1:
  // store?: BundleStore; bundleId?: string;
  // resolveGlossary?: () => Promise<GlossaryLayers>;
}

interface ControllerResult {
  bundle: DocumentBundle;
  updateBundle: (updater: (prev: DocumentBundle) => DocumentBundle) => void;

  variant: DialectPreference;
  setVariant: (v: DialectPreference) => void;

  annotations: Annotation[];
  segments: SegmentWithPosition[];
  reviewLog: ReturnType<typeof useReviewLog>;
  versionHistory: ReturnType<typeof useVersionHistory>;
  glossary: EffectiveGlossaryEntry[];

  saveStatus: SaveStatus; // passthrough in v0.1
  features: Required<FeatureFlags>;
  ai: {
    translate?: TranslateAdapter;
    suggest?: SuggestAdapter;
    available: boolean;
  };

  actions: {
    approveSegment: (id: string) => void;
    dismissAnnotation: (id: string) => void;
    applyFix: (annotation: Annotation) => void;
    addToGlossary: (entry: Omit<GlossaryEntry, "id">) => void;
    onReviewEvent: (event: ReviewEventInput) => void;
  };
}
```

**Type corrections from the matrix:** AI suggestions return `SuggestionCandidate[]` (the real `text-core` export), not `SuggestionResult`. `BundleListItem` / `list?()` are **dropped from v0.1** — browsing/listing stays in the host, so the package needs neither until v0.2.

---

## Implementation sketch (v0.1 — controlled-only)

```ts
export function useSkrebeController(input: ControllerInput): ControllerResult {
  const {
    bundle,
    onBundleChange,
    variant: variantProp,
    onVariantChange,
    glossary = EMPTY_GLOSSARY,
    saveStatus = "host-managed",
    adapters,
    features: featuresInput,
  } = input;

  // ── The normalized pair — the ONLY place mode will ever matter ──
  //     v0.1: controlled only. v0.2 self-contained plugs in HERE.
  const latestRef = useRef(bundle); // latest-wins across multi-mutation ticks
  latestRef.current = bundle;

  const updateBundle = useCallback(
    (updater: (prev: DocumentBundle) => DocumentBundle) => {
      const next = updater(latestRef.current);
      latestRef.current = next;
      onBundleChange(next); // host persists (IDB or FS)
      // v0.2 self-contained: else setInternalBundle(next)
    },
    [onBundleChange]
  );

  // ── Variant: controlled/uncontrolled, lightweight ──────────────
  const [internalVariant, setInternalVariant] = useState(variantProp);
  const variant = onVariantChange ? variantProp : internalVariant;
  const setVariant = onVariantChange ?? setInternalVariant;

  // ── Review events are just a specialized bundle mutation ────────
  const onReviewEvent = useCallback(
    (event: ReviewEventInput) =>
      updateBundle((prev) => ({
        ...prev,
        reviewLog: [...(prev.reviewLog ?? []), withMeta(event)],
      })),
    [updateBundle]
  );

  // ── Sub-hooks consume the normalized pair, mode-blind ───────────
  //     glossary is host-resolved input — NO useEffectiveGlossary here.
  const features = normalizeFeatures(featuresInput, adapters);
  const annotations = useAnnotations(bundle, { glossary, features });
  const segments = useSegments(bundle, updateBundle, onReviewEvent);
  const reviewLog = useReviewLog(bundle.reviewLog);
  const versionHistory = useVersionHistory(bundle, updateBundle);

  return {
    bundle,
    updateBundle,
    variant,
    setVariant,
    annotations,
    segments,
    reviewLog,
    versionHistory,
    glossary,
    saveStatus, // passthrough; host owns the loop in v0.1
    features,
    ai: { ...adapters, available: features.ai && !!adapters?.translate },
    actions: {
      /* approveSegment, dismissAnnotation, applyFix, addToGlossary, onReviewEvent */
    },
  };
}
```

Note how much _thinner_ this is than rev. 1: no load effect, no internal bundle state, no autosave timer, no glossary hook. In v0.1 the controller is almost pure derivation over a host-owned bundle. That is the point — it's why controlled-first is the low-risk path.

---

## Correctness points worth defending in review

1. **`latestRef` still earns its place.** Even in controlled mode, one user action can fire several mutations in a tick (an AI translate that also writes a review event). Reading `latestRef.current` rather than the render-time `bundle` stops the second mutation clobbering the first. Worth a unit test that fires overlapping `updateBundle` calls and asserts both land. (This is the one spot controlled mode is subtler than self-contained.)

2. **Glossary is input, not computation.** The controller never imports Dexie. The host runs `useEffectiveGlossary` and passes the resolved array. The package separately exports the **pure** `mergeGlossaries` + `orderPresets` + `EffectiveGlossaryEntry`/`EntryOrigin` types, so v0.2 self-contained mode can resolve glossary layers through an injected resolver and call the same pure merge. This is the concrete resolution of spec **Q3** — pure functions travel, the live hook stays.

3. **Autosave is host-owned in v0.1.** The controller receives `saveStatus` and passes it through; `SaveIndicator` (which the matrix moves into the package) is driven by that prop. The autosave loop — and its coupling to the `StorageAdapter` — stays in skrebe-web. v0.2 self-contained mode is the only place the controller will own a `useAutosave` → `store.save` loop.

---

## What `SkrebeEditor.tsx` adds around the headless controller

- renders before the editor when the host signals a non-ready state (the host owns load, so this is a simple `if (!bundle)` guard in v0.1, not the `status` machine rev. 1 had);
- forwards the imperative `ref` (`getViewState`/`setViewState`) for the host's autosave-on-switch;
- wires keyboard shortcuts (`Cmd+Shift+A` approve, `Cmd+Shift+R` review log, `Cmd+Shift+K` add-to-glossary) to `controller.actions` (they need DOM focus);
- gates panels on `controller.features`;
- threads `controller.bundle` / `annotations` / `segments` / `glossary` into `EditorView` → `SplitView` exactly as `page.tsx` does today.

From `EditorView` downward, **nothing changes** — the props are identical to the current orchestrator's. The extraction is contained to lifting the open-document state-owning slice of `page.tsx` into this hook, while the workspace/FS slice stays put.

---

## Phasing recap

- **v0.1 — controlled only.** This hook (as above) + feature flags + imperative ref + styles + tsup packaging. Integration target: skrebe-web on controlled mode for **both** IDB and FS. Proves the extraction against the hardest real consumer; FS features untouched.
- **v0.2 — self-contained + adapters.** Implement the second `updateBundle` branch, the `BundleStore` load/autosave path, `/dexie` + `/rest` subpaths, and the glossary resolver. Serves external npm consumers.

**Build:** tsup (matching `text-cli`), `jsx: react-jsx` + d.ts; `react`/`react-dom`/`@codemirror/*`/`@uiw/react-codemirror` as peerDeps; `@papia/text-core` as dep; `@papia/llm-core` as dep of the `/ai` subpath only.
