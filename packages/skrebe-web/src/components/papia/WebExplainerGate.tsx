"use client";

import * as React from "react";
import { isDesktopShell } from "@/lib/desktop/shell";

export function WebExplainerGate({ children }: { children: React.ReactNode }) {
  const [isDesktop, setIsDesktop] = React.useState<boolean | null>(null);

  React.useEffect(() => {
    setIsDesktop(isDesktopShell());
  }, []);

  // To prevent hydration mismatch, don't render until we know the environment
  if (isDesktop === null) {
    return <div className="min-h-[400px]" />; // Placeholder to avoid layout shift
  }

  if (isDesktop) {
    return <>{children}</>;
  }

  return (
    <div className="mx-4 mt-8 flex flex-col items-center justify-center rounded-lg border border-border bg-background px-6 py-12 text-center shadow-sm">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
        <svg
          className="h-6 w-6"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z"
          />
        </svg>
      </div>
      <h3 className="mb-2 text-lg font-bold text-foreground">
        Papia requires the desktop app
      </h3>
      <p className="mb-6 max-w-[400px] text-sm text-foreground-muted">
        Offline speech recognition for Kriolu uses large AI models that run
        entirely on your machine. To use Papia, please download the Papia Studio
        desktop app.
      </p>
      <a
        href="https://github.com/papia/papia-studio/releases"
        target="_blank"
        rel="noopener noreferrer"
        className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
      >
        Download Desktop App
      </a>
    </div>
  );
}
