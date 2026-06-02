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

  // Spec 050 proofread rail (T-16). All four take precedence over
  // `onNext`/`onPrev` while `proofreadRailActive` is true: j/ArrowDown and
  // k/ArrowUp route to the proposal-rail callbacks instead of dictionary
  // navigation. `y` and `n` only fire when the rail is active. Esc closes
  // the rail via the existing `onEscape` handler (the rail registers it).
  onNextProposal?: () => void;
  onPrevProposal?: () => void;
  onAcceptProposal?: () => void;
  onRejectProposal?: () => void;
  /**
   * Activates the proofread rail shortcuts. Mount-site sets this to `true`
   * while the rail is visible; matches the `data-proofread-rail-focused`
   * body attribute referenced in spec.md FR-003. When `true`, j/k/y/n + the
   * arrow-key proposal navigation take precedence over the dictionary
   * workbench's existing bindings.
   */
  proofreadRailActive?: boolean;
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
    onNextProposal,
    onPrevProposal,
    onAcceptProposal,
    onRejectProposal,
    proofreadRailActive = false,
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

      // Spec 050 proofread rail bindings take precedence when the rail is
      // focused. `j`/`ArrowDown` → next proposal; `k`/`ArrowUp` → previous;
      // `y` accepts; `n` ignores. Falls through to dictionary navigation
      // (`onNext`/`onPrev`) only when the rail is inactive.
      if (proofreadRailActive) {
        switch (event.key) {
          case "j":
          case "ArrowDown":
            if (onNextProposal) {
              event.preventDefault();
              onNextProposal();
              return;
            }
            break;
          case "k":
          case "ArrowUp":
            if (onPrevProposal) {
              event.preventDefault();
              onPrevProposal();
              return;
            }
            break;
          case "y":
          case "Y":
            if (onAcceptProposal) {
              event.preventDefault();
              onAcceptProposal();
              return;
            }
            break;
          case "n":
          case "N":
            if (onRejectProposal) {
              event.preventDefault();
              onRejectProposal();
              return;
            }
            break;
        }
      }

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
    onNextProposal,
    onPrevProposal,
    onAcceptProposal,
    onRejectProposal,
    proofreadRailActive,
  ]);
}
