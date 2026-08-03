"use client";

import type { ReactNode } from "react";

/**
 * The status bar every right-rail panel ends with: a left-hand tally and
 * optional right-hand actions or keyboard hint. Companion to `PanelHeader` —
 * see that file for why this lives in one place.
 */
export function PanelFooter({
  label,
  children,
}: {
  /** Left-hand summary ("12 entries", "3 of 40 issues"). */
  label: ReactNode;
  /** Right-hand actions or a `PanelKbdHint`. */
  children?: ReactNode;
}) {
  return (
    <div className="flex h-11 shrink-0 items-center justify-between border-t border-border bg-background-secondary/50 px-4">
      <span className="text-[10.5px] font-medium text-foreground-faint">
        {label}
      </span>
      {children}
    </div>
  );
}

/** "⌘⇧H toggle" — the shortcut reminder in a panel footer. */
export function PanelKbdHint({
  keys,
  action,
}: {
  keys: string;
  action: string;
}) {
  return (
    <span className="text-[10.5px] font-medium text-foreground-faint">
      <kbd className="rounded border border-border bg-background-tertiary px-1.5 py-0.5 font-mono text-[9px]">
        {keys}
      </kbd>{" "}
      {action}
    </span>
  );
}
