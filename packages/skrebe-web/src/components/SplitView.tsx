"use client";

import { useState, useRef, useCallback, type RefObject } from "react";
import type {
  DocumentBundle,
  Annotation,
  GlossaryEntry,
  BundleMode,
} from "@papia/text-core";
import { Editor, type EditorHandle } from "./Editor";
import type { SegmentDecoration } from "@/lib/editor/segment-decorations";
import type { TMGutterDecoration } from "@/lib/editor/tm-gutter";
import { useIsMobile } from "@/hooks/useIsMobile";

export type PaneToggleAction =
  | "addSource"
  | "addTarget"
  | "removeSource"
  | "removeTarget";

interface SplitViewProps {
  bundle: DocumentBundle;
  onSourceChange?: (text: string) => void;
  onTargetChange: (text: string) => void;
  targetHeaderActions?: React.ReactNode;
  targetEmptyAction?: React.ReactNode;
  hasTargetText?: boolean;
  variant?: "Sotavento" | "Barlavento";
  annotations?: Annotation[];
  sourceEditorRef?: RefObject<EditorHandle | null>;
  targetEditorRef?: RefObject<EditorHandle | null>;
  segmentData?: SegmentDecoration[];
  /** Glossary entries for source editor term highlighting */
  glossaryEntries?: GlossaryEntry[];
  /** TM gutter decorations for the target editor */
  tmGutterData?: TMGutterDecoration[];
  /**
   * Add or remove a pane. When supplied, the SplitView shows
   * "+ Add ..." affordances in single-pane headers and "Remove pane"
   * affordances in bilingual pane headers. The handler owns confirm-on-discard
   * for panes that contain text.
   */
  onTogglePane?: (action: PaneToggleAction) => void;
  /** Cmd/Ctrl+Shift+K — receives the side that fired and the selected text. */
  onAddToGlossary?: (side: "source" | "target", selection: string) => void;
  /** Spec 050: forwarded to the **target** Editor instance only. */
  proofreadOverlay?: boolean;
  /** KG Alternatives popover keymap — forwarded to the **target** Editor only. */
  alternatives?: boolean;
  /** Spec 050: forwarded to the target Editor's stale-detector ViewPlugin. */
  onProofreadStale?: (paragraphId: string) => void;
  /**
   * Spec 050 refactor / W1 — bundle mode. Drives the audit-A1 fix: when
   * `monolingual`, the target-only header (with `KRIOLU / SOTAVENTO`
   * eyebrow and `+ Add English source` affordance) is **not rendered**
   * — converting mono → bilingual is a deliberate command, not a chrome
   * button. Bilingual + source-only paths are unchanged.
   */
  mode?: BundleMode;
  /**
   * Spec 050 refactor / W4 — user preference for the line-number gutter
   * in monolingual mode. Forwarded to the target Editor; bilingual mode
   * ignores it. Defaults to `false` per the manuscript-first surface.
   */
  lineNumbers?: boolean;
  /**
   * Spec 050 refactor / W7 §9 — IDE / raw-source view for monolingual
   * documents. When `true`, the centered manuscript card wrapper is
   * skipped and the target Editor renders edge-to-edge so the monospace
   * surface fills the editor pane.
   */
  sourceView?: boolean;
  /**
   * PR #123 fix #3 — forwarded onto every target `<Editor>` instance so
   * the page can observe target-view remounts and reattach its proofread
   * effects.
   */
  onTargetViewEpochChange?: (epoch: number) => void;
  /**
   * Spec 057 (G7) — forwarded to the **target** Editor's selection listener so
   * the Translation Memory panel can follow the cursor.
   */
  onTargetSelectionChange?: (offset: number) => void;
}

const MIN_PANE_PCT = 20;
const MAX_PANE_PCT = 80;

function clampPosition(value: number): number {
  return Math.max(MIN_PANE_PCT, Math.min(MAX_PANE_PCT, value));
}

