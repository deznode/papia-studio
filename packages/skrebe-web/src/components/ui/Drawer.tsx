"use client";

import { useEffect, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import { useEscapeToClose } from "@/hooks/useEscapeToClose";

/**
 * How long the panel stays mounted after `open` goes false, so the closing
 * frames can play. Mirrors the `220ms` on `.drawer-panel` / `.drawer-backdrop`
 * in `globals.css` — change the two together.
 */
export const DRAWER_MS = 220;

interface DrawerProps {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  side?: "left" | "right";
  width?: string;
  /**
   * Accessible name for the dialog. Defaults to English so the editor's
   * sidebar drawer keeps the name it has always had; locale-aware callers
   * (the marketing nav) pass a translated string, since a hardcoded
   * "Navigation" is simply wrong under `/kea`.
   */
  ariaLabel?: string;
  /**
   * The control that opened the drawer. Escape returns focus to it.
   *
   * Optional only for callers that have no single trigger; pass it whenever
   * one exists. Without it, dismissing with the keyboard unmounts the focused
   * node and the tab order restarts at the top of the document.
   */
  triggerRef?: RefObject<HTMLElement | null>;
}

/**
 * Slide-from-side drawer overlay.
 * Built from the ConfirmDialog overlay pattern.
 *
 * The panel outlives `open`: closing swaps the keyframes for their reverse and
 * unmounts `DRAWER_MS` later, so the drawer slides away instead of vanishing.
 * Everything else — the scroll lock, Escape, the caller's `onClose` — still
 * keys off `open` and takes effect immediately, so the animation is only ever
 * cosmetic.
 */
export function Drawer({
  open,
  onClose,
  children,
  side = "left",
  width = "280px",
  ariaLabel = "Navigation",
  triggerRef,
}: DrawerProps) {
  const [mounted, setMounted] = useState(open);
  const [prevOpen, setPrevOpen] = useState(open);

  // Adjusting state during render rather than in an effect — React's
  // documented way to respond to a changed prop. An effect would paint one
  // frame with the panel absent, which is exactly the frame the opening
  // animation needs.
  if (prevOpen !== open) {
    setPrevOpen(open);
    if (open) setMounted(true);
  }

  useBodyScrollLock(open);

  // The shared dismissal hook rather than a private keydown effect: every
  // drawer then returns focus to its trigger, which this component used not to
  // do — and consumers stopped needing to stack a second Escape listener of
  // their own on top (the marketing nav did exactly that).
  useEscapeToClose(open, onClose, triggerRef);

  // Unmount once the closing frames have played. Reopening mid-close clears
  // the pending timer through this effect's cleanup, so a fast toggle lands
  // open rather than tearing itself down a beat later.
  useEffect(() => {
    if (open || !mounted) return;
    const timer = setTimeout(() => setMounted(false), DRAWER_MS);
    return () => clearTimeout(timer);
  }, [open, mounted]);

  // `typeof document` guards the portal on the server; `open` is client state
  // in every consumer, so SSR never reaches it.
  if (!mounted || typeof document === "undefined") return null;

  const isLeft = side === "left";
  const closing = !open;

  return createPortal(
    // Portalled to `body` rather than rendered in place. `position: fixed`
    // resolves against the nearest ancestor that establishes a containing
    // block, and `backdrop-filter` establishes one — so mounted inside the
    // marketing header (`backdrop-blur-[10px]`) an in-place drawer sizes
    // itself to the 56px header instead of the viewport, and its panel spills
    // out untinted. Escaping to `body` is what makes `inset-0` mean the
    // screen.
    <div className="fixed inset-0 z-50">
      {/* Backdrop */}
      <div
        className="drawer-backdrop absolute inset-0 bg-foreground/20 backdrop-blur-sm"
        data-closing={closing}
        onClick={onClose}
      />

      {/* Drawer panel */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel}
        data-closing={closing}
        className={`drawer-panel absolute top-0 bottom-0 flex flex-col border-border bg-background shadow-xl ${isLeft ? "left-0 border-r" : "right-0 border-l"}`}
        // `--drawer-offset` is what points the shared keyframes at the right
        // edge; the sign is the only thing that differs between the two sides.
        style={
          {
            width,
            "--drawer-offset": isLeft ? "-100%" : "100%",
          } as React.CSSProperties
        }
      >
        {children}
      </div>
    </div>,
    document.body
  );
}
