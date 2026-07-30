import { Home, BookOpen, Mic, Library, FileText } from "lucide-react";
import type { LucideIcon } from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/skrebe", label: "Skrebe", icon: Home },
  { href: "/papia", label: "Papia", icon: Mic },
  { href: "/dictionary", label: "Dictionary", icon: BookOpen },
  { href: "/glossary", label: "Glossary", icon: Library },
  { href: "/docs", label: "Docs", icon: FileText },
];