function TabBar({
  activeTab,
  onTabChange,
  onRemoveSource,
  onRemoveTarget,
}: {
  activeTab: "source" | "target";
  onTabChange: (tab: "source" | "target") => void;
  onRemoveSource?: () => void;
  onRemoveTarget?: () => void;
}) {
  const removeIcon = (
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
        d="M6 18L18 6M6 6l12 12"
      />
    </svg>
  );

  return (
    <div className="flex shrink-0 items-stretch border-b border-border bg-background">
      <div
        className={`flex flex-1 items-center justify-center gap-2 ${
          activeTab === "source"
            ? "border-b-2 border-primary bg-background-secondary"
            : ""
        }`}
      >
        <button
          onClick={() => onTabChange("source")}
          className={`flex-1 py-2.5 text-xs font-bold tracking-wider uppercase transition-colors ${
            activeTab === "source"
              ? "text-foreground"
              : "text-foreground-faint hover:text-foreground-muted"
          }`}
        >
          Source
        </button>
        {onRemoveSource && (
          <button
            type="button"
            onClick={onRemoveSource}
            aria-label="Remove English source pane"
            title="Remove English source pane"
            className="mr-2 flex h-5 w-5 shrink-0 items-center justify-center rounded text-foreground-faint transition-colors hover:bg-destructive/10 hover:text-destructive"
          >
            {removeIcon}
          </button>
        )}
      </div>
      <div
        className={`flex flex-1 items-center justify-center gap-2 ${
          activeTab === "target" ? "border-b-2 border-primary" : ""
        }`}
      >
        <button
          onClick={() => onTabChange("target")}
          className={`flex-1 py-2.5 text-xs font-bold tracking-wider uppercase transition-colors ${
            activeTab === "target"
              ? "text-primary"
              : "text-foreground-faint hover:text-foreground-muted"
          }`}
        >
          Kriolu
        </button>
        {onRemoveTarget && (
          <button
            type="button"
            onClick={onRemoveTarget}
            aria-label="Remove Kriolu translation pane"
            title="Remove Kriolu translation pane"
            className="mr-2 flex h-5 w-5 shrink-0 items-center justify-center rounded text-foreground-faint transition-colors hover:bg-destructive/10 hover:text-destructive"
          >
            {removeIcon}
          </button>
        )}
      </div>
    </div>
  );
}

