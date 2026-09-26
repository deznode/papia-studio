"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Home } from "@/components/Home";
import { Spinner } from "@/components/ui/Spinner";
import { MigrationPrompt } from "@/components/storage/MigrationPrompt";
import { StorageModeBar } from "@/components/storage/StorageBar";
import { useStorageMode } from "@/components/storage/StorageModeProvider";
import { defaultIndexedDBAdapter } from "@/lib/storage/idb-adapter";
import { FilesystemStorageAdapter } from "@/lib/storage/fs-adapter";
import { isFilesystemModeAvailable } from "@/lib/storage/feature-detect";
import {
  clearSavedDirHandle,
  loadSavedDirHandle,
  requestSavedDirPermission,
  saveDirHandle,
} from "@/lib/storage/dir-handle-store";
import { parseImportedBundle } from "@/lib/storage/export";
import type { BundleListItem } from "@/types";
import type { BundleMode } from "@papia/text-core";

const MIGRATION_DISMISSED_KEY = "papia.migrationDismissed";
const MIGRATION_DISMISS_DAYS = 30;

interface PendingMigration {
  fsAdapter: FilesystemStorageAdapter;
  dirHandle: FileSystemDirectoryHandle;
  bundleCount: number;
}

export default function SkrebeApp() {
  const t = useTranslations("skrebe");
  const tCommon = useTranslations("common");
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
  // Mirror of the persisted FileSystemDirectoryHandle from IDB. When present
  // (and we're in IDB mode), the storage bar surfaces a "Reopen <name>" CTA
  // so the user can re-grant permission with a single click instead of
  // walking the picker dialog. Loaded on mount; refreshed after open / clear.
  const [savedDirectoryName, setSavedDirectoryName] = useState<string | null>(
    null
  );
  const savedDirectoryHandleRef = useRef<FileSystemDirectoryHandle | null>(
    null
  );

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

  // Hydrate the "Reopen <name>" CTA from IDB. Defer until fs availability is
  // known so we don't dangle a CTA on browsers that can't honor it. Only
  // surfaces in IDB mode — no point offering "Reopen" while already in FS.
  useEffect(() => {
    if (!fsAvailable) return;
    let cancelled = false;
    void loadSavedDirHandle().then((record) => {
      if (cancelled || !record) return;
      savedDirectoryHandleRef.current = record.handle;
      setSavedDirectoryName(record.name);
    });
    return () => {
      cancelled = true;
    };
  }, [fsAvailable]);

  // Handlers
  //
  // W7 §10b — mode is chosen up-front in the StartChooser. `bilingual` born
  // with an empty `source` so `getBundleMode()` returns `bilingual` and the
  // editor route lands on the split view; `monolingual` keeps today's
  // target-only path (zero-arg create).
  // Persisted-value rule (FR-003): the title is *stored* in the bundle, so it
  // is translated once at creation and never rewritten afterwards. A document
  // created under `/kea` keeps its Kriolu default title when reopened under
  // `/`, exactly like the `"My words"` collection name.
  const untitledTitle = tCommon("untitledDocument");

  const handleNewBundle = async (mode: BundleMode) => {
    const input =
      mode === "bilingual"
        ? { title: untitledTitle, source: "", target: "" }
        : { title: untitledTitle };
    const bundle = await adapter.create(input);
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
      const message = err instanceof Error ? err.message : t("unknownError");
      toast.error(t("importFailed", { message }));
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
      toast.error(t("folderPermissionDenied"));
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
        dirHandle,
        bundleCount: idbBundleCount,
      });
      return;
    }

    // No bundles to migrate (or recently dismissed) — switch immediately.
    activateFsMode(fsAdapter, dirHandle);
  };
  const activateFsMode = (
    fsAdapter: FilesystemStorageAdapter,
    handle: FileSystemDirectoryHandle
  ) => {
    registerFsAdapter(fsAdapter);
    setDirectoryName(handle.name);
    setMode("fs");
    // Persist the handle so a subsequent reload can offer "Reopen <name>"
    // without forcing the user back through the picker. Best-effort —
    // failure here just means the next load lacks the CTA. The Reopen
    // CTA is gated on `!isFs`, so there's no need to mirror the handle
    // back into local state here — the mount effect will pick it up on
    // the next load.
    void saveDirHandle(handle);
  };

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
      activateFsMode(pendingMigration.fsAdapter, pendingMigration.dirHandle);
    }
    setPendingMigration(null);
  };

  const handleSwitchToIdb = () => {
    registerFsAdapter(null);
    setDirectoryName(undefined);
    setMode("idb");
    // Drop the saved handle so the home page doesn't immediately offer
    // "Reopen <name>" — the user explicitly asked to leave FS mode. They
    // can re-pick via "Open folder" if they want it back.
    void clearSavedDirHandle();
    savedDirectoryHandleRef.current = null;
    setSavedDirectoryName(null);
  };

  // Reopen a previously saved folder. Calls `requestPermission()` from this
  // click handler (must be a user gesture). On success, build a fresh
  // FilesystemStorageAdapter and activate FS mode just like the picker
  // path. On failure (denied / handle invalid), drop the saved handle and
  // surface a toast — the user can fall back to "Open folder".
  const handleReopenFolder = async () => {
    const handle = savedDirectoryHandleRef.current;
    if (!handle) return;
    const granted = await requestSavedDirPermission(handle);
    if (!granted) {
      toast.error(t("reopenPermissionDenied", { name: handle.name }));
      void clearSavedDirHandle();
      savedDirectoryHandleRef.current = null;
      setSavedDirectoryName(null);
      return;
    }
    const fsAdapter = new FilesystemStorageAdapter(granted);
    activateFsMode(fsAdapter, granted);
  };

  const handleToggleShowArchived = () => {
    setShowArchived((prev) => !prev);
  };

  if (loading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-background">
        <div className="flex items-center gap-3 text-foreground-muted">
          <Spinner className="h-5 w-5" />
          {tCommon("loading")}
        </div>
      </div>
    );
  }

  // Authored here, rendered as a tooltip in `Home` and `StartChooser`.
  const openFolderDisabledReason =
    fsAvailable && mode === "fs"
      ? directoryName
        ? t("alreadyUsingFolder", { name: directoryName })
        : t("alreadyUsingCurrentFolder")
      : undefined;

  const openFolderHandler = fsAvailable ? handleOpenFolder : undefined;

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-background">
      <Home
        bundles={bundles}
        onSelectBundle={handleSelectBundle}
        onCreateBundle={handleNewBundle}
        onImport={handleImport}
        onDeleteBundle={handleDeleteBundle}
        isImporting={isImporting}
        onOpenFolder={openFolderHandler}
        openFolderDisabledReason={openFolderDisabledReason}
        storageBar={
          <StorageModeBar
            mode={mode}
            directoryName={directoryName}
            fsAvailable={fsAvailable}
            showArchived={showArchived}
            onToggleShowArchived={handleToggleShowArchived}
            onSwitchToIdb={handleSwitchToIdb}
            savedDirectoryName={savedDirectoryName}
            onReopenFolder={handleReopenFolder}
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
