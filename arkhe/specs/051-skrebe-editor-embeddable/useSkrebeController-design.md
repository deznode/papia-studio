# `useSkrebeController` — Design Blueprint

**Companion to:** `skrebe-editor-embeddable-spec.md` (Wave 3, tasks W3-1 / W3-2)
**Purpose:** Lift the `app/editor/[id]/page.tsx` state machine into a single mode-aware hook that the presentational tree consumes uniformly.

---

## The one principle

The controlled/self-contained branch lives **only at the top of the hook**, where it produces a single normalized pair:

```
{ bundle, updateBundle }
```

Everything below that line — every sub-hook, every panel, the editor itself — consumes that pair and is **mode-agnostic**. This is what keeps the branch from metastasizing through the component tree. If a sub-hook ever needs to know which mode it's in, the abstraction has leaked and should be fixed at the top, not patched downstream.

---

## State ownership

| State                             | Controlled mode                                                | Self-contained mode                                    |
| --------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------ |
| `bundle`                          | from `props.bundle`                                            | internal `useState`, loaded via `store.load(bundleId)` |
| bundle mutations                  | `onBundleChange(next)` → host persists                         | `setInternalBundle` → autosave → `store.save`          |
| `variant`                         | `props.variant` (+ `onVariantChange`)                          | `props.variant` or internal fallback                   |
| `glossary`                        | `props.glossary` (host-resolved)                               | `useEffectiveGlossary` over the store                  |
| persistence                       | **host's job** — controller never saves                        | controller's job, via the store adapter                |
| review events / version snapshots | bundle mutations → flow through `updateBundle` (mode-agnostic) | same                                                   |

Key consequence: **autosave-to-store runs in self-contained mode only.** In controlled mode the controller never persists; review events and version snapshots are just bundle mutations that flow out through `onBundleChange`, and the host decides what to do with them.

---

## Signature & return shape

