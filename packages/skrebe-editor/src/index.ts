/**
 * `@papia/skrebe-editor` — root entry (`.`).
 *
 * INVARIANT (NFR-1): this module and everything it imports MUST stay free of
 * `@papia/llm-core`, Dexie, and Next.js. The AI adapters live behind the `/ai`
 * subpath (`adapters/ai.ts`); the live glossary hook + storage stay in the host.
 *
 * v0.1 surface: public types + the pure glossary-merge functions. The
 * `SkrebeEditor` component and `useSkrebeController` land in W2–W3.
 */

// ── Public types (T-02) ──────────────────────────────────────────────
export type {
  SkrebeEditorProps,
  SkrebeEditorHandle,
  EditorViewState,
  PaneViewState,
  FeatureFlags,
  EditorAdapters,
  TranslateAdapter,
  SuggestAdapter,
  SaveStatus,
  BundleStore,
} from "./types";

// ── Pure glossary merge (T-03 / FR-005) ──────────────────────────────
export { mergeGlossaries, orderPresets } from "./glossary/merge";
export type { EffectiveGlossaryEntry, EntryOrigin } from "./glossary/merge";
