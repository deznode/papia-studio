"use client";

import { useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { Badge } from "@/components/ui/Badge";
import {
  categoryById,
  mobileGroups,
  renderCategoryGroups,
  useCategorySubtitles,
  type SettingsCategoryId,
} from "./settingsIa";

interface SettingsMobileProps {
  onSettingChange: () => void;
}

type Screen = "home" | SettingsCategoryId;

/** Drill-in settings for <960px: a category Home list + per-category Detail. */
export function SettingsMobile({
  onSettingChange,
}: SettingsMobileProps): ReactNode {
  const [screen, setScreen] = useState<Screen>("home");
  const subtitles = useCategorySubtitles();

  if (screen !== "home") {
    const category = categoryById(screen);
    return (
      <div className="px-4 pb-16">
        <button
          type="button"
          onClick={() => setScreen("home")}
          className="-ml-1 flex items-center gap-0.5 rounded-md py-3 text-base font-medium text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none"
        >
          <ChevronLeft className="h-[22px] w-[22px]" />
          Settings
        </button>
        <h1 className="text-3xl font-bold tracking-[-0.02em] text-foreground">
          {category.label}
        </h1>
        <p className="mt-1 mb-5 text-[13.5px] text-foreground-muted">
          {category.description}
        </p>
        {renderCategoryGroups(category, onSettingChange)}
      </div>
    );
  }

  return (
    <div className="px-4 pb-16">
      <h1 className="pt-2 text-3xl font-bold tracking-[-0.02em] text-foreground">
        Settings
      </h1>
      <p className="mt-1 mb-6 text-[13.5px] text-foreground-muted">
        Changes save automatically
      </p>

      {mobileGroups.map((group) => (
        <section key={group.title} className="mb-7">
          <h2 className="mb-3 text-xs font-semibold tracking-[0.2em] text-foreground-faint uppercase">
            {group.title}
          </h2>
          <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
            {group.categoryIds.map((id) => {
              const c = categoryById(id);
              const Icon = c.icon;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setScreen(c.id)}
                  className="flex min-h-[60px] w-full items-center gap-[14px] border-b border-border px-4 py-[15px] text-left last:border-b-0 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
                >
                  <span
                    className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[9px]"
                    style={c.tileTint}
                  >
                    <Icon
                      className="h-[18px] w-[18px]"
                      style={{ color: c.tileTint.color }}
                    />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-base font-semibold text-foreground">
                      {c.label}
                    </span>
                    <span className="block truncate text-[13px] text-foreground-muted">
                      {subtitles[c.id]}
                    </span>
                  </span>
                  {c.badge && (
                    <Badge
                      variant="warning"
                      className="px-2 py-0.5 text-[11px]"
                    >
                      {c.badge}
                    </Badge>
                  )}
                  <ChevronRight className="h-[18px] w-[18px] shrink-0 text-foreground-faint" />
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