```ts
type Mode = "controlled" | "self-contained";
type Status = "loading" | "ready" | "not-found" | "error";

interface ControllerInput {
  // controlled
  bundle?: DocumentBundle;
  onBundleChange?: (next: DocumentBundle) => void;
  // self-contained
  store?: BundleStore;
  bundleId?: string;
  // common
  variant: DialectPreference;
  onVariantChange?: (v: DialectPreference) => void;
  glossary?: GlossaryEntry[];
  adapters?: { translate?: TranslateAdapter; suggest?: SuggestAdapter };
  features?: FeatureFlags;
}

interface ControllerResult {
  status: Status;
  bundle: DocumentBundle | null;
  updateBundle: (updater: (prev: DocumentBundle) => DocumentBundle) => void;

  variant: DialectPreference;
  setVariant: (v: DialectPreference) => void;

  annotations: Annotation[];
  segments: SegmentWithPosition[];
  reviewLog: ReturnType<typeof useReviewLog>;
  versionHistory: ReturnType<typeof useVersionHistory>;
  glossary: GlossaryEntry[];

  saveStatus: "host-managed" | "idle" | "saving" | "saved" | "error";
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

---

## Implementation sketch

```ts
export function useSkrebeController(input: ControllerInput): ControllerResult {
  const {
    bundle: bundleProp,
    onBundleChange,
    store,
    bundleId,
    variant: variantProp,
    onVariantChange,
    glossary: glossaryProp,
    adapters,
    features: featuresInput,
  } = input;

  // ── 1. Resolve mode once, fail loudly on ambiguity ──────────────
  const mode = useMemo<Mode>(() => {
    const controlled = bundleProp !== undefined && onBundleChange !== undefined;
    const selfContained = store !== undefined && bundleId !== undefined;
    if (controlled && selfContained)
      throw new Error(
        "SkrebeEditor: pass either (bundle + onBundleChange) OR (store + bundleId), not both."
      );
    if (!controlled && !selfContained)
      throw new Error(
        "SkrebeEditor: requires (bundle + onBundleChange) OR (store + bundleId)."
      );
    return controlled ? "controlled" : "self-contained";
  }, [bundleProp, onBundleChange, store, bundleId]);

  // ── 2. Self-contained: own the bundle, load it ──────────────────
  const [internalBundle, setInternalBundle] = useState<DocumentBundle | null>(
    null
  );
  const [status, setStatus] = useState<Status>(
    mode === "controlled" ? "ready" : "loading"
  );

  useEffect(() => {
    if (mode !== "self-contained" || !store || !bundleId) return;
    let cancelled = false;
    setStatus("loading");
    store
      .load(bundleId)
      .then((b) => {
        if (!cancelled) {
          setInternalBundle(b);
          setStatus(b ? "ready" : "not-found");
        }
      })
      .catch(() => {
        if (!cancelled) setStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, [mode, store, bundleId]);

  // ── 3. The normalized pair — the ONLY place mode matters ────────
  const bundle = mode === "controlled" ? (bundleProp ?? null) : internalBundle;

  // ref-to-latest so rapid functional updates in one tick don't stale
  const latestRef = useRef(bundle);
  latestRef.current = bundle;

  const updateBundle = useCallback(
    (updater: (prev: DocumentBundle) => DocumentBundle) => {
      const prev = latestRef.current;
      if (!prev) return;
      const next = updater(prev);
      latestRef.current = next;
      if (mode === "controlled") onBundleChange!(next);
      else setInternalBundle(next);
    },
    [mode, onBundleChange]
  );

  // ── 4. Autosave: self-contained ONLY ────────────────────────────
  const saveStatus = useAutosave(
    mode === "self-contained" ? internalBundle : null,
    mode === "self-contained" && store ? store.save : undefined
  ); // returns "host-managed" when disabled

  // ── 5. Variant: controlled/uncontrolled, same shape ─────────────
  const [internalVariant, setInternalVariant] = useState(variantProp);
  const variant = onVariantChange ? variantProp : internalVariant;
  const setVariant = onVariantChange ?? setInternalVariant;

  // ── 6. Glossary: always call the hook (no conditional hooks),
  //       prop overrides store-resolved value (resolves spec Q3) ───
  const effectiveGlossary = useEffectiveGlossary({
    store: mode === "self-contained" ? store : undefined,
    override: glossaryProp, // when present, returned as-is
    bundleGlossary: bundle?.glossary,
  });

  // ── 7. Review events are just a specialized bundle mutation ─────
  const onReviewEvent = useCallback(
    (event: ReviewEventInput) =>
      updateBundle((prev) => ({
        ...prev,
        reviewLog: [...(prev.reviewLog ?? []), withMeta(event)],
      })),
    [updateBundle]
  );

  // ── 8. Sub-hooks consume the normalized pair, mode-blind ────────
  const features = normalizeFeatures(featuresInput, adapters);
  const annotations = useAnnotations(bundle, {
    glossary: effectiveGlossary,
    features,
  });
  const segments = useSegments(bundle, updateBundle, onReviewEvent);
  const reviewLog = useReviewLog(bundle?.reviewLog);
  const versionHistory = useVersionHistory(bundle, updateBundle);

  return {
    status,
    bundle,
    updateBundle,
    variant,
    setVariant,
    annotations,
    segments,
    reviewLog,
    versionHistory,
    glossary: effectiveGlossary,
    saveStatus,
    features,
    ai: { ...adapters, available: features.ai && !!adapters?.translate },
    actions: {
      /* approveSegment, dismissAnnotation, applyFix, addToGlossary, onReviewEvent */
    },
  };
}
```

---

## Three correctness points worth defending in review

1. **`latestRef` for functional updates.** In controlled mode the "previous" bundle is whatever the host last passed, but several mutations can fire in one tick (e.g. an AI translate that also writes a review event). Reading `latestRef.current` rather than the render-time `bundle` prevents the second mutation from clobbering the first. This is the one place controlled mode is subtly harder than self-contained.

2. **No conditional hooks for glossary.** `useEffectiveGlossary` is always called; the `override` parameter makes it return the prop verbatim in controlled mode and merge over the store in self-contained mode. This keeps hook order stable (React's rule) while still honoring host-resolved glossaries. This is the concrete resolution of spec **Q3**.

3. **Autosave gated by mode, not by a flag inside the loop.** Passing `null`/`undefined` into `useAutosave` when controlled means the debounce timer never arms — cleaner than an `if (controlled) return` sprinkled through the save path, and it lets `saveStatus` report `"host-managed"` so the `SaveIndicator` can show the right thing (or nothing) without special-casing.

---

## What this leaves to the component (`SkrebeEditor.tsx`)

The controller is headless. `SkrebeEditor.tsx` calls it, then:

- renders `status` states (loading / not-found / error) before the editor,
- wires keyboard shortcuts (`Cmd+Shift+A` approve, `Cmd+Shift+R` review log, `Cmd+Shift+K` add-to-glossary) to `controller.actions`, since those need DOM focus,
- gates panels on `controller.features`,
- threads `controller.bundle`, `annotations`, `segments`, `glossary` into `EditorView` / `SplitView` exactly as `page.tsx` does today.

That last point is the reassuring part: from `EditorView` downward, **nothing changes** — the props it receives are identical to the current orchestrator's. The extraction is contained entirely in moving the state-owning half of `page.tsx` into this hook.
