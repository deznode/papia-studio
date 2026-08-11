"use client";

import type { ReactNode } from "react";
import { BrandChip } from "@/components/BrandChip";
import { NavLinks } from "@/components/NavLinks";
import { UserMenu } from "@/components/UserMenu";
import { LocaleSwitcher } from "@/components/LocaleSwitcher";

interface AppHeaderProps {
  actions?: ReactNode;
  onImport?: () => void;
}

export function AppHeader({ actions, onImport }: AppHeaderProps): ReactNode {
  return (
    <header className="sticky top-0 z-20 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="mx-auto grid min-h-16 max-w-5xl grid-cols-[1fr_auto_1fr] items-center gap-x-4 px-4 sm:px-6">
        <div className="justify-self-start">
          <BrandChip />
        </div>

        <NavLinks />

        <div className="col-start-3 flex items-center gap-1.5 justify-self-end sm:gap-3">
          {actions}
          {/* `Sidebar` only exists on `/editor`, so without this the other
              eight app routes would offer a Kriolu reader no way back — FR-006
              asks for the app header, not just the editor's. */}
          <LocaleSwitcher className="p-1.5" />
          <UserMenu isCollapsed={true} onImport={onImport} />
        </div>
      </div>
    </header>
  );
}
