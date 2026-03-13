'use client';

import { useState, useEffect, useCallback, useRef, type ReactNode } from 'react';
import { useUser, useClerk } from '@clerk/nextjs';
import { BookOpen, Home, LogIn, LogOut, Menu, Mic, Settings, Upload } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { hasAnyApiKey, removeAllApiKeys } from '@/lib/api-key-store';
import { useQuota } from '@/lib/quota-store';
import { useOnClickOutside } from '@/hooks/useOnClickOutside';

interface UserMenuProps {
  isCollapsed: boolean;
  popoverDirection?: 'up' | 'down';
  onImport?: () => void;
}

function UserAvatar({ name, avatarUrl }: { name: string; avatarUrl?: string }): ReactNode {
  const initials = name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        className="w-9 h-9 rounded-lg shrink-0"
        referrerPolicy="no-referrer"
      />
    );
  }

  return (
    <div className="w-9 h-9 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-xs font-bold text-primary shrink-0">
      {initials}
    </div>
  );
}

function QuotaBadge({ isAuthenticated }: { isAuthenticated: boolean }): ReactNode {
  const quota = useQuota();
  const [byok, setByok] = useState(false);

  useEffect(() => {
    setByok(hasAnyApiKey());
  }, []);

  if (byok) {
    return <span className="text-[9px] text-success tabular-nums">Unlimited</span>;
  }

  if (!quota) return null;

  const used = quota.limit - quota.remaining;
  const period = isAuthenticated ? 'today' : 'this hour';

  return (
    <span className="text-[9px] text-foreground-faint tabular-nums">{used}/{quota.limit} {period}</span>
  );
}

export function UserMenu({ isCollapsed, popoverDirection = 'up', onImport }: UserMenuProps): ReactNode {
  const { isLoaded, isSignedIn, user } = useUser();
  const clerk = useClerk();
  const [popoverOpen, setPopoverOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);
  const closePopover = useCallback(() => setPopoverOpen(false), []);
  useOnClickOutside(popoverRef, closePopover, popoverOpen);

  const pathname = usePathname();

  if (!isLoaded) return null;

  function handleSignIn() {
    clerk.redirectToSignIn();
  }

  async function handleSignOut() {
    removeAllApiKeys();
    await clerk.signOut();
  }

  const navLinkClass = (href: string) =>
    `flex items-center gap-2 w-full text-left text-xs px-2 py-1.5 rounded transition-colors ${
      pathname === href
        ? 'text-primary font-semibold bg-primary/5'
        : 'text-foreground-muted hover:text-foreground hover:bg-background-tertiary'
    }`;

  // Collapsed: hamburger menu button + popover (used on all pages)
  if (isCollapsed) {
    const displayName = isSignedIn
      ? (user.fullName ?? user.primaryEmailAddress?.emailAddress ?? 'User')
      : null;
    const avatarUrl = isSignedIn ? user.imageUrl : undefined;

    return (
      <div ref={popoverRef} className="relative">
        <button
          onClick={() => setPopoverOpen((prev) => !prev)}
          className="w-11 h-11 rounded-md border border-border flex items-center justify-center text-foreground-muted hover:bg-background-secondary hover:text-foreground transition-all"
          title="Menu"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>
        {popoverOpen && (
          <div className={`absolute ${popoverDirection === 'up' ? 'bottom-full left-0 mb-2' : 'top-full left-0 sm:left-auto sm:right-0 mt-2'} w-48 bg-card border border-border rounded-lg shadow-lg p-2 z-50`}>
            {/* Navigation */}
            <Link href="/" onClick={() => setPopoverOpen(false)} className={navLinkClass('/')}>
              <Home className="w-3.5 h-3.5" />
              Home
            </Link>
            <Link href="/dictionary" onClick={() => setPopoverOpen(false)} className={navLinkClass('/dictionary')}>
              <BookOpen className="w-3.5 h-3.5" />
              Dictionary
            </Link>
            <Link href="/papia" onClick={() => setPopoverOpen(false)} className={navLinkClass('/papia')}>
              <Mic className="w-3.5 h-3.5" />
              Papia ASR
            </Link>
            {onImport && (
              <button
                onClick={() => { onImport(); setPopoverOpen(false); }}
                className="flex items-center gap-2 w-full text-left text-xs text-foreground-muted hover:text-foreground hover:bg-background-tertiary px-2 py-1.5 rounded transition-colors"
              >
                <Upload className="w-3.5 h-3.5" />
                Import
              </button>
            )}
            <hr className="border-border my-1" />
            <Link href="/settings" onClick={() => setPopoverOpen(false)} className={navLinkClass('/settings')}>
              <Settings className="w-3.5 h-3.5" />
              Settings
            </Link>

            {/* Account */}
            <hr className="border-border my-1" />
            {isSignedIn && displayName ? (
              <>
                <div className="flex items-center gap-2 px-2 py-1.5">
                  <UserAvatar name={displayName} avatarUrl={avatarUrl} />
                  <div className="flex-1 overflow-hidden">
                    <p className="text-[11px] font-bold text-foreground truncate">{displayName}</p>
                    <QuotaBadge isAuthenticated={true} />
                  </div>
                </div>
                <button
                  onClick={handleSignOut}
                  className="flex items-center gap-2 w-full text-left text-xs text-foreground-muted hover:text-foreground hover:bg-background-tertiary px-2 py-1.5 rounded transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign out
                </button>
              </>
            ) : (
              <>
                <QuotaBadge isAuthenticated={false} />
                <button
                  onClick={handleSignIn}
                  className="flex items-center gap-2 w-full text-left text-xs text-foreground-muted hover:text-foreground hover:bg-background-tertiary px-2 py-1.5 rounded transition-colors"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  Sign in
                </button>
              </>
            )}
          </div>
        )}
      </div>
    );
  }

  // Expanded mode (sidebar): unchanged
  if (!isSignedIn) {
    return (
      <div className="flex items-center gap-2.5">
        <button
          onClick={handleSignIn}
          className="flex items-center gap-2.5 text-xs font-medium text-foreground-muted hover:text-foreground transition-colors"
        >
          <div className="w-8 h-8 rounded-lg bg-background-tertiary border border-border flex items-center justify-center text-foreground-muted shrink-0">
            <LogIn className="w-4 h-4" />
          </div>
          <span>Sign in</span>
        </button>
        <QuotaBadge isAuthenticated={false} />
      </div>
    );
  }

  const displayName = user.fullName ?? user.primaryEmailAddress?.emailAddress ?? 'User';
  const avatarUrl = user.imageUrl;

  return (
    <div className="flex items-center gap-2.5 overflow-hidden">
      <UserAvatar name={displayName} avatarUrl={avatarUrl} />
      <div className="flex-1 overflow-hidden">
        <div className="flex items-center justify-between gap-1">
          <p className="text-[11px] font-bold text-foreground truncate">{displayName}</p>
          <QuotaBadge isAuthenticated={true} />
        </div>
        <button
          onClick={handleSignOut}
          className="text-[9px] text-foreground-faint uppercase tracking-tighter hover:text-foreground transition-colors"
        >
          Sign out
        </button>
      </div>
    </div>
  );
}
