# @papia/skrebe-editor

Embeddable Skrebe **open-document editor** as a React component — ALUPEC
lint/proofread, glossary, segments, review log, version history, and AI
translate/suggest, narrowable via feature flags.

> **Status: v0.1 (spec 051).** Controlled mode only — the host owns the bundle,
> persistence, the autosave loop, filesystem/workspace orchestration, and the
> (Dexie-bound) glossary resolver. Self-contained mode (`BundleStore`), the
> `/dexie` and `/rest` storage adapters, and glossary-resolver injection are
> deferred to v0.2 (see [Roadmap](#roadmap-v02)).

## Install

```bash
pnpm add @papia/skrebe-editor
```

`react`, `react-dom`, and `@codemirror/*` are **peer dependencies** (the host
dedupes them) — install them in the host app:

```bash
pnpm add react react-dom \
  @codemirror/state @codemirror/view @codemirror/autocomplete \
  @codemirror/commands @codemirror/lang-markdown @codemirror/language
```

`@papia/text-core` is a regular dependency (it carries the eagerly-bundled
ALUPEC wordlist — see [Wordlist delivery](#wordlist-delivery)). `@papia/llm-core`
is pulled in **only** when you import the `/ai` subpath.

The package is **ESM-only** (no CommonJS `require`) — it targets React 19 /
Next.js App Router and other modern ESM hosts.

## Entry points

| Import                            | Contains                                                                                                     |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `@papia/skrebe-editor`            | `SkrebeEditor`, `useSkrebeController`, public types, `mergeGlossaries` / `orderPresets`, open-document hooks |
| `@papia/skrebe-editor/ai`         | `createTranslateAdapter` / `createSuggestAdapter` (pulls `llm-core`)                                         |
| `@papia/skrebe-editor/styles.css` | Self-contained, `.skrebe-editor`-scoped styles                                                               |

The root entry never imports `@papia/llm-core`, Dexie, or Next.js (NFR-1), so a
lint-only consumer never pays for the LLM stack.

## Styling

Import the compiled stylesheet **once** in your app. It is fully self-contained
(compiled Tailwind v4 utilities + design tokens, **no preflight**) and scoped
under `.skrebe-editor`, so it never bleeds into the host page:

```ts
import "@papia/skrebe-editor/styles.css";
```

Override the design tokens by redefining the CSS custom properties on (or above)
the `.skrebe-editor` root — e.g. `--primary`, `--background`, `--foreground`.

---

## Example 1 — lint-only (minimal)

The smallest useful embed: an ALUPEC proofreading pane with no glossary,
segments, review log, version history, or AI. `features={{ lint: true }}`
renders nothing else.

```tsx
import { useState } from "react";
import { SkrebeEditor } from "@papia/skrebe-editor";
import type { DocumentBundle } from "@papia/text-core";
import "@papia/skrebe-editor/styles.css";

const initialBundle: DocumentBundle = {
  version: "0.3",
  meta: {
    id: "demo-1",
    title: "Untitled",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  mode: "monolingual",
  target: { text: "Bon dia, mundu!" },
  reviewLog: [],
  versions: [],
};

export function LintOnly() {
  const [bundle, setBundle] = useState(initialBundle);

  return (
    <div className="skrebe-editor" style={{ height: "100vh" }}>
      <SkrebeEditor
        bundle={bundle}
        onBundleChange={setBundle}
        variant="sotavento"
        features={{ lint: true }}
      />
    </div>
  );
}
```

`variant` is the ALUPEC dialect the linter targets
(`"sotavento" | "barlavento" | "general"`).

---

## Example 2 — controlled, with AI translate + suggest

Enable the full panel set and wire AI affordances. AI is **presence-driven**:
an affordance renders only when its adapter is supplied (FR-006), so passing
only `translate` shows translate but hides suggest.

Build the adapters from the `/ai` subpath. The factories are **transport-based**
— you inject the function that performs the actual call (an HTTP route, a direct
`@papia/llm-core` call with your own key, etc.) and the factory contributes the
glossary/shape normalization:

```tsx
import { useMemo, useState } from "react";
import { SkrebeEditor } from "@papia/skrebe-editor";
import {
  createTranslateAdapter,
  createSuggestAdapter,
} from "@papia/skrebe-editor/ai";
import type { DocumentBundle } from "@papia/text-core";
import "@papia/skrebe-editor/styles.css";

export function Controlled({ initial }: { initial: DocumentBundle }) {
  const [bundle, setBundle] = useState(initial);
  const [variant, setVariant] = useState<
    "sotavento" | "barlavento" | "general"
  >("sotavento");

  const adapters = useMemo(
    () => ({
      translate: createTranslateAdapter(
        async ({ text, variant, glossary, signal }) => {
          const res = await fetch("/api/translate", {
            method: "POST",
            body: JSON.stringify({ text, variant, glossary }),
            signal,
          });
          return res.json(); // → { translation: string }
        }
      ),
      suggest: createSuggestAdapter(
        async ({ text, variant, glossary, signal }) => {
          const res = await fetch("/api/suggest", {
            method: "POST",
            body: JSON.stringify({ text, variant, glossary }),
            signal,
          });
          return res.json(); // → { text, confidence?, rationale? }[]
        }
      ),
    }),
    []
  );

  return (
    <div className="skrebe-editor" style={{ height: "100vh" }}>
      <SkrebeEditor
        bundle={bundle}
        onBundleChange={setBundle}
        variant={variant}
        onVariantChange={setVariant}
        glossary={[]} // host-resolved effective glossary
        saveStatus="saved" // host owns the autosave loop in v0.1
        adapters={adapters}
        features={{
          lint: true,
          glossary: true,
          segments: true,
          reviewLog: true,
          versionHistory: true,
          ai: true,
        }}
      />
    </div>
  );
}
```

The glossary you pass is the **host-resolved effective glossary**. The pure
merge helpers are exported if you resolve layers yourself:

```ts
import { mergeGlossaries, orderPresets } from "@papia/skrebe-editor";
```

---

## Example 3 — FS-host integration (per-tab cursor/scroll)

When the host persists to the filesystem (or any multi-document workspace), it
typically swaps `bundle` as the user switches tabs and runs its **own** autosave
loop. Two seams make that lossless:

- **`saveStatus="host-managed"`** — the host drives save UX itself, so the
  built-in `SaveIndicator` stays silent.
- the **imperative ref** (`getViewState()` / `setViewState()`) — capture the
  per-pane cursor + scroll before a tab switch and restore it after, so each
  document reopens exactly where the user left it (FR-003).

```tsx
import { useRef } from "react";
import { SkrebeEditor } from "@papia/skrebe-editor";
import type { SkrebeEditorHandle, EditorViewState } from "@papia/skrebe-editor";
import type { DocumentBundle } from "@papia/text-core";
import "@papia/skrebe-editor/styles.css";

export function FsHost({
  bundle,
  onBundleChange,
  variant,
  // host-owned: maps a document id → its last EditorViewState
  rememberViewState,
  recallViewState,
  activeId,
}: {
  bundle: DocumentBundle;
  onBundleChange: (b: DocumentBundle) => void;
  variant: "sotavento" | "barlavento" | "general";
  rememberViewState: (id: string, vs: EditorViewState) => void;
  recallViewState: (id: string) => EditorViewState | undefined;
  activeId: string;
}) {
  const editor = useRef<SkrebeEditorHandle>(null);

  // Call this from your tab-switch handler, BEFORE changing `bundle`:
  function onBeforeSwitch() {
    const vs = editor.current?.getViewState();
    if (vs) rememberViewState(activeId, vs);
  }

  // Call this AFTER the new bundle has mounted (e.g. in a layout effect keyed
  // on activeId):
  function onAfterSwitch(nextId: string) {
    const vs = recallViewState(nextId);
    if (vs) editor.current?.setViewState(vs);
  }

  return (
    <div className="skrebe-editor" style={{ height: "100vh" }}>
      <SkrebeEditor
        ref={editor}
        bundle={bundle}
        onBundleChange={onBundleChange}
        variant={variant}
        saveStatus="host-managed"
        features={{ lint: true, glossary: true, segments: true }}
      />
    </div>
  );
}
```

> **Note:** `skrebe-web` (the reference host) consumes `useSkrebeController`
> directly rather than rendering `<SkrebeEditor>`, because it reuses its own
> chrome (file tree, header, mobile bottom-sheet). That hook is exported for
> hosts that need the same — but `<SkrebeEditor>` is the supported entry point
> for external embedders, and the ref seam above is the one FS hosts need.

---

## Feature flags

| Flag             | Default | Gates                                                         |
| ---------------- | ------- | ------------------------------------------------------------- |
| `lint`           | `true`  | ALUPEC linting + Issues panel + CM6 lint marks                |
| `glossary`       | `false` | Glossary panel + completion/decoration extensions             |
| `segments`       | `false` | Segment approval + TM gutter                                  |
| `reviewLog`      | `false` | Review-log panel                                              |
| `versionHistory` | `false` | Version-history panel                                         |
| `ai`             | `false` | AI translate/suggest — **also** requires the matching adapter |

Omitting a flag hides its panel **and** its CodeMirror extension with no runtime
error.

## Wordlist delivery

The ALUPEC validation wordlist ships **eagerly** via `@papia/text-core` (a
static `import … with { type: "json" }`), so it is present the moment the linter
runs — no async load, no flash of unvalidated text. Because `@papia/text-core`
is a shared dependency, the wordlist is delivered transitively and deduped
rather than re-bundled into this package.

## Roadmap (v0.2)

- **Self-contained mode** — `BundleStore` (`load`/`save`), `/dexie` + `/rest`
  storage adapters, and glossary-resolver injection so consumers without an
  existing persistence layer can drop the editor in.
- **Lazy wordlist** — an optional dynamic `import()` of the wordlist for
  consumers that want to defer the (eager today) payload.
- Document browsing surface (`list()` / `remove()` + a bundle list-item type).

## License

MIT — see [LICENSE](./LICENSE).
