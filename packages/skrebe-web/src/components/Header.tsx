"use client";

import {
  useEffect,
  useState,
  useCallback,
  useRef,
  type ReactNode,
} from "react";
import { CodeXml } from "lucide-react";
import type {
  DocumentBundle,
  CheckSummary,
  BundleMode,
} from "@papia/text-core";
import type { Variant } from "@/types";
import { useIsMobile } from "@/hooks/useIsMobile";
import { useOnClickOutside } from "@/hooks/useOnClickOutside";
import { KTxekaIconLive } from "@/components/icons/KTxekaIconLive";
import { ModeConvertMenu } from "@/components/ModeConvertMenu";

type SaveStatus = "idle" | "saving" | "saved" | "error";

/** Get badge styling based on check summary severity */
function getCheckBadgeStyle(summary: CheckSummary): string {
  if (summary.errors > 0) return "bg-destructive/10 text-destructive";
  if (summary.warnings > 0) return "bg-warning/10 text-warning";
  return "bg-primary/10 text-primary";
}

function CheckSummaryBadge({ summary }: { summary: CheckSummary }) {
  return (
    <span
      className={`ml-1 rounded-full px-1.5 py-0.5 text-[9px] font-bold ${getCheckBadgeStyle(summary)}`}
    >
      {summary.total}
    </span>
  );
}

function variantButtonClass(isActive: boolean): string {
  if (isActive) {
    return "px-3 py-1 text-[10px] font-bold rounded-md transition-all bg-background text-primary shadow-sm border border-border";
  }
  return "px-3 py-1 text-[10px] font-bold rounded-md transition-all text-foreground-faint hover:text-foreground";
}

/** Compact save indicator for mobile header (icon-only) */
function SaveIndicatorCompact({ status }: { status: SaveStatus }) {
  if (status === "saving") {
    return (
      <div className="flex items-center gap-1.5 rounded-full border border-border bg-foreground-faint/10 px-2 py-1 text-[10px] font-bold text-foreground-muted">
        <svg
          className="h-3 w-3 animate-spin"
          aria-hidden="true"
          viewBox="0 0 24 24"
        >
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
      </div>
    );
  }
  if (status === "saved") {
    return (
      <div className="flex items-center gap-1.5 rounded-full border border-success/20 bg-success/10 px-2 py-1 text-[10px] font-bold text-success">
        <div
          className="h-1.5 w-1.5 rounded-full bg-success"
          aria-hidden="true"
        />
      </div>
    );
  }
  if (status === "error") {
    return (
      <div className="flex items-center gap-1.5 rounded-full border border-destructive/20 bg-destructive/10 px-2 py-1 text-[10px] font-bold text-destructive">
        <svg
          className="h-3 w-3"
          aria-hidden="true"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M12 9v2m0 4h.01"
          />
        </svg>
      </div>
    );
  }
  return null;
}

/** Desktop save status indicator with text labels */
function SaveStatusText({
  status,
  onRetry,
}: {
  status: SaveStatus;
  onRetry: () => void;
}) {
  if (status === "saving") {
    return (
      <div
        className="flex items-center gap-1.5 text-[11px] font-medium text-foreground-muted"
        aria-live="polite"
      >
        <svg
          className="h-3 w-3 animate-spin"
          aria-hidden="true"
          viewBox="0 0 24 24"
        >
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
        Saving…
      </div>
    );
  }
  if (status === "saved") {
    return (
      <div
        className="flex items-center gap-1.5 text-[11px] font-medium text-success"
        aria-live="polite"
      >
        <div
          className="h-1.5 w-1.5 rounded-full bg-success"
          aria-hidden="true"
        />
        Saved
      </div>
    );
  }
  if (status === "error") {
    return (
      <button
        onClick={onRetry}
        className="flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-destructive hover:underline"
        aria-live="polite"
      >
        <svg
          className="h-3 w-3"
          aria-hidden="true"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M12 9v2m0 4h.01"
          />
        </svg>
        Error — Retry
      </button>
    );
  }
  return null;
}

