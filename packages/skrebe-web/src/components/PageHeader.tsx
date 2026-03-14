import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import { NavLinks } from "@/components/NavLinks";
import type { ReactNode } from "react";

interface PageHeaderProps {
  title: string;
  icon?: ReactNode;
  actions?: ReactNode;
  maxWidth?: string;
}

export function PageHeader({
  title,
  icon,
  actions,
  maxWidth = "max-w-4xl",
}: PageHeaderProps) {
  return (
    <header className="sticky top-0 z-20 h-14 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div
        className={cn(
          "mx-auto flex h-14 items-center justify-between px-4 sm:px-6",
          maxWidth
        )}
      >
        {/* Left: Back link + divider + icon + title */}
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="flex items-center gap-1.5 rounded-md p-1.5 text-foreground-muted transition-colors hover:bg-background-tertiary hover:text-foreground"
            title="Back to Skrebe"
          >
            <ArrowLeft className="h-4 w-4" />
            <span className="hidden text-xs font-medium sm:inline">Back</span>
          </Link>
          <div className="h-4 w-px bg-border" />
          <div className="flex items-center gap-2">
            {icon}
            <h1 className="text-sm font-bold text-foreground">{title}</h1>
          </div>
        </div>

        <NavLinks />

        {/* Right: page-specific actions slot */}
        {actions && <div className="flex items-center gap-3">{actions}</div>}
      </div>
    </header>
  );
}
