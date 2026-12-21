"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
// `usePathname` from the same module as `Link`, deliberately: next-intl's
// returns the path **without** the locale prefix, so the unprefixed hrefs in
// `NAV_ITEMS` still match under `/kea`. Next's own returns `/kea/skrebe`, and
// every `startsWith` below would go false — no nav item ever marked active.
import { Link, usePathname } from "@/i18n/navigation";
import { NAV_ITEMS } from "@/lib/nav-items";
import { useAvailableUpdates } from "@/hooks/useAvailableUpdates";
import { useSavedCatalogUrl } from "@/hooks/useSavedCatalogUrl";
import { useIsDesktopShell } from "@/hooks/useIsDesktopShell";
import { ComingSoonBadge } from "./ComingSoonBadge";

export function NavLinks(): ReactNode {
  const t = useTranslations("appNav");
  const tCommon = useTranslations("common");
  const pathname = usePathname();
  const savedCatalogUrl = useSavedCatalogUrl();
  const { count: updateCount } = useAvailableUpdates(savedCatalogUrl);
  const isDesktop = useIsDesktopShell();

  return (
    <nav
      className="hidden items-center gap-1 md:flex"
      aria-label={t("mainNavigation")}
    >
      {NAV_ITEMS.map(({ href, labelKey, icon: Icon, comingSoon }) => {
        if (comingSoon && !isDesktop) {
          return (
            <span
              key={href}
              aria-disabled="true"
              className="flex cursor-default items-center gap-1.5 rounded-md px-3 py-1.5 text-sm text-foreground-faint"
            >
              <Icon className="h-4 w-4" />
              {t(labelKey)}
              <ComingSoonBadge />
            </span>
          );
        }
        const isActive = pathname.startsWith(href);
        const badge =
          href === "/marketplace" && updateCount > 0 ? updateCount : 0;
        return (
          <Link
            key={href}
            href={href}
            aria-current={isActive ? "page" : undefined}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm transition-colors ${
              isActive
                ? "bg-primary/10 font-semibold text-primary"
                : "text-foreground-muted hover:bg-background-tertiary hover:text-foreground"
            }`}
          >
            <Icon className="h-4 w-4" />
            {t(labelKey)}
            {badge > 0 && (
              <span
                aria-label={tCommon("presetUpdates", { count: badge })}
                className="ml-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-bold text-primary-foreground"
              >
                {badge > 99 ? "99+" : badge}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
