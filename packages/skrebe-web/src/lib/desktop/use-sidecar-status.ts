"use client";

import { useEffect, useState } from "react";

import { getSidecarStatus, onSidecarStatus, type SidecarStatus } from "./shell";

/**
 * Subscribe to the managed-sidecar lifecycle status (ADR-0027 Phase 2).
 *
 * Pulls the current status on mount and then tracks transition pushes. Returns
 * `null` outside the desktop shell (a normal browser tab) — the consumer should
 * render nothing in that case. SSR-safe: `getSidecarStatus`/`onSidecarStatus`
 * no-op until the effect runs client-side.
 */
export function useSidecarStatus(): SidecarStatus | null {
  const [status, setStatus] = useState<SidecarStatus | null>(null);

  useEffect(() => {
    let active = true;
    void getSidecarStatus().then((current) => {
      if (active) setStatus(current);
    });
    const unsubscribe = onSidecarStatus((next) => setStatus(next));
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  return status;
}
