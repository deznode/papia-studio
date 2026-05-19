/**
 * InstallButton — single primary action for a marketplace preset (spec-043
 * T-15, FR-005 / FR-007 / FR-010).
 *
 * Drives all three lifecycle states from one button so PresetCard and
 * PresetDetail can share the same code path:
 *   - not installed         → "Install"        (primary) → installPreset()
 *   - installed (current)   → "Installed (vX)" (secondary) → opens UninstallDialog
 *   - update available      → "Update to vX"   (primary) → installPreset() (upsert)
 *
 * In-flight installs are tracked in a module-scoped registry so a user
 * can navigate away mid-install and return to see the same loading state
 * (mobile AC, T-15). The registry is a `Map<presetId, Promise>`; the
 * button subscribes via a tiny pub-sub on mount and unsubscribes on
 * unmount.
 */

"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import {
  CatalogParseError,
  CatalogPayloadError,
  CatalogUnavailableError,
  PresetValidationError,
  type IndexEntry,
  type InstalledPreset,
} from "@papia/text-core";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { cn } from "@/lib/utils";
import {
  installPreset,
  PresetVersionMismatchError,
} from "@/services/installFlow";
import { UninstallDialog } from "./UninstallDialog";

interface InstallButtonProps {
  entry: IndexEntry;
  installed?: InstalledPreset;
  /** Tailwind className passed through. Default: `w-full` so it fills the
   * sticky action bar in `PresetDetail`. */
  className?: string;
}

type Status = "idle" | "installing" | "uninstall-prompt";

// Module-scoped registry of in-flight installs. Keyed by preset id; resolves
// to the resulting InstalledPreset (or rejects with the typed error). Each
// InstallButton instance attaches to this registry on mount so navigation
// away from the card during an install doesn't abandon the user.
const inflightRegistry = new Map<string, Promise<InstalledPreset>>();
const inflightSubscribers = new Map<string, Set<() => void>>();

function notifyInflight(id: string): void {
  inflightSubscribers.get(id)?.forEach((cb) => cb());
}

function subscribeInflight(id: string, cb: () => void): () => void {
  let set = inflightSubscribers.get(id);
  if (!set) {
    set = new Set();
    inflightSubscribers.set(id, set);
  }
  set.add(cb);
  return () => {
    set!.delete(cb);
    if (set!.size === 0) inflightSubscribers.delete(id);
  };
}

/**
 * Start (or attach to an existing) install for `entry`. Returns the
 * promise so callers can react to completion; the registry handles
 * the case where the button unmounts before the promise settles.
 */
function startInstall(entry: IndexEntry): Promise<InstalledPreset> {
  const existing = inflightRegistry.get(entry.id);
  if (existing) return existing;

  const promise = installPreset(entry).finally(() => {
    inflightRegistry.delete(entry.id);
    notifyInflight(entry.id);
  });
  inflightRegistry.set(entry.id, promise);
  notifyInflight(entry.id);
  return promise;
}

function describeError(err: unknown, presetName: string): string {
  if (err instanceof PresetVersionMismatchError) {
    return `Update Skrebe to install ${presetName} (needs v${err.required})`;
  }
  if (err instanceof PresetValidationError) {
    return `${presetName} failed validation. The preset author may need to fix the manifest.`;
  }
  if (err instanceof CatalogUnavailableError) {
    return `Couldn't reach the catalog to install ${presetName}.`;
  }
  if (err instanceof CatalogPayloadError) {
    return `Preset payload looks malformed. Try again later.`;
  }
  if (err instanceof CatalogParseError) {
    return `Preset payload couldn't be parsed.`;
  }
  return `Couldn't install ${presetName}. Try again.`;
}

export function InstallButton({
  entry,
  installed,
  className,
}: InstallButtonProps): ReactNode {
  // `installing` reflects the registry state, not local component state, so
  // navigation away + back picks up the live status.
  const [status, setStatus] = useState<Status>(() =>
    inflightRegistry.has(entry.id) ? "installing" : "idle"
  );

  useEffect(() => {
    return subscribeInflight(entry.id, () => {
      setStatus((prev) => {
        if (inflightRegistry.has(entry.id)) return "installing";
        // Falling out of inflight → resolve to idle unless we're showing
        // the uninstall prompt (which lives entirely in local state).
        return prev === "uninstall-prompt" ? prev : "idle";
      });
    });
  }, [entry.id]);

  const hasUpdate =
    installed !== undefined &&
    installed.installedVersion !== entry.latestVersion;

  const handleInstall = useCallback((): void => {
    setStatus("installing");
    startInstall(entry)
      .then((record) => {
        toast.success(
          `Installed ${record.manifest.name} v${record.installedVersion}`
        );
      })
      .catch((err: unknown) => {
        toast.error(describeError(err, entry.name));
      });
  }, [entry]);

  const handleClick = useCallback((): void => {
    if (status === "installing") return;
    if (installed && !hasUpdate) {
      setStatus("uninstall-prompt");
    } else {
      // First install OR update (which is a re-install of the new version —
      // InstalledPresetService.install() upserts by id).
      handleInstall();
    }
  }, [installed, hasUpdate, status, handleInstall]);

  const handleDismissUninstall = useCallback((): void => {
    setStatus("idle");
  }, []);

  const isInstalled = installed !== undefined && !hasUpdate;
  const variant = isInstalled ? "secondary" : "primary";
  const label =
    status === "installing"
      ? installed
        ? "Updating…"
        : "Installing…"
      : hasUpdate
        ? `Update to v${entry.latestVersion}`
        : installed
          ? `Installed (v${installed.installedVersion})`
          : "Install";

  return (
    <>
      <Button
        onClick={handleClick}
        variant={variant}
        // min-h-11 = 44px for mobile touch target compliance.
        className={cn("min-h-11", className)}
        disabled={status === "installing"}
        aria-busy={status === "installing"}
      >
        {status === "installing" && <Spinner className="mr-2 h-4 w-4" />}
        {label}
      </Button>

      {status === "uninstall-prompt" && installed && (
        <UninstallDialog
          installed={installed}
          onClose={handleDismissUninstall}
        />
      )}
    </>
  );
}

/**
 * Test-only escape hatch — drains in-flight installs between tests so the
 * registry state doesn't leak across runs. Production callers should never
 * need this; the registry is meant to outlive component instances.
 */
export function __resetInstallRegistryForTest(): void {
  inflightRegistry.clear();
  inflightSubscribers.clear();
}
