'use client';

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, FileText, Settings, Book } from "lucide-react";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { label: "Home", href: "/", icon: Home },
  { label: "My Drafts", href: "/", icon: FileText },
  { label: "Dictionary", href: "/dictionary", icon: Book }, // Placeholder
  { label: "Settings", href: "/settings", icon: Settings }, // Placeholder
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-64 border-r border-border bg-background-secondary h-screen flex flex-col flex-shrink-0">
      <div className="p-6">
        <div className="flex items-center gap-2 mb-8">
           <div className="w-6 h-6 rounded-md bg-primary flex items-center justify-center text-primary-foreground font-bold text-xs">
             S
           </div>
           <span className="font-semibold text-foreground">Skrebe</span>
        </div>
        
        <nav className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href && item.href !== '/dictionary' && item.href !== '/settings'; // Simple active check for now
            return (
              <Link
                key={item.label}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-md transition-colors",
                  isActive
                    ? "bg-background-tertiary text-foreground"
                    : "text-foreground-muted hover:text-foreground hover:bg-background-tertiary"
                )}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
      
      <div className="mt-auto p-6 border-t border-border-muted">
        <div className="text-xs text-foreground-faint">
          Papia ASR &copy; 2024
        </div>
      </div>
    </aside>
  );
}
