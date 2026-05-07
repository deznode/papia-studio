"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { StorageAdapter } from "@/lib/storage/adapter";
import { defaultIndexedDBAdapter } from "@/lib/storage/idb-adapter";

export type StorageMode = "idb" | "fs";

const DEFAULT_MODE: StorageMode = "idb";
/**
 * Legacy localStorage key from the original Wave 4 design that persisted the
 * active mode. Removed because a saved `"fs"` mode could outlive the
 * FileSystemDirectoryHandle (the handle isn't carried across reloads), which
 * left the app in a phantom-FS mode where the adapter silently fell back to
 * IDB but FS-only call sites still attempted FS operations and crashed.
 *
 * Now the saved `dirHandles` IDB table is the only source of truth for "the
 * user had a folder open"; FS mode is opt-in per session via the home page
 * "Reopen folder" CTA. We delete the legacy key on first boot to keep older
 * installs from carrying around an inert flag.
 */
const LEGACY_STORAGE_MODE_KEY = "papia.storageMode";

interface StorageModeContextValue {
  mode: StorageMode;
  setMode: (mode: StorageMode) => void;
  adapter: StorageAdapter;
  /**
   * Register the filesystem-mode adapter at runtime. Called when the user
   * picks (or reopens) a directory; until then, switching to `"fs"` falls
   * back to the IDB adapter and the mode flag is purely cosmetic.
   */
  registerFsAdapter: (adapter: StorageAdapter | null) => void;
}

const StorageModeContext = createContext<StorageModeContextValue | null>(null);

interface StorageModeProviderProps {
  children: ReactNode;
  /** Override for tests. Defaults to the singleton IDB adapter. */
  idbAdapter?: StorageAdapter;
}

export function StorageModeProvider({
  children,
  idbAdapter = defaultIndexedDBAdapter,
}: StorageModeProviderProps): ReactNode {
  const [mode, setModeState] = useState<StorageMode>(DEFAULT_MODE);
  const [fsAdapter, setFsAdapter] = useState<StorageAdapter | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.removeItem(LEGACY_STORAGE_MODE_KEY);
    } catch {
      // Quota / disabled storage — ignore; absence of the legacy key is fine.
    }
  }, []);

  const setMode = useCallback((next: StorageMode) => {
    setModeState(next);
  }, []);

  const registerFsAdapter = useCallback((adapter: StorageAdapter | null) => {
    setFsAdapter(adapter);
  }, []);

  const adapter = useMemo<StorageAdapter>(() => {
    if (mode === "fs" && fsAdapter) return fsAdapter;
    return idbAdapter;
  }, [mode, fsAdapter, idbAdapter]);

  const value = useMemo<StorageModeContextValue>(
    () => ({ mode, setMode, adapter, registerFsAdapter }),
    [mode, setMode, adapter, registerFsAdapter]
  );

  return (
    <StorageModeContext.Provider value={value}>
      {children}
    </StorageModeContext.Provider>
  );
}

export function useStorageMode(): StorageModeContextValue {
  const ctx = useContext(StorageModeContext);
  if (!ctx) {
    throw new Error("useStorageMode must be used within a StorageModeProvider");
  }
  return ctx;
}

/**
 * Returns the active `StorageAdapter` for the current mode.
 * Thin convenience over `useStorageMode().adapter` for call sites that
 * only need the adapter and not the mode controls.
 */
export function useStorageAdapter(): StorageAdapter {
  return useStorageMode().adapter;
}