function OverflowMenu({
  onRunChecks,
  isChecking,
  checkSummary,
  onExport,
  onSave,
  variant,
  onVariantChange,
  isSourceView,
  onToggleSourceView,
  mode,
  onConvertMode,
}: {
  onRunChecks?: () => void;
  isChecking?: boolean;
  checkSummary?: CheckSummary | null;
  onExport: () => void;
  onSave: () => void;
  variant: Variant;
  onVariantChange: (v: Variant) => void;
  // Spec 050 mobile-parity C2 (M1 + M4): mobile branch surfaces the
  // Source-view toggle and the bilingual ↔ monolingual converter inside
  // the OverflowMenu since the mobile header drops the ModeChip + inline
  // `</>` toggle to give the title input full middle width. Desktop branch
  // omits all four props — the chip + toggle still live in the toolbar.
  isSourceView?: boolean;
  onToggleSourceView?: () => void;
  mode?: BundleMode;
  onConvertMode?: (target: BundleMode) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const closeMenu = useCallback(() => setIsOpen(false), []);
  useOnClickOutside(menuRef, closeMenu, isOpen);

  const menuItemClass =
    "w-full flex items-center gap-2.5 px-3 py-2.5 text-xs font-medium text-foreground-muted hover:text-foreground hover:bg-background-tertiary transition-colors text-left";

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md text-foreground-muted transition-colors hover:bg-background-tertiary hover:text-foreground"
        aria-label="More actions"
      >
        {/* Kebab icon */}
        <svg
          className="h-5 w-5"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M12 5v.01M12 12v.01M12 19v.01"
          />
        </svg>
      </button>

      {isOpen && (
        <div className="absolute top-full right-0 z-50 mt-1 w-56 rounded-lg border border-border bg-background py-1 shadow-xl">
          {onRunChecks && (
            <button
              onClick={() => {
                onRunChecks();
                setIsOpen(false);
              }}
              disabled={isChecking}
              className={menuItemClass}
            >
              <svg
                className="h-4 w-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              {isChecking ? "Checking…" : "Check my Kriolu"}
              {checkSummary && checkSummary.total > 0 && (
                <CheckSummaryBadge summary={checkSummary} />
              )}
            </button>
          )}

          {/* Spec 050 mobile-parity C2 (M1): Source view (`</>`) lives in
              the OverflowMenu on mobile — same `aria-pressed` contract as
              the desktop SourceViewToggle. Hidden when bilingual since
              source view re-uses the bilingual surface (no-op). */}
          {mode === "monolingual" && onToggleSourceView && (
            <button
              onClick={() => {
                onToggleSourceView();
                setIsOpen(false);
              }}
              aria-pressed={isSourceView === true}
              className={menuItemClass}
            >
              <CodeXml className="h-4 w-4" aria-hidden="true" />
              Source view
            </button>
          )}

          {/* Spec 050 mobile-parity C2 (M4): Convert action lives in the
              OverflowMenu on mobile (replaces the mobile ModeChip
              dropdown). FS mode omits `onConvertMode`, so the row stays
              hidden there (ADR-0023). */}
          {mode && onConvertMode && (
            <button
              onClick={() => {
                onConvertMode(
                  mode === "monolingual" ? "bilingual" : "monolingual"
                );
                setIsOpen(false);
              }}
              className={menuItemClass}
            >
              {/* arrows-left-right icon */}
              <svg
                className="h-4 w-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M8 7h12m0 0l-4-4m4 4l-4 4M16 17H4m0 0l4 4m-4-4l4-4"
                />
              </svg>
              {mode === "monolingual"
                ? "Convert to Bilingual"
                : "Convert to Monolingual"}
            </button>
          )}

          <button
            onClick={() => {
              onExport();
              setIsOpen(false);
            }}
            className={menuItemClass}
          >
            <svg
              className="h-4 w-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 16v1a2 2 0 002 2h12a2 2 0 002-2v-1m-4-8l-4-4m0 0L8 8m4-4v12"
              />
            </svg>
            Export Markdown
          </button>

          <button
            onClick={() => {
              onSave();
              setIsOpen(false);
            }}
            className={menuItemClass}
          >
            <svg
              className="h-4 w-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4"
              />
            </svg>
            Save Changes
          </button>

          <div className="my-1 border-t border-border" />

          <div className="px-3 py-2">
            <div className="mb-1.5 text-[10px] font-bold tracking-wider text-foreground-faint uppercase">
              Dialect
            </div>
            <div className="flex items-center gap-1 rounded-lg border border-border bg-background-tertiary p-1">
              <button
                onClick={() => {
                  onVariantChange("Sotavento");
                  setIsOpen(false);
                }}
                className={variantButtonClass(variant === "Sotavento")}
              >
                Sotavento
              </button>
              <button
                onClick={() => {
                  onVariantChange("Barlavento");
                  setIsOpen(false);
                }}
                className={variantButtonClass(variant === "Barlavento")}
              >
                Barlavento
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface HeaderProps {
  bundle: DocumentBundle;
  onTitleChange: (val: string) => void;
  /**
   * Fired when the user finishes editing the title (blur or Enter). The
   * page-level handler triggers `adapter.rename()` and updates the URL.
   * Optional so the home page (and any non-editor caller) can keep the
   * existing inline-edit-only behavior.
   */
  onTitleCommit?: (val: string) => void;
  onSave: () => void;
  onExport: () => void;
  variant: Variant;
  onVariantChange: (v: Variant) => void;
  saveStatus: SaveStatus;
  onRunChecks?: () => void;
  isChecking?: boolean;
  checkSummary?: CheckSummary | null;
  isDirty?: boolean;
  onOpenSidebar?: () => void;
  /**
   * Editor mode for spec 050 — when `monolingual`, renders the MONOLINGUAL
   * chip beside the title. Derived by the page via `getBundleMode(bundle)`.
   *
   * **Spec 050 refactor / W1:** also drives the consolidated-header
   * behavior — when `monolingual`, the `[Check (N)]` button is hidden
   * (the proofread rail subsumes it; audit A10) and `proofreadAction`
   * is rendered in the right cluster instead. The Sotavento /
   * Barlavento toggle stays visible in all modes (audit-A2 override —
   * the dialect setting is meaningful to the linter even when there's
   * no source pane).
   */
  mode?: BundleMode;
  /**
   * Spec 2026-06-03 D2 — when provided, the mode chip becomes an
   * interactive dropdown trigger that opens {@link ModeConvertMenu}. Omit
   * (e.g. in FS / folder mode per ADR-0023) to keep the chip a static
   * badge — FS-mode bundles are monolingual-only on disk and cannot be
   * converted in place.
   */
  onConvertMode?: (target: BundleMode) => void;
  /**
   * Spec 050 refactor / W1 — slot for the `Proofread ▾` dropdown
   * trigger. Rendered in the desktop right cluster between Check and
   * SaveStatus when `mode === "monolingual"`. The parent owns the
   * trigger so the run-options state (Register, Skip-style) lives
   * with the proofread reducer instead of leaking into Header props.
   */
  proofreadAction?: ReactNode;
  /**
   * Spec 050 refactor / W7 §9 — Source view (`</>` IDE-mode) state.
   * The page owns the toggle so it can persist per-document via
   * localStorage; the Header only renders the trigger when the doc is
   * monolingual. Omit (or pass `onToggleSourceView: undefined`) to hide
   * the button. `aria-pressed` reflects `sourceView`.
   */
  sourceView?: boolean;
  onToggleSourceView?: () => void;
}

/**
 * Spec 2026-06-03 D2 — mode chip rendered next to the title. Subsumes
 * the spec-050 Monolingual + W7 Bilingual badges into a single
 * mode-aware primitive.
 *
 * Static (no `onConvertMode`): renders the same `<span>` pill the badges
 * shipped — primary tint for monolingual, neutral border for bilingual.
 * Used in FS mode (per ADR-0023, FS bundles are monolingual-only on disk
 * and cannot be converted in place).
 *
 * Interactive (`onConvertMode` provided): renders the chip as a
 * `<button>` with the same visuals plus a trailing `▾` caret. Clicking
 * opens an absolutely-positioned dropdown housing `ModeConvertMenu`,
 * which owns the destructive bilingual→monolingual confirm flow.
 *
 * Outside-click + Escape close the dropdown. Importantly, the wrapper's
 * outside-click and Escape handlers both defer to the destructive
 * `ConfirmDialog` while it's open — gated on a `pendingDestructive` flag
 * echoed up from `ModeConvertMenu` so the gate isn't coupled to a
 * `role="dialog"` DOM query (ProofreadPopover shares that role).
 */
function ModeChip({
  mode,
  onConvertMode,
}: {
  mode: "monolingual" | "bilingual";
  onConvertMode?: (target: BundleMode) => void;
}) {
  const [open, setOpen] = useState(false);
  // Mirrors ModeConvertMenu's destructive-ConfirmDialog state. Used to gate
  // outside-click + Escape so the chip defers to the dialog while it's up.
  // Wired via callback prop (not a `role="dialog"` DOM query) so the
  // ProofreadPopover — which also carries `role="dialog"` — doesn't wedge
  // this open. See review-fix comment block on Issue 1.
  const [pendingDestructive, setPendingDestructive] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const interactive = onConvertMode !== undefined;
  const testId =
    mode === "monolingual" ? "monolingual-badge" : "bilingual-badge";
  const label = mode === "monolingual" ? "Monolingual" : "Bilingual";
  const visualClass =
    mode === "monolingual"
      ? "bg-primary/10 text-primary"
      : "border border-border bg-background-tertiary text-foreground-muted";
  const baseClass =
    "inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[10px] font-bold tracking-[0.12em] uppercase";

  // Escape closes the dropdown — unless the destructive ConfirmDialog is
  // open, in which case Modal owns Escape (and calls preventDefault on it).
  // We still defer to `pendingDestructive` explicitly because Modal binds
  // its own window listener and we can't rely on listener order alone.
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      if (pendingDestructive) return; // Modal handles it
      if (e.defaultPrevented) return; // belt + suspenders
      setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, pendingDestructive]);

  // Pointer-down outside the chip wrapper closes the dropdown — but skip
  // dismissal while the destructive ConfirmDialog is up so its Cancel /
  // backdrop click doesn't race with our handler and unmount the dialog
  // mid-decision. We track that via `pendingDestructive` (echoed from
  // ModeConvertMenu via callback) rather than `document.querySelector
  // ('[role="dialog"]')`: the ProofreadPopover also carries
  // `role="dialog"` and the DOM query would freeze the chip open whenever
  // it was visible.
  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: PointerEvent) {
      const target = e.target as Node | null;
      if (!target) return;
      if (wrapperRef.current && wrapperRef.current.contains(target)) return;
      if (pendingDestructive) return;
      setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open, pendingDestructive]);

  if (!interactive) {
    return (
      <span className={`${baseClass} ${visualClass}`} data-testid={testId}>
        {label}
      </span>
    );
  }

  return (
    <div ref={wrapperRef} className="relative inline-flex">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        title="Click to convert"
        data-testid={testId}
        className={`${baseClass} ${visualClass} cursor-pointer gap-1`}
      >
        {label}
        <span aria-hidden="true" className="text-[8px] leading-none">
          ▾
        </span>
      </button>
      {open && (
        <div className="absolute top-full left-0 z-50 mt-1 w-44 rounded-lg border border-border bg-background shadow-xl">
          <ModeConvertMenu
            currentMode={mode}
            onConvert={onConvertMode}
            onClose={() => setOpen(false)}
            onPendingDestructiveChange={setPendingDestructive}
          />
        </div>
      )}
    </div>
  );
}

