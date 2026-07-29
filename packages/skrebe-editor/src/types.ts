/**
 * Public type surface for `@papia/skrebe-editor` (spec 051, T-02).
 *
 * v0.1 is **controlled-only**: the host owns the bundle, persistence, and the
 * autosave loop. v0.2 props (`store`/`bundleId`/`resolveGlossary`) are present
 * in the types but commented out — they are guarded off at runtime in v0.1 (a
 * dev-error if `store`/`bundleId` are passed), and turning them on is a v0.2
 * task, not a type change.
 *
 * Type corrections baked in from the Phase 0 reuse matrix (Q6):
 *   - AI suggestions use `SuggestionCandidate` (the real `@papia/text-core`
 *     export). The "suggestion-result" name some callers expect is not a
 *     text-core symbol and is never referenced here.
 *   - The host-side bundle list-item type is dropped from v0.1 — the package
 *     needs no browsing/listing surface until v0.2.
 */

import type {
  DocumentBundle,
  BundleMode,
  DialectPreference,
  GlossaryEntry,
  SuggestionCandidate,
} from "@papia/text-core";
import type { EffectiveGlossaryEntry } from "./glossary/merge";

/**
 * Save status the host reports down to the editor. The editor renders it; it
 * never computes it in v0.1 (the host owns the autosave loop — FR-007).
 *
 * `"host-managed"` is a deliberate superset value: the host is handling save
 * UX itself, so `SaveIndicator` renders nothing for it (documented in FR-007).
 */
export type SaveStatus = "host-managed" | "idle" | "saving" | "saved" | "error";

/**
 * Per-pane editor view state (cursor offset + scroll position), read from the
 * CodeMirror view (`view.state.selection.main.head` + `view.scrollDOM.scrollTop`).
 */
export interface PaneViewState {
  cursor: number;
  scrollTop: number;
}

/**
 * View state captured/restored across document switches (Q8). Proofread-overlay
 * state is intentionally excluded — it re-derives on remount via the viewEpoch
 * bump. A pane is `null` when it is not currently rendered (e.g. monolingual
 * mode has no source pane).
 */
export interface EditorViewState {
  source: PaneViewState | null;
  target: PaneViewState | null;
}

/**
 * Imperative handle — the single seam FS-mode needs from the package so the
 * host's `useAutosaveOnSwitch` can capture/restore per-tab cursor + scroll
 * (FR-003). Implemented in W3 (T-14).
 */
export interface SkrebeEditorHandle {
  getViewState(): EditorViewState;
  setViewState(state: EditorViewState): void;
}

/**
 * Feature flags narrowing the rendered surface (FR-004). Gating covers both the
 * panels and the corresponding CodeMirror extensions. `lint` defaults true;
 * omitting any other flag hides its panel/extension without runtime errors.
 * `ai` is additionally gated by adapter presence (FR-006).
 */
export interface FeatureFlags {
  /** Core proofreading — defaults to `true`. */
  lint?: boolean;
  glossary?: boolean;
  segments?: boolean;
  reviewLog?: boolean;
  versionHistory?: boolean;
  /** Also implicitly off when no translate/suggest adapter is provided. */
  ai?: boolean;
}

/**
 * AI translate seam (wraps `@papia/llm-core` via the `/ai` subpath). Absent →
 * the AI translate affordance does not render (presence-driven, FR-006).
 * In-flight requests are abortable via `opts.signal`.
 */
export type TranslateAdapter = (
  text: string,
  opts: {
    variant: DialectPreference;
    glossary?: GlossaryEntry[];
    signal?: AbortSignal;
  }
) => Promise<string>;

/**
 * AI suggest seam. Absent → the suggest affordance does not render. Returns
 * `SuggestionCandidate[]` (the real `@papia/text-core` export — FR-006).
 */
export type SuggestAdapter = (
  text: string,
  opts: {
    variant: DialectPreference;
    glossary?: GlossaryEntry[];
    signal?: AbortSignal;
  }
) => Promise<SuggestionCandidate[]>;

export interface EditorAdapters {
  /** Absent → AI translate affordance hidden. */
  translate?: TranslateAdapter;
  /** Absent → AI suggest affordance hidden. */
  suggest?: SuggestAdapter;
}

/**
 * Props for `<SkrebeEditor>` (controlled, v0.1).
 */
export interface SkrebeEditorProps {
  // ── Controlled (v0.1) — host owns the bundle, persistence, and autosave ──
  bundle: DocumentBundle;
  /**
   * Accepts a plain bundle OR a `(prev) => next` updater — mirrors React's
   * `Dispatch<SetStateAction<T>>`. Pass a `useState` setter directly (or
   * anything else that composes an updater against its own true latest
   * state) so same-tick controller mutations never clobber each other.
   */
  onBundleChange: (
    next: DocumentBundle | ((prev: DocumentBundle) => DocumentBundle)
  ) => void;

  variant: DialectPreference;
  onVariantChange?: (v: DialectPreference) => void;

  /**
   * Force the editor surface into a single mode, overriding the mode that
   * would otherwise be derived from the bundle (`getBundleMode`). Use
   * `"monolingual"` for a proofread-only surface: the English source pane is
   * **hidden, not dropped** — if the bundle carries a `source`, it is preserved
   * in the data (and re-appears if this prop is cleared or set to
   * `"bilingual"`), so `onBundleChange` never loses it. Omit to let the bundle
   * decide (the default: bilingual when a non-empty `source` is present).
   */
  mode?: BundleMode;

  /** Host-resolved effective glossary (the host runs `useEffectiveGlossary`). */
  glossary?: EffectiveGlossaryEntry[];

  /** Host-reported; the host owns the autosave loop in v0.1. */
  saveStatus?: SaveStatus;

  adapters?: EditorAdapters;

  features?: FeatureFlags;
  readOnly?: boolean;
  className?: string;

  // ── v0.2 (present in the type, guarded off in v0.1) ──
  // store?: BundleStore;
  // bundleId?: string;
  // resolveGlossary?: () => Promise<GlossaryLayers>;
}

/**
 * Self-contained storage seam — **v0.2 only**. Declared here so the v0.1
 * controller's normalization point (`{ bundle, updateBundle }`) is type-aware
 * of the future branch, but no implementation consumes it in v0.1.
 *
 * Single-purpose by design: glossary is NOT folded in here (Q3). `list()` /
 * `remove()` + a bundle list-item type arrive with v0.2 browsing.
 */
export interface BundleStore {
  load(id: string): Promise<DocumentBundle | null>;
  save(bundle: DocumentBundle): Promise<void>;
}
