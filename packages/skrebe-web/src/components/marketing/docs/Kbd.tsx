import type { ReactNode } from "react";

interface KbdProps {
  children: ReactNode;
}

export function Kbd({ children }: KbdProps) {
  return (
    <kbd className="inline-flex items-center justify-center rounded-[4px] border border-border bg-background-tertiary px-[6px] py-[2px] font-mono text-[12px] leading-none text-foreground">
      {children}
    </kbd>
  );
}
