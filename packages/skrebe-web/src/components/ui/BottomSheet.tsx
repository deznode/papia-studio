"use client";

import { useEffect, useId, useRef, useState, useCallback } from "react";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  title?: string;
  /** Optional action buttons rendered in the title bar (e.g. Add button) */
  actions?: React.ReactNode;
  /**
   * Optional programmatic snap target (percentage from top: 10 ≈ 90% height,
   * 50 ≈ 50% height). When this value changes, the sheet animates to the
   * new position. Used by spec-050 `ProposalSheet` to expand to 90% on
   * card selection. When omitted, the sheet defaults to 50% on open.
   */
  snapTo?: number;
}

/**
 * Slide-from-bottom sheet with drag handle.
 * Starts at 50% height. Drag up to expand (90%), drag down to close.
 * Parents can also drive the snap via the optional `snapTo` prop.
 */
export function BottomSheet({
  open,
  onClose,
  children,
  title,
  actions,
  snapTo,
}: BottomSheetProps) {
  const titleId = useId();
  const sheetRef = useRef<HTMLDivElement>(null);
  const [translateY, setTranslateY] = useState(snapTo ?? 50); // percentage from top
  const [lastOpen, setLastOpen] = useState(open);
  const [lastSnapTo, setLastSnapTo] = useState(snapTo);
  const dragStartY = useRef<number | null>(null);
  const dragStartTranslate = useRef(50);

  // Reset position when opening — compute-during-render per the React 19
  // idiom (replaces a `setState in effect` prop-sync).
  if (open !== lastOpen) {
    setLastOpen(open);
    if (open) setTranslateY(snapTo ?? 50);
  }

  // Mirror an external `snapTo` change while open (e.g. card selection
  // expands the sheet from 50% to 90%). Idle when `snapTo` is undefined or
  // unchanged so manual drag isn't fought.
  if (snapTo !== lastSnapTo) {
    setLastSnapTo(snapTo);
    if (open && snapTo !== undefined) setTranslateY(snapTo);
  }

  useBodyScrollLock(open);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent) => {
      dragStartY.current = e.clientY;
      dragStartTranslate.current = translateY;
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
    },
    [translateY]
  );

  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    if (dragStartY.current === null) return;
    const deltaY = e.clientY - dragStartY.current;
    const deltaPercent = (deltaY / window.innerHeight) * 100;
    const newTranslate = Math.max(
      10,
      Math.min(90, dragStartTranslate.current + deltaPercent)
    );
    setTranslateY(newTranslate);
  }, []);

  const handlePointerUp = useCallback(() => {
    dragStartY.current = null;
    // Snap: if dragged past 70%, close; if above 30%, snap to full (10%); else snap to half (50%)
    if (translateY > 70) {
      onClose();
    } else if (translateY < 30) {
      setTranslateY(10);
    } else {
      setTranslateY(50);
    }
  }, [translateY, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-foreground/20 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Sheet */}
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        className="absolute right-0 bottom-0 left-0 flex flex-col rounded-t-xl bg-background shadow-xl transition-transform duration-200"
        style={{ top: `${translateY}%` }}
      >
        {/* Drag handle */}
        <div
          className="flex cursor-grab items-center justify-center py-3 active:cursor-grabbing"
          style={{ touchAction: "none" }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
        >
          <div className="h-1 w-10 rounded-full bg-foreground-faint/40" />
        </div>

        {/* Title */}
        {title && (
          <div className="flex items-center justify-between border-b border-border px-4 pb-3">
            <h3 id={titleId} className="text-sm font-semibold text-foreground">
              {title}
            </h3>
            {actions && (
              <div className="flex items-center gap-1">{actions}</div>
            )}
          </div>
        )}

        {/* Content
         *
         * `min-h-0` lets this flex child shrink below its content height so an
         * inner scroll region can take over. The `[&>form]:*` rules force a
         * direct `<form>` child (the shape `useResponsiveModalShell` consumers
         * like WordEntryModal / GlossaryEntryModal pass) into a fill-height
         * flex column — so its body can scroll and its `ModalFooter` stays
         * pinned in view instead of overflowing past the sheet's bottom edge.
         * Non-form children (MobileFiltersSheet, ProposalSheet) are untouched. */}
        <div
          className="flex min-h-0 flex-1 flex-col overflow-hidden [&>form]:flex [&>form]:min-h-0 [&>form]:flex-1 [&>form]:flex-col"
          style={{ touchAction: "pan-y" }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
