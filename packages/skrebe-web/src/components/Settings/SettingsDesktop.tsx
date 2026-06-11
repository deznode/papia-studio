"use client";

import { useState, type ReactNode } from "react";

import { Badge } from "@/components/ui/Badge";
import { cn } from "@/lib/utils";
import {
  SETTINGS_CATEGORIES,
  categoryById,
  renderCategoryGroups,
  type SettingsCategoryId,
} from "./settingsIa";

interface SettingsDesktopProps {
  onSettingChange: () => void;
}

/** Two-pane settings for ≥960px: fixed left rail nav + scrolling right pane. */
export function SettingsDesktop({
  onSettingChange,
}: SettingsDesktopProps): ReactNode {
  const [active, setActive] = useState<SettingsCategoryId>("appearance");
  const category = categoryById(active);

  return (
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-[1080px]">
      <aside className="w-[252px] shrink-0 border-r border-border bg-background-secondary px-4 py-7">
        <h1 className="text-xl font-bold tracking-[-0.01em] text-foreground">
          Settings
        </h1>
        <p className="mt-1 text-xs text-foreground-faint">
          Changes save automatically
        </p>
        <nav className="mt-6 space-y-0.5">
          {SETTINGS_CATEGORIES.map((c) => {
            const isActive = c.id === active;
            const Icon = c.icon;
            return (
              <button
                key={c.id}
                type="button"
                aria-current={isActive ? "page" : undefined}
                onClick={() => setActive(c.id)}
                style={
                  isActive
                    ? { background: "oklch(from var(--primary) l c h / 0.09)" }
                    : undefined
                }
                className={cn(
                  "flex w-full items-center gap-[11px] rounded-lg px-3 py-[9px] text-sm transition-colors duration-150",
                  "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none",
                  isActive
                    ? "font-semibold text-primary"
                    : "font-medium text-foreground-muted hover:text-foreground"
                )}
              >
                <Icon
                  className="h-[17px] w-[17px]"
                  style={{
                    color: isActive
                      ? "var(--primary)"
                      : "var(--foreground-faint)",
                  }}
                />
                <span className="flex-1 text-left">{c.label}</span>
                {c.badge && (
                  <Badge variant="warning" className="px-2 py-0.5 text-[11px]">
                    {c.badge}
                  </Badge>
                )}
              </button>
            );
          })}
        </nav>
      </aside>

      <main className="max-w-[684px] flex-1 px-10 pt-9 pb-16">
        <h2 className="text-[23px] font-bold tracking-[-0.012em] text-foreground">
          {category.label}
        </h2>
        <p className="mt-1 mb-7 max-w-[52ch] text-sm text-foreground-muted">
          {category.description}
        </p>
        {renderCategoryGroups(category, onSettingChange)}
      </main>
    </div>
  );
}
