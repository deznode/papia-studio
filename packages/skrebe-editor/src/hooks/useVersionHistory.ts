"use client";

/**
 * useVersionHistory — snapshot/restore/diff over `bundle.versions` (spec 051,
 * T-15). The only skrebe-web coupling was `@/lib/storage/versions`, whose
 * helpers are pure (text-core + nanoid, no Dexie). T-15 relocated them to
 * `../lib/versions`, so this hook now resolves entirely inside the package.
 * `DiffSegment` was co-moved to `../lib/types` in W2 (T-10).
 */

import { useState, useMemo, useCallback } from "react";
import type { DocumentBundle, Version } from "@papia/text-core";
import diff from "fast-diff";
import {
  createVersion,
  renameVersion as renameVersionHelper,
  restoreVersion as restoreVersionHelper,
  deleteVersion as deleteVersionHelper,
  hasContentChanged,
} from "../lib/versions";
import type { DiffSegment } from "../lib/types";

export type { DiffSegment };

export interface UseVersionHistoryOptions {
  bundle: DocumentBundle | null;
  /**
   * Functional-updater sink (spec 051, T-15 — diverges from the host's
   * direct-value `(bundle) => void`). The controller threads its `latestRef`
   * accumulator through here, so version mutations must compose on `prev`
   * rather than the render-time closure — otherwise a version action fired in
   * the same tick as another mutation would clobber it (FR-002).
   */
  onBundleChange: (updater: (prev: DocumentBundle) => DocumentBundle) => void;
}

export interface UseVersionHistoryResult {
  /** Versions in reverse chronological order */
  versions: Version[];
  /** Currently selected version ID */
  selectedVersionId: string | null;
  /** Target text diff (selected version vs current) */
  targetDiff: DiffSegment[] | null;
  /** Source text diff (selected version vs current) */
  sourceDiff: DiffSegment[] | null;
  /** Create a snapshot of the current state */
  createSnapshot: (message?: string) => void;
  /** Rename a version */
  renameVersion: (versionId: string, message: string) => void;
  /** Restore from a version (creates safety snapshot first) */
  restoreVersion: (versionId: string) => void;
  /** Delete a version */
  deleteVersion: (versionId: string) => void;
  /** Select a version for diff viewing */
  selectVersion: (versionId: string | null) => void;
}

export function useVersionHistory({
  bundle,
  onBundleChange,
}: UseVersionHistoryOptions): UseVersionHistoryResult {
  const [selectedVersionId, setSelectedVersionId] = useState<string | null>(
    null
  );

  // Versions in reverse chronological order
  const versions = useMemo(() => {
    if (!bundle) return [];
    return [...bundle.versions].sort(
      (a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
  }, [bundle]);

  // Find selected version
  const selectedVersion = useMemo(() => {
    if (!selectedVersionId || !bundle) return null;
    return bundle.versions.find((v) => v.id === selectedVersionId) ?? null;
  }, [selectedVersionId, bundle]);

  // Target diff: selected version snapshot vs current text
  const targetDiff = useMemo<DiffSegment[] | null>(() => {
    if (!selectedVersion || !bundle) return null;
    return diff(
      selectedVersion.snapshot.target,
      bundle.target?.text ?? ""
    ) as DiffSegment[];
  }, [selectedVersion, bundle]);

  // Source diff: selected version snapshot vs current text
  const sourceDiff = useMemo<DiffSegment[] | null>(() => {
    if (!selectedVersion || !bundle) return null;
    return diff(
      selectedVersion.snapshot.source,
      bundle.source?.text ?? ""
    ) as DiffSegment[];
  }, [selectedVersion, bundle]);

  const createSnapshot = useCallback(
    (message?: string) => {
      if (!bundle) return;
      // The content-changed guard runs against `prev` inside the updater so it
      // reflects any same-tick mutations, not the stale render-time bundle.
      onBundleChange((prev) =>
        hasContentChanged(prev) ? createVersion(prev, message) : prev
      );
    },
    [bundle, onBundleChange]
  );

  const renameVersion = useCallback(
    (versionId: string, message: string) => {
      if (!bundle) return;
      onBundleChange((prev) => renameVersionHelper(prev, versionId, message));
    },
    [bundle, onBundleChange]
  );

  const restoreVersion = useCallback(
    (versionId: string) => {
      if (!bundle) return;
      let didRestore = false;
      onBundleChange((prev) => {
        const restored = restoreVersionHelper(prev, versionId);
        if (!restored) return prev;
        didRestore = true;
        return restored;
      });
      if (didRestore) setSelectedVersionId(null);
    },
    [bundle, onBundleChange]
  );

  const deleteVersion = useCallback(
    (versionId: string) => {
      if (!bundle) return;
      if (selectedVersionId === versionId) {
        setSelectedVersionId(null);
      }
      onBundleChange((prev) => deleteVersionHelper(prev, versionId));
    },
    [bundle, selectedVersionId, onBundleChange]
  );

  const selectVersion = useCallback((versionId: string | null) => {
    setSelectedVersionId(versionId);
  }, []);

  return {
    versions,
    selectedVersionId,
    targetDiff,
    sourceDiff,
    createSnapshot,
    renameVersion,
    restoreVersion,
    deleteVersion,
    selectVersion,
  };
}
