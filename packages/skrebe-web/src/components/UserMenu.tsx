"use client";

import {
  useState,
  useEffect,
  useCallback,
  useRef,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { useUser, useClerk } from "@clerk/nextjs";
import {
  LogIn,
  LogOut,
  Menu,
  Moon,
  Settings,
  Sun,
  Upload,
  User,
  X,
} from "lucide-react";
// Both from `@/i18n/navigation`: next-intl's `usePathname` strips the locale
// prefix, which is what keeps `navLinkClass`'s unprefixed comparisons matching
// under `/kea`.
import { Link, usePathname } from "@/i18n/navigation";
import Image from "next/image";
import { NAV_ITEMS } from "@/lib/nav-items";
import { hasAnyApiKey, removeAllApiKeys } from "@/lib/api-key-store";
import { useQuota } from "@/lib/quota-store";
import { useIsMobile } from "@/hooks/useIsMobile";
import { useOnClickOutside } from "@/hooks/useOnClickOutside";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import { useAvailableUpdates } from "@/hooks/useAvailableUpdates";
import { useSavedCatalogUrl } from "@/hooks/useSavedCatalogUrl";
import { useIsDesktopShell } from "@/hooks/useIsDesktopShell";
import { ComingSoonBadge } from "./ComingSoonBadge";
import { useTheme } from "@/context/ThemeContext";

interface UserMenuProps {
  isCollapsed: boolean;
  onImport?: () => void;
}

function UserAvatar({
  name,
  avatarUrl,
}: {
  name: string;
  avatarUrl?: string;
}): ReactNode {
  const initials = name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  if (avatarUrl) {
    return (
      <Image
        src={avatarUrl}
        alt={name}
        width={36}
        height={36}
        className="h-9 w-9 shrink-0 rounded-lg"
        referrerPolicy="no-referrer"
      />
    );
  }

  return (
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary/10 text-xs font-bold text-primary">
      {initials}
    </div>
  );
}

export function QuotaBadge({
  isAuthenticated,
}: {
  isAuthenticated: boolean;
}): ReactNode {
  const t = useTranslations("userMenu");
  const quota = useQuota();
  const [byok] = useState(() => hasAnyApiKey());

  if (byok) {
    return (
      <span className="text-[9px] text-success tabular-nums">
        {t("quotaUnlimited")}
      </span>
    );
  }

  if (!quota) return null;

  return (
    <span className="text-[9px] text-foreground-faint tabular-nums">
      {t("quotaUsage", {
        used: quota.limit - quota.remaining,
        limit: quota.limit,
        period: isAuthenticated ? "day" : "hour",
      })}
    </span>
  );
}

export function UserMenu({ isCollapsed, onImport }: UserMenuProps): ReactNode {
  const t = useTranslations("userMenu");
  const tNav = useTranslations("appNav");
  const tCommon = useTranslations("common");
  const { isLoaded, isSignedIn, user } = useUser();
  const clerk = useClerk();
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const closePopover = useCallback(() => setPopoverOpen(false), []);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const pathname = usePathname();
  const isMobile = useIsMobile(768);
  const { theme, toggleTheme } = useTheme();
  const savedCatalogUrl = useSavedCatalogUrl();
  const { count: updateCount } = useAvailableUpdates(savedCatalogUrl);
  const isDesktop = useIsDesktopShell();

  // SSR guard for createPortal
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
  }, []);

  // Body scroll lock — only for mobile overlay
  useBodyScrollLock(popoverOpen && isMobile);

  // Escape key handler
  useEffect(() => {
    if (!popoverOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closePopover();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [popoverOpen, closePopover]);

  // Click outside — desktop dropdown dismiss
  useOnClickOutside(dropdownRef, closePopover, popoverOpen && !isMobile);

  if (!isLoaded) return null;

  function handleSignIn() {
    clerk.redirectToSignIn();
  }

  async function handleSignOut() {
    removeAllApiKeys();
    await clerk.signOut();
  }

  const navLinkClass = (href: string) => {
    const isActive =
      href === "/" ? pathname === "/" : pathname.startsWith(href);
    return `flex items-center gap-3 w-full text-left text-sm px-3 py-2.5 rounded-md transition-colors ${
      isActive
        ? "text-primary font-semibold bg-primary/5"
        : "text-foreground-muted hover:text-foreground hover:bg-background-tertiary"
    }`;
  };

  const actionButtonClass =
    "flex items-center gap-3 w-full text-left text-sm text-foreground-muted hover:text-foreground hover:bg-background-tertiary px-3 py-2.5 rounded-md transition-colors";

  // Collapsed: responsive mobile hamburger + desktop avatar dropdown
  if (isCollapsed) {
    const displayName = isSignedIn
      ? (user.fullName ??
        user.primaryEmailAddress?.emailAddress ??
        t("userFallback"))
      : null;
    const avatarUrl = isSignedIn ? user.imageUrl : undefined;

    return (
      <>
        {/* ── Mobile: hamburger button ── */}
        <button
          onClick={() => setPopoverOpen((prev) => !prev)}
          className="flex h-11 w-11 items-center justify-center rounded-md border border-border text-foreground-muted transition-all hover:bg-background-secondary hover:text-foreground md:hidden"
          title={t("menu")}
          aria-label={popoverOpen ? t("closeNavigation") : t("openNavigation")}
        >
          {popoverOpen ? (
            <X className="h-5 w-5" />
          ) : (
            <Menu className="h-5 w-5" />
          )}
        </button>

        {/* ── Mobile: full-width overlay (portal) ── */}
        {mounted &&
          createPortal(
            <>
              {/* Backdrop — starts below header (top-14) so header buttons remain clickable */}
              <div
                className={`fixed top-14 right-0 bottom-0 left-0 z-40 bg-foreground/20 backdrop-blur-sm transition-opacity duration-300 ease-in-out md:hidden ${
                  popoverOpen ? "opacity-100" : "pointer-events-none opacity-0"
                }`}
                onClick={closePopover}
                aria-hidden="true"
              />
              {/* Menu panel */}
              <div
                className={`fixed top-14 right-0 left-0 z-40 border-b border-border bg-card shadow-lg transition-all duration-300 ease-in-out md:hidden ${
                  popoverOpen
                    ? "translate-y-0 opacity-100"
                    : "pointer-events-none -translate-y-4 opacity-0"
                }`}
              >
                <nav className="mx-auto max-w-6xl px-4 py-4 sm:px-6">
                  {/* Navigation */}
                  <div className="space-y-0.5">
                    {NAV_ITEMS.map(
                      ({ href, labelKey, icon: Icon, comingSoon }) => {
                        if (comingSoon && !isDesktop) {
                          return (
                            <span
                              key={href}
                              aria-disabled="true"
                              className="flex w-full cursor-default items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm text-foreground-faint"
                            >
                              <Icon className="h-4 w-4" />
                              {tNav(labelKey)}
                              <ComingSoonBadge />
                            </span>
                          );
                        }
                        const badge =
                          href === "/marketplace" && updateCount > 0
                            ? updateCount
                            : 0;
                        return (
                          <Link
                            key={href}
                            href={href}
                            onClick={closePopover}
                            className={navLinkClass(href)}
                          >
                            <Icon className="h-4 w-4" />
                            {tNav(labelKey)}
                            {badge > 0 && (
                              <span
                                aria-label={tCommon("presetUpdates", {
                                  count: badge,
                                })}
                                className="ml-auto inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-bold text-primary-foreground"
                              >
                                {badge > 99 ? "99+" : badge}
                              </span>
                            )}
                          </Link>
                        );
                      }
                    )}
                    {onImport && (
                      <button
                        onClick={() => {
                          onImport();
                          closePopover();
                        }}
                        className={actionButtonClass}
                      >
                        <Upload className="h-4 w-4" />
                        {t("import")}
                      </button>
                    )}
                  </div>

                  <hr className="my-2 border-border" />

                  {/* Settings & Theme */}
                  <div className="space-y-0.5">
                    <Link
                      href="/settings"
                      onClick={closePopover}
                      className={navLinkClass("/settings")}
                    >
                      <Settings className="h-4 w-4" />
                      {t("settings")}
                    </Link>
                    <button onClick={toggleTheme} className={actionButtonClass}>
                      {theme === "dark" ? (
                        <Sun className="h-4 w-4" />
                      ) : (
                        <Moon className="h-4 w-4" />
                      )}
                      {t("theme")}
                    </button>
                  </div>

                  <hr className="my-2 border-border" />

                  {/* Account */}
                  {isSignedIn && displayName ? (
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-3 px-3 py-2.5">
                        <UserAvatar name={displayName} avatarUrl={avatarUrl} />
                        <div className="flex-1 overflow-hidden">
                          <p className="truncate text-sm font-bold text-foreground">
                            {displayName}
                          </p>
                          <QuotaBadge isAuthenticated={true} />
                        </div>
                      </div>
                      <button
                        onClick={handleSignOut}
                        className={actionButtonClass}
                      >
                        <LogOut className="h-4 w-4" />
                        {t("signOut")}
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-0.5">
                      <QuotaBadge isAuthenticated={false} />
                      <button
                        onClick={handleSignIn}
                        className={actionButtonClass}
                      >
                        <LogIn className="h-4 w-4" />
                        {t("signIn")}
                      </button>
                    </div>
                  )}
                </nav>
              </div>
            </>,
            document.body
          )}

        {/* ── Desktop: avatar button + dropdown ── */}
        <div className="hidden items-center gap-4 md:flex">
          <div className="mt-0.5 hidden lg:block">
            <QuotaBadge isAuthenticated={isSignedIn} />
          </div>
          <div className="relative" ref={dropdownRef}>
            <button
              onClick={() => setPopoverOpen((prev) => !prev)}
              className="flex h-[38px] w-[38px] items-center justify-center rounded-md border border-border text-foreground-muted transition-all hover:bg-background-secondary hover:text-foreground"
              aria-expanded={popoverOpen}
              aria-haspopup="true"
              aria-label={t("accountMenu")}
            >
              {isSignedIn && displayName ? (
                <UserAvatar name={displayName} avatarUrl={avatarUrl} />
              ) : (
                <User className="h-[18px] w-[18px]" />
              )}
            </button>

            {popoverOpen && (
              <div className="absolute top-full right-0 z-50 mt-1 w-56 rounded-lg border border-border bg-background py-1 shadow-xl">
                {/* Account info */}
                {isSignedIn && displayName ? (
                  <>
                    <div className="flex items-center gap-3 px-3 py-2.5">
                      <UserAvatar name={displayName} avatarUrl={avatarUrl} />
                      <div className="flex-1 overflow-hidden">
                        <p className="truncate text-sm font-bold text-foreground">
                          {displayName}
                        </p>
                        <QuotaBadge isAuthenticated={true} />
                      </div>
                    </div>
                    <hr className="my-1 border-border" />
                  </>
                ) : (
                  <>
                    <div className="px-3 py-2">
                      <QuotaBadge isAuthenticated={false} />
                    </div>
                    <hr className="my-1 border-border" />
                  </>
                )}

                {/* Settings & Theme */}
                <Link
                  href="/settings"
                  onClick={closePopover}
                  className={navLinkClass("/settings")}
                >
                  <Settings className="h-4 w-4" />
                  {t("settings")}
                </Link>
                <button onClick={toggleTheme} className={actionButtonClass}>
                  {theme === "dark" ? (
                    <Sun className="h-4 w-4" />
                  ) : (
                    <Moon className="h-4 w-4" />
                  )}
                  {t("theme")}
                </button>

                <hr className="my-1 border-border" />

                {/* Auth action */}
                {isSignedIn ? (
                  <button onClick={handleSignOut} className={actionButtonClass}>
                    <LogOut className="h-4 w-4" />
                    {t("signOut")}
                  </button>
                ) : (
                  <button onClick={handleSignIn} className={actionButtonClass}>
                    <LogIn className="h-4 w-4" />
                    {t("signIn")}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </>
    );
  }

  // Expanded mode (sidebar): unchanged
  if (!isSignedIn) {
    return (
      <div className="flex items-center gap-2.5">
        <button
          onClick={handleSignIn}
          className="flex items-center gap-2.5 text-xs font-medium text-foreground-muted transition-colors hover:text-foreground"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-background-tertiary text-foreground-muted">
            <LogIn className="h-4 w-4" />
          </div>
          <span>{t("signIn")}</span>
        </button>
        <QuotaBadge isAuthenticated={false} />
      </div>
    );
  }

  const displayName =
    user.fullName ??
    user.primaryEmailAddress?.emailAddress ??
    t("userFallback");
  const avatarUrl = user.imageUrl;

  return (
    <div className="flex items-center gap-2.5 overflow-hidden">
      <UserAvatar name={displayName} avatarUrl={avatarUrl} />
      <div className="flex-1 overflow-hidden">
        <div className="flex items-center justify-between gap-1">
          <p className="truncate text-[11px] font-bold text-foreground">
            {displayName}
          </p>
          <QuotaBadge isAuthenticated={true} />
        </div>
        <button
          onClick={handleSignOut}
          className="text-[9px] tracking-tighter text-foreground-faint uppercase transition-colors hover:text-foreground"
        >
          {t("signOut")}
        </button>
      </div>
    </div>
  );
}
