"use client";

import { useRef, useState, type RefObject } from "react";
import { toast } from "sonner";
import { Languages } from "lucide-react";
import {
  deriveSegments,
  type DocumentBundle,
  type Annotation,
  type ReviewEvent,
  type GlossaryEntry,
  type TMBand,
  type BundleMode,
} from "@papia/text-core";
import { SplitView, type PaneToggleAction } from "./SplitView";
import type { EditorHandle } from "./Editor";
import type { SegmentDecoration } from "../editor/segment-decorations";
import type { TMGutterDecoration } from "../editor/tm-gutter";
import type { Variant } from "../lib/types";

/** One matched translation-memory segment surfaced in the gutter tooltip. */
export interface AutoTranslateMatch {
  source: string;
  target: string;
}

/**
 * Result of the host-provided auto-translate seam (spec 051, T-09). The host
 * owns the translation-memory lookup, the LLM call, and the quota store; the
 * editor only renders the outcome (gutter bands, toast, review event). When TM
 * contributed, `tmHits` / `segmentBands` / `segmentMatches` are populated.
 */
export interface AutoTranslateResult {
  translation: string;
  model?: string;
  provider?: string;
  tmHits?: number;
  llmHits?: number;
  segmentBands?: (TMBand | null)[];
  segmentMatches?: (AutoTranslateMatch | null)[];
}

/**
 * Host seam replacing EditorView's direct `translationService` /
 * `TranslationMemoryService` / `quota-store` imports (reuse-matrix blockers).
 * Presence-driven: when omitted, the AI-draft affordances do not render (FR-006).
 */
export type AutoTranslate = (
  sourceText: string,
  variant: Variant
) => Promise<AutoTranslateResult>;

/**
 * Build target-side gutter decorations from a translation result.
 *
 * `segmentBands` is parallel to source paragraphs; the runner emits target
 * with the same paragraph count (paragraphs are stitched 1:1). When that
 * invariant breaks (manual target edits, defensive fallback), we drop the
 * data rather than render misaligned dots. `segmentMatches` (when present)
 * carries the matched TM entry's source + target text and powers the
 * marker hover tooltip via `matchedSource` / `matchedTarget`.
 */
function buildGutterDecorations(
  bands: (TMBand | null)[] | undefined,
  matches: (AutoTranslateMatch | null)[] | undefined,
  targetText: string
): TMGutterDecoration[] {
  if (!bands || bands.length === 0) return [];
  const targetParas = deriveSegments(targetText);
  if (targetParas.length !== bands.length) {
    console.warn(
      `[EditorView] tmGutter: segmentBands (${bands.length}) and target paragraphs (${targetParas.length}) length mismatch; skipping decorations.`
    );
    return [];
  }

  const decorations: TMGutterDecoration[] = [];
  for (let i = 0; i < bands.length; i++) {
    const band = bands[i];
    if (!band) continue;
    const para = targetParas[i];
    if (!para) continue;
    const match = matches?.[i] ?? null;
    decorations.push({
      start: para.start,
      end: para.end,
      band,
      matchedSource: match?.source,
      matchedTarget: match?.target,
    });
  }
  return decorations;
}

