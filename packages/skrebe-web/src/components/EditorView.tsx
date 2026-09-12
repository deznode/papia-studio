"use client";

import { useRef, useState, type RefObject } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Languages } from "lucide-react";
import {
  deriveSegments,
  segmentParagraphs,
  paragraphHash,
  paragraphId as buildParagraphId,
  type DocumentBundle,
  type Annotation,
  type ReviewEvent,
  type GlossaryEntry,
  type Proposal,
  type TMBand,
  type BundleMode,
} from "@papia/text-core";
import {
  TranslateSource,
  type TranslateServiceLike,
  type ReviewUnitInput,
} from "@papia/skrebe-editor";
import { SplitView, type PaneToggleAction } from "./SplitView";
import type { EditorHandle } from "./Editor";
import {
  translateToKriolu,
  type TranslateOptions,
} from "@/services/translationService";
import { translateWithTM } from "@/services/translateWithTM";
import { TranslationMemoryService } from "@/lib/storage/translation-memory";
import { setQuota } from "@/lib/quota-store";
import type { SegmentDecoration } from "@/lib/editor/segment-decorations";
import type { TMGutterDecoration } from "@/lib/editor/tm-gutter";
import type {
  TMSegmentMatch,
  TMTranslationResult,
} from "@/services/translateWithTM";
import type { Variant } from "@/types";

/**
 * Build target-side gutter decorations from a translation result.
 *
 * `segmentBands` is parallel to source paragraphs; the runner emits target
 * with the same paragraph count (paragraphs are stitched 1:1). When that
 * invariant breaks (manual target edits, defensive fallback), we drop the
 * data rather than render misaligned dots. `segmentMatches` (when present)
 * carries the matched TM entry's source + target text and powers the
 * marker hover tooltip via `matchedSource` / `matchedTarget`. `partials`
 * (when present, parallel to `bands`) flags paragraphs with mixed TM/LLM
 * sentence coverage so the marker can render the `cm-tm-partial` variant.
 */
function buildGutterDecorations(
  bands: (TMBand | null)[] | undefined,
  matches: (TMSegmentMatch | null)[] | undefined,
  targetText: string,
  partials?: boolean[]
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
      partial: partials?.[i] ?? false,
    });
  }
  return decorations;
}

/**
 * Spec 058 T-07 (FR-008) — diff a freshly generated whole-document draft into
 * per-paragraph `Proposal[]` via `TranslateSource`, so bilingual "AI Draft"
 * feeds the shared review rail instead of replacing the target wholesale.
 *
 * Returns `null` (→ caller falls back to the wholesale insert) when:
 *  - the target is empty (a first draft has nothing to diff against), or
 *  - source/target/draft paragraph counts disagree (the bilingual split-view's
 *    1:1 source⇄target assumption — and the translator's 1:1 stitching — don't
 *    hold, so per-paragraph alignment isn't safe).
 *
 * Otherwise returns the proposals (possibly empty when the draft is identical
 * to the current target). Proposals are keyed by the live target paragraphId
 * (`hash:offset`) so the existing overlay/anchor/accept machinery locates them
 * unchanged. `TranslateSource` itself drops no-op paragraphs (after === before).
 */
async function buildTranslateProposals(
  bundle: DocumentBundle,
  translation: string
): Promise<Proposal[] | null> {
  const sourceText = bundle.source?.text ?? "";
  const targetText = bundle.target?.text ?? "";
  if (!targetText.trim()) return null;

  const sourceParas = segmentParagraphs(sourceText);
  const targetParas = segmentParagraphs(targetText);
  const draftParas = segmentParagraphs(translation);
  if (
    sourceParas.length === 0 ||
    sourceParas.length !== targetParas.length ||
    sourceParas.length !== draftParas.length
  ) {
    return null;
  }

  const afterById = new Map<string, string>();
  const units: ReviewUnitInput[] = [];
  for (let i = 0; i < targetParas.length; i++) {
    const tp = targetParas[i]!;
    const hash = await paragraphHash(tp.text);
    const id = buildParagraphId({ hash, startOffset: tp.startOffset });
    afterById.set(id, draftParas[i]!.text);
    units.push({
      paragraphId: id,
      hash,
      startOffset: tp.startOffset,
      text: tp.text,
      sourceText: sourceParas[i]!.text,
    });
  }

  const service: TranslateServiceLike = {
    translate: async ({ units: seeds }) =>
      seeds.map((u) => ({
        paragraphId: u.paragraphId,
        after: afterById.get(u.paragraphId) ?? "",
      })),
  };
  return new TranslateSource(service).generate(units, { mode: "whole-doc" });
}

