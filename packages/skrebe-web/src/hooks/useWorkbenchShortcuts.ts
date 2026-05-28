"use client";

import { useEffect } from "react";

export interface UseWorkbenchShortcutsOptions {
  onSearchFocus?: () => void;
  onEscape?: () => void;
  onSave?: () => void;
  onSubmit?: () => void;
  onNext?: () => void;
  onPrev?: () => void;
  onToggleBulk?: () => void;
  enabled?: boolean;
}

const NON_MODIFIER_GUARDED_TAGS = new Set(["INPUT", "TEXTAREA", "SELECT"]);

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (NON_MODIFIER_GUARDED_TAGS.has(target.tagName)) return true;
  return target.isContentEditable;
}

function isPrimaryModifier(event: KeyboardEvent): boolean {
  const isMac =
    typeof navigator !== "undefined" &&
    /Mac|iPod|iPhone|iPad/.test(navigator.platform);
  return isMac ? event.metaKey : event.ctrlKey;
}

/**
 * Centralized workbench keyboard shortcuts.
 *
 * Single keydown listener, attached at the workbench level. Non-modifier
 * keys (`/`, `X`, ArrowUp, ArrowDown) are ignored when the user is typing
 * in an input/textarea/contenteditable. Modifier-prefixed keys (`⌘S`,
 * `⌘⏎`) fire regardless. `Esc` always fires — modal/sheet/bulk callers
 * decide what to do with it.
 *
 * Pure side-effect hook; returns nothing.
 */
export function useWorkbenchShortcuts(
  options: UseWorkbenchShortcutsOptions
): void {
  const {
    onSearchFocus,
    onEscape,
    onSave,
    onSubmit,
    onNext,
    onPrev,
    onToggleBulk,
    enabled = true,
  } = options;

  useEffect(() => {
    if (!enabled) return;

    function handleKeyDown(event: KeyboardEvent) {
      // Modifier-prefixed shortcuts fire regardless of focus target.
      if (isPrimaryModifier(event)) {
        if (event.key === "Enter") {
          if (onSubmit) {
            event.preventDefault();
            onSubmit();
          }
          return;
        }
        if (event.key === "s" || event.key === "S") {
          if (onSave) {
            event.preventDefault();
            onSave();
          }
          return;
        }
        return;
      }

      // Escape always fires (modals/sheets/bulk consume it).
      if (event.key === "Escape") {
        if (onEscape) {
          event.preventDefault();
          onEscape();
        }
        return;
      }

      // Non-modifier shortcuts respect the editable-target guard.
      if (isEditableTarget(event.target)) return;

      switch (event.key) {
        case "/":
          if (onSearchFocus) {
            event.preventDefault();
            onSearchFocus();
          }
          break;
        case "ArrowDown":
          if (onNext) {
            event.preventDefault();
            onNext();
          }
          break;
        case "ArrowUp":
          if (onPrev) {
            event.preventDefault();
            onPrev();
          }
          break;
        case "x":
        case "X":
          if (onToggleBulk) {
            event.preventDefault();
            onToggleBulk();
          }
          break;
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    enabled,
    onSearchFocus,
    onEscape,
    onSave,
    onSubmit,
    onNext,
    onPrev,
    onToggleBulk,
  ]);
}
