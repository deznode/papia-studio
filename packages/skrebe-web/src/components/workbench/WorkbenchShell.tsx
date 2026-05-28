"use client";

import type { ReactNode } from "react";

interface WorkbenchShellProps {
  toolbar?: ReactNode;
  sidebar: ReactNode;
  list: ReactNode;
  detail: ReactNode;
  className?: string;
}

/**
 * Generic 3-pane workbench primitive.
 *
 * Layout:
 *   [ toolbar (auto, hairline bottom) — optional ]
 *   [ sidebar 236px | list 360px | detail 1fr ]
 *
 * Domain-free. All panes have independent overflow. Future workbench
 * surfaces (glossary, version-history) plug in their own slot content.
 */
export function WorkbenchShell({
  toolbar,
  sidebar,
  list,
  detail,
  className,
}: WorkbenchShellProps) {
  const gridRows = toolbar ? "grid-rows-[auto_1fr]" : "grid-rows-[1fr]";

  return (
    <div
      className={`grid h-full w-full overflow-hidden ${gridRows} ${className ?? ""}`}
    >
      {toolbar ? <div className="border-b border-border">{toolbar}</div> : null}
      <div className="grid h-full grid-cols-[236px_360px_1fr] overflow-hidden">
        <aside className="h-full overflow-y-auto border-r border-border bg-background-secondary">
          {sidebar}
        </aside>
        <section className="h-full overflow-y-auto border-r border-border">
          {list}
        </section>
        <section className="h-full overflow-y-auto">{detail}</section>
      </div>
    </div>
  );
}