export function SplitView({
  bundle,
  onSourceChange,
  onTargetChange,
  targetHeaderActions,
  targetEmptyAction,
  hasTargetText,
  variant,
  annotations,
  sourceEditorRef,
  targetEditorRef,
  segmentData,
  glossaryEntries,
  tmGutterData,
  onTogglePane,
  onAddToGlossary,
  proofreadOverlay,
  alternatives,
  onProofreadStale,
  mode,
  lineNumbers = false,
  sourceView = false,
  onTargetViewEpochChange,
  onTargetSelectionChange,
}: SplitViewProps) {
  const isMonolingual = mode === "monolingual";
  const [dividerPosition, setDividerPosition] = useState(50);
  const [activeTab, setActiveTab] = useState<"source" | "target">("target");
  const containerRef = useRef<HTMLDivElement>(null);
  const isDragging = useRef(false);
  const isMobile = useIsMobile();

  const onSourceAddToGlossary = onAddToGlossary
    ? (selection: string) => onAddToGlossary("source", selection)
    : undefined;
  const onTargetAddToGlossary = onAddToGlossary
    ? (selection: string) => onAddToGlossary("target", selection)
    : undefined;

  const hasSource = bundle.source !== undefined;
  const hasTarget = bundle.target !== undefined;
  const isSinglePane = !hasSource || !hasTarget;
  const sourceText = bundle.source?.text ?? "";
  const targetText = bundle.target?.text ?? "";

  // Tiny "X" close icon shared by both pane-removal buttons.
  const removePaneIcon = (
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
        d="M6 18L18 6M6 6l12 12"
      />
    </svg>
  );

  function renderRemovePaneButton(
    action: "removeSource" | "removeTarget",
    label: string
  ) {
    if (!onTogglePane) return null;
    return (
      <button
        type="button"
        onClick={() => onTogglePane(action)}
        aria-label={label}
        title={label}
        className="flex h-5 w-5 items-center justify-center rounded text-foreground-faint transition-colors hover:bg-destructive/10 hover:text-destructive"
      >
        {removePaneIcon}
      </button>
    );
  }

  const adjustPosition = useCallback((delta: number) => {
    setDividerPosition((prev) => clampPosition(prev + delta));
  }, []);

  const handlePointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    isDragging.current = true;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);

    const handlePointerMove = (moveEvent: PointerEvent) => {
      if (!isDragging.current || !containerRef.current) return;

      const rect = containerRef.current.getBoundingClientRect();
      const newPosition = ((moveEvent.clientX - rect.left) / rect.width) * 100;

      setDividerPosition(clampPosition(newPosition));
    };

    const handlePointerUp = () => {
      isDragging.current = false;
      document.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("pointerup", handlePointerUp);
    };

    document.addEventListener("pointermove", handlePointerMove);
    document.addEventListener("pointerup", handlePointerUp);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 10 : 2;
    switch (e.key) {
      case "ArrowLeft":
        e.preventDefault();
        adjustPosition(-step);
        break;
      case "ArrowRight":
        e.preventDefault();
        adjustPosition(step);
        break;
      case "Home":
        e.preventDefault();
        setDividerPosition(MIN_PANE_PCT);
        break;
      case "End":
        e.preventDefault();
        setDividerPosition(MAX_PANE_PCT);
        break;
    }
  };

  // Header strip for single-pane target-only ("KRIOLU" + variant chip)
  const targetOnlyHeader = (
    <div className="flex h-9 shrink-0 items-center justify-between gap-2 border-b border-border bg-background px-4">
      <div className="flex min-w-0 items-center gap-3 overflow-hidden">
        <span className="text-[10px] font-bold tracking-[0.2em] whitespace-nowrap text-primary uppercase">
          Kriolu
        </span>
        <span className="shrink-0 rounded-md border border-primary/10 bg-primary/5 px-1.5 py-0.5 text-[9px] font-black tracking-wider text-primary">
          {variant?.toUpperCase() || "SOTAVENTO"}
        </span>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {onTogglePane && (
          <button
            type="button"
            onClick={() => onTogglePane("addSource")}
            className="flex items-center gap-1 rounded-md border border-border px-2 py-0.5 text-[10px] font-semibold tracking-wide whitespace-nowrap text-foreground-muted transition-all hover:border-border hover:bg-background-secondary hover:text-foreground"
            title="Add an English source pane to translate from"
          >
            <span aria-hidden="true">+</span>
            <span>Add English source</span>
          </button>
        )}
        {targetHeaderActions}
      </div>
    </div>
  );

  // Header strip for single-pane source-only ("SOURCE" + EN chip; no READ_ONLY_REF)
  const sourceOnlyHeader = (
    <div className="flex h-9 shrink-0 items-center justify-between gap-2 border-b border-border bg-background-secondary px-4">
      <div className="flex min-w-0 items-center gap-2 overflow-hidden">
        <span className="text-[10px] font-bold tracking-[0.2em] whitespace-nowrap text-foreground-faint uppercase">
          Source
        </span>
        <span className="shrink-0 rounded border border-border bg-background px-1.5 py-0.5 text-[9px] font-bold text-foreground-faint">
          EN
        </span>
      </div>
      {onTogglePane && (
        <button
          type="button"
          onClick={() => onTogglePane("addTarget")}
          className="flex shrink-0 items-center gap-1 rounded-md border border-primary/20 bg-primary/5 px-2 py-0.5 text-[10px] font-semibold tracking-wide whitespace-nowrap text-primary transition-all hover:border-primary/40 hover:bg-primary/10"
          title="Add a Kriolu translation pane"
        >
          <span aria-hidden="true">+</span>
          <span>Add Kriolu translation</span>
        </button>
      )}
    </div>
  );

  const targetEditor = (
    <div className="relative flex-1 overflow-hidden">
      <Editor
        ref={targetEditorRef}
        value={targetText}
        onChange={onTargetChange}
        linting={true}
        annotations={annotations}
        segments={true}
        segmentData={segmentData}
        glossaryAutoComplete={!!glossaryEntries?.length}
        glossaryEntries={glossaryEntries}
        tmGutter={true}
        tmGutterData={tmGutterData}
        onAddToGlossary={onTargetAddToGlossary}
        proofreadOverlay={proofreadOverlay}
        alternatives={alternatives}
        onProofreadStale={onProofreadStale}
        monolingual={isMonolingual}
        lineNumbers={lineNumbers}
        sourceView={sourceView}
        onViewEpochChange={onTargetViewEpochChange}
        onSelectionChange={onTargetSelectionChange}
      />
      {!hasTargetText && targetEmptyAction && (
        <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center px-6">
          <div className="pointer-events-auto">{targetEmptyAction}</div>
        </div>
      )}
      {!hasTargetText && !targetEmptyAction && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-8 text-center">
          <p className="text-sm font-medium text-foreground-faint">
            Start writing in Kriolu…
          </p>
        </div>
      )}
    </div>
  );

  const sourceEditor = (includeGap: boolean) => (
    <div className="group relative flex-1 overflow-hidden">
      <Editor
        ref={sourceEditorRef}
        value={sourceText}
        onChange={onSourceChange}
        readOnly={!onSourceChange}
        glossaryHighlighting={!!glossaryEntries?.length}
        glossaryEntries={glossaryEntries}
        targetText={includeGap ? targetText : undefined}
        onAddToGlossary={onSourceAddToGlossary}
      />
      {!sourceText && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-8 text-center">
          {includeGap ? (
            <>
              <svg
                className="mb-3 h-8 w-8 text-foreground-faint/50"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                />
              </svg>
              <p className="text-sm font-medium text-foreground-faint">
                Paste or type your English source text
              </p>
              <p className="mt-1 text-xs text-foreground-faint/70">
                This pane holds the original text for translation
              </p>
            </>
          ) : (
            <p className="text-sm font-medium text-foreground-faint">
              Start writing in English…
            </p>
          )}
        </div>
      )}
    </div>
  );

  // Mobile: tabbed layout (bilingual) or single-pane stacked (no TabBar)
  if (isMobile) {
    if (isSinglePane) {
      return (
        <div className="flex flex-1 flex-col overflow-hidden">
          {hasTarget ? (
            <>
              {!isMonolingual && targetOnlyHeader}
              {targetEditor}
            </>
          ) : (
            <>
              {sourceOnlyHeader}
              {sourceEditor(false)}
            </>
          )}
        </div>
      );
    }

    return (
      <div className="flex flex-1 flex-col overflow-hidden">
        <TabBar
          activeTab={activeTab}
          onTabChange={setActiveTab}
          onRemoveSource={
            onTogglePane ? () => onTogglePane("removeSource") : undefined
          }
          onRemoveTarget={
            onTogglePane ? () => onTogglePane("removeTarget") : undefined
          }
        />

        {/* Translate button strip for mobile — only when target has content (re-translate) */}
        {activeTab === "target" && targetHeaderActions && hasTargetText && (
          <div className="flex shrink-0 items-center justify-end border-b border-border bg-background px-3 py-1.5">
            {targetHeaderActions}
          </div>
        )}

        <div className="relative flex-1 overflow-hidden">
          {/* Source pane — hidden when target tab active */}
          <div
            className={`absolute inset-0 flex flex-col ${activeTab === "source" ? "" : "hidden"}`}
          >
            <div className="group relative flex-1 overflow-hidden bg-background-secondary">
              <Editor
                ref={sourceEditorRef}
                value={sourceText}
                onChange={onSourceChange}
                readOnly={!onSourceChange}
                glossaryHighlighting={!!glossaryEntries?.length}
                glossaryEntries={glossaryEntries}
                targetText={targetText}
                onAddToGlossary={onSourceAddToGlossary}
              />
              {!sourceText && (
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-8 text-center">
                  <svg
                    className="mb-3 h-8 w-8 text-foreground-faint/50"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.5}
                      d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                    />
                  </svg>
                  <p className="text-sm font-medium text-foreground-faint">
                    Paste or type your English source text
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Target pane — hidden when source tab active */}
          <div
            className={`absolute inset-0 flex flex-col ${activeTab === "target" ? "" : "hidden"}`}
          >
            <div className="relative flex-1 overflow-hidden">
              <Editor
                ref={targetEditorRef}
                value={targetText}
                onChange={onTargetChange}
                linting={true}
                annotations={annotations}
                segments={true}
                segmentData={segmentData}
                glossaryAutoComplete={!!glossaryEntries?.length}
                glossaryEntries={glossaryEntries}
                tmGutter={true}
                tmGutterData={tmGutterData}
                onAddToGlossary={onTargetAddToGlossary}
                proofreadOverlay={proofreadOverlay}
                alternatives={alternatives}
                onProofreadStale={onProofreadStale}
                onViewEpochChange={onTargetViewEpochChange}
                onSelectionChange={onTargetSelectionChange}
              />
              {!hasTargetText && targetEmptyAction && (
                <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center px-6">
                  <div className="pointer-events-auto">{targetEmptyAction}</div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Desktop single-pane: full-width sidebar-to-sidebar, no opposing pane, no divider.
  // Monolingual desktop wraps the target editor in a centered manuscript card
  // (W4 §2.W4.3) inside a flex container so the editor still has a bounded
  // height (CM6 keeps its internal scroll). Bilingual / source-only paths and
  // mobile keep the edge-to-edge layout.
  if (isSinglePane) {
    // W7 §9 — Source view is an IDE-style edge-to-edge surface, so drop
    // the centered manuscript card wrapper. The CM6 sourceView theme
    // (bilingual monospace + edge-to-edge) fills the pane on its own;
    // wrapping it in the card would re-introduce the reading-mode padding
    // and undo the IDE look.
    if (hasTarget && isMonolingual && !sourceView) {
      return (
        <div className="flex flex-1 overflow-hidden bg-background-secondary px-7 pt-8 pb-8">
          <div className="mx-auto flex w-full max-w-[clamp(46rem,70ch,52rem)] flex-col overflow-hidden rounded-xl border border-border bg-card shadow-sm">
            {/* targetEditor's outer `relative flex-1 overflow-hidden` fills the
             * card; CM6's monolingualTheme provides the manuscript padding
             * (36px / 40px on `.cm-content`). */}
            {targetEditor}
          </div>
        </div>
      );
    }
    return (
      <div className="flex flex-1 overflow-hidden">
        <div className="flex w-full flex-col">
          {hasTarget ? (
            <>
              {!isMonolingual && targetOnlyHeader}
              {targetEditor}
            </>
          ) : (
            <>
              {sourceOnlyHeader}
              {sourceEditor(false)}
            </>
          )}
        </div>
      </div>
    );
  }

  // Desktop bilingual: side-by-side split view
  return (
    <div ref={containerRef} className="flex flex-1 overflow-hidden">
      {/* Source Pane (Read-only) */}
      <div
        style={{ width: `${dividerPosition}%` }}
        className="flex min-w-0 flex-col border-r border-border bg-background-secondary"
      >
        <div className="flex h-9 shrink-0 items-center justify-between gap-2 border-b border-border bg-background-secondary px-4">
          <div className="flex min-w-0 items-center gap-2 overflow-hidden">
            <span className="text-[10px] font-bold tracking-[0.2em] whitespace-nowrap text-foreground-faint uppercase">
              Source Content
            </span>
            <span className="shrink-0 rounded border border-border bg-background px-1.5 py-0.5 text-[9px] font-bold text-foreground-faint">
              EN/PT
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <span className="font-mono text-[9px] font-bold tracking-widest whitespace-nowrap text-foreground-faint">
              READ_ONLY_REF
            </span>
            {renderRemovePaneButton(
              "removeSource",
              "Remove English source pane"
            )}
          </div>
        </div>
        {sourceEditor(true)}
      </div>

      {/* Resizable Divider */}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize source and target panes"
        aria-valuenow={Math.round(dividerPosition)}
        aria-valuemin={MIN_PANE_PCT}
        aria-valuemax={MAX_PANE_PCT}
        tabIndex={0}
        onPointerDown={handlePointerDown}
        onKeyDown={handleKeyDown}
        style={{ touchAction: "none" }}
        className="z-10 -ml-0.5 w-1 flex-shrink-0 cursor-col-resize bg-transparent transition-all hover:ml-[-2px] hover:w-1.5 hover:bg-primary/50 focus:bg-primary focus:outline-none active:bg-primary"
      />

      {/* Target Pane (Editable) */}
      <div
        style={{ width: `${100 - dividerPosition}%` }}
        className="flex min-w-0 flex-col bg-background"
      >
        <div className="flex h-9 shrink-0 items-center justify-between gap-2 border-b border-border bg-background px-4">
          <div className="flex min-w-0 items-center gap-3 overflow-hidden">
            <span className="text-[10px] font-bold tracking-[0.2em] whitespace-nowrap text-primary uppercase">
              Kriolu Translation
            </span>
            <div className="h-3 w-px shrink-0 bg-border"></div>
            <span className="shrink-0 rounded-md border border-primary/10 bg-primary/5 px-1.5 py-0.5 text-[9px] font-black tracking-wider text-primary">
              {variant?.toUpperCase() || "SOTAVENTO"}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {targetHeaderActions}
            {renderRemovePaneButton(
              "removeTarget",
              "Remove Kriolu translation pane"
            )}
          </div>
        </div>
        <div className="relative flex-1 overflow-hidden">
          <Editor
            ref={targetEditorRef}
            value={targetText}
            onChange={onTargetChange}
            linting={true}
            annotations={annotations}
            segments={true}
            segmentData={segmentData}
            glossaryAutoComplete={!!glossaryEntries?.length}
            glossaryEntries={glossaryEntries}
            tmGutter={true}
            tmGutterData={tmGutterData}
            onAddToGlossary={onTargetAddToGlossary}
            proofreadOverlay={proofreadOverlay}
            alternatives={alternatives}
            onProofreadStale={onProofreadStale}
            onViewEpochChange={onTargetViewEpochChange}
            onSelectionChange={onTargetSelectionChange}
          />
          {!hasTargetText && targetEmptyAction && (
            <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center px-6">
              <div className="pointer-events-auto">{targetEmptyAction}</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
