# SkrebeEditor Developer Guide + Live Playground — Design

**Date:** 2026-06-06
**Status:** Approved (brainstorming) — pending spec review
**Context:** spec 051 (`@papia/skrebe-editor` v0.1), `examples/harness/` consumer harness
**Related:** `arkhe/specs/051-skrebe-editor-embeddable/` (verification-report.md flag #1)

---

## Problem

`@papia/skrebe-editor` is a publishable, embeddable React component, but skrebe-web
consumes it via the `useSkrebeController` hook and renders its **own** component
copies — so `<SkrebeEditor>` itself is never dogfooded by a real app. A developer
(internal or external) who wants to drop the component into their project has no
single place that shows: how to install it, what every prop does, how the layout
responds to configuration, and how to wire the real integration seams (AI
adapters, the FS-host imperative ref, host-resolved glossary).

The `examples/harness/` app already proves the built package renders in a browser
(6 Playwright tests). This work grows that harness into a **developer guide with a
live playground**: the canonical "how do I use this component" page, which also
remains the embeddable-contract test gate.

## Goals

- One scrollable page: a live, interactive `<SkrebeEditor>` driven by visible
  controls, **plus** prose sections (install, props reference, recipes, theming).
- A **live code snippet** that regenerates to match the current control state,
  with a Copy button — so the playground is self-documenting and "what you see"
  can never drift from "the code you'd copy".
- Cover **full integration patterns**: controlled bundle, feature flags, AI
  translate/suggest adapters (`/ai` subpath), the FS-host `getViewState`/
  `setViewState` ref, and host-resolved glossary.
- Stay in the Vite harness so it keeps consuming the **built** package (`dist/` +
  `exports` map + `styles.css`) exactly like an external developer would.
- Keep the existing Playwright gate green; extend it for the new behaviours.

## Non-goals

- Not a route in the shipping Next.js app (weaker as a real-consumer test).
- No syntax-highlighting dependency (plain monospace `<pre>` + Copy — YAGNI).
- No MDX / docs framework. Hand-built React page.
- Does **not** change `@papia/skrebe-editor` itself, and does **not** close
  verification flag #1 (making skrebe-web render `<SkrebeEditor>` — that is a
  separate v0.2 task). This guide proves the component works as an embeddable
  independent of the app.

## Approach

Hand-built React page with a single shared `config` state at the top of `App`.
That state fans out to: the live editor, the live snippet, and the controls. Two
**pure functions** keep the editor and the snippet in lockstep:

- `buildBundle(config)` → a valid `DocumentBundle` (decides mono vs bilingual by
  adding/removing `source`, preserving typed content across toggles).
- `buildSnippet(config)` → the matching `<SkrebeEditor …>` JSX string, emitting
  **only non-default props** so the snippet stays minimal.

Rejected alternatives: MDX (adds a Vite plugin + muddies the clean-consumer
story); Storybook/Ladle (different tool, not the single-page guide requested,
heavy).

## Architecture

```
examples/harness/src/
├── App.tsx                  # composes nav + sections; owns config + bundle state
├── guide/
│   ├── config.ts            # GuideConfig type, DEFAULT_CONFIG, buildBundle(), buildSnippet()  ← pure
│   ├── config.test.ts       # vitest unit tests for the two pure builders
│   ├── Playground.tsx       # Controls + live <SkrebeEditor> + live snippet
│   ├── Controls.tsx         # mode / variant / flags / sidebar / theme / height / AI / readOnly
│   ├── CodeBlock.tsx        # <pre> + Copy button
│   └── sections/
│       ├── Install.tsx
│       ├── PropsReference.tsx
│       ├── Recipes.tsx
│       └── Theming.tsx
├── bundle.ts                # sample bundles (bilingual + monolingual seeds)
└── guide.css                # the GUIDE PAGE's own chrome (distinct from the package's styles.css)
```

**Data flow:**

```
config (App state) ──┬─ buildBundle(config) ─▶ bundle ─▶ <SkrebeEditor bundle … />
                     ├─ derived props (variant, features, adapters, readOnly, theme, height)
                     └─ buildSnippet(config) ─▶ CodeBlock (Copy)
Controls ─ onChange ─▶ setConfig
```

