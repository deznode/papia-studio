"use client";

import { useRef, useState, type ReactNode } from "react";
import { Columns2 } from "lucide-react";
import { nextWidthFromDrag } from "@/lib/editor/panel-width";

interface PanelDockProps {
  /** Whether a panel is currently docked (false → collapsed to 0 width). */
  isOpen: boolean;
  /** Persisted panel width in px (already clamped by the caller's hook). */
  width: number;
  /** Called once, on drag end, with the final (clamped) width to persist. */
  onWidthChange: (next: number) => void;
  children: ReactNode;
  /** Option C: show the split affordance (≥1440px and a pairable primary). */
  canSplit?: boolean;
  /** Option C: a secondary (panel or chooser) is currently open → active state. */
  isSplitOpen?: boolean;
  /** Option C: toggle the secondary slot (open chooser / close secondary). */
  onToggleSplit?: () => void;
}

/**
 * Right-edge resizable column that hosts the active editor panel (design
 * handoff Feature A). Owns the open/close width animation and the drag handle;
 * the panels it wraps render at `w-full` and no longer control their own width.
 *
 * The handle uses pointer capture, so move/up events route back to it without
 * any window-level listeners. The live drag width is kept in local state and
 * only committed to `onWidthChange` on release — so dragging re-renders this
 * dock alone, not the editor, and persists to storage once rather than per move.
 */
export function PanelDock({
  isOpen,
  width,
  onWidthChange,
  children,
  canSplit = false,
  isSplitOpen = false,
  onToggleSplit,
}: PanelDockProps) {
  const dragRef = useRef<{ startX: number; startWidth: number } | null>(null);
  const [dragWidth, setDragWidth] = useState<number | null>(null);

  // If the dock collapses mid-drag (e.g. a keyboard shortcut closes the panel),
  // the handle unmounts before pointerup/pointercancel can fire. Clear the live
  // drag width during render so it neither sticks `isResizing` on nor leaks into
  // the reopened width. (React's "adjust state on prop change" pattern — see
  // https://react.dev/reference/react/useState#storing-information-from-previous-renders.)
  // `dragRef` is left to be overwritten by the next pointerdown — it's only ever
  // read inside an active pointer sequence.
  const [wasOpen, setWasOpen] = useState(isOpen);
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen);
    if (!isOpen && dragWidth !== null) setDragWidth(null);
  }

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    dragRef.current = { startX: e.clientX, startWidth: width };
    setDragWidth(width);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    setDragWidth(nextWidthFromDrag(drag.startWidth, drag.startX, e.clientX));
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    dragRef.current = null;
    setDragWidth(null);
    onWidthChange(nextWidthFromDrag(drag.startWidth, drag.startX, e.clientX));
  };

  // A cancelled gesture (touch interrupted, browser gesture takeover) should
  // ABORT, not commit — the cancel event's coordinate is unreliable, so revert
  // to the pre-drag width rather than deriving a new one from it.
  const cancelDrag = () => {
    const drag = dragRef.current;
    if (!drag) return;
    dragRef.current = null;
    setDragWidth(null);
    onWidthChange(drag.startWidth);
  };

  const isResizing = dragWidth !== null;
  const renderWidth = dragWidth ?? width;

  return (
    <div
      data-testid="panel-dock"
      className={`relative flex shrink-0 overflow-hidden ${
        isResizing ? "" : "transition-[width] duration-200 ease-out"
      }`}
      style={{ width: isOpen ? renderWidth : 0 }}
    >
      {isOpen && (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize panel"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={cancelDrag}
          className="group absolute top-0 bottom-0 left-[-4px] z-[6] flex w-[9px] cursor-col-resize justify-center hover:bg-[oklch(from_var(--primary)_l_c_h_/_0.06)]"
        >
          <span className="h-full w-[2px] bg-[oklch(from_var(--primary)_l_c_h_/_0.32)]" />
        </div>
      )}
      {isOpen && canSplit && onToggleSplit && (
        <button
          type="button"
          onClick={onToggleSplit}
          aria-pressed={isSplitOpen}
          aria-label="Open a panel beside this one"
          title="Open a panel beside this one"
          className={`absolute top-0 right-9 z-[7] my-1.5 flex h-6 w-6 items-center justify-center rounded-md transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none ${
            isSplitOpen
              ? "bg-[oklch(from_var(--primary)_l_c_h_/_0.1)] text-primary"
              : "text-foreground-muted hover:bg-background-secondary hover:text-foreground"
          }`}
        >
          <Columns2 className="h-[15px] w-[15px]" aria-hidden="true" />
        </button>
      )}
      {children}
    </div>
  );
}
