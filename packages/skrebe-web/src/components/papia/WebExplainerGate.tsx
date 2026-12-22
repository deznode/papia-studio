"use client";

import type { ReactNode } from "react";
import { useIsDesktopShell } from "@/hooks/useIsDesktopShell";

/**
 * Renders `children` (the recorder) only inside the desktop shell, where the
 * local ASR sidecar exists; a browser tab gets `fallback`. The server render
 * and the first client render show `fallback`, so hydration always matches.
 */
export function WebExplainerGate({
  children,
  fallback,
}: {
  children: ReactNode;
  fallback: ReactNode;
}): ReactNode {
  return useIsDesktopShell() ? children : fallback;
}
