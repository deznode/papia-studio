"use client";

import type { ReactNode } from "react";
import { NavLinks } from "@/components/NavLinks";
import { UserMenu } from "@/components/UserMenu";

interface AppHeaderProps {
  title: string;
  icon?: ReactNode;
  actions?: ReactNode;
  onImport?: () => void;
  titleVisible?: boolean;
}

export function AppHeader({
  title,
  icon,
  actions,
  onImport,
  titleVisible = true,
}: AppHeaderProps): ReactNode {
  return (
    <header className="sticky top-0 z-20 h-14 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="mx-auto grid h-14 max-w-5xl grid-cols-[1fr_auto_1fr] items-center px-4 sm:px-6">
        {/* Left: icon + title */}
        <div
          className={`flex items-center gap-2 justify-self-start transition-opacity duration-200 ${
            titleVisible ? "opacity-100" : "opacity-0"
          }`}
        >
          {icon}
          <span className="text-sm font-bold text-foreground">{title}</span>
        </div>

        {/* Center: NavLinks (hidden on mobile) */}
        <NavLinks />

        {/* Right: page actions + UserMenu */}
        <div className="col-start-3 flex items-center gap-1.5 justify-self-end sm:gap-3">
          {actions}
          <UserMenu isCollapsed={true} onImport={onImport} />
        </div>
      </div>
    </header>
  );
}
