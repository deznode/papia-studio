import { Home, BookOpen, Mic } from "lucide-react";
import type { LucideIcon } from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/skrebe", label: "Skrebe", icon: Home },
  { href: "/dictionary", label: "Dictionary", icon: BookOpen },
  { href: "/papia", label: "Papia ASR", icon: Mic },
];
