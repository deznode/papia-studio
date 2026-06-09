"use client";

/**
 * SkrebeEditor — the embeddable open-document editor (spec 051, T-14 + T-16).
 *
 * Wraps the headless `useSkrebeController` with:
 *  - the imperative `ref` (`getViewState`/`setViewState`) the host's
 *    autosave-on-switch needs (FR-003, T-14);
 *  - feature-flag gating across the panels AND the editor extensions (FR-004,
 *    T-16);
 *  - presence-driven AI affordances — the AI-draft seam and the suggest fetcher
 *    are only built when the matching adapter is present (FR-006, T-16).
 *
 * v0.1 is controlled-only: the host owns the bundle, persistence, autosave, and
 * the Dexie-bound glossary resolver. From `EditorView` downward the props match
 * the host orchestrator's, so the editor surface is mode-blind.
 *
 * NFR-1: this module is the root (`.`) entry's component; it imports no
 * `@papia/llm-core` (the AI adapters are host-injected props) and no Dexie.
 */

import {
  forwardRef,
  useCallback,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  getBundleMode,
  preferenceToVariant,
  variantToPreference,
  type Annotation,
  type DocumentBundle,
  type GlossaryEntry,
  type SuggestionCandidate,
} from "@papia/text-core";

import type { SkrebeEditorHandle, SkrebeEditorProps } from "./types";
import {
  useSkrebeController,
  type ControllerLinterOptions,
} from "./controller/useSkrebeController";
import type { TMServiceLike } from "./hooks/useTMIngestion";
import {
  getEditorViewState,
  setEditorViewState,
  viewFromHandle,
} from "./controller/view-state";
import { EditorView, type AutoTranslate } from "./components/EditorView";
import type { EditorHandle } from "./components/Editor";
import type { SegmentDecoration } from "./editor/segment-decorations";
import { applyCandidateInEditor } from "./editor/lint-decorations";
import { useSuggestions, type AISuggestFetcher } from "./hooks/useSuggestions";
import { IssuesPanel } from "./components/IssuesPanel";
import { GlossaryPanel } from "./components/GlossaryPanel";
import { ReviewLogPanel } from "./components/ReviewLogPanel";
import { VersionHistoryPanel } from "./components/VersionHistoryPanel";

/**
 * Extra (non-public-prop) wiring v0.1 needs from the host: the injected TM sink
 * and linter settings. These are not yet on `SkrebeEditorProps` (W4 decides how
 * skrebe-web threads its settings/userWords); the component accepts them so the
 * host can pass them through without expanding the public surface prematurely.
 */
export interface SkrebeEditorExtraProps {
  tmService?: TMServiceLike;
  linterOptions?: ControllerLinterOptions;
}

type Props = SkrebeEditorProps & SkrebeEditorExtraProps;

/** Update one side's text on the controlled bundle. */
function setPaneText(
  bundle: DocumentBundle,
  side: "source" | "target",
  text: string
): DocumentBundle {
  const pane = bundle[side];
  return { ...bundle, [side]: pane ? { ...pane, text } : { text } };
}

