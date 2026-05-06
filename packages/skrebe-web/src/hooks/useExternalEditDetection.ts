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

import { useCallback, useEffect, useMemo, useRef } from "react";
import type { StorageAdapter } from "@/lib/storage/adapter";

export interface ExternalEditDetectionAPI {
  /**
   * Record the current `mtime` of `path` as the snapshot to compare against
   * on subsequent flushes. Call after the initial read of a file or after
   * the user explicitly refreshes (the latter clears the awaiting-reload
   * flag set by `markAwaitingReload`, treating it as the user's
   * acknowledgement that they've re-read the file from disk).
   */
  captureSnapshot(path: string, mtime: number): void;

  /**
   * Drop the snapshot for `path`. Call when the file is closed or deleted
   * so a stale mtime doesn't false-positive on a future open. Also clears
   * any awaiting-reload flag for the path.
   */
  forgetSnapshot(path: string): void;

  /**
   * Stat `path` and check whether its current mtime matches the snapshot.
   * Returns `conflict: true` when EITHER:
   *   - the file's mtime is strictly newer than the snapshot, OR
   *   - `markAwaitingReload(path)` has been called and `captureSnapshot`
   *     has not yet been called to clear it (i.e. the user has been told
   *     about a previous conflict but has not yet reloaded the file).
   *
   * The awaiting-reload arm is what prevents autosave from silently
   * overwriting an externally-edited file on the very next debounce tick:
   * once the toast fires, every subsequent write attempt for `path` keeps
   * returning conflict until the user explicitly reloads.
   */
  checkConflict(path: string): Promise<{
    conflict: boolean;
    currentMtime: number;
    snapshotMtime: number | null;
  }>;

  /**
   * Mark `path` as awaiting an explicit user reload — call this after
   * surfacing the conflict toast. Subsequent `checkConflict(path)` calls
   * return `conflict: true` regardless of mtime, so autosave stays
   * blocked until the user reloads (which calls `captureSnapshot` and
   * clears the flag). This replaces the previous mtime-advance trick,
   * which let autosave silently stomp the external edits one tick later.
   */
  markAwaitingReload(path: string): void;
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

  /**
   * Set of paths whose conflict has been surfaced to the user but not yet
   * acknowledged via a fresh read (`captureSnapshot`). Membership forces
   * `checkConflict` to keep returning `true`, blocking autosave from
   * stomping the external edits between toast and reload.
   */
  const awaitingReloadRef = useRef<Set<string>>(new Set());

  const captureSnapshot = useCallback((path: string, mtime: number) => {
    snapshotsRef.current.set(path, mtime);
    awaitingReloadRef.current.delete(path);
  }, []);

  const forgetSnapshot = useCallback((path: string) => {
    snapshotsRef.current.delete(path);
    awaitingReloadRef.current.delete(path);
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
      if (awaitingReloadRef.current.has(path)) {
        return { conflict: true, currentMtime, snapshotMtime };
      }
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

  const markAwaitingReload = useCallback((path: string) => {
    awaitingReloadRef.current.add(path);
  }, []);

  return useMemo(
    () => ({
      captureSnapshot,
      forgetSnapshot,
      checkConflict,
      markAwaitingReload,
    }),
    [captureSnapshot, forgetSnapshot, checkConflict, markAwaitingReload]
  );
}
