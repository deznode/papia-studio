/**
 * ProposalRail — sticky right aside hosting the proofread review queue (T-13).
 *
 * Visual contract: `.claude-design/skrebe-proofread/design_handoff_proofread_mode/proofread.css`
 * `.rail*` rules + screenshot `03-review-rail.png`. Per plan.md "Open
 * architectural choices", the rail is a thin `<aside>` mounted directly in
 * `editor/[id]/page.tsx` — NOT routed through `WorkbenchShell`. We reuse
 * the surface tokens (`--background-secondary`, `--radius-xl`) but the
 * shell trichotomy is overkill for the editor:rail pairing.
 *
 * Empty state matches FR-003 acceptance: "renders only paragraphs with ≥1
 * proposed change" — cards are filtered out at the call site. When the
 * filtered list is empty AND `state.lastRunAt` is set, the rail shows
 * "All set"; when the rail is opened with no run yet, the body is
 * intentionally empty (the toolbar's [Proofread ▾] is the entry point).
 */

"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";

import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { PanelSplitButton } from "../PanelSplitButton";
import { ProofreadRunCta } from "./ProofreadRunCta";
import { ProposalCard, type ProposalCardProps } from "./ProposalCard";
import type {
  ProofreadProposal,
  ProofreadProposalStatus,
} from "@/lib/proofread/types";

const ANNOUNCE_FADE_MS = 700;

export interface ProposalRailProps {
  /** Ordered list of cards (doc order, only those with active proposals). */
  proposals: ProofreadProposal[];
  /** Status per paragraph (used to render outdated / applied / ignored chrome). */
  getStatus(paragraphId: string): ProofreadProposalStatus | null;
  /** Anchor map: `{ paragraphId: "#3" }`. Caller derives from doc order. */
  anchors: Record<string, string>;
  focusedId?: string | null;
  selectedId?: string | null;

  onClose: () => void;
  onAcceptAll: () => void;
  /**
   * Called after the user confirms "Reject all". The rail's own
   * `ConfirmDialog` runs first; the prop only fires on confirm.
   */
  onRejectAll: () => void;

  onAccept?: ProposalCardProps["onAccept"];
  onIgnore?: ProposalCardProps["onIgnore"];
  onEditAndAccept?: ProposalCardProps["onEditAndAccept"];
  onRerun?: ProposalCardProps["onRerun"];
  onSelect?: ProposalCardProps["onSelect"];

  /** When true (mobile viewport) the rail renders nothing (T-26 ProposalSheet handles mobile). */
  isMobile?: boolean;

  /**
   * Spec 050 refactor / W5 — when true, render flush as a docked activity-bar
   * panel (border-l, square corners, no shadow, no sticky/max-height floating
   * margin). Mirrors the IssuesPanel/VersionHistoryPanel/etc. surface so the
   * right strip behaves like a real VS Code activity bar with one panel
   * docked at a time. Default `false` keeps the legacy floating-card look
   * for any caller still mounting outside the docked slot.
   */
  docked?: boolean;

  /**
   * PR #123 follow-up #15 — only meaningful when `docked` is true. Drives the
   * width-collapse behaviour so the rail behaves like its siblings (Issues,
   * Glossary, Dictionary): always mounted in monolingual mode, fills the
   * PanelDock (`w-full ↔ hidden`) on toggle. Ignored for the floating
   * variant which is mounted/unmounted by the caller.
   */
  isExpanded?: boolean;

  /**
   * PR #123 follow-up #14 — true once at least one proofread run has
   * completed. Used to pick between the "Run proofread" CTA empty state
   * (never run) and the "All set" copy (ran, nothing left).
   */
  hasRun?: boolean;

  /** True while a proofread request is in-flight; disables the CTA. */
  isBusy?: boolean;

  /**
   * Called when the user clicks the Run-CTA in the empty state. Wired by
   * the page to the same whole-document run that the toolbar dropdown
   * triggers, so the mobile/desktop entry points stay consistent.
   */
  onRunWholeDocument?: () => void;

  /** Option C: show the split affordance in the header (left of close). */
  canSplit?: boolean;
  /** Option C: a secondary (panel or chooser) is currently open → active state. */
  isSplitOpen?: boolean;
  /** Option C: toggle the secondary slot (open chooser / close secondary). */
  onToggleSplit?: () => void;
}

