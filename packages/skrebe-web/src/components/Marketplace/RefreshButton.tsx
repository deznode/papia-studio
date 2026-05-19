/**
 * RefreshButton — Marketplace header action that forces a fresh catalog fetch
 * (spec-043 T-10, FR-002).
 *
 * Disabled while in-flight. Emits a Sonner toast on success or failure so the
 * user gets feedback even when the catalog content hasn't visibly changed.
 */

"use client";

import { useState, type ReactNode } from "react";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";

interface RefreshButtonProps {
  /** Async fetch trigger — typically `useCatalog().refetch`. */
  onRefresh: () => Promise<void>;
  /**
   * Optional label override. Defaults to "Refresh" on desktop and is visually
   * hidden on mobile (the icon carries the meaning, the label stays as the
   * aria-label).
   */
  label?: string;
}

export function RefreshButton({
  onRefresh,
  label = "Refresh",
}: RefreshButtonProps): ReactNode {
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleClick = async (): Promise<void> => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    try {
      await onRefresh();
      toast.success("Catalog refreshed");
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Couldn't refresh catalog";
      toast.error(message);
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <Button
      variant="secondary"
      size="sm"
      onClick={handleClick}
      disabled={isRefreshing}
      aria-label={label}
      aria-busy={isRefreshing || undefined}
    >
      {isRefreshing ? (
        <Spinner className="h-3.5 w-3.5" />
      ) : (
        <RefreshCw className="h-3.5 w-3.5" />
      )}
      <span className="ml-1.5 hidden sm:inline">{label}</span>
    </Button>
  );
}
