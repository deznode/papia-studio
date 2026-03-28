"use client";

import { useState, type RefObject } from "react";
import { toast } from "sonner";
import type {
  DocumentBundle,
  Annotation,
  ReviewEvent,
  GlossaryEntry,
} from "@papia/text-core";
import { SplitView } from "./SplitView";
import type { EditorHandle } from "./Editor";
import {
  translateToKriolu,
  type TranslateOptions,
} from "@/services/translationService";
import { translateWithTM } from "@/services/translateWithTM";
import { TranslationMemoryService } from "@/lib/storage/translation-memory";
import { setQuota } from "@/lib/quota-store";
import type { SegmentDecoration } from "@/lib/editor/segment-decorations";
import type { TMTranslationResult } from "@/services/translateWithTM";
import type { Variant } from "@/types";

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
  /** Optional translation context (glossary + user words) */
  translateOptions?: TranslateOptions;
  /** Glossary entries for source editor term highlighting */
  glossaryEntries?: GlossaryEntry[];
  /** TM fuzzy match threshold (0-100), passed to translateWithTM */
  tmFuzzyThreshold?: number;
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
  translateOptions,
  glossaryEntries,
  tmFuzzyThreshold,
}: EditorViewProps) {
  const [isTranslating, setIsTranslating] = useState(false);

  const hasSourceText = bundle.source.text.trim().length > 0;
  const isDisabled = isTranslating || !hasSourceText;

  async function handleAutoTranslate(): Promise<void> {
    if (!hasSourceText) return;
    setIsTranslating(true);
    try {
      const tmEntries = await TranslationMemoryService.getAll();
      const result =
        tmEntries.length > 0
          ? await translateWithTM(
              bundle.source.text,
              variant,
              tmEntries,
              translateOptions,
              tmFuzzyThreshold != null ? tmFuzzyThreshold / 100 : undefined
            )
          : await translateToKriolu(
              bundle.source.text,
              variant,
              translateOptions
            );

      // Show TM/AI breakdown when TM contributed
      if ("tmHits" in result) {
        const tmResult = result as TMTranslationResult;
        if (tmResult.tmHits > 0) {
          const msg =
            tmResult.llmHits > 0
              ? `Translated: ${tmResult.tmHits} from memory, ${tmResult.llmHits} from AI`
              : `Translated: ${tmResult.tmHits} paragraphs from memory`;
          toast.success(msg);
        }
      }

      if (result.rateLimit) setQuota(result.rateLimit);
      onTargetChange(result.translation);
      onReviewEvent?.({
        type: "generated",
        data: {
          model: result.model ?? "unknown",
          variant,
          provider: result.provider,
        },
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Translation failed";
      toast.error(message);
    } finally {
      setIsTranslating(false);
    }
  }

  const hasTargetText = bundle.target.text.trim().length > 0;

  const translateButton = (
    <button
      onClick={handleAutoTranslate}
      disabled={isDisabled}
      aria-label="AI Translate"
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
          <svg
            className="h-3.5 w-3.5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M13 10V3L4 14h7v7l9-11h-7z"
            />
          </svg>
          <span className="hidden lg:inline">AI Translate</span>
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
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.5}
          d="M13 10V3L4 14h7v7l9-11h-7z"
        />
      </svg>
      <span className="text-sm font-bold">AI Translate</span>
      <span className="text-xs text-foreground-muted">
        Generate a Kriolu translation from your source text
      </span>
    </button>
  );

  return (
    <SplitView
      bundle={bundle}
      onSourceChange={onSourceChange}
      onTargetChange={onTargetChange}
      targetHeaderActions={translateButton}
      targetEmptyAction={translateCTA}
      hasTargetText={hasTargetText}
      variant={variant}
      annotations={annotations}
      sourceEditorRef={sourceEditorRef}
      targetEditorRef={targetEditorRef}
      segmentData={segmentData}
      glossaryEntries={glossaryEntries}
    />
  );
}
