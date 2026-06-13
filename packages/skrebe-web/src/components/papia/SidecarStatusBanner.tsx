"use client";

import type { ReactNode } from "react";

import type { SidecarStatus } from "@/lib/desktop/shell";
import { useSidecarStatus } from "@/lib/desktop/use-sidecar-status";

interface BannerCopy {
  tone: "warning" | "destructive";
  title: string;
  body: string;
}

/**
 * Copy per status. Only the states that warrant a user-facing message appear
 * here; `healthy`, `starting`, `stopped`, and `null` (no shell / browser tab)
 * render nothing — the banner is byte-inert in a normal browser tab.
 */
const COPY: Partial<Record<SidecarStatus, BannerCopy>> = {
  unmanaged: {
    tone: "warning",
    title: "Speech server running outside Papia",
    body: "A transcription server is already running that this app didn't start, so managed authentication is unavailable. Quit that server and reopen Papia for the managed experience.",
  },
  unhealthy: {
    tone: "warning",
    title: "Reconnecting to the speech server",
    body: "The transcription server stopped responding. Papia is checking on it…",
  },
  restarting: {
    tone: "warning",
    title: "Restarting the speech server",
    body: "The transcription server went down and Papia is restarting it. This takes a few seconds.",
  },
  unavailable: {
    tone: "destructive",
    title: "Speech server unavailable",
    body: "Papia couldn't start the transcription server. Check that uv and the inference dependencies are installed, then reopen the app.",
  },
};

const TONE_CLASS: Record<BannerCopy["tone"], string> = {
  warning: "border-warning/30 bg-warning/10 text-foreground",
  destructive: "border-destructive/30 bg-destructive/10 text-foreground",
};

/**
 * Presentational banner. Pure function of `status` — testable without the shell.
 * Renders `null` for healthy/starting/stopped/no-shell.
 */
export function SidecarStatusBannerView({
  status,
}: {
  status: SidecarStatus | null;
}): ReactNode {
  const copy = status ? COPY[status] : undefined;
  if (!copy) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`mx-auto mt-4 w-full max-w-[600px] rounded-md border px-4 py-3 text-sm ${TONE_CLASS[copy.tone]}`}
    >
      <p className="font-medium">{copy.title}</p>
      <p className="mt-0.5 text-foreground-muted">{copy.body}</p>
    </div>
  );
}

/**
 * Connected banner for the `/papia` route — subscribes to the live managed-sidecar
 * status (ADR-0027 Phase 2). Renders nothing outside the desktop shell.
 */
export function SidecarStatusBanner(): ReactNode {
  const status = useSidecarStatus();
  return <SidecarStatusBannerView status={status} />;
}
