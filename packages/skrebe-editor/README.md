# @papia/skrebe-editor

Embeddable Skrebe **open-document editor** as a React component — ALUPEC
lint/proofread, glossary, segments, review log, version history, and AI
translate/suggest, narrowable via feature flags.

> **Status: v0.1 in progress (spec 051).** Controlled mode only; the host owns
> the bundle, persistence, autosave loop, filesystem/workspace orchestration,
> and the Dexie-bound glossary resolver. Self-contained mode (`BundleStore`),
> `/dexie` + `/rest` adapters, and glossary-resolver injection are deferred to
> v0.2. Full usage docs land in W5 (T-22).

## Install

```bash
pnpm add @papia/skrebe-editor
```

`react`, `react-dom`, and `@codemirror/*` are **peer dependencies** (the host
dedupes them). `@papia/text-core` is a regular dependency; `@papia/llm-core` is
pulled in only when you import the `/ai` subpath.

## Entry points

| Import                            | Contains                                                             |
| --------------------------------- | -------------------------------------------------------------------- |
| `@papia/skrebe-editor`            | `SkrebeEditor`, public types, `mergeGlossaries` / `orderPresets`     |
| `@papia/skrebe-editor/ai`         | `createTranslateAdapter` / `createSuggestAdapter` (pulls `llm-core`) |
| `@papia/skrebe-editor/styles.css` | Self-contained, `.skrebe-editor`-scoped styles                       |

The root entry never imports `@papia/llm-core`, Dexie, or Next.js (NFR-1).
