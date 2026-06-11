"use client";

import {
  useCallback,
  useEffect,
  useRef,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";

export type ModalVariant = "card" | "fullscreen";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  variant?: ModalVariant;
  className?: string;
  labelledBy?: string;
  describedBy?: string;
}

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "textarea:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
].join(", ");

function focusableWithin(root: HTMLElement | null): HTMLElement[] {
  if (!root) return [];
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
}

/**
 * Headless modal shell.
 *
 * Owns: backdrop (`oklch(0 0 0 / 0.32)` + 2px blur), centered card or
 * fullscreen layout, Escape-to-close, focus trap, focus restoration to
 * the triggering element on unmount, `role="dialog"`, `aria-modal="true"`.
 *
 * Consumers supply their own card chrome via `children` and pass extra
 * positioning/sizing through `className`. The fullscreen variant drops
 * centering so the consumer can fill the viewport.
 */
export function Modal({
  open,
  onClose,
  children,
  variant = "card",
  className,
  labelledBy,
  describedBy,
}: ModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    previouslyFocusedRef.current =
      typeof document !== "undefined"
        ? (document.activeElement as HTMLElement | null)
        : null;

    // Focus the first focusable element inside the dialog (fallback: the
    // dialog itself, which is `tabindex={-1}` so receiving focus is valid
    // for the escape handler but it isn't part of the Tab cycle).
    const firstFocusable = focusableWithin(dialogRef.current)[0];
    if (firstFocusable) {
      firstFocusable.focus();
    } else {
      dialogRef.current?.focus();
    }

    return () => {
      previouslyFocusedRef.current?.focus?.();
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  const handleTrapKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLDivElement>) => {
      if (event.key !== "Tab") return;
      const focusables = focusableWithin(dialogRef.current);
      if (focusables.length === 0) {
        event.preventDefault();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (!first || !last) return;
      const active = document.activeElement as HTMLElement | null;
      if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    },
    []
  );

  if (!open) return null;

  const layoutClasses =
    variant === "fullscreen"
      ? "fixed inset-0 z-50"
      : "fixed inset-0 z-50 flex items-center justify-center";

  return (
    <div className={layoutClasses}>
      <div
        className="absolute inset-0 bg-[oklch(0_0_0/0.32)] backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        tabIndex={-1}
        onKeyDown={handleTrapKeyDown}
        className={
          variant === "fullscreen"
            ? `relative h-full w-full ${className ?? ""}`
            : `relative ${className ?? ""}`
        }
      >
        {children}
      </div>
    </div>
  );
}
