"use client";

/**
 * useExternalEditDetection — best-effort detection of external edits to files
 * the editor is currently autosaving.
 *
 * Per spec 036 §Read-on-load + write-back semantics: on every flush, capture
 * file `mtime` and compare against the snapshot taken at initial read. If
 * different, surface a non-blocking toast and skip the write so we don't
 * stomp another editor's changes. The user resolves the conflict by
 * refreshing (which re-reads the file and updates the snapshot).
 *
 * This is intentionally narrow — no chokidar-style watcher, no merge UI,
 * no diff. Stat-based mtime compare is good enough for "warn after the fact"
 * and matches the limitations spec.md already documents (Risk 2).
 */

import { useCallback, useEffect, useRef } from "react";
import type { StorageAdapter } from "@/lib/storage/adapter";

export interface ExternalEditDetectionAPI {
  /**
   * Record the current `mtime` of `path` as the snapshot to compare against
   * on subsequent flushes. Call after the initial read of a file or after
   * the user explicitly refreshes (i.e. acknowledges a conflict).
   */
  captureSnapshot(path: string, mtime: number): void;

  /**
   * Drop the snapshot for `path`. Call when the file is closed or deleted
   * so a stale mtime doesn't false-positive on a future open.
   */
  forgetSnapshot(path: string): void;

  /**
   * Stat `path` and check whether its current mtime matches the snapshot.
   * Returns:
   *   - `{ conflict: false, currentMtime, snapshotMtime }` when the snapshot
   *     is fresh (or no snapshot exists yet, which means we treat the file
   *     as untouched-by-us — caller should call `captureSnapshot` first).
   *   - `{ conflict: true, currentMtime, snapshotMtime }` when the file's
   *     mtime is strictly newer than the snapshot.
   *
   * Callers typically use the return value as the proceed/abort signal in
   * the autosave hook's `onBeforeWrite` slot. On `conflict: true`, callers
   * must NOT overwrite, MUST surface the toast, and MAY update the snapshot
   * to the current mtime to suppress repeat toasts for the same conflict.
   */
  checkConflict(path: string): Promise<{
    conflict: boolean;
    currentMtime: number;
    snapshotMtime: number | null;
  }>;

  /**
   * Update the snapshot for `path` to the current mtime — use after
   * surfacing the toast, so the next edit doesn't re-trigger it for the
   * same external write.
   */
  acknowledgeConflict(path: string, currentMtime: number): void;
}

export function useExternalEditDetection(
  adapter: StorageAdapter
): ExternalEditDetectionAPI {
  const adapterRef = useRef(adapter);
  useEffect(() => {
    adapterRef.current = adapter;
  });

  /**
   * `Map<path, mtime>` of the most recently observed mtime we know about
   * (from initial read or from the post-write stat). Lives in a ref so it
   * persists across renders without retriggering effects.
   */
  const snapshotsRef = useRef<Map<string, number>>(new Map());

  const captureSnapshot = useCallback((path: string, mtime: number) => {
    snapshotsRef.current.set(path, mtime);
  }, []);

  const forgetSnapshot = useCallback((path: string) => {
    snapshotsRef.current.delete(path);
  }, []);

  const checkConflict = useCallback(
    async (
      path: string
    ): Promise<{
      conflict: boolean;
      currentMtime: number;
      snapshotMtime: number | null;
    }> => {
      const snapshotMtime = snapshotsRef.current.get(path) ?? null;
      const stat = await adapterRef.current.statFile(path);
      const currentMtime = stat.mtime;
      // No snapshot yet → treat as no conflict (caller will capture).
      if (snapshotMtime === null) {
        return { conflict: false, currentMtime, snapshotMtime };
      }
      return {
        conflict: currentMtime > snapshotMtime,
        currentMtime,
        snapshotMtime,
      };
    },
    []
  );

  const acknowledgeConflict = useCallback(
    (path: string, currentMtime: number) => {
      snapshotsRef.current.set(path, currentMtime);
    },
    []
  );

  return {
    captureSnapshot,
    forgetSnapshot,
    checkConflict,
    acknowledgeConflict,
  };
}