/**
 * Spec 050 refactor / W7 §9 — `</>` Source view toggle.
 *
 * 34×34 icon button left of `proofreadAction`. Primary tint + filled bg
 * when on (mirrors the activity-bar `is-active` treatment), neutral
 * border otherwise. `aria-pressed` carries the state for AT.
 *
 * Hidden when the bundle is bilingual: source view re-uses the bilingual
 * monospace surface, so the toggle would be a no-op outside monolingual
 * mode.
 */
function SourceViewToggle({
  pressed,
  onClick,
}: {
  pressed: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label="Source view"
      aria-pressed={pressed}
      title="Toggle source view"
      onClick={onClick}
      data-testid="source-view-toggle"
      className={
        "flex h-7 w-7 items-center justify-center rounded-md border transition-colors " +
        (pressed
          ? "border-primary/30 bg-primary/10 text-primary"
          : "border-border text-foreground-muted hover:bg-background-tertiary hover:text-foreground")
      }
    >
      <CodeXml className="h-[14px] w-[14px]" aria-hidden="true" />
    </button>
  );
}

export function Header({
  bundle,
  onTitleChange,
  onTitleCommit,
  onSave,
  onExport,
  variant,
  onVariantChange,
  saveStatus,
  onRunChecks,
  isChecking,
  checkSummary,
  isDirty,
  onOpenSidebar,
  mode,
  onConvertMode,
  proofreadAction,
  sourceView,
  onToggleSourceView,
}: HeaderProps) {
  const isMobile = useIsMobile();
  const isMonolingual = mode === "monolingual";

  if (isMobile) {
    return (
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-border bg-background px-3 select-none">
        {onOpenSidebar && (
          <button
            onClick={onOpenSidebar}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center text-foreground-muted transition-colors hover:text-foreground"
            aria-label="Open sidebar"
          >
            <svg
              className="h-5 w-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 6h16M4 12h16M4 18h16"
              />
            </svg>
          </button>
        )}

        <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
          {bundle.meta.title || "Untitled Document"}
        </span>

        {/* Spec 050 mobile-parity C2 (M1 + M4 + H2): mobile drops the
            ModeChip and inline `</>` toggle entirely — both moved into
            the OverflowMenu below — so the title input regains the full
            middle width. The desktop ModeChip render (~line 685) stays
            untouched per ADR-0023. */}

        {isDirty && (
          <div
            className="h-2 w-2 shrink-0 rounded-full bg-warning"
            title="Unsaved changes"
          />
        )}

        {/* W1: mobile Proofread trigger lives in the right cluster too. */}
        {proofreadAction}

        <SaveIndicatorCompact status={saveStatus} />

        <OverflowMenu
          onRunChecks={onRunChecks}
          isChecking={isChecking}
          checkSummary={checkSummary}
          onExport={onExport}
          onSave={onSave}
          variant={variant}
          onVariantChange={onVariantChange}
          isSourceView={sourceView}
          onToggleSourceView={onToggleSourceView}
          mode={mode}
          onConvertMode={onConvertMode}
        />
      </header>
    );
  }

  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-border bg-background px-4 select-none lg:px-6">
      <div className="flex min-w-0 items-center gap-3 lg:gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <svg
            className="h-4 w-4 shrink-0 text-foreground-faint"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
            />
          </svg>
          <input
            value={bundle.meta.title}
            onChange={(e) => onTitleChange(e.target.value)}
            onBlur={(e) => onTitleCommit?.(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                e.currentTarget.blur();
              } else if (e.key === "Escape") {
                e.preventDefault();
                // Re-bind the input to the current persisted title; the
                // page-level handler reverts on rename failure too, but
                // explicit Esc gives the user an immediate exit.
                onTitleChange(bundle.meta.title);
                e.currentTarget.blur();
              }
            }}
            placeholder="Untitled Document"
            className="w-40 min-w-0 border-b border-transparent bg-transparent py-0.5 text-sm font-bold text-foreground transition-colors hover:border-border focus:border-primary focus:outline-none lg:w-64"
          />
          {(mode === "monolingual" || mode === "bilingual") && (
            <ModeChip mode={mode} onConvertMode={onConvertMode} />
          )}
          {isDirty && (
            <div
              className="h-2 w-2 shrink-0 rounded-full bg-warning"
              title="Unsaved changes"
            />
          )}
        </div>
        <div className="h-4 w-px shrink-0 bg-border"></div>
        <div className="flex shrink-0 items-center gap-1 rounded-lg border border-border bg-background-tertiary p-1">
          <button
            onClick={() => onVariantChange("Sotavento")}
            className={variantButtonClass(variant === "Sotavento")}
          >
            Sotavento
          </button>
          <button
            onClick={() => onVariantChange("Barlavento")}
            className={variantButtonClass(variant === "Barlavento")}
          >
            Barlavento
          </button>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2 lg:gap-3">
        {onRunChecks && (
          <button
            onClick={onRunChecks}
            title="Run ALUPEC + glossary checks"
            disabled={isChecking}
            className={`flex h-7 items-center gap-2 rounded-md border px-3 text-[11px] font-bold transition-all ${
              isChecking
                ? "cursor-not-allowed border-border bg-background-tertiary text-foreground-faint"
                : "border-border text-foreground-muted hover:bg-background-tertiary hover:text-foreground"
            }`}
          >
            {isChecking ? (
              <>
                <KTxekaIconLive size={14} aria-hidden="true" />
                Checking…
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
                    d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
                Check my Kriolu
                {checkSummary && checkSummary.total > 0 && (
                  <CheckSummaryBadge summary={checkSummary} />
                )}
              </>
            )}
          </button>
        )}

        {/* W7 §9: Source view (`</>`) — sits left of `Proofread ▾` in
            monolingual mode. The page owns the toggle state so it can
            persist per-document. Hidden in bilingual mode (the source
            view re-uses the bilingual surface, so it'd be a no-op). */}
        {isMonolingual && onToggleSourceView && (
          <SourceViewToggle
            pressed={sourceView === true}
            onClick={onToggleSourceView}
          />
        )}

        {/* W1: Proofread ▾ slot — rendered between Check/Save and Export
            when in monolingual mode. The parent owns the trigger so the
            dropdown menu state lives with the proofread reducer. */}
        {proofreadAction}

        <SaveStatusText status={saveStatus} onRetry={onSave} />

        <button
          onClick={onExport}
          title="Download as Markdown"
          aria-label="Export Markdown"
          className="flex h-7 items-center gap-2 rounded-md bg-primary px-4 text-[11px] font-bold text-primary-foreground shadow-sm transition-all hover:bg-primary-hover"
        >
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
              d="M4 16v1a2 2 0 002 2h12a2 2 0 002-2v-1m-4-8l-4-4m0 0L8 8m4-4v12"
            />
          </svg>
          Export Markdown
        </button>
      </div>
    </header>
  );
}
