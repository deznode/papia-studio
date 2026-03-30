export type Variant = "Sotavento" | "Barlavento";

export type RightPanel =
  | "none"
  | "issues"
  | "history"
  | "glossary"
  | "wordlist"
  | "reviewlog";

// Lightweight metadata for list views (sidebar, home)
export interface BundleListItem {
  id: string;
  title: string;
  updatedAt: string;
  sourcePreview?: string; // First ~100 chars for card preview
}