`buildBundle` is the single source of mono/bilingual truth: monolingual drops
`source` and sets `mode: "monolingual"`; bilingual restores the seeded source.
Theme toggles a `.dark` class on the playground's editor wrapper (the package
ships `.dark .skrebe-editor` tokens). Height sets the wrapper's inline height
(the component is `h-full`, so it fills whatever container it's given).

## GuideConfig

```ts
interface GuideConfig {
  mode: "bilingual" | "monolingual";
  variant: "sotavento" | "barlavento" | "general";
  features: {
    lint: boolean;
    glossary: boolean;
    segments: boolean;
    reviewLog: boolean;
    versionHistory: boolean;
    ai: boolean;
  };
  aiAdapter: boolean; // whether a stub translate adapter is passed
  readOnly: boolean;
  theme: "light" | "dark";
  height: 360 | 520 | 720 | "viewport";
}
```

## Controls → props → demonstrated behaviour

| Control            | Drives                   | Demonstrates                                                   |
| ------------------ | ------------------------ | -------------------------------------------------------------- |
| Mode               | `bundle.mode` / `source` | split + draggable divider vs single pane (no divider)          |
| Variant            | `variant`                | dialect selection                                              |
| Feature flags      | `features`               | panel + CM-extension gating; **sidebar vanishes when all off** |
| AI adapter present | `adapters.translate`     | presence-driven AI Draft affordance                            |
| readOnly           | `readOnly`               | mutations disabled                                             |
| Theme              | `.dark` scope            | built-in dark tokens                                           |
| Height             | wrapper height           | the `h-full` container contract                                |

## Prose sections (full integration patterns)

1. **Install** — `pnpm add @papia/skrebe-editor` + peer deps (react, react-dom,
   `@codemirror/*`) + `import "@papia/skrebe-editor/styles.css"`.
2. **Props reference** — table (prop · type · default · note) sourced from
   `types.ts`, incl. the controlled contract and v0.2-guarded props.
3. **Recipes** — copy-paste blocks:
   1. minimal controlled,
   2. monolingual proofread,
   3. AI adapters via `@papia/skrebe-editor/ai`
      (`createTranslateAdapter`/`createSuggestAdapter`),
   4. FS-host ref pattern (`getViewState`/`setViewState` for autosave-on-switch
      — the actual skrebe-web seam),
   5. host-resolved `glossary` + `mergeGlossaries`/`orderPresets`.
4. **Theming** — overriding `--primary` / `--background` / `--radius` under
   `.skrebe-editor`, and `.dark` toggling.

## Testing

- **Unit (vitest):** `config.test.ts` covers `buildBundle` (mono drops source,
  bilingual restores it; mode pinned) and `buildSnippet` (only non-default props
  emitted; valid JSX-ish output for representative configs).
- **E2E (Playwright):** preserve the existing 6 tests by keeping equivalent
  `data-testid`s on the new controls. Add:
  - monolingual mode → only one `.cm-content`, no `[role="separator"]` divider;
  - all feature flags off → no sidebar (`aside`) rendered;
  - dark theme → the editor wrapper carries `.dark` and a dark token resolves;
  - the live snippet contains the expected prop for a representative toggle.

The guide **is** the harness, so it remains both living documentation and the
embeddable-contract gate (`pnpm test:editor-harness`).

## Risks

| Risk                                                | Mitigation                                                                                     |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Guide chrome CSS bleeds into the package surface    | Guide uses its own `guide.css` + class prefix; the package is `.skrebe-editor`-scoped already. |
| Snippet drifts from rendered editor                 | Both derive from one `config` via pure functions; unit-tested.                                 |
| Existing Playwright gate breaks on control rename   | Keep the same `data-testid`s the current spec asserts; extend, don't replace.                  |
| Bundle becomes invalid when toggling mono/bilingual | `buildBundle` is the single constructor; unit-tested; reuses the validated v0.3 shape.         |

```

```
