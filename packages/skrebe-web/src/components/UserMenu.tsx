'use client';

import { useAuth } from '@/context/AuthContext';
import { useQuota } from '@/lib/quota-store';

interface UserMenuProps {
  isCollapsed: boolean;
}

function UserAvatar({ name, avatarUrl }: { name: string; avatarUrl?: string }) {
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

function QuotaBadge({ isAuthenticated }: { isAuthenticated: boolean }) {
  const quota = useQuota();
  if (!quota) return null;

  const used = quota.limit - quota.remaining;
  const window = isAuthenticated ? 'today' : 'this hour';

  return (
    <span className="text-[9px] text-foreground-faint tabular-nums">{used}/{quota.limit} {window}</span>
  );
}

export function UserMenu({ isCollapsed }: UserMenuProps) {
  const { user, loading, signInWithGoogle, signOut } = useAuth();

  if (loading) return null;

  // Signed out: show sign-in button
  if (!user) {
    if (isCollapsed) {
      return (
        <button
          onClick={signInWithGoogle}
          className="w-7 h-7 rounded-lg bg-background-tertiary border border-border flex items-center justify-center text-foreground-muted hover:bg-background hover:border-primary/30 hover:text-primary transition-all"
          title="Sign in with Google"
        >
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
          </svg>
        </button>
      );
    }

    return (
      <button
        onClick={signInWithGoogle}
        className="flex items-center gap-2.5 text-xs font-medium text-foreground-muted hover:text-foreground transition-colors"
      >
        <div className="w-7 h-7 rounded-lg bg-background-tertiary border border-border flex items-center justify-center text-[10px] font-bold text-foreground-muted shrink-0">
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
          </svg>
        </div>
        <span>Sign in</span>
      </button>
    );
  }

  // Signed in: show avatar + name
  const displayName = user.user_metadata?.full_name ?? user.email ?? 'User';
  const avatarUrl = user.user_metadata?.avatar_url;

  if (isCollapsed) {
    return (
      <button
        onClick={signOut}
        title={`${displayName} — Sign out`}
      >
        <UserAvatar name={displayName} avatarUrl={avatarUrl} />
      </button>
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
          onClick={signOut}
          className="text-[9px] text-foreground-faint uppercase tracking-tighter hover:text-foreground transition-colors"
        >
          Sign out
        </button>
      </div>
    </div>
  );
}
