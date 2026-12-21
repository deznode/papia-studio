"use client";

import { useMemo, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { ThemeToggle } from "@/components/ThemeToggle";
import { LocaleSwitcher } from "@/components/LocaleSwitcher";
import { UserMenu } from "@/components/UserMenu";
import { SkrebeIcon } from "@/components/icons/SkrebeIcon";
import { useAvailableUpdates } from "@/hooks/useAvailableUpdates";
import { useSavedCatalogUrl } from "@/hooks/useSavedCatalogUrl";
import { useIsDesktopShell } from "@/hooks/useIsDesktopShell";
import { ComingSoonBadge } from "@/components/ComingSoonBadge";
import {
  getSidebarNavItems,
  type SidebarNavItem,
} from "@/lib/sidebar-nav-items";

interface SidebarProps {
  /** Expanded-mode body slot — pages pass <BundleList/> (IDB) or <FileTree/> (FS). */
  children: ReactNode;
  /** Active document indicator state. Passed for the collapsed-mode pulse dot. */
  activeBundleId: string | null;
  onNewBundle: () => void;
  onGoHome: () => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
}

/* ─── Internal Sub-components ─────────────────────────────────── */

function SidebarHeader({
  isCollapsed,
  onGoHome,
  onNewBundle,
}: {
  isCollapsed: boolean;
  onGoHome: () => void;
  onNewBundle: () => void;
}) {
  const tNav = useTranslations("appNav");

  return (
    <div
      className={`flex h-14 items-center border-b border-border bg-background ${
        isCollapsed ? "justify-center px-2" : "justify-between px-4"
      }`}
    >
      <button
        onClick={onGoHome}
        className="flex items-center gap-2.5 transition-opacity hover:opacity-80"
        title={isCollapsed ? tNav("dashboardBrand") : undefined}
      >
        <SkrebeIcon className="h-6 w-6 shrink-0 shadow-sm" />
        {!isCollapsed && (
          <h1 className="text-sm font-bold tracking-tight text-foreground">
            Papia Studio
          </h1>
        )}
      </button>
      {!isCollapsed && (
        <button
          onClick={onNewBundle}
          className="rounded-md border border-transparent p-1.5 text-foreground-muted transition-colors hover:border-border hover:bg-background-tertiary"
          title={tNav("newDocumentShortcut")}
          aria-label={tNav("newDocument")}
        >
          <svg
            className="h-4 w-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 4v16m8-8H4"
            />
          </svg>
        </button>
      )}
    </div>
  );
}

function NavBadge({
  count,
  label,
  variant,
}: {
  count: number;
  /**
   * The nav item's own name, already resolved.
   *
   * This used to arrive as the caller's pre-built `` `${item.label} updates` ``,
   * which the badge concatenated again into `` `${count} ${label}` `` — "3
   * Marketplace updates" assembled across two files. Neither word order nor
   * plural survives translation that way, so the sentence is one ICU message
   * now and this component takes only the parts.
   */
  label: string;
  variant: "collapsed" | "expanded";
}): ReactNode {
  const t = useTranslations("appNav");
  if (count <= 0) return null;
  const display = count > 99 ? "99+" : String(count);
  const ariaLabel = t("updatesBadge", { count, item: label });
  if (variant === "collapsed") {
    return (
      <span
        aria-label={ariaLabel}
        className="absolute -top-0.5 -right-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-bold text-primary-foreground ring-2 ring-background-secondary"
      >
        {display}
      </span>
    );
  }
  return (
    <span
      aria-label={ariaLabel}
      className="ml-auto inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-bold text-primary-foreground"
    >
      {display}
    </span>
  );
}

function activeRowClass(
  isActive: boolean,
  base: string,
  disabled = false
): string {
  if (disabled) return `${base} cursor-default text-foreground-faint`;
  return `${base} ${
    isActive
      ? "bg-primary/10 text-primary"
      : "text-foreground-muted hover:bg-background-tertiary hover:text-foreground"
  }`;
}

function NavItemElement({
  item,
  className,
  disabled = false,
  children,
}: {
  item: SidebarNavItem;
  className: string;
  /** Coming-soon row: rendered inert, neither a link nor a button. */
  disabled?: boolean;
  children: ReactNode;
}) {
  const t = useTranslations("appNav");

  if (disabled) {
    return (
      <span aria-disabled="true" className={className}>
        {children}
      </span>
    );
  }
  if (item.type === "link" && item.href) {
    return (
      <Link href={item.href} className={className}>
        {children}
      </Link>
    );
  }
  return (
    <button
      type="button"
      onClick={item.onClick}
      className={className}
      aria-label={t(item.labelKey)}
    >
      {children}
    </button>
  );
}

function CollapsedNav({
  items,
  activeBundleId,
  hasActiveDocument,
  badges,
}: {
  items: SidebarNavItem[];
  activeBundleId: string | null;
  hasActiveDocument: boolean;
  badges: Record<string, number>;
}) {
  const t = useTranslations("appNav");
  const tSidebar = useTranslations("sidebar");
  const isDesktop = useIsDesktopShell();

  return (
    <div className="flex flex-1 flex-col items-center gap-1 py-3">
      {items.map((item) => {
        const isActive = item.isActive?.(activeBundleId) ?? false;
        const badgeCount = badges[item.id] ?? 0;
        const disabled = Boolean(item.comingSoon) && !isDesktop;
        const className = activeRowClass(
          isActive,
          "group/nav relative p-2 rounded-md transition-colors",
          disabled
        );
        return (
          <NavItemElement
            key={item.id}
            item={item}
            className={className}
            disabled={disabled}
          >
            {item.icon}
            <NavBadge
              count={badgeCount}
              label={t(item.labelKey)}
              variant="collapsed"
            />
            <span className="pointer-events-none absolute left-full z-50 ml-2 rounded-md border border-border bg-popover px-2 py-1 text-xs font-medium whitespace-nowrap text-popover-foreground opacity-0 shadow-md transition-opacity group-hover/nav:opacity-100">
              {t(item.labelKey)}
              {disabled && <ComingSoonBadge />}
              {item.shortcut && (
                <span className="ml-1.5 text-[10px] text-foreground-muted">
                  {item.shortcut}
                </span>
              )}
            </span>
          </NavItemElement>
        );
      })}

      {hasActiveDocument && (
        <div className="flex items-center justify-center p-2">
          <div
            className="h-2 w-2 animate-pulse rounded-full bg-primary"
            title={tSidebar("activeDocument")}
          ></div>
        </div>
      )}
    </div>
  );
}

function ExpandedNav({
  items,
  activeBundleId,
  badges,
}: {
  items: SidebarNavItem[];
  activeBundleId: string | null;
  badges: Record<string, number>;
}): ReactNode {
  const t = useTranslations("appNav");
  const isDesktop = useIsDesktopShell();

  // New Document lives in the header when expanded; everything else (Dashboard
  // button + cross-app links) renders as a nav row here.
  const navRows = items.filter((item) => item.id !== "new-document");
  if (navRows.length === 0) return null;
  return (
    <nav aria-label={t("primary")} className="border-b border-border px-2 py-2">
      <ul className="flex flex-col gap-0.5">
        {navRows.map((item) => {
          const isActive = item.isActive?.(activeBundleId) ?? false;
          const badgeCount = badges[item.id] ?? 0;
          const disabled = Boolean(item.comingSoon) && !isDesktop;
          const className = activeRowClass(
            isActive,
            "flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-xs font-medium transition-colors",
            disabled
          );
          return (
            <li key={item.id}>
              <NavItemElement
                item={item}
                className={className}
                disabled={disabled}
              >
                <span className="flex h-4 w-4 items-center justify-center">
                  {item.icon}
                </span>
                <span>{t(item.labelKey)}</span>
                {disabled && <ComingSoonBadge />}
                <NavBadge
                  count={badgeCount}
                  label={t(item.labelKey)}
                  variant="expanded"
                />
              </NavItemElement>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function SidebarFooter({
  isCollapsed,
  onToggleCollapse,
}: {
  isCollapsed: boolean;
  onToggleCollapse: () => void;
}) {
  const t = useTranslations("sidebar");
  const tCommon = useTranslations("common");

  return (
    <div
      className={`mt-auto flex h-10 items-center border-t border-border bg-background ${isCollapsed ? "justify-center px-2" : "justify-between px-3"}`}
    >
      {isCollapsed ? (
        <button
          onClick={onToggleCollapse}
          className="rounded-md border border-transparent p-1.5 text-foreground-faint transition-all hover:border-border hover:bg-background-tertiary hover:text-foreground"
          title={t("expandShortcut")}
          aria-label={t("expand")}
        >
          <svg
            className="h-3.5 w-3.5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M13 5l7 7-7 7M5 5l7 7-7 7"
            />
          </svg>
        </button>
      ) : (
        <>
          <UserMenu isCollapsed={false} />
          <div className="flex items-center gap-1">
            <LocaleSwitcher className="p-1.5" />
            <ThemeToggle className="p-1.5" />
            <Link
              href="/settings"
              className="rounded-md border border-transparent p-1.5 text-foreground-faint transition-all hover:border-border hover:bg-background-tertiary hover:text-foreground"
              title={tCommon("settings")}
              aria-label={tCommon("settings")}
            >
              <svg
                className="h-3.5 w-3.5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.573-1.066z"
                />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                />
              </svg>
            </Link>
            <button
              onClick={onToggleCollapse}
              className="rounded-md border border-transparent p-1.5 text-foreground-faint transition-all hover:border-border hover:bg-background-tertiary hover:text-foreground"
              title={t("collapseShortcut")}
              aria-label={t("collapse")}
            >
              <svg
                className="h-3.5 w-3.5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M11 19l-7-7 7-7m8 14l-7-7 7-7"
                />
              </svg>
            </button>
          </div>
        </>
      )}
    </div>
  );
}

/* ─── Main Sidebar ────────────────────────────────────────────── */

export function Sidebar({
  children,
  activeBundleId,
  onNewBundle,
  onGoHome,
  isCollapsed,
  onToggleCollapse,
}: SidebarProps) {
  const hasActiveDocument = activeBundleId !== null;

  const navItems = useMemo(
    () => getSidebarNavItems({ onNewBundle, onGoHome }),
    [onNewBundle, onGoHome]
  );

  // FR-006: badge surfaces the count of installed presets with newer catalog
  // versions. `count: 0` during load keeps it hidden on first render; the
  // saved catalog URL keeps the count aligned with the marketplace listing.
  const savedCatalogUrl = useSavedCatalogUrl();
  const { count: updateCount } = useAvailableUpdates(savedCatalogUrl);
  const badges = useMemo<Record<string, number>>(
    () => ({ marketplace: updateCount }),
    [updateCount]
  );

  return (
    <aside
      className={`flex h-full flex-col border-r border-border bg-background-secondary transition-all duration-200 select-none ${
        isCollapsed ? "w-12" : "w-64"
      }`}
    >
      <SidebarHeader
        isCollapsed={isCollapsed}
        onGoHome={onGoHome}
        onNewBundle={onNewBundle}
      />

      {isCollapsed ? (
        <CollapsedNav
          items={navItems}
          activeBundleId={activeBundleId}
          hasActiveDocument={hasActiveDocument}
          badges={badges}
        />
      ) : (
        <div className="flex min-h-0 flex-1 flex-col">
          <ExpandedNav
            items={navItems}
            activeBundleId={activeBundleId}
            badges={badges}
          />
          <div className="min-h-0 flex-1 overflow-hidden">{children}</div>
        </div>
      )}

      <SidebarFooter
        isCollapsed={isCollapsed}
        onToggleCollapse={onToggleCollapse}
      />
    </aside>
  );
}
