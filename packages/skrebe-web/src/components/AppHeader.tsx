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
  heroContent?: ReactNode;
}

export function AppHeader({
  title,
  icon,
  actions,
  onImport,
  titleVisible = true,
  heroContent,
}: AppHeaderProps): ReactNode {
  return (
    <header className="sticky top-0 z-20 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="mx-auto grid min-h-14 max-w-5xl grid-cols-[1fr_auto_1fr] items-center px-4 sm:px-6">
        {/* Left: hero content on mobile, compact title on md+ */}
        {heroContent ? (
          <>
            <div className="justify-self-start py-3 md:hidden">
              {heroContent}
            </div>
            <div
              className={`hidden items-center gap-2 justify-self-start transition-opacity duration-200 md:flex ${
                titleVisible ? "opacity-100" : "opacity-0"
              }`}
            >
              {icon}
              <span className="text-sm font-bold text-foreground">{title}</span>
            </div>
          </>
        ) : (
          <div
            className={`flex items-center gap-2 justify-self-start transition-opacity duration-200 ${
              titleVisible ? "opacity-100" : "opacity-0"
            }`}
          >
            {icon}
            <span className="text-sm font-bold text-foreground">{title}</span>
          </div>
        )}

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
