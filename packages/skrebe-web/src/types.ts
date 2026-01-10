export type Variant = 'Sotavento' | 'Barlavento';

// Lightweight metadata for list views (sidebar, home)
export interface BundleListItem {
  id: string;
  title: string;
  updatedAt: string;
  sourcePreview?: string; // First ~100 chars for card preview
}
