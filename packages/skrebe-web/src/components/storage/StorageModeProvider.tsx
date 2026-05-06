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

const STORAGE_MODE_KEY = "papia.storageMode";
const DEFAULT_MODE: StorageMode = "idb";

interface StorageModeContextValue {
  mode: StorageMode;
  setMode: (mode: StorageMode) => void;
  adapter: StorageAdapter;
  /**
   * Register the filesystem-mode adapter at runtime. Wave 4 calls this when
   * the user picks a directory; until then, switching to `"fs"` falls back
   * to the IDB adapter and the mode flag is purely cosmetic.
   */
  registerFsAdapter: (adapter: StorageAdapter | null) => void;
}

const StorageModeContext = createContext<StorageModeContextValue | null>(null);

function getInitialMode(): StorageMode {
  if (typeof window === "undefined") return DEFAULT_MODE;
  const stored = window.localStorage.getItem(STORAGE_MODE_KEY);
  return stored === "fs" ? "fs" : DEFAULT_MODE;
}

interface StorageModeProviderProps {
  children: ReactNode;
  /** Override for tests. Defaults to the singleton IDB adapter. */
  idbAdapter?: StorageAdapter;
}

export function StorageModeProvider({
  children,
  idbAdapter = defaultIndexedDBAdapter,
}: StorageModeProviderProps): ReactNode {
  const [mode, setModeState] = useState<StorageMode>(getInitialMode);
  const [fsAdapter, setFsAdapter] = useState<StorageAdapter | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(STORAGE_MODE_KEY, mode);
  }, [mode]);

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
