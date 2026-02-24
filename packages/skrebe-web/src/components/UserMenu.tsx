'use client';

import { useState, useEffect, useRef, type ReactNode } from 'react';
import { useUser, useClerk } from '@clerk/nextjs';
import { Settings } from 'lucide-react';
import Link from 'next/link';
import { hasGeminiApiKey, removeGeminiApiKey } from '@/lib/api-key-store';
import { useQuota } from '@/lib/quota-store';

interface UserMenuProps {
  isCollapsed: boolean;
  popoverDirection?: 'up' | 'down';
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
        className="w-7 h-7 rounded-lg shrink-0"
        referrerPolicy="no-referrer"
      />
    );
  }

  return (
    <div className="w-7 h-7 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-[10px] font-bold text-primary shrink-0">
      {initials}
    </div>
  );
}

function UserSilhouetteIcon(): ReactNode {
  return (
    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
    </svg>
  );
}

function QuotaBadge({ isAuthenticated }: { isAuthenticated: boolean }): ReactNode {
  const quota = useQuota();
  const [byok, setByok] = useState(false);

  useEffect(() => {
    setByok(hasGeminiApiKey());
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

export function UserMenu({ isCollapsed, popoverDirection = 'up' }: UserMenuProps): ReactNode {
  const { isLoaded, isSignedIn, user } = useUser();
  const clerk = useClerk();
  const [popoverOpen, setPopoverOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  // Close popover on outside click
  useEffect(() => {
    if (!popoverOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setPopoverOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [popoverOpen]);

  if (!isLoaded) return null;

  const handleSignIn = () => {
    clerk.redirectToSignIn();
  };

  const handleSignOut = async () => {
    removeGeminiApiKey();
    await clerk.signOut();
  };

  // Signed out: show sign-in button
  if (!isSignedIn) {
    if (isCollapsed) {
      return (
        <button
          onClick={handleSignIn}
          className="w-7 h-7 rounded-lg bg-background-tertiary border border-border flex items-center justify-center text-foreground-muted hover:bg-background hover:border-primary/30 hover:text-primary transition-all"
          title="Sign in with Google"
        >
          <UserSilhouetteIcon />
        </button>
      );
    }

    return (
      <div className="flex items-center gap-2.5">
        <button
          onClick={handleSignIn}
          className="flex items-center gap-2.5 text-xs font-medium text-foreground-muted hover:text-foreground transition-colors"
        >
          <div className="w-7 h-7 rounded-lg bg-background-tertiary border border-border flex items-center justify-center text-foreground-muted shrink-0">
            <UserSilhouetteIcon />
          </div>
          <span>Sign in</span>
        </button>
        <QuotaBadge isAuthenticated={false} />
      </div>
    );
  }

  // Signed in: show avatar + name
  const displayName = user.fullName ?? user.primaryEmailAddress?.emailAddress ?? 'User';
  const avatarUrl = user.imageUrl;

  if (isCollapsed) {
    return (
      <div ref={popoverRef} className="relative">
        <button
          onClick={() => setPopoverOpen((prev) => !prev)}
          className="rounded-lg hover:ring-2 hover:ring-ring transition-all"
          title={displayName}
        >
          <UserAvatar name={displayName} avatarUrl={avatarUrl} />
        </button>
        {popoverOpen && (
          <div className={`absolute ${popoverDirection === 'up' ? 'bottom-full left-0 mb-2' : 'top-full right-0 mt-2'} w-44 bg-card border border-border rounded-lg shadow-lg p-2 z-50`}>
            <p className="text-[11px] font-bold text-foreground truncate px-2 py-1">{displayName}</p>
            <QuotaBadge isAuthenticated={true} />
            <hr className="border-border my-1" />
            <Link
              href="/settings"
              onClick={() => setPopoverOpen(false)}
              className="flex items-center gap-2 w-full text-left text-xs text-foreground-muted hover:text-foreground hover:bg-background-tertiary px-2 py-1.5 rounded transition-colors"
            >
              <Settings className="w-3.5 h-3.5" />
              Settings
            </Link>
            <button
              onClick={handleSignOut}
              className="w-full text-left text-xs text-foreground-muted hover:text-foreground hover:bg-background-tertiary px-2 py-1.5 rounded transition-colors"
            >
              Sign out
            </button>
          </div>
        )}
      </div>
    );
  }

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
