"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Home } from "@/components/Home";
import { Spinner } from "@/components/ui/Spinner";
import { MigrationPrompt } from "@/components/storage/MigrationPrompt";
import {
  OpenFolderButton,
  StorageModeBar,
} from "@/components/storage/StorageBar";
import { useStorageMode } from "@/components/storage/StorageModeProvider";
import { defaultIndexedDBAdapter } from "@/lib/storage/idb-adapter";
import { FilesystemStorageAdapter } from "@/lib/storage/fs-adapter";
import { isFilesystemModeAvailable } from "@/lib/storage/feature-detect";
import { parseImportedBundle } from "@/lib/storage/export";
import type { BundleListItem } from "@/types";

const MIGRATION_DISMISSED_KEY = "papia.migrationDismissed";
const MIGRATION_DISMISS_DAYS = 30;

interface PendingMigration {
  fsAdapter: FilesystemStorageAdapter;
  directoryName: string;
  bundleCount: number;
}

export default function App() {
  const router = useRouter();
  const { mode, setMode, adapter, registerFsAdapter } = useStorageMode();

  // State
  const [bundles, setBundles] = useState<BundleListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [isImporting, setIsImporting] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [directoryName, setDirectoryName] = useState<string | undefined>(
    undefined
  );
  const [pendingMigration, setPendingMigration] =
    useState<PendingMigration | null>(null);

  const fsAvailable = useMemo(() => isFilesystemModeAvailable(), []);

  // Load bundle list on mount and whenever the adapter or showArchived flips.
  const refreshBundleList = useCallback(async () => {
    const list = await adapter.listWithPreview({
      includeArchived: showArchived,
    });
    setBundles(list);
  }, [adapter, showArchived]);

  useEffect(() => {
    refreshBundleList().finally(() => setLoading(false));
  }, [refreshBundleList]);

  // Handlers
  const handleNewBundle = async () => {
    const bundle = await adapter.create({ title: "Untitled Document" });
    router.push(`/editor/${bundle.meta.id}`);
  };

  const handleSelectBundle = (id: string) => {
    router.push(`/editor/${id}`);
  };

  const handleDeleteBundle = async (id: string) => {
    await adapter.delete(id);
    await refreshBundleList();
  };

  const handleImport = async (file: File) => {
    setIsImporting(true);
    try {
      const imported = await parseImportedBundle(file);
      await adapter.save(imported);
      await refreshBundleList();
      router.push(`/editor/${imported.meta.id}`);
    } catch (err) {
      console.error("Import failed:", err);
      const message = err instanceof Error ? err.message : "Unknown error";
      toast.error(`Failed to import file: ${message}`);
    } finally {
      setIsImporting(false);
    }
  };

  const handleOpenFolder = async () => {
    if (!fsAvailable) return;
    let dirHandle: FileSystemDirectoryHandle;
    try {
      dirHandle = await window.showDirectoryPicker({ mode: "readwrite" });
    } catch (err) {
      // User dismissed the picker — silently bail.
      if (err instanceof DOMException && err.name === "AbortError") return;
      console.error("showDirectoryPicker failed:", err);
      toast.error("Could not open folder. Permission was denied.");
      return;
    }

    const fsAdapter = new FilesystemStorageAdapter(dirHandle);
    const idbBundleCount = (
      await defaultIndexedDBAdapter.list({ includeArchived: false })
    ).length;
    const dismissedRecently = isMigrationDismissedRecently();

    if (idbBundleCount > 0 && !dismissedRecently) {
      // Stage the migration prompt — switch happens on close.
      setPendingMigration({
        fsAdapter,
        directoryName: dirHandle.name,
        bundleCount: idbBundleCount,
      });
      return;
    }

    // No bundles to migrate (or recently dismissed) — switch immediately.
    activateFsMode(fsAdapter, dirHandle.name);
  };

  const activateFsMode = useCallback(
    (fsAdapter: FilesystemStorageAdapter, name: string) => {
      registerFsAdapter(fsAdapter);
      setDirectoryName(name);
      setMode("fs");
    },
    [registerFsAdapter, setMode]
  );

  const handleMigrationClose = ({
    dismiss,
    success,
  }: {
    dismiss: boolean;
    success: boolean;
  }) => {
    if (!pendingMigration) return;
    if (dismiss) {
      try {
        window.localStorage.setItem(
          MIGRATION_DISMISSED_KEY,
          new Date().toISOString()
        );
      } catch {
        /* ignore localStorage failures */
      }
    }
    if (success) {
      activateFsMode(
        pendingMigration.fsAdapter,
        pendingMigration.directoryName
      );
    }
    setPendingMigration(null);
  };

  const handleSwitchToIdb = () => {
    registerFsAdapter(null);
    setDirectoryName(undefined);
    setMode("idb");
  };

  const handleToggleShowArchived = () => {
    setShowArchived((prev) => !prev);
  };

  if (loading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-background">
        <div className="flex items-center gap-3 text-foreground-muted">
          <Spinner className="h-5 w-5" />
          Loading...
        </div>
      </div>
    );
  }

  const headerExtraActions =
    fsAvailable && mode === "idb" ? (
      <OpenFolderButton onClick={handleOpenFolder} />
    ) : null;

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-background">
      <Home
        bundles={bundles}
        onSelectBundle={handleSelectBundle}
        onNewBundle={handleNewBundle}
        onImport={handleImport}
        onDeleteBundle={handleDeleteBundle}
        isImporting={isImporting}
        headerExtraActions={headerExtraActions}
        storageBar={
          <StorageModeBar
            mode={mode}
            directoryName={directoryName}
            fsAvailable={fsAvailable}
            showArchived={showArchived}
            onToggleShowArchived={handleToggleShowArchived}
            onSwitchToIdb={handleSwitchToIdb}
          />
        }
      />

      {pendingMigration && (
        <MigrationPrompt
          idbAdapter={defaultIndexedDBAdapter}
          fsAdapter={pendingMigration.fsAdapter}
          bundleCount={pendingMigration.bundleCount}
          onClose={handleMigrationClose}
        />
      )}
    </div>
  );
}

function isMigrationDismissedRecently(): boolean {
  try {
    const raw = window.localStorage.getItem(MIGRATION_DISMISSED_KEY);
    if (!raw) return false;
    const dismissedAt = new Date(raw).getTime();
    if (Number.isNaN(dismissedAt)) return false;
    const ageMs = Date.now() - dismissedAt;
    const maxAgeMs = MIGRATION_DISMISS_DAYS * 24 * 60 * 60 * 1000;
    return ageMs < maxAgeMs;
  } catch {
    return false;
  }
}