export function ProposalRail({
  proposals,
  getStatus,
  anchors,
  focusedId,
  selectedId,
  onClose,
  onAcceptAll,
  onRejectAll,
  onAccept,
  onIgnore,
  onEditAndAccept,
  onRerun,
  onSelect,
  isMobile = false,
  docked = false,
  isExpanded = true,
  hasRun = false,
  isBusy = false,
  onRunWholeDocument,
  canSplit,
  isSplitOpen,
  onToggleSplit,
}: ProposalRailProps): React.ReactElement | null {
  const [showRejectConfirm, setShowRejectConfirm] = useState(false);
  // NFR-002 / W6 T-38: transient SR-only announcement for the most recent
  // accept/ignore action. Falls back to the remaining-count line so the
  // live region always carries fresh state for assistive tech.
  const [lastAction, setLastAction] = useState<string | null>(null);
  const fadeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    return () => {
      if (fadeTimerRef.current) clearTimeout(fadeTimerRef.current);
    };
  }, []);

  function announce(message: string): void {
    setLastAction(message);
    if (fadeTimerRef.current) clearTimeout(fadeTimerRef.current);
    fadeTimerRef.current = setTimeout(
      () => setLastAction(null),
      ANNOUNCE_FADE_MS
    );
  }

  function handleAccept(id: string): void {
    onAccept?.(id);
    announce("Proposal accepted");
  }

  function handleIgnore(id: string): void {
    onIgnore?.(id);
    announce("Proposal ignored");
  }

  if (isMobile) return null;

  const visibleCount = proposals.length;
  const liveMessage =
    lastAction ??
    (visibleCount === 0
      ? "All proposals resolved."
      : `${visibleCount} proposal${visibleCount === 1 ? "" : "s"} remaining.`);

  return (
    <aside
      className={
        docked
          ? // PR #123 follow-up #15 — conform to the shared docked-panel
            // chrome (IssuesPanel, GlossaryPanel, WordListPanel,
            // VersionHistoryPanel): always-mounted, fills the PanelDock
            // (`w-full ↔ hidden`) on toggle, `bg-background` (not
            // `-secondary`), no shadow; the PanelDock owns the width and
            // its collapse animation.
            isExpanded
            ? "flex w-full flex-1 shrink-0 flex-col overflow-hidden border-l border-border bg-background"
            : "hidden"
          : // Legacy floating card — kept for callers that still mount the
            // rail outside the docked slot.
            "sticky top-12 flex w-[380px] flex-col self-start overflow-hidden rounded-xl border border-border bg-background-secondary shadow-sm"
      }
      style={docked ? undefined : { maxHeight: "calc(100vh - 96px)" }}
      role="complementary"
      aria-label="Proofread proposals"
      data-proofread-rail
      data-proofread-rail-docked={docked || undefined}
    >
      {/*
       * Single sr-only live region for the rail. Mirrors the
       * `DictionaryList.tsx:258` `aria-live="polite"` pattern: we never
       * emit two competing polite regions in the same surface.
       */}
      <span className="sr-only" role="status" aria-live="polite">
        {liveMessage}
      </span>
      {/*
       * PR #123 follow-up: at 320px (w-80) the prior single-row header
       * ("Proofread" + count + Accept all + Reject all + ✕) overflowed and
       * wrapped the bulk-action labels to two lines. Bulk actions moved to
       * a dedicated toolbar row below; they only mount when there's
       * something to act on, so the empty / Run-CTA state stays uncluttered.
       */}
      {/*
       * Header height + spacing mirror VersionHistoryPanel / IssuesPanel /
       * GlossaryPanel / WordListPanel: `h-9` (36px) row, eyebrow + small
       * count pill on the left, icon-only close on the right. Bulk actions
       * live in the secondary toolbar row below — keeping them out of the
       * header avoids the 320px overflow that wrapped "Accept all" /
       * "Reject all" to two lines.
       */}
      <header className="flex h-9 shrink-0 items-center justify-between border-b border-border px-4">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-bold tracking-wider text-foreground-faint uppercase">
            Proofread
          </span>
          {visibleCount > 0 && (
            <span
              className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-foreground-faint/15 px-1 text-[10px] font-bold text-foreground-muted"
              aria-label={`${visibleCount} proposal${visibleCount === 1 ? "" : "s"}`}
            >
              {visibleCount}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          {canSplit && onToggleSplit && (
            <PanelSplitButton
              isActive={!!isSplitOpen}
              onClick={onToggleSplit}
            />
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-foreground-muted transition-colors hover:bg-background-secondary hover:text-foreground"
            aria-label="Close proofread rail (Esc)"
            title="Close (Esc)"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      {visibleCount > 0 && (
        <div className="flex items-center gap-2 border-b border-border px-3 py-2">
          <button
            type="button"
            className="flex-1 rounded-md bg-background-tertiary px-2.5 py-1.5 text-[12px] font-semibold text-foreground-muted hover:bg-background-tertiary/80 hover:text-foreground"
            onClick={onAcceptAll}
          >
            Accept all
          </button>
          <button
            type="button"
            className="flex-1 rounded-md bg-transparent px-2.5 py-1.5 text-[12px] font-semibold text-foreground-muted hover:bg-background-tertiary hover:text-foreground"
            onClick={() => setShowRejectConfirm(true)}
          >
            Reject all
          </button>
        </div>
      )}

      <div className="flex flex-1 flex-col gap-3 overflow-y-auto px-3 py-3">
        {visibleCount === 0 && !hasRun && onRunWholeDocument ? (
          <ProofreadRunCta isBusy={isBusy} onRun={onRunWholeDocument} />
        ) : visibleCount === 0 ? (
          <div
            className="px-4 py-8 text-center text-[13px] text-foreground-muted italic"
            role="status"
          >
            All set — your Kriolu looks clean.
          </div>
        ) : (
          proposals.map((proposal) => (
            <ProposalCard
              key={proposal.paragraphId}
              proposal={proposal}
              anchor={anchors[proposal.paragraphId] ?? "#?"}
              status={getStatus(proposal.paragraphId)}
              isFocused={focusedId === proposal.paragraphId}
              isSelected={selectedId === proposal.paragraphId}
              onAccept={onAccept ? handleAccept : undefined}
              onIgnore={onIgnore ? handleIgnore : undefined}
              onEditAndAccept={onEditAndAccept}
              onRerun={onRerun}
              onSelect={onSelect}
            />
          ))
        )}
      </div>

      {/*
       * Spec 050 W5 T-29: kbd hint footer is desktop-only. The `isMobile`
       * early-return above already prevents the rail from rendering on
       * mobile, but `max-md:hidden md:flex` is belt-and-suspenders: if the
       * rail ever ships in a viewport-aware container that ignores
       * `isMobile`, the CSS still hides the kbd footer below the `md`
       * breakpoint (FR-009 — mobile is tap-driven, no "Continue on
       * desktop" affordance).
       */}
      <footer className="border-t border-border px-4 py-2.5 max-md:hidden md:block">
        <span className="flex flex-wrap items-center gap-2 text-[10px] font-semibold tracking-[0.1em] text-foreground-faint uppercase">
          <kbd className="rounded bg-background-tertiary px-1.5 py-0.5 font-mono text-[10px] text-foreground-muted normal-case not-italic">
            j
          </kbd>
          <kbd className="rounded bg-background-tertiary px-1.5 py-0.5 font-mono text-[10px] text-foreground-muted normal-case not-italic">
            k
          </kbd>
          move ·{" "}
          <kbd className="rounded bg-background-tertiary px-1.5 py-0.5 font-mono text-[10px] text-foreground-muted normal-case not-italic">
            y
          </kbd>{" "}
          accept ·{" "}
          <kbd className="rounded bg-background-tertiary px-1.5 py-0.5 font-mono text-[10px] text-foreground-muted normal-case not-italic">
            n
          </kbd>{" "}
          ignore ·{" "}
          <kbd className="rounded bg-background-tertiary px-1.5 py-0.5 font-mono text-[10px] text-foreground-muted normal-case not-italic">
            Esc
          </kbd>{" "}
          close
        </span>
      </footer>

      {showRejectConfirm && (
        <ConfirmDialog
          title="Reject all proposals?"
          message="All open proposals will be discarded. You can re-run Proofread from the toolbar to bring them back."
          confirmLabel="Reject all"
          variant="destructive"
          onConfirm={() => {
            setShowRejectConfirm(false);
            onRejectAll();
          }}
          onCancel={() => setShowRejectConfirm(false)}
        />
      )}
    </aside>
  );
}
