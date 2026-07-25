import type { BundleMode } from "@papia/text-core";

export type Variant = "Sotavento" | "Barlavento";

export type RightPanel =
  | "none"
  | "issues"
  | "proofread"
  | "history"
  | "glossary"
  | "wordlist"
  | "reviewlog"
  | "tm";

// Lightweight metadata for list views (sidebar, home)
export interface BundleListItem {
  id: string;
  title: string;
  updatedAt: string;
  sourcePreview?: string; // First ~100 chars for card preview
  /**
   * Spec 050 refactor / W1 — drives the draft-card mode chip (audit E5).
   * Populated by storage adapters via `getBundleMode()` for IDB; FS mode
   * defaults to `monolingual` (the typical FS shape — a bare `.md` file
   * is target-only).
   */
  mode?: BundleMode;
}
