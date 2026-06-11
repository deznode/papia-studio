"use client";

/**
 * useProjectConfig — subscribes to `loadProjectConfig()` and exposes the
 * resulting config / glossary / tm fields to React consumers.
 *
 * Reloads on `window` focus regain (the only practical signal we get from the
 * File System Access API, per spec 036 §Read-on-load + write-back semantics).
 * The `reload()` callback covers the explicit-refresh path used by
 * `<ProjectPanel/>` after lazy-creating a starter file.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import type { ProjectConfigBundle } from "@/lib/storage/project-config";
import { loadProjectConfig } from "@/lib/storage/project-config";
import type { StorageAdapter } from "@/lib/storage/adapter";

export interface UseProjectConfigResult extends ProjectConfigBundle {
  /** True until the first load resolves (success or failure). */
  loading: boolean;
  /** Most recent parse / IO error, or `null` on success. */
  error: Error | null;
  /** Trigger an explicit re-fetch (e.g. after writing a starter file). */
  reload: () => Promise<void>;
}

const EMPTY_BUNDLE: ProjectConfigBundle = {
  config: null,
  glossary: null,
  tm: null,
  userWords: null,
};

export function useProjectConfig(
  adapter: StorageAdapter
): UseProjectConfigResult {
  const [bundle, setBundle] = useState<ProjectConfigBundle>(EMPTY_BUNDLE);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const mountedRef = useRef(true);
  const adapterRef = useRef(adapter);
  adapterRef.current = adapter;

  const load = useCallback(async () => {
    if (!mountedRef.current) return;
    setLoading(true);
    try {
      const next = await loadProjectConfig(adapterRef.current);
      if (!mountedRef.current) return;
      setBundle(next);
      setError(null);
    } catch (err) {
      if (!mountedRef.current) return;
      setBundle(EMPTY_BUNDLE);
      setError(err instanceof Error ? err : new Error(String(err)));
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    void load();
    const onFocus = () => {
      void load();
    };
    window.addEventListener("focus", onFocus);
    return () => {
      mountedRef.current = false;
      window.removeEventListener("focus", onFocus);
    };
  }, [load]);

  return {
    config: bundle.config,
    glossary: bundle.glossary,
    tm: bundle.tm,
    userWords: bundle.userWords,
    loading,
    error,
    reload: load,
  };
}
