/**
 * UninstallDialog — confirmation modal for removing an installed preset
 * (spec-043 T-15, FR-007).
 *
 * Wraps `ConfirmDialog` so we can ship the canonical copy
 * ("Your personal glossary entries will not be affected.") without
 * leaking the implementation detail to PresetCard / PresetDetail.
 *
 * Effective-glossary recomputation is implicit: `useEffectiveGlossary`
 * (Wave 4 T-16) reads `installedPresets` via Dexie's `useLiveQuery`, so
 * uninstall propagates without a manual refresh.
 */

"use client";

import { useCallback, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { MarketplaceError, type InstalledPreset } from "@papia/text-core";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { InstalledPresetService } from "@/lib/storage/installed-presets";

interface UninstallDialogProps {
  installed: InstalledPreset;
  /** Called on cancel OR after a successful/failed uninstall (dialog
   * dismissal is the parent's responsibility). */
  onClose: () => void;
}

export function UninstallDialog({
  installed,
  onClose,
}: UninstallDialogProps): ReactNode {
  const [busy, setBusy] = useState(false);

  const handleConfirm = useCallback((): void => {
    if (busy) return;
    setBusy(true);
    InstalledPresetService.uninstall(installed.id)
      .then((removed) => {
        if (removed) {
          toast.success(`Uninstalled ${installed.manifest.name}`);
        } else {
          // Edge case: record already gone (concurrent uninstall in another tab).
          toast.info(`${installed.manifest.name} was already removed`);
        }
        onClose();
      })
      .catch((err: unknown) => {
        const msg =
          err instanceof MarketplaceError
            ? err.message
            : `Couldn't uninstall ${installed.manifest.name}`;
        toast.error(msg);
        setBusy(false);
      });
  }, [busy, installed.id, installed.manifest.name, onClose]);

  return (
    <ConfirmDialog
      title={`Uninstall ${installed.manifest.name}?`}
      message="Your personal glossary entries will not be affected."
      confirmLabel={busy ? "Uninstalling…" : "Uninstall"}
      variant="destructive"
      onConfirm={handleConfirm}
      onCancel={onClose}
    />
  );
}
