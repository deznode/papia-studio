"use client";

import { useEffect } from "react";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";

interface DrawerProps {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  side?: "left" | "right";
  width?: string;
}

/**
 * Slide-from-side drawer overlay.
 * Built from the ConfirmDialog overlay pattern.
 */
export function Drawer({
  open,
  onClose,
  children,
  side = "left",
  width = "280px",
}: DrawerProps) {
  useBodyScrollLock(open);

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

  if (!open) return null;

  const isLeft = side === "left";

  return (
    <div className="fixed inset-0 z-50">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-foreground/20 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Drawer panel */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Navigation"
        className={`absolute top-0 bottom-0 flex flex-col border-border bg-background shadow-xl transition-transform duration-200 ${isLeft ? "left-0 translate-x-0 border-r" : "right-0 translate-x-0 border-l"}`}
        style={{ width }}
      >
        {children}
      </div>
    </div>
  );
}