export const SkrebeEditor = forwardRef<SkrebeEditorHandle, Props>(
  function SkrebeEditor(props, ref) {
    const {
      bundle,
      onBundleChange,
      variant,
      onVariantChange,
      glossary,
      saveStatus,
      adapters,
      features: featuresProp,
      className,
      mode: modeProp,
      tmService,
      linterOptions,
      // `readOnly` (FR-002) and the v0.2 guarded props (`store`/`bundleId`)
      // stay in `rest`: readOnly is threaded into the read-only mount in W4;
      // store/bundleId feed the controller's v0.1 dev-error guard.
      ...rest
    } = props;

    const controller = useSkrebeController({
      bundle,
      onBundleChange,
      variant,
      onVariantChange,
      glossary,
      saveStatus,
      adapters,
      features: featuresProp,
      tmService,
      linterOptions,
      store: (rest as { store?: unknown }).store,
      bundleId: (rest as { bundleId?: unknown }).bundleId,
    });

    const { features, ai } = controller;

    // ── Mode override (FR — proofread-only surface) ──
    // `modeProp` wins over the bundle-derived mode. When it forces monolingual
    // on a source-bearing bundle, the source is hidden from the rendered view by
    // dropping it from the view-only bundle — the source pane is gated on
    // `bundle.source`, and `effectiveMode` is passed to the view separately. The
    // controller keeps the real bundle, so `onBundleChange` preserves the source.
    const effectiveMode = modeProp ?? getBundleMode(controller.bundle);
    const viewBundle = useMemo(
      () =>
        effectiveMode === "monolingual" &&
        controller.bundle.source !== undefined
          ? { ...controller.bundle, source: undefined }
          : controller.bundle,
      [controller.bundle, effectiveMode]
    );

    // ── Editor refs + imperative handle (T-14 / FR-003) ──
    const sourceEditorRef = useRef<EditorHandle | null>(null);
    const targetEditorRef = useRef<EditorHandle | null>(null);

    useImperativeHandle(
      ref,
      (): SkrebeEditorHandle => ({
        getViewState: () =>
          getEditorViewState(
            viewFromHandle(sourceEditorRef.current),
            viewFromHandle(targetEditorRef.current)
          ),
        setViewState: (state) =>
          setEditorViewState(
            viewFromHandle(sourceEditorRef.current),
            viewFromHandle(targetEditorRef.current),
            state
          ),
      }),
      []
    );

    // ── AI suggest fetcher (presence-driven, FR-006) ──
    const suggestFetcher = useMemo<AISuggestFetcher | undefined>(() => {
      const suggest = ai.suggest;
      if (!features.ai || !suggest) return undefined;
      return async (req) => {
        const candidates = await suggest(req.text, {
          variant: controller.variant,
          glossary: controller.bundle.glossary,
        });
        return { candidates };
      };
    }, [
      ai.suggest,
      features.ai,
      controller.variant,
      controller.bundle.glossary,
    ]);

    const suggestions = useSuggestions({
      annotations: controller.annotations,
      sourceText: controller.bundle.source?.text ?? "",
      targetText: controller.bundle.target?.text ?? "",
      variant: preferenceToVariant(controller.variant),
      glossary: controller.bundle.glossary,
      fetchAISuggestions: suggestFetcher,
    });

    // ── AI-draft seam (presence-driven, FR-006). Reconciles the rich
    //    AutoTranslate seam (W2) with the public string TranslateAdapter. ──
    const onAutoTranslate = useMemo<AutoTranslate | undefined>(() => {
      const translate = ai.translate;
      if (!features.ai || !translate) return undefined;
      return async (sourceText, v) => {
        const translation = await translate(sourceText, {
          variant: variantToPreference(v),
          glossary: controller.bundle.glossary,
        });
        return { translation };
      };
    }, [ai.translate, features.ai, controller.bundle.glossary]);

    // ── Editor change handlers ──
    const onSourceChange = useCallback(
      (text: string) =>
        controller.updateBundle((prev) => setPaneText(prev, "source", text)),
      [controller]
    );
    const onTargetChange = useCallback(
      (text: string) =>
        controller.updateBundle((prev) => setPaneText(prev, "target", text)),
      [controller]
    );

    // ── Segment decorations (gated) ──
    const segmentData = useMemo<SegmentDecoration[] | undefined>(() => {
      if (!features.segments) return undefined;
      return controller.segments.map((s) => ({
        start: s.start,
        end: s.end,
        status: s.status ?? "draft",
      }));
    }, [features.segments, controller.segments]);

    // ── IssuesPanel callbacks (real, view-driven) ──
    const onNavigateToIssue = useCallback((annotation: Annotation) => {
      const view = targetEditorRef.current?.getView();
      if (!view) return;
      const pos = Math.min(annotation.range.start, view.state.doc.length);
      view.dispatch({ selection: { anchor: pos }, scrollIntoView: true });
      view.focus();
    }, []);

    const onApplyCandidate = useCallback(
      (annotation: Annotation, candidate: SuggestionCandidate) => {
        const view = targetEditorRef.current?.getView();
        if (!view) return;
        const applied = applyCandidateInEditor(
          view,
          annotation,
          candidate.text
        );
        if (applied) {
          controller.actions.onReviewEvent({
            type: "accepted",
            data: { ruleId: annotation.rule_id },
          });
        }
      },
      [controller]
    );

    // ── Panel expansion UI state ──
    const [expanded, setExpanded] = useState({
      issues: true,
      glossary: false,
      reviewLog: false,
      versionHistory: false,
    });
    const toggle = useCallback(
      (key: keyof typeof expanded) =>
        setExpanded((p) => ({ ...p, [key]: !p[key] })),
      []
    );

    // ── Glossary mutation handlers. Read paths are controller-driven; the
    //    add/edit/import/export modals are host-owned and wired in W4. ──
    const onDeleteGlossary = useCallback(
      (entryId: string) =>
        controller.updateBundle((prev) => ({
          ...prev,
          glossary: (prev.glossary ?? []).filter(
            (g: GlossaryEntry) => g.id !== entryId
          ),
        })),
      [controller]
    );
    const noopGlossaryAction = useCallback(() => {
      // W4: host wires the GlossaryEntryForm modal + file import/export here.
    }, []);

    const showAnySidePanel =
      features.glossary || features.reviewLog || features.versionHistory;

    return (
      <div className={`skrebe-editor flex h-full w-full ${className ?? ""}`}>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <EditorView
            bundle={viewBundle}
            onSourceChange={onSourceChange}
            onTargetChange={onTargetChange}
            variant={preferenceToVariant(controller.variant)}
            annotations={features.lint ? controller.annotations : []}
            sourceEditorRef={sourceEditorRef}
            targetEditorRef={targetEditorRef}
            onReviewEvent={controller.actions.onReviewEvent}
            segmentData={segmentData}
            onAutoTranslate={onAutoTranslate}
            glossaryEntries={
              features.glossary ? controller.bundle.glossary : undefined
            }
            mode={effectiveMode}
          />
        </div>

        {(features.lint || showAnySidePanel) && (
          <aside className="w-80 shrink-0 overflow-y-auto border-l border-border">
            {features.lint && (
              <IssuesPanel
                annotations={controller.annotations}
                summary={controller.checkSummary}
                isExpanded={expanded.issues}
                onToggleExpanded={() => toggle("issues")}
                onNavigateToIssue={onNavigateToIssue}
                targetText={controller.bundle.target?.text ?? ""}
                getCandidates={suggestions.getCandidates}
                isLoadingAI={ai.available ? suggestions.isLoading : undefined}
                hasFetchedAI={
                  ai.available ? suggestions.hasFetchedAI : undefined
                }
                onRequestAISuggestions={
                  ai.available ? suggestions.requestAISuggestions : undefined
                }
                onApplyCandidate={onApplyCandidate}
                onDismissAnnotation={(a) =>
                  controller.actions.dismissAnnotation(a.id)
                }
              />
            )}
            {features.glossary && (
              <GlossaryPanel
                glossary={controller.glossary}
                isExpanded={expanded.glossary}
                onToggleExpanded={() => toggle("glossary")}
                onAdd={noopGlossaryAction}
                onEdit={noopGlossaryAction}
                onDelete={onDeleteGlossary}
                onImport={noopGlossaryAction}
                onExport={noopGlossaryAction}
              />
            )}
            {features.reviewLog && (
              <ReviewLogPanel
                events={controller.reviewLog.events}
                filter={controller.reviewLog.filter}
                onFilterChange={controller.reviewLog.setFilter}
                stats={controller.reviewLog.stats}
                isExpanded={expanded.reviewLog}
                onToggleExpanded={() => toggle("reviewLog")}
              />
            )}
            {features.versionHistory && (
              <VersionHistoryPanel
                versions={controller.versionHistory.versions}
                selectedVersionId={controller.versionHistory.selectedVersionId}
                targetDiff={controller.versionHistory.targetDiff}
                sourceDiff={controller.versionHistory.sourceDiff}
                isExpanded={expanded.versionHistory}
                onToggleExpanded={() => toggle("versionHistory")}
                onSelectVersion={controller.versionHistory.selectVersion}
                onCreateSnapshot={() =>
                  controller.versionHistory.createSnapshot()
                }
                onRenameVersion={controller.versionHistory.renameVersion}
                onRestoreVersion={controller.versionHistory.restoreVersion}
                onDeleteVersion={controller.versionHistory.deleteVersion}
              />
            )}
          </aside>
        )}
      </div>
    );
  }
);