interface EditorViewProps {
  bundle: DocumentBundle;
  onSourceChange: (text: string) => void;
  onTargetChange: (text: string) => void;
  variant: Variant;
  /** Annotations to display on target editor */
  annotations?: Annotation[];
  /** Ref to the source editor for external access (e.g., read selection) */
  sourceEditorRef?: RefObject<EditorHandle | null>;
  /** Ref to the target editor for external access (e.g., scroll to position) */
  targetEditorRef?: RefObject<EditorHandle | null>;
  /** Callback for review events (e.g., AI translation generated) */
  onReviewEvent?: (event: Omit<ReviewEvent, "id" | "timestamp">) => void;
  /** Segment decoration data for approval status indicators */
  segmentData?: SegmentDecoration[];
  /**
   * Host-provided AI-draft seam (spec 051, T-09). Absent → the AI-draft button
   * and the empty-state CTA do not render (FR-006 presence-driven).
   */
  onAutoTranslate?: AutoTranslate;
  /** Glossary entries for source editor term highlighting */
  glossaryEntries?: GlossaryEntry[];
  /** Add or remove a pane from the bundle. See SplitView for semantics. */
  onTogglePane?: (action: PaneToggleAction) => void;
  /** Cmd/Ctrl+Shift+K — receives the side that fired and the selected text. */
  onAddToGlossary?: (side: "source" | "target", selection: string) => void;
  /**
   * Spec 050: enable the proofread inline overlay extension on the target
   * editor. Page-level effects then drive `setProposalEffect`,
   * `setParagraphAnchorsEffect`, `setActiveProposalsEffect`, and
   * `setOverlayBridgeEffect` via `targetEditorRef`.
   */
  proofreadOverlay?: boolean;
  /**
   * Spec 050: callback invoked by the stale-detector ViewPlugin when an
   * active proposal's paragraph is edited under the hood. The page wires
   * this to `proofread.markOutdated`.
   */
  onProofreadStale?: (paragraphId: string) => void;
  /**
   * Spec 050 refactor / W1 — forwarded to `SplitView.mode`. Drives the
   * audit-A1 fix (suppress `+ Add English source` chrome in monolingual).
   */
  mode?: BundleMode;
  /**
   * Spec 050 refactor / W4 — user preference for the line-number gutter
   * in monolingual mode. Forwarded to SplitView; bilingual mode ignores it.
   */
  lineNumbers?: boolean;
  /**
   * Spec 050 refactor / W7 §9 — IDE / raw-source view for monolingual
   * docs. Forwarded to SplitView → Editor; bilingual mode ignores it.
   * Owned by the editor page (persisted per-document via localStorage).
   */
  sourceView?: boolean;
  /**
   * PR #123 fix #3 — fires with the underlying target editor's view-epoch
   * every time its CM6 `EditorView` is (re-)constructed. The page threads
   * this into its proofread-wiring effect deps so bridge / anchors /
   * proposals reattach after a remount (sourceView / lineNumbers /
   * monolingual flip).
   */
  onTargetViewEpochChange?: (epoch: number) => void;
}

