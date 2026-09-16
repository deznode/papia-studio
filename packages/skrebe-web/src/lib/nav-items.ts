import { Home, BookOpen, Mic, Library, FileText } from "lucide-react";
import type { LucideIcon } from "lucide-react";

export interface NavItem {
  href: string;
  /**
   * Key under the `appNav` namespace, **not** a display string.
   *
   * This is a module-scope `const`, so a translated label here would be
   * evaluated once per process and freeze the first-seen locale for every
   * later request (spec 070 FR-003). `NavLinks` resolves it at render.
   *
   * Brand nouns (`skrebe`, `papia`) are keys too, resolving to themselves in
   * every locale. That follows the marketing catalog's existing precedent —
   * `tools.featured.skrebe.name` is "Skrebe" in both `en.json` and `kea.json` —
   * and keeps one uniform lookup rather than a literal/key discriminant.
   */
  labelKey: string;
  icon: LucideIcon;
}

export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/skrebe", labelKey: "skrebe", icon: Home },
  { href: "/papia", labelKey: "papia", icon: Mic },
  { href: "/dictionary", labelKey: "dictionary", icon: BookOpen },
  { href: "/glossary", labelKey: "glossary", icon: Library },
  { href: "/docs", labelKey: "docs", icon: FileText },
];
