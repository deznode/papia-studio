# Changelog

All notable changes to `@papia/skrebe-editor` are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
this package follows independent SemVer (release tag `skrebe-editor-vX.Y.Z`).

## [Unreleased]

## [0.1.0] - 2026-06-06

First release of the embeddable Skrebe open-document editor (spec 051,
[ADR-0024](../../docs/adr/0024-skrebe-editor-as-embeddable-package.md)).
**Controlled mode only** — the host owns the bundle, persistence, the autosave
loop, filesystem/workspace orchestration, and the Dexie-bound glossary resolver.

### Added

- **`<SkrebeEditor>` component** — controlled React editor surface for a single
  `DocumentBundle`, with an imperative handle (`getViewState` / `setViewState`)
  so filesystem hosts can capture and restore per-tab cursor + scroll across
  document switches (FR-003).
- **`useSkrebeController`** — the headless open-document state controller
  (annotations, segments, review log, version history, TM ingestion) for hosts
  that bring their own chrome. Latest-wins (`latestRef`) update merging so
  overlapping `updateBundle` calls in one tick don't clobber each other (FR-002).
- **Feature flags** (`lint` / `glossary` / `segments` / `reviewLog` /
  `versionHistory` / `ai`) gate both the panels and their CodeMirror extensions;
  omitting a flag hides its surface with no runtime error (FR-004). AI
  affordances are additionally presence-driven — they render only when the
  matching adapter is supplied (FR-006).
- **Pure glossary merge** — `mergeGlossaries` / `orderPresets` (+
  `EffectiveGlossaryEntry` / `EntryOrigin` types) relocated Dexie-free from
  skrebe-web; output parity with the host's prior merge (FR-005).
- **AI adapters** behind the `/ai` subpath — transport-based
  `createTranslateAdapter` / `createSuggestAdapter` that normalize the glossary
  to `@papia/llm-core`'s `GlossaryContext` and map results to
  `@papia/text-core` `SuggestionCandidate[]`. In-flight requests are abortable
  via `signal`.
- **Composable open-document hooks** (`useAnnotations`, `useSegments`,
  `useReviewLog`, `useVersionHistory`, `useTMIngestion`, `useSuggestions`,
  `useProofread`) exported for hosts that inject their own services.
- **Self-contained `styles.css`** — compiled, `.skrebe-editor`-scoped Tailwind
  v4 utilities + design tokens (no host Tailwind config, no preflight); tokens
  overridable by the host (FR-009).
- **`SaveStatus`** including `"host-managed"` (the host owns the autosave loop;
  the built-in `SaveIndicator` stays silent for it — FR-007).
- ESM build via tsup with `.d.ts`; two entry points (`.`, `/ai`) keep
  `@papia/llm-core` out of the root import graph (NFR-1). The ALUPEC wordlist is
  delivered eagerly and deduped via the shared `@papia/text-core` dependency.

### Notes

- **v0.1 is controlled-only.** Self-contained mode (`BundleStore`), `/dexie` +
  `/rest` storage adapters, glossary-resolver injection, a document-browsing
  surface, and an optional lazy wordlist `import()` are deferred to v0.2.
- **Peer dependencies:** `react`, `react-dom`, and `@codemirror/*` must be
  installed by the host. The package is ESM-only.