export function EditorView({
  bundle,
  onSourceChange,
  onTargetChange,
  variant,
  annotations,
  sourceEditorRef,
  targetEditorRef,
  onReviewEvent,
  segmentData,
  onAutoTranslate,
  glossaryEntries,
  onTogglePane,
  onAddToGlossary,
  proofreadOverlay,
  onProofreadStale,
  mode,
  lineNumbers,
  sourceView,
  onTargetViewEpochChange,
}: EditorViewProps) {
  const [isTranslating, setIsTranslating] = useState(false);
  const [tmGutterData, setTmGutterData] = useState<TMGutterDecoration[]>([]);
  // Set right before `onTargetChange(translation)` to swallow the sync echo
  // from Editor's `value` useEffect (which would otherwise fire `onChange`
  // and clear the gutter we just populated).
  const skipNextTargetChangeRef = useRef(false);

  const hasSource = bundle.source !== undefined;
  const sourceText = bundle.source?.text ?? "";
  const hasSourceText = sourceText.trim().length > 0;
  const isDisabled = isTranslating || !hasSourceText;

  async function handleAutoTranslate(): Promise<void> {
    if (!hasSourceText || !onAutoTranslate) return;
    setIsTranslating(true);
    setTmGutterData([]);
    try {
      const result = await onAutoTranslate(sourceText, variant);

      // Show TM/AI breakdown when translation memory contributed.
      if (result.tmHits !== undefined) {
        if (result.tmHits > 0) {
          const msg =
            (result.llmHits ?? 0) > 0
              ? `Translated: ${result.tmHits} from memory, ${result.llmHits} from AI`
              : `Translated: ${result.tmHits} paragraphs from memory`;
          toast.success(msg);
        }
        setTmGutterData(
          buildGutterDecorations(
            result.segmentBands,
            result.segmentMatches,
            result.translation
          )
        );
      }

      skipNextTargetChangeRef.current = true;
      onTargetChange(result.translation);
      onReviewEvent?.({
        type: "generated",
        data: {
          model: result.model ?? "unknown",
          variant,
          provider: result.provider ?? "unknown",
        },
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Translation failed";
      toast.error(message);
    } finally {
      setIsTranslating(false);
    }
  }

  const hasTargetText = (bundle.target?.text ?? "").trim().length > 0;

  const translateButton = (
    <button
      onClick={handleAutoTranslate}
      disabled={isDisabled}
      aria-label="AI Draft"
      title="Generate Kriolu draft from source"
      className={`flex items-center gap-2 rounded-md border px-3 py-1 text-[10px] font-bold whitespace-nowrap transition-all ${
        isDisabled
          ? "cursor-not-allowed border-border bg-background-tertiary text-foreground-faint"
          : "border-primary/20 bg-primary/5 text-primary hover:border-primary/40 hover:bg-primary/10"
      }`}
    >
      {isTranslating ? (
        <>
          <svg className="h-3 w-3 animate-spin" viewBox="0 0 24 24">
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
              fill="none"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            />
          </svg>
          <span className="hidden lg:inline">Translating…</span>
        </>
      ) : (
        <>
          <Languages className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden lg:inline">AI Draft</span>
        </>
      )}
    </button>
  );

  const translateCTA = (
    <button
      onClick={handleAutoTranslate}
      disabled={isDisabled}
      className={`flex flex-col items-center gap-3 rounded-xl border-2 border-dashed px-8 py-6 transition-all ${
        isDisabled
          ? "cursor-not-allowed border-border text-foreground-faint"
          : "border-primary/30 text-primary hover:border-primary/60 hover:bg-primary/5"
      }`}
    >
      <svg
        className="h-8 w-8"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        aria-hidden="true"
      >
        {/* Sparkle (community-voice cue, mirrors the gutter ✦). */}
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.5}
          d="M12 3l1.8 4.4L18 9l-4.2 1.6L12 15l-1.8-4.4L6 9l4.2-1.6L12 3z"
        />
      </svg>
      {/* W7 §10b — empty-target CTA in bilingual mode. Community voice
       * per the design system: a "draft" is something the curator makes
       * and stays in control of, not something the AI delivers. The
       * action label stays a single-imperative call so the curator can
       * scan the button without reading the description. */}
      <span className="text-sm font-bold">Make a draft</span>
      <span
        className="max-w-[18rem] text-center text-xs text-foreground-muted"
        data-testid="make-a-draft-desc"
      >
        Skrebe reads your English source and writes a first Kriolu draft — you
        review and polish every line.
      </span>
    </button>
  );

  // Manual edits invalidate the band labels emitted by the last translation
  // (band metadata is paragraph-aligned to the *generated* target; if the
  // user rewrites a paragraph, the "100% match" label no longer describes
  // that text). Drop the data on the first user edit after a translation;
  // subsequent edits no-op via the length check.
  function handleSourceChange(text: string): void {
    if (tmGutterData.length > 0) setTmGutterData([]);
    onSourceChange(text);
  }
  function handleTargetChange(text: string): void {
    if (skipNextTargetChangeRef.current) {
      skipNextTargetChangeRef.current = false;
      onTargetChange(text);
      return;
    }
    if (tmGutterData.length > 0) setTmGutterData([]);
    onTargetChange(text);
  }

  return (
    <SplitView
      bundle={bundle}
      onSourceChange={handleSourceChange}
      onTargetChange={handleTargetChange}
      targetHeaderActions={
        hasSource && onAutoTranslate ? translateButton : undefined
      }
      targetEmptyAction={
        hasSource && onAutoTranslate ? translateCTA : undefined
      }
      hasTargetText={hasTargetText}
      variant={variant}
      annotations={annotations}
      sourceEditorRef={sourceEditorRef}
      targetEditorRef={targetEditorRef}
      segmentData={segmentData}
      glossaryEntries={glossaryEntries}
      tmGutterData={tmGutterData}
      onTogglePane={onTogglePane}
      onAddToGlossary={onAddToGlossary}
      proofreadOverlay={proofreadOverlay}
      onProofreadStale={onProofreadStale}
      mode={mode}
      lineNumbers={lineNumbers}
      sourceView={sourceView}
      onTargetViewEpochChange={onTargetViewEpochChange}
    />
  );
}
