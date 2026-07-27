import type { ReactNode } from "react";

interface KbdProps {
  children: ReactNode;
}

export function Kbd({ children }: KbdProps) {
  return (
    <kbd className="inline-flex min-w-[1.75rem] items-center justify-center rounded-md border border-border-muted bg-background-tertiary px-1.5 py-0.5 font-mono text-[0.8125rem] leading-none text-foreground-muted shadow-[inset_0_-1px_0_var(--border-muted)]">
      {children}
    </kbd>
  );
}