interface EditorViewProps {
  bundle: DocumentBundle;
  onSourceChange: (text: string) => void;
  onTargetChange: (text: string) => void;
  /**
   * Spec 058 (T-07/FR-008) — bilingual "AI Draft" routes through
   * `TranslateSource` instead of a wholesale `onTargetChange`. When the target
   * already has text, the generated draft is diffed per paragraph into
   * `Proposal[]` and handed up here; the page feeds them into the shared
   * review rail/overlay. The wholesale path is kept only for the empty-target
   * first draft (nothing to diff against → fast single insert).
   */
  onAiDraftProposals?: (proposals: Proposal[]) => void;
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
  /** Optional translation context (glossary + user words) */
  translateOptions?: TranslateOptions;
  /** Glossary entries for source editor term highlighting */
  glossaryEntries?: GlossaryEntry[];
  /** TM fuzzy match threshold (0-100), passed to translateWithTM */
  tmFuzzyThreshold?: number;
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
  /** KG Alternatives popover keymap — forwarded to the target Editor only. */
  alternatives?: boolean;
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
  /**
   * Spec 057 (G7) — forwarded to the target Editor's selection listener so the
   * Translation Memory panel can follow the cursor.
   */
  onTargetSelectionChange?: (offset: number) => void;
}

export function EditorView({
  bundle,
  onSourceChange,
  onTargetChange,
  onAiDraftProposals,
  variant,
  annotations,
  sourceEditorRef,
  targetEditorRef,
  onReviewEvent,
  segmentData,
  translateOptions,
  glossaryEntries,
  tmFuzzyThreshold,
  onTogglePane,
  onAddToGlossary,
  proofreadOverlay,
  alternatives,
  onProofreadStale,
  mode,
  lineNumbers,
  sourceView,
  onTargetViewEpochChange,
  onTargetSelectionChange,
}: EditorViewProps) {
  const t = useTranslations("editorView");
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
    if (!hasSourceText) return;
    setIsTranslating(true);
    setTmGutterData([]);
    try {
      const tmEntries = await TranslationMemoryService.getAll();
      const result =
        tmEntries.length > 0
          ? await translateWithTM(
              sourceText,
              variant,
              tmEntries,
              translateOptions,
              tmFuzzyThreshold != null ? tmFuzzyThreshold / 100 : undefined
            )
          : await translateToKriolu(sourceText, variant, translateOptions);

      if (result.rateLimit) setQuota(result.rateLimit);

      const tmResult =
        "tmHits" in result ? (result as TMTranslationResult) : null;
      if (tmResult && tmResult.tmHits > 0) {
        const msg =
          tmResult.llmHits > 0
            ? `Translated: ${tmResult.tmHits} from memory, ${tmResult.llmHits} from AI`
            : `Translated: ${tmResult.tmHits} sentences from memory`;
        toast.success(msg);
      }

      // Spec 058 T-07 (FR-008) — bilingual "AI Draft" as a ProposalSource.
      // With existing target text we diff the draft per paragraph into
      // reviewable `Proposal[]` and hand them up to the shared review rail;
      // `result.translation` is NOT written wholesale. `buildTranslateProposals`
      // returns `null` when there is nothing to diff against (empty target) or
      // the paragraph structure can't be aligned — both fall back to the
      // pre-058 wholesale insert.
      const proposals = onAiDraftProposals
        ? await buildTranslateProposals(bundle, result.translation)
        : null;

      // TM gutter bands anchor on the text the editor still displays: the
      // CURRENT target (1:1 with source) for the reviewable diff path, the
      // freshly-written translation for the wholesale path.
      if (tmResult) {
        const gutterText =
          proposals !== null ? (bundle.target?.text ?? "") : result.translation;
        setTmGutterData(
          buildGutterDecorations(
            tmResult.segmentBands,
            tmResult.segmentMatches,
            gutterText,
            tmResult.segmentPartial
          )
        );
      }

      if (proposals !== null) {
        // Reviewable diff path — hand the per-paragraph diff to the review rail.
        if (proposals.length > 0) {
          onAiDraftProposals?.(proposals);
        } else {
          toast.info("AI draft matches the current translation — no changes.");
        }
      } else {
        // Wholesale path — empty-target first draft, or paragraph structure
        // changed so per-paragraph alignment isn't safe. Preserves pre-058
        // behavior (write the whole translation, bands on the new text).
        skipNextTargetChangeRef.current = true;
        onTargetChange(result.translation);
      }

      onReviewEvent?.({
        type: "generated",
        data: {
          model: result.model ?? "unknown",
          variant,
          provider: result.provider,
        },
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : t("translationFailed");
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
      aria-label={t("aiDraft")}
      title={t("aiDraftTooltip")}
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
          <span className="hidden lg:inline">{t("translating")}</span>
        </>
      ) : (
        <>
          <Languages className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t("aiDraft")}</span>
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
      targetHeaderActions={hasSource ? translateButton : undefined}
      targetEmptyAction={hasSource ? translateCTA : undefined}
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
      alternatives={alternatives}
      onProofreadStale={onProofreadStale}
      mode={mode}
      lineNumbers={lineNumbers}
      sourceView={sourceView}
      onTargetViewEpochChange={onTargetViewEpochChange}
      onTargetSelectionChange={onTargetSelectionChange}
    />
  );
}
